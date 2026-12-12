/**
 * Session purge — two-step deletion of DSH sessions, with a recycle bin.
 *
 * DSH can archive a session but never delete it. This module adds exactly one
 * destructive operation and the safety rails around it. It is a port of the MIT
 * licensed `dsh-plugin-session-purge` (OliYogSothoth), adapted to this plugin's
 * own route, state directory and tests; the two-step design is kept verbatim:
 *
 *   1. **Move to the bin** (a human click): the session's running work is
 *      stopped, its in-memory store entry is detached, every workspace detaches
 *      it (that membership is what draws the sidebar row), and then its session
 *      directory is *renamed* into the recycle bin. Not one byte is deleted, so
 *      the move is fully reversible.
 *   2. **Real deletion** (the next DSH start, or "empty" on demand): the bin
 *      directory, the projection-cache record, spill output, archive/pin flags
 *      and any remaining workspace membership are removed. Waiting for a start
 *      is deliberate: on Windows a write handle that a live session still holds
 *      would keep the files undeletable.
 *
 * What is never touched: attachment bytes (content-addressed and shared between
 * sessions) and the derived search index (it reconciles itself from the
 * persistence listing).
 *
 * Safety gates, in the order a caller meets them:
 *   - an unknown, malformed or caller-owned session id is refused;
 *   - an unresolvable session root is refused rather than guessed at;
 *   - a session that is live in this process is *quiesced*, not refused: its
 *     work is stopped and its store entry detached first, which releases the
 *     write handle here instead of at process exit.
 */

import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { createZstdDecompress } from 'node:zlib'
import { sessionStorageKindAt } from './session-storage.js'

/** Projection-cache domain and table the cache persists itself under. */
const CACHE_DOMAIN = 'session_projcache'
const CACHE_TABLE = 'sessions'
/** The recycle bin lives inside this plugin's own state directory. */
export const TRASH_DIR = join('compression-tiers', 'session-trash')
/** How many purged ids stay in memory so the page can clear its own keys. */
const LAST_PURGED_CAP = 50
/** Session ids become filesystem path segments here; keep them boring. */
export const SESSION_ID_PATTERN = /^[A-Za-z0-9._-]{1,200}$/

/** A readable message from anything thrown. */
export function reason(error) {
  if (error instanceof Error && error.message !== '') return error.message
  return String(error)
}

/**
 * Every hidden subagent session below one root, transitively. A visible fork
 * (parentSession set, no origin) is its own session, so the walk stops there.
 */
export function descendants(headers, rootId) {
  const childrenOf = new Map()
  for (const header of headers.values()) {
    if (typeof header.parentSession !== 'string') continue
    const bucket = childrenOf.get(header.parentSession)
    if (bucket === undefined) childrenOf.set(header.parentSession, [header])
    else bucket.push(header)
  }
  const found = []
  const queue = [rootId]
  while (queue.length > 0) {
    for (const child of childrenOf.get(queue.shift()) ?? []) {
      if (child.origin !== 'subagent') continue
      found.push(child)
      queue.push(child.id)
    }
  }
  return found
}

/** Every visible fork below one session, transitively (the mirror of `descendants`). */
export function forkDescendants(headers, rootId) {
  const childrenOf = new Map()
  for (const header of headers.values()) {
    if (typeof header.parentSession !== 'string') continue
    const bucket = childrenOf.get(header.parentSession)
    if (bucket === undefined) childrenOf.set(header.parentSession, [header])
    else bucket.push(header)
  }
  const found = []
  const queue = [rootId]
  while (queue.length > 0) {
    for (const child of childrenOf.get(queue.shift()) ?? []) {
      if (child.origin === 'subagent') continue
      found.push(child)
      queue.push(child.id)
    }
  }
  return found
}

/**
 * The session directory of one id under a storage root. The backend layout is
 * `<root>/<project key>/<session id>/`; the project key is a lossy encoding of
 * the cwd, so the id segment is what we look for rather than recomputing it.
 */
export async function locateDirectories(sessionsRoot, sessionId) {
  const found = []
  let entries
  try {
    entries = await readdir(sessionsRoot, { withFileTypes: true })
  } catch {
    return found
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const candidate = resolve(join(sessionsRoot, entry.name, sessionId))
    try {
      if ((await stat(candidate)).isDirectory()) found.push(candidate)
    } catch {
      // Not this project directory.
    }
  }
  return found
}

/** The first line of a file, optionally through a zstd decompressor. */
export function firstLine(path, zstd = false) {
  return new Promise((settle) => {
    const input = createReadStream(path)
    const source = zstd ? input.pipe(createZstdDecompress()) : input
    let buffer = ''
    let done = false
    const finish = (value) => {
      if (done) return
      done = true
      input.destroy()
      settle(value)
    }
    source.on('data', (chunk) => {
      buffer += chunk.toString('utf8')
      const index = buffer.indexOf('\n')
      if (index !== -1) finish(buffer.slice(0, index))
    })
    source.on('error', () => finish(undefined))
    source.on('end', () => finish(buffer === '' ? undefined : buffer))
    input.on('error', () => finish(undefined))
  })
}

/**
 * Read one session header out of a log directory. Only the first line is
 * needed, and a `.zstd` log is decompressed as a stream that is destroyed the
 * moment that line arrives — a large log is never expanded in full.
 */
export async function readSessionHeader(directory) {
  let names
  try {
    names = await readdir(directory)
  } catch {
    return undefined
  }
  const compressed = names.find((name) => name.endsWith('.jsonl.zstd'))
  const name = compressed ?? names.find((entry) => entry.endsWith('.jsonl'))
  if (name === undefined) return undefined
  const line = await firstLine(join(directory, name), compressed !== undefined)
  if (typeof line !== 'string' || line.trim() === '') return undefined
  try {
    return JSON.parse(line)
  } catch {
    return undefined
  }
}

/**
 * Remove every spill directory belonging to one session. The spill store names
 * one directory per session after the first 12 hex digits of the SHA-256 of its
 * id, under a `dsh-spill-*` root in the OS temp directory.
 */
export async function removeSpillDirectories(sessionId) {
  const suffix = createHash('sha256').update(sessionId).digest('hex').slice(0, 12)
  const removed = []
  let roots
  try {
    roots = await readdir(tmpdir(), { withFileTypes: true })
  } catch {
    return removed
  }
  for (const root of roots) {
    if (!root.isDirectory() || !/^dsh-spill-[A-Za-z0-9]{6}$/.test(root.name)) continue
    const directory = join(tmpdir(), root.name, `session-${suffix}`)
    try {
      if (!(await stat(directory)).isDirectory()) continue
      await rm(directory, { recursive: true, force: true, maxRetries: 3 })
      removed.push(directory)
    } catch {
      // Not this session's directory, or already swept by the OS.
    }
  }
  return removed
}

/**
 * Normalize one zero-I/O projection read to `{ kind, asOfSeq, values }`.
 *
 * DSH 0.2.2's `sessionProjectionCache.cachedSnapshot()` and 0.3.0's
 * `sessionProjections.getProjectionsFromCache()` answer the same shape; an empty
 * or malformed block becomes `undefined` so the caller announces no hint.
 */
function projectionBlock(block) {
  if (block === undefined || block === null || typeof block.values !== 'object' || block.values === null) return undefined
  if (Object.keys(block.values).length === 0) return undefined
  return { kind: 'cached', asOfSeq: block.asOfSeq, values: block.values }
}

/**
 * The purge operation, owned by the plugin context.
 *
 * `ctx` is the Cordis-like context the plugin runs in: collaborators are
 * resolved lazily through `ctx.get(...)` so a DSH version that moves one of them
 * degrades to "not available" instead of failing activation. `home` is the DSH
 * home directory; `trace` is the plugin's diagnostic hook.
 */
export class SessionPurger {
  constructor(options = {}) {
    this.ctx = options.ctx || {}
    this.home = options.home || ''
    this.trace = typeof options.trace === 'function' ? options.trace : () => {}
    this.lastPurged = []
  }

  /** The recycle bin root; `''` when the DSH home is unknown. */
  trashRoot() {
    if (!this.home) return ''
    return join(this.home, TRASH_DIR)
  }

  /**
   * The configured session storage root: the JSONL backend's own `root`, else
   * the launcher's `<home>/sessions`. An unresolved root is `undefined` and the
   * caller refuses instead of guessing.
   */
  sessionsRoot() {
    const persistence = this.service('sessionPersistence')
    const configured = persistence && typeof persistence.root === 'string' ? persistence.root : ''
    if (configured.trim() !== '') return resolve(configured)
    if (this.home) return resolve(join(this.home, 'sessions'))
    return undefined
  }

  /**
   * The backend behind the session root. The JSONL backend keeps session
   * directories this class can rename; the opt-in SQLite backend does not, so
   * every destructive action refuses instead of reporting an empty success.
   */
  storageKind() {
    return sessionStorageKindAt(this.sessionsRoot(), this.service('sessionPersistence'))
  }

  service(name) {
    try {
      return typeof this.ctx.get === 'function' ? this.ctx.get(name) : undefined
    } catch {
      return undefined
    }
  }

  /** Every session header the persistence layer can currently see, by id. */
  async sessionHeaders() {
    const headers = new Map()
    const persistence = this.service('sessionPersistence')
    if (!persistence || typeof persistence.list !== 'function') return headers
    for (const snapshot of await persistence.list()) {
      const header = snapshot && snapshot.header
      if (header !== undefined && typeof header.id === 'string') headers.set(header.id, header)
    }
    return headers
  }

  /** Whether a session is live in this process (open, running, or agent-owned). */
  isLive(sessionId) {
    const sessions = this.service('sessions')
    if (sessions !== undefined && typeof sessions.get === 'function' && sessions.get(sessionId) !== undefined) return true
    const agents = this.service('agents')
    return agents !== undefined && typeof agents.get === 'function' && agents.get(sessionId) !== undefined
  }

  /**
   * Sessions whose parent is no longer in the session root: hidden subagents
   * (`origin: 'subagent'`) and visible forks (parentSession, no origin). Both
   * lose every UI entry once the parent leaves the catalog, so the bin offers
   * them one by one. "Absent from the catalog" is the only parent test, because
   * a binned parent and a deleted parent look the same there.
   */
  async orphanSessions() {
    const headers = await this.sessionHeaders()
    const orphans = []
    for (const header of headers.values()) {
      const parent = typeof header.parentSession === 'string' ? header.parentSession : ''
      const kind = header.origin === 'subagent' ? 'subagent' : parent === '' ? '' : 'fork'
      if (kind === '') continue
      if (parent !== '' && headers.has(parent)) continue
      orphans.push({
        id: header.id,
        kind,
        createdAt: typeof header.createdAt === 'number' ? header.createdAt : 0,
        title: this.cachedTitle(header),
      })
    }
    orphans.sort((left, right) => left.createdAt - right.createdAt || left.id.localeCompare(right.id))
    return orphans.map((orphan) => ({ id: orphan.id, kind: orphan.kind, title: orphan.title, createdAt: orphan.createdAt }))
  }

  /** What the bin holds right now, derived from the directory tree alone. */
  async scanBin() {
    const root = this.trashRoot()
    const pending = []
    if (!root) return pending
    let projects
    try {
      projects = await readdir(root, { withFileTypes: true })
    } catch {
      return pending
    }
    for (const project of projects) {
      if (!project.isDirectory()) continue
      let sessions
      try {
        sessions = await readdir(join(root, project.name), { withFileTypes: true })
      } catch {
        continue
      }
      for (const session of sessions) {
        if (!session.isDirectory()) continue
        pending.push({ id: session.name, projectDir: project.name })
      }
    }
    return pending
  }

  /**
   * Attach each binned session's cached title (and the parent/origin the panel
   * folds on). The header is read out of the log that travelled into the bin,
   * so the lifecycle witness is the session's own, never a guessed directory.
   */
  async titledBinEntries(pending) {
    const root = this.trashRoot()
    const titled = []
    for (const entry of pending) {
      const header = await readSessionHeader(join(root, entry.projectDir, entry.id))
      titled.push({
        ...entry,
        title: header === undefined ? '' : this.cachedTitle(header),
        origin: header !== undefined && header.origin === 'subagent' ? 'subagent' : '',
        parentSession: header !== undefined && typeof header.parentSession === 'string' ? header.parentSession : '',
      })
    }
    return titled
  }

  /**
   * The panel's whole payload: what the bin actually holds plus the orphan
   * sweep.
   *
   * The bin lists deleted sessions only, so every row here comes from the trash
   * directory tree (`scanBin`) — a session that still lives in DSH never shows
   * up in the bin. Deletion is a session action: the "…" menu of the session
   * row moves it, and it appears in the bin afterwards. Orphans stay because
   * they have no row left in the sidebar at all, which makes the bin their only
   * entry point; a session already in the bin is dropped from that sweep so one
   * id is never listed twice.
   */
  async list() {
    const pending = await this.titledBinEntries(await this.scanBin())
    const binned = new Set(pending.map((entry) => entry.id))
    return {
      storage: this.storageKind(),
      pending,
      orphans: (await this.orphanSessions()).filter((entry) => !binned.has(entry.id)),
      trashRoot: this.trashRoot(),
      sessionsRoot: this.sessionsRoot() || '',
      lastPurged: this.lastPurged,
    }
  }

  /**
   * Resolve what a delete would touch, and refuse anything unsafe. A session
   * that is merely open is not refused: `execute` quiesces it first, so the
   * plan only reports `live` for the page to warn about.
   */
  async survey(request = {}) {
    const sessionId = typeof request.sessionId === 'string' ? request.sessionId.trim() : ''
    if (sessionId === '') return { ok: false, code: 'invalid-request', message: 'sessionId is required', details: {} }
    if (!SESSION_ID_PATTERN.test(sessionId)) {
      return { ok: false, code: 'invalid-request', message: `sessionId is not a plain session id: ${JSON.stringify(sessionId)}`, details: {} }
    }
    const headers = await this.sessionHeaders()
    if (!headers.has(sessionId)) {
      return { ok: false, code: 'unknown-session', message: `session persistence holds no session ${sessionId}`, details: {} }
    }
    const includeSubagents = request.includeSubagents === true
    const targets = [headers.get(sessionId)]
    if (includeSubagents) targets.push(...descendants(headers, sessionId))
    const forks = forkDescendants(headers, sessionId)

    const callerSessionId = typeof request.callerSessionId === 'string' ? request.callerSessionId : ''
    if (callerSessionId !== '' && targets.some((header) => header.id === callerSessionId)) {
      return {
        ok: false,
        code: 'caller-session',
        message: 'refusing to delete the session this panel is running in',
        details: { callerSessionId },
      }
    }

    const sessionsRoot = this.sessionsRoot()
    if (sessionsRoot === undefined || sessionsRoot === '') {
      return {
        ok: false,
        code: 'no-sessions-root',
        message: 'cannot locate the session storage root, so deletion was refused rather than guessed',
        details: {},
      }
    }
    if (this.storageKind() === 'sqlite') {
      return {
        ok: false,
        code: 'sqlite-storage',
        message: 'the SQLite session store keeps sessions inside one database, so no session directory can be moved; use the JSONL provider or delete through DSH itself',
        details: { sessionsRoot },
      }
    }

    const targets_ = []
    for (const header of targets) {
      targets_.push({
        id: header.id,
        cwd: typeof header.cwd === 'string' ? header.cwd : null,
        origin: typeof header.origin === 'string' ? header.origin : null,
        createdAt: typeof header.createdAt === 'number' ? header.createdAt : null,
        directories: await locateDirectories(sessionsRoot, header.id),
        live: this.isLive(header.id),
      })
    }
    return {
      ok: true,
      plan: {
        sessionId,
        sessionsRoot,
        includeSubagents,
        targets: targets_,
        subagentCount: targets_.length - 1,
        forkCount: forks.length,
      },
    }
  }

  /** Perform one surveyed plan: quiesce, detach membership, then move. */
  async execute(plan) {
    const report = { sessionId: plan.sessionId, sessionsRoot: plan.sessionsRoot, sessions: [], notes: [] }
    for (const target of plan.targets) {
      const record = { id: target.id, workspaces: [], moved: [], evicted: false, workStopped: false, errors: [] }
      const quiesced = await this.quiesce(target.id)
      record.workStopped = quiesced.stopped
      record.evicted = quiesced.evicted
      record.errors.push(...quiesced.errors)

      // Membership is what keeps the row in the sidebar; the store eviction
      // alone leaves it behind. The log keeps its own header, so a restore can
      // read `cwd` back and re-attach.
      const registry = this.service('workspaceRegistry')
      if (registry !== undefined && typeof registry.list === 'function') {
        try {
          for (const workspace of registry.list()) {
            if (Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(target.id)) {
              await workspace.detachSession(target.id)
              record.workspaces.push(workspace.id ?? workspace.path)
            }
          }
        } catch (error) {
          record.errors.push(`workspace registry: ${reason(error)}`)
        }
      }

      if (target.directories.length === 0) {
        record.errors.push('no session directory was found under the storage root (the session may never have materialized)')
      }
      for (const directory of target.directories) {
        try {
          record.moved.push({ from: directory, to: await this.moveToTrash(directory) })
        } catch (error) {
          record.errors.push(`directory ${directory}: ${reason(error)}`)
        }
      }
      report.sessions.push(record)
    }
    report.notes.push('attachments are content-addressed and shared, so they were left in place')
    report.notes.push('the derived search index reconciles itself from the persistence listing')
    return report
  }

  /** Move one session directory out of the sessions root and into the bin. */
  async moveToTrash(directory) {
    const projectDir = basename(dirname(directory))
    const destination = join(this.trashRoot(), projectDir, basename(directory))
    await mkdir(dirname(destination), { recursive: true })
    await rename(directory, destination)
    return destination
  }

  /**
   * Put one binned session back. Nothing durable has to be undone: the move
   * never touched membership, archive, pin or the projection cache, so putting
   * the directory back *is* the restore. The workspace is read back out of the
   * log that travelled with the directory.
   */
  async restore(entry) {
    const sessionsRoot = this.sessionsRoot()
    if (sessionsRoot === undefined || sessionsRoot === '') throw new Error('cannot locate the session storage root, so the restore was refused')
    const source = join(this.trashRoot(), entry.projectDir, entry.id)
    const destination = join(sessionsRoot, entry.projectDir, entry.id)
    await mkdir(dirname(destination), { recursive: true })
    await rename(source, destination)
    const header = await readSessionHeader(destination)
    await this.attachBack(entry.id, header)
    this.announceRestored(entry.id, header)
    return destination
  }

  /** Put a restored session back into the workspace it came from. */
  async attachBack(sessionId, header) {
    const registry = this.service('workspaceRegistry')
    if (registry === undefined || typeof registry.resolveByPath !== 'function') return false
    const cwd = header && typeof header.cwd === 'string' ? header.cwd : ''
    if (cwd === '') return false
    try {
      const workspace = await registry.resolveByPath(cwd)
      if (workspace === undefined) return false
      if (Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sessionId)) return true
      await workspace.attachSession(sessionId)
      return true
    } catch {
      return false
    }
  }

  /**
   * Tell the page that a restored session is on the list again: the move sent
   * `api-session/removed`, and `api-session/added` is the only way back.
   */
  announceRestored(sessionId, header) {
    if (header === undefined) return false
    try {
      const projections = this.restoredProjections(header)
      const metadata = projections && projections.values ? projections.values.sessionListMetadata : undefined
      if (typeof this.ctx.emit !== 'function') return false
      this.ctx.emit('api-session/added', {
        sessionId,
        updatedAt: Math.max(
          Number.isFinite(header.createdAt) ? header.createdAt : 0,
          Number.isFinite(metadata && metadata.lastPromptAt) ? metadata.lastPromptAt : 0,
        ),
        agentAvailable: false,
        running: false,
        blank: typeof metadata?.blank === 'boolean' ? metadata.blank : false,
        ...(typeof header.parentSession === 'string' ? { parentSessionId: header.parentSession } : {}),
        ...(typeof header.origin === 'string' ? { origin: header.origin } : {}),
        ...(typeof header.cwd === 'string' ? { cwd: header.cwd } : {}),
        ...(projections === undefined ? {} : { projections }),
      })
      return true
    } catch {
      return false
    }
  }

  /** The cached title of one session, read-only, or `''`. */
  cachedTitle(header) {
    try {
      const title = this.restoredProjections(header)?.values?.title
      return typeof title === 'string' ? title : ''
    } catch {
      return ''
    }
  }

  /**
   * The listing projections of one session, read-only.
   *
   * DSH 0.3.0 moves the zero-I/O read onto `sessionProjections` and drops the
   * cache's `cachedSnapshot` / `cachedPredecessorTitle` faces (upgrade guide
   * `v0.2.3-alpha.4/projection-cache-cached-snapshot-options`), while 0.2.2 only
   * has the cache. Probe the projection registry first — current format, then
   * `acceptLowerFormatVersion` for the `title` row — and fall back to the cache.
   * Both faces answer the same `{ asOfSeq, values }` block; every failure is
   * `undefined`, so a restored row simply announces no projection hint.
   */
  restoredProjections(header) {
    try {
      const projections = this.service('sessionProjections')
      if (projections !== undefined && typeof projections.getProjectionsFromCache === 'function') {
        let block
        try {
          block = projections.getProjectionsFromCache(header, ['title', 'sessionListMetadata'])
            ?? projections.getProjectionsFromCache(header, ['title'], { acceptLowerFormatVersion: true })
        } catch {
          // A registry that cannot answer must not hide the cache face below.
          block = undefined
        }
        const restored = projectionBlock(block)
        if (restored !== undefined) return restored
      }
      const cache = this.service('sessionProjectionCache')
      if (cache === undefined || typeof cache.cachedSnapshot !== 'function') return undefined
      return projectionBlock(cache.cachedSnapshot(header, ['title', 'sessionListMetadata'])
        ?? (typeof cache.cachedPredecessorTitle === 'function' ? cache.cachedPredecessorTitle(header) : undefined))
    } catch {
      return undefined
    }
  }

  /**
   * Really delete one binned session: directory, projection cache, spill output
   * and only now the harness's own books (membership, archive, pin), because
   * while a session can still be restored those must stay as the user left them.
   */
  async purgeEntry(entry) {
    const errors = []
    const registry = this.service('workspaceRegistry')
    if (registry !== undefined && typeof registry.list === 'function') {
      try {
        for (const workspace of registry.list()) {
          if (Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(entry.id)) await workspace.detachSession(entry.id)
        }
        if (Array.isArray(registry.archivedSessionIds) && registry.archivedSessionIds.includes(entry.id)) await registry.unarchiveSession(entry.id)
        if (Array.isArray(registry.pinnedSessionIds) && registry.pinnedSessionIds.includes(entry.id)) await registry.unpinSession(entry.id)
      } catch (error) {
        errors.push(`workspace registry: ${reason(error)}`)
      }
    }
    try {
      await rm(join(this.trashRoot(), entry.projectDir, entry.id), { recursive: true, force: true, maxRetries: 3 })
    } catch (error) {
      errors.push(`recycle-bin directory: ${reason(error)}`)
    }
    try {
      const domain = this.service('storageDomain')
      const table = domain && typeof domain.get === 'function' ? domain.get(CACHE_DOMAIN)?.table?.(CACHE_TABLE) : undefined
      if (table !== undefined && typeof table.delete === 'function') await table.delete(entry.id)
    } catch (error) {
      errors.push(`projection cache: ${reason(error)}`)
    }
    try {
      await removeSpillDirectories(entry.id)
    } catch (error) {
      errors.push(`spill: ${reason(error)}`)
    }
    return errors
  }

  /** Drop project layers the bin no longer needs; keep the bin root itself. */
  async pruneEmptyProjects() {
    const root = this.trashRoot()
    if (!root) return
    let projects
    try {
      projects = await readdir(root, { withFileTypes: true })
    } catch {
      return
    }
    for (const project of projects) {
      if (!project.isDirectory()) continue
      const path = join(root, project.name)
      try {
        if ((await readdir(path)).length === 0) await rm(path, { recursive: true, force: true })
      } catch {
        // Busy or not empty: leave it for the next pass.
      }
    }
  }

  /** Empty the whole bin, or just the ids the caller selected. */
  async empty(request = {}) {
    const selected = Array.isArray(request.sessionIds)
      ? new Set(request.sessionIds.filter((id) => typeof id === 'string'))
      : null
    const pending = (await this.scanBin()).filter((entry) => selected === null || selected.has(entry.id))
    const errors = []
    for (const entry of pending) errors.push(...await this.purgeEntry(entry))
    await this.pruneEmptyProjects()
    return { purged: pending.map((entry) => entry.id), errors }
  }

  /**
   * The start-up pass: everything an earlier run moved into the bin is deleted
   * for real now. At activation no session is open yet, so no write handle can
   * hold a file back — which is the whole reason the deletion waits for it.
   */
  async purgePending() {
    const pending = await this.scanBin()
    this.lastPurged = pending.map((entry) => entry.id).slice(-LAST_PURGED_CAP)
    if (pending.length === 0) return { purged: [], errors: [] }
    const errors = []
    for (const entry of pending) errors.push(...await this.purgeEntry(entry))
    await this.pruneEmptyProjects()
    return { purged: pending.map((entry) => entry.id), errors }
  }

  /**
   * Release one session's grip on this process before its files are removed:
   * stop its running work, then detach the in-memory store entry (which releases
   * the write handle and emits `session/disposed`). A session that was never
   * opened has no entry, so the removal notice is emitted directly instead.
   */
  async quiesce(sessionId) {
    const result = { stopped: false, evicted: false, announced: false, errors: [] }
    const sessions = this.service('sessions')
    if (sessions === undefined) return result
    const wasLive = typeof sessions.get === 'function' && sessions.get(sessionId) !== undefined
    if (wasLive && typeof this.ctx.parallel === 'function') {
      try {
        await this.ctx.parallel('workspace/session-stop', { sessionId })
        result.stopped = true
      } catch (error) {
        result.errors.push(`stop providers: ${reason(error)}`)
      }
      // The final checkpoint and the projection-cache write-behind may still
      // flush once after the stop; let them land before the files go.
      await new Promise((settle) => setTimeout(settle, 400))
    }
    try {
      const entry = sessions.store && typeof sessions.store.get === 'function' ? sessions.store.get(sessionId) : undefined
      if (entry !== undefined && typeof entry.detach === 'function') {
        entry.detach()
        result.evicted = true
      }
    } catch (error) {
      result.errors.push(`store detach: ${reason(error)}`)
    }
    if (result.evicted === false && typeof this.ctx.emit === 'function') {
      try {
        this.ctx.emit('api-session/removed', sessionId)
        result.announced = true
      } catch (error) {
        result.errors.push(`removal notice: ${reason(error)}`)
      }
    }
    return result
  }
}

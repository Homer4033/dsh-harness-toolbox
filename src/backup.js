/**
 * Local backups of the DSH side a wiped home cannot be restored from: the
 * workspace registry and the session transcripts.
 *
 * DSH keeps everything under `<home>` — workspaces, sessions, the plugin's own
 * settings. When that directory is removed there is no second copy anywhere, so
 * a snapshot has to live outside it. This module owns the copies, the manifest,
 * the rotation and the per-turn transcript archive; the entry wires it to the
 * session events and the panel route, and nothing here talks to the network or
 * calls a model.
 *
 * Two kinds of copies live under the backup root:
 *
 *   backup-<stamp>/                  a full snapshot (automatic or manual)
 *   turns/<workspace>/<session>/     one transcript copy per completed turn
 *
 * The full snapshot contains (all paths relative to the DSH home):
 *
 *   storages/workspace.json
 *   sessions/<workspace>/<session>/session.v4.jsonl[.zstd]
 *   storages/session_projcache/sessions/*.json
 *   AGENTS.md                        (optional, when present)
 *   compression-tiers/settings.json  (optional, when present)
 *
 * The per-turn archive copies only the session log that just finished a turn,
 * so an every-turn history does not duplicate the whole home.
 *
 * Automatic snapshots run on a fixed clock: the host checks `autoBackupDue()`
 * every few minutes and takes a full snapshot once the interval has elapsed
 * since the last one of any kind. The switch and the interval live in
 * `settings.backup.auto`; manual runs and automatic runs share one lock.
 *
 * Credentials, profiles and browser data are deliberately absent: a backup file
 * that carries secrets is worse than no backup file.
 *
 * A snapshot is written to `<root>/.staging-*` first and renamed once complete,
 * so a reader never sees a half-written backup. Each one carries a
 * `manifest.json`; rotation only ever deletes directories that both match the
 * snapshot name and carry a valid manifest of this kind. Turn copies are plain
 * transcript files under their own `turns/` tree and are pruned per session.
 */

import { createHash } from 'node:crypto'
import { createReadStream, mkdirSync } from 'node:fs'
import { copyFile, lstat, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'

import { openFolder } from './open-folder.js'

export const BACKUP_KIND = 'dsh-harness-backup'
export const BACKUP_FORMAT = 1
export const BACKUP_DIR_NAME = 'dsh-harness-backups'
export const BACKUP_SNAPSHOT_PREFIX = 'backup-'

export const BACKUP_DEFAULT_KEEP = 7
export const BACKUP_MIN_KEEP = 1
export const BACKUP_MAX_KEEP = 30
/**
 * Automatic full snapshots: on by default, one a day. The interval is measured
 * from the last snapshot of any kind (`lastRunAt`), so a manual "back up now"
 * also defers the next automatic one.
 */
export const BACKUP_AUTO_DEFAULT_HOURS = 24
export const BACKUP_AUTO_MIN_HOURS = 1
export const BACKUP_AUTO_MAX_HOURS = 168
/** Directory under the backup root that holds the per-turn transcripts. */
export const TURN_BACKUP_DIR = 'turns'
export const TURN_BACKUP_DEFAULT_KEEP = 50
export const TURN_BACKUP_MIN_KEEP = 1
export const TURN_BACKUP_MAX_KEEP = 200
/** The persisted report is painted in the panel and lives in settings.json. */
export const MAX_BACKUP_REPORT_CHARS = 8_000
export const MAX_BACKUP_ERRORS = 10

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T/
const SNAPSHOT_NAME = /^backup-\d{8}-\d{6}(?:-\d{1,3})?$/
const SESSION_ID = /^[A-Za-z0-9._-]{1,200}$/
const SESSION_FILE = /^session\.v4\.jsonl(?:\.zstd)?$/
const TURN_FILE = /^\d{8}-\d{6}-\d{1,3}-turn-\d+(?:-\d+)?\.jsonl(?:\.zstd)?$/
const MAX_SESSION_DEPTH = 4
const COPY_ATTEMPTS = 3
const COPY_RETRY_MS = 80

export function defaultTurnBackupSettings() {
  return {
    // Every turn keeps a copy by default; the switch exists for users who only
    // want the manual full snapshot.
    enabled: true,
    keep: TURN_BACKUP_DEFAULT_KEEP,
    lastAt: null,
    lastReport: null,
  }
}

export function defaultBackupSettings() {
  return {
    // Empty means the default root (Documents, outside the DSH home).
    path: '',
    keep: BACKUP_DEFAULT_KEEP,
    auto: defaultAutoBackupSettings(),
    turns: defaultTurnBackupSettings(),
    lastRunAt: null,
    lastReport: null,
  }
}

/** Automatic full snapshots; the switch and the interval are both editable. */
export function defaultAutoBackupSettings() {
  return {
    enabled: true,
    intervalHours: BACKUP_AUTO_DEFAULT_HOURS,
  }
}

/** Where snapshots go when the settings do not name a directory. */
export function defaultBackupRoot() {
  return join(homedir(), 'Documents', BACKUP_DIR_NAME)
}

function clampKeep(value) {
  const keep = Number(value)
  if (!Number.isFinite(keep)) return BACKUP_DEFAULT_KEEP
  return Math.min(BACKUP_MAX_KEEP, Math.max(BACKUP_MIN_KEEP, Math.round(keep)))
}

function clampTurnKeep(value) {
  const keep = Number(value)
  if (!Number.isFinite(keep)) return TURN_BACKUP_DEFAULT_KEEP
  return Math.min(TURN_BACKUP_MAX_KEEP, Math.max(TURN_BACKUP_MIN_KEEP, Math.round(keep)))
}

function isoOrNull(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return null
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : new Date(time).toISOString()
}

function errorText(error) {
  return String(error instanceof Error ? error.message : error).slice(0, 300)
}

function foldPath(value) {
  return process.platform === 'win32' ? String(value).toLowerCase() : String(value)
}

/** Whether `child` is `parent` or sits below it, lexically. */
export function pathWithin(parent, child) {
  const root = foldPath(resolve(String(parent))).replace(/[\\/]+$/, '')
  const target = foldPath(resolve(String(child))).replace(/[\\/]+$/, '')
  if (target === root) return true
  const separator = process.platform === 'win32' ? '\\' : '/'
  return target.startsWith(root + separator)
}

/**
 * A configured backup directory: absolute, resolved, and never inside the DSH
 * home (a home wipe would take the backups with it). An empty value means "use
 * the default root"; anything unusable normalizes back to empty so a hand edit
 * cannot make the panel and the scheduler disagree.
 */
export function normalizeBackupPath(value, options = {}) {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  if (!text || !isAbsolute(text)) return ''
  let resolved
  try {
    resolved = resolve(text)
  } catch {
    return ''
  }
  const home = typeof options.home === 'string' && options.home.trim() ? resolve(options.home) : ''
  if (home && pathWithin(home, resolved)) return ''
  return resolved
}

/** The directory a backup actually uses for the given settings. */
export function resolveBackupRoot(settings, options = {}) {
  const normalized = normalizeBackupSettings(settings, { home: options.home })
  return normalized.path || defaultBackupRoot()
}

export function normalizeBackupSettings(value, options = {}) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    path: normalizeBackupPath(raw.path, options),
    keep: clampKeep(raw.keep),
    auto: normalizeAutoBackupSettings(raw.auto),
    turns: normalizeTurnSettings(raw.turns),
    lastRunAt: isoOrNull(raw.lastRunAt),
    lastReport: compactBackupReport(raw.lastReport),
  }
}

function clampAutoHours(value) {
  const hours = Number(value)
  if (!Number.isFinite(hours)) return BACKUP_AUTO_DEFAULT_HOURS
  return Math.min(BACKUP_AUTO_MAX_HOURS, Math.max(BACKUP_AUTO_MIN_HOURS, Math.round(hours)))
}

export function normalizeAutoBackupSettings(value) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    enabled: raw.enabled !== false,
    intervalHours: clampAutoHours(raw.intervalHours),
  }
}

/**
 * When the next automatic snapshot is due: one interval after the last
 * snapshot of any kind. `null` when automatic snapshots are off or nothing has
 * run yet — a home that never ran one is due right away, which is what the
 * panel reports as "not painted yet".
 */
export function nextAutoBackupAt(value, options = {}) {
  const normalized = normalizeBackupSettings(value, { home: options.home })
  if (!normalized.auto.enabled || !normalized.lastRunAt) return null
  return new Date(Date.parse(normalized.lastRunAt) + normalized.auto.intervalHours * 3_600_000).toISOString()
}

/**
 * Whether a full snapshot is owed right now. The host only checks the clock; the
 * copy itself goes through the same lock and report as the manual button, so a
 * scheduled run and a button press can never overlap.
 */
export function autoBackupDue(value, now = new Date(), options = {}) {
  const normalized = normalizeBackupSettings(value, { home: options.home })
  if (!normalized.auto.enabled) return false
  const at = now instanceof Date ? now.getTime() : Date.parse(String(now))
  if (!Number.isFinite(at)) return false
  const anchor = normalized.lastRunAt ? Date.parse(normalized.lastRunAt) : NaN
  if (Number.isNaN(anchor)) return true
  return at >= anchor + normalized.auto.intervalHours * 3_600_000
}

function normalizeTurnSettings(value) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    enabled: raw.enabled !== false,
    keep: clampTurnKeep(raw.keep),
    lastAt: isoOrNull(raw.lastAt),
    lastReport: compactTurnReport(raw.lastReport),
  }
}

/**
 * Trim a stored per-turn report. It is written after every completed turn, so
 * it must stay tiny: a handful of fields and one bounded error string.
 */
export function compactTurnReport(report) {
  if (!report || typeof report !== 'object') return null
  return {
    ok: report.ok === true,
    at: isoOrNull(report.at) || new Date(0).toISOString(),
    turn: Number.isInteger(report.turn) ? report.turn : null,
    file: typeof report.file === 'string' ? report.file.slice(0, 500) : null,
    bytes: Number(report.bytes) || 0,
    live: report.live === true,
    pruned: Number(report.pruned) || 0,
    heatmap: report.heatmap && typeof report.heatmap === 'object'
      ? {
          ok: report.heatmap.ok === true,
          files: Number(report.heatmap.files) || 0,
          bytes: Number(report.heatmap.bytes) || 0,
          error: errorText(report.heatmap.error),
        }
      : null,
    error: errorText(report.error),
  }
}

/**
 * Trim a stored report so one pathological run cannot bloat settings.json. The
 * panel only needs the totals plus a few failing paths.
 */
export function compactBackupReport(report) {
  if (!report || typeof report !== 'object') return null
  const errors = Array.isArray(report.errors) ? report.errors.slice(0, MAX_BACKUP_ERRORS) : []
  const compact = {
    ok: report.ok === true,
    ranAt: isoOrNull(report.ranAt) || new Date(0).toISOString(),
    trigger: typeof report.trigger === 'string' ? report.trigger : 'manual',
    root: typeof report.root === 'string' ? report.root : '',
    snapshot: typeof report.snapshot === 'string' ? report.snapshot : null,
    dir: typeof report.dir === 'string' ? report.dir : null,
    files: Number(report.files) || 0,
    bytes: Number(report.bytes) || 0,
    skipped: Number(report.skipped) || 0,
    live: Number(report.live) || 0,
    durationMs: Number(report.durationMs) || 0,
    removed: Array.isArray(report.removed)
      ? report.removed
        .filter((name) => typeof name === 'string')
        .slice(0, 50)
        .map((name) => name.slice(0, 120))
      : [],
    errors: errors.map((item) => ({
      path: item && typeof item.path === 'string' ? item.path.slice(0, 300) : '',
      error: errorText(item && item.error),
    })),
    error: typeof report.error === 'string' ? report.error.slice(0, 300) : '',
  }
  if (Array.isArray(report.errors) && report.errors.length > MAX_BACKUP_ERRORS) {
    compact.truncatedErrors = report.errors.length - MAX_BACKUP_ERRORS
  }
  let text = JSON.stringify(compact)
  // Pruned names are the least valuable part of a report: give up those first,
  // keep the failing paths as long as the byte budget allows.
  while (Buffer.byteLength(text) > MAX_BACKUP_REPORT_CHARS && compact.removed.length > 0) {
    compact.removed.pop()
    compact.truncatedRemoved = (compact.truncatedRemoved || 0) + 1
    text = JSON.stringify(compact)
  }
  while (Buffer.byteLength(text) > MAX_BACKUP_REPORT_CHARS && compact.errors.length > 0) {
    compact.errors.pop()
    compact.truncatedErrors = (compact.truncatedErrors || 0) + 1
    text = JSON.stringify(compact)
  }
  return compact
}

/** Panel/route payload: the effective directory, both copy kinds and reports. */
export function backupStatus(settings, options = {}) {
  const normalized = normalizeBackupSettings(settings, { home: options.home })
  return {
    // The configured value ('' = default root), so the input can show it.
    path: normalized.path,
    root: normalized.path || defaultBackupRoot(),
    defaultPath: defaultBackupRoot(),
    keep: normalized.keep,
    auto: normalized.auto,
    nextRunAt: nextAutoBackupAt(settings, { home: options.home }),
    turns: normalized.turns,
    lastRunAt: normalized.lastRunAt,
    running: options.running === true,
    // Which session backend the home currently uses; the panel warns when the
    // opt-in SQLite provider means a snapshot carries no session log files.
    storage: typeof options.storage === 'string' && options.storage !== '' ? options.storage : 'unknown',
    lastReport: normalized.lastReport,
    openable: process.platform === 'win32',
    limits: {
      minKeep: BACKUP_MIN_KEEP,
      maxKeep: BACKUP_MAX_KEEP,
      minAutoHours: BACKUP_AUTO_MIN_HOURS,
      maxAutoHours: BACKUP_AUTO_MAX_HOURS,
      minTurnKeep: TURN_BACKUP_MIN_KEEP,
      maxTurnKeep: TURN_BACKUP_MAX_KEEP,
    },
  }
}

/** The local wall-clock stamp a snapshot directory is named after. */
export function snapshotStamp(date) {
  const value = date instanceof Date ? date : new Date()
  const pad = (number, size = 2) => String(number).padStart(size, '0')
  return `${value.getFullYear()}${pad(value.getMonth() + 1)}${pad(value.getDate())}`
    + `-${pad(value.getHours())}${pad(value.getMinutes())}${pad(value.getSeconds())}`
}

async function lstatOrNull(path) {
  try {
    return await lstat(path)
  } catch {
    return null
  }
}

async function readdirOrEmpty(path) {
  try {
    return await readdir(path, { withFileTypes: true })
  } catch {
    return []
  }
}

function posix(rel) {
  return rel.split(/[\\/]+/).join('/')
}

/**
 * Every file a snapshot contains, as `{ rel, abs, bytes, mtimeMs }` with `rel`
 * in POSIX form so the manifest is portable. Symbolic links are skipped: a link
 * can point anywhere, and a backup must not follow it out of the DSH home.
 *
 * `missing` lists only the optional sources that are not there; a fresh install
 * legitimately has no `AGENTS.md`.
 */
export async function listSources(home) {
  const root = resolve(String(home))
  const sources = []
  const missing = []

  async function addFile(rel, optional) {
    const abs = join(root, ...rel.split('/'))
    const info = await lstatOrNull(abs)
    if (!info || !info.isFile() || info.isSymbolicLink()) {
      if (optional) missing.push(rel)
      return
    }
    sources.push({ rel, abs, bytes: info.size, mtimeMs: info.mtimeMs })
  }

  async function walkSessions(dir, prefix, depth) {
    if (depth > MAX_SESSION_DEPTH) return
    for (const entry of await readdirOrEmpty(dir)) {
      if (entry.isSymbolicLink()) continue
      const abs = join(dir, entry.name)
      const rel = `${prefix}/${entry.name}`
      if (entry.isDirectory()) {
        await walkSessions(abs, rel, depth + 1)
        continue
      }
      if (!entry.isFile() || !SESSION_FILE.test(entry.name)) continue
      const info = await lstatOrNull(abs)
      if (!info || !info.isFile() || info.isSymbolicLink()) continue
      sources.push({ rel, abs, bytes: info.size, mtimeMs: info.mtimeMs })
    }
  }

  await addFile('storages/workspace.json', false)
  await addFile('AGENTS.md', true)
  await addFile('compression-tiers/settings.json', true)

  const cacheDir = join(root, 'storages', 'session_projcache', 'sessions')
  const cacheDirInfo = await lstatOrNull(cacheDir)
  if (cacheDirInfo && cacheDirInfo.isDirectory() && !cacheDirInfo.isSymbolicLink()) {
    for (const entry of await readdirOrEmpty(cacheDir)) {
      if (!entry.isFile() || entry.isSymbolicLink() || !entry.name.endsWith('.json')) continue
      const abs = join(cacheDir, entry.name)
      const info = await lstatOrNull(abs)
      if (!info || !info.isFile() || info.isSymbolicLink()) continue
      sources.push({
        rel: posix(join('storages', 'session_projcache', 'sessions', entry.name)),
        abs,
        bytes: info.size,
        mtimeMs: info.mtimeMs,
      })
    }
  }

  await walkSessions(join(root, 'sessions'), 'sessions', 0)
  sources.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0))
  return { sources, missing }
}

function hashFile(path) {
  return new Promise((resolvePromise, reject) => {
    const hash = createHash('sha256')
    const stream = createReadStream(path)
    stream.on('error', reject)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', () => resolvePromise(hash.digest('hex')))
  })
}

function pause(ms) {
  return new Promise((resolvePromise) => { setTimeout(resolvePromise, ms) })
}

/**
 * Copy one source. A live session log grows while it is read; when the size or
 * mtime moved during the copy the previous bytes are kept and one more attempt
 * is made. After the last attempt the file is still copied (a transcript that
 * is one event behind is better than none) and flagged `live`.
 */
async function copySource(source, destination, copy) {
  let live = false
  let copied = null
  let sourceMtime = source.mtimeMs
  for (let attempt = 0; attempt < COPY_ATTEMPTS; attempt += 1) {
    await copy(source.abs, destination)
    const after = await stat(source.abs)
    sourceMtime = after.mtimeMs
    copied = await stat(destination)
    const changed = after.size !== copied.size || after.mtimeMs !== source.mtimeMs
    if (changed) live = true
    if (!changed) break
    if (attempt + 1 < COPY_ATTEMPTS) await pause(COPY_RETRY_MS)
  }
  return { bytes: copied ? copied.size : 0, mtime: sourceMtime, live }
}

/** Directory under the backup root that mirrors the usage projection cache. */
export const HEATMAP_BACKUP_DIR = 'heatmap'

/**
 * Mirror the usage heatmap's source (`storages/session_projcache/sessions/*.json`)
 * into `<root>/heatmap/sessions/`. It is small (tens of KB), so every completed
 * turn refreshes one rolling copy; a full snapshot still carries it too.
 */
export async function copyProjectionCache(options = {}) {
  const report = { ok: false, files: 0, bytes: 0, error: '' }
  const home = typeof options.home === 'string' && options.home.trim() ? resolve(options.home) : ''
  const root = typeof options.root === 'string' && options.root.trim() ? resolve(options.root.trim()) : defaultBackupRoot()
  try {
    if (!home) throw new Error('heatmap backup needs a DSH home')
    if (pathWithin(home, root)) throw new Error(`backup directory must be outside the DSH home: ${root}`)
    const sourceDir = join(home, 'storages', 'session_projcache', 'sessions')
    const names = (await readdirOrEmpty(sourceDir))
      .filter((entry) => entry.isFile() && !entry.isSymbolicLink() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
    const destinationDir = join(root, HEATMAP_BACKUP_DIR, 'sessions')
    if (names.length === 0) {
      report.ok = true
      return report
    }
    await mkdir(destinationDir, { recursive: true })
    const copy = typeof options.copy === 'function' ? options.copy : copyFile
    let bytes = 0
    for (const name of names) {
      const source = join(sourceDir, name)
      await copy(source, join(destinationDir, name))
      const info = await stat(join(destinationDir, name))
      bytes += info.size
    }
    // Keep the mirror exact: a session removed from the cache should not linger
    // in the backup and later reappear in the heatmap.
    const keep = new Set(names)
    for (const entry of await readdirOrEmpty(destinationDir)) {
      if (entry.isFile() && entry.name.endsWith('.json') && !keep.has(entry.name)) {
        await rm(join(destinationDir, entry.name), { force: true })
      }
    }
    report.ok = true
    report.files = names.length
    report.bytes = bytes
  } catch (error) {
    report.error = errorText(error)
  }
  return report
}

/** Root of the per-turn transcript archive. */
export function turnBackupRoot(root) {
  return join(resolve(String(root)), TURN_BACKUP_DIR)
}

/**
 * Find one session's log directory: `<sessionRoot>/<project>/<sessionId>/`.
 * The project key is a lossy encoding of the cwd, so the directory is found by
 * scanning the root rather than by re-deriving it.
 */
export async function findSessionLog(sessionRoot, sessionId) {
  if (typeof sessionRoot !== 'string' || sessionRoot.trim() === '' || !SESSION_ID.test(sessionId)) return null
  for (const entry of await readdirOrEmpty(resolve(sessionRoot))) {
    if (!entry.isDirectory()) continue
    const dir = join(resolve(sessionRoot), entry.name, sessionId)
    const info = await lstatOrNull(dir)
    if (!info || !info.isDirectory() || info.isSymbolicLink()) continue
    for (const name of ['session.v4.jsonl', 'session.v4.jsonl.zstd']) {
      const file = join(dir, name)
      const fileInfo = await lstatOrNull(file)
      if (fileInfo && fileInfo.isFile() && !fileInfo.isSymbolicLink()) {
        return { dir, project: entry.name, file, name }
      }
    }
  }
  return null
}

/** Keep only the newest `keep` transcript copies of one session. */
export async function pruneTurnBackups(dir, keep) {
  const limit = clampTurnKeep(keep)
  const removed = []
  const failed = []
  const names = (await readdirOrEmpty(dir))
    .filter((entry) => entry.isFile() && TURN_FILE.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .reverse()
  for (const name of names.slice(limit)) {
    try {
      await rm(join(dir, name), { force: true })
      removed.push(name)
    } catch (error) {
      failed.push({ name, error: errorText(error) })
    }
  }
  return { removed, failed }
}

/**
 * Copy one session log after a completed turn into
 * `<root>/turns/<project>/<session>/<stamp>-turn-<n>.jsonl[.zstd]`, then prune
 * that session's copies. Never throws: the caller stores the returned report.
 */
export async function copyTurnBackup(options = {}) {
  const started = Date.now()
  const now = options.now instanceof Date ? options.now : new Date()
  const turn = Number.isInteger(options.turn) ? options.turn : null
  const report = {
    ok: false,
    at: now.toISOString(),
    turn,
    file: null,
    bytes: 0,
    live: false,
    pruned: 0,
    error: '',
    durationMs: 0,
  }
  const home = typeof options.home === 'string' && options.home.trim() ? resolve(options.home) : ''
  const root = typeof options.root === 'string' && options.root.trim() ? resolve(options.root.trim()) : defaultBackupRoot()
  const sessionRoot = typeof options.sessionRoot === 'string' && options.sessionRoot.trim() ? resolve(options.sessionRoot) : ''
  const sessionId = typeof options.sessionId === 'string' ? options.sessionId : ''
  try {
    if (!home) throw new Error('turn backup needs a DSH home')
    if (!SESSION_ID.test(sessionId)) throw new Error(`invalid session id: ${JSON.stringify(sessionId)}`)
    if (!sessionRoot) throw new Error('turn backup needs a session root')
    if (pathWithin(home, root)) throw new Error(`backup directory must be outside the DSH home: ${root}`)
    const found = await findSessionLog(sessionRoot, sessionId)
    if (!found) throw new Error(`no session log found for ${sessionId}`)
    const destinationDir = join(root, TURN_BACKUP_DIR, found.project, sessionId)
    await mkdir(destinationDir, { recursive: true })
    const stamp = `${snapshotStamp(now)}-${String(now.getMilliseconds()).padStart(3, '0')}`
    const extension = found.name.endsWith('.zstd') ? '.jsonl.zstd' : '.jsonl'
    const base = `${stamp}-turn-${turn === null ? 0 : turn}${extension}`
    let destination = join(destinationDir, base)
    for (let suffix = 1; await lstatOrNull(destination); suffix += 1) {
      destination = join(destinationDir, `${stamp}-turn-${turn === null ? 0 : turn}-${suffix}${extension}`)
    }
    const sourceInfo = await stat(found.file)
    const copied = await copySource({ abs: found.file, mtimeMs: sourceInfo.mtimeMs }, destination, typeof options.copy === 'function' ? options.copy : copyFile)
    const pruned = await pruneTurnBackups(destinationDir, options.keep)
    report.ok = true
    report.file = destination
    report.bytes = copied.bytes
    report.live = copied.live
    report.pruned = pruned.removed.length
    if (pruned.failed.length > 0) report.error = `rotation failed for ${pruned.failed.length} file(s)`
  } catch (error) {
    report.error = errorText(error)
  }
  report.durationMs = Date.now() - started
  return report
}

function baseReport(now, trigger) {
  return {
    ok: false,
    ranAt: now.toISOString(),
    trigger: typeof trigger === 'string' ? trigger : 'manual',
    root: '',
    snapshot: null,
    dir: null,
    files: 0,
    bytes: 0,
    skipped: 0,
    live: 0,
    removed: [],
    durationMs: 0,
    error: '',
    errors: [],
  }
}

async function uniqueSnapshotDir(root, base) {
  let candidate = join(root, base)
  if (!(await lstatOrNull(candidate))) return candidate
  for (let suffix = 1; suffix < 1000; suffix += 1) {
    candidate = join(root, `${base}-${suffix}`)
    if (!(await lstatOrNull(candidate))) return candidate
  }
  throw new Error('could not find a free snapshot directory name')
}

/** A manifest only counts when it declares exactly this backup kind and format. */
export async function readSnapshotManifest(dir) {
  try {
    const text = await readFile(join(dir, 'manifest.json'), 'utf8')
    const manifest = JSON.parse(text.replace(/^\uFEFF/, ''))
    if (!manifest || typeof manifest !== 'object') return null
    if (manifest.kind !== BACKUP_KIND || manifest.format !== BACKUP_FORMAT) return null
    return manifest
  } catch {
    return null
  }
}

async function entriesOf(root) {
  const info = await lstatOrNull(root)
  if (!info || !info.isDirectory()) return []
  return readdirOrEmpty(root)
}

/**
 * Snapshots newest first. A directory is only listed when its name matches and
 * its manifest is ours; anything else in the backup directory belongs to the
 * user and is never reported or deleted.
 */
export async function listSnapshots(root, options = {}) {
  if (typeof root !== 'string' || !root.trim()) return []
  const dir = resolve(root)
  const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 100
  const snapshots = []
  for (const entry of await entriesOf(dir)) {
    if (!entry.isDirectory() || !SNAPSHOT_NAME.test(entry.name)) continue
    const snapshotDir = join(dir, entry.name)
    const manifest = await readSnapshotManifest(snapshotDir)
    if (!manifest) continue
    const counts = manifest.counts && typeof manifest.counts === 'object' ? manifest.counts : {}
    snapshots.push({
      name: entry.name,
      dir: snapshotDir,
      createdAt: typeof manifest.createdAt === 'string' ? manifest.createdAt : '',
      files: Number(counts.files) || 0,
      bytes: Number(counts.bytes) || 0,
      live: Number(counts.live) || 0,
      errors: Number(counts.errors) || 0,
      pluginVersion: typeof manifest.pluginVersion === 'string' ? manifest.pluginVersion : '',
    })
  }
  snapshots.sort((a, b) => (a.name < b.name ? 1 : a.name > b.name ? -1 : 0))
  return snapshots.slice(0, limit)
}

/**
 * Delete everything past the newest `keep` snapshots. Only a directory that
 * both matches the name and carries our manifest is touched, and the snapshot
 * just written is never a candidate.
 */
export async function pruneSnapshots(root, keep, options = {}) {
  const limit = clampKeep(keep)
  const protect = typeof options.protect === 'string' ? options.protect : ''
  const removed = []
  const failed = []
  const snapshots = await listSnapshots(root, { limit: 10_000 })
  for (const snapshot of snapshots.slice(limit)) {
    if (snapshot.name === protect) continue
    try {
      await rm(snapshot.dir, { recursive: true, force: true, maxRetries: 2 })
      removed.push(snapshot.name)
    } catch (error) {
      failed.push({ name: snapshot.name, error: errorText(error) })
    }
  }
  return { removed, failed }
}

/**
 * Take one snapshot. Never throws for a filesystem or configuration failure:
 * the returned report carries `ok` and `error`, because a scheduled run has to
 * persist the failure instead of losing it.
 */
export async function runBackup(options = {}) {
  const started = Date.now()
  const now = options.now instanceof Date ? options.now : new Date()
  const report = baseReport(now, options.trigger)
  const keep = clampKeep(options.keep)
  const copy = typeof options.copy === 'function' ? options.copy : copyFile
  const home = typeof options.home === 'string' && options.home.trim() ? resolve(options.home) : ''
  const root = typeof options.root === 'string' && options.root.trim()
    ? resolve(options.root.trim())
    : defaultBackupRoot()
  report.root = root
  if (!home) {
    report.error = 'backup needs a DSH home'
    report.durationMs = Date.now() - started
    return report
  }
  const homeInfo = await lstatOrNull(home)
  if (!homeInfo || !homeInfo.isDirectory()) {
    report.error = `DSH home not found: ${home}`
    report.durationMs = Date.now() - started
    return report
  }
  if (pathWithin(home, root)) {
    report.error = `backup directory must be outside the DSH home: ${root}`
    report.durationMs = Date.now() - started
    return report
  }

  const { sources, missing } = await listSources(home)
  report.skipped = missing.length
  if (sources.length === 0) {
    report.error = 'no workspace or session files to back up'
    report.durationMs = Date.now() - started
    return report
  }

  let staging = ''
  try {
    await mkdir(root, { recursive: true })
    const target = await uniqueSnapshotDir(root, `${BACKUP_SNAPSHOT_PREFIX}${snapshotStamp(now)}`)
    staging = join(root, `.staging-${process.pid}-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`)
    await mkdir(staging, { recursive: true })
    const items = []
    const errors = []
    for (const source of sources) {
      const destination = join(staging, ...source.rel.split('/'))
      try {
        await mkdir(dirname(destination), { recursive: true })
        const copied = await copySource(source, destination, copy)
        items.push({
          path: posix(source.rel),
          bytes: copied.bytes,
          mtime: new Date(copied.mtime).toISOString(),
          sha256: await hashFile(destination),
          live: copied.live,
        })
      } catch (error) {
        errors.push({ path: posix(source.rel), error: errorText(error) })
      }
    }
    const counts = {
      files: items.length,
      bytes: items.reduce((sum, item) => sum + item.bytes, 0),
      live: items.filter((item) => item.live).length,
      errors: errors.length,
      skipped: missing.length,
    }
    const manifest = {
      kind: BACKUP_KIND,
      format: BACKUP_FORMAT,
      createdAt: now.toISOString(),
      home,
      root,
      pluginVersion: typeof options.pluginVersion === 'string' ? options.pluginVersion : '',
      counts,
      items,
      errors,
    }
    await writeFile(join(staging, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
    await rename(staging, target)
    staging = ''
    report.snapshot = basename(target)
    report.dir = target
    report.files = items.length
    report.bytes = counts.bytes
    report.live = counts.live
    report.errors = errors
    report.ok = errors.length === 0 && items.length > 0
    if (!report.ok) {
      report.error = errors.length === 0 ? 'no files could be copied' : `${errors.length} file(s) could not be copied`
    }
    // Rotation is housekeeping: it runs after every committed snapshot, and a
    // locked old snapshot is reported without turning this backup into a failure.
    try {
      const pruned = await pruneSnapshots(root, keep, { protect: report.snapshot })
      report.removed = pruned.removed
      for (const failure of pruned.failed) {
        report.errors.push({ path: failure.name, error: failure.error })
      }
    } catch (error) {
      report.errors.push({ path: 'rotation', error: errorText(error) })
    }
  } catch (error) {
    report.error = errorText(error)
    if (staging) {
      try {
        await rm(staging, { recursive: true, force: true, maxRetries: 2 })
      } catch {
        // A leftover staging directory is not a snapshot and is ignored.
      }
    }
  }
  report.durationMs = Date.now() - started
  return report
}

/** Open the backup directory in Explorer; only Windows is supported. */
export function openBackupRoot(root) {
  if (process.platform !== 'win32') {
    const error = new Error('opening the backup directory is only supported on Windows')
    error.status = 400
    throw error
  }
  mkdirSync(root, { recursive: true })
  openFolder(root)
}

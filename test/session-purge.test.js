import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  SessionPurger,
  SESSION_ID_PATTERN,
  descendants,
  forkDescendants,
  readSessionHeader,
} from '../src/session-purge.js'

const PROJECT = '--D-demo-project--'

function makeHome() {
  return mkdtempSync(join(tmpdir(), 'ct-purge-'))
}

/** Write one session directory with a plain JSONL header. */
function makeSession(root, id, header = {}, project = PROJECT) {
  const dir = join(root, project, id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'session.v4.jsonl'), `${JSON.stringify({ id, cwd: 'D:\\demo', createdAt: 1, ...header })}\n`)
  return dir
}

function makePurger(home, options = {}) {
  const events = []
  const parallelCalls = []
  const detachedWorkspaces = []
  const attachedWorkspaces = []
  const archiveCalls = []
  const pinCalls = []
  const cacheDeletes = []
  const storeDetaches = []
  const projectionCalls = []
  const workspace = {
    id: 'ws1',
    path: 'D:\\demo',
    sessionIds: [...(options.workspaceSessions || [])],
    async detachSession(id) {
      this.sessionIds = this.sessionIds.filter((value) => value !== id)
      detachedWorkspaces.push(id)
    },
    async attachSession(id) {
      if (!this.sessionIds.includes(id)) this.sessionIds.push(id)
      attachedWorkspaces.push(id)
    },
  }
  const registry = {
    workspaces: [workspace],
    archivedSessionIds: [...(options.archived || [])],
    pinnedSessionIds: [...(options.pinned || [])],
    list() {
      return this.workspaces
    },
    async resolveByPath(path) {
      return this.workspaces.find((candidate) => candidate.path === path)
    },
    async unarchiveSession(id) {
      archiveCalls.push(id)
      this.archivedSessionIds = this.archivedSessionIds.filter((value) => value !== id)
    },
    async unpinSession(id) {
      pinCalls.push(id)
      this.pinnedSessionIds = this.pinnedSessionIds.filter((value) => value !== id)
    },
  }
  const sessions = options.sessions === undefined
    ? {
        get() { return undefined },
        store: { get() { return undefined } },
      }
    : options.sessions
  const services = new Map([
    ['workspaceRegistry', registry],
    ['sessions', sessions],
    ['agents', { get() { return undefined } }],
    [
      'sessionProjectionCache',
      {
        cachedSnapshot(header, keys) {
          if (!options.titles || typeof options.titles[header.id] !== 'string') return undefined
          const values = {}
          for (const key of keys) if (key === 'title') values.title = options.titles[header.id]
          return { asOfSeq: 3, values }
        },
      },
    ],
    [
      'storageDomain',
      {
        get(domain) {
          return {
            table(table) {
              return {
                async delete(id) {
                  cacheDeletes.push({ domain, table, id })
                },
              }
            },
          }
        },
      },
    ],
  ])
  services.set('sessionPersistence', {
    root: options.root === undefined ? join(home, 'sessions') : options.root,
    ...(options.compactStorage === true ? { compactStorage() {} } : {}),
    async list() {
      return (options.headers || []).map((header) => ({ header }))
    },
  })
  // DSH 0.3.0 moved the zero-I/O projection read onto `sessionProjections`;
  // `projections: false` reproduces a 0.2.2 host that only has the cache face.
  if (options.projections !== false) {
    services.set('sessionProjections', {
      getProjectionsFromCache(header, keys, readOptions) {
        projectionCalls.push({
          id: header.id,
          keys: Array.isArray(keys) ? [...keys] : [],
          lowerFormat: readOptions?.acceptLowerFormatVersion === true,
        })
        if (!options.titles || typeof options.titles[header.id] !== 'string') return undefined
        const onlyLower = Array.isArray(options.onlyLowerFormat) && options.onlyLowerFormat.includes(header.id)
        if (onlyLower && readOptions?.acceptLowerFormatVersion !== true) return undefined
        const values = {}
        for (const key of keys || []) if (key === 'title') values.title = options.titles[header.id]
        return { asOfSeq: 7, values }
      },
    })
  }
  const base = {
    get(name) {
      return services.get(name)
    },
    emit(name, payload) {
      events.push({ name, payload })
    },
    async parallel(name, payload) {
      parallelCalls.push({ name, payload })
    },
  }
  // Cordis throws when a service is read from a context that never injected it
  // ("cannot get property … without inject"), so the fake mirrors that instead
  // of handing back `undefined`: a direct `ctx.sessionPersistence` must fail here
  // exactly like it did in the real host.
  const ctx = new Proxy(base, {
    get(target, prop, receiver) {
      if (prop in target) return Reflect.get(target, prop, receiver)
      if (typeof prop === 'string' && /^[a-z][A-Za-z0-9]*$/.test(prop)) {
        throw new Error(`cannot get property "${prop}" without inject`)
      }
      return undefined
    },
  })
  const purger = new SessionPurger({ ctx, home, trace: () => {} })
  return {
    purger,
    workspace,
    registry,
    events,
    parallelCalls,
    detachedWorkspaces,
    attachedWorkspaces,
    archiveCalls,
    pinCalls,
    cacheDeletes,
    storeDetaches,
    projectionCalls,
  }
}

function headersOf(records) {
  return records.map((record) => ({ createdAt: 1, cwd: 'D:\\demo', ...record }))
}

test('the subagent walk stops at forks and the fork walk stops at subagents', () => {
  const headers = new Map(headersOf([
    { id: 'root' },
    { id: 'sub1', parentSession: 'root', origin: 'subagent' },
    { id: 'sub2', parentSession: 'sub1', origin: 'subagent' },
    { id: 'fork1', parentSession: 'root' },
    { id: 'fork-sub', parentSession: 'fork1', origin: 'subagent' },
  ]).map((header) => [header.id, header]))
  assert.deepEqual(descendants(headers, 'root').map((header) => header.id), ['sub1', 'sub2'])
  assert.deepEqual(forkDescendants(headers, 'root').map((header) => header.id), ['fork1'])
})

test('a session id is only accepted as a plain path segment', () => {
  for (const good of ['abc', 'session-1_x.y', 'A'.repeat(200)]) assert.equal(SESSION_ID_PATTERN.test(good), true)
  for (const bad of ['', '../x', 'a/b', 'a\\b', 'x y', 'a'.repeat(201)]) assert.equal(SESSION_ID_PATTERN.test(bad), false)
})

test('the header is read back from an uncompressed log, and a broken one reads as undefined', async () => {
  const home = makeHome()
  try {
    const dir = makeSession(join(home, 'sessions'), 'alpha', { cwd: 'D:\\alpha' })
    assert.equal((await readSessionHeader(dir)).cwd, 'D:\\alpha')
    writeFileSync(join(dir, 'session.v4.jsonl'), 'not json\n')
    assert.equal(await readSessionHeader(dir), undefined)
    assert.equal(await readSessionHeader(join(home, 'sessions', 'missing')), undefined)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('plan refuses an unknown, malformed, caller-owned or rootless target', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    makeSession(root, 'alpha')
    const { purger } = makePurger(home, { headers: [{ id: 'alpha' }] })
    assert.equal((await purger.survey({})).code, 'invalid-request')
    assert.equal((await purger.survey({ sessionId: '../escape' })).code, 'invalid-request')
    assert.equal((await purger.survey({ sessionId: 'missing' })).code, 'unknown-session')
    assert.equal((await purger.survey({ sessionId: 'alpha', callerSessionId: 'alpha' })).code, 'caller-session')
    const rootless = new SessionPurger({
      ctx: {
        get(name) {
          if (name === 'sessionPersistence') {
            return { root: '', list: async () => [{ header: { id: 'alpha' } }] }
          }
          return undefined
        },
        emit() {},
        parallel() {},
      },
      home: '',
      trace: () => {},
    })
    assert.equal((await rootless.survey({ sessionId: 'alpha' })).code, 'no-sessions-root')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('plan reports the subagent bundle, the fork count, the directories and liveness', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    for (const id of ['root', 'sub', 'fork']) makeSession(root, id)
    const headers = headersOf([
      { id: 'root' },
      { id: 'sub', parentSession: 'root', origin: 'subagent' },
      { id: 'fork', parentSession: 'root' },
    ])
    const sessions = { get: (id) => (id === 'root' ? { detach() {} } : undefined), store: { get: () => undefined } }
    const { purger } = makePurger(home, { headers, sessions })
    const plan = (await purger.survey({ sessionId: 'root', includeSubagents: true })).plan
    assert.equal(plan.subagentCount, 1)
    assert.equal(plan.forkCount, 1)
    assert.equal(plan.targets.length, 2)
    assert.deepEqual(plan.targets.map((target) => target.id), ['root', 'sub'])
    assert.equal(plan.targets[0].live, true)
    assert.equal(plan.targets[1].live, false)
    assert.equal(plan.targets[0].directories.length, 1)
    assert.equal(plan.targets[0].directories[0], join(root, PROJECT, 'root'))
    const bare = (await purger.survey({ sessionId: 'root' })).plan
    assert.equal(bare.subagentCount, 0)
    assert.equal(bare.targets.length, 1)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('move detaches every workspace and renames the directory into the bin without deleting bytes', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    const directory = makeSession(root, 'alpha')
    const world = makePurger(home, {
      headers: [{ id: 'alpha' }],
      workspaceSessions: ['alpha', 'other'],
    })
    const report = await world.purger.execute((await world.purger.survey({ sessionId: 'alpha' })).plan)
    assert.deepEqual(world.detachedWorkspaces, ['alpha'])
    assert.equal(existsSync(directory), false)
    const binned = join(home, 'compression-tiers', 'session-trash', PROJECT, 'alpha')
    assert.equal(existsSync(join(binned, 'session.v4.jsonl')), true)
    assert.equal(report.sessions[0].moved[0].to, binned)
    assert.equal(report.sessions[0].errors.length, 0)
    assert.match(report.notes.join(' '), /attachments/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('a live session is stopped and evicted before its files move; a cold one gets a removal notice', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    makeSession(root, 'live')
    makeSession(root, 'cold')
    const detaches = []
    const sessions = {
      get(id) { return id === 'live' ? { id } : undefined },
      store: { get(id) { return id === 'live' ? { detach() { detaches.push(id) } } : undefined } },
    }
    const world = makePurger(home, { headers: [{ id: 'live' }, { id: 'cold' }], sessions })
    await world.purger.execute((await world.purger.survey({ sessionId: 'live' })).plan)
    assert.deepEqual(detaches, ['live'])
    assert.equal(world.parallelCalls[0].name, 'workspace/session-stop')
    assert.equal(world.events.some((event) => event.name === 'api-session/removed' && event.payload === 'Cold'.toLowerCase()), false)
    await world.purger.execute((await world.purger.survey({ sessionId: 'cold' })).plan)
    assert.equal(world.events.some((event) => event.name === 'api-session/removed' && event.payload === 'cold'), true)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('list carries only binned rows, never a live session catalog', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    makeSession(root, 'visible', { cwd: 'D:\\demo' })
    makeSession(root, 'orphan-sub', { parentSession: 'gone', origin: 'subagent' })
    makeSession(root, 'orphan-fork', { parentSession: 'gone' })
    makeSession(root, 'hidden', { parentSession: 'visible', origin: 'subagent' })
    const binned = join(home, 'compression-tiers', 'session-trash', PROJECT, 'binned')
    mkdirSync(binned, { recursive: true })
    writeFileSync(join(binned, 'session.v4.jsonl'), `${JSON.stringify({ id: 'binned', cwd: 'D:\\demo', createdAt: 1 })}\n`)
    makeSession(root, 'binned', { cwd: 'D:\\demo' })
    // The binned subagent is still in the persistence catalog until DSH restarts,
    // so it would otherwise appear twice: in the bin and in the orphan sweep.
    const headers = headersOf([
      { id: 'visible', cwd: 'D:\\demo' },
      { id: 'orphan-sub', parentSession: 'gone', origin: 'subagent' },
      { id: 'orphan-fork', parentSession: 'gone' },
      { id: 'hidden', parentSession: 'visible', origin: 'subagent' },
      { id: 'binned', parentSession: 'gone', origin: 'subagent' },
    ])
    const world = makePurger(home, { headers, titles: { visible: 'Visible title', binned: 'Binned title' } })
    const payload = await world.purger.list()
    assert.equal(payload.trashRoot, join(home, 'compression-tiers', 'session-trash'))
    assert.equal(payload.sessionsRoot, root)
    assert.deepEqual(payload.pending.map((entry) => entry.id), ['binned'])
    assert.equal(payload.pending[0].title, 'Binned title')
    // Same createdAt, so the id breaks the tie; the binned id is not repeated.
    assert.deepEqual(payload.orphans.map((entry) => entry.id), ['orphan-fork', 'orphan-sub'])
    assert.deepEqual(payload.orphans.map((entry) => entry.kind), ['fork', 'subagent'])
    // The bin lists deleted sessions only: no live catalog rides along, so a
    // session that still exists in DSH can never show up as a bin row.
    assert.equal('sessions' in payload, false, 'the payload carries no live session catalog')
    const rows = JSON.stringify(payload.pending) + JSON.stringify(payload.orphans)
    for (const id of ['visible', 'hidden']) {
      assert.equal(rows.includes(id), false, `${id} still lives in DSH and must not be a bin row`)
    }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('restore puts the directory back, re-attaches the workspace and announces the row', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    makeSession(root, 'alpha', { cwd: 'D:\\demo' })
    const world = makePurger(home, { headers: [{ id: 'alpha', cwd: 'D:\\demo' }] })
    await world.purger.execute((await world.purger.survey({ sessionId: 'alpha' })).plan)
    world.registry.workspaces[0].sessionIds = []
    const entry = (await world.purger.scanBin())[0]
    const restoredTo = await world.purger.restore(entry)
    assert.equal(restoredTo, join(root, PROJECT, 'alpha'))
    assert.equal(existsSync(join(restoredTo, 'session.v4.jsonl')), true)
    assert.deepEqual(world.attachedWorkspaces, ['alpha'])
    const added = world.events.find((event) => event.name === 'api-session/added')
    assert.equal(added.payload.sessionId, 'alpha')
    assert.equal(added.payload.cwd, 'D:\\demo')
    assert.equal(added.payload.running, false)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('a binned row reads the projection registry first, then the lower-format probe (DSH 0.3.0)', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    makeSession(root, 'binned', { cwd: 'D:\\demo' })
    const binned = join(home, 'compression-tiers', 'session-trash', PROJECT, 'binned')
    mkdirSync(binned, { recursive: true })
    writeFileSync(join(binned, 'session.v4.jsonl'), `${JSON.stringify({ id: 'binned', cwd: 'D:\\demo', createdAt: 1 })}\n`)
    const world = makePurger(home, {
      headers: headersOf([{ id: 'binned' }]),
      titles: { binned: 'Binned title' },
      onlyLowerFormat: ['binned'],
    })
    const payload = await world.purger.list()
    assert.equal(payload.pending[0].title, 'Binned title')
    // Current format first, then `acceptLowerFormatVersion` for the title row.
    assert.deepEqual(world.projectionCalls.map((call) => call.lowerFormat), [false, true])
    assert.deepEqual(world.projectionCalls[1].keys, ['title'])
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('a 0.2.2 host without the projection registry still reads the cache face', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    makeSession(root, 'binned', { cwd: 'D:\\demo' })
    const binned = join(home, 'compression-tiers', 'session-trash', PROJECT, 'binned')
    mkdirSync(binned, { recursive: true })
    writeFileSync(join(binned, 'session.v4.jsonl'), `${JSON.stringify({ id: 'binned', cwd: 'D:\\demo', createdAt: 1 })}\n`)
    const world = makePurger(home, {
      headers: headersOf([{ id: 'binned' }]),
      titles: { binned: 'Binned title' },
      projections: false,
    })
    const payload = await world.purger.list()
    assert.equal(payload.pending[0].title, 'Binned title')
    assert.equal(world.projectionCalls.length, 0)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('empty really deletes the directory, the cache row, spill output and the archive/pin flags', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    makeSession(root, 'alpha')
    const suffix = createHash('sha256').update('alpha').digest('hex').slice(0, 12)
    const spillRoot = join(tmpdir(), `dsh-spill-${String(process.pid).padStart(6, '0').slice(-6)}`)
    const spillDir = join(spillRoot, `session-${suffix}`)
    mkdirSync(spillDir, { recursive: true })
    const world = makePurger(home, {
      headers: [{ id: 'alpha' }],
      archived: ['alpha'],
      pinned: ['alpha'],
    })
    await world.purger.execute((await world.purger.survey({ sessionId: 'alpha' })).plan)
    const result = await world.purger.empty()
    assert.deepEqual(result.purged, ['alpha'])
    assert.equal(result.errors.length, 0)
    assert.equal(existsSync(join(home, 'compression-tiers', 'session-trash', PROJECT, 'alpha')), false)
    assert.deepEqual(world.cacheDeletes.map((entry) => entry.id), ['alpha'])
    assert.deepEqual(world.archiveCalls, ['alpha'])
    assert.deepEqual(world.pinCalls, ['alpha'])
    assert.equal(existsSync(spillDir), false)
    // The empty project layer is pruned, the bin root is kept.
    assert.equal(existsSync(join(home, 'compression-tiers', 'session-trash')), true)
    assert.equal(existsSync(join(home, 'compression-tiers', 'session-trash', PROJECT)), false)
    rmSync(spillRoot, { recursive: true, force: true })
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('empty can be narrowed to one id and a start-up pass deletes whatever the bin holds', async () => {
  const home = makeHome()
  try {
    const root = join(home, 'sessions')
    makeSession(root, 'one')
    makeSession(root, 'two')
    const world = makePurger(home, { headers: [{ id: 'one' }, { id: 'two' }] })
    await world.purger.execute((await world.purger.survey({ sessionId: 'one' })).plan)
    await world.purger.execute((await world.purger.survey({ sessionId: 'two' })).plan)
    const narrowed = await world.purger.empty({ sessionIds: ['one'] })
    assert.deepEqual(narrowed.purged, ['one'])
    assert.deepEqual((await world.purger.scanBin()).map((entry) => entry.id), ['two'])
    const startup = await world.purger.purgePending()
    assert.deepEqual(startup.purged, ['two'])
    assert.deepEqual(world.purger.lastPurged, ['two'])
    assert.deepEqual(await world.purger.scanBin(), [])
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('a library-less context still lists the bin and never throws', async () => {
  const home = makeHome()
  try {
    const purger = new SessionPurger({ ctx: {}, home, trace: () => {} })
    const payload = await purger.list()
    assert.deepEqual(payload.pending, [])
    assert.deepEqual(payload.orphans, [])
    assert.equal('sessions' in payload, false)
    assert.equal(payload.sessionsRoot, join(home, 'sessions'))
    const rootless = new SessionPurger({ ctx: {}, home: '', trace: () => {} })
    assert.equal(rootless.sessionsRoot(), undefined)
    assert.equal(rootless.trashRoot(), '')
    const surveyed = await rootless.survey({ sessionId: 'x' })
    assert.equal(surveyed.code, 'unknown-session')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('a Cordis-strict context still reads persistence through get() instead of throwing', async () => {
  const home = makeHome()
  try {
    // 3.3.1 shipped `this.ctx.sessionPersistence`; the real host throws
    // `cannot get property "sessionPersistence" without inject` because the
    // plugin never injects that service. Reading through ctx.get() is the fix.
    const strict = new Proxy(
      {
        get() {
          return undefined
        },
        emit() {},
        async parallel() {},
      },
      {
        get(target, prop, receiver) {
          if (prop in target) return Reflect.get(target, prop, receiver)
          if (typeof prop === 'string' && /^[a-z][A-Za-z0-9]*$/.test(prop)) {
            throw new Error(`cannot get property "${prop}" without inject`)
          }
          return undefined
        },
      },
    )
    const purger = new SessionPurger({ ctx: strict, home, trace: () => {} })
    assert.equal(purger.sessionsRoot(), resolve(join(home, 'sessions')))
    const payload = await purger.list()
    assert.equal('sessions' in payload, false)
    assert.deepEqual(payload.pending, [])
    assert.deepEqual(payload.orphans, [])
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('the SQLite store is reported and refuses to move a session', async () => {
  const home = makeHome()
  try {
    const { purger } = makePurger(home, {
      compactStorage: true,
      headers: [{ id: 'alpha', cwd: 'D:\\demo', createdAt: 1 }],
    })
    const payload = await purger.list()
    assert.equal(payload.storage, 'sqlite')
    const refused = await purger.survey({ sessionId: 'alpha' })
    assert.equal(refused.ok, false)
    assert.equal(refused.code, 'sqlite-storage')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('the JSONL store keeps the JSONL layout and reports it', async () => {
  const home = makeHome()
  try {
    const { purger } = makePurger(home, {
      headers: [{ id: 'alpha', cwd: 'D:\\demo', createdAt: 1 }],
    })
    const payload = await purger.list()
    assert.equal(payload.storage, 'jsonl')
    const surveyed = await purger.survey({ sessionId: 'alpha' })
    assert.equal(surveyed.ok, true)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

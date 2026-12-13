import test from 'node:test'
import assert from 'node:assert/strict'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import {
  BACKUP_AUTO_DEFAULT_HOURS,
  BACKUP_DEFAULT_KEEP,
  BACKUP_FORMAT,
  BACKUP_KIND,
  TURN_BACKUP_DEFAULT_KEEP,
  autoBackupDue,
  backupStatus,
  compactBackupReport,
  copyProjectionCache,
  copyTurnBackup,
  defaultAutoBackupSettings,
  defaultBackupRoot,
  defaultBackupSettings,
  findSessionLog,
  listSnapshots,
  listSources,
  nextAutoBackupAt,
  normalizeBackupPath,
  normalizeBackupSettings,
  pathWithin,
  pruneSnapshots,
  pruneTurnBackups,
  readSnapshotManifest,
  resolveBackupRoot,
  runBackup,
  snapshotStamp,
} from '../src/backup.js'

function tempBase() {
  return mkdtempSync(join(tmpdir(), 'dsh-backup-'))
}

/** A DSH home with every source the snapshot is supposed to carry. */
function makeHome(base) {
  const home = join(base, '.dsh')
  mkdirSync(join(home, 'storages', 'session_projcache', 'sessions'), { recursive: true })
  mkdirSync(join(home, 'sessions', '--ws--', 'session-a'), { recursive: true })
  mkdirSync(join(home, 'compression-tiers'), { recursive: true })
  writeFileSync(join(home, 'storages', 'workspace.json'), '{"version":2}')
  writeFileSync(join(home, 'AGENTS.md'), 'rules\n')
  writeFileSync(join(home, 'compression-tiers', 'settings.json'), '{"level":"max"}')
  writeFileSync(join(home, 'storages', 'session_projcache', 'sessions', 'session-a.json'), '{"id":"session-a"}')
  writeFileSync(join(home, 'sessions', '--ws--', 'session-a', 'session.v4.jsonl.zstd'), 'session-bytes')
  return home
}

test('a backup directory must be absolute and outside the DSH home', () => {
  const home = join(tmpdir(), 'dsh-home')
  assert.equal(normalizeBackupPath('', { home }), '')
  assert.equal(normalizeBackupPath('   ', { home }), '')
  assert.equal(normalizeBackupPath('relative/dir', { home }), '')
  assert.equal(normalizeBackupPath(join(home, 'backups'), { home }), '')
  assert.equal(normalizeBackupPath(home, { home }), '')
  const outside = join(tmpdir(), 'dsh-backups-outside')
  assert.equal(normalizeBackupPath(outside, { home }), resolve(outside))
  // Containment is case-insensitive on Windows, like the filesystem is.
  if (process.platform === 'win32') {
    assert.equal(normalizeBackupPath(join(home.toUpperCase(), 'nested'), { home }), '')
  }
  assert.equal(pathWithin(home, join(home, 'a')), true)
  assert.equal(pathWithin(home, home), true)
  assert.equal(pathWithin(home, join(home, '..', 'elsewhere')), false)
})

test('backup settings default to per-turn copies and clamp both keeps', () => {
  assert.deepEqual(defaultBackupSettings(), {
    path: '',
    keep: BACKUP_DEFAULT_KEEP,
    auto: { enabled: true, intervalHours: BACKUP_AUTO_DEFAULT_HOURS },
    turns: { enabled: true, keep: TURN_BACKUP_DEFAULT_KEEP, lastAt: null, lastReport: null },
    lastRunAt: null,
    lastReport: null,
  })
  assert.deepEqual(defaultAutoBackupSettings(), { enabled: true, intervalHours: BACKUP_AUTO_DEFAULT_HOURS })
  const home = join(tmpdir(), 'dsh-home')
  const clamped = normalizeBackupSettings({ keep: 0, turns: { keep: 0 } }, { home })
  assert.equal(clamped.keep, 1)
  assert.equal(clamped.turns.keep, 1)
  const wide = normalizeBackupSettings({ keep: 99, turns: { keep: 999 } }, { home })
  assert.equal(wide.keep, 30)
  assert.equal(wide.turns.keep, 200)
  const defaulted = normalizeBackupSettings({ keep: 2.6, turns: { keep: 'nope' } }, { home })
  assert.equal(defaulted.keep, 3)
  assert.equal(defaulted.turns.keep, TURN_BACKUP_DEFAULT_KEEP)
  // Per-turn copies are on unless explicitly turned off.
  assert.equal(normalizeBackupSettings({ turns: { enabled: 'no' } }).turns.enabled, true)
  assert.equal(normalizeBackupSettings({ turns: { enabled: false } }).turns.enabled, false)
  // A path inside the DSH home normalizes back to the default root.
  assert.equal(normalizeBackupSettings({ path: join(home, 'snapshots') }, { home }).path, '')
  assert.equal(normalizeBackupSettings({}, { home }).lastRunAt, null)
  // The old interval schedule fields are simply dropped.
  const legacy = normalizeBackupSettings({ enabled: false, intervalHours: 3 }, { home })
  assert.equal('enabled' in legacy, false)
  assert.equal('intervalHours' in legacy, false)
  // 3.22.0: the schedule lives in its own block and clamps to 1–168 hours.
  assert.equal(legacy.auto.enabled, true)
  assert.equal(legacy.auto.intervalHours, BACKUP_AUTO_DEFAULT_HOURS)
  assert.equal(normalizeBackupSettings({ auto: { intervalHours: 0 } }).auto.intervalHours, 1)
  assert.equal(normalizeBackupSettings({ auto: { intervalHours: 999 } }).auto.intervalHours, 168)
  assert.equal(normalizeBackupSettings({ auto: { intervalHours: 'nope' } }).auto.intervalHours, BACKUP_AUTO_DEFAULT_HOURS)
  assert.equal(normalizeBackupSettings({ auto: { intervalHours: 2.6 } }).auto.intervalHours, 3)
  assert.equal(normalizeBackupSettings({ auto: { enabled: 'no' } }).auto.enabled, true)
  assert.equal(normalizeBackupSettings({ auto: { enabled: false } }).auto.enabled, false)
})

test('the automatic snapshot is due after the interval, measured from any snapshot', () => {
  const home = join(tmpdir(), 'dsh-home')
  const lastRunAt = '2026-12-13T00:00:00.000Z'
  // Never ran: due immediately, and there is no next time to paint yet.
  assert.equal(autoBackupDue({}, new Date()), true)
  assert.equal(nextAutoBackupAt({}), null)
  assert.equal(autoBackupDue({ auto: { enabled: false } }, new Date()), false)
  // A snapshot of any kind (manual or automatic) defers the next one.
  const daily = { lastRunAt, auto: { enabled: true, intervalHours: 24 } }
  assert.equal(nextAutoBackupAt(daily, { home }), '2026-12-14T00:00:00.000Z')
  assert.equal(autoBackupDue(daily, new Date('2026-12-13T23:59:00.000Z')), false)
  assert.equal(autoBackupDue(daily, new Date('2026-12-14T00:00:00.000Z')), true)
  assert.equal(autoBackupDue(daily, new Date('2026-12-20T00:00:00.000Z')), true)
  // Weekly, and off entirely.
  const weekly = { lastRunAt, auto: { enabled: true, intervalHours: 168 } }
  assert.equal(nextAutoBackupAt(weekly), '2026-12-20T00:00:00.000Z')
  assert.equal(autoBackupDue(weekly, new Date('2026-12-19T00:00:00.000Z')), false)
  assert.equal(autoBackupDue(weekly, new Date('2026-12-20T00:00:00.000Z')), true)
  assert.equal(nextAutoBackupAt({ ...weekly, auto: { enabled: false, intervalHours: 168 } }), null)
  assert.equal(autoBackupDue({ ...weekly, auto: { enabled: false, intervalHours: 168 } }, new Date('2027-01-01T00:00:00.000Z')), false)
  // An unusable clock never starts a run.
  assert.equal(autoBackupDue(daily, 'garbage'), false)
})

test('a snapshot directory is stamped with local wall-clock time', () => {
  assert.equal(snapshotStamp(new Date(2026, 0, 2, 3, 4, 5)), '20260102-030405')
})

test('snapshot sources are the registry, the session logs and the projection cache', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const { sources, missing } = await listSources(home)
    assert.deepEqual(sources.map((source) => source.rel), [
      'AGENTS.md',
      'compression-tiers/settings.json',
      'sessions/--ws--/session-a/session.v4.jsonl.zstd',
      'storages/session_projcache/sessions/session-a.json',
      'storages/workspace.json',
    ])
    assert.deepEqual(missing, [])
    // Optional sources are reported missing, not invented.
    rmSync(join(home, 'AGENTS.md'))
    const second = await listSources(home)
    assert.deepEqual(second.missing, ['AGENTS.md'])
    assert.equal(second.sources.some((source) => source.rel === 'AGENTS.md'), false)
    // Credentials and browser data are never part of the list.
    writeFileSync(join(home, '.credentials.yaml'), 'token: secret\n')
    mkdirSync(join(home, 'profiles'), { recursive: true })
    const third = await listSources(home)
    assert.equal(third.sources.some((source) => /credentials|profiles/.test(source.rel)), false)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('symbolic links inside the session tree are skipped', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const outside = join(base, 'outside.jsonl')
    writeFileSync(outside, 'not yours')
    const linkDir = join(home, 'sessions', '--ws--', 'session-b')
    mkdirSync(linkDir, { recursive: true })
    let linked = true
    try {
      symlinkSync(outside, join(linkDir, 'session.v4.jsonl.zstd'))
    } catch {
      linked = false
    }
    if (linked) {
      const { sources } = await listSources(home)
      assert.equal(sources.some((source) => source.rel.includes('session-b')), false)
      assert.equal(sources.some((source) => source.abs === outside), false)
    }
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('one run writes a complete snapshot with a manifest and copies the bytes', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const root = join(base, 'backups')
    const report = await runBackup({
      home,
      root,
      now: new Date(2026, 10, 29, 10, 15, 0),
      keep: 7,
      pluginVersion: '3.1.0',
      trigger: 'manual',
    })
    assert.equal(report.ok, true)
    assert.equal(report.snapshot, 'backup-20261129-101500')
    assert.equal(report.files, 5)
    assert.equal(report.errors.length, 0)
    assert.equal(report.bytes > 0, true)
    const dir = join(root, report.snapshot)
    assert.equal(
      readFileSync(join(dir, 'sessions', '--ws--', 'session-a', 'session.v4.jsonl.zstd'), 'utf8'),
      'session-bytes',
    )
    assert.equal(readFileSync(join(dir, 'storages', 'workspace.json'), 'utf8'), '{"version":2}')
    const manifest = await readSnapshotManifest(dir)
    assert.equal(manifest.kind, BACKUP_KIND)
    assert.equal(manifest.format, BACKUP_FORMAT)
    assert.equal(manifest.createdAt, new Date(2026, 10, 29, 10, 15, 0).toISOString())
    assert.equal(manifest.counts.files, 5)
    assert.equal(manifest.counts.live, 0)
    assert.equal(manifest.counts.errors, 0)
    assert.equal(manifest.counts.bytes, report.bytes)
    assert.equal(manifest.pluginVersion, '3.1.0')
    assert.equal(manifest.items.length, 5)
    assert.match(manifest.items[0].sha256, /^[0-9a-f]{64}$/)
    // The staging directory is renamed away, never left behind.
    assert.equal(readdirSync(root).some((name) => name.startsWith('.staging-')), false)
    // A second run in the same second gets a suffix instead of overwriting.
    const again = await runBackup({ home, root, now: new Date(2026, 10, 29, 10, 15, 0), keep: 7 })
    assert.equal(again.snapshot, 'backup-20261129-101500-1')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('a session that grows while it is copied is retried and flagged live', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const root = join(base, 'backups')
    const session = join(home, 'sessions', '--ws--', 'session-a', 'session.v4.jsonl.zstd')
    let grew = false
    const report = await runBackup({
      home,
      root,
      copy: async (source, destination) => {
        await copyFile(source, destination)
        if (!grew && source.endsWith('session.v4.jsonl.zstd')) {
          grew = true
          appendFileSync(source, '+more')
        }
      },
    })
    assert.equal(grew, true)
    assert.equal(report.ok, true)
    assert.equal(report.live, 1)
    const manifest = await readSnapshotManifest(join(root, report.snapshot))
    const live = manifest.items.filter((item) => item.live === true)
    assert.equal(live.length, 1)
    assert.match(live[0].path, /session\.v4\.jsonl\.zstd$/)
    assert.equal(live[0].bytes, Buffer.byteLength('session-bytes+more'))
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('rotation keeps the newest snapshots and never touches foreign directories', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const root = join(base, 'backups')
    mkdirSync(root, { recursive: true })
    writeFileSync(join(root, 'notes.txt'), 'mine\n')
    // A directory with the snapshot name but no manifest belongs to the user.
    mkdirSync(join(root, 'backup-20200101-000000'), { recursive: true })
    writeFileSync(join(root, 'backup-20200101-000000', 'keep.txt'), 'keep\n')
    for (const hour of [8, 9, 10]) {
      const report = await runBackup({ home, root, keep: 2, now: new Date(2026, 10, 29, hour, 0, 0) })
      assert.equal(report.ok, true)
    }
    const names = (await listSnapshots(root)).map((snapshot) => snapshot.name)
    assert.deepEqual(names, ['backup-20261129-100000', 'backup-20261129-090000'])
    assert.equal(existsSync(join(root, 'notes.txt')), true)
    assert.equal(readFileSync(join(root, 'backup-20200101-000000', 'keep.txt'), 'utf8'), 'keep\n')
    // Pruning is the same rule called directly, and it protects the new one.
    const pruned = await pruneSnapshots(root, 1, { protect: names[0] })
    assert.deepEqual(pruned.removed, [names[1]])
    assert.deepEqual(pruned.failed, [])
    assert.deepEqual((await listSnapshots(root)).map((snapshot) => snapshot.name), [names[0]])
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('a missing home or a directory inside it fails the report instead of writing', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const missing = await runBackup({ home: join(base, 'nope'), root: join(base, 'b1') })
    assert.equal(missing.ok, false)
    assert.match(missing.error, /DSH home not found/)
    assert.equal(existsSync(join(base, 'b1')), false)
    const inside = await runBackup({ home, root: join(home, 'backups') })
    assert.equal(inside.ok, false)
    assert.match(inside.error, /outside the DSH home/)
    assert.equal(existsSync(join(home, 'backups')), false)
    const emptyHome = join(base, 'empty-home')
    mkdirSync(emptyHome)
    const empty = await runBackup({ home: emptyHome, root: join(base, 'b2') })
    assert.equal(empty.ok, false)
    assert.match(empty.error, /no workspace or session files/)
    assert.deepEqual(await listSnapshots(join(base, 'b2')), [])
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('the status payload names the directory, both keeps and the per-turn state', () => {
  const home = join(tmpdir(), 'dsh-home')
  const status = backupStatus(
    { path: '', keep: 3, lastRunAt: '2026-11-29T02:00:00.000Z', auto: { enabled: true, intervalHours: 12 }, turns: { enabled: false, keep: 20 } },
    { home },
  )
  assert.equal('enabled' in status, false)
  assert.equal('intervalHours' in status, false)
  assert.equal('nextAt' in status, false)
  assert.deepEqual(status.auto, { enabled: true, intervalHours: 12 })
  assert.equal(status.nextRunAt, '2026-11-29T14:00:00.000Z')
  assert.equal(status.root, defaultBackupRoot())
  assert.equal(status.defaultPath, defaultBackupRoot())
  assert.equal(status.keep, 3)
  assert.equal(status.turns.enabled, false)
  assert.equal(status.turns.keep, 20)
  assert.equal(status.running, false)
  assert.equal(status.limits.minTurnKeep, 1)
  assert.equal(status.limits.maxTurnKeep, 200)
  assert.equal(status.limits.minAutoHours, 1)
  assert.equal(status.limits.maxAutoHours, 168)
  assert.equal(backupStatus({ auto: { enabled: false } }, { home }).nextRunAt, null)
  const configured = backupStatus({ path: join(tmpdir(), 'my-backups') }, { home })
  assert.equal(configured.root, join(tmpdir(), 'my-backups'))
  assert.equal(resolveBackupRoot({ path: '' }, { home }), defaultBackupRoot())
  assert.equal(resolveBackupRoot({ path: join(tmpdir(), 'custom-root') }, { home }), join(tmpdir(), 'custom-root'))
})

test('the persisted report is bounded and keeps the failure reason', () => {
  const long = 'x'.repeat(500)
  const compact = compactBackupReport({
    ok: false,
    ranAt: '2026-11-29T00:00:00.000Z',
    trigger: 'schedule',
    root: 'D:/backups',
    error: long,
    errors: Array.from({ length: 25 }, (unused, index) => ({ path: `${long}-${index}`, error: long })),
    removed: Array.from({ length: 80 }, (unused, index) => `backup-${index}-${long}`),
  })
  assert.equal(compact.errors.length, 10)
  assert.equal(compact.truncatedErrors, 15)
  assert.equal(compact.error.length, 300)
  assert.equal(compact.removed.length <= 50, true)
  assert.equal(compact.truncatedRemoved > 0, true)
  assert.equal(Buffer.byteLength(JSON.stringify(compact)) <= 8000, true)
  assert.equal(compactBackupReport(null), null)
  assert.equal(compactBackupReport({ ranAt: 'garbage' }).ranAt, new Date(0).toISOString())
})

test('the backup status carries which session backend the home uses', () => {
  const home = mkdtempSync(join(tmpdir(), 'ct-backup-storage-'))
  try {
    assert.equal(backupStatus({}, { home }).storage, 'unknown')
    assert.equal(backupStatus({}, { home, storage: 'sqlite' }).storage, 'sqlite')
    assert.equal(backupStatus({}, { home, storage: 'jsonl' }).storage, 'jsonl')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('a completed turn copies only that session log and prunes older copies', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const root = join(base, 'backups')
    const sessionRoot = join(home, 'sessions')
    const options = { home, root, sessionRoot, sessionId: 'session-a', keep: 2 }
    const first = await copyTurnBackup({ ...options, turn: 1, now: new Date(2026, 0, 2, 3, 4, 5, 0) })
    assert.equal(first.ok, true)
    assert.equal(first.turn, 1)
    assert.equal(first.bytes, Buffer.byteLength('session-bytes'))
    const second = await copyTurnBackup({ ...options, turn: 2, now: new Date(2026, 0, 2, 3, 4, 6, 0) })
    const third = await copyTurnBackup({ ...options, turn: 3, now: new Date(2026, 0, 2, 3, 4, 7, 0) })
    assert.equal(second.ok, true)
    assert.equal(third.ok, true)
    const dir = join(root, 'turns', '--ws--', 'session-a')
    const names = readdirSync(dir).sort()
    assert.equal(names.length, 2, 'only the newest two turn copies remain')
    assert.match(names[0], /turn-2\.jsonl\.zstd$/)
    assert.match(names[1], /turn-3\.jsonl\.zstd$/)
    assert.equal(readFileSync(join(dir, names[1]), 'utf8'), 'session-bytes')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('the turn locator refuses unknown sessions and keeps the project directory', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const found = await findSessionLog(join(home, 'sessions'), 'session-a')
    assert.ok(found)
    assert.equal(found.project, '--ws--')
    assert.match(found.file, /session\.v4\.jsonl\.zstd$/)
    assert.equal(await findSessionLog(join(home, 'sessions'), '../escape'), null)
    assert.equal(await findSessionLog(join(home, 'sessions'), 'missing'), null)
    assert.equal(await findSessionLog('', 'session-a'), null)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('a turn copy refuses a root inside the home and an unknown session', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const inside = await copyTurnBackup({
      home,
      root: join(home, 'backups'),
      sessionRoot: join(home, 'sessions'),
      sessionId: 'session-a',
      turn: 1,
    })
    assert.equal(inside.ok, false)
    assert.match(inside.error, /outside the DSH home/)
    const missing = await copyTurnBackup({
      home,
      root: join(base, 'backups'),
      sessionRoot: join(home, 'sessions'),
      sessionId: 'missing',
      turn: 1,
    })
    assert.equal(missing.ok, false)
    assert.match(missing.error, /no session log found/)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('pruning turn copies only touches turn files', async () => {
  const base = tempBase()
  try {
    const dir = join(base, 'turns')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '20260102-030405-000-turn-1.jsonl.zstd'), 'a')
    writeFileSync(join(dir, '20260102-030406-000-turn-2.jsonl.zstd'), 'b')
    writeFileSync(join(dir, 'notes.txt'), 'do not delete')
    const pruned = await pruneTurnBackups(dir, 1)
    assert.deepEqual(pruned.removed, ['20260102-030405-000-turn-1.jsonl.zstd'])
    assert.deepEqual(readdirSync(dir).sort(), ['20260102-030406-000-turn-2.jsonl.zstd', 'notes.txt'])
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('the heatmap cache is mirrored and stale copies are removed', async () => {
  const base = tempBase()
  try {
    const home = makeHome(base)
    const root = join(base, 'backups')
    const first = await copyProjectionCache({ home, root })
    assert.equal(first.ok, true)
    assert.equal(first.files, 1)
    assert.equal(readFileSync(join(root, 'heatmap', 'sessions', 'session-a.json'), 'utf8'), '{"id":"session-a"}')
    writeFileSync(join(home, 'storages', 'session_projcache', 'sessions', 'session-b.json'), '{"id":"session-b"}')
    const second = await copyProjectionCache({ home, root })
    assert.equal(second.files, 2)
    rmSync(join(home, 'storages', 'session_projcache', 'sessions', 'session-b.json'))
    const third = await copyProjectionCache({ home, root })
    assert.equal(third.files, 1)
    assert.deepEqual(readdirSync(join(root, 'heatmap', 'sessions')), ['session-a.json'])
    const refused = await copyProjectionCache({ home, root: join(home, 'backups') })
    assert.equal(refused.ok, false)
    assert.match(refused.error, /outside the DSH home/)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

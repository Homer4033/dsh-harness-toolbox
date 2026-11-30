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
  BACKUP_CHECK_MS,
  BACKUP_DEFAULT_INTERVAL_HOURS,
  BACKUP_DEFAULT_KEEP,
  BACKUP_FORMAT,
  BACKUP_KIND,
  backupDue,
  backupStatus,
  compactBackupReport,
  defaultBackupRoot,
  defaultBackupSettings,
  listSnapshots,
  listSources,
  nextBackupAt,
  normalizeBackupPath,
  normalizeBackupSettings,
  pathWithin,
  pruneSnapshots,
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

test('backup settings default to protection and clamp the schedule', () => {
  assert.deepEqual(defaultBackupSettings(), {
    enabled: true,
    path: '',
    intervalHours: BACKUP_DEFAULT_INTERVAL_HOURS,
    keep: BACKUP_DEFAULT_KEEP,
    lastRunAt: null,
    lastReport: null,
  })
  const home = join(tmpdir(), 'dsh-home')
  const clamped = normalizeBackupSettings({ intervalHours: 0, keep: 0 }, { home })
  assert.equal(clamped.intervalHours, 1)
  assert.equal(clamped.keep, 1)
  const wide = normalizeBackupSettings({ intervalHours: 999, keep: 99 }, { home })
  assert.equal(wide.intervalHours, 168)
  assert.equal(wide.keep, 30)
  const defaulted = normalizeBackupSettings({ intervalHours: 'nope', keep: 2.6 }, { home })
  assert.equal(defaulted.intervalHours, 24)
  assert.equal(defaulted.keep, 3)
  // Only an explicit false disables the schedule.
  assert.equal(normalizeBackupSettings({ enabled: 'no' }).enabled, true)
  assert.equal(normalizeBackupSettings({ enabled: false }).enabled, false)
  // A path inside the DSH home normalizes back to the default root.
  assert.equal(normalizeBackupSettings({ path: join(home, 'snapshots') }, { home }).path, '')
  assert.equal(normalizeBackupSettings({}, { home }).lastRunAt, null)
})

test('a never-run schedule is due immediately, then waits for the interval', () => {
  const now = new Date('2026-11-29T12:00:00.000Z')
  assert.equal(backupDue(null, 24, now), true)
  assert.equal(backupDue('2026-11-28T12:00:00.000Z', 24, now), true)
  assert.equal(backupDue('2026-11-28T12:00:01.000Z', 24, now), false)
  assert.equal(backupDue('2026-11-28T12:00:00.000Z', 48, now), false)
  assert.equal(nextBackupAt(null, 24, now), now.toISOString())
  assert.equal(nextBackupAt('2026-11-28T12:00:00.000Z', 24, now), now.toISOString())
  assert.equal(nextBackupAt('2026-11-28T12:00:00.000Z', 48, now), '2026-11-30T12:00:00.000Z')
  // Invalid timestamps behave like never run instead of producing NaN dates.
  assert.equal(backupDue('not a date', 24, now), true)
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

test('the status payload names both the effective and the default directory', () => {
  const home = join(tmpdir(), 'dsh-home')
  const status = backupStatus(
    { enabled: false, path: '', intervalHours: 12, keep: 3 },
    { home, now: new Date('2026-11-29T00:00:00.000Z') },
  )
  assert.equal(status.enabled, false)
  assert.equal(status.root, defaultBackupRoot())
  assert.equal(status.defaultPath, defaultBackupRoot())
  assert.equal(status.intervalHours, 12)
  assert.equal(status.keep, 3)
  assert.equal(status.nextAt, null)
  assert.equal(status.running, false)
  assert.equal(status.limits.checkMs, BACKUP_CHECK_MS)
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

import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createControl, normalizeHotkey, normalizeLeaseMinutes } from '../src/control.js'

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'ct-control-'))
}

test('hotkeys and lease minutes are normalized, never guessed', () => {
  assert.equal(normalizeHotkey('esc'), 'Esc')
  assert.equal(normalizeHotkey('ctrl+alt+q'), 'Ctrl+Alt+Q')
  assert.equal(normalizeHotkey('Control+Shift+F8'), 'Ctrl+Shift+F8')
  assert.equal(normalizeHotkey('ctrl+shift+e'), 'Ctrl+Shift+E')
  assert.equal(normalizeHotkey('not+a+real+key'), 'Ctrl+Shift+E')
  assert.equal(normalizeHotkey(''), 'Ctrl+Shift+E')
  assert.equal(normalizeLeaseMinutes(10), 10)
  assert.equal(normalizeLeaseMinutes(0), 10)
  assert.equal(normalizeLeaseMinutes(61), 10)
  assert.equal(normalizeLeaseMinutes('15'), 15)
})

test('one lease: same session extends, another session is refused', () => {
  const dir = tempDir()
  const control = createControl({ dir, now: () => 1000 })
  const lease = control.acquire('web', 'session-a', { ttlMs: 5000 })
  assert.equal(lease.scope, 'web')
  assert.equal(lease.sessionId, 'session-a')
  assert.equal(control.assert('web', 'session-a').scope, 'web')
  assert.throws(() => control.assert('desktop', 'session-a'), /control lease/)
  assert.throws(() => control.assert('web', 'session-b'), /another session/)
  assert.throws(() => control.acquire('web', 'session-b'), /another session/)
  control.acquire('web', 'session-a', { ttlMs: 9000 })
  assert.equal(control.status().active, true)
  control.release()
  assert.equal(control.status().active, false)
  rmSync(dir, { recursive: true, force: true })
})

test('a lease expires on its own and the next action has to reacquire', () => {
  const dir = tempDir()
  let now = 1000
  const control = createControl({ dir, now: () => now })
  control.acquire('desktop', 'session-a', { ttlMs: 5000 })
  now = 7000
  assert.throws(() => control.assert('desktop', 'session-a'), /expired|no control lease/)
  assert.equal(control.status().active, false)
  rmSync(dir, { recursive: true, force: true })
})

test('stop writes the shared stop file; resume clears it and unblocks', () => {
  const dir = tempDir()
  const control = createControl({ dir, now: () => 1000 })
  control.acquire('desktop', 'session-a', { ttlMs: 5000 })
  const stopped = control.stop('human takeover')
  assert.equal(stopped.stopped, true)
  assert.equal(stopped.reason, 'human takeover')
  assert.equal(existsSync(control.stopPath), true)
  assert.throws(() => control.assert('desktop', 'session-a'), /human stopped control/)
  const resumed = control.resume()
  assert.equal(resumed.stopped, false)
  assert.equal(existsSync(control.stopPath), false)
  control.acquire('desktop', 'session-a', { ttlMs: 5000 })
  assert.equal(control.assert('desktop', 'session-a').scope, 'desktop')
  rmSync(dir, { recursive: true, force: true })
})

test('a stop file written by the hotkey helper wins without an in-process stop', () => {
  const dir = tempDir()
  const control = createControl({ dir, now: () => 1000 })
  control.acquire('web', 'session-a', { ttlMs: 5000 })
  const payload = JSON.stringify({ at: 2000, reason: 'hotkey Esc' })
  // The helper writes the same file the lease checks; the file is the only
  // channel between the two processes.
  writeFileSync(control.stopPath, payload, 'utf8')
  assert.throws(() => control.assert('web', 'session-a'), /human stopped control/)
  assert.equal(control.status().stopped, true)
  // An old stop file (before this lease) is stale and must not block forever.
  control.resume()
  control.acquire('web', 'session-a', { ttlMs: 5000 })
  writeFileSync(control.stopPath, JSON.stringify({ at: 500, reason: 'old' }), 'utf8')
  assert.equal(control.assert('web', 'session-a').scope, 'web')
  assert.equal(existsSync(control.stopPath), false)
  rmSync(dir, { recursive: true, force: true })
})

test('a status read alone consumes the stop file the hotkey wrote', () => {
  const dir = tempDir()
  const control = createControl({ dir, now: () => 1000 })
  control.acquire('desktop', 'session-a', { ttlMs: 5000 })
  writeFileSync(control.stopPath, JSON.stringify({ at: 2000, reason: 'hotkey Ctrl+Shift+E' }), 'utf8')
  // The panel polls status every couple of seconds; that read is what turns a
  // helper stop into the visible stopped state, without any tool call.
  const status = control.status()
  assert.equal(status.stopped, true)
  assert.equal(status.active, false)
  assert.equal(status.reason, 'hotkey Ctrl+Shift+E')
  assert.throws(() => control.assert('desktop', 'session-a'), /human stopped control/)
  rmSync(dir, { recursive: true, force: true })
})

test('the audit trail is JSONL, read back newest-last, and bounded', () => {
  const dir = tempDir()
  const control = createControl({ dir, now: () => 1000 })
  control.appendAudit({ scope: 'web', sessionId: 's1', action: 'open', target: 'https://example.test', ok: true, detail: 'ok' })
  control.appendAudit({ scope: 'desktop', sessionId: 's1', action: 'click', target: 'e2', ok: false, detail: 'stale' })
  const rows = control.readAudit(10)
  assert.equal(rows.length, 2)
  assert.equal(rows[0].action, 'open')
  assert.equal(rows[1].ok, false)
  const lines = readFileSync(control.auditPath, 'utf8').trim().split(/\r?\n/)
  assert.equal(lines.length, 2)
  assert.equal(JSON.parse(lines[0]).scope, 'web')
  assert.equal(control.status().audit.length, 2)
  rmSync(dir, { recursive: true, force: true })
})

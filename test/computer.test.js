import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { COMPUTER_ACTIONS, ComputerController, resolvePowerShell } from '../src/computer.js'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')

function tempHome() {
  return mkdtempSync(join(tmpdir(), 'ct-computer-test-'))
}

function exec(sessionId = 'session-computer-test') {
  return { agent: { session: { header: { id: sessionId } } } }
}

function fakeControl() {
  return {
    active: false,
    acquire() { this.active = true },
    assert() { if (!this.active) throw new Error('no lease') },
    stop() { this.active = false; return {} },
    release() { this.active = false; return {} },
    status() { return { active: this.active, stopped: false, scope: 'desktop' } },
    appendAudit() {},
  }
}

function fakeController(options = {}) {
  const home = tempHome()
  const saved = []
  const controller = new ComputerController({
    home,
    platform: 'win32',
    pluginRoot: options.pluginRoot || 'D:/DSH插件/压缩上下文',
    exists: () => true,
    env: { SystemRoot: 'C:\\Windows' },
    readSettings: () => ({ computer: { stopHotkey: 'Esc', leaseMinutes: 10 } }),
    control: options.control || fakeControl(),
    saveImage: async (item) => {
      saved.push(item)
      return { type: 'image', bytes: item.data.length }
    },
  })
  controller.ensureWorker = async () => {}
  controller.startHotkey = async () => {}
  controller.stopHotkey = () => {}
  controller.killWorker = () => {}
  controller.request = options.request || (async (cmd) => {
    if (cmd === 'ping') return { ok: true, powershell: '5.1', screen: { width: 1920, height: 1080 } }
    if (cmd === 'list') return { ok: true, windows: [] }
    return { ok: true }
  })
  return { controller, home, saved }
}

test('computer_use exposes the full action surface', () => {
  for (const action of ['status', 'probe', 'list_windows', 'snapshot', 'foreground', 'idle', 'click', 'type', 'key', 'scroll', 'screenshot', 'wait', 'stop']) {
    assert.ok(COMPUTER_ACTIONS.includes(action), `missing computer action ${action}`)
  }
})

test('PowerShell resolution is Windows-only and prefers the bundled 5.1 path', () => {
  const windows = resolvePowerShell({
    platform: 'win32',
    env: { SystemRoot: 'C:\\Windows' },
    exists: () => true,
  })
  assert.match(windows, /WindowsPowerShell[\\/]v1\.0[\\/]powershell\.exe$/)
  assert.equal(resolvePowerShell({ platform: 'linux', env: {}, exists: () => true }), null)
})

test('status is free and reports an unsupported surface on non-Windows', async () => {
  const home = tempHome()
  const controller = new ComputerController({
    home,
    platform: 'darwin',
    pluginRoot: 'D:/DSH插件/压缩上下文',
    readSettings: () => ({ computer: { stopHotkey: 'Esc', leaseMinutes: 10 } }),
    control: fakeControl(),
  })
  const status = await controller.run({ action: 'status' }, exec())
  assert.equal(status.ok, false)
  assert.equal(status.supported, false)
  assert.match(status.text, /unsupported/)
  const probe = await controller.run({ action: 'probe' }, exec())
  assert.equal(probe.ok, false)
  assert.match(probe.text, /Windows-only/)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('list and snapshot format compact, actionable text', async () => {
  const { controller, home } = fakeController({
    request: async (cmd) => {
      if (cmd === 'list') {
        return {
          ok: true,
          windows: [
            { hwnd: 100, pid: 42, title: 'Notepad', foreground: true, minimized: false, denied: false },
            { hwnd: 101, pid: 43, title: 'Hidden', foreground: false, minimized: true, denied: true },
          ],
        }
      }
      if (cmd === 'snapshot') {
        return {
          ok: true,
          hwnd: 100,
          pid: 42,
          title: 'Notepad',
          count: 2,
          truncated: false,
          nodes: [
            { id: 'e1', depth: 0, type: 'Window', name: 'Notepad', patterns: [], enabled: true },
            { id: 'e2', depth: 1, type: 'Button', name: 'Save', patterns: ['invoke'], enabled: true, value: '' },
          ],
        }
      }
      return { ok: true }
    },
  })
  const list = await controller.run({ action: 'list_windows' }, exec())
  assert.equal(list.ok, true)
  assert.match(list.text, /42 hwnd=100 \[foreground\] Notepad/)
  assert.match(list.text, /43 hwnd=101 \[minimized,denied\] Hidden/)
  const snapshot = await controller.run({ action: 'snapshot', hwnd: 100, depth: 4, maxNodes: 50 }, exec())
  assert.equal(snapshot.ok, true)
  assert.match(snapshot.text, /e2 Button "Save" \[invoke\]/)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('mutating actions acquire the lease and report the mechanism', async () => {
  const control = fakeControl()
  const { controller, home } = fakeController({
    control,
    request: async (cmd) => {
      if (cmd === 'invoke') return { ok: true, method: 'invoke', detail: 'UIA Invoke' }
      if (cmd === 'type') return { ok: true, method: 'value', value: 'hello', matched: true }
      if (cmd === 'key') return { ok: true, method: 'sendinput', key: cmd === 'key' ? 'Enter' : '' }
      return { ok: true }
    },
  })
  const clicked = await controller.run({ action: 'click', elementId: 'e2' }, exec())
  assert.equal(clicked.ok, true)
  assert.equal(clicked.method, 'invoke')
  assert.equal(control.active, true)
  const typed = await controller.run({ action: 'type', elementId: 'e3', text: 'hello', replace: true, submit: true }, exec())
  assert.equal(typed.ok, true)
  assert.equal(typed.method, 'value')
  assert.match(typed.text, /submitted with Enter/)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('a human stop or a busy lease refuses the action before the worker is called', async () => {
  const control = fakeControl()
  control.assert = () => { throw new Error('a human stopped control') }
  const { controller, home } = fakeController({ control })
  const refused = await controller.run({ action: 'click', elementId: 'e2' }, exec())
  assert.equal(refused.ok, false)
  assert.match(refused.text, /computer_use refused/)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('screenshot returns the PNG as an attachment and a path', async () => {
  const { controller, home, saved } = fakeController()
  const path = join(home, 'shot.png')
  writeFileSync(path, PNG)
  controller.request = async () => ({ ok: true, path, width: 1, height: 1, printed: true })
  const result = await controller.run({ action: 'screenshot', hwnd: 100 }, exec())
  assert.equal(result.ok, true)
  assert.equal(result.width, 1)
  assert.equal(result.images.length, 1)
  assert.equal(saved.length, 1)
  assert.equal(saved[0].data.length, PNG.length)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('status does not start the worker and reports the configured hotkey', async () => {
  const { controller, home } = fakeController()
  const status = await controller.run({ action: 'status' }, exec())
  assert.equal(status.ok, true)
  assert.equal(status.worker.running, false)
  assert.equal(status.stopHotkey, 'Esc')
  assert.match(status.text, /worker: stopped/)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

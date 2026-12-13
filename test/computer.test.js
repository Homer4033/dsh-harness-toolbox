import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import {
  COMPUTER_ACTIONS,
  COMPUTER_CONTROL_FROZEN,
  ComputerController,
  SENSITIVE_APP_PATTERN,
  deniedAppReason,
  losslessResult,
  resolvePowerShell,
  screenLooksBlank,
} from '../src/computer.js'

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
    stopped: false,
    stopCalls: 0,
    releaseCalls: 0,
    acquire() { this.active = true },
    assert() { if (!this.active) throw new Error('no lease') },
    stop() { this.active = false; this.stopped = true; this.stopCalls += 1; return this.status() },
    resume() { this.stopped = false; return this.status() },
    release() { this.active = false; this.releaseCalls += 1; return this.status() },
    status() { return { active: this.active, stopped: this.stopped, scope: 'desktop' } },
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
    idleMs: options.idleMs,
    saveImage: async (item) => {
      saved.push(item)
      return { type: 'image', bytes: item.data.length }
    },
  })
  controller.ensureWorker = async () => {}
  controller.startHotkey = async () => {}
  controller.stopHotkey = () => {}
  controller.startOverlay = async () => {}
  controller.stopOverlay = () => {}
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
  for (const action of ['move', 'drag', 'window']) {
    assert.ok(COMPUTER_ACTIONS.includes(action), `missing computer action ${action}`)
  }
})

test('password managers and the Windows security surfaces are refused by name', () => {
  for (const name of ['1Password', 'KeePassXC.exe', 'Bitwarden', 'lastpass', 'LogonUI', 'consent', 'CredentialUIBroker', 'SecurityHealthUI', 'proton pass']) {
    assert.match(deniedAppReason(name), /protected application/, `${name} should be protected`)
  }
  for (const name of ['', 'notepad', 'chrome', 'explorer', 'Code', 'msedge']) {
    assert.equal(deniedAppReason(name), '', `${name || '(empty)'} should be allowed`)
  }
  assert.match(deniedAppReason('KEEPASS'), /keepass/)
  // The same pattern is handed to the PowerShell worker.
  assert.match(SENSITIVE_APP_PATTERN, /keepass/)
  assert.match(SENSITIVE_APP_PATTERN, /logonui/)
})

test('an empty capture frame is a failure, not a screenshot', () => {
  assert.equal(screenLooksBlank({ colors: 1, average: 0 }), true)
  assert.equal(screenLooksBlank({ colors: 2, average: 11.5 }), true)
  assert.equal(screenLooksBlank({ colors: 9, average: 40.93 }), false)
  assert.equal(screenLooksBlank({ colors: 1, average: 30 }), false)
  assert.equal(screenLooksBlank(null), false)
  assert.equal(screenLooksBlank({}), false)
})

test('the worker enforces process names, protected apps and the new commands', () => {
  const worker = readFileSync(new URL('../src/native/windows-uia.ps1', import.meta.url), 'utf8')
  assert.match(worker, /\[string\]\$DenyApps/)
  assert.match(worker, /DenyAppRegex/)
  assert.match(worker, /function Get-ProcessName/)
  assert.match(worker, /function Test-DeniedTarget/)
  assert.match(worker, /function Get-NodeRect/)
  // DenyPid alone misses the Electron main process when the plugin runs in a
  // utility process: the worker must also deny the DSH executable by path.
  assert.match(worker, /\[string\]\$DenyExe/)
  assert.match(worker, /function Test-DeniedExe/)
  assert.match(worker, /Get-ProcessExe/)
  assert.match(worker, /denyExe = \$DenyExe/)
  assert.match(worker, /function Measure-Bitmap/)
  assert.match(worker, /probePatterns/)
  assert.match(worker, /'move' \{/)
  assert.match(worker, /'drag' \{/)
  assert.match(worker, /'window' \{/)
  assert.match(worker, /PostMessage/)
  const source = readFileSync(new URL('../src/computer.js', import.meta.url), 'utf8')
  assert.match(source, /'-DenyApps', SENSITIVE_APP_PATTERN/)
  assert.match(source, /'-DenyExe', process\.execPath/)
  // 3.10.0: the lane is mouse-first; UIA patterns are only the fallback.
  assert.match(worker, /public static void SendSelectAll\(\)/)
  assert.match(worker, /static INPUT KeyInput\(ushort vk, bool up\)/)
  const invokeBody = worker.slice(worker.indexOf('function Invoke-Element'), worker.indexOf('function Set-ElementValue'))
  assert.ok(invokeBody.indexOf('GetClickablePoint') >= 0 && invokeBody.indexOf('GetClickablePoint') < invokeBody.indexOf('InvokePattern'),
    'an element click moves the real cursor before any UIA pattern')
  assert.match(invokeBody, /\[WcuNative\]::Click/)
  const typeBody = worker.slice(worker.indexOf("'type' {"), worker.indexOf("'key' {"))
  assert.ok(typeBody.indexOf('GetClickablePoint') >= 0, 'typing clicks into the field first')
  assert.match(typeBody, /SendSelectAll/)
  assert.match(typeBody, /Send-TextToForeground/)
  // A chord must be one SendInput batch: pressing a modifier with SendKey
  // released it before the key, so Ctrl+Z reached the app as a bare "z".
  assert.match(worker, /public static void SendChord\(ushort vk, bool extended, ushort\[\] modifiers\)/)
  const comboBody = worker.slice(worker.indexOf('function Send-KeyCombo'), worker.indexOf('function Measure-Bitmap'))
  assert.match(comboBody, /SendChord/)
  assert.equal(/\[WcuNative\]::SendKey\(\$vk/.test(comboBody), false, 'the chord is not sent key by key')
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
            { hwnd: 100, pid: 42, processName: 'notepad', className: 'Notepad', title: 'Notepad', foreground: true, minimized: false, denied: false, deniedReason: '' },
            { hwnd: 101, pid: 43, processName: 'KeePassXC', className: 'KeePassXC', title: 'Hidden', foreground: false, minimized: true, denied: true, deniedReason: 'protected application \'KeePassXC\'' },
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
  assert.match(list.text, /42 hwnd=100 process=notepad class=Notepad \[foreground\] Notepad/)
  assert.match(list.text, /43 hwnd=101 process=KeePassXC/)
  assert.match(list.text, /\[minimized,denied\] Hidden \(protected application 'KeePassXC'\)/)
  assert.equal(list.windows[1].deniedReason, "protected application 'KeePassXC'")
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

test('the type view survives the host JSON round-trip when the worker omits value', async () => {
  // 3.10.0 shipped with `value: info.value` / `matched: info.matched`, which the
  // click-and-send path never returns; the host then rejected every real call
  // with "value is not lossless JSON" even though the typing had landed.
  const { controller, home } = fakeController({
    request: async (cmd) => {
      if (cmd === 'type') return { ok: true, method: 'click-unicode', length: 5, focused: 'ctInput', x: 318, y: 381 }
      return { ok: true }
    },
  })
  const typed = await controller.run({ action: 'type', elementId: 'e2', text: 'hello' }, exec())
  assert.equal(typed.ok, true)
  assert.equal(typed.method, 'click-unicode')
  assert.equal('value' in typed, false)
  assert.equal('matched' in typed, false)
  assert.match(typed.text, /click at 318,381/)
  assert.deepEqual(JSON.parse(JSON.stringify(typed)), typed)
  // Nothing nested anywhere in the result may hide an undefined.
  const walk = (value, path) => {
    assert.notEqual(value, undefined, `undefined at ${path}`)
    if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`)
    }
  }
  walk(typed, 'result')
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('the tool boundary strips what JSON cannot reproduce, and keeps what it can', () => {
  const stripped = losslessResult({
    ok: true,
    method: 'mouse',
    missing: undefined,
    nested: { alsoMissing: undefined, keep: 0 },
    list: [{ drop: undefined, keep: 'x' }],
    notFinite: Number.NaN,
    infinite: Number.POSITIVE_INFINITY,
    nothing: null,
  })
  assert.deepEqual(stripped, {
    ok: true,
    method: 'mouse',
    nested: { keep: 0 },
    list: [{ keep: 'x' }],
    notFinite: null,
    infinite: null,
    nothing: null,
  })
  assert.deepEqual(JSON.parse(JSON.stringify(stripped)), stripped)
})

test('the setValue path still reports value and matched', async () => {
  const { controller, home } = fakeController({
    request: async (cmd) => {
      if (cmd === 'type') return { ok: true, method: 'value', value: 'hello', matched: true, length: 5 }
      return { ok: true }
    },
  })
  const typed = await controller.run({ action: 'type', elementId: 'e2', text: 'hello' }, exec())
  assert.equal(typed.value, 'hello')
  assert.equal(typed.matched, true)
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

test('a stop already on record refuses the next action and marks it stopped', async () => {
  const control = fakeControl()
  control.acquire = () => {
    const error = new Error('a human stopped control; resume it from the panel before acting again')
    error.code = 'stopped'
    throw error
  }
  const { controller, home } = fakeController({ control })
  const refused = await controller.run({ action: 'click', elementId: 'e2' }, exec())
  assert.equal(refused.ok, false)
  assert.equal(refused.stopped, true)
  assert.match(refused.text, /refused/)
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

test('move, drag and window report what they did and reject bad arguments', async () => {
  const { controller, home } = fakeController({
    request: async (cmd, params) => {
      if (cmd === 'move') return { ok: true, method: 'mouse', x: params.x, y: params.y }
      if (cmd === 'drag') return { ok: true, fromX: params.x, fromY: params.y, toX: params.toX, toY: params.toY, steps: params.steps }
      if (cmd === 'window') return { ok: true, minimized: params.state === 'minimize', state: params.state }
      return { ok: true }
    },
  })
  const moved = await controller.run({ action: 'move', x: 10, y: 20 }, exec())
  assert.equal(moved.ok, true)
  assert.match(moved.text, /computer move \(10,20\)/)
  assert.deepEqual(moved.point, { x: 10, y: 20 })
  const movedElement = await controller.run({ action: 'move', elementId: 'e2' }, exec())
  assert.equal(movedElement.ok, true)
  assert.match(movedElement.text, /computer move e2/)
  const dragged = await controller.run({ action: 'drag', elementId: 'e2', toElementId: 'e5', steps: 6 }, exec())
  assert.equal(dragged.ok, true)
  assert.match(dragged.text, /computer drag e2 → e5/)
  assert.equal(dragged.steps, 6)
  const badDrag = await controller.run({ action: 'drag', elementId: 'e2' }, exec())
  assert.equal(badDrag.ok, false)
  assert.match(badDrag.text, /drag needs toElementId or toX\/toY/)
  const win = await controller.run({ action: 'window', hwnd: 100, state: 'minimize' }, exec())
  assert.equal(win.ok, true)
  assert.equal(win.minimized, true)
  const badWindow = await controller.run({ action: 'window', hwnd: 100, state: 'explode' }, exec())
  assert.equal(badWindow.ok, false)
  assert.match(badWindow.text, /window needs state/)
  const noHwnd = await controller.run({ action: 'window', state: 'restore' }, exec())
  assert.equal(noHwnd.ok, false)
  assert.match(noHwnd.text, /window needs hwnd/)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('a black PrintWindow frame is retried on the screen and still reported as a failure', async () => {
  const { controller, home } = fakeController()
  const path = join(home, 'black.png')
  writeFileSync(path, PNG)
  const calls = []
  controller.request = async (cmd, params) => {
    calls.push({ cmd, ...params })
    const blank = params.mode === 'screen'
    return {
      ok: true,
      path,
      width: 1,
      height: 1,
      printed: params.mode !== 'screen',
      mode: params.mode,
      stats: blank ? { colors: 2, average: 0 } : { colors: 1, average: 0 },
    }
  }
  const result = await controller.run({ action: 'screenshot', hwnd: 100 }, exec())
  assert.equal(result.ok, false)
  assert.equal(result.blank, true)
  assert.equal(result.retried, true)
  assert.equal(result.mode, 'screen')
  assert.match(result.text, /near-black/)
  assert.equal(result.path, path)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].mode, 'print')
  assert.equal(calls[1].mode, 'screen')
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('a black print frame that the screen capture rescues is a success', async () => {
  const { controller, home, saved } = fakeController()
  const path = join(home, 'rescued.png')
  writeFileSync(path, PNG)
  controller.request = async (cmd, params) => ({
    ok: true,
    path,
    width: 1,
    height: 1,
    printed: params.mode !== 'screen',
    mode: params.mode,
    stats: params.mode === 'screen' ? { colors: 120, average: 96 } : { colors: 1, average: 0 },
  })
  const result = await controller.run({ action: 'screenshot', hwnd: 100 }, exec())
  assert.equal(result.ok, true)
  assert.equal(result.blank, false)
  assert.equal(result.retried, true)
  assert.match(result.text, /retried with the visible screen/)
  assert.equal(result.images.length, 1)
  assert.equal(saved.length, 1)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('an explicit screen capture is not retried', async () => {
  const { controller, home } = fakeController()
  const path = join(home, 'screen.png')
  writeFileSync(path, PNG)
  const calls = []
  controller.request = async (cmd, params) => {
    calls.push({ cmd, ...params })
    return { ok: true, path, width: 1, height: 1, printed: false, mode: 'screen', stats: { colors: 1, average: 0 } }
  }
  const result = await controller.run({ action: 'screenshot', hwnd: 100, mode: 'screen' }, exec())
  assert.equal(result.ok, false)
  assert.equal(result.retried, false)
  assert.equal(result.mode, 'screen')
  assert.equal(calls.length, 1)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('a protected target surfaces the worker refusal', async () => {
  const { controller, home } = fakeController({
    request: async () => {
      throw new Error("denied: 'KeePassXC' (pid 43) is a protected application; operate another window")
    },
  })
  const result = await controller.run({ action: 'click', elementId: 'e2' }, exec())
  assert.equal(result.ok, false)
  assert.match(result.text, /protected application/)
  assert.match(result.text, /KeePassXC/)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('status does not start the worker and reports the configured hotkey', async () => {
  const { controller, home } = fakeController()
  const status = await controller.run({ action: 'status' }, exec())
  assert.equal(status.ok, true)
  assert.equal(status.worker.running, false)
  assert.equal(status.stopHotkey, 'Esc')
  assert.equal(status.hotkey.running, false)
  assert.equal(status.overlay.running, false)
  assert.match(status.text, /worker: stopped/)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

/** A child process stand-in for the two takeover helpers. */
function fakeProc() {
  const proc = new EventEmitter()
  proc.pid = 4100 + Math.floor(Math.random() * 1000)
  proc.exitCode = null
  proc.killed = false
  proc.stdout = new PassThrough()
  proc.stderr = new PassThrough()
  proc.kill = () => {
    proc.killed = true
    proc.exitCode = 0
    return true
  }
  return proc
}

function takeoverController(options = {}) {
  const home = tempHome()
  const spawned = []
  const controller = new ComputerController({
    home,
    platform: 'win32',
    pluginRoot: 'D:/DSH插件/压缩上下文',
    exists: () => true,
    env: { SystemRoot: 'C:\\Windows' },
    readSettings: () => ({ computer: { stopHotkey: 'Ctrl+Shift+E', leaseMinutes: 10 } }),
    control: options.control || fakeControl(),
  })
  controller.spawnHelper = (script, args) => {
    const proc = fakeProc()
    spawned.push({ script, args, proc })
    return proc
  }
  return { controller, spawned, home }
}

test('the stop hotkey runs without a worker and falls back to the hook mode', async () => {
  const { controller, spawned, home } = takeoverController()
  const promise = controller.startHotkey()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(spawned.length, 1)
  const { script, args } = spawned[0]
  assert.match(script, /windows-hotkey\.ps1$/)
  assert.ok(args.includes('-StopFile'))
  assert.equal(args[args.indexOf('-Hotkey') + 1], 'Ctrl+Shift+E')
  // No worker pid is known yet: the helper must still start and stop the lane.
  assert.equal(args[args.indexOf('-KillPid') + 1], '0')
  spawned[0].proc.stdout.write('{"type":"ready","mode":"hook","hotkey":"Ctrl+Shift+E"}\n')
  await promise
  assert.equal(controller.hotkeyInfo.ready, true)
  assert.equal(controller.hotkeyInfo.mode, 'hook')
  const status = await controller.run({ action: 'status' }, exec())
  assert.equal(status.hotkey.running, true)
  assert.equal(status.hotkey.mode, 'hook')
  assert.match(status.text, /hotkey: hook/)
  assert.equal(status.overlay.running, false)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('the screen-wide glow is its own helper and reports what it became', async () => {
  const { controller, spawned, home } = takeoverController()
  const promise = controller.startOverlay()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(spawned.length, 1)
  const { script, args } = spawned[0]
  assert.match(script, /windows-overlay\.ps1$/)
  for (const flag of ['-StopFile', '-LeaseFile', '-Hotkey', '-ParentPid', '-Label']) {
    assert.ok(args.includes(flag), `the overlay needs ${flag}`)
  }
  assert.match(args[args.indexOf('-Label') + 1], /接管中/)
  assert.match(args[args.indexOf('-Label') + 1], /Ctrl\+Shift\+E/)
  spawned[0].proc.stdout.write('{"type":"ready","mode":"wpf","screens":1,"bounds":{"x":0,"y":0,"width":1920,"height":1080}}\n')
  await promise
  assert.equal(controller.overlayInfo.ready, true)
  assert.equal(controller.overlayInfo.mode, 'wpf')
  const status = await controller.run({ action: 'status' }, exec())
  assert.equal(status.overlay.running, true)
  assert.match(status.text, /overlay: wpf/)
  await controller.dispose()
  assert.equal(controller.overlay, null)
  rmSync(home, { recursive: true, force: true })
})

test('the takeover heartbeat follows the lease end', async () => {
  const control = fakeControl()
  control.status = () => ({ active: true, stopped: false, scope: 'desktop', expiresAt: 987654321 })
  const { controller, home } = takeoverController({ control })
  controller.startHotkey = async () => {}
  controller.startOverlay = async () => {}
  await controller.ensureTakeover()
  const lease = JSON.parse(readFileSync(controller.leaseFile, 'utf8'))
  assert.equal(lease.until, 987654321)
  assert.equal(lease.hotkey, 'Ctrl+Shift+E')
  assert.equal(existsSync(controller.leaseFile), true)
  await controller.dispose()
  assert.equal(existsSync(controller.leaseFile), false, 'dispose removes the heartbeat')
  rmSync(home, { recursive: true, force: true })
})

test('stop tears down the worker, the hotkey and the overlay', async () => {
  const control = fakeControl()
  const { controller, home } = fakeController({ control })
  // The shared harness stubs the teardown helpers; this test wants the real ones.
  controller.stopHotkey = ComputerController.prototype.stopHotkey
  controller.stopOverlay = ComputerController.prototype.stopOverlay
  controller.hotkey = { exitCode: null, pid: 11, killed: false, kill() { this.killed = true } }
  controller.overlay = { exitCode: null, pid: 12, killed: false, kill() { this.killed = true } }
  const overlay = controller.overlay
  // A real heartbeat from the run that is being stopped: it must not outlive it.
  controller.writeLeaseFile(Date.now() + 600_000)
  assert.equal(existsSync(controller.leaseFile), true)
  const result = await controller.run({ action: 'stop' }, exec())
  assert.equal(result.ok, true)
  assert.equal(controller.overlay, null)
  assert.equal(controller.hotkey, null)
  assert.equal(overlay.killed, true)
  assert.equal(existsSync(controller.leaseFile), false, 'stop removes the takeover heartbeat')
  assert.match(result.text, /overlay/)
  rmSync(home, { recursive: true, force: true })
})

test('an agent stop releases the lease instead of recording a human stop', async () => {
  // 3.11.0: a self-initiated stop must not turn into a sticky human stop, or the
  // user has to press "resume" after the AI merely tidied up (3.10.0 bug report).
  const control = fakeControl()
  control.active = true
  const { controller, home } = fakeController({ control })
  const result = await controller.run({ action: 'stop' }, exec())
  assert.equal(result.ok, true)
  assert.equal(result.released, true)
  assert.equal(result.stopped, false)
  assert.equal(control.stopCalls, 0, 'the agent must not write a human stop')
  assert.equal(control.releaseCalls, 1)
  assert.equal(control.active, false)
  assert.equal(control.stopped, false)
  assert.match(result.text, /nothing needs to be resumed/)
  rmSync(home, { recursive: true, force: true })
})

test('an agent stop never clears a human stop that is already in force', async () => {
  const control = fakeControl()
  control.stopped = true
  const { controller, home } = fakeController({ control })
  const result = await controller.run({ action: 'stop' }, exec())
  assert.equal(result.ok, true)
  assert.equal(result.stopped, true)
  assert.equal(result.released, undefined)
  assert.equal(control.stopped, true, 'a human stop stays until the panel resumes it')
  assert.equal(control.stopCalls, 0)
  assert.equal(control.releaseCalls, 0)
  assert.match(result.text, /already stopped by a human/)
  rmSync(home, { recursive: true, force: true })
})

test('an idle desktop lease releases itself and stops the helpers', async () => {
  // 2026-11-30 report: ending a turn left the takeover running until the lease
  // expired, so the screen stayed painted. Teardown now follows the work.
  const control = fakeControl()
  control.active = true
  const { controller, home } = fakeController({ control, idleMs: 40 })
  controller.worker = { exitCode: null, pid: 7 }
  controller.hotkey = { exitCode: null, pid: 8 }
  controller.overlay = { exitCode: null, pid: 9 }
  const killed = []
  controller.killWorker = () => { killed.push('worker'); controller.worker = null }
  controller.stopHotkey = () => { killed.push('hotkey'); controller.hotkey = null }
  controller.stopOverlay = () => { killed.push('overlay'); controller.overlay = null }
  await controller.run({ action: 'move', x: 10, y: 20 }, exec())
  assert.equal(control.active, true, 'the action still holds the lease while it runs')
  await new Promise((done) => setTimeout(done, 120))
  assert.equal(control.releaseCalls, 1, 'the idle clock released the lease')
  assert.equal(control.stopCalls, 0, 'an idle release is not a human stop')
  assert.equal(control.stopped, false)
  assert.deepEqual(killed.sort(), ['hotkey', 'overlay', 'worker'])
  assert.equal(controller.worker, null)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('a fresh action pushes the idle release out instead of firing it', async () => {
  const control = fakeControl()
  control.active = true
  const { controller, home } = fakeController({ control, idleMs: 60 })
  await controller.run({ action: 'move', x: 10, y: 20 }, exec())
  await new Promise((done) => setTimeout(done, 40))
  await controller.run({ action: 'move', x: 30, y: 40 }, exec())
  await new Promise((done) => setTimeout(done, 40))
  assert.equal(control.releaseCalls, 0, 'the second action reset the clock')
  await controller.dispose()
  assert.equal(controller.idleTimer, null)
  rmSync(home, { recursive: true, force: true })
})

test('stop cancels the idle clock', async () => {
  const control = fakeControl()
  control.active = true
  const { controller, home } = fakeController({ control, idleMs: 40 })
  await controller.run({ action: 'move', x: 10, y: 20 }, exec())
  assert.ok(controller.idleTimer, 'a mutating action armed the clock')
  await controller.run({ action: 'stop' }, exec())
  assert.equal(controller.idleTimer, null)
  await new Promise((done) => setTimeout(done, 120))
  assert.equal(control.releaseCalls, 1, 'only the explicit stop released it')
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('a worker killed by the stop hotkey is reported as a stop, not a crash', async () => {
  const { controller, home } = fakeController()
  controller.request = async () => {
    const error = new Error('UIA worker exited (4294967295)')
    error.code = 'stopped'
    throw error
  }
  const result = await controller.run({ action: 'wait', ms: 30000 }, exec())
  assert.equal(result.ok, false)
  assert.equal(result.stopped, true)
  assert.match(result.text, /stop hotkey/)
  assert.match(result.text, /resume/i)
  await controller.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('the native helpers cover every screen and keep a hook fallback', () => {
  const overlay = readFileSync(new URL('../src/native/windows-overlay.ps1', import.meta.url), 'utf8')
  assert.match(overlay, /Topmost="True"/)
  assert.match(overlay, /AllowsTransparency="True"/)
  assert.match(overlay, /SetWindowPos/)
  assert.match(overlay, /WS_EX|0x08000000/)
  assert.match(overlay, /0x00000020/)
  assert.match(overlay, /GradientStop/)
  assert.match(overlay, /AllScreens/)
  assert.match(overlay, /Test-Path -LiteralPath \$StopFile/)
  assert.match(overlay, /LeaseFile/)
  assert.match(overlay, /ParentPid/)
  // The glow is edge strips with an opacity mask, not a rounded Border band:
  // a Border is one solid band with a hard inner edge, and its CornerRadius
  // cuts the tint out of the screen corners.
  assert.match(overlay, /Add-EdgeStrip/)
  assert.match(overlay, /OpacityMask/)
  assert.match(overlay, /New-EdgeMask/)
  assert.doesNotMatch(overlay, /New-Object System\.Windows\.Controls\.Border/)
  assert.doesNotMatch(overlay, /CornerRadius = \[System\.Windows\.CornerRadius\]/)
  // All four sides of a monitor span the full width/height so the corners are
  // filled (only the corners overlap) and no band ends in the middle of an edge.
  assert.match(overlay, /Add-EdgeStrip \$left \$top \$thickness \$height 'left'/)
  assert.match(overlay, /Add-EdgeStrip \(\$left \+ \$width - \$thickness\) \$top \$thickness \$height 'right'/)
  // The browser lane paints the same glow (3.16.8) with its own badge text, and
  // its teardown must never take a live desktop takeover down with it.
  const glowController = new ComputerController({
    platform: 'win32',
    readSettings: () => ({ computer: {} }),
    trace: () => {},
    home: 'C:\\Users\\x\\.dsh',
  })
  assert.match(glowController.webGlowLabel(), /浏览器测试/)
  let torn = 0
  glowController.stopOverlay = () => { torn += 1 }
  glowController.stopHotkey = () => { torn += 1 }
  glowController.control = { status: () => ({ active: true, scope: 'desktop' }) }
  glowController.stopWebGlow()
  assert.equal(torn, 0, 'a desktop lease owns the screen; the web glow timer backs off')
  glowController.control = { status: () => ({ active: false }) }
  glowController.stopWebGlow()
  assert.ok(torn > 0, 'with no desktop lease the browser glow is torn down')
  const hotkey = readFileSync(new URL('../src/native/windows-hotkey.ps1', import.meta.url), 'utf8')
  assert.match(hotkey, /RegisterHotKey/)
  assert.match(hotkey, /SetWindowsHookEx/)
  assert.match(hotkey, /CallNextHookEx/)
  assert.match(hotkey, /mode = \$used/)
  assert.match(hotkey, /'hook'/)
  // The stop file's parent may not exist yet on the very first press.
  assert.match(hotkey, /Directory\.CreateDirectory/)
  const source = readFileSync(new URL('../src/computer.js', import.meta.url), 'utf8')
  assert.match(source, /windows-overlay\.ps1/)
  assert.match(source, /ensureTakeover/)
  assert.match(source, /'-LeaseFile', this\.leaseFile/)
})

test('the desktop lane is frozen: the host registers no computer_use tool', () => {
  // 3.21.0 hands desktop automation to the official Computer Use bundle; the
  // worker, the native scripts and the lease plane stay in the package, so the
  // freeze is one constant plus the guarded registration in index.js.
  assert.equal(COMPUTER_CONTROL_FROZEN, true)
  const entry = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  const guard = entry.indexOf('if (!COMPUTER_CONTROL_FROZEN) ctx.effect(')
  assert.ok(guard > 0, 'the computer_use registration is behind the freeze')
  const tool = entry.indexOf("name: 'computer_use'")
  assert.ok(tool > guard, 'the guarded statement is the tool registration itself')
  assert.ok(tool - guard < 200, 'no other block sits between the guard and the tool')
  // The implementation is retained for thawing, not deleted.
  assert.ok(COMPUTER_ACTIONS.includes('snapshot'))
  assert.match(readFileSync(new URL('../src/computer.js', import.meta.url), 'utf8'), /export const COMPUTER_CONTROL_FROZEN = true/)
})

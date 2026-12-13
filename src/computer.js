/**
 * Windows desktop control through one persistent PowerShell/UIA worker.
 *
 * The worker is deliberately a separate process: a UIA call can block inside
 * the target application, and a human stop must be able to kill the worker
 * without waiting for it. The global stop hotkey runs in a second process and
 * writes the shared stop file (and kills the worker when it can).
 *
 * Input is foreground input by design: since 3.10.0 this lane is mouse-first,
 * so an element click moves the real cursor and clicks where a human would,
 * and typing clicks into the field first. UIA patterns are the fallback for an
 * element with no clickable point or a window that refuses foreground input.
 * The control lease, the stop hotkey and the audit trail are what keep that
 * safe, and teardown follows the work: an agent `stop` (3.11.0) and an idle
 * lease both release and tear the helpers down instead of painting the screen
 * until the lease clock runs out.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import readline from 'node:readline'
import { normalizeHotkey } from './control.js'

/**
 * Computer control is frozen (3.21.0): the official Computer Use bundle owns
 * desktop automation now, so this plugin registers no `computer_use` tool and
 * its panel renders no computer page. The worker, the native scripts and the
 * lease/stop/audit plane all stay in the package, so thawing is this one
 * constant — flip it to false and the tool plus the page come back.
 */
export const COMPUTER_CONTROL_FROZEN = true

export const COMPUTER_ACTIONS = [
  'status', 'probe', 'list_windows', 'snapshot', 'foreground', 'idle',
  'click', 'move', 'drag', 'type', 'key', 'scroll', 'window', 'screenshot', 'wait', 'stop',
]

const DEFAULT_LEASE_MINUTES = 10
/**
 * A desktop run holds the lease for up to `leaseMinutes`, and ending a turn
 * does not release it by itself: the screen-wide glow stayed up after the agent
 * had finished and only went away when the lease expired (2026-11-30 report).
 * Teardown now follows the work — two idle minutes release the lease and stop
 * the worker, the hotkey helper and the overlay (3.11.0). It is a release, not
 * a human stop, so the next action simply takes a new lease.
 */
const IDLE_RELEASE_MS = 120_000
/**
 * How long the browser lane's screen glow outlives its last action. A web lease
 * is released after every single action, so this window is what keeps the glow
 * from starting and stopping between two clicks of one page test.
 */
const WEB_GLOW_LINGER_MS = 45_000
const WORKER_TIMEOUT_MS = 30_000
const TAKE_HELPER_READY_MS = 4_000

/**
 * Applications this lane refuses to drive, however the caller names them.
 * These are the places where a wrong click costs a secret or a session:
 * password managers and vaults, the Windows credential/UAC/lock surfaces and
 * the security health UI. The pattern is passed to the worker (which enforces
 * it on every resolved target) and is also used here for window listings, so
 * the two sides never disagree.
 */
export const SENSITIVE_APP_PATTERN = [
  'keepass', '1password', 'bitwarden', 'lastpass', 'dashlane', 'enpass', 'nordpass',
  'roboform', 'proton\\s?pass', 'password\\s?safe', 'credentialuibroker',
  'logonui', 'lockapp', 'winlogon', 'lsass', 'consent',
  'securityhealth', 'wscui', 'sechealth',
].join('|')

const SENSITIVE_APP = new RegExp(SENSITIVE_APP_PATTERN, 'i')

/** Why a process name is refused, or `''` when it is allowed. */
export function deniedAppReason(processName) {
  const name = String(processName || '').trim().toLowerCase().replace(/\.exe$/, '')
  if (!name) return ''
  return SENSITIVE_APP.test(name) ? `protected application "${name}"` : ''
}

/**
 * A capture is unusable when the whole sampled grid is a couple of near-black
 * colours: `PrintWindow` on a GPU-composited or minimised window returns that
 * instead of failing, and handing it back as a screenshot silently misleads.
 */
export function screenLooksBlank(stats) {
  if (!stats || typeof stats !== 'object') return false
  const colors = Number(stats.colors)
  const average = Number(stats.average)
  if (!Number.isFinite(colors) || !Number.isFinite(average)) return false
  return colors <= 2 && average <= 12
}

function sessionIdOf(exec) {
  const session = exec && exec.agent ? exec.agent.session : undefined
  const header = session && session.header
  return header && typeof header.id === 'string' ? header.id : ''
}

function numberOrNull(value) {
  if (value === undefined || value === null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function textOr(value, fallback = '') {
  return typeof value === 'string' ? value : fallback
}

function truncate(text, max = 500) {
  const value = typeof text === 'string' ? text : String(text == null ? '' : text)
  return value.length <= max ? value : `${value.slice(0, max)}…`
}

function listLooksLikeArray(value) {
  return Array.isArray(value) ? value : (value ? [value] : [])
}

/**
 * The host round-trips every tool result through JSON and refuses anything it
 * cannot reproduce exactly ("value is not lossless JSON"), and one `undefined`
 * field is enough: 3.10.0 shipped a `type` view that carried `info.value` /
 * `info.matched`, which the worker never sends, so every real `computer_use
 * type` failed even though the typing had already landed. Drop those keys and
 * flatten non-finite numbers instead of patching one view at a time (3.10.1).
 */
export function losslessResult(value) {
  if (Array.isArray(value)) return value.map(losslessResult)
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (!value || typeof value !== 'object') return value === undefined ? undefined : value
  const out = {}
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined) continue
    out[key] = losslessResult(item)
  }
  return out
}

/** The bundled Windows PowerShell is the stable UIA host; pwsh is a fallback. */
export function resolvePowerShell(options = {}) {
  const platform = options.platform || process.platform
  const env = options.env || process.env
  const exists = options.exists || existsSync
  if (platform !== 'win32') return null
  const windir = env.SystemRoot || env.windir || 'C:\\Windows'
  const candidates = [
    join(windir, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    'powershell.exe',
    'pwsh.exe',
  ]
  for (const candidate of candidates) {
    if (candidate === 'powershell.exe' || candidate === 'pwsh.exe' || exists(candidate)) {
      return candidate
    }
  }
  return null
}

export class ComputerController {
  constructor(options = {}) {
    this.readSettings = typeof options.readSettings === 'function' ? options.readSettings : () => ({})
    this.control = options.control || null
    this.saveImage = typeof options.saveImage === 'function' ? options.saveImage : null
    this.home = options.home || ''
    this.platform = options.platform || process.platform
    this.env = options.env || process.env
    this.exists = options.exists || existsSync
    this.pluginRoot = options.pluginRoot || process.cwd()
    this.trace = typeof options.trace === 'function' ? options.trace : () => {}
    this.stateDir = options.stateDir || join(this.home, 'compression-tiers', 'computer')
    this.shotsDir = join(this.stateDir, 'shots')
    this.stopFile = options.stopFile || join(this.home, 'compression-tiers', 'control', 'stop')
    this.workerScript = join(this.pluginRoot, 'src', 'native', 'windows-uia.ps1')
    this.hotkeyScript = join(this.pluginRoot, 'src', 'native', 'windows-hotkey.ps1')
    this.overlayScript = join(this.pluginRoot, 'src', 'native', 'windows-overlay.ps1')
    // The overlay and the hotkey helper are separate processes on purpose:
    // a blocked or killed UIA worker must not take the stop hint with it, and
    // the screen-wide glow must outlive every single action of the lease.
    this.leaseFile = join(this.stateDir, 'takeover.json')
    this.worker = null
    this.workerReady = false
    this.starting = null
    this.pending = new Map()
    this.seq = 0
    this.stderr = ''
    this.queue = Promise.resolve()
    this.hotkey = null
    this.hotkeyInfo = null
    this.hotkeyError = ''
    this.overlay = null
    this.overlayInfo = null
    this.overlayError = ''
    this.closed = false
    this.lastWorker = null
    this.idleTimer = null
    this.actionStamp = 0
    this.glowTimer = null
    this.glowStamp = 0
    this.idleMs = Number.isFinite(options.idleMs) && options.idleMs > 0 ? options.idleMs : IDLE_RELEASE_MS
  }

  settings() {
    const settings = this.readSettings() || {}
    return settings.computer || {}
  }

  controlOf() {
    return this.control || {
      acquire() {},
      assert() {},
      stop() { return {} },
      release() { return {} },
      status() { return { active: false, stopped: false } },
      appendAudit() {},
    }
  }

  supported() {
    return this.platform === 'win32' && Boolean(resolvePowerShell({ platform: this.platform, env: this.env, exists: this.exists }))
  }

  stopHotkeyName() {
    return normalizeHotkey(this.settings().stopHotkey)
  }

  leaseMinutes() {
    const value = Number(this.settings().leaseMinutes)
    return Number.isInteger(value) && value >= 1 && value <= 60 ? value : DEFAULT_LEASE_MINUTES
  }

  /**
   * Heartbeat the native overlay watches. The lease is extended on every
   * mutating action, and the overlay must live exactly as long as the lease:
   * writing the end time here keeps both processes agreeing without a second
   * IPC channel.
   */
  writeLeaseFile(until) {
    try {
      mkdirSync(this.stateDir, { recursive: true })
      const payload = JSON.stringify({
        until: Number(until) || 0,
        at: Date.now(),
        hotkey: this.stopHotkeyName(),
      })
      const tmp = `${this.leaseFile}.${process.pid}.tmp`
      writeFileSync(tmp, payload, 'utf8')
      renameSync(tmp, this.leaseFile)
    } catch (error) {
      this.trace('computer:lease-file-failed', error instanceof Error ? error.message : String(error))
    }
  }

  clearLeaseFile() {
    try {
      rmSync(this.leaseFile, { force: true })
    } catch {
      // It may never have existed.
    }
  }

  /**
   * Teardown follows the work instead of the lease clock: after the last
   * mutating action this timer releases the lease and stops the worker, the
   * hotkey helper and the overlay, so a finished run never leaves the screen
   * painted. Any new action resets it (`actionStamp` invalidates the old one).
   */
  scheduleIdleRelease() {
    this.cancelIdleRelease()
    const stamp = ++this.actionStamp
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null
      if (stamp !== this.actionStamp || this.closed) return
      let status = null
      try {
        status = this.controlOf().status()
      } catch {
        return
      }
      if (!status || !status.active) return
      this.trace('computer:idle-release', `${status.scope || ''} idle ${this.idleMs}ms`)
      try {
        this.controlOf().release('idle')
      } catch {
        // The lease may have expired in the meantime; the teardown still matters.
      }
      this.stopHotkey()
      this.stopOverlay()
      this.killWorker()
      this.clearLeaseFile()
    }, this.idleMs)
    if (this.idleTimer && typeof this.idleTimer.unref === 'function') this.idleTimer.unref()
  }

  cancelIdleRelease() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
  }

  /**
   * One call per mutating action, after the lease was acquired: refresh the
   * overlay heartbeat, then make sure both helper processes are alive — even
   * when the UIA worker is not.
   */
  async ensureTakeover() {
    if (this.platform !== 'win32') return
    const status = this.controlOf().status()
    const until = Number(status && status.expiresAt) || (Date.now() + this.leaseMinutes() * 60_000)
    this.writeLeaseFile(until)
    await this.startHotkey()
    await this.startOverlay()
  }

  /**
   * The same screen glow for the browser lane (3.16.8). A web action releases
   * its lease the moment it finishes — the whole point of that lane is that a
   * quick test does not keep "AI is in control" up for minutes — so the overlay
   * cannot follow the lease clock the way the desktop lane does. It lingers for
   * a short window after the last web action instead, and is torn down by its
   * own timer, by `closeBrowser`, or by a human stop (the overlay watches the
   * same stop file and heartbeat).
   */
  async ensureWebGlow() {
    if (this.platform !== 'win32' || this.closed) return
    const until = Date.now() + WEB_GLOW_LINGER_MS
    this.writeLeaseFile(until)
    await this.startHotkey()
    await this.startOverlay(this.webGlowLabel())
    this.scheduleWebGlowStop()
  }

  webGlowLabel() {
    return `AI 浏览器测试中 · 按 ${this.stopHotkeyName()} 中止`
  }

  scheduleWebGlowStop() {
    this.cancelWebGlowStop()
    const stamp = ++this.glowStamp
    this.glowTimer = setTimeout(() => {
      this.glowTimer = null
      if (stamp !== this.glowStamp || this.closed) return
      this.stopWebGlow()
    }, WEB_GLOW_LINGER_MS + 2_000)
    if (this.glowTimer && typeof this.glowTimer.unref === 'function') this.glowTimer.unref()
  }

  cancelWebGlowStop() {
    if (this.glowTimer) {
      clearTimeout(this.glowTimer)
      this.glowTimer = null
    }
  }

  /** Tear the browser lane's glow down without disturbing a desktop takeover. */
  stopWebGlow() {
    this.cancelWebGlowStop()
    let status = null
    try {
      status = this.controlOf().status()
    } catch {
      status = null
    }
    if (status && status.active && status.scope === 'desktop') return
    this.stopOverlay()
    this.stopHotkey()
    this.clearLeaseFile()
  }

  async run(args = {}, exec) {
    return losslessResult(await this.runAction(args, exec))
  }

  async runAction(args = {}, exec) {
    const action = String(args.action || 'status').trim().toLowerCase()
    if (!COMPUTER_ACTIONS.includes(action)) {
      return { ok: false, action, text: `computer_use: unknown action "${action}"; use ${COMPUTER_ACTIONS.join(', ')}` }
    }
    const sessionId = sessionIdOf(exec)
    if (action === 'status') return this.statusView(sessionId)
    if (!this.supported()) {
      return { ok: false, action, text: 'computer_use is Windows-only and needs Windows PowerShell with UI Automation.' }
    }
    if (action === 'stop') {
      // An agent that stops itself only gives the lane back (3.11.0): it must
      // neither record a human stop — the human did not press anything, and that
      // would make the user press resume afterwards — nor clear one that is
      // already in force. The stop file stays the hotkey's and the panel's
      // business; after a release the next action takes a fresh lease.
      const before = this.controlOf().status()
      const alreadyStopped = before.stopped === true
      this.cancelIdleRelease()
      this.cancelWebGlowStop()
      if (!alreadyStopped) this.controlOf().release('computer_use stop')
      this.stopHotkey()
      this.stopOverlay()
      this.killWorker()
      // The heartbeat describes a lease the overlay is watching; with the
      // overlay gone it is stale, and a leftover `until` in the future is
      // exactly what made a finished run look like it was still live (3.16.9).
      this.clearLeaseFile()
      this.controlOf().appendAudit({
        scope: 'desktop',
        sessionId,
        action,
        target: '',
        ok: true,
        detail: alreadyStopped ? 'already stopped by a human' : 'released the lease',
      })
      if (alreadyStopped) {
        return {
          ok: true,
          action,
          stopped: true,
          control: this.controlOf().status(),
          text: [
            'computer_use stop: control was already stopped by a human, so it stays stopped.',
            'The worker, the hotkey helper and the takeover overlay are gone; a human can resume control from the panel.',
          ].join('\n'),
        }
      }
      return {
        ok: true,
        action,
        stopped: false,
        released: true,
        control: this.controlOf().status(),
        text: [
          'computer_use stop: the worker, the hotkey helper and the takeover overlay are gone, and the desktop lease was released.',
          'This is not a human stop, so nothing needs to be resumed: the next action takes a new lease. A stop hotkey or the panel still records a human stop that only a human can clear.',
        ].join('\n'),
      }
    }
    const mutating = ['click', 'move', 'drag', 'type', 'key', 'scroll', 'window'].includes(action)
    try {
      if (mutating) {
        const settings = this.settings()
        const minutes = Number.isInteger(Number(settings.leaseMinutes)) ? Number(settings.leaseMinutes) : DEFAULT_LEASE_MINUTES
        this.controlOf().acquire('desktop', sessionId, { ttlMs: Math.max(1, Math.min(60, minutes)) * 60_000 })
        this.controlOf().assert('desktop', sessionId)
      }
    } catch (error) {
      this.controlOf().appendAudit({ scope: 'desktop', sessionId, action, target: '', ok: false, detail: error instanceof Error ? error.message : String(error) })
      const stoppedBefore = Boolean(error && error.code === 'stopped')
      return {
        ok: false,
        action,
        stopped: stoppedBefore,
        text: `computer_use refused: ${error instanceof Error ? error.message : String(error)}`,
      }
    }
    try {
      const result = await this.settle(() => this.execute(action, args, sessionId))
      this.controlOf().appendAudit({
        scope: 'desktop',
        sessionId,
        action,
        target: result.target || '',
        ok: result.ok !== false,
        detail: result.detail || '',
      })
      // A mutating action (re)starts the idle clock; everything else leaves it.
      if (mutating) this.scheduleIdleRelease()
      return result
    } catch (error) {
      const stopped = error && error.code === 'stopped'
      this.controlOf().appendAudit({
        scope: 'desktop',
        sessionId,
        action,
        target: '',
        ok: false,
        detail: stopped ? 'stopped by the stop hotkey' : (error instanceof Error ? error.message : String(error)),
      })
      if (stopped) {
        this.stopHotkey()
        this.stopOverlay()
        this.clearLeaseFile()
        return {
          ok: false,
          action,
          stopped: true,
          control: this.controlOf().status(),
          text: [
            `computer_use ${action} was stopped: the human pressed the stop hotkey.`,
            'The UIA worker and the takeover overlay are gone; control stays stopped until a human resumes it from the panel.',
          ].join('\n'),
        }
      }
      return { ok: false, action, text: `computer_use ${action} failed: ${error instanceof Error ? error.message : String(error)}` }
    }
  }

  settle(fn) {
    const run = this.queue.then(fn, fn)
    this.queue = run.then(() => undefined, () => undefined)
    return run
  }

  async execute(action, args, sessionId) {
    await this.ensureWorker()
    if (action !== 'probe' && action !== 'list_windows' && action !== 'snapshot' && action !== 'foreground' && action !== 'idle') {
      await this.ensureTakeover()
    }
    switch (action) {
      case 'probe':
        return this.probeView()
      case 'list_windows':
        return this.listView()
      case 'foreground':
        return this.foregroundView()
      case 'idle':
        return this.idleView()
      case 'snapshot':
        return this.snapshotView(args)
      case 'click':
        return this.clickView(args, sessionId)
      case 'move':
        return this.moveView(args)
      case 'drag':
        return this.dragView(args)
      case 'type':
        return this.typeView(args, sessionId)
      case 'key':
        return this.keyView(args, sessionId)
      case 'scroll':
        return this.scrollView(args, sessionId)
      case 'window':
        return this.windowView(args)
      case 'screenshot':
        return this.screenshotView(args)
      case 'wait':
        return this.waitView(args)
      default:
        throw new Error(`unsupported action: ${action}`)
    }
  }

  async ensureWorker() {
    if (this.worker && this.workerReady) return
    if (this.starting) return this.starting
    if (this.closed) throw new Error('computer controller is disposed')
    const powershell = resolvePowerShell({ platform: this.platform, env: this.env, exists: this.exists })
    if (!powershell) throw new Error('Windows PowerShell was not found')
    if (!existsSync(this.workerScript)) throw new Error(`missing worker script: ${this.workerScript}`)
    mkdirSync(this.shotsDir, { recursive: true })
    const proc = spawn(powershell, [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass',
      '-File', this.workerScript,
      '-StopFile', this.stopFile,
      '-ShotsDir', this.shotsDir,
      '-DenyPid', String(process.pid),
      '-DenyApps', SENSITIVE_APP_PATTERN,
      // The plugin may run in a utility process, so DenyPid alone misses the
      // Electron main process that owns the DSH window; deny its executable too.
      '-DenyExe', process.execPath,
    ], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    this.worker = proc
    this.workerReady = false
    this.stderr = ''
    this.lastWorker = { pid: proc.pid, startedAt: Date.now() }
    const starting = new Promise((resolve, reject) => {
      let settled = false
      const finish = (error, value) => {
        if (settled) return
        settled = true
        if (error) reject(error)
        else resolve(value)
      }
      const timer = setTimeout(() => finish(new Error('UIA worker did not become ready')), 20_000)
      if (timer && typeof timer.unref === 'function') timer.unref()
      const lines = readline.createInterface({ input: proc.stdout })
      lines.on('line', (line) => {
        const text = String(line || '').trim()
        if (!text) return
        let message
        try {
          message = JSON.parse(text)
        } catch {
          this.stderr += `${truncate(text, 400)}\n`
          return
        }
        if (message.type === 'ready') {
          clearTimeout(timer)
          this.workerReady = true
          finish(null, message)
          return
        }
        if (message.type === 'closed') return
        if (message.id !== undefined && this.pending.has(message.id)) {
          const entry = this.pending.get(message.id)
          this.pending.delete(message.id)
          clearTimeout(entry.timer)
          if (message.ok === false) entry.reject(new Error(message.error || 'worker request failed'))
          else entry.resolve(message)
          return
        }
        this.trace('computer:worker-message', truncate(text, 300))
      })
      proc.stderr.on('data', (chunk) => {
        this.stderr += String(chunk)
        if (this.stderr.length > 20_000) this.stderr = this.stderr.slice(-20_000)
      })
      proc.on('exit', (code) => {
        clearTimeout(timer)
        if (this.worker === proc) {
          this.worker = null
          this.workerReady = false
        }
        for (const [, entry] of this.pending) {
          clearTimeout(entry.timer)
          entry.reject(this.tagStop(new Error(`UIA worker exited (${code})${this.stderr ? `: ${truncate(this.stderr, 400)}` : ''}`)))
        }
        this.pending.clear()
        // A worker that died on its own ends the takeover: the glow and the
        // hotkey belong to a live lease, not to a dead helper.
        if (this.worker === null) {
          this.stopHotkey()
          this.stopOverlay()
        }
        if (!settled) {
          finish(new Error(`UIA worker exited before ready (${code})${this.stderr ? `: ${truncate(this.stderr, 400)}` : ''}`))
        }
      })
    })
    this.starting = starting
    try {
      await starting
    } catch (error) {
      this.killWorker()
      throw error
    } finally {
      if (this.starting === starting) this.starting = null
    }
  }

  async request(cmd, params = {}, timeoutMs = WORKER_TIMEOUT_MS) {
    await this.ensureWorker()
    const id = ++this.seq
    const message = JSON.stringify({ id, cmd, ...params })
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        this.killWorker()
        reject(this.tagStop(new Error(`UIA worker timed out: ${cmd}`)))
      }, Math.max(1_000, timeoutMs))
      if (timer && typeof timer.unref === 'function') timer.unref()
      this.pending.set(id, { resolve, reject, timer, cmd })
      try {
        this.worker.stdin.write(`${message}\n`)
      } catch (error) {
        this.pending.delete(id)
        clearTimeout(timer)
        reject(new Error(`could not write to UIA worker: ${error instanceof Error ? error.message : String(error)}`))
      }
    })
  }

  /** Mark an error as a human stop when the stop file exists. */
  tagStop(error) {
    if (error && existsSync(this.stopFile)) error.code = 'stopped'
    return error
  }

  spawnHelper(script, args) {
    const powershell = resolvePowerShell({ platform: this.platform, env: this.env, exists: this.exists })
    if (!powershell) throw new Error('Windows PowerShell was not found')
    if (!existsSync(script)) throw new Error(`missing helper script: ${script}`)
    return spawn(powershell, [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass',
      '-File', script,
      ...args,
    ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  }

  /**
   * The global stop hotkey, in its own process. It never depends on the UIA
   * worker being alive: a worker blocked inside a UIA call is exactly the case
   * where the human must still be able to stop the lane.
   */
  async startHotkey() {
    if (this.platform !== 'win32') return
    if (this.hotkey && this.hotkey.exitCode === null && !this.hotkey.killed) return
    const hotkey = this.stopHotkeyName()
    const workerPid = this.worker && this.worker.exitCode === null ? this.worker.pid : 0
    this.stopHotkey()
    this.hotkeyError = ''
    let proc
    try {
      proc = this.spawnHelper(this.hotkeyScript, [
        '-StopFile', this.stopFile,
        '-Hotkey', hotkey,
        '-KillPid', String(workerPid),
      ])
    } catch (error) {
      this.hotkeyError = error instanceof Error ? error.message : String(error)
      return
    }
    this.hotkey = proc
    this.hotkeyInfo = { hotkey, pid: proc.pid, startedAt: Date.now(), mode: '' }
    await new Promise((resolve) => {
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        resolve()
      }
      const timer = setTimeout(finish, TAKE_HELPER_READY_MS)
      if (timer && typeof timer.unref === 'function') timer.unref()
      const lines = readline.createInterface({ input: proc.stdout })
      lines.on('line', (line) => {
        const text = String(line || '').trim()
        if (!text) return
        try {
          const message = JSON.parse(text)
          if (message.type === 'ready') {
            if (this.hotkeyInfo && this.hotkeyInfo.pid === proc.pid) {
              this.hotkeyInfo.ready = true
              this.hotkeyInfo.mode = String(message.mode || 'register')
            }
            finish()
          } else if (message.type === 'error') {
            this.hotkeyError = String(message.error || 'hotkey registration failed')
            finish()
          }
        } catch {
          // ignore non-JSON diagnostics
        }
      })
      proc.stderr.on('data', (chunk) => {
        this.hotkeyError = truncate(String(chunk), 300)
      })
      proc.on('error', (error) => {
        this.hotkeyError = `hotkey helper failed to start: ${error instanceof Error ? error.message : String(error)}`
        finish()
      })
      proc.on('exit', (code) => {
        if (this.hotkey === proc) {
          this.hotkey = null
          this.hotkeyInfo = null
          if (code && !this.hotkeyError) this.hotkeyError = `hotkey helper exited (${code})`
        }
        finish()
      })
    })
  }

  stopHotkey() {
    const proc = this.hotkey
    this.hotkey = null
    this.hotkeyInfo = null
    if (proc && !proc.killed) {
      try { proc.kill() } catch { /* already gone */ }
    }
  }

  /**
   * The screen-wide takeover glow. It is a topmost, click-through WPF window
   * over the whole virtual screen, so the hint stays visible while the human
   * works in another application — an in-page border only ever framed the DSH
   * renderer. The window closes itself on the stop file or when the lease the
   * heartbeat describes runs out; a missing WPF degrades to nothing and never
   * blocks control.
   */
  async startOverlay(label = '') {
    if (this.platform !== 'win32') return
    if (this.overlay && this.overlay.exitCode === null && !this.overlay.killed) return
    this.stopOverlay()
    this.overlayError = ''
    let proc
    try {
      proc = this.spawnHelper(this.overlayScript, [
        '-StopFile', this.stopFile,
        '-LeaseFile', this.leaseFile,
        '-Hotkey', this.stopHotkeyName(),
        '-Label', label || `AI 接管中 · 按 ${this.stopHotkeyName()} 中止`,
        '-ParentPid', String(process.pid),
      ])
    } catch (error) {
      this.overlayError = error instanceof Error ? error.message : String(error)
      return
    }
    this.overlay = proc
    this.overlayInfo = { pid: proc.pid, startedAt: Date.now(), mode: '' }
    await new Promise((resolve) => {
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        resolve()
      }
      const timer = setTimeout(finish, TAKE_HELPER_READY_MS)
      if (timer && typeof timer.unref === 'function') timer.unref()
      const lines = readline.createInterface({ input: proc.stdout })
      lines.on('line', (line) => {
        const text = String(line || '').trim()
        if (!text) return
        try {
          const message = JSON.parse(text)
          if (message.type === 'ready') {
            if (this.overlayInfo && this.overlayInfo.pid === proc.pid) {
              this.overlayInfo.ready = true
              this.overlayInfo.mode = String(message.mode || 'wpf')
              this.overlayInfo.bounds = message.bounds || null
            }
            finish()
          } else if (message.type === 'error') {
            this.overlayError = String(message.error || 'overlay failed')
            finish()
          }
        } catch {
          // ignore non-JSON diagnostics
        }
      })
      proc.stderr.on('data', (chunk) => {
        this.overlayError = truncate(String(chunk), 300)
      })
      proc.on('error', (error) => {
        this.overlayError = `overlay failed to start: ${error instanceof Error ? error.message : String(error)}`
        finish()
      })
      proc.on('exit', (code) => {
        if (this.overlay === proc) {
          this.overlay = null
          this.overlayInfo = null
          if (code && !this.overlayError) this.overlayError = `overlay exited (${code})`
        }
        finish()
      })
    })
  }

  stopOverlay() {
    const proc = this.overlay
    this.overlay = null
    this.overlayInfo = null
    if (proc && !proc.killed) {
      try { proc.kill() } catch { /* already gone */ }
    }
  }

  killWorker() {
    const proc = this.worker
    this.worker = null
    this.workerReady = false
    this.starting = null
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer)
      entry.reject(this.tagStop(new Error('UIA worker is stopping')))
    }
    this.pending.clear()
    if (!proc) return
    this.stopHotkey()
    this.stopOverlay()
    try {
      if (this.platform === 'win32') {
        spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
      } else {
        proc.kill()
      }
    } catch {
      try { proc.kill() } catch { /* already gone */ }
    }
  }

  async probeView() {
    const info = await this.request('ping')
    return {
      ok: true,
      action: 'probe',
      screen: info.screen,
      powershell: info.powershell,
      text: `computer_use ready\npowershell: ${info.powershell}\nscreen: ${info.screen?.width || '?'}x${info.screen?.height || '?'}`,
    }
  }

  async listView() {
    const info = await this.request('list')
    const windows = listLooksLikeArray(info.windows)
    const lines = windows.map((window) => {
      const flags = [
        window.foreground ? 'foreground' : '',
        window.minimized ? 'minimized' : '',
        window.denied ? 'denied' : '',
      ].filter(Boolean).join(',')
      const app = [
        window.processName ? `process=${window.processName}` : '',
        window.className ? `class=${window.className}` : '',
      ].filter(Boolean).join(' ')
      const reason = window.denied && window.deniedReason ? ` (${window.deniedReason})` : ''
      return `${window.pid} hwnd=${window.hwnd} ${app ? `${app} ` : ''}${flags ? `[${flags}] ` : ''}${window.title}${reason}`
    })
    return {
      ok: true,
      action: 'list_windows',
      windows,
      text: [`computer windows (${windows.length})`, ...lines].join('\n'),
    }
  }

  async foregroundView() {
    const info = await this.request('foreground')
    const fg = info.foreground || {}
    return {
      ok: true,
      action: 'foreground',
      foreground: fg,
      text: `foreground: ${fg.pid} hwnd=${fg.hwnd} process=${fg.processName || '?'} ${fg.title || ''}\nidleMs: ${fg.idleMs}`,
    }
  }

  async idleView() {
    const info = await this.request('idle')
    return { ok: true, action: 'idle', idleMs: info.idleMs, text: `human idle: ${info.idleMs}ms` }
  }

  async snapshotView(args) {
    const hwnd = numberOrNull(args.hwnd)
    if (!hwnd) throw new Error('snapshot needs hwnd from list_windows')
    const info = await this.request('snapshot', {
      hwnd,
      depth: numberOrNull(args.depth) || 8,
      maxNodes: numberOrNull(args.maxNodes) || 300,
    }, 45_000)
    const nodes = listLooksLikeArray(info.nodes)
    const lines = nodes.map((node) => {
      const indent = '  '.repeat(Math.max(0, Number(node.depth) || 0))
      const patterns = Array.isArray(node.patterns) && node.patterns.length ? ` [${node.patterns.join(',')}]` : ''
      const states = [
        node.enabled === false ? 'disabled' : '',
        node.offscreen ? 'offscreen' : '',
        node.focusable ? 'focusable' : '',
        node.password ? 'password' : '',
      ].filter(Boolean).join(',')
      const value = !node.password && typeof node.value === 'string' && node.value
        ? ` = ${JSON.stringify(truncate(node.value, 120))}`
        : ''
      return `${indent}${node.id} ${node.type} ${JSON.stringify(truncate(node.name, 160))}${value}${patterns}${states ? ` (${states})` : ''}`
    })
    return {
      ok: true,
      action: 'snapshot',
      hwnd,
      pid: info.pid,
      processName: info.processName || '',
      title: info.title,
      count: info.count,
      truncated: info.truncated === true,
      nodes,
      text: [
        `computer snapshot hwnd=${hwnd} pid=${info.pid}${info.processName ? ` process=${info.processName}` : ''} ${info.title || ''}`,
        `nodes: ${info.count}${info.truncated ? ' (truncated; raise maxNodes or narrow depth)' : ''}`,
        ...lines,
      ].join('\n'),
    }
  }

  async clickView(args) {
    const elementId = textOr(args.elementId)
    const hwnd = numberOrNull(args.hwnd)
    const x = numberOrNull(args.x)
    const y = numberOrNull(args.y)
    let info
    let target
    if (elementId) {
      info = await this.request('invoke', { elementId })
      target = elementId
    } else if (x !== null && y !== null) {
      info = await this.request('click', {
        x,
        y,
        hwnd: hwnd || 0,
        button: textOr(args.button, 'left'),
        count: Math.max(1, Math.min(3, numberOrNull(args.count) || 1)),
      })
      target = `(${x},${y})`
    } else {
      throw new Error('click needs elementId or x/y')
    }
    return {
      ok: true,
      action: 'click',
      target,
      method: info.method,
      detail: info.detail || '',
      text: `computer click ${target}\nmethod: ${info.method}${info.detail ? ` (${info.detail})` : ''}`,
    }
  }

  async typeView(args) {
    const text = textOr(args.text)
    if (!text) throw new Error('type needs text')
    const elementId = textOr(args.elementId)
    const hwnd = numberOrNull(args.hwnd)
    const info = await this.request('type', {
      text,
      elementId: elementId || '',
      replace: args.replace === true,
      hwnd: hwnd || 0,
    })
    let submitted = null
    if (args.submit === true) {
      submitted = await this.request('key', { keys: 'Enter', hwnd: hwnd || 0 })
    }
    // The worker only reports value/matched for the setValue path; `type` is
    // click-and-send, so keep those keys out entirely instead of passing an
    // undefined through (see losslessResult).
    const result = {
      ok: true,
      action: 'type',
      target: elementId || (hwnd ? `hwnd=${hwnd}` : 'foreground'),
      method: info.method,
      text: `computer type ${text.length} chars into ${elementId || (hwnd ? `hwnd=${hwnd}` : 'foreground')}\nmethod: ${info.method}${Number.isFinite(info.x) ? ` (click at ${info.x},${info.y})` : ''}${submitted ? '\nsubmitted with Enter' : ''}`,
    }
    if (typeof info.value === 'string') result.value = info.value
    if (typeof info.matched === 'boolean') result.matched = info.matched
    return result
  }

  async keyView(args) {
    const keys = textOr(args.keys || args.key)
    if (!keys) throw new Error('key needs keys, for example Ctrl+A or Enter')
    const hwnd = numberOrNull(args.hwnd)
    const info = await this.request('key', { keys, hwnd: hwnd || 0 })
    return {
      ok: true,
      action: 'key',
      target: keys,
      method: info.method,
      text: `computer key ${keys}\nmethod: ${info.method}`,
    }
  }

  async scrollView(args) {
    const elementId = textOr(args.elementId)
    const x = numberOrNull(args.x)
    const y = numberOrNull(args.y)
    const direction = ['up', 'down', 'left', 'right'].includes(textOr(args.direction)) ? textOr(args.direction) : 'down'
    const info = await this.request('scroll', {
      elementId: elementId || '',
      x: x === null ? 0 : x,
      y: y === null ? 0 : y,
      direction,
      amount: Math.max(1, Math.min(20, numberOrNull(args.amount) || 3)),
    })
    return {
      ok: true,
      action: 'scroll',
      target: elementId || `(${x || 0},${y || 0})`,
      text: `computer scroll ${direction} at ${elementId || `(${x || 0},${y || 0})`}\nmethod: ${info.method}`,
    }
  }

  async moveView(args) {
    const elementId = textOr(args.elementId)
    const x = numberOrNull(args.x)
    const y = numberOrNull(args.y)
    if (!elementId && (x === null || y === null)) throw new Error('move needs elementId or x/y')
    const info = await this.request('move', {
      elementId: elementId || '',
      x: x === null ? 0 : x,
      y: y === null ? 0 : y,
    })
    const target = elementId || `(${x},${y})`
    return {
      ok: true,
      action: 'move',
      target,
      method: info.method,
      point: { x: info.x, y: info.y },
      text: `computer move ${target}\nmethod: ${info.method} at ${info.x},${info.y}`,
    }
  }

  async dragView(args) {
    const elementId = textOr(args.elementId)
    const toElementId = textOr(args.toElementId)
    const x = numberOrNull(args.x)
    const y = numberOrNull(args.y)
    const toX = numberOrNull(args.toX)
    const toY = numberOrNull(args.toY)
    if (!elementId && (x === null || y === null)) throw new Error('drag needs elementId (start) or x/y')
    if (!toElementId && (toX === null || toY === null)) throw new Error('drag needs toElementId or toX/toY')
    const steps = Math.max(2, Math.min(40, numberOrNull(args.steps) || 12))
    const info = await this.request('drag', {
      elementId: elementId || '',
      x: x === null ? 0 : x,
      y: y === null ? 0 : y,
      toElementId: toElementId || '',
      toX: toX === null ? 0 : toX,
      toY: toY === null ? 0 : toY,
      steps,
      button: textOr(args.button, 'left'),
    }, 45_000)
    const from = elementId || `(${x},${y})`
    const to = toElementId || `(${toX},${toY})`
    return {
      ok: true,
      action: 'drag',
      target: `${from} → ${to}`,
      from: { x: info.fromX, y: info.fromY },
      to: { x: info.toX, y: info.toY },
      steps,
      text: `computer drag ${from} → ${to}\nsteps: ${steps}`,
    }
  }

  async windowView(args) {
    const hwnd = numberOrNull(args.hwnd)
    if (!hwnd) throw new Error('window needs hwnd from list_windows')
    const named = textOr(args.state)
    const state = ['minimize', 'maximize', 'restore', 'close'].includes(named) ? named : ''
    if (!state) throw new Error('window needs state: minimize, maximize, restore or close')
    const info = await this.request('window', { hwnd, state })
    return {
      ok: true,
      action: 'window',
      target: `hwnd=${hwnd}`,
      state,
      minimized: info.minimized === true,
      text: `computer window ${state} hwnd=${hwnd}${info.minimized ? '\nwindow is minimized' : ''}`,
    }
  }

  async screenshotView(args) {
    const hwnd = numberOrNull(args.hwnd)
    const requested = textOr(args.mode)
    const mode = requested === 'screen' ? 'screen' : 'print'
    let info = await this.request('screenshot', { hwnd: hwnd || 0, mode }, 45_000)
    let blank = screenLooksBlank(info.stats)
    let retried = false
    if (blank && mode === 'print') {
      // PrintWindow does not fail on GPU-composited or minimised windows, it
      // returns a black frame. Re-capture the visible screen before answering.
      retried = true
      info = await this.request('screenshot', { hwnd: hwnd || 0, mode: 'screen' }, 45_000)
      blank = screenLooksBlank(info.stats)
    }
    let png = null
    try {
      png = readFileSync(info.path)
    } catch {
      png = null
    }
    const images = []
    if (png && this.saveImage) {
      try {
        const ref = await this.saveImage({ data: png, mediaType: 'image/png', name: `computer-${hwnd || 'foreground'}.png` })
        if (ref) images.push(ref)
      } catch (error) {
        this.trace('computer:attachment-failed', error instanceof Error ? error.message : String(error))
      }
    }
    const notes = []
    if (info.printed === false && info.mode === 'screen') notes.push('captured the visible screen')
    if (retried) notes.push('PrintWindow returned an empty frame; retried with the visible screen')
    if (blank) notes.push('the frame is still near-black; the window may be minimised or not painted — bring it to the front (window restore) and try again, or snapshot the window instead')
    return {
      ok: !blank,
      action: 'screenshot',
      path: info.path,
      width: info.width,
      height: info.height,
      printed: info.printed,
      mode: info.mode,
      blank,
      retried,
      bytes: png ? png.length : 0,
      images,
      text: [
        `computer screenshot hwnd=${hwnd || 'foreground'} ${info.width}x${info.height} (${info.mode || mode})`,
        `path: ${info.path}`,
        ...notes.map((note) => `note: ${note}`),
      ].join('\n'),
    }
  }

  async waitView(args) {
    const ms = Math.max(0, Math.min(60_000, numberOrNull(args.ms) || 0))
    const titleContains = textOr(args.titleContains)
    const info = await this.request('wait', { ms, titleContains }, ms + 10_000)
    if (info.title) {
      return {
        ok: true,
        action: 'wait',
        target: titleContains,
        window: info,
        text: `computer wait: found ${info.pid} hwnd=${info.hwnd} ${info.title}`,
      }
    }
    return { ok: true, action: 'wait', target: titleContains || `${ms}ms`, text: `computer wait ${ms}ms` }
  }

  async statusView(sessionId) {
    const control = this.controlOf().status()
    const settings = this.settings()
    const supported = this.supported()
    const running = Boolean(this.worker && this.worker.exitCode === null)
    const hotkeyRunning = Boolean(this.hotkey && this.hotkey.exitCode === null)
    const overlayRunning = Boolean(this.overlay && this.overlay.exitCode === null)
    const hotkeyMode = (this.hotkeyInfo && this.hotkeyInfo.mode) || ''
    const overlayMode = (this.overlayInfo && this.overlayInfo.mode) || ''
    const text = [
      `computer_use ${supported ? (running ? 'worker ready' : 'idle') : 'unsupported'}`,
      `platform: ${this.platform}`,
      `powershell: ${supported ? resolvePowerShell({ platform: this.platform, env: this.env, exists: this.exists }) : '—'}`,
      `worker: ${running ? `pid ${this.worker.pid}` : 'stopped'}`,
      `stopHotkey: ${normalizeHotkey(settings.stopHotkey)}`,
      `hotkey: ${hotkeyRunning ? `${hotkeyMode || 'starting'} (pid ${this.hotkey.pid})` : 'not running'}${this.hotkeyError ? ` · ${this.hotkeyError}` : ''}`,
      `overlay: ${overlayRunning ? `${overlayMode || 'starting'} (pid ${this.overlay.pid})` : 'not running'}${this.overlayError ? ` · ${this.overlayError}` : ''}`,
      `control: ${control.active ? `active (${control.scope})` : 'idle'}${control.stopped ? ' · stopped' : ''}`,
    ].filter(Boolean).join('\n')
    return {
      ok: supported,
      action: 'status',
      supported,
      platform: this.platform,
      powershell: supported ? resolvePowerShell({ platform: this.platform, env: this.env, exists: this.exists }) : '',
      worker: running ? { running: true, pid: this.worker.pid, startedAt: this.lastWorker?.startedAt || 0 } : { running: false },
      stopHotkey: normalizeHotkey(settings.stopHotkey),
      hotkey: { running: hotkeyRunning, pid: hotkeyRunning ? this.hotkey.pid : 0, mode: hotkeyMode, error: this.hotkeyError },
      hotkeyError: this.hotkeyError,
      overlay: { running: overlayRunning, pid: overlayRunning ? this.overlay.pid : 0, mode: overlayMode, error: this.overlayError },
      overlayError: this.overlayError,
      control,
      sessionId: sessionId || '',
      text,
    }
  }

  async dispose() {
    this.closed = true
    this.cancelIdleRelease()
    this.cancelWebGlowStop()
    this.stopHotkey()
    this.stopOverlay()
    this.killWorker()
    this.clearLeaseFile()
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        rmSync(this.shotsDir, { recursive: true, force: true })
        break
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
    }
  }
}

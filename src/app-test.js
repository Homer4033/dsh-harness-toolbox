/**
 * In-app rendering probe for the plugin's own panel.
 *
 * The browser half of this plugin already runs inside the DSH page, so it can
 * read the live DOM of the panel it renders and dispatch plain DOM events —
 * no separate browser, no authentication workaround, and no real mouse. This
 * module is the host-side queue: an agent tool enqueues one command, the client
 * keeps a long-poll open, executes the command in the page and posts the result
 * back. Selectors are confined to the panel root (`.ct-page`); this is a
 * rendering check for our own UI, not general host control.
 *
 * The queue is intentionally tiny and process-local: a command dead after its
 * timeout, and a closed bridge rejects every waiter so a plugin reload cannot
 * leave a pending promise behind.
 */

/** The only actions the page driver accepts. `status` is host-only. */
export const APP_TEST_ACTIONS = ['open', 'snapshot', 'read', 'styles', 'click', 'fill', 'wait', 'align', 'console']
/** Long-poll ceiling; the client reconnects immediately after a timeout. */
export const APP_TEST_MAX_WAIT_MS = 25_000
export const APP_TEST_DEFAULT_WAIT_MS = 20_000
/** How long one tool call waits for the page to run its command. */
export const APP_TEST_TIMEOUT_MS = 15_000
/** One result crossing the wire, after JSON encoding. */
export const APP_TEST_MAX_RESULT_CHARS = 256_000
/** The plugin panel root; every selector must resolve inside it. */
export const APP_TEST_ROOT_SELECTOR = '.ct-page'

function appTestError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function clampInt(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(Math.max(Math.round(number), min), max)
}

/**
 * Validate one agent command. The client repeats the check on its side; a
 * bounded, explicit argument set keeps a typo from becoming page work.
 */
export function normalizeAppTestCommand(input) {
  const source = input && typeof input === 'object' ? input : {}
  const action = typeof source.action === 'string' ? source.action.trim() : ''
  if (!APP_TEST_ACTIONS.includes(action)) {
    throw appTestError(400, `action must be one of ${APP_TEST_ACTIONS.join(', ')}`)
  }
  const args = {}
  if (source.selector !== undefined) {
    const selector = String(source.selector).trim()
    if (!selector) throw appTestError(400, 'selector cannot be empty')
    args.selector = selector.slice(0, 500)
  }
  if (source.value !== undefined) args.value = String(source.value).slice(0, 4_000)
  if (action === 'snapshot') {
    args.maxNodes = clampInt(source.maxNodes, 10, 600, 300)
    args.depth = clampInt(source.depth, 1, 20, 8)
  }
  if (action === 'wait') args.waitMs = clampInt(source.waitMs, 100, 8_000, 3_000)
  if (action === 'align') {
    const list = Array.isArray(source.selectors) ? source.selectors : []
    args.selectors = list
      .filter((item) => typeof item === 'string' && item.trim())
      .map((item) => item.trim().slice(0, 300))
      .slice(0, 20)
    if (args.selectors.length < 2) throw appTestError(400, 'align needs at least two selectors')
    args.tolerance = clampInt(source.tolerance, 0, 8, 1)
  }
  if (action === 'click' || action === 'fill' || action === 'read' || action === 'styles') {
    const selector = args.selector || ''
    if (selector !== APP_TEST_ROOT_SELECTOR && !selector) {
      throw appTestError(400, `${action} needs a selector`)
    }
  }
  if (action === 'fill' && args.value === undefined) throw appTestError(400, 'fill needs a value')
  return { action, args }
}

/** Host-only status text for the tool. */
export function appTestStatusText(status) {
  const connected = status && status.connected === true
  const pending = status && Number.isFinite(status.pending) ? status.pending : 0
  const queued = status && Number.isFinite(status.queued) ? status.queued : 0
  return [
    connected ? 'DSH 页面：已连接（渲染驱动在等命令）' : 'DSH 页面：未连接（页面刚加载或插件重载中）',
    `待处理结果 ${pending} · 排队命令 ${queued}${status && status.lastAction ? ` · 上一条 ${status.lastAction}` : ''}`,
  ].join('\n')
}

/**
 * The command queue. One instance per plugin activation; both the HTTP route
 * and the `app_test` tool talk to it, so no second transport is needed.
 */
export class AppTestBridge {
  constructor(options = {}) {
    this.timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : APP_TEST_TIMEOUT_MS
    this.maxWaitMs = Number.isFinite(options.maxWaitMs) ? options.maxWaitMs : APP_TEST_MAX_WAIT_MS
    this.waiters = []
    this.queue = []
    this.pending = new Map()
    this.counter = 0
    this.lastAction = ''
    this.lastError = ''
    this.closed = false
  }

  status() {
    return {
      connected: this.waiters.length > 0,
      pending: this.pending.size,
      queued: this.queue.length,
      lastAction: this.lastAction,
      lastError: this.lastError,
    }
  }

  /** One command with a fresh id; the page echoes that id with its result. */
  create(action, args) {
    this.counter += 1
    return {
      id: `app-${process.pid.toString(36)}-${Date.now().toString(36)}-${this.counter}`,
      action,
      args: args && typeof args === 'object' ? args : {},
      at: new Date().toISOString(),
    }
  }

  /**
   * Enqueue a command and resolve with the page's result. A waiter already
   * parked in a long-poll takes it immediately; otherwise it waits in the FIFO
   * until a client polls, or the timeout rejects this call alone.
   */
  run(command, timeoutMs) {
    if (this.closed) return Promise.reject(appTestError(503, 'the app-test bridge is closed'))
    const timeout = Number.isFinite(timeoutMs) ? timeoutMs : this.timeoutMs
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(command.id)
        const error = appTestError(504, `the DSH page did not answer "${command.action}" within ${timeout} ms`)
        this.lastError = error.message
        reject(error)
      }, timeout)
      this.pending.set(command.id, { command, resolve, reject, timer })
      const waiter = this.waiters.shift()
      if (waiter) {
        clearTimeout(waiter.timer)
        waiter.resolve(command)
        return
      }
      this.queue.push(command)
    })
  }

  /**
   * The client's long-poll. Resolves with a queued command, or null after the
   * wait so the browser can immediately issue the next poll. The returned
   * handle can cancel the waiter when the HTTP request closes early.
   */
  nextCommand(waitMs) {
    const wait = clampInt(waitMs, 0, this.maxWaitMs, APP_TEST_DEFAULT_WAIT_MS)
    if (this.queue.length > 0) return { promise: Promise.resolve(this.queue.shift()), cancel() {} }
    if (wait === 0) return { promise: Promise.resolve(null), cancel() {} }
    let entry
    const promise = new Promise((resolve) => {
      entry = { resolve, timer: null }
      entry.timer = setTimeout(() => {
        this.waiters = this.waiters.filter((item) => item !== entry)
        resolve(null)
      }, wait)
      this.waiters.push(entry)
    })
    return {
      promise,
      cancel: () => {
        this.waiters = this.waiters.filter((item) => item !== entry)
        if (entry.timer) clearTimeout(entry.timer)
        entry.resolve(null)
      },
    }
  }

  /** Store the page's result; false for an unknown or expired command id. */
  submit(id, result) {
    const entry = typeof id === 'string' ? this.pending.get(id) : null
    if (!entry) return false
    this.pending.delete(id)
    clearTimeout(entry.timer)
    this.lastAction = entry.command.action
    this.lastError = ''
    let value = result && typeof result === 'object' ? result : { ok: false, error: 'the page returned no result object' }
    let encoded = ''
    try {
      encoded = JSON.stringify(value)
    } catch {
      value = { ok: false, error: 'the page result was not JSON-serializable' }
      encoded = JSON.stringify(value)
    }
    if (encoded.length > APP_TEST_MAX_RESULT_CHARS) {
      value = { ok: false, error: `the page result was larger than ${APP_TEST_MAX_RESULT_CHARS} characters` }
    }
    entry.resolve(value)
    return true
  }

  /** Reject every pending call and release every waiter (plugin unload). */
  close(reason) {
    if (this.closed) return
    this.closed = true
    for (const waiter of this.waiters.splice(0)) {
      if (waiter.timer) clearTimeout(waiter.timer)
      waiter.resolve(null)
    }
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer)
      entry.reject(appTestError(503, reason || 'the app-test bridge closed before the page answered'))
    }
    this.pending.clear()
    this.queue.length = 0
  }
}

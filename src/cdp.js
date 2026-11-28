/**
 * Minimal Chrome DevTools Protocol client built on Node's global WebSocket
 * (Node >= 22). No Playwright/Puppeteer dependency: the plugin only needs
 * request/response, flattened sessions and page events.
 */

export class CdpError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'CdpError'
    this.code = options.code || 'cdp-error'
    this.method = options.method || ''
    this.cdpCode = options.cdpCode
  }
}

function openTimeout(timeoutMs) {
  return new Promise((_, reject) => {
    const timer = setTimeout(() => reject(new CdpError('CDP WebSocket open timed out', { code: 'open-timeout' })), timeoutMs)
    if (timer && typeof timer.unref === 'function') timer.unref()
  })
}

export class CdpConnection {
  /**
   * @param {WebSocket} ws
   * @param {{ timeoutMs?: number }} [options]
   */
  constructor(ws, options = {}) {
    this.ws = ws
    this.timeoutMs = Math.max(1_000, Number(options.timeoutMs) || 30_000)
    this.closed = false
    this.seq = 0
    this.pending = new Map()
    this.listeners = new Map()
    this.onClose = options.onClose || null
    ws.addEventListener('message', (event) => {
      const text = typeof event.data === 'string'
        ? event.data
        : (event.data && typeof event.data.text === 'function' ? event.data.text() : String(event.data))
      this.#receive(text)
    })
    ws.addEventListener('close', () => this.#closed())
    ws.addEventListener('error', () => this.#closed())
  }

  static async open(url, options = {}) {
    if (typeof WebSocket !== 'function') {
      throw new CdpError('this Node build has no global WebSocket; Node >= 22 is required', { code: 'no-websocket' })
    }
    const timeoutMs = Math.max(1_000, Number(options.timeoutMs) || 15_000)
    const ws = new WebSocket(url)
    await Promise.race([
      new Promise((resolve, reject) => {
        const onOpen = () => {
          cleanup()
          resolve()
        }
        const onError = () => {
          cleanup()
          reject(new CdpError('CDP WebSocket failed to open', { code: 'open-failed' }))
        }
        const cleanup = () => {
          ws.removeEventListener('open', onOpen)
          ws.removeEventListener('error', onError)
        }
        ws.addEventListener('open', onOpen, { once: true })
        ws.addEventListener('error', onError, { once: true })
      }),
      openTimeout(timeoutMs),
    ])
    return new CdpConnection(ws, options)
  }

  #closed() {
    if (this.closed) return
    this.closed = true
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer)
      entry.reject(new CdpError('CDP connection closed', { code: 'closed' }))
    }
    this.pending.clear()
    if (typeof this.onClose === 'function') {
      try { this.onClose() } catch { /* ignore */ }
    }
  }

  #receive(text) {
    let message
    try {
      message = JSON.parse(text)
    } catch {
      return
    }
    if (message.id !== undefined && this.pending.has(message.id)) {
      const entry = this.pending.get(message.id)
      this.pending.delete(message.id)
      clearTimeout(entry.timer)
      if (message.error) {
        entry.reject(new CdpError(
          message.error.message || 'CDP command failed',
          { code: 'command-failed', method: entry.method, cdpCode: message.error.code },
        ))
      } else {
        entry.resolve(message.result || {})
      }
      return
    }
    if (typeof message.method !== 'string') return
    const methodListeners = this.listeners.get(message.method)
    if (!methodListeners) return
    for (const listener of [...methodListeners]) {
      try {
        listener(message.params || {}, message.sessionId, message.method)
      } catch {
        // A listener error must not break the protocol loop.
      }
    }
  }

  send(method, params = {}, sessionId) {
    if (this.closed) return Promise.reject(new CdpError('CDP connection is closed', { code: 'closed', method }))
    const id = ++this.seq
    const timeoutMs = Math.max(1_000, this.timeoutMs)
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new CdpError(`CDP command timed out: ${method}`, { code: 'command-timeout', method }))
      }, timeoutMs)
      if (timer && typeof timer.unref === 'function') timer.unref()
      this.pending.set(id, { resolve, reject, timer, method })
      try {
        this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
      } catch (error) {
        this.pending.delete(id)
        clearTimeout(timer)
        reject(new CdpError(`CDP send failed: ${error instanceof Error ? error.message : String(error)}`, { code: 'send-failed', method }))
      }
    })
  }

  /** Subscribe to a protocol event; returns an unsubscribe function. */
  on(method, listener) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set())
    this.listeners.get(method).add(listener)
    return () => {
      const set = this.listeners.get(method)
      if (set) {
        set.delete(listener)
        if (set.size === 0) this.listeners.delete(method)
      }
    }
  }

  /**
   * Wait for one event. `predicate(params, sessionId)` narrows the match;
   * `sessionId` filters flattened-session events.
   */
  waitFor(method, options = {}) {
    const timeoutMs = Math.max(1_000, Number(options.timeoutMs) || 30_000)
    const sessionId = options.sessionId || ''
    const predicate = typeof options.predicate === 'function' ? options.predicate : () => true
    return new Promise((resolve, reject) => {
      let off = () => {}
      const timer = setTimeout(() => {
        off()
        reject(new CdpError(`CDP event timed out: ${method}`, { code: 'event-timeout', method }))
      }, timeoutMs)
      if (timer && typeof timer.unref === 'function') timer.unref()
      off = this.on(method, (params, eventSession) => {
        if (sessionId && eventSession && eventSession !== sessionId) return
        if (!predicate(params, eventSession)) return
        clearTimeout(timer)
        off()
        resolve({ params, sessionId: eventSession })
      })
    })
  }

  close() {
    if (this.closed) return
    try {
      this.ws.close()
    } catch {
      // The socket may already be gone.
    }
    this.#closed()
  }
}

export function sleep(ms) {
  return new Promise((resolve) => {
    // Do not unref: an awaited sleep is part of an operation that must finish.
    // The idle timers in WebTester are unref'd explicitly instead.
    setTimeout(resolve, Math.max(0, ms))
  })
}

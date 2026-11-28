/**
 * Headless web testing over the Chrome DevTools Protocol.
 *
 * The hard requirement is "do not take the mouse": a headless Chromium gets
 * no OS window and CDP input is delivered inside the browser's own input
 * pipeline, so the real cursor and the foreground window never move. The
 * browser uses a throw-away profile, never the user's browser profile.
 *
 * One tool (`web_test`) keeps the catalog small. The class owns one browser
 * and one page; every action is serialized and checked against the shared
 * control lease so a human can stop a run from the panel at any point.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { CdpConnection, CdpError, sleep } from './cdp.js'

export const WEB_ACTIONS = [
  'open', 'navigate', 'snapshot', 'click', 'fill', 'type', 'press', 'read',
  'screenshot', 'wait', 'eval', 'console', 'network', 'status', 'stop', 'close',
]

const DEFAULT_TIMEOUT_MS = 30_000
const IDLE_MS = 10 * 60_000
const MAX_TEXT = 20_000
const MAX_EVENTS = 200

const KEY_TABLE = {
  enter: { key: 'Enter', code: 'Enter', vk: 13 },
  return: { key: 'Enter', code: 'Enter', vk: 13 },
  tab: { key: 'Tab', code: 'Tab', vk: 9 },
  escape: { key: 'Escape', code: 'Escape', vk: 27 },
  esc: { key: 'Escape', code: 'Escape', vk: 27 },
  backspace: { key: 'Backspace', code: 'Backspace', vk: 8 },
  delete: { key: 'Delete', code: 'Delete', vk: 46 },
  insert: { key: 'Insert', code: 'Insert', vk: 45 },
  space: { key: ' ', code: 'Space', vk: 32 },
  home: { key: 'Home', code: 'Home', vk: 36 },
  end: { key: 'End', code: 'End', vk: 35 },
  pageup: { key: 'PageUp', code: 'PageUp', vk: 33, extended: true },
  pagedown: { key: 'PageDown', code: 'PageDown', vk: 34, extended: true },
  arrowup: { key: 'ArrowUp', code: 'ArrowUp', vk: 38, extended: true },
  arrowdown: { key: 'ArrowDown', code: 'ArrowDown', vk: 40, extended: true },
  arrowleft: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37, extended: true },
  arrowright: { key: 'ArrowRight', code: 'ArrowRight', vk: 39, extended: true },
  up: { key: 'ArrowUp', code: 'ArrowUp', vk: 38, extended: true },
  down: { key: 'ArrowDown', code: 'ArrowDown', vk: 40, extended: true },
  left: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37, extended: true },
  right: { key: 'ArrowRight', code: 'ArrowRight', vk: 39, extended: true },
}

const MODIFIERS = { alt: 1, ctrl: 2, control: 2, meta: 4, cmd: 4, win: 4, shift: 8 }

/** `Ctrl+Shift+A`, `Enter`, `a` → `{ key, code, vk, modifiers, printable }`. */
export function parseKeyCombo(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new Error('press needs a key, for example Enter or Ctrl+A')
  const parts = text.split('+').map((part) => part.trim()).filter(Boolean)
  if (parts.length === 0) throw new Error('press needs a key')
  const keyName = parts[parts.length - 1]
  let modifiers = 0
  for (const part of parts.slice(0, -1)) {
    const bit = MODIFIERS[part.toLowerCase()]
    if (!bit) throw new Error(`unknown modifier: ${part}`)
    modifiers |= bit
  }
  const lower = keyName.toLowerCase()
  const named = KEY_TABLE[lower]
  if (named) {
    return { ...named, modifiers, printable: named.key.length === 1 && modifiers === 0 }
  }
  if (/^[A-Za-z]$/.test(keyName)) {
    const upper = keyName.toUpperCase()
    return {
      key: modifiers === 0 ? keyName.toLowerCase() : keyName.toLowerCase(),
      code: `Key${upper}`,
      vk: upper.charCodeAt(0),
      modifiers,
      printable: modifiers === 0,
    }
  }
  if (/^[0-9]$/.test(keyName)) {
    return { key: keyName, code: `Digit${keyName}`, vk: keyName.charCodeAt(0), modifiers, printable: modifiers === 0 }
  }
  if (/^F([1-9]|1[0-9]|2[0-4])$/i.test(keyName)) {
    const number = Number(keyName.slice(1))
    return { key: keyName.toUpperCase(), code: keyName.toUpperCase(), vk: 111 + number, modifiers, printable: false }
  }
  throw new Error(`unsupported key: ${keyName}`)
}

function stripQuotes(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  return text.replace(/^"(.*)"$/, '$1')
}

/** Candidate browser binaries, in preference order. */
export function browserCandidates(options = {}) {
  const platform = options.platform || process.platform
  const env = options.env || process.env
  const exists = options.exists || existsSync
  const list = []
  const explicit = stripQuotes(env.CT_WEB_BROWSER || env.DSH_WEB_BROWSER || '')
  if (explicit) list.push(explicit)
  if (platform === 'win32') {
    const pf = env.ProgramFiles || 'C:\\Program Files'
    const pf86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
    const local = env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
    list.push(
      join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    )
  } else if (platform === 'darwin') {
    list.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    )
  } else {
    list.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge',
      '/opt/microsoft/msedge/msedge',
    )
  }
  return [...new Set(list.filter((path) => typeof path === 'string' && path && exists(path)))]
}

export function resolveBrowser(options = {}) {
  const found = browserCandidates(options)
  if (found.length === 0) return null
  const path = found[0]
  const name = /msedge/i.test(path) ? 'Edge' : (/chrome/i.test(path) ? 'Chrome' : 'Chromium')
  return { path, name }
}

/** Only web URLs; local files, chrome pages and javascript: are refused. */
export function safeTargetUrl(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new Error('open needs a url')
  if (text === 'about:blank') return text
  let url
  try {
    url = new URL(text)
  } catch {
    throw new Error(`not a valid absolute URL: ${text}`)
  }
  if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
  if (url.protocol === 'data:' && /^data:text\/html/i.test(text)) return url.href
  throw new Error(`refusing ${url.protocol} URL; use http(s) (or about:blank / data:text/html)`)
}

function sessionIdOf(exec) {
  const session = exec && exec.agent ? exec.agent.session : undefined
  const header = session && session.header
  return header && typeof header.id === 'string' ? header.id : ''
}

function truncate(text, max = MAX_TEXT) {
  const value = typeof text === 'string' ? text : String(text == null ? '' : text)
  if (value.length <= max) return value
  return `${value.slice(0, max)}\n… [truncated ${value.length - max} chars]`
}

/**
 * Turn `Accessibility.getFullAXTree` nodes into the YAML-ish, ref-carrying
 * snapshot that agents act on. Refs are assigned only to nodes with a
 * `backendDOMNodeId`; `execute`/`click`/`fill` resolve them through
 * `DOM.resolveNode`, so a ref is an element handle, not a selector guess.
 */
export function snapshotLines(nodes, maxNodes = 400) {
  const list = Array.isArray(nodes) ? nodes : []
  const byId = new Map()
  for (const node of list) {
    if (node && node.nodeId !== undefined) byId.set(node.nodeId, node)
  }
  const axValue = (value) => (value && value.value !== undefined && value.value !== null ? String(value.value) : '')
  const depthOf = (node) => {
    let depth = 0
    let current = node
    while (current && current.parentId !== undefined && depth < 64) {
      const parent = byId.get(current.parentId)
      if (!parent) break
      current = parent
      depth += 1
    }
    return depth
  }
  const stateProps = new Set(['checked', 'disabled', 'expanded', 'selected', 'pressed', 'readonly', 'required', 'multiselectable'])
  const lines = []
  const refs = new Map()
  let count = 0
  let truncated = false
  for (const node of list) {
    if (!node || node.ignored === true) continue
    const role = axValue(node.role)
    if (!role) continue
    if (count >= maxNodes) {
      truncated = true
      break
    }
    const indent = '  '.repeat(Math.min(depthOf(node), 12))
    let line = `${indent}- ${role}`
    const name = compact(axValue(node.name), 120)
    if (name) line += ` ${JSON.stringify(name)}`
    if (Number.isInteger(node.backendDOMNodeId) && refs.size < 500) {
      const ref = `e${refs.size + 1}`
      refs.set(ref, node.backendDOMNodeId)
      line += ` [ref=${ref}]`
    }
    const value = compact(axValue(node.value), 120)
    if (value) line += ` value=${JSON.stringify(value)}`
    const description = compact(axValue(node.description), 120)
    if (description) line += ` description=${JSON.stringify(description)}`
    for (const prop of Array.isArray(node.properties) ? node.properties : []) {
      if (!prop || !prop.name) continue
      const propValue = prop.value && prop.value.value
      if (stateProps.has(prop.name) && propValue === true) line += ` ${prop.name}`
      else if (prop.name === 'level' && propValue !== undefined) line += ` level=${propValue}`
      else if (prop.name === 'url' && propValue) line += ` url=${JSON.stringify(compact(String(propValue), 120))}`
    }
    lines.push(line)
    count += 1
  }
  if (truncated) lines.push(`... truncated at ${maxNodes} nodes; call snapshot again after narrowing the page`)
  return { text: lines.join('\n'), refs, count }
}

function compact(value, max = 500) {
  const text = typeof value === 'string' ? value : String(value == null ? '' : value)
  return text.length <= max ? text : `${text.slice(0, max)}…`
}

function pageInfoScript() {
  return `(() => ({ url: location.href, title: document.title, ready: document.readyState }))()`
}

function elementCenterScript(selector) {
  const json = JSON.stringify(String(selector || ''))
  return `(() => {
    const selector = ${json};
    const el = document.querySelector(selector);
    if (!el) return { ok: false, error: 'selector not found: ' + selector };
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const rect = el.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return { ok: false, error: 'element is not visible: ' + selector };
    }
    return {
      ok: true,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      width: rect.width,
      height: rect.height,
      tag: el.tagName,
      text: (el.innerText || el.textContent || '').trim().slice(0, 120)
    };
  })()`
}

function elementByTextScript(text) {
  const json = JSON.stringify(String(text || ''))
  return `(() => {
    const needle = ${json};
    if (!needle) return { ok: false, error: 'empty text' };
    const all = Array.from(document.querySelectorAll('a,button,input,textarea,select,[role="button"],[role="link"],[role="menuitem"],label,summary,div,span'));
    const hits = [];
    for (const el of all) {
      const label = (el.innerText || el.textContent || el.getAttribute('aria-label') || el.value || '').trim();
      if (!label || !label.includes(needle)) continue;
      const rect = el.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) continue;
      hits.push({ el, area: rect.width * rect.height, rect, label });
    }
    if (!hits.length) return { ok: false, error: 'text not found: ' + needle };
    hits.sort((a, b) => a.area - b.area);
    const hit = hits[0];
    hit.el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const rect = hit.el.getBoundingClientRect();
    return {
      ok: true,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      width: rect.width,
      height: rect.height,
      tag: hit.el.tagName,
      text: hit.label.slice(0, 120)
    };
  })()`
}

function focusScript(selector) {
  const json = JSON.stringify(String(selector || ''))
  return `(() => {
    const el = document.querySelector(${json});
    if (!el) return { ok: false, error: 'selector not found: ' + ${json} };
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    if (typeof el.focus === 'function') el.focus();
    if (typeof el.select === 'function') {
      try { el.select(); } catch {}
    } else {
      const range = document.createRange();
      range.selectNodeContents(el);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    return { ok: true };
  })()`
}

export class WebTester {
  constructor(options = {}) {
    this.readSettings = typeof options.readSettings === 'function' ? options.readSettings : () => ({})
    this.control = options.control || null
    this.saveImage = typeof options.saveImage === 'function' ? options.saveImage : null
    this.home = options.home || ''
    this.platform = options.platform || process.platform
    this.env = options.env || process.env
    this.exists = options.exists || existsSync
    this.trace = typeof options.trace === 'function' ? options.trace : () => {}
    this.shotsDir = options.shotsDir || join(this.home, 'compression-tiers', 'web-test', 'shots')
    this.browser = null
    this.cdp = null
    this.proc = null
    this.spawnError = null
    this.profileDir = ''
    this.pageSession = ''
    this.axRefs = new Map()
    this.consoleEvents = []
    this.networkEvents = []
    this.queue = Promise.resolve()
    this.idleTimer = null
    this.closed = false
  }

  settings() {
    const settings = this.readSettings() || {}
    return settings.webTest || {}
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

  settle(fn) {
    const run = this.queue.then(fn, fn)
    this.queue = run.then(() => undefined, () => undefined)
    return run
  }

  async run(args = {}, exec) {
    const action = String(args.action || 'status').trim().toLowerCase()
    if (!WEB_ACTIONS.includes(action)) {
      return { ok: false, action, text: `web_test: unknown action "${action}"; use ${WEB_ACTIONS.join(', ')}` }
    }
    const sessionId = sessionIdOf(exec)
    if (action === 'status') return this.status(sessionId)
    if (action === 'stop') {
      this.controlOf().stop('web_test stop')
      await this.closeBrowser()
      return { ok: true, action, text: 'web_test stopped. The browser is closed; a human can resume control from the panel.' }
    }
    if (action === 'close') {
      this.controlOf().release('web close')
      await this.closeBrowser()
      return { ok: true, action, text: 'web_test browser closed.' }
    }
    try {
      this.controlOf().acquire('web', sessionId, { ttlMs: 10 * 60_000 })
      this.controlOf().assert('web', sessionId)
    } catch (error) {
      return { ok: false, action, text: `web_test refused: ${error instanceof Error ? error.message : String(error)}` }
    }
    try {
      return await this.settle(() => this.execute(action, args, sessionId))
    } catch (error) {
      this.controlOf().appendAudit({ scope: 'web', sessionId, action, target: this.currentUrl(), ok: false, detail: error instanceof Error ? error.message : String(error) })
      return { ok: false, action, text: `web_test ${action} failed: ${error instanceof Error ? error.message : String(error)}` }
    } finally {
      // The browser stays alive for the next call, but the input lease is per
      // action: a finished quick test should not leave the takeover pill up.
      this.controlOf().release('web action finished')
    }
  }

  async execute(action, args, sessionId) {
    await this.ensureBrowser()
    this.resetIdle()
    const timeoutMs = this.timeoutOf(args)
    let result
    switch (action) {
      case 'open':
      case 'navigate':
        result = await this.open(args, timeoutMs)
        break
      case 'snapshot':
        result = await this.snapshot(args)
        break
      case 'click':
        result = await this.click(args)
        break
      case 'fill':
        result = await this.fill(args)
        break
      case 'type':
        result = await this.type(args)
        break
      case 'press':
        result = await this.press(args)
        break
      case 'read':
        result = await this.read(args)
        break
      case 'screenshot':
        result = await this.screenshot(args)
        break
      case 'wait':
        result = await this.wait(args, timeoutMs)
        break
      case 'eval':
        result = await this.evaluateAction(args)
        break
      case 'console':
        result = await this.consoleAction(args)
        break
      case 'network':
        result = await this.networkAction(args)
        break
      default:
        throw new Error(`unsupported action: ${action}`)
    }
    this.controlOf().appendAudit({
      scope: 'web',
      sessionId,
      action,
      target: result.target || this.currentUrl(),
      ok: result.ok !== false,
      detail: result.detail || '',
    })
    return result
  }

  timeoutOf(args) {
    const configured = Number(this.settings().timeoutMs)
    const fallback = Number.isInteger(configured) && configured >= 5_000 ? configured : DEFAULT_TIMEOUT_MS
    const requested = Number(args.timeoutMs)
    return Number.isInteger(requested) && requested >= 1_000 ? Math.min(requested, 120_000) : fallback
  }

  async ensureBrowser() {
    if (this.browser && this.cdp && !this.cdp.closed) return
    if (this.closed) throw new Error('web tester is disposed')
    const browser = resolveBrowser({ platform: this.platform, env: this.env, exists: this.exists })
    if (!browser) throw new Error('no Edge/Chrome/Chromium found; install one or set CT_WEB_BROWSER')
    const settings = this.settings()
    const headless = settings.headless !== false
    this.profileDir = mkdtempSync(join(tmpdir(), 'ct-web-'))
    const args = [
      '--remote-debugging-port=0',
      `--user-data-dir=${this.profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--metrics-recording-only',
      '--mute-audio',
      ...(headless ? ['--headless=new'] : []),
      'about:blank',
    ]
    this.trace('web:browser', `${browser.name} ${headless ? 'headless' : 'headed'}`)
    const proc = spawn(browser.path, args, { stdio: 'ignore', windowsHide: true })
    this.proc = proc
    this.spawnError = null
    proc.on('error', (error) => {
      if (this.proc === proc) this.spawnError = error
    })
    proc.on('exit', () => {
      if (this.proc === proc) {
        this.proc = null
        this.cdp = null
        this.pageSession = ''
      }
    })
    const activePort = join(this.profileDir, 'DevToolsActivePort')
    const startup = await this.waitForStartup(activePort, 20_000)
    if (!startup) {
      this.killBrowser()
      throw new Error('the browser did not expose a CDP port')
    }
    const { port, version } = startup
    try {
      this.browser = { ...browser, headless, port, version }
      this.cdp = await CdpConnection.open(version.webSocketDebuggerUrl, { timeoutMs: 15_000 })
      this.cdp.onClose = () => {
        this.pageSession = ''
      }
      this.cdp.on('Runtime.consoleAPICalled', (params) => this.pushConsole(params))
      this.cdp.on('Runtime.exceptionThrown', (params) => {
        const details = params.exceptionDetails || {}
        this.pushConsole({ type: 'exception', text: details.text || details.exception?.description || 'exception' })
      })
      this.cdp.on('Log.entryAdded', (params) => {
        const entry = params.entry || {}
        this.pushConsole({ type: 'log', level: entry.level || '', text: entry.text || '' })
      })
      this.cdp.on('Network.loadingFailed', (params) => {
        this.pushNetwork({ kind: 'failed', url: params.url || '', error: params.errorText || '' })
      })
      this.cdp.on('Network.responseReceived', (params) => {
        const response = params.response || {}
        if (Number(response.status) >= 400) {
          this.pushNetwork({ kind: 'response', status: response.status, url: response.url || '' })
        }
      })
      const created = await this.cdp.send('Target.createTarget', { url: 'about:blank' })
      const attached = await this.cdp.send('Target.attachToTarget', { targetId: created.targetId, flatten: true })
      this.pageSession = attached.sessionId
      await this.cdp.send('Page.enable', {}, this.pageSession)
      await this.cdp.send('Runtime.enable', {}, this.pageSession)
      await this.cdp.send('Log.enable', {}, this.pageSession)
      await this.cdp.send('Network.enable', {}, this.pageSession)
      await this.cdp.send('DOM.enable', {}, this.pageSession)
      await this.cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }, this.pageSession)
      await this.cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
      }, this.pageSession)
    } catch (error) {
      this.killBrowser()
      throw error
    }
  }

  async waitForStartup(activePort, timeoutMs) {
    const started = Date.now()
    while (Date.now() - started < timeoutMs) {
      if (this.spawnError) {
        const error = this.spawnError
        this.spawnError = null
        throw new Error(`browser failed to start: ${error.message}`)
      }
      if (existsSync(activePort)) {
        let port = 0
        try {
          port = Number(readFileSync(activePort, 'utf8').split(/\r?\n/)[0].trim())
        } catch { /* the browser may still be replacing the file */ }
        if (Number.isInteger(port) && port > 0) {
          try {
            const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(2_000) })
            if (response.ok) return { port, version: await response.json() }
          } catch { /* the port file can land before the listener answers */ }
        }
      }
      await sleep(100)
    }
    return null
  }

  async open(args, timeoutMs) {
    const url = safeTargetUrl(args.url)
    this.axRefs.clear()
    const load = this.cdp.waitFor('Page.loadEventFired', { sessionId: this.pageSession, timeoutMs }).catch(() => null)
    const navigation = await this.cdp.send('Page.navigate', { url }, this.pageSession)
    if (navigation.errorText) throw new Error(`navigation failed: ${navigation.errorText}`)
    if (String(args.waitUntil || 'load') !== 'none') {
      await load
      // SPA navigations can replace the document after load; wait for readyState.
      const started = Date.now()
      while (Date.now() - started < timeoutMs) {
        const state = await this.evaluate('document.readyState')
        if (state === 'complete' || state === 'interactive') break
        await sleep(100)
      }
      await sleep(100)
    }
    const info = await this.pageInfo()
    return this.result('open', {
      target: url,
      url: info.url,
      title: info.title,
      text: `web open ${url}\nurl: ${info.url}\ntitle: ${info.title}`,
    })
  }

  async snapshot(args) {
    const maxNodes = Number(args.maxNodes) > 0 ? Math.min(1000, Number(args.maxNodes)) : 400
    const tree = await this.cdp.send('Accessibility.getFullAXTree', {}, this.pageSession)
    const built = snapshotLines(tree && tree.nodes, maxNodes)
    this.axRefs = built.refs
    const info = await this.pageInfo()
    const body = truncate(built.text, MAX_TEXT)
    return this.result('snapshot', {
      target: 'accessibility tree',
      refs: built.refs.size,
      value: body,
      text: `web snapshot\nurl: ${info.url}\ntitle: ${info.title}\nnodes: ${built.count}\nrefs: ${built.refs.size}\n---\n${body}`,
    })
  }

  normalizeRef(ref) {
    const raw = String(ref === undefined || ref === null ? '' : ref).trim().toLowerCase().replace(/^@/, '')
    if (!raw) throw new Error('empty ref')
    return /^\d+$/.test(raw) ? `e${raw}` : raw
  }

  refNodeId(ref) {
    const key = this.normalizeRef(ref)
    const backendNodeId = this.axRefs.get(key)
    if (!Number.isInteger(backendNodeId)) throw new Error(`unknown ref ${ref}; run snapshot again`)
    return backendNodeId
  }

  async resolveRefObject(ref) {
    const backendNodeId = this.refNodeId(ref)
    let resolved
    try {
      resolved = await this.cdp.send('DOM.resolveNode', { backendNodeId }, this.pageSession)
    } catch {
      throw new Error(`ref ${ref} is stale; run snapshot again`)
    }
    const objectId = resolved && resolved.object && resolved.object.objectId
    if (!objectId) throw new Error(`ref ${ref} is stale; run snapshot again`)
    return objectId
  }

  async focusRef(ref) {
    const objectId = await this.resolveRefObject(ref)
    await this.cdp.send('Runtime.callFunctionOn', {
      objectId,
      functionDeclaration: 'function(){ this.scrollIntoView({block:"center",inline:"center",behavior:"instant"}); if (typeof this.focus === "function") this.focus(); }',
    }, this.pageSession)
    return objectId
  }

  async click(args) {
    let point
    let target
    if (Number.isFinite(Number(args.x)) && Number.isFinite(Number(args.y))) {
      point = { x: Number(args.x), y: Number(args.y) }
      target = `(${point.x},${point.y})`
    } else if (typeof args.selector === 'string' && args.selector) {
      point = await this.centerOfSelector(args.selector)
      target = args.selector
    } else if (args.ref) {
      const objectId = await this.focusRef(args.ref)
      const box = await this.cdp.send('Runtime.callFunctionOn', {
        objectId,
        functionDeclaration: 'function(){ const r = this.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height }; }',
        returnByValue: true,
      }, this.pageSession)
      const rect = box && box.result && box.result.value
      if (!rect || rect.width <= 0 || rect.height <= 0) throw new Error(`ref ${args.ref} has no visible box; run snapshot again`)
      point = { x: rect.x, y: rect.y }
      target = `ref:${args.ref}`
    } else if (typeof args.text === 'string' && args.text) {
      const found = await this.evaluate(elementByTextScript(args.text))
      if (!found || !found.ok) throw new Error(found && found.error ? found.error : 'text not found')
      point = { x: found.x, y: found.y }
      target = `text:${compact(args.text, 80)}`
    } else {
      throw new Error('click needs ref, selector, text or x/y')
    }
    const button = args.button === 'right' ? 'right' : (args.button === 'middle' ? 'middle' : 'left')
    const count = Math.max(1, Math.min(3, Number(args.clickCount) || 1))
    for (let index = 0; index < count; index += 1) {
      await this.cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed', x: point.x, y: point.y, button, clickCount: index + 1,
      }, this.pageSession)
      await this.cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased', x: point.x, y: point.y, button, clickCount: index + 1,
      }, this.pageSession)
    }
    await sleep(150)
    return this.result('click', {
      target,
      text: `web click ${target}\nurl: ${this.currentUrl()}`,
    })
  }

  async centerOfSelector(selector) {
    const found = await this.evaluate(elementCenterScript(selector))
    if (!found || !found.ok) throw new Error(found && found.error ? found.error : `selector not found: ${selector}`)
    return { x: found.x, y: found.y }
  }

  async fill(args) {
    const value = args.value === undefined || args.value === null ? '' : String(args.value)
    let target
    let objectId = ''
    if (args.ref) {
      objectId = await this.focusRef(args.ref)
      target = `ref:${args.ref}`
    } else if (typeof args.selector === 'string' && args.selector) {
      const focused = await this.evaluate(focusScript(args.selector))
      if (!focused || !focused.ok) throw new Error(focused && focused.error ? focused.error : 'selector not found')
      target = args.selector
    } else {
      throw new Error('fill needs ref or selector')
    }
    if (value === '') {
      if (objectId) {
        await this.cdp.send('Runtime.callFunctionOn', {
          objectId,
          functionDeclaration: 'function(){ if ("value" in this) { this.value = ""; } else { this.textContent = ""; } this.dispatchEvent(new Event("input", { bubbles: true })); this.dispatchEvent(new Event("change", { bubbles: true })); }',
        }, this.pageSession)
      } else {
        await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(args.selector)}); if (!el) return false; if ('value' in el) el.value = ''; else el.textContent = ''; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`)
      }
    } else {
      await this.cdp.send('Input.insertText', { text: value }, this.pageSession)
    }
    await sleep(80)
    if (args.submit === true) await this.press({ key: 'Enter' })
    return this.result('fill', {
      target,
      text: `web fill ${target}\nvalue: ${compact(value, 200)}${args.submit === true ? '\nsubmitted with Enter' : ''}`,
    })
  }

  async type(args) {
    const text = args.text === undefined || args.text === null ? '' : String(args.text)
    if (!text) throw new Error('type needs text')
    let target = 'focused element'
    if (args.ref) {
      await this.focusRef(args.ref)
      target = `ref:${args.ref}`
    } else if (typeof args.selector === 'string' && args.selector) {
      const focused = await this.evaluate(focusScript(args.selector))
      if (!focused || focused.ok !== true) throw new Error(focused && focused.error ? focused.error : `selector not found: ${args.selector}`)
      target = args.selector
    }
    await this.cdp.send('Input.insertText', { text }, this.pageSession)
    await sleep(60)
    return this.result('type', {
      target,
      text: `web type ${compact(text, 200)}\ninto: ${target}`,
    })
  }

  async press(args) {
    const combo = parseKeyCombo(args.key || args.keys)
    const base = {
      modifiers: combo.modifiers,
      windowsVirtualKeyCode: combo.vk,
      nativeVirtualKeyCode: combo.vk,
      ...(combo.extended ? { autoRepeat: false } : {}),
    }
    await this.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: combo.key,
      code: combo.code,
      ...base,
      ...(combo.printable ? { text: combo.key, unmodifiedText: combo.key } : {}),
    }, this.pageSession)
    await this.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: combo.key,
      code: combo.code,
      ...base,
    }, this.pageSession)
    await sleep(80)
    return this.result('press', {
      target: combo.key,
      text: `web press ${args.key || args.keys}`,
    })
  }

  async read(args) {
    const format = String(args.format || 'text').toLowerCase()
    const selector = typeof args.selector === 'string' && args.selector ? args.selector : ''
    let value
    if (args.ref) {
      const objectId = await this.resolveRefObject(args.ref)
      const result = await this.cdp.send('Runtime.callFunctionOn', {
        objectId,
        functionDeclaration: format === 'html' ? 'function(){ return this.outerHTML; }' : 'function(){ return this.innerText; }',
        returnByValue: true,
      }, this.pageSession)
      value = result && result.result ? result.result.value : ''
    } else if (format === 'url') {
      value = await this.evaluate('location.href')
    } else if (format === 'title') {
      value = await this.evaluate('document.title')
    } else if (format === 'html') {
      value = await this.evaluate(selector
        ? `(() => { const el = document.querySelector(${JSON.stringify(selector)}); return el ? el.outerHTML : null; })()`
        : 'document.documentElement.outerHTML')
    } else {
      value = await this.evaluate(selector
        ? `(() => { const el = document.querySelector(${JSON.stringify(selector)}); return el ? el.innerText : null; })()`
        : 'document.body ? document.body.innerText : ""')
    }
    const text = value === null || value === undefined ? '' : String(value)
    const info = await this.pageInfo()
    const target = args.ref ? `ref:${args.ref}` : (selector || format)
    return this.result('read', {
      target,
      value: truncate(text, Number(args.maxChars) > 0 ? Number(args.maxChars) : MAX_TEXT),
      text: `web read ${format}${args.ref ? ` ref:${args.ref}` : selector ? ` ${selector}` : ''}\nurl: ${info.url}\ntitle: ${info.title}\n---\n${truncate(text, Number(args.maxChars) > 0 ? Number(args.maxChars) : MAX_TEXT)}`,
    })
  }

  async screenshot(args) {
    const fullPage = args.fullPage === true
    let clip
    let target = fullPage ? 'full page' : 'viewport'
    if (typeof args.selector === 'string' && args.selector) {
      const found = await this.evaluate(elementCenterScript(args.selector))
      if (!found || !found.ok) throw new Error(found && found.error ? found.error : 'selector not found')
      const box = await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(args.selector)}); if (!el) return null; el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}); const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; })()`)
      if (!box || box.width <= 0 || box.height <= 0) throw new Error(`element has no box: ${args.selector}`)
      clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.width, height: box.height, scale: 1 }
      target = args.selector
    }
    const params = { format: 'png', fromSurface: true, captureBeyondViewport: fullPage && !clip }
    if (clip) params.clip = clip
    // With `fromSurface: true` the compositor can leave never-painted tiles
    // transparent, which decodes as black in the PNG. Pin the default backdrop
    // to white for the capture and clear it again even when the capture throws.
    let shot
    try {
      await this.cdp.send('Emulation.setDefaultBackgroundColorOverride', {
        color: { r: 255, g: 255, b: 255, a: 1 },
      }, this.pageSession).catch(() => {})
      shot = await this.cdp.send('Page.captureScreenshot', params, this.pageSession)
    } finally {
      await this.cdp.send('Emulation.setDefaultBackgroundColorOverride', {}, this.pageSession).catch(() => {})
    }
    const png = Buffer.from(shot.data, 'base64')
    mkdirSync(this.shotsDir, { recursive: true })
    const name = `web-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}.png`
    const path = join(this.shotsDir, name)
    writeFileSync(path, png)
    const images = []
    if (this.saveImage) {
      try {
        const ref = await this.saveImage({ data: png, mediaType: 'image/png', name })
        if (ref) images.push(ref)
      } catch (error) {
        this.trace('web:attachment-failed', error instanceof Error ? error.message : String(error))
      }
    }
    return this.result('screenshot', {
      target,
      path,
      bytes: png.length,
      images,
      text: `web screenshot ${target}\npath: ${path}\nbytes: ${png.length}`,
    })
  }

  async wait(args, timeoutMs) {
    const started = Date.now()
    const limit = Math.max(1_000, Number(args.ms) > 0 ? Number(args.ms) : timeoutMs)
    const selector = typeof args.selector === 'string' && args.selector ? args.selector : ''
    const text = typeof args.text === 'string' && args.text ? args.text : ''
    const urlContains = typeof args.urlContains === 'string' && args.urlContains ? args.urlContains : ''
    if (!selector && !text && !urlContains) {
      if (Number(args.ms) > 0) {
        await sleep(Math.min(Number(args.ms), 60_000))
        return this.result('wait', { text: `web wait ${args.ms}ms` })
      }
      throw new Error('wait needs selector, text, urlContains or ms')
    }
    while (Date.now() - started < limit) {
      if (selector) {
        const found = await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })()`)
        if (found) return this.result('wait', { target: selector, text: `web wait selector ${selector}\nfound after ${Date.now() - started}ms` })
      }
      if (text) {
        const found = await this.evaluate(`(() => document.body ? document.body.innerText.includes(${JSON.stringify(text)}) : false)()`)
        if (found) return this.result('wait', { target: `text:${compact(text, 80)}`, text: `web wait text ${compact(text, 120)}\nfound after ${Date.now() - started}ms` })
      }
      if (urlContains) {
        const url = String(await this.evaluate('location.href'))
        if (url.includes(urlContains)) return this.result('wait', { target: url, text: `web wait url contains ${urlContains}\nurl: ${url}` })
      }
      await sleep(100)
    }
    throw new Error(`wait timed out after ${limit}ms`)
  }

  async evaluateAction(args) {
    if (typeof args.expression !== 'string' || !args.expression.trim()) throw new Error('eval needs expression')
    const value = await this.evaluate(args.expression)
    const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
    return this.result('eval', {
      target: 'page',
      value: truncate(text, Number(args.maxChars) > 0 ? Number(args.maxChars) : MAX_TEXT),
      text: `web eval\n---\n${truncate(text, Number(args.maxChars) > 0 ? Number(args.maxChars) : MAX_TEXT)}`,
    })
  }

  async consoleAction(args) {
    const limit = Math.max(1, Math.min(MAX_EVENTS, Number(args.limit) || 50))
    const entries = this.consoleEvents.slice(-limit)
    if (args.clear === true) this.consoleEvents = []
    return this.result('console', {
      target: 'console',
      entries,
      text: [`web console (${entries.length})`, ...entries.map((entry) => `[${entry.type}${entry.level ? `:${entry.level}` : ''}] ${compact(entry.text, 400)}`)].join('\n'),
    })
  }

  async networkAction(args) {
    const limit = Math.max(1, Math.min(MAX_EVENTS, Number(args.limit) || 50))
    const entries = this.networkEvents.slice(-limit)
    if (args.clear === true) this.networkEvents = []
    return this.result('network', {
      target: 'network',
      entries,
      text: [`web network (${entries.length})`, ...entries.map((entry) => `[${entry.kind}${entry.status ? `:${entry.status}` : ''}] ${compact(entry.url, 300)}${entry.error ? ` — ${compact(entry.error, 200)}` : ''}`)].join('\n'),
    })
  }

  pushConsole(params) {
    const args = Array.isArray(params.args) ? params.args : []
    const text = args.map((arg) => {
      if (arg && Object.hasOwn(arg, 'value')) return String(arg.value)
      if (arg && arg.description) return String(arg.description)
      if (arg && arg.unserializableValue) return String(arg.unserializableValue)
      return ''
    }).filter(Boolean).join(' ')
    const type = String(params.type || 'log')
    this.consoleEvents.push({ at: Date.now(), type, text })
    if (this.consoleEvents.length > MAX_EVENTS) this.consoleEvents = this.consoleEvents.slice(-MAX_EVENTS)
  }

  pushNetwork(entry) {
    this.networkEvents.push({ at: Date.now(), ...entry })
    if (this.networkEvents.length > MAX_EVENTS) this.networkEvents = this.networkEvents.slice(-MAX_EVENTS)
  }

  async evaluate(expression) {
    const result = await this.cdp.send('Runtime.evaluate', {
      expression: String(expression),
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
      includeCommandLineAPI: false,
    }, this.pageSession)
    if (result.exceptionDetails) {
      const details = result.exceptionDetails
      throw new Error(details.exception && details.exception.description ? details.exception.description : (details.text || 'page evaluation failed'))
    }
    const value = result.result || {}
    if (Object.hasOwn(value, 'value')) return value.value
    if (value.unserializableValue !== undefined) return value.unserializableValue
    return value.description === undefined ? null : value.description
  }

  async pageInfo() {
    try {
      return await this.evaluate(pageInfoScript()) || { url: '', title: '', ready: '' }
    } catch {
      return { url: '', title: '', ready: '' }
    }
  }

  currentUrl() {
    return this.lastUrl || ''
  }

  async result(action, extra) {
    const info = await this.pageInfo()
    this.lastUrl = info.url
    return {
      ok: extra.ok !== false,
      action,
      url: info.url,
      title: info.title,
      ...extra,
    }
  }

  async status(sessionId) {
    const control = this.controlOf().status()
    const info = this.cdp && !this.cdp.closed ? await this.pageInfo() : { url: '', title: '' }
    const running = Boolean(this.browser && this.proc && this.cdp && !this.cdp.closed)
    const text = [
      `web_test ${running ? 'running' : 'stopped'}`,
      `headless: ${this.browser ? this.browser.headless : this.settings().headless !== false}`,
      `browser: ${this.browser ? `${this.browser.name} ${this.browser.version?.Browser || ''}` : '—'}`,
      `url: ${info.url || '—'}`,
      `title: ${info.title || '—'}`,
      `control: ${control.active ? `active (${control.scope})` : 'idle'}${control.stopped ? ' · stopped' : ''}`,
      `console entries: ${this.consoleEvents.length} · network entries: ${this.networkEvents.length}`,
    ].join('\n')
    return {
      ok: true,
      action: 'status',
      running,
      headless: this.browser ? this.browser.headless : this.settings().headless !== false,
      url: info.url || '',
      title: info.title || '',
      sessionId: sessionId || '',
      control,
      text,
    }
  }

  resetIdle() {
    if (this.idleTimer) clearTimeout(this.idleTimer)
    this.idleTimer = setTimeout(() => {
      void this.closeBrowser()
    }, IDLE_MS)
    if (this.idleTimer && typeof this.idleTimer.unref === 'function') this.idleTimer.unref()
  }

  killBrowser() {
    const proc = this.proc
    this.proc = null
    this.browser = null
    this.cdp = null
    this.pageSession = ''
    this.axRefs.clear()
    if (proc && !proc.killed) {
      try { proc.kill() } catch { /* already gone */ }
    }
  }

  async closeBrowser() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
    const cdp = this.cdp
    this.cdp = null
    if (cdp) {
      // Browser.close may never answer (it is the command closing the socket),
      // so do not wait on it; closing the socket plus killing the process is
      // the reliable path.
      try { void cdp.send('Browser.close').catch(() => {}) } catch { /* already gone */ }
      try { cdp.close() } catch { /* already closed */ }
    }
    this.killBrowser()
    if (this.profileDir) {
      const dir = this.profileDir
      this.profileDir = ''
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          rmSync(dir, { recursive: true, force: true })
          break
        } catch {
          await sleep(120)
        }
      }
    }
    this.browser = null
  }

  async dispose() {
    this.closed = true
    await this.closeBrowser()
  }
}

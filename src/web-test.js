/**
 * Headless web testing over the Chrome DevTools Protocol.
 *
 * The hard requirement is "do not take the mouse": a headless Chromium gets
 * no OS window and CDP input is delivered inside the browser's own input
 * pipeline, so the real cursor and the foreground window never move. The
 * browser uses a throw-away profile, never the user's browser profile.
 *
 * One tool (`web_test`) keeps the catalog small. The class owns one browser
 * and one page per session; every action is serialized and checked against
 * the shared control lease so a human can stop a run from the panel at any
 * point. A click is only reported as a success when the point it is sent to
 * actually resolves to the target element: a covered element is a failure,
 * not a silent click on whatever sits on top of it.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { CdpConnection, CdpError, sleep } from './cdp.js'

export const WEB_ACTIONS = [
  'open', 'navigate', 'back', 'forward', 'reload',
  'snapshot', 'click', 'hover', 'fill', 'type', 'press', 'select_option', 'scroll', 'drag',
  'read', 'screenshot', 'wait', 'eval', 'console', 'network', 'status', 'stop', 'close',
]

const DEFAULT_TIMEOUT_MS = 30_000
const IDLE_MS = 10 * 60_000
const MAX_TEXT = 20_000
const MAX_EVENTS = 200
/** One page per session; beyond this the least recently used session page is closed. */
export const MAX_SESSION_PAGES = 4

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

function elementByTextFindScript(text) {
  const json = JSON.stringify(String(text || ''))
  return `(() => {
    const needle = ${json};
    if (!needle) return null;
    const all = Array.from(document.querySelectorAll('a,button,input,textarea,select,[role="button"],[role="link"],[role="menuitem"],[role="option"],[role="tab"],label,summary,div,span'));
    let best = null;
    let bestArea = Infinity;
    for (const el of all) {
      const label = (el.innerText || el.textContent || el.getAttribute('aria-label') || el.value || '').trim();
      if (!label || !label.includes(needle)) continue;
      const rect = el.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) continue;
      const area = rect.width * rect.height;
      if (area < bestArea) { best = el; bestArea = area; }
    }
    return best;
  })()`
}

/**
 * Page-side helpers shared by the hit test and the point probe. They are
 * plain string snippets: the same code runs through `Runtime.callFunctionOn`
 * (with `this` bound to the element) and through `Runtime.evaluate`.
 */
const DESCRIBE_SNIPPET = `
  const describeNode = (node) => {
    if (!node || !node.tagName) return 'unknown element';
    let text = '';
    try {
      text = String((node.getAttribute && node.getAttribute('aria-label')) || node.innerText || node.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 60);
    } catch (error) { text = ''; }
    const id = node.id ? '#' + node.id : '';
    const cls = node.classList && node.classList.length ? '.' + Array.from(node.classList).slice(0, 2).join('.') : '';
    const role = node.getAttribute && node.getAttribute('role') ? '[role=' + node.getAttribute('role') + ']' : '';
    return '<' + String(node.tagName).toLowerCase() + id + cls + role + '>' + (text ? ' "' + text + '"' : '');
  };
`

const COMPOSED_SNIPPET = `
  const composedParent = (node) => (node && (node.parentNode || node.host)) || null;
  const containsComposed = (container, node) => {
    let current = node;
    for (let i = 0; i < 64 && current; i += 1) {
      if (current === container) return true;
      current = composedParent(current);
    }
    return false;
  };
  const deepHit = (x, y) => {
    let node = document.elementFromPoint(x, y);
    for (let i = 0; i < 16 && node && node.shadowRoot; i += 1) {
      const inner = node.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === node) break;
      node = inner;
    }
    return node;
  };
  const dialogOf = (node) => {
    let current = node;
    for (let i = 0; i < 64 && current; i += 1) {
      const tagName = String(current.tagName || '').toUpperCase();
      const role = current.getAttribute ? current.getAttribute('role') : '';
      if (tagName === 'DIALOG' || role === 'dialog' || role === 'alertdialog' || (current.getAttribute && current.getAttribute('aria-modal') === 'true')) return current;
      current = composedParent(current);
    }
    return null;
  };
`

/**
 * Actionability probe run on the element itself: scroll it in, check that it
 * has a box, is visible, honours pointer events, and that the element at the
 * clickable point really is the element (or a descendant of it). The whole
 * point is that `ok: false` must never be reported as a successful click.
 */
const HIT_TEST_FN = `function () {
  ${DESCRIBE_SNIPPET}
  ${COMPOSED_SNIPPET}
  const el = this;
  try { el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); } catch (error) {}
  const rect = el.getBoundingClientRect();
  const info = {
    x: rect ? rect.left + rect.width / 2 : 0,
    y: rect ? rect.top + rect.height / 2 : 0,
    width: rect ? rect.width : 0,
    height: rect ? rect.height : 0,
    tag: String(el.tagName || '').toLowerCase(),
    text: (() => { try { return String(el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 120); } catch (error) { return ''; } })(),
  };
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return Object.assign(info, { ok: false, code: 'no-box', error: 'element has no visible box (width/height is 0)' });
  }
  const style = getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return Object.assign(info, { ok: false, code: 'hidden', error: 'element is not visible (' + (style.display === 'none' ? 'display: none' : 'visibility: hidden') + ')' });
  }
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const left = Math.max(rect.left, 0);
  const top = Math.max(rect.top, 0);
  const right = Math.min(rect.right, vw);
  const bottom = Math.min(rect.bottom, vh);
  if (right <= left || bottom <= top) {
    return Object.assign(info, { ok: false, code: 'off-screen', error: 'element is outside the viewport (x ' + Math.round(rect.left) + '..' + Math.round(rect.right) + ', y ' + Math.round(rect.top) + '..' + Math.round(rect.bottom) + '; viewport ' + vw + 'x' + vh + ')' });
  }
  const x = left + (right - left) / 2;
  const y = top + (bottom - top) / 2;
  Object.assign(info, { x: x, y: y, visibleWidth: right - left, visibleHeight: bottom - top });
  if (style.pointerEvents === 'none') {
    return Object.assign(info, { ok: false, code: 'pointer-events', error: 'element has pointer-events: none, so a click would not reach it' });
  }
  const hit = deepHit(x, y);
  if (!hit) {
    return Object.assign(info, { ok: false, code: 'no-hit', error: 'nothing is hit at the element centre (' + Math.round(x) + ',' + Math.round(y) + ')' });
  }
  if (hit === el || containsComposed(el, hit)) {
    return Object.assign(info, { ok: true, hit: describeNode(hit) });
  }
  const dialog = dialogOf(hit);
  return Object.assign(info, {
    ok: false,
    code: 'occluded',
    error: 'element is covered by ' + describeNode(hit) + ' at (' + Math.round(x) + ',' + Math.round(y) + ')',
    occluder: describeNode(hit),
    occluderTag: String(hit.tagName || '').toLowerCase(),
    inDialog: Boolean(dialog),
    hit: describeNode(hit),
  });
}`

function hitAtScript(x, y) {
  return `(() => {
    ${DESCRIBE_SNIPPET}
    ${COMPOSED_SNIPPET}
    const node = deepHit(${Number(x)}, ${Number(y)});
    if (!node) return null;
    return { description: describeNode(node), tag: String(node.tagName || '').toLowerCase(), text: (() => { try { return String(node.innerText || node.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80); } catch (error) { return ''; } })() };
  })()`
}

/** Reports what a fill/type target is, so Node can decide whether it is a text field. */
const FIELD_PROBE_FN = `function () {
  const el = this;
  const tag = String(el.tagName || '').toUpperCase();
  const type = String((el.getAttribute && el.getAttribute('type')) || 'text').toLowerCase();
  const role = el.getAttribute ? el.getAttribute('role') : '';
  return {
    tag: tag,
    type: type,
    editable: el.isContentEditable === true,
    role: role || '',
    readOnly: el.readOnly === true || (el.getAttribute && el.getAttribute('aria-readonly') === 'true'),
    disabled: el.disabled === true || (el.getAttribute && el.getAttribute('aria-disabled') === 'true'),
    value: typeof el.value === 'string' ? el.value : null,
  };
}`

/** Native value setter + input/change events: the React/Vue-safe way to fill. */
const SET_VALUE_FN = `function (value) {
  const el = this;
  if (typeof el.focus === 'function') el.focus();
  if (el.isContentEditable) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    let inserted = false;
    try { inserted = document.execCommand('insertText', false, value); } catch (error) { inserted = false; }
    if (!inserted && el.textContent !== value) el.textContent = value;
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true, value: el.innerText };
  }
  const proto = String(el.tagName).toUpperCase() === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor && descriptor.set) descriptor.set.call(el, value);
  else el.value = value;
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return { ok: true, value: typeof el.value === 'string' ? el.value : '' };
}`

/** Selects options on a native `<select>`; custom dropdowns get an explicit hint. */
const SELECT_OPTION_FN = `function (requests) {
  const el = this;
  const tag = String(el.tagName || '').toUpperCase();
  if (tag !== 'SELECT') {
    return {
      ok: false,
      error: '<' + tag.toLowerCase() + '> is not a native <select>',
      hint: 'custom dropdowns need click on the trigger and then click the option; use snapshot for the option ref',
    };
  }
  const options = Array.from(el.options || []);
  const matches = [];
  for (const request of requests || []) {
    for (const option of options) {
      const label = String(option.label || option.textContent || '').trim();
      if (request.kind === 'index' && option.index === Number(request.value)) { matches.push(option); break; }
      if (request.kind === 'value' && option.value === String(request.value)) { matches.push(option); break; }
      if (request.kind === 'label' && label === String(request.value)) { matches.push(option); break; }
    }
  }
  if (!matches.length) {
    return {
      ok: false,
      error: 'no option matched',
      options: options.slice(0, 12).map((option) => ({ value: option.value, label: String(option.label || option.textContent || '').trim().slice(0, 60) })),
    };
  }
  if (!el.multiple) {
    for (const option of options) option.selected = false;
    matches[0].selected = true;
    el.selectedIndex = matches[0].index;
  } else {
    for (const option of matches) option.selected = true;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return {
    ok: true,
    value: el.value,
    selected: matches.map((option) => ({ index: option.index, value: option.value, label: String(option.label || option.textContent || '').trim().slice(0, 60) })),
  };
}`

const NON_TEXT_INPUT_TYPES = new Set(['checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'image', 'range', 'color', 'hidden'])

/**
 * Why a fill/type target is not a text field, or `''` when it is one.
 * Pure so the messages are testable without a browser.
 */
export function fillTargetProblem(info) {
  const data = info || {}
  const tag = String(data.tag || '').toUpperCase()
  const type = String(data.type || 'text').toLowerCase()
  if (data.disabled) return 'element is disabled'
  if (data.readOnly) return 'element is read-only'
  if (tag === 'SELECT') return 'element is a <select>; use select_option'
  if (tag === 'INPUT') {
    if (type === 'file') return 'file inputs cannot be filled; uploads need a real file picker'
    if (NON_TEXT_INPUT_TYPES.has(type)) return `<input type="${type}"> is not a text field`
    return ''
  }
  if (tag === 'TEXTAREA') return ''
  if (data.editable) return ''
  if (tag === 'BODY' || tag === 'HTML' || !tag) return 'element is not an element that can hold text'
  if (data.role === 'textbox') return 'element advertises role=textbox but is not contenteditable; click it and use type'
  return `element is <${tag.toLowerCase()}>; fill/type need an <input>, <textarea> or [contenteditable]`
}

/** The refusal text for a click/hover/drag whose target is not actionable. */
export function clickRefusal(target, check) {
  const data = check || {}
  const where = String(target || 'target')
  const reason = data.error ? String(data.error) : 'the target is not actionable'
  const hints = []
  if (data.code === 'occluded') {
    hints.push(data.inDialog
      ? 'a dialog is covering it; close the dialog first (press Escape or click its cancel control), then snapshot again'
      : 'the covering element is not the target; dismiss it or click its own control, then snapshot again')
    hints.push('pass force: true only when the covering layer is a transparent helper that forwards pointer events')
  } else if (data.code === 'off-screen') {
    hints.push('the element is outside the viewport; scroll the page (scroll) and snapshot again')
  } else if (data.code === 'pointer-events') {
    hints.push('the element ignores pointer events; click a child control or the owning element instead')
  } else if (data.code === 'hidden') {
    hints.push('the element is hidden; open the menu or dialog that contains it first')
  } else if (data.code === 'no-hit' || data.code === 'no-box') {
    hints.push('nothing is painted at the target point; snapshot again for a different target')
  }
  const tail = hints.length ? ` ${hints.join('; ')}.` : ''
  return `web action refused: ${where}: ${reason}.${tail}`
}

/** Wheel deltas: `amount` notches of 120px in `direction`. */
export function scrollDeltaOf(args = {}) {
  const named = String(args.direction || '').toLowerCase()
  const direction = ['up', 'down', 'left', 'right'].includes(named) ? named : 'down'
  const amount = Math.max(1, Math.min(20, Number(args.amount) || 3))
  const step = 120 * amount
  return {
    direction,
    amount,
    deltaX: direction === 'left' ? -step : (direction === 'right' ? step : 0),
    deltaY: direction === 'up' ? -step : (direction === 'down' ? step : 0),
    pixels: step,
  }
}

/** Drag interpolation steps, clamped so a drag is neither instant nor slow. */
export function dragStepsOf(args = {}) {
  const steps = Number(args.steps)
  if (!Number.isFinite(steps)) return 12
  return Math.max(2, Math.min(40, Math.round(steps)))
}

/** Selection requests from `value` / `label` / `index` (arrays allowed). */
export function selectRequestsOf(args = {}) {
  const requests = []
  const list = (value) => (Array.isArray(value) ? value : [value])
  if (args.value !== undefined && args.value !== null && String(args.value) !== '') {
    for (const item of list(args.value)) requests.push({ kind: 'value', value: String(item) })
  }
  if (args.label !== undefined && args.label !== null && String(args.label) !== '') {
    for (const item of list(args.label)) requests.push({ kind: 'label', value: String(item) })
  }
  if (args.index !== undefined && args.index !== null && String(args.index) !== '') {
    for (const item of list(args.index)) requests.push({ kind: 'index', value: String(item) })
  }
  return requests
}

/**
 * One CDP browser per plugin process, one page per session. Pages are stable
 * across calls so refs and console/network buffers belong to the session that
 * produced them; the least recently used page is closed when a fifth session
 * asks for one.
 */
export class WebTester {
  constructor(options = {}) {
    this.readSettings = typeof options.readSettings === 'function' ? options.readSettings : () => ({})
    this.control = options.control || null
    // Screen-wide glow for this lane (3.16.8): the desktop lane already paints
    // the coloured edge while it drives the machine, and browser tests deserve
    // the same "AI is working" signal. The caller supplies ensure/stop thunks
    // (the computer controller owns the overlay helper); the default no-ops keep
    // this module usable without one.
    this.glow = options.glow || null
    this.saveImage = typeof options.saveImage === 'function' ? options.saveImage : null
    this.home = options.home || ''
    this.platform = options.platform || process.platform
    this.env = options.env || process.env
    this.exists = options.exists || existsSync
    this.trace = typeof options.trace === 'function' ? options.trace : () => {}
    this.shotsDir = options.shotsDir || join(this.home, 'compression-tiers', 'web-test', 'shots')
    this.maxPages = Math.max(1, Number(options.maxPages) || MAX_SESSION_PAGES)
    this.browser = null
    this.cdp = null
    this.proc = null
    this.spawnError = null
    this.profileDir = ''
    this.pages = new Map()
    this.pageEntry = null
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

  glowOf() {
    return this.glow || { async ensure() {}, stop() {} }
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
    const page = await this.pageFor(sessionId)
    this.enterPage(page)
    // Paint the screen edge for the whole action. The page is ready first, so a
    // refused action (no Chromium, bad URL) never lights the screen up; a
    // failure to show the glow must never fail the test itself.
    try {
      await this.glowOf().ensure()
    } catch (error) {
      this.trace('web-test:glow-failed', error instanceof Error ? error.message : String(error))
    }
    const timeoutMs = this.timeoutOf(args)
    let result
    switch (action) {
      case 'open':
      case 'navigate':
        result = await this.open(args, timeoutMs)
        break
      case 'back':
        result = await this.traverseHistory(args, -1, timeoutMs)
        break
      case 'forward':
        result = await this.traverseHistory(args, 1, timeoutMs)
        break
      case 'reload':
        result = await this.reload(args, timeoutMs)
        break
      case 'snapshot':
        result = await this.snapshot(args)
        break
      case 'click':
        result = await this.click(args)
        break
      case 'hover':
        result = await this.hover(args)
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
      case 'select_option':
        result = await this.selectOption(args)
        break
      case 'scroll':
        result = await this.scroll(args)
        break
      case 'drag':
        result = await this.drag(args)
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

  /** Bind the action to that session's page: refs and buffers follow it. */
  enterPage(page) {
    this.pageEntry = page
    this.pageSession = page.pageSession
    this.axRefs = page.axRefs
    this.consoleEvents = page.consoleEvents
    this.networkEvents = page.networkEvents
  }

  setRefs(refs) {
    this.axRefs = refs
    if (this.pageEntry) this.pageEntry.axRefs = refs
  }

  clearRefs() {
    this.axRefs.clear()
    if (this.pageEntry) this.pageEntry.axRefs = this.axRefs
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
        this.pageEntry = null
        this.pages.clear()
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
        this.pageEntry = null
        this.pages.clear()
      }
      this.cdp.on('Runtime.consoleAPICalled', (params, eventSession) => this.pushConsole(eventSession, params))
      this.cdp.on('Runtime.exceptionThrown', (params, eventSession) => {
        const details = params.exceptionDetails || {}
        this.pushConsole(eventSession, { type: 'exception', text: details.text || details.exception?.description || 'exception' })
      })
      this.cdp.on('Log.entryAdded', (params, eventSession) => {
        const entry = params.entry || {}
        this.pushConsole(eventSession, { type: 'log', level: entry.level || '', text: entry.text || '' })
      })
      this.cdp.on('Network.loadingFailed', (params, eventSession) => {
        this.pushNetwork(eventSession, { kind: 'failed', url: params.url || '', error: params.errorText || '' })
      })
      this.cdp.on('Network.responseReceived', (params, eventSession) => {
        const response = params.response || {}
        if (Number(response.status) >= 400) {
          this.pushNetwork(eventSession, { kind: 'response', status: response.status, url: response.url || '' })
        }
      })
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

  /** The session's page, created on demand; anonymous calls share one page. */
  async pageFor(sessionId) {
    const key = sessionId || ''
    const existing = this.pages.get(key)
    if (existing && !existing.closed) {
      existing.lastUsed = Date.now()
      return existing
    }
    if (!this.cdp || this.cdp.closed) throw new Error('the browser is not running; run open again')
    if (this.pages.size >= this.maxPages) await this.evictOldestPage(key)
    const created = await this.cdp.send('Target.createTarget', { url: 'about:blank' })
    let attached
    try {
      attached = await this.cdp.send('Target.attachToTarget', { targetId: created.targetId, flatten: true })
    } catch (error) {
      try { await this.cdp.send('Target.closeTarget', { targetId: created.targetId }) } catch { /* already gone */ }
      throw error
    }
    const page = {
      sessionId: key,
      targetId: created.targetId,
      pageSession: attached.sessionId,
      axRefs: new Map(),
      consoleEvents: [],
      networkEvents: [],
      lastUsed: Date.now(),
      url: '',
      closed: false,
    }
    try {
      await this.setupPage(page.pageSession)
    } catch (error) {
      try { await this.cdp.send('Target.closeTarget', { targetId: created.targetId }) } catch { /* already gone */ }
      throw error
    }
    this.pages.set(key, page)
    this.trace('web:page', `${key || '(anonymous)'} ${page.pageSession}`)
    return page
  }

  async setupPage(pageSession) {
    await this.cdp.send('Page.enable', {}, pageSession)
    await this.cdp.send('Runtime.enable', {}, pageSession)
    await this.cdp.send('Log.enable', {}, pageSession)
    await this.cdp.send('Network.enable', {}, pageSession)
    await this.cdp.send('DOM.enable', {}, pageSession)
    await this.cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }, pageSession)
    await this.cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    }, pageSession)
  }

  async evictOldestPage(exceptKey) {
    const candidates = [...this.pages.entries()]
      .filter(([key]) => key !== exceptKey)
      .sort((a, b) => a[1].lastUsed - b[1].lastUsed)
    if (candidates.length === 0) return
    const [key, page] = candidates[0]
    this.pages.delete(key)
    page.closed = true
    this.trace('web:page-evicted', key || '(anonymous)')
    try { await this.cdp.send('Target.closeTarget', { targetId: page.targetId }) } catch { /* already gone */ }
  }

  async open(args, timeoutMs) {
    const url = safeTargetUrl(args.url)
    this.clearRefs()
    const load = this.cdp.waitFor('Page.loadEventFired', { sessionId: this.pageSession, timeoutMs }).catch(() => null)
    const navigation = await this.cdp.send('Page.navigate', { url }, this.pageSession)
    if (navigation.errorText) throw new Error(`navigation failed: ${navigation.errorText}`)
    if (String(args.waitUntil || 'load') !== 'none') {
      await load
      // SPA navigations can replace the document after load; wait for readyState.
      await this.waitForLoad(timeoutMs)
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

  async waitForLoad(timeoutMs) {
    const started = Date.now()
    while (Date.now() - started < timeoutMs) {
      const state = await this.evaluate('document.readyState').catch(() => '')
      if (state === 'complete' || state === 'interactive') return true
      await sleep(100)
    }
    return false
  }

  async traverseHistory(args, delta, timeoutMs) {
    const history = await this.cdp.send('Page.getNavigationHistory', {}, this.pageSession)
    const entries = Array.isArray(history.entries) ? history.entries : []
    const index = Number(history.currentIndex)
    const entry = entries[index + delta]
    if (!entry) throw new Error(delta < 0 ? 'no back history on this page' : 'no forward history on this page')
    this.clearRefs()
    const load = this.cdp.waitFor('Page.loadEventFired', { sessionId: this.pageSession, timeoutMs }).catch(() => null)
    await this.cdp.send('Page.navigateToHistoryEntry', { entryId: entry.id }, this.pageSession)
    if (String(args.waitUntil || 'load') !== 'none') {
      await load
      await this.waitForLoad(timeoutMs)
      await sleep(100)
    }
    const info = await this.pageInfo()
    const action = delta < 0 ? 'back' : 'forward'
    return this.result(action, {
      target: entry.url || '',
      url: info.url,
      title: info.title,
      text: `web ${action}\nurl: ${info.url}\ntitle: ${info.title}`,
    })
  }

  async reload(args, timeoutMs) {
    this.clearRefs()
    const load = this.cdp.waitFor('Page.loadEventFired', { sessionId: this.pageSession, timeoutMs }).catch(() => null)
    await this.cdp.send('Page.reload', { ignoreCache: args.ignoreCache === true }, this.pageSession)
    if (String(args.waitUntil || 'load') !== 'none') {
      await load
      await this.waitForLoad(timeoutMs)
      await sleep(100)
    }
    const info = await this.pageInfo()
    return this.result('reload', {
      target: info.url,
      url: info.url,
      title: info.title,
      text: `web reload\nurl: ${info.url}\ntitle: ${info.title}`,
    })
  }

  async snapshot(args) {
    const maxNodes = Number(args.maxNodes) > 0 ? Math.min(1000, Number(args.maxNodes)) : 400
    const tree = await this.cdp.send('Accessibility.getFullAXTree', {}, this.pageSession)
    const built = snapshotLines(tree && tree.nodes, maxNodes)
    this.setRefs(built.refs)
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

  async evaluateHandle(expression) {
    const result = await this.cdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: false,
      userGesture: true,
      objectGroup: 'ct-web',
    }, this.pageSession)
    if (result.exceptionDetails) {
      const details = result.exceptionDetails
      throw new Error(details.exception && details.exception.description ? details.exception.description : (details.text || 'page evaluation failed'))
    }
    const objectId = result.result && result.result.objectId
    if (!objectId) throw new Error('no element matched')
    return objectId
  }

  async objectOfSelector(selector) {
    const text = String(selector || '')
    if (!text) throw new Error('empty selector')
    try {
      return await this.evaluateHandle(`document.querySelector(${JSON.stringify(text)})`)
    } catch {
      throw new Error(`selector not found: ${text}`)
    }
  }

  async objectOfText(text) {
    return this.evaluateHandle(elementByTextFindScript(text))
  }

  /**
   * Resolve `ref` / `selector` (and `text` when allowed) to an element handle.
   * Returns `{ objectId, target }`; coordinates are handled by the caller.
   */
  async resolveTarget(args, options = {}) {
    const action = options.action || 'action'
    if (args.ref) {
      return { objectId: await this.resolveRefObject(args.ref), target: `ref:${args.ref}` }
    }
    if (typeof args.selector === 'string' && args.selector) {
      return { objectId: await this.objectOfSelector(args.selector), target: args.selector }
    }
    if (options.allowText && typeof args.text === 'string' && args.text) {
      return { objectId: await this.objectOfText(args.text), target: `text:${compact(args.text, 80)}` }
    }
    const needs = options.allowPoint ? `${action} needs ref, selector or x/y` : `${action} needs ref or selector`
    throw new Error(options.allowText ? `${needs} (or text)` : needs)
  }

  async focusObject(objectId) {
    await this.cdp.send('Runtime.callFunctionOn', {
      objectId,
      functionDeclaration: 'function(){ this.scrollIntoView({block:"center",inline:"center",behavior:"instant"}); if (typeof this.focus === "function") this.focus(); }',
    }, this.pageSession)
    return objectId
  }

  async focusRef(ref) {
    return this.focusObject(await this.resolveRefObject(ref))
  }

  async hitTest(objectId) {
    let response
    try {
      response = await this.cdp.send('Runtime.callFunctionOn', {
        objectId,
        functionDeclaration: HIT_TEST_FN,
        returnByValue: true,
      }, this.pageSession)
    } catch (error) {
      throw new Error(`could not inspect the target (${error instanceof Error ? error.message : String(error)}); run snapshot again`)
    }
    const value = response && response.result ? response.result.value : null
    if (!value || typeof value !== 'object') throw new Error('could not inspect the target; run snapshot again')
    return value
  }

  async hitAt(point) {
    try {
      return await this.evaluate(hitAtScript(point.x, point.y))
    } catch {
      return null
    }
  }

  async sendMouse(type, point, button = 'left', extra = {}) {
    await this.cdp.send('Input.dispatchMouseEvent', {
      type,
      x: point.x,
      y: point.y,
      button,
      clickCount: type === 'mousePressed' || type === 'mouseReleased' ? 1 : 0,
      ...extra,
    }, this.pageSession)
  }

  async click(args) {
    const button = args.button === 'right' ? 'right' : (args.button === 'middle' ? 'middle' : 'left')
    const count = Math.max(1, Math.min(3, Number(args.clickCount) || 1))
    let point
    let target
    let check = null
    if (Number.isFinite(Number(args.x)) && Number.isFinite(Number(args.y))) {
      point = { x: Number(args.x), y: Number(args.y) }
      target = `(${point.x},${point.y})`
    } else {
      const resolved = await this.resolveTarget(args, { action: 'click', allowText: true, allowPoint: true })
      check = await this.hitTest(resolved.objectId)
      if (!check.ok && args.force !== true) throw new Error(clickRefusal(resolved.target, check))
      point = { x: check.x, y: check.y }
      target = resolved.target
    }
    await this.sendMouse('mouseMoved', point, 'none')
    const mask = button === 'right' ? 2 : (button === 'middle' ? 4 : 1)
    for (let index = 0; index < count; index += 1) {
      await this.sendMouse('mousePressed', point, button, { clickCount: index + 1, buttons: mask })
      await this.sendMouse('mouseReleased', point, button, { clickCount: index + 1, buttons: 0 })
    }
    await sleep(150)
    const lines = [`web click ${target}\nurl: ${this.currentUrl()}`]
    let hit = check ? check.hit || '' : ''
    if (!check) {
      const at = await this.hitAt(point)
      hit = at && at.description ? at.description : ''
      if (!hit) lines.push('note: nothing is painted at that point; the click may have hit empty space')
    }
    if (check && !check.ok) lines.push(`warning: forced past an actionability problem: ${check.error}`)
    return this.withSnapshot(await this.result('click', {
      target,
      point,
      hit,
      forced: Boolean(check && !check.ok),
      text: lines.join('\n'),
    }), args)
  }

  async hover(args) {
    const resolved = await this.resolveTarget(args, { action: 'hover', allowText: true, allowPoint: true })
    let check = null
    let point
    if (Number.isFinite(Number(args.x)) && Number.isFinite(Number(args.y))) {
      point = { x: Number(args.x), y: Number(args.y) }
    } else {
      check = await this.hitTest(resolved.objectId)
      if (!check.ok && args.force !== true) throw new Error(clickRefusal(resolved.target, check))
      point = { x: check.x, y: check.y }
    }
    await this.sendMouse('mouseMoved', point, 'none')
    await sleep(120)
    const hit = check ? check.hit || '' : ''
    return this.withSnapshot(await this.result('hover', {
      target: resolved.target,
      point,
      hit,
      text: `web hover ${resolved.target}\nurl: ${this.currentUrl()}`,
    }), args)
  }

  async fill(args) {
    const value = args.value === undefined || args.value === null ? '' : String(args.value)
    const resolved = await this.resolveTarget(args, { action: 'fill' })
    const probe = await this.probeField(resolved.objectId)
    const problem = fillTargetProblem(probe)
    if (problem) throw new Error(`web fill refused: ${resolved.target}: ${problem}`)
    await this.checkVisible(resolved.objectId, `fill ${resolved.target}`)
    const written = await this.setValue(resolved.objectId, value)
    await sleep(80)
    if (args.submit === true) await this.press({ key: 'Enter' })
    const lines = [`web fill ${resolved.target}\nvalue: ${compact(value, 200)}`]
    if (written && written.value !== undefined && written.value !== null && String(written.value) !== value) {
      lines.push(`note: the field reports ${JSON.stringify(compact(String(written.value), 120))} after filling (the page may normalise or reject the value)`)
    }
    if (args.submit === true) lines.push('submitted with Enter')
    return this.withSnapshot(await this.result('fill', {
      target: resolved.target,
      value: written && written.value !== undefined ? String(written.value) : value,
      text: lines.join('\n'),
    }), args)
  }

  async probeField(objectId) {
    const response = await this.cdp.send('Runtime.callFunctionOn', {
      objectId,
      functionDeclaration: FIELD_PROBE_FN,
      returnByValue: true,
    }, this.pageSession)
    const value = response && response.result ? response.result.value : null
    if (!value || typeof value !== 'object') throw new Error('could not inspect the field; run snapshot again')
    return value
  }

  async setValue(objectId, value) {
    const response = await this.cdp.send('Runtime.callFunctionOn', {
      objectId,
      functionDeclaration: SET_VALUE_FN,
      arguments: [{ value: String(value) }],
      returnByValue: true,
    }, this.pageSession)
    return response && response.result ? response.result.value : null
  }

  /** Actionability check for pointer actions: visible, in view, not covered. */
  async checkActionable(objectId, label, args = {}) {
    const check = await this.hitTest(objectId)
    if (!check.ok && args.force !== true) throw new Error(clickRefusal(label, check))
    return check
  }

  /**
   * Visibility check for value-setting actions. They write through the DOM, so
   * an overlay in front of the field is harmless; a hidden or detached field
   * is not, and that is what this refuses.
   */
  async checkVisible(objectId, label) {
    const check = await this.hitTest(objectId)
    if (!check.ok && check.code !== 'occluded' && check.code !== 'pointer-events') {
      throw new Error(clickRefusal(label, check))
    }
    return check
  }

  /** Scroll the element into view and return its box centre (no occlusion test). */
  async centerOfObject(objectId) {
    const box = await this.cdp.send('Runtime.callFunctionOn', {
      objectId,
      functionDeclaration: 'function(){ this.scrollIntoView({block:"center",inline:"center",behavior:"instant"}); const r = this.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height }; }',
      returnByValue: true,
    }, this.pageSession)
    const rect = box && box.result ? box.result.value : null
    if (!rect || rect.width <= 0 || rect.height <= 0) throw new Error('element has no visible box; run snapshot again')
    return { x: rect.x, y: rect.y }
  }

  async type(args) {
    const text = args.text === undefined || args.text === null ? '' : String(args.text)
    if (!text) throw new Error('type needs text')
    let target = 'focused element'
    if (args.ref) {
      const objectId = await this.resolveRefObject(args.ref)
      const probe = await this.probeField(objectId)
      const problem = fillTargetProblem(probe)
      if (problem) throw new Error(`web type refused: ref:${args.ref}: ${problem}`)
      await this.checkVisible(objectId, `type ref:${args.ref}`)
      await this.focusObject(objectId)
      target = `ref:${args.ref}`
    } else if (typeof args.selector === 'string' && args.selector) {
      const objectId = await this.objectOfSelector(args.selector)
      const probe = await this.probeField(objectId)
      const problem = fillTargetProblem(probe)
      if (problem) throw new Error(`web type refused: ${args.selector}: ${problem}`)
      await this.checkVisible(objectId, `type ${args.selector}`)
      await this.focusObject(objectId)
      target = args.selector
    }
    await this.cdp.send('Input.insertText', { text }, this.pageSession)
    await sleep(60)
    return this.withSnapshot(await this.result('type', {
      target,
      text: `web type ${compact(text, 200)}\ninto: ${target}`,
    }), args)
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
    return this.withSnapshot(await this.result('press', {
      target: combo.key,
      text: `web press ${args.key || args.keys}`,
    }), args)
  }

  async selectOption(args) {
    const requests = selectRequestsOf(args)
    if (requests.length === 0) throw new Error('select_option needs value, label or index')
    const resolved = await this.resolveTarget(args, { action: 'select_option' })
    await this.checkVisible(resolved.objectId, `select_option ${resolved.target}`)
    const response = await this.cdp.send('Runtime.callFunctionOn', {
      objectId: resolved.objectId,
      functionDeclaration: SELECT_OPTION_FN,
      arguments: [{ value: requests }],
      returnByValue: true,
    }, this.pageSession)
    const value = response && response.result ? response.result.value : null
    if (!value || typeof value !== 'object') throw new Error('could not select the option; run snapshot again')
    if (value.ok !== true) {
      const options = Array.isArray(value.options)
        ? value.options.map((option) => `${option.index} ${JSON.stringify(option.label)} (value ${JSON.stringify(option.value)})`).join(', ')
        : ''
      throw new Error(`${value.error}${value.hint ? `; ${value.hint}` : ''}${options ? `\navailable options: ${options}` : ''}`)
    }
    const labels = Array.isArray(value.selected) ? value.selected.map((option) => option.label).join(', ') : ''
    return this.withSnapshot(await this.result('select_option', {
      target: resolved.target,
      value: value.value,
      selected: value.selected || [],
      text: `web select_option ${resolved.target}\nselected: ${labels || value.value}\nvalue: ${JSON.stringify(value.value)}`,
    }), args)
  }

  async scroll(args) {
    const delta = scrollDeltaOf(args)
    let point
    let target
    if (args.ref || (typeof args.selector === 'string' && args.selector)) {
      const resolved = await this.resolveTarget(args, { action: 'scroll' })
      point = await this.centerOfObject(resolved.objectId)
      target = resolved.target
    } else if (Number.isFinite(Number(args.x)) && Number.isFinite(Number(args.y))) {
      point = { x: Number(args.x), y: Number(args.y) }
      target = `(${point.x},${point.y})`
    } else {
      point = { x: 640, y: 400 }
      target = 'viewport centre'
    }
    await this.cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: point.x,
      y: point.y,
      deltaX: delta.deltaX,
      deltaY: delta.deltaY,
    }, this.pageSession)
    await sleep(120)
    return this.withSnapshot(await this.result('scroll', {
      target,
      direction: delta.direction,
      pixels: delta.pixels,
      text: `web scroll ${delta.direction} ${delta.pixels}px at ${target}\nurl: ${this.currentUrl()}`,
    }), args)
  }

  async drag(args) {
    const from = await this.resolveTarget(args, { action: 'drag' })
    const fromCheck = await this.hitTest(from.objectId)
    if (!fromCheck.ok && args.force !== true) throw new Error(clickRefusal(`drag start ${from.target}`, fromCheck))
    let toPoint
    let toTarget
    if (Number.isFinite(Number(args.toX)) && Number.isFinite(Number(args.toY))) {
      toPoint = { x: Number(args.toX), y: Number(args.toY) }
      toTarget = `(${toPoint.x},${toPoint.y})`
    } else {
      const to = await this.resolveTarget(
        { ref: args.toRef, selector: args.toSelector },
        { action: 'drag (toRef/toSelector)' },
      )
      const toCheck = await this.hitTest(to.objectId)
      if (!toCheck.ok && args.force !== true) throw new Error(clickRefusal(`drag end ${to.target}`, toCheck))
      toPoint = { x: toCheck.x, y: toCheck.y }
      toTarget = to.target
    }
    const start = { x: fromCheck.x, y: fromCheck.y }
    const steps = dragStepsOf(args)
    await this.sendMouse('mouseMoved', start, 'none')
    await this.sendMouse('mousePressed', start, 'left', { buttons: 1 })
    for (let index = 1; index <= steps; index += 1) {
      const ratio = index / steps
      await this.sendMouse('mouseMoved', {
        x: start.x + (toPoint.x - start.x) * ratio,
        y: start.y + (toPoint.y - start.y) * ratio,
      }, 'none', { buttons: 1 })
      await sleep(12)
    }
    await this.sendMouse('mouseReleased', toPoint, 'left', { buttons: 0 })
    await sleep(150)
    return this.withSnapshot(await this.result('drag', {
      target: `${from.target} → ${toTarget}`,
      from: start,
      to: toPoint,
      steps,
      text: `web drag ${from.target} → ${toTarget}\nsteps: ${steps}`,
    }), args)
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
      // Chrome's capture clip is in page coordinates, so the viewport-relative
      // box has to be offset by the current scroll. Without that, a screenshot
      // of an element taken after scrolling captures whatever sits at the same
      // distance from the top of the document instead of the element (3.6.2).
      const box = await this.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(args.selector)})
        if (!el) return null
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
        const r = el.getBoundingClientRect()
        return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height }
      })()`)
      if (!box || box.width <= 0 || box.height <= 0) throw new Error(`element has no box: ${args.selector}`)
      clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.width, height: box.height, scale: 1 }
      target = args.selector
    }
    // A clipped capture has to reach past the viewport: an element can be
    // taller than the window, and Chrome refuses to grow the surface otherwise.
    const params = { format: 'png', fromSurface: true, captureBeyondViewport: fullPage || Boolean(clip) }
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
    if (args.clear === true) this.consoleEvents.length = 0
    return this.result('console', {
      target: 'console',
      entries,
      text: [`web console (${entries.length})`, ...entries.map((entry) => `[${entry.type}${entry.level ? `:${entry.level}` : ''}] ${compact(entry.text, 400)}`)].join('\n'),
    })
  }

  async networkAction(args) {
    const limit = Math.max(1, Math.min(MAX_EVENTS, Number(args.limit) || 50))
    const entries = this.networkEvents.slice(-limit)
    if (args.clear === true) this.networkEvents.length = 0
    return this.result('network', {
      target: 'network',
      entries,
      text: [`web network (${entries.length})`, ...entries.map((entry) => `[${entry.kind}${entry.status ? `:${entry.status}` : ''}] ${compact(entry.url, 300)}${entry.error ? ` — ${compact(entry.error, 200)}` : ''}`)].join('\n'),
    })
  }

  /** Route a CDP event to the page it came from; refs never leak across sessions. */
  pageBySession(pageSession) {
    for (const page of this.pages.values()) {
      if (page.pageSession === pageSession) return page
    }
    return null
  }

  pushConsole(pageSession, params) {
    const page = this.pageBySession(pageSession)
    if (!page) return
    const args = Array.isArray(params.args) ? params.args : []
    const text = args.map((arg) => {
      if (arg && Object.hasOwn(arg, 'value')) return String(arg.value)
      if (arg && arg.description) return String(arg.description)
      if (arg && arg.unserializableValue) return String(arg.unserializableValue)
      return ''
    }).filter(Boolean).join(' ')
    const type = String(params.type || 'log')
    page.consoleEvents.push({ at: Date.now(), type, text })
    if (page.consoleEvents.length > MAX_EVENTS) page.consoleEvents.splice(0, page.consoleEvents.length - MAX_EVENTS)
  }

  pushNetwork(pageSession, entry) {
    const page = this.pageBySession(pageSession)
    if (!page) return
    page.networkEvents.push({ at: Date.now(), ...entry })
    if (page.networkEvents.length > MAX_EVENTS) page.networkEvents.splice(0, page.networkEvents.length - MAX_EVENTS)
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
    if (this.pageEntry) this.pageEntry.url = info.url
    return {
      ok: extra.ok !== false,
      action,
      url: info.url,
      title: info.title,
      ...extra,
    }
  }

  /** Optionally append a compact tree so the next step needs no extra call. */
  async withSnapshot(result, args) {
    if (!args || args.withSnapshot !== true) return result
    const maxNodes = Number(args.maxNodes) > 0 ? Math.min(1000, Number(args.maxNodes)) : 150
    const tree = await this.cdp.send('Accessibility.getFullAXTree', {}, this.pageSession)
    const built = snapshotLines(tree && tree.nodes, maxNodes)
    this.setRefs(built.refs)
    const body = truncate(built.text, MAX_TEXT)
    return {
      ...result,
      refs: built.refs.size,
      snapshot: body,
      text: `${result.text}\n--- snapshot (${built.refs.size} refs) ---\n${body}`,
    }
  }

  async status(sessionId) {
    const control = this.controlOf().status()
    const entries = [...this.pages.values()]
    const mine = sessionId ? this.pages.get(sessionId) : null
    const current = mine || entries.sort((a, b) => b.lastUsed - a.lastUsed)[0] || null
    const info = this.cdp && !this.cdp.closed && current
      ? await this.pageInfoOf(current)
      : { url: '', title: '' }
    const running = Boolean(this.browser && this.proc && this.cdp && !this.cdp.closed)
    const pageLines = entries.map((page) => {
      const url = page.url || 'about:blank'
      return `  ${page.sessionId || '(anonymous)'}: ${url}${page === current ? ' · current' : ''}`
    })
    const text = [
      `web_test ${running ? 'running' : 'stopped'}`,
      `headless: ${this.browser ? this.browser.headless : this.settings().headless !== false}`,
      `browser: ${this.browser ? `${this.browser.name} ${this.browser.version?.Browser || ''}` : '—'}`,
      `url: ${info.url || '—'}`,
      `title: ${info.title || '—'}`,
      `pages: ${entries.length}/${this.maxPages}${pageLines.length ? `\n${pageLines.join('\n')}` : ''}`,
      `control: ${control.active ? `active (${control.scope})` : 'idle'}${control.stopped ? ' · stopped' : ''}`,
      `console entries: ${current ? current.consoleEvents.length : 0} · network entries: ${current ? current.networkEvents.length : 0}`,
    ].join('\n')
    return {
      ok: true,
      action: 'status',
      running,
      headless: this.browser ? this.browser.headless : this.settings().headless !== false,
      url: info.url || '',
      title: info.title || '',
      pages: entries.map((page) => ({ sessionId: page.sessionId, targetId: page.targetId, url: page.url || '', lastUsed: page.lastUsed })),
      sessionId: sessionId || '',
      control,
      text,
    }
  }

  async pageInfoOf(page) {
    if (!this.cdp || this.cdp.closed) return { url: '', title: '' }
    const previous = this.pageSession
    this.pageSession = page.pageSession
    try {
      return await this.pageInfo()
    } finally {
      this.pageSession = previous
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
    this.pageEntry = null
    this.pages.clear()
    if (proc && !proc.killed) {
      try { proc.kill() } catch { /* already gone */ }
    }
  }

  async closeBrowser() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
    // The browser is gone, so nothing is driving the screen any more: drop the
    // edge glow too (the desktop lane keeps its own takeover alive).
    try {
      this.glowOf().stop()
    } catch (error) {
      this.trace('web-test:glow-stop-failed', error instanceof Error ? error.message : String(error))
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

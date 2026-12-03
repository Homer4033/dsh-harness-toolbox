import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  MAX_SESSION_PAGES,
  WEB_ACTIONS,
  WebTester,
  browserCandidates,
  clickRefusal,
  dragStepsOf,
  fillTargetProblem,
  parseKeyCombo,
  resolveBrowser,
  safeTargetUrl,
  scrollDeltaOf,
  selectRequestsOf,
  snapshotLines,
} from '../src/web-test.js'

function fakeControl() {
  return {
    active: false,
    acquire() { this.active = true },
    assert() { if (!this.active) throw new Error('no lease') },
    stop() { this.active = false; this.stopped = true; return {} },
    release() { this.active = false; return {} },
    status() { return { active: this.active, stopped: this.stopped === true, scope: 'web' } },
    appendAudit() {},
  }
}

function exec(sessionId = 'session-web-test') {
  return { agent: { session: { header: { id: sessionId } } } }
}

/** A CDP connection stub that only answers what the page bookkeeping needs. */
function fakeCdp() {
  const sent = []
  let targets = 0
  return {
    sent,
    closed: false,
    on: () => () => {},
    waitFor: async () => null,
    send: async (method, params = {}, session) => {
      sent.push({ method, params, session })
      if (method === 'Target.createTarget') {
        targets += 1
        return { targetId: `target-${targets}` }
      }
      if (method === 'Target.attachToTarget') {
        return { sessionId: `page-${params.targetId}` }
      }
      if (method === 'Runtime.evaluate') {
        const expression = String(params.expression || '')
        if (expression.includes('document.readyState')) return { result: { value: 'complete' } }
        if (expression.includes('location.href')) {
          return { result: { value: { url: 'about:blank', title: '', ready: 'complete' } } }
        }
        return { result: { value: null } }
      }
      if (method === 'Accessibility.getFullAXTree') return { nodes: [] }
      return {}
    },
  }
}

function pageTester() {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-pages-'))
  const tester = new WebTester({
    home,
    exists: () => false,
    readSettings: () => ({}),
    control: fakeControl(),
  })
  tester.cdp = fakeCdp()
  tester.browser = { name: 'Edge', headless: true, version: { Browser: 'test' } }
  tester.proc = { killed: false, kill() {} }
  return { tester, home }
}

/** Live tests must not leak a headless browser when an assertion fails. */
function liveCleanup(t, tester, home) {
  t.after(async () => {
    await tester.run({ action: 'stop' }, exec()).catch(() => {})
    await tester.dispose().catch(() => {})
    rmSync(home, { recursive: true, force: true })
  })
}

test('web_test exposes a small, explicit action surface', () => {
  for (const action of ['open', 'snapshot', 'click', 'fill', 'press', 'read', 'screenshot', 'wait', 'eval', 'status', 'stop', 'close']) {
    assert.ok(WEB_ACTIONS.includes(action), `missing web action ${action}`)
  }
  assert.ok(WEB_ACTIONS.includes('console'))
  assert.ok(WEB_ACTIONS.includes('network'))
  for (const action of ['hover', 'drag', 'select_option', 'scroll', 'back', 'forward', 'reload', 'navigate']) {
    assert.ok(WEB_ACTIONS.includes(action), `missing web action ${action}`)
  }
})

test('the accessibility snapshot turns AX nodes into refs an agent can act on', () => {
  const nodes = [
    { nodeId: '1', role: { value: 'RootWebArea' }, name: { value: 'Demo' }, backendDOMNodeId: 1 },
    { nodeId: '2', parentId: '1', role: { value: 'button' }, name: { value: 'Go' }, backendDOMNodeId: 2 },
    { nodeId: '3', parentId: '1', ignored: true, role: { value: 'none' }, backendDOMNodeId: 3 },
    {
      nodeId: '4',
      parentId: '3',
      role: { value: 'textbox' },
      name: { value: 'Name' },
      value: { value: 'hi' },
      backendDOMNodeId: 4,
      properties: [{ name: 'disabled', value: { value: true } }],
    },
  ]
  const out = snapshotLines(nodes, 10)
  assert.equal(out.count, 3)
  assert.deepEqual([...out.refs.keys()], ['e1', 'e2', 'e3'])
  assert.equal(out.refs.get('e2'), 2)
  assert.match(out.text, /- button "Go" \[ref=e2\]/)
  assert.match(out.text, /textbox "Name" \[ref=e3\] value="hi" disabled/)
  // The ignored container still contributes depth, so its child is one level in.
  assert.match(out.text, /\n    - textbox/)
})

test('the accessibility snapshot truncates at maxNodes and says so', () => {
  const nodes = Array.from({ length: 8 }, (_, index) => ({
    nodeId: String(index + 1),
    role: { value: 'button' },
    name: { value: `B${index + 1}` },
    backendDOMNodeId: index + 1,
  }))
  const out = snapshotLines(nodes, 3)
  assert.equal(out.count, 3)
  assert.equal(out.refs.size, 3)
  assert.match(out.text, /truncated at 3 nodes/)
})

test('key combos map to CDP key/code/vk and modifiers', () => {
  assert.deepEqual(parseKeyCombo('Enter'), { key: 'Enter', code: 'Enter', vk: 13, modifiers: 0, printable: false })
  assert.equal(parseKeyCombo('Ctrl+A').modifiers, 2)
  assert.equal(parseKeyCombo('Ctrl+Shift+A').modifiers, 10)
  assert.equal(parseKeyCombo('Shift+Tab').key, 'Tab')
  assert.equal(parseKeyCombo('a').printable, true)
  assert.equal(parseKeyCombo('F8').vk, 119)
  assert.throws(() => parseKeyCombo('Hyper+Q'), /unknown modifier/)
  assert.throws(() => parseKeyCombo('NotAKey'), /unsupported key/)
})

test('only http(s), about:blank and data:text/html are allowed', () => {
  assert.equal(safeTargetUrl('https://example.test/a?b=1'), 'https://example.test/a?b=1')
  assert.equal(safeTargetUrl('http://localhost:3000/'), 'http://localhost:3000/')
  assert.equal(safeTargetUrl('about:blank'), 'about:blank')
  assert.match(safeTargetUrl('data:text/html,<b>x</b>'), /^data:text\/html/)
  for (const bad of ['file:///C:/secret.txt', 'javascript:alert(1)', 'chrome://settings', 'ftp://example.test/x', 'not a url']) {
    assert.throws(() => safeTargetUrl(bad), /refusing|not a valid absolute URL/)
  }
})

test('a browser is picked from the platform candidates that actually exist', () => {
  const platform = 'win32'
  const env = { ProgramFiles: 'C:\\PF', 'ProgramFiles(x86)': 'C:\\PF86', LOCALAPPDATA: 'C:\\Local' }
  const edge = 'C:\\PF86\\Microsoft\\Edge\\Application\\msedge.exe'
  const chrome = 'C:\\PF\\Google\\Chrome\\Application\\chrome.exe'
  const existing = new Set([edge, chrome])
  const candidates = browserCandidates({ platform, env, exists: (path) => existing.has(path) })
  assert.deepEqual(candidates, [edge, chrome])
  assert.deepEqual(resolveBrowser({ platform, env, exists: (path) => existing.has(path) }), { path: edge, name: 'Edge' })
  assert.equal(resolveBrowser({ platform, env, exists: () => false }), null)
})

test('without a browser the tool refuses instead of throwing out of the agent loop', async () => {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-test-'))
  const tester = new WebTester({
    home,
    exists: () => false,
    readSettings: () => ({ webTest: { headless: true, timeoutMs: 5000 } }),
    control: fakeControl(),
    saveImage: async () => null,
  })
  const result = await tester.run({ action: 'open', url: 'https://example.test/' }, exec())
  assert.equal(result.ok, false)
  assert.match(result.text, /no Edge\/Chrome\/Chromium found/)
  await tester.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('the browser lane paints the same screen glow and drops it with the browser', async () => {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-test-'))
  const glow = { ensures: 0, stops: 0, async ensure() { this.ensures += 1 }, stop() { this.stops += 1 } }
  const tester = new WebTester({
    home,
    exists: () => false,
    readSettings: () => ({ webTest: { headless: true, timeoutMs: 5000 } }),
    control: fakeControl(),
    saveImage: async () => null,
    glow,
  })
  // A refused action must not light the screen up: `execute` needs a real page
  // before it asks for the glow.
  const refused = await tester.run({ action: 'open', url: 'https://example.test/' }, exec())
  assert.equal(refused.ok, false)
  assert.equal(glow.ensures, 0, 'a browser-less action shows no glow')
  // One browser action paints the edge; the per-action lease ends by itself, so
  // the glow must outlive it and be torn down by the browser teardown instead.
  tester.ensureBrowser = async () => {}
  tester.pageFor = async () => ({ stub: true })
  tester.enterPage = () => {}
  tester.open = async () => ({ ok: true, action: 'open', text: 'stub' })
  const ok = await tester.run({ action: 'open', url: 'https://example.test/' }, exec())
  assert.equal(ok.ok, true)
  assert.equal(glow.ensures, 1, 'a browser action paints the edge')
  await tester.run({ action: 'close' }, exec())
  assert.equal(glow.stops, 1, 'closing the browser drops the glow')
  await tester.dispose()
  assert.equal(glow.stops, 2, 'dispose tears it down as well')
  rmSync(home, { recursive: true, force: true })
})

test('stop and close do not need a browser and release the lease', async () => {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-test-'))
  const control = fakeControl()
  const tester = new WebTester({
    home,
    exists: () => false,
    readSettings: () => ({ webTest: { headless: true, timeoutMs: 5000 } }),
    control,
    saveImage: async () => null,
  })
  const stopped = await tester.run({ action: 'stop' }, exec())
  assert.equal(stopped.ok, true)
  assert.match(stopped.text, /stopped/)
  const closed = await tester.run({ action: 'close' }, exec())
  assert.equal(closed.ok, true)
  await tester.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('fill and type only accept a text field', () => {
  assert.equal(fillTargetProblem({ tag: 'INPUT', type: 'text' }), '')
  assert.equal(fillTargetProblem({ tag: 'INPUT', type: 'email' }), '')
  assert.equal(fillTargetProblem({ tag: 'TEXTAREA' }), '')
  assert.equal(fillTargetProblem({ tag: 'DIV', editable: true }), '')
  assert.match(fillTargetProblem({ tag: 'INPUT', type: 'checkbox' }), /is not a text field/)
  assert.match(fillTargetProblem({ tag: 'INPUT', type: 'file' }), /file inputs/)
  assert.match(fillTargetProblem({ tag: 'SELECT' }), /use select_option/)
  assert.match(fillTargetProblem({ tag: 'INPUT', type: 'text', disabled: true }), /disabled/)
  assert.match(fillTargetProblem({ tag: 'INPUT', type: 'text', readOnly: true }), /read-only/)
  assert.match(fillTargetProblem({ tag: 'DIV', role: 'textbox' }), /not contenteditable/)
  assert.match(fillTargetProblem({ tag: 'BUTTON' }), /fill\/type need an <input>/)
})

test('a covered or off-screen target is refused with the cause and a next step', () => {
  const occluded = clickRefusal('ref:e3', {
    code: 'occluded',
    error: 'element is covered by <div#overlay.loading> "Loading…" at (640,400)',
    inDialog: false,
  })
  assert.match(occluded, /ref:e3/)
  assert.match(occluded, /covered by <div#overlay/)
  assert.match(occluded, /force: true/)
  const inDialog = clickRefusal('ref:e9', { code: 'occluded', error: 'element is covered by <div>', inDialog: true })
  assert.match(inDialog, /a dialog is covering it/)
  const offScreen = clickRefusal('#go', { code: 'off-screen', error: 'element is outside the viewport' })
  assert.match(offScreen, /outside the viewport/)
  assert.match(offScreen, /scroll/)
  assert.match(clickRefusal('#x', { code: 'pointer-events', error: 'pointer-events: none' }), /child control/)
  assert.match(clickRefusal('#x', { code: 'hidden', error: 'element is not visible' }), /menu or dialog/)
})

test('scroll, drag and select_option arguments are normalized', () => {
  assert.deepEqual(scrollDeltaOf({ direction: 'up', amount: 2 }), { direction: 'up', amount: 2, deltaX: 0, deltaY: -240, pixels: 240 })
  assert.equal(scrollDeltaOf({ direction: 'right' }).deltaX, 360)
  assert.equal(scrollDeltaOf({ amount: 99 }).amount, 20)
  assert.equal(scrollDeltaOf({}).direction, 'down')
  assert.equal(dragStepsOf({}), 12)
  assert.equal(dragStepsOf({ steps: 1 }), 2)
  assert.equal(dragStepsOf({ steps: 999 }), 40)
  assert.deepEqual(selectRequestsOf({ value: 'b' }), [{ kind: 'value', value: 'b' }])
  assert.deepEqual(selectRequestsOf({ label: ['A', 'B'], index: 2 }), [
    { kind: 'label', value: 'A' },
    { kind: 'label', value: 'B' },
    { kind: 'index', value: '2' },
  ])
  assert.deepEqual(selectRequestsOf({}), [])
})

test('each session owns a page and the least recently used one is evicted', async () => {
  const { tester, home } = pageTester()
  const first = await tester.pageFor('s1')
  const second = await tester.pageFor('s2')
  assert.notEqual(first.pageSession, second.pageSession)
  assert.notEqual(first.axRefs, second.axRefs)
  assert.equal(await tester.pageFor('s1'), first)
  assert.equal(MAX_SESSION_PAGES, 4)
  await tester.pageFor('s3')
  await tester.pageFor('s4')
  assert.equal(tester.pages.size, 4)
  // Deterministic recency: s2 is the least recently used page.
  tester.pages.get('s1').lastUsed = 10_000
  tester.pages.get('s2').lastUsed = 1_000
  tester.pages.get('s3').lastUsed = 2_000
  tester.pages.get('s4').lastUsed = 3_000
  await tester.pageFor('s5')
  assert.equal(tester.pages.size, 4)
  assert.equal(tester.pages.has('s2'), false, 'the least recently used page should be evicted')
  assert.equal(tester.pages.has('s1'), true)
  const closed = tester.cdp.sent.filter((entry) => entry.method === 'Target.closeTarget')
  assert.equal(closed.length, 1)
  assert.match(closed[0].params.targetId, /^target-/)
  await tester.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('console and network entries stay with the page that produced them', async () => {
  const { tester, home } = pageTester()
  const first = await tester.pageFor('s1')
  const second = await tester.pageFor('s2')
  tester.pushConsole(first.pageSession, { type: 'log', args: [{ value: 'from s1' }] })
  tester.pushConsole(second.pageSession, { type: 'log', args: [{ value: 'from s2' }] })
  tester.pushNetwork(first.pageSession, { kind: 'failed', url: 'https://a.test/', error: 'net::ERR' })
  assert.equal(first.consoleEvents.length, 1)
  assert.equal(second.consoleEvents.length, 1)
  assert.match(first.consoleEvents[0].text, /from s1/)
  assert.match(second.consoleEvents[0].text, /from s2/)
  assert.equal(first.networkEvents.length, 1)
  assert.equal(second.networkEvents.length, 0)
  tester.pushConsole('not-a-page', { type: 'log', args: [{ value: 'dropped' }] })
  assert.equal(first.consoleEvents.length, 1)
  // Clearing one page's buffer must not clear the other page's buffer.
  first.consoleEvents.length = 0
  assert.equal(second.consoleEvents.length, 1)
  await tester.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('an element screenshot clips in page coordinates and reaches past the viewport', async () => {
  const { tester, home } = pageTester()
  try {
    const sent = []
    // A 1x1 transparent PNG is enough: only the request matters here.
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    tester.pageSession = 'page-1'
    tester.evaluate = async (expression) => {
      const text = String(expression)
      if (text.includes('window.scrollX')) return { x: 40, y: 2140, width: 300, height: 200 }
      if (text.includes('getBoundingClientRect')) return { ok: true, x: 190, y: 2240, width: 300, height: 200 }
      return null
    }
    tester.cdp = {
      send: async (method, params) => {
        sent.push({ method, params })
        if (method === 'Page.captureScreenshot') return { data: png }
        return {}
      },
    }
    const shot = await tester.screenshot({ selector: '#target' })
    const request = sent.find((call) => call.method === 'Page.captureScreenshot')
    assert.ok(request, 'the capture request is sent')
    // `getBoundingClientRect` is viewport-relative; the clip is not. The page
    // offset must be part of the clip or a scrolled element captures the wrong
    // slice of the document (fixed in 3.6.2, reference: Trae's screenshot clip).
    assert.deepEqual(request.params.clip, { x: 40, y: 2140, width: 300, height: 200, scale: 1 })
    assert.equal(request.params.captureBeyondViewport, true, 'a tall element has to reach past the viewport')
    assert.equal(shot.ok, true)
    assert.equal(shot.target, '#target')
    assert.ok(shot.bytes > 0)
    sent.length = 0
    await tester.screenshot({})
    const viewport = sent.find((call) => call.method === 'Page.captureScreenshot')
    assert.equal(viewport.params.clip, undefined, 'a viewport shot has no clip')
    assert.equal(viewport.params.captureBeyondViewport, false, 'a viewport shot must not grow into a full page')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('the live headless browser path: click, fill, read, screenshot, no cursor move', { skip: process.env.CT_WEB_LIVE !== '1' }, async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-live-'))
  const control = fakeControl()
  const images = []
  const tester = new WebTester({
    home,
    readSettings: () => ({ webTest: { headless: true, timeoutMs: 20000 } }),
    control,
    saveImage: async (item) => {
      images.push(item)
      return { type: 'image', bytes: item.data.length }
    },
  })
  liveCleanup(t, tester, home)
  const html = '<title>Live</title><button id="b" onclick="window.__c=(window.__c||0)+1">Go</button><input id="i"/>'
  const opened = await tester.run({ action: 'open', url: 'data:text/html,' + encodeURIComponent(html) }, exec())
  assert.equal(opened.ok, true)
  assert.equal(opened.title, 'Live')
  const clicked = await tester.run({ action: 'click', selector: '#b' }, exec())
  assert.equal(clicked.ok, true)
  const filled = await tester.run({ action: 'fill', selector: '#i', value: 'hello' }, exec())
  assert.equal(filled.ok, true)
  const value = await tester.run({ action: 'eval', expression: '({ c: window.__c, v: document.getElementById("i").value })' }, exec())
  assert.match(value.value, /"c": 1/)
  assert.match(value.value, /"v": "hello"/)
  const shot = await tester.run({ action: 'screenshot' }, exec())
  assert.equal(shot.ok, true)
  assert.equal(images.length, 1)
  await tester.run({ action: 'stop' }, exec())
  await tester.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('the live hit test refuses a covered target instead of clicking the overlay', { skip: process.env.CT_WEB_LIVE !== '1' }, async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-hit-'))
  const tester = new WebTester({
    home,
    readSettings: () => ({ webTest: { headless: true, timeoutMs: 20000 } }),
    control: fakeControl(),
    saveImage: async () => null,
  })
  liveCleanup(t, tester, home)
  const html = [
    '<title>Hit</title>',
    '<button id="b" onclick="window.__clicks=(window.__clicks||0)+1">Go</button>',
    '<div id="o" style="position:fixed;inset:0;z-index:9;background:rgba(0,0,0,0.01)"></div>',
  ].join('')
  const opened = await tester.run({ action: 'open', url: 'data:text/html,' + encodeURIComponent(html) }, exec())
  assert.equal(opened.ok, true)
  const snapshot = await tester.run({ action: 'snapshot' }, exec())
  const buttonRef = (snapshot.text.match(/button "Go" \[ref=(e\d+)\]/) || [])[1]
  assert.ok(buttonRef, `snapshot did not expose the button ref:\n${snapshot.text}`)
  const refused = await tester.run({ action: 'click', ref: buttonRef }, exec())
  assert.equal(refused.ok, false)
  assert.match(refused.text, /web action refused/)
  assert.match(refused.text, /covered by/)
  const refusedSelector = await tester.run({ action: 'click', selector: '#b' }, exec())
  assert.equal(refusedSelector.ok, false)
  const counted = await tester.run({ action: 'eval', expression: 'window.__clicks || 0' }, exec())
  assert.equal(counted.value, '0', 'a refused click must not reach the button')
  const forced = await tester.run({ action: 'click', ref: buttonRef, force: true }, exec())
  assert.equal(forced.ok, true)
  assert.match(forced.text, /forced past/)
  // The forced click really landed on the overlay, which is exactly what the
  // refusal was warning about: the button handler still did not run.
  const stillZero = await tester.run({ action: 'eval', expression: 'window.__clicks || 0' }, exec())
  assert.equal(stillZero.value, '0')
  await tester.run({ action: 'eval', expression: 'document.getElementById("o").remove()' }, exec())
  const clicked = await tester.run({ action: 'click', ref: buttonRef }, exec())
  assert.equal(clicked.ok, true)
  const after = await tester.run({ action: 'eval', expression: 'window.__clicks' }, exec())
  assert.equal(after.value, '1')
  await tester.run({ action: 'stop' }, exec())
  await tester.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('the live actions: fill, type checks, select_option, hover, scroll, drag, history and session pages', { skip: process.env.CT_WEB_LIVE !== '1' }, async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-actions-'))
  const tester = new WebTester({
    home,
    readSettings: () => ({ webTest: { headless: true, timeoutMs: 20000 } }),
    control: fakeControl(),
    saveImage: async () => null,
  })
  liveCleanup(t, tester, home)
  const html = [
    '<title>Actions</title>',
    '<input id="i" oninput="window.__in=(window.__in||0)+1"/>',
    '<input id="c" type="checkbox"/>',
    '<select id="s"><option value="a">Alpha</option><option value="b">Beta</option></select>',
    '<div id="h" onmouseover="window.__hover=1" style="width:120px;height:40px;background:#eee">hover</div>',
    '<div id="d" style="width:80px;height:80px;background:#ddd">drag source</div>',
    '<div id="t" style="width:80px;height:80px;background:#ccc">drop target</div>',
    '<div style="height:3000px"></div>',
  ].join('')
  const opened = await tester.run({ action: 'open', url: 'data:text/html,' + encodeURIComponent(html) }, exec())
  assert.equal(opened.ok, true)
  const filled = await tester.run({ action: 'fill', selector: '#i', value: 'hello' }, exec())
  assert.equal(filled.ok, true)
  const state = await tester.run({ action: 'eval', expression: '({ value: document.getElementById("i").value, events: window.__in || 0 })' }, exec())
  assert.match(state.value, /"value": "hello"/)
  assert.match(state.value, /"events": [1-9]/, 'the native setter must fire an input event')
  const checkbox = await tester.run({ action: 'fill', selector: '#c', value: 'x' }, exec())
  assert.equal(checkbox.ok, false)
  assert.match(checkbox.text, /is not a text field/)
  const selected = await tester.run({ action: 'select_option', selector: '#s', label: 'Beta' }, exec())
  assert.equal(selected.ok, true)
  const selectedValue = await tester.run({ action: 'eval', expression: 'document.getElementById("s").value' }, exec())
  assert.equal(selectedValue.value, 'b')
  const custom = await tester.run({ action: 'select_option', selector: '#h', value: 'x' }, exec())
  assert.equal(custom.ok, false)
  assert.match(custom.text, /not a native <select>/)
  assert.match(custom.text, /click on the trigger/)
  const hovered = await tester.run({ action: 'hover', selector: '#h' }, exec())
  assert.equal(hovered.ok, true)
  const hoverState = await tester.run({ action: 'eval', expression: 'window.__hover || 0' }, exec())
  assert.equal(hoverState.value, '1')
  const scrolled = await tester.run({ action: 'scroll', amount: 3 }, exec())
  assert.equal(scrolled.ok, true)
  const scrollY = await tester.run({ action: 'eval', expression: 'Math.round(window.scrollY)' }, exec())
  assert.ok(Number(scrollY.value) > 0, `scroll did not move the page (scrollY=${scrollY.value})`)
  const dragged = await tester.run({ action: 'drag', selector: '#d', toSelector: '#t' }, exec())
  assert.equal(dragged.ok, true)
  const withSnapshot = await tester.run({ action: 'hover', selector: '#h', withSnapshot: true }, exec())
  assert.equal(withSnapshot.ok, true)
  assert.ok(withSnapshot.refs > 0)
  assert.match(withSnapshot.text, /--- snapshot/)
  // History: a second document, then back and forward.
  const second = await tester.run({ action: 'open', url: 'data:text/html,' + encodeURIComponent('<title>Second</title>') }, exec())
  assert.equal(second.title, 'Second')
  const back = await tester.run({ action: 'back' }, exec())
  assert.equal(back.ok, true)
  assert.equal(back.title, 'Actions')
  const forward = await tester.run({ action: 'forward' }, exec())
  assert.equal(forward.ok, true)
  assert.equal(forward.title, 'Second')
  const reloaded = await tester.run({ action: 'reload' }, exec())
  assert.equal(reloaded.ok, true)
  assert.equal(reloaded.title, 'Second')
  // Session pages: two sessions hold different documents at the same time.
  const one = await tester.run({ action: 'open', url: 'data:text/html,' + encodeURIComponent('<title>One</title>') }, exec('session-one'))
  assert.equal(one.title, 'One')
  const two = await tester.run({ action: 'open', url: 'data:text/html,' + encodeURIComponent('<title>Two</title>') }, exec('session-two'))
  assert.equal(two.title, 'Two')
  const again = await tester.run({ action: 'read', format: 'title' }, exec('session-one'))
  assert.equal(again.value, 'One', 'a second session must not move the first session\'s page')
  const status = await tester.run({ action: 'status' }, exec('session-one'))
  assert.ok(status.pages.length >= 2)
  await tester.run({ action: 'stop' }, exec())
  await tester.dispose()
  rmSync(home, { recursive: true, force: true })
})

test('the live snapshot path: refs drive click, fill and read, and go stale on navigation', { skip: process.env.CT_WEB_LIVE !== '1' }, async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-refs-'))
  const tester = new WebTester({
    home,
    readSettings: () => ({ webTest: { headless: true, timeoutMs: 20000 } }),
    control: fakeControl(),
    saveImage: async () => null,
  })
  liveCleanup(t, tester, home)
  const html = '<title>Refs</title><label for="i">Name</label><input id="i"/><button id="b" onclick="window.__c=(window.__c||0)+1">Go</button>'
  const opened = await tester.run({ action: 'open', url: 'data:text/html,' + encodeURIComponent(html) }, exec())
  assert.equal(opened.ok, true)
  const snapshot = await tester.run({ action: 'snapshot' }, exec())
  assert.equal(snapshot.ok, true)
  assert.ok(snapshot.refs > 0)
  const buttonRef = (snapshot.text.match(/button "Go" \[ref=(e\d+)\]/) || [])[1]
  const inputRef = (snapshot.text.match(/textbox "Name" \[ref=(e\d+)\]/) || [])[1]
  assert.ok(buttonRef, `snapshot did not expose the button ref:\n${snapshot.text}`)
  assert.ok(inputRef, `snapshot did not expose the input ref:\n${snapshot.text}`)
  const clicked = await tester.run({ action: 'click', ref: buttonRef }, exec())
  assert.equal(clicked.ok, true)
  const filled = await tester.run({ action: 'fill', ref: inputRef, value: 'refs' }, exec())
  assert.equal(filled.ok, true)
  const read = await tester.run({ action: 'read', ref: inputRef }, exec())
  assert.equal(read.ok, true)
  const value = await tester.run({ action: 'eval', expression: '({ c: window.__c, v: document.getElementById("i").value })' }, exec())
  assert.match(value.value, /"c": 1/)
  assert.match(value.value, /"v": "refs"/)
  await tester.run({ action: 'open', url: 'data:text/html,<title>Next</title>' }, exec())
  const stale = await tester.run({ action: 'click', ref: buttonRef }, exec())
  assert.equal(stale.ok, false)
  assert.match(stale.text, /unknown ref/)
  await tester.run({ action: 'stop' }, exec())
  await tester.dispose()
  rmSync(home, { recursive: true, force: true })
})

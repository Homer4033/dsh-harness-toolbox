import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  WEB_ACTIONS,
  WebTester,
  browserCandidates,
  parseKeyCombo,
  resolveBrowser,
  safeTargetUrl,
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

test('web_test exposes a small, explicit action surface', () => {
  for (const action of ['open', 'snapshot', 'click', 'fill', 'press', 'read', 'screenshot', 'wait', 'eval', 'status', 'stop', 'close']) {
    assert.ok(WEB_ACTIONS.includes(action), `missing web action ${action}`)
  }
  assert.ok(WEB_ACTIONS.includes('console'))
  assert.ok(WEB_ACTIONS.includes('network'))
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

test('the live headless browser path: click, fill, read, screenshot, no cursor move', { skip: process.env.CT_WEB_LIVE !== '1' }, async () => {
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

test('the live snapshot path: refs drive click, fill and read, and go stale on navigation', { skip: process.env.CT_WEB_LIVE !== '1' }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'ct-web-refs-'))
  const tester = new WebTester({
    home,
    readSettings: () => ({ webTest: { headless: true, timeoutMs: 20000 } }),
    control: fakeControl(),
    saveImage: async () => null,
  })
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

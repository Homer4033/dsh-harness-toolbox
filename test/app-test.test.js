import test from 'node:test'
import assert from 'node:assert/strict'
import {
  APP_TEST_ACTIONS,
  APP_TEST_MAX_RESULT_CHARS,
  APP_TEST_ROOT_SELECTOR,
  AppTestBridge,
  appTestStatusText,
  normalizeAppTestCommand,
} from '../src/app-test.js'

test('the app-test surface is a bounded command set', () => {
  assert.deepEqual(APP_TEST_ACTIONS, ['open', 'snapshot', 'read', 'styles', 'click', 'fill', 'wait', 'align', 'console'])
  assert.equal(APP_TEST_ROOT_SELECTOR, '.ct-page')
})

test('command arguments are validated and clamped', () => {
  const snapshot = normalizeAppTestCommand({ action: 'snapshot', selector: '.ct-item', maxNodes: 9_000, depth: 0 })
  assert.equal(snapshot.action, 'snapshot')
  assert.equal(snapshot.args.selector, '.ct-item')
  assert.equal(snapshot.args.maxNodes, 600)
  assert.equal(snapshot.args.depth, 1)
  assert.equal(normalizeAppTestCommand({ action: 'snapshot' }).args.maxNodes, 300)
  assert.equal(normalizeAppTestCommand({ action: 'wait', selector: '.x', waitMs: 99_999 }).args.waitMs, 8_000)
  assert.equal(normalizeAppTestCommand({ action: 'fill', selector: '#i', value: 'hi' }).args.value, 'hi')
  const align = normalizeAppTestCommand({ action: 'align', selectors: ['.a', ' .b ', ''], tolerance: 99 })
  assert.deepEqual(align.args.selectors, ['.a', '.b'])
  assert.equal(align.args.tolerance, 8)
  assert.throws(() => normalizeAppTestCommand({ action: 'align', selectors: ['.a'] }), (error) => error.status === 400)
  assert.throws(() => normalizeAppTestCommand({ action: 'status' }), (error) => error.status === 400)
  assert.throws(() => normalizeAppTestCommand({ action: 'click' }), (error) => error.status === 400)
  assert.throws(() => normalizeAppTestCommand({ action: 'fill', selector: '#i' }), (error) => error.status === 400)
  assert.throws(() => normalizeAppTestCommand({ action: 'evolve' }), (error) => error.status === 400)
})

test('the status line says whether the page is listening', () => {
  assert.match(appTestStatusText({ connected: true, pending: 1, queued: 0, lastAction: 'snapshot' }), /已连接/)
  assert.doesNotMatch(appTestStatusText({ connected: false, pending: 0, queued: 2 }), /已连接/)
  assert.match(appTestStatusText({ connected: false, pending: 0, queued: 2 }), /排队命令 2/)
})

test('a queued command is handed to the next long-poll and its result resolves the tool', async () => {
  const bridge = new AppTestBridge({ timeoutMs: 2_000 })
  const command = bridge.create('snapshot', { selector: '.ct-page' })
  const result = bridge.run(command, 2_000)
  assert.equal(bridge.status().queued, 1)
  const ticket = bridge.nextCommand(1_000)
  assert.deepEqual(await ticket.promise, command)
  assert.equal(bridge.submit(command.id, { ok: true, text: 'outline', nodes: 3 }), true)
  assert.deepEqual(await result, { ok: true, text: 'outline', nodes: 3 })
  assert.equal(bridge.status().pending, 0)
  assert.equal(bridge.status().lastAction, 'snapshot')
  assert.equal(bridge.submit(command.id, { ok: true }), false, 'a command id is single use')
})

test('a parked long-poll takes the command as soon as it is queued', async () => {
  const bridge = new AppTestBridge({ timeoutMs: 2_000 })
  const ticket = bridge.nextCommand(1_000)
  assert.equal(bridge.status().connected, true)
  const command = bridge.create('read', { selector: '.ct-panel h3' })
  const result = bridge.run(command, 2_000)
  assert.deepEqual(await ticket.promise, command)
  bridge.submit(command.id, { ok: true, text: '记忆' })
  assert.deepEqual(await result, { ok: true, text: '记忆' })
})

test('a cancelled poll leaves the command queued for the next client', async () => {
  const bridge = new AppTestBridge({ timeoutMs: 2_000 })
  const ticket = bridge.nextCommand(1_000)
  ticket.cancel()
  assert.equal(await ticket.promise, null)
  const command = bridge.create('styles', { selector: '.ct-btn' })
  const result = bridge.run(command, 2_000)
  assert.equal(bridge.status().queued, 1)
  const next = bridge.nextCommand(1_000)
  assert.deepEqual(await next.promise, command)
  bridge.submit(command.id, { ok: true, text: 'display: block' })
  assert.match((await result).text, /display/)
})

test('a command nobody answers times out and its id stops working', async () => {
  const bridge = new AppTestBridge({ timeoutMs: 50, maxWaitMs: 100 })
  const command = bridge.create('open', {})
  await assert.rejects(bridge.run(command, 30), (error) => error.status === 504 && /did not answer/.test(error.message))
  assert.equal(bridge.submit(command.id, { ok: true }), false)
  assert.equal(bridge.status().pending, 0)
  assert.match(bridge.status().lastError, /did not answer/)
})

test('the wait timeout answers null so the client can immediately poll again', async () => {
  const bridge = new AppTestBridge({ maxWaitMs: 40 })
  const started = Date.now()
  assert.equal(await bridge.nextCommand(30).promise, null)
  assert.ok(Date.now() - started >= 25)
})

test('an oversized or non-object page result is refused without hanging the queue', async () => {
  const bridge = new AppTestBridge({ timeoutMs: 1_000 })
  const first = bridge.create('snapshot', {})
  const firstResult = bridge.run(first, 1_000)
  bridge.nextCommand(0)
  assert.equal(bridge.submit(first.id, { ok: true, text: 'x'.repeat(APP_TEST_MAX_RESULT_CHARS) }), true)
  const refused = await firstResult
  assert.equal(refused.ok, false)
  assert.match(refused.error, /larger than/)
  const second = bridge.create('read', { selector: '.x' })
  const secondResult = bridge.run(second, 1_000)
  bridge.nextCommand(0)
  bridge.submit(second.id, 'not an object')
  assert.equal((await secondResult).ok, false)
})

test('closing the bridge rejects a waiting tool call and releases a parked poll', async () => {
  const pendingBridge = new AppTestBridge({ timeoutMs: 5_000 })
  const command = pendingBridge.create('click', { selector: '.ct-btn' })
  const result = pendingBridge.run(command, 5_000)
  pendingBridge.close('plugin unloaded')
  await assert.rejects(result, (error) => error.status === 503 && /plugin unloaded/.test(error.message))
  await assert.rejects(pendingBridge.run(pendingBridge.create('read', {}), 100), (error) => error.status === 503)

  const pollBridge = new AppTestBridge({ maxWaitMs: 5_000 })
  const ticket = pollBridge.nextCommand(1_000)
  pollBridge.close()
  assert.equal(await ticket.promise, null)
})

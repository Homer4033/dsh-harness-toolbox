import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readMemory, readProposals, writeMemory } from '../src/memory.js'
import {
  CAPTURES_FILE,
  MEMORY_CAPTURE_DEFAULTS,
  MemoryCapture,
  appendCapture,
  captureRecordFromTurn,
  capturesFile,
  defaultCaptureSettings,
  normalizeCaptureSettings,
  readCaptures,
} from '../src/memory-capture.js'

const NOW = new Date('2026-12-01T00:00:00.000Z')

function tempProject() {
  return mkdtempSync(join(tmpdir(), 'compression-tiers-capture-'))
}

function session(id, project, extra = {}) {
  return { header: { id, cwd: project, ...extra } }
}

function userEvent(text, source = { kind: 'user' }) {
  return {
    type: 'user/message',
    data: { id: 'm-' + text.length, role: 'user', content: [{ type: 'text', text }], source },
  }
}

function assistantEvent(text) {
  return {
    type: 'assistant/message',
    data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text }], source: { kind: 'model', provider: 'p', model: 'm' } } },
  }
}

test('capture settings default off and normalise to bounded values', () => {
  assert.deepEqual(defaultCaptureSettings(), { enabled: false, maxChars: 4_000, maxToolNames: 12 })
  assert.deepEqual(normalizeCaptureSettings({}), MEMORY_CAPTURE_DEFAULTS)
  assert.equal(normalizeCaptureSettings({ enabled: 'yes' }).enabled, false)
  assert.equal(normalizeCaptureSettings({ enabled: true }).enabled, true)
  assert.equal(normalizeCaptureSettings({ maxChars: 1, maxToolNames: 999 }).maxChars, 256)
  assert.equal(normalizeCaptureSettings({ maxChars: 1, maxToolNames: 999 }).maxToolNames, 24)
  assert.equal(normalizeCaptureSettings({ maxChars: 'x' }).maxChars, 4_000)
})

test('a capture record keeps provenance and bounds the text budget and tool names', () => {
  const record = captureRecordFromTurn('s-1', 'C:/game', {
    turn: 7,
    user: ['请记住发布前必须跑测试'],
    assistant: '好的。'.repeat(100),
    tools: ['read', 'edit', 'bash'],
  }, { now: NOW, settings: { enabled: true, maxChars: 256, maxToolNames: 2 } })
  assert.equal(record.type, 'capture')
  assert.equal(record.v, 1)
  assert.equal(record.session, 's-1')
  assert.equal(record.turn, 7)
  assert.equal(record.cwd, 'C:/game')
  assert.equal(record.at, NOW.toISOString())
  assert.equal(record.id, 'cap:s-1:7')
  assert.ok(record.user.includes('发布前必须跑测试'))
  assert.ok(record.user.length + record.assistant.length <= 256)
  assert.deepEqual(record.tools, ['read', 'edit'])
  assert.equal(captureRecordFromTurn('s-1', 'C:/game', { turn: 8, user: [], assistant: '', tools: ['read'] }, { now: NOW }), null)
})

test('MemoryCapture queues completed turns in the background and never edits entries or proposals', async () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'rule', claim: '发布前必须运行完整测试套件' }, { now: NOW })
    const before = readMemory(project)
    const capture = new MemoryCapture({
      settings: () => ({ enabled: true, maxChars: 4_000, maxToolNames: 12 }),
      rootForSession: () => project,
      now: () => NOW,
    })
    const s = session('s-1', project)
    capture.observe(s, { type: 'turn/start', data: { turn: 1 } })
    capture.observe(s, userEvent('记住：发布前必须运行完整测试套件'))
    capture.observe(s, userEvent('previous <memory_context> injected', { kind: 'compression-tiers-memory' }))
    capture.observe(s, { type: 'tool/call', data: { turn: 1, step: 1, name: 'read', callId: 'c1', arguments: '{}' } })
    capture.observe(s, { type: 'tool/call', data: { turn: 1, step: 1, name: 'read', callId: 'c2', arguments: '{}' } })
    capture.observe(s, assistantEvent('好的，已记住。'))
    const record = capture.observe(s, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
    assert.ok(record)
    assert.equal(capture.pending, 1)
    assert.equal(existsSync(capturesFile(project)), false, 'observe only queues; the append runs on a later tick')
    await capture.flush()
    const parsed = readCaptures(project)
    assert.equal(parsed.badLines, 0)
    assert.equal(parsed.records.length, 1)
    assert.equal(parsed.records[0].id, 'cap:s-1:1')
    assert.equal(parsed.records[0].user, '记住：发布前必须运行完整测试套件')
    assert.equal(parsed.records[0].assistant, '好的，已记住。')
    assert.deepEqual(parsed.records[0].tools, ['read'])
    assert.equal(existsSync(capturesFile(project)), true)
    assert.ok(capturesFile(project).endsWith(join('memory', CAPTURES_FILE)))
    const after = readMemory(project)
    assert.equal(after.entries.length, before.entries.length, 'capture is raw evidence, not a memory entry')
    assert.equal(after.active.length, before.active.length)
    assert.equal(readProposals(project).proposals.length, 0)
    assert.equal(readMemory(project).tombstones.length, 0)
    // A duplicate turn/end observation cannot append the same session+turn twice.
    capture.observe(s, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
    await capture.flush()
    assert.equal(readCaptures(project).records.length, 1)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('capture skips disabled, aborted, subagent and empty turns; append is idempotent', async () => {
  const project = tempProject()
  try {
    const s = session('s-2', project)
    let enabled = false
    const capture = new MemoryCapture({
      settings: () => ({ enabled, maxChars: 4_000, maxToolNames: 12 }),
      rootForSession: () => project,
      now: () => NOW,
    })
    const runTurn = (reason) => {
      capture.observe(s, { type: 'turn/start', data: { turn: 2 } })
      capture.observe(s, userEvent('这条只在启用且完成时才应捕获'))
      capture.observe(s, assistantEvent('收到'))
      return capture.observe(s, { type: 'turn/end', data: { turn: 2, reason } })
    }
    assert.equal(runTurn({ kind: 'completed' }), null)
    enabled = true
    assert.equal(runTurn({ kind: 'aborted', reason: { kind: 'user' } }), null)
    const subagent = session('s-sub', project, { origin: 'subagent' })
    capture.observe(subagent, { type: 'turn/start', data: { turn: 1 } })
    capture.observe(subagent, userEvent('子代理的输入'))
    capture.observe(subagent, assistantEvent('子代理的输出'))
    assert.equal(capture.observe(subagent, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } }), null)
    await capture.flush()
    assert.equal(existsSync(capturesFile(project)), false)
    const record = runTurn({ kind: 'completed' })
    await capture.flush()
    assert.ok(record)
    assert.equal(readCaptures(project).records.length, 1)
    assert.equal(appendCapture(project, record), false)
    assert.equal(readCaptures(project).records.length, 1)
    const other = { ...record, id: 'cap:s-2:3', turn: 3 }
    assert.equal(appendCapture(project, other), true)
    assert.equal(readCaptures(project).records.length, 2)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a capture write failure is reported to onError and never escapes observe', async () => {
  const errors = []
  const capture = new MemoryCapture({
    settings: () => ({ enabled: true, maxChars: 4_000, maxToolNames: 12 }),
    rootForSession: () => join(tmpdir(), 'compression-tiers-capture-missing-root-xyz'),
    now: () => NOW,
    onError: (error) => errors.push(error),
  })
  const s = session('s-3', 'C:/unused')
  capture.observe(s, { type: 'turn/start', data: { turn: 1 } })
  capture.observe(s, userEvent('一次无法落盘的捕获'))
  capture.observe(s, assistantEvent('尝试写入'))
  const record = capture.observe(s, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.ok(record)
  await capture.flush()
  assert.equal(capture.pending, 0)
  assert.equal(errors.length, 1)
  assert.match(String(errors[0] && errors[0].message), /does not exist/)
})

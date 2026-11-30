// Import-ready export: the archive must match the chat.deepseek.com v3 export
// that DSH's experimental "DeepSeek 会话导入" plugin validates, and the two-step
// limits must refuse before anything is written.

import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { deflateRawSync } from 'node:zlib'
import zlib from 'node:zlib'
import {
  EXPORT_FORMAT_VERSION,
  EXPORT_LIMITS,
  createZip,
  exportImportBundle,
  readSessionEvents,
  truncateTitle,
} from '../src/export.js'

function crc32(buffer) {
  if (typeof zlib.crc32 === 'function') return zlib.crc32(buffer) >>> 0
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

/** Minimal stored-ZIP reader: local headers until the central directory starts. */
function readZip(buffer) {
  const entries = []
  let pos = 0
  while (pos + 4 <= buffer.length && buffer.readUInt32LE(pos) === 0x04034b50) {
    const method = buffer.readUInt16LE(pos + 8)
    const checksum = buffer.readUInt32LE(pos + 14)
    const size = buffer.readUInt32LE(pos + 18)
    const nameLength = buffer.readUInt16LE(pos + 26)
    const extraLength = buffer.readUInt16LE(pos + 28)
    const name = buffer.subarray(pos + 30, pos + 30 + nameLength).toString('utf8')
    const start = pos + 30 + nameLength + extraLength
    const data = buffer.subarray(start, start + size)
    assert.equal(method, 0, 'entries are stored, not deflated')
    assert.equal(crc32(data), checksum, `CRC mismatch for ${name}`)
    entries.push({ name, data })
    pos = start + size
  }
  assert.equal(buffer.readUInt32LE(pos), 0x02014b50, 'central directory follows the entries')
  return entries
}

function sessionHeader(id, createdAt, cwd = 'D:\\work') {
  return { type: 'session', version: 4, id, createdAt, cwd, isSeeded: false, delegationDepth: 0, agentPreset: 'standard' }
}

function userEvent(time, text) {
  return {
    type: 'user/message',
    seq: 9,
    time,
    data: {
      content: [{ type: 'text', text }],
      source: { kind: 'user', rpcId: 'r1' },
      role: 'user',
      id: 'u1',
    },
  }
}

function assistantEvent(time, steps) {
  return {
    type: 'assistant/message',
    seq: 10,
    time,
    data: {
      turn: 1,
      step: 1,
      message: {
        role: 'assistant',
        content: [
          ...steps.map((text) => ({ type: 'reasoning', text })),
          { type: 'text', text: 'answer' },
          { type: 'tool-call', id: 't1' },
        ],
      },
    },
  }
}

function writeSession(root, project, id, events, { zstd = false } = {}) {
  const dir = join(root, project, id)
  mkdirSync(dir, { recursive: true })
  const lines = events.map((event) => JSON.stringify(event)).join('\n') + '\n'
  if (zstd === false) {
    writeFileSync(join(dir, 'session.v4.jsonl'), lines, 'utf8')
    return
  }
  // DSH appends one independent frame per batch; concatenate two frames so the
  // reader's frame walk is exercised, not just a single-frame decompress.
  const split = lines.indexOf('\n') + 1
  const frames = [
    zlib.zstdCompressSync(Buffer.from(lines.slice(0, split), 'utf8')),
    zlib.zstdCompressSync(Buffer.from(lines.slice(split), 'utf8')),
  ]
  writeFileSync(join(dir, 'session.v4.jsonl.zstd'), Buffer.concat(frames))
}

function makeRoot() {
  return mkdtempSync(join(tmpdir(), 'ct-export-'))
}

test('a session becomes a v3 export document with REQUEST, THINK and RESPONSE', () => {
  const root = makeRoot()
  try {
    const sessions = join(root, 'sessions')
    writeSession(sessions, '--D-work--', 'session-a', [
      sessionHeader('session-a', 1795890000000),
      userEvent(1795890001000, '帮我看下构建'),
      assistantEvent(1795890002000, ['先读配置']),
      { type: 'turn/end', seq: 11, time: 1795890003000, data: { turn: 1, reason: { kind: 'completed' } } },
    ])
    const report = exportImportBundle({ sessionRoot: sessions, outDir: join(root, 'out'), now: new Date(1795890100000) })
    assert.equal(report.sessions, 1)
    assert.match(report.path, /deepseek_data-.*\.zip$/)
    const entries = readZip(readFileSync(report.path))
    const byName = new Map(entries.map((entry) => [entry.name, entry.data.toString('utf8')]))
    assert.deepEqual(Array.from(byName.keys()).sort(), ['chat_session_index.json', 'chat_sessions/session-a.json', 'manifest.json'])
    assert.deepEqual(JSON.parse(byName.get('manifest.json')), { export_format_version: EXPORT_FORMAT_VERSION })
    assert.deepEqual(JSON.parse(byName.get('chat_session_index.json')), [{
      id: 'session-a',
      inserted_at: new Date(1795890000000).toISOString(),
      updated_at: new Date(1795890003000).toISOString(),
    }])
    const file = JSON.parse(byName.get('chat_sessions/session-a.json'))
    assert.equal(file.id, 'session-a')
    assert.equal(file.current_message_id, file.messages[file.messages.length - 1].id)
    assert.deepEqual(file.messages.map((message) => message.role), ['USER', 'ASSISTANT'])
    assert.deepEqual(file.messages[0].fragments, [{ type: 'REQUEST', content: '帮我看下构建' }])
    assert.deepEqual(file.messages[1].fragments, [
      { type: 'THINK', content: '先读配置' },
      { type: 'RESPONSE', content: 'answer' },
    ])
    assert.equal(file.messages[1].status, 'FINISHED')
    for (const message of file.messages) {
      assert.equal(new Date(message.inserted_at).toISOString(), message.inserted_at)
      assert.equal(message.parent_id, message.id === 1 ? null : message.id - 1)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('a failed turn is marked FAILED, so the importer keeps it out of context', () => {
  const root = makeRoot()
  try {
    const sessions = join(root, 'sessions')
    writeSession(sessions, '--D-work--', 'session-b', [
      sessionHeader('session-b', 1795890000000),
      userEvent(1795890001000, '跑一下测试'),
      assistantEvent(1795890002000, ['尝试']),
      { type: 'turn/end', seq: 11, time: 1795890003000, data: { turn: 1, reason: { kind: 'error', error: { message: 'boom' } } } },
    ])
    const report = exportImportBundle({ sessionRoot: sessions, outDir: join(root, 'out') })
    const file = JSON.parse(readZip(readFileSync(report.path)).find((entry) => entry.name === 'chat_sessions/session-b.json').data.toString('utf8'))
    assert.equal(file.messages[1].status, 'FAILED')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('a multi-frame zstd log reads every frame, and a session with no user message is skipped', () => {
  const root = makeRoot()
  try {
    const sessions = join(root, 'sessions')
    writeSession(sessions, '--D-work--', 'session-z', [
      sessionHeader('session-z', 1795890000000),
      userEvent(1795890001000, 'zstd 会话'),
      assistantEvent(1795890002000, []),
      { type: 'turn/end', seq: 11, time: 1795890003000, data: { turn: 1, reason: { kind: 'completed' } } },
    ], { zstd: true })
    writeSession(sessions, '--D-work--', 'session-empty', [sessionHeader('session-empty', 1795890000000)])
    const events = readSessionEvents(join(sessions, '--D-work--', 'session-z', 'session.v4.jsonl.zstd'))
    assert.deepEqual(events.map((event) => event.type), ['session', 'user/message', 'assistant/message', 'turn/end'])
    const report = exportImportBundle({ sessionRoot: sessions, outDir: join(root, 'out') })
    assert.equal(report.sessions, 1)
    assert.deepEqual(report.skipped, ['session-empty'])
    const names = readZip(readFileSync(report.path)).map((entry) => entry.name)
    assert.ok(names.includes('chat_sessions/session-z.json'))
    assert.equal(names.includes('chat_sessions/session-empty.json'), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('an explicit session list narrows the export, and titles are truncated to 80 bytes', () => {
  const root = makeRoot()
  try {
    const sessions = join(root, 'sessions')
    for (const id of ['keep', 'drop']) {
      writeSession(sessions, '--D-work--', id, [
        sessionHeader(id, 1795890000000),
        userEvent(1795890001000, `问 ${id}`),
        assistantEvent(1795890002000, []),
        { type: 'turn/end', seq: 11, time: 1795890003000, data: { turn: 1, reason: { kind: 'completed' } } },
      ])
    }
    // 81 ASCII characters: the 81st byte must be dropped.
    const longTitle = 'a'.repeat(81)
    writeSession(sessions, '--D-work--', 'keep', [
      sessionHeader('keep', 1795890000000),
      { type: 'session/title', seq: 2, time: 1795890000500, data: { title: longTitle } },
      userEvent(1795890001000, '问 keep'),
      assistantEvent(1795890002000, []),
      { type: 'turn/end', seq: 11, time: 1795890003000, data: { turn: 1, reason: { kind: 'completed' } } },
    ])
    const report = exportImportBundle({ sessionRoot: sessions, outDir: join(root, 'out'), sessionIds: ['keep'] })
    assert.equal(report.sessions, 1)
    assert.equal(report.truncatedTitles, 1)
    const entries = readZip(readFileSync(report.path))
    const file = JSON.parse(entries.find((entry) => entry.name === 'chat_sessions/keep.json').data.toString('utf8'))
    assert.equal(Buffer.byteLength(file.title, 'utf8'), 80)
    assert.equal(file.title, 'a'.repeat(80))
    // A multibyte title is cut on a character boundary, never mid-character.
    const cjk = truncateTitle('汉'.repeat(41))
    assert.equal(cjk.truncated, true)
    assert.equal(cjk.title, '汉'.repeat(26))
    assert.equal(truncateTitle('短标题').truncated, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the export refuses unknown roots and every limit before writing', () => {
  const root = makeRoot()
  try {
    assert.throws(() => exportImportBundle({ sessionRoot: '', outDir: root }), /session root is unknown/)
    const sessions = join(root, 'sessions')
    for (const id of ['one', 'two']) {
      writeSession(sessions, '--D-work--', id, [
        sessionHeader(id, 1795890000000),
        userEvent(1795890001000, `问 ${id}`),
        assistantEvent(1795890002000, []),
        { type: 'turn/end', seq: 11, time: 1795890003000, data: { turn: 1, reason: { kind: 'completed' } } },
      ])
    }
    assert.throws(
      () => exportImportBundle({ sessionRoot: sessions, outDir: join(root, 'out'), limits: { ...EXPORT_LIMITS, maxSessions: 1 } }),
      /session limit/,
    )
    assert.throws(
      () => exportImportBundle({ sessionRoot: sessions, outDir: join(root, 'out'), limits: { ...EXPORT_LIMITS, maxEntryBytes: 10 } }),
      /exceeds/,
    )
    // The oversized run must not leave an archive behind.
    assert.equal(existsSync(join(root, 'out')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the ZIP writer stores entries with a valid central directory', () => {
  const zip = createZip([
    { name: 'a.json', data: '{"a":1}' },
    { name: 'dir/b.json', data: deflateRawSync(Buffer.from('x')) },
  ], new Date(0))
  const entries = readZip(zip)
  assert.deepEqual(entries.map((entry) => entry.name), ['a.json', 'dir/b.json'])
  assert.equal(entries[0].data.toString('utf8'), '{"a":1}')
})

test('the SQLite database marker refuses the import bundle before writing', () => {
  const root = mkdtempSync(join(tmpdir(), 'ct-export-sqlite-'))
  try {
    mkdirSync(join(root, '.segments'), { recursive: true })
    writeFileSync(join(root, '.segments', 'sessions.sqlite'), 'sqlite')
    const outDir = join(root, 'import')
    assert.throws(
      () => exportImportBundle({ sessionRoot: root, outDir }),
      /SQLite session store cannot be exported/,
    )
    assert.equal(existsSync(outDir), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

/**
 * Import-ready export: turn DSH sessions into the archive the experimental
 * "DeepSeek 会话导入" plugin (`@deepseek-ai/dsh-deepseek-chat-import`) accepts.
 *
 * That importer only reads the chat.deepseek.com export layout
 * (`export_format_version: 3`): `manifest.json`, `chat_session_index.json` and
 * `chat_sessions/<id>.json`. This module is deliberately a *portable copy*,
 * never a restore path: the directory snapshot in `backup.js` keeps sessions
 * lossless, while this file maps conversation text, reasoning and turn outcomes
 * into the export shape, dropping everything the format cannot carry
 * (workspace binding, cwd, model choice, tool calls, compaction, attachments).
 *
 * No third-party dependencies: the archive is written as a stored (uncompressed)
 * ZIP, which the importer accepts and which keeps the writer small.
 */

import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'
import { sqliteStorageAt } from './session-storage.js'

/** The only export format version the importer reads. */
export const EXPORT_FORMAT_VERSION = 3
/** Directory inside the backup root that holds generated archives. */
export const EXPORT_SUBDIR = 'import'
/** Archive file name prefix, matching the exporter's own naming. */
export const EXPORT_PREFIX = 'deepseek_data-'

/** Limits the importer enforces; checked before a single byte is written. */
export const EXPORT_LIMITS = {
  maxSessions: 1000,
  maxZipBytes: 512 * 1024 * 1024,
  maxEntryBytes: 256 * 1024 * 1024,
  maxTitleBytes: 80,
}

const ZSTD_MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const LOG_NAMES = ['session.v4.jsonl', 'session.v4.jsonl.zstd']

/** One RFC 3339 UTC timestamp; the importer parses these with Date.parse. */
export function exportTime(value) {
  const time = Number.isFinite(value) ? value : Date.parse(value)
  if (!Number.isFinite(time) || time < 0) return undefined
  return new Date(time).toISOString()
}

/** Trim a title to the importer's byte budget without splitting a character. */
export function truncateTitle(value, maxBytes = EXPORT_LIMITS.maxTitleBytes) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return { title: text, truncated: false }
  let out = ''
  for (const char of text) {
    if (Buffer.byteLength(out + char, 'utf8') > maxBytes) break
    out += char
  }
  return { title: out, truncated: true }
}

/**
 * Parse a session log. DSH appends one independent zstd frame per batch, and
 * Node's zstd API stops at the first frame, so the frames are walked by their
 * magic and each one is decompressed on its own. A `.jsonl` log is read whole.
 * A torn tail is ignored: the export must never fail on the last batch.
 */
export function readSessionEvents(file) {
  const raw = readFileSync(file)
  const text = file.endsWith('.zstd') || raw.subarray(0, 4).equals(ZSTD_MAGIC)
    ? decompressFrames(raw)
    : raw.toString('utf8')
  const events = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      events.push(JSON.parse(trimmed))
    } catch {
      // A torn tail (crash mid-append) is not a reason to drop the session.
    }
  }
  return events
}

function decompressFrames(raw) {
  const parts = []
  let pos = 0
  while (pos >= 0 && pos < raw.length) {
    if (!raw.subarray(pos, pos + 4).equals(ZSTD_MAGIC)) {
      pos = raw.indexOf(ZSTD_MAGIC, pos + 1)
      continue
    }
    let chunk = null
    try {
      chunk = zstdDecompressSync(raw.subarray(pos)).toString('utf8')
    } catch {
      chunk = null
    }
    if (chunk === null || !chunk.trimStart().startsWith('{')) {
      pos = raw.indexOf(ZSTD_MAGIC, pos + 1)
      continue
    }
    parts.push(chunk)
    pos = raw.indexOf(ZSTD_MAGIC, pos + 4)
  }
  return parts.join('')
}

/** The log file and session header of one session directory, if it has both. */
export function readSessionSource(dir) {
  for (const name of LOG_NAMES) {
    const file = join(dir, name)
    try {
      if (!statSync(file).isFile()) continue
    } catch {
      continue
    }
    let events
    try {
      events = readSessionEvents(file)
    } catch {
      return undefined
    }
    const header = events.find((event) => event && event.type === 'session')
    if (!header || typeof header.id !== 'string') return undefined
    return { file, header, events }
  }
  return undefined
}

/** Every session directory under a sessions root: `<project>/<session-id>/`. */
export function scanSessionDirs(sessionsRoot) {
  const out = []
  for (const project of readdirSync(sessionsRoot, { withFileTypes: true })) {
    if (!project.isDirectory()) continue
    const projectDir = join(sessionsRoot, project.name)
    for (const entry of readdirSync(projectDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      out.push({ projectDir: project.name, id: entry.name, dir: join(projectDir, entry.name) })
    }
  }
  return out
}

function textOf(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block && block.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') parts.push(block.text)
  }
  return parts.join('\n\n')
}

function reasoningOf(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block && block.type === 'reasoning' && typeof block.text === 'string' && block.text.trim() !== '') parts.push(block.text)
  }
  return parts.join('\n\n')
}

const UNFINISHED = new Set(['error', 'blocked'])
const CANCELLED = new Set(['aborted', 'interrupted'])

/**
 * Convert one parsed session into the export document.
 * @param source - `{ id, header, events }`
 * @param title - the title the panel/cache already knows, if any
 * @returns `{ file, index, bytes, title }`, or undefined when nothing is exportable
 */
export function sessionToExport(source, title = '') {
  const { header, events } = source
  const createdAt = Number.isFinite(header.createdAt) ? header.createdAt : firstTime(events)
  let updatedAt = createdAt
  let firstUserText = ''
  let eventTitle = ''

  const messages = []
  let nextId = 1
  let previousId = null
  let pending = null

  const push = (role, time, status, fragments) => {
    const message = {
      id: nextId++,
      parent_id: previousId,
      role,
      status,
      inserted_at: exportTime(time) || exportTime(createdAt),
      fragments,
    }
    previousId = message.id
    messages.push(message)
    return message
  }

  const flush = (kind) => {
    if (pending === null) return
    const fragments = []
    if (pending.reasoning !== '') fragments.push({ type: 'THINK', content: pending.reasoning })
    if (pending.text !== '') fragments.push({ type: 'RESPONSE', content: pending.text })
    const failed = UNFINISHED.has(kind) || (CANCELLED.has(kind) && pending.text === '')
    push('ASSISTANT', pending.time, failed ? 'FAILED' : 'FINISHED', fragments)
    pending = null
  }

  for (const event of events) {
    if (!event || typeof event !== 'object') continue
    if (typeof event.time === 'number' && event.time > updatedAt) updatedAt = event.time
    if (event.type === 'session/title' && event.data && typeof event.data.title === 'string' && event.data.title.trim() !== '') {
      eventTitle = event.data.title
      continue
    }
    if (event.type === 'user/message') {
      const data = event.data || {}
      const kind = data.source && data.source.kind
      if (kind !== 'user') continue
      const text = textOf(data.content)
      if (text === '') continue
      flush('')
      if (firstUserText === '') firstUserText = text
      push('USER', event.time, 'FINISHED', [{ type: 'REQUEST', content: text }])
      continue
    }
    if (event.type === 'assistant/message') {
      const data = event.data || {}
      const content = data.message && data.message.content
      const text = textOf(content)
      const reasoning = reasoningOf(content)
      if (text === '' && reasoning === '') continue
      if (pending === null) pending = { text: '', reasoning: '', time: event.time }
      if (reasoning !== '') pending.reasoning = pending.reasoning === '' ? reasoning : `${pending.reasoning}\n\n${reasoning}`
      if (text !== '') pending.text = pending.text === '' ? text : `${pending.text}\n\n${text}`
      pending.time = event.time
      continue
    }
    if (event.type === 'turn/end') {
      const reason = event.data && event.data.reason && event.data.reason.kind
      flush(typeof reason === 'string' ? reason : '')
    }
  }
  flush('')

  if (!messages.some((message) => message.role === 'USER')) return undefined

  const truncated = truncateTitle(eventTitle !== '' ? eventTitle : (title !== '' ? title : firstUserText))
  const file = {
    id: header.id,
    title: truncated.title === '' ? null : truncated.title,
    current_message_id: messages[messages.length - 1].id,
    inserted_at: exportTime(createdAt),
    messages,
  }
  return {
    file,
    index: { id: header.id, inserted_at: exportTime(createdAt), updated_at: exportTime(updatedAt) },
    bytes: Buffer.byteLength(JSON.stringify(file), 'utf8'),
    titleTruncated: truncated.truncated,
  }
}

function firstTime(events) {
  for (const event of events) {
    if (event && typeof event.time === 'number' && event.time >= 0) return event.time
  }
  return 0
}

// ── ZIP (stored entries) ────────────────────────────────────────────────────

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    table[index] = value >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (let index = 0; index < buffer.length; index += 1) crc = CRC_TABLE[(crc ^ buffer[index]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function dosTime(date) {
  const time = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((date.getSeconds() / 2) & 0x1f)
  const day = (((date.getFullYear() - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f)
  return { time: time & 0xffff, date: day & 0xffff }
}

/**
 * Build a ZIP archive with stored (uncompressed) entries.
 * @param entries - `[{ name, data }]`, names use forward slashes
 * @param modified - archive timestamp used for every entry
 * @returns the archive bytes
 */
export function createZip(entries, modified = new Date()) {
  const local = []
  const central = []
  let offset = 0
  const stamp = dosTime(modified)
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(String(entry.data), 'utf8')
    const checksum = crc32(data)
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50, 0)
    header.writeUInt16LE(20, 4)
    header.writeUInt16LE(0x0800, 6)
    header.writeUInt16LE(0, 8)
    header.writeUInt16LE(stamp.time, 10)
    header.writeUInt16LE(stamp.date, 12)
    header.writeUInt32LE(checksum, 14)
    header.writeUInt32LE(data.length, 18)
    header.writeUInt32LE(data.length, 22)
    header.writeUInt16LE(name.length, 26)
    header.writeUInt16LE(0, 28)
    local.push(header, name, data)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50, 0)
    record.writeUInt16LE(20, 4)
    record.writeUInt16LE(20, 6)
    record.writeUInt16LE(0x0800, 8)
    record.writeUInt16LE(0, 10)
    record.writeUInt16LE(stamp.time, 12)
    record.writeUInt16LE(stamp.date, 14)
    record.writeUInt32LE(checksum, 16)
    record.writeUInt32LE(data.length, 20)
    record.writeUInt32LE(data.length, 24)
    record.writeUInt16LE(name.length, 28)
    record.writeUInt16LE(0, 30)
    record.writeUInt16LE(0, 32)
    record.writeUInt16LE(0, 34)
    record.writeUInt16LE(0, 36)
    record.writeUInt32LE(0, 38)
    record.writeUInt32LE(offset, 42)
    central.push(record, name)
    offset += header.length + name.length + data.length
  }
  const centralBuffer = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(0, 4)
  end.writeUInt16LE(0, 6)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralBuffer.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(0, 20)
  return Buffer.concat([...local, centralBuffer, end])
}

// ── Export run ──────────────────────────────────────────────────────────────

/**
 * Export sessions into one import-ready archive.
 * @param options.sessionRoot - resolved sessions root (refused when unknown)
 * @param options.outDir - directory the archive is written to
 * @param options.sessionIds - optional subset; unknown ids count as skipped
 * @param options.titles - optional `id → title` map
 * @param options.now - timestamp for the file name and ZIP
 * @param options.limits - limit overrides (tests)
 * @returns `{ path, sessions, skipped, bytes }`
 * @throws when the root is unknown or a limit is exceeded
 */
export function exportImportBundle({ sessionRoot, outDir, sessionIds, titles, now = new Date(), limits = EXPORT_LIMITS }) {
  if (typeof sessionRoot !== 'string' || sessionRoot === '') throw new Error('the session root is unknown')
  // The opt-in SQLite provider keeps sessions inside one database, so a
  // directory scan would report a successful archive with zero sessions.
  if (sqliteStorageAt(sessionRoot)) throw new Error('the SQLite session store cannot be exported as an import bundle; switch to the JSONL provider first')
  const wanted = Array.isArray(sessionIds) && sessionIds.length > 0 ? new Set(sessionIds) : null
  const dirs = scanSessionDirs(sessionRoot)
  const docs = []
  const skipped = []
  let truncatedTitles = 0
  for (const entry of dirs) {
    if (wanted !== null && !wanted.has(entry.id)) continue
    const source = readSessionSource(entry.dir)
    if (source === undefined) {
      skipped.push(entry.id)
      continue
    }
    const title = titles && typeof titles[entry.id] === 'string' ? titles[entry.id] : ''
    const doc = sessionToExport({ id: entry.id, header: source.header, events: source.events }, title)
    if (doc === undefined) {
      skipped.push(entry.id)
      continue
    }
    if (doc.bytes > limits.maxEntryBytes) throw new Error(`session ${entry.id} exceeds ${limits.maxEntryBytes} bytes`)
    if (doc.titleTruncated) truncatedTitles += 1
    docs.push(doc)
  }
  if (docs.length > limits.maxSessions) throw new Error(`${docs.length} sessions exceed the ${limits.maxSessions}-session limit`)

  const archive = {
    name: `${EXPORT_PREFIX}${now.toISOString().replace(/[:.]/g, '-')}.zip`,
    entries: [
      { name: 'manifest.json', data: JSON.stringify({ export_format_version: EXPORT_FORMAT_VERSION }) },
      { name: 'chat_session_index.json', data: JSON.stringify(docs.map((doc) => doc.index)) },
      ...docs.map((doc) => ({ name: `chat_sessions/${doc.index.id}.json`, data: JSON.stringify(doc.file) })),
    ],
  }
  const zip = createZip(archive.entries, now)
  if (zip.length > limits.maxZipBytes) throw new Error(`archive exceeds ${limits.maxZipBytes} bytes`)

  mkdirSync(outDir, { recursive: true })
  const path = join(outDir, archive.name)
  const staging = `${path}.partial`
  try {
    writeFileSync(staging, zip)
    renameSync(staging, path)
  } catch (error) {
    try {
      rmSync(staging, { force: true })
    } catch {
      // The next run overwrites the staging file.
    }
    throw error
  }
  return { path, sessions: docs.length, skipped, bytes: zip.length, truncatedTitles }
}

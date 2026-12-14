/**
 * Opt-in, background capture of completed turns.
 *
 * Captured text is raw evidence, not a memory entry: it lives in
 * `memory/captures.jsonl` (append-only), never enters the index or search by
 * itself, and is never promoted to a rule or decision automatically. Capture is
 * off by default and can be disabled per profile through `settings.json`.
 */

import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { memoryDir, memoryRoot } from './memory.js'
import { isDirectUserMessage, messageTextOf } from './memory-recall.js'

export const CAPTURES_FILE = 'captures.jsonl'
export const MAX_CAPTURE_BYTES = 24_000

export const MEMORY_CAPTURE_DEFAULTS = Object.freeze({
  enabled: false,
  maxChars: 4_000,
  maxToolNames: 12,
})

export const MEMORY_CAPTURE_LIMITS = Object.freeze({
  minChars: 256,
  maxChars: 12_000,
  minToolNames: 0,
  maxToolNames: 24,
})

function clampInt(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

export function defaultCaptureSettings() {
  return { ...MEMORY_CAPTURE_DEFAULTS }
}

export function normalizeCaptureSettings(value) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  const defaults = MEMORY_CAPTURE_DEFAULTS
  const limits = MEMORY_CAPTURE_LIMITS
  return {
    enabled: raw.enabled === true,
    maxChars: clampInt(raw.maxChars, limits.minChars, limits.maxChars, defaults.maxChars),
    maxToolNames: clampInt(raw.maxToolNames, limits.minToolNames, limits.maxToolNames, defaults.maxToolNames),
  }
}

function clipText(text, maxChars) {
  const value = String(text || '').trim()
  if (value.length <= maxChars) return value
  return `${value.slice(0, Math.max(0, maxChars - 1))}…`
}

function splitBudget(left, right, total) {
  let a = String(left || '')
  let b = String(right || '')
  if (a.length + b.length <= total) return [a, b]
  // Keep the user's request and the final answer in proportion, never silently
  // dropping one when both are present.
  const half = Math.floor(total / 2)
  if (!b) return [clipText(a, total), '']
  if (!a) return ['', clipText(b, total)]
  a = clipText(a, half)
  b = clipText(b, total - a.length)
  if (a.length + b.length > total) a = clipText(a, total - b.length)
  return [a, b]
}

/**
 * Build one capture record from the accumulated turn state. Returns null when
 * the turn has no model-visible text worth retaining.
 */
export function captureRecordFromTurn(sessionId, root, state, options = {}) {
  const settings = normalizeCaptureSettings(options.settings)
  const now = options.now instanceof Date ? options.now : new Date()
  const userText = (Array.isArray(state && state.user) ? state.user : []).join('\n').trim()
  const assistantText = String((state && state.assistant) || '').trim()
  if (!userText && !assistantText) return null
  const [user, assistant] = splitBudget(userText, assistantText, settings.maxChars)
  const tools = Array.isArray(state && state.tools)
    ? state.tools.filter((name) => typeof name === 'string' && name).slice(0, settings.maxToolNames)
    : []
  return {
    type: 'capture',
    v: 1,
    id: `cap:${sessionId}:${state && state.turn !== undefined ? state.turn : 0}`,
    at: now.toISOString(),
    session: String(sessionId || ''),
    turn: Number.isFinite(Number(state && state.turn)) ? Number(state.turn) : 0,
    cwd: String(root || ''),
    user,
    assistant,
    tools,
  }
}

export function capturesFile(root) {
  return join(memoryDir(root), CAPTURES_FILE)
}

/** Parse the append-only capture log; a corrupt line is counted, never fatal. */
export function readCaptures(root) {
  const file = capturesFile(root)
  let text = ''
  try {
    text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  } catch {
    return { path: file, records: [], badLines: 0 }
  }
  const records = []
  let badLines = 0
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const record = JSON.parse(trimmed)
      if (!record || typeof record !== 'object' || record.type !== 'capture') {
        badLines += 1
        continue
      }
      records.push(record)
    } catch {
      badLines += 1
    }
  }
  return { path: file, records, badLines }
}

/** Append one capture record; duplicate session+turn ids are ignored. */
export function appendCapture(root, record, options = {}) {
  const projectRoot = memoryRoot(root)
  const body = JSON.stringify(record)
  if (!record || record.type !== 'capture' || typeof record.id !== 'string' || !record.id) {
    throw new Error('a capture record needs a type and id')
  }
  if (Buffer.byteLength(body) > MAX_CAPTURE_BYTES) throw new Error(`capture record is larger than ${MAX_CAPTURE_BYTES} bytes`)
  if (readCaptures(projectRoot).records.some((existing) => existing.id === record.id)) return false
  mkdirSync(memoryDir(projectRoot), { recursive: true })
  appendFileSync(capturesFile(projectRoot), `${body}\n`, 'utf8')
  if (options.onAppend) options.onAppend(record)
  return true
}

/**
 * Per-session turn buffer + a serial background queue. `observe()` never
 * writes; the append runs on a later tick, so a slow disk cannot delay the
 * completed turn or the next model request.
 */
export class MemoryCapture {
  constructor(options = {}) {
    this.settingsOf = typeof options.settings === 'function' ? options.settings : () => options.settings
    this.rootForSession = typeof options.rootForSession === 'function' ? options.rootForSession : () => ''
    this.now = typeof options.now === 'function' ? options.now : () => new Date()
    this.schedule = typeof options.schedule === 'function' ? options.schedule : (fn) => setImmediate(fn)
    this.onError = typeof options.onError === 'function' ? options.onError : () => {}
    this.onAppend = typeof options.onAppend === 'function' ? options.onAppend : null
    this.buffers = new Map()
    this.chain = Promise.resolve()
    this.pending = 0
  }

  observe(session, event) {
    const sessionId = session && session.header ? session.header.id : ''
    if (!sessionId || !event || typeof event.type !== 'string') return null
    if (session.header.origin) return null
    if (event.type === 'turn/start') {
      this.buffers.set(sessionId, { turn: event.data && event.data.turn, user: [], assistant: '', tools: [], userChars: 0, assistantChars: 0 })
      return null
    }
    if (event.type === 'turn/end') {
      const state = this.buffers.get(sessionId)
      this.buffers.delete(sessionId)
      if (!state || !event.data || state.turn !== event.data.turn) return null
      const reason = event.data.reason
      if (!reason || reason.kind !== 'completed') return null
      const settings = normalizeCaptureSettings(typeof this.settingsOf === 'function' ? this.settingsOf() : null)
      if (settings.enabled !== true) return null
      let root = ''
      try {
        root = this.rootForSession(session)
      } catch (error) {
        this.onError(error)
        return null
      }
      if (!root) return null
      const record = captureRecordFromTurn(sessionId, root, state, { now: this.now(), settings })
      if (!record) return null
      this.enqueue(() => {
        const appended = appendCapture(root, record, this.onAppend ? { onAppend: this.onAppend } : {})
        return appended
      })
      return record
    }
    const state = this.buffers.get(sessionId)
    if (!state) return null
    if (event.type === 'user/message') {
      if (!isDirectUserMessage(event.data)) return null
      const text = messageTextOf(event.data)
      if (text && state.userChars < 20_000) {
        state.user.push(text)
        state.userChars += text.length
      }
      return null
    }
    if (event.type === 'assistant/message') {
      const text = messageTextOf(event.data && event.data.message)
      if (text) {
        state.assistant = text
        state.assistantChars = text.length
      }
      return null
    }
    if (event.type === 'tool/call') {
      const name = event.data && event.data.name
      if (typeof name === 'string' && name && !state.tools.includes(name) && state.tools.length < 24) state.tools.push(name)
      return null
    }
    return null
  }

  enqueue(task) {
    this.pending += 1
    const run = () => new Promise((resolve) => {
      let scheduled = false
      const execute = () => {
        if (scheduled) return
        scheduled = true
        try {
          const value = task()
          resolve(value)
        } catch (error) {
          this.onError(error)
          resolve(false)
        } finally {
          this.pending -= 1
        }
      }
      try {
        this.schedule(execute)
      } catch (error) {
        this.onError(error)
        this.pending -= 1
        resolve(false)
      }
    })
    this.chain = this.chain.then(run, run)
    return this.chain
  }

  async flush() {
    await this.chain
    return this.pending
  }
}

/**
 * One control lease for the two live surfaces (web testing and computer use).
 *
 * The lease is deliberately small and host-free: the tools call `assert()`
 * before every input step, the panel calls `stop()` when a human takes over,
 * and the global hotkey helper writes the same stop file the lease checks.
 *
 * State lives in memory; the audit trail is append-only JSONL on disk so a
 * crash cannot hide what was already done.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const CONTROL_SCOPES = ['web', 'desktop']
export const DEFAULT_STOP_HOTKEY = 'Ctrl+Shift+E'
export const MAX_AUDIT_ENTRIES = 500
const MAX_AUDIT_FILE_LINES = MAX_AUDIT_ENTRIES * 2
const STOP_FILE = 'stop'

function nowMs(now) {
  return typeof now === 'function' ? now() : Date.now()
}

function leaseError(code, message, detail) {
  const error = new Error(message)
  error.code = code
  if (detail) error.detail = detail
  return error
}

/** A hotkey is `Esc` or `Ctrl+Alt+Q`; keep the parser and normalizer in one place. */
export function normalizeHotkey(value, fallback = DEFAULT_STOP_HOTKEY) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text || text.length > 40) return fallback
  const parts = text.split('+').map((part) => part.trim()).filter(Boolean)
  if (parts.length === 0 || parts.length > 4) return fallback
  const modifiers = new Set(['ctrl', 'control', 'alt', 'shift', 'win', 'meta'])
  const key = parts[parts.length - 1]
  const mods = parts.slice(0, -1)
  if (!mods.every((part) => modifiers.has(part.toLowerCase()))) return fallback
  if (new Set(mods.map((part) => part.toLowerCase().replace(/^control$/, 'ctrl'))).size !== mods.length) return fallback
  const named = /^(esc|escape|tab|enter|return|space|backspace|delete|insert|home|end|pageup|pagedown|up|down|left|right|arrowup|arrowdown|arrowleft|arrowright|f([1-9]|1[0-9]|2[0-4]))$/i
  if (!/^[A-Za-z0-9]$/.test(key) && !named.test(key)) return fallback
  const canonical = mods.map((part) => {
    const lower = part.toLowerCase()
    if (lower === 'control') return 'Ctrl'
    if (lower === 'win' || lower === 'meta') return 'Win'
    return lower.charAt(0).toUpperCase() + lower.slice(1)
  })
  canonical.push(key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1))
  return canonical.join('+')
}

/** Trim and validate one bound: undefined / non-number falls back. */
export function normalizeLeaseMinutes(value, fallback = 10) {
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1 || number > 60) return fallback
  return number
}

/**
 * @param {object} options
 * @param {string} options.dir plugin state directory (`<home>/compression-tiers`)
 * @param {() => number} [options.now]
 * @param {(stage: string, detail?: unknown) => void} [options.trace]
 */
export function createControl(options = {}) {
  const dir = typeof options.dir === 'string' && options.dir ? options.dir : ''
  const root = join(dir, 'control')
  const auditPath = join(root, 'audit.jsonl')
  const stopPath = join(root, STOP_FILE)
  const now = options.now
  const trace = typeof options.trace === 'function' ? options.trace : () => {}
  const state = {
    lease: null,
    stopped: false,
    stoppedAt: 0,
    reason: '',
    lastAudit: null,
  }

  // The hotkey helper writes the stop file from another process; its parent
  // must exist before the first action, not only after the first audit write.
  mkdirSync(root, { recursive: true })

  function ensureDir() {
    mkdirSync(root, { recursive: true })
  }

  function readStopFile() {
    if (!existsSync(stopPath)) return null
    try {
      const text = readFileSync(stopPath, 'utf8').trim()
      return text ? JSON.parse(text) : { at: 0, reason: 'stop' }
    } catch {
      return { at: 0, reason: 'stop' }
    }
  }

  function writeStopFile(reason) {
    ensureDir()
    const payload = `${JSON.stringify({ at: nowMs(now), reason: String(reason || 'stop') })}\n`
    try {
      writeFileSync(stopPath, payload, 'utf8')
    } catch (error) {
      trace('control:stop-file-failed', error instanceof Error ? error.message : String(error))
    }
  }

  function clearStopFile() {
    try {
      rmSync(stopPath, { force: true })
    } catch {
      // The file may never have existed.
    }
  }

  function applyStopFile() {
    const file = readStopFile()
    if (!file) return false
    // A stop file written before the current lease began is stale (the user
    // pressed stop for an earlier run); ignore it instead of blocking forever.
    if (state.lease && Number(file.at) && Number(file.at) < state.lease.startedAt) {
      clearStopFile()
      return false
    }
    state.stopped = true
    state.stoppedAt = Number(file.at) || nowMs(now)
    state.reason = String(file.reason || 'stop')
    state.lease = null
    return true
  }

  function leaseRemaining() {
    if (!state.lease) return 0
    return Math.max(0, state.lease.expiresAt - nowMs(now))
  }

  function expireIfNeeded() {
    if (state.lease && leaseRemaining() <= 0) {
      state.lease = null
    }
  }

  function acquire(scope, sessionId, options = {}) {
    if (!CONTROL_SCOPES.includes(scope)) throw leaseError('bad-scope', `unknown control scope: ${scope}`)
    if (!sessionId) throw leaseError('no-session', 'control requires a session id')
    applyStopFile()
    if (state.stopped) {
      throw leaseError('stopped', 'a human stopped control; resume it from the panel before acting again', {
        stoppedAt: state.stoppedAt,
        reason: state.reason,
      })
    }
    expireIfNeeded()
    const ttlMs = Math.max(5_000, Math.min(60 * 60_000, Number(options.ttlMs) || 10 * 60_000))
    if (state.lease) {
      if (state.lease.sessionId !== sessionId || state.lease.scope !== scope) {
        throw leaseError('busy', `another session holds the ${state.lease.scope} control lease`, {
          scope: state.lease.scope,
          sessionId: state.lease.sessionId,
          expiresAt: state.lease.expiresAt,
        })
      }
      state.lease.expiresAt = nowMs(now) + ttlMs
      return state.lease
    }
    state.lease = {
      scope,
      sessionId,
      startedAt: nowMs(now),
      expiresAt: nowMs(now) + ttlMs,
    }
    clearStopFile()
    trace('control:acquire', `${scope} ${sessionId}`)
    return state.lease
  }

  function assert(scope, sessionId) {
    if (!CONTROL_SCOPES.includes(scope)) throw leaseError('bad-scope', `unknown control scope: ${scope}`)
    applyStopFile()
    if (state.stopped) {
      throw leaseError('stopped', 'a human stopped control; the action was not sent', {
        stoppedAt: state.stoppedAt,
        reason: state.reason,
      })
    }
    if (!state.lease) throw leaseError('no-lease', 'no control lease is active')
    expireIfNeeded()
    if (!state.lease) throw leaseError('expired', 'the control lease expired')
    if (state.lease.scope !== scope || state.lease.sessionId !== sessionId) {
      throw leaseError('busy', `another session holds the ${state.lease.scope} control lease`, {
        scope: state.lease.scope,
        sessionId: state.lease.sessionId,
      })
    }
    return state.lease
  }

  function stop(reason) {
    state.stopped = true
    state.stoppedAt = nowMs(now)
    state.reason = String(reason || 'human takeover')
    state.lease = null
    writeStopFile(state.reason)
    trace('control:stop', state.reason)
    return status()
  }

  function resume() {
    state.stopped = false
    state.stoppedAt = 0
    state.reason = ''
    clearStopFile()
    trace('control:resume')
    return status()
  }

  function release(reason) {
    const previous = state.lease
    state.lease = null
    // A release after an ordinary action must not erase a human stop that
    // arrived while the action was in flight.
    if (!state.stopped) clearStopFile()
    if (previous) trace('control:release', `${previous.scope} ${reason || ''}`)
    return status()
  }

  function status() {
    // The hotkey helper stops control from another process by writing the stop
    // file. Reading the state without consuming that file would keep reporting
    // `active` after a human already pressed the key.
    applyStopFile()
    expireIfNeeded()
    const lease = state.lease
    return {
      active: Boolean(lease),
      scope: lease ? lease.scope : null,
      sessionId: lease ? lease.sessionId : '',
      startedAt: lease ? lease.startedAt : 0,
      expiresAt: lease ? lease.expiresAt : 0,
      remainingMs: lease ? leaseRemaining() : 0,
      stopped: state.stopped,
      stoppedAt: state.stoppedAt,
      reason: state.reason,
      stopFile: existsSync(stopPath),
      audit: readAudit(12),
    }
  }

  function appendAudit(entry) {
    const record = {
      at: nowMs(now),
      scope: entry && entry.scope ? String(entry.scope) : '',
      sessionId: entry && entry.sessionId ? String(entry.sessionId) : '',
      action: entry && entry.action ? String(entry.action) : '',
      target: entry && entry.target ? String(entry.target).slice(0, 300) : '',
      ok: entry ? entry.ok !== false : true,
      detail: entry && entry.detail ? String(entry.detail).slice(0, 500) : '',
    }
    ensureDir()
    try {
      appendFileSync(auditPath, `${JSON.stringify(record)}\n`, 'utf8')
      state.lastAudit = record
      // Keep the file bounded without rewriting on every action: only compact
      // when it has clearly outgrown the cap.
      const lines = readFileSync(auditPath, 'utf8').split(/\r?\n/).filter(Boolean)
      if (lines.length > MAX_AUDIT_FILE_LINES) {
        const kept = lines.slice(-MAX_AUDIT_ENTRIES)
        const tmp = `${auditPath}.${process.pid}.tmp`
        writeFileSync(tmp, `${kept.join('\n')}\n`, 'utf8')
        renameSync(tmp, auditPath)
      }
    } catch (error) {
      trace('control:audit-failed', error instanceof Error ? error.message : String(error))
    }
    return record
  }

  function readAudit(limit = 12) {
    if (!existsSync(auditPath)) return []
    try {
      const lines = readFileSync(auditPath, 'utf8').split(/\r?\n/).filter(Boolean)
      const count = Math.max(0, Math.min(MAX_AUDIT_ENTRIES, Number(limit) || 0))
      return lines.slice(-count).map((line) => {
        try {
          return JSON.parse(line)
        } catch {
          return null
        }
      }).filter(Boolean)
    } catch {
      return []
    }
  }

  function dispose() {
    state.lease = null
    clearStopFile()
  }

  return {
    root,
    auditPath,
    stopPath,
    acquire,
    assert,
    stop,
    resume,
    release,
    status,
    appendAudit,
    readAudit,
    dispose,
  }
}

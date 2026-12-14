import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { randomBytes } from 'node:crypto'

/**
 * API-key metadata and DPAPI ciphertext live in their own file below the DSH
 * home. They are deliberately NOT part of settings.json, the backup sources,
 * the project memory store or any tool-visible output: the panel can list
 * masked metadata only, and decryption happens solely for an outbound request.
 */
export const KEYS_SUBDIR = 'keys'
export const KEYS_FILE = 'keys.json'
export const KEY_STORE_VERSION = 1
export const KEY_ALIAS_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/
export const KEY_LIMITS = {
  entries: 50,
  alias: 32,
  baseUrl: 500,
  model: 120,
  key: 8192,
  fileBytes: 256 * 1024,
}
export const DEFAULT_IMAGE_BASE_URL = 'https://api.openai.com/v1'
export const DEFAULT_IMAGE_MODEL = 'gpt-image-1'

export class KeyStoreError extends Error {
  constructor(message, code = 'key-error', status = 400) {
    super(message)
    this.name = 'KeyStoreError'
    this.code = code
    this.status = status
  }
}

export function keysFile(home) {
  return join(home, 'compression-tiers', KEYS_SUBDIR, KEYS_FILE)
}

export function dpapiAvailable(platform = process.platform) {
  return platform === 'win32'
}

const DPAPI_SCRIPT = [
  "$ErrorActionPreference='Stop'",
  'Add-Type -AssemblyName System.Security',
  "$entropy=[Text.Encoding]::UTF8.GetBytes('dsh-harness-toolbox/keys/v1')",
  '$raw=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim())',
  "if ($env:CT_DPAPI_MODE -eq 'protect') { $out=[Security.Cryptography.ProtectedData]::Protect($raw,$entropy,[Security.Cryptography.DataProtectionScope]::CurrentUser) } else { $out=[Security.Cryptography.ProtectedData]::Unprotect($raw,$entropy,[Security.Cryptography.DataProtectionScope]::CurrentUser) }",
  '[Console]::Out.Write([Convert]::ToBase64String($out))',
].join('; ')

/**
 * Raw DPAPI transform. Node sends the small base64 blob on stdin, never in
 * argv or the environment, so the secret cannot show up in a process listing.
 */
export function dpapiTransform(mode, input, options = {}) {
  const platform = options.platform || process.platform
  if (!dpapiAvailable(platform)) {
    throw new KeyStoreError('Windows DPAPI is unavailable on this platform; API keys cannot be saved or decrypted here', 'dpapi-unavailable', 501)
  }
  if (mode !== 'protect' && mode !== 'unprotect') throw new KeyStoreError('invalid DPAPI mode', 'dpapi-mode', 400)
  if (typeof input !== 'string' || !input) throw new KeyStoreError('missing DPAPI input', 'dpapi-input', 400)
  const run = options.spawnSync || spawnSync
  const result = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', DPAPI_SCRIPT], {
    input,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30000,
    maxBuffer: 1024 * 1024,
    env: { ...process.env, CT_DPAPI_MODE: mode },
  })
  const stdout = String(result && result.stdout || '').trim()
  if (!result || result.error || result.status !== 0 || !stdout) {
    const detail = String(result && result.stderr || result && result.error && result.error.message || '').trim().slice(-240)
    throw new KeyStoreError(`Windows DPAPI ${mode} failed${detail ? ': ' + detail : ''}`, 'dpapi-failed', 500)
  }
  return stdout
}

export function defaultProtectSecret(secret) {
  return dpapiTransform('protect', Buffer.from(secret, 'utf8').toString('base64'))
}

export function defaultUnprotectSecret(cipher) {
  return Buffer.from(dpapiTransform('unprotect', cipher), 'base64').toString('utf8')
}

function emptyState() {
  return { version: KEY_STORE_VERSION, defaultAlias: '', entries: [] }
}

function validEntry(entry) {
  return Boolean(entry && typeof entry === 'object'
    && typeof entry.alias === 'string' && KEY_ALIAS_PATTERN.test(entry.alias)
    && typeof entry.baseUrl === 'string' && entry.baseUrl.length > 0 && entry.baseUrl.length <= KEY_LIMITS.baseUrl
    && typeof entry.model === 'string' && entry.model.length > 0 && entry.model.length <= KEY_LIMITS.model
    && typeof entry.cipher === 'string' && entry.cipher.length > 0
    && typeof entry.hint === 'string' && entry.hint.length <= 8)
}

export function readKeyState(home) {
  const path = keysFile(home)
  if (!existsSync(path)) return emptyState()
  try {
    const raw = readFileSync(path, 'utf8')
    if (Buffer.byteLength(raw) > KEY_LIMITS.fileBytes) return emptyState()
    const parsed = JSON.parse(raw)
    if (!parsed || parsed.version !== KEY_STORE_VERSION || !Array.isArray(parsed.entries)) return emptyState()
    const seen = new Set()
    const entries = []
    for (const item of parsed.entries) {
      if (!validEntry(item) || seen.has(item.alias) || entries.length >= KEY_LIMITS.entries) continue
      seen.add(item.alias)
      entries.push({
        alias: item.alias,
        baseUrl: item.baseUrl,
        model: item.model,
        cipher: item.cipher,
        hint: item.hint,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
      })
    }
    let defaultAlias = typeof parsed.defaultAlias === 'string' && seen.has(parsed.defaultAlias) ? parsed.defaultAlias : ''
    if (!defaultAlias && entries.length > 0) defaultAlias = entries[0].alias
    return { version: KEY_STORE_VERSION, defaultAlias, entries }
  } catch {
    // Defensive default: a corrupt or truncated file must not take the panel or
    // image tool down. It also never leaks a partially parsed ciphertext.
    return emptyState()
  }
}

function writeKeyState(home, state) {
  const path = keysFile(home)
  const text = JSON.stringify({ version: KEY_STORE_VERSION, defaultAlias: state.defaultAlias || '', entries: state.entries }, null, 2) + '\n'
  if (Buffer.byteLength(text) > KEY_LIMITS.fileBytes) throw new KeyStoreError('key store is too large', 'keys-too-large', 413)
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 })
    renameSync(tmp, path)
  } catch (error) {
    try { unlinkSync(tmp) } catch { /* nothing to clean up */ }
    throw error
  }
}

export function maskFromHint(hint) {
  const tail = typeof hint === 'string' ? hint : ''
  return tail ? '••••' + tail : '••••'
}

/** Public metadata only. Neither the secret nor its ciphertext leaves here. */
export function listKeyState(state, options = {}) {
  const entries = (state.entries || []).map((entry) => ({
    alias: entry.alias,
    baseUrl: entry.baseUrl,
    model: entry.model,
    masked: maskFromHint(entry.hint),
    isDefault: entry.alias === state.defaultAlias,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }))
  return {
    ok: true,
    backend: 'windows-dpapi',
    available: dpapiAvailable(options.platform),
    file: options.file || '',
    defaultAlias: state.defaultAlias || '',
    entries,
    limits: KEY_LIMITS,
  }
}

export function listKeys(home, options = {}) {
  return listKeyState(readKeyState(home), { platform: options.platform || process.platform, file: keysFile(home) })
}

function validateAlias(value) {
  const alias = typeof value === 'string' ? value.trim() : ''
  if (!KEY_ALIAS_PATTERN.test(alias)) {
    throw new KeyStoreError('alias must be 1-32 chars of letters, digits, dot, dash or underscore, starting with a letter or digit', 'invalid-alias', 400)
  }
  return alias
}

export function normalizeImageBaseUrl(value, fallback = DEFAULT_IMAGE_BASE_URL) {
  const raw = typeof value === 'string' && value.trim() ? value.trim() : fallback
  if (raw.length > KEY_LIMITS.baseUrl) throw new KeyStoreError('baseUrl is too long', 'invalid-base-url', 400)
  let parsed
  try { parsed = new URL(raw) } catch { throw new KeyStoreError('baseUrl must be a valid http(s) URL', 'invalid-base-url', 400) }
  const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]' || parsed.hostname === '::1'
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && local)) {
    throw new KeyStoreError('baseUrl must use https (http is allowed only for localhost/127.0.0.1)', 'invalid-base-url', 400)
  }
  if (parsed.username || parsed.password) throw new KeyStoreError('baseUrl must not contain credentials', 'invalid-base-url', 400)
  if (parsed.hash) throw new KeyStoreError('baseUrl must not contain a fragment', 'invalid-base-url', 400)
  return parsed.toString().replace(/\/+$/, '')
}

export function normalizeImageModel(value, fallback = DEFAULT_IMAGE_MODEL) {
  const model = typeof value === 'string' && value.trim() ? value.trim() : fallback
  if (model.length > KEY_LIMITS.model || /[\r\n\0]/.test(model)) throw new KeyStoreError('invalid model name', 'invalid-model', 400)
  return model
}

function validateSecret(value) {
  const secret = typeof value === 'string' ? value.trim() : ''
  if (!secret) throw new KeyStoreError('apiKey is required for a new key', 'api-key-required', 400)
  if (secret.length > KEY_LIMITS.key || /[\r\n\0]/.test(secret)) throw new KeyStoreError('invalid API key format', 'invalid-api-key', 400)
  return secret
}

function hintOf(secret) {
  return secret.length >= 8 ? secret.slice(-4) : ''
}

export function saveKey(home, input, deps = {}) {
  const platform = deps.platform || process.platform
  if (!dpapiAvailable(platform)) throw new KeyStoreError('Windows DPAPI is unavailable on this platform; API keys cannot be saved here', 'dpapi-unavailable', 501)
  const protect = deps.protect || defaultProtectSecret
  const now = typeof deps.now === 'function' ? deps.now() : new Date().toISOString()
  const source = input && typeof input === 'object' ? input : {}
  const alias = validateAlias(source.alias)
  const state = readKeyState(home)
  const index = state.entries.findIndex((entry) => entry.alias === alias)
  const existing = index >= 0 ? state.entries[index] : null
  if (!existing && state.entries.length >= KEY_LIMITS.entries) throw new KeyStoreError(`at most ${KEY_LIMITS.entries} keys can be stored`, 'too-many-keys', 409)
  const baseUrl = normalizeImageBaseUrl(source.baseUrl, existing ? existing.baseUrl : DEFAULT_IMAGE_BASE_URL)
  const model = normalizeImageModel(source.model, existing ? existing.model : DEFAULT_IMAGE_MODEL)
  let cipher = existing ? existing.cipher : ''
  let hint = existing ? existing.hint : ''
  let secretChanged = false
  if (typeof source.apiKey === 'string' && source.apiKey.trim() !== '') {
    const secret = validateSecret(source.apiKey)
    // DPAPI only runs for a genuinely new secret; editing labels/model/baseUrl
    // never decrypts or re-encrypts the stored key.
    cipher = protect(secret)
    if (typeof cipher !== 'string' || !cipher) throw new KeyStoreError('DPAPI returned no ciphertext', 'dpapi-failed', 500)
    hint = hintOf(secret)
    secretChanged = true
  } else if (!existing) {
    throw new KeyStoreError('apiKey is required for a new key', 'api-key-required', 400)
  }
  const next = {
    alias,
    baseUrl,
    model,
    cipher,
    hint,
    createdAt: existing && existing.createdAt ? existing.createdAt : now,
    updatedAt: secretChanged || !existing || existing.baseUrl !== baseUrl || existing.model !== model ? now : existing.updatedAt || now,
  }
  if (existing) state.entries[index] = next
  else state.entries.push(next)
  if (!state.defaultAlias || !state.entries.some((entry) => entry.alias === state.defaultAlias)) state.defaultAlias = alias
  writeKeyState(home, state)
  return listKeyState(state, { platform, file: keysFile(home) })
}

export function setDefaultKey(home, aliasValue, options = {}) {
  const alias = validateAlias(aliasValue)
  const state = readKeyState(home)
  if (!state.entries.some((entry) => entry.alias === alias)) throw new KeyStoreError(`unknown key alias: ${alias}`, 'key-not-found', 404)
  state.defaultAlias = alias
  writeKeyState(home, state)
  return listKeyState(state, { platform: options.platform || process.platform, file: keysFile(home) })
}

export function removeKey(home, aliasValue, options = {}) {
  const alias = validateAlias(aliasValue)
  const state = readKeyState(home)
  const before = state.entries.length
  state.entries = state.entries.filter((entry) => entry.alias !== alias)
  if (state.entries.length === before) throw new KeyStoreError(`unknown key alias: ${alias}`, 'key-not-found', 404)
  if (state.defaultAlias === alias) state.defaultAlias = state.entries[0] ? state.entries[0].alias : ''
  writeKeyState(home, state)
  return listKeyState(state, { platform: options.platform || process.platform, file: keysFile(home) })
}

/**
 * Internal-only use by image_generate. The caller never returns this object to
 * the model or panel; it goes straight into the Authorization header.
 */
export function decryptKey(home, aliasValue, deps = {}) {
  const platform = deps.platform || process.platform
  const state = readKeyState(home)
  const alias = typeof aliasValue === 'string' && aliasValue.trim() ? aliasValue.trim() : state.defaultAlias
  if (!alias) throw new KeyStoreError('no API key is configured; open the plugin Key management page and save one first', 'no-key', 400)
  const entry = state.entries.find((item) => item.alias === alias)
  if (!entry) throw new KeyStoreError(`unknown key alias: ${alias}`, 'key-not-found', 404)
  const unprotect = deps.unprotect || defaultUnprotectSecret
  let apiKey
  try {
    apiKey = unprotect(entry.cipher)
  } catch (error) {
    if (error instanceof KeyStoreError) throw error
    throw new KeyStoreError('could not decrypt the stored API key', 'decrypt-failed', 500)
  }
  if (typeof apiKey !== 'string' || !apiKey) throw new KeyStoreError('stored API key is empty', 'decrypt-failed', 500)
  return { alias: entry.alias, baseUrl: entry.baseUrl, model: entry.model, apiKey }
}

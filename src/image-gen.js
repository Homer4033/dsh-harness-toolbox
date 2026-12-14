import { mkdirSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { KeyStoreError, decryptKey, normalizeImageModel } from './keys.js'

export const IMAGE_GENERATE_DEFAULTS = {
  size: '1024x1024',
  timeoutMs: 120000,
  downloadTimeoutMs: 60000,
  maxBytes: 30 * 1024 * 1024,
  maxPromptChars: 4000,
}
export const IMAGE_GENERATE_LIMITS = {
  maxPromptChars: IMAGE_GENERATE_DEFAULTS.maxPromptChars,
  maxBytes: IMAGE_GENERATE_DEFAULTS.maxBytes,
  timeoutMs: 120000,
  downloadTimeoutMs: 60000,
}
export const IMAGE_SIZE_PATTERN = /^(auto|\d{2,5}x\d{2,5})$/

export class ImageGenerateError extends Error {
  constructor(message, code = 'image-error', status = 400) {
    super(message)
    this.name = 'ImageGenerateError'
    this.code = code
    this.status = status
  }
}

function redact(text, secret) {
  let value = String(text || '')
  if (typeof secret === 'string' && secret) value = value.replaceAll(secret, '[redacted]')
  return value
}

function shortError(text, secret) {
  return redact(text, secret).replace(/\s+/g, ' ').trim().slice(0, 500)
}

export function imagesEndpoint(baseUrl) {
  const trimmed = String(baseUrl || '').replace(/\/+$/, '')
  if (/\/images\/generations$/i.test(trimmed)) return trimmed
  return trimmed + '/images/generations'
}

export function defaultImageDir(home) {
  return join(home, 'compression-tiers', 'images')
}

export function normalizeImagePrompt(value) {
  const prompt = typeof value === 'string' ? value.trim() : ''
  if (!prompt) throw new ImageGenerateError('prompt is required', 'invalid-prompt', 400)
  if (prompt.length > IMAGE_GENERATE_DEFAULTS.maxPromptChars) {
    throw new ImageGenerateError(`prompt is too long (max ${IMAGE_GENERATE_DEFAULTS.maxPromptChars} characters)`, 'invalid-prompt', 400)
  }
  return prompt
}

export function normalizeImageSize(value) {
  const size = typeof value === 'string' && value.trim() ? value.trim() : IMAGE_GENERATE_DEFAULTS.size
  if (!IMAGE_SIZE_PATTERN.test(size)) throw new ImageGenerateError('size must look like 1024x1024 or auto', 'invalid-size', 400)
  return size
}

export function detectImageType(data) {
  if (!Buffer.isBuffer(data) && !(data instanceof Uint8Array)) return null
  const b = Buffer.from(data)
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) {
    return { mediaType: 'image/png', ext: 'png' }
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mediaType: 'image/jpeg', ext: 'jpg' }
  if (b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { mediaType: 'image/webp', ext: 'webp' }
  if (b.length >= 6 && (b.toString('ascii', 0, 6) === 'GIF87a' || b.toString('ascii', 0, 6) === 'GIF89a')) return { mediaType: 'image/gif', ext: 'gif' }
  return null
}

function fetchWithTimeout(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs)
  if (timer && typeof timer.unref === 'function') timer.unref()
  return Promise.resolve()
    .then(() => fetchImpl(url, { ...init, signal: controller.signal }))
    .finally(() => clearTimeout(timer))
}

function localOrHttps(url) {
  let parsed
  try { parsed = new URL(url) } catch { return false }
  if (parsed.protocol === 'https:') return true
  const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]' || parsed.hostname === '::1'
  return parsed.protocol === 'http:' && local
}

async function readLimitedResponse(response, secret, tooLargeCode = 'image-too-large') {
  const declared = Number(response.headers && typeof response.headers.get === 'function' ? response.headers.get('content-length') : NaN)
  if (Number.isFinite(declared) && declared > IMAGE_GENERATE_DEFAULTS.maxBytes) {
    throw new ImageGenerateError('image response is too large', tooLargeCode, 413)
  }
  const data = Buffer.from(await response.arrayBuffer())
  if (data.length === 0) throw new ImageGenerateError('image response was empty', 'empty-image', 502)
  if (data.length > IMAGE_GENERATE_DEFAULTS.maxBytes) throw new ImageGenerateError('image response is too large', tooLargeCode, 413)
  return data
}

async function failureFromResponse(response, secret) {
  let message = ''
  try {
    const text = await response.text()
    if (text) {
      try {
        const parsed = JSON.parse(text)
        message = parsed && parsed.error && (typeof parsed.error === 'string' ? parsed.error : parsed.error.message)
          ? String(typeof parsed.error === 'string' ? parsed.error : parsed.error.message)
          : text
      } catch { message = text }
    }
  } catch { /* keep the status-only message */ }
  const status = Number(response.status) || 502
  const code = status === 401 || status === 403 ? 'auth-failed' : status === 429 ? 'rate-limited' : status === 400 ? 'provider-rejected' : 'provider-error'
  const detail = shortError(message, secret)
  return new ImageGenerateError(`image provider returned HTTP ${status}${detail ? ': ' + detail : ''}`, code, status >= 400 && status <= 599 ? status : 502)
}

function saveImageBytes(bytes, media, saveDir) {
  mkdirSync(saveDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const name = `image-${stamp}-${randomBytes(4).toString('hex')}.${media.ext}`
  const path = join(saveDir, name)
  writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 })
  return path
}

/**
 * One OpenAI-compatible images/generations request. The decrypted key is used
 * only for this call's Authorization header; it is never included in the
 * result, an error message, a URL download, or a log line.
 */
export async function generateImage(home, args, deps = {}) {
  const source = args && typeof args === 'object' ? args : {}
  const fetchImpl = deps.fetchImpl || globalThis.fetch
  if (typeof fetchImpl !== 'function') throw new ImageGenerateError('this runtime has no fetch implementation', 'fetch-unavailable', 500)
  const prompt = normalizeImagePrompt(source.prompt)
  const size = normalizeImageSize(source.size)
  let key
  try {
    key = decryptKey(home, source.keyAlias, { unprotect: deps.unprotect, platform: deps.platform || process.platform })
  } catch (error) {
    if (error instanceof KeyStoreError) throw new ImageGenerateError(error.message, error.code, error.status)
    throw error
  }
  let model
  try { model = normalizeImageModel(source.model, key.model) } catch (error) {
    if (error instanceof KeyStoreError) throw new ImageGenerateError(error.message, error.code, error.status)
    throw error
  }
  let saveDir = defaultImageDir(home)
  if (source.saveDir !== undefined && source.saveDir !== null && String(source.saveDir).trim() !== '') {
    const given = String(source.saveDir).trim()
    if (!isAbsolute(given)) throw new ImageGenerateError('saveDir must be an absolute directory path', 'invalid-save-dir', 400)
    saveDir = given
  }
  const endpoint = imagesEndpoint(key.baseUrl)
  const timeoutMs = Number.isFinite(deps.timeoutMs) && deps.timeoutMs > 0 ? Math.min(deps.timeoutMs, IMAGE_GENERATE_LIMITS.timeoutMs) : IMAGE_GENERATE_DEFAULTS.timeoutMs
  let response
  try {
    response = await fetchWithTimeout(fetchImpl, endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key.apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ model, prompt, n: 1, size }),
    }, timeoutMs)
  } catch (error) {
    const name = error && error.name
    if (name === 'AbortError' || name === 'TimeoutError' || (error && error.message === 'timeout')) {
      throw new ImageGenerateError('image provider request timed out', 'timeout', 504)
    }
    throw new ImageGenerateError('image provider request failed: ' + shortError(error && error.message ? error.message : error, key.apiKey), 'network-error', 502)
  }
  if (!response || typeof response.ok !== 'boolean') throw new ImageGenerateError('image provider returned no response', 'invalid-response', 502)
  if (!response.ok) throw await failureFromResponse(response, key.apiKey)
  let payload
  try { payload = await response.json() } catch { throw new ImageGenerateError('image provider returned invalid JSON', 'invalid-response', 502) }
  const item = payload && Array.isArray(payload.data) ? payload.data[0] : null
  if (!item || typeof item !== 'object') throw new ImageGenerateError('image provider returned no image data', 'invalid-response', 502)
  let bytes
  if (typeof item.b64_json === 'string' && item.b64_json.trim()) {
    if (item.b64_json.length > Math.ceil(IMAGE_GENERATE_DEFAULTS.maxBytes * 4 / 3) + 16) {
      throw new ImageGenerateError('image response is too large', 'image-too-large', 413)
    }
    try { bytes = Buffer.from(item.b64_json, 'base64') } catch { bytes = null }
  } else if (typeof item.url === 'string' && item.url.trim()) {
    const imageUrl = item.url.trim()
    if (!localOrHttps(imageUrl)) throw new ImageGenerateError('image provider returned an unsupported image URL', 'invalid-image-url', 502)
    let downloaded
    try {
      // No Authorization header on this second hop: provider CDNs must never
      // receive the API key, even when the provider is configured locally.
      downloaded = await fetchWithTimeout(fetchImpl, imageUrl, { method: 'GET' }, IMAGE_GENERATE_DEFAULTS.downloadTimeoutMs)
    } catch (error) {
      const name = error && error.name
      if (name === 'AbortError' || name === 'TimeoutError' || (error && error.message === 'timeout')) {
        throw new ImageGenerateError('image download timed out', 'timeout', 504)
      }
      throw new ImageGenerateError('image download failed: ' + shortError(error && error.message ? error.message : error, key.apiKey), 'network-error', 502)
    }
    if (!downloaded || !downloaded.ok) throw new ImageGenerateError('image download returned HTTP ' + (downloaded && downloaded.status || 502), 'download-failed', 502)
    bytes = await readLimitedResponse(downloaded, key.apiKey)
  }
  if (!bytes || bytes.length === 0) throw new ImageGenerateError('image provider returned no usable image bytes', 'invalid-image', 502)
  if (bytes.length > IMAGE_GENERATE_DEFAULTS.maxBytes) throw new ImageGenerateError('image response is too large', 'image-too-large', 413)
  const media = detectImageType(bytes)
  if (!media) throw new ImageGenerateError('image provider returned an unsupported image format (PNG, JPEG, WebP or GIF expected)', 'unsupported-image-format', 502)
  let path
  try { path = saveImageBytes(bytes, media, saveDir) } catch (error) {
    throw new ImageGenerateError('could not save the generated image: ' + shortError(error && error.message ? error.message : error, key.apiKey), 'save-failed', 500)
  }
  return {
    ok: true,
    path,
    mediaType: media.mediaType,
    ext: media.ext,
    bytes: bytes.length,
    model,
    size,
    keyAlias: key.alias,
    text: `Generated image saved to ${path} (${size}, ${media.mediaType}, ${bytes.length} bytes) via key "${key.alias}" using model "${model}".`,
  }
}

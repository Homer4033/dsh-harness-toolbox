import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, isAbsolute, join, normalize, resolve } from 'node:path'
import { runCommand } from './gh.js'
import { resolveTool } from './ffmpeg.js'
import { resolveYtdlp, startYtdlpDownload, ytdlpStatus } from './ytdlp.js'

/**
 * The media lane: probe, download, frames, subtitles, audio and local speech
 * transcription for an agent.
 *
 * The design follows the open-source projects this was researched from
 * (claudetube, videoctx, amagi-watch): a video is not sent to a model as a
 * whole. ffmpeg extracts exactly the requested frames, the frames travel back
 * as image attachments, and the text around them carries the timestamps. A
 * subtitle track is cheaper than speech recognition, so `subtitles` comes
 * before `transcribe`. Downloads and large models are explicit actions, never a
 * hidden first-use side effect.
 *
 * State lives below `<DSH home>/compression-tiers/media/<cache-key>/`:
 *
 *   meta.json                 probe summary, download facts, subtitle tracks
 *   source.<ext>              a downloaded online video
 *   frames/                   extracted stills, named by timestamp
 *   subs/                     fetched or extracted subtitle files
 *   audio/                    extracted audio
 *   transcript/               text, SRT and JSON transcripts
 *
 * The cache key of a local file includes its size and mtime, so editing the
 * source invalidates derived artifacts without a watcher. The key of a URL is
 * the normalized URL; a cached download is reused until `refresh` is set.
 */

const CACHE_VERSION = 1
const DEFAULT_MAX_FRAMES = 24
const MAX_FRAMES = 48
const DEFAULT_WIDTH = 1280
const MAX_WIDTH = 1920
const DEFAULT_HEIGHT = 720
const DEFAULT_MAX_MINUTES = 30
const MAX_MAX_MINUTES = 120
const DEFAULT_TRANSCRIBE_MINUTES = 10
const MAX_TRANSCRIBE_MINUTES = 60
const DEFAULT_CHUNK_SECONDS = 100
const MAX_CHUNK_SECONDS = 110
const MAX_TEXT = 20_000
const PROBE_TTL_MS = 60 * 60_000
const DOWNLOAD_TIMEOUT_MS = 15 * 60_000
const PROBE_TIMEOUT_MS = 90_000
const FFMPEG_TIMEOUT_MS = 120_000
const MAX_CACHE_BYTES = 8 * 1024 * 1024 * 1024
const MAX_URL_LENGTH = 2_048

const VIDEO_EXTENSIONS = new Set([
  '.mp4', '.m4v', '.mkv', '.webm', '.avi', '.mov', '.flv', '.wmv', '.ts', '.m2ts',
  '.mpg', '.mpeg', '.3gp', '.ogv', '.gif', '.apng', '.webp',
])
const SUBTITLE_EXTENSIONS = new Set(['.srt', '.vtt', '.ass', '.ssa'])
const DOWNLOAD_ARTIFACT = /\.(part|ytdl|json|srt|vtt|ass|ssa|jpg|jpeg|png|webp|txt)$/i

// ---- small pure helpers ----------------------------------------------------

export function formatBytes(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value < 0) return '0 B'
  if (value < 1024) return `${Math.round(value)} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let size = value / 1024
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit += 1
  }
  return `${size >= 10 ? Math.round(size) : Math.round(size * 10) / 10} ${units[unit]}`
}

/** `3723.4` → `01:02:03.400`; negative or garbage → `00:00:00.000`. */
export function formatTimecode(seconds) {
  const value = Number(seconds)
  if (!Number.isFinite(value) || value < 0) return '00:00:00.000'
  const ms = Math.round(value * 1000)
  const hours = Math.floor(ms / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  const secs = Math.floor((ms % 60_000) / 1000)
  const millis = ms % 1000
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}

/** `3723.4`, `01:02:03.400`, `2:03.4` → seconds; anything else → null. */
export function parseTimecode(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null
  const text = String(value === undefined || value === null ? '' : value).trim()
  if (!text) return null
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const seconds = Number(text)
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : null
  }
  const parts = text.split(':')
  if (parts.length < 2 || parts.length > 3) return null
  const numbers = parts.map((part) => Number(part))
  if (numbers.some((number) => !Number.isFinite(number) || number < 0)) return null
  const seconds = numbers.length === 3
    ? numbers[0] * 3600 + numbers[1] * 60 + numbers[2]
    : numbers[0] * 60 + numbers[1]
  return seconds
}

/** A comma/space separated list of timecodes, in input order, duplicates dropped. */
export function parseTimeList(value) {
  const values = Array.isArray(value) ? value : [value]
  const times = []
  const seen = new Set()
  for (const item of values) {
    const parts = String(item === undefined || item === null ? '' : item).split(/[\s,;]+/).filter(Boolean)
    for (const part of parts) {
      const seconds = parseTimecode(part)
      if (seconds === null) throw new Error(`invalid timecode: ${part}`)
      const rounded = Math.round(seconds * 1000) / 1000
      if (seen.has(rounded)) continue
      seen.add(rounded)
      times.push(rounded)
    }
  }
  return times
}

export function clampNumber(value, fallback, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

export function truncate(text, limit = MAX_TEXT) {
  const value = String(text === undefined || text === null ? '' : text)
  if (value.length <= limit) return value
  return `${value.slice(0, Math.max(0, limit))}\n… (${value.length - limit} more characters)`
}

export function parseFrameRate(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null
  const match = /^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(String(value || ''))
  if (!match) {
    const number = Number(value)
    return Number.isFinite(number) && number > 0 ? number : null
  }
  const numerator = Number(match[1])
  const denominator = Number(match[2])
  return denominator > 0 ? numerator / denominator : null
}

/** `h264 1920x1080 29.97 fps` style summary of one stream. */
export function formatStream(stream) {
  if (!stream) return ''
  if (stream.codecType === 'video') {
    const fps = stream.fps ? ` ${stream.fps} fps` : ''
    const size = stream.width && stream.height ? ` ${stream.width}x${stream.height}` : ''
    return `${stream.codecName || 'video'}${size}${fps}`
  }
  if (stream.codecType === 'audio') {
    const rate = stream.sampleRate ? ` ${stream.sampleRate} Hz` : ''
    const channels = stream.channels ? ` ${stream.channels} ch` : ''
    return `${stream.codecName || 'audio'}${rate}${channels}`
  }
  return `${stream.codecName || stream.codecType || 'stream'}`
}

// ---- frame planning --------------------------------------------------------

/**
 * The exact timestamps one `frames` call asks for. `at` wins over the range
 * parameters; otherwise a `count` of evenly spaced frames or a `fps` walk of
 * `[start, end)` is planned. `maxFrames` truncates a plan instead of failing it,
 * because a bounded result is more useful than an error.
 */
export function planFrameTimes({
  at = undefined,
  start = 0,
  end = undefined,
  fps = undefined,
  count = undefined,
  maxFrames = DEFAULT_MAX_FRAMES,
  duration = 0,
} = {}) {
  const cap = Math.round(clampNumber(maxFrames, DEFAULT_MAX_FRAMES, 1, MAX_FRAMES))
  const total = Number.isFinite(Number(duration)) && Number(duration) > 0 ? Number(duration) : 0
  const warnings = []
  if (at !== undefined && at !== null && at !== '') {
    const requested = parseTimeList(at)
    const times = []
    for (const time of requested) {
      if (total > 0 && time > total) {
        warnings.push(`time ${formatTimecode(time)} is past the end; clamped to ${formatTimecode(total)}`)
        times.push(Math.round(total * 1000) / 1000)
      } else {
        times.push(time)
      }
    }
    times.sort((a, b) => a - b)
    const truncated = times.length > cap
    if (truncated) warnings.push(`${times.length} times requested; kept the first ${cap}`)
    return {
      mode: 'at',
      times: times.slice(0, cap),
      warnings,
      truncated,
      maxFrames: cap,
    }
  }
  let from = clampNumber(start, 0, 0, Math.max(0, total || Number.MAX_SAFE_INTEGER))
  let to = end === undefined || end === null || end === ''
    ? (total || 0)
    : clampNumber(end, total || 0, 0, Math.max(0, total || Number.MAX_SAFE_INTEGER))
  if (total > 0) {
    from = Math.min(from, total)
    to = Math.min(to, total)
  }
  if (!(to > from)) {
    if (to === from) {
      return { mode: count ? 'count' : 'range', times: [Math.round(from * 1000) / 1000], warnings, truncated: false, maxFrames: cap }
    }
    throw new Error('end must be greater than start')
  }
  if (count !== undefined && count !== null && count !== '') {
    const requested = Math.round(clampNumber(count, 1, 1, cap))
    const times = []
    if (requested === 1) {
      times.push(from)
    } else {
      for (let index = 0; index < requested; index += 1) {
        times.push(from + ((to - from) * index) / (requested - 1))
      }
    }
    return {
      mode: 'count',
      times: times.map((time) => Math.round(time * 1000) / 1000),
      warnings,
      truncated: false,
      maxFrames: cap,
    }
  }
  const rate = clampNumber(fps, 1, 0.1, 10)
  const times = []
  for (let index = 0; index < cap; index += 1) {
    const time = from + index / rate
    if (time >= to) break
    times.push(time)
  }
  if (times.length === 0) times.push(from)
  if (times.length === cap && from + cap / rate < to) {
    warnings.push(`stopped at ${cap} frames; call again with start=${formatTimecode(from + cap / rate)} for the rest`)
  }
  return {
    mode: 'range',
    times: times.map((time) => Math.round(time * 1000) / 1000),
    warnings,
    truncated: false,
    maxFrames: cap,
    fps: rate,
  }
}

// ---- ffprobe / yt-dlp summaries -------------------------------------------

export function parseProbe(json) {
  const value = json && typeof json === 'object' ? json : {}
  const format = value.format && typeof value.format === 'object' ? value.format : {}
  const streams = Array.isArray(value.streams) ? value.streams : []
  const rows = streams.map((stream) => ({
    index: Number(stream.index ?? 0),
    codecType: String(stream.codec_type || ''),
    codecName: String(stream.codec_name || ''),
    language: stream.tags && stream.tags.language ? String(stream.tags.language) : '',
    title: stream.tags && stream.tags.title ? String(stream.tags.title) : '',
    width: Number(stream.width) || 0,
    height: Number(stream.height) || 0,
    fps: parseFrameRate(stream.avg_frame_rate) || parseFrameRate(stream.r_frame_rate),
    sampleRate: Number(stream.sample_rate) || 0,
    channels: Number(stream.channels) || 0,
    bitRate: Number(stream.bit_rate) || 0,
    nbFrames: Number(stream.nb_frames) || 0,
    duration: Number(stream.duration) || 0,
  }))
  const video = rows.find((stream) => stream.codecType === 'video') || null
  const audio = rows.find((stream) => stream.codecType === 'audio') || null
  const subtitles = rows
    .filter((stream) => stream.codecType === 'subtitle')
    .map((stream) => ({
      index: stream.index,
      codec: stream.codecName,
      language: stream.language,
      title: stream.title,
    }))
  const rawDuration = Number(format.duration)
  const duration = Number.isFinite(rawDuration) && rawDuration > 0
    ? rawDuration
    : Math.max(0, ...rows.map((stream) => stream.duration))
  const formatName = String(format.format_name || '')
  return {
    duration,
    size: Number(format.size) || 0,
    bitRate: Number(format.bit_rate) || 0,
    formatName,
    video,
    audio,
    subtitles,
    streamCount: rows.length,
    gif: /gif/i.test(formatName) || Boolean(video && video.codecName === 'gif'),
    animatedImage: Boolean(video && /gif|apng|webp/i.test(formatName || video.codecName)),
  }
}

/** One line per stream, used by the text result of `probe` and `frames`. */
export function describeProbe(probe) {
  const lines = []
  const duration = probe && probe.duration ? formatTimecode(probe.duration) : 'unknown'
  const size = probe && probe.size ? ` · ${formatBytes(probe.size)}` : ''
  lines.push(`duration: ${duration}${size}`)
  if (probe && probe.formatName) lines.push(`format: ${probe.formatName}`)
  if (probe && probe.video) lines.push(`video: ${formatStream(probe.video)} (stream ${probe.video.index})`)
  if (probe && probe.audio) lines.push(`audio: ${formatStream(probe.audio)} (stream ${probe.audio.index})`)
  if (probe && probe.subtitles && probe.subtitles.length > 0) {
    lines.push(`subtitles: ${probe.subtitles.map((track) => `${track.language || 'und'} (${track.codec || 'sub'}, stream ${track.index})`).join(', ')}`)
  }
  if (probe && probe.gif) {
    lines.push(`gif: animated${probe.video && probe.video.fps ? ` · ${Math.round(probe.video.fps * 100) / 100} fps` : ''}${probe.video && probe.video.nbFrames ? ` · ${probe.video.nbFrames} frames` : ''}`)
  }
  return lines
}

export function parseYtdlpMetadata(value) {
  const info = value && typeof value === 'object' ? value : {}
  const clean = (text) => String(text === undefined || text === null ? '' : text).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300)
  const tracks = []
  const add = (map, auto) => {
    if (!map || typeof map !== 'object') return
    for (const [language, entries] of Object.entries(map)) {
      const list = Array.isArray(entries) ? entries : []
      const first = list[0] && typeof list[0] === 'object' ? list[0] : {}
      tracks.push({
        language: clean(language),
        name: clean(first.name || language),
        ext: clean(first.ext || 'srt'),
        auto,
      })
    }
  }
  add(info.subtitles, false)
  add(info.automatic_captions, true)
  const duration = Number(info.duration)
  return {
    id: clean(info.id),
    title: clean(info.title || info.fulltitle || info.webpage_url),
    duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
    uploader: clean(info.uploader || info.channel),
    extractor: clean(info.extractor_key || info.extractor),
    webpageUrl: clean(info.webpage_url || ''),
    isLive: info.is_live === true || info.live_status === 'is_live',
    tracks,
    trackCount: tracks.length,
    formatCount: Array.isArray(info.formats) ? info.formats.length : 0,
  }
}

// ---- source classification and cache paths ---------------------------------

export function isPrivateHost(hostname) {
  const host = String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase()
  if (!host) return true
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split('.').map(Number)
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    return false
  }
  if (host === '::1' || host === '::') return true
  if (/^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host)) return true
  return false
}

/**
 * `{kind: 'url'}` for a public http(s) URL, `{kind: 'local'}` for a path below
 * the session directory. Anything else (file, data, ftp, a shell-looking
 * string) is refused before a process sees it.
 */
export function classifySource(raw, cwd = '') {
  const text = String(raw === undefined || raw === null ? '' : raw).trim()
  if (!text) throw new Error('source is required')
  if (text.length > MAX_URL_LENGTH && /^https?:\/\//i.test(text)) throw new Error('source URL is too long')
  if (/^https?:\/\//i.test(text)) {
    let url
    try {
      url = new URL(text)
    } catch {
      throw new Error(`invalid URL: ${text}`)
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('only http(s) URLs are supported')
    if (url.username || url.password) throw new Error('URLs with credentials are not supported')
    if (isPrivateHost(url.hostname)) throw new Error('local and private network URLs are not supported')
    url.hash = ''
    return { kind: 'url', url: url.toString(), display: url.toString() }
  }
  // A Windows drive path (`C:\...`) looks like a URL scheme to the generic
  // check below, so drive and UNC paths are recognized before it.
  const windowsPath = /^[a-zA-Z]:[\\/]/.test(text) || /^\\\\/.test(text)
  if (!windowsPath && /^[a-z][a-z0-9+.-]*:/i.test(text)) throw new Error('only local paths and http(s) URLs are supported')
  const path = isAbsolute(text) ? normalize(text) : resolve(cwd || process.cwd(), text)
  return { kind: 'local', path, display: path }
}

export function sha256(text) {
  return createHash('sha256').update(String(text)).digest('hex')
}

export function mediaCacheRoot(home) {
  return join(home, 'compression-tiers', 'media')
}

export function mediaPaths(home, key) {
  const dir = join(mediaCacheRoot(home), key)
  return {
    dir,
    meta: join(dir, 'meta.json'),
    frames: join(dir, 'frames'),
    subs: join(dir, 'subs'),
    audio: join(dir, 'audio'),
    transcript: join(dir, 'transcript'),
  }
}

export function ensureDir(dir) {
  mkdirSync(dir, { recursive: true })
  return dir
}

export function readJson(path, fallback = null) {
  try {
    const value = JSON.parse(readFileSync(path, 'utf8'))
    return value && typeof value === 'object' ? value : fallback
  } catch {
    return fallback
  }
}

export function writeJsonAtomic(path, value) {
  ensureDir(join(path, '..'))
  const temp = `${path}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  renameSync(temp, path)
}

/** Total bytes below a directory, tolerant of files that disappear mid-walk. */
export function directoryBytes(dir) {
  let total = 0
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const entry of entries) {
    const path = join(dir, entry.name)
    try {
      if (entry.isFile()) total += statSync(path).size
      else if (entry.isDirectory()) total += directoryBytes(path)
    } catch {
      // A file removed during the walk is not part of the answer.
    }
  }
  return total
}

export function cacheStats(home, { now = Date.now() } = {}) {
  const root = mediaCacheRoot(home)
  let entries = 0
  let bytes = 0
  let oldest = null
  let newest = null
  let children = []
  try {
    children = readdirSync(root, { withFileTypes: true })
  } catch {
    return { root, entries: 0, bytes: 0, oldest: null, newest: null }
  }
  for (const child of children) {
    if (!child.isDirectory()) continue
    const path = join(root, child.name)
    const meta = readJson(join(path, 'meta.json'), {})
    const at = Number(meta.lastAccessAt || meta.createdAt) || null
    entries += 1
    bytes += directoryBytes(path)
    if (at) {
      if (oldest === null || at < oldest) oldest = at
      if (newest === null || at > newest) newest = at
    }
  }
  return { root, entries, bytes, oldest: oldest ? new Date(oldest).toISOString() : null, newest: newest ? new Date(newest).toISOString() : null, now }
}

/**
 * Remove cache entries by age or to get below `maxBytes`. Active cache keys are
 * never touched, and the newest entry is always kept unless `all` is set.
 */
export function pruneCache(home, {
  all = false,
  olderThanDays = undefined,
  maxBytes = MAX_CACHE_BYTES,
  protect = [],
  now = Date.now(),
} = {}) {
  const root = mediaCacheRoot(home)
  const protectedKeys = new Set(protect)
  const guard = new Set(['.staging'])
  const rows = []
  let children = []
  try {
    children = readdirSync(root, { withFileTypes: true })
  } catch {
    return { removed: 0, freed: 0, remainingBytes: 0 }
  }
  for (const child of children) {
    if (!child.isDirectory() || guard.has(child.name) || protectedKeys.has(child.name)) continue
    const dir = join(root, child.name)
    const meta = readJson(join(dir, 'meta.json'), {})
    const at = Number(meta.lastAccessAt || meta.createdAt) || 0
    rows.push({ key: child.name, dir, at, bytes: directoryBytes(dir) })
  }
  const total = rows.reduce((sum, row) => sum + row.bytes, 0)
  let remaining = total
  const removed = []
  const remove = (row) => {
    try {
      rmSync(row.dir, { recursive: true, force: true })
      removed.push(row)
      remaining -= row.bytes
    } catch {
      // A locked entry stays for the next pass.
    }
  }
  if (all) {
    const cutoff = now - 60 * 60_000
    for (const row of rows.sort((a, b) => a.at - b.at)) {
      if (row.at && row.at >= cutoff) continue
      remove(row)
    }
  } else if (Number(olderThanDays) > 0) {
    const cutoff = now - Number(olderThanDays) * 24 * 60 * 60_000
    for (const row of rows.sort((a, b) => a.at - b.at)) {
      if (row.at && row.at < cutoff) remove(row)
    }
  } else if (remaining > maxBytes) {
    for (const row of rows.sort((a, b) => a.at - b.at)) {
      if (remaining <= maxBytes) break
      remove(row)
    }
  }
  return {
    removed: removed.length,
    freed: removed.reduce((sum, row) => sum + row.bytes, 0),
    remainingBytes: remaining,
  }
}

// ---- subtitles -------------------------------------------------------------

function htmlEntities(text) {
  return String(text)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
}

export function stripSubtitleMarkup(text) {
  return htmlEntities(String(text)
    .replace(/\{[^}]*\}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\\N/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\h/g, ' ')
    .replace(/\r/g, ''))
    .trim()
}

function subtitleTime(value, format) {
  const text = String(value || '').trim().replace(',', '.')
  const seconds = parseTimecode(text)
  if (seconds !== null) return seconds
  // An SRT time without the hour field is unusual but parseTimecode already
  // accepts MM:SS.mmm; a bare number is the remaining case.
  const number = Number(text)
  return Number.isFinite(number) && number >= 0 ? number : null
}

export function parseSrt(text) {
  const cues = []
  const blocks = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split(/\n{2,}/)
  for (const block of blocks) {
    const lines = block.split('\n').filter((line) => line.trim() !== '')
    if (lines.length === 0) continue
    const timeIndex = lines.findIndex((line) => line.includes('-->'))
    if (timeIndex < 0) continue
    const match = /^\s*(\S+)\s*-->\s*(\S+)/.exec(lines[timeIndex])
    if (!match) continue
    const start = subtitleTime(match[1])
    const end = subtitleTime(match[2])
    if (start === null || end === null) continue
    const body = stripSubtitleMarkup(lines.slice(timeIndex + 1).join('\n'))
    if (!body) continue
    cues.push({ start, end, text: body })
  }
  return cues
}

export function parseVtt(text) {
  const cues = []
  const blocks = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split(/\n{2,}/)
  for (const block of blocks) {
    const lines = block.split('\n').filter((line) => line.trim() !== '')
    if (lines.length === 0) continue
    if (/^WEBVTT/.test(lines[0]) || /^NOTE\b/.test(lines[0]) || /^STYLE\b/.test(lines[0])) continue
    const timeIndex = lines.findIndex((line) => line.includes('-->'))
    if (timeIndex < 0) continue
    const match = /^\s*(\S+)\s*-->\s*(\S+)/.exec(lines[timeIndex])
    if (!match) continue
    const start = subtitleTime(match[1])
    const end = subtitleTime(match[2])
    if (start === null || end === null) continue
    const body = stripSubtitleMarkup(lines.slice(timeIndex + 1).join('\n'))
    if (!body) continue
    cues.push({ start, end, text: body })
  }
  return cues
}

export function parseAss(text) {
  const cues = []
  const lines = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  let inEvents = false
  for (const line of lines) {
    if (/^\s*\[Events\]\s*$/i.test(line)) {
      inEvents = true
      continue
    }
    if (!inEvents) continue
    const match = /^\s*Dialogue:\s*([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),(.*)$/.exec(line)
    if (!match) continue
    const start = subtitleTime(match[2])
    const end = subtitleTime(match[3])
    if (start === null || end === null) continue
    const body = stripSubtitleMarkup(match[10])
    if (!body) continue
    cues.push({ start, end, text: body })
  }
  return cues
}

export function parseSubtitle(text, format = '') {
  const value = String(text || '')
  const hint = String(format || '').toLowerCase()
  if (hint === 'ass' || hint === 'ssa' || /\[Script Info\]/i.test(value)) return parseAss(value)
  if (hint === 'vtt' || /^WEBVTT/m.test(value)) return parseVtt(value)
  if (hint === 'srt' || value.includes('-->')) return parseSrt(value)
  return []
}

export function subtitleText(cues, limit = MAX_TEXT) {
  return truncate(cues
    .map((cue) => `[${formatTimecode(cue.start)}] ${cue.text}`)
    .join('\n'), limit)
}

function srtTime(seconds) {
  return formatTimecode(seconds).replace('.', ',')
}

export function cuesToSrt(cues) {
  return cues.map((cue, index) => [
    String(index + 1),
    `${srtTime(cue.start)} --> ${srtTime(cue.end)}`,
    cue.text,
  ].join('\n')).join('\n\n') + '\n'
}

export function subtitleTracksFromProbe(probe) {
  return probe && Array.isArray(probe.subtitles) ? probe.subtitles : []
}

/**
 * Whether a buffer already is the canonical 16 kHz mono PCM16 WAV that the
 * official speech service demands: `fmt ` at 12, exactly 16 bytes of format,
 * `data` at 36, no other chunks, and sizes that match the payload.
 * @param {Buffer} data Decoded bytes.
 * @returns {boolean} True when the header needs no rewriting.
 */
export function isCanonicalWav(data) {
  return data.length >= 46
    && data.toString('ascii', 0, 4) === 'RIFF'
    && data.toString('ascii', 8, 12) === 'WAVE'
    && data.toString('ascii', 12, 16) === 'fmt '
    && data.readUInt32LE(16) === 16
    && data.readUInt16LE(20) === 1
    && data.readUInt16LE(22) === 1
    && data.readUInt32LE(24) === 16000
    && data.readUInt32LE(28) === 32000
    && data.readUInt16LE(32) === 2
    && data.readUInt16LE(34) === 16
    && data.toString('ascii', 36, 40) === 'data'
    && data.readUInt32LE(4) === data.length - 8
    && data.readUInt32LE(40) === data.length - 44
}

/**
 * Rewrite a PCM16 WAV into the canonical layout `validateWave` accepts. ffmpeg
 * appends a `LIST`/`ISFT` chunk before `data` unless it runs with `+bitexact`,
 * and that one chunk pushes `data` past offset 36 and fails the strict header
 * check; the chunks are re-emitted here so a foreign muxer still transcribes.
 * @param {Buffer|Uint8Array} source Audio bytes.
 * @returns {Buffer} Canonical bytes, the input unchanged when it already is.
 */
export function canonicalWav(source) {
  const data = Buffer.isBuffer(source) ? source : Buffer.from(source)
  if (isCanonicalWav(data)) return data
  if (data.length < 12 || data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('the speech input is not a RIFF/WAVE file')
  }
  let format = null
  let pcm = null
  let offset = 12
  while (offset + 8 <= data.length) {
    const id = data.toString('ascii', offset, offset + 4)
    const size = data.readUInt32LE(offset + 4)
    const body = offset + 8
    if (body + size > data.length) break
    if (id === 'fmt ' && format === null) format = data.subarray(body, body + size)
    else if (id === 'data' && pcm === null) pcm = data.subarray(body, body + size)
    offset = body + size + (size % 2)
  }
  if (!format || format.length < 16) throw new Error('the speech input has no PCM format chunk')
  if (format.readUInt16LE(0) !== 1 || format.readUInt16LE(2) !== 1
    || format.readUInt32LE(4) !== 16000 || format.readUInt32LE(8) !== 32000
    || format.readUInt16LE(12) !== 2 || format.readUInt16LE(14) !== 16) {
    throw new Error('the speech input must be 16 kHz mono PCM16')
  }
  if (!pcm) throw new Error('the speech input has no data chunk')
  const payload = pcm.subarray(0, pcm.length - (pcm.length % 2))
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + payload.length, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(16000, 24)
  header.writeUInt32LE(32000, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(payload.length, 40)
  return Buffer.concat([header, payload])
}

// ---- the tool -------------------------------------------------------------

const ACTIONS = new Set(['status', 'probe', 'download', 'frames', 'subtitles', 'transcribe', 'audio', 'install', 'cleanup'])
const AUDIO_FORMATS = new Set(['wav', 'm4a', 'mp3'])
const SUBTITLE_MODES = new Set(['list', 'fetch', 'extract', 'read'])
const INSTALL_TARGETS = new Set(['yt-dlp', 'speech'])

export class MediaTool {
  constructor({
    home,
    toolsRoot = () => '',
    cwdFor = () => '',
    saveImage = null,
    speech = () => null,
    ffmpeg = null,
    ffprobe = null,
    ytdlp = null,
    run = runCommand,
    trace = () => {},
    now = () => Date.now(),
    platform = process.platform,
    envPath = process.env.PATH,
    fetchImpl = fetch,
    downloadTimeoutMs = DOWNLOAD_TIMEOUT_MS,
  } = {}) {
    if (!home) throw new Error('media: home is required')
    this.home = home
    this.toolsRoot = typeof toolsRoot === 'function' ? toolsRoot : () => toolsRoot
    this.cwdFor = typeof cwdFor === 'function' ? cwdFor : () => cwdFor
    this.saveImage = typeof saveImage === 'function' ? saveImage : null
    this.speech = typeof speech === 'function' ? speech : () => speech
    this.ffmpegTool = ffmpeg
    this.ffprobeTool = ffprobe
    this.ytdlpTool = ytdlp
    this.run = run
    this.trace = trace
    this.now = now
    this.platform = platform
    this.envPath = envPath
    this.fetchImpl = fetchImpl
    this.downloadTimeoutMs = downloadTimeoutMs
    this.jobs = new Map()
  }

  ffmpeg() {
    if (this.ffmpegTool) return typeof this.ffmpegTool === 'function' ? this.ffmpegTool() : this.ffmpegTool
    return resolveTool(this.toolsRoot(), 'ffmpeg', { platform: this.platform, envPath: this.envPath })
  }

  ffprobe() {
    if (this.ffprobeTool) return typeof this.ffprobeTool === 'function' ? this.ffprobeTool() : this.ffprobeTool
    return resolveTool(this.toolsRoot(), 'ffprobe', { platform: this.platform, envPath: this.envPath })
  }

  ytdlp() {
    if (this.ytdlpTool) return typeof this.ytdlpTool === 'function' ? this.ytdlpTool() : this.ytdlpTool
    return resolveYtdlp(this.toolsRoot(), { platform: this.platform, envPath: this.envPath })
  }

  speechService() {
    try {
      const service = this.speech()
      return service && typeof service.transcribe === 'function' ? service : null
    } catch {
      return null
    }
  }

  requireFfmpeg() {
    const tool = this.ffmpeg()
    if (!tool || !tool.path) throw new Error('ffmpeg is not available; install it from the plugin components page first')
    return tool.path
  }

  requireFfprobe() {
    const tool = this.ffprobe()
    if (!tool || !tool.path) throw new Error('ffprobe is not available; install ffmpeg from the plugin components page first')
    return tool.path
  }

  /** Run one command and reject a failed one with the tail of both streams. */
  async command(command, args, { timeoutMs = FFMPEG_TIMEOUT_MS } = {}) {
    const result = await this.run(command, args, { timeoutMs, env: process.env })
    if (result.code !== 0) {
      const detail = `${result.stderr || ''}${result.stdout || ''}`.trim().slice(-500)
      throw new Error(detail || `${basename(command)} exited with code ${result.code}`)
    }
    return result
  }

  // ---- status --------------------------------------------------------------

  async status() {
    const root = this.toolsRoot()
    const ffmpeg = this.ffmpeg()
    const ffprobe = this.ffprobe()
    const ytdlp = await ytdlpStatus(root, { platform: this.platform, run: this.run })
    const speech = this.speechSnapshot()
    const cache = cacheStats(this.home, { now: this.now() })
    const downloads = [...this.jobs.values()].map((job) => ({
      key: job.key,
      kind: job.kind,
      state: job.running ? 'running' : job.error ? 'error' : 'done',
      startedAt: new Date(job.startedAt).toISOString(),
      elapsedSeconds: Math.max(0, Math.round((this.now() - job.startedAt) / 1000)),
      file: job.file || null,
      error: job.error || null,
    }))
    const lines = [
      'media status',
      `ffmpeg: ${ffmpeg ? `${ffmpeg.path}${ffmpeg.managed ? ' (managed)' : ''}` : 'missing'}`,
      `ffprobe: ${ffprobe ? `${ffprobe.path}${ffprobe.managed ? ' (managed)' : ''}` : 'missing'}`,
      `yt-dlp: ${ytdlp.state}${ytdlp.path ? ` · ${ytdlp.path}` : ''}${ytdlp.percent !== null ? ` · ${ytdlp.percent}%` : ''}${ytdlp.error ? ` · ${ytdlp.error}` : ''}`,
      `speech: ${speech.available ? `${speech.providerId || 'no provider'}${speech.phase ? ` (${speech.phase})` : ''}` : 'unavailable (install the official voice-input bundle)'}`,
      `cache: ${cache.entries} entries · ${formatBytes(cache.bytes)} · ${cache.root}`,
      `downloads: ${downloads.length === 0 ? 'none' : `${downloads.length} tracked`}`,
    ]
    return {
      ok: true,
      action: 'status',
      ffmpeg,
      ffprobe,
      ytdlp,
      speech,
      cache,
      downloads,
      text: lines.join('\n'),
    }
  }

  speechSnapshot() {
    const service = this.speechService()
    if (!service || typeof service.snapshot !== 'function') return { available: false, providers: [], phase: null, providerId: null, language: null }
    try {
      const snapshot = service.snapshot()
      const providers = Array.isArray(snapshot.providers) ? snapshot.providers : []
      const selection = snapshot.selection && typeof snapshot.selection === 'object' ? snapshot.selection : {}
      const providerId = selection.providerId ? String(selection.providerId) : (providers[0] && providers[0].id ? String(providers[0].id) : null)
      const provider = providers.find((row) => row && String(row.id) === providerId) || providers[0] || null
      const phase = provider && provider.preparation && provider.preparation.phase ? String(provider.preparation.phase) : 'ready'
      return {
        available: true,
        providers: providers.map((row) => ({
          id: String(row.id || ''),
          name: String(row.name || ''),
          location: String(row.location || ''),
          languages: Array.isArray(row.languages) ? row.languages.map(String) : [],
          phase: row.preparation && row.preparation.phase ? String(row.preparation.phase) : 'ready',
        })),
        selection,
        providerId,
        language: selection.language ? String(selection.language) : null,
        phase,
        failure: provider && provider.preparation && provider.preparation.phase === 'failed'
          ? String(provider.preparation.message || 'preparation failed')
          : null,
      }
    } catch (error) {
      return { available: false, providers: [], phase: null, providerId: null, language: null, error: error instanceof Error ? error.message : String(error) }
    }
  }

  // ---- source and metadata -------------------------------------------------

  async probeLocal(path) {
    const result = await this.command(this.requireFfprobe(), [
      '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path,
    ], { timeoutMs: 60_000 })
    let json
    try {
      json = JSON.parse(result.stdout)
    } catch {
      throw new Error('ffprobe did not return JSON')
    }
    return parseProbe(json)
  }

  async probeUrlDirect(url) {
    const result = await this.command(this.requireFfprobe(), [
      '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams',
      '-user_agent', 'Mozilla/5.0 (compatible; dsh-media/1.0)', url,
    ], { timeoutMs: 60_000 })
    let json
    try {
      json = JSON.parse(result.stdout)
    } catch {
      throw new Error('ffprobe did not return JSON')
    }
    return parseProbe(json)
  }

  async ytdlpMetadata(url) {
    const tool = this.ytdlp()
    if (!tool || !tool.path) return null
    const result = await this.run(tool.path, [
      '-J', '--no-playlist', '--no-warnings', '--skip-download', url,
    ], { timeoutMs: PROBE_TIMEOUT_MS, env: process.env })
    if (result.code !== 0) {
      return { error: `${result.stderr || result.stdout || ''}`.trim().slice(-500) || `yt-dlp exited with ${result.code}` }
    }
    try {
      return { info: JSON.parse(result.stdout) }
    } catch {
      return { error: 'yt-dlp did not return JSON' }
    }
  }

  /** Read or create the cache entry for one source, without touching the network. */
  async sourceEntry(raw, cwd, { refresh = false } = {}) {
    const source = classifySource(raw, cwd)
    if (source.kind === 'local') {
      let info
      try {
        info = statSync(source.path)
      } catch {
        throw new Error(`local file not found: ${source.path}`)
      }
      if (!info.isFile()) throw new Error(`not a file: ${source.path}`)
      if (info.size <= 0) throw new Error(`empty file: ${source.path}`)
      const key = sha256(`local\n${source.path}\n${info.size}\n${info.mtimeMs}`)
      const paths = mediaPaths(this.home, key)
      ensureDir(paths.dir)
      const meta = readJson(paths.meta, null) || {
        version: CACHE_VERSION,
        key,
        kind: 'local',
        source: source.path,
        display: source.path,
        createdAt: this.now(),
      }
      meta.lastAccessAt = this.now()
      writeJsonAtomic(paths.meta, meta)
      return { ...source, key, paths, meta, size: info.size, mtimeMs: info.mtimeMs, refresh }
    }
    const key = sha256(`url\n${source.url}`)
    const paths = mediaPaths(this.home, key)
    ensureDir(paths.dir)
    const meta = readJson(paths.meta, null) || {
      version: CACHE_VERSION,
      key,
      kind: 'url',
      source: source.url,
      display: source.url,
      createdAt: this.now(),
    }
    meta.lastAccessAt = this.now()
    writeJsonAtomic(paths.meta, meta)
    return { ...source, key, paths, meta, refresh }
  }

  /**
   * Fill in metadata and a probe for a source. URLs try yt-dlp first (it knows
   * the title, the subtitle tracks and the real duration); a direct media URL
   * falls back to ffprobe so a plain `.mp4` link still works before yt-dlp is
   * installed.
   */
  async describe(entry, { refresh = false } = {}) {
    if (entry.kind === 'local') {
      if (entry.meta.probe && !refresh) return { probe: entry.meta.probe, title: entry.meta.title || basename(entry.path), tracks: subtitleTracksFromProbe(entry.meta.probe), direct: true, error: null }
      const probe = await this.probeLocal(entry.path)
      entry.meta.probe = probe
      entry.meta.probeAt = this.now()
      entry.meta.title = entry.meta.title || basename(entry.path)
      entry.meta.duration = probe.duration
      writeJsonAtomic(entry.paths.meta, entry.meta)
      return { probe, title: entry.meta.title, tracks: subtitleTracksFromProbe(probe), direct: true, error: null }
    }
    const age = this.now() - (Number(entry.meta.probeAt) || 0)
    if (!refresh && entry.meta.probe && age >= 0 && age < PROBE_TTL_MS) {
      return { probe: entry.meta.probe, title: entry.meta.title || entry.url, tracks: entry.meta.tracks || [], direct: entry.meta.direct === true, error: null }
    }
    let ytdlpError = null
    const metadata = await this.ytdlpMetadata(entry.url)
    if (metadata && metadata.info) {
      const summary = parseYtdlpMetadata(metadata.info)
      entry.meta.title = summary.title || entry.url
      entry.meta.duration = summary.duration
      entry.meta.isLive = summary.isLive
      entry.meta.tracks = summary.tracks
      entry.meta.direct = false
      entry.meta.ytdlp = {
        id: summary.id,
        uploader: summary.uploader,
        extractor: summary.extractor,
        formatCount: summary.formatCount,
      }
      entry.meta.probe = {
        duration: summary.duration,
        size: 0,
        bitRate: 0,
        formatName: summary.extractor ? `online/${summary.extractor}` : 'online',
        video: null,
        audio: null,
        subtitles: summary.tracks.map((track, index) => ({ index, codec: track.ext, language: track.language, title: track.name })),
        streamCount: 0,
        gif: false,
        animatedImage: false,
      }
      entry.meta.probeAt = this.now()
      writeJsonAtomic(entry.paths.meta, entry.meta)
      return { probe: entry.meta.probe, title: entry.meta.title, tracks: summary.tracks, direct: false, error: null }
    }
    if (metadata && metadata.error) ytdlpError = metadata.error
    try {
      const probe = await this.probeUrlDirect(entry.url)
      entry.meta.title = entry.meta.title || basename(new URL(entry.url).pathname) || entry.url
      entry.meta.duration = probe.duration
      entry.meta.direct = true
      entry.meta.isLive = false
      entry.meta.tracks = []
      entry.meta.probe = probe
      entry.meta.probeAt = this.now()
      writeJsonAtomic(entry.paths.meta, entry.meta)
      return { probe, title: entry.meta.title, tracks: [], direct: true, error: null }
    } catch (error) {
      const directError = error instanceof Error ? error.message : String(error)
      throw new Error([
        'could not resolve this URL.',
        ytdlpError ? `yt-dlp: ${ytdlpError}` : (this.ytdlp() ? '' : 'yt-dlp is not installed.'),
        `ffprobe: ${directError}`,
        this.ytdlp() || !/bilibili|youtube|youtu\.be/i.test(entry.url) ? '' : 'install yt-dlp with media action=install target=yt-dlp, then retry.',
      ].filter(Boolean).join(' '))
    }
  }

  // ---- downloads -----------------------------------------------------------

  downloadFormat(height) {
    const h = Math.round(clampNumber(height, DEFAULT_HEIGHT, 0, 2160))
    if (h <= 0) return 'bv*+ba/b'
    return `bv*[height<=${h}]+ba/b[height<=${h}]/b`
  }

  async downloadArgs(entry, described, args) {
    const maxMinutes = Math.round(clampNumber(args.maxMinutes, DEFAULT_MAX_MINUTES, 1, MAX_MAX_MINUTES))
    const duration = Number(described.probe && described.probe.duration) || 0
    if (entry.meta.isLive || (described.probe && described.probe.isLive)) throw new Error('live streams are not supported')
    if (duration > maxMinutes * 60) {
      throw new Error(`the video is ${formatTimecode(duration)} long; the download cap is ${maxMinutes} minutes. Raise maxMinutes (up to ${MAX_MAX_MINUTES}) or fetch subtitles instead.`)
    }
    const tool = this.ytdlp()
    if (tool && tool.path) {
      const ffmpeg = this.ffmpeg()
      const argv = [
        '--no-playlist', '--no-warnings', '--no-progress', '--newline',
        '--socket-timeout', '30', '--retries', '3',
        '-f', this.downloadFormat(args.height),
        '--merge-output-format', 'mp4',
        '--max-filesize', String(2 * 1024 * 1024 * 1024),
        '-o', join(entry.paths.dir, 'source.%(ext)s'),
      ]
      // yt-dlp merges the separate video/audio streams with ffmpeg; point it at
      // the managed copy even when this process did not prepend it to PATH.
      if (ffmpeg && ffmpeg.path) argv.push('--ffmpeg-location', dirname(ffmpeg.path))
      argv.push(entry.url)
      return {
        mode: 'ytdlp',
        command: tool.path,
        args: argv,
        timeoutMs: this.downloadTimeoutMs,
      }
    }
    if (described.direct) {
      const input = entry.url
      return {
        mode: 'ffmpeg',
        command: this.requireFfmpeg(),
        args: [
          '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
          '-user_agent', 'Mozilla/5.0 (compatible; dsh-media/1.0)',
          '-i', input, '-map', '0:v?', '-map', '0:a?', '-c', 'copy',
          '-t', String(Math.min(maxMinutes * 60 + 5, 24 * 3600)),
          join(entry.paths.dir, 'source.mkv'),
        ],
        timeoutMs: this.downloadTimeoutMs,
      }
    }
    throw new Error('yt-dlp is not installed and this URL is not direct media. Call media action=install target=yt-dlp first.')
  }

  findDownloaded(entry) {
    let names = []
    try {
      names = readdirSync(entry.paths.dir, { withFileTypes: true })
    } catch {
      return null
    }
    const candidates = names
      // yt-dlp writes `source.f137.mp4` while it downloads and merges into
      // `source.mp4` at the end; only the single-extension name is final.
      .filter((item) => item.isFile() && /^source\.[a-z0-9]{1,5}$/i.test(item.name) && !DOWNLOAD_ARTIFACT.test(item.name))
      .filter((item) => VIDEO_EXTENSIONS.has(extname(item.name).toLowerCase()))
      .map((item) => ({ name: item.name, path: join(entry.paths.dir, item.name), size: statSync(join(entry.paths.dir, item.name)).size }))
      .filter((item) => item.size > 0)
      .sort((a, b) => b.size - a.size)
    return candidates.length > 0 ? candidates[0].path : null
  }

  downloadedFile(entry) {
    const stored = entry.meta.download && entry.meta.download.file ? String(entry.meta.download.file) : ''
    if (stored) {
      const path = isAbsolute(stored) ? stored : join(entry.paths.dir, stored)
      try {
        if (existsSync(path) && statSync(path).size > 0) return path
      } catch {
        // Fall through to a directory scan.
      }
    }
    return this.findDownloaded(entry)
  }

  async finishDownloadJob(entry, described, job, mode) {
    const file = this.findDownloaded(entry)
    if (!file) throw new Error('the download finished without a media file')
    const probe = await this.probeLocal(file)
    entry.meta.download = {
      file: basename(file),
      bytes: statSync(file).size,
      at: this.now(),
      mode,
      height: job.height || null,
    }
    entry.meta.probe = probe
    entry.meta.probeAt = this.now()
    entry.meta.duration = probe.duration
    entry.meta.lastAccessAt = this.now()
    writeJsonAtomic(entry.paths.meta, entry.meta)
    job.file = file
    job.probe = probe
    job.running = false
    this.trace('media:download', `${entry.display} -> ${file}`)
  }

  startDownload(entry, described, args) {
    const existing = this.jobs.get(entry.key)
    if (existing && existing.running) return existing
    const job = {
      key: entry.key,
      kind: 'download',
      running: true,
      startedAt: this.now(),
      error: null,
      file: null,
      height: Math.round(clampNumber(args.height, DEFAULT_HEIGHT, 0, 2160)),
    }
    this.jobs.set(entry.key, job)
    void (async () => {
      const spec = await this.downloadArgs(entry, described, args)
      if (spec.mode === 'ffmpeg' && existsSync(join(entry.paths.dir, 'source.mkv'))) {
        // A previous direct download already produced the file; probe it rather
        // than downloading the same URL twice.
        await this.finishDownloadJob(entry, described, job, 'ffmpeg')
        return
      }
      const result = await this.run(spec.command, spec.args, { timeoutMs: spec.timeoutMs, env: process.env })
      if (result.code !== 0) {
        const detail = `${result.stderr || result.stdout || ''}`.trim().slice(-600)
        throw new Error(detail || `${spec.mode} exited with code ${result.code}`)
      }
      await this.finishDownloadJob(entry, described, job, spec.mode)
    })().catch((error) => {
      job.error = error instanceof Error ? error.message : String(error)
      job.running = false
      this.trace('media:download-failed', job.error)
    })
    return job
  }

  // ---- frames --------------------------------------------------------------

  async extractFrame(input, time, target, { width, quality, format }) {
    const ffmpeg = this.requireFfmpeg()
    const ext = format === 'png' ? 'png' : 'jpg'
    // MJPEG refuses a non-full-range YUV frame, which a cut-heavy source can
    // hand it; pin the encoder-friendly formats explicitly.
    const filter = `scale='min(${width},iw)':-2:flags=lanczos,format=${ext === 'jpg' ? 'yuvj420p' : 'rgb24'}`
    const seekAttempts = [['-ss', String(time)]]
    if (time > 0.05) seekAttempts.push(['-ss', String(Math.max(0, time - 0.5))])
    seekAttempts.push(['-sseof', '-1'])
    let lastError = ''
    for (const seek of seekAttempts) {
      const args = [
        '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
        ...seek, '-i', input,
        '-map', '0:v:0', '-frames:v', '1', '-an', '-sn', '-dn',
        '-vf', filter,
      ]
      if (ext === 'jpg') args.push('-q:v', String(quality))
      args.push(target)
      const result = await this.run(ffmpeg, args, { timeoutMs: 60_000, env: process.env })
      let size = 0
      try {
        size = statSync(target).size
      } catch {
        size = 0
      }
      if (result.code === 0 && size > 0) return { path: target, bytes: size }
      lastError = `${result.stderr || result.stdout || ''}`.trim().slice(-300)
      try {
        rmSync(target, { force: true })
      } catch {
        // A partial file is overwritten by the next attempt.
      }
    }
    throw new Error(`ffmpeg produced no frame at ${formatTimecode(time)}${lastError ? `: ${lastError}` : ''}`)
  }

  async sceneFrames(input, { threshold, maxFrames, width, quality, format, start = 0, end = 0, outDir }) {
    const ffmpeg = this.requireFfmpeg()
    const dir = ensureDir(outDir)
    const ext = format === 'png' ? 'png' : 'jpg'
    const prefix = `scene-${process.pid}-${Date.now()}-`
    const args = [
      '-hide_banner', '-loglevel', 'info', '-nostdin', '-y',
    ]
    if (start > 0) args.push('-ss', String(start))
    args.push('-i', input)
    if (end > start) args.push('-t', String(end - start))
    args.push(
      '-vf', `select='gt(scene,${threshold})',showinfo,format=${ext === 'jpg' ? 'yuvj420p' : 'rgb24'}`,
      '-fps_mode', 'vfr', '-frames:v', String(maxFrames),
    )
    if (ext === 'jpg') args.push('-q:v', String(quality))
    args.push('-map', '0:v:0', join(dir, `${prefix}%03d.${ext}`))
    const result = await this.run(ffmpeg, args, { timeoutMs: 10 * 60_000, env: process.env })
    const log = `${result.stderr || ''}${result.stdout || ''}`
    const times = []
    for (const line of log.split(/\r?\n/)) {
      const match = /pts_time:\s*([0-9]+(?:\.[0-9]+)?)/.exec(line)
      if (match) times.push(Number(match[1]) + start)
    }
    const files = readdirSync(dir)
      .filter((name) => name.startsWith(prefix) && name.endsWith(`.${ext}`))
      .sort()
    if (files.length === 0 && result.code !== 0) {
      throw new Error(`${result.stderr || result.stdout || ''}`.trim().slice(-500) || 'scene detection failed')
    }
    const frames = []
    for (let index = 0; index < files.length; index += 1) {
      const time = times[index] !== undefined
        ? times[index]
        : (start + (end > start ? end - start : 0) * (files.length === 1 ? 0 : index / (files.length - 1)))
      const path = join(dir, files[index])
      const bytes = statSync(path).size
      if (!bytes) continue
      frames.push({ time: Math.round(time * 1000) / 1000, path, bytes })
    }
    return { frames, times, log, dir }
  }

  async saveFrameImages(frames, ext) {
    const images = []
    for (const frame of frames) {
      if (!this.saveImage) continue
      try {
        const data = readFileSync(frame.path)
        const ref = await this.saveImage({ data, mediaType: ext === 'png' ? 'image/png' : 'image/jpeg', name: basename(frame.path) })
        if (ref) images.push(ref)
      } catch (error) {
        this.trace('media:attachment-failed', error instanceof Error ? error.message : String(error))
      }
    }
    return images
  }

  async ensureDownloaded(entry, described, args) {
    const file = this.downloadedFile(entry)
    if (file) return { file }
    if (entry.kind === 'local') return { file: entry.path }
    const existing = this.jobs.get(entry.key)
    this.trace('media:ensure', `${entry.key.slice(0, 8)} existing=${existing ? `${existing.running ? 'running' : existing.error ? 'error' : 'done'}` : 'none'}`)
    if (existing && existing.running) {
      return { pending: existing }
    }
    if (existing && existing.error && args.retry !== true) {
      return { failed: existing }
    }
    const job = this.startDownload(entry, described, args)
    return { pending: job }
  }

  // ---- subtitles -----------------------------------------------------------

  async fetchSubtitles(entry, args) {
    const tool = this.ytdlp()
    if (!tool || !tool.path) throw new Error('subtitles need yt-dlp. Call media action=install target=yt-dlp first.')
    const languages = typeof args.languages === 'string' && args.languages.trim()
      ? args.languages.trim()
      : 'zh-Hans,zh-CN,zh,en'
    const subsDir = ensureDir(entry.paths.subs)
    const argsList = [
      '--no-playlist', '--no-warnings', '--no-progress', '--skip-download',
      '--write-subs', '--sub-format', 'srt/vtt/best', '--convert-subs', 'srt',
      '--sub-langs', languages,
    ]
    if (args.auto !== false) argsList.push('--write-auto-subs')
    const ffmpeg = this.ffmpeg()
    if (ffmpeg && ffmpeg.path) argsList.push('--ffmpeg-location', dirname(ffmpeg.path))
    argsList.push('-o', join(subsDir, '%(id)s.%(ext)s'), entry.url)
    const result = await this.run(tool.path, argsList, { timeoutMs: 120_000, env: process.env })
    const files = readdirSync(subsDir).filter((name) => SUBTITLE_EXTENSIONS.has(extname(name).toLowerCase())).sort()
    if (files.length === 0) {
      const detail = `${result.stderr || result.stdout || ''}`.trim().slice(-500)
      throw new Error(`no subtitle track was downloaded${detail ? `: ${detail}` : ''}. Try media action=transcribe instead.`)
    }
    const parsed = files.map((name) => {
      const path = join(subsDir, name)
      const text = readFileSync(path, 'utf8')
      return { name, path, cues: parseSubtitle(text, extname(name).slice(1)) }
    }).filter((row) => row.cues.length > 0)
    if (parsed.length === 0) throw new Error('the downloaded subtitle files contained no cues')
    const preferred = parsed.find((row) => /zh/i.test(row.name)) || parsed[0]
    return { files: parsed, chosen: preferred }
  }

  async extractSubtitles(entry, probe, args) {
    const ffmpeg = this.requireFfmpeg()
    const tracks = subtitleTracksFromProbe(probe)
    if (tracks.length === 0) throw new Error('this file has no embedded subtitle track')
    const language = typeof args.language === 'string' ? args.language.trim().toLowerCase() : ''
    const track = language
      ? tracks.find((row) => String(row.language || '').toLowerCase().includes(language))
      : tracks[Math.round(clampNumber(args.index, 0, 0, tracks.length - 1))]
    if (!track) throw new Error(`no subtitle track matches ${language || `index ${args.index}`}`)
    const ordinal = Math.max(0, tracks.indexOf(track))
    const subsDir = ensureDir(entry.paths.subs)
    const path = join(subsDir, `embedded-${track.index}.srt`)
    await this.command(ffmpeg, [
      '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
      '-i', entry.kind === 'local' ? entry.path : this.downloadedFile(entry),
      '-map', `0:s:${ordinal}`, '-c:s', 'srt', path,
    ], { timeoutMs: 120_000 })
    const cues = parseSrt(readFileSync(path, 'utf8'))
    return { path, cues, track }
  }

  // ---- audio and speech ----------------------------------------------------

  async extractAudio(entry, start, end, format) {
    const ffmpeg = this.requireFfmpeg()
    const audioDir = ensureDir(entry.paths.audio)
    const ext = AUDIO_FORMATS.has(String(format || '').toLowerCase()) ? String(format).toLowerCase() : 'wav'
    const name = `audio-${Math.round(start * 1000)}-${Math.round(end * 1000)}.${ext}`
    const path = join(audioDir, name)
    const args = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y']
    if (start > 0) args.push('-ss', String(start))
    args.push('-i', entry.kind === 'local' ? entry.path : this.downloadedFile(entry))
    if (end > start) args.push('-t', String(end - start))
    args.push('-vn', '-sn', '-dn', '-ac', '1', '-ar', '16000')
    if (ext === 'wav') {
      // +bitexact keeps the WAV muxer from writing a LIST/ISFT chunk before
      // `data`; the speech service only accepts the canonical 44-byte header.
      args.push('-fflags', '+bitexact', '-flags:a', '+bitexact', '-map_metadata', '-1', '-c:a', 'pcm_s16le')
    } else if (ext === 'mp3') args.push('-c:a', 'libmp3lame', '-b:a', '128k')
    else args.push('-c:a', 'aac', '-b:a', '128k')
    args.push(path)
    await this.command(ffmpeg, args, { timeoutMs: 10 * 60_000 })
    const bytes = statSync(path).size
    if (!bytes) throw new Error('ffmpeg produced no audio')
    return { path, bytes, seconds: Math.max(0, end - start) }
  }

  resolveSpeechProvider(args) {
    const service = this.speechService()
    if (!service) {
      return {
        error: 'audio transcription needs the official DSH voice-input bundle (local SenseVoice). Install it from the plugin settings and retry.',
      }
    }
    const snapshot = this.speechSnapshot()
    if (!snapshot.available) return { error: snapshot.error || 'the speech service is not ready' }
    const requested = typeof args.provider === 'string' && args.provider.trim() ? args.provider.trim() : snapshot.providerId
    const provider = snapshot.providers.find((row) => row.id === requested)
    if (!provider) {
      return { error: `speech provider ${requested || '(none)'} is not registered; available: ${snapshot.providers.map((row) => row.id).join(', ') || 'none'}` }
    }
    const language = typeof args.language === 'string' && args.language.trim() ? args.language.trim() : (snapshot.language || 'auto')
    if (provider.languages.length > 0 && !provider.languages.includes(language)) {
      return { error: `speech provider ${provider.id} does not accept language ${language}; accepted: ${provider.languages.join(', ')}` }
    }
    return { service, provider, providerId: provider.id, language, phase: provider.phase }
  }

  // ---- action dispatch -----------------------------------------------------

  async runAction(args, exec) {
    const action = typeof args.action === 'string' && args.action.trim() ? args.action.trim() : 'status'
    if (!ACTIONS.has(action)) {
      return { ok: false, action, text: `unknown media action: ${action}; use ${[...ACTIONS].join(', ')}` }
    }
    const cwd = this.cwdFor(exec) || process.cwd()
    try {
      if (action === 'status') return await this.status()
      if (action === 'install') return await this.install(args)
      if (action === 'cleanup') return this.cleanup(args)
      if (action === 'probe') return await this.probe(args, cwd)
      if (action === 'download') return await this.download(args, cwd)
      if (action === 'frames') return await this.frames(args, cwd)
      if (action === 'subtitles') return await this.subtitles(args, cwd)
      if (action === 'audio') return await this.audio(args, cwd)
      if (action === 'transcribe') return await this.transcribe(args, cwd)
      return { ok: false, action, text: `unknown media action: ${action}` }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return { ok: false, action, error: message, text: `media ${action} failed: ${message}` }
    }
  }

  async probe(args, cwd) {
    const entry = await this.sourceEntry(args.source, cwd, { refresh: args.refresh === true })
    const described = await this.describe(entry, { refresh: args.refresh === true })
    const lines = [`media probe`, `source: ${entry.display}`]
    if (described.title) lines.push(`title: ${described.title}`)
    if (entry.kind === 'url') lines.push(`kind: online${described.direct ? ' (direct media)' : ' (yt-dlp)'}`)
    else lines.push(`kind: local · ${formatBytes(entry.size || 0)}`)
    lines.push(...describeProbe(described.probe))
    if (described.tracks && described.tracks.length > 0) {
      lines.push(`tracks: ${described.tracks.map((track) => `${track.language || 'und'}${track.auto ? ' (auto)' : ''}`).join(', ')}`)
    }
    lines.push(`cache: ${entry.paths.dir}`)
    return {
      ok: true,
      action: 'probe',
      source: entry.display,
      title: described.title,
      kind: entry.kind,
      direct: described.direct,
      probe: described.probe,
      tracks: described.tracks,
      cache: entry.paths.dir,
      text: lines.join('\n'),
    }
  }

  async download(args, cwd) {
    const entry = await this.sourceEntry(args.source, cwd)
    if (entry.kind === 'local') {
      return { ok: true, action: 'download', state: 'local', path: entry.path, text: `media download\nsource is already local: ${entry.path}` }
    }
    const described = await this.describe(entry, { refresh: args.refresh === true })
    const existing = this.downloadedFile(entry)
    if (existing) {
      return { ok: true, action: 'download', state: 'done', path: existing, text: `media download\ncached: ${existing}\n${formatBytes(statSync(existing).size)}` }
    }
    const job = this.jobs.get(entry.key)
    if (job && job.running) {
      return { ok: true, action: 'download', state: 'downloading', elapsedSeconds: Math.round((this.now() - job.startedAt) / 1000), text: `media download\nstill downloading ${entry.display}\npoll media action=status; frames/subtitles/transcribe will use the file when it lands.` }
    }
    if (job && job.error && args.retry !== true) {
      return { ok: false, action: 'download', state: 'error', error: job.error, text: `media download failed: ${job.error}\npass retry=true to try again.` }
    }
    // Validate before announcing a start: a duration cap or a missing yt-dlp
    // should be the result of this call, not a background failure nobody sees.
    await this.downloadArgs(entry, described, args)
    const started = this.startDownload(entry, described, args)
    return {
      ok: true,
      action: 'download',
      state: 'downloading',
      startedAt: new Date(started.startedAt).toISOString(),
      text: `media download started\nsource: ${entry.display}\ncap: ${Math.round(clampNumber(args.maxMinutes, DEFAULT_MAX_MINUTES, 1, MAX_MAX_MINUTES))} min · height <= ${Math.round(clampNumber(args.height, DEFAULT_HEIGHT, 0, 2160)) || 'best'}\npoll media action=status; this call returned before the transfer finished.`,
    }
  }

  async frames(args, cwd) {
    const entry = await this.sourceEntry(args.source, cwd)
    let described = null
    let input = entry.kind === 'local' ? entry.path : null
    if (entry.kind === 'url') {
      described = await this.describe(entry, { refresh: args.refresh === true })
      input = this.downloadedFile(entry)
      if (!input) {
        const job = await this.ensureDownloaded(entry, described, args)
        if (job.failed) {
          return { ok: false, action: 'frames', reason: 'download-failed', error: job.failed.error, text: `the video download failed: ${job.failed.error}. Pass retry=true to try again.` }
        }
        if (job.pending) {
          return {
            ok: false,
            action: 'frames',
            reason: 'downloading',
            text: `the video is downloading (${Math.round((this.now() - job.pending.startedAt) / 1000)}s so far). Poll media action=status and call frames again when the download finishes.`,
          }
        }
        input = job.file
        if (!input) throw new Error('the download finished without a media file')
      }
    }
    let probe = described ? described.probe : null
    if (!probe || !probe.video) probe = await this.probeLocal(input)
    if (!probe.video) throw new Error('this source has no video stream; use action=audio or action=transcribe for audio-only media')
    const duration = Number(probe.duration) || 0
    const maxFrames = Math.round(clampNumber(args.maxFrames, DEFAULT_MAX_FRAMES, 1, MAX_FRAMES))
    const width = Math.round(clampNumber(args.width, DEFAULT_WIDTH, 160, MAX_WIDTH))
    const quality = Math.round(clampNumber(args.quality, 2, 2, 31))
    const format = String(args.format || 'jpg').toLowerCase() === 'png' ? 'png' : 'jpg'
    const ext = format
    const framesDir = ensureDir(entry.paths.frames)
    let plan
    let frames = []
    let warnings = []
    let scene = false
    if (args.scene !== undefined && args.scene !== null && args.scene !== '') {
      scene = true
      const threshold = clampNumber(args.scene, 0.35, 0.05, 0.95)
      const start = clampNumber(args.start, 0, 0, duration || Number.MAX_SAFE_INTEGER)
      const end = args.end === undefined || args.end === null || args.end === ''
        ? duration
        : clampNumber(args.end, duration, 0, duration || Number.MAX_SAFE_INTEGER)
      const sceneResult = await this.sceneFrames(input, {
        threshold: Math.round(threshold * 100) / 100,
        maxFrames,
        width,
        quality,
        format,
        start: Math.round(start * 1000) / 1000,
        end: Math.round(end * 1000) / 1000,
        outDir: framesDir,
      })
      if (sceneResult.frames.length === 0) {
        // A static or slowly changing video has no scene cut; an even sample is
        // still useful, so the caller gets frames plus an explicit fallback.
        plan = planFrameTimes({ start, end, count: Math.min(maxFrames, 12), maxFrames, duration })
        warnings.push('no scene change was detected; fell back to evenly spaced frames')
        scene = false
      } else {
        frames = sceneResult.frames
        plan = { mode: 'scene', times: frames.map((frame) => frame.time), warnings, truncated: false, maxFrames }
      }
    }
    if (!scene) {
      plan = plan || planFrameTimes({
        at: args.at,
        start: args.start,
        end: args.end,
        fps: args.fps,
        count: args.count,
        maxFrames,
        duration,
      })
      warnings = plan.warnings || []
      for (const requested of plan.times) {
        // A frame exactly at the duration is past the last decodable packet;
        // pull it back a hair so the final moment still yields a picture.
        const time = duration > 0 ? Math.min(requested, Math.max(0, duration - 0.05)) : requested
        const name = `f-${String(Math.round(time * 1000)).padStart(9, '0')}-w${width}q${quality}.${ext}`
        const target = join(framesDir, name)
        let bytes = 0
        try {
          bytes = statSync(target).size
        } catch {
          bytes = 0
        }
        if (!bytes) {
          const extracted = await this.extractFrame(input, time, target, { width, quality, format })
          bytes = extracted.bytes
        }
        frames.push({ time, path: target, bytes })
      }
    }
    // Scene frames already live in the cache directory; range frames are
    // written there directly. Nothing has to be copied after extraction.
    const images = await this.saveFrameImages(frames, ext)
    const lines = [
      `media frames`,
      `source: ${entry.display}`,
      `mode: ${plan.mode}${plan.mode === 'range' ? ` · ${plan.fps} fps` : ''}${plan.mode === 'count' ? ` · ${plan.times.length} frames` : ''}`,
      `frames: ${frames.length}${plan.truncated ? ` (truncated from a larger request)` : ''}`,
    ]
    for (const frame of frames) {
      lines.push(`[${formatTimecode(frame.time)}] ${frame.path} · ${formatBytes(frame.bytes)}`)
    }
    if (images.length > 0) lines.push(`images attached: ${images.length}`)
    if (warnings.length > 0) lines.push(`notes: ${warnings.join('; ')}`)
    return {
      ok: true,
      action: 'frames',
      source: entry.display,
      mode: plan.mode,
      fps: plan.fps || null,
      frames: frames.map((frame) => ({ time: frame.time, timecode: formatTimecode(frame.time), path: frame.path, bytes: frame.bytes })),
      images,
      warnings,
      text: lines.join('\n'),
    }
  }

  async subtitles(args, cwd) {
    const modeArg = typeof args.mode === 'string' && args.mode.trim() ? args.mode.trim() : ''
    if (modeArg && !SUBTITLE_MODES.has(modeArg)) throw new Error(`unknown subtitles mode: ${modeArg}; use ${[...SUBTITLE_MODES].join(', ')}`)
    const entry = await this.sourceEntry(args.source, cwd)
    const localSubtitle = entry.kind === 'local' && SUBTITLE_EXTENSIONS.has(extname(entry.path).toLowerCase())
    const mode = modeArg || (localSubtitle ? 'read' : entry.kind === 'local' ? 'extract' : 'fetch')
    if (mode === 'read') {
      if (entry.kind !== 'local') throw new Error('mode=read needs a local subtitle file')
      const text = readFileSync(entry.path, 'utf8')
      const cues = parseSubtitle(text, extname(entry.path).slice(1))
      if (cues.length === 0) throw new Error('the file contained no subtitle cues')
      return {
        ok: true,
        action: 'subtitles',
        mode,
        cues,
        tracks: [],
        text: subtitleText(cues, Number(args.maxChars) > 0 ? Number(args.maxChars) : MAX_TEXT),
      }
    }
    if (!SUBTITLE_MODES.has(mode)) throw new Error(`unknown subtitles mode: ${mode}; use ${[...SUBTITLE_MODES].join(', ')}`)
    const described = await this.describe(entry, { refresh: args.refresh === true })
    if (mode === 'list') {
      const tracks = entry.kind === 'local' ? subtitleTracksFromProbe(described.probe) : (described.tracks || [])
      return {
        ok: true,
        action: 'subtitles',
        mode,
        tracks,
        text: tracks.length === 0
          ? `media subtitles\nsource: ${entry.display}\nno subtitle tracks; use mode=fetch for an online source or action=transcribe.`
          : `media subtitles\nsource: ${entry.display}\ntracks: ${tracks.map((track) => `${track.language || 'und'}${track.auto ? ' (auto)' : ''} · ${track.ext || track.codec || ''}`).join(', ')}`,
      }
    }
    if (mode === 'fetch') {
      if (entry.kind !== 'url') throw new Error('mode=fetch needs an http(s) URL')
      const fetched = await this.fetchSubtitles(entry, args)
      entry.meta.subtitles = {
        at: this.now(),
        files: fetched.files.map((row) => ({ name: row.name, path: row.path, cues: row.cues.length })),
        chosen: fetched.chosen.name,
      }
      writeJsonAtomic(entry.paths.meta, entry.meta)
      const maxChars = Number(args.maxChars) > 0 ? Number(args.maxChars) : MAX_TEXT
      return {
        ok: true,
        action: 'subtitles',
        mode,
        source: entry.display,
        files: fetched.files.map((row) => ({ name: row.name, path: row.path, cues: row.cues.length })),
        chosen: fetched.chosen.name,
        cues: fetched.chosen.cues.slice(0, 200),
        text: [
          `media subtitles (fetch)`,
          `source: ${entry.display}`,
          `files: ${fetched.files.map((row) => row.name).join(', ')}`,
          `chosen: ${fetched.chosen.name} · ${fetched.chosen.cues.length} cues`,
          '---',
          subtitleText(fetched.chosen.cues, maxChars),
        ].join('\n'),
      }
    }
    // extract
    let input = entry.kind === 'local' ? entry.path : this.downloadedFile(entry)
    if (!input) throw new Error('extracting embedded subtitles needs the video file; call action=download first')
    const probe = entry.kind === 'local' ? described.probe : await this.probeLocal(input)
    const extracted = await this.extractSubtitles({ ...entry, path: input }, probe, args)
    const maxChars = Number(args.maxChars) > 0 ? Number(args.maxChars) : MAX_TEXT
    return {
      ok: true,
      action: 'subtitles',
      mode: 'extract',
      source: entry.display,
      path: extracted.path,
      track: extracted.track,
      cues: extracted.cues.slice(0, 200),
      text: [
        `media subtitles (extract)`,
        `source: ${entry.display}`,
        `track: ${extracted.track.language || 'und'} · ${extracted.track.codec || ''}`,
        `path: ${extracted.path}`,
        '---',
        subtitleText(extracted.cues, maxChars),
      ].join('\n'),
    }
  }

  async audio(args, cwd) {
    const entry = await this.sourceEntry(args.source, cwd)
    let input = entry.kind === 'local' ? entry.path : this.downloadedFile(entry)
    if (!input && entry.kind === 'url') {
      const described = await this.describe(entry)
      const job = await this.ensureDownloaded(entry, described, args)
      if (job.failed) {
        return { ok: false, action: 'audio', reason: 'download-failed', error: job.failed.error, text: `the video download failed: ${job.failed.error}. Pass retry=true to try again.` }
      }
      if (job.pending) {
        return { ok: false, action: 'audio', reason: 'downloading', text: 'the video is downloading; poll media action=status and retry audio.' }
      }
      input = job.file || this.downloadedFile(entry)
    }
    if (!input) throw new Error('the media file is not available')
    const probe = await this.probeLocal(input)
    if (!probe.audio) throw new Error('this source has no audio stream')
    const duration = Number(probe.duration) || 0
    const start = clampNumber(args.start, 0, 0, duration || Number.MAX_SAFE_INTEGER)
    const end = args.end === undefined || args.end === null || args.end === ''
      ? duration
      : clampNumber(args.end, duration, 0, duration || Number.MAX_SAFE_INTEGER)
    if (!(end > start)) throw new Error('end must be greater than start')
    const extracted = await this.extractAudio(entry, start, end, args.format)
    return {
      ok: true,
      action: 'audio',
      source: entry.display,
      path: extracted.path,
      bytes: extracted.bytes,
      seconds: Math.round((end - start) * 1000) / 1000,
      text: [
        'media audio',
        `source: ${entry.display}`,
        `range: ${formatTimecode(start)} – ${formatTimecode(end)}`,
        `path: ${extracted.path} · ${formatBytes(extracted.bytes)}`,
      ].join('\n'),
    }
  }

  async transcribe(args, cwd) {
    const provider = this.resolveSpeechProvider(args)
    if (provider.error) return { ok: false, action: 'transcribe', reason: 'speech-unavailable', text: provider.error }
    const { service, providerId, language, phase } = provider
    if (phase === 'unprepared' || phase === 'failed') {
      try {
        service.prepare(providerId)
      } catch (error) {
        return { ok: false, action: 'transcribe', reason: 'speech-preparing', text: `could not start speech preparation: ${error instanceof Error ? error.message : String(error)}` }
      }
      return {
        ok: false,
        action: 'transcribe',
        reason: 'speech-preparing',
        provider: providerId,
        text: `the speech model is ${phase}; preparation has started (the SenseVoice model is about 239 MB). Poll media action=status and retry transcribe when the provider is ready.`,
      }
    }
    if (phase !== 'ready' && phase !== 'standby') {
      return { ok: false, action: 'transcribe', reason: 'speech-busy', provider: providerId, text: `the speech provider is ${phase}; retry when it is ready.` }
    }
    const entry = await this.sourceEntry(args.source, cwd)
    let input = entry.kind === 'local' ? entry.path : this.downloadedFile(entry)
    if (!input && entry.kind === 'url') {
      const described = await this.describe(entry)
      const job = await this.ensureDownloaded(entry, described, args)
      if (job.failed) {
        return { ok: false, action: 'transcribe', reason: 'download-failed', error: job.failed.error, text: `the video download failed: ${job.failed.error}. Pass retry=true to try again.` }
      }
      if (job.pending) {
        return { ok: false, action: 'transcribe', reason: 'downloading', text: 'the video is downloading; poll media action=status and retry transcribe when it finishes.' }
      }
      input = job.file || this.downloadedFile(entry)
    }
    if (!input) throw new Error('the media file is not available')
    const probe = await this.probeLocal(input)
    if (!probe.audio) throw new Error('this source has no audio stream')
    const duration = Number(probe.duration) || 0
    const start = clampNumber(args.start, 0, 0, duration || Number.MAX_SAFE_INTEGER)
    const end = args.end === undefined || args.end === null || args.end === ''
      ? duration
      : clampNumber(args.end, duration, 0, duration || Number.MAX_SAFE_INTEGER)
    if (!(end > start)) throw new Error('end must be greater than start')
    const maxMinutes = clampNumber(args.maxMinutes, DEFAULT_TRANSCRIBE_MINUTES, 1, MAX_TRANSCRIBE_MINUTES)
    if ((end - start) > maxMinutes * 60) {
      throw new Error(`the requested range is ${formatTimecode(end - start)}; one transcribe call is capped at ${maxMinutes} minutes. Pass start/end or raise maxMinutes (up to ${MAX_TRANSCRIBE_MINUTES}).`)
    }
    const chunkSeconds = clampNumber(args.chunkSeconds, DEFAULT_CHUNK_SECONDS, 10, MAX_CHUNK_SECONDS)
    const segments = []
    const warnings = []
    const started = this.now()
    try {
      for (let offset = start; offset < end; offset += chunkSeconds) {
        const chunkEnd = Math.min(end, offset + chunkSeconds)
        const extracted = await this.extractAudio(entry, offset, chunkEnd, 'wav')
        const bytes = canonicalWav(readFileSync(extracted.path))
        const spec = service.resolve({ audio: bytes, language, providerId })
        const transcript = await service.transcribe(spec, AbortSignal.timeout(120_000))
        const text = String(transcript && transcript.text ? transcript.text : '').trim()
        if (text) segments.push({ start: offset, end: chunkEnd, text })
        else warnings.push(`no speech in ${formatTimecode(offset)}–${formatTimecode(chunkEnd)}`)
        try {
          rmSync(extracted.path, { force: true })
        } catch {
          // The temporary chunk is removed on the next pass.
        }
      }
    } catch (error) {
      return { ok: false, action: 'transcribe', reason: 'speech-failed', provider: providerId, text: `speech transcription failed: ${error instanceof Error ? error.message : String(error)}` }
    }
    const full = segments.map((segment) => segment.text).join(' ')
    const transcriptDir = ensureDir(entry.paths.transcript)
    const stamp = `${Math.round(start * 1000)}-${Math.round(end * 1000)}`
    const textPath = join(transcriptDir, `transcript-${stamp}.txt`)
    const srtPath = join(transcriptDir, `transcript-${stamp}.srt`)
    const jsonPath = join(transcriptDir, `transcript-${stamp}.json`)
    writeFileSync(textPath, `${full}\n`, 'utf8')
    writeFileSync(srtPath, cuesToSrt(segments.map((segment) => ({ start: segment.start, end: segment.end, text: segment.text }))), 'utf8')
    writeFileSync(jsonPath, `${JSON.stringify({ provider: providerId, language, start, end, chunkSeconds, coarse: true, segments }, null, 2)}\n`, 'utf8')
    const maxChars = Number(args.maxChars) > 0 ? Number(args.maxChars) : MAX_TEXT
    return {
      ok: true,
      action: 'transcribe',
      source: entry.display,
      provider: providerId,
      language,
      chunks: segments.length,
      chars: full.length,
      coarse: true,
      segments: segments.slice(0, 200),
      path: textPath,
      srtPath,
      jsonPath,
      inferenceSeconds: Math.round((this.now() - started) / 100) / 10,
      warnings,
      text: [
        `media transcribe`,
        `source: ${entry.display}`,
        `provider: ${providerId} · language: ${language}`,
        `range: ${formatTimecode(start)} – ${formatTimecode(end)} · ${segments.length} chunks`,
        `paths: ${textPath}`,
        `       ${srtPath}`,
        'note: the local speech provider returns whole-recording text, so SRT timestamps are chunk-level (coarse).',
        warnings.length > 0 ? `notes: ${warnings.slice(0, 5).join('; ')}` : '',
        '---',
        truncate(full, maxChars),
      ].filter(Boolean).join('\n'),
    }
  }

  async install(args) {
    const target = typeof args.target === 'string' && args.target.trim() ? args.target.trim() : ''
    if (!INSTALL_TARGETS.has(target)) {
      return { ok: false, action: 'install', text: `install needs target=yt-dlp or target=speech` }
    }
    if (target === 'yt-dlp') {
      const status = await startYtdlpDownload(this.toolsRoot(), {
        platform: this.platform,
        force: args.force === true,
        run: this.run,
      })
      return {
        ok: true,
        action: 'install',
        target,
        state: status.state,
        percent: status.percent,
        path: status.path,
        text: status.state === 'installed'
          ? `yt-dlp is installed: ${status.path}`
          : `yt-dlp install ${status.state}${status.percent !== null ? ` · ${status.percent}%` : ''}${status.error ? ` · ${status.error}` : ''}. Poll media action=status.`,
      }
    }
    const provider = this.resolveSpeechProvider(args)
    if (provider.error) return { ok: false, action: 'install', target, text: provider.error }
    if (provider.phase === 'ready' || provider.phase === 'standby') {
      return { ok: true, action: 'install', target, state: provider.phase, provider: provider.providerId, text: `speech provider ${provider.providerId} is ${provider.phase}.` }
    }
    try {
      provider.service.prepare(provider.providerId)
    } catch (error) {
      return { ok: false, action: 'install', target, text: `could not start speech preparation: ${error instanceof Error ? error.message : String(error)}` }
    }
    return {
      ok: true,
      action: 'install',
      target,
      state: 'preparing',
      provider: provider.providerId,
      text: `speech preparation started for ${provider.providerId} (about 239 MB for SenseVoice int8). Poll media action=status until the provider is ready.`,
    }
  }

  cleanup(args) {
    const before = cacheStats(this.home, { now: this.now() })
    const active = [...this.jobs.values()].filter((job) => job.running).map((job) => job.key)
    const result = pruneCache(this.home, {
      all: args.all === true,
      olderThanDays: args.olderThanDays,
      maxBytes: Number(args.maxBytes) > 0 ? Number(args.maxBytes) : MAX_CACHE_BYTES,
      protect: active,
      now: this.now(),
    })
    return {
      ok: true,
      action: 'cleanup',
      removed: result.removed,
      freed: result.freed,
      remainingBytes: result.remainingBytes,
      text: [
        'media cleanup',
        `removed: ${result.removed} entries · freed ${formatBytes(result.freed)}`,
        `cache: ${formatBytes(result.remainingBytes)} left in ${before.root}`,
        active.length > 0 ? `kept: ${active.length} active download(s)` : '',
      ].filter(Boolean).join('\n'),
    }
  }
}

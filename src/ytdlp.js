import { chmodSync, createReadStream, existsSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { downloadWithResume, extractArchive, findBinary, runCommand } from './gh.js'
import { moveIntoPlace } from './swap.js'

/**
 * Managed `yt-dlp`, next to the managed `gh` and `ffmpeg`.
 *
 * Online video is the one part of the media lane that is not already covered by
 * ffmpeg: yt-dlp resolves Bilibili, YouTube and direct HTTP media, lists the
 * subtitle tracks, and downloads with HTTP Range resume. It ships as a single
 * self-contained Windows executable, so the install is a small archive next to
 * the other managed tools rather than a Python environment.
 *
 * The pin is deliberate. A YouTube extractor changes often enough that the
 * binary will eventually be stale, but an unpinned "download latest" install is
 * not reproducible and cannot be verified; a plugin update moves the pin. The
 * archive hash is checked before extraction, and the staged executable answers
 * `--version` before it replaces a working copy.
 */

const DOWNLOAD_TIMEOUT_MS = 20 * 60_000
const EXTRACT_TIMEOUT_MS = 10 * 60_000
const VERIFY_TIMEOUT_MS = 30_000

export const YTDLP_VERSION = '2026.11.23'
export const YTDLP_SOURCE = 'https://github.com/yt-dlp/yt-dlp'

/**
 * The release archive and the exact bytes it carries. The `win32-x64` entry is
 * the only platform this plugin can manage today; every other platform uses a
 * copy already on PATH.
 */
const ASSETS = {
  'win32-x64': {
    url: `https://github.com/yt-dlp/yt-dlp/releases/download/${YTDLP_VERSION}/yt-dlp_win.zip`,
    file: 'yt-dlp_win.zip',
    kind: 'zip',
    bytes: 23918721,
    sha256: '824860984b96ca01de09f98f7bfd74ed7bbdce72a3340b51af8b9dc5ee037a5f',
    binary: 'yt-dlp.exe',
  },
}

/** `<toolsPath>/yt-dlp`: the managed component's own directory. */
export function ytdlpRoot(root) {
  return join(root, 'yt-dlp')
}

export function ytdlpBinDir(root) {
  return ytdlpRoot(root)
}

/** The pinned archive for this platform/arch, or null when no build exists. */
export function ytdlpAsset(platform = process.platform, arch = process.arch) {
  const asset = ASSETS[`${platform}-${arch}`]
  return asset ? { ...asset } : null
}

export function ytdlpBinaryName(platform = process.platform) {
  return platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'
}

/** First `yt-dlp` on PATH, without running it. */
export function systemYtdlp(platform = process.platform, envPath = process.env.PATH) {
  const file = ytdlpBinaryName(platform)
  const separator = platform === 'win32' ? ';' : ':'
  for (const dir of String(envPath || '').split(separator)) {
    if (!dir) continue
    const candidate = join(dir, file)
    try {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
    } catch {
      // An unreadable PATH entry is not a candidate.
    }
  }
  return null
}

/** Managed copy first, then PATH: the same precedence the other managed tools use. */
export function resolveYtdlp(root, { platform = process.platform, envPath = process.env.PATH } = {}) {
  const managed = join(ytdlpBinDir(root), ytdlpBinaryName(platform))
  try {
    if (existsSync(managed) && statSync(managed).isFile()) return { path: managed, managed: true }
  } catch {
    // Fall through to the PATH copy.
  }
  const found = systemYtdlp(platform, envPath)
  return found ? { path: found, managed: false } : null
}

/** `2026.11.23` from a `--version` line; anything else is not a version. */
export function parseYtdlpVersion(output) {
  const match = /(\d{4}\.\d{2}\.\d{2}(?:\.\d+)?)/.exec(String(output || ''))
  return match ? match[1] : null
}

const versionCache = new Map()

async function probeVersion(path, run, timeoutMs = VERIFY_TIMEOUT_MS) {
  let stamp = null
  try {
    const info = statSync(path)
    stamp = `${info.size}:${info.mtimeMs}`
  } catch {
    return null
  }
  const cached = versionCache.get(path)
  if (cached && cached.stamp === stamp) return cached.version
  const result = await run(path, ['--version'], { timeoutMs })
  if (result.code !== 0) return null
  const version = parseYtdlpVersion(`${result.stdout}${result.stderr}`)
  versionCache.set(path, { stamp, version })
  return version
}

const jobs = new Map()

function jobKey(root) {
  return join(root)
}

/** Whether an install is in flight; the shared tools-root migration reads this. */
export function ytdlpDownloadRunning(root) {
  return jobs.get(jobKey(root))?.running === true
}

/** Abort a running install when the plugin unloads. */
export function stopYtdlpDownload(root) {
  const job = jobs.get(jobKey(root))
  if (!job || !job.running) return false
  try {
    job.controller.abort(new Error('yt-dlp install stopped'))
  } catch {
    // The abort is best effort; the job reports the error below.
  }
  return true
}

/** The `.part` file a resumed download continues from. */
function partPath(root, asset) {
  return join(ytdlpRoot(root), 'download', `${asset.file}.part`)
}

/** Streaming SHA-256, used after a complete archive lands. */
export async function sha256File(path) {
  const hash = createHash('sha256')
  await new Promise((resolve, reject) => {
    const stream = createReadStream(path)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', reject)
    stream.on('end', resolve)
  })
  return hash.digest('hex')
}

/**
 * What the tool reports: managed or PATH copy, its version, and the state of the
 * last managed download.
 */
export async function ytdlpStatus(root, {
  platform = process.platform,
  arch = process.arch,
  envPath = process.env.PATH,
  run = runCommand,
} = {}) {
  const asset = ytdlpAsset(platform, arch)
  const job = jobs.get(jobKey(root)) || null
  const managed = join(ytdlpBinDir(root), ytdlpBinaryName(platform))
  const hasManaged = existsSync(managed)
  // A failed job keeps the component "not installed" even when bytes remain on
  // disk, so a retry starts from a clean state instead of reporting success.
  const installed = hasManaged && !job?.error
  const system = installed ? null : systemYtdlp(platform, envPath)
  const version = installed
    ? await probeVersion(managed, run)
    : system ? await probeVersion(system, run) : null
  const partBytes = asset && existsSync(partPath(root, asset)) ? statSync(partPath(root, asset)).size : 0
  let state = 'missing'
  if (job?.running) state = 'downloading'
  else if (installed) state = 'installed'
  else if (job?.error) state = 'error'
  else if (system) state = 'system'
  else if (partBytes > 0) state = 'partial'
  const received = job?.running ? job.received : partBytes
  const total = job?.running ? job.total ?? asset?.bytes ?? null : null
  return {
    id: 'yt-dlp',
    name: 'yt-dlp',
    version: YTDLP_VERSION,
    source: YTDLP_SOURCE,
    supported: Boolean(asset),
    platform,
    state,
    installed,
    system: system !== null,
    systemPath: system,
    path: installed ? managed : system,
    sourceKind: installed ? 'managed' : system ? 'system' : null,
    toolVersion: version,
    received,
    total,
    percent: total ? Math.min(100, Math.round((received / total) * 1000) / 10) : null,
    error: job?.error || null,
    installDir: ytdlpRoot(root),
    file: asset?.file || null,
    url: asset?.url || null,
  }
}

function prune(root) {
  for (const dir of [join(ytdlpRoot(root), 'download'), join(root, '.staging', 'yt-dlp')]) {
    try {
      if (existsSync(dir)) rmSync(dir, { recursive: true, force: true })
    } catch {
      // Leftovers are harmless; the next install replaces them.
    }
  }
}

/**
 * Move the staged tree into place, probe the new executable, and restore the
 * previous tree if anything fails. Both renames go through `moveIntoPlace`:
 * Windows reports a tree that is still being scanned as `EPERM`, so the swap
 * retries and finally copies instead of failing the install.
 */
async function swapTree(root, stagedDir, platform, run) {
  const finalDir = ytdlpRoot(root)
  const backup = `${finalDir}.old-${process.pid}-${Date.now()}`
  let moved = false
  try {
    if (existsSync(finalDir)) await moveIntoPlace(finalDir, backup)
    await moveIntoPlace(stagedDir, finalDir)
    moved = true
    const binary = join(finalDir, ytdlpBinaryName(platform))
    const check = await run(binary, ['--version'], { timeoutMs: VERIFY_TIMEOUT_MS })
    if (check.code !== 0) {
      throw new Error(`yt-dlp failed its probe after install: ${`${check.stderr}${check.stdout}`.trim().slice(-300) || `exit ${check.code}`}`)
    }
    const installedVersion = parseYtdlpVersion(`${check.stdout}${check.stderr}`)
    if (installedVersion !== YTDLP_VERSION) {
      throw new Error(`yt-dlp answered ${installedVersion || 'an unknown version'} after installing ${YTDLP_VERSION}`)
    }
    if (existsSync(backup)) {
      try {
        rmSync(backup, { recursive: true, force: true })
      } catch {
        // Keep the verified install; the next install replaces the stale backup.
      }
    }
  } catch (error) {
    try {
      if (moved && existsSync(finalDir)) rmSync(finalDir, { recursive: true, force: true })
    } catch {
      // Keep restoring the old tree even if the new one is locked.
    }
    try {
      if (existsSync(backup)) await moveIntoPlace(backup, finalDir)
    } catch {
      // Best effort; the caller still reports the install error.
    }
    throw error
  }
}

/**
 * Download, extract and install in the background; return the status at once.
 * The caller polls {@link ytdlpStatus} for progress and the outcome.
 */
export async function startYtdlpDownload(root, {
  platform = process.platform,
  arch = process.arch,
  force = false,
  run = runCommand,
  fetchImpl = fetch,
} = {}) {
  const asset = ytdlpAsset(platform, arch)
  if (!asset) throw new Error(`no managed yt-dlp build for ${platform}/${arch}; install it on PATH instead`)
  const key = jobKey(root)
  const current = jobs.get(key)
  if (current?.running) return ytdlpStatus(root, { platform, arch, run })
  if (!force) {
    const currentStatus = await ytdlpStatus(root, { platform, arch, run })
    if (currentStatus.installed) return currentStatus
  }
  const job = {
    running: true,
    received: 0,
    total: asset.bytes,
    error: null,
    controller: new AbortController(),
  }
  jobs.set(key, job)
  const downloadDir = join(ytdlpRoot(root), 'download')
  const part = partPath(root, asset)
  const archive = join(downloadDir, asset.file)
  const controller = job.controller
  const timer = setTimeout(() => {
    controller.abort(new Error('download timed out after 20 minutes'))
  }, DOWNLOAD_TIMEOUT_MS)
  if (typeof timer.unref === 'function') timer.unref()

  void (async () => {
    mkdirSync(downloadDir, { recursive: true })
    if (!existsSync(archive) || force) {
      await downloadWithResume({
        url: asset.url,
        partPath: part,
        signal: controller.signal,
        expectedBytes: asset.bytes,
        fetchImpl,
        onProgress: (progress) => {
          job.received = progress.received
          job.total = progress.total ?? asset.bytes
        },
      })
      await moveIntoPlace(part, archive)
    }
    const digest = await sha256File(archive)
    if (digest !== asset.sha256) {
      try {
        rmSync(archive, { force: true })
      } catch {
        // The next attempt downloads again; the mismatch is the reported error.
      }
      throw new Error(`yt-dlp archive failed its SHA-256 check (${digest})`)
    }
    const staging = join(root, '.staging', 'yt-dlp')
    const unpacked = join(staging, 'unpacked')
    rmSync(staging, { recursive: true, force: true })
    let tree
    try {
      await extractArchive(archive, unpacked, asset.kind, platform, run)
      const found = findBinary(unpacked, asset.binary)
      if (!found) throw new Error(`the archive did not contain ${asset.binary}`)
      tree = join(staging, 'tree')
      mkdirSync(tree, { recursive: true })
      // Keep the executable's directory layout: copy the whole unpacked tree is
      // unnecessary for a one-file release, but the binary must sit at the root
      // so the install path stays `<root>/yt-dlp/yt-dlp.exe`.
      const target = join(tree, asset.binary)
      await moveIntoPlace(found, target)
      if (platform !== 'win32') chmodSync(target, 0o755)
      const check = await run(target, ['--version'], { timeoutMs: VERIFY_TIMEOUT_MS })
      if (check.code !== 0) {
        throw new Error(`yt-dlp staged probe failed: ${`${check.stderr}${check.stdout}`.trim().slice(-300) || `exit ${check.code}`}`)
      }
      const stagedVersion = parseYtdlpVersion(`${check.stdout}${check.stderr}`)
      if (stagedVersion !== YTDLP_VERSION) {
        throw new Error(`the archive carried yt-dlp ${stagedVersion || 'without a version'}, expected ${YTDLP_VERSION}`)
      }
    } catch (error) {
      try {
        rmSync(archive, { force: true })
      } catch {
        // Best effort; the caller still reports the extraction error.
      }
      throw error
    }
    await swapTree(root, tree, platform, run)
    prune(root)
  })().catch((error) => {
    job.error = error instanceof Error ? error.message : String(error)
  }).finally(() => {
    clearTimeout(timer)
    job.running = false
  })
  return ytdlpStatus(root, { platform, arch, run })
}

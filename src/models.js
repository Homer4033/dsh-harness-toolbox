import { existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { downloadWithResume } from './gh.js'

/**
 * Local models this plugin can fetch for the user.
 *
 * FLUX.2 [klein] 4B is the distilled 4-step variant (guidance 1.0, ~13GB VRAM);
 * the `-base-4B` repo next door needs ~50 steps and is meant for fine-tuning.
 * The repo is ungated and Apache-2.0, so an anonymous `resolve/main` download
 * works. Only the diffusers pipeline is pinned: the repo also ships a duplicate
 * single-file transformer (`flux-2-klein-4b.safetensors`, same 7.75GB) and three
 * preview JPEGs, which would add ~7.8GB for nothing. Sizes are the LFS sizes from
 * the Hugging Face tree API and double as the install check.
 *
 * The DeepSeek entry is the single-file GGUF Q4_K_M build of the Heretic
 * abliteration (Apache-2.0): ~5.8GB of weights, the usual fit for an 8GB card.
 * The repo also carries the separate mmproj / F16 / larger quant files and a
 * README; only the Q4_K_M GGUF is pinned, so the download stays text-only and
 * small. ModelScope has no mirror of this community repo, so the endpoint list
 * falls through to hf-mirror for every file.
 *
 * The Qwen4 entry is the community abliteration of Qwen4-35B-A3B (Apache-2.0),
 * a ~56B-parameter MoE: ~35B main weights plus the ~20.5B-parameter Engram
 * (per-layer n-gram embedding) table, all bundled into the same GGUF. Even its
 * smallest quant is ~30GiB, so it is not an 8GB-VRAM model by itself — it needs
 * 32GB of system RAM and MoE expert offload, plus a llama.cpp build with Qwen4
 * support (mainline since ggml-org/llama.cpp#33626). Only the IQ4_XS GGUF is
 * pinned; the repo's Q2_K/Q4_K_M/Q5/Q6/Q8, mmproj and MTP files are skipped.
 * ModelScope has no mirror of this community repo either, so the whole 30.3GiB
 * falls through to hf-mirror.
 */
export const MODELS = {
  'flux2-klein-4b': {
    id: 'flux2-klein-4b',
    name: 'FLUX.2 [klein] 4B',
    detail: '4-step distilled · guidance 1.0 · Apache-2.0',
    repo: 'black-forest-labs/FLUX.2-klein-4B',
    license: 'Apache-2.0',
    files: [
      { path: 'model_index.json', size: 446 },
      { path: 'transformer/config.json', size: 541 },
      { path: 'transformer/diffusion_pytorch_model.safetensors', size: 7751109744 },
      { path: 'text_encoder/config.json', size: 1536 },
      { path: 'text_encoder/generation_config.json', size: 214 },
      { path: 'text_encoder/model.safetensors.index.json', size: 32855 },
      { path: 'text_encoder/model-00001-of-00002.safetensors', size: 4967215360 },
      { path: 'text_encoder/model-00002-of-00002.safetensors', size: 3077766632 },
      { path: 'vae/config.json', size: 821 },
      { path: 'vae/diffusion_pytorch_model.safetensors', size: 168120878 },
      { path: 'scheduler/scheduler_config.json', size: 486 },
      { path: 'tokenizer/added_tokens.json', size: 707 },
      { path: 'tokenizer/chat_template.jinja', size: 4168 },
      { path: 'tokenizer/merges.txt', size: 1671853 },
      { path: 'tokenizer/special_tokens_map.json', size: 613 },
      { path: 'tokenizer/tokenizer.json', size: 11422654 },
      { path: 'tokenizer/tokenizer_config.json', size: 5404 },
      { path: 'tokenizer/vocab.json', size: 2776833 },
    ],
  },
  'deepseek-v4-pro-qwen3.5-9b-heretic-gguf': {
    id: 'deepseek-v4-pro-qwen3.5-9b-heretic-gguf',
    name: 'DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic',
    detail: 'GGUF Q4_K_M · 8 GB VRAM · Apache-2.0',
    repo: 'mradermacher/DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic-GGUF',
    license: 'Apache-2.0',
    files: [
      { path: 'DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic.Q4_K_M.gguf', size: 5780092768 },
    ],
  },
  'qwen4-35b-a3b-uncensored-gguf': {
    id: 'qwen4-35b-a3b-uncensored-gguf',
    name: 'Qwen4-35B-A3B-Uncensored',
    detail: 'GGUF IQ4_XS · 30.3 GiB · Apache-2.0',
    repo: 'benthecarman/Qwen4-35B-A3B-uncensored-GGUF',
    license: 'Apache-2.0',
    files: [
      { path: 'Qwen4-35B-A3B-uncensored-IQ4_XS.gguf', size: 32556794656 },
    ],
  },
}

export const MODEL_IDS = Object.keys(MODELS)

/** Models live in their own folder below the download root, next to gh/git/… */
export function modelDir(root, id) {
  return join(root, 'models', id)
}

export function modelSpec(id) {
  return Object.prototype.hasOwnProperty.call(MODELS, id) ? MODELS[id] : null
}

/**
 * Where a model file can be fetched from, in order. Each endpoint carries its own
 * revision: Hugging Face serves `/resolve/main/`, ModelScope serves
 * `/models/<repo>/resolve/master/`.
 *
 * `huggingface.co` is blocked on many networks (mainland China answers
 * `fetch failed` / `ENOTFOUND`), which is what the first release shipped and what
 * users hit. `hf-mirror.com` speaks the upstream URL scheme and works, but large
 * files are served through `cas-bridge.xethub.hf.co` and measured at ~150KB/s
 * here — a 16GB download that would take a full day. ModelScope (which carries
 * the official Black Forest Labs mirror of this repo, file-for-file and
 * byte-for-byte) answered at ~38MB/s on the same machine, so it goes first and
 * the two Hugging Face hosts stay behind it. Override with `DSH_HF_ENDPOINT`
 * (e.g. a corporate mirror) — it is tried first as an upstream-shaped host.
 */
export const MODEL_ENDPOINTS = [
  { host: 'modelscope.cn', base: 'https://modelscope.cn/models', revision: 'master' },
  { host: 'hf-mirror.com', base: 'https://hf-mirror.com', revision: 'main' },
  { host: 'huggingface.co', base: 'https://huggingface.co', revision: 'main' },
]

function hostOf(url) {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

function modelEndpoints() {
  const override = String(process.env.DSH_HF_ENDPOINT || '').trim().replace(/\/+$/, '')
  if (!/^https?:\/\/[^/]+/i.test(override)) return MODEL_ENDPOINTS
  return [
    { host: hostOf(override), base: override, revision: 'main' },
    ...MODEL_ENDPOINTS.filter((endpoint) => endpoint.base !== override),
  ]
}

/** `endpoint` is an endpoint object, or a bare base URL (upstream-shaped). */
export function modelFileUrl(id, path, endpoint = modelEndpoints()[0]) {
  const spec = modelSpec(id)
  if (!spec) throw new Error(`unknown model: ${id}`)
  const base = typeof endpoint === 'string' ? endpoint : endpoint.base
  const revision = typeof endpoint === 'string' ? 'main' : endpoint.revision || 'main'
  return `${base}/${spec.repo}/resolve/${revision}/${path}`
}

/** Every URL a file can come from, in the order they are tried. */
export function modelFileUrls(id, path) {
  return modelEndpoints().map((endpoint) => modelFileUrl(id, path, endpoint))
}

/**
 * `fetch failed` alone tells the user nothing. Node hides the real socket / DNS
 * error in `cause`, so surface its code (`ENOTFOUND`, `ECONNREFUSED`, …).
 */
function describeDownloadError(error) {
  const message = error instanceof Error ? error.message : String(error)
  const code = (error && error.cause && error.cause.code) || (error && error.code)
  return code && !String(message).includes(code) ? `${message} (${code})` : message
}

export function modelTotalBytes(id) {
  const spec = modelSpec(id)
  return spec ? spec.files.reduce((sum, file) => sum + file.size, 0) : 0
}

const downloads = new Map()

function jobKey(root, id) {
  return root + '\u0000' + id
}

/** Minimum gap between rate samples; a chunk arrives tens of times per second. */
const SPEED_SAMPLE_MS = 250

/**
 * Fold one progress report into the job's live rate. The exponential average
 * (60% previous / 40% newest interval) keeps one slow chunk from making the
 * number jump, and samples closer than {@link SPEED_SAMPLE_MS} only refresh
 * `received` so the rate is measured over a usable interval.
 */
function sampleSpeed(job, received, now = Date.now()) {
  job.received = received
  if (!job.sampledAt) {
    job.sampledAt = now
    job.sampledBytes = received
    return
  }
  const elapsed = now - job.sampledAt
  if (elapsed < SPEED_SAMPLE_MS) return
  const instant = Math.max(0, ((received - job.sampledBytes) * 1000) / elapsed)
  job.speed = job.speed > 0 ? job.speed * 0.6 + instant * 0.4 : instant
  job.sampledAt = now
  job.sampledBytes = received
}

/** Whether a model below this root is downloading right now. */
export function modelDownloadRunning(root) {
  for (const [key, job] of downloads) {
    if (job.running && key.startsWith(root + '\u0000')) return true
  }
  return false
}

function fileSize(stat, path) {
  try {
    return stat(path).size
  } catch {
    return null
  }
}

function isFolder(stat, path) {
  try {
    return stat(path).isDirectory() === true
  } catch {
    return false
  }
}

/**
 * State of one model below `root`: which pinned files are already complete, how
 * many bytes are on disk, and the live download (if any). A file counts only
 * when its size matches the pinned size exactly — that is the integrity check
 * the resume downloader guarantees, without hashing 16GB on every panel open.
 */
export function modelStatus(root, id, { fs = {} } = {}) {
  const spec = modelSpec(id)
  if (!spec) return null
  const stat = fs.statSync || statSync
  const exists = fs.existsSync || existsSync
  const dir = modelDir(root, id)
  const job = downloads.get(jobKey(root, id))
  const files = spec.files.map((file) => {
    const target = join(dir, file.path)
    const size = fileSize(stat, target)
    return { path: file.path, size: file.size, present: size === file.size }
  })
  const done = files.filter((file) => file.present)
  const bytes = done.reduce((sum, file) => sum + file.size, 0)
  const total = spec.files.reduce((sum, file) => sum + file.size, 0)
  const installed = done.length === files.length
  const partial = !installed && (exists(dir) || (job && job.running) || bytes > 0)
  const liveBytes = job && job.running ? bytes - (job.fileBytes || 0) + (job.received || 0) : bytes
  // A live rate only means something while the job is running and the last
  // sample is recent: a stalled download must fall back to 0, not keep showing
  // the speed it had before the socket stopped answering.
  const speedFresh = Boolean(job && job.running && job.sampledAt && Date.now() - job.sampledAt < 5000)
  return {
    id: spec.id,
    name: spec.name,
    detail: spec.detail,
    repo: spec.repo,
    license: spec.license,
    state: installed ? 'installed' : partial ? 'partial' : 'missing',
    installed,
    dir,
    // The page does not print the path; this is the folder its 「打开文件目录」
    // button opens, and null keeps that button disabled until the model starts.
    folder: exists(dir) && isFolder(stat, dir) ? dir : null,
    bytes: installed ? total : Math.max(0, Math.min(total, liveBytes)),
    total,
    percent: total > 0 ? Math.min(100, Math.round((Math.max(0, Math.min(total, liveBytes)) / total) * 100)) : 0,
    files: done.length,
    fileCount: files.length,
    running: Boolean(job && job.running),
    speed: speedFresh ? Math.round(job.speed) : 0,
    file: job && job.running ? job.file : null,
    error: job && job.error ? job.error : null,
  }
}

export function modelsStatus(root, options = {}) {
  return {
    path: join(root, 'models'),
    models: MODEL_IDS.map((id) => modelStatus(root, id, options)).filter(Boolean),
    running: modelDownloadRunning(root),
  }
}

/**
 * Fetch every missing file of one model, resuming each from its `.part` file.
 * Only one job per model at a time; a failure keeps the `.part` files, and the
 * next start continues from their byte offsets instead of refetching ~16GB.
 * Downloaded files are renamed into place only when the downloader reports the
 * pinned length, so a short body never becomes part of the model.
 *
 * Each file walks {@link MODEL_ENDPOINTS} until one host delivers it: a blocked
 * host is a dead end, not a reason to fail a 16GB download. The `.part` file is
 * shared across hosts (the bytes are the same), so switching from the mirror to
 * upstream still resumes instead of starting over.
 */
export async function startModelDownload(root, id, { fetchImpl = fetch, signal, files = null, retries } = {}) {
  const spec = modelSpec(id)
  if (!spec) {
    const error = new Error(`unknown model: ${id}`)
    error.status = 404
    throw error
  }
  // `files` is a test seam: the pinned list is ~16GB, so the download path is
  // exercised with small stand-ins while the production list never changes.
  const list = Array.isArray(files) && files.length > 0 ? files : spec.files
  const key = jobKey(root, id)
  if (downloads.get(key)?.running) {
    const error = new Error(`${spec.name} is already downloading`)
    error.status = 409
    throw error
  }
  const job = { running: true, file: null, fileBytes: 0, received: 0, speed: 0, sampledAt: 0, sampledBytes: 0, error: null }
  downloads.set(key, job)
  const dir = modelDir(root, id)
  try {
    for (const file of list) {
      const target = join(dir, file.path)
      const part = target + '.part'
      if (fileSize(statSync, target) === file.size) {
        job.fileBytes += file.size
        continue
      }
      mkdirSync(dirname(target), { recursive: true })
      job.file = file.path
      job.received = 0
      job.speed = 0
      job.sampledAt = 0
      job.sampledBytes = 0
      // A `.part` left over from an older attempt may be short or long; the
      // downloader handles the 416 restart, so no extra bookkeeping is needed.
      const problems = []
      let delivered = false
      for (const url of modelFileUrls(id, file.path)) {
        try {
          await downloadWithResume({
            url,
            partPath: part,
            fetchImpl,
            signal,
            retries,
            expectedBytes: file.size,
            onProgress: (progress) => {
              // The downloader reports every chunk; fold those samples into a
              // smoothed rate so the row can show bytes/s instead of a percent
              // that sits at 0 for the first few hundred megabytes.
              sampleSpeed(job, Number(progress && progress.received) || 0)
            },
          })
          delivered = true
          break
        } catch (error) {
          if (signal?.aborted) throw error
          problems.push(`${hostOf(url)}: ${describeDownloadError(error)}`)
        }
      }
      if (!delivered) {
        const error = new Error(`下载失败 / download failed — ${problems.join('; ')}`)
        error.status = 502
        throw error
      }
      // `hf-mirror.com` sometimes omits `content-length` on small files, so the
      // downloader cannot spot a short body on its own; never rename a file that
      // is not exactly the pinned size (the status check would keep retrying it,
      // and a truncated transformer would surface as a mysterious load error).
      const written = fileSize(statSync, part)
      if (written !== file.size) {
        const error = new Error(`${file.path}: expected ${file.size} bytes, got ${written == null ? 0 : written}`)
        error.shortRead = true
        throw error
      }
      renameSync(part, target)
      job.fileBytes += file.size
      job.received = 0
      job.file = null
    }
    job.file = null
    job.received = 0
    return modelStatus(root, id)
  } catch (error) {
    job.error = error instanceof Error ? error.message : String(error)
    throw error
  } finally {
    job.running = false
    if (job.error) job.file = null
  }
}

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { MODELS, modelDir } from './models.js'

/**
 * The one local model this page can host. The provider row in
 * `cordis.patch.yml` points at the same port and alias, so the two constants
 * must move together: DSH calls llama-server through that route, and the panel
 * starts exactly that server.
 */
export const LOCAL_MODEL_ID = 'deepseek-v4-pro-qwen3.5-9b-heretic-gguf'
export const LOCAL_PROVIDER = 'local-llama'
export const LOCAL_MODEL_ALIAS = 'deepseek-v4-pro-qwen3.5-9b-heretic'
export const LOCAL_MODEL_NAME = 'DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic (local)'
export const LOCAL_PORT = 11435
/**
 * Default server context. 8192 (3.16.0) could not even hold a DSH request: a
 * session's system prompt plus tool schemas is ~17.9k tokens, so llama-server
 * answered `exceed_context_size_error` before the model saw the question.
 * 65536 (3.16.4) also leaves room for official compaction: its 65,536-token
 * headroom cannot fit a 32,768-token window at all, so no tier could ever fire
 * there. Measured on this 8 GB card: 65536 loads (Vulkan backend, KV spills to
 * host memory, slower than 32k), 131072 is the supported maximum.
 */
export const LOCAL_CONTEXT = 65536
/** The 3.16.1 default; a stored value equal to it is migrated on read. */
export const LOCAL_CONTEXT_LEGACY = 32768
/** Bounds for the configurable window: below this a DSH prompt cannot fit. */
export const LOCAL_CONTEXT_MIN = 8192
export const LOCAL_CONTEXT_MAX = 131072
/**
 * Output budget the route advertises for this model (3.16.11). 4096 was enough
 * for prose but not for a thinking turn: measured on the shipped GGUF, a
 * planning-style answer spent 7.7k characters inside `thinking` and hit the cap
 * before the answer started, so `content` came back empty. 8192 leaves room for
 * that reasoning while still staying a small fraction of the 65,536 window.
 */
export const LOCAL_MAX_TOKENS = 8192
export const LOCAL_ENDPOINT = `http://127.0.0.1:${LOCAL_PORT}/v1`
/**
 * Sampling hardening for long chats (3.16.4). llama-server defaults to no
 * repetition penalty, and this 9B model starts echoing itself once a chat gets
 * long; 1.1 over the last 256 tokens breaks the loop without flattening answers.
 */
export const LOCAL_REPEAT_PENALTY = 1.1
export const LOCAL_REPEAT_LAST_N = 256
/**
 * DRY sampling (3.16.5, weakened in 3.16.11). The repeat penalty above only
 * looks at single tokens; a 9B model on a long chat can still lock into a
 * repeated *phrase*. DRY penalises repeated multi-token sequences, which is what
 * a "复读" loop is. 0.8 with `allowed_length 2` turned out to be too aggressive
 * for code: greedy turns wrote a wrong recursion, announced the mistake and
 * rewrote the whole function, byte-identically on every run. Measured on the
 * shipped GGUF at temperature 0: 0.8/2 → 1004 characters, 3 definitions, the
 * self-correction loop; 0.4/2 → 521, 0.4/3 → 526, off → 479, all without the
 * loop. 0.4/3 keeps the n-gram stop for prose loops while leaving a 3-token
 * run (the usual width of a code idiom) alone. Supported by the llama.cpp build
 * this machine runs (1.0.0-dev, 12602), including per-request overrides.
 */
export const LOCAL_DRY_MULTIPLIER = 0.4
export const LOCAL_DRY_BASE = 1.75
export const LOCAL_DRY_ALLOWED_LENGTH = 3
/**
 * How far back DRY looks for a repeated sequence (3.16.12: 1024). 256 only sees
 * the current turn, which is why a 100-turn role-play could re-emit the whole
 * monologue it wrote two turns earlier (turn 68 repeated ~80% of turn 66's
 * 14-char shingles). Replaying that exact context at temperature 0.8: the 256
 * window echoed 27–28% on both runs, a 1024 window echoed 0% on all four runs
 * (with and without the wider repeat window). Long enough to catch the previous
 * two replies, short enough that recurring names are not punished on their own.
 */
export const LOCAL_DRY_PENALTY_LAST_N = 1024
/**
 * Extra pressure headroom the local route keeps below the window. The official
 * default is 65,536 tokens, which no local window can afford; the local route
 * instead reserves this much for the next request (the system prompt plus tool
 * schemas alone are ~18k) and lets the rest of the window reach the trigger.
 */
export const LOCAL_COMPACTION_HEADROOM = 24576
/** Smallest headroom worth writing: below this the pressure budget collapses. */
export const LOCAL_COMPACTION_FLOOR = 4096

/**
 * Qwen4-35B-A3B-Uncensored (3.18.0): the second local model, on its own port.
 * The shipped 8GB card hosts one of the two at a time, so starting this row
 * stops the 9B first. Its experts cannot fit in VRAM at all, hence
 * `--n-cpu-moe 99`; the KV cache is quantized because the host has 16GB of RAM
 * and the window stays smaller than the 9B's. Thinking goes through the same
 * qwen-chat-template switch, but the sampling penalties the 9B needs are not
 * wanted here: the 100-turn role-play run on this GGUF had zero repetition
 * flags, and DRY would flatten creative writing.
 */
export const QWEN4_MODEL_ID = 'qwen4-35b-a3b-uncensored-gguf'
export const QWEN4_PROVIDER = 'local-qwen4'
export const QWEN4_MODEL_ALIAS = 'qwen4-35b-a3b-uncensored'
export const QWEN4_MODEL_NAME = 'Qwen4-35B-A3B-Uncensored (local)'
export const QWEN4_PORT = 11436
export const QWEN4_CONTEXT = 32768
export const QWEN4_CONTEXT_MIN = 8192
export const QWEN4_CONTEXT_MAX = 65536
export const QWEN4_ENDPOINT = `http://127.0.0.1:${QWEN4_PORT}/v1`

/**
 * The local models this page can host, in row order. Each spec owns the whole
 * launch contract: the pinned GGUF (a {@link MODELS} id), the route it is
 * registered under, its port, default window and the extra llama-server flags.
 * The runtime, the registration and the panel all read this list, so a third
 * model is an entry, never another code path.
 */
export const LOCAL_MODELS = [
  {
    key: 'deepseek',
    displayName: 'llama.cpp (local)',
    modelId: LOCAL_MODEL_ID,
    provider: LOCAL_PROVIDER,
    alias: LOCAL_MODEL_ALIAS,
    name: LOCAL_MODEL_NAME,
    port: LOCAL_PORT,
    endpoint: LOCAL_ENDPOINT,
    context: LOCAL_CONTEXT,
    contextLegacy: LOCAL_CONTEXT_LEGACY,
    contextMin: LOCAL_CONTEXT_MIN,
    contextMax: LOCAL_CONTEXT_MAX,
    maxTokens: LOCAL_MAX_TOKENS,
    // pi-ai defaults to a 300s stream idle timeout; a cold 18k-token prompt on
    // this 9B fits, Qwen4 needs the bigger budget below.
    streamIdleMs: 600000,
    args: [
      '--repeat-penalty', String(LOCAL_REPEAT_PENALTY),
      '--repeat-last-n', String(LOCAL_REPEAT_LAST_N),
      '--dry-multiplier', String(LOCAL_DRY_MULTIPLIER),
      '--dry-base', String(LOCAL_DRY_BASE),
      '--dry-allowed-length', String(LOCAL_DRY_ALLOWED_LENGTH),
      '--dry-penalty-last-n', String(LOCAL_DRY_PENALTY_LAST_N),
      '--no-context-shift',
    ],
  },
  {
    key: 'qwen4',
    displayName: 'llama.cpp (local Qwen4)',
    modelId: QWEN4_MODEL_ID,
    provider: QWEN4_PROVIDER,
    alias: QWEN4_MODEL_ALIAS,
    name: QWEN4_MODEL_NAME,
    port: QWEN4_PORT,
    endpoint: QWEN4_ENDPOINT,
    context: QWEN4_CONTEXT,
    contextLegacy: 0,
    contextMin: QWEN4_CONTEXT_MIN,
    contextMax: QWEN4_CONTEXT_MAX,
    maxTokens: LOCAL_MAX_TOKENS,
    // Measured prefill on the 8GB/16GB host: ~46 tok/s, so DSH's ~18k system
    // prompt takes ~6.5 minutes before the first token — above pi-ai's 300s
    // default idle timeout. 15 minutes leaves room for a cold load plus that
    // prefill without making a real hang wait forever.
    streamIdleMs: 900000,
    args: [
      '--n-cpu-moe', '99',
      '-fa', 'on',
      '-ctk', 'q8_0',
      '-ctv', 'q8_0',
      '--repeat-penalty', '1.0',
      '--no-context-shift',
    ],
  },
]
export const DEFAULT_LOCAL_MODEL = LOCAL_MODELS[0]

/** The spec a panel key names, or null. */
export function localModelSpec(key) {
  return LOCAL_MODELS.find((model) => model.key === key) || null
}

/**
 * Per-route `headroomTokens` for the local route, derived from its window:
 * the budget shrinks on a small window instead of making the official engine
 * refuse the target (`W − O − headroom` must stay positive), and never grows
 * past {@link LOCAL_COMPACTION_HEADROOM} on a large one.
 */
export function localCompactionHeadroom(contextWindow, spec = DEFAULT_LOCAL_MODEL) {
  const window = normalizeLocalContext(contextWindow, spec.context, spec.contextMin, spec.contextMax)
  const budget = Math.max(LOCAL_COMPACTION_FLOOR, window - spec.maxTokens - LOCAL_COMPACTION_HEADROOM)
  return Math.min(LOCAL_COMPACTION_HEADROOM, budget)
}

/**
 * Coerce one stored context size into the supported range.
 * @param value - raw setting (any JSON type).
 * @param fallback - value used when the input is not a usable integer.
 * @returns an integer between {@link LOCAL_CONTEXT_MIN} and {@link LOCAL_CONTEXT_MAX}.
 */
export function normalizeLocalContext(value, fallback = LOCAL_CONTEXT, min = LOCAL_CONTEXT_MIN, max = LOCAL_CONTEXT_MAX) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  const rounded = Math.round(number)
  if (rounded < min || rounded > max) return fallback
  return rounded
}

/** The pinned GGUF file of one local model, derived from the download manifest. */
export function localModelFile(root, spec = DEFAULT_LOCAL_MODEL) {
  const model = MODELS[spec.modelId]
  if (!model || model.files.length === 0) throw new Error(`unknown local model: ${spec.modelId}`)
  return join(modelDir(root, spec.modelId), model.files[0].path)
}

/**
 * llama.cpp ships `llama-server.exe` on Windows and `llama-server` elsewhere.
 * The plugin does not bundle a build: WinGet / a manual archive / a package
 * manager all place it on PATH, and the panel reports the reason when it is
 * absent instead of downloading another copy of a ~200MB runtime.
 */
export function findLlamaServer(env = process.env, platform = process.platform, exists = existsSync) {
  const names = platform === 'win32' ? ['llama-server.exe', 'llama-server'] : ['llama-server']
  const separator = platform === 'win32' ? ';' : ':'
  for (const dir of String(env.PATH || '').split(separator)) {
    if (!dir) continue
    for (const name of names) {
      const file = join(dir, name)
      if (exists(file)) return file
    }
  }
  return null
}

function fileSize(stat, path) {
  try {
    return stat(path).size
  } catch {
    return null
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Owns one llama-server child. The process is intentionally short-lived and
 * attached to the panel: stopping the plugin or the stop button kills the tree,
 * so a crash in DSH does not leave a hidden 6GB server behind.
 */
export class LocalModelRuntime {
  constructor({
    spec = DEFAULT_LOCAL_MODEL,
    trace = () => {},
    env = process.env,
    platform = process.platform,
    spawnImpl = spawn,
    spawnSyncImpl = spawnSync,
    fetchImpl = fetch,
    exists = existsSync,
    stat = statSync,
    waitMs = 120000,
    pollMs = 500,
    killWaitMs = 5000,
    contextWindow = spec.context,
  } = {}) {
    this.spec = spec
    this.key = spec.key
    this.trace = trace
    this.env = env
    this.platform = platform
    this.spawnImpl = spawnImpl
    this.spawnSyncImpl = spawnSyncImpl
    this.fetchImpl = fetchImpl
    this.exists = exists
    this.stat = stat
    this.waitMs = waitMs
    this.pollMs = pollMs
    this.killWaitMs = killWaitMs
    // A number for a fixed window, or a reader when the panel setting may
    // change between two starts. Read per start, never per request: the server
    // process owns its context for its whole life.
    this.contextWindow = contextWindow
    this.child = null
    this.state = 'stopped'
    this.error = ''
    this.logs = []
    this.starting = null
    this.stopping = false
  }

  get binary() {
    return findLlamaServer(this.env, this.platform, this.exists)
  }

  /** The context size a start would use right now. */
  context() {
    let raw = this.contextWindow
    if (typeof raw === 'function') {
      try {
        raw = raw()
      } catch {
        raw = this.spec.context
      }
    }
    return normalizeLocalContext(raw, this.spec.context, this.spec.contextMin, this.spec.contextMax)
  }

  status(root) {
    const model = localModelFile(root, this.spec)
    const spec = MODELS[this.spec.modelId]
    const size = spec.files[0].size
    const present = fileSize(this.stat, model)
    const modelReady = present === size
    const binary = this.binary
    return {
      key: this.spec.key,
      provider: this.spec.provider,
      modelId: this.spec.alias,
      modelName: this.spec.name,
      endpoint: this.spec.endpoint,
      port: this.spec.port,
      contextWindow: this.context(),
      maxTokens: this.spec.maxTokens,
      model: model,
      modelReady,
      modelBytes: present,
      modelTotal: size,
      binary,
      state: this.state,
      running: this.state === 'running' || this.state === 'starting',
      ready: this.state === 'running',
      error: this.error,
      log: this.logs.slice(-12).join('\n'),
    }
  }

  append(chunk) {
    const text = String(chunk).replace(/\r/g, '')
    for (const line of text.split('\n')) {
      if (!line) continue
      this.logs.push(line)
    }
    if (this.logs.length > 80) this.logs.splice(0, this.logs.length - 80)
  }

  async start(root) {
    if (this.state === 'running') return this.status(root)
    if (this.starting) return this.starting
    this.starting = this.startUnlocked(root).finally(() => {
      this.starting = null
    })
    return this.starting
  }

  async startUnlocked(root) {
    const binary = this.binary
    if (!binary) {
      this.state = 'error'
      this.error = 'llama-server was not found on PATH'
      throw new Error(this.error)
    }
    const model = localModelFile(root, this.spec)
    const manifest = MODELS[this.spec.modelId]
    const size = fileSize(this.stat, model)
    if (size !== manifest.files[0].size) {
      this.state = 'error'
      this.error = `model file is missing or incomplete: ${model}`
      throw new Error(this.error)
    }
    // A second server on this port would answer /v1/models with another alias;
    // fail before spawning instead of waiting two minutes for a load that can
    // never own the port.
    try {
      const probe = await this.fetchImpl(`${this.spec.endpoint}/models`, { signal: AbortSignal.timeout(1200) })
      if (probe.ok) throw new Error(`port ${this.spec.port} is already serving an OpenAI-compatible endpoint`)
    } catch (error) {
      if (error instanceof Error && error.message.startsWith(`port ${this.spec.port}`)) throw error
    }
    this.state = 'starting'
    this.error = ''
    this.logs = []
    this.stopping = false
    const args = [
      '-m', model,
      '--host', '127.0.0.1',
      '--port', String(this.spec.port),
      '-c', String(this.context()),
      '-ngl', '99',
      '--alias', this.spec.alias,
      '--jinja',
      // The per-model sampling and offload flags live on the spec: the 9B wants
      // repeat + DRY against long-chat loops, Qwen4 wants CPU experts and
      // quantized KV instead, and neither belongs to the other model.
      ...this.spec.args,
    ]
    const context = this.context()
    this.trace('local-model:spawn', { binary, model, port: this.spec.port, context })
    let child
    try {
      child = this.spawnImpl(binary, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      this.state = 'error'
      this.error = error instanceof Error ? error.message : String(error)
      throw error
    }
    this.child = child
    child.stdout?.on('data', (chunk) => this.append(chunk))
    child.stderr?.on('data', (chunk) => this.append(chunk))
    const exited = new Promise((resolve) => {
      child.once('exit', (code, signal) => {
        if (this.child === child) this.child = null
        if (this.stopping) {
          this.state = 'stopped'
        } else {
          this.state = 'error'
          this.error = `llama-server exited (${code == null ? signal : code})`
        }
        resolve()
      })
      child.once('error', (error) => {
        if (this.child === child) this.child = null
        this.state = 'error'
        this.error = error instanceof Error ? error.message : String(error)
        resolve()
      })
    })
    const startedAt = Date.now()
    while (Date.now() - startedAt < this.waitMs) {
      if (this.child !== child || child.exitCode !== null) {
        throw new Error(this.error || 'llama-server exited before it was ready')
      }
      try {
        const response = await this.fetchImpl(`${this.spec.endpoint}/models`, { signal: AbortSignal.timeout(1500) })
        if (response.ok) {
          const body = await response.json()
          const ids = Array.isArray(body.data) ? body.data.map((item) => item && item.id) : []
          if (ids.includes(this.spec.alias)) {
            this.state = 'running'
            this.error = ''
            this.trace('local-model:ready', { port: this.spec.port })
            return this.status(root)
          }
        }
      } catch {
        // The server is still loading; the loop owns the timeout.
      }
      await sleep(this.pollMs)
    }
    this.error = `llama-server did not become ready within ${Math.round(this.waitMs / 1000)}s${this.logs.length ? ': ' + this.logs.slice(-3).join(' | ') : ''}`
    await this.stop()
    this.state = 'error'
    throw new Error(this.error)
  }

  async stop(root) {
    const child = this.child
    if (!child) {
      this.state = 'stopped'
      this.error = ''
      this.child = null
      return root ? this.status(root) : undefined
    }
    this.stopping = true
    this.state = 'stopped'
    this.error = ''
    try {
      if (this.platform === 'win32') {
        this.spawnSyncImpl('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
      } else {
        child.kill('SIGTERM')
      }
    } catch {
      try { child.kill('SIGKILL') } catch { /* already gone */ }
    }
    const startedAt = Date.now()
    while (this.child === child && Date.now() - startedAt < this.killWaitMs) {
      await sleep(100)
    }
    if (this.child === child) {
      try { child.kill('SIGKILL') } catch { /* already gone */ }
      this.child = null
    }
    this.stopping = false
    this.state = 'stopped'
    this.error = ''
    return root ? this.status(root) : undefined
  }

  async dispose() {
    try {
      await this.stop()
    } catch {
      // Unload must not wait on a wedged child.
    }
  }
}


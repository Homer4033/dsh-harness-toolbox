import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  LOCAL_CONTEXT,
  LOCAL_CONTEXT_LEGACY,
  LOCAL_CONTEXT_MAX,
  LOCAL_CONTEXT_MIN,
  LOCAL_DRY_ALLOWED_LENGTH,
  LOCAL_DRY_BASE,
  LOCAL_DRY_MULTIPLIER,
  LOCAL_DRY_PENALTY_LAST_N,
  LOCAL_ENDPOINT,
  LOCAL_MAX_TOKENS,
  LOCAL_MODEL_ALIAS,
  LOCAL_MODEL_ID,
  LOCAL_MODELS,
  LOCAL_PORT,
  LOCAL_PROVIDER,
  LOCAL_REPEAT_LAST_N,
  LOCAL_REPEAT_PENALTY,
  LocalModelRuntime,
  findLlamaServer,
  localCompactionHeadroom,
  localModelFile,
  normalizeLocalContext,
} from '../src/local-model.js'

function tempRoot() {
  return mkdtempSync(join(tmpdir(), 'compression-tiers-local-'))
}

test('the local provider constants match the llama-server route', () => {
  assert.equal(LOCAL_PROVIDER, 'local-llama')
  assert.equal(LOCAL_MODEL_ALIAS, 'deepseek-v4-pro-qwen3.5-9b-heretic')
  assert.equal(LOCAL_PORT, 11435)
  // 8192 could not hold a DSH prompt (~17.9k tokens of system prompt and tool
  // schemas) and 32768 is smaller than the official compaction headroom, so no
  // tier could ever fire there; 65536 is the new default (loads on 8 GB).
  assert.equal(LOCAL_CONTEXT, 65536)
  assert.equal(LOCAL_CONTEXT_LEGACY, 32768)
  assert.equal(LOCAL_CONTEXT_MIN, 8192)
  assert.equal(LOCAL_CONTEXT_MAX, 131072)
  assert.equal(LOCAL_ENDPOINT, 'http://127.0.0.1:11435/v1')
  // 3.16.11: 8192 gives a thinking turn room to finish instead of returning an
  // empty answer once the cap is reached.
  assert.equal(LOCAL_MAX_TOKENS, 8192)
  assert.equal(LOCAL_REPEAT_PENALTY, 1.1)
  assert.equal(LOCAL_REPEAT_LAST_N, 256)
  // 3.16.11: DRY weakened from 0.8/2 — at 0.8 the greedy code scenario looped
  // into "write the wrong recursion, announce it, rewrite the function".
  assert.equal(LOCAL_DRY_MULTIPLIER, 0.4)
  assert.equal(LOCAL_DRY_BASE, 1.75)
  assert.equal(LOCAL_DRY_ALLOWED_LENGTH, 3)
  // 3.16.12: 1024, so a reply that re-emits what was said two turns earlier is
  // still inside the window; 256 only saw the current turn.
  assert.equal(LOCAL_DRY_PENALTY_LAST_N, 1024)
})

test('the local route gets a headroom the official engine can accept', () => {
  // The official 65,536 headroom would make W - O - headroom negative below
  // ~70k, and `dsh-compaction-basic` then refuses the target outright, so the
  // local route derives its own: 24,576 when the window can afford it.
  assert.equal(localCompactionHeadroom(65536), 24576)
  assert.equal(localCompactionHeadroom(131072), 24576)
  assert.equal(localCompactionHeadroom(98304), 24576)
  // Small windows give the headroom up instead of losing compaction entirely.
  assert.equal(localCompactionHeadroom(32768), 4096)
  assert.equal(localCompactionHeadroom(49152), 16384)
  // Never below the floor, never above the cap, and tolerant of junk input.
  assert.equal(localCompactionHeadroom(8192), 4096)
  assert.equal(localCompactionHeadroom(undefined), 24576)
  assert.equal(localCompactionHeadroom('33500'), 4096)
  // A 65,536 window ends up with a usable standard-tier budget. The output
  // reserve grew to 8192 in 3.16.11, so the tier now fires at 32,768 instead of
  // 36,864 and keeps 9,175 verbatim (was 9,830) — same formula, bigger O.
  const spec = { thresholdRatio: 0.6, retainRatio: 0.16 }
  const budget = Math.min(65536 * spec.thresholdRatio, 65536 - LOCAL_MAX_TOKENS - localCompactionHeadroom(65536))
  assert.equal(Math.floor(budget), 32768)
  assert.equal(Math.floor((65536 - LOCAL_MAX_TOKENS) * spec.retainRatio), 9175)
})

test('the server context is normalized into the supported range', () => {
  assert.equal(normalizeLocalContext(32768), 32768)
  assert.equal(normalizeLocalContext('16384'), 16384)
  assert.equal(normalizeLocalContext(16384.4), 16384)
  // Out of range, not a number, or missing: the default, not a crash.
  assert.equal(normalizeLocalContext(4096), LOCAL_CONTEXT)
  assert.equal(normalizeLocalContext(262144), LOCAL_CONTEXT)
  assert.equal(normalizeLocalContext(undefined), LOCAL_CONTEXT)
  assert.equal(normalizeLocalContext('wide'), LOCAL_CONTEXT)
  assert.equal(normalizeLocalContext(null, 65536), 65536)
})

test('a runtime reports and spawns with the configured context', () => {
  const root = tempRoot()
  try {
    const file = localModelFile(root)
    const stat = (path) => {
      if (path !== file) throw new Error('ENOENT')
      return { size: 5780092768 }
    }
    const base = {
      platform: 'win32',
      env: { PATH: 'C:\\fake' },
      exists: (path) => path === 'C:\\fake\\llama-server.exe',
      stat,
      trace: () => {},
    }
    assert.equal(new LocalModelRuntime(base).status(root).contextWindow, LOCAL_CONTEXT)
    assert.equal(new LocalModelRuntime({ ...base, contextWindow: 16384 }).status(root).contextWindow, 16384)
    // A reader is consulted per call: the panel setting may change between starts.
    let current = 65536
    const runtime = new LocalModelRuntime({ ...base, contextWindow: () => current })
    assert.equal(runtime.status(root).contextWindow, 65536)
    current = 8192
    assert.equal(runtime.status(root).contextWindow, 8192)
    // A throwing reader falls back instead of breaking the status.
    assert.equal(new LocalModelRuntime({ ...base, contextWindow: () => { throw new Error('no settings') } }).status(root).contextWindow, LOCAL_CONTEXT)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the server binary is resolved from PATH, Windows names included', () => {
  const root = tempRoot()
  try {
    const bin = join(root, 'bin')
    mkdirSync(bin, { recursive: true })
    writeFileSync(join(bin, 'llama-server.exe'), 'stub')
    const env = { PATH: [join(root, 'missing'), bin].join(';') }
    assert.equal(findLlamaServer(env, 'win32'), join(bin, 'llama-server.exe'))
    assert.equal(findLlamaServer({ PATH: join(root, 'missing') }, 'win32'), null)
    assert.equal(findLlamaServer({ PATH: bin }, 'linux'), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('status reports the pinned GGUF, the binary and the stopped state', () => {
  const root = tempRoot()
  try {
    const file = localModelFile(root)
    assert.match(file, /deepseek-v4-pro-qwen3\.5-9b-heretic-gguf/)
    const size = {
      [file]: 5780092768,
    }
    const runtime = new LocalModelRuntime({
      platform: 'win32',
      env: { PATH: 'C:\\fake' },
      exists: (path) => path === 'C:\\fake\\llama-server.exe',
      stat: (path) => {
        if (!(path in size)) throw new Error('ENOENT')
        return { size: size[path] }
      },
      trace: () => {},
    })
    const status = runtime.status(root)
    assert.equal(status.provider, LOCAL_PROVIDER)
    assert.equal(status.modelId, LOCAL_MODEL_ALIAS)
    assert.equal(status.modelReady, true)
    assert.equal(status.modelBytes, 5780092768)
    assert.equal(status.state, 'stopped')
    assert.equal(status.running, false)
    assert.equal(status.binary, 'C:\\fake\\llama-server.exe')
    assert.equal(status.endpoint, LOCAL_ENDPOINT)
    assert.equal(status.model, file)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('starting without a binary or model refuses before spawning', async () => {
  const root = tempRoot()
  try {
    const noBinary = new LocalModelRuntime({
      platform: 'win32',
      env: { PATH: 'C:\\missing' },
      exists: () => false,
      trace: () => {},
    })
    await assert.rejects(noBinary.start(root), /llama-server/)
    assert.equal(noBinary.status(root).state, 'error')

    const runtime = new LocalModelRuntime({
      platform: 'win32',
      env: { PATH: 'C:\\fake' },
      exists: (path) => path === 'C:\\fake\\llama-server.exe',
      stat: () => { throw new Error('ENOENT') },
      trace: () => {},
    })
    await assert.rejects(runtime.start(root), /model file is missing/)
    assert.equal(runtime.status(root).state, 'error')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the spawn carries the long-chat sampling guards', async () => {
  const root = tempRoot()
  try {
    const { EventEmitter } = await import('node:events')
    const spawns = []
    const child = new EventEmitter()
    child.stdout = new EventEmitter()
    child.stderr = new EventEmitter()
    child.exitCode = null
    child.kill = () => {}
    const runtime = new LocalModelRuntime({
      platform: 'win32',
      env: { PATH: 'C:\\fake' },
      exists: (path) => path === 'C:\\fake\\llama-server.exe',
      stat: () => ({ size: 5780092768 }),
      spawnImpl: (binary, args) => {
        spawns.push({ binary, args })
        return child
      },
      // The first call is the pre-spawn port probe (nothing there yet); the rest
      // is the readiness poll, which reports the alias.
      fetchImpl: (() => {
        let calls = 0
        return async () => {
          calls += 1
          return calls === 1
            ? { ok: false, json: async () => ({}) }
            : { ok: true, json: async () => ({ data: [{ id: LOCAL_MODEL_ALIAS }] }) }
        }
      })(),
      pollMs: 1,
      waitMs: 1000,
      trace: () => {},
    })
    const status = await runtime.start(root)
    assert.equal(status.state, 'running')
    assert.equal(spawns.length, 1)
    const args = spawns[0].args
    // No repetition penalty is llama-server's default, and this 9B model starts
    // echoing itself once a chat is long; the spawn pins the guard.
    assert.equal(args.includes('--repeat-penalty'), true)
    assert.equal(args[args.indexOf('--repeat-penalty') + 1], String(LOCAL_REPEAT_PENALTY))
    assert.equal(args[args.indexOf('--dry-multiplier') + 1], String(LOCAL_DRY_MULTIPLIER))
    assert.equal(args[args.indexOf('--dry-base') + 1], String(LOCAL_DRY_BASE))
    assert.equal(args[args.indexOf('--dry-allowed-length') + 1], String(LOCAL_DRY_ALLOWED_LENGTH))
    assert.equal(args[args.indexOf('--dry-penalty-last-n') + 1], String(LOCAL_DRY_PENALTY_LAST_N))
    assert.equal(args[args.indexOf('--repeat-last-n') + 1], String(LOCAL_REPEAT_LAST_N))
    // A silently shifted context (system prompt dropped) is what makes it babble:
    // overflow has to surface as an error so DSH can shrink the history instead.
    assert.equal(args.includes('--no-context-shift'), true)
    await runtime.stop(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('stopping an idle runtime is a no-op that reports stopped', async () => {
  const root = tempRoot()
  const runtime = new LocalModelRuntime({ trace: () => {} })
  const status = await runtime.stop(root)
  assert.equal(status.state, 'stopped')
  assert.equal(status.running, false)
})

test('the Qwen4 spec is its own route, port and launch profile', () => {
  const qwen4 = LOCAL_MODELS.find((model) => model.key === 'qwen4')
  assert.ok(qwen4, 'the spec list carries Qwen4 next to the 9B')
  assert.equal(qwen4.provider, 'local-qwen4')
  assert.equal(qwen4.modelId, 'qwen4-35b-a3b-uncensored-gguf')
  assert.equal(qwen4.alias, 'qwen4-35b-a3b-uncensored')
  assert.equal(qwen4.port, 11436)
  assert.equal(qwen4.context, 32768)
  const args = qwen4.args.join(' ')
  assert.match(args, /--n-cpu-moe 99/)
  assert.match(args, /-ctk q8_0/)
  assert.match(args, /-fa on/)
  // The 9B's repetition guard is model-specific and must not leak into Qwen4.
  assert.equal(args.includes('--dry-multiplier'), false)
  const runtime = new LocalModelRuntime({
    spec: qwen4,
    env: {},
    platform: 'linux',
    exists: () => true,
    stat: () => ({ size: 32556794656 }),
  })
  assert.equal(runtime.context(), 32768)
  const status = runtime.status('C:/root')
  assert.equal(status.key, 'qwen4')
  assert.equal(status.provider, 'local-qwen4')
  assert.equal(status.modelId, 'qwen4-35b-a3b-uncensored')
  assert.equal(status.endpoint, 'http://127.0.0.1:11436/v1')
  assert.equal(status.port, 11436)
  assert.equal(status.contextWindow, 32768)
  assert.equal(status.modelReady, true)
})

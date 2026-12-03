import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  LOCAL_CONTEXT,
  LOCAL_CONTEXT_MAX,
  LOCAL_CONTEXT_MIN,
  LOCAL_ENDPOINT,
  LOCAL_MODEL_ALIAS,
  LOCAL_MODEL_ID,
  LOCAL_PORT,
  LOCAL_PROVIDER,
  LocalModelRuntime,
  findLlamaServer,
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
  // schemas), so the default is the largest window measured working on 8 GB.
  assert.equal(LOCAL_CONTEXT, 32768)
  assert.equal(LOCAL_CONTEXT_MIN, 8192)
  assert.equal(LOCAL_CONTEXT_MAX, 131072)
  assert.equal(LOCAL_ENDPOINT, 'http://127.0.0.1:11435/v1')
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

test('stopping an idle runtime is a no-op that reports stopped', async () => {
  const root = tempRoot()
  const runtime = new LocalModelRuntime({ trace: () => {} })
  const status = await runtime.stop(root)
  assert.equal(status.state, 'stopped')
  assert.equal(status.running, false)
})

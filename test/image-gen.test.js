import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { saveKey } from '../src/keys.js'
import { detectImageType, generateImage, imagesEndpoint, ImageGenerateError } from '../src/image-gen.js'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])
const protect = (secret) => 'test:' + secret
const unprotect = (cipher) => cipher.slice('test:'.length)
const win = { platform: 'win32', protect, unprotect }

function setup(secret = 'sk-image-secret-ABCD') {
  const home = mkdtempSync(join(tmpdir(), 'ct-image-'))
  test.after(() => rmSync(home, { recursive: true, force: true }))
  saveKey(home, { alias: 'img', baseUrl: 'https://images.example.test/v1/', model: 'gpt-image-1', apiKey: secret }, win)
  return { home, secret }
}

test('image generation posts an OpenAI-compatible request and saves base64 PNG bytes', async () => {
  const { home, secret } = setup()
  const calls = []
  const fakeFetch = async (url, init) => {
    calls.push({ url, init })
    return new Response(JSON.stringify({ data: [{ b64_json: PNG.toString('base64') }] }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  const dir = join(home, 'out')
  const result = await generateImage(home, { prompt: 'a red apple on white paper', size: '512x512', keyAlias: 'img', saveDir: dir }, { fetchImpl: fakeFetch, unprotect })
  assert.equal(result.ok, true)
  assert.equal(result.mediaType, 'image/png')
  assert.equal(result.ext, 'png')
  assert.equal(result.bytes, PNG.length)
  assert.equal(result.model, 'gpt-image-1')
  assert.equal(result.size, '512x512')
  assert.equal(result.keyAlias, 'img')
  assert.equal(result.path.startsWith(dir), true)
  assert.equal(existsSync(result.path), true)
  assert.deepEqual(readFileSync(result.path), PNG)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://images.example.test/v1/images/generations')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${secret}`)
  const body = JSON.parse(calls[0].init.body)
  assert.deepEqual(body, { model: 'gpt-image-1', prompt: 'a red apple on white paper', n: 1, size: '512x512' })
  assert.equal(JSON.stringify(result).includes(secret), false)
})

test('image_url responses download without forwarding the API key and allow model override', async () => {
  const { home } = setup()
  const calls = []
  const fakeFetch = async (url, init) => {
    calls.push({ url, init })
    if (calls.length === 1) return new Response(JSON.stringify({ data: [{ url: 'https://cdn.example.test/image.jpg' }] }), { status: 200 })
    return new Response(JPEG, { status: 200, headers: { 'content-type': 'image/jpeg' } })
  }
  const dir = join(home, 'out')
  const result = await generateImage(home, { prompt: 'blue sky', model: 'other-model', saveDir: dir }, { fetchImpl: fakeFetch, unprotect })
  assert.equal(result.ok, true)
  assert.equal(result.mediaType, 'image/jpeg')
  assert.equal(result.ext, 'jpg')
  assert.equal(result.model, 'other-model')
  assert.equal(calls.length, 2)
  assert.equal(calls[0].url, 'https://images.example.test/v1/images/generations')
  assert.equal(JSON.parse(calls[0].init.body).model, 'other-model')
  assert.equal(calls[1].url, 'https://cdn.example.test/image.jpg')
  assert.equal(calls[1].init.headers, undefined)
  assert.equal(calls[1].init.method, 'GET')
})

test('provider errors are classified and never echo the stored secret', async () => {
  const { home, secret } = setup()
  const fakeFetch = async () => new Response(JSON.stringify({ error: { message: `bad key ${secret}` } }), { status: 401 })
  await assert.rejects(
    () => generateImage(home, { prompt: 'x', saveDir: join(home, 'out') }, { fetchImpl: fakeFetch, unprotect }),
    (error) => {
      assert.ok(error instanceof ImageGenerateError)
      assert.equal(error.code, 'auth-failed')
      assert.equal(error.status, 401)
      assert.equal(error.message.includes(secret), false)
      assert.match(error.message, /\[redacted\]/)
      return true
    },
  )
})

test('missing key, bad prompt/size/saveDir and non-image bodies fail clearly', async () => {
  const home = mkdtempSync(join(tmpdir(), 'ct-image-'))
  test.after(() => rmSync(home, { recursive: true, force: true }))
  await assert.rejects(() => generateImage(home, { prompt: 'x' }, { fetchImpl: async () => { throw new Error('not called') } }), (e) => e.code === 'no-key')
  const { home: home2 } = setup()
  await assert.rejects(() => generateImage(home2, { prompt: '   ' }), (e) => e.code === 'invalid-prompt')
  await assert.rejects(() => generateImage(home2, { prompt: 'x', size: 'huge' }), (e) => e.code === 'invalid-size')
  await assert.rejects(() => generateImage(home2, { prompt: 'x', saveDir: 'relative' }, { unprotect }), (e) => e.code === 'invalid-save-dir')
  const fakeFetch = async () => new Response(JSON.stringify({ data: [{ b64_json: Buffer.from('not an image').toString('base64') }] }), { status: 200 })
  await assert.rejects(() => generateImage(home2, { prompt: 'x', saveDir: join(home2, 'out') }, { fetchImpl: fakeFetch, unprotect }), (e) => e.code === 'unsupported-image-format')
  assert.equal(detectImageType(PNG)?.ext, 'png')
  assert.equal(detectImageType(JPEG)?.ext, 'jpg')
  assert.equal(detectImageType(Buffer.from('nope')), null)
  assert.equal(imagesEndpoint('https://a.test/v1/'), 'https://a.test/v1/images/generations')
  assert.equal(imagesEndpoint('https://a.test/v1/images/generations'), 'https://a.test/v1/images/generations')
})

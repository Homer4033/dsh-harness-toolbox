import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  KeyStoreError,
  decryptKey,
  defaultProtectSecret,
  defaultUnprotectSecret,
  dpapiAvailable,
  keysFile,
  listKeys,
  readKeyState,
  removeKey,
  saveKey,
  setDefaultKey,
} from '../src/keys.js'

const protect = (secret) => 'test-cipher:' + Buffer.from(secret, 'utf8').toString('base64')
const unprotect = (cipher) => Buffer.from(cipher.slice('test-cipher:'.length), 'base64').toString('utf8')
const win = { platform: 'win32', protect, unprotect }

function tempHome() {
  const home = mkdtempSync(join(tmpdir(), 'ct-keys-'))
  test.after(() => rmSync(home, { recursive: true, force: true }))
  return home
}

test('saveKey encrypts the secret, never stores plaintext and lists only masked metadata', () => {
  const home = tempHome()
  const sampleText = 'sk-test-super-secret-1234'
  const listed = saveKey(home, { alias: 'openai-images', baseUrl: 'https://api.example.com/v1/', model: 'gpt-image-1', apiKey: sampleText }, win)
  assert.equal(listed.ok, true)
  assert.equal(listed.backend, 'windows-dpapi')
  assert.equal(listed.defaultAlias, 'openai-images')
  assert.equal(listed.entries.length, 1)
  const entry = listed.entries[0]
  assert.equal(entry.alias, 'openai-images')
  assert.equal(entry.baseUrl, 'https://api.example.com/v1')
  assert.equal(entry.model, 'gpt-image-1')
  assert.equal(entry.masked, '••••1234')
  assert.equal(entry.isDefault, true)
  assert.deepEqual(Object.keys(entry).includes('cipher'), false)
  assert.deepEqual(Object.keys(entry).includes('apiKey'), false)
  assert.equal(JSON.stringify(listed).includes(sampleText), false)
  assert.equal(JSON.stringify(listed).includes('test-cipher'), false)
  const raw = readFileSync(keysFile(home), 'utf8')
  assert.equal(raw.includes(sampleText), false)
  assert.equal(raw.includes('test-cipher:'), true)
  assert.equal(raw.includes('"cipher"'), true)
  assert.equal(existsSync(dirname(keysFile(home))), true)
  const decrypted = decryptKey(home, undefined, { platform: 'win32', unprotect })
  assert.equal(decrypted.apiKey, sampleText)
  assert.equal(decrypted.alias, 'openai-images')
  assert.equal(decrypted.baseUrl, 'https://api.example.com/v1')
  assert.equal(decrypted.model, 'gpt-image-1')
})

test('editing metadata without a new secret keeps the ciphertext; replacing rotates it', () => {
  const home = tempHome()
  saveKey(home, { alias: 'main', apiKey: 'sk-first-secret-1111' }, win)
  const before = readKeyState(home).entries[0]
  const updated = saveKey(home, { alias: 'main', baseUrl: 'https://new.example.test/v1', model: 'image-model-x', apiKey: '' }, { platform: 'win32', now: () => '2026-12-15T00:00:00.000Z' })
  const after = readKeyState(home).entries[0]
  assert.equal(after.cipher, before.cipher)
  assert.equal(after.hint, before.hint)
  assert.equal(after.model, 'image-model-x')
  assert.equal(updated.entries[0].baseUrl, 'https://new.example.test/v1')
  assert.equal(updated.entries[0].updatedAt, '2026-12-15T00:00:00.000Z')
  saveKey(home, { alias: 'main', apiKey: 'sk-second-secret-2222' }, win)
  const rotated = readKeyState(home).entries[0]
  assert.notEqual(rotated.cipher, before.cipher)
  assert.equal(rotated.hint, '2222')
  assert.equal(decryptKey(home, 'main', { unprotect }).apiKey, 'sk-second-secret-2222')
})

test('default, remove and unknown aliases follow the key store contract', () => {
  const home = tempHome()
  saveKey(home, { alias: 'one', apiKey: 'sk-one-secret-1234' }, win)
  saveKey(home, { alias: 'two', apiKey: 'sk-two-secret-5678' }, win)
  assert.equal(listKeys(home).defaultAlias, 'one')
  assert.equal(setDefaultKey(home, 'two').defaultAlias, 'two')
  assert.equal(listKeys(home).entries.find((e) => e.alias === 'two').isDefault, true)
  removeKey(home, 'two')
  assert.equal(listKeys(home).defaultAlias, 'one')
  assert.equal(listKeys(home).entries.length, 1)
  assert.throws(() => removeKey(home, 'missing'), (e) => e instanceof KeyStoreError && e.status === 404 && e.code === 'key-not-found')
  assert.throws(() => setDefaultKey(home, 'missing'), (e) => e.status === 404)
  assert.throws(() => saveKey(home, { alias: 'new', apiKey: '' }, win), (e) => e.code === 'api-key-required')
  assert.throws(() => saveKey(home, { alias: 'bad alias', apiKey: 'x' }, win), (e) => e.code === 'invalid-alias')
  assert.throws(() => saveKey(home, { alias: 'x', baseUrl: 'http://example.com/v1', apiKey: 'x' }, win), (e) => e.code === 'invalid-base-url')
  assert.throws(() => saveKey(home, { alias: 'x', baseUrl: 'https://user:pass@example.com/v1', apiKey: 'x' }, win), (e) => e.code === 'invalid-base-url')
  assert.equal(saveKey(home, { alias: 'local', baseUrl: 'http://127.0.0.1:8080/v1', apiKey: 'sk-local-9999' }, win).entries.length, 2)
})

test('corrupt files fall back to an empty store and non-Windows refuses to save', () => {
  const home = tempHome()
  mkdirSync(dirname(keysFile(home)), { recursive: true })
  writeFileSync(keysFile(home), '{not json', 'utf8')
  assert.deepEqual(listKeys(home).entries, [])
  assert.throws(() => saveKey(home, { alias: 'x', apiKey: 'secret-value' }, { platform: 'linux' }), (e) => e.status === 501 && e.code === 'dpapi-unavailable')
  writeFileSync(keysFile(home), JSON.stringify({ version: 1, defaultAlias: 'x', entries: [{ alias: 'x', baseUrl: 'https://a.test/v1', model: 'm', cipher: 'c', hint: '1234' }] }), 'utf8')
  assert.equal(listKeys(home, { platform: 'linux' }).available, false)
  assert.equal(listKeys(home).entries.length, 1)
})

test('Windows DPAPI round-trips a test secret without storing plaintext', { skip: !dpapiAvailable() }, () => {
  const sampleValue = 'dpapi-roundtrip-not-a-real-key-1234'
  const cipher = defaultProtectSecret(sampleValue)
  assert.equal(typeof cipher, 'string')
  assert.ok(cipher.length > 16)
  assert.equal(cipher.includes(sampleValue), false)
  assert.equal(defaultUnprotectSecret(cipher), sampleValue)
})

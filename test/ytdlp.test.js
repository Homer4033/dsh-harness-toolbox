import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  YTDLP_VERSION,
  parseYtdlpVersion,
  resolveYtdlp,
  sha256File,
  startYtdlpDownload,
  systemYtdlp,
  ytdlpAsset,
  ytdlpBinaryName,
  ytdlpRoot,
  ytdlpStatus,
} from '../src/ytdlp.js'

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'compression-tiers-ytdlp-'))
}

function touch(path, data = 'binary') {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, data)
  return path
}

function versionRun(version = YTDLP_VERSION) {
  return async () => ({ code: 0, stdout: `${version}\n`, stderr: '' })
}

test('the pinned release is the single Windows executable archive', () => {
  const asset = ytdlpAsset('win32', 'x64')
  assert.equal(YTDLP_VERSION, '2026.11.23')
  assert.equal(asset.file, 'yt-dlp_win.zip')
  assert.equal(asset.kind, 'zip')
  assert.equal(asset.binary, 'yt-dlp.exe')
  assert.match(asset.url, /releases\/download\/2026\.11\.23\/yt-dlp_win\.zip$/)
  assert.equal(asset.bytes, 23_918_721)
  assert.equal(asset.sha256, '824860984b96ca01de09f98f7bfd74ed7bbdce72a3340b51af8b9dc5ee037a5f')
  assert.equal(ytdlpAsset('linux', 'x64'), null)
  assert.equal(ytdlpBinaryName('win32'), 'yt-dlp.exe')
  assert.equal(ytdlpBinaryName('linux'), 'yt-dlp')
})

test('parseYtdlpVersion reads the release date line and nothing else', () => {
  assert.equal(parseYtdlpVersion('2026.11.23\n'), '2026.11.23')
  assert.equal(parseYtdlpVersion('yt-dlp 2026.11.23.1'), '2026.11.23.1')
  assert.equal(parseYtdlpVersion('usage: yt-dlp [OPTIONS] URL'), null)
  assert.equal(parseYtdlpVersion(''), null)
})

test('systemYtdlp looks on PATH without running anything', () => {
  const root = tempDir()
  try {
    const bin = join(root, 'bin')
    const found = touch(join(bin, 'yt-dlp.exe'))
    assert.equal(systemYtdlp('win32', [join(root, 'missing'), bin].join(';')), found)
    assert.equal(systemYtdlp('win32', join(root, 'missing')), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('a managed copy wins over the PATH copy', async () => {
  const root = tempDir()
  try {
    const pathDir = join(root, 'path')
    const pathCopy = touch(join(pathDir, 'yt-dlp.exe'))
    assert.deepEqual(resolveYtdlp(root, { platform: 'win32', envPath: pathDir }), { path: pathCopy, managed: false })
    const managed = touch(join(ytdlpRoot(root), 'yt-dlp.exe'))
    assert.deepEqual(resolveYtdlp(root, { platform: 'win32', envPath: pathDir }), { path: managed, managed: true })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('an untouched root reports a missing component without inventing bytes', async () => {
  const root = tempDir()
  try {
    const status = await ytdlpStatus(root, { platform: 'win32', envPath: '', run: versionRun() })
    assert.equal(status.state, 'missing')
    assert.equal(status.supported, true)
    assert.equal(status.installed, false)
    assert.equal(status.percent, null)
    assert.equal(status.path, null)
    assert.equal(status.error, null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('an installed copy reports its path and version', async () => {
  const root = tempDir()
  try {
    const binary = touch(join(ytdlpRoot(root), 'yt-dlp.exe'))
    const status = await ytdlpStatus(root, { platform: 'win32', envPath: '', run: versionRun() })
    assert.equal(status.state, 'installed')
    assert.equal(status.installed, true)
    assert.equal(status.sourceKind, 'managed')
    assert.equal(status.path, binary)
    assert.equal(status.toolVersion, YTDLP_VERSION)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('a PATH copy is a system install, and a .part file is a resumable install', async () => {
  const root = tempDir()
  try {
    const bin = join(root, 'bin')
    const system = touch(join(bin, 'yt-dlp.exe'))
    const systemStatus = await ytdlpStatus(root, { platform: 'win32', envPath: bin, run: versionRun() })
    assert.equal(systemStatus.state, 'system')
    assert.equal(systemStatus.system, true)
    assert.equal(systemStatus.path, system)
    const part = join(ytdlpRoot(root), 'download', 'yt-dlp_win.zip.part')
    touch(part, 'partial')
    const partial = await ytdlpStatus(root, { platform: 'win32', envPath: '', run: versionRun() })
    assert.equal(partial.state, 'partial')
    assert.ok(partial.received > 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('an unsupported platform has no managed build and is not a download target', async () => {
  const root = tempDir()
  try {
    const status = await ytdlpStatus(root, { platform: 'darwin', arch: 'arm64', envPath: '', run: versionRun() })
    assert.equal(status.supported, false)
    assert.equal(status.state, 'missing')
    await assert.rejects(() => startYtdlpDownload(root, { platform: 'darwin', arch: 'arm64', run: versionRun() }), /no managed yt-dlp build/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('sha256File hashes the complete file', async () => {
  const root = tempDir()
  try {
    const file = touch(join(root, 'a.bin'), 'hello')
    assert.equal(await sha256File(file), '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

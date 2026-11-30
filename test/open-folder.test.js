import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { existingFolder, openFolder } from '../src/open-folder.js'

test('only an existing directory counts as a folder, never a file or a gap', () => {
  const root = mkdtempSync(join(tmpdir(), 'ct-open-folder-'))
  try {
    assert.equal(existingFolder(root), root)
    const file = join(root, 'MEMORY.md')
    writeFileSync(file, '# index\n')
    assert.equal(existingFolder(file), null, 'a file is not a folder')
    assert.equal(existingFolder(join(root, 'missing')), null)
    assert.equal(existingFolder(''), null)
    assert.equal(existingFolder(null), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('opening a folder spawns Explorer with the resolved directory, never a shell', () => {
  const root = mkdtempSync(join(tmpdir(), 'ct-open-folder-'))
  try {
    const calls = []
    const spawn = (command, args, options) => {
      calls.push({ command, args, options })
      return { on() {}, unref() {} }
    }
    assert.equal(openFolder(root, { platform: 'win32', spawn }), root)
    assert.deepEqual(calls, [{ command: 'explorer.exe', args: [root], options: { detached: true, stdio: 'ignore' } }])

    // A forward-slash path is handed to Explorer with native separators: it
    // reads `D:/x` as a URL and silently opens Documents instead.
    const slashed = root.replace(/\\/g, '/')
    assert.equal(openFolder(slashed, { platform: 'win32', spawn }), root.replace(/\//g, '\\'))
    assert.deepEqual(calls[1].args, [root.replace(/\//g, '\\')])

    // A path that is not there is refused before anything is started.
    const missing = join(root, 'nope')
    assert.throws(() => openFolder(missing, { platform: 'win32', spawn }), (error) => error.status === 404)
    // The browser half never opens anything itself, and other platforms say so.
    assert.throws(() => openFolder(root, { platform: 'linux', spawn }), (error) => error.status === 400)
    assert.equal(calls.length, 2, 'refusals start no process')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

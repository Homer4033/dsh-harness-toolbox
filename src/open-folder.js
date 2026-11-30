/**
 * Opening a folder is a host action: a page cannot start Explorer, and a path
 * that arrives from the page must never be executed. Every route resolves the
 * folder itself from the managed layout (`<toolsPath>/<id>`, `<root>/models/<id>`),
 * checks that it exists, and only then hands it to Explorer. The panel therefore
 * never shows a path it could click: a row carries `folder` when the directory
 * is there, and the button is disabled with a reason when it is not.
 */

import { spawn } from 'node:child_process'
import { statSync } from 'node:fs'

/** The directory when it exists, otherwise null; a file path is not a folder. */
export function existingFolder(dir) {
  if (typeof dir !== 'string' || !dir) return null
  try {
    return statSync(dir).isDirectory() ? dir : null
  } catch {
    return null
  }
}

/**
 * Open one folder in Explorer. `platform` and `spawn` exist as a test seam: the
 * real call is `spawn('explorer.exe', [folder], { detached })` with no shell.
 * The folder is handed over with native separators: Explorer treats a
 * forward-slash argument as a URL it cannot open and silently falls back to
 * Documents (verified on Windows 11), so `D:/x` is passed as `D:\x`.
 */
export function openFolder(dir, { platform = process.platform, spawn: spawnImpl = spawn } = {}) {
  if (platform !== 'win32') {
    const error = new Error('opening a folder is only supported on Windows')
    error.status = 400
    throw error
  }
  const folder = existingFolder(dir)
  if (!folder) {
    const error = new Error(`folder is missing: ${dir || '(none)'}`)
    error.status = 404
    throw error
  }
  const target = folder.replace(/\//g, '\\')
  const child = spawnImpl('explorer.exe', [target], { detached: true, stdio: 'ignore' })
  if (child && typeof child.on === 'function') child.on('error', () => {})
  if (child && typeof child.unref === 'function') child.unref()
  return target
}

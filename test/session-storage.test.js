import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sessionStorageKind, sessionStorageKindAt, sqliteStorageAt } from '../src/session-storage.js'

test('the SQLite provider is recognised by its exclusive compactStorage()', () => {
  assert.equal(sessionStorageKind({ compactStorage() {} }), 'sqlite')
  assert.equal(sessionStorageKind({ root: 'C:\\dsh\\sessions' }), 'jsonl')
  assert.equal(sessionStorageKind({}), 'unknown')
  assert.equal(sessionStorageKind(null), 'unknown')
  assert.equal(sessionStorageKind('sessionPersistence'), 'unknown')
})

test('the database marker under a sessions root identifies SQLite storage', () => {
  const root = mkdtempSync(join(tmpdir(), 'ct-storage-'))
  try {
    assert.equal(sqliteStorageAt(root), false)
    mkdirSync(join(root, '.segments'), { recursive: true })
    writeFileSync(join(root, '.segments', 'sessions.sqlite'), 'sqlite')
    assert.equal(sqliteStorageAt(root), true)
    assert.equal(sqliteStorageAt(''), false)
    assert.equal(sqliteStorageAt(undefined), false)
    assert.equal(sessionStorageKindAt(root, undefined), 'sqlite')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('an identifying service wins over a stale marker, and unknown stays permissive', () => {
  const root = mkdtempSync(join(tmpdir(), 'ct-storage-'))
  try {
    mkdirSync(join(root, '.segments'), { recursive: true })
    writeFileSync(join(root, '.segments', 'sessions.sqlite'), 'sqlite')
    assert.equal(sessionStorageKindAt(root, { root }), 'jsonl')
    assert.equal(sessionStorageKindAt(root, { compactStorage() {} }), 'sqlite')
    assert.equal(sessionStorageKindAt(join(root, 'missing'), {}), 'unknown')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

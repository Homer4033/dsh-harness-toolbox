import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readMemory, readProposals, writeMemory } from '../src/memory.js'
import { dreamForProject } from '../src/memory-dream.js'
import {
  AI_PASS,
  aiDream,
  buildAiPrompt,
  buildCandidates,
  guardAutoApply,
  parseAiProposals,
  protectedEntry,
} from '../src/memory-ai.js'

const NOW = new Date('2026-11-28T12:00:00.000Z')
const ROUTE = { provider: 'deepseek', model: 'deepseek-chat' }

function tempProject() {
  return mkdtempSync(join(tmpdir(), 'compression-tiers-ai-'))
}

function writeFact(project, claim, kind = 'fact', extra = {}) {
  return writeMemory(project, { kind, claim, ...extra }, { now: NOW })
}

function entryMap(project) {
  return new Map(readMemory(project).active.map((entry) => [entry.id, entry]))
}

test('the prompt is bounded, truncates claims and carries the existing keys', () => {
  const entries = Array.from({ length: AI_PASS.maxInputEntries + 5 }, (_, index) => ({
    id: `id-${index}`,
    kind: 'fact',
    claim: 'x'.repeat(400),
    at: NOW.toISOString(),
  }))
  const prompt = buildAiPrompt(entries, ['merge:a,b'], NOW)
  const body = JSON.parse(prompt.user)
  assert.equal(body.entries.length, AI_PASS.maxInputEntries)
  assert.ok(body.entries[0].claim.length <= AI_PASS.claimChars + 1)
  assert.deepEqual(body.existing, ['merge:a,b'])
  assert.match(prompt.system, /Reply with JSON only/)
  assert.match(prompt.system, /never invent an id/)
})

test('the answer is parsed from a fence and unknown or malformed proposals are dropped', () => {
  const byId = new Map([
    ['a', { id: 'a', kind: 'fact', claim: 'A' }],
    ['b', { id: 'b', kind: 'fact', claim: 'B' }],
    ['c', { id: 'c', kind: 'fact', claim: 'C' }],
  ])
  const text = [
    '```json',
    JSON.stringify({
      proposals: [
        { kind: 'merge', ids: ['a', 'b'], keep: 'b', reason: 'same fact' },
        { kind: 'retire', ids: ['c', 'ghost'], reason: 'stale' },
        { kind: 'nope', ids: ['a'] },
        { kind: 'merge', ids: ['a', 'b'], keep: 'a' },
        { kind: 'conflict', ids: ['a', 'b', 'c'] },
      ],
    }),
    '```',
  ].join('\n')
  const parsed = parseAiProposals(text, byId)
  assert.equal(parsed.proposals.length, 2)
  assert.deepEqual(parsed.proposals[0], { kind: 'merge', ids: ['a', 'b'], keep: 'b', reason: 'same fact' })
  assert.deepEqual(parsed.proposals[1], { kind: 'retire', ids: ['c'], reason: 'stale' })
  assert.ok(parsed.dropped >= 2)
  assert.equal(parsed.entries, 5)
})

test('an answer without JSON is a typed failure, not a silent empty pass', () => {
  assert.throws(() => parseAiProposals('no json here', new Map()), (error) => error.code === 'invalid-json')
  assert.throws(() => parseAiProposals('{"proposals":[', new Map()), (error) => error.code === 'invalid-json')
  const empty = parseAiProposals('{"proposals":[]}', new Map())
  assert.deepEqual(empty.proposals, [])
})

test('protected kinds are never auto-decided', () => {
  assert.equal(protectedEntry({ kind: 'rule' }), true)
  assert.equal(protectedEntry({ kind: 'decision' }), true)
  assert.equal(protectedEntry({ kind: 'promise', status: 'open' }), true)
  assert.equal(protectedEntry({ kind: 'promise', status: 'done' }), false)
  assert.equal(protectedEntry({ kind: 'fact' }), false)
})

test('candidate payloads are recomputed locally and guarded by similarity and protection', () => {
  const same = new Map([
    ['a', { id: 'a', kind: 'fact', claim: 'BattleFrame 上限 2048 条' }],
    ['b', { id: 'b', kind: 'fact', claim: 'BattleFrame 上限 2048 条' }],
  ])
  const merge = buildCandidates([{ kind: 'merge', ids: ['a', 'b'], keep: 'a', reason: 'dup' }], same, NOW)[0]
  assert.equal(merge.payload.keep, 'a')
  assert.deepEqual(merge.payload.drop, ['b'])
  assert.deepEqual(merge.payload.claims.map((row) => row.id), ['a', 'b'])
  assert.ok(merge.payload.similarity.score >= 0.9)
  assert.equal(guardAutoApply(merge), true)

  const different = new Map([
    ['a', { id: 'a', kind: 'fact', claim: '苹果很甜' }],
    ['b', { id: 'b', kind: 'fact', claim: '火车很慢' }],
  ])
  const weak = buildCandidates([{ kind: 'merge', ids: ['a', 'b'], keep: 'a' }], different, NOW)[0]
  assert.equal(guardAutoApply(weak), false, 'a low-similarity merge stays for a human')

  const protectedPair = new Map([
    ['a', { id: 'a', kind: 'fact', claim: '同一句话' }],
    ['b', { id: 'b', kind: 'rule', claim: '同一句话' }],
  ])
  const guarded = buildCandidates([{ kind: 'merge', ids: ['a', 'b'], keep: 'b', reason: 'dup' }], protectedPair, NOW)[0]
  assert.equal(guardAutoApply(guarded), false, 'a rule is never dropped automatically')

  const retire = buildCandidates([
    { kind: 'retire', ids: ['a'], reason: 'stale' },
  ], same, NOW)[0]
  assert.equal(retire.kind, 'retire')
  assert.equal(retire.payload.reason, 'stale')
  assert.ok(Number.isFinite(retire.payload.importance))
  assert.equal(guardAutoApply(retire), true)
})

test('an AI pass writes proposals and auto-applies only the guarded ones', async () => {
  const project = tempProject()
  try {
    const stale = writeFact(project, '临时观察：周五下午常见丢包', 'episode')
    const call = async (request) => {
      assert.equal(request.provider, ROUTE.provider)
      assert.equal(request.model, ROUTE.model)
      assert.ok(request.maxTokens > 0)
      return JSON.stringify({ proposals: [{ kind: 'retire', ids: [stale.entry.id], reason: 'stale' }] })
    }
    const result = await aiDream(project, { now: NOW, route: ROUTE, call })
    assert.equal(result.mode, 'ai')
    assert.equal(result.proposed, 1)
    assert.equal(result.autoApplied, 1)
    assert.equal(result.applied, true)
    assert.equal(readMemory(project).active.length, 0, 'the retired entry is tombstoned')
    const queue = readProposals(project)
    assert.equal(queue.accepted.length, 1)
    assert.equal(queue.accepted[0].decidedBy, 'ai')
    assert.equal(queue.open.length, 0)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a protected retirement is proposed but left open for a human', async () => {
  const project = tempProject()
  try {
    const rule = writeFact(project, '发布 npm 包必须用 npm stage publish', 'rule')
    const call = async () => JSON.stringify({ proposals: [{ kind: 'retire', ids: [rule.entry.id], reason: 'old' }] })
    const result = await aiDream(project, { now: NOW, route: ROUTE, call })
    assert.equal(result.proposed, 1)
    assert.equal(result.autoApplied, 0)
    assert.equal(readMemory(project).active.length, 1, 'the rule is still active')
    assert.equal(readProposals(project).open.length, 1)
    // A second pass with the same answer is de-duplicated by the proposal key.
    const again = await aiDream(project, { now: NOW, route: ROUTE, call })
    assert.equal(again.proposed, 0)
    assert.equal(readProposals(project).open.length, 1)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('an empty store never calls the model', async () => {
  const project = tempProject()
  try {
    let calls = 0
    const result = await aiDream(project, {
      now: NOW,
      route: ROUTE,
      call: async () => { calls += 1; return '{"proposals":[]}' },
    })
    assert.equal(calls, 0)
    assert.equal(result.proposed, 0)
    assert.equal(result.autoApplied, 0)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a model failure or an unusable route falls back to the rule engine', async () => {
  const project = tempProject()
  try {
    writeFact(project, '发布 npm 包必须用 npm stage publish 并让用户 2FA 批准')
    writeFact(project, '发布 npm 包必须用 npm stage publish 并由用户用 2FA 批准', 'fact', { force: true })
    const failing = await dreamForProject(project, {
      now: NOW,
      ai: { route: ROUTE, call: async () => { throw new Error('NO_ADAPTER') } },
    })
    assert.equal(failing.ai, false)
    assert.match(failing.fallback, /NO_ADAPTER/)
    assert.ok(failing.proposed >= 1, 'the rules still proposed')

    const noRoute = await aiDream(project, { now: NOW, route: null, call: async () => '{}' })
      .then(() => null, (error) => error)
    assert.equal(noRoute.code, 'no-route')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('an invalid answer is a failure the caller can fall back from', async () => {
  const project = tempProject()
  try {
    writeFact(project, '某个事实')
    const bad = await aiDream(project, { now: NOW, route: ROUTE, call: async () => 'not json' })
      .then(() => null, (error) => error)
    assert.equal(bad.code, 'invalid-json')
    const fallback = await dreamForProject(project, {
      now: NOW,
      ai: { route: ROUTE, call: async () => 'not json' },
    })
    assert.equal(fallback.ai, false)
    assert.match(fallback.fallback, /invalid-json|JSON/)
    assert.equal(readMemory(project).active.length, 1, 'a failed AI pass changes no entry')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

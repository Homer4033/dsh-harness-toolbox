import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  decideProposals,
  importanceOf,
  readMemory,
  readProposals,
  recordTouches,
  similarityV2,
  touchStats,
  writeMemory,
} from '../src/memory.js'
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

test('an AI pass only writes proposals; a retirement still needs an explicit decision', async () => {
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
    assert.equal(result.autoApplied, 0)
    assert.equal(result.applied, false)
    assert.equal(readMemory(project).active.length, 1, 'the AI pass never tombstones a raw entry')
    const queue = readProposals(project)
    assert.equal(queue.accepted.length, 0)
    assert.equal(queue.open.length, 1)
    assert.match(result.text, /没有自动应用/)
    // Only an explicit decision can apply it, and that decision records who made it.
    const decided = decideProposals(project, { approve: [queue.open[0].id] }, { now: NOW, by: 'agent' })
    assert.deepEqual(decided.accepted, [queue.open[0].id])
    assert.equal(readMemory(project).active.length, 0)
    assert.equal(readProposals(project).accepted[0].decidedBy, 'agent')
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
    for (const bad of ['{}', '{"proposals":"not-an-array"}', '{"proposals":{"a":1}}']) {
      assert.throws(() => parseAiProposals(bad, new Map()), (error) => error.code === 'invalid-shape', bad)
    }
    assert.throws(() => parseAiProposals('[]', new Map()), (error) => error.code === 'invalid-json')
    assert.throws(
      () => parseAiProposals('{"proposals":[{"kind":"nope","ids":["a"]}]}', new Map([['a', { id: 'a' }]])),
      (error) => error.code === 'invalid-proposals',
    )
    const shapeFallback = await dreamForProject(project, {
      now: NOW,
      ai: { route: ROUTE, call: async () => '{"proposals":"not-an-array"}' },
    })
    assert.equal(shapeFallback.ai, false)
    assert.match(shapeFallback.fallback, /invalid-shape|proposals array/)
    assert.equal(shapeFallback.proposed, 0, 'the rule path has no duplicate to propose on a single entry')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('the merge guard uses the weakest pair and rejects a numeric-conflict summary', () => {
  const mixed = new Map([
    ['a', { id: 'a', kind: 'fact', claim: '渲染线程的纹理缓存上限是 512 张' }],
    ['b', { id: 'b', kind: 'fact', claim: '渲染线程的纹理缓存上限是 512 张，所有实例共享' }],
    ['c', { id: 'c', kind: 'fact', claim: '发布流程需要两份独立审批记录并存档三年' }],
  ])
  const cluster = buildCandidates([
    { kind: 'merge', ids: ['a', 'b', 'c'], keep: 'a', reason: 'same' },
  ], mixed, NOW)[0]
  assert.ok(similarityV2(mixed.get('a').claim, mixed.get('b').claim).score >= 0.9, 'one good pair')
  assert.equal(similarityV2(mixed.get('a').claim, mixed.get('c').claim).score, 0)
  assert.equal(cluster.payload.similarity.score, 0, 'the guarded score is the worst pair, not the best')
  assert.equal(guardAutoApply(cluster), false)

  const conflicting = new Map([
    ['a', { id: 'a', kind: 'fact', claim: 'cache-entry max 5000 entries' }],
    ['b', { id: 'b', kind: 'fact', claim: 'cache-entry max 8000 entries' }],
  ])
  const numeric = buildCandidates([
    { kind: 'merge', ids: ['a', 'b'], keep: 'a', reason: 'same' },
  ], conflicting, NOW)[0]
  assert.equal(numeric.payload.similarity.numericConflict, true)
  assert.ok(numeric.payload.similarity.score < AI_PASS.mergeMinScore)
  assert.equal(guardAutoApply(numeric), false)
})

test('touches.jsonl access counts reach the AI prompt and the locally recomputed retirement payload', async () => {
  const project = tempProject()
  try {
    const old = new Date(NOW.getTime() - 300 * 86_400_000)
    const entry = writeMemory(project, {
      kind: 'episode',
      claim: '旧部署脚本的详细回滚步骤记录在团队文档里',
    }, { now: old }).entry
    for (let index = 0; index < 25; index += 1) recordTouches(project, [entry.id], { now: NOW, source: 'search' })
    const stats = touchStats(project).stats
    assert.equal(stats.get(entry.id).count, 25)
    const expected = importanceOf(entry, stats.get(entry.id), NOW)
    let seenPrompt = null
    const result = await aiDream(project, {
      now: NOW,
      route: ROUTE,
      call: async (request) => {
        seenPrompt = JSON.parse(request.user)
        return JSON.stringify({ proposals: [{ kind: 'retire', ids: [entry.id], reason: 'stale' }] })
      },
    })
    assert.equal(seenPrompt.entries[0].accessCount, 25)
    assert.equal(result.proposed, 1)
    assert.equal(result.autoApplied, 0)
    assert.equal(readMemory(project).active.length, 1)
    const proposal = readProposals(project).open[0]
    assert.equal(proposal.payload.importance, expected.score)
    assert.equal(proposal.payload.accessCount, 25)
    assert.ok(expected.score > 0.6, 'heavy use keeps the retirement score above the rule candidate threshold')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

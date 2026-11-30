import test from 'node:test'
import assert from 'node:assert/strict'
import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  DREAM_MERGE_THRESHOLD,
  INDEX_MARKER,
  MAX_INDEX_LINES,
  MEMORY_KINDS,
  NEAR_DUPLICATE,
  NEAR_DUPLICATE_CONTAINMENT,
  PROPOSALS_FILE,
  RETIRE_IMPORTANCE,
  activeEntries,
  contradicting,
  decideProposals,
  dream,
  ensureIndex,
  importanceOf,
  indexStatus,
  memoryRoot,
  memoryStatus,
  normalizeScope,
  proposalsText,
  proposalReviewRows,
  readMemory,
  readProposals,
  rebuildIndex,
  reconcile,
  reconcileText,
  retireCandidates,
  searchMemory,
  searchText,
  settlePromise,
  similarity,
  similarityV2,
  tokensOf,
  touchStats,
  validateEntryInput,
  writeMemory,
  writeProposals,
} from '../src/memory.js'

function tempProject() {
  return mkdtempSync(join(tmpdir(), 'compression-tiers-memory-'))
}

const NOW = new Date('2026-11-28T10:00:00.000Z')

test('a missing store reads empty and the index is not invented', () => {
  const project = tempProject()
  try {
    const store = readMemory(project)
    assert.equal(store.active.length, 0)
    assert.equal(store.quarantine.length, 0)
    assert.equal(indexStatus(project).exists, false)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a write stores one entry, rebuilds the injected index and keeps it under budget', () => {
  const project = tempProject()
  try {
    const result = writeMemory(project, {
      kind: 'rule',
      claim: '角色三视图必须先出黑白剪影再上色',
      why: '三次返工都发生在剪影之后',
      evidence: ['docs/art/style.md'],
      confidence: 'high',
    }, { now: NOW, sessionId: 's-1' })
    assert.equal(result.status, 'created')
    assert.equal(result.entry.scope, 'project')
    assert.equal(result.entry.session, 's-1')
    assert.equal(result.index.over, false)
    const index = readFileSync(join(project, 'memory', 'MEMORY.md'), 'utf8')
    assert.ok(index.startsWith(INDEX_MARKER))
    assert.match(index, /规则与不变量/)
    assert.match(index, /剪影/)
    assert.equal(indexStatus(project).lines, result.index.lines)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('an exact duplicate is returned instead of written twice', () => {
  const project = tempProject()
  try {
    const first = writeMemory(project, { kind: 'fact', claim: 'BattleFrame 上限 2048 条' }, { now: NOW })
    const second = writeMemory(project, { kind: 'fact', claim: 'battleframe 上限 2048 条' }, { now: NOW })
    assert.equal(second.status, 'duplicate')
    assert.equal(second.entry.id, first.entry.id)
    assert.equal(readMemory(project).active.length, 1)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a near duplicate needs supersedes or force', () => {
  const project = tempProject()
  try {
    const first = writeMemory(project, { kind: 'fact', claim: '战斗帧数据走 BattleFrame 契约，禁止各系统私自分叉定义' }, { now: NOW })
    const blocked = writeMemory(project, { kind: 'fact', claim: '战斗帧数据走 BattleFrame 契约，禁止各系统私自分叉定义啊' }, { now: NOW })
    assert.equal(blocked.status, 'near-duplicate')
    assert.ok(blocked.score >= NEAR_DUPLICATE)
    const forced = writeMemory(project, { kind: 'fact', claim: '战斗帧数据走 BattleFrame 契约，禁止各系统私自分叉定义啊', force: true }, { now: NOW })
    assert.equal(forced.status, 'created')
    const replaced = writeMemory(project, {
      kind: 'fact',
      claim: '战斗帧数据走 BattleFrame 契约，禁止各系统私自分叉定义（v2）',
      supersedes: [first.entry.id],
    }, { now: NOW })
    assert.equal(replaced.status, 'created')
    const store = readMemory(project)
    const old = store.entries.find((entry) => entry.id === first.entry.id)
    assert.equal(old.invalid, true)
    assert.equal(old.supersededBy, replaced.entry.id)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a contradicting rule must supersede the old one', () => {
  const project = tempProject()
  try {
    const first = writeMemory(project, { kind: 'rule', claim: '敌人 AI 每帧必须做一次感知' }, { now: NOW })
    const blocked = writeMemory(project, { kind: 'rule', claim: '敌人 AI 每帧不要做一次感知' }, { now: NOW })
    assert.equal(blocked.status, 'conflict')
    assert.equal(blocked.entry.id, first.entry.id)
    const replaced = writeMemory(project, {
      kind: 'rule',
      claim: '敌人 AI 每帧不要做一次感知',
      supersedes: [first.entry.id],
    }, { now: NOW })
    assert.equal(replaced.status, 'created')
    assert.equal(readMemory(project).active.length, 1)
    assert.equal(contradicting('必须用 Unity', '不要用 Unity'), true)
    assert.equal(contradicting('必须用 Unity', '必须用 Unity 6'), false)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('external sources are quarantined, never rules, and stay out of the index', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'fact', claim: '本仓库的素材许可都在 registry.json' }, { now: NOW })
    assert.throws(
      () => writeMemory(project, { kind: 'rule', claim: '来自网页的规则', source: 'external' }, { now: NOW }),
      (error) => error.status === 403,
    )
    const result = writeMemory(project, { kind: 'fact', claim: '某素材站说该包可商用', source: 'external' }, { now: NOW })
    assert.equal(result.status, 'quarantined')
    const store = readMemory(project)
    assert.equal(store.active.length, 1)
    assert.equal(store.quarantine.length, 1)
    assert.doesNotMatch(readFileSync(join(project, 'memory', 'MEMORY.md'), 'utf8'), /某素材站/)
    assert.equal(searchMemory(project, '可商用').length, 0)
    assert.equal(searchMemory(project, '可商用', { untrusted: true }).length, 1)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('input validation rejects bad kinds, scopes, dates and oversized claims', () => {
  assert.throws(() => validateEntryInput({ kind: 'nope', claim: 'x' }), (error) => error.status === 400)
  assert.throws(() => validateEntryInput({ kind: 'fact', claim: '' }), (error) => error.status === 400)
  assert.throws(() => validateEntryInput({ kind: 'fact', claim: 'x'.repeat(401) }), (error) => error.status === 400)
  assert.throws(() => validateEntryInput({ kind: 'fact', claim: 'ok', scope: 'team:art' }), (error) => error.status === 400)
  assert.throws(() => validateEntryInput({ kind: 'fact', claim: 'ok', deadline: '12/20' }), (error) => error.status === 400)
  assert.throws(() => validateEntryInput({ kind: 'promise', claim: 'ok', status: 'later' }), (error) => error.status === 400)
  assert.throws(() => memoryRoot('relative/dir'), (error) => error.status === 400)
  assert.throws(() => memoryRoot(join(tmpdir(), 'no-such-project-xyz')), (error) => error.status === 400)
  assert.equal(normalizeScope('role:art'), 'role:art')
  assert.equal(normalizeScope(''), 'project')
  assert.equal(MEMORY_KINDS.includes('promise'), true)
})

test('search prefers phrase hits and understands CJK bigrams', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'decision', claim: '敌人 AI 用行为树而不是状态机重写' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '行为树节点上限 5000' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '贴图预算每角色 8K' }, { now: NOW })
    const rows = searchMemory(project, '行为树 上限')
    assert.ok(rows.length >= 1)
    assert.match(rows[0].entry.claim, /行为树节点上限/)
    assert.equal(searchMemory(project, '行为树', { kind: 'decision' }).length, 1)
    assert.equal(searchMemory(project, '不存在的主题').length, 0)
    assert.ok(tokensOf('行为树').has('行为'))
    assert.ok(similarity('行为树上限 5000', '行为树上限 5000 条') > NEAR_DUPLICATE)
    assert.match(searchText(rows, '行为树'), /行为树节点上限/)
    assert.match(searchText([], '空'), /没有命中/)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('promises are counted, overdue promises surface and settling rewrites the claim status', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'promise', claim: '先接通全部接口再开新线', deadline: '2026-12-01' }, { now: NOW })
    const late = writeMemory(project, { kind: 'promise', claim: '补上美术导入校验', deadline: '2026-11-01' }, { now: NOW })
    const report = reconcile(project, { now: NOW })
    assert.equal(report.promises.open.length, 1)
    assert.equal(report.promises.overdue.length, 1)
    assert.match(reconcileText(report), /逾期承诺/)
    const settled = settlePromise(project, late.entry.id, 'dropped', { now: NOW, note: '美术改用批处理' })
    assert.equal(settled.status, 'dropped')
    const after = reconcile(project, { now: NOW })
    assert.equal(after.promises.overdue.length, 0)
    assert.equal(after.promises.dropped, 1)
    assert.throws(() => settlePromise(project, late.entry.id, 'done', { now: NOW }), (error) => error.status === 404)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('evidence drift and expired entries are reported, not silently dropped', () => {
  const project = tempProject()
  try {
    writeFileSync(join(project, 'exists.md'), 'ok', 'utf8')
    writeMemory(project, { kind: 'fact', claim: '有证据的事实', evidence: ['exists.md', 'commit:abc123'] }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '证据丢了的事实', evidence: ['docs/missing.md'] }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '临时事实', expiresAt: '2026-11-01' }, { now: NOW })
    const report = reconcile(project, { now: NOW })
    assert.deepEqual(report.drift.missingEvidence.map((item) => item.path), ['docs/missing.md'])
    assert.equal(report.drift.expired.length, 1)
    assert.match(reconcileText(report), /证据漂移/)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('dreaming only proposes: duplicates and expired rows become proposals, entries untouched', () => {
  const project = tempProject()
  try {
    const first = writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线（重复）', force: true }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '季度评审用的临时事实', expiresAt: '2026-11-01' }, { now: NOW })
    const before = readMemory(project).active.length
    const dry = dream(project, { now: NOW })
    assert.equal(dry.applied, false)
    assert.equal(dry.proposed, 2)
    assert.deepEqual(dry.byKind, { merge: 1, retire: 1, conflict: 0 })
    assert.equal(readMemory(project).active.length, before, 'dreaming never changes an entry')
    assert.equal(existsSync(join(project, 'memory', PROPOSALS_FILE)), true)
    const queue = readProposals(project)
    assert.deepEqual(queue.open.map((proposal) => proposal.kind).sort(), ['merge', 'retire'])
    assert.equal(queue.open.find((proposal) => proposal.kind === 'merge').payload.keep, first.entry.id)
    assert.match(dry.text, /未写入任何条目/)
    assert.match(proposalsText(queue.open), /合并/)
    assert.match(proposalsText([]), /没有待处理/)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('approving a merge proposal tombstones the duplicates and rebuilds the index', () => {
  const project = tempProject()
  try {
    const first = writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线（重复）', force: true }, { now: NOW })
    dream(project, { now: NOW })
    const merge = readProposals(project).open.find((proposal) => proposal.kind === 'merge')
    const result = decideProposals(project, { approve: [merge.id] }, { now: NOW, by: 'agent' })
    assert.deepEqual(result.accepted, [merge.id])
    assert.equal(result.applied, true)
    assert.equal(result.superseded.length, 1)
    const store = readMemory(project)
    assert.equal(store.active.length, 1)
    assert.equal(store.active[0].id, first.entry.id)
    const dropped = store.entries.find((entry) => entry.id === result.superseded[0])
    assert.equal(dropped.invalid, true)
    assert.equal(dropped.invalidReason, 'merged')
    assert.equal(readProposals(project).open.length, 0)
    assert.ok(result.index.lines > 0, 'the injected index is rebuilt after an approval')
    assert.match(result.text, /已退役/)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('model-authored proposals share the queue, de-duplicate and can be decided as ai', () => {
  const project = tempProject()
  try {
    const a = writeMemory(project, { kind: 'fact', claim: '发布 npm 包必须用 npm stage publish' }, { now: NOW })
    const b = writeMemory(project, { kind: 'fact', claim: '发布 npm 包必须用 npm stage publish，并让用户批准', force: true }, { now: NOW })
    const payload = {
      keep: a.entry.id,
      ids: [a.entry.id, b.entry.id],
      drop: [b.entry.id],
      claims: [
        { id: a.entry.id, kind: 'fact', claim: a.entry.claim },
        { id: b.entry.id, kind: 'fact', claim: b.entry.claim },
      ],
      similarity: { score: 0.9 },
    }
    const written = writeProposals(project, [{ kind: 'merge', ids: [a.entry.id, b.entry.id], payload }], { now: NOW, by: 'ai' })
    assert.equal(written.created.length, 1)
    assert.equal(written.created[0].by, 'ai')
    assert.equal(readProposals(project).open.length, 1)
    const again = writeProposals(project, [{ kind: 'merge', ids: [a.entry.id, b.entry.id], payload }], { now: NOW, by: 'ai' })
    assert.equal(again.created.length, 0, 'the same targets are not proposed twice')
    assert.equal(again.skipped, 1)
    const decided = decideProposals(project, { approve: [written.created[0].id] }, { now: NOW, by: 'ai' })
    assert.deepEqual(decided.accepted, [written.created[0].id])
    assert.equal(readMemory(project).active.length, 1)
    assert.equal(readProposals(project).accepted[0].decidedBy, 'ai')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('activeEntries lists the active store and leaves quarantined sources out', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'fact', claim: '普通事实' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '外部抓来的话', source: 'external' }, { now: NOW })
    const active = activeEntries(project)
    assert.equal(active.length, 1)
    assert.equal(active[0].claim, '普通事实')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a decided proposal is never offered again, including a rejected one', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线（重复）', force: true }, { now: NOW })
    dream(project, { now: NOW })
    const merge = readProposals(project).open[0]
    const rejected = decideProposals(project, { reject: [merge.id], reason: '两者都要留' }, { now: NOW })
    assert.deepEqual(rejected.rejected, [merge.id])
    assert.equal(rejected.applied, false, 'a rejection writes no tombstone')
    assert.equal(readMemory(project).active.length, 2)
    assert.equal(readProposals(project).rejected[0].reason, '两者都要留')
    const again = dream(project, { now: NOW })
    assert.equal(again.proposed, 0)
    assert.match(again.text, /没有新的提案/)
    // Deciding it a second time is reported, not applied twice.
    const twice = decideProposals(project, { approve: [merge.id] }, { now: NOW })
    assert.deepEqual(twice.skipped.map((item) => item.reason), ['already-rejected'])
    assert.equal(twice.applied, false)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a conflict proposal resolves the suggested side and honours an explicit keep', () => {
  const project = tempProject()
  try {
    // Legacy stores can hold two contradicting rules: the write gate blocks new
    // ones, so the fixture appends the records directly.
    mkdirSync(join(project, 'memory'), { recursive: true })
    const raw = (id, claim, at) => appendFileSync(join(project, 'memory', 'entries.jsonl'), JSON.stringify({
      type: 'entry', id, at, kind: 'rule', scope: 'project', claim, why: '', evidence: [],
      source: 'self', confidence: 'high', deadline: '', expiresAt: '', status: '', session: '', trust: 'trusted',
    }) + '\n', 'utf8')
    raw('rule-a', '敌人 AI 每帧必须做一次感知', '2026-11-27T10:00:00.000Z')
    raw('rule-b', '敌人 AI 每帧不要做一次感知', '2026-11-28T10:00:00.000Z')
    const dry = dream(project, { now: NOW })
    assert.equal(dry.byKind.conflict, 1)
    const conflict = readProposals(project).open.find((proposal) => proposal.kind === 'conflict')
    assert.equal(conflict.payload.suggestKeep, 'rule-b', 'the newer rule is the suggestion')
    const result = decideProposals(project, { approve: [conflict.id] }, { now: NOW })
    assert.deepEqual(result.superseded, ['rule-a'])
    const store = readMemory(project)
    assert.equal(store.active.length, 1)
    assert.equal(store.active[0].id, 'rule-b')
    const decision = readProposals(project).accepted[0]
    assert.equal(decision.keep, 'rule-b')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a stale proposal is skipped instead of failing the batch', () => {
  const project = tempProject()
  try {
    const first = writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线（重复）', force: true }, { now: NOW })
    dream(project, { now: NOW })
    const merge = readProposals(project).open[0]
    // Someone replaced one target after the proposal was written.
    writeMemory(project, {
      kind: 'fact',
      claim: '美术命名一律小写加下划线，连贴图也一样',
      supersedes: [first.entry.id],
    }, { now: NOW })
    const result = decideProposals(project, { approve: [merge.id] }, { now: NOW })
    assert.deepEqual(result.accepted, [])
    assert.deepEqual(result.skipped, [{ id: merge.id, reason: 'stale' }])
    assert.equal(result.applied, false)
    assert.equal(readProposals(project).open.length, 1, 'the proposal stays open')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('similarity v2 blends bigrams, words and containment but never merges different numbers', () => {
  const reordered = similarityV2('BattleFrame 上限 2048 条', '上限 2048 条 BattleFrame')
  assert.equal(reordered.score, 1, 'word order does not change the claim')
  assert.equal(similarityV2('ＢａｔｔｌｅＦｒａｍｅ 上限 ２０４８ 条', 'battleframe 上限 2048 条').score, 1)
  assert.equal(similarityV2('用 Unity 6！', '用 unity 6').score, 1, 'punctuation and case are normalized')
  const contained = similarityV2('美术命名一律小写加下划线，贴图也一样', '美术命名一律小写加下划线')
  assert.ok(contained.containment >= NEAR_DUPLICATE_CONTAINMENT)
  assert.ok(contained.score >= NEAR_DUPLICATE)
  const numbers = similarityV2('行为树节点上限 5000', '行为树节点上限 8000')
  assert.equal(numbers.numericConflict, true)
  assert.ok(numbers.score < NEAR_DUPLICATE, 'different numbers are different claims')
  // The honest limit of a lexical matcher: reordered CJK characters are not a paraphrase.
  assert.ok(similarityV2('先剪影再上色', '先上色再剪影').score < DREAM_MERGE_THRESHOLD)
})

test('review rows are JSON-lossless for the tool layer', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线（重复）', force: true }, { now: NOW })
    writeMemory(project, { kind: 'episode', claim: '一次性的排查经验：重启就好' }, { now: new Date('2024-01-01T00:00:00.000Z') })
    dream(project, { now: NOW })
    const rows = proposalReviewRows(readProposals(project).open)
    assert.equal(rows.length, 2)
    // The host round-trips a tool result through JSON. 3.6.0 shipped undefined
    // numbers here, which the host refused as "not lossless JSON".
    assert.deepEqual(JSON.parse(JSON.stringify(rows)), rows, 'the host must be able to round-trip the rows')
    for (const row of rows) {
      for (const [field, value] of Object.entries(row)) assert.notEqual(value, undefined, `${row.id} field ${field} is undefined`)
      assert.equal(typeof row.id, 'string')
      assert.ok(Array.isArray(row.claims))
      assert.ok(Array.isArray(row.drop))
      assert.equal(typeof row.key, 'string')
    }
    const merge = rows.find((row) => row.kind === 'merge')
    assert.ok(merge.similarity, 'a merge carries its similarity')
    assert.equal(typeof merge.similarity.score, 'number')
    assert.equal(merge.importance, null)
    const retire = rows.find((row) => row.kind === 'retire')
    assert.equal(retire.similarity, null, 'a retirement has no similarity')
    assert.equal(typeof retire.importance, 'number')
    assert.equal(typeof retire.ageDays, 'number')
    assert.equal(retire.reason, 'low-importance')
    assert.equal(typeof merge.claims[0].claim, 'string')
    assert.deepEqual(proposalReviewRows(null), [])
    assert.deepEqual(proposalReviewRows([]), [])
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('the write gate treats a claim contained in a longer one as a near duplicate', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线，贴图也一样' }, { now: NOW })
    const blocked = writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线' }, { now: NOW })
    assert.equal(blocked.status, 'near-duplicate')
    assert.ok(blocked.containment >= NEAR_DUPLICATE_CONTAINMENT)
    const different = writeMemory(project, { kind: 'fact', claim: '行为树节点上限 5000' }, { now: NOW })
    assert.equal(different.status, 'created')
    const numbers = writeMemory(project, { kind: 'fact', claim: '行为树节点上限 8000' }, { now: NOW })
    assert.equal(numbers.status, 'created', 'a different number is a different fact')
    assert.equal(readMemory(project).active.length, 3)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('the forgetting score values rules and use over age, and retire candidates stay proposals', () => {
  const project = tempProject()
  try {
    const old = new Date('2024-01-01T00:00:00.000Z')
    const episode = writeMemory(project, { kind: 'episode', claim: '一次性的排查经验：重启就好' }, { now: old })
    const fact = writeMemory(project, { kind: 'fact', claim: '行为树节点上限 5000' }, { now: old })
    writeMemory(project, { kind: 'rule', claim: '数值只存在 data/ 目录' }, { now: old })
    writeMemory(project, { kind: 'promise', claim: '补上美术导入校验', status: 'open' }, { now: old })
    const active = readMemory(project).active
    const episodeScore = importanceOf(active.find((entry) => entry.id === episode.entry.id), null, NOW)
    const factScore = importanceOf(active.find((entry) => entry.id === fact.entry.id), null, NOW)
    assert.ok(episodeScore.score < factScore.score, 'a fact outweighs an unused episode')
    assert.ok(episodeScore.ageDays > 90)
    assert.ok(episodeScore.score < RETIRE_IMPORTANCE)
    const report = retireCandidates(active, new Map(), NOW)
    assert.deepEqual(report.candidates.map((row) => row.kind), ['episode'])
    assert.deepEqual(report.protected.map((row) => row.kind).sort(), ['promise', 'rule'])
    // Use rescues an entry: twenty searches put it far above the threshold.
    const used = new Map([[episode.entry.id, { count: 20, lastAt: NOW.toISOString() }]])
    assert.equal(retireCandidates(active, used, NOW).candidates.length, 0)
    // Dreaming reports the candidate as a proposal and still writes no tombstone.
    const dry = dream(project, { now: NOW })
    assert.equal(dry.byKind.retire, 1)
    assert.equal(readMemory(project).active.length, 4)
    const retirement = readProposals(project).open.find((proposal) => proposal.kind === 'retire')
    assert.equal(retirement.payload.reason, 'low-importance')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a search records touches and the touch log is append-only', () => {
  const project = tempProject()
  try {
    const entry = writeMemory(project, { kind: 'fact', claim: '行为树节点上限 5000' }, { now: NOW })
    assert.equal(searchMemory(project, '行为树', { now: NOW }).length, 1)
    assert.equal(searchMemory(project, '行为树', { now: NOW }).length, 1)
    assert.equal(searchMemory(project, '不存在的主题', { now: NOW }).length, 0, 'a miss is not a touch')
    const first = touchStats(project)
    assert.equal(first.stats.get(entry.entry.id).count, 2)
    const lines = readFileSync(join(project, 'memory', 'touches.jsonl'), 'utf8').trim().split('\n')
    assert.equal(lines.length, 2)
    assert.equal(JSON.parse(lines[0]).type, 'touch')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('neither dream nor decide can rewrite an entry without an explicit approval', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线' }, { now: NOW })
    writeMemory(project, { kind: 'fact', claim: '美术命名一律小写加下划线（重复）', force: true }, { now: NOW })
    dream(project, { now: NOW })
    dream(project, { now: NOW })
    assert.equal(readMemory(project).active.length, 2, 'repeated passes still change nothing')
    assert.equal(readProposals(project).open.length, 1, 'the same targets are not proposed twice')
    assert.throws(() => decideProposals(project, {}, { now: NOW }), (error) => error.status === 400)
    assert.equal(readMemory(project).active.length, 2)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a hand-written index is moved aside once instead of silently overwritten', () => {
  const project = tempProject()
  try {
    const memoryDir = join(project, 'memory')
    mkdirSync(memoryDir, { recursive: true })
    writeFileSync(join(memoryDir, 'MEMORY.md'), '# 我自己写的索引\n- 手写条目\n', 'utf8')
    assert.equal(indexStatus(project).foreign, true)
    const rebuilt = rebuildIndex(project, { now: NOW })
    assert.ok(rebuilt.foreign, 'the foreign file must be reported')
    assert.ok(existsSync(rebuilt.foreign))
    assert.ok(readFileSync(join(memoryDir, 'MEMORY.md'), 'utf8').startsWith(INDEX_MARKER))
    assert.equal(readdirSync(memoryDir).some((name) => name.includes('.foreign-')), true)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('a missing or lagging index repairs itself while the panel reads it', () => {
  const project = tempProject()
  try {
    // Nothing stored yet: no index is invented out of thin air.
    assert.equal(ensureIndex(project, { now: NOW }), null)
    assert.equal(indexStatus(project).exists, false)

    writeMemory(project, { kind: 'fact', claim: '敌人受击后 0.4 秒进入硬直' }, { now: NOW })
    const built = indexStatus(project)
    assert.equal(built.exists, true)
    assert.equal(ensureIndex(project, { now: NOW }), null, 'a fresh index is left alone')

    // Deleted by hand: the next read puts it back.
    rmSync(built.path)
    const restored = ensureIndex(project, { now: NOW })
    assert.ok(restored && restored.lines > 0)
    assert.equal(indexStatus(project).exists, true)

    // A crash between the append and the rebuild leaves the index behind the
    // entries file; the read repairs that too.
    const later = new Date(Date.now() + 60_000)
    utimesSync(join(project, 'memory', 'entries.jsonl'), later, later)
    assert.ok(ensureIndex(project, { now: NOW }), 'a lagging index is rebuilt')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('the self-repair leaves a hand-written index untouched', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'fact', claim: '数值只存在 data/ 目录' }, { now: NOW })
    const file = indexStatus(project).path
    writeFileSync(file, '# 我自己写的索引\n', 'utf8')
    assert.equal(ensureIndex(project, { now: NOW }), null)
    assert.equal(readFileSync(file, 'utf8'), '# 我自己写的索引\n')
    assert.equal(readdirSync(join(project, 'memory')).some((name) => name.includes('.foreign-')), false)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('the index reports over budget instead of growing without bound', () => {
  const project = tempProject()
  try {
    for (let index = 0; index < MAX_INDEX_LINES + 30; index += 1) {
      writeMemory(project, { kind: 'fact', claim: `事实 ${index}：每个条目都要能追溯到证据或会话`, force: true }, { now: NOW })
    }
    const status = indexStatus(project)
    assert.equal(status.over, true)
    assert.ok(status.lines <= MAX_INDEX_LINES + 1)
    assert.match(readFileSync(status.path, 'utf8'), /未列出|截断/)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('the panel payload carries counters, recent entries and open questions', () => {
  const project = tempProject()
  try {
    writeMemory(project, { kind: 'question', claim: '敌人 AI 感知频率取多少？' }, { now: NOW })
    writeMemory(project, { kind: 'rule', claim: '数值只存在 data/ 目录' }, { now: NOW })
    const payload = memoryStatus(project, { now: NOW })
    assert.equal(payload.exists, true)
    assert.equal(payload.entries, 2)
    assert.equal(payload.questions.length, 1)
    assert.equal(payload.recent.length, 2)
    assert.equal(payload.byKind.rule, 1)
    assert.equal(payload.limits.maxIndexLines, MAX_INDEX_LINES)
    assert.match(payload.entriesFile, /entries\.jsonl$/)
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

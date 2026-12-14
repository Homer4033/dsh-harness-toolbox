/**
 * Model-authored memory proposals.
 *
 * The rule engine in `memory.js` finds duplicates by similarity and retirement
 * candidates by age; it cannot judge that two differently worded claims say the
 * same thing, or that a fact is superseded by a newer one in another entry. This
 * module lets the profile's default model propose that set; raw entries are
 * never rewritten automatically. A proposal becomes a tombstone only through an
 * explicit `decideProposals()` decision.
 *
 * Two hard rules keep that from becoming a silent memory shredder:
 *
 * 1. The model only chooses *what* to merge / retire / resolve; every payload
 *    (`claims`, `similarity`, `importance`, `ageDays`) is recomputed here from
 *    the real store. A hallucinated id is dropped, never written.
 * 2. `guardAutoApply()` remains the conservative predicate for any future
 *    derived-layer automation: protected kinds (`rule` / `decision` / open
 *    `promise`), numeric conflicts and merges below the weakest-pair floor are
 *    never eligible. Raw entries have no automatic apply path at all.
 *
 * A model failure throws; the batch falls back to the deterministic rules and
 * reports `fallback: 'rules'`, so a missing provider or a rate limit never
 * blocks the nightly pass.
 */

import {
  importanceOf,
  memoryRoot,
  readProposals,
  similarityV2,
  activeEntries,
  touchStats,
  writeProposals,
} from './memory.js'

export const AI_PASS = {
  /** Entries sent to the model in one request. */
  maxInputEntries: 120,
  /** Claim characters per entry, so one huge claim cannot flood the prompt. */
  claimChars: 240,
  /** Caps the JSON answer; a truncated answer falls back to the rules. */
  maxOutputTokens: 1_600,
  timeoutMs: 60_000,
  /** A merge below this similarity is only proposed, never auto-applied. */
  mergeMinScore: 0.45,
  /** Proposal records per pass, matching the rule engine's per-pass budget. */
  maxProposals: 40,
}

const PROTECTED_KINDS = new Set(['rule', 'decision'])

function aiError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function clampText(value, max) {
  const text = typeof value === 'string' ? value : ''
  return text.length <= max ? text : `${text.slice(0, max)}…`
}

function ageDaysOf(entry, now) {
  const at = new Date(entry && entry.at ? entry.at : now)
  if (Number.isNaN(at.getTime())) return 0
  return Math.max(0, Math.round((now.getTime() - at.getTime()) / 86_400_000))
}

function accessCountOf(entry) {
  const count = Number(entry && entry.accessCount)
  return Number.isFinite(count) && count > 0 ? Math.round(count) : 0
}

function touchCountOf(entry, stats) {
  const row = stats instanceof Map ? stats.get(entry && entry.id) : undefined
  const count = Number(row && row.count)
  if (Number.isFinite(count) && count > 0) return Math.round(count)
  return accessCountOf(entry)
}

/** `rule` / `decision` / an open promise: never auto-decided, only proposed. */
export function protectedEntry(entry) {
  if (!entry || typeof entry !== 'object') return false
  if (PROTECTED_KINDS.has(entry.kind)) return true
  return entry.kind === 'promise' && entry.status === 'open'
}

/**
 * The request: active entries as compact JSON plus the proposal keys already in
 * the queue (so the model does not re-propose a decided or rejected pair).
 */
export function buildAiPrompt(entries, queueKeys, now = new Date(), stats = null) {
  const list = Array.isArray(entries) ? entries.slice() : []
  const rows = list.slice(0, AI_PASS.maxInputEntries).map((entry) => ({
    id: entry.id,
    kind: entry.kind,
    claim: clampText(entry.claim, AI_PASS.claimChars),
    ageDays: ageDaysOf(entry, now),
    confidence: entry.confidence || 'medium',
    accessCount: touchCountOf(entry, stats),
  }))
  const system = [
    'You maintain the long-term memory store of a software project.',
    'You receive the active entries and the proposal keys that already exist.',
    'Reply with JSON only, no prose and no markdown, exactly:',
    '{"proposals":[{"kind":"merge","ids":["id1","id2"],"keep":"id1","reason":"..."}]}',
    'Proposal kinds:',
    '- merge: two or more entries that state the same fact. "keep" must be one of ids.',
    '- retire: exactly one entry that is stale, superseded or no longer useful. Same reason field.',
    '- conflict: exactly two entries that contradict each other; "suggestKeep" must be one of ids.',
    'Rules:',
    '- ids must come from the entries you were given; never invent an id.',
    '- at most 8 merge, 8 retire and 8 conflict proposals.',
    '- skip a proposal whose key is already listed in "existing".',
    '- `rule`, `decision` and open `promise` entries are contracts: propose merging or a conflict resolution for them if you must, but never propose retiring them.',
    'If nothing is worth proposing, reply {"proposals":[]}.',
  ].join('\n')
  const user = JSON.stringify({ entries: rows, existing: Array.isArray(queueKeys) ? queueKeys.slice(0, 200) : [] })
  return { system, user, entries: rows.length }
}

/** Strip a markdown fence and pull the first JSON object out of the answer. */
function jsonBody(text) {
  const raw = typeof text === 'string' ? text.trim() : ''
  if (!raw) throw aiError('empty-answer', 'the model returned an empty answer')
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced ? fenced[1].trim() : raw
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start < 0 || end <= start) throw aiError('invalid-json', 'the model answer has no JSON object')
  try {
    return JSON.parse(body.slice(start, end + 1))
  } catch (error) {
    throw aiError('invalid-json', `the model answer is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * Validate the model's answer into `{ kind, ids, keep?, suggestKeep?, reason }`
 * candidates. Unknown ids, unknown kinds, structural mistakes and duplicate id
 * sets are dropped and counted; nothing here is trusted beyond the choice.
 */
export function parseAiProposals(text, entriesById) {
  const byId = entriesById instanceof Map ? entriesById : new Map()
  const body = jsonBody(text)
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Array.isArray(body.proposals)) {
    throw aiError('invalid-shape', 'the model answer must be an object with a proposals array')
  }
  const raw = body.proposals
  const proposals = []
  const seen = new Set()
  let dropped = 0
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      dropped += 1
      continue
    }
    const kind = typeof item.kind === 'string' ? item.kind.toLowerCase() : ''
    const ids = Array.isArray(item.ids) ? item.ids.filter((id) => typeof id === 'string' && id) : []
    const unique = []
    for (const id of ids) {
      if (byId.has(id) && !unique.includes(id)) unique.push(id)
    }
    if (unique.length !== ids.length) dropped += 1
    const reason = clampText(item.reason, 300)
    if (!['merge', 'retire', 'conflict'].includes(kind)) {
      dropped += 1
      continue
    }
    if (kind === 'merge') {
      if (unique.length < 2) {
        dropped += 1
        continue
      }
      const keep = typeof item.keep === 'string' && unique.includes(item.keep) ? item.keep : unique[0]
      const key = `merge:${unique.slice().sort().join(',')}`
      if (seen.has(key)) {
        dropped += 1
        continue
      }
      seen.add(key)
      proposals.push({ kind, ids: unique, keep, reason })
      continue
    }
    if (kind === 'retire') {
      if (unique.length !== 1) {
        dropped += 1
        continue
      }
      const key = `retire:${unique[0]}`
      if (seen.has(key)) {
        dropped += 1
        continue
      }
      seen.add(key)
      proposals.push({ kind, ids: unique, reason })
      continue
    }
    if (unique.length !== 2) {
      dropped += 1
      continue
    }
    const suggestKeep = typeof item.suggestKeep === 'string' && unique.includes(item.suggestKeep) ? item.suggestKeep : unique[0]
    const key = `conflict:${unique.slice().sort().join(',')}`
    if (seen.has(key)) {
      dropped += 1
      continue
    }
    seen.add(key)
    proposals.push({ kind, ids: unique, suggestKeep, reason })
  }
  if (raw.length > 0 && proposals.length === 0 && dropped > 0) {
    throw aiError('invalid-proposals', 'none of the model proposals survived validation')
  }
  return { proposals, dropped, entries: raw.length }
}

function claimRow(entry) {
  return { id: entry.id, kind: entry.kind, claim: entry.claim }
}

/**
 * The similarity a merge is guarded by is the worst pair, not the best one:
 * one good pair must never drag an unrelated member into a merge. Any numeric
 * conflict anywhere in the group marks the whole summary as conflicting.
 */
function mergeSimilarity(entries) {
  let worst = null
  let conflict = false
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const ratio = similarityV2(entries[i].claim, entries[j].claim)
      if (ratio.numericConflict) conflict = true
      if (worst === null || ratio.score < worst.score) worst = ratio
    }
  }
  if (worst === null) return { score: 0, chars: 0, tokens: 0, containment: 0, numericConflict: false }
  return { ...worst, numericConflict: worst.numericConflict || conflict }
}

/**
 * Turn validated choices into proposal candidates with locally computed
 * payloads. The model never supplies a claim, a similarity or an importance.
 */
export function buildCandidates(proposals, entriesById, now = new Date(), stats = null) {
  const byId = entriesById instanceof Map ? entriesById : new Map()
  const candidates = []
  for (const proposal of Array.isArray(proposals) ? proposals : []) {
    const entries = proposal.ids.map((id) => byId.get(id)).filter(Boolean)
    if (entries.length !== proposal.ids.length) continue
    if (proposal.kind === 'merge') {
      const keepEntry = byId.get(proposal.keep) || entries[0]
      const keep = keepEntry.id
      const drop = entries.filter((entry) => entry.id !== keep).map((entry) => entry.id)
      if (drop.length === 0) continue
      const payload = {
        keep,
        ids: entries.map((entry) => entry.id),
        drop,
        claims: [keepEntry, ...entries.filter((entry) => entry.id !== keep)].map(claimRow),
        similarity: mergeSimilarity(entries),
        reason: proposal.reason || '',
        source: 'ai',
      }
      candidates.push({ kind: 'merge', ids: payload.ids, payload, entries })
      continue
    }
    if (proposal.kind === 'retire') {
      const entry = entries[0]
      const touch = stats instanceof Map ? stats.get(entry.id) || null : { count: accessCountOf(entry) }
      const importance = importanceOf(entry, touch, now)
      const payload = {
        ids: [entry.id],
        claims: [claimRow(entry)],
        reason: proposal.reason || 'stale',
        importance: importance.score,
        ageDays: importance.ageDays,
        accessCount: importance.accessCount,
        source: 'ai',
      }
      candidates.push({ kind: 'retire', ids: payload.ids, payload, entries })
      continue
    }
    const [left, right] = entries
    const suggestKeep = proposal.suggestKeep && proposal.ids.includes(proposal.suggestKeep)
      ? proposal.suggestKeep
      : left.id
    const payload = {
      ids: [left.id, right.id],
      claims: [claimRow(left), claimRow(right)],
      suggestKeep,
      similarity: similarityV2(left.claim, right.claim),
      reason: proposal.reason || '',
      source: 'ai',
    }
    candidates.push({ kind: 'conflict', ids: payload.ids, payload, entries })
  }
  return candidates
}

/**
 * Whether an accepted candidate may be applied without a human: no protected
 * target, and a merge needs a real similarity floor. Everything else stays an
 * open proposal, so the human path keeps working exactly as before.
 */
export function guardAutoApply(candidate) {
  if (!candidate || !candidate.payload) return false
  const entries = Array.isArray(candidate.entries) ? candidate.entries : []
  if (entries.some((entry) => protectedEntry(entry))) return false
  if (candidate.kind === 'merge') {
    const similarity = candidate.payload.similarity || {}
    if (similarity.numericConflict === true) return false
    const score = Number(similarity.score)
    if (!Number.isFinite(score) || score < AI_PASS.mergeMinScore) return false
  }
  return true
}

/**
 * One AI pass over one project. Writes the model's proposals through the same
 * queue as the rules and leaves every raw entry untouched. Raw merges,
 * retirements and conflict resolutions become tombstones only through an
 * explicit decideProposals() call. Throws when the model or its answer is
 * unusable; the caller falls back.
 */
export async function aiDream(root, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date()
  const route = options.route && typeof options.route === 'object' ? options.route : null
  if (!route || typeof route.provider !== 'string' || !route.provider || typeof route.model !== 'string' || !route.model) {
    throw aiError('no-route', 'no default model route is configured')
  }
  if (typeof options.call !== 'function') throw aiError('no-caller', 'no model caller is available')
  const projectRoot = memoryRoot(root)
  const entries = activeEntries(root)
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]))
  const queue = readProposals(projectRoot)
  if (entries.length === 0) {
    return {
      mode: 'ai',
      provider: route.provider,
      model: route.model,
      proposed: 0,
      skipped: 0,
      applied: false,
      autoApplied: 0,
      pending: queue.open.length,
      open: queue.open.length,
      byKind: { merge: 0, retire: 0, conflict: 0 },
      index: null,
      text: '记忆库是空的，没有需要整理的内容。',
    }
  }
  const touches = touchStats(projectRoot)
  const prompt = buildAiPrompt(entries, queue.proposals.map((proposal) => proposal.key).filter(Boolean), now, touches.stats)
  const answer = await options.call({
    provider: route.provider,
    model: route.model,
    system: prompt.system,
    user: prompt.user,
    maxTokens: AI_PASS.maxOutputTokens,
    timeoutMs: AI_PASS.timeoutMs,
  })
  const parsed = parseAiProposals(answer, entriesById)
  const candidates = buildCandidates(parsed.proposals, entriesById, now, touches.stats)
  const written = writeProposals(projectRoot, candidates, {
    now,
    by: 'ai',
    limit: Number.isFinite(Number(options.limit)) ? Number(options.limit) : AI_PASS.maxProposals,
  })
  // Raw entries are never auto-decided: the model's choices become ordinary
  // open proposals, and only an explicit decideProposals() call may tombstone.
  const open = readProposals(projectRoot).open
  const counts = { merge: 0, retire: 0, conflict: 0 }
  for (const record of written.created) counts[record.kind] += 1
  const text = [
    `AI 提案 · ${route.provider}/${route.model}`,
    written.created.length
      ? `新增提案 ${written.created.length} 条（合并 ${counts.merge} / 退役 ${counts.retire} / 矛盾 ${counts.conflict}）`
      : '没有新的提案',
    '没有自动应用：原始条目不会由模型自动改写，请 review 后显式 decide（或由面板接受 / 驳回）',
    `待处理提案 ${open.length} 条`,
  ].join('\n')
  return {
    mode: 'ai',
    provider: route.provider,
    model: route.model,
    proposed: written.created.length,
    skipped: written.skipped + parsed.dropped,
    applied: false,
    autoApplied: 0,
    pending: open.length,
    open: open.length,
    byKind: counts,
    merge: counts.merge,
    retire: counts.retire,
    conflicts: counts.conflict,
    protectedCandidates: 0,
    created: written.created.map((record) => ({ id: record.id, kind: record.kind, key: record.key })),
    index: null,
    text,
  }
}

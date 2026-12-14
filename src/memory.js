/**
 * Agent memory for one project directory.
 *
 * The store lives inside the project so it is versioned, reviewable and
 * diffable: `<root>/memory/*.jsonl` are append-only records, `MEMORY.md` is an
 * index the plugin regenerates and never a hand-edited document. Nothing here
 * talks to a model: retrieval is deterministic term overlap, similarity is a
 * lexical blend, so the whole module is unit-testable and a tool call costs no
 * tokens beyond its own arguments.
 *
 * Consolidation is proposal-first. A dreaming pass only appends proposals
 * (`merge` / `retire` / `conflict`) to `proposals.jsonl`; `decideProposals()`
 * is the single function that turns an approved proposal into a tombstone, and
 * it is only reachable from an agent tool or a human click. There is no
 * automatic apply anywhere.
 *
 * The write path is gated, because every memory entry is a prediction that a
 * later session will rely on it (see the plugin contract): exact duplicates are
 * returned instead of stored, near-duplicates need `supersedes` or `force`,
 * contradicting rules need to supersede the old one, and anything whose source
 * is `external` is quarantined and can never become a rule.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync, appendFileSync, rmSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'

export const MEMORY_DIR = 'memory'
export const ENTRIES_FILE = 'entries.jsonl'
export const QUARANTINE_FILE = 'quarantine.jsonl'
export const PROPOSALS_FILE = 'proposals.jsonl'
export const TOUCHES_FILE = 'touches.jsonl'
export const INDEX_FILE = 'MEMORY.md'
export const PAGES_DIR = 'pages'
export const OVERVIEW_PAGE = 'overview.md'
export const PAGE_MARKER = '<!-- compression-tiers:memory:page:overview -->'
export const MAX_PAGE_BYTES = 24_000

/** The index is injected at session start; going over it silently truncates. */
export const MAX_INDEX_LINES = 200
export const MAX_INDEX_BYTES = 25_000
export const INDEX_MARKER = '<!-- compression-tiers:memory:index -->'

export const MEMORY_KINDS = ['rule', 'decision', 'fact', 'question', 'promise', 'episode', 'skill']
export const MEMORY_SOURCES = ['self', 'human', 'external']
export const MEMORY_CONFIDENCE = ['low', 'medium', 'high']
export const PROMISE_STATUS = ['open', 'done', 'dropped']

/** Consolidation is proposal-first: these are the only things dreaming produces. */
export const PROPOSAL_KINDS = ['merge', 'retire', 'conflict']
export const PROPOSAL_STATUS = ['open', 'accepted', 'rejected']
export const PROPOSAL_DECIDERS = ['dream', 'agent', 'human', 'ai']
/** The proposals file is append-only; this caps how many distinct ones we keep. */
export const MAX_PROPOSALS = 2_000
/** New proposals per project per pass, so one bad store cannot flood the queue. */
export const MAX_PROPOSALS_PER_PASS = 40
/** A merge proposal keeps the surviving claim plus a few peers, not the whole cluster. */
const MAX_PROPOSAL_CLAIMS = 5

/** A rule or decision may only be written by the agent or by a human. */
const TRUSTED_KINDS = new Set(['rule', 'decision'])

const MAX_CLAIM = 400
const MAX_WHY = 800
const MAX_EVIDENCE = 8
const MAX_EVIDENCE_CHARS = 300
const MAX_RECORD_BYTES = 8_000
const MAX_ENTRIES = 5_000
/** Token-set Jaccard at or above this counts as the same memory. */
export const NEAR_DUPLICATE = 0.8
/** A short claim almost fully contained in a longer one is the same memory too. */
export const NEAR_DUPLICATE_CONTAINMENT = 0.9
/** Dreaming clusters below the write gate: a proposal may be softer than a block. */
export const DREAM_MERGE_THRESHOLD = 0.72
/**
 * A claim pair that names different numbers is a different claim. Keep the
 * score strictly below the AI merge floor (0.45) so no gate can treat it as a
 * merge candidate, and report the conflict to guards explicitly.
 */
export const NUMERIC_CONFLICT_CAP = 0.44
/** Importance below this plus age above the minimum becomes a retire proposal. */
export const RETIRE_IMPORTANCE = 0.6
export const RETIRE_MIN_AGE_DAYS = 90
/** Type weight of the forgetting score; rules and decisions lead on purpose. */
export const IMPORTANCE_BY_KIND = {
  rule: 3,
  decision: 3,
  promise: 1.5,
  fact: 2,
  skill: 1.2,
  episode: 1,
  question: 0.8,
}
/** Claims shorter than this are never merged: "ok" is not a memory. */
const MIN_MERGE_CHARS = 12
/** A containment ratio is only meaningful once both sides carry this many tokens. */
const MIN_CONTAINMENT_TOKENS = 5
/** One shared ASCII word is not a duplicate; two are worth comparing. */
const MIN_WORD_TOKENS = 2
const DAY_MS = 86_400_000
const MAX_TOUCHES_PER_CALL = 50

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const ENTRY_TYPES = new Set(['entry', 'tombstone'])
const PROPOSAL_TYPES = new Set(['proposal', 'proposal-status'])
const TOUCH_TYPES = new Set(['touch'])

function memoryError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

/** Absolute project root, or a 400. Directories are never created for a caller. */
export function memoryRoot(root) {
  const value = typeof root === 'string' ? root.trim() : ''
  if (!value || !isAbsolute(value)) throw memoryError(400, 'the memory store needs an absolute project directory')
  if (!existsSync(value)) throw memoryError(400, `project directory does not exist: ${value}`)
  return resolve(value)
}

export function memoryDir(root) {
  return join(memoryRoot(root), MEMORY_DIR)
}

function fileOf(root, name) {
  return join(memoryDir(root), name)
}

function readText(file) {
  try {
    return readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  } catch {
    return ''
  }
}

/** Records are JSON lines; a corrupt line is counted, never thrown away whole. */
function parseLines(text, types) {
  const allowed = types || ENTRY_TYPES
  const records = []
  let bad = 0
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const record = JSON.parse(trimmed)
      if (!record || typeof record !== 'object' || !allowed.has(record.type)) {
        bad += 1
        continue
      }
      records.push(record)
    } catch {
      bad += 1
    }
  }
  return { records, bad }
}

function readRecords(root, name, types) {
  return parseLines(readText(fileOf(root, name)), types)
}

function appendRecord(root, name, record) {
  const body = JSON.stringify(record)
  if (Buffer.byteLength(body) > MAX_RECORD_BYTES) {
    throw memoryError(413, `memory record is larger than ${MAX_RECORD_BYTES} bytes`)
  }
  mkdirSync(memoryDir(root), { recursive: true })
  appendFileSync(fileOf(root, name), body + '\n', 'utf8')
  return record
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/**
 * Windows keeps the destination locked while an indexer or the antivirus scans
 * the fresh temp file, and `rename` then reports EPERM even though the name is
 * free. Retry with a short backoff, then fall back to an in-place write so a
 * scan can never turn one memory write into a hard failure.
 */
function atomicWrite(file, text) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now().toString(36)}`
  writeFileSync(tmp, text, 'utf8')
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      renameSync(tmp, file)
      return
    } catch (error) {
      const code = error && error.code
      if (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES') break
      sleepSync(15 * (attempt + 1))
    }
  }
  writeFileSync(file, text, 'utf8')
  try {
    rmSync(tmp, { force: true })
  } catch {
    // A leftover temp file is harmless; the next rebuild overwrites the index.
  }
}

/**
 * Every entry, with tombstones applied. `active` is what index, search and the
 * counts use; `entries` keeps superseded rows so an audit can follow the chain.
 */
export function readMemory(root) {
  const entriesFile = readRecords(root, ENTRIES_FILE)
  const quarantineFile = readRecords(root, QUARANTINE_FILE)
  const entries = entriesFile.records.filter((record) => record.type === 'entry')
  const tombstones = entriesFile.records.filter((record) => record.type === 'tombstone')
  const byId = new Map()
  for (const entry of entries) byId.set(entry.id, entry)
  for (const tombstone of tombstones) {
    const entry = byId.get(tombstone.id)
    if (!entry) continue
    entry.invalid = true
    entry.supersededBy = tombstone.supersededBy || tombstone.by || null
    entry.invalidReason = tombstone.reason || 'superseded'
  }
  const active = entries.filter((entry) => entry.invalid !== true)
  return {
    root: memoryRoot(root),
    dir: memoryDir(root),
    entries,
    active,
    tombstones,
    badLines: entriesFile.bad + quarantineFile.bad,
    quarantine: quarantineFile.records.filter((record) => record.type === 'entry'),
  }
}

/** Normalized text for comparisons: NFKC, lowercase, punctuation dropped. */
export function normalizeText(value) {
  return String(value === undefined || value === null ? '' : value)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
}

function asciiTokens(text) {
  const words = String(text).match(/[a-z0-9][a-z0-9_-]*/g)
  return words ? words : []
}

/** CJK runs contribute character bigrams; ASCII contributes whole words. */
export function tokensOf(value) {
  const normalized = String(value === undefined || value === null ? '' : value)
    .normalize('NFKC')
    .toLowerCase()
  const out = new Set(asciiTokens(normalized))
  const runs = normalized.match(/[\u3400-\u9fff]+/g) || []
  for (const run of runs) {
    const chars = Array.from(run)
    if (chars.length === 1) out.add(chars[0])
    for (let i = 0; i < chars.length - 1; i += 1) out.add(chars[i] + chars[i + 1])
  }
  return out
}

/** Only the CJK bigrams: word order inside one script is not a difference. */
function cjkBigramsOf(value) {
  const normalized = String(value === undefined || value === null ? '' : value)
    .normalize('NFKC')
    .toLowerCase()
  const out = new Set()
  for (const run of normalized.match(/[\u3400-\u9fff]+/g) || []) {
    const chars = Array.from(run)
    if (chars.length === 1) out.add(chars[0])
    for (let i = 0; i < chars.length - 1; i += 1) out.add(chars[i] + chars[i + 1])
  }
  return out
}

/** Only the ASCII words: "battleframe" and "BattleFrame" are the same token. */
function wordSetOf(value) {
  const normalized = String(value === undefined || value === null ? '' : value)
    .normalize('NFKC')
    .toLowerCase()
  return new Set(asciiTokens(normalized))
}

function jaccardOf(left, right) {
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const token of left) if (right.has(token)) shared += 1
  return shared / (left.size + right.size - shared)
}

/** A single ASCII word in both claims is shared vocabulary, not a duplicate. */
function wordJaccard(left, right) {
  if (Math.min(left.size, right.size) < MIN_WORD_TOKENS) return 0
  return jaccardOf(left, right)
}

function numbersOf(value) {
  return new Set((String(value === undefined || value === null ? '' : value).match(/\d+(?:\.\d+)?/g) || []))
}

/**
 * Two claims that both name numbers and share none of them describe different
 * things ("上限 5000" vs "上限 8000"); lexical similarity alone would miss it.
 */
function numericConflict(left, right) {
  if (!left.size || !right.size) return false
  for (const number of left) if (right.has(number)) return false
  return true
}

function round(value, digits = 4) {
  return Number(Number(value).toFixed(digits))
}

/** The one blend the write gate and the proposal queue share. */
function blendedScore(chars, tokens, containment) {
  return Math.max(chars, tokens, containment * 0.95)
}

/** Jaccard overlap of the two token sets, in [0, 1]. */
export function similarity(a, b) {
  return jaccardOf(tokensOf(a), tokensOf(b))
}

/**
 * Similarity v2, the one the write gate and dreaming share: the same text says
 * the same thing when it shares character bigrams, shares words, or when one
 * side is almost entirely contained in the other. Numbers must agree: two
 * claims that both name numbers and share none are different claims, so both
 * the score and the containment are suppressed ("上限 5000" vs "上限 8000").
 *
 * Paraphrases that swap every word still score low — no model runs here, and
 * this is lexical only on purpose.
 */
export function similarityV2(a, b) {
  const left = tokensOf(a)
  const right = tokensOf(b)
  const chars = jaccardOf(cjkBigramsOf(a), cjkBigramsOf(b))
  const tokens = wordJaccard(wordSetOf(a), wordSetOf(b))
  const conflict = numericConflict(numbersOf(a), numbersOf(b))
  const containment = conflict ? 0 : containmentOf(left, right)
  const score = conflict ? Math.min(blendedScore(chars, tokens, containment), NUMERIC_CONFLICT_CAP) : blendedScore(chars, tokens, containment)
  return {
    score: round(score),
    chars: round(chars),
    tokens: round(tokens),
    containment: round(containment),
    numericConflict: conflict,
  }
}

const NEGATIONS = ['不要', '不得', '禁止', '别', '不能', '不可', '避免', 'never', 'not', 'avoid', "don't", 'dont', 'no']
/** Modal words are stripped before the body comparison, so "必须做 X" and "不要做 X" meet. */
const MODALS = ['必须', '务必', '一定要', '可能需要', '需要', 'must', 'should', 'always', '须']

function negationHits(normalized) {
  return NEGATIONS.filter((word) => normalized.includes(word))
}

function stripWords(body) {
  let rest = body
  for (const word of NEGATIONS.concat(MODALS)) rest = rest.split(word).join('')
  return rest
}

/**
 * Overlap relative to the smaller side: a containment test, not Jaccard. Tiny
 * sets are excluded, otherwise every short claim would be "contained" in every
 * long one that happens to repeat two of its characters.
 */
function containmentOf(left, right) {
  if (left.size === 0 || right.size === 0) return 0
  if (Math.min(left.size, right.size) < MIN_CONTAINMENT_TOKENS) return 0
  let shared = 0
  for (const token of left) if (right.has(token)) shared += 1
  return shared / Math.min(left.size, right.size)
}

/**
 * Two claims contradict when they say the same thing with the opposite
 * polarity ("必须用 X" vs "不要用 X"). Stripping the negation words before the
 * comparison is crude but deterministic, and it only ever asks the writer to
 * supersede — it never silently rewrites a rule.
 */
export function contradicting(a, b) {
  const left = normalizeText(a)
  const right = normalizeText(b)
  if (!left || !right || left === right) return false
  const leftHits = negationHits(left)
  const rightHits = negationHits(right)
  if (leftHits.length === rightHits.length) return false
  const leftBody = stripWords(left)
  const rightBody = stripWords(right)
  if (!leftBody || !rightBody) return false
  return leftBody === rightBody || containmentOf(tokensOf(leftBody), tokensOf(rightBody)) >= 0.85
}

function entryId(kind, taken) {
  const prefix = kind.slice(0, 4)
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const id = `${prefix}-${Date.now().toString(36)}-${randomBytes(2).toString('hex')}`
    if (!taken.has(id)) return id
  }
  return `${prefix}-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`
}

function asStringList(value) {
  if (value === undefined || value === null || value === '') return []
  const list = Array.isArray(value) ? value : [value]
  return list
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function normalizeScope(value) {
  const scope = String(value === undefined || value === null || value === '' ? 'project' : value).trim()
  if (scope === 'project' || scope === 'session') return scope
  const role = /^role:([a-z0-9][a-z0-9-]{0,31})$/.exec(scope)
  if (role) return `role:${role[1]}`
  throw memoryError(400, 'scope must be project, session or role:<name> (lowercase, 1-32 chars)')
}

/** Everything a write has to satisfy before it may touch the store. */
export function validateEntryInput(input) {
  const source = input && typeof input === 'object' ? input : {}
  const rawKind = String(source.kind || '').trim()
  if (!MEMORY_KINDS.includes(rawKind)) {
    throw memoryError(400, `kind must be one of ${MEMORY_KINDS.join(', ')}`)
  }
  const claim = typeof source.claim === 'string' ? source.claim.trim() : ''
  if (!claim) throw memoryError(400, 'claim is required: one sentence a later session can act on')
  if (claim.length > MAX_CLAIM) throw memoryError(400, `claim is longer than ${MAX_CLAIM} characters`)
  const why = typeof source.why === 'string' ? source.why.trim() : ''
  if (why.length > MAX_WHY) throw memoryError(400, `why is longer than ${MAX_WHY} characters`)
  const evidence = asStringList(source.evidence)
  if (evidence.length > MAX_EVIDENCE) throw memoryError(400, `evidence accepts at most ${MAX_EVIDENCE} items`)
  for (const item of evidence) {
    if (item.length > MAX_EVIDENCE_CHARS) throw memoryError(400, `an evidence item is longer than ${MAX_EVIDENCE_CHARS} characters`)
  }
  const scope = normalizeScope(source.scope)
  const origin = String(source.source || 'self').trim()
  if (!MEMORY_SOURCES.includes(origin)) throw memoryError(400, `source must be one of ${MEMORY_SOURCES.join(', ')}`)
  const confidence = String(source.confidence || 'medium').trim()
  if (!MEMORY_CONFIDENCE.includes(confidence)) throw memoryError(400, `confidence must be one of ${MEMORY_CONFIDENCE.join(', ')}`)
  const deadline = source.deadline === undefined || source.deadline === null || source.deadline === '' ? '' : String(source.deadline).trim()
  if (deadline && !DATE_RE.test(deadline)) throw memoryError(400, 'deadline must be YYYY-MM-DD')
  const expiresAt = source.expiresAt === undefined || source.expiresAt === null || source.expiresAt === '' ? '' : String(source.expiresAt).trim()
  if (expiresAt && !DATE_RE.test(expiresAt)) throw memoryError(400, 'expiresAt must be YYYY-MM-DD')
  const status = rawKind === 'promise' ? String(source.status || 'open').trim() : ''
  if (rawKind === 'promise' && !PROMISE_STATUS.includes(status)) {
    throw memoryError(400, `a promise needs status ${PROMISE_STATUS.join(' / ')}`)
  }
  if (TRUSTED_KINDS.has(rawKind) && origin === 'external') {
    throw memoryError(403, `an external source cannot write a ${rawKind}: record it as a fact or have a human promote it`)
  }
  return {
    kind: rawKind,
    claim,
    why,
    evidence,
    scope,
    source: origin,
    confidence,
    deadline,
    expiresAt,
    status,
    supersedes: asStringList(source.supersedes),
    force: source.force === true,
  }
}

function duplicateOf(active, claim) {
  const normalized = normalizeText(claim)
  if (!normalized) return null
  let best = null
  let bestScore = 0
  let bestContainment = 0
  for (const entry of active) {
    if (normalizeText(entry.claim) === normalized) return { entry, exact: true, score: 1, containment: 1 }
    if (String(entry.claim).length < MIN_MERGE_CHARS) continue
    const ratio = similarityV2(entry.claim, claim)
    if (ratio.score > bestScore || (ratio.score === bestScore && ratio.containment > bestContainment)) {
      bestScore = ratio.score
      bestContainment = ratio.containment
      best = entry
    }
  }
  if (bestScore >= NEAR_DUPLICATE || bestContainment >= NEAR_DUPLICATE_CONTAINMENT) {
    return { entry: best, exact: false, score: round(bestScore, 3), containment: round(bestContainment, 3) }
  }
  return null
}

/**
 * Store one memory. Returns `{status}` instead of throwing for the three gates
 * that are advice to the writer rather than errors: duplicate, near-duplicate
 * and conflict; only invalid input, an unknown supersedes target and a full
 * store throw.
 */
export function writeMemory(root, input, options = {}) {
  const projectRoot = memoryRoot(root)
  const now = options.now instanceof Date ? options.now : new Date()
  const normalized = validateEntryInput(input)
  const store = readMemory(projectRoot)
  // External content is quarantined data, never an actor: it may not replace,
  // supersede or tombstone a trusted entry through the write gate.
  if (normalized.source === 'external' && normalized.supersedes.length > 0) {
    throw memoryError(403, 'external content is quarantined and cannot supersede a trusted memory')
  }
  if (store.active.length >= MAX_ENTRIES) {
    throw memoryError(409, `the memory store already holds ${MAX_ENTRIES} active entries; run dreaming before adding more`)
  }
  const taken = new Set(store.entries.map((entry) => entry.id))
  const supersedes = []
  const activeById = new Map(store.active.map((entry) => [entry.id, entry]))
  for (const id of normalized.supersedes) {
    if (!activeById.has(id)) throw memoryError(404, `unknown or inactive supersedes target: ${id}`)
    if (!supersedes.includes(id)) supersedes.push(id)
  }
  const duplicate = duplicateOf(store.active, normalized.claim)
  if (duplicate && duplicate.exact) {
    return { status: 'duplicate', entry: duplicate.entry, text: `memory already holds this claim (${duplicate.entry.id}); nothing written` }
  }
  const coveredBySupersedes = (id) => supersedes.includes(id)
  if (duplicate && !coveredBySupersedes(duplicate.entry.id) && normalized.force !== true) {
    return {
      status: 'near-duplicate',
      entry: duplicate.entry,
      score: duplicate.score,
      containment: duplicate.containment,
      text: `near-duplicate of ${duplicate.entry.id} (overlap ${duplicate.score}, containment ${duplicate.containment}); pass supersedes to replace it, or force to keep both`,
    }
  }
  if (TRUSTED_KINDS.has(normalized.kind)) {
    // Every contradicting active rule/decision must be named explicitly; a
    // supersedes list aimed at some unrelated entry never waves a conflict past.
    const conflict = store.active.find((entry) =>
      TRUSTED_KINDS.has(entry.kind) &&
      contradicting(entry.claim, normalized.claim) &&
      !coveredBySupersedes(entry.id)
    )
    if (conflict) {
      return {
        status: 'conflict',
        entry: conflict,
        text: `contradicts ${conflict.id}: "${conflict.claim}"; pass supersedes: ['${conflict.id}'] to replace it`,
      }
    }
  }
  const record = {
    type: 'entry',
    id: entryId(normalized.kind, taken),
    at: now.toISOString(),
    kind: normalized.kind,
    scope: normalized.scope,
    claim: normalized.claim,
    why: normalized.why,
    evidence: normalized.evidence,
    source: normalized.source,
    confidence: normalized.confidence,
    deadline: normalized.deadline,
    expiresAt: normalized.expiresAt,
    status: normalized.status,
    session: typeof options.sessionId === 'string' ? options.sessionId : '',
    trust: normalized.source === 'external' ? 'untrusted' : 'trusted',
  }
  if (supersedes.length) record.supersedes = supersedes
  const target = record.trust === 'untrusted' ? QUARANTINE_FILE : ENTRIES_FILE
  appendRecord(projectRoot, target, record)
  if (supersedes.length) {
    for (const id of supersedes) {
      appendRecord(projectRoot, ENTRIES_FILE, {
        type: 'tombstone',
        id,
        by: record.id,
        at: record.at,
        reason: 'superseded',
      })
    }
  }
  const index = record.trust === 'untrusted' ? indexStatus(projectRoot) : rebuildIndex(projectRoot, { now })
  return {
    status: record.trust === 'untrusted' ? 'quarantined' : 'created',
    entry: record,
    index,
    text: record.trust === 'untrusted'
      ? `stored in quarantine as ${record.id}; external content never becomes a rule and is not indexed`
      : `stored ${record.id}${index && index.over ? ' (index is over budget: run memory_dream)' : ''}`,
  }
}

/** Mark one promise done or dropped without writing a second claim. */
export function settlePromise(root, id, status, options = {}) {
  const projectRoot = memoryRoot(root)
  if (!PROMISE_STATUS.includes(status) || status === 'open') {
    throw memoryError(400, `status must be done or dropped`)
  }
  const store = readMemory(projectRoot)
  const promise = store.entries.find((entry) => entry.id === id)
  if (!promise) throw memoryError(404, `unknown promise: ${id}`)
  if (promise.invalid === true) throw memoryError(404, `promise is already settled: ${id}`)
  if (promise.kind !== 'promise') throw memoryError(400, `${id} is a ${promise.kind}, not a promise`)
  const now = options.now instanceof Date ? options.now : new Date()
  appendRecord(projectRoot, ENTRIES_FILE, {
    type: 'tombstone',
    id: promise.id,
    at: now.toISOString(),
    reason: status,
    note: typeof options.note === 'string' ? options.note : '',
  })
  const replacement = {
    type: 'entry',
    id: entryId('promise', new Set(store.entries.map((entry) => entry.id))),
    at: now.toISOString(),
    kind: 'promise',
    scope: promise.scope,
    claim: promise.claim,
    why: promise.why || '',
    evidence: promise.evidence || [],
    source: promise.source || 'self',
    confidence: promise.confidence || 'medium',
    deadline: promise.deadline || '',
    expiresAt: promise.expiresAt || '',
    status,
    session: typeof options.sessionId === 'string' ? options.sessionId : '',
    trust: promise.trust || 'trusted',
    supersedes: [promise.id],
  }
  appendRecord(projectRoot, ENTRIES_FILE, replacement)
  const index = rebuildIndex(projectRoot, { now })
  return { status, entry: replacement, index }
}

function entryLine(entry) {
  const claim = String(entry.claim || '').replace(/\s+/g, ' ').trim()
  const short = claim.length > 110 ? `${claim.slice(0, 109)}…` : claim
  const bits = [`- [${entry.id}] ${short}`]
  if (entry.kind === 'promise' && entry.deadline) bits.push(` · 截止 ${entry.deadline}`)
  if (entry.kind === 'promise' && entry.status) bits.push(` · ${entry.status}`)
  if (entry.confidence === 'low') bits.push(' · 低置信')
  return bits.join('')
}

const INDEX_SECTIONS = [
  { title: '规则与不变量', kinds: ['rule'] },
  { title: '决策', kinds: ['decision'] },
  { title: '待决问题', kinds: ['question'] },
  { title: '承诺', kinds: ['promise'] },
  { title: '事实', kinds: ['fact'] },
  { title: '经验与方法', kinds: ['episode', 'skill'] },
]

function sortForIndex(entries) {
  const confidenceRank = { high: 0, medium: 1, low: 2 }
  return entries.slice().sort((a, b) => {
    const left = confidenceRank[a.confidence] === undefined ? 1 : confidenceRank[a.confidence]
    const right = confidenceRank[b.confidence] === undefined ? 1 : confidenceRank[b.confidence]
    if (left !== right) return left - right
    return String(b.at || '').localeCompare(String(a.at || ''))
  })
}

/** Today's local calendar date, the comparable form of a deadline. */
function today(now) {
  const date = now instanceof Date ? now : new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function promiseBuckets(active, now) {
  const current = today(now)
  const buckets = { open: [], overdue: [], done: [], dropped: [] }
  for (const entry of active) {
    if (entry.kind !== 'promise') continue
    if (entry.status === 'done') buckets.done.push(entry)
    else if (entry.status === 'dropped') buckets.dropped.push(entry)
    else if (entry.deadline && entry.deadline < current) buckets.overdue.push(entry)
    else buckets.open.push(entry)
  }
  return buckets
}

/**
 * Regenerate the injected index. The file is ours: a file without our marker is
 * treated as foreign, moved aside once and reported, so a hand-written
 * MEMORY.md is never silently overwritten.
 */
export function rebuildIndex(root, options = {}) {
  const projectRoot = memoryRoot(root)
  const now = options.now instanceof Date ? options.now : new Date()
  const store = readMemory(projectRoot)
  const trusted = store.active.filter((entry) => entry.trust !== 'untrusted')
  const buckets = promiseBuckets(trusted, now)
  const header = [
    INDEX_MARKER,
    `# MEMORY · ${basename(projectRoot) || projectRoot}`,
    `更新于 ${now.toISOString()} · ${trusted.length} 条记忆 · 承诺 未决 ${buckets.open.length} / 逾期 ${buckets.overdue.length} / 完成 ${buckets.done.length} / 放弃 ${buckets.dropped.length}`,
    '',
  ]
  const sections = []
  let totalRows = 0
  for (const section of INDEX_SECTIONS) {
    const rows = sortForIndex(trusted.filter((entry) => section.kinds.includes(entry.kind)))
    if (rows.length === 0) continue
    const entries = rows.map(entryLine)
    sections.push({ header: `## ${section.title}`, entries })
    totalRows += entries.length
  }
  const footer = '<!-- 本文件由插件生成；手改会被下一次重建覆盖。条目在 memory/entries.jsonl。 -->'
  const omittedNote = (count) => `… 另有 ${count} 条未列出（索引超限：运行 memory_dream 提案并决定退役）`
  const costOf = (line) => Buffer.byteLength(line) + 1
  const render = (counts, omitted) => {
    const out = [...header]
    for (let index = 0; index < sections.length; index += 1) {
      const section = sections[index]
      if (counts[index] === 0) continue
      out.push(section.header, ...section.entries.slice(0, counts[index]), '')
    }
    if (omitted > 0) out.push(omittedNote(omitted))
    out.push(footer)
    return out
  }
  let counts = sections.map((section) => section.entries.length)
  let lines = render(counts, 0)
  let text = `${lines.join('\n')}\n`
  let over = false
  let listed = counts.reduce((sum, count) => sum + count, 0)
  let omitted = 0
  if (lines.length > MAX_INDEX_LINES || Buffer.byteLength(text) > MAX_INDEX_BYTES) {
    // Enforce both budgets on the written file (headers, blanks and the trailer
    // included), while keeping an explicit over-budget marker for indexStatus().
    over = true
    counts = sections.map(() => 0)
    let usedLines = header.length
    let usedBytes = header.reduce((sum, line) => sum + costOf(line), 0)
    const reserveLines = 2 // omission note + footer
    const reserveBytes = costOf(footer) + costOf(omittedNote(totalRows))
    listed = 0
    for (let index = 0; index < sections.length; index += 1) {
      const section = sections[index]
      let accepted = 0
      for (const line of section.entries) {
        const first = accepted === 0
        const neededLines = first ? 3 : 1 // heading + first entry + trailing blank
        const neededBytes = costOf(line) + (first ? costOf(section.header) + 1 : 0)
        if (usedLines + neededLines + reserveLines > MAX_INDEX_LINES) break
        if (usedBytes + neededBytes + reserveBytes > MAX_INDEX_BYTES) break
        accepted += 1
        listed += 1
        usedLines += neededLines
        usedBytes += neededBytes
      }
      counts[index] = accepted
    }
    omitted = totalRows - listed
    lines = render(counts, omitted)
    text = `${lines.join('\n')}\n`
  }
  const file = fileOf(projectRoot, INDEX_FILE)
  let foreign = null
  if (existsSync(file)) {
    const existing = readText(file)
    if (existing.trim() && !existing.startsWith(INDEX_MARKER)) {
      foreign = `${file}.foreign-${Date.now().toString(36)}`
      renameSync(file, foreign)
    }
  }
  atomicWrite(file, text)
  let page = null
  try {
    page = rebuildPages(projectRoot, { now })
  } catch {
    // A derived page must never make the index (the memory write) fail.
  }
  return {
    path: file,
    lines: text.split('\n').length - 1,
    bytes: Buffer.byteLength(text),
    listed,
    omitted,
    over,
    foreign,
    page,
    maxLines: MAX_INDEX_LINES,
    maxBytes: MAX_INDEX_BYTES,
  }
}

export function indexStatus(root) {
  const file = fileOf(root, INDEX_FILE)
  if (!existsSync(file)) {
    return { path: file, exists: false, lines: 0, bytes: 0, over: false, foreign: false }
  }
  const text = readText(file)
  const lines = text ? text.split('\n').length - 1 : 0
  const bytes = Buffer.byteLength(text)
  const markedOver = text.startsWith(INDEX_MARKER) && /索引超限|未列出|已截断/.test(text)
  return {
    path: file,
    exists: true,
    lines,
    bytes,
    over: lines > MAX_INDEX_LINES || bytes > MAX_INDEX_BYTES || markedOver,
    foreign: Boolean(text.trim()) && !text.startsWith(INDEX_MARKER),
    maxLines: MAX_INDEX_LINES,
    maxBytes: MAX_INDEX_BYTES,
  }
}

/** Path of the generated, on-demand overview page (a derived view, not a source). */
export function overviewPagePath(root) {
  return join(memoryDir(root), PAGES_DIR, OVERVIEW_PAGE)
}

function pageEntryLines(entry) {
  const claim = String(entry.claim || '').replace(/\s+/g, ' ').trim()
  const lines = [`- [${entry.id}] ${claim}`]
  if (entry.why) lines.push(`  - 为什么：${String(entry.why).replace(/\s+/g, ' ').trim()}`)
  if (entry.kind === 'promise') {
    const bits = []
    if (entry.status) bits.push(entry.status)
    if (entry.deadline) bits.push(`截止 ${entry.deadline}`)
    if (bits.length) lines.push(`  - 承诺：${bits.join(' · ')}`)
  }
  if (entry.evidence && entry.evidence.length) lines.push(`  - 证据：${entry.evidence.join(' · ')}`)
  lines.push('')
  return lines
}

/**
 * Rebuild the derived overview page from active trusted entries. This is a
 * convenience view for reading/debugging; entries.jsonl remains the only
 * source. Foreign files without our marker are preserved by renaming once.
 */
export function rebuildPages(root, options = {}) {
  const projectRoot = memoryRoot(root)
  const now = options.now instanceof Date ? options.now : new Date()
  const store = readMemory(projectRoot)
  const trusted = store.active.filter((entry) => entry.trust !== 'untrusted' && entry.source !== 'external')
  const header = [
    PAGE_MARKER,
    `# 项目记忆页 · ${basename(projectRoot) || projectRoot}`,
    `更新于 ${now.toISOString()} · ${trusted.length} 条记忆 · 派生视图（由 memory/entries.jsonl 重建，不是独立事实来源，可能滞后于最新写入）`,
    '',
  ]
  const sections = []
  let totalRows = 0
  for (const section of INDEX_SECTIONS) {
    const rows = sortForIndex(trusted.filter((entry) => section.kinds.includes(entry.kind)))
    if (rows.length === 0) continue
    sections.push({ header: `## ${section.title}`, blocks: rows.map(pageEntryLines) })
    totalRows += rows.length
  }
  const footer = '<!-- 本页由插件从 memory/entries.jsonl 生成，是可重建的派生视图；原始条目才是来源。 -->'
  const omittedNote = (count) => `… 另有 ${count} 条因页面 ${MAX_PAGE_BYTES} 字节上限未列出；可在 memory_search 或 memory/MEMORY.md 中查看。`
  const costOf = (line) => Buffer.byteLength(line) + 1
  const render = (counts, omitted) => {
    const out = [...header]
    for (let index = 0; index < sections.length; index += 1) {
      const section = sections[index]
      if (counts[index] === 0) continue
      out.push(section.header)
      for (const block of section.blocks.slice(0, counts[index])) out.push(...block)
    }
    if (omitted > 0) out.push(omittedNote(omitted))
    out.push(footer)
    return out
  }
  let counts = sections.map((section) => section.blocks.length)
  let lines = render(counts, 0)
  let text = `${lines.join('\n')}\n`
  let over = false
  let listed = counts.reduce((sum, count) => sum + count, 0)
  let omitted = 0
  if (Buffer.byteLength(text) > MAX_PAGE_BYTES) {
    over = true
    counts = sections.map(() => 0)
    let usedBytes = header.reduce((sum, line) => sum + costOf(line), 0)
    const reserveBytes = costOf(footer) + costOf(omittedNote(totalRows))
    listed = 0
    for (let index = 0; index < sections.length; index += 1) {
      const section = sections[index]
      let accepted = 0
      for (const block of section.blocks) {
        const extra = (accepted === 0 ? costOf(section.header) : 0) + block.reduce((sum, line) => sum + costOf(line), 0)
        if (usedBytes + extra + reserveBytes > MAX_PAGE_BYTES) break
        accepted += 1
        listed += 1
        usedBytes += extra
      }
      counts[index] = accepted
    }
    omitted = totalRows - listed
    lines = render(counts, omitted)
    text = `${lines.join('\n')}\n`
  }
  const file = overviewPagePath(projectRoot)
  let foreign = null
  if (existsSync(file)) {
    const existing = readText(file)
    if (existing.trim() && !existing.startsWith(PAGE_MARKER)) {
      foreign = `${file}.foreign-${Date.now().toString(36)}`
      renameSync(file, foreign)
    }
  }
  atomicWrite(file, text)
  return {
    path: file,
    bytes: Buffer.byteLength(text),
    listed,
    omitted,
    over,
    foreign,
    entries: trusted.length,
    maxBytes: MAX_PAGE_BYTES,
  }
}

export function overviewPageStatus(root) {
  const file = overviewPagePath(root)
  if (!existsSync(file)) return { path: file, exists: false, bytes: 0, over: false, foreign: false, maxBytes: MAX_PAGE_BYTES }
  const text = readText(file)
  const bytes = Buffer.byteLength(text)
  return {
    path: file,
    exists: true,
    bytes,
    over: text.startsWith(PAGE_MARKER) && /字节上限未列出|已截断/.test(text),
    foreign: Boolean(text.trim()) && !text.startsWith(PAGE_MARKER),
    maxBytes: MAX_PAGE_BYTES,
  }
}

/**
 * Repair the generated index without asking anyone to click a button. Every
 * write already rebuilds `MEMORY.md`, so a missing or lagging copy only means a
 * crash between the append and the rebuild, a deleted file or a store copied
 * from another machine. A hand-written file (no marker) is left alone on
 * purpose: `rebuildIndex` moves it aside when it does have to write, and the
 * panel reports it as external instead of silently renaming it on page load.
 */
export function ensureIndex(root, options = {}) {
  const projectRoot = memoryRoot(root)
  const file = fileOf(projectRoot, INDEX_FILE)
  const entries = fileOf(projectRoot, ENTRIES_FILE)
  if (!existsSync(entries)) return null
  if (existsSync(file)) {
    const existing = readText(file)
    if (existing.trim() && !existing.startsWith(INDEX_MARKER)) return null
    let entryAt = 0
    let indexAt = 0
    try { entryAt = statSync(entries).mtimeMs } catch { entryAt = 0 }
    try { indexAt = statSync(file).mtimeMs } catch { indexAt = 0 }
    if (indexAt >= entryAt) return null
  }
  return rebuildIndex(projectRoot, options)
}

function evidenceDrift(projectRoot, active) {
  const missing = []
  for (const entry of active) {
    for (const item of entry.evidence || []) {
      const raw = String(item).trim()
      if (!raw || /^(https?:|commit:|session:|mailto:)/i.test(raw)) continue
      const path = raw.split('#')[0].split('@')[0].trim()
      if (!path) continue
      const absolute = isAbsolute(path) ? path : resolve(projectRoot, path)
      if (!existsSync(absolute)) missing.push({ id: entry.id, path: (relative(projectRoot, absolute) || path).replace(/\\/g, '/') })
    }
  }
  return missing
}

function expiredEntries(active, now) {
  const current = today(now)
  return active.filter((entry) => entry.expiresAt && entry.expiresAt < current)
}

/** Pre-computed token sets, so an O(n^2) pass does not rebuild them per pair. */
function preparedEntry(entry) {
  const claim = String(entry.claim || '')
  return {
    entry,
    tokens: tokensOf(claim),
    chars: cjkBigramsOf(claim),
    words: wordSetOf(claim),
    numbers: numbersOf(claim),
  }
}

function preparedScore(left, right) {
  const conflict = numericConflict(left.numbers, right.numbers)
  const score = blendedScore(
    jaccardOf(left.chars, right.chars),
    wordJaccard(left.words, right.words),
    conflict ? 0 : containmentOf(left.tokens, right.tokens),
  )
  return conflict ? Math.min(score, NUMERIC_CONFLICT_CAP) : score
}

/**
 * Duplicate clusters for the proposal queue. The threshold is softer than the
 * write gate on purpose: a proposal only asks, it never blocks or merges.
 */
function duplicateClusters(active, threshold = DREAM_MERGE_THRESHOLD) {
  const rows = active
    .filter((entry) => String(entry.claim || '').length >= MIN_MERGE_CHARS)
    .map(preparedEntry)
  const clusters = []
  const seen = new Set()
  for (let i = 0; i < rows.length; i += 1) {
    if (seen.has(rows[i].entry.id)) continue
    const members = [rows[i]]
    for (let j = i + 1; j < rows.length; j += 1) {
      if (seen.has(rows[j].entry.id)) continue
      if (preparedScore(rows[i], rows[j]) >= threshold) members.push(rows[j])
    }
    if (members.length > 1) {
      for (const member of members) seen.add(member.entry.id)
      clusters.push(members.map((member) => member.entry))
    }
  }
  return clusters
}

function conflictPairs(active) {
  const trusted = active.filter((entry) => TRUSTED_KINDS.has(entry.kind))
  const pairs = []
  for (let i = 0; i < trusted.length; i += 1) {
    for (let j = i + 1; j < trusted.length; j += 1) {
      if (contradicting(trusted[i].claim, trusted[j].claim)) pairs.push([trusted[i], trusted[j]])
    }
  }
  return pairs
}

function dateOf(value, fallback) {
  const time = Date.parse(String(value || ''))
  return Number.isNaN(time) ? fallback : new Date(time)
}

function daysBetween(from, to) {
  return Math.max(0, (to.getTime() - from.getTime()) / DAY_MS)
}

/**
 * Forgetting score: how much a memory is still worth keeping.
 *
 * `type` (rule 3 / decision 3 / fact 2 / promise 1.5 / skill 1.2 / episode 1 /
 * question 0.8) is the base; `access` adds up to 2 for repeated search hits;
 * `recency` adds up to 1.2 with a 180-day half-life; `agePenalty` subtracts 0.3
 * per started 90 days since the write, capped at 1.2. Nothing is deleted here:
 * the score only decides which entries become a retire *proposal*.
 */
export function importanceOf(entry, stats, now = new Date()) {
  const at = now instanceof Date ? now : new Date()
  const type = IMPORTANCE_BY_KIND[entry.kind] === undefined ? 1 : IMPORTANCE_BY_KIND[entry.kind]
  const accessCount = stats && Number.isFinite(stats.count) ? Math.max(0, stats.count) : 0
  const createdAt = dateOf(entry.at, at)
  const lastUsed = dateOf((stats && stats.lastAt) || entry.updatedAt || entry.at, createdAt)
  const ageDays = daysBetween(createdAt, at)
  const idleDays = daysBetween(lastUsed, at)
  const access = Math.min(2, Math.log1p(accessCount) * 0.6)
  const recency = Math.exp(-idleDays / 180) * 1.2
  const agePenalty = Math.min(1.2, Math.floor(ageDays / 90) * 0.3)
  const score = type + access + recency - agePenalty
  return {
    score: round(score, 3),
    type,
    access: round(access, 3),
    recency: round(recency, 3),
    agePenalty: round(agePenalty, 3),
    ageDays: Math.round(ageDays),
    idleDays: Math.round(idleDays),
    accessCount,
    protect: TRUSTED_KINDS.has(entry.kind),
  }
}

/**
 * Entries a pass would propose for retirement, with the protected ones kept
 * apart so the report can say why nothing happened to them: rules, decisions
 * and open promises are never proposed, whatever their score.
 */
export function retireCandidates(entries, stats, now = new Date()) {
  const at = now instanceof Date ? now : new Date()
  const buckets = promiseBuckets(entries, at)
  const protectedIds = new Set(buckets.open.concat(buckets.overdue).map((entry) => entry.id))
  const current = today(at)
  const candidates = []
  const protectedRows = []
  for (const entry of entries) {
    const importance = importanceOf(entry, stats ? stats.get(entry.id) : null, at)
    const row = {
      id: entry.id,
      kind: entry.kind,
      claim: entry.claim,
      importance: importance.score,
      ageDays: importance.ageDays,
      accessCount: importance.accessCount,
      reason: '',
    }
    if (importance.protect || protectedIds.has(entry.id)) {
      row.reason = importance.protect ? 'protected-kind' : 'open-promise'
      protectedRows.push(row)
      continue
    }
    if (entry.expiresAt && entry.expiresAt < current) {
      row.reason = 'expired'
      candidates.push(row)
      continue
    }
    if (importance.ageDays >= RETIRE_MIN_AGE_DAYS && importance.score < RETIRE_IMPORTANCE) {
      row.reason = 'low-importance'
      candidates.push(row)
    }
  }
  candidates.sort((a, b) => (a.importance - b.importance) || (b.ageDays - a.ageDays))
  return { candidates, protected: protectedRows }
}

/** Access statistics for the forgetting score, aggregated from the touch log. */
export function touchStats(root) {
  const file = readRecords(root, TOUCHES_FILE, TOUCH_TYPES)
  const stats = new Map()
  for (const record of file.records) {
    if (typeof record.id !== 'string' || !record.id) continue
    const current = stats.get(record.id) || { count: 0, lastAt: '' }
    current.count += 1
    if (typeof record.at === 'string' && record.at > current.lastAt) current.lastAt = record.at
    stats.set(record.id, current)
  }
  return { stats, badLines: file.bad, total: file.records.length }
}

/**
 * Record that some entries were just used. One line per entry keeps the log
 * append-only and replayable; the timestamp is the same for the whole call.
 */
export function recordTouches(root, ids, options = {}) {
  const list = Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && id) : []
  const unique = Array.from(new Set(list)).slice(0, MAX_TOUCHES_PER_CALL)
  if (unique.length === 0) return 0
  const projectRoot = memoryRoot(root)
  const now = options.now instanceof Date ? options.now : new Date()
  const source = typeof options.source === 'string' && options.source ? options.source : 'read'
  for (const id of unique) {
    appendRecord(projectRoot, TOUCHES_FILE, { type: 'touch', id, at: now.toISOString(), source })
  }
  return unique.length
}

function proposalKey(kind, ids) {
  return `${kind}:${ids.slice().sort().join(',')}`
}

/**
 * Every active (non-quarantined) entry, external sources excluded. The AI pass
 * needs the whole set, not just the six rows the panel shows.
 */
export function activeEntries(root) {
  const projectRoot = memoryRoot(root)
  return readMemory(projectRoot).active.filter((entry) => entry.trust !== 'untrusted')
}

/**
 * The proposal queue: append-only proposals plus append-only decisions. A
 * proposal is `open` until a status record says otherwise; the last status
 * wins, exactly like a tombstone over an entry.
 */
export function readProposals(root) {
  const projectRoot = memoryRoot(root)
  const file = readRecords(projectRoot, PROPOSALS_FILE, PROPOSAL_TYPES)
  const byId = new Map()
  const order = []
  for (const record of file.records) {
    if (record.type === 'proposal') {
      if (typeof record.id !== 'string' || !record.id || byId.has(record.id)) continue
      byId.set(record.id, {
        ...record,
        status: 'open',
        decidedAt: '',
        decidedBy: '',
        reason: '',
        keep: '',
      })
      order.push(record.id)
      continue
    }
    const target = byId.get(record.id)
    if (!target) continue
    if (!PROPOSAL_STATUS.includes(record.status) || record.status === 'open') continue
    target.status = record.status
    target.decidedAt = typeof record.at === 'string' ? record.at : ''
    target.decidedBy = typeof record.by === 'string' ? record.by : ''
    target.reason = typeof record.reason === 'string' ? record.reason : ''
    target.keep = typeof record.keep === 'string' ? record.keep : ''
  }
  const proposals = order.map((id) => byId.get(id))
  return {
    proposals,
    open: proposals.filter((proposal) => proposal.status === 'open'),
    accepted: proposals.filter((proposal) => proposal.status === 'accepted'),
    rejected: proposals.filter((proposal) => proposal.status === 'rejected'),
    badLines: file.bad,
  }
}

function claimRow(entry) {
  return { id: entry.id, kind: entry.kind, claim: entry.claim }
}

/**
 * Append model-authored proposals. The record shape is identical to `dream()`'s,
 * so the queue, the review rows and `decideProposals()` need no special case;
 * only the origin (`by`) and the candidate source differ. Targets are validated
 * and de-duplicated here, so a candidate is a payload plus its ids and nothing
 * from the caller is trusted beyond that.
 */
export function writeProposals(root, candidates, options = {}) {
  const projectRoot = memoryRoot(root)
  const now = options.now instanceof Date ? options.now : new Date()
  const at = now.toISOString()
  const by = PROPOSAL_DECIDERS.includes(options.by) ? options.by : 'ai'
  const list = Array.isArray(candidates) ? candidates : []
  const requested = Number(options.limit)
  const limit = Number.isFinite(requested) ? Math.min(Math.max(Math.round(requested), 1), 100) : MAX_PROPOSALS_PER_PASS
  const queue = readProposals(projectRoot)
  const known = new Set(queue.proposals.map((proposal) => proposal.key).filter(Boolean))
  const taken = new Set(queue.proposals.map((proposal) => proposal.id))
  const budget = Math.max(0, Math.min(limit, MAX_PROPOSALS - queue.proposals.length))
  const created = []
  let skipped = 0
  for (const candidate of list) {
    if (!candidate || typeof candidate !== 'object') continue
    const kind = PROPOSAL_KINDS.includes(candidate.kind) ? candidate.kind : ''
    const ids = asStringList(candidate.ids)
    const payload = candidate.payload && typeof candidate.payload === 'object' ? candidate.payload : null
    if (!kind || !payload || ids.length === 0) {
      skipped += 1
      continue
    }
    const key = proposalKey(kind, ids)
    if (known.has(key) || created.length >= budget) {
      skipped += 1
      continue
    }
    known.add(key)
    const record = {
      type: 'proposal',
      v: 1,
      id: entryId(kind, taken),
      kind,
      key,
      at,
      by,
      payload,
    }
    taken.add(record.id)
    appendRecord(projectRoot, PROPOSALS_FILE, record)
    created.push(record)
  }
  return { created, skipped }
}

function proposalTextOf(proposal) {
  const payload = proposal.payload || {}
  const claims = Array.isArray(payload.claims) ? payload.claims : []
  if (proposal.kind === 'merge') {
    const keep = claims.find((row) => row.id === payload.keep) || claims[0] || { claim: '', id: '' }
    const drop = claims.filter((row) => row.id !== payload.keep).map((row) => row.claim)
    return `合并：保留 ${keep.id}「${keep.claim}」· 退役 ${(payload.drop || []).join(', ')}${drop.length ? `（${drop.join(' / ')}）` : ''}${payload.similarity && payload.similarity.score !== undefined ? ` · 相似度 ${payload.similarity.score}` : ''}`
  }
  if (proposal.kind === 'retire') {
    const claim = claims[0] || { id: '', claim: '' }
    return `退役：${claim.id}「${claim.claim}」· ${payload.reason || 'stale'} · 重要度 ${payload.importance} · ${payload.ageDays} 天`
  }
  const keep = claims.find((row) => row.id === payload.suggestKeep) || claims[0] || { claim: '', id: '' }
  return `矛盾：建议保留 ${keep.id}「${keep.claim}」· ${claims.map((row) => `${row.id}「${row.claim}」`).join(' ⟷ ')}`
}

/** Review text for a list of open proposals, shared by the tool and the route. */
export function proposalsText(proposals) {
  const list = Array.isArray(proposals) ? proposals : []
  if (list.length === 0) return '没有待处理的记忆提案。'
  const counts = { merge: 0, retire: 0, conflict: 0 }
  for (const proposal of list) if (counts[proposal.kind] !== undefined) counts[proposal.kind] += 1
  const lines = [`待处理提案 ${list.length} 条（合并 ${counts.merge} / 退役 ${counts.retire} / 矛盾 ${counts.conflict}）`]
  for (const proposal of list.slice(0, 40)) lines.push(`- ${proposal.id} · ${proposalTextOf(proposal)}`)
  if (list.length > 40) lines.push(`… 另有 ${list.length - 40} 条未列出`)
  lines.push('批准（approve）才会落 tombstone；驳回（reject）只记录状态。插件不会自行合并。')
  return lines.join('\n')
}

/**
 * JSON-safe rows for the `memory_dream` review action.
 *
 * The host round-trips a tool result through JSON and refuses anything it
 * cannot reproduce exactly. 3.6.0's review rows carried `undefined` numbers
 * (`importance` on a merge, `similarity` on a retirement), so the whole tool
 * call failed with "value is not lossless JSON". Absent numbers are `null` here
 * and every field is always present.
 */
export function proposalReviewRows(proposals, limit = 50) {
  const list = Array.isArray(proposals) ? proposals : []
  const requested = Number(limit)
  const max = Number.isFinite(requested) ? Math.min(Math.max(Math.round(requested), 1), 200) : 50
  return list.slice(0, max).map((proposal) => {
    const payload = proposal.payload && typeof proposal.payload === 'object' ? proposal.payload : {}
    const claims = Array.isArray(payload.claims) ? payload.claims : []
    const similarity = payload.similarity && typeof payload.similarity === 'object' ? payload.similarity : null
    return {
      id: typeof proposal.id === 'string' ? proposal.id : '',
      kind: typeof proposal.kind === 'string' ? proposal.kind : '',
      key: typeof proposal.key === 'string' ? proposal.key : '',
      at: typeof proposal.at === 'string' ? proposal.at : '',
      claims: claims.map((row) => ({
        id: typeof row.id === 'string' ? row.id : '',
        kind: typeof row.kind === 'string' ? row.kind : '',
        claim: typeof row.claim === 'string' ? row.claim : '',
      })),
      keep: typeof payload.keep === 'string' ? payload.keep : '',
      drop: Array.isArray(payload.drop) ? payload.drop.filter((id) => typeof id === 'string') : [],
      suggestKeep: typeof payload.suggestKeep === 'string' ? payload.suggestKeep : '',
      reason: typeof payload.reason === 'string' ? payload.reason : '',
      importance: Number.isFinite(payload.importance) ? payload.importance : null,
      ageDays: Number.isFinite(payload.ageDays) ? payload.ageDays : null,
      similarity: similarity === null ? null : {
        score: Number(similarity.score) || 0,
        chars: Number(similarity.chars) || 0,
        tokens: Number(similarity.tokens) || 0,
        containment: Number(similarity.containment) || 0,
        numericConflict: similarity.numericConflict === true,
      },
    }
  })
}

function tombstoneEntry(projectRoot, id, options) {
  appendRecord(projectRoot, ENTRIES_FILE, {
    type: 'tombstone',
    id,
    by: options.by || '',
    at: options.at,
    reason: options.reason,
  })
}

/**
 * Approve or reject proposals. This is the only path that turns a merge, a
 * retirement or a conflict resolution into a tombstone; there is no automatic
 * apply anywhere, on any schedule.
 *
 * A proposal whose targets are already gone is skipped as `stale` instead of
 * failing the whole batch. A conflict proposal needs a `keep` entry id; the
 * proposal's own suggestion is used when none is given, and the decision record
 * keeps which side won.
 */
export function decideProposals(root, input, options = {}) {
  const projectRoot = memoryRoot(root)
  const source = input && typeof input === 'object' ? input : {}
  const now = options.now instanceof Date ? options.now : new Date()
  const at = now.toISOString()
  const by = PROPOSAL_DECIDERS.includes(options.by) ? options.by : 'agent'
  const approve = Array.from(new Set(asStringList(source.approve)))
  const reject = Array.from(new Set(asStringList(source.reject)))
  const keepHint = typeof source.keep === 'string' ? source.keep.trim() : ''
  const reason = typeof source.reason === 'string' ? source.reason.trim().slice(0, 300) : ''
  if (approve.length === 0 && reject.length === 0) {
    throw memoryError(400, 'decide needs at least one proposal id in approve or reject')
  }
  const overlapInput = approve.filter((id) => reject.includes(id))
  if (overlapInput.length > 0) {
    throw memoryError(400, `the same proposal cannot be both approved and rejected: ${overlapInput.join(', ')}`)
  }
  const store = readMemory(projectRoot)
  // Live state is updated inside the batch: a later proposal whose target was
  // already tombstoned by an earlier approval is stale, and the first accepted
  // proposal owns its targets (`claimed`) so overlapping approvals stay open.
  const live = new Set(store.active.map((entry) => entry.id))
  const claimed = new Set()
  const queue = readProposals(projectRoot)
  const byId = new Map(queue.proposals.map((proposal) => [proposal.id, proposal]))
  const accepted = []
  const rejected = []
  const skipped = []
  const superseded = []
  const decide = (proposal, status, note, keep) => {
    appendRecord(projectRoot, PROPOSALS_FILE, {
      type: 'proposal-status',
      id: proposal.id,
      status,
      at,
      by,
      reason: reason || note,
      keep: keep || '',
    })
    proposal.status = status
    proposal.decidedAt = at
    proposal.decidedBy = by
    proposal.reason = reason || note
    proposal.keep = keep || ''
  }
  for (const id of reject) {
    const proposal = byId.get(id)
    if (!proposal) {
      skipped.push({ id, reason: 'unknown' })
      continue
    }
    if (proposal.status !== 'open') {
      skipped.push({ id, reason: `already-${proposal.status}` })
      continue
    }
    decide(proposal, 'rejected', 'rejected')
    rejected.push(id)
  }
  for (const id of approve) {
    const proposal = byId.get(id)
    if (!proposal) {
      skipped.push({ id, reason: 'unknown' })
      continue
    }
    if (proposal.status !== 'open') {
      skipped.push({ id, reason: `already-${proposal.status}` })
      continue
    }
    const payload = proposal.payload && typeof proposal.payload === 'object' ? proposal.payload : {}
    const ids = Array.isArray(payload.ids) ? payload.ids.filter((item) => typeof item === 'string') : []
    const alive = ids.filter((entryId) => live.has(entryId))
    if (alive.length === 0) {
      skipped.push({ id, reason: 'stale' })
      continue
    }
    if (alive.some((entryId) => claimed.has(entryId))) {
      skipped.push({ id, reason: 'overlap' })
      continue
    }
    if (proposal.kind === 'conflict') {
      const pair = ids
      const keep = [keepHint, payload.suggestKeep]
        .find((candidate) => candidate && pair.includes(candidate) && live.has(candidate)) || ''
      if (!keep) {
        skipped.push({ id, reason: 'needs-keep' })
        continue
      }
      const drop = alive.filter((entryId) => entryId !== keep)
      if (drop.length === 0) {
        skipped.push({ id, reason: 'stale' })
        continue
      }
      for (const entryId of drop) {
        tombstoneEntry(projectRoot, entryId, { by: keep, at, reason: 'conflict' })
        live.delete(entryId)
      }
      for (const entryId of ids) claimed.add(entryId)
      decide(proposal, 'accepted', 'conflict-resolved', keep)
      accepted.push(id)
      superseded.push(...drop)
      continue
    }
    if (proposal.kind === 'merge') {
      const keep = alive.includes(payload.keep) ? payload.keep : alive[0]
      const drop = alive.filter((entryId) => entryId !== keep)
      if (drop.length === 0) {
        skipped.push({ id, reason: 'stale' })
        continue
      }
      for (const entryId of drop) {
        tombstoneEntry(projectRoot, entryId, { by: keep, at, reason: 'merged' })
        live.delete(entryId)
      }
      for (const entryId of ids) claimed.add(entryId)
      decide(proposal, 'accepted', 'merged', keep)
      accepted.push(id)
      superseded.push(...drop)
      continue
    }
    if (proposal.kind === 'retire') {
      for (const entryId of alive) {
        tombstoneEntry(projectRoot, entryId, { at, reason: 'retired' })
        live.delete(entryId)
      }
      for (const entryId of ids) claimed.add(entryId)
      decide(proposal, 'accepted', 'retired', '')
      accepted.push(id)
      superseded.push(...alive)
      continue
    }
    skipped.push({ id, reason: 'unknown-kind' })
  }
  const changed = superseded.length > 0
  const index = changed ? rebuildIndex(projectRoot, { now }) : indexStatus(projectRoot)
  const open = readProposals(projectRoot).open
  const text = [
    `提案处理：接受 ${accepted.length} / 驳回 ${rejected.length}${skipped.length ? ` / 跳过 ${skipped.length}` : ''}`,
    changed ? `已退役（tombstone）${superseded.length} 条：${superseded.join(', ')}` : '没有条目被改写',
    `剩余待处理提案 ${open.length} 条`,
  ].join('\n')
  return { accepted, rejected, skipped, superseded, applied: changed, open: open.length, index, text }
}

/** Read-only health report: promises, budget, drift, duplicates and proposals. */
export function reconcile(root, options = {}) {
  const projectRoot = memoryRoot(root)
  const now = options.now instanceof Date ? options.now : new Date()
  const store = readMemory(projectRoot)
  const trusted = store.active.filter((entry) => entry.trust !== 'untrusted')
  const buckets = promiseBuckets(trusted, now)
  const index = indexStatus(projectRoot)
  const drift = evidenceDrift(projectRoot, trusted)
  const expired = expiredEntries(trusted, now)
  const clusters = duplicateClusters(trusted)
  const conflicts = conflictPairs(trusted)
  const touches = touchStats(projectRoot)
  const retirement = retireCandidates(trusted, touches.stats, now)
  const queue = readProposals(projectRoot)
  const byKind = {}
  for (const entry of trusted) byKind[entry.kind] = (byKind[entry.kind] || 0) + 1
  const proposalsByKind = { merge: 0, retire: 0, conflict: 0 }
  for (const proposal of queue.open) if (proposalsByKind[proposal.kind] !== undefined) proposalsByKind[proposal.kind] += 1
  return {
    root: projectRoot,
    dir: memoryDir(projectRoot),
    entries: trusted.length,
    byKind,
    promises: {
      open: buckets.open.map((entry) => ({ id: entry.id, claim: entry.claim, deadline: entry.deadline || '' })),
      overdue: buckets.overdue.map((entry) => ({ id: entry.id, claim: entry.claim, deadline: entry.deadline })),
      done: buckets.done.length,
      dropped: buckets.dropped.length,
    },
    index,
    drift: {
      missingEvidence: drift,
      expired: expired.map((entry) => ({ id: entry.id, claim: entry.claim, expiresAt: entry.expiresAt })),
    },
    duplicates: clusters.map((cluster) => cluster.map((entry) => ({ id: entry.id, claim: entry.claim }))),
    conflicts: conflicts.map((pair) => pair.map((entry) => ({ id: entry.id, claim: entry.claim }))),
    proposals: {
      open: queue.open.length,
      accepted: queue.accepted.length,
      rejected: queue.rejected.length,
      byKind: proposalsByKind,
    },
    retireCandidates: retirement.candidates.map((row) => ({ ...row })),
    protectedCandidates: retirement.protected.length,
    touches: { total: touches.total, badLines: touches.badLines },
    quarantine: store.quarantine.length,
    invalid: store.entries.length - store.active.length,
    badLines: store.badLines + queue.badLines + touches.badLines,
    limits: {
      maxEntries: MAX_ENTRIES,
      maxIndexLines: MAX_INDEX_LINES,
      maxIndexBytes: MAX_INDEX_BYTES,
      maxProposals: MAX_PROPOSALS,
      maxProposalsPerPass: MAX_PROPOSALS_PER_PASS,
    },
  }
}

export function reconcileText(report) {
  const lines = []
  lines.push(`记忆对账 · ${report.dir}`)
  lines.push(`条目 ${report.entries} · 承诺 未决 ${report.promises.open.length} / 逾期 ${report.promises.overdue.length} / 完成 ${report.promises.done} / 放弃 ${report.promises.dropped}`)
  lines.push(`索引 ${report.index.exists ? `${report.index.lines} 行 / ${report.index.bytes} 字节` : '尚未生成'}${report.index.over ? `（超出 ${report.index.maxLines} 行 / ${report.index.maxBytes} 字节）` : ''}${report.index.foreign ? '（含非本插件写入的内容）' : ''}`)
  if (report.promises.overdue.length) {
    lines.push('逾期承诺：')
    for (const item of report.promises.overdue) lines.push(`- ${item.id} · ${item.claim} · 截止 ${item.deadline}`)
  }
  if (report.promises.open.length) {
    lines.push('未决承诺：')
    for (const item of report.promises.open) lines.push(`- ${item.id} · ${item.claim}${item.deadline ? ` · 截止 ${item.deadline}` : ''}`)
  }
  if (report.drift.missingEvidence.length) {
    lines.push('证据漂移（路径已不存在）：')
    for (const item of report.drift.missingEvidence) lines.push(`- ${item.id} → ${item.path}`)
  }
  if (report.drift.expired.length) {
    lines.push('已过期（expiresAt 已过）：')
    for (const item of report.drift.expired) lines.push(`- ${item.id} · ${item.claim}`)
  }
  if (report.conflicts.length) {
    lines.push('矛盾：')
    for (const pair of report.conflicts) lines.push(`- ${pair[0].id} ⟷ ${pair[1].id}：${pair[0].claim} / ${pair[1].claim}`)
  }
  if (report.duplicates.length) lines.push(`近重复簇 ${report.duplicates.length} 组（运行 memory_dream 生成提案）`)
  if (report.proposals.open) {
    const detail = report.proposals.byKind
    lines.push(`待处理提案 ${report.proposals.open} 条（合并 ${detail.merge} / 退役 ${detail.retire} / 矛盾 ${detail.conflict}）：memory_dream action:'review' 查看，action:'decide' 批准或驳回`)
  }
  if (report.retireCandidates.length) {
    lines.push(`遗忘候选 ${report.retireCandidates.length} 条（只是候选，做梦会为它们生成退役提案）：`)
    for (const row of report.retireCandidates.slice(0, 10)) lines.push(`- ${row.id} · 重要度 ${row.importance} · ${row.ageDays} 天 · ${row.claim}`)
  }
  if (report.protectedCandidates) lines.push(`受保护不提案 ${report.protectedCandidates} 条（rule / decision / 未决承诺）`)
  if (report.quarantine) lines.push(`隔离区 ${report.quarantine} 条（外部来源，不进入索引）`)
  if (report.badLines) lines.push(`损坏行 ${report.badLines} 条（已跳过）`)
  if (!report.promises.open.length && !report.promises.overdue.length && !report.drift.missingEvidence.length && !report.drift.expired.length && !report.conflicts.length && !report.duplicates.length && !report.proposals.open && !report.retireCandidates.length) {
    lines.push('没有发现需要处理的项。')
  }
  return lines.filter(Boolean).join('\n')
}

/**
 * Dreaming is proposal-first. One pass writes `proposals.jsonl` records for
 * merge clusters, retire candidates and contradicting pairs, and changes no
 * entry at all: only `decideProposals` (an agent or a human) turns a proposal
 * into a tombstone. A proposal is never offered twice for the same targets,
 * including after it was rejected, so a decision is durable.
 */
export function dream(root, options = {}) {
  const projectRoot = memoryRoot(root)
  const now = options.now instanceof Date ? options.now : new Date()
  const at = now.toISOString()
  const by = PROPOSAL_DECIDERS.includes(options.by) ? options.by : 'dream'
  const requested = Number(options.limit)
  const limit = Number.isFinite(requested) ? Math.min(Math.max(Math.round(requested), 1), 100) : MAX_PROPOSALS_PER_PASS
  const store = readMemory(projectRoot)
  const trusted = store.active.filter((entry) => entry.trust !== 'untrusted')
  const clusters = duplicateClusters(trusted)
  const conflicts = conflictPairs(trusted)
  const touches = touchStats(projectRoot)
  const retirement = retireCandidates(trusted, touches.stats, now)
  const queue = readProposals(projectRoot)
  const known = new Set(queue.proposals.map((proposal) => proposal.key).filter(Boolean))
  const taken = new Set(queue.proposals.map((proposal) => proposal.id))
  const budget = Math.max(0, Math.min(limit, MAX_PROPOSALS - queue.proposals.length))
  const created = []
  let skipped = 0
  function propose(kind, ids, payload) {
    const key = proposalKey(kind, ids)
    if (known.has(key) || created.length >= budget) {
      skipped += 1
      return false
    }
    known.add(key)
    const record = {
      type: 'proposal',
      v: 1,
      id: entryId(kind, taken),
      kind,
      key,
      at,
      by,
      payload,
    }
    taken.add(record.id)
    appendRecord(projectRoot, PROPOSALS_FILE, record)
    created.push(record)
    return true
  }
  for (const pair of conflicts) {
    const [left, right] = pair
    const keep = sortForIndex(pair)[0]
    propose('conflict', [left.id, right.id], {
      ids: [left.id, right.id],
      claims: pair.map(claimRow),
      suggestKeep: keep.id,
      similarity: similarityV2(left.claim, right.claim),
    })
  }
  for (const cluster of clusters) {
    const keep = sortForIndex(cluster)[0]
    let best = { score: 0, chars: 0, tokens: 0, containment: 0 }
    for (let i = 0; i < cluster.length; i += 1) {
      for (let j = i + 1; j < cluster.length; j += 1) {
        const ratio = similarityV2(cluster[i].claim, cluster[j].claim)
        if (ratio.score > best.score) best = ratio
      }
    }
    // The surviving claim always comes first so a reader (and proposalsText)
    // can show what is kept even when the cluster is trimmed for size.
    const cited = [keep].concat(cluster.filter((entry) => entry.id !== keep.id).slice(0, MAX_PROPOSAL_CLAIMS - 1))
    propose('merge', cluster.map((entry) => entry.id), {
      keep: keep.id,
      ids: cluster.map((entry) => entry.id),
      drop: cluster.filter((entry) => entry.id !== keep.id).map((entry) => entry.id),
      claims: cited.map(claimRow),
      similarity: best,
    })
  }
  for (const row of retirement.candidates) {
    propose('retire', [row.id], {
      ids: [row.id],
      claims: [{ id: row.id, kind: row.kind, claim: row.claim }],
      reason: row.reason,
      importance: row.importance,
      ageDays: row.ageDays,
      accessCount: row.accessCount,
    })
  }
  const open = readProposals(projectRoot).open
  const counts = { merge: 0, retire: 0, conflict: 0 }
  for (const record of created) counts[record.kind] += 1
  const index = indexStatus(projectRoot)
  const text = [
    created.length
      ? `新增提案 ${created.length} 条（合并 ${counts.merge} / 退役 ${counts.retire} / 矛盾 ${counts.conflict}）`
      : '没有新的提案',
    `未写入任何条目：批准后才落 tombstone（memory_dream action:'decide'，或面板「记忆」页的提案区）`,
    `待处理提案 ${open.length} 条${retirement.protected.length ? ` · 受保护跳过 ${retirement.protected.length} 条` : ''}${skipped ? ` · 已有提案或超出上限跳过 ${skipped} 条` : ''}`,
    `索引 ${index.exists === false ? '尚未生成' : `${index.lines} 行 / ${index.bytes} 字节`}${index.over ? '（超限）' : ''}`,
  ].join('\n')
  return {
    applied: false,
    proposed: created.length,
    skipped,
    byKind: counts,
    created: created.map((record) => ({ id: record.id, kind: record.kind, key: record.key })),
    open: open.length,
    merge: clusters.length,
    retire: retirement.candidates.length,
    conflicts: conflicts.length,
    protectedCandidates: retirement.protected.length,
    index,
    text,
  }
}

function searchDocumentOf(entry) {
  const text = `${entry.claim || ''} ${entry.why || ''} ${(entry.evidence || []).join(' ')}`
  const tokens = tokensOf(text)
  return { tokens, length: Math.max(1, tokens.size) }
}

/**
 * Deterministic hybrid score: exact phrase, BM25-style rare-term weighting over
 * the local candidate set, query coverage, recency and confidence. The BM25
 * channel uses only local statistics; no embedding endpoint or external index
 * is required and the result stays reproducible for the same store.
 */
function scoreEntry(entry, doc, queryTokens, normalizedQuery, now, corpus) {
  let overlap = 0
  let bm25 = 0
  const k1 = 1.2
  const b = 0.75
  for (const token of queryTokens) {
    if (!doc.tokens.has(token)) continue
    overlap += 1
    const df = corpus.df.get(token) || 0
    const idf = Math.log(1 + (corpus.size - df + 0.5) / (df + 0.5))
    const norm = 1 - b + b * (doc.length / corpus.avgLength)
    bm25 += idf * ((k1 + 1) / (1 + k1 * norm))
  }
  const phrase = normalizedQuery && normalizeText(entry.claim).includes(normalizedQuery) ? 1 : 0
  if (phrase !== 1 && overlap === 0) return null
  const ratio = queryTokens.size === 0 ? 0 : overlap / queryTokens.size
  const lexical = Math.min(4, Math.max(0, bm25))
  const ageDays = Math.max(0, (now.getTime() - new Date(entry.at || now).getTime()) / 86_400_000)
  const recency = Math.exp(-ageDays / 180)
  const confidence = entry.confidence === 'high' ? 0.3 : entry.confidence === 'low' ? 0 : 0.15
  return Number((phrase * 3 + ratio * 2 + lexical + recency + confidence).toFixed(4))
}

/** Deterministic hybrid search: phrase, BM25 rarity, term overlap, recency, confidence. */
export function searchMemory(root, query, options = {}) {
  const projectRoot = memoryRoot(root)
  const text = typeof query === 'string' ? query.trim() : ''
  if (!text) throw memoryError(400, 'query is required')
  const now = options.now instanceof Date ? options.now : new Date()
  const limit = Math.min(Math.max(Number(options.limit) || 8, 1), 50)
  const store = readMemory(projectRoot)
  const pool = options.untrusted === true
    ? store.active.concat(store.quarantine)
    : store.active.filter((entry) => entry.trust !== 'untrusted')
  const queryTokens = tokensOf(text)
  const normalizedQuery = normalizeText(text)
  const kind = typeof options.kind === 'string' && options.kind ? options.kind : ''
  const scope = typeof options.scope === 'string' && options.scope ? options.scope : ''
  const candidates = pool.filter((entry) => (!kind || entry.kind === kind) && (!scope || entry.scope === scope))
  const docs = new Map()
  const df = new Map()
  let totalLength = 0
  for (const entry of candidates) {
    const doc = searchDocumentOf(entry)
    docs.set(entry.id, doc)
    totalLength += doc.length
    for (const token of doc.tokens) df.set(token, (df.get(token) || 0) + 1)
  }
  const corpus = {
    size: candidates.length,
    avgLength: candidates.length > 0 ? totalLength / candidates.length : 1,
    df,
  }
  const rows = []
  for (const entry of candidates) {
    const scored = scoreEntry(entry, docs.get(entry.id), queryTokens, normalizedQuery, now, corpus)
    // Recency and confidence alone must not make an unrelated memory a hit.
    if (scored === null) continue
    rows.push({ entry, score: scored })
  }
  rows.sort((a, b) => (b.score - a.score) || String(b.entry.at || '').localeCompare(String(a.entry.at || '')))
  const hits = rows.slice(0, limit)
  // A search is a use: the touch log feeds the forgetting score. It is a log,
  // not a memory write, and a locked file must never fail the search itself.
  if (hits.length && options.touch !== false) {
    try {
      const trustedHits = hits.filter((row) => row.entry.trust !== 'untrusted' && row.entry.source !== 'external')
      recordTouches(projectRoot, trustedHits.map((row) => row.entry.id), { source: 'search', now })
    } catch {
      // Ignore: a missing touch only makes an entry look slightly less used.
    }
  }
  return hits
}

export function searchText(rows, query) {
  if (!rows.length) return `没有命中「${query}」的记忆。`
  return rows.map((row) => {
    const entry = row.entry
    const untrusted = entry.trust === 'untrusted' || entry.source === 'external'
    const bits = [`[${entry.id}] ${untrusted ? '[untrusted] ' : ''}${entry.kind}${entry.scope !== 'project' ? ` · ${entry.scope}` : ''} · ${row.score}`]
    bits.push(entry.claim)
    if (entry.why) bits.push(`为什么：${entry.why}`)
    if (entry.evidence && entry.evidence.length) bits.push(`证据：${entry.evidence.join(' · ')}`)
    if (entry.kind === 'promise') bits.push(`承诺：${entry.status}${entry.deadline ? ` · 截止 ${entry.deadline}` : ''}`)
    return bits.join('\n')
  }).join('\n\n')
}

/** Panel payload for one project root; never throws for a missing store. */
export function memoryStatus(root, options = {}) {
  const projectRoot = memoryRoot(root)
  const report = reconcile(projectRoot, options)
  const store = readMemory(projectRoot)
  const trusted = store.active.filter((entry) => entry.trust !== 'untrusted')
  const recent = sortForIndex(trusted).slice(0, 6).map((entry) => ({
    id: entry.id,
    kind: entry.kind,
    claim: entry.claim,
    at: entry.at,
  }))
  const queue = readProposals(projectRoot)
  const list = queue.open.slice(0, 30).map((proposal) => ({
    id: proposal.id,
    kind: proposal.kind,
    at: proposal.at || '',
    key: proposal.key || '',
    payload: proposal.payload && typeof proposal.payload === 'object' ? proposal.payload : {},
  }))
  return {
    ...report,
    proposals: { ...report.proposals, list },
    exists: existsSync(memoryDir(projectRoot)),
    entriesFile: fileOf(projectRoot, ENTRIES_FILE),
    quarantineFile: fileOf(projectRoot, QUARANTINE_FILE),
    proposalsFile: fileOf(projectRoot, PROPOSALS_FILE),
    page: overviewPageStatus(projectRoot),
    recent,
    questions: trusted.filter((entry) => entry.kind === 'question').map((entry) => ({ id: entry.id, claim: entry.claim })),
    generatedAt: new Date().toISOString(),
  }
}

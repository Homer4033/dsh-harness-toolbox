/**
 * Nightly memory maintenance across every registered workspace.
 *
 * Consolidation itself lives in `memory.js` and `memory-ai.js`: one pass writes
 * merge / retire / conflict proposals into each project's own
 * `memory/proposals.jsonl`. Since 3.9.0 the profile's default model authors the
 * proposals and a guarded subset is applied immediately; without a model (or
 * when it fails) the deterministic rule engine proposes and nothing is applied.
 * This module adds the three things a scheduled pass needs and a single project
 * does not: a due-time calculation, a batch runner that keeps going when one
 * project is broken, and a bounded report that can be persisted into
 * `settings.json` and painted in the panel without growing forever.
 *
 * The batch is asynchronous even though the rule pass is synchronous work: one
 * pass can touch fifty projects, and a single blocking loop would starve the
 * host's event loop for its whole duration — a "cancel the rest" request could
 * not even be read until the pass it wanted to stop had already finished. The
 * pass therefore yields to the event loop between projects, never inside one,
 * so the project being consolidated is still finished before the next
 * `shouldStop` check.
 *
 * Nothing is written outside the projects' own `memory/` directories; the report
 * is the only new state.
 */

import { dream, memoryRoot, reconcile } from './memory.js'
import { aiDream } from './memory-ai.js'

export const DREAM_DEFAULT_INTERVAL_HOURS = 24
export const DREAM_MIN_INTERVAL_HOURS = 1
export const DREAM_MAX_INTERVAL_HOURS = 168
/** How often the host half re-checks whether a pass is due. */
export const DREAM_CHECK_MS = 5 * 60_000
/** The report is injected into the panel and stored in settings.json. */
export const MAX_REPORT_CHARS = 8_000
export const MAX_REPORT_ROOTS = 50

const HOUR_MS = 3_600_000
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T/

export function defaultDreamSettings() {
  return {
    enabled: false,
    intervalHours: DREAM_DEFAULT_INTERVAL_HOURS,
    lastRunAt: null,
    lastReport: null,
  }
}

function clampInterval(value) {
  const hours = Number(value)
  if (!Number.isFinite(hours)) return DREAM_DEFAULT_INTERVAL_HOURS
  return Math.min(DREAM_MAX_INTERVAL_HOURS, Math.max(DREAM_MIN_INTERVAL_HOURS, Math.round(hours)))
}

function isoOrNull(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return null
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : new Date(time).toISOString()
}

/** Trim a stored report so one runaway pass cannot bloat settings.json. */
export function compactReport(report) {
  if (!report || typeof report !== 'object') return null
  const roots = Array.isArray(report.roots) ? report.roots.slice(0, MAX_REPORT_ROOTS) : []
  const compact = {
    ranAt: isoOrNull(report.ranAt) || new Date(0).toISOString(),
    trigger: typeof report.trigger === 'string' ? report.trigger : 'manual',
    stopped: report.stopped === true,
    totals: report.totals && typeof report.totals === 'object' ? report.totals : {},
    roots: roots.map((root) => ({
      id: typeof root.id === 'string' ? root.id : '',
      title: typeof root.title === 'string' ? root.title : '',
      path: typeof root.path === 'string' ? root.path : '',
      ok: root.ok === true,
      proposed: Number(root.proposed) || 0,
      open: Number(root.open) || 0,
      merge: Number(root.merge) || 0,
      retire: Number(root.retire) || 0,
      conflict: Number(root.conflict) || 0,
      protectedCandidates: Number(root.protectedCandidates) || 0,
      // 3.9.0: model-authored proposals and the guarded auto-apply.
      ai: root.ai === true,
      model: typeof root.model === 'string' ? root.model.slice(0, 120) : '',
      applied: Number(root.applied) || 0,
      pending: Number(root.pending) || 0,
      fallback: typeof root.fallback === 'string' ? root.fallback.slice(0, 300) : '',
      // Legacy fields of a report written before 3.6.0; kept so an old stored
      // report still renders instead of turning into undefined.
      merged: Number(root.merged) || 0,
      expired: Number(root.expired) || 0,
      conflicts: Number(root.conflicts) || 0,
      indexLines: Number(root.indexLines) || 0,
      over: root.over === true,
      foreign: root.foreign === true,
      missing: Number(root.missing) || 0,
      error: typeof root.error === 'string' ? root.error.slice(0, 300) : '',
    })),
  }
  if (report.roots && report.roots.length > MAX_REPORT_ROOTS) {
    compact.truncated = report.roots.length - MAX_REPORT_ROOTS
  }
  let text = JSON.stringify(compact)
  while (Buffer.byteLength(text) > MAX_REPORT_CHARS && compact.roots.length > 0) {
    compact.roots.pop()
    compact.truncated = (compact.truncated || 0) + 1
    text = JSON.stringify(compact)
  }
  return compact
}

export function normalizeDreamSettings(value) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    enabled: raw.enabled === true,
    intervalHours: clampInterval(raw.intervalHours),
    lastRunAt: isoOrNull(raw.lastRunAt),
    lastReport: compactReport(raw.lastReport),
  }
}

/** Whether a pass is due now; never-run counts as due. */
export function dreamDue(lastRunAt, intervalHours, now = new Date()) {
  const last = isoOrNull(lastRunAt)
  if (!last) return true
  const interval = clampInterval(intervalHours) * HOUR_MS
  return now.getTime() - Date.parse(last) >= interval
}

/** When the next pass is due, or null while a never-run schedule is unknown. */
export function nextDreamAt(lastRunAt, intervalHours, now = new Date()) {
  const last = isoOrNull(lastRunAt)
  const interval = clampInterval(intervalHours) * HOUR_MS
  if (!last) return new Date(now.getTime()).toISOString()
  const next = Date.parse(last) + interval
  return new Date(Math.max(next, now.getTime())).toISOString()
}

function entryOf(project, outcome, error) {
  const base = {
    id: project && typeof project.id === 'string' ? project.id : '',
    title: project && typeof project.title === 'string' ? project.title : '',
    path: project && typeof project.path === 'string' ? project.path : '',
    ok: !error,
    proposed: 0,
    open: 0,
    merge: 0,
    retire: 0,
    conflict: 0,
    protectedCandidates: 0,
    ai: false,
    model: '',
    applied: 0,
    pending: 0,
    fallback: '',
    indexLines: 0,
    over: false,
    foreign: false,
    missing: 0,
    expiredEntries: 0,
    overduePromises: 0,
    error: error ? String(error instanceof Error ? error.message : error).slice(0, 300) : '',
  }
  if (!outcome) return base
  // The AI pass does not compute an index report; the reconcile that follows it
  // already carries one, so `report.index` is the fallback.
  const index = outcome.index || (outcome.report && outcome.report.index) || null
  return {
    ...base,
    proposed: outcome.proposed || 0,
    open: outcome.open || 0,
    merge: outcome.merge || 0,
    retire: outcome.retire || 0,
    conflict: outcome.conflicts || 0,
    protectedCandidates: outcome.protectedCandidates || 0,
    ai: outcome.ai === true,
    model: typeof outcome.model === 'string' ? outcome.model : '',
    applied: Number(outcome.autoApplied) || 0,
    pending: Number(outcome.pending) || 0,
    fallback: typeof outcome.fallback === 'string' ? outcome.fallback : '',
    indexLines: index && Number.isFinite(index.lines) ? index.lines : 0,
    over: Boolean(index && index.over),
    foreign: Boolean(index && index.foreign),
    missing: outcome.report && outcome.report.drift ? outcome.report.drift.missingEvidence.length : 0,
    expiredEntries: outcome.report && outcome.report.drift ? outcome.report.drift.expired.length : 0,
    overduePromises: outcome.report && outcome.report.promises ? outcome.report.promises.overdue.length : 0,
  }
}

/** Hand the event loop back once, letting a pending request be served. */
export function yieldToHost() {
  return new Promise((resolve) => { setImmediate(resolve) })
}

/**
 * One project: the model authors and applies proposals when a route and a
 * caller are available; otherwise — or when the model fails — the deterministic
 * rules propose and nothing is applied. The fallback reason rides in the report
 * so the panel can say why a pass was rule-only.
 */
export async function dreamForProject(root, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date()
  const ai = options.ai && typeof options.ai === 'object' ? options.ai : null
  if (!ai || !ai.route || typeof ai.call !== 'function') {
    return dream(root, { now, limit: options.limit })
  }
  try {
    const outcome = await aiDream(root, { now, limit: options.limit, route: ai.route, call: ai.call })
    return { ...outcome, ai: true, fallback: '' }
  } catch (error) {
    const fallback = dream(root, { now, limit: options.limit })
    return {
      ...fallback,
      ai: false,
      model: '',
      autoApplied: 0,
      pending: fallback.open || 0,
      fallback: error instanceof Error ? error.message : String(error),
    }
  }
}

/**
 * One proposal pass over many projects. A missing directory or a corrupt store
 * fails that project alone; the rest still run. `shouldStop` is checked between
 * projects so a manual cancel stops the remaining work without interrupting the
 * project currently being scanned. The model, when configured, runs per project;
 * without it the rule engine only proposes and changes no entry.
 *
 * Resolves to the bounded report. `options.pause` replaces the default
 * `yieldToHost` between projects (tests use it to land a cancel inside the gap).
 */
export async function dreamProjects(projects, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date()
  const list = Array.isArray(projects) ? projects.filter((item) => item && typeof item === 'object') : []
  const shouldStop = typeof options.shouldStop === 'function' ? options.shouldStop : null
  const pause = typeof options.pause === 'function' ? options.pause : yieldToHost
  const queue = list.slice(0, MAX_REPORT_ROOTS * 2)
  const entries = []
  let stopped = false
  for (let index = 0; index < queue.length; index += 1) {
    if (shouldStop && shouldStop()) {
      stopped = true
      break
    }
    const project = queue[index]
    try {
      memoryRoot(project.path)
      const outcome = await dreamForProject(project.path, { now, limit: options.limit, ai: options.ai })
      const report = reconcile(project.path, { now })
      entries.push(entryOf(project, { ...outcome, report }))
    } catch (error) {
      entries.push(entryOf(project, null, error))
    }
    // Only pause while another project is left: the last one is followed by the
    // report write, and there is nothing a cancel could still stop.
    if (index + 1 < queue.length) await pause()
  }
  const totals = entries.reduce((acc, entry) => {
    acc.roots += 1
    if (entry.ok) acc.ok += 1
    else acc.failed += 1
    acc.proposed += entry.proposed
    acc.open += entry.open
    acc.merge += entry.merge
    acc.retire += entry.retire
    acc.conflict += entry.conflict
    acc.protectedCandidates += entry.protectedCandidates
    acc.applied += entry.applied
    acc.pending += entry.pending
    acc.missing += entry.missing
    acc.expiredEntries += entry.expiredEntries
    acc.overduePromises += entry.overduePromises
    if (entry.ai) acc.aiRoots += 1
    if (entry.fallback) acc.fallbackRoots += 1
    if (entry.over) acc.overIndex += 1
    if (entry.foreign) acc.foreignIndex += 1
    return acc
  }, {
    roots: 0,
    ok: 0,
    failed: 0,
    proposed: 0,
    open: 0,
    merge: 0,
    retire: 0,
    conflict: 0,
    protectedCandidates: 0,
    applied: 0,
    pending: 0,
    aiRoots: 0,
    fallbackRoots: 0,
    missing: 0,
    expiredEntries: 0,
    overduePromises: 0,
    overIndex: 0,
    foreignIndex: 0,
  })
  return compactReport({
    ranAt: now.toISOString(),
    trigger: typeof options.trigger === 'string' ? options.trigger : 'manual',
    stopped,
    totals,
    roots: entries.map((entry) => ({ ...entry })),
  })
}

export function dreamReportText(report) {
  if (!report) return '还没有运行过夜间做梦。'
  const totals = report.totals || {}
  const lines = []
  lines.push(`夜间做梦 · ${report.ranAt || ''}（${report.trigger || 'manual'}）`)
  lines.push(`工作区 ${totals.roots || 0} · 成功 ${totals.ok || 0} / 失败 ${totals.failed || 0}`)
  lines.push(`新增提案 ${totals.proposed || 0} 条（合并 ${totals.merge || 0} / 退役 ${totals.retire || 0} / 矛盾 ${totals.conflict || 0}）· 自动应用 ${totals.applied || 0} 条 · 待处理 ${totals.open || 0}${totals.protectedCandidates ? ` · 受保护 ${totals.protectedCandidates}` : ''}`)
  lines.push(`AI 提案 ${totals.aiRoots || 0} 个工作区${totals.fallbackRoots ? ` · 回退规则 ${totals.fallbackRoots}` : ''}`)
  lines.push(`自动应用经 decideProposals(by:'ai') 落 tombstone；rule / decision / 未决承诺与相似度不足的提案仍留给人处理`)
  lines.push(`索引超限 ${totals.overIndex || 0} · 外部写入 ${totals.foreignIndex || 0} · 证据漂移 ${totals.missing || 0} · 过期条目 ${totals.expiredEntries || 0} · 逾期承诺 ${totals.overduePromises || 0}`)
  for (const root of report.roots || []) {
    const name = root.title || root.id || root.path
    if (!root.ok) {
      lines.push(`- 失败 ${name}: ${root.error || 'unknown error'}`)
      continue
    }
    const flags = []
    if (root.ai && root.model) flags.push(`AI ${root.model}`)
    if (root.fallback) flags.push(`回退规则（${root.fallback}）`)
    if (root.proposed) flags.push(`提案 ${root.proposed}（合并 ${root.merge || 0} / 退役 ${root.retire || 0} / 矛盾 ${root.conflict || 0}）`)
    if (root.applied) flags.push(`自动应用 ${root.applied}`)
    if (root.missing) flags.push(`漂移 ${root.missing}`)
    if (root.over) flags.push('索引超限')
    if (root.foreign) flags.push('外部写入')
    lines.push(`- ${name}${flags.length ? ` · ${flags.join(' / ')}` : ' · 无需处理'}（索引 ${root.indexLines || 0} 行）`)
  }
  if (report.stopped) lines.push('（手动取消：剩余工作区本轮未处理）')
  if (report.truncated) lines.push(`… 另有 ${report.truncated} 个工作区未列出`)
  return lines.join('\n')
}

/** Panel/route payload: schedule, next run and the last bounded report. */
export function dreamStatus(settings, options = {}) {
  const normalized = normalizeDreamSettings(settings)
  const now = options.now instanceof Date ? options.now : new Date()
  return {
    enabled: normalized.enabled,
    intervalHours: normalized.intervalHours,
    lastRunAt: normalized.lastRunAt,
    nextAt: normalized.enabled ? nextDreamAt(normalized.lastRunAt, normalized.intervalHours, now) : null,
    running: options.running === true,
    // A cancel stops the projects that have not started yet; the panel keeps the
    // button disabled until the pass actually ends.
    cancelRequested: options.running === true && options.cancelRequested === true,
    lastReport: normalized.lastReport,
    reportText: dreamReportText(normalized.lastReport),
    limits: {
      minIntervalHours: DREAM_MIN_INTERVAL_HOURS,
      maxIntervalHours: DREAM_MAX_INTERVAL_HOURS,
      checkMs: DREAM_CHECK_MS,
    },
  }
}

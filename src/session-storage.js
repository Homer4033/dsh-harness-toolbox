/**
 * Which backend owns the session log.
 *
 * The plugin's file-level features (the import bundle exporter, the local
 * snapshot, and the session recycle bin) assume the JSONL backend's
 * `<root>/<project>/<session>/session.v4.jsonl` layout. DSH also ships an
 * opt-in SQLite provider (`session-persistence-sqlite`): it keeps the logical
 * session API, so `persistence.list()` still answers, but there are no session
 * directories to copy, rename, or read. Those features must say so instead of
 * reporting an empty success.
 *
 * The provider exposes no public `kind`, so the SQLite backend is recognised by
 * the one method only it implements (`compactStorage()`), with the database
 * marker under the session root as a filesystem fallback.
 */

import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** `sqlite`, `jsonl`, or `unknown` when the service does not identify itself. */
export function sessionStorageKind(persistence) {
  if (!persistence || typeof persistence !== 'object') return 'unknown'
  if (typeof persistence.compactStorage === 'function') return 'sqlite'
  if (typeof persistence.root === 'string' && persistence.root.trim() !== '') return 'jsonl'
  return 'unknown'
}

/**
 * Whether a sessions root carries the SQLite provider's database marker.
 * Used by the exporter, which receives only a root path, not the service.
 */
export function sqliteStorageAt(root) {
  if (typeof root !== 'string' || root.trim() === '') return false
  try {
    return existsSync(join(root, '.segments', 'sessions.sqlite'))
  } catch {
    return false
  }
}

/**
 * The backend for a sessions root: the service wins when it identifies itself,
 * otherwise the database marker decides. `unknown` stays permissive so a custom
 * backend is not blocked by a guess.
 */
export function sessionStorageKindAt(root, persistence) {
  const kind = sessionStorageKind(persistence)
  if (kind !== 'unknown') return kind
  return sqliteStorageAt(root) ? 'sqlite' : 'unknown'
}

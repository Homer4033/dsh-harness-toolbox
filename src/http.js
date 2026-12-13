/**
 * Small HTTP helpers for the settings route. The route is same-origin only and
 * authenticated through the official `connection` service; when that service
 * is unavailable the route fails closed.
 */

export const MAX_BODY_BYTES = 1024 * 1024
/** Log the fail-closed warning once instead of on every rejected request. */
let guardErrorLogged = false

export function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

export function errorStatus(error, fallback = 400) {
  const status = error && typeof error === 'object' ? Number(error.status) : NaN
  return Number.isInteger(status) && status >= 400 && status <= 599 ? status : fallback
}

/**
 * A POST with a JSON body must declare `application/json`. Body-less button
 * POSTs (for example "refresh") carry no content type and stay allowed.
 */
export function requireJson(req) {
  const type = String(req.headers['content-type'] || '').toLowerCase()
  const hasBody = req.headers['transfer-encoding'] !== undefined
    || (req.headers['content-length'] !== undefined && Number(req.headers['content-length']) > 0)
  if (type.startsWith('application/json')) return
  if (hasBody || type) throw httpError(415, 'request body must be application/json')
}

export function sendJson(res, status, body) {
  // Never write headers twice: once they are out, drop the connection instead
  // of letting the route throw.
  if (res.headersSent) {
    try {
      res.destroy()
    } catch {
      // ignore
    }
    return
  }
  const payload = JSON.stringify(body)
  try {
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'content-length': Buffer.byteLength(payload),
    })
    res.end(payload)
  } catch {
    try {
      res.destroy()
    } catch {
      // ignore
    }
  }
}

/** One query parameter of the request URL, or undefined when it is absent. */
export function queryParam(req, name) {
  const url = String(req && typeof req.url === 'string' ? req.url : '')
  const at = url.indexOf('?')
  if (at < 0) return undefined
  const value = new URLSearchParams(url.slice(at + 1)).get(name)
  return value === null ? undefined : value
}

export async function readBody(req, limit = MAX_BODY_BYTES) {
  requireJson(req)
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw httpError(413, 'request body is too large')
    chunks.push(chunk)
  }
  if (chunks.length === 0) return {}
  const text = Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '')
  if (!text.trim()) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw httpError(400, 'request body is not valid JSON')
  }
}

/**
 * Entry gate for `/compression-tiers/*`: ask the official connection service
 * for a rejection (Host/Origin validation plus browser authentication). When
 * the gate cannot be consulted, fail closed rather than expose settings to any
 * local HTTP caller.
 *
 * DSH 0.3.0 authenticates a named route before its handler and hands the
 * admitted Peer to `handler(req, res, peer)`; a route keeps the default
 * `auth: 'required'`, so the handler never runs without one. That admission is
 * the check: re-consulting `connection` here failed on 0.3.0 and refused every
 * route with "security check is unavailable". 0.2.2 passes no peer, so the
 * dual-path check below still governs older hosts.
 */
export function guard(ctx, req, res, log = console.error, peer) {
  if (peer !== undefined && peer !== null) return false
  const connection = typeof ctx.get === 'function' ? ctx.get('connection') : undefined
  // DSH 0.2.2 exposes `requestRejection()` as a shim over `admit()`. The
  // 0.2.3 alphas drop the shim and keep only `admit(request)`, which answers
  // `{ peer }` or `{ rejection: 401 | 403 | 503 }`, so accept both shapes:
  // refusing every route on a newer runtime would take the whole panel down.
  const legacy = connection && typeof connection.requestRejection === 'function'
  const modern = connection && typeof connection.admit === 'function'
  if (!connection || (!legacy && !modern)) {
    if (!guardErrorLogged) {
      guardErrorLogged = true
      log('[compression-tiers] connection.requestRejection/admit are unavailable; rejecting /compression-tiers/* requests')
    }
    sendJson(res, 503, { error: 'security check is unavailable; request rejected' })
    return true
  }
  let rejection
  try {
    if (legacy) {
      rejection = connection.requestRejection(req)
    } else {
      const admission = connection.admit(req)
      rejection = admission && admission.peer ? undefined : (admission && admission.rejection) || 503
    }
  } catch (error) {
    if (!guardErrorLogged) {
      guardErrorLogged = true
      log('[compression-tiers] connection.requestRejection/admit failed; rejecting /compression-tiers/* requests:', error instanceof Error ? error.message : String(error))
    }
    sendJson(res, 503, { error: 'security check is unavailable; request rejected' })
    return true
  }
  if (rejection === undefined) return false
  res.statusCode = rejection
  res.end()
  return true
}

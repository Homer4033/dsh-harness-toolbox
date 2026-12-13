import test from 'node:test'
import assert from 'node:assert/strict'
import { guard, queryParam } from '../src/http.js'

function fakeRes() {
  return {
    headersSent: false,
    statusCode: 0,
    body: '',
    writeHead(code) {
      this.statusCode = code
      this.headersSent = true
    },
    end(body) {
      this.body = body === undefined ? '' : String(body)
    },
  }
}

function connectionContext(connection) {
  return { get: (name) => (name === 'connection' ? connection : undefined) }
}

test('guard lets a trusted request through', () => {
  const res = fakeRes()
  const ctx = connectionContext({ requestRejection: () => undefined })
  assert.equal(guard(ctx, { headers: {} }, res, () => {}), false)
  assert.equal(res.statusCode, 0)
})

test('guard rejects with the status the legacy requestRejection shim returns', () => {
  const res = fakeRes()
  const ctx = connectionContext({ requestRejection: () => 401 })
  assert.equal(guard(ctx, { headers: {} }, res, () => {}), true)
  assert.equal(res.statusCode, 401)
})

// DSH 0.2.3 alphas drop the requestRejection shim and keep only admit().
test('guard admits a request through connection.admit on a newer DSH', () => {
  const res = fakeRes()
  const ctx = connectionContext({ admit: () => ({ peer: { id: 'browser' } }) })
  assert.equal(guard(ctx, { headers: {} }, res, () => {}), false)
  assert.equal(res.statusCode, 0)
})

test('guard maps the rejection status admit() answers', () => {
  const res = fakeRes()
  const ctx = connectionContext({ admit: () => ({ rejection: 403 }) })
  assert.equal(guard(ctx, { headers: {} }, res, () => {}), true)
  assert.equal(res.statusCode, 403)
})

test('guard fails closed when admit() answers neither a peer nor a rejection', () => {
  const res = fakeRes()
  const ctx = connectionContext({ admit: () => ({}) })
  assert.equal(guard(ctx, { headers: {} }, res, () => {}), true)
  assert.equal(res.statusCode, 503)
})

test('guard prefers the legacy shim when both surfaces exist', () => {
  const res = fakeRes()
  let legacyCalls = 0
  let admitCalls = 0
  const ctx = connectionContext({
    requestRejection: () => { legacyCalls += 1; return undefined },
    admit: () => { admitCalls += 1; return { peer: { id: 'browser' } } },
  })
  assert.equal(guard(ctx, { headers: {} }, res, () => {}), false)
  assert.equal(legacyCalls, 1)
  assert.equal(admitCalls, 0)
})

test('guard fails closed when the connection service is unavailable', () => {
  const res = fakeRes()
  assert.equal(guard({ get: () => undefined }, { headers: {} }, res, () => {}), true)
  assert.equal(res.statusCode, 503)
})

test('guard fails closed when admit() throws', () => {
  const res = fakeRes()
  const ctx = connectionContext({ admit: () => { throw new Error('boom') } })
  assert.equal(guard(ctx, { headers: {} }, res, () => {}), true)
  assert.equal(res.statusCode, 503)
})

// DSH 0.3.0 authenticates the route before the handler and passes the admitted
// Peer as the third argument; the handler of a default-required route never
// runs without one, so that admission is the whole check.
test('guard accepts the Peer DSH 0.3.0 hands to the route handler', () => {
  const res = fakeRes()
  let asked = 0
  const ctx = { get: () => { asked += 1; return undefined } }
  assert.equal(guard(ctx, { headers: {} }, res, () => {}, { id: 'peer', signal: { aborted: false } }), false)
  assert.equal(asked, 0, 'the connection service must not be consulted twice')
  assert.equal(res.statusCode, 0)
  assert.equal(res.body, '')
})

test('guard still fails closed without a Peer when the connection service is gone', () => {
  const res = fakeRes()
  assert.equal(guard({ get: () => undefined }, { headers: {} }, res, () => {}, undefined), true)
  assert.equal(res.statusCode, 503)
})

test('queryParam reads one parameter and tolerates a bare path', () => {
  assert.equal(queryParam({ url: '/compression-tiers/api/github/binding?session=abc' }, 'session'), 'abc')
  assert.equal(queryParam({ url: '/x?a=1&session=a%20b' }, 'session'), 'a b')
  assert.equal(queryParam({ url: '/x?a=1' }, 'session'), undefined)
  assert.equal(queryParam({ url: '/x' }, 'session'), undefined)
  // An empty value is present-but-empty, which the route treats as missing.
  assert.equal(queryParam({ url: '/x?session=' }, 'session'), '')
  assert.equal(queryParam(null, 'session'), undefined)
})

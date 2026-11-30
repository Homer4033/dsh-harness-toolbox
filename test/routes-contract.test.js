// Contract guard between the browser half and the host routes.
//
// 3.11.4 shipped a login POST whose body carried the device-flow snapshot at the
// top level while the page read `body.login`, so the click looked dead. That is
// a static disagreement between two files, so it can be checked without a host:
// every endpoint the page calls must be registered, and the shapes of the
// endpoints that hand out a state object must match what the page reads.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

/** Every `const X_API = '/compression-tiers/...'` the client knows. */
function clientEndpoints() {
  const paths = []
  for (const match of client.matchAll(/const [A-Z_]+_API = '(\/compression-tiers\/[^']+)'/g)) paths.push(match[1])
  return paths
}

/** Route paths the host registers, in either registration style. */
function hostEndpoints() {
  const paths = new Set()
  for (const match of index.matchAll(/(?:path: '|register\(')(\/compression-tiers\/[^']*)'/g)) paths.add(match[1])
  return paths
}

test('every endpoint the panel calls is registered by the host', () => {
  const served = hostEndpoints()
  for (const path of clientEndpoints()) {
    assert.ok(served.has(path), `client.js calls ${path} but index.js registers no such route`)
  }
})

test('the GitHub login actions answer in the shape the page reads', () => {
  // The page's applyLogin() only looks at `body.login`; a flat snapshot threw
  // the session away and no code ever rendered (3.11.4).
  const login = /if \(action === 'login'\)[\s\S]{0,600}?sendJson\(res, 200, \{ ok: true, login: session \}\)/.exec(index)
  assert.ok(login, "the login action must answer { ok: true, login: <snapshot> }")
  const cancel = /if \(action === 'cancel'\)[\s\S]{0,400}?sendJson\(res, 200, \{ ok: true, login: cancelGithubLogin\(\) \}\)/.exec(index)
  assert.ok(cancel, "the cancel action must answer { ok: true, login: <snapshot> }")
  assert.match(client, /setLogin\(body && body\.login \? body\.login : null\)/, 'the page reads body.login')
  // A live device flow needs a timer or the code only appears after a reload.
  assert.match(client, /const loggingIn = login \? login\.active === true : false[\s\S]{0,400}?setInterval\(function \(\) \{ loadLogin\(\) \}/, 'a live login session is polled')
  assert.equal((client.match(/setInterval\(function \(\) \{ loadLogin\(\) \}/g) || []).length, 1, 'exactly one login poll timer')
})

/** The source of one route, from its registration to the next route. */
function routeSource(path) {
  const at = index.indexOf(`'${path}'`)
  if (at < 0) return ''
  const rest = index.slice(at)
  const next = rest.slice(1).search(/(?:path: '|register\(')\/compression-tiers\//)
  return next < 0 ? rest : rest.slice(0, next + 1)
}

test('state the page reads comes from the host under the same key', () => {
  // Routes that answer with a named object must keep that name: the page reads
  // body.<name>, not the fields. Kept as a list so a new endpoint is a one-line
  // change and the guard stays honest.
  const contracts = [
    ['/compression-tiers/api/github/auth', 'auth'],
    ['/compression-tiers/api/github/network', 'network'],
    ['/compression-tiers/api/github/binding', 'repo'],
    ['/compression-tiers/api/memory/dream', 'dream'],
  ]
  for (const [path, key] of contracts) {
    const source = routeSource(path)
    assert.ok(source, `${path} is registered`)
    assert.match(source, new RegExp(`\\b${key}\\s*:`), `${path} answers with ${key}`)
  }
})

test('the repository listing reports the cap so the picker can explain it', () => {
  assert.match(client, /repos\.truncated = Boolean\(body && body\.truncated === true\)/)
  assert.match(client, /repos\.total = Number\(body && body\.total\) > 0/)
  const route = /register\('\/compression-tiers\/api\/github\/online'[\s\S]*?total: listed\.total,[\s\S]*?truncated: listed\.truncated,/.exec(index)
  assert.ok(route, 'the online route forwards total and truncated')
  assert.match(client, /ct-menu-foot/, 'a capped list explains itself inside the menu')
})

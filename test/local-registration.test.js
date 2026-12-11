import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LOCAL_AUTH_VALUE,
  LOCAL_CHAT_PROMPT,
  LOCAL_DEFAULT_REASONING,
  LOCAL_THINKING_EFFORTS,
  LOCAL_THINKING_FORMAT,
  LOCAL_PI_AI_PACKAGE,
  LOCAL_SETTINGS_NS,
  ensureLocalRoute,
  localCompactionPolicy,
  localProviderProfile,
  localRouteRegistered,
  localRouteStatus,
  mergeCompactionRoutes,
  piAiNamespace,
  probeLocalChat,
  registeredProviders,
  removeLocalRoute,
} from '../src/local-registration.js'
import {
  LOCAL_CONTEXT,
  LOCAL_ENDPOINT,
  LOCAL_MAX_TOKENS,
  LOCAL_MODEL_ALIAS,
  LOCAL_MODEL_NAME,
  LOCAL_MODELS,
  LOCAL_PROVIDER,
} from '../src/local-model.js'

/** An `llm` double whose route set the settings double updates. */
function fakeLlm() {
  const routes = []
  return {
    routes,
    listProviders: () => routes.map((id) => ({ id, name: id })),
    listModels: async (provider) => {
      if (provider !== LOCAL_PROVIDER) throw new Error(`unknown provider ${provider}`)
      return [{ provider, id: LOCAL_MODEL_ALIAS, name: LOCAL_MODEL_NAME }]
    },
    register: (id) => { routes.push(id) },
    unregister: (id) => { const at = routes.indexOf(id); if (at >= 0) routes.splice(at, 1) },
  }
}

/**
 * A settings double that applies the same two calls the real service exposes,
 * against one in-memory section per namespace.
 */
function fakeSettings(llm, { failUpdate = false, failMutate = false, register = true } = {}) {
  const sections = new Map()
  const calls = []
  const api = {
    sections,
    calls,
    // The real service projects the stored section; the window sync reads it
    // through this same call.
    describe: () => [...sections.entries()].map(([ns, section]) => ({ ns, value: section })),
    update: async (ns, patch) => {
      calls.push(['update', ns, patch])
      if (failUpdate) throw new Error('the profile patch is read-only')
      const section = sections.get(ns) || {}
      sections.set(ns, { ...section, providers: { ...(section.providers || {}), ...(patch.providers || {}) } })
      if (register) for (const id of Object.keys(patch.providers || {})) llm.register(id)
    },
    mutate: async (ns, ops) => {
      calls.push(['mutate', ns, ops])
      if (failMutate) throw new Error('the profile patch is locked')
      for (const op of ops) {
        if (op.op !== 'unset') continue
        const section = sections.get(ns)
        if (!section || !section.providers) continue
        delete section.providers[op.path[1]]
        llm.unregister(op.path[1])
      }
    },
  }
  return api
}

function hostFor({ llm, settings, configEditor } = {}) {
  return { llm: () => llm, settings: () => settings, configEditor: () => configEditor }
}

test('the local profile is a keyless OpenAI-compatible route on the panel endpoint', () => {
  const profile = localProviderProfile()
  assert.equal(profile.displayName, 'llama.cpp (local)')
  assert.equal(profile.api, 'openai-completions')
  assert.equal(profile.baseURL, LOCAL_ENDPOINT)
  assert.equal(profile.streamIdleTimeoutMs, 600000)
  // A keyless profile is refused by pi-ai's OpenAI client, so the placeholder
  // header is load-bearing rather than decoration.
  assert.deepEqual(profile.headers, { authorization: LOCAL_AUTH_VALUE })
  assert.equal('apiKeyEnv' in profile, false)
  // Thinking is DSH's own reasoning control: a default level, the selectable
  // levels, and the format that maps the pick onto the chat template switch.
  // 3.16.11 defaults to off: thinking-on multi-turn chats re-plan the same
  // answer until the output budget is gone (see LOCAL_DEFAULT_REASONING).
  assert.equal(profile.reasoning, LOCAL_DEFAULT_REASONING)
  assert.equal(profile.reasoning, 'off')
  assert.deepEqual(profile.compat, { thinkingFormat: LOCAL_THINKING_FORMAT })
  assert.deepEqual(profile.models, [{
    id: LOCAL_MODEL_ALIAS,
    name: LOCAL_MODEL_NAME,
    contextWindow: LOCAL_CONTEXT,
    maxTokens: LOCAL_MAX_TOKENS,
    reasoningEfforts: LOCAL_THINKING_EFFORTS,
  }])
  // Fresh object per call: the settings writer mutates the section it is given.
  assert.notEqual(localProviderProfile(), profile)
})

test('the local route carries the headroom the compaction engine needs', () => {
  // Without a policy of its own the official 65,536-token headroom makes
  // `dsh-compaction-basic` refuse this target (window smaller than headroom),
  // so automatic pressure compaction silently never ran on llama.cpp.
  const policy = localCompactionPolicy({ autoRegister: true, contextWindow: 65536 })
  assert.deepEqual(policy, { provider: LOCAL_PROVIDER, model: LOCAL_MODEL_ALIAS, headroomTokens: 24576 })
  // The policy follows the window: a small one gives up headroom, a large one
  // keeps the cap.
  assert.equal(localCompactionPolicy({ contextWindow: 32768 }).headroomTokens, 4096)
  assert.equal(localCompactionPolicy({ contextWindow: 131072 }).headroomTokens, 24576)
  assert.equal(localCompactionPolicy(undefined).headroomTokens, 24576)
  // User overrides come first and the local ones are appended last; a user
  // entry for a local target wins, so `compression_tiers` routeLines still
  // tunes it. Since 3.18.0 there are two local routes (9B and Qwen4).
  const qwen4 = { provider: 'local-qwen4', model: 'qwen4-35b-a3b-uncensored', headroomTokens: 4096 }
  const user = { provider: 'deepseek', model: 'flash', headroomTokens: 32768 }
  assert.deepEqual(mergeCompactionRoutes([user], { contextWindow: 65536 }), [user, policy, qwen4])
  assert.deepEqual(mergeCompactionRoutes([], undefined), [localCompactionPolicy(undefined), qwen4])
  const tuned = { provider: LOCAL_PROVIDER, model: LOCAL_MODEL_ALIAS, headroomTokens: 8192 }
  assert.deepEqual(mergeCompactionRoutes([tuned], { contextWindow: 65536 }), [tuned, qwen4])
  // Junk routes are not a crash: the merged list just drops them.
  assert.deepEqual(mergeCompactionRoutes('nope', { contextWindow: 65536 }), [policy, qwen4])
})

test('route reads survive a missing or broken llm service', () => {
  assert.deepEqual(registeredProviders(undefined), [])
  assert.deepEqual(registeredProviders({}), [])
  assert.deepEqual(registeredProviders({ listProviders: () => { throw new Error('down') } }), [])
  assert.deepEqual(registeredProviders({ listProviders: () => 'nope' }), [])
  assert.deepEqual(registeredProviders({ listProviders: () => [{ id: 'deepseek' }, null, { id: '' }] }), ['deepseek'])
  assert.equal(localRouteRegistered(undefined), false)
  assert.equal(localRouteRegistered({ listProviders: () => [{ id: LOCAL_PROVIDER }] }), true)
})

test('the settings namespace is the mounted pi-ai entry id', () => {
  assert.equal(piAiNamespace(undefined), LOCAL_SETTINGS_NS)
  assert.equal(piAiNamespace({ entries: () => [] }), LOCAL_SETTINGS_NS)
  assert.equal(piAiNamespace({ entries: () => { throw new Error('not ready') } }), LOCAL_SETTINGS_NS)
  assert.equal(piAiNamespace({
    entries: () => [
      { options: { id: 'llm-deepseek', name: '@deepseek-ai/dsh-llm-deepseek-api-key' } },
      { options: { id: 'local-llm', name: LOCAL_PI_AI_PACKAGE } },
    ],
  }), 'local-llm')
})

test('status reports the live registry, not the stored profile', async () => {
  const llm = fakeLlm()
  const settings = fakeSettings(llm)
  const unregistered = await localRouteStatus(hostFor({ llm, settings }))
  assert.equal(unregistered.registered, false)
  assert.deepEqual(unregistered.models, [])
  assert.equal(unregistered.supported, true)
  assert.equal(unregistered.settingsNs, LOCAL_SETTINGS_NS)

  llm.register(LOCAL_PROVIDER)
  const registered = await localRouteStatus(hostFor({ llm, settings }))
  assert.equal(registered.registered, true)
  assert.deepEqual(registered.models, [LOCAL_MODEL_ALIAS])

  // A deployment with no settings service cannot store a route at all.
  const none = await localRouteStatus(hostFor({ llm }))
  assert.equal(none.supported, false)
  assert.equal(none.registered, true, 'the live registry still answers')
})

test('registering writes one provider profile and is idempotent', async () => {
  const llm = fakeLlm()
  const settings = fakeSettings(llm)
  const first = await ensureLocalRoute(hostFor({ llm, settings }))
  assert.deepEqual(first, { registered: true, wrote: true, error: '', contextWindow: LOCAL_CONTEXT })
  assert.equal(settings.calls.length, 1)
  assert.deepEqual(settings.calls[0], [
    'update',
    LOCAL_SETTINGS_NS,
    { providers: { [LOCAL_PROVIDER]: localProviderProfile() } },
  ])

  // A served route with the same window is left alone: the user may have
  // edited that profile.
  const again = await ensureLocalRoute(hostFor({ llm, settings }))
  assert.deepEqual(again, { registered: true, wrote: false, error: '', contextWindow: LOCAL_CONTEXT })
  assert.equal(settings.calls.length, 1)
})

test('the Qwen4 spec registers its own provider, port and window', async () => {
  const llm = fakeLlm()
  const settings = fakeSettings(llm)
  const qwen4 = LOCAL_MODELS.find((model) => model.key === 'qwen4')
  const first = await ensureLocalRoute(hostFor({ llm, settings }), { spec: qwen4 })
  assert.deepEqual(first, { registered: true, wrote: true, error: '', contextWindow: 32768 })
  const write = settings.calls[0]
  assert.equal(write[0], 'update')
  assert.deepEqual(Object.keys(write[2].providers), ['local-qwen4'])
  assert.equal(write[2].providers['local-qwen4'].baseURL, 'http://127.0.0.1:11436/v1')
  assert.equal(write[2].providers['local-qwen4'].models[0].id, 'qwen4-35b-a3b-uncensored')
  assert.equal(write[2].providers['local-qwen4'].models[0].contextWindow, 32768)
  assert.equal(write[2].providers['local-qwen4'].streamIdleTimeoutMs, 900000)
  // Idempotent for the same spec, and the 9B route is not touched.
  const again = await ensureLocalRoute(hostFor({ llm, settings }), { spec: qwen4 })
  assert.equal(again.wrote, false)
  assert.equal(settings.calls.length, 1)
})

test('a changed context window rewrites the stored route', async () => {
  const llm = fakeLlm()
  const settings = fakeSettings(llm)
  const host = hostFor({ llm, settings })
  await ensureLocalRoute(host)

  const wider = await ensureLocalRoute(host, { contextWindow: 98304 })
  assert.deepEqual(wider, { registered: true, wrote: true, error: '', contextWindow: 98304 })
  assert.equal(settings.sections.get(LOCAL_SETTINGS_NS).providers[LOCAL_PROVIDER].models[0].contextWindow, 98304)

  // Same window again: no second write.
  const calls = settings.calls.length
  const stable = await ensureLocalRoute(host, { contextWindow: 98304 })
  assert.equal(stable.wrote, false)
  assert.equal(settings.calls.length, calls)

  // Out-of-range input falls back to the default rather than writing nonsense.
  const clamped = await ensureLocalRoute(host, { contextWindow: 4096 })
  assert.equal(clamped.contextWindow, LOCAL_CONTEXT)

  // An unreadable profile is not rewritten blindly.
  settings.describe = () => { throw new Error('no descriptor') }
  const blind = await ensureLocalRoute(host, { contextWindow: 16384 })
  assert.equal(blind.wrote, false)
  assert.equal(blind.registered, true)
})

test('a profile from before the thinking switch is rewritten once', async () => {
  const llm = fakeLlm()
  const settings = fakeSettings(llm)
  const host = hostFor({ llm, settings })
  // What 3.16.1 stored: matching window, no thinking capability at all.
  settings.sections.set(LOCAL_SETTINGS_NS, {
    providers: {
      [LOCAL_PROVIDER]: {
        displayName: 'llama.cpp (local)',
        api: 'openai-completions',
        baseURL: LOCAL_ENDPOINT,
        models: [{ id: LOCAL_MODEL_ALIAS, name: LOCAL_MODEL_NAME, contextWindow: LOCAL_CONTEXT, maxTokens: LOCAL_MAX_TOKENS }],
      },
    },
  })
  llm.register(LOCAL_PROVIDER)

  const upgraded = await ensureLocalRoute(host)
  assert.equal(upgraded.wrote, true)
  const stored = settings.sections.get(LOCAL_SETTINGS_NS).providers[LOCAL_PROVIDER]
  assert.equal(stored.reasoning, LOCAL_DEFAULT_REASONING)
  assert.deepEqual(stored.compat, { thinkingFormat: LOCAL_THINKING_FORMAT })
  assert.deepEqual(stored.models[0].reasoningEfforts, LOCAL_THINKING_EFFORTS)

  const again = await ensureLocalRoute(host)
  assert.equal(again.wrote, false, 'a current profile is not rewritten')
})

test('a 3.16.10 profile is migrated once to the thinking-off default and 8192 budget', async () => {
  const llm = fakeLlm()
  const settings = fakeSettings(llm)
  const host = hostFor({ llm, settings })
  // What 3.16.10 wrote: same window and thinking capability, but the old output
  // budget and the thinking-on default.
  settings.sections.set(LOCAL_SETTINGS_NS, {
    providers: {
      [LOCAL_PROVIDER]: {
        ...localProviderProfile(),
        reasoning: 'high',
        models: [{ ...localProviderProfile().models[0], maxTokens: 4096 }],
      },
    },
  })
  llm.register(LOCAL_PROVIDER)

  const migrated = await ensureLocalRoute(host)
  assert.equal(migrated.wrote, true)
  const stored = settings.sections.get(LOCAL_SETTINGS_NS).providers[LOCAL_PROVIDER]
  assert.equal(stored.reasoning, 'off')
  assert.equal(stored.models[0].maxTokens, 8192)

  const again = await ensureLocalRoute(host)
  assert.equal(again.wrote, false, 'the migrated profile is current')
})

test('registration failures are reported instead of thrown', async () => {
  const llm = fakeLlm()
  const refused = fakeSettings(llm, { failUpdate: true })
  const failed = await ensureLocalRoute(hostFor({ llm, settings: refused }))
  assert.equal(failed.registered, false)
  assert.equal(failed.wrote, false)
  assert.match(failed.error, /read-only/)

  // Accepted by the settings entry but never served: the panel must not say
  // "registered" for a route DSH does not answer.
  const silent = fakeSettings(llm, { register: false })
  const unserved = await ensureLocalRoute(hostFor({ llm, settings: silent }))
  assert.equal(unserved.registered, false)
  assert.equal(unserved.wrote, true)
  assert.match(unserved.error, /did not register/)

  const unsupported = await ensureLocalRoute(hostFor({ llm }))
  assert.equal(unsupported.registered, false)
  assert.match(unsupported.error, /settings service is unavailable/)
})

test('removal unsets exactly the local route and keeps the others', async () => {
  const llm = fakeLlm()
  llm.register('openai')
  llm.register(LOCAL_PROVIDER)
  const settings = fakeSettings(llm)
  settings.sections.set(LOCAL_SETTINGS_NS, { providers: { openai: { baseURL: 'https://api.openai.com/v1' }, [LOCAL_PROVIDER]: localProviderProfile() } })

  const removed = await removeLocalRoute(hostFor({ llm, settings }))
  assert.deepEqual(removed, { registered: false, removed: true, error: '' })
  assert.deepEqual(settings.calls[0], ['mutate', LOCAL_SETTINGS_NS, [{ op: 'unset', path: ['providers', LOCAL_PROVIDER] }]])
  assert.deepEqual(Object.keys(settings.sections.get(LOCAL_SETTINGS_NS).providers), ['openai'])

  // Nothing to remove: no write at all.
  const before = settings.calls.length
  const nothing = await removeLocalRoute(hostFor({ llm, settings }))
  assert.deepEqual(nothing, { registered: false, removed: false, error: '' })
  assert.equal(settings.calls.length, before)

  // A route that is not served needs no removal, even with no settings service.
  llm.register(LOCAL_PROVIDER)
  const unsupported = await removeLocalRoute(hostFor({ llm }))
  assert.equal(unsupported.removed, false)
  assert.match(unsupported.error, /settings service is unavailable/)
})

/** An `llm` double whose stream yields the supplied chunks. */
function chatLlm(chunks, provider = LOCAL_PROVIDER) {
  const calls = []
  return {
    calls,
    listProviders: () => [{ id: provider }],
    stream: (request) => {
      calls.push(request)
      return (async function* () {
        for (const chunk of chunks) yield chunk
      })()
    },
  }
}

test('the chat probe drives one real call on the registered route', async () => {
  const llm = chatLlm([
    { type: 'block-start', index: 0, blockType: 'text' },
    { type: 'text-delta', index: 0, text: 'po' },
    { type: 'text-delta', index: 0, text: 'ng' },
    { type: 'block-end', index: 0, block: { type: 'text', text: 'pong' } },
    { type: 'finish', reason: { kind: 'stop' } },
  ])
  const result = await probeLocalChat(hostFor({ llm }), { prompt: 'hello' })
  assert.equal(result.ok, true)
  assert.equal(result.text, 'pong')
  assert.equal(result.error, '')
  assert.equal(typeof result.ms, 'number')
  assert.equal(llm.calls.length, 1)
  assert.equal(llm.calls[0].provider, LOCAL_PROVIDER)
  assert.equal(llm.calls[0].model, LOCAL_MODEL_ALIAS)
  assert.equal(llm.calls[0].messages[0].content[0].text, 'hello')

  // No prompt falls back to the one-token probe.
  await probeLocalChat(hostFor({ llm }), { prompt: '   ' })
  assert.equal(llm.calls[1].messages[0].content[0].text, LOCAL_CHAT_PROMPT)
})

test('a failed or empty chat probe is reported, never thrown', async () => {
  const empty = chatLlm([{ type: 'finish', reason: { kind: 'stop' } }])
  const nothing = await probeLocalChat(hostFor({ llm: empty }))
  assert.equal(nothing.ok, false)
  assert.match(nothing.error, /no text/)

  const aborted = chatLlm([{ type: 'finish', reason: { kind: 'aborted', failure: { code: 'ABORTED' } } }])
  const stopped = await probeLocalChat(hostFor({ llm: aborted }))
  assert.equal(stopped.ok, false)
  assert.match(stopped.error, /ABORTED/)

  const broken = {
    listProviders: () => [{ id: LOCAL_PROVIDER }],
    stream: () => { throw new Error('connection refused') },
  }
  const threw = await probeLocalChat(hostFor({ llm: broken }))
  assert.equal(threw.ok, false)
  assert.match(threw.error, /connection refused/)

  // Nothing registered, or no llm service at all.
  const unregistered = chatLlm([], 'deepseek-account')
  const missing = await probeLocalChat(hostFor({ llm: unregistered }))
  assert.equal(missing.ok, false)
  assert.match(missing.error, /does not serve/)
  const none = await probeLocalChat(hostFor({}))
  assert.equal(none.ok, false)
  assert.match(none.error, /llm service is unavailable/)
})


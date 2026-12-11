import {
  DEFAULT_LOCAL_MODEL,
  LOCAL_MODELS,
  localCompactionHeadroom,
  normalizeLocalContext,
} from './local-model.js'

/**
 * Making the local llama.cpp server a DSH model route.
 *
 * DSH has no API for adding a provider route at runtime: the route set of the
 * official pi-ai adapter *is* configuration (`providers` in its entry). A
 * second `dsh-llm-pi-ai` entry cannot be mounted either — every instance
 * declares the full installed provider catalog, and the registry refuses a
 * directory entry another registration already declared
 * (`DUPLICATE_DIRECTORY`), so the second instance never gets far enough to
 * register its route.
 *
 * What this module does instead is the same thing the official Models page
 * does: it writes one provider profile into the pi-ai entry's config through
 * the settings service, which persists it in the profile patch and applies it
 * live. The write is deliberately narrow:
 *
 * - only the namespace of the mounted `@deepseek-ai/dsh-llm-pi-ai` entry,
 * - only `providers['local-llama']`,
 * - only when the route is absent, and only when the GGUF is complete,
 * - removal goes through `mutate` so a user's other routes are never restated.
 */

/** Fallback entry id: the id the base composition gives the pi-ai adapter. */
export const LOCAL_SETTINGS_NS = 'llm-pi-ai'

/** Package name of the entry that owns `providers`; used to find its real id. */
export const LOCAL_PI_AI_PACKAGE = '@deepseek-ai/dsh-llm-pi-ai'

/**
 * pi-ai's OpenAI-compatible client refuses a route that names neither a key
 * nor an `Authorization` header ("No API key for provider"), and llama-server
 * accepts any bearer value. A fixed placeholder therefore keeps the route
 * keyless without storing a credential the user does not have.
 */
export const LOCAL_AUTH_HEADER = 'authorization'
export const LOCAL_AUTH_VALUE = 'Bearer local'

/**
 * pi-ai thinking format that turns the harness's reasoning selection into the
 * chat-template switch llama.cpp actually reads. It sends exactly
 * `chat_template_kwargs = { enable_thinking: <effort selected>, preserve_thinking: true }`,
 * which the pinned Qwen3.x template honours: measured on the shipped GGUF,
 * `enable_thinking: false` returns no `reasoning_content` at all (2 tokens for
 * "2+2" instead of 29), and `true` reasons first.
 */
export const LOCAL_THINKING_FORMAT = 'qwen-chat-template'
/** The levels the local route offers: thinking off, or on (llama.cpp has no gradation). */
export const LOCAL_THINKING_EFFORTS = { off: null, high: 'high' }
/**
 * Default reasoning level the route declares (3.16.11: `off`). Measured on the
 * shipped GGUF, thinking-on multi-turn chats spend the whole output budget
 * inside `thinking` — from turn 3 the model re-plans the same answer, leaves
 * `content` empty once the cap is reached, and leaks placeholder dust
 * (`$\frac{?}{Wait}$`, `write it down.cw`). Thinking-off ran seven turns with no
 * repetition at all, so the route now starts there; `high` stays one pick away
 * in DSH's reasoning row.
 */
export const LOCAL_DEFAULT_REASONING = 'off'

/**
 * The provider profile this plugin contributes for one local model. Kept as a
 * function (not a frozen constant) so a caller can never hand a shared object
 * to the settings writer, which mutates the section it is given.
 * @param spec - the local model spec ({@link LOCAL_MODELS}).
 * @param contextWindow - window the server will be started with.
 * @returns a fresh pi-ai provider profile for that local route.
 */
export function localProviderProfile(spec = DEFAULT_LOCAL_MODEL, contextWindow = spec.context) {
  return {
    displayName: spec.displayName,
    api: 'openai-completions',
    baseURL: spec.endpoint,
    headers: { [LOCAL_AUTH_HEADER]: LOCAL_AUTH_VALUE },
    // pi-ai's per-stream idle budget: a cold local prefill can spend minutes
    // before the first token (Qwen4 on a CPU-expert host), and the 300s default
    // would turn that into a spurious TIMEOUT.
    streamIdleTimeoutMs: spec.streamIdleMs,
    // Thinking is DSH's own reasoning control, not a plugin switch: the
    // profile declares a default level and the levels a session may pick, and
    // the format below maps that pick onto enable_thinking. 3.16.11 defaults to
    // `off` — see {@link LOCAL_DEFAULT_REASONING}.
    reasoning: LOCAL_DEFAULT_REASONING,
    compat: { thinkingFormat: LOCAL_THINKING_FORMAT },
    models: [
      {
        id: spec.alias,
        name: spec.name,
        // The route advertises the same window the server is started with; a
        // mismatch makes DSH plan for capacity llama-server does not have.
        contextWindow: normalizeLocalContext(contextWindow, spec.context, spec.contextMin, spec.contextMax),
        maxTokens: spec.maxTokens,
        reasoningEfforts: { ...LOCAL_THINKING_EFFORTS },
      },
    ],
  }
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * The compaction policy one local route needs so the official engine can fire.
 *
 * `dsh-compaction-basic` refuses a target whose window cannot fit its 65,536-token
 * headroom (`W − O − headroom` must stay positive), and that is exactly what a
 * local window is: 32,768 or even 65,536 tokens are smaller than the official
 * headroom, so automatic pressure compaction never runs for `llama-server`
 * (`TargetPressureConfigError`, one warning per target, then the turn continues
 * uncompressed). Each local route therefore gets its own `modelPolicies` entry
 * with a headroom derived from its window ({@link localCompactionHeadroom}).
 *
 * @param spec - the local model spec.
 * @param localSettings - `settings.json`'s `local` section (may be undefined).
 * @returns `{ provider, model, headroomTokens }` for that route.
 */
export function localCompactionPolicy(localSettings, spec = DEFAULT_LOCAL_MODEL) {
  // The 9B's window is the user setting; Qwen4 uses its own fixed default
  // (its row is not adjustable yet, and 32,768 is what the panel starts).
  const window = spec.key === 'deepseek'
    ? (localSettings && localSettings.contextWindow)
    : spec.context
  return {
    provider: spec.provider,
    model: spec.alias,
    headroomTokens: localCompactionHeadroom(window, spec),
  }
}

/**
 * The route policies written into every compaction engine: the user's own
 * overrides plus each local route's automatic headroom. A user override for a
 * local target always wins, so `compression_tiers` routeLines can still tune it
 * (and it is how the value was set by hand before 3.16.4).
 */
export function mergeCompactionRoutes(routes, localSettings) {
  const list = Array.isArray(routes) ? routes : []
  const additions = LOCAL_MODELS
    .map((spec) => localCompactionPolicy(localSettings, spec))
    .filter((policy) => !list.some((route) => route && route.provider === policy.provider && route.model === policy.model))
  return additions.length > 0 ? [...list, ...additions] : list
}

/**
 * Ids of the routes the llm service currently serves.
 * @param llm - the `llm` service, or undefined when the deployment has none.
 * @returns registered provider ids; empty when the service is missing or throws.
 */
export function registeredProviders(llm) {
  if (!llm || typeof llm.listProviders !== 'function') return []
  try {
    const rows = llm.listProviders()
    if (!Array.isArray(rows)) return []
    return rows.map((row) => row && row.id).filter((id) => typeof id === 'string' && id.length > 0)
  } catch {
    return []
  }
}

/**
 * Whether one local route already exists in DSH.
 * @param llm - the `llm` service.
 * @param spec - the local model spec.
 * @returns true when that spec's provider is live.
 */
export function localRouteRegistered(llm, spec = DEFAULT_LOCAL_MODEL) {
  return registeredProviders(llm).includes(spec.provider)
}

/**
 * The entry id that owns `providers`: the base composition names it
 * `llm-pi-ai`, but a deployment may mount the same package under another id,
 * and the settings namespace *is* that id.
 * @param configEditor - the `configEditor` service, or undefined.
 * @returns the mounted pi-ai entry id, or {@link LOCAL_SETTINGS_NS}.
 */
export function piAiNamespace(configEditor) {
  if (!configEditor || typeof configEditor.entries !== 'function') return LOCAL_SETTINGS_NS
  try {
    const entries = configEditor.entries()
    if (!Array.isArray(entries)) return LOCAL_SETTINGS_NS
    const match = entries.find((entry) => entry && entry.options && entry.options.name === LOCAL_PI_AI_PACKAGE)
    const id = match && match.options && typeof match.options.id === 'string' ? match.options.id : ''
    return id || LOCAL_SETTINGS_NS
  } catch {
    return LOCAL_SETTINGS_NS
  }
}

/**
 * Registration facts for the panel: whether DSH serves the route, which models
 * that route answers with, and — when it serves none — which settings entry
 * would own it.
 * @param host - service reader for `llm`, `settings` and `configEditor`.
 * @param spec - the local model spec.
 * @returns the registration state merged into the local model status.
 */
export async function localRouteStatus(host, spec = DEFAULT_LOCAL_MODEL) {
  const llm = host.llm()
  const settings = host.settings()
  const settingsNs = piAiNamespace(host.configEditor())
  const registered = localRouteRegistered(llm, spec)
  let models = []
  let error = ''
  if (registered) {
    try {
      const rows = await llm.listModels(spec.provider)
      models = (Array.isArray(rows) ? rows : [])
        .map((row) => row && row.id)
        .filter((id) => typeof id === 'string' && id.length > 0)
    } catch (failure) {
      error = `DSH serves ${spec.provider} but did not answer its model list: ${messageOf(failure)}`
    }
  }
  return {
    // Without the settings service this deployment cannot store a route at all.
    supported: Boolean(settings),
    settingsNs,
    registered,
    models,
    error,
  }
}

/**
 * The facts this plugin owns in the stored profile. Anything else in it may be
 * a user's edit and is never used to decide a rewrite.
 * @param settings - the `settings` service, or undefined.
 * @param settingsNs - the pi-ai entry id.
 * @returns `{ contextWindow, thinking, maxTokens, defaultReasoning }`, or null when the profile cannot be read.
 */
function storedRouteFacts(settings, settingsNs, spec = DEFAULT_LOCAL_MODEL) {
  if (!settings || typeof settings.describe !== 'function') return null
  try {
    const row = settings.describe().find((item) => item && item.ns === settingsNs)
    const providers = row && row.value ? row.value.providers : undefined
    const profile = providers && typeof providers === 'object' ? providers[spec.provider] : undefined
    const models = profile && Array.isArray(profile.models) ? profile.models : []
    const first = models[0]
    if (!first || typeof first !== 'object') return null
    const window = Number(first.contextWindow)
    const maxTokens = Number(first.maxTokens)
    const streamIdleTimeoutMs = Number(profile && profile.streamIdleTimeoutMs)
    const efforts = first.reasoningEfforts
    const thinking = Boolean(profile && profile.compat && profile.compat.thinkingFormat === LOCAL_THINKING_FORMAT)
      && Boolean(efforts && typeof efforts === 'object' && !Array.isArray(efforts) && Object.keys(efforts).length > 0)
    return {
      contextWindow: Number.isFinite(window) && window > 0 ? window : null,
      thinking,
      maxTokens: Number.isFinite(maxTokens) && maxTokens > 0 ? maxTokens : null,
      streamIdleTimeoutMs: Number.isFinite(streamIdleTimeoutMs) && streamIdleTimeoutMs > 0 ? streamIdleTimeoutMs : null,
      defaultReasoning: typeof profile.reasoning === 'string' ? profile.reasoning : null,
    }
  } catch {
    return null
  }
}

/** Window the local server would be started with, resolved safely. */
function desiredContextWindow(spec, contextWindow) {
  return normalizeLocalContext(contextWindow, spec.context, spec.contextMin, spec.contextMax)
}

/**
 * Add one local route to DSH when it is missing, or when the route's owned facts
 * no longer match this release: the advertised context window (3.16.1: a stale
 * window makes DSH plan for capacity llama-server does not have), the thinking
 * capability, the advertised output budget and the default reasoning level
 * (3.16.11: 8192 tokens and thinking off — see {@link LOCAL_DEFAULT_REASONING}).
 *
 * Idempotent in the sense that matters: once every owned fact matches, the
 * stored profile is left exactly as it is, so a user's own edits (a renamed
 * model, a different port) are never overwritten between migrations. The write
 * merges one key into the pi-ai entry, so every other provider route and every
 * non-volatile field of that entry survives untouched.
 * @param host - service reader for `llm`, `settings` and `configEditor`.
 * @param options - the local model spec and the `contextWindow` it will start with.
 * @returns `{ registered, wrote, error, contextWindow }`; errors are reported, never thrown.
 */
export async function ensureLocalRoute(host, { spec = DEFAULT_LOCAL_MODEL, contextWindow = spec.context } = {}) {
  const llm = host.llm()
  const settings = host.settings()
  const settingsNs = piAiNamespace(host.configEditor())
  const window = desiredContextWindow(spec, contextWindow)
  const registered = localRouteRegistered(llm, spec)
  if (registered) {
    const stored = storedRouteFacts(settings, settingsNs, spec)
    // Unreadable is not the same as wrong: leave a profile we cannot inspect.
    // Every owned fact matching means the profile this plugin wrote is current,
    // so a user's edits stay untouched until the next migration.
    if (
      stored === null
      || (stored.contextWindow === window
        && stored.thinking
        && stored.maxTokens === spec.maxTokens
        && stored.streamIdleTimeoutMs === spec.streamIdleMs
        && stored.defaultReasoning === LOCAL_DEFAULT_REASONING)
    ) {
      return { registered: true, wrote: false, error: '', contextWindow: window }
    }
  }
  if (!settings || typeof settings.update !== 'function') {
    return {
      registered,
      wrote: false,
      error: 'the settings service is unavailable, so DSH cannot be given the local model route',
      contextWindow: window,
    }
  }
  try {
    await settings.update(settingsNs, { providers: { [spec.provider]: localProviderProfile(spec, window) } })
  } catch (failure) {
    return {
      registered: localRouteRegistered(llm, spec),
      wrote: false,
      error: `registering ${spec.provider} failed: ${messageOf(failure)}`,
      contextWindow: window,
    }
  }
  const served = localRouteRegistered(llm, spec)
  return {
    registered: served,
    wrote: true,
    // A successful write that left no route behind means the adapter rejected
    // the profile; the panel needs that, not a silent "saved".
    error: served ? '' : `the ${settingsNs} entry accepted the profile but did not register ${spec.provider}`,
    contextWindow: window,
  }
}

/**
 * Remove one local route, leaving every other provider route in place.
 * `mutate` unsets one path instead of restating the section, so a profile the
 * user configured by hand keeps its other providers and any secret fields.
 * @param host - service reader for `llm`, `settings` and `configEditor`.
 * @param options - the local model spec to remove.
 * @returns `{ registered, removed, error }`; errors are reported, never thrown.
 */
export async function removeLocalRoute(host, { spec = DEFAULT_LOCAL_MODEL } = {}) {
  const llm = host.llm()
  if (!localRouteRegistered(llm, spec)) return { registered: false, removed: false, error: '' }
  const settings = host.settings()
  if (!settings || typeof settings.mutate !== 'function') {
    return {
      registered: true,
      removed: false,
      error: 'the settings service is unavailable, so the local model route cannot be removed',
    }
  }
  const settingsNs = piAiNamespace(host.configEditor())
  try {
    await settings.mutate(settingsNs, [{ op: 'unset', path: ['providers', spec.provider] }])
  } catch (failure) {
    return { registered: true, removed: false, error: `removing ${spec.provider} failed: ${messageOf(failure)}` }
  }
  const registered = localRouteRegistered(llm, spec)
  if (!registered) {
    // Our removal can leave an empty `providers: {}` row in the profile patch.
    // Dropping the whole key lets the settings writer delete that row, but only
    // when no other route shares it: a user's own providers are never touched.
    try {
      const descriptor = typeof settings.describe === 'function'
        ? settings.describe().find((row) => row && row.ns === settingsNs)
        : undefined
      const providers = descriptor && descriptor.value ? descriptor.value.providers : undefined
      if (providers && typeof providers === 'object' && Object.keys(providers).length === 0) {
        await settings.mutate(settingsNs, [{ op: 'unset', path: ['providers'] }])
      }
    } catch {
      // The leftover empty row is cosmetic; the route is already gone.
    }
  }
  return { registered, removed: !registered, error: '' }
}

/** Default probe prompt: one token of work, so a cold load is what waits. */
export const LOCAL_CHAT_PROMPT = 'ping'

/**
 * One real round trip through DSH's own model plane: the same `llm.stream` the
 * agent loop uses, on the route this plugin registered. This is the only check
 * that covers the whole chain — registration, pi-ai's client, the auth header,
 * the llama-server process — instead of the panel's own view of it.
 * @param host - service reader for `llm`, `settings` and `configEditor`.
 * @param options - the local model spec, prompt text and abort budget.
 * @returns `{ ok, text, ms, error }`; errors are reported, never thrown.
 */
export async function probeLocalChat(host, { spec = DEFAULT_LOCAL_MODEL, prompt = LOCAL_CHAT_PROMPT, timeoutMs = 120_000 } = {}) {
  const llm = host.llm()
  if (!llm || typeof llm.stream !== 'function') return { ok: false, text: '', ms: 0, error: 'the llm service is unavailable' }
  if (!localRouteRegistered(llm, spec)) {
    return { ok: false, text: '', ms: 0, error: `DSH does not serve ${spec.provider} yet` }
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(1_000, Number(timeoutMs) || 120_000))
  if (timer && typeof timer.unref === 'function') timer.unref()
  const startedAt = Date.now()
  const elapsed = () => Date.now() - startedAt
  let text = ''
  try {
    const stream = llm.stream({
      provider: spec.provider,
      model: spec.alias,
      messages: [{ role: 'user', content: [{ type: 'text', text: typeof prompt === 'string' && prompt.trim() ? prompt : LOCAL_CHAT_PROMPT }] }],
      maxTokens: spec.maxTokens,
      temperature: 0,
      signal: controller.signal,
    })
    for await (const chunk of stream) {
      if (!chunk || typeof chunk !== 'object') continue
      if (chunk.type === 'text-delta' && typeof chunk.text === 'string') text += chunk.text
      if (chunk.type === 'finish' && chunk.reason && chunk.reason.kind !== 'stop' && chunk.reason.kind !== 'max-tokens') {
        const code = chunk.reason.failure && chunk.reason.failure.code ? chunk.reason.failure.code : chunk.reason.kind
        return { ok: false, text, ms: elapsed(), error: `the local model stopped with ${code}` }
      }
    }
  } catch (failure) {
    return { ok: false, text, ms: elapsed(), error: messageOf(failure) }
  } finally {
    clearTimeout(timer)
  }
  const trimmed = text.trim()
  return trimmed.length > 0
    ? { ok: true, text: trimmed, ms: elapsed(), error: '' }
    : { ok: false, text: '', ms: elapsed(), error: 'the local model answered with no text' }
}

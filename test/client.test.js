import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

/** Evaluate the browser module without touching a real ModuleLoader. */
function loadClient(options = {}) {
  const loaded = []
  const styles = []
  const sandbox = vm.createContext({
    window: {
      __ModuleLoader__: {
        load(module) {
          loaded.push(module)
        },
      },
      ...(options.window || {}),
    },
    document: {
      createElement: () => ({ dataset: {}, setAttribute() {}, textContent: '', parentNode: null }),
      head: {
        appendChild(element) {
          element.parentNode = this
          styles.push(element)
        },
        removeChild(element) {
          element.parentNode = null
        },
      },
      querySelector: () => null,
      ...(options.document || {}),
    },
    fetch: options.fetch || (() => Promise.resolve({ ok: true, json: async () => ({}) })),
    setTimeout: options.setTimeout || setTimeout,
    console,
  })
  vm.runInContext(source, sandbox)
  assert.equal(loaded.length, 1)
  return { module: loaded[0], styles, sandbox }
}

/**
 * Feed the page a fixed sequence of `useState` values. A single value becomes
 * the first state, which is the settings payload; everything else keeps its
 * initial value, so a render may start before the fetches resolve.
 * `refValues` seeds the `useRef` calls in order (the repository pill uses the
 * third ref for its menu placement).
 */
function fakeReact(states, refValues) {
  const queue = Array.isArray(states) ? states.slice() : [states]
  const refs = Array.isArray(refValues) ? refValues.slice() : []
  return {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    useState: (initial) => (queue.length ? [queue.shift(), () => {}] : [initial, () => {}]),
    useEffect: () => {},
    useLayoutEffect: () => {},
    useRef: (value) => ({ current: refs.length ? refs.shift() : value }),
  }
}

function collect(node, out = []) {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const item of node) collect(item, out)
    return out
  }
  out.push(node)
  collect(node.props && node.props.children, out)
  return out
}

function sectionContext(registrations, dictionaries) {
  return {
    effect(fn) {
      const dispose = fn()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
    locale: {
      register(namespace, dicts) {
        if (dictionaries) Object.assign(dictionaries, { namespace, dicts })
        return () => {}
      },
      bind() {
        return (key) => key
      },
    },
    slots: {
      inject(_slot, callback) {
        return callback()
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
}

function render(states, refValues) {
  const { module } = loadClient()
  const registrations = []
  const dictionaries = {}
  module.factory((specifier) => (specifier === 'react-dom' ? { createPortal: (node) => node } : fakeReact(states, refValues))).apply(sectionContext(registrations, dictionaries))
  const panel = registrations.find((item) => item.options.name === 'main')
  assert.ok(panel, 'the toolbox main panel is registered')
  const element = panel.component()
  const tree = element.type(element.props)
  return { nodes: collect(tree), dictionaries, options: panel.options }
}

/** Render the registered composer-dock action with the given hook values. */
function renderDock(states, props, refValues) {
  const { module } = loadClient()
  const registrations = []
  module.factory((specifier) => (specifier === 'react-dom' ? { createPortal: (node) => node } : fakeReact(states, refValues))).apply(sectionContext(registrations))
  const dock = registrations.find((item) => item.options.name === 'conversation.input.dock')
  assert.ok(dock, 'the composer dock action is registered')
  return collect(dock.component(props))
}

/** The concatenated string children of one element. */
function textOf(node) {
  const children = node && Array.isArray(node.props.children) ? node.props.children : []
  return children.flat(Infinity).filter((child) => typeof child === 'string' || typeof child === 'number').join('')
}

/** Whether an element carries one class in its class list. */
function hasClass(node, name) {
  return String((node && node.props && node.props.className) || '').split(/\s+/).includes(name)
}

/** Every string inside an element subtree, in order. */
function deepText(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(deepText).join('')
  if (!node || typeof node !== 'object') return ''
  const children = node.props && Array.isArray(node.props.children) ? node.props.children : []
  return children.map(deepText).join('')
}

const settingsState = {
  level: 'standard',
  levels: ['gentle', 'light', 'standard', 'aggressive', 'max'].map((id) => ({
    id,
    thresholdRatio: 0.6,
    retainRatio: 0.16,
  })),
  engines: 2,
  lastCompact: null,
  paths: { settings: 'C:/dsh/compression-tiers/settings.json' },
}

function rulesState(text) {
  return {
    ok: true,
    path: 'C:/dsh/AGENTS.md',
    exists: true,
    text,
    chars: text.length,
    lines: text.split('\n').length,
    updatedAt: '2026-11-17T12:00:00.000Z',
    maxChars: 100000,
  }
}

/**
 * The page calls `useState` in this order; every render below names the values
 * it cares about and leaves the rest at their initial value.
 */
const HOOK_ORDER = [
  'state', 'message', 'busy',
  'rules', 'rulesText', 'rulesMessage', 'rulesBusy',
  'components', 'componentsMessage', 'componentsBusy',
  'models', 'modelsMessage', 'modelsBusy',
  'pathDraft', 'pathBusy',
  'login', 'auth', 'ghMessage', 'ghBusy', 'network',
  'workspaceRules', 'workspaceId', 'workspaceText', 'workspaceMessage', 'workspaceBusy',
  'memory', 'memoryWorkspace', 'memoryMessage', 'memoryBusy',
  'memoryDream', 'dreamEnabled', 'dreamInterval', 'dreamMessage', 'dreamBusy',
  'proposalMessage', 'proposalBusy',
  'section',
]

const BASE_PAGE = {
  state: settingsState,
  message: '',
  busy: false,
  rules: null,
  rulesText: '',
  rulesMessage: '',
  rulesBusy: false,
  components: null,
  componentsMessage: '',
  componentsBusy: false,
  models: null,
  modelsMessage: '',
  modelsBusy: false,
  pathDraft: null,
  pathBusy: false,
  login: null,
  auth: null,
  ghMessage: '',
  ghBusy: false,
  network: null,
  workspaceRules: null,
  workspaceId: '',
  workspaceText: '',
  workspaceMessage: '',
  workspaceBusy: false,
  memory: null,
  memoryWorkspace: '',
  memoryMessage: '',
  memoryBusy: false,
  memoryDream: null,
  dreamEnabled: false,
  dreamInterval: '24',
  dreamMessage: '',
  dreamBusy: false,
  proposalMessage: '',
  proposalBusy: false,
  section: 'levels',
}

/** One `useState` value per hook, in call order. */
function pageStates(overrides) {
  const merged = { ...BASE_PAGE, ...(overrides || {}) }
  return HOOK_ORDER.map((key) => merged[key])
}

function renderPage(overrides) {
  return render(pageStates(overrides)).nodes
}

/** Render one page of the shell, with the nav rail for that state. */
function renderSection(section, overrides) {
  return renderPage({ ...(overrides || {}), section })
}

/** The self-drawn workspace picker element, wherever the page puts it. */
function pickerOf(nodes) {
  return nodes.find((node) => typeof node.type === 'function' && node.props && Array.isArray(node.props.items)) || null
}

/**
 * Render the picker itself. The page render leaves the component element
 * unexpanded, so the picker's own hook values are appended to the page queue
 * (open, active) and its refs are seeded in call order (trigger, menu,
 * placement).
 */
function renderPicker(overrides, pickerStates, refValues) {
  const nodes = render(pageStates(overrides).concat(pickerStates || []), refValues).nodes
  const picker = pickerOf(nodes)
  assert.ok(picker, 'the workspace picker is a self-drawn component')
  return collect(picker.type(picker.props))
}

const ROOT = {
  path: 'C:/dsh/compression-tiers',
  defaultPath: 'C:/dsh/compression-tiers',
  isDefault: true,
  components: [],
  running: { gh: false, git: false, ffmpeg: false, python: false, uv: false },
}

const componentRow = (id, state, extra) => ({
  id,
  name: id === 'gh'
    ? 'GitHub CLI'
    : id === 'python' ? 'Python'
    : id === 'uv' ? 'uv'
    : id === 'comfyui' ? 'ComfyUI'
    : id === 'comfy-mcp' ? 'ComfyUI MCP'
    : id,
  version: id === 'gh'
    ? '2.76.2'
    : id === 'git' ? '2.56.1'
    : id === 'python' ? '3.11.18'
    : id === 'uv' ? '0.13.14'
    : id === 'comfyui' ? '0.46.0'
    : id === 'comfy-mcp' ? 'commit 6c43880'
    : null,
  toolVersion: null,
  state,
  supported: true,
  ready: state === 'installed' || state === 'system',
  managed: state === 'installed',
  system: state === 'system',
  path: null,
  percent: null,
  error: null,
  running: state === 'downloading',
  installDir: null,
  folder: null,
  tools: null,
  ...(extra || {}),
})

function componentsPayload(rows, root) {
  return { ok: true, root: root || ROOT, components: rows }
}

const authState = {
  available: true,
  authenticated: false,
  account: null,
  path: 'C:/dsh/compression-tiers/gh/bin/gh.exe',
  version: '2.76.2',
}

const idleLogin = { active: false, state: 'idle', code: null, url: null, note: '', error: null, startedAt: null }

function buttonOf(nodes, action) {
  return nodes.filter((node) => node.type === 'button' && node.props['data-action'] === action)[0] || null
}

function buttonByText(nodes, text) {
  return nodes.filter((node) => node.type === 'button' && textOf(node) === text)
}

/** The action row that holds one component's download button. */
function actionRowOf(nodes, action) {
  const flatten = (value) => (Array.isArray(value) ? value.flat(Infinity) : [value])
  return nodes
    .filter((node) => node.props.className === 'ct-actions')
    .map((row) => flatten(row.props.children).filter((child) => child && child.type === 'button'))
    .find((buttons) => buttons.some((button) => button.props['data-action'] === action)) || null
}

test('the client factory registers a sidebar panel and a composer dock entry', () => {
  const { module, styles } = loadClient()
  const registrations = []
  let dictionaries
  const ctx = {
    effect(fn) {
      const dispose = fn()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
    locale: {
      register(namespace, dicts) {
        dictionaries = { namespace, dicts }
        return () => {}
      },
      bind(namespace) {
        return (key) => `${namespace}:${key}`
      },
    },
    slots: {
      inject(_slot, callback) {
        return callback()
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
  module.factory(() => fakeReact(null)).apply(ctx)

  assert.deepEqual(
    registrations.map((item) => item.options.name).sort(),
    [
      'conversation.input.dock',
      'main',
      'shell.overlay',
      'shell.overlay',
      'sidebar.footer.action',
      'sidebar.panellist',
      'sidebar.workspaces.session.menu.item',
    ],
  )
  // The toolbox is a sidebar row plus its main panel; the Settings section it
  // used to register is gone on purpose.
  const row = registrations.find((item) => item.options.name === 'sidebar.panellist')
  assert.equal(row.options.id, 'compression-tiers')
  assert.equal(row.options.order, 47)
  assert.equal(row.options.label(), 'compressionTiers:sectionLabel')
  assert.equal(registrations.some((item) => item.options.name === 'settings.section'), false)
  const main = registrations.find((item) => item.options.name === 'main')
  assert.equal(main.options.key, 'compression-tiers')
  // The panel icon is a sized SVG, not text: the sidebar row renders it at 16
  // or 18px through `sidebar.panel.icon`.
  const icon = collect(row.component({ size: 18, active: true }))
    .find((node) => node.type === 'svg')
  assert.ok(icon, 'the sidebar row registers an icon')
  assert.equal(icon.props.width, 18)
  assert.equal(icon.props.height, 18)
  assert.equal(icon.props['aria-hidden'], 'true')
  // The repository pill rides the composer dock: present in a blank Session,
  // and it renders in place instead of being portaled into the tab strip.
  const dock = registrations.find((item) => item.options.name === 'conversation.input.dock')
  assert.equal(dock.options.id, 'compression-repo')
  // The dock is a list slot sorted by ascending `order`: rows that belong to
  // the conversation itself stay closest to the input card (the agent's task
  // bar `todo` is 0, the worktree strip 5, the goal bar 10, the queue 20). A
  // plugin row comes after the host's own UI, so this one is negative and
  // renders above every host row: 仓库栏和试管 → 任务栏 → 输入卡.
  assert.equal(dock.options.order, -1000)
  assert.ok(dock.options.order < 0)
  assert.equal(dock.options.locale, 'compressionTiers')
  // The sheet is injected once, globally: the dock pill renders outside the
  // toolbox panel and must not depend on that panel having been opened.
  assert.equal(styles.length, 1)
  assert.match(styles[0].textContent, /\.ct-repo-pill \{/)
  const dockCss = String(styles[0].textContent).match(/\.ct-repo-dock \{[^}]*\}/)
  assert.ok(dockCss, 'the dock row keeps its own rule')
  // 2.5.0 removed the companions: the row only holds the tools and is aligned
  // to the dock grid, with no container query left behind.
  assert.match(dockCss[0], /justify-content: flex-end/)
  assert.doesNotMatch(dockCss[0], /container-type: inline-size/)
  assert.doesNotMatch(String(styles[0].textContent), /ct-dock-mascots/)
  assert.match(dockCss[0], /--dsh-composer-side-clearance/)
  // The row mirrors the host's own composer dock box: the card is centered on
  // `--dsh-composer-card-max-width`, and the host's rows (todo bar, goal bar,
  // queue) are inset once more by `--dsh-composer-dock-inset` per side. A row
  // that hugged the card overhung the task bar by 16px on the right.
  assert.match(dockCss[0], /--dsh-composer-card-max-width/)
  assert.match(dockCss[0], /--dsh-composer-dock-inset/)
  assert.match(dockCss[0], /max-width: calc\(var\(--dsh-composer-card-max-width/)
  assert.match(dockCss[0], /margin: 0 auto/)
  // The vial chip shares the surface of the host's dock rows: at layer-2 it
  // read darker than the task bar and the input card next to it.
  const vialCss = String(styles[0].textContent).match(/\.ct-vial \{[^}]*\}/)
  assert.ok(vialCss, 'the vial trigger keeps its own rule')
  assert.match(vialCss[0], /background: var\(--dsw-specific-menu/)
  assert.match(vialCss[0], /backdrop-filter: var\(--dsw-menu-backdrop-filter, blur\(40px\) saturate\(150%\)\)/)
  // No tab-strip slot survives: the pill is no longer appended to the header.
  assert.doesNotMatch(styles[0].textContent, /\.ct-repo-slot/)
  // The main panel is its own scrollport, so the page cannot grow the frame.
  const pageCss = String(styles[0].textContent).match(/\.ct-page \{[^}]*\}/)
  assert.ok(pageCss, 'the panel page keeps its own rule')
  assert.match(pageCss[0], /overflow-y: auto/)
  assert.match(pageCss[0], /flex: 1 1 auto/)
  // A stable gutter keeps the content box the same width on every page: an
  // appearing scrollbar used to narrow it and shift the centered shell.
  assert.match(pageCss[0], /scrollbar-gutter: stable/)
  // Native page surface: flat host bg-base, no custom glass recipe or washes.
  assert.match(pageCss[0], /background: var\(--dsw-alias-bg-base\)/)
  assert.equal(/--ct-glass|radial-gradient|linear-gradient/.test(pageCss[0]), false, 'the page uses the native background')
  // The page is the query container, not the shell: a container query cannot
  // style its own container, so a shell-level query left the shell in two
  // columns and only flipped the rail inside a 196px slot.
  assert.match(pageCss[0], /container-type: inline-size/)
  // The shell is one nav rail plus one page at a time, queried on the panel's
  // own width (the sidebar eats a fixed slice of the window).
  const shellCss = String(styles[0].textContent).match(/\.ct-shell \{[^}]*\}/)
  assert.ok(shellCss, 'the panel is a shell')
  assert.match(shellCss[0], /grid-template-columns: 196px minmax\(0, 1fr\)/)
  assert.equal(/container-type/.test(shellCss[0]), false, 'the query container is the page')
  assert.match(shellCss[0], /max-width: 980px/)
  assert.match(styles[0].textContent, /\.ct-nav \{/)
  assert.match(styles[0].textContent, /\.ct-nav-item \{/)
  assert.match(styles[0].textContent, /\.ct-nav-item\[aria-current='page'\]/)
  assert.match(styles[0].textContent, /\.ct-content \{/)
  assert.match(styles[0].textContent, /@keyframes ct-page-in/)
  // The rail's sticky offset must be 0: a positive one displaced it downward
  // at rest, so it never lined up with the card on the right.
  const navCss = String(styles[0].textContent).match(/\.ct-nav \{[^}]*\}/)
  assert.ok(navCss, 'the rail keeps its own rule')
  assert.match(navCss[0], /position: sticky/)
  assert.match(navCss[0], /top: 0;/)
  assert.equal(/top: 18px/.test(navCss[0]), false, 'the rail is not inset from the scrollport')
  // The page switch fades only: a translate made the page slide on every click.
  const pageIn = String(styles[0].textContent).match(/@keyframes ct-page-in \{[^}]*\}[^}]*\}/)
  assert.ok(pageIn, 'the page keeps its entrance animation')
  assert.equal(/transform/.test(pageIn[0]), false, 'the page fades instead of sliding')
  assert.match(styles[0].textContent, /@container \(max-width: 720px\)/)
  // The narrow rail wraps its items; clipped pages are not an option.
  assert.match(styles[0].textContent, /flex-wrap: wrap/)
  const panelCss = String(styles[0].textContent).match(/\.ct-panel \{[^}]*\}/)
  assert.match(panelCss[0], /border: 0\.5px solid var\(--dsw-alias-settings-card-stroke\)/)
  assert.match(panelCss[0], /border-radius: var\(--dsw-radius-xl\)/)
  assert.match(panelCss[0], /background: var\(--dsw-alias-settings-card-fill\)/)
  assert.equal(/--ct-glass|background-image|box-shadow/.test(panelCss[0]), false, 'cards use the native settings-card surface')
  assert.equal(/backdrop-filter: blur/.test(panelCss[0]), false, 'cards do not blur the page behind them')
  assert.match(panelCss[0], /contain: paint/)
  assert.match(navCss[0], /background: var\(--dsw-alias-settings-card-fill\)/)
  assert.equal(/--ct-glass|backdrop-filter|box-shadow|background-image/.test(navCss[0]), false, 'the rail uses the native card surface')
  assert.equal(/--ct-glass/.test(styles[0].textContent), false, 'the custom glass recipe is gone')
  const localSkinCss = String(styles[0].textContent).match(/\.ct-skin\[data-palette='auto'\] \{[^}]*\}/)
  assert.ok(localSkinCss, 'the scoped skin block exists')
  assert.equal(/--dsw-alias-(bg-|border-|button-|interactive-bg-|card-|settings-card-)/.test(localSkinCss[0]), false, 'the scoped skin leaves native backgrounds and buttons alone')
  assert.match(localSkinCss[0], /--dsw-alias-label-primary/)
  // The old single-scroll two-column page is gone on purpose.
  assert.equal(/\.ct-page-inner|\.ct-columns|\.ct-col \{/.test(styles[0].textContent), false, 'the two-column page is gone')
  // The removed license page leaves no stylesheet or dictionary behind.
  assert.equal(/\.ct-license/.test(styles[0].textContent), false, 'the license page is gone')
  // Menus share one surface, one step above the card fill, and the workspace
  // picker is self-drawn: a native select popup paints light-on-light.
  assert.match(styles[0].textContent, /\.ct-menu \{/)
  assert.match(styles[0].textContent, /\.ct-menu\[data-side='down'\]/)
  assert.match(styles[0].textContent, /@keyframes ct-menu-rise/)
  assert.match(styles[0].textContent, /\.ct-menu-option-active/)
  // rc.3's --dsw-specific-menu is a 64% translucent fill meant to be paired
  // with the native blur. Without it a menu reads as see-through text. The
  // trash dialog likewise must not use --dsw-alias-bg-overlay: in rc.3 that
  // is an opaque surface colour, not the dialog mask.
  const menuCss = String(styles[0].textContent).match(/\.ct-menu \{[^}]*\}/)
  assert.ok(menuCss, 'the menu keeps its own rule')
  assert.match(menuCss[0], /background: var\(--dsw-menu-surface-fill, var\(--dsw-specific-menu\)\)/)
  assert.match(menuCss[0], /-webkit-backdrop-filter: var\(--dsw-menu-backdrop-filter, blur\(40px\) saturate\(150%\)\)/)
  assert.match(menuCss[0], /backdrop-filter: var\(--dsw-menu-backdrop-filter, blur\(40px\) saturate\(150%\)\)/)
  const menuPopoverCss = String(styles[0].textContent).match(/\.ct-vial-popover \{[^}]*\}/)
  assert.ok(menuPopoverCss, 'the vial popover keeps its own rule')
  assert.match(menuPopoverCss[0], /background: var\(--dsw-menu-surface-fill, var\(--dsw-specific-menu\)\)/)
  assert.match(menuPopoverCss[0], /backdrop-filter: var\(--dsw-menu-backdrop-filter/)
  assert.match(styles[0].textContent, /\.ct-heat \{[^}]*background: var\(--dsw-specific-menu\);\s*-webkit-backdrop-filter: var\(--dsw-menu-backdrop-filter[\s\S]*?\}/)
  const controlPillCss = String(styles[0].textContent).match(/\.ct-control-pill \{[^}]*\}/)
  assert.ok(controlPillCss, 'the takeover pill keeps its own rule')
  assert.match(controlPillCss[0], /backdrop-filter: var\(--dsw-menu-backdrop-filter/)
  const trashBackdropCss = String(styles[0].textContent).match(/\.ct-trash-backdrop \{[^}]*\}/)
  assert.ok(trashBackdropCss, 'the trash dialog backdrop keeps its rule')
  assert.match(trashBackdropCss[0], /background: var\(--dsw-alias-bg-mask-1, rgba\(0, 0, 0, 0\.24\)\)/)
  assert.match(trashBackdropCss[0], /backdrop-filter: var\(--dsw-mask-blur, none\)/)
  assert.equal(/--dsw-alias-bg-overlay/.test(trashBackdropCss[0]), false, 'rc.3 bg-overlay is opaque, not a dialog mask')
  assert.equal(/var\(--dsw-menu-backdrop-filter, blur\(18px\)/.test(styles[0].textContent), false, 'the old fabricated 18px blur is gone')
  assert.match(styles[0].textContent, /\.ct-select \{/)
  assert.equal(/\.ct-repo-option|\.ct-repo-menu/.test(styles[0].textContent), false, 'the old menu classes are gone')
  // Components and local models are one list, not one card per item: the page
  // owns the only card and every row keeps its actions on the trailing edge.
  assert.match(styles[0].textContent, /\.ct-item \{/)
  assert.match(styles[0].textContent, /\.ct-item > \.ct-actions/)
  assert.match(styles[0].textContent, /\.ct-list-head \+ \.ct-list > \.ct-item:first-child/)
  assert.equal(/\.ct-component/.test(styles[0].textContent), false, 'the per-component blocks are gone')
  // Empty status/note lines must collapse instead of leaving a gap in the panel.
  assert.match(styles[0].textContent, /\.ct-status:empty,\s*\.ct-note:empty \{/)
  assert.match(styles[0].textContent, /display: none;/)
  // A destructive button only changes colour: same size, same border, and the
  // bin entry picks the error colour through its own rule (icon inherits it).
  const dangerCss = String(styles[0].textContent).match(/\.ct-btn--danger \{[^}]*\}/)
  assert.ok(dangerCss, 'the danger modifier exists')
  assert.match(dangerCss[0], /color: var\(--dsw-alias-state-error-primary\)/)
  assert.equal(/font-size|padding|height|border/.test(dangerCss[0]), false, 'it changes the colour only')
  // Action buttons are the host's native compact Button: outline by default,
  // filled primary, native radius/height/font and disabled opacity.
  const btnCss = String(styles[0].textContent).match(/\.ct-btn \{[^}]*\}/)
  assert.ok(btnCss, 'the base action button rule exists')
  assert.match(btnCss[0], /height: 28px/)
  assert.match(btnCss[0], /padding: 0 10px/)
  assert.match(btnCss[0], /border-radius: var\(--dsw-radius-sm\)/)
  assert.match(btnCss[0], /font-size: var\(--ct-fs-sm\)/)
  assert.match(btnCss[0], /box-shadow: inset 0 0 0 var\(--dsh-hairline-width, 0\.5px\) var\(--dsh-button-outline-color, var\(--dsw-alias-border-l3\)\)/)
  const primaryCss = String(styles[0].textContent).match(/\.ct-btn--primary \{[^}]*\}/)
  assert.ok(primaryCss, 'the primary button rule exists')
  assert.match(primaryCss[0], /background: var\(--dsw-alias-button-primary-fill\)/)
  assert.match(primaryCss[0], /color: var\(--dsw-alias-label-primary-foreground\)/)
  assert.match(primaryCss[0], /box-shadow: none/)
  const disabledCss = String(styles[0].textContent).match(/\.ct-btn:disabled \{[^}]*\}/)
  assert.ok(disabledCss, 'the disabled button rule exists')
  assert.match(disabledCss[0], /cursor: not-allowed/)
  assert.match(disabledCss[0], /opacity: 0\.4/)
  assert.equal(/background:|border-color:|color:/.test(disabledCss[0]), false, 'disabled keeps the native variant and only dims it')
  // One type scale, two-digit steps only: every font-size reads a token, so a
  // one-off size (or a fluid clamp) can never sneak back into the sheet.
  const fontSizes = [...String(styles[0].textContent).matchAll(/font-size:\s*([^;]+);/g)].map((match) => match[1].trim())
  assert.ok(fontSizes.length >= 50, 'the sheet keeps its sizes, just tokenised')
  for (const value of fontSizes) {
    assert.match(value, /^var\(--ct-fs-(xs|sm|md|lg|xl)\)$/, `${value} must be one of the five steps`)
  }
  const scale = String(styles[0].textContent).match(/:root \{([^}]*--ct-fs-[^}]*)\}/)
  assert.ok(scale, 'the scale is declared once on the root')
  const steps = [...scale[1].matchAll(/--ct-fs-[a-z]+:\s*([^;]+);/g)].map((match) => match[1].trim())
  assert.equal(steps.length, 5, 'five steps exactly, no sixth')
  for (const step of steps) {
    assert.match(step, /^\d{2}px$/, `${step} must be a two-digit pixel value`)
  }
  assert.equal(dictionaries.namespace, 'compressionTiers')
  assert.deepEqual(Object.keys(dictionaries.dicts).sort(), ['en', 'zh'])
  // The delete action is named after what it does, in both languages, and the
  // old filing label is gone from the dictionaries.
  assert.equal(dictionaries.dicts.zh.trashMove, '删除会话')
  assert.equal(dictionaries.dicts.zh.trashDialogTitle, '删除会话')
  assert.equal(dictionaries.dicts.zh.trashConfirmMove, '确认删除')
  assert.equal(dictionaries.dicts.en.trashMove, 'Delete session')
  assert.equal(dictionaries.dicts.en.trashDialogTitle, 'Delete session')
  assert.equal(dictionaries.dicts.zh.trashEntry, '回收站')
  for (const locale of ['zh', 'en']) {
    const keys = Object.keys(dictionaries.dicts[locale])
    for (const key of [
      'title', 'sectionLabel', 'levelGentle', 'currentLabel', 'rulesTitle', 'rulesSave', 'rulesMissing',
      'workspaceRulesTitle', 'workspaceSelectLabel', 'workspaceRulesLabel',
      'workspaceRulesPlaceholder',
      'workspaceRulesMissing', 'workspaceRulesLoadFailed', 'workspaceRulesSaveFailed',
      'workspaceRulesSaved',
      'componentsTitle', 'componentsListLabel', 'componentsLoadFailed', 'componentsActionFailed',
      'toolsPathLabel', 'toolsPathSave', 'toolsPathReset', 'toolsPathRunning',
      'ghAuthTitle', 'ghLogin', 'ghCopy', 'ghOpenDevice', 'ghCancel',
      'toolsNotFound', 'toolsManaged', 'toolsSystem', 'pathLabel',
      'probe', 'openFolder', 'openFolderNone', 'openFolderDone', 'downloadIdle', 'downloadKeep', 'downloadContinue', 'downloadRetry',
      'downloadRunning', 'downloadDone', 'downloadUnsupported',
      'stateMissing', 'statePartial', 'stateFailed', 'stateSystem',
      'repoSelectLabel', 'repoNone', 'repoTitle', 'repoTruncated',
      'navAria', 'navLevels', 'navMemory', 'navRules', 'navComponents', 'navGithub', 'navBackup',
      'navKeys', 'keysTitle', 'keysStatus', 'keysUnavailable', 'keysFile', 'keysDefault', 'keysAlias', 'keysAliasPlaceholder', 'keysBaseUrl', 'keysBaseUrlPlaceholder', 'keysModel', 'keysModelPlaceholder', 'keysApiKey', 'keysApiKeyPlaceholder', 'keysEditApiKeyPlaceholder', 'keysSave', 'keysEdit', 'keysSetDefault', 'keysRemove', 'keysNew', 'keysSaved', 'keysDefaultSet', 'keysRemoved', 'keysWorking', 'keysLoadFailed', 'keysActionFailed', 'keysEmpty', 'keysBusy', 'keysAliasInvalid', 'keysApiKeyRequired',
      'trashEntry', 'trashEntryAria', 'trashDialogTitle', 'trashClose',
      'trashTitle', 'trashBin', 'trashOrphans', 'trashEmpty', 'trashNoOrphans',
      'trashLive', 'trashSubagents', 'trashForks', 'trashMove', 'trashRestore', 'trashPurge', 'trashEmptyAll',
      'trashRefresh', 'trashConfirmMove', 'trashCancel', 'trashIncludeSubagents', 'trashPlanned', 'trashDirs',
      'trashMoved', 'trashRestored', 'trashEmptyConfirm', 'trashPurgeConfirm', 'trashEmptied', 'trashWorking',
      'trashLoadFailed', 'trashActionFailed', 'trashTrashRoot', 'trashSessionsRoot',
      'trashSqliteNote',
      'backupTitle', 'backupTurnsOn', 'backupTurnsOff', 'backupTurnsEnable', 'backupTurnsDisable',
      'backupAutoTitle', 'backupAutoOn', 'backupAutoOff', 'backupAutoEnable', 'backupAutoDisable', 'backupAutoHours', 'backupAutoNext',
      'backupTurnsTitle', 'backupTurnsKeep', 'backupTurnsLast', 'backupTurnsNever', 'backupTurnsFailed', 'backupHeatmap', 'backupHeatmapFailed',
      'backupKeep', 'backupPathLabel', 'backupPathDefault', 'backupRoot',
      'backupLast', 'backupNever', 'backupRunning', 'backupWorking',
      'backupSave', 'backupRun', 'backupOpen', 'backupSaved', 'backupStarted', 'backupOpened',
      'backupClean', 'backupLoadFailed', 'backupActionFailed', 'backupSnapshots',
      'backupNoSnapshots', 'backupFiles', 'backupLive', 'backupErrors', 'backupReport',
      'backupReportOk', 'backupReportFailed', 'backupRemoved', 'backupOpenUnsupported',
      'backupSqliteNote', 'backupExportSqlite',
      'memoryTitle', 'memoryWorkspaceLabel', 'memoryNone', 'memoryDir', 'memoryEntries',
      'memoryIndex', 'memoryPromises', 'memoryRecent', 'memoryNoEntries', 'memoryOver',
      'memoryReload', 'memoryDream', 'memoryFailed', 'memoryLoadFailed',
      'memoryForeign', 'memoryDrift', 'memoryQuarantine',
      'memoryProposalsTitle', 'memoryProposals', 'memoryProposalEmpty', 'memoryProposalAccepted',
      'memoryProposalRejected', 'memoryProposalSkipped', 'memoryProposalMerge', 'memoryProposalRetire',
      'memoryProposalConflict', 'memoryProposalSimilarity', 'memoryProposalImportance',
      'memoryProposalDays', 'memoryProposalKeep', 'memoryProposalDrop', 'memoryProposalAccept',
      'memoryProposalReject', 'memoryProposalCounts',
      'memoryDreamTitle', 'memoryDreamEnabled', 'memoryDreamDisabled', 'memoryDreamEnable',
      'memoryDreamDisable', 'memoryDreamInterval', 'memoryDreamNext', 'memoryDreamLast',
      'memoryDreamNever', 'memoryDreamRunning', 'memoryDreamSave', 'memoryDreamRun',
      'memoryDreamDone', 'memoryDreamSaved', 'memoryDreamClean', 'memoryDreamFailed',
      'memoryDreamRoots', 'memoryDreamProposed', 'memoryDreamOpen', 'memoryDreamCompute',
      'vialTitle', 'vialAria', 'vialUsed', 'vialWindow', 'vialThreshold', 'vialRetain',
      'vialUntil', 'vialLevel', 'vialSystem', 'vialTools', 'vialMessages', 'vialUnavailable',
      'vialLoading', 'vialClose',
      'levelsTitle', 'ghScopesLabel', 'ghScopesNone',
      'lastCompactSummary',
    ]) {
      assert.ok(keys.includes(key), `${locale} is missing ${key}`)
    }
    // The license page is gone: its labels must not come back.
    for (const key of ['navLicense', 'licenseTitle', 'licenseOwn', 'licenseComponentsTitle', 'licenseNotice']) {
      assert.equal(keys.includes(key), false, `${locale} still carries ${key}`)
    }
    // The workspace page merged into the rules page; its own rail label must
    // not come back.
    assert.equal(keys.includes('navWorkspace'), false, `${locale} still carries navWorkspace`)
    // The memory card offers no rebuild-index or cancel-rest action any more:
    // the index repairs itself while the page is read, and a dreaming pass runs
    // to completion, so neither label may come back.
    for (const key of ['memoryRebuild', 'memoryDreamCancel', 'memoryDreamCancelSent']) {
      assert.equal(keys.includes(key), false, `${locale} still carries ${key}`)
    }
    // The appearance page is gone (2.8.2): its palette / motion / art copy must
    // not come back, and neither does the "follow the host" palette.
    for (const key of ['navAppearance', 'appearanceTitle', 'paletteLabel', 'paletteHost', 'paletteObsidian', 'paletteCrystal', 'motionLabel', 'motionFull', 'motionSubtle', 'motionOff', 'artLabel', 'artOn', 'artOff', 'appearanceApplied', 'appearanceFailed']) {
      assert.equal(keys.includes(key), false, `${locale} still carries ${key}`)
    }
    // The settings page carries controls, state and errors only; teaching copy
    // lives in AGENTS.md, so these keys must stay gone.
    for (const key of ['intro', 'smallWindow', 'summaryMax', 'summaryGentle', 'rulesIntro', 'ghIntro', 'toolsIntro', 'ghToolNote', 'ghLoginNote']) {
      assert.equal(keys.includes(key), false, `${locale} still carries ${key}`)
    }
    // One component panel replaced the old "video tools" and "download
    // location" panels; their titles and per-panel copies must stay gone.
    for (const key of ['toolsTitle', 'toolsPathTitle', 'ghTitle', 'ghPathLabel', 'toolsLoadFailed', 'toolsActionFailed', 'toolsPathLoadFailed']) {
      assert.equal(keys.includes(key), false, locale + ' still carries ' + key)
    }
    // Every row shares one set of labels; per-panel duplicates must stay gone.
    for (const key of ['ghProbe', 'ghInstalled', 'ghDownload', 'ghRetry', 'ghContinue', 'ghMissing', 'toolsInstall', 'toolsProbe', 'toolsInstalled', 'toolsRetry', 'toolsContinue', 'toolsDownloading']) {
      assert.equal(keys.includes(key), false, locale + ' split the button labels again with ' + key)
    }
    // The sidebar repository panel is gone; its copy must not linger.
    assert.equal(keys.filter((key) => key.startsWith('repos')).length, 0)
  }
  assert.deepEqual(
    Object.keys(dictionaries.dicts.zh).sort(),
    Object.keys(dictionaries.dicts.en).sort(),
    'both locales carry the same keys',
  )
})

test('the repository row renders above every host-native composer dock row', () => {
  const { module } = loadClient()
  const registrations = []
  const ctx = {
    effect(fn) {
      const dispose = fn()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
    locale: {
      register() { return () => {} },
      bind() { return (key) => key },
    },
    slots: {
      inject(_slot, callback) {
        return callback()
      },
      register(options) {
        registrations.push(options)
        return () => {}
      },
    },
  }
  module.factory(() => fakeReact(null)).apply(ctx)
  const dock = registrations.find((options) => options.name === 'conversation.input.dock')
  // `conversation.input.dock` is a list slot the host renders by ascending
  // `order`: the agent's task bar is `todo` (0), the worktree strip is
  // `forge-panel.worktree` (5), the goal bar `goal` (10) and the queue `queue`
  // (20). Host-native rows stay closest to the input card and this plugin row
  // comes after them, so it has to sort before every one of those.
  for (const hostOrder of [0, 5, 10, 20]) {
    assert.ok(dock.order < hostOrder, `the dock row must render before order ${hostOrder}`)
  }
  assert.equal(dock.order, -1000)
})

test('the tiers page renders five tier buttons and the current tier', () => {
  const nodes = renderPage()
  const buttons = nodes.filter((node) => node.type === 'button')
  const tiers = buttons.filter((node) => node.props.role === 'radio')
  assert.equal(tiers.length, 5)
  const selected = tiers.filter((node) => node.props['aria-checked'] === 'true')
  assert.equal(selected.length, 1)
  assert.match(String(selected[0].props.className), /ct-level-on/)
  // Each tier shows its two ratios on their own lines, so a narrow card does
  // not wrap "自动 x% · 留 y%" into three.
  const first = tiers[0]
  const spans = (Array.isArray(first.props.children) ? first.props.children : [])
    .filter((child) => child && child.type === 'span')
  assert.equal(spans.length, 2)
  assert.match(textOf(spans[0]), /^auto60%$/)
  assert.match(textOf(spans[1]), /^retain16%$/)
  // One page at a time: no rules editor on the tiers page.
  assert.equal(nodes.filter((node) => node.type === 'textarea').length, 0)
  assert.equal(buttonOf(nodes, 'rulesSave'), null)
  assert.equal(nodes.some((node) => node.type === 'style'), false, 'the stylesheet is global, not page-scoped')
})

test('the rules page shows the saved text and enables saving an edit', () => {
  const saved = rulesState('Answer in Chinese.\n')
  const nodes = renderSection('rules', { rules: saved, rulesText: 'Answer in Chinese.\nBe brief.\n' })
  assert.deepEqual(nodes.filter((node) => node.type === 'h3').map((node) => textOf(node)), ['rulesTitle', 'workspaceRulesTitle'])
  const save = buttonOf(nodes, 'rulesSave')
  assert.ok(save)
  assert.equal(save.props.disabled, false)
  const textareas = nodes.filter((node) => node.type === 'textarea')
  assert.equal(textareas.length, 1)
  assert.equal(textareas[0].props.value, 'Answer in Chinese.\nBe brief.\n')
  assert.equal(textareas[0].props.disabled, false)
  const path = 'C:/dsh/AGENTS.md'
  const mentionsPath = nodes.some((node) => Array.isArray(node.props.children)
    && node.props.children.some((child) => typeof child === 'string' && child.includes(path)))
  assert.ok(mentionsPath, 'the panel shows the rules file path')
})

test('an unchanged rules draft keeps saving disabled', () => {
  const saved = rulesState('Answer in Chinese.\n')
  const nodes = renderSection('rules', { rules: saved, rulesText: 'Answer in Chinese.\n' })
  assert.equal(buttonOf(nodes, 'rulesSave').props.disabled, true)
})

test('the component panel renders one row per managed component', () => {
  const root = 'C:/dsh/compression-tiers'
  const rows = [
    componentRow('gh', 'installed', { path: root + '/gh/bin/gh.exe', folder: root + '/gh' }),
    componentRow('git', 'installed', { path: root + '/git/cmd/git.exe', toolVersion: '2.56.1.windows.1', folder: root + '/git' }),
    componentRow('ffmpeg', 'installed', {
      path: root + '/ffmpeg/bin/ffmpeg.exe',
      toolVersion: '7.1.1',
      folder: root + '/ffmpeg',
      tools: [
        { name: 'ffmpeg', path: root + '/ffmpeg/bin/ffmpeg.exe', version: '7.1.1', managed: true },
        { name: 'ffprobe', path: root + '/ffmpeg/bin/ffprobe.exe', version: '7.1.1', managed: true },
      ],
    }),
    componentRow('python', 'installed', { path: root + '/python/python.exe', toolVersion: '3.11.18', folder: root + '/python' }),
    componentRow('uv', 'installed', { path: root + '/uv/uv.exe', toolVersion: '0.13.14', folder: root + '/uv' }),
    componentRow('comfyui', 'installed', { path: root + '/comfyui', folder: root + '/comfyui' }),
    componentRow('comfy-mcp', 'installed', { path: root + '/comfy-mcp', folder: root + '/comfy-mcp' }),
  ]
  const nodes = renderSection('components', { components: componentsPayload(rows) })
  const names = nodes
    .filter((node) => String(node.props.className || '') === 'ct-item-name')
    .map((node) => textOf(node))
  // The page is 模型和组件 now: the PATH components and the two source trees,
  // then the local models.
  assert.deepEqual(names, [
    'GitHub CLI',
    'git',
    'ffmpeg / ffprobe',
    'Python',
    'uv',
    'ComfyUI',
    'ComfyUI MCP',
    'FLUX.2 [klein] 4B',
    'DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic',
    'Qwen4-35B-A3B-Uncensored',
  ])
  const items = nodes.filter((node) => String(node.props.className || '') === 'ct-item')
  assert.equal(items.length, 7, 'seven list rows instead of seven cards')
  assert.equal(nodes.filter((node) => Boolean(node.props['data-model'])).length, 3, 'three local model rows')
  assert.match(deepText(items[0]), /downloadDone/)
  assert.match(deepText(items[0]), /v2\.76\.2/)
  // No path is printed any more (3.13.1): the row carries one folder button.
  assert.equal(/\.exe/.test(deepText(items[0])), false, 'no binary path on the row')
  assert.equal(nodes.some((node) => hasClass(node, 'ct-item-path')), false, 'no path line on the components page')
  // The ffmpeg row still lists both binaries and where they came from, without
  // repeating where each binary lives.
  const tools = nodes.filter((node) => String(node.props.className || '') === 'ct-tool-name').map((node) => textOf(node))
  assert.deepEqual(tools, ['ffmpeg', 'ffprobe'])
  assert.match(deepText(items[2]), /toolsManaged v7\.1\.1/)
  assert.equal(/ffprobe\.exe/.test(deepText(items[2])), false, 'the per-binary path is gone too')
  // A source tree shows its tag with a `v`, a commit pin without one.
  assert.match(deepText(items[5]), /downloadDone/)
  assert.match(deepText(items[5]), /v0\.46\.0/)
  assert.match(deepText(items[6]), /downloadDone/)
  assert.match(deepText(items[6]), /commit 6c43880/)
  // An installed component is done: the button is disabled but still rendered,
  // and the open-folder button is enabled because the folder is there.
  for (const id of ['gh', 'git', 'ffmpeg', 'python', 'uv', 'comfyui', 'comfy-mcp']) {
    const download = buttonOf(nodes, `download:${id}`)
    assert.ok(download, `download:${id} is rendered`)
    assert.equal(download.props.disabled, true)
    assert.equal(textOf(download), 'downloadDone')
    assert.ok(buttonOf(nodes, `probe:${id}`), `probe:${id} is rendered`)
    const open = buttonOf(nodes, `open:${id}`)
    assert.ok(open, `open:${id} is rendered`)
    assert.equal(textOf(open), 'openFolder')
    assert.equal(open.props.disabled, false)
    assert.equal(open.props.title, '')
  }
})

test('the components and the model are one list, not one card per item', () => {
  const rows = ['gh', 'git', 'ffmpeg', 'python', 'uv', 'comfyui', 'comfy-mcp'].map((id) => componentRow(id, 'missing'))
  const nodes = renderSection('components', { components: componentsPayload(rows) })
  // The page owns the only card; the two groups are lists of rows inside it.
  assert.equal(nodes.filter((node) => hasClass(node, 'ct-panel')).length, 1, 'one card for the whole page')
  const lists = nodes.filter((node) => hasClass(node, 'ct-list'))
  assert.equal(lists.length, 2, 'one list for the components, one for the local models')
  assert.equal(lists[0].props['data-components'], true)
  assert.equal(lists[1].props['data-models'], true)
  // A section label names each group instead of a second card around it; the
  // local runtime block adds its own label below the model list.
  const heads = nodes.filter((node) => node.type === 'h4' && hasClass(node, 'ct-list-head')).map((node) => textOf(node))
  assert.deepEqual(heads, ['componentsListLabel', 'modelsLabel', 'localModelTitle'])
  const items = nodes.filter((node) => hasClass(node, 'ct-item'))
  assert.equal(items.length, 10, 'seven components and three models, one line each')
  for (const item of items) {
    assert.ok(item.props['data-component'] || item.props['data-model'], 'every line has a stable handle')
    const children = Array.isArray(item.props.children) ? item.props.children.flat(Infinity) : []
    const actions = children.filter((child) => child && hasClass(child, 'ct-actions'))
    assert.equal(actions.length, 1, 'the buttons ride the row itself')
    assert.equal(actions[0].props.children.flat(Infinity).length, 3, 'download, re-check and open folder')
  }
  // No per-item surface: the old per-component block classes are gone.
  assert.equal(nodes.some((node) => String(node.props.className || '').includes('ct-component')), false)
})

test('a missing ffprobe stays listed under the ffmpeg row', () => {
  const rows = [
    componentRow('ffmpeg', 'partial', {
      path: 'C:/dsh/compression-tiers/ffmpeg/bin/ffmpeg.exe',
      toolVersion: '7.1.1',
      tools: [
        { name: 'ffmpeg', path: 'C:/dsh/compression-tiers/ffmpeg/bin/ffmpeg.exe', version: '7.1.1', managed: true },
        { name: 'ffprobe', path: null, version: null, managed: false },
      ],
    }),
  ]
  const nodes = renderSection('components', { components: componentsPayload(rows) })
  const toolRows = nodes.filter((node) => String(node.props.className || '') === 'ct-tool')
  assert.equal(toolRows.length, 2, 'the found binary and the missing one')
  assert.match(deepText(toolRows[0]), /toolsManaged v7\.1\.1/)
  assert.equal(deepText(toolRows[1]), 'ffprobetoolsNotFound')
})

test('a row with no binary at all says it once instead of repeating the state', () => {
  const rows = [
    componentRow('ffmpeg', 'missing', {
      tools: [
        { name: 'ffmpeg', path: null, version: null, managed: false },
        { name: 'ffprobe', path: null, version: null, managed: false },
      ],
    }),
  ]
  const nodes = renderSection('components', { components: componentsPayload(rows) })
  const toolRows = nodes.filter((node) => String(node.props.className || '') === 'ct-tool')
  assert.equal(toolRows.length, 0, 'nothing to list when neither binary is there')
  // The title still names both binaries, and the state appears exactly once.
  const head = nodes
    .filter((node) => String(node.props.className || '') === 'ct-item-main')
    .find((node) => deepText(node).startsWith('ffmpeg / ffprobe'))
  assert.equal(deepText(head), 'ffmpeg / ffprobestateMissing')
  const text = deepText({ props: { children: nodes } })
  assert.equal(text.includes('toolsNotFound'), false, 'no second "未找到" line')
})

test('every component row obeys one button standard', () => {
  const ids = ['gh', 'git', 'ffmpeg', 'python', 'uv', 'comfyui', 'comfy-mcp']
  const missing = componentsPayload(ids.map((id) => componentRow(id, 'missing')))
  const nodes = renderSection('components', { components: missing })
  for (const id of ids) {
    const download = buttonOf(nodes, `download:${id}`)
    assert.deepEqual(String(download.props.className).split(' '), ['ct-btn', 'ct-btn--primary'])
    assert.equal(textOf(download), 'downloadIdle')
    assert.equal(download.props.disabled, false)
    const probe = buttonOf(nodes, `probe:${id}`)
    assert.deepEqual(String(probe.props.className).split(' '), ['ct-btn'])
    assert.equal(textOf(probe), 'probe')
    // Download first, re-check second, open folder third: three buttons, one
    // standard per row, and the folder button is disabled until one exists.
    const row = actionRowOf(nodes, `download:${id}`)
    assert.ok(row, `download:${id} sits in a ct-actions row`)
    assert.deepEqual(row.map((button) => button.props['data-action']), [`download:${id}`, `probe:${id}`, `open:${id}`])
    assert.deepEqual(row.map((button) => button.props.className), ['ct-btn ct-btn--primary', 'ct-btn', 'ct-btn'])
    const open = buttonOf(nodes, `open:${id}`)
    assert.equal(textOf(open), 'openFolder')
    assert.equal(open.props.disabled, true, 'nothing installed, nothing to open')
    assert.equal(open.props.title, 'openFolderNone')
  }
})

test('a component with no managed build explains itself instead of hiding the button', () => {
  const nodes = renderSection('components', {
    components: componentsPayload([componentRow('gh', 'missing', { supported: false })]),
  })
  const download = buttonOf(nodes, 'download:gh')
  assert.equal(download.props.disabled, true)
  assert.equal(textOf(download), 'downloadUnsupported')
  assert.equal(deepText(nodes.find((node) => String(node.props.className || '') === 'ct-item-main')), 'GitHub CLIv2.76.2downloadUnsupported')
})

test('a PATH-only component offers the same forced download', () => {
  const nodes = renderSection('components', {
    components: componentsPayload([componentRow('git', 'system', { path: 'C:/Program Files/Git/cmd/git.exe', toolVersion: '2.56.1.windows.1' })]),
  })
  const download = buttonOf(nodes, 'download:git')
  assert.equal(textOf(download), 'downloadKeep')
  assert.equal(download.props.disabled, false)
  const block = nodes
    .filter((node) => String(node.props.className || '') === 'ct-item')
    .find((node) => deepText(node).startsWith('git'))
  assert.match(deepText(block), /stateSystem/)
  // A copy on PATH is not ours: no path line, and no folder to open yet.
  assert.equal(/git\.exe/.test(deepText(block)), false, 'the row does not print where the binary lives')
  assert.equal(buttonOf(nodes, 'open:git').props.disabled, true)
})

test('a running download shows its progress and blocks a second start', () => {
  const nodes = renderSection('components', {
    components: componentsPayload([
      componentRow('ffmpeg', 'downloading', { percent: 47.9 }),
    ]),
  })
  const download = buttonOf(nodes, 'download:ffmpeg')
  assert.equal(textOf(download), 'downloadRunning')
  assert.equal(download.props.disabled, true)
  const bar = nodes.find((node) => String(node.props.className || '') === 'ct-progress')
  assert.ok(bar, 'the row renders a progress bar')
  const fill = Array.isArray(bar.props.children) ? bar.props.children[0] : bar.props.children
  assert.equal(fill.props.style.width, '47.9%')
})

test('a failed download keeps its error and offers a retry', () => {
  const nodes = renderSection('components', {
    components: componentsPayload([
      componentRow('python', 'error', { error: 'download failed HTTP 404', percent: 12 }),
    ]),
  })
  assert.equal(textOf(buttonOf(nodes, 'download:python')), 'downloadRetry')
  assert.equal(buttonOf(nodes, 'download:python').props.disabled, false)
  assert.ok(nodes.some((node) => deepText(node).includes('download failed HTTP 404')))
})

test('the component buttons wait for the payload instead of vanishing', () => {
  const nodes = renderSection('components')
  const items = nodes.filter((node) => String(node.props.className || '') === 'ct-item')
  assert.equal(items.length, 7, 'all seven list rows render before the fetch resolves')
  for (const id of ['gh', 'git', 'ffmpeg', 'python', 'uv', 'comfyui', 'comfy-mcp']) {
    const download = buttonOf(nodes, `download:${id}`)
    assert.ok(download, `download:${id} is rendered while loading`)
    assert.equal(download.props.disabled, true)
    assert.equal(textOf(download), 'loading')
    assert.ok(buttonOf(nodes, `probe:${id}`))
  }
})

test('the download-location block moves every component and resets to the default', () => {
  const moved = {
    path: 'D:/tools',
    defaultPath: 'C:/dsh/compression-tiers',
    isDefault: false,
    components: [],
    running: { gh: false, git: false, ffmpeg: false, python: false },
  }
  const unchanged = renderSection('components', { components: componentsPayload([], moved) })
  const input = unchanged.find((node) => node.type === 'input')
  assert.ok(input, 'the panel always renders the directory field')
  assert.equal(input.props.value, 'D:/tools')
  assert.equal(input.props.placeholder, 'C:/dsh/compression-tiers')
  assert.equal(buttonByText(unchanged, 'toolsPathSave')[0].props.disabled, true)
  assert.equal(buttonByText(unchanged, 'toolsPathReset')[0].props.disabled, false)

  const changed = renderSection('components', { components: componentsPayload([], moved), pathDraft: 'D:/other-tools' })
  assert.equal(buttonByText(changed, 'toolsPathSave')[0].props.disabled, false)
  assert.equal(changed.find((node) => node.type === 'input').props.value, 'D:/other-tools')

  const relative = renderSection('components', { components: componentsPayload([], moved), pathDraft: 'tools' })
  const save = buttonByText(relative, 'toolsPathSave')[0]
  assert.equal(save.props.disabled, true)
  assert.equal(save.props.title, 'toolsPathInvalid')
})

test('a running download blocks the location buttons and says why', () => {
  const running = {
    path: 'D:/tools',
    defaultPath: 'C:/dsh/compression-tiers',
    isDefault: false,
    components: [],
    running: { gh: false, git: true, ffmpeg: false, python: false },
  }
  const nodes = renderSection('components', { components: componentsPayload([], running) })
  assert.equal(buttonByText(nodes, 'toolsPathSave')[0].props.disabled, true)
  assert.equal(buttonByText(nodes, 'toolsPathReset')[0].props.disabled, true)
  assert.ok(deepText({ props: { children: nodes } }).includes('toolsPathRunning'))
})

test('the location block waits for its status instead of showing a wrong path', () => {
  const nodes = renderSection('components')
  assert.equal(buttonByText(nodes, 'toolsPathSave')[0].props.disabled, true)
  assert.equal(buttonByText(nodes, 'toolsPathReset')[0].props.disabled, true)
  assert.equal(nodes.find((node) => node.type === 'input').props.value, '')
})

test('the sign-in buttons are always rendered and disabled while idle', () => {
  const nodes = renderSection('github', { login: idleLogin, auth: authState })
  for (const [key, reason] of [['ghCopy', 'ghLoginInactive'], ['ghOpenDevice', 'ghLoginInactive'], ['ghCancel', 'ghLoginInactive']]) {
    const buttons = buttonByText(nodes, key)
    assert.equal(buttons.length, 1, `${key} must always be rendered`)
    assert.equal(buttons[0].props.disabled, true)
    assert.equal(buttons[0].props.title, reason)
  }
  const code = nodes.find((node) => node.type === 'code')
  assert.ok(code, 'the code slot is always rendered')
  assert.equal(textOf(code), '—')
})

test('a running device flow enables copying the code and cancelling', () => {
  const active = {
    active: true,
    state: 'waiting',
    code: 'ABCD-1234',
    url: 'https://github.com/login/device',
    note: 'copy the one-time code',
    error: null,
    startedAt: 1,
  }
  const nodes = renderSection('github', { login: active, auth: authState })
  assert.equal(textOf(nodes.find((node) => node.type === 'code')), 'ABCD-1234')
  for (const key of ['ghCopy', 'ghOpenDevice', 'ghCancel']) {
    const buttons = buttonByText(nodes, key)
    assert.equal(buttons.length, 1)
    assert.equal(buttons[0].props.disabled, false, `${key} is usable during the flow`)
  }
})

test('the sign-in page shows the account and never a download button', () => {
  const auth = { available: true, authenticated: true, account: 'Homer4033', path: 'C:/dsh/compression-tiers/gh/bin/gh.exe', version: '2.76.2' }
  const nodes = renderSection('github', { login: idleLogin, auth })
  const texts = nodes
    .filter((node) => typeof node.type === 'string')
    .flatMap((node) => (Array.isArray(node.props.children) ? node.props.children : []))
    .filter((child) => typeof child === 'string')
  assert.ok(texts.some((text) => text.includes('Homer4033')))
  // Version and path belong to the binary's row on the components page: the
  // sign-in page only reports the account and the flow.
  assert.ok(deepText({ props: { children: nodes } }).includes('ghLoggedIn'))
  // The binaries live on the components page: the sign-in page owns none of
  // those buttons.
  const downloads = nodes.filter((node) => node.type === 'button' && String(node.props['data-action'] || '').startsWith('download:'))
  assert.deepEqual(downloads, [], 'the sign-in page renders no component buttons')
})

test('the GitHub page lists the token scopes and hides the row while signed out', () => {
  const scoped = {
    available: true,
    authenticated: true,
    account: 'Homer4033',
    scopes: ['repo', 'read:org', 'workflow'],
    missingRepoScope: false,
  }
  const nodes = renderSection('github', { login: idleLogin, auth: scoped })
  const rows = nodes.filter((node) => String(node.props.className || '').includes('ct-scopes'))
  assert.equal(rows.length, 1, 'one scope row')
  // The scope names come from `gh auth status`; the panel shows them verbatim.
  const scopeText = textOf(rows[0])
  assert.match(scopeText, /^ghScopesLabel/)
  assert.ok(scopeText.includes('repo · read:org · workflow'), 'every scope is listed')

  // An older gh that reports no scopes still gets the line, with a marker.
  const silent = renderSection('github', {
    login: idleLogin,
    auth: { available: true, authenticated: true, account: 'Homer4033', scopes: [], missingRepoScope: false },
  })
  assert.ok(textOf(silent.filter((node) => String(node.props.className || '').includes('ct-scopes'))[0]).includes('ghScopesNone'))

  // Signed out, or without a gh binary, there is no scope row at all.
  for (const auth of [
    { available: true, authenticated: false, account: null, scopes: [], missingRepoScope: false },
    { available: false, authenticated: false, account: null, scopes: [], missingRepoScope: false },
  ]) {
    const bare = renderSection('github', { login: idleLogin, auth })
    assert.equal(bare.filter((node) => String(node.props.className || '').includes('ct-scopes')).length, 0)
  }
})

test('a refused token reads as signed out with the reason, not as a logged-in account', () => {
  // gh 2.104 keeps the login name on a 401 and exits 0; the page used to print
  // "已登录 Homer4033" over an empty repository list (2026-11-30).
  const dead = {
    available: true,
    authenticated: false,
    account: null,
    scopes: [],
    error: 'HTTP 401: Bad credentials (https://api.github.com/)',
    missingRepoScope: false,
  }
  const nodes = renderSection('github', { login: idleLogin, auth: dead })
  assert.ok(deepText({ props: { children: nodes } }).includes('ghNotLoggedIn'))
  assert.equal(deepText({ props: { children: nodes } }).includes('ghLoggedIn'), false)
  const error = nodes.find((node) => hasClass(node, 'ct-note--error'))
  assert.ok(error, 'the reason is printed on the page')
  assert.equal(error.props.role, 'alert')
  assert.match(textOf(error), /HTTP 401: Bad credentials/)
})

test('a live device flow shows its code and enables the device page', () => {
  // 2026-11-30: the POST answered with the snapshot at the top level while the
  // page read `body.login`, so right after clicking "登录 GitHub" the panel
  // dropped the session and nothing (no code, no browser) ever appeared.
  const login = {
    active: true,
    state: 'waiting',
    code: 'ABCD-1234',
    url: 'https://github.com/login/device',
    note: '',
    error: null,
  }
  const nodes = renderSection('github', { login, auth: { available: true, authenticated: false, account: null, scopes: [], error: 'HTTP 401: Bad credentials', missingRepoScope: false } })
  const code = nodes.find((node) => hasClass(node, 'ct-code'))
  assert.equal(textOf(code), 'ABCD-1234')
  const open = nodes.find((node) => node.props && node.props['data-action'] === 'ghOpenDevice')
  assert.equal(open.props.disabled, false, 'the device page opens while the flow waits')
  const copy = nodes.find((node) => node.props && node.props['data-action'] === 'ghCopy')
  assert.equal(copy.props.disabled, false, 'the code can be copied')
  const cancel = nodes.find((node) => node.props && node.props['data-action'] === 'ghCancel')
  assert.equal(cancel.props.disabled, false)

  // No session: the same controls are disabled instead of disappearing.
  const idle = renderSection('github', { login: { active: false, state: 'idle', code: null, url: null, note: '', error: null }, auth: null })
  const idleOpen = idle.find((node) => node.props && node.props['data-action'] === 'ghOpenDevice')
  assert.equal(idleOpen.props.disabled, true)
})

test('the composer dock renders a repository pill that opens a listbox', () => {
  const repos = [
    { nameWithOwner: 'Homer4033/dsh-compression-tiers', private: false },
    { nameWithOwner: 'Homer4033/private-notes', private: true },
  ]
  const nodes = renderDock([repos, 'Homer4033/dsh-compression-tiers', '', false, true, 1], {
    sessionId: 'session-a',
    t: (key) => key,
  }, [null, null, { up: true, left: 120, width: 320, bottom: 500, maxHeight: 280 }, true])
  const dock = nodes.find((node) => hasClass(node, 'ct-repo-dock'))
  assert.ok(dock, 'the dock row renders in place')
  const pill = nodes.find((node) => String(node.props.className || '') === 'ct-repo-pill')
  assert.ok(pill, 'the dock renders a pill button')
  assert.equal(pill.type, 'button')
  assert.equal(pill.props['aria-haspopup'], 'listbox')
  assert.equal(pill.props['aria-expanded'], 'true')
  assert.equal(pill.props['data-bound'], 'true')
  assert.equal(pill.props.disabled, false)
  assert.equal(
    textOf(nodes.find((node) => String(node.props.className || '') === 'ct-repo-value')),
    'Homer4033/dsh-compression-tiers',
  )
  const menu = nodes.find((node) => hasClass(node, 'ct-menu'))
  assert.ok(menu, 'the open pill renders its listbox')
  assert.equal(menu.props.role, 'listbox')
  // Upward placement: bottom edge anchored above the pill, not a `top` drop.
  assert.equal(menu.props.style.bottom, '500px')
  assert.equal(menu.props.style.top, undefined)
  assert.equal(menu.props.style.left, '120px')
  assert.equal(menu.props.style.width, '320px')
  assert.equal(menu.props.style.maxHeight, '280px')
  assert.equal(menu.props['data-side'], 'up')
  assert.equal(menu.props.tabIndex, -1)
  assert.equal(typeof menu.props.onKeyDown, 'function')
  assert.equal(menu.props['aria-activedescendant'], 'ct-repo-option-1')
  const options = nodes.filter((node) => String(node.props.className || '').split(' ').includes('ct-menu-option'))
  assert.deepEqual(options.map((option) => option.props['aria-selected']), ['false', 'true', 'false'])
  assert.deepEqual(options.map((option) => option.props.id), ['ct-repo-option-0', 'ct-repo-option-1', 'ct-repo-option-2'])
  assert.match(String(options[1].props.className), /ct-menu-option-active/)
  assert.doesNotMatch(String(options[0].props.className), /ct-menu-option-active/)
  assert.deepEqual(options.map((option) => deepText(option)), [
    'repoNone',
    '✓Homer4033/dsh-compression-tiers',
    'Homer4033/private-notesrepoPrivate',
  ])
})

test('the listbox drops downward only when the room above is gone', () => {
  const nodes = renderDock([[], '', '', false, true, 0], { sessionId: 'session-down', t: (key) => key },
    [null, null, { up: false, top: 300, left: 8, width: 288, maxHeight: 200 }, true])
  const menu = nodes.find((node) => hasClass(node, 'ct-menu'))
  assert.equal(menu.props['data-side'], 'down')
  assert.equal(menu.props.style.top, '300px')
  assert.equal(menu.props.style.bottom, undefined)
})

test('the repository listbox is titled and separates "no repository"', () => {
  const repos = [{ nameWithOwner: 'Homer4033/one', private: false }]
  const nodes = renderDock([repos, '', '', false, true, null], { sessionId: 'session-menu', t: (key) => key })
  const head = nodes.find((node) => String(node.props.className || '') === 'ct-menu-head')
  assert.ok(head, 'the listbox renders a title line')
  assert.equal(head.props.role, 'presentation')
  assert.equal(textOf(head), 'repoSelectLabel · 1')
  const order = nodes
    .filter((node) => ['ct-menu-head', 'ct-menu-sep', 'ct-menu-option'].includes(String(node.props.className || '').split(' ')[0]))
    .map((node) => String(node.props.className || '').split(' ')[0])
  assert.deepEqual(order, ['ct-menu-head', 'ct-menu-option', 'ct-menu-sep', 'ct-menu-option'])
})

test('the listbox says how many repositories the cap hid, and the pill keeps the full name', () => {
  // The picker is capped (REPO_LIMIT); the account can have more, and the pill
  // ellipsises a long name — both used to look like "missing repositories".
  const repos = [
    { nameWithOwner: 'Homer4033/one', private: false },
    { nameWithOwner: 'org/two', private: true },
  ]
  repos.truncated = true
  repos.total = 137
  const nodes = renderDock([repos, 'Homer4033/one', '', false, true, null], { sessionId: 'session-cap', t: (key) => key })
  const head = nodes.find((node) => String(node.props.className || '') === 'ct-menu-head')
  assert.equal(textOf(head), 'repoSelectLabel · 2/137')
  const foot = nodes.find((node) => String(node.props.className || '') === 'ct-menu-foot')
  assert.ok(foot, 'the listbox explains the cap')
  assert.equal(textOf(foot), 'repoTruncated')
  const footNode = foot
  assert.equal(footNode.props.role, 'presentation')
  const pill = nodes.find((node) => String(node.props.className || '') === 'ct-repo-pill')
  assert.match(pill.props.title, /^Homer4033\/one · repoTitle/, 'the tooltip carries the full owner/name')
})

test('a retired binding stays selectable; a closed pill renders no listbox', () => {
  const retired = renderDock([[], 'Homer4033/retired', '', false, true, null], { sessionId: 'session-b', t: (key) => key })
  const options = retired.filter((node) => String(node.props.className || '').split(' ').includes('ct-menu-option'))
  assert.deepEqual(options.map((option) => deepText(option)), ['repoNone', '✓Homer4033/retired'])
  const closed = renderDock([[], '', '', false, false, null], { sessionId: 'session-b', t: (key) => key })
  assert.equal(closed.some((node) => hasClass(node, 'ct-menu')), false)
  const disabled = renderDock([[], '', '', false], { t: (key) => key })
  assert.equal(disabled.find((node) => String(node.props.className || '') === 'ct-repo-pill').props.disabled, true)
})

test('the dock explains an unreadable repository list', () => {
  const nodes = renderDock([[], '', 'repoUnavailable', false], { sessionId: 'session-c', t: (key) => key })
  const note = nodes.find((node) => String(node.props.className || '') === 'ct-repo-note')
  assert.ok(note, 'the dock renders a status note')
  assert.equal(note.props.role, 'status')
  assert.equal(textOf(note), 'repoUnavailable')
})

test('the repository pill shows the bound name and opens a listbox', () => {
  const nodes = renderDock([[], 'Homer4033/x', '', false], { sessionId: 'session-pill', t: (key) => key })
  const pill = nodes.find((node) => String(node.props.className || '') === 'ct-repo-pill')
  assert.ok(pill, 'the dock renders a pill')
  assert.equal(pill.props['data-bound'], 'true')
  const value = nodes.find((node) => String(node.props.className || '') === 'ct-repo-value')
  assert.equal(textOf(value), 'Homer4033/x')
  const caption = nodes.find((node) => String(node.props.className || '') === 'ct-repo-caption')
  assert.equal(textOf(caption), 'repoSelectLabel')
  assert.equal(pill.props['aria-haspopup'], 'listbox')
})

test('an unbound session shows the unbound label inside the pill', () => {
  const nodes = renderDock([[], '', '', false], { sessionId: 'session-pill', t: (key) => key })
  const pill = nodes.find((node) => String(node.props.className || '') === 'ct-repo-pill')
  assert.equal(pill.props['data-bound'], 'false')
  const value = nodes.find((node) => String(node.props.className || '') === 'ct-repo-value')
  assert.equal(textOf(value), 'repoUnbound')
})

function workspaceRulesPayload(list) {
  return { ok: true, maxChars: 100000, workspaces: list }
}

const workspaceOne = {
  id: 'w1',
  title: '压缩上下文',
  path: 'D:/DSH插件/压缩上下文',
  file: 'D:/DSH插件/压缩上下文/AGENTS.md',
  exists: true,
  text: 'Keep it short.\n',
  chars: 15,
}

test('the rules page carries both the global editor and one registered workspace', () => {
  const second = {
    id: 'w2',
    title: '红利量化',
    path: 'D:/DSH插件/红利量化',
    file: 'D:/DSH插件/红利量化/AGENTS.md',
    exists: false,
    text: '',
    chars: 0,
  }
  const nodes = renderSection('rules', {
    workspaceRules: workspaceRulesPayload([workspaceOne, second]),
    workspaceId: 'w1',
    workspaceText: 'Keep it short.\n',
  })
  const headings = nodes.filter((node) => node.type === 'h3').map((node) => textOf(node))
  assert.deepEqual(headings, ['rulesTitle', 'workspaceRulesTitle'])
  const picker = pickerOf(nodes)
  assert.ok(picker, 'the block has a workspace picker')
  assert.equal(picker.props.value, 'w1')
  assert.equal(typeof picker.props.onChange, 'function')
  assert.deepEqual(picker.props.items.map((item) => item.value), ['w1', 'w2'])
  assert.deepEqual(picker.props.items.map((item) => item.label), ['压缩上下文', '红利量化'])
  // The native select is gone: its OS-painted popup cannot be themed.
  assert.equal(nodes.some((node) => node.type === 'select'), false, 'no native select')
  // Two editors on this page: the global rules file and the supplement that is
  // injected at the top of the selected workspace's AGENTS.md.
  const textareas = nodes.filter((node) => node.type === 'textarea')
  assert.equal(textareas.length, 2)
  assert.equal(textareas[1].props.value, 'Keep it short.\n')
  assert.equal(textareas[1].props.disabled, false)
  assert.equal(textareas[1].props.placeholder, 'workspaceRulesPlaceholder')
  assert.match(deepText({ props: { children: nodes } }), /workspaceRulesLabel/)
  const save = buttonOf(nodes, 'workspaceRulesSave')
  assert.ok(save, 'the block has one save button')
  assert.equal(save.props.disabled, true, 'an unchanged draft cannot be saved')
  const mentionsFile = nodes.some((node) => Array.isArray(node.props.children)
    && node.props.children.some((child) => typeof child === 'string' && child.includes(workspaceOne.file)))
  assert.ok(mentionsFile, 'the block shows the rules file it edits')
})

test('the workspace editor never echoes an AGENTS.md the panel did not write', () => {
  const foreign = {
    id: 'w3',
    title: '外部规则',
    path: 'D:/DSH插件/外部规则',
    file: 'D:/DSH插件/外部规则/AGENTS.md',
    // The file exists and carries its own contract, but no fenced supplement.
    exists: true,
    text: '',
    chars: 0,
  }
  const nodes = renderSection('rules', {
    workspaceRules: workspaceRulesPayload([foreign]),
    workspaceId: 'w3',
    workspaceText: '',
  })
  const textareas = nodes.filter((node) => node.type === 'textarea')
  assert.equal(textareas[1].props.value, '', 'the existing file body is not loaded into the editor')
  assert.equal(buttonOf(nodes, 'workspaceRulesSave').props.disabled, true)
  // The file exists, so the "saving creates it" note stays away.
  assert.equal(deepText({ props: { children: nodes } }).includes('workspaceRulesMissing'), false)
})

test('a workspace with no rules file says so, and editing enables saving', () => {
  const second = {
    id: 'w2',
    title: '红利量化',
    path: 'D:/DSH插件/红利量化',
    file: 'D:/DSH插件/红利量化/AGENTS.md',
    exists: false,
    text: '',
    chars: 0,
  }
  const nodes = renderSection('rules', {
    workspaceRules: workspaceRulesPayload([second]),
    workspaceId: 'w2',
    workspaceText: 'Only touch src/.\n',
  })
  assert.equal(buttonOf(nodes, 'workspaceRulesSave').props.disabled, false)
  assert.ok(deepText({ props: { children: nodes } }).includes('workspaceRulesMissing'))
})

test('the workspace block stays on the rules page and says there is no workspace yet', () => {
  const nodes = renderSection('rules', { workspaceRules: workspaceRulesPayload([]) })
  const items = nodes.filter((node) => String(node.props.className || '') === 'ct-nav-item')
  // Seven pages, always: an empty registry is a state, not a missing page.
  assert.deepEqual(items.map((node) => node.props['data-section']), ['levels', 'memory', 'rules', 'components', 'github', 'keys', 'backup'])
  const content = nodes.find((node) => String(node.props.className || '') === 'ct-content')
  assert.match(deepText(content), /workspaceRulesTitle/)
  assert.match(deepText(content), /workspaceNone/)
  // Nothing to pick, and no workspace editor: the global one is still there.
  assert.equal(pickerOf(nodes), null, 'no picker without a registry')
  const pickers = nodes.filter((node) => node.type === 'textarea'
    && node.props.placeholder === 'workspaceRulesPlaceholder')
  assert.equal(pickers.length, 0)
  const save = buttonOf(nodes, 'workspaceRulesSave')
  assert.ok(save, 'the save button stays rendered')
  assert.equal(save.props.disabled, true)
  assert.equal(save.props.title, 'workspaceNone')
})

test('a workspace block that has not loaded says it is loading, not that the registry is empty', () => {
  const nodes = renderSection('rules', { workspaceRules: null })
  const content = nodes.find((node) => String(node.props.className || '') === 'ct-content')
  assert.match(deepText(content), /rulesTitle|workspaceRulesTitle/)
  assert.ok(deepText({ props: { children: nodes } }).includes('loading'))
  assert.equal(deepText({ props: { children: nodes } }).includes('workspaceNone'), false)
  assert.equal(buttonOf(nodes, 'workspaceRulesSave').props.disabled, true)
  assert.equal(buttonOf(nodes, 'workspaceRulesSave').props.title, 'loading')
})

test('the panel is a shell: one navigation rail and one page at a time', () => {
  const nodes = renderSection('components', { components: componentsPayload([]) })
  const nav = nodes.find((node) => String(node.props.className || '') === 'ct-nav')
  assert.ok(nav, 'the panel renders a navigation rail')
  assert.equal(nav.type, 'nav')
  assert.equal(nav.props['aria-label'], 'navAria')
  const items = nodes.filter((node) => String(node.props.className || '') === 'ct-nav-item')
  assert.deepEqual(items.map((node) => node.props['data-section']), ['levels', 'memory', 'rules', 'components', 'github', 'keys', 'backup'])
  assert.deepEqual(items.map((node) => deepText(node)), ['navLevels', 'navMemory', 'navRules', 'navComponents', 'navGithub', 'navKeys', 'navBackup'])
  const current = items.filter((node) => node.props['aria-current'] === 'page')
  assert.equal(current.length, 1, 'exactly one page is current')
  assert.equal(current[0].props['data-section'], 'components')
  // Every rail row carries its icon.
  for (const item of items) {
    const children = Array.isArray(item.props.children) ? item.props.children : []
    assert.ok(children.some((child) => child && child.type === 'svg'), 'rail rows have icons')
  }
  const content = nodes.find((node) => String(node.props.className || '') === 'ct-content')
  assert.ok(content)
  assert.match(deepText(content), /componentsTitle/)
  assert.doesNotMatch(deepText(content), /rulesTitle|ghAuthTitle|levelsTitle|appearanceTitle/)
  // Switching pages re-keys the content box so the entry animation replays.
  assert.equal(content.props.key, 'components')
})

test('the workspace picker is a self-drawn listbox, not a native select', () => {
  const second = {
    id: 'w2',
    title: '红利量化',
    path: 'D:/DSH插件/红利量化',
    file: 'D:/DSH插件/红利量化/AGENTS.md',
    exists: false,
    text: '',
    chars: 0,
  }
  const overrides = {
    section: 'rules',
    workspaceRules: workspaceRulesPayload([workspaceOne, second]),
    workspaceId: 'w1',
    workspaceText: 'Keep it short.\n',
  }
  const nodes = renderPicker(overrides, [true, 1], [null, null, null, null, { up: false, top: 640, left: 24, width: 300, maxHeight: 260 }])
  const trigger = nodes.find((node) => String(node.props.className || '') === 'ct-select')
  assert.ok(trigger, 'the picker renders a trigger button')
  assert.equal(trigger.type, 'button')
  assert.equal(trigger.props['aria-haspopup'], 'listbox')
  assert.equal(trigger.props['aria-expanded'], 'true')
  assert.equal(trigger.props.disabled, false)
  assert.equal(trigger.props['aria-label'], 'workspaceSelectLabel')
  assert.equal(
    textOf(nodes.find((node) => String(node.props.className || '') === 'ct-select-value')),
    '压缩上下文',
  )
  const menu = nodes.find((node) => hasClass(node, 'ct-menu'))
  assert.ok(menu, 'the open picker portals its listbox')
  assert.equal(menu.props.role, 'listbox')
  assert.equal(menu.props['data-side'], 'down')
  assert.equal(menu.props.style.top, '640px')
  assert.equal(menu.props.style.left, '24px')
  assert.equal(menu.props.style.width, '300px')
  assert.equal(menu.props.style.maxHeight, '260px')
  assert.equal(menu.props.style.bottom, undefined)
  assert.equal(menu.props['aria-activedescendant'], 'ct-select-option-1')
  const head = nodes.find((node) => String(node.props.className || '') === 'ct-menu-head')
  assert.equal(textOf(head), 'workspaceSelectLabel')
  const options = nodes.filter((node) => String(node.props.className || '').split(' ').includes('ct-menu-option'))
  assert.deepEqual(options.map((option) => option.props.id), ['ct-select-option-0', 'ct-select-option-1'])
  assert.deepEqual(options.map((option) => option.props['aria-selected']), ['true', 'false'])
  assert.deepEqual(options.map((option) => deepText(option)), ['✓压缩上下文', '红利量化'])
  assert.doesNotMatch(String(options[0].props.className), /ct-menu-option-active/)
  assert.match(String(options[1].props.className), /ct-menu-option-active/)
  // Closed and busy: no listbox, and the trigger explains why it cannot open.
  const closed = renderPicker({ ...overrides, workspaceBusy: true }, [false, 0])
  assert.equal(closed.some((node) => hasClass(node, 'ct-menu')), false)
  const idle = closed.find((node) => String(node.props.className || '') === 'ct-select')
  assert.equal(idle.props['aria-expanded'], 'false')
  assert.equal(idle.props.disabled, true)
})

test('a successful compaction carries its summary as a collapsed disclosure', () => {
  const withSummary = {
    ...settingsState,
    lastCompact: {
      at: '2026-11-30T02:00:00.000Z',
      compacted: true,
      replaced: 12,
      tokensSaved: 3456,
      summary: 'Distilled summary text',
    },
  }
  const nodes = renderPage({ state: withSummary })
  const details = nodes.find((node) => node.type === 'details' && hasClass(node, 'ct-compact-summary'))
  assert.ok(details, 'the summary is a details disclosure, not a wall of text')
  assert.match(deepText(details), /lastCompactSummary/)
  assert.match(deepText(details), /Distilled summary text/)
  // A failed or plain last compaction never shows a stale summary.
  const failed = renderPage({
    state: { ...settingsState, lastCompact: { at: '2026-11-30T02:00:00.000Z', compacted: false, note: 'busy', summary: 'stale' } },
  })
  assert.equal(failed.some((node) => node.type === 'details' && hasClass(node, 'ct-compact-summary')), false)
  const plain = renderPage({ state: settingsState })
  assert.equal(plain.some((node) => node.type === 'details' && hasClass(node, 'ct-compact-summary')), false)
  assert.match(source, /\.ct-compact-summary\s*\{/)
})

test('each page renders only its own cards', () => {
  const cases = [
    ['levels', {}, ['levelsTitle']],
    ['rules', {}, ['rulesTitle', 'workspaceRulesTitle']],
    ['components', { components: componentsPayload([]) }, ['componentsTitle']],
    ['github', {}, ['ghAuthTitle']],
  ]
  for (const [section, overrides, headings] of cases) {
    const nodes = renderSection(section, overrides)
    assert.deepEqual(nodes.filter((node) => node.type === 'h3').map((node) => textOf(node)), headings, section + ' page')
    assert.equal(nodes.some((node) => node.type === 'select'), false, 'no native select on ' + section)
    const items = nodes.filter((node) => String(node.props.className || '') === 'ct-nav-item')
    assert.equal(items.filter((node) => node.props['aria-current'] === 'page').length, 1, section + ' keeps one current row')
    assert.equal(items.find((node) => node.props['aria-current'] === 'page').props['data-section'], section)
  }
  // One input (the download directory), on the components page only.
  assert.equal(renderSection('components', { components: componentsPayload([]) })
    .filter((node) => node.type === 'input').length, 1)
  assert.equal(renderSection('rules').filter((node) => node.type === 'input').length, 0)
})

/** One backing-up snapshot payload for the backup page. */
function backupState(overrides) {
  return {
    path: '',
    root: 'D:/backups',
    defaultPath: 'C:/Users/x/Documents/dsh-harness-backups',
    keep: 7,
    auto: { enabled: true, intervalHours: 24 },
    nextRunAt: '2026-11-30T02:00:00.000Z',
    turns: {
      enabled: true,
      keep: 50,
      lastAt: '2026-11-29T03:00:00.000Z',
      lastReport: { ok: true, at: '2026-11-29T03:00:00.000Z', turn: 4, file: 'D:/backups/turns/ws/s1/turn.jsonl.zstd', bytes: 10, live: false, pruned: 0, heatmap: { ok: true, files: 2, bytes: 20, error: '' }, error: '' },
    },
    lastRunAt: '2026-11-29T02:00:00.000Z',
    running: false,
    lastReport: {
      ok: true,
      ranAt: '2026-11-29T02:00:00.000Z',
      files: 5,
      bytes: 2048,
      removed: ['backup-20260101-000000'],
      errors: [],
      error: '',
    },
    openable: true,
    limits: { minKeep: 1, maxKeep: 30, minAutoHours: 1, maxAutoHours: 168, minTurnKeep: 1, maxTurnKeep: 200 },
    ...(overrides || {}),
  }
}

function backupPayload(backup) {
  return {
    ok: true,
    backup,
    snapshots: [{
      name: 'backup-20261129-100000',
      createdAt: '2026-11-29T02:00:00.000Z',
      files: 5,
      bytes: 2048,
      live: 1,
      errors: 0,
      pluginVersion: '3.1.0',
    }],
  }
}

/** Render the backup page with one state per `useState` in call order. */
function renderBackupPage(states) {
  const { module } = loadClient()
  const plugin = module.factory(() => fakeReact(states))
  return collect(plugin.__test.backup.page({ t: (key) => key }))
}

/** Render the Key management page with one state per `useState` in call order. */
function renderKeysPage(states) {
  const { module } = loadClient()
  const plugin = module.factory(() => fakeReact(states))
  assert.equal(plugin.__test.keys.api, '/compression-tiers/api/keys')
  return collect(plugin.__test.keys.page({ t: (key) => key }))
}

test('the Key management page shows masked entries and native actions without secrets', () => {
  const payload = {
    ok: true,
    backend: 'windows-dpapi',
    available: true,
    file: 'C:/dsh/compression-tiers/keys/keys.json',
    defaultAlias: 'one',
    entries: [
      { alias: 'one', baseUrl: 'https://api.example.test/v1', model: 'gpt-image-1', masked: '••••1234', isDefault: true },
      { alias: 'two', baseUrl: 'https://images.example.test/v1', model: 'image-x', masked: '••••5678', isDefault: false },
    ],
  }
  const nodes = renderKeysPage([payload, '', 'https://api.openai.com/v1', 'gpt-image-1', '', 'one', '', false])
  assert.ok(nodes.some((node) => node.type === 'h3' && deepText(node) === 'keysTitle'))
  assert.ok(nodes.some((node) => node.props['data-key-alias'] === 'one'))
  assert.ok(nodes.some((node) => node.props['data-key-alias'] === 'two'))
  const text = deepText({ props: { children: nodes } })
  assert.match(text, /keysStatus/)
  assert.match(text, /keysFile/)
  assert.match(text, /••••1234/)
  assert.match(text, /••••5678/)
  assert.equal(text.includes('cipher'), false)
  assert.equal(text.includes('sk-'), false)
  const actions = nodes.filter((node) => node.type === 'button' && node.props['data-action']).map((node) => node.props['data-action'])
  assert.deepEqual(actions, [
    'keyEdit:one', 'keyDefault:one', 'keyRemove:one',
    'keyEdit:two', 'keyDefault:two', 'keyRemove:two',
    'keysSave', 'keysNew',
  ])
  assert.equal(buttonOf(nodes, 'keyDefault:one').props.disabled, true)
  assert.equal(buttonOf(nodes, 'keyDefault:two').props.disabled, false)
  assert.equal(buttonOf(nodes, 'keysSave').props.disabled, false)
  const inputs = nodes.filter((node) => node.type === 'input')
  assert.equal(inputs.length, 4)
  assert.equal(inputs.filter((node) => node.props.type === 'password').length, 1)
  assert.equal(inputs.find((node) => node.props.type === 'password').props.value, '')
  assert.equal(inputs.find((node) => node.props.type === 'password').props.placeholder, 'keysEditApiKeyPlaceholder')
  assert.equal(text.includes('intro'), false)
})

test('the Key management page keeps actions visible when loading or when DPAPI is unavailable', () => {
  const loading = renderKeysPage([null, '', '', '', '', '', '', false])
  assert.ok(loading.some((node) => node.type === 'h3' && deepText(node) === 'keysTitle'))
  assert.match(deepText({ props: { children: loading } }), /loading/)
  assert.equal(buttonOf(loading, 'keysSave').props.disabled, true)
  assert.ok(buttonOf(loading, 'keysNew'))
  assert.equal(loading.filter((node) => node.type === 'input').length, 4)
  const unavailable = renderKeysPage([{
    ok: true,
    backend: 'windows-dpapi',
    available: false,
    file: 'C:/dsh/compression-tiers/keys/keys.json',
    defaultAlias: '',
    entries: [],
  }, '', '', '', '', '', '', false])
  assert.equal(buttonOf(unavailable, 'keysSave').props.disabled, true)
  assert.equal(buttonOf(unavailable, 'keysSave').props.title, 'keysUnavailable')
  assert.match(deepText({ props: { children: unavailable } }), /keysEmpty/)
  assert.match(deepText({ props: { children: unavailable } }), /keysUnavailable/)
})

test('the backup page shows values, paths and the last result, with every action visible', () => {
  const payload = backupPayload(backupState())
  const nodes = renderBackupPage([payload, true, true, '24', '', '7', '50', '', false])
  const buttons = nodes.filter((node) => node.type === 'button' && node.props['data-action'])
  // All six actions stay rendered; nothing disappears just because it is disabled.
  assert.deepEqual(buttons.map((node) => node.props['data-action']), [
    'backupAutoToggle', 'backupTurnsToggle', 'backupSave', 'backupRun', 'backupOpen', 'backupExport',
  ])
  // The import-ready export is explicit: it carries a title explaining that it
  // writes the DeepSeek export format and is not a restore path.
  assert.equal(buttonOf(nodes, 'backupExport').props.title, 'backupExportNote')
  // No draft change yet: saving is disabled and says so in the only way the
  // panel may explain itself (a title).
  assert.equal(buttonOf(nodes, 'backupSave').props.disabled, true)
  assert.equal(buttonOf(nodes, 'backupSave').props.title, 'backupClean')
  assert.equal(buttonOf(nodes, 'backupRun').props.disabled, false)
  assert.equal(buttonOf(nodes, 'backupOpen').props.disabled, false)
  const text = deepText({ props: { children: nodes } })
  assert.match(text, /backupTurnsOn/)
  assert.match(text, /backupAutoTitle/)
  assert.match(text, /backupAutoOn/)
  assert.match(text, /backupAutoNext/)
  assert.match(text, /backupTurnsTitle/)
  assert.match(text, /backupTurnsKeep/)
  assert.match(text, /backupTurnsLast/)
  assert.match(text, /D:\/backups/)
  assert.match(text, /backupPathDefault/)
  assert.match(text, /backupLast/)
  assert.match(text, /backupReport/)
  assert.match(text, /backupReportOk/)
  assert.match(text, /backupRemoved/)
  // The snapshot row carries the name, the live flag and its size.
  const row = nodes.find((node) => node.props['data-snapshot'] === 'backup-20261129-100000')
  assert.ok(row, 'the snapshot list renders one row per snapshot')
  assert.match(deepText(row), /backup-20261129-100000/)
  assert.match(deepText(row), /backupLive/)
  assert.match(deepText(row), /2 KB/)
  // Four inputs only: directory, snapshot keep, automatic interval and per-turn
  // keep; no teaching copy.
  assert.equal(nodes.filter((node) => node.type === 'input').length, 4)
  const input = nodes.find((node) => node.type === 'input' && node.props.placeholder === 'C:/Users/x/Documents/dsh-harness-backups')
  assert.ok(input, 'the empty draft uses the default directory as its placeholder')
  assert.equal(input.props.value, '')
  const numbers = nodes.filter((node) => node.type === 'input' && node.props.type === 'number')
  assert.deepEqual(numbers.map((node) => [node.props.min, node.props.max]), [['1', '30'], ['1', '168'], ['1', '200']])
  assert.equal(text.includes('intro'), false)

  // A changed draft enables saving; a running snapshot disables the run button
  // and the reason is the running state, not a missing label.
  const dirty = renderBackupPage([payload, true, true, '24', 'D:/other', '7', '50', '', false])
  assert.equal(buttonOf(dirty, 'backupSave').props.disabled, false)
  assert.equal(buttonOf(dirty, 'backupSave').props.title, '')
  const toggled = renderBackupPage([payload, false, true, '24', '', '7', '50', '', false])
  assert.equal(buttonOf(toggled, 'backupSave').props.disabled, false)
  assert.equal(buttonOf(toggled, 'backupTurnsToggle').props.children[0], 'backupTurnsEnable')
  // The automatic snapshot has its own switch and its interval is a draft too.
  const autoToggled = renderBackupPage([payload, true, false, '24', '', '7', '50', '', false])
  assert.equal(buttonOf(autoToggled, 'backupSave').props.disabled, false)
  assert.equal(buttonOf(autoToggled, 'backupAutoToggle').props.children[0], 'backupAutoEnable')
  // The status line paints the stored state; only the button follows the draft.
  assert.equal(deepText({ props: { children: autoToggled } }).includes('backupAutoDisable'), false)
  const autoHours = renderBackupPage([payload, true, true, '12', '', '7', '50', '', false])
  assert.equal(buttonOf(autoHours, 'backupSave').props.disabled, false)
  const running = renderBackupPage([backupPayload(backupState({ running: true })), true, true, '24', '', '7', '50', '', false])
  assert.equal(buttonOf(running, 'backupRun').props.disabled, true)
  assert.equal(buttonOf(running, 'backupRun').props.title, 'backupRunning')
  assert.match(deepText({ props: { children: running } }), /backupRunning/)

  // The folder button explains a platform that cannot open Explorer.
  const unsupported = renderBackupPage([backupPayload(backupState({ openable: false })), true, true, '24', '', '7', '50', '', false])
  assert.equal(buttonOf(unsupported, 'backupOpen').props.disabled, true)
  assert.equal(buttonOf(unsupported, 'backupOpen').props.title, 'backupOpenUnsupported')

  // Before the payload arrives the page still renders, with the load state, the
  // heading and the same buttons (nothing is conditionally hidden).
  const loading = renderBackupPage([null, true, true, '24', '', '7', '50', '', false])
  assert.ok(loading.some((node) => node.type === 'h3' && deepText(node) === 'backupTitle'))
  assert.match(deepText({ props: { children: loading } }), /loading/)
  assert.deepEqual(loading.filter((node) => node.type === 'button' && node.props['data-action'])
    .map((node) => node.props['data-action']), ['backupAutoToggle', 'backupTurnsToggle', 'backupSave', 'backupRun', 'backupOpen', 'backupExport'])
  assert.match(source, /navBackup: '备份'/)
  assert.match(source, /navBackup: 'Backups'/)
})

test('the backup page is wired into the shell as its own section', () => {
  const nodes = renderSection('backup', { backup: backupPayload(backupState()) })
  const content = nodes.find((node) => String(node.props.className || '') === 'ct-content')
  assert.ok(content, 'the shell renders a content box')
  assert.equal(content.props.key, 'backup')
  const page = nodes.find((node) => node && typeof node.type === 'function' && node.props && node.props.key === 'backup-page')
  assert.ok(page, 'the backup section renders the BackupPage component')
})

test('the backup page names what a SQLite session store leaves out and disables the export', () => {
  const nodes = renderBackupPage([backupPayload(backupState({ storage: 'sqlite' })), true, true, '24', '', '7', '50', '', false])
  const text = deepText({ props: { children: nodes } })
  assert.match(text, /backupSqliteNote/)
  // Every action stays rendered; only the importer-facing export is refused,
  // and its title says why.
  assert.equal(buttonOf(nodes, 'backupExport').props.disabled, true)
  assert.equal(buttonOf(nodes, 'backupExport').props.title, 'backupExportSqlite')
  assert.equal(buttonOf(nodes, 'backupRun').props.disabled, false)
  const jsonl = renderBackupPage([backupPayload(backupState({ storage: 'jsonl' })), true, true, '24', '', '7', '50', '', false])
  assert.equal(buttonOf(jsonl, 'backupExport').props.disabled, false)
  assert.equal(buttonOf(jsonl, 'backupExport').props.title, 'backupExportNote')
  assert.equal(deepText({ props: { children: jsonl } }).includes('backupSqliteNote'), false)
})

function trashPayload(overrides = {}) {
  return {
    ok: true,
    sessionsRoot: 'C:/Users/x/.dsh/sessions',
    trashRoot: 'C:/Users/x/.dsh/compression-tiers/session-trash',
    pending: [{ id: 'b1', projectDir: '--D-work--', title: 'Binned session', origin: '', parentSession: '' }],
    orphans: [
      { id: 'o1', kind: 'fork', title: '', createdAt: 1 },
      { id: 'o2', kind: 'subagent', title: 'Orphan agent', createdAt: 2 },
    ],
    lastPurged: [],
    ...overrides,
  }
}

/** Render the trash page with one state per `useState` in call order. */
function renderTrashPage(states) {
  const { module } = loadClient()
  const plugin = module.factory(() => fakeReact(states))
  return collect(plugin.__test.trash.page({ t: (key) => key }))
}

test('the trash page lists the bin and the orphan sweep, with every action visible', () => {
  const payload = trashPayload()
  const plan = {
    sessionId: 'o1',
    sessionsRoot: 'C:/Users/x/.dsh/sessions',
    includeSubagents: false,
    targets: [{ id: 'o1', live: true }, { id: 's2', live: false }],
    subagentCount: 1,
    forkCount: 0,
  }
  const nodes = renderTrashPage([payload, '', false, plan, false, '', false])
  const actions = nodes.filter((node) => node.type === 'button' && node.props['data-action']).map((node) => node.props['data-action'])
  for (const action of ['trash-restore-b1', 'trash-purge-b1', 'trash-orphan-o1', 'trash-orphan-o2', 'trash-empty', 'trash-refresh']) {
    assert.ok(actions.includes(action), `missing action ${action}`)
  }
  assert.ok(actions.includes('trash-confirm-o1'), 'the confirmation has a confirm button')
  assert.ok(actions.includes('trash-cancel-o1'), 'the confirmation has a cancel button')
  // The delete action reads as destructive: the danger modifier only recolours
  // the label, the button itself keeps the shared standard.
  for (const action of ['trash-orphan-o1', 'trash-confirm-o1']) {
    assert.match(String(buttonOf(nodes, action).props.className), /(^|\s)ct-btn--danger(\s|$)/, `${action} is marked destructive`)
  }
  assert.ok(nodes.some((node) => node.props['data-trash'] === true))
  assert.ok(nodes.find((node) => node.props['data-trash-binned'] === 'b1'), 'the binned row renders')
  assert.ok(nodes.find((node) => node.props['data-trash-orphan'] === 'o1'), 'the orphan row renders')
  const text = deepText({ props: { children: nodes } })
  assert.match(text, /Binned session/)
  assert.match(text, /trashSubagents/)
  assert.match(text, /trashForks/)
  assert.match(text, /trashIncludeSubagents/)
  assert.match(text, /trashPlanned/)
  assert.match(text, /trashDirs/)
  assert.match(text, /session-trash/)
  assert.match(text, /trashSessionsRoot/)
  assert.ok(nodes.find((node) => node.type === 'input' && node.props.type === 'checkbox'), 'the subagent bundle is a checkbox')
  assert.equal(text.includes('intro'), false)

  // Busy disables every row action instead of hiding it.
  const busy = renderTrashPage([payload, '', true, null, false, '', false])
  assert.equal(buttonOf(busy, 'trash-restore-b1').props.disabled, true)
  assert.equal(buttonOf(busy, 'trash-purge-b1').props.disabled, true)
  assert.equal(buttonOf(busy, 'trash-empty').props.disabled, true)

  // An empty bin disables "empty" with the reason in its title.
  const empty = renderTrashPage([trashPayload({ pending: [], orphans: [] }), '', false, null, false, '', false])
  assert.equal(buttonOf(empty, 'trash-empty').props.disabled, true)
  assert.equal(buttonOf(empty, 'trash-empty').props.title, 'trashEmpty')
  assert.match(deepText({ props: { children: empty } }), /trashEmpty/)
  assert.match(deepText({ props: { children: empty } }), /trashNoOrphans/)

  // Before the payload arrives the heading and the buttons are still there.
  const loading = renderTrashPage([null, '', false, null, false, '', false])
  assert.ok(loading.some((node) => node.type === 'h3' && deepText(node) === 'trashTitle'))
  assert.match(deepText({ props: { children: loading } }), /loading/)
  assert.match(source, /trashEntry: '回收站'/)
  assert.match(source, /trashEntry: 'Recycle bin'/)
})

test('the bin never lists a session that is still alive in DSH', () => {
  // A live catalog in the payload (an older server, a hand-made request) is not
  // a bin row: the bin draws what it holds and nothing else, and the strings
  // that used to label that catalog are gone from both dictionaries.
  const nodes = renderTrashPage([trashPayload({
    sessions: [{ id: 's1', title: 'First session', cwd: 'D:/work', live: true, subagentCount: 2, forkCount: 1 }],
  }), '', false, null, false, '', false])
  assert.equal(nodes.some((node) => node.props['data-trash-session'] !== undefined), false, 'no live session row')
  assert.equal(nodes.some((node) => node.props['data-trash-sessions'] !== undefined), false, 'no live session list')
  const text = deepText({ props: { children: nodes } })
  assert.equal(text.includes('First session'), false, 'a live session title never reaches the bin')
  assert.equal(text.includes('D:/work'), false)
  // The session-root label contains the old word, so match the key itself.
  assert.equal(/trashSessions(?!Root)/.test(text), false)
  assert.equal(text.includes('trashNoSessions'), false)
  assert.equal(text.includes('trashLive'), false)
  assert.equal(/trashSessions:|trashNoSessions:/.test(source), false, 'the labels are deleted, not re-added')
})

test('the trash page refuses moves on a SQLite store but still lets the bin empty', () => {
  const nodes = renderTrashPage([trashPayload({ storage: 'sqlite' }), '', false, null, false, '', false])
  const text = deepText({ props: { children: nodes } })
  assert.match(text, /trashSqliteNote/)
  // Every action still renders; only the directory-based ones are disabled and
  // carry the reason in their title.
  assert.equal(buttonOf(nodes, 'trash-orphan-o1').props.disabled, true)
  assert.equal(buttonOf(nodes, 'trash-orphan-o1').props.title, 'trashSqliteNote')
  assert.equal(buttonOf(nodes, 'trash-restore-b1').props.disabled, true)
  assert.equal(buttonOf(nodes, 'trash-restore-b1').props.title, 'trashSqliteNote')
  assert.equal(buttonOf(nodes, 'trash-empty').props.disabled, false)
  const jsonl = renderTrashPage([trashPayload({ storage: 'jsonl' }), '', false, null, false, '', false])
  assert.equal(buttonOf(jsonl, 'trash-orphan-o1').props.disabled, false)
  assert.equal(deepText({ props: { children: jsonl } }).includes('trashSqliteNote'), false)
})

test('the recycle bin is a session action, not a settings page', () => {
  const { module } = loadClient()
  const plugin = module.factory(() => fakeReact([]))
  // One row in the session "…" menu, one sidebar footer entry, two overlays.
  // Deletion is a session action; the settings panel keeps plugin settings only.
  assert.match(source, /name: 'sidebar\.workspaces\.session\.menu\.item'/)
  assert.match(source, /name: 'sidebar\.footer\.action'/)
  assert.match(source, /name: 'shell\.overlay'/)
  assert.match(source, /id: 'compression-tiers\.trash\.menu'/)
  assert.match(source, /id: 'compression-tiers\.trash\.bin'/)
  assert.match(source, /id: 'compression-tiers\.trash\.panel'/)
  assert.match(source, /id: 'compression-tiers\.trash\.dialog'/)
  // The settings rail no longer carries a trash page.
  assert.equal(/navTrash/.test(source), false)

  const menu = collect(plugin.__test.trash.menu({
    t: (key) => key,
    sessionId: 's1',
    displayTitle: 'T',
    useMenuOpenState: () => [true, () => {}],
    requestPurge: () => {},
  }))
  const items = menu.filter((node) => node.type === 'button' && node.props.role === 'menuitem')
  assert.equal(items.length, 1, 'the session menu gets exactly one purge row')
  assert.equal(deepText(items[0]), 'trashMove')
  // The purge row carries the danger class, so the menu paints it in the error
  // colour while keeping the shared menu-row metrics.
  assert.match(String(items[0].props.className), /ct-trash-menu-item--danger/)

  const action = collect(plugin.__test.trash.action({ t: (key) => key }))
  const entry = action.find((node) => node.type === 'button' && node.props.className === 'ct-bin-entry')
  assert.ok(entry, 'the sidebar footer gets a bin entry')
  assert.equal(entry.props['aria-label'], 'trashEntryAria')
  // The bin label is red through the entry's own colour (icon inherits it); the
  // class list stays exactly the standard one.
  assert.match(source, /\.ct-bin-entry \{[^}]*color: var\(--dsw-alias-state-error-primary\)/s)
  assert.equal(plugin.__test.trash.state.open, false)
})

test('a plugin dialog hides the blank-session usage board instead of stacking over it', () => {
  const calls = []
  const body = {
    setAttribute(name, value) { calls.push(['set', name, value]) },
    removeAttribute(name) { calls.push(['remove', name]) },
  }
  const { module } = loadClient({ document: { body } })
  const plugin = module.factory(() => fakeReact([]))
  const trash = plugin.__test.trash
  // The bin panel owns the screen: the board (a body-level fixed layer) stands
  // down, or it is painted over the dialog mounted in the host's overlay root.
  trash.set({ open: true })
  assert.deepEqual(calls, [['set', 'data-ct-modal', 'on']])
  calls.length = 0
  trash.set({ open: false })
  assert.deepEqual(calls, [['remove', 'data-ct-modal']])
  calls.length = 0
  // The move confirmation is a modal too.
  trash.set({ request: { sessionId: 's1', displayTitle: 'T' } })
  assert.deepEqual(calls, [['set', 'data-ct-modal', 'on']])
  calls.length = 0
  trash.set({ request: null })
  assert.deepEqual(calls, [['remove', 'data-ct-modal']])
  // The rule is CSS `visibility`, not a z-index fight with the host overlay.
  assert.match(source, /body\[data-ct-modal='on'\] \.ct-heat-layer \{\s*visibility: hidden;/)
})

test('every row carries the one folder it can open, and says why it cannot', () => {
  const nodes = renderSection('components', {
    components: componentsPayload([
      componentRow('gh', 'installed', { folder: 'C:/dsh/compression-tiers/gh' }),
      componentRow('git', 'missing'),
    ]),
    models: {
      ok: true,
      models: [{ id: 'flux2-klein-4b', name: 'FLUX.2 [klein] 4B', state: 'partial', installed: false, running: false, dir: 'C:/dsh/compression-tiers/models/flux2-klein-4b', folder: 'C:/dsh/compression-tiers/models/flux2-klein-4b', bytes: 0, total: 100, percent: 0, files: 0, fileCount: 18, error: null }],
      running: false,
    },
  })
  const installed = buttonOf(nodes, 'open:gh')
  assert.equal(installed.props.disabled, false)
  assert.equal(installed.props.title, '')
  // No folder yet: the button stays rendered, disabled, with the reason.
  const missing = buttonOf(nodes, 'open:git')
  assert.equal(missing.props.disabled, true)
  assert.equal(missing.props.title, 'openFolderNone')
  // The model row uses the same rule with its own action id.
  assert.equal(buttonOf(nodes, 'modelOpen:flux2-klein-4b').props.disabled, false)
  // The page never prints the folder it would open.
  assert.equal(nodes.some((node) => hasClass(node, 'ct-item-path')), false, 'no path line on the components page')
  assert.equal(nodes.some((node) => hasClass(node, 'ct-tool-path')), false, 'no per-binary path line')
  // A row without a payload is not allowed to open anything it cannot name.
  const empty = renderSection('components', {})
  assert.equal(buttonOf(empty, 'open:gh').props.disabled, true)
  assert.equal(buttonOf(empty, 'open:gh').props.title, 'openFolderNone')
})

test('the local model row keeps its buttons and reports bytes, progress and state', () => {
  const model = {
    id: 'flux2-klein-4b',
    name: 'FLUX.2 [klein] 4B',
    detail: '4-step distilled · guidance 1.0 · Apache-2.0',
    state: 'missing',
    installed: false,
    running: false,
    dir: 'C:/dsh/compression-tiers/models/flux2-klein-4b',
    folder: null,
    bytes: 0,
    total: 15980131745,
    percent: 0,
    files: 0,
    fileCount: 18,
    error: null,
  }
  const payload = { ok: true, path: 'C:/dsh/compression-tiers/models', models: [model], running: false }
  const nodes = renderSection('components', { models: payload })
  const row = nodes.find((node) => node.props['data-model'] === 'flux2-klein-4b')
  assert.ok(row, 'the model row renders under the component rows')
  const text = deepText(row)
  assert.match(text, /FLUX\.2 \[klein\] 4B/)
  assert.match(text, /15\.98 GB/)
  assert.match(text, /4-step distilled/)
  // Missing is downloadable; the probe button is always there.
  assert.equal(buttonOf(nodes, 'model:flux2-klein-4b').props.disabled, false)
  assert.ok(buttonOf(nodes, 'modelProbe:flux2-klein-4b'))
  // Nothing on disk means nothing to open: the button stays, disabled.
  assert.equal(buttonOf(nodes, 'modelOpen:flux2-klein-4b').props.disabled, true)
  assert.equal(buttonOf(nodes, 'modelOpen:flux2-klein-4b').props.title, 'openFolderNone')
  // Installed rows keep the disabled download button instead of dropping it,
  // and their folder becomes openable.
  const installed = renderSection('components', {
    models: { ...payload, models: [{ ...model, state: 'installed', installed: true, percent: 100, folder: model.dir }] },
  })
  assert.equal(buttonOf(installed, 'model:flux2-klein-4b').props.disabled, true)
  assert.equal(buttonOf(installed, 'modelOpen:flux2-klein-4b').props.disabled, false)
  // No payload yet: the row still renders, disabled, with the loading state.
  const loading = buttonOf(renderSection('components', {}), 'model:flux2-klein-4b')
  assert.ok(loading, 'the row waits for its status instead of vanishing')
  assert.equal(loading.props.disabled, true)
  // A running download shows the bar, the file being fetched and its live rate.
  const running = renderSection('components', {
    models: { ...payload, running: true, models: [{ ...model, running: true, state: 'partial', percent: 42, speed: 157286, file: 'transformer/diffusion_pytorch_model.safetensors' }] },
  })
  const runningRow = running.find((node) => node.props['data-model'] === 'flux2-klein-4b')
  assert.equal(String(runningRow.props.className), 'ct-item ct-model')
  assert.match(deepText(runningRow), /modelsFetching/)
  assert.match(deepText(runningRow), /157 KB\/s/)
  assert.ok(running.some((node) => String(node.props.className) === 'ct-progress'))
})

test('the 8 GB DeepSeek GGUF is its own row with a single pinned file', () => {
  const dir = 'C:/dsh/compression-tiers/models/deepseek-v4-pro-qwen3.5-9b-heretic-gguf'
  const model = {
    id: 'deepseek-v4-pro-qwen3.5-9b-heretic-gguf',
    name: 'DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic',
    detail: 'GGUF Q4_K_M · 8 GB VRAM · Apache-2.0',
    state: 'missing',
    installed: false,
    running: false,
    dir: dir,
    folder: null,
    bytes: 0,
    total: 5780092768,
    percent: 0,
    files: 0,
    fileCount: 1,
    error: null,
  }
  const nodes = renderSection('components', {
    models: { ok: true, path: 'C:/dsh/compression-tiers/models', models: [model], running: false },
  })
  const row = nodes.find((node) => node.props['data-model'] === 'deepseek-v4-pro-qwen3.5-9b-heretic-gguf')
  assert.ok(row, 'the GGUF row renders next to FLUX')
  const text = deepText(row)
  assert.match(text, /DeepSeek-V4-Pro-Qwen3\.5-9B-UNCENSORED-heretic/)
  assert.match(text, /5\.78 GB/)
  assert.match(text, /Q4_K_M/)
  assert.equal(buttonOf(nodes, 'model:deepseek-v4-pro-qwen3.5-9b-heretic-gguf').props.disabled, false)
  assert.ok(buttonOf(nodes, 'modelProbe:deepseek-v4-pro-qwen3.5-9b-heretic-gguf'))
  assert.equal(buttonOf(nodes, 'modelOpen:deepseek-v4-pro-qwen3.5-9b-heretic-gguf').props.disabled, true)
})

test('the local runtime block keeps start, stop and registration visible with their reasons', () => {
  const local = {
    key: 'deepseek',
    provider: 'local-llama',
    modelId: 'deepseek-v4-pro-qwen3.5-9b-heretic',
    endpoint: 'http://127.0.0.1:11435/v1',
    binary: 'C:/llama-server.exe',
    modelReady: true,
    contextWindow: 32768,
    state: 'stopped',
    running: false,
    ready: false,
    error: '',
    log: '',
    supported: true,
    registered: false,
    models: [],
  }
  const view = (patch = {}) => ({
    models: { ok: true, models: [], running: false, local: { models: [{ ...local, ...patch }] } },
  })
  const nodes = renderSection('components', view())
  // Both controls stay on the page; the stored state only decides which one is
  // available, and the unavailable one carries the reason.
  assert.equal(buttonOf(nodes, 'localRegister:deepseek').props.disabled, false)
  assert.equal(buttonOf(nodes, 'localUnregister:deepseek').props.disabled, true)
  assert.equal(buttonOf(nodes, 'localUnregister:deepseek').props.title, 'localModelUnregistered')
  assert.equal(deepText(nodes.find((node) => node.props['data-local-registration'] === true)), 'localModelUnregistered')

  const registered = renderSection('components', view({ registered: true, models: ['deepseek-v4-pro-qwen3.5-9b-heretic'] }))
  assert.equal(buttonOf(registered, 'localRegister:deepseek').props.disabled, true)
  assert.equal(buttonOf(registered, 'localRegister:deepseek').props.title, 'localModelRegistered')
  assert.equal(buttonOf(registered, 'localUnregister:deepseek').props.disabled, false)
  assert.match(deepText(registered.find((node) => node.props['data-local-registration'] === true)), /localModelRegistered/)
  assert.match(deepText(registered.find((node) => node.props['data-local-registration'] === true)), /deepseek-v4-pro-qwen3\.5-9b-heretic/)
  // The chat probe needs a served route; its reply and its failure are values
  // on the same card, not prose.
  assert.equal(buttonOf(registered, 'localChat:deepseek').props.disabled, false)
  assert.equal(buttonOf(nodes, 'localChat:deepseek').props.disabled, true)
  assert.equal(buttonOf(nodes, 'localChat:deepseek').props.title, 'localModelUnregistered')

  const chatted = renderSection('components', view({ registered: true, chat: { ok: true, ms: 1234, text: 'pong', error: '' } }))
  assert.equal(deepText(chatted.find((node) => node.props['data-local-chat'] === true)), 'pong')

  const chatFailed = renderSection('components', view({ registered: true, chat: { ok: false, ms: 5, text: '', error: 'connection refused' } }))
  assert.match(deepText(chatFailed.find((node) => node.props['data-local-chat-error'] === true)), /connection refused/)

  // A deployment with no settings service can never store the route.
  const unsupported = renderSection('components', view({ supported: false }))
  assert.equal(buttonOf(unsupported, 'localRegister:deepseek').props.disabled, true)
  assert.equal(buttonOf(unsupported, 'localRegister:deepseek').props.title, 'localModelNoSettings')

  // A failed registration is a visible error line, not a silent no-op.
  const failed = renderSection('components', view({ registrationError: 'the settings entry refused the profile' }))
  assert.match(deepText(failed.find((node) => node.props['data-local-model'] === 'deepseek')), /the settings entry refused the profile/)

  // Two specs render two independent blocks, each with its own handles.
  const both = renderSection('components', {
    models: {
      ok: true,
      models: [],
      running: false,
      local: {
        models: [
          { ...local, name: 'DeepSeek local' },
          { ...local, key: 'qwen4', provider: 'local-qwen4', modelId: 'qwen4-35b-a3b-uncensored', endpoint: 'http://127.0.0.1:11436/v1', name: 'Qwen4 local' },
        ],
      },
    },
  })
  assert.ok(both.some((node) => node.props['data-local-model'] === 'deepseek'))
  assert.ok(both.some((node) => node.props['data-local-model'] === 'qwen4'))
  assert.ok(buttonOf(both, 'localStart:qwen4'))
})

test('the local runtime block keeps start and stop visible with their reasons', () => {
  const local = {
    key: 'deepseek',
    provider: 'local-llama',
    modelId: 'deepseek-v4-pro-qwen3.5-9b-heretic',
    endpoint: 'http://127.0.0.1:11435/v1',
    binary: 'C:/llama-server.exe',
    modelReady: true,
    contextWindow: 32768,
    state: 'stopped',
    running: false,
    ready: false,
    error: '',
    log: '',
  }
  const view = (patch = {}) => ({
    models: { ok: true, models: [], running: false, local: { models: [{ ...local, ...patch }] } },
  })
  const nodes = renderSection('components', view())
  assert.ok(nodes.some((node) => node.props['data-local-model'] === 'deepseek'), 'the runtime block renders')
  const text = deepText(nodes.find((node) => node.props['data-local-model'] === 'deepseek'))
  assert.match(text, /local-llama/)
  assert.match(text, /localModelContextsep32768/)
  assert.equal(buttonOf(nodes, 'localStart:deepseek').props.disabled, false)
  assert.equal(buttonOf(nodes, 'localStop:deepseek').props.disabled, true)
  assert.ok(buttonOf(nodes, 'localProbe:deepseek'))

  const running = renderSection('components', view({ state: 'running', running: true, ready: true }))
  assert.equal(buttonOf(running, 'localStart:deepseek').props.disabled, true)
  assert.equal(buttonOf(running, 'localStop:deepseek').props.disabled, false)

  const missing = renderSection('components', view({ binary: null, modelReady: false }))
  assert.equal(buttonOf(missing, 'localStart:deepseek').props.disabled, true)
  assert.equal(buttonOf(missing, 'localStart:deepseek').props.title, 'localModelNoBinary')
  assert.equal(buttonOf(missing, 'localStop:deepseek').props.disabled, true)
})

test('the components page is titled 模型和组件 in both languages', () => {
  assert.match(source, /navComponents: '模型和组件'/)
  assert.match(source, /componentsTitle: '模型和组件'/)
  assert.match(source, /navComponents: 'Models & components'/)
  assert.match(source, /componentsTitle: 'Models & components'/)
})

test('the appearance page is gone: no rail entry and no palette controls', () => {
  // An old bookmark to the page falls back to the first page instead of a blank.
  const nodes = renderSection('appearance')
  const items = nodes.filter((node) => hasClass(node, 'ct-nav-item'))
  assert.deepEqual(items.map((node) => node.props['data-section']), ['levels', 'memory', 'rules', 'components', 'github', 'keys', 'backup'])
  assert.equal(nodes.some((node) => node.props.role === 'radio' && hasClass(node, 'ct-swatch')), false)
  assert.equal(nodes.some((node) => node.props.role === 'radio' && hasClass(node, 'ct-segment')), false)
  assert.equal(buttonOf(nodes, 'appearanceArt'), null, 'the art switch went with the page')
  const text = deepText({ props: { children: nodes } })
  for (const banned of ['appearanceTitle', 'paletteLabel', 'paletteHost', 'paletteObsidian', 'paletteCrystal', 'motionLabel', 'artLabel']) {
    assert.equal(text.includes(banned), false, banned + ' must not return')
  }
})

test('the body carries one auto skin and the art layer is always on', () => {
  const { module, styles, sandbox } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(sectionContext([]))
  const skin = plugin.__test
  const attrs = {}
  sandbox.document.body = {
    setAttribute(name, value) { attrs[name] = String(value) },
  }

  const applied = skin.applyOptics()
  assert.equal(JSON.stringify(applied), '{"palette":"auto","art":true}')
  assert.equal(attrs['data-ct-palette'], 'auto')
  assert.equal(attrs['data-ct-art'], 'on')
  assert.equal(attrs['data-ct-motion'], 'full')

  // There is no switch any more: a second call keeps exactly those markers.
  skin.applyOptics()
  assert.deepEqual(attrs, {
    'data-ct-palette': 'auto',
    'data-ct-art': 'on',
    'data-ct-motion': 'full',
  })

  // The stylesheet only reacts to those markers, and it addresses host surfaces
  // through DSH's own semantic attributes rather than hashed class names.
  const css = String(styles[0].textContent)
  assert.match(css, /body\[data-ct-art='on'\] \[data-conversation-region='chat'\] \[data-message-bubble\] \{/)
  assert.match(css, /body\[data-ct-art='on'\]\[data-ds-dark-theme\] \[data-message-bubble\] \{/)
  assert.match(css, /body\[data-ct-art='on'\] \[data-conversation-region='chat'\] hr \{/)
  assert.match(css, /body\[data-ct-art='on'\] \[data-conversation-scroll\]::-webkit-scrollbar \{/)
  assert.match(css, /body\[data-ct-art='on'\]\[data-ds-dark-theme\] \[data-composer-card\] \{/)
  // Never a hashed-class hook: every art rule is attribute-scoped.
  assert.doesNotMatch(css, /\[data-ct-art='on'\] \.[a-z]+_[A-Za-z0-9]{4,}/)
})

test('the conversation backdrop belongs to the host, with no glow layer', () => {
  const { module, styles } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(sectionContext([]))
  const css = String(styles[0].textContent)
  // 3.15.0 removed the bottom-lit gradient: the chat region has no bare art
  // rule left, and the composer seat no longer repeats it on ::before.
  assert.equal(/body\[data-ct-art='on'\] \[data-conversation-region='chat'\] \{[^}]*\}/.test(css), false, 'no rule paints the chat backdrop')
  assert.equal(/\[data-conversation-region='composer'\]::before/.test(css), false, 'the seat copy is gone')
  assert.equal(/--ct-glow-height/.test(css), false, 'the measured glow height is gone')
  assert.equal(plugin.__test.glow, undefined, 'no glow measurement seam is exposed')
  // The composer belongs to the host: the card keeps the host fill and its own
  // sheen/shadow; the seat's mask and background are untouched.
  assert.equal(/\[data-composer-seat\]/.test(css), false, 'the seat is addressed by its region, not by the seat attribute')
  const cardRules = css.match(/[^}]*\[data-composer-card\][^{]*\{[^}]*\}/g) || []
  assert.ok(cardRules.length > 0, 'the card still gets the art sheen')
  for (const rule of cardRules) {
    assert.equal(/background-color/.test(rule), false, 'the card keeps the host fill')
    assert.equal(/!important/.test(rule), false, 'the composer needs no override')
  }
  // The host's mask is never replaced: no plain composer rule touches its
  // background.
  assert.equal(/\[data-conversation-region='composer'\] \{[^}]*background-image/.test(css), false)
  // The host's own context meter is hidden while the art layer is on, because
  // the vial carries the same reading.
  assert.match(
    css,
    /body\[data-ct-art='on'\] \[data-composer-dock\] button\[aria-haspopup='dialog'\] \{\n  display: none !important;\n\}/,
  )
  // The horizon renderer is gone: no canvas host, no fallback blobs, no
  // keyframes, and no controller left exposed for anyone to restart.
  assert.equal(/ct-aura/.test(css), false, 'the aura layer is gone')
  assert.equal(plugin.__test.aura, undefined, 'no aura controller is exposed')
})

test('the composer stats line moves into the vial', () => {
  const { module, styles } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(sectionContext([]))
  const css = String(styles[0].textContent)
  // Host-owned pills under the composer are hidden, and only while the art layer
  // is on (turning it off restores them).
  assert.match(css, /body\[data-ct-art='on'\] \[data-composer-stat\] \{\n  display: none/)
  assert.match(css, /\.ct-vial-usage \{/)
  // The readings come from the same projections the official pills read.
  const usage = plugin.__test.vialUsage
  assert.ok(usage, 'the reading helper is testable')
  const view = usage(
    { uncachedInputTokens: 1000, cacheReadTokens: 9000, cacheWriteTokens: 0, outputTokens: 2000 },
    { turns: 4, steps: 12, decodeMs: 4000, decodeTokens: 800 },
  )
  assert.equal(view.total, 12000)
  assert.equal(view.cacheHit, 90)
  assert.equal(view.speed, 200)
  assert.equal(view.turns, 4)
  // Missing projections degrade to nulls, never to zeros that read as "no usage".
  assert.equal(JSON.stringify(usage(null, null)), JSON.stringify({ total: null, cacheHit: null, speed: null, turns: null, steps: null }))
})

test('the computer lane is frozen: no rail entry and no page content', () => {
  const { module } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  assert.equal(plugin.__test.freeze.computerControl, true)
  // Spread into a host-realm array: the client runs inside a vm context.
  assert.deepEqual([...plugin.__test.freeze.sections], ['levels', 'memory', 'rules', 'components', 'github', 'keys', 'backup'])
  // The page component stays in the bundle, so thawing is one constant.
  assert.equal(typeof plugin.__test.control.page, 'function')
})

test('a four-page rail keeps every page in the navigation', () => {
  const nodes = renderSection('components')
  const items = nodes.filter((node) => hasClass(node, 'ct-nav-item'))
  assert.deepEqual(items.map((node) => node.props['data-section']), ['levels', 'memory', 'rules', 'components', 'github', 'keys', 'backup'])
  const current = items.filter((node) => node.props['aria-current'] === 'page')
  assert.equal(current.length, 1)
  assert.equal(current[0].props['data-section'], 'components')
})

/** A grid shaped like the one our usage route returns, for the blank-Session card. */
const heatPayload = {
  ok: true,
  weeks: 26,
  range: 'all',
  firstDay: '2026-06-01',
  lastDay: '2026-11-29',
  totalTokens: 5_120_000_000,
  maxDayTokens: 1_500_000_000,
  activeDays: 24,
  sessions: 95,
  streak: 6,
  peakDay: '2026-11-20',
  models: [
    { id: 'deepseek-account/deepseek-flash', provider: 'deepseek-account', model: 'deepseek-flash', tokens: 3_400_000_000, sessions: 60, share: 0.664 },
    { id: 'deepseek-account/deepseek-pro', provider: 'deepseek-account', model: 'deepseek-pro', tokens: 1_200_000_000, sessions: 25, share: 0.234 },
    { id: 'local/qwen', provider: 'local', model: 'qwen', tokens: 520_000_000, sessions: 10, share: 0.102 },
  ],
  columns: Array.from({ length: 26 }, (unusedWeek, week) => ({
    start: '2026-06-' + String(week).padStart(2, '0'),
    days: Array.from({ length: 7 }, (unusedDay, day) => ({
      date: '2026-06-' + String(week).padStart(2, '0') + '-' + day,
      tokens: 1_000_000 * (week + 1),
      sessions: 1,
      level: day === 0 ? 0 : Math.min(5, day),
      future: week === 25 && day > 3,
      active: !(week === 25 && day > 3),
    })),
  })),
}

/** Render the heatmap element the dock mounts for a blank Session. */
function renderHeat(options) {
  const config = Object.assign({}, options || {})
  // The card costs two hooks (range, grid) and the vial is not rendered in the
  // blank branch, so those two slots hold its state instead of the vial's.
  config.vialStates = ['all', config.heat || null]
  const { dockNodes } = renderVial(config)
  const heat = dockNodes.find((node) => typeof node.type === 'function'
    && node.props && 'heat' in node.props)
  assert.ok(heat, 'the dock mounts the heatmap element')
  return collect(heat.type(heat.props))
}

function renderVial(options) {
  const config = options || {}
  const settings = config.settings || settingsState
  const pressure = config.pressure || null
  const breakdown = config.breakdown || null
  const useProjection = function (key) {
    if (key === 'contextPressure') return pressure || undefined
    if (key === 'contextBreakdown') return breakdown || undefined
    return undefined
  }
  const dockStates = [
    config.repos || [],
    config.bound || '',
    config.note || '',
    false,
    false,
    0,
    settings,
    config.heat || null,
  ]
  const vialStates = config.vialStates || [true, false]
  const react = fakeReact(dockStates.concat(vialStates), config.refs || [null, null, null, true, null, null, null, null, null, null, { up: true, left: 100, width: 392, bottom: 400, maxHeight: 360 }, null, null])
  const { module } = loadClient()
  const registrations = []
  module.factory((specifier) => (specifier === 'react-dom' ? { createPortal: (node) => node } : react)).apply(sectionContext(registrations))
  const dock = registrations.find((item) => item.options.name === 'conversation.input.dock')
  const dockNodes = collect(dock.component({
    sessionId: config.sessionId || 'session-vial',
    session: config.session,
    t: (key) => key,
    useProjection: useProjection,
  }))
  const vial = dockNodes.find((node) => typeof node.type === 'function'
    && node.props && 'meter' in node.props && 'breakdown' in node.props)
  // A blank Session with a cached board renders the portalled card instead of
  // the row, so the vial element is only there once a reading exists.
  if (pressure) assert.ok(vial, 'the dock mounts the context vial')
  return {
    nodes: vial ? collect(vial.type(vial.props)) : [],
    dockNodes,
    element: vial || null,
  }
}

test('the dock renders the vial and the repository pill in one right-aligned row', () => {
  const { dockNodes, element } = renderVial({ vialStates: [false, false] })
  const dock = dockNodes.find((node) => hasClass(node, 'ct-repo-dock'))
  assert.ok(dock, 'the dock row renders')
  assert.match(String(dock.props.className), /ct-skin/)
  assert.equal(dock.props['data-palette'], 'auto')
  assert.equal(dock.props['data-motion'], 'full')
  // 2.5.0 removed the companions: nothing is mounted to their left any more.
  assert.equal(dockNodes.some((node) => hasClass(node, 'ct-dock-mascots')), false)
  assert.equal(dockNodes.some((node) => hasClass(node, 'ct-mascot-stage')), false)
  const tools = dockNodes.find((node) => hasClass(node, 'ct-dock-tools'))
  assert.ok(tools, 'the tools row stays')
  // The vial is a real dialog trigger, not decoration.
  assert.ok(element, 'the dock passes a meter to the vial')
  assert.ok(dockNodes.some((node) => hasClass(node, 'ct-repo-pill')), 'the repository pill is still there')
})

test('a pre-2.5 settings payload still carrying the companions flag renders the dock', () => {
  // The field is gone from the schema, but an old settings.json may name it; it
  // must be ignored, not fail the read or resurrect the stage.
  const legacy = { ...settingsState, appearance: { palette: 'crystal', motion: 'subtle', mascots: false } }
  const { dockNodes } = renderVial({ settings: legacy, vialStates: [false, false] })
  assert.equal(dockNodes.some((node) => hasClass(node, 'ct-dock-mascots')), false)
  const dock = dockNodes.find((node) => hasClass(node, 'ct-repo-dock'))
  // A 2.8.1 payload may still carry the old appearance object; the dock follows
  // the one auto skin regardless.
  assert.equal(dock.props['data-palette'], 'auto')
  assert.equal(dock.props['data-motion'], 'full')
  assert.ok(dockNodes.some((node) => hasClass(node, 'ct-repo-pill')))
})

test('the vial trigger reads the live pressure and opens a dialog', () => {
  const pressure = { projectedTokens: 260000, contextWindow: 512000 }
  const breakdown = { systemTokens: 40000, toolsTokens: 60000, messageTokens: 160000 }
  const closed = renderVial({ pressure, breakdown, vialStates: [false, false] }).nodes
  const trigger = closed.find((node) => hasClass(node, 'ct-vial'))
  assert.ok(trigger, 'the closed vial renders its trigger')
  assert.equal(trigger.props['aria-haspopup'], 'dialog')
  assert.equal(trigger.props['aria-expanded'], 'false')
  assert.equal(deepText(trigger), '51%')
  assert.equal(trigger.props['data-critical'], 'false')
  const open = renderVial({ pressure, breakdown, vialStates: [true, false] }).nodes
  const dialog = open.find((node) => hasClass(node, 'ct-vial-popover'))
  assert.ok(dialog, 'the open vial renders a dialog')
  assert.equal(dialog.props.role, 'dialog')
  assert.equal(dialog.props['data-side'], 'up')
  assert.equal(dialog.props.style.bottom, '400px')
  assert.equal(dialog.props.style.width, '392px')
  const canvas = open.find((node) => node.type === 'canvas')
  assert.ok(canvas, 'the dialog mounts the physical vial canvas')
  assert.equal(canvas.props.className, 'ct-vial-canvas')
  const text = deepText({ props: { children: open } })
  assert.ok(text.includes('260K / 512K'), 'the dialog shows used and window')
  assert.ok(text.includes('vialThreshold'), 'the dialog names the compaction threshold')
  assert.ok(text.includes('vialRetain'), 'the dialog names the verbatim retain budget')
  assert.equal(open.filter((node) => hasClass(node, 'ct-vial-row')).length, 5)
  assert.equal(open.filter((node) => hasClass(node, 'ct-vial-legend-row')).length, 3)
})

test('a brand new Session renders no vial — the host paints no meter there either', () => {
  // 2.6.6: before the first turn the official `contextPressure` projection has
  // no value and the host paints no context meter of its own. A disabled "—"
  // capsule would then be the only token UI in a blank Session, so the vial is
  // not rendered at all; the dock row and the repository pill stay.
  const { nodes, dockNodes } = renderVial({ vialStates: [true, false] })
  assert.ok(dockNodes.some((node) => hasClass(node, 'ct-repo-pill')), 'the repository pill stays')
  assert.equal(nodes.some((node) => hasClass(node, 'ct-vial')), false)
  assert.equal(nodes.some((node) => hasClass(node, 'ct-vial-popover')), false)
})

test('the vial appears as soon as the official projection has a reading', () => {
  const pressure = { projectedTokens: 260000, contextWindow: 512000 }
  const { nodes } = renderVial({ pressure, vialStates: [false, false] })
  const trigger = nodes.find((node) => hasClass(node, 'ct-vial'))
  assert.ok(trigger, 'the vial renders once a reading exists')
  assert.equal('data-empty' in trigger.props, false)
  assert.equal(trigger.props.disabled, undefined)
  assert.equal(deepText(trigger), '51%')
})

test('a blank Session draws the token heatmap card above the repository pill', () => {
  const nodes = renderHeat({ heat: heatPayload })
  const card = nodes.find((node) => hasClass(node, 'ct-heat'))
  assert.ok(card, 'the card renders')
  assert.equal(card.type, 'section')
  const grid = nodes.find((node) => hasClass(node, 'ct-heat-grid'))
  assert.equal(grid.props.role, 'img')
  assert.match(grid.props['aria-label'], /heatTitle/)
  const cells = nodes.filter((node) => hasClass(node, 'ct-heat-cell'))
  assert.equal(cells.length, 182, '26 weeks by 7 days')
  assert.equal(cells.filter((node) => node.props['data-future'] === 'true').length, 3)
  assert.equal(cells.filter((node) => node.props['data-active'] === 'false').length, 3)
  assert.equal(cells.filter((node) => node.props['data-level'] === '0').length, 26)
  // The hover capsule reads the day, its tokens and how many sessions fed it.
  assert.match(cells[0].props['data-tip'], /2026-06-00-0\|1M token · 1 heatSessions/)
  // Upstream's head row: the title on the left, the 7天 / 30天 / 全部 tabs right.
  const head = nodes.find((node) => hasClass(node, 'ct-heat-head'))
  assert.ok(head, 'the head row renders')
  assert.match(deepText(head), /heatTitle/)
  const ranges = nodes.find((node) => hasClass(node, 'ct-heat-ranges'))
  assert.ok(ranges, 'the range tabs render')
  const buttons = nodes.filter((node) => hasClass(node, 'ct-heat-range'))
  assert.deepEqual(buttons.map((node) => node.props['data-range']), ['7d', '30d', 'all'])
  assert.deepEqual(buttons.map((node) => node.props['data-active']), ['false', 'false', 'true'])
  assert.equal(buttons[2].props['aria-pressed'], 'true')
  assert.equal(typeof buttons[0].props.onClick, 'function')
  // The glass capsule lives inside the wrap, not in the DOM flow.
  const wrap = nodes.find((node) => hasClass(node, 'ct-heat-wrap'))
  assert.ok(wrap, 'the grid wrap renders')
  const tip = nodes.find((node) => hasClass(node, 'ct-heat-tip'))
  assert.ok(tip, 'the hover capsule renders')
  assert.equal(tip.props['data-show'], undefined)
  // Foot: hero number, then the small print (upstream's scale zone).
  const hero = nodes.find((node) => hasClass(node, 'ct-heat-hero'))
  assert.ok(hero, 'the headline number renders')
  assert.match(deepText(hero), /heatLead/)
  assert.match(deepText(hero), /5\.12B/)
  assert.match(deepText(hero), /heatTokens/)
  assert.match(deepText(hero), /heatHeroNote/)
  const sub = nodes.find((node) => hasClass(node, 'ct-heat-sub'))
  assert.match(deepText(sub), /heatSessions/)
  assert.match(deepText(sub), /heatDays/)
  assert.match(deepText(sub), /heatPeak/)
  // 2.7.3 copies the right half too: the pools column with one row per model.
  const chassis = nodes.find((node) => hasClass(node, 'ct-heat-chassis'))
  assert.ok(chassis, 'the two-column chassis renders')
  const right = nodes.find((node) => hasClass(node, 'ct-heat-right'))
  assert.ok(right, 'the right column renders')
  assert.match(deepText(right), /heatModels/)
  assert.match(deepText(right), /heatModelNote/)
  const rows = nodes.filter((node) => hasClass(node, 'ct-heat-pool'))
  assert.equal(rows.length, 3, 'one pool row per model')
  assert.match(deepText(rows[0]), /deepseek-flash/)
  assert.match(deepText(rows[0]), /66%/)
  const fills = nodes.filter((node) => hasClass(node, 'ct-heat-track-fill'))
  assert.equal(fills.length, 3)
  assert.equal(fills[0].props.style.width, '66%')
  assert.match(String(fills[0].props.style['--ct-heat-pool']), /chart-1/)
  const rightFoot = nodes.find((node) => hasClass(node, 'ct-heat-right-foot'))
  assert.match(deepText(rightFoot), /heatStreak/)
  assert.match(deepText(rightFoot), /heatWindow/)
  // The telemetry bar under the chassis holds the dock slot we hand in.
  const bar = nodes.find((node) => hasClass(node, 'ct-heat-bar'))
  assert.ok(bar, 'the telemetry bar renders')
  // 2.7.2 dropped the swatch legend: upstream puts the range tabs in that slot.
  assert.equal(nodes.some((node) => hasClass(node, 'ct-heat-swatch')), false)
})

test('the heat card leaves the dock row for a fixed layer over the chat area', () => {
  const { module } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(sectionContext([]))
  const { overlay } = plugin.__test.heatmap
  assert.equal(typeof overlay, 'function')
  // Node has no document, so the component returns the layer element unwrapped
  // (in the browser it goes through ReactDOM.createPortal into document.body).
  const layer = overlay({ children: 'card' })
  assert.ok(layer, 'the layer renders')
  assert.match(layer.props.className, /ct-heat-layer/)
  assert.match(layer.props.className, /ct-skin/)
  assert.deepEqual(layer.props.children, ['card'])
})

test('the heatmap gives way to the vial once the session has a reading', () => {
  const pressure = { projectedTokens: 260000, contextWindow: 512000 }
  const { dockNodes } = renderVial({ heat: heatPayload, pressure })
  assert.equal(dockNodes.some((node) => node.props && 'heat' in node.props), false)
})

test('a Session with history never shows the board, even before its reading arrives', () => {
  // Switching Sessions remounts this row before the new projection lands, so
  // "blank" has to come from the host flag (`session.blank`) rather than from a
  // missing reading — otherwise the card flashes in conversations that have
  // messages (and the host block is pushed down with it).
  const { dockNodes } = renderVial({ heat: heatPayload, session: { blank: false } })
  assert.equal(dockNodes.some((node) => hasClass(node, 'ct-heat')), false)
  assert.ok(dockNodes.some((node) => hasClass(node, 'ct-repo-dock')), 'the dock row renders')
})

test('a Session waiting for its first reply keeps the row, not the board', () => {
  const { dockNodes } = renderVial({ heat: heatPayload, session: { blank: true, awaitingFirstTurn: true } })
  assert.equal(dockNodes.some((node) => hasClass(node, 'ct-heat')), false)
})

test('the host blank flag mounts the board without any reading', () => {
  const { dockNodes } = renderVial({ heat: heatPayload, session: { blank: true } })
  assert.ok(dockNodes.some((node) => node.props && 'heat' in node.props), 'the card is mounted')
})

test('no grid is painted without cached usage data', () => {
  const { dockNodes } = renderVial({ heat: null })
  // Without a cached board there is nothing to portal; the row keeps its pill.
  assert.ok(dockNodes.some((node) => hasClass(node, 'ct-repo-dock')), 'the dock row stays')
  assert.equal(dockNodes.some((node) => hasClass(node, 'ct-heat')), false)
  assert.equal(dockNodes.some((node) => node.props && 'heat' in node.props), false)
})

test('the dock is a column so the grid sits above the pill, never beside it', () => {
  const { module, styles } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(sectionContext([]))
  const css = String(styles[0].textContent)
  // 2.7.0: the row stacks a heatmap above the tools line; both keep the right edge.
  assert.match(css, /\.ct-repo-dock \{[^}]*flex-direction: column;/)
  assert.match(css, /\.ct-repo-dock \{[^}]*justify-content: flex-end;/)
  // 2.7.3: the full upstream chassis — 62fr heat column, 38fr pools column,
  // hairline between them, scale zone under the grid, telemetry bar at the bottom.
  assert.match(css, /\.ct-heat-chassis \{[^}]*grid-template-columns: 62fr 38fr;/)
  assert.match(css, /\.ct-heat-zone \{[^}]*padding: 15px 18px 14px;/)
  assert.match(css, /\.ct-heat-zone \{[^}]*gap: 11px;/)
  assert.match(css, /\.ct-heat-right \{[^}]*padding: 15px 18px;/)
  assert.match(css, /\.ct-heat-left \{[^}]*border-right: 1px solid var\(--dsw-alias-border-l1\);/)
  assert.match(css, /\.ct-heat-pools \{[^}]*gap: 13px;/)
  assert.match(css, /\.ct-heat-track \{[^}]*height: 5px;/)
  assert.match(css, /\.ct-heat-track-fill \{[^}]*background-image: linear-gradient\(180deg, rgba\(255, 255, 255, 0\.24\)/)
  assert.match(css, /\.ct-heat-right-foot \{[^}]*border-top: 1px solid var\(--dsw-alias-border-l1\);/)
  assert.match(css, /\.ct-heat-bar \{[^}]*justify-content: flex-end;/)
  assert.match(css, /@container \(max-width: 660px\) \{[\s\S]*?\.ct-heat-chassis \{\n    grid-template-columns: minmax\(0, 1fr\);/)
  assert.match(css, /\.ct-heat-layer \{[^}]*container-type: inline-size;/)
  // 2.7.4: on a blank Session the host's centred welcome + composer block is
  // shifted down into the dead band under the input card, then the card hangs
  // above it. Only while the card is up (data-ct-blank).
  assert.match(css, /body\[data-ct-blank='on'\] \[data-conversation-region='composer'\] \{[^}]*transform: translateY\(var\(--ct-seat-shift, 0px\)\);/)
  assert.match(css, /\.ct-heat-grid \{[^}]*grid-template-columns: repeat\(26, minmax\(0, 1fr\)\);/)
  assert.match(css, /\.ct-heat-grid \{[^}]*grid-auto-flow: column;/)
  assert.match(css, /\.ct-heat \{[\s\S]*?background: var\(--dsw-specific-menu\);/)
  assert.match(css, /\.ct-heat-cell \{[^}]*aspect-ratio: 1;/)
  assert.match(css, /\.ct-heat-cell \{[^}]*border-radius: 2px;/)
  assert.match(css, /\.ct-heat-cell:hover \{[^}]*transform: scale\(1\.3\);/)
  assert.match(css, /\.ct-heat-head \{[^}]*justify-content: space-between;/)
  assert.match(css, /\.ct-heat-ranges \{[^}]*border-radius: 999px;/)
  assert.match(css, /\.ct-heat-range\[data-active='true'\]/)
  assert.match(css, /\.ct-heat-tip \{[^}]*position: absolute;/)
  assert.match(css, /\.ct-heat-tip\[data-show='true'\]/)
  assert.match(css, /\.ct-heat-foot \{[^}]*padding: 13px 18px 15px;/)
  // The hero number is the largest step of the type scale, not a fluid clamp
  // (3.13.4): a fluid size is exactly what the five-step rule forbids.
  assert.match(css, /\.ct-heat-hero \{[^}]*font-size: var\(--ct-fs-xl\);/)
  assert.match(css, /\.ct-heat-sub \{[^}]*font-family: ui-monospace/)
  assert.equal(/\.ct-heat-swatch|\.ct-heat-legend|\.ct-heat-meta/.test(css), false, 'the old legend and single meta line are gone')
  // Five steps on the accent token, plus a subtler empty and future square.
  for (const level of [1, 2, 3, 4, 5]) {
    assert.match(css, new RegExp(`\\.ct-heat-cell\\[data-level='${level}'\\]`))
  }
  assert.match(css, /\.ct-heat-cell\[data-future='true'\]/)
})

test('motion off pauses every effort animation, the sweep included', () => {
  const { module, styles } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(sectionContext([]))
  const css = String(styles[0].textContent)
  assert.match(
    css,
    /\.ct-effort\[data-motion='off'\] \.ct-effort-star,\n\.ct-effort\[data-motion='off'\] \.ct-effort-energy-sweep \{\n  animation-play-state: paused;\n\}/,
  )
})

test('the settings snapshot is pushed to subscribers so the dock follows the panel', () => {
  const { module } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(sectionContext([]))
  const settings = plugin.__test.settings
  const seen = []
  const off = settings.subscribe(function (body) { seen.push(body) })
  settings.remember({ level: 'max' })
  assert.equal(seen.length, 1)
  assert.equal(seen[0].level, 'max')
  off()
  settings.remember({ level: 'gentle' })
  assert.equal(seen.length, 1, 'unsubscribing stops the pushes')
})

test('the skin paints from constants at startup, without reading settings', () => {
  const attrs = {}
  let settingsCalls = 0
  const { module, sandbox } = loadClient({
    fetch: (url) => {
      if (String(url) === '/compression-tiers/api/settings') settingsCalls += 1
      return Promise.resolve({ ok: true, json: async () => ({}) })
    },
  })
  sandbox.document.body = { setAttribute(name, value) { attrs[name] = String(value) } }
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(sectionContext([]))
  // Appearance no longer comes from the settings route: there is nothing to read.
  assert.equal(settingsCalls, 0)
  assert.equal(attrs['data-ct-palette'], 'auto')
  assert.equal(attrs['data-ct-art'], 'on')
  assert.equal(attrs['data-ct-motion'], 'full')
})

test('the auto skin keeps accent tokens but leaves backgrounds and buttons native', () => {
  const { module } = loadClient()
  const applied = []
  const disposed = []
  const theme = {
    overrideTokens(source, tokens) {
      applied.push({ source, tokens })
      return () => { disposed.push(source) }
    },
  }
  const ctx = {
    effect(fn) { fn() },
    locale: { register: () => () => {}, bind: () => (key) => key },
    slots: { inject: (_slot, callback) => callback(), register: () => () => {} },
    inject(deps, callback) {
      const names = JSON.stringify(deps)
      assert.ok(names === '["theme"]' || names === '["modelDirectories"]', 'unexpected injection: ' + names)
      callback(names === '["theme"]' ? { theme } : {})
      return () => {}
    },
  }
  const plugin = module.factory(() => fakeReact(null))
  plugin.apply(ctx)

  const skin = plugin.__test
  assert.ok(skin, 'the factory exposes the skin seams for tests')
  assert.equal(applied.length, 1, 'the auto skin installs exactly one layer at startup')
  assert.equal(applied[0].source, 'compression-tiers')
  const tokens = applied[0].tokens
  const names = Object.keys(tokens)
  assert.ok(names.length > 15, 'the skin still carries the accent, label, state and chart tokens')
  for (const name of names) {
    assert.match(name, /^--dsw-/)
    assert.equal(/^--dsw-alias-(bg-|border-|button-|card-|interactive-bg-|markdown-|menu-group-header-fill|scrollbar-|settings-card-|toast-|tooltip-)|^--dsw-elevation-/.test(name), false, name + ' must stay the host native value')
    const value = tokens[name]
    assert.equal(typeof value.light, 'string', name + ' has a light value')
    assert.equal(typeof value.dark, 'string', name + ' has a dark value')
    assert.notEqual(value.light, '', name + ' has an empty light value')
    assert.notEqual(value.dark, '', name + ' has an empty dark value')
  }

  // Backgrounds, borders and buttons are never repainted: they keep the host
  // native appearance. Only labels, links, state and chart accents remain.
  assert.equal('--dsw-alias-bg-base' in tokens, false)
  assert.equal('--dsw-alias-bg-layer-3' in tokens, false)
  assert.equal('--dsw-alias-border-l3' in tokens, false)
  assert.equal('--dsw-alias-button-primary-fill' in tokens, false)
  assert.equal('--dsw-alias-button-primary-hover' in tokens, false)
  assert.equal('--dsw-alias-settings-card-fill' in tokens, false)
  assert.equal('--dsw-alias-interactive-bg-hover' in tokens, false)
  assert.equal(tokens['--dsw-alias-state-business-primary'].light, '#2563eb')
  assert.equal(tokens['--dsw-alias-state-business-primary'].dark, '#6f9bff')
  assert.equal(tokens['--dsw-alias-label-primary'].light, '#0f172a')

  // Only one palette exists now, and it carries no scheme to pin.
  assert.equal(skin.skinSpec('crystal'), null, 'the old palette ids are gone')
  assert.equal(skin.skinSpec('host'), null)
  assert.equal('mode' in skin.skinSpec('auto'), false)
  // The single layer is never stacked: painting again is a no-op.
  skin.setSkinPalette()
  assert.equal(applied.length, 1)
  assert.equal(disposed.length, 0)
})

/* ---- Reasoning effort slider -------------------------------------------- */

/** A tiny DOM: just enough element/attribute/selector surface for the bridge. */
function fakeDom() {
  function parse(selector) {
    const out = { tag: '', classes: [], attrs: [] }
    const head = selector.match(/^[a-zA-Z][\w-]*/)
    if (head) out.tag = head[0].toUpperCase()
    const rest = head ? selector.slice(head[0].length) : selector
    for (const part of rest.match(/\[[^\]]+\]|\.[\w-]+/g) || []) {
      if (part[0] === '.') {
        out.classes.push(part.slice(1))
        continue
      }
      const body = part.slice(1, -1)
      const eq = body.indexOf('=')
      if (eq < 0) out.attrs.push([body, null])
      else out.attrs.push([body.slice(0, eq), body.slice(eq + 1).replace(/^["']|["']$/g, '')])
    }
    return out
  }
  function matches(node, parsed) {
    if (parsed.tag && node.tagName !== parsed.tag) return false
    const classes = String(node.getAttribute('class') || '').split(/\s+/)
    for (const name of parsed.classes) if (!classes.includes(name)) return false
    for (const [name, value] of parsed.attrs) {
      const actual = node.getAttribute(name)
      if (actual === null) return false
      if (value !== null && actual !== value) return false
    }
    return true
  }
  function descendants(node, out = []) {
    for (const child of node.childNodes) {
      out.push(child)
      descendants(child, out)
    }
    return out
  }
  function element(tag) {
    const node = {
      tagName: String(tag).toUpperCase(),
      childNodes: [],
      parentNode: null,
      listeners: {},
      attributes: {},
      rect: null,
      textContent: '',
      style: {
        values: {},
        setProperty(name, value) { this.values[name] = String(value) },
      },
      appendChild(child) {
        child.parentNode = node
        node.childNodes.push(child)
        return child
      },
      insertBefore(child, reference) {
        child.parentNode = node
        const at = reference ? node.childNodes.indexOf(reference) : -1
        if (at < 0) node.childNodes.push(child)
        else node.childNodes.splice(at, 0, child)
        return child
      },
      removeChild(child) {
        const at = node.childNodes.indexOf(child)
        if (at >= 0) node.childNodes.splice(at, 1)
        child.parentNode = null
        return child
      },
      setAttribute(name, value) { node.attributes[name] = String(value) },
      getAttribute(name) { return name in node.attributes ? node.attributes[name] : null },
      addEventListener(type, handler) {
        if (!node.listeners[type]) node.listeners[type] = []
        node.listeners[type].push(handler)
      },
      dispatch(type, event) {
        for (const handler of node.listeners[type] || []) handler(event)
      },
      getBoundingClientRect() {
        return node.rect || { left: 0, top: 0, width: 100, height: 28 }
      },
      querySelector(selector) {
        const parsed = parse(selector)
        return descendants(node).find((child) => matches(child, parsed)) || null
      },
      querySelectorAll(selector) {
        const parsed = parse(selector)
        return descendants(node).filter((child) => matches(child, parsed))
      },
      closest(selector) {
        const parsed = parse(selector)
        let current = node
        while (current) {
          if (current.tagName && matches(current, parsed)) return current
          current = current.parentNode
        }
        return null
      },
    }
    return node
  }
  const body = element('body')
  const byId = new Map()
  const document = {
    body,
    createElement: (tag) => element(tag),
    createElementNS: (_ns, tag) => element(tag),
    getElementById: (id) => byId.get(id) || null,
    querySelector: (selector) => body.querySelector(selector),
    querySelectorAll: (selector) => body.querySelectorAll(selector),
    register(id, node) { byId.set(id, node); return node },
  }
  return { document, element, body }
}

/** `{ light, dark }` effort snapshot for the fake model directory. */
function effortSnapshot(overrides = {}) {
  return {
    current: { provider: 'deepseek', model: 'deepseek-v4', reasoningEffort: 'high' },
    groups: [{
      id: 'deepseek',
      models: [{
        id: 'deepseek-v4',
        reasoning: {
          defaultEffort: 'low',
          efforts: [
            { id: 'off', name: '关闭' },
            { id: 'low', name: '低' },
            { id: 'high', name: '高' },
            { id: 'max', name: '最高' },
          ],
        },
      }],
    }],
    status: 'ready',
    ...overrides,
  }
}

test('the effort state reads the levels of the current model only', () => {
  const { module } = loadClient()
  const effort = module.factory(() => fakeReact(null)).__test.effort

  const state = effort.stateOf(effortSnapshot())
  // Cross-realm arrays: compare their JSON, not their prototypes.
  assert.equal(JSON.stringify(state.levels.map((level) => level.id)), '["off","low","high","max"]')
  assert.equal(JSON.stringify(state.levels.map((level) => level.name)), '["关闭","低","高","最高"]')
  assert.equal(state.index, 2, 'the saved effort wins')
  assert.equal(state.provider, 'deepseek')
  assert.equal(state.model, 'deepseek-v4')
  assert.equal(state.busy, false)

  // No saved effort: the model's advertised default decides.
  assert.equal(effort.stateOf(effortSnapshot({
    current: { provider: 'deepseek', model: 'deepseek-v4' },
  })).index, 1)
  // An effort the catalog no longer advertises falls back to the first level.
  assert.equal(effort.stateOf(effortSnapshot({
    current: { provider: 'deepseek', model: 'deepseek-v4', reasoningEffort: 'turbo' },
  })).index, 0)
  // Mid-select the slider locks itself.
  assert.equal(effort.stateOf(effortSnapshot({ status: 'selecting' })).busy, true)

  // Nothing to slide: a model without reasoning metadata, one single level, or
  // another model's metadata must never grow a control.
  assert.equal(effort.stateOf(effortSnapshot({
    groups: [{ id: 'deepseek', models: [{ id: 'deepseek-v4' }] }],
  })), null)
  assert.equal(effort.stateOf(effortSnapshot({
    groups: [{
      id: 'deepseek',
      models: [{ id: 'deepseek-v4', reasoning: { efforts: [{ id: 'high', name: '高' }] } }],
    }],
  })), null, 'one level is not a slider')
  assert.equal(effort.stateOf(effortSnapshot({
    groups: [{
      id: 'other',
      models: [{ id: 'deepseek-v4', reasoning: { efforts: [{ id: 'a' }, { id: 'b' }] } }],
    }],
  })), null, 'levels belong to the current provider')
  assert.equal(effort.stateOf(null), null)
  assert.equal(effort.stateOf({ current: null, groups: [] }), null)
})

test('the effort rail geometry keeps the knob inside the track', () => {
  const { module } = loadClient()
  const effort = module.factory(() => fakeReact(null)).__test.effort

  assert.equal(effort.knobLeft(0), 'calc(14px + (100% - 28px) * 0)')
  assert.equal(effort.knobLeft(0.5), 'calc(14px + (100% - 28px) * 0.5)')
  assert.equal(effort.knobLeft(1), 'calc(14px + (100% - 28px) * 1)')
  assert.equal(effort.knobLeft(4), effort.knobLeft(1), 'clamped high')
  assert.equal(effort.knobLeft(-2), effort.knobLeft(0), 'clamped low')
  assert.equal(effort.knobLeft('nope'), effort.knobLeft(0), 'garbage is the low end')

  assert.equal(effort.indexAt(0, 4), 0)
  assert.equal(effort.indexAt(1, 4), 3)
  assert.equal(effort.indexAt(0.5, 4), 2, 'the nearest level wins')
  assert.equal(effort.indexAt(2, 4), 3, 'clamped high')
  assert.equal(effort.step(0, -1, 4), 0)
  assert.equal(effort.step(3, 1, 4), 3)
  assert.equal(effort.step(1, 1, 4), 2)
  assert.equal(effort.step(9, 0, 4), 3, 'an out-of-range index is clamped first')

  // Colour is positional: blue at the bottom, violet at the top.
  const low = effort.ramp(0)
  const high = effort.ramp(1)
  assert.ok(high.hue > low.hue)
  assert.match(low.accent, /^hsl\(205 /)
  assert.match(high.accent, /^hsl\(285 /)
  // The fill and the knob ride the same centre line, half a knob from each end.
  assert.equal(effort.knobLeft(0.5), 'calc(14px + (100% - 28px) * 0.5)')
})

test('the bridge finds the official reasoning row by semantic attributes', () => {
  const { module } = loadClient()
  const effort = module.factory(() => fakeReact(null)).__test.effort
  const dom = fakeDom()
  const card = dom.element('div')
  card.setAttribute('data-composer-card', '')
  const trigger = dom.element('button')
  trigger.setAttribute('aria-haspopup', 'menu')
  trigger.setAttribute('aria-expanded', 'true')
  trigger.setAttribute('aria-controls', 'model-menu')
  card.appendChild(trigger)
  dom.body.appendChild(card)
  const menu = dom.element('div')
  menu.setAttribute('id', 'model-menu')
  menu.setAttribute('role', 'menu')
  const modelRow = dom.element('button')
  modelRow.setAttribute('role', 'menuitem')
  const effortRow = dom.element('button')
  effortRow.setAttribute('role', 'menuitem')
  menu.appendChild(modelRow)
  menu.appendChild(effortRow)
  dom.body.appendChild(menu)
  dom.document.register('model-menu', menu)

  const found = effort.findRow(dom.document)
  assert.ok(found)
  assert.equal(found.row, effortRow, 'the second row is the reasoning level')
  assert.equal(found.menu, menu)

  // A closed menu is invisible to the bridge.
  trigger.setAttribute('aria-expanded', 'false')
  assert.equal(effort.findRow(dom.document), null)
  // An open menu with a single row has no reasoning row to attach to.
  trigger.setAttribute('aria-expanded', 'true')
  menu.removeChild(effortRow)
  assert.equal(effort.findRow(dom.document), null)
  // A menu without the composer card is still recognised by signature alone.
  menu.appendChild(effortRow)
  dom.body.removeChild(card)
  dom.body.appendChild(trigger)
  assert.ok(effort.findRow(dom.document), 'the fallback signature accepts it')
  assert.equal(effort.findRow(null), null)
  assert.equal(effort.findRow({}), null)
})

test('the reasoning row is identified by its label, not its position', () => {
  const { module } = loadClient()
  const effort = module.factory(() => fakeReact(null)).__test.effort
  const dom = fakeDom()
  const card = dom.element('div')
  card.setAttribute('data-composer-card', '')
  const trigger = dom.element('button')
  trigger.setAttribute('aria-haspopup', 'menu')
  trigger.setAttribute('aria-expanded', 'true')
  trigger.setAttribute('aria-controls', 'plan-menu')
  card.appendChild(trigger)
  dom.body.appendChild(card)
  const menu = dom.element('div')
  menu.setAttribute('id', 'plan-menu')
  dom.document.register('plan-menu', menu)

  /** A menu row with the label span the official markup renders. */
  function row(label) {
    const button = dom.element('button')
    button.setAttribute('role', 'menuitem')
    const span = dom.element('span')
    span.textContent = label
    button.appendChild(span)
    const value = dom.element('span')
    value.textContent = 'High'
    button.appendChild(value)
    menu.appendChild(button)
    return button
  }

  const modelRow = row('模型')
  // A subscription picker contributes a second row: position alone would put
  // the rail under Speed and drag the wrong setting.
  const speedRow = row('Speed')
  const effortRow = row('推理等级')

  assert.equal(effort.findRow(dom.document).row, effortRow, 'the label wins over the position')
  assert.ok(modelRow && speedRow)

  // Without the reasoning row the pane is left alone, even though two rows
  // remain — the second one is Speed, not a reasoning level.
  menu.removeChild(effortRow)
  assert.equal(effort.findRow(dom.document), null, 'an unknown second row is not claimed')

  // An unlabelled pane keeps working through the documented two-row layout.
  const modelButton = menu.childNodes[0]
  const speedButton = menu.childNodes[1]
  modelButton.childNodes.length = 0
  speedButton.childNodes.length = 0
  assert.ok(effort.findRow(dom.document), 'two unlabelled rows are model + reasoning')
})

test('the slider writes through the official directory and rolls back a refusal', async () => {
  const { module } = loadClient()
  const plugin = module.factory(() => fakeReact(null))
  const effort = plugin.__test.effort
  const dom = fakeDom()
  effort.setDocument(dom.document)
  effort.setLabels({ ariaLabel: '推理等级', errorPrefix: '切换失败：' })

  const card = dom.element('div')
  card.setAttribute('data-composer-card', '')
  const trigger = dom.element('button')
  trigger.setAttribute('aria-haspopup', 'menu')
  trigger.setAttribute('aria-expanded', 'true')
  trigger.setAttribute('aria-controls', 'diff-menu')
  card.appendChild(trigger)
  dom.body.appendChild(card)
  const menu = dom.element('div')
  menu.setAttribute('id', 'diff-menu')
  const row = dom.element('button')
  row.setAttribute('role', 'menuitem')
  const row2 = dom.element('button')
  row2.setAttribute('role', 'menuitem')
  menu.appendChild(row)
  menu.appendChild(row2)
  card.appendChild(menu)
  dom.document.register('diff-menu', menu)

  let snapshot = effortSnapshot()
  const calls = []
  let reply = () => ({ ok: true })
  const directory = {
    store: { getSnapshot: () => snapshot, subscribe: () => () => {} },
    select(selection) {
      calls.push(selection)
      const result = reply()
      // A successful write lands in the durable projection, so the next read
      // shows it — that is what the official row and our knob both follow.
      if (result.ok) snapshot = { ...snapshot, current: { ...snapshot.current, reasoningEffort: selection.reasoningEffort } }
      return Promise.resolve(result)
    },
    load: () => Promise.resolve(snapshot),
  }
  effort.setDirectory(directory)

  // Closed menu: nothing is injected into the official DOM.
  trigger.setAttribute('aria-expanded', 'false')
  effort.sync()
  assert.equal(menu.querySelectorAll('.ct-effort').length, 0)

  // Open: the control lands directly below the reasoning row.
  trigger.setAttribute('aria-expanded', 'true')
  effort.sync()
  const sliders = menu.querySelectorAll('.ct-effort')
  assert.equal(sliders.length, 1)
  const slider = sliders[0]
  assert.equal(menu.childNodes.indexOf(slider), menu.childNodes.indexOf(row2) + 1, 'right under the row')
  const track = slider.querySelector('.ct-effort-track')
  assert.equal(track.getAttribute('role'), 'slider')
  assert.equal(track.getAttribute('aria-valuenow'), '2')
  assert.equal(track.getAttribute('aria-valuemax'), '3')
  assert.equal(track.getAttribute('aria-valuetext'), '高')
  assert.equal(track.getAttribute('aria-label'), '推理等级')
  assert.equal(slider.querySelectorAll('.ct-effort-dot').length, 4, 'one tick per level')
  // The energy layer and its stardust are part of the control, not decoration
  // bolted on afterwards: 22 deterministic dots, one nebula, one sweep.
  assert.equal(slider.querySelectorAll('.ct-effort-star').length, 22, 'the starfield is present')
  assert.equal(slider.querySelectorAll('.ct-effort-star-dot').length, 22)
  assert.equal(slider.querySelectorAll('.ct-effort-energy').length, 1)
  assert.equal(slider.querySelectorAll('.ct-effort-energy-sweep').length, 1)
  // The 'high' level already carries half the energy; the fill reports it through
  // one custom property instead of per-frame style writes.
  const energyValue = Number(slider.style.values['--ct-effort-energy'])
  assert.ok(energyValue > 0.4 && energyValue < 0.6, 'high sits around half energy, got ' + energyValue)
  assert.equal(slider.getAttribute('data-energy'), '1')
  // A second sync must not stack a second control.
  effort.sync()
  assert.equal(menu.querySelectorAll('.ct-effort').length, 1)

  // Keyboard: one step left selects the previous level through the directory.
  track.dispatch('keydown', { key: 'ArrowLeft', preventDefault() {} })
  assert.equal(JSON.stringify(calls), JSON.stringify([{ provider: 'deepseek', model: 'deepseek-v4', reasoningEffort: 'low' }]))
  assert.equal(track.getAttribute('aria-valuenow'), '1')
  await new Promise((resolve) => setTimeout(resolve, 30))

  // A refused selection reports the host's message and puts the knob back.
  reply = () => ({ ok: false, error: { code: 'session/writer-held', message: 'session is busy' } })
  track.dispatch('keydown', { key: 'End', preventDefault() {} })
  assert.equal(JSON.stringify(calls[1]), JSON.stringify({ provider: 'deepseek', model: 'deepseek-v4', reasoningEffort: 'max' }))
  await new Promise((resolve) => setTimeout(resolve, 30))
  const error = slider.querySelector('.ct-effort-error')
  assert.match(error.textContent, /切换失败：/)
  assert.equal(track.getAttribute('aria-valuenow'), '1', 'the knob stays on the confirmed level')

  // Closing the menu removes the control with it.
  trigger.setAttribute('aria-expanded', 'false')
  effort.sync()
  assert.equal(menu.querySelectorAll('.ct-effort').length, 0)
})

test('the bridge waits out a directory the host refuses to hand out yet', async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const { module } = loadClient()
  const effort = module.factory(() => fakeReact(null)).__test.effort
  const dom = fakeDom()
  effort.setDocument(dom.document)
  effort.setLabels({ ariaLabel: '推理等级', errorPrefix: '切换失败：' })

  const card = dom.element('div')
  card.setAttribute('data-composer-card', '')
  const trigger = dom.element('button')
  trigger.setAttribute('aria-haspopup', 'menu')
  trigger.setAttribute('aria-expanded', 'true')
  trigger.setAttribute('aria-controls', 'wait-menu')
  card.appendChild(trigger)
  dom.body.appendChild(card)
  const menu = dom.element('div')
  menu.setAttribute('id', 'wait-menu')
  const modelRow = dom.element('button')
  modelRow.setAttribute('role', 'menuitem')
  const row = dom.element('button')
  row.setAttribute('role', 'menuitem')
  menu.appendChild(modelRow)
  menu.appendChild(row)
  dom.body.appendChild(menu)
  dom.document.register('wait-menu', menu)

  const released = []
  const directoryOf = (state) => ({
    store: {
      getSnapshot: () => state,
      subscribe() {
        return () => { released.push(state) }
      },
    },
    select: () => Promise.resolve({ ok: true }),
    load: () => Promise.resolve(state),
  })
  let current = directoryOf(effortSnapshot())
  let refusals = 2
  // The first calls throw: that is what `directoryFor()` does until the
  // session scope exists, and caching the failure would kill the control.
  const service = {
    directoryFor() {
      if (refusals > 0) {
        refusals -= 1
        throw new Error('session scope is not ready')
      }
      return current
    },
  }
  effort.setService(service)

  const dispose = effort.mount('session-1', { motion: 'full', ariaLabel: '推理等级', errorPrefix: '切换失败：' })
  effort.sync()
  assert.equal(menu.querySelectorAll('.ct-effort').length, 0, 'a refused directory injects nothing')

  await wait(420)
  const attached = menu.querySelectorAll('.ct-effort')
  assert.equal(attached.length, 1, 'the retry chain attaches once the directory exists')
  assert.equal(attached[0].querySelector('.ct-effort-track').getAttribute('aria-valuenow'), '2')

  // The host rebuilds the directory on a model-generation change: the bridge
  // has to re-subscribe instead of holding the dead instance forever.
  current = directoryOf(effortSnapshot({
    current: { provider: 'deepseek', model: 'deepseek-v4', reasoningEffort: 'max' },
  }))
  effort.sync()
  assert.equal(released.length, 1, 'the stale subscription is released')
  assert.equal(menu.querySelectorAll('.ct-effort').length, 1, 'still exactly one rail')
  assert.equal(menu.querySelector('.ct-effort-track').getAttribute('aria-valuenow'), '3',
    'the knob follows the rebuilt directory')

  // React drops our node when it swaps panes: the next pass puts it back.
  menu.removeChild(menu.querySelector('.ct-effort'))
  effort.sync()
  assert.equal(menu.querySelectorAll('.ct-effort').length, 1, 'a dropped rail is re-attached')

  dispose()
  assert.equal(menu.querySelectorAll('.ct-effort').length, 0)
  assert.equal(effort.bridge.sessionId, '', 'the disposer forgets the session')
})

test('the dock mounts the effort bridge but renders nothing itself', () => {
  const nodes = renderDock([{ level: 'standard' }], { t: (key) => key, sessionId: 'session-1' })
  const bridge = nodes.find((node) => typeof node.type === 'function' && node.props && node.props.sessionId === 'session-1')
  assert.ok(bridge, 'the bridge is mounted on the dock row')
  assert.equal(bridge.props.motion, 'full')
  assert.equal(bridge.type(bridge.props), null, 'the bridge renders no markup of its own')
})

/** One memory payload, as `/api/memory` returns it for a registered workspace. */
function memoryState(overrides) {
  return {
    ok: true,
    workspaces: [{ id: 'game', title: 'Game', path: 'C:/game' }],
    workspace: 'game',
    memory: {
      root: 'C:/game',
      dir: 'C:/game/memory',
      exists: true,
      entries: 6,
      byKind: { rule: 2, fact: 4 },
      promises: {
        open: [{ id: 'prom-1', claim: '先接通全部接口', deadline: '2026-12-01' }],
        overdue: [],
        done: 1,
        dropped: 0,
      },
      index: {
        path: 'C:/game/memory/MEMORY.md',
        exists: true,
        lines: 42,
        bytes: 1200,
        over: false,
        foreign: false,
        maxLines: 200,
        maxBytes: 25000,
      },
      drift: { missingEvidence: [{ id: 'fact-1', path: 'docs/x.md' }], expired: [] },
      duplicates: [],
      conflicts: [],
      proposals: { open: 0, accepted: 0, rejected: 0, byKind: { merge: 0, retire: 0, conflict: 0 }, list: [] },
      quarantine: 2,
      invalid: 0,
      badLines: 0,
      limits: { maxEntries: 5000, maxIndexLines: 200, maxIndexBytes: 25000 },
      recent: [{ id: 'rule-1', kind: 'rule', claim: '三视图先剪影', at: '2026-11-28T10:00:00.000Z' }],
      questions: [],
      ...(overrides || {}),
    },
  }
}

/** A non-empty proposal queue, as the memory payload carries it. */
function proposalState(overrides) {
  return {
    open: 2,
    accepted: 1,
    rejected: 0,
    byKind: { merge: 1, retire: 1, conflict: 0 },
    list: [
      {
        id: 'merg-1',
        kind: 'merge',
        at: '2026-11-28T10:00:00.000Z',
        key: 'merge:fact-1,fact-2',
        payload: {
          keep: 'fact-1',
          ids: ['fact-1', 'fact-2'],
          drop: ['fact-2'],
          claims: [
            { id: 'fact-1', kind: 'fact', claim: '美术命名一律小写加下划线' },
            { id: 'fact-2', kind: 'fact', claim: '美术命名一律小写加下划线（重复）' },
          ],
          similarity: { score: 0.95, containment: 1 },
        },
      },
      {
        id: 'reti-1',
        kind: 'retire',
        at: '2026-11-28T10:00:00.000Z',
        key: 'retire:fact-4',
        payload: {
          ids: ['fact-4'],
          claims: [{ id: 'fact-4', kind: 'episode', claim: '一次性的排查经验' }],
          reason: 'low-importance',
          importance: 0.12,
          ageDays: 420,
        },
      },
    ],
    ...(overrides || {}),
  }
}

test('the memory page lists every open proposal with its claims and decision buttons', () => {
  const nodes = renderSection('memory', {
    memory: memoryState({ proposals: proposalState() }),
    memoryWorkspace: 'game',
  })
  const rows = nodes.filter((node) => node.props && typeof node.props['data-proposal'] === 'string')
  assert.equal(rows.length, 2, 'one row per open proposal')
  const rowText = rows.map((row) => deepText(row)).join('\n')
  assert.match(rowText, /美术命名一律小写加下划线/, 'the merge names the claim')
  assert.match(rowText, /0\.95/, 'the merge shows its similarity')
  assert.match(rowText, /low-importance|420/)
  assert.match(rowText, /420/, 'the retirement shows its age')
  for (const id of ['merg-1', 'reti-1']) {
    const accept = buttonOf(nodes, 'memoryProposalAccept:' + id)
    const reject = buttonOf(nodes, 'memoryProposalReject:' + id)
    assert.ok(accept, `${id} keeps an accept button`)
    assert.ok(reject, `${id} keeps a reject button`)
    assert.equal(accept.props.disabled, false)
    assert.equal(reject.props.disabled, false)
  }
  const notes = nodes.filter((node) => hasClass(node, 'ct-note')).map((node) => deepText(node)).join('\n')
  assert.match(notes, /memoryProposals.*2/)
  assert.equal(buttonOf(nodes, 'memoryProposalRefresh'), null, 'the AI pass refreshes the queue, so no manual refresh button')
})

test('a conflict proposal names both sides and the suggestion before any click', () => {
  const nodes = renderSection('memory', {
    memory: memoryState({
      proposals: proposalState({
        open: 1,
        byKind: { merge: 0, retire: 0, conflict: 1 },
        list: [{
          id: 'conf-1',
          kind: 'conflict',
          at: '2026-11-28T10:00:00.000Z',
          key: 'conflict:rule-a,rule-b',
          payload: {
            ids: ['rule-a', 'rule-b'],
            claims: [
              { id: 'rule-a', kind: 'rule', claim: '敌人 AI 每帧必须做一次感知' },
              { id: 'rule-b', kind: 'rule', claim: '敌人 AI 每帧不要做一次感知' },
            ],
            suggestKeep: 'rule-b',
            similarity: { score: 0.66 },
          },
        }],
      }),
    }),
    memoryWorkspace: 'game',
  })
  const row = nodes.find((node) => node.props && node.props['data-proposal'] === 'conf-1')
  assert.ok(row, 'the conflict row is rendered')
  const text = deepText(row)
  assert.match(text, /必须做一次感知/)
  assert.match(text, /不要做一次感知/)
  assert.match(text, /rule-b/, 'the suggestion is visible before the click')
  assert.ok(buttonOf(nodes, 'memoryProposalAccept:conf-1'))
  assert.ok(buttonOf(nodes, 'memoryProposalReject:conf-1'))
})

test('a decision in flight disables every proposal button, and an empty queue still renders', () => {
  const busy = renderSection('memory', {
    memory: memoryState({ proposals: proposalState() }),
    memoryWorkspace: 'game',
    proposalBusy: true,
  })
  assert.equal(buttonOf(busy, 'memoryProposalAccept:merg-1').props.disabled, true)
  assert.equal(buttonOf(busy, 'memoryProposalReject:merg-1').props.disabled, true)
  const empty = renderSection('memory', {
    memory: memoryState(),
    memoryWorkspace: 'game',
  })
  const text = empty.map((node) => deepText(node)).join('\n')
  assert.match(text, /memoryProposalEmpty/)
  assert.equal(buttonOf(empty, 'memoryProposalRefresh'), null, 'an empty queue keeps no refresh button')
})

test('the memory page shows the store, its injected-index budget and two constant actions', () => {
  const nodes = renderSection('memory', { memory: memoryState(), memoryWorkspace: 'game' })
  assert.deepEqual(nodes.filter((node) => node.type === 'h3').map((node) => textOf(node)), ['memoryTitle'])
  const notes = nodes.filter((node) => hasClass(node, 'ct-note')).map((node) => deepText(node)).join('\n')
  assert.match(notes, /C:\/game\/memory/, 'the store directory is shown')
  assert.match(notes, /42 \/ 200/, 'the index budget is shown')
  assert.match(notes, /memoryEvidenceMissing 1/, 'evidence drift is shown')
  assert.match(notes, /memoryQuarantine 2/, 'the quarantine is shown')
  const recent = nodes.filter((node) => hasClass(node, 'ct-item-name')).map((node) => deepText(node))
  assert.deepEqual(recent, ['三视图先剪影'])
  for (const action of ['memoryReload', 'memoryDream']) {
    const button = buttonOf(nodes, action)
    assert.ok(button, `${action} is always rendered`)
    assert.equal(button.props.disabled, false)
  }
  // The index repairs itself while the page is read, so the panel offers no
  // rebuild button; a human never has to know the file exists.
  assert.equal(buttonOf(nodes, 'memoryIndex'), null, 'no rebuild-index button')
  const picker = pickerOf(nodes)
  assert.ok(picker, 'the workspace picker is the shared self-drawn component')
  assert.deepEqual(picker.props.items.map((item) => item.value), ['game'])
})

test('a memory page with no registered workspace keeps its buttons and says so', () => {
  const nodes = renderSection('memory', {
    memory: { ok: true, workspaces: [], workspace: '', memory: null },
    memoryWorkspace: '',
  })
  const text = nodes.map((node) => deepText(node)).join('\n')
  assert.match(text, /memoryNone/)
  for (const action of ['memoryReload', 'memoryDream']) {
    const button = buttonOf(nodes, action)
    assert.ok(button, `${action} stays rendered`)
    assert.equal(button.props.disabled, true)
  }
})

test('the memory page surfaces an over-budget or hand-written index instead of hiding it', () => {
  const nodes = renderSection('memory', {
    memory: memoryState({
      index: {
        path: 'C:/game/memory/MEMORY.md',
        exists: true,
        lines: 240,
        bytes: 30000,
        over: true,
        foreign: true,
        maxLines: 200,
        maxBytes: 25000,
      },
      recent: [],
    }),
    memoryWorkspace: 'game',
  })
  const notes = nodes.filter((node) => hasClass(node, 'ct-note')).map((node) => deepText(node)).join('\n')
  assert.match(notes, /memoryOver/)
  assert.match(notes, /memoryForeign/)
  const text = nodes.map((node) => deepText(node)).join('\n')
  assert.match(text, /memoryNoEntries/)
})

/** The `/api/memory/dream` payload, as the panel receives it. */
function dreamState(overrides) {
  return {
    enabled: true,
    intervalHours: 24,
    lastRunAt: '2026-11-28T00:00:00.000Z',
    nextAt: '2026-11-29T00:00:00.000Z',
    running: false,
    lastReport: { ranAt: '2026-11-28T00:00:00.000Z', totals: { roots: 2, proposed: 3, open: 2 } },
    reportText: '',
    limits: { minIntervalHours: 1, maxIntervalHours: 168, checkMs: 300000 },
    ...(overrides || {}),
  }
}

test('the memory page schedules nightly dreaming and keeps three actions', () => {
  const nodes = renderSection('memory', {
    memory: memoryState(),
    memoryWorkspace: 'game',
    memoryDream: dreamState(),
    dreamEnabled: true,
    dreamInterval: '24',
  })
  assert.ok(nodes.some((node) => node.type === 'h4' && textOf(node) === 'memoryDreamTitle'))
  for (const action of ['memoryDreamToggle', 'memoryDreamSave', 'memoryDreamRun']) {
    const button = buttonOf(nodes, action)
    assert.ok(button, `${action} is always rendered`)
  }
  assert.equal(buttonOf(nodes, 'memoryDreamRun').props.disabled, false)
  assert.equal(buttonOf(nodes, 'memoryDreamSave').props.disabled, true, 'a clean schedule cannot be saved')
  // A pass runs to completion; nothing in the panel pretends to stop it.
  assert.equal(buttonOf(nodes, 'memoryDreamCancel'), null, 'no cancel-rest button')
  const input = nodes.find((node) => node.type === 'input' && node.props.className === 'ct-input')
  assert.ok(input, 'the interval field is rendered')
  assert.equal(input.props.value, '24')
  assert.equal(input.props.min, '1')
  assert.equal(input.props.max, '168')
  const text = nodes.map((node) => deepText(node)).join('\n')
  assert.match(text, /memoryDreamLast/)
  assert.match(text, /memoryDreamRoots/)
  // The POST answers 202 "started", not "done": the message must not stick at
  // 处理中… after the response, and the poll has to report completion instead.
  assert.match(source, /function runDreamNow\(\) \{[\s\S]{0,800}?dreamRequest\(\{ action: 'run' \}, ''/)
  assert.match(source, /mounted\.dreamRunning/)
  assert.match(source, /memoryDreamDone/)
})

test('a running nightly pass locks the schedule it is still reading', () => {
  const nodes = renderSection('memory', {
    memory: memoryState(),
    memoryDream: dreamState({ running: true }),
    dreamInterval: '24',
  })
  assert.equal(buttonOf(nodes, 'memoryDreamRun').props.disabled, true)
  const input = nodes.find((node) => node.type === 'input' && node.props.className === 'ct-input')
  assert.equal(input.props.disabled, true)
  assert.equal(buttonOf(nodes, 'memoryDreamCancel'), null)
})

test('nightly dreaming cannot be run before a workspace is registered', () => {
  const nodes = renderSection('memory', {
    memory: { ok: true, workspaces: [], workspace: '', memory: null },
    memoryDream: dreamState({ enabled: false, lastRunAt: null, nextAt: null, lastReport: null }),
  })
  assert.equal(buttonOf(nodes, 'memoryDreamRun').props.disabled, true)
  assert.equal(buttonOf(nodes, 'memoryDreamToggle').props.disabled, false)
})

test('the control page renders status, settings and the audit tail, with no takeover buttons', () => {
  const { module } = loadClient()
  const payload = {
    control: {
      active: true,
      scope: 'desktop',
      stopped: false,
      stopHotkey: 'Esc',
      audit: [{ at: Date.now(), scope: 'desktop', action: 'click', target: 'e2', ok: true }],
    },
    computer: { supported: true, worker: { running: true, pid: 123 }, stopHotkey: 'Esc' },
    webTest: { running: false, headless: true },
    settings: { computer: { stopHotkey: 'Esc', leaseMinutes: 10 }, webTest: { headless: true } },
  }
  const plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([payload, '', false, 'Esc', '10'])))
  const tree = plugin.__test.control.page({ t: (key) => key })
  const nodes = collect(tree)
  const buttons = nodes.filter((node) => node.props && node.props['data-action'])
  // Single entry point: stop / resume / release live in the floating pill and
  // the stop hotkey only, so the settings page keeps just "save" (2026-11-30).
  assert.deepEqual(buttons.map((node) => node.props['data-action']), ['computerSave'])
  assert.equal(buttons[0].props.disabled, false)
  const audit = nodes.filter((node) => hasClass(node, 'ct-audit-row'))
  assert.equal(audit.length, 1)
  assert.match(deepText(audit[0]), /clicke2/)

  // A stopped control needs no page button either: the pill carries "resume",
  // and the page shows only the state.
  const stoppedPayload = {
    control: { active: false, scope: 'desktop', stopped: true, stopHotkey: 'Ctrl+Shift+E', audit: [] },
    computer: { supported: true, worker: { running: false }, stopHotkey: 'Ctrl+Shift+E' },
    webTest: { running: false, headless: true },
    settings: { computer: { stopHotkey: 'Ctrl+Shift+E', leaseMinutes: 10 }, webTest: { headless: true } },
  }
  const stoppedPlugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([stoppedPayload, '', false, 'Ctrl+Shift+E', '10'])))
  const stoppedNodes = collect(stoppedPlugin.__test.control.page({ t: (key) => key }))
  assert.deepEqual(
    stoppedNodes.filter((node) => node.props && node.props['data-action']).map((node) => node.props['data-action']),
    ['computerSave'],
  )
  assert.match(deepText(tree), /computerControlcomputerStopped|computerControl/, 'the state line is what a human reads')

  // Broken helpers surface as text, not behind a "re-check" button.
  const brokenPayload = {
    ...payload,
    computer: { supported: true, worker: { running: false }, hotkeyError: 'hook failed', overlayError: 'wpf missing' },
  }
  const brokenPlugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([brokenPayload, '', false, 'Esc', '10'])))
  const brokenNodes = collect(brokenPlugin.__test.control.page({ t: (key) => key }))
  const errorLine = brokenNodes.find((node) => hasClass(node, 'ct-note--error'))
  assert.ok(errorLine, 'helper errors are rendered as a note')
  assert.match(deepText(errorLine), /hook failed · wpf missing/)
  assert.equal(brokenNodes.some((node) => node.props && node.props['data-action'] === 'computerProbe'), false)

  assert.match(source, /navComputer: '电脑'/)
  assert.match(source, /navComputer: 'Computer'/)
})

test('the floating takeover pill shows a full-frame edge, the stop hotkey and the resume state', () => {
  const { module } = loadClient()
  const active = {
    control: { active: true, scope: 'web', stopped: false, stopHotkey: 'Ctrl+Shift+E' },
  }
  let plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([active, false])))
  let nodes = collect(plugin.__test.control.overlay({ t: (key) => (key === 'controlHint' ? '按 {hotkey} 中止' : key) }))
  assert.ok(nodes.some((node) => hasClass(node, 'ct-control-pill')))
  assert.ok(nodes.some((node) => hasClass(node, 'ct-control-edge')), 'the full-frame edge marks a live lease')
  const hint = nodes.find((node) => hasClass(node, 'ct-control-hint'))
  assert.ok(hint, 'the stop shortcut is visible')
  assert.equal(deepText(hint), '按 Ctrl+Shift+E 中止')
  let buttons = nodes.filter((node) => node.props && node.props['data-action'])
  assert.deepEqual(buttons.map((node) => node.props['data-action']), ['controlStop', 'controlRelease'])
  assert.match(deepText(nodes.find((node) => hasClass(node, 'ct-control-label'))), /controlActive/)

  const stopped = {
    control: { active: false, scope: 'desktop', stopped: true, stopHotkey: 'Ctrl+Shift+E' },
  }
  plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([stopped, false])))
  nodes = collect(plugin.__test.control.overlay({ t: (key) => key }))
  buttons = nodes.filter((node) => node.props && node.props['data-action'])
  assert.deepEqual(buttons.map((node) => node.props['data-action']), ['controlResume'], 'resume is the only choice after a stop')
  assert.equal(nodes.some((node) => hasClass(node, 'ct-control-edge')), false, 'a stopped lease draws no edge')
  assert.equal(nodes.some((node) => hasClass(node, 'ct-control-hint')), false, 'no stop hint after the stop')

  // A web lease paints the same native glow since 3.16.8, so the in-page rim is
  // the fallback for both lanes now — only a host without the window draws it.
  const webGlow = {
    control: { active: true, scope: 'web', stopped: false, stopHotkey: 'Ctrl+Shift+E' },
    computer: { supported: true, overlay: { running: true, error: '' } },
  }
  plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([webGlow, false])))
  nodes = collect(plugin.__test.control.overlay({ t: (key) => key }))
  assert.equal(nodes.some((node) => hasClass(node, 'ct-control-edge')), false, 'the native glow also outlines a web lease')

  // A desktop lease is outlined by the native screen-wide glow. The rim is a
  // fallback for a host that cannot draw that window at all — not for the few
  // seconds the helper is still starting, which used to flash a DSH-only frame.
  const desktopGlow = {
    control: { active: true, scope: 'desktop', stopped: false, stopHotkey: 'Ctrl+Shift+E' },
    computer: { supported: true, overlay: { running: true, error: '' }, worker: { running: true } },
  }
  plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([desktopGlow, false])))
  nodes = collect(plugin.__test.control.overlay({ t: (key) => key }))
  assert.equal(nodes.some((node) => hasClass(node, 'ct-control-edge')), false, 'the native glow replaces the in-page rim')
  assert.ok(nodes.some((node) => hasClass(node, 'ct-control-pill')), 'the pill stays available in the page')

  const desktopStarting = {
    control: { active: true, scope: 'desktop', stopped: false, stopHotkey: 'Ctrl+Shift+E' },
    computer: { supported: true, overlay: { running: false, error: '' } },
  }
  plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([desktopStarting, false])))
  nodes = collect(plugin.__test.control.overlay({ t: (key) => key }))
  assert.equal(nodes.some((node) => hasClass(node, 'ct-control-edge')), false, 'a starting helper must not flash a DSH-only rim')

  const desktopBroken = {
    control: { active: true, scope: 'desktop', stopped: false, stopHotkey: 'Ctrl+Shift+E' },
    computer: { supported: true, overlay: { running: false, error: 'WPF unavailable' } },
  }
  plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([desktopBroken, false])))
  nodes = collect(plugin.__test.control.overlay({ t: (key) => key }))
  assert.ok(nodes.some((node) => hasClass(node, 'ct-control-edge')), 'a failed glow falls back to the in-page rim')

  const desktopUnsupported = {
    control: { active: true, scope: 'desktop', stopped: false, stopHotkey: 'Ctrl+Shift+E' },
    computer: { supported: false },
  }
  plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact([desktopUnsupported, false])))
  nodes = collect(plugin.__test.control.overlay({ t: (key) => key }))
  assert.ok(nodes.some((node) => hasClass(node, 'ct-control-edge')), 'a non-Windows host keeps the in-page rim')
  assert.match(source, /\.ct-control-layer \{/)
  assert.match(source, /\.ct-control-edge \{/)
  // The in-page rim follows the native glow: no hard border line, no rounded
  // frame, just stacked inset shadows that reach the viewport edges.
  const edge = source.match(/\.ct-control-edge \{([^}]*)\}/)
  assert.ok(edge, 'the in-page rim keeps its rule')
  const edgeCss = edge[1].replace(/\/\*[\s\S]*?\*\//g, '')
  assert.equal(/border:\s*2px solid/.test(edgeCss), false, 'no hard border line')
  assert.equal(/border-radius\s*:/.test(edgeCss), false, 'the frame is square')
  assert.match(edgeCss, /inset: 0/)
  assert.match(edgeCss, /inset 0 0 44px/)
  assert.match(source, /\.ct-control-hint \{/)
  assert.match(source, /\.ct-audit-row \{/)
})

/** A minimal DOM node for the in-page probe tests. */
function appTestElement(overrides) {
  const element = {
    tagName: 'DIV',
    id: '',
    className: '',
    children: [],
    innerText: '',
    textContent: '',
    getAttribute: () => '',
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 100, height: 30 }),
    querySelector: () => null,
    contains: () => false,
    scrollIntoView() {},
    ...(overrides || {}),
  }
  return element
}

function appTestPage() {
  const button = appTestElement({
    tagName: 'BUTTON',
    className: 'ct-btn',
    innerText: '生成提案',
    click() {
      button.clicks = (button.clicks || 0) + 1
    },
  })
  const root = appTestElement({
    className: 'ct-page',
    children: [button],
    querySelector(selector) {
      return selector === '.ct-btn' ? button : null
    },
    contains(node) {
      return node === button
    },
  })
  return {
    button,
    root,
    document: { querySelector: (selector) => (selector === '.ct-page' ? root : null) },
  }
}

test('the in-page probe drives the panel without a mouse and refuses escapes', async () => {
  const page = appTestPage()
  const { module } = loadClient({ document: page.document })
  const plugin = module.factory((specifier) => (specifier === 'react-dom'
    ? { createPortal: (node) => node }
    : fakeReact(null)))
  const probe = plugin.__test.appTest
  assert.equal(probe.root, '.ct-page')
  assert.equal(probe.panelId, 'compression-tiers')
  // open selects the main panel through the official layout service
  let selected = ''
  const opened = await probe.run({ action: 'open', args: {} }, { layout: { selectPanel(id) { selected = id } } }, null)
  assert.equal(opened.opened, true)
  assert.equal(selected, 'compression-tiers')
  // a click inside the panel runs the real DOM click, no pointer involved
  const clicked = await probe.run({ action: 'click', args: { selector: '.ct-btn' } }, { layout: {} }, null)
  assert.equal(clicked.clicked, true)
  assert.equal(page.button.clicks, 1)
  assert.match(clicked.text, /生成提案/)
  // snapshot is a bounded outline that carries boxes and leaf text
  const snapshot = await probe.run({ action: 'snapshot', args: {} }, { layout: {} }, null)
  assert.ok(snapshot.nodes >= 2)
  assert.match(snapshot.text, /div\.ct-page/)
  assert.match(snapshot.text, /button\.ct-btn "生成提案"/)
  assert.equal(snapshot.tree.box.width, 100)
  // align compares real boxes and names the edge that drifts
  const meta = appTestElement({
    tagName: 'SPAN',
    className: 'ct-meta',
    getBoundingClientRect: () => ({ left: 40, top: 50, width: 60, height: 20 }),
  })
  page.root.querySelector = (selector) => {
    if (selector === '.ct-meta') return meta
    if (selector === '.ct-btn') return page.button
    return null
  }
  page.root.contains = (node) => node === page.button || node === meta
  const aligned = await probe.run({ action: 'align', args: { selectors: ['.ct-btn', '.ct-meta'], tolerance: 1 } }, { layout: {} }, null)
  assert.equal(aligned.alignment.left.aligned, false)
  assert.equal(aligned.alignment.left.expected, 10)
  assert.ok(aligned.deviations.some((item) => item.edge === 'left' && item.selector === '.ct-meta' && item.delta === 30))
  assert.equal(aligned.alignment.centerX.aligned, false)
  assert.equal(aligned.boxes.length, 2)
  assert.match(aligned.text, /left：✗/)
  // anything the panel does not contain is refused
  const outsider = appTestElement({ tagName: 'A', className: 'host' })
  page.root.querySelector = () => outsider
  page.root.contains = () => false
  await assert.rejects(
    probe.run({ action: 'read', args: { selector: '.host' } }, { layout: {} }, null),
    /escapes the panel/,
  )
  // console returns what the driver captured
  const logs = await probe.run({ action: 'console', args: {} }, { layout: {} }, { entries: [{ level: 'error', text: 'boom' }] })
  assert.match(logs.text, /\[error\] boom/)
})

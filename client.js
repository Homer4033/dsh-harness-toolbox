window.__ModuleLoader__.load({
  id: 'dsh-harness-toolbox',
  factory(require) {
    const React = require('react')
    let ReactDOM = null
    try {
      ReactDOM = require('react-dom')
    } catch {
      ReactDOM = null
    }
    const h = React.createElement
    const NS = 'compressionTiers'
    const LEVELS = ['gentle', 'light', 'standard', 'aggressive', 'max']
    const API = '/compression-tiers/api/settings'
    const RULES_API = '/compression-tiers/api/rules'
    const WORKSPACE_RULES_API = '/compression-tiers/api/workspace-rules'
    const GH_API = '/compression-tiers/api/github'
    const GH_AUTH_API = '/compression-tiers/api/github/auth'
    const GH_NETWORK_API = '/compression-tiers/api/github/network'
    const GH_ONLINE_API = '/compression-tiers/api/github/online'
    const GH_BINDING_API = '/compression-tiers/api/github/binding'
    const COMPONENTS_API = '/compression-tiers/api/components'
    const MODELS_API = '/compression-tiers/api/models'
    const TOOLS_API = '/compression-tiers/api/tools'
    const USAGE_API = '/compression-tiers/api/usage'
const MEMORY_API = '/compression-tiers/api/memory'
const DREAM_API = '/compression-tiers/api/memory/dream'
const CONTROL_API = '/compression-tiers/api/control'
    const BACKUP_API = '/compression-tiers/api/backup'
    const KEYS_API = '/compression-tiers/api/keys'
    const TRASH_API = '/compression-tiers/api/session-purge'
    const APP_TEST_API = '/compression-tiers/api/app-test'
    const APP_TEST_PANEL_ID = 'compression-tiers'
    const APP_TEST_ROOT = '.ct-page'
    const VENDOR_BASE = '/compression-tiers/vendor/'
const PLUGIN_VERSION = '3.24.1'
    // Desktop control is frozen (3.21.0): the official Computer Use bundle owns
    // it now, so the panel keeps no computer page and the host registers no
    // `computer_use` tool. The page component stays in this file so thawing is
    // the same one-constant change as the host half (`src/computer.js`).
    const COMPUTER_CONTROL_FROZEN = true
    // `conversation.input.dock` is a list slot rendered top-to-bottom by
    // ascending `order`. Rows that belong to the conversation itself stay
    // closest to the input card: the agent's todo/task bar (`todo`, order 0),
    // the worktree strip (`forge-panel.worktree`, 5), the goal bar (`goal`,
    // 10) and the queue (`queue`, 20). A plugin row comes after the host's own
    // UI, so this one takes a negative sentinel and renders above all of them.
    // Up-to-bottom with a task bar: 仓库栏和试管 → 任务栏 → 输入卡; without a
    // task bar the row sits directly above the input card.
    const DOCK_ORDER_FIRST = -1000
    // 2.8.2 has no appearance page. The plugin follows the host scheme with one
    // pair of skins — 深空黑曜 on DSH's dark theme, 白昼冷晶 (upstream Obsidian
    // Prism's white) on its light one — and the art layer stays on.
    const APPEARANCE = { palette: 'auto', motion: 'full', art: true }

    /**
     * Whole-app accents, as opposed to this plugin's own `.ct-skin` surfaces.
     *
     * DSH's theme service composes `overrideTokens(source, tokens)` layers on top
     * of the active theme. Since 3.23.1 the plugin only supplies labels, links,
     * state and chart accents; every background, border, button, card, menu,
     * elevation and interactive-surface token stays the host's own native value
     * (see `NATIVE_SKIN_PREFIXES` / `NATIVE_SKIN_KEYS`). The host service picks
     * the { light, dark } half matching the active scheme; no palette pins it.
     */
    const SKIN_FAMILIES = {
      cool: {
        dark: {
          '--dsw-alias-bg-base': '#0a0a0c',
          '--dsw-alias-bg-layer-1': '#101013',
          '--dsw-alias-bg-layer-2': '#17171b',
          '--dsw-alias-bg-layer-3': '#202026',
          '--dsw-alias-bg-module-platform': '#292930',
          '--dsw-alias-bg-overlay': 'rgba(8, 8, 11, 0.72)',
          '--dsw-alias-bg-mask-1': 'rgba(0, 0, 0, 0.28)',
          '--dsw-alias-bg-mask-2': 'rgba(0, 0, 0, 0.44)',
          '--dsw-alias-bg-mask-3': 'rgba(0, 0, 0, 0.6)',
          '--dsw-alias-bg-skeleton': '#1d1d22',
          '--dsw-alias-border-l1': 'rgba(255, 255, 255, 0.06)',
          '--dsw-alias-border-l2': 'rgba(255, 255, 255, 0.1)',
          '--dsw-alias-border-l3': 'rgba(255, 255, 255, 0.18)',
          '--dsw-alias-border-l4': 'rgba(255, 255, 255, 0.26)',
          '--dsw-alias-border-selected': '#8fa6ff',
          '--dsw-alias-label-primary': '#f4f5f9',
          '--dsw-alias-label-secondary': '#c3c8d4',
          '--dsw-alias-label-tertiary': '#8a91a0',
          '--dsw-alias-label-caption': '#7b8494',
          '--dsw-alias-label-dimmed': '#6c7484',
          '--dsw-alias-label-on-color': '#0a0a0c',
          '--dsw-alias-link': '#8fb4ff',
          '--dsw-alias-interactive-bg-hover': 'rgba(255, 255, 255, 0.08)',
          '--dsw-alias-interactive-bg-active': 'rgba(255, 255, 255, 0.12)',
          '--dsw-alias-interactive-bg-hover-solid': '#2a2a31',
          '--dsw-alias-button-primary-fill': '#6f9bff',
          '--dsw-alias-button-primary-hover': '#86adff',
          '--dsw-alias-button-contrast-fill': '#f4f5f9',
          '--dsw-alias-button-elevated-fill': '#26262c',
          '--dsw-alias-button-tool-bar-fill': 'rgba(255, 255, 255, 0.06)',
          '--dsw-alias-button-tool-bar-hover': 'rgba(255, 255, 255, 0.12)',
          '--dsw-alias-card-fill': 'rgba(32, 32, 38, 0.66)',
          '--dsw-alias-card-fill-hover': 'rgba(41, 41, 48, 0.78)',
          '--dsw-alias-settings-card-fill': 'rgba(23, 23, 27, 0.72)',
          '--dsw-alias-settings-card-stroke': 'rgba(255, 255, 255, 0.14)',
          '--dsw-alias-menu-group-header-fill': 'rgba(255, 255, 255, 0.04)',
          '--dsw-alias-state-business-primary': '#6f9bff',
          '--dsw-alias-state-success-primary': '#4ec9a0',
          '--dsw-alias-state-success-secondary': 'rgba(78, 201, 160, 0.16)',
          '--dsw-alias-state-warn-primary': '#f0b45c',
          '--dsw-alias-state-warn-secondary': 'rgba(240, 180, 92, 0.16)',
          '--dsw-alias-state-error-primary': '#ff7b72',
          '--dsw-alias-state-error-secondary': 'rgba(255, 123, 114, 0.16)',
          '--dsw-alias-state-done-primary': '#6f9bff',
          '--dsw-alias-state-idle-primary': '#8a91a0',
          '--dsw-alias-chart-system': '#6f9bff',
          '--dsw-alias-chart-tools': '#b18cff',
          '--dsw-alias-chart-messages': '#5fd0c8',
          '--dsw-alias-markdown-code-block': '#101013',
          '--dsw-alias-markdown-code-block-banner': '#1a1a1f',
          '--dsw-alias-markdown-inline-code': 'rgba(255, 255, 255, 0.08)',
          '--dsw-alias-markdown-citation': 'rgba(111, 155, 255, 0.16)',
          '--dsw-alias-markdown-tag': 'rgba(255, 255, 255, 0.08)',
          '--dsw-specific-sidebar-fill': '#101013',
          '--dsw-specific-sidebar-glass-fill': 'rgba(23, 23, 27, 0.7)',
          '--dsw-specific-sidebar-glass-hover': 'rgba(32, 32, 38, 0.82)',
          '--dsw-specific-sidebar-nav-item-active': 'rgba(111, 155, 255, 0.16)',
          '--dsw-specific-sidebar-nav-item-active-accent': '#6f9bff',
          '--dsw-specific-sidebar-tint': 'rgba(111, 155, 255, 0.06)',
          '--dsw-specific-bubble': 'rgba(32, 32, 38, 0.92)',
          '--dsw-specific-bubble-highlight': 'rgba(255, 255, 255, 0.06)',
          '--dsw-specific-menu': '#202026',
          '--dsw-specific-input-major': '#17171b',
          '--dsw-specific-selector': '#202026',
          '--dsw-specific-tip': 'rgba(255, 255, 255, 0.06)',
          '--dsw-alias-tooltip-bg': '#2b2b33',
          '--dsw-alias-tooltip-label': '#f4f5f9',
          '--dsw-alias-tooltip-key-bg': 'rgba(255, 255, 255, 0.1)',
          '--dsw-alias-toast-bg': '#2b2b33',
          '--dsw-alias-toast-label': '#f4f5f9',
          '--dsw-alias-toast-action': '#8fb4ff',
          '--dsw-alias-scrollbar-bg-l1': 'rgba(255, 255, 255, 0.06)',
          '--dsw-alias-scrollbar-hover-l1': 'rgba(255, 255, 255, 0.18)',
          '--dsw-focus-ring-color': '#8fa6ff',
          '--dsw-elevation-panel': '0 28px 64px rgba(0, 0, 0, 0.5)',
          '--dsw-elevation-prominent': '0 20px 48px rgba(0, 0, 0, 0.45)',
          '--dsw-elevation-soft': '0 8px 24px rgba(0, 0, 0, 0.32)',
          '--dsw-elevation-stroke': '1px solid rgba(255, 255, 255, 0.14)',
        },
        light: {
          '--dsw-alias-bg-base': '#f4f7fb',
          '--dsw-alias-bg-layer-1': '#e9eff8',
          '--dsw-alias-bg-layer-2': '#eef3fa',
          '--dsw-alias-bg-layer-3': '#ffffff',
          '--dsw-alias-bg-module-platform': '#e8eef6',
          '--dsw-alias-bg-overlay': 'rgba(244, 247, 251, 0.82)',
          '--dsw-alias-bg-mask-1': 'rgba(15, 23, 42, 0.12)',
          '--dsw-alias-bg-mask-2': 'rgba(15, 23, 42, 0.2)',
          '--dsw-alias-bg-mask-3': 'rgba(15, 23, 42, 0.32)',
          '--dsw-alias-bg-skeleton': '#e6edf7',
          '--dsw-alias-border-l1': 'rgba(15, 23, 42, 0.055)',
          '--dsw-alias-border-l2': 'rgba(15, 23, 42, 0.11)',
          '--dsw-alias-border-l3': 'rgba(15, 23, 42, 0.15)',
          '--dsw-alias-border-l4': 'rgba(15, 23, 42, 0.22)',
          '--dsw-alias-border-selected': '#2563eb',
          '--dsw-alias-label-primary': '#0f172a',
          '--dsw-alias-label-secondary': '#334155',
          '--dsw-alias-label-tertiary': '#4b5b73',
          '--dsw-alias-label-caption': '#556682',
          '--dsw-alias-label-dimmed': '#596880',
          '--dsw-alias-label-on-color': '#ffffff',
          '--dsw-alias-link': '#1d4ed8',
          '--dsw-alias-interactive-bg-hover': 'rgba(15, 23, 42, 0.06)',
          '--dsw-alias-interactive-bg-active': 'rgba(15, 23, 42, 0.1)',
          '--dsw-alias-interactive-bg-hover-solid': '#e9eff8',
          '--dsw-alias-button-primary-fill': '#2563eb',
          '--dsw-alias-button-primary-hover': '#3b82f6',
          '--dsw-alias-button-contrast-fill': '#0f172a',
          '--dsw-alias-button-elevated-fill': '#ffffff',
          '--dsw-alias-button-tool-bar-fill': 'rgba(15, 23, 42, 0.05)',
          '--dsw-alias-button-tool-bar-hover': 'rgba(15, 23, 42, 0.1)',
          '--dsw-alias-card-fill': 'rgba(255, 255, 255, 0.975)',
          '--dsw-alias-card-fill-hover': '#ffffff',
          '--dsw-alias-settings-card-fill': 'rgba(255, 255, 255, 0.96)',
          '--dsw-alias-settings-card-stroke': 'rgba(15, 23, 42, 0.15)',
          '--dsw-alias-menu-group-header-fill': 'rgba(15, 23, 42, 0.04)',
          '--dsw-alias-state-business-primary': '#2563eb',
          '--dsw-alias-state-success-primary': '#059669',
          '--dsw-alias-state-success-secondary': 'rgba(5, 150, 105, 0.14)',
          '--dsw-alias-state-warn-primary': '#d97706',
          '--dsw-alias-state-warn-secondary': 'rgba(217, 119, 6, 0.14)',
          '--dsw-alias-state-error-primary': '#dc2626',
          '--dsw-alias-state-error-secondary': 'rgba(220, 38, 38, 0.14)',
          '--dsw-alias-state-done-primary': '#2563eb',
          '--dsw-alias-state-idle-primary': '#4b5b73',
          '--dsw-alias-chart-system': '#2563eb',
          '--dsw-alias-chart-tools': '#7c3aed',
          '--dsw-alias-chart-messages': '#059669',
          '--dsw-alias-markdown-code-block': '#f8fafc',
          '--dsw-alias-markdown-code-block-banner': '#eef3fa',
          '--dsw-alias-markdown-inline-code': 'rgba(15, 23, 42, 0.06)',
          '--dsw-alias-markdown-citation': 'rgba(37, 99, 235, 0.12)',
          '--dsw-alias-markdown-tag': 'rgba(15, 23, 42, 0.06)',
          '--dsw-specific-sidebar-fill': '#e8eef6',
          '--dsw-specific-sidebar-glass-fill': 'rgba(255, 255, 255, 0.72)',
          '--dsw-specific-sidebar-glass-hover': 'rgba(255, 255, 255, 0.88)',
          '--dsw-specific-sidebar-nav-item-active': 'rgba(37, 99, 235, 0.12)',
          '--dsw-specific-sidebar-nav-item-active-accent': '#2563eb',
          '--dsw-specific-sidebar-tint': 'rgba(37, 99, 235, 0.06)',
          '--dsw-specific-bubble': 'rgba(255, 255, 255, 0.97)',
          '--dsw-specific-bubble-highlight': 'rgba(15, 23, 42, 0.05)',
          '--dsw-specific-menu': '#ffffff',
          '--dsw-specific-input-major': '#f8fafc',
          '--dsw-specific-selector': '#eef3fa',
          '--dsw-specific-tip': 'rgba(15, 23, 42, 0.05)',
          '--dsw-alias-tooltip-bg': '#0f172a',
          '--dsw-alias-tooltip-label': '#f8fafc',
          '--dsw-alias-tooltip-key-bg': 'rgba(255, 255, 255, 0.16)',
          '--dsw-alias-toast-bg': '#0f172a',
          '--dsw-alias-toast-label': '#f8fafc',
          '--dsw-alias-toast-action': '#93c5fd',
          '--dsw-alias-scrollbar-bg-l1': 'rgba(15, 23, 42, 0.16)',
          '--dsw-alias-scrollbar-hover-l1': 'rgba(15, 23, 42, 0.3)',
          '--dsw-focus-ring-color': '#2563eb',
          '--dsw-elevation-panel': '0 10px 28px -6px rgba(30, 58, 138, 0.1), 0 1px 3px rgba(15, 23, 42, 0.06)',
          '--dsw-elevation-prominent': '0 12px 32px -10px rgba(15, 23, 42, 0.14), 0 2px 6px -2px rgba(15, 23, 42, 0.06)',
          '--dsw-elevation-soft': '0 4px 12px -4px rgba(15, 23, 42, 0.15), 0 1px 2px rgba(15, 23, 42, 0.06)',
          '--dsw-elevation-stroke': '1px solid rgba(15, 23, 42, 0.12)',
        },
      },
    }
    /**
     * One skin pair. The ramp's light half is 白昼冷晶, rebuilt from upstream
     * Obsidian Prism's light theme (#F4F7FB ground, #FFF cards, #2563EB accent);
     * the dark half is 深空黑曜. The host theme service picks by the active
     * scheme, so DSH's own 深色 / 亮色 switch is the only control.
     */
    // Native DSH appearance wins for these surfaces. The SKIN_FAMILIES literals
    // keep their historical colours as a data source, but skinSpec() must never
    // override the host's background, border, button, card, menu or elevation
    // tokens again: buttons and backgrounds are native DSH appearance.
    const NATIVE_SKIN_PREFIXES = [
      '--dsw-alias-bg-',
      '--dsw-alias-border-',
      '--dsw-alias-button-',
      '--dsw-alias-card-',
      '--dsw-alias-interactive-bg-',
      '--dsw-alias-markdown-',
      '--dsw-alias-menu-group-header-fill',
      '--dsw-alias-scrollbar-',
      '--dsw-alias-settings-card-',
      '--dsw-alias-toast-',
      '--dsw-alias-tooltip-',
      '--dsw-elevation-',
    ]
    const NATIVE_SKIN_KEYS = new Set([
      '--dsw-specific-bubble',
      '--dsw-specific-bubble-highlight',
      '--dsw-specific-input-major',
      '--dsw-specific-menu',
      '--dsw-specific-selector',
      '--dsw-specific-sidebar-fill',
      '--dsw-specific-sidebar-glass-fill',
      '--dsw-specific-sidebar-glass-hover',
      '--dsw-specific-sidebar-nav-item-active',
      '--dsw-specific-sidebar-tint',
      '--dsw-specific-tip',
    ])
    function isNativeAppearanceToken(name) {
      return NATIVE_SKIN_KEYS.has(name) || NATIVE_SKIN_PREFIXES.some((prefix) => name.startsWith(prefix))
    }

    const SKIN_PALETTES = { auto: { family: 'cool' } }

    /** The one skin as the { light, dark } pairs the theme service requires. */
    function skinSpec(palette) {
      const meta = SKIN_PALETTES[palette || 'auto']
      if (!meta) return null
      const family = SKIN_FAMILIES[meta.family]
      const tokens = {}
      for (const name of Object.keys(family.dark)) {
        if (isNativeAppearanceToken(name)) continue
        tokens[name] = { light: family.light[name], dark: family.dark[name] }
      }
      return { id: 'auto', tokens }
    }

    /**
     * The theme service is optional: when it is missing (older host) this plugin
     * still works, only the whole-app repaint is skipped. `overrideTokens` is
     * imperative and returns its own disposer, so the runtime keeps one layer at
     * a time and swaps it when the palette changes.
     */
    const skinRuntime = { theme: null, palette: 'auto', applied: null, dispose: null }

    function dropSkin() {
      const dispose = skinRuntime.dispose
      skinRuntime.dispose = null
      skinRuntime.applied = null
      if (typeof dispose === 'function') {
        try { dispose() } catch { /* the host may already be gone */ }
      }
    }

    function paintSkin() {
      const theme = skinRuntime.theme
      if (!theme || typeof theme.overrideTokens !== 'function') return
      if (skinRuntime.applied === skinRuntime.palette) return
      dropSkin()
      const spec = skinSpec(skinRuntime.palette)
      if (!spec) return
      try {
        skinRuntime.dispose = theme.overrideTokens('compression-tiers', spec.tokens)
        skinRuntime.applied = spec.id
      } catch {
        // A rejected layer must not take the panel down with it.
        skinRuntime.dispose = null
        skinRuntime.applied = null
      }
    }

    /** Repaint the whole app with the auto skin (the host scheme picks a half). */
    function setSkinPalette() {
      skinRuntime.palette = 'auto'
      paintSkin()
    }

    /**
     * The theme art (background wash, bubbles, hairlines, slim scrollbars) is
     * painted by our own stylesheet, so it needs a hook on <body>: which palette
     * is on, and whether the art layer is allowed. Both live under `data-ct-*`
     * so they cannot collide with a host attribute; 2.8.2 writes them once and
     * never flips them back to `off`.
     */
    function applyOptics() {
      if (typeof document === 'undefined' || !document.body
        || typeof document.body.setAttribute !== 'function') return null
      document.body.setAttribute('data-ct-palette', APPEARANCE.palette)
      document.body.setAttribute('data-ct-art', 'on')
      document.body.setAttribute('data-ct-motion', APPEARANCE.motion)
      return { palette: APPEARANCE.palette, art: true }
    }

    /**
     * A palette never moves the host theme: both install every mode, so flipping
     * DSH's light/dark keeps the chosen skin instead of fighting it.
     */
    // The UMD module vendored from Obsidian Prism. A classic <script> tag keeps
    // client.js from having to carry its ~75KB or use eval; it is loaded the
    // first time the vial window opens.
    const VENDOR_SCRIPTS = {
      vial: { file: 'vial-core.js', global: '__agVialCore', pending: null },
    }
    // Host context budget: the same 65,536-token reserve the official
    // compaction-basic engine applies.
    const CONTEXT_HEADROOM = 65536

    /**
     * The rows the component panel always renders, in this order. The payload
     * fills in state, path and progress; the list itself is fixed so a slow or
     * failed load still shows every button (disabled) instead of an empty panel.
     */
    const COMPONENT_ROWS = [
      { id: 'gh', name: 'GitHub CLI' },
      { id: 'git', name: 'git' },
      { id: 'ffmpeg', name: 'ffmpeg' },
      { id: 'python', name: 'Python' },
      { id: 'uv', name: 'uv' },
      { id: 'comfyui', name: 'ComfyUI' },
      { id: 'comfy-mcp', name: 'ComfyUI MCP' },
    ]

    /**
     * Local models. The row list is fixed like the component rows, so a slow or
     * failed status call still shows the model with a disabled button; the
     * payload only fills in state, size and progress.
     */
    const MODEL_ROWS = [
      { id: 'flux2-klein-4b', name: 'FLUX.2 [klein] 4B' },
      { id: 'deepseek-v4-pro-qwen3.5-9b-heretic-gguf', name: 'DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic' },
      { id: 'qwen4-35b-a3b-uncensored-gguf', name: 'Qwen4-35B-A3B-Uncensored' },
    ]

    /**
     * The panel is a small shell: one navigation rail, one page at a time.
     * Every page stays in the rail even before its data arrives; the page
     * itself says what is missing.
     */
    const SECTIONS = [
      { id: 'levels', navLabel: 'navLevels', icon: 'M3 4.5h10M3 8h7M3 11.5h4' },
      { id: 'memory', navLabel: 'navMemory', icon: 'M2.5 3.5h5.5v9H2.5zM8 3.5h5.5v9H8zM4 6h2.5M4 8h2.5M9.5 6H12M9.5 8H12' },
      { id: 'rules', navLabel: 'navRules', icon: 'M4 2.5h5.5L12.5 5.5v8H4zM9.5 2.5v3h3M6 8h4M6 10.5h3' },
      { id: 'components', navLabel: 'navComponents', icon: 'M6 2.5h4v3H6zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z' },
      { id: 'github', navLabel: 'navGithub', icon: 'M8 2.5a5.5 5.5 0 0 0-1.7 10.7c.3.1.4-.1.4-.3v-1c-1.5.3-1.9-.7-1.9-.7-.2-.6-.6-.8-.6-.8-.5-.3 0-.3 0-.3.5 0 .8.5.8.5.5.9 1.3.6 1.6.5 0-.4.2-.6.3-.7-1.2-.1-2.5-.6-2.5-2.7 0-.6.2-1.1.5-1.5-.1-.1-.2-.7 0-1.4 0 0 .5-.2 1.5.5a5 5 0 0 1 2.8 0c1-.7 1.5-.5 1.5-.5.3.7.1 1.3.1 1.4.3.4.5.9.5 1.5 0 2.1-1.3 2.6-2.5 2.7.2.2.4.5.4 1v1.5c0 .2.1.4.4.3A5.5 5.5 0 0 0 8 2.5z' },
      { id: 'computer', navLabel: 'navComputer', icon: 'M2.5 4.5h11v6.5h-11zM6 13.5h4M8 11v2.5' },
      { id: 'keys', navLabel: 'navKeys', icon: 'M10.5 2.5a3 3 0 1 0-2.6 4.5L3 12v1.5h2.5l1-1v-1h1v-1h1l1.4-1.4a3 3 0 0 0 1.6-4.1zM11 5.5h.01' },
      { id: 'backup', navLabel: 'navBackup', icon: 'M3 2.5h10v2.5H3zM2.5 6.5h11v7h-11zM8 8v3.5M6.5 10.5L8 12l1.5-1.5' },
    ].filter((section) => !(COMPUTER_CONTROL_FROZEN && section.id === 'computer'))

    const DICTIONARIES = {
      zh: {
        sectionLabel: '压缩分档',
        title: '压缩分档与综合工作台',
        levelsAria: '压缩档位',
        navAria: '面板分页',
        navLevels: '档位',
        navMemory: '记忆',
        navRules: '规则',
        navComponents: '模型和组件',
        navGithub: 'GitHub',
        vialTitle: '上下文试管',
        vialAria: '上下文占用',
        vialUsed: '已用',
        vialWindow: '窗口',
        vialThreshold: '压缩阈值',
        vialRetain: '保留原文',
        vialUntil: '距阈值',
        vialLevel: '当前档位',
        vialSystem: '系统',
        vialTools: '工具',
        vialMessages: '对话',
        heatTitle: '活跃轨迹',
        heatDays: '个活跃日',
        heatSessions: '个会话',
        heatTokens: 'Tokens',
        heatLead: '累计',
        heatHeroNote: '（近 {weeks} 周）',
        heatPeak: '单日峰值',
        heatStreak: '连续活跃 {days} 天',
        heatWindow: '窗口 {first} – {last}',
        heatRangeGroup: '统计窗口',
        heatRange7d: '7天',
        heatRange30d: '30天',
        heatRangeAll: '全部',
        heatModels: '模型用量',
        heatModelNote: '按会话归属',
        heatUnknownModel: '未记录模型',
        heatNoModels: '这个窗口里还没有带模型的会话',
        vialUsage: '本会话用量',
        vialUsageCache: '缓存命中',
        vialUsageSpeed: '生成速度',
        vialUsageTurns: '轮 / 步',
        vialUnavailable: '读不到上下文用量',
        vialLoading: '读取中…',
        vialClose: '关闭',
        effortAria: '推理等级',
        effortFailed: '切换失败：',
        levelsTitle: '档位',
        ghScopesLabel: '授权范围',
        ghScopesNone: '未报告',
        levelGentle: '极轻',
        levelLight: '轻量',
        levelStandard: '标准',
        levelAggressive: '积极',
        levelMax: '最大',
        auto: '自动 ',
        retain: '留 ',
        sep: '：',
        currentLabel: '当前档位',
        applying: '正在切换…',
        applied: '已切换为',
        loadFailed: '读取设置失败：',
        applyFailed: '切换失败：',
        loading: '正在读取…',
        engines: '压缩引擎',
        lastCompact: '上次压缩',
        lastCompactSummary: '上次压缩摘要',
        never: '暂无',
        settingsPath: '设置文件',
        rulesTitle: '全局规则',
        rulesLabel: '规则内容',
        rulesPlaceholder: '例如：回答用中文；改动前先读 AGENTS.md。',
        rulesSave: '保存',
        rulesSaving: '保存中…',
        rulesSaved: '已保存。',
        rulesLoadFailed: '读取失败：',
        rulesSaveFailed: '保存失败：',
        rulesChars: '字符',
        rulesPathLabel: '文件',
        rulesLoading: '读取中…',
        rulesMissing: '不存在，保存后创建。',
        workspaceRulesTitle: '工作区规则',
        workspaceNone: '目前无工作区',
        workspaceSelectLabel: '工作区',
        memoryTitle: '记忆',
        memoryWorkspaceLabel: '记忆工作区',
        memoryNone: '目前无工作区',
        memoryDir: '记忆目录',
        memoryEntries: '条目',
        memoryIndex: '索引',
        memoryPromises: '承诺',
        memoryPromiseOpen: '未决',
        memoryPromiseOverdue: '逾期',
        memoryPromiseDone: '完成',
        memoryPromiseDropped: '放弃',
        memoryDrift: '漂移',
        memoryEvidenceMissing: '证据缺失',
        memoryExpired: '过期',
        memoryDuplicates: '近重复',
        memoryConflicts: '矛盾',
        memoryQuarantine: '隔离区',
        memoryRecent: '最近记忆',
        memoryNoEntries: '还没有记忆条目',
        memoryOver: '超限',
        memoryForeign: '外部写入',
        memoryReload: '重新检测',
        memoryDream: '生成提案',
        memoryBusy: '处理中…',
        memoryDone: '已更新',
        memoryFailed: '操作失败：',
        memoryLoadFailed: '读取记忆失败：',
        memoryProposalsTitle: '提案',
        memoryProposals: '待处理提案',
        memoryProposalEmpty: '没有待处理提案',
        memoryProposalAccepted: '已接受',
        memoryProposalRejected: '已驳回',
        memoryProposalSkipped: '跳过',
        memoryProposalMerge: '合并',
        memoryProposalRetire: '退役',
        memoryProposalConflict: '矛盾',
        memoryProposalSimilarity: '相似度',
        memoryProposalImportance: '重要度',
        memoryProposalDays: '天',
        memoryProposalKeep: '保留',
        memoryProposalDrop: '退役',
        memoryProposalAccept: '接受',
        memoryProposalReject: '驳回',
        memoryProposalCounts: '已接受 / 已驳回',
        memoryDreamTitle: '夜间做梦',
        memoryDreamEnabled: '已启用',
        memoryDreamDisabled: '已停用',
        memoryDreamEnable: '启用',
        memoryDreamDisable: '停用',
        memoryDreamInterval: '间隔（小时）',
        memoryDreamNext: '下次',
        memoryDreamLast: '上次',
        memoryDreamNever: '还没运行过',
        memoryDreamRunning: '运行中…',
        memoryDreamSave: '保存计划',
        memoryDreamRun: '立即提案',
        memoryDreamDone: '提案已生成，列表已刷新',
        memoryDreamSaved: '计划已保存',
        memoryDreamClean: '计划没有改动',
        memoryDreamFailed: '夜间做梦失败：',
        memoryDreamRoots: '工作区',
        memoryDreamProposed: '新增提案',
        memoryDreamOpen: '待处理',
        memoryDreamApplied: '自动应用',
        memoryDreamAi: 'AI 工作区',
        memoryDreamFallback: '回退规则',
        memoryDreamCompute: '下次自动运行',
        workspaceRulesLabel: '补充规则（置于 AGENTS.md 开头）',
        workspaceRulesPlaceholder: '例如：本工作区只改 src/；提交前跑测试。',
        workspaceRulesMissing: '不存在，保存后创建。',
        workspaceRulesLoadFailed: '读取失败：',
        workspaceRulesSaveFailed: '保存失败：',
        workspaceRulesSaved: '已保存。',
        componentsTitle: '模型和组件',
        componentsListLabel: '组件',
        componentsLoadFailed: '读取组件状态失败：',
        componentsActionFailed: '操作失败：',
        modelsLabel: '本地模型',
        modelsFetching: '正在下载',
        modelsLoadFailed: '读取模型状态失败：',
        modelsActionFailed: '模型下载失败：',
        localModelTitle: '本地推理',
        localModelStart: '启动本地服务',
        localModelStop: '停止本地服务',
        localModelStarting: '正在启动…',
        localModelRunning: '运行中',
        localModelStopped: '已停止',
        localModelFailed: '服务异常',
        localModelNoBinary: '未找到 llama-server，请先安装 llama.cpp',
        localModelMissing: '模型文件未下载完整',
        localModelEndpoint: '端点',
        localModelContext: '上下文',
        localModelProvider: 'DSH 提供方',
        localModelStartFailed: '启动失败：',
        localModelStopFailed: '停止失败：',
        localModelLog: '服务日志',
        localModelRegister: '注册到 DSH',
        localModelUnregister: '移除注册',
        localModelRegistered: '已注册到 DSH',
        localModelUnregistered: '未注册到 DSH',
        localModelNoSettings: '当前 DSH 没有设置服务，无法写入模型路由',
        localModelRegisteredDone: '已注册，模型选择器里会多出这一项',
        localModelUnregisteredDone: '已移除注册',
        localModelRegisterFailed: '注册失败：',
        localModelUnregisterFailed: '移除注册失败：',
        localModelChat: '测试对话',
        localModelChatDone: '对话测试完成：',
        localModelChatFailed: '对话测试失败：',
        localModelChatEmpty: '对话测试没有返回文本',
        toolsPathLabel: '下载目录',
        toolsPathCurrent: '当前目录',
        toolsPathSave: '迁移',
        toolsPathReset: '恢复默认',
        toolsPathSaved: '已迁移。',
        toolsPathInvalid: '需要绝对路径。',
        toolsPathRunning: '下载中，完成后再迁移。',
        toolsPathFailed: '迁移失败：',
        ghAuthTitle: 'GitHub 登录',
        probe: '重新检测',
        openFolder: '打开文件目录',
        openFolderNone: '还没有可打开的目录',
        openFolderDone: '已打开所在文件夹',
        downloadIdle: '下载',
        downloadKeep: '重新下载',
        downloadContinue: '继续下载',
        downloadRetry: '重试',
        downloadRunning: '下载中 ',
        downloadDone: '已安装',
        downloadUnsupported: '当前系统不可用',
        stateMissing: '未安装',
        statePartial: '未完成，可续传',
        stateFailed: '下载失败',
        stateSystem: '系统已安装（PATH）',
        pathLabel: '路径',
        ghAuthUnknown: '正在读取登录状态…',
        ghAuthUnavailable: '不可登录',
        ghLoggedIn: '已登录：',
        ghNotLoggedIn: '未登录',
        ghLogin: '登录 GitHub',
        ghRelogin: '重新登录',
        ghLoginStarting: '正在启动 gh 登录…',
        ghLoginWaiting: '等待授权',
        ghLoginInactive: '未在登录中',
        ghLoginDone: '授权完成，凭据已由 gh 保存。',
        ghLoginFailed: '登录没有完成，可以重试。',
        ghCopy: '复制验证码',
        ghCopied: '已复制验证码',
        ghCopyFailed: '浏览器不允许复制，请手动选中验证码。',
        ghOpenDevice: '打开授权页',
        ghCancel: '取消登录',
        ghLoadFailed: '读取 GitHub CLI 状态失败：',
        ghActionFailed: '操作失败：',
        ghNetwork: '网络体检',
        ghNetworkLabel: '网络',
        ghNetworkDirect: '直连可用',
        ghNetworkProxy: '需走代理',
        ghNetworkProxyDead: '代理不通',
        ghNetworkBlocked: '连不上 GitHub',
        ghNetworkUnknown: '未知',
        ghDnsOff: 'DNS 不是 GitHub 地址',
        ghScopeMissing: '令牌缺少 repo scope，私有仓库推送会失败。',
        toolsNotFound: '未找到',
        toolsManaged: '托管版',
        toolsSystem: '系统 PATH',
        repoSelectLabel: '仓库',
        repoSelectAria: '在线仓库（github_push 的推送目标）',
        repoTitle: 'github_push 默认推送到这个在线仓库',
        repoUnbound: '未绑定',
        repoNone: '不绑定（用 git remote）',
        repoLoading: '读取仓库列表…',
        repoPrivate: '私有',
        repoTruncated: '只列出前 {shown} 个，共 {total} 个',
        repoUnavailable: 'gh 未安装或未登录',
        repoNetwork: '网络不通，读不到仓库',
        repoFailed: '读取仓库失败',
        repoSaveFailed: '保存失败：',
        navComputer: '电脑',
        navBackup: '备份',
        navKeys: 'Key 管理',
        keysTitle: 'Key 管理',
        keysStatus: 'Windows DPAPI · 仅当前用户可解密',
        keysUnavailable: '当前平台不支持 Windows DPAPI；只能查看元数据，不能保存或解密 Key',
        keysFile: '密钥文件',
        keysDefault: '默认',
        keysAlias: '别名',
        keysAliasPlaceholder: '例如 openai-images',
        keysBaseUrl: 'Base URL',
        keysBaseUrlPlaceholder: 'https://api.openai.com/v1',
        keysModel: '模型',
        keysModelPlaceholder: 'gpt-image-1',
        keysApiKey: 'API Key',
        keysApiKeyPlaceholder: 'sk-…',
        keysEditApiKeyPlaceholder: '留空保持原 Key',
        keysSave: '保存 Key',
        keysEdit: '编辑',
        keysSetDefault: '设为默认',
        keysRemove: '删除',
        keysNew: '新建',
        keysSaved: 'Key 已保存',
        keysDefaultSet: '已设为默认 Key',
        keysRemoved: 'Key 已删除',
        keysWorking: '处理中…',
        keysLoadFailed: '读取 Key 管理失败：',
        keysActionFailed: '操作失败：',
        keysEmpty: '还没有保存的 Key',
        keysBusy: '正在处理，请稍候',
        keysAliasInvalid: '别名只能用字母、数字、点、短横线或下划线，最长 32 个字符',
        keysApiKeyRequired: '新增 Key 必须填写 API Key',
        trashEntry: '回收站',
        trashEntryAria: '打开会话回收站',
        trashDialogTitle: '删除会话',
        trashClose: '关闭回收站',
        trashTitle: '会话回收站',
        trashBin: '待删除',
        trashOrphans: '孤儿会话（父会话已不在）',
        trashEmpty: '回收站为空',
        trashNoOrphans: '没有孤儿会话',
        trashLive: '运行中',
        trashSubagents: '隐藏子会话',
        trashForks: '分叉会话',
        trashMove: '删除会话',
        trashRestore: '恢复',
        trashPurge: '立刻删除',
        trashEmptyAll: '清空回收站',
        trashRefresh: '刷新',
        trashConfirmMove: '确认删除',
        trashCancel: '取消',
        trashIncludeSubagents: '连同隐藏子会话一起',
        trashPlanned: '将移出 ',
        trashDirs: ' 个会话目录',
        trashMoved: '已放入回收站；真正删除发生在下次启动 DSH 时',
        trashRestored: '已恢复；重启 DSH 后才能继续对话',
        trashEmptyConfirm: '再点一次「清空回收站」确认',
        trashPurgeConfirm: '再点一次「立刻删除」确认',
        trashEmptied: '已删除',
        trashWorking: '处理中…',
        trashLoadFailed: '读取失败：',
        trashActionFailed: '操作失败：',
        trashTrashRoot: '回收站位置',
        trashSessionsRoot: '会话目录',
        trashSqliteNote: '当前会话存储为 SQLite：会话在数据库里，没有可移动的目录；清空回收站仍可用。',
        computerTitle: '电脑控制',
        computerStatus: '状态',
        computerWorker: '桌面 worker',
        computerWeb: 'Web 测试',
        computerControl: '控制权',
        computerStopHotkey: '停止快捷键',
        computerLease: '租约（分钟）',
        computerAudit: '最近操作',
        computerNoAudit: '还没有操作记录',
        computerSave: '保存设置',
        computerSaved: '已保存。',
        computerLoadFailed: '读取控制状态失败：',
        computerActionFailed: '操作失败：',
        computerUnsupported: '当前系统不可用',
        computerRunning: '运行中',
        computerStopped: '已停止',
        computerActive: '控制中',
        computerIdle: '空闲',
        computerHeadless: '无头',
        computerHeaded: '有窗口',
        controlActive: 'AI 正在控制{scope}',
        controlStopped: 'AI 控制已停止',
        controlWeb: '网页',
        controlDesktop: '电脑',
        controlStop: '停止',
        controlStopHint: '立即停止，并记为人工停止（下一动作需先恢复）',
        controlHint: '按 {hotkey} 中止',
        controlResume: '恢复',
        controlResumeHint: '清除「人工停止」，让下一动作可以继续',
        controlRelease: '释放',
        controlReleaseHint: '只让出当前租约，不记为人工停止（下一个动作会重新取得）',
        backupTitle: '本地备份',
        backupAutoTitle: '自动快照',
        backupAutoOn: '自动快照已开',
        backupAutoOff: '自动快照已关',
        backupAutoEnable: '开启自动快照',
        backupAutoDisable: '关闭自动快照',
        backupAutoHours: '间隔（小时）',
        backupAutoNext: '下次自动',
        backupTurnsOn: '每轮备份已开',
        backupTurnsOff: '每轮备份已关',
        backupTurnsEnable: '开启每轮备份',
        backupTurnsDisable: '关闭每轮备份',
        backupTurnsTitle: '每轮备份',
        backupTurnsKeep: '每会话保留轮数',
        backupTurnsLast: '上次每轮',
        backupTurnsNever: '还没有每轮备份',
        backupTurnsFailed: '失败：',
        backupHeatmap: '热力图文件',
        backupHeatmapFailed: '热力图失败：',
        backupKeep: '快照保留份数',
        backupPathLabel: '备份目录',
        backupPathDefault: '默认目录',
        backupRoot: '当前目录',
        backupLast: '上次快照',
        backupNever: '从未运行',
        backupRunning: '正在备份…',
        backupWorking: '处理中…',
        backupSave: '保存设置',
        backupRun: '立即备份',
        backupOpen: '打开备份目录',
        backupExport: '导出可导入包',
        backupExporting: '正在导出…',
        backupExported: '已导出 ',
        backupExportFailed: '导出失败：',
        backupExportNote: '生成 chat.deepseek.com 导出格式（v3），供实验性「DeepSeek 会话导入」使用；不是恢复路径',
        backupSaved: '设置已保存',
        backupStarted: '已开始备份',
        backupOpened: '已打开备份目录',
        backupClean: '没有未保存的更改',
        backupLoadFailed: '读取备份状态失败：',
        backupActionFailed: '操作失败：',
        backupSnapshots: '快照',
        backupNoSnapshots: '还没有快照',
        backupFiles: '个文件',
        backupLive: '运行中会话',
        backupErrors: '个错误',
        backupReport: '上次结果',
        backupReportOk: '成功',
        backupReportFailed: '失败',
        backupRemoved: '清理',
        backupOpenUnsupported: '当前系统不支持打开目录',
        backupSqliteNote: '当前会话存储为 SQLite：快照只包含注册表、投影缓存和插件设置，不含会话日志；可导入包导出不可用。',
        backupExportSqlite: 'SQLite 会话存储不支持可导入包导出',
      },
      en: {
        sectionLabel: 'Compression tiers',
        title: 'Compression tiers & workbench',
        levelsAria: 'Compression tier',
        navAria: 'Panel sections',
        navLevels: 'Tiers',
        navMemory: 'Memory',
        navRules: 'Rules',
        navComponents: 'Models & components',
        navGithub: 'GitHub',
        vialTitle: 'Context vial',
        vialAria: 'Context used',
        vialUsed: 'Used',
        vialWindow: 'Window',
        vialThreshold: 'Compaction threshold',
        vialRetain: 'Kept verbatim',
        vialUntil: 'Until threshold',
        vialLevel: 'Current tier',
        vialSystem: 'System',
        vialTools: 'Tools',
        vialMessages: 'Conversation',
        heatTitle: 'Active trail',
        heatDays: 'active days',
        heatSessions: 'sessions',
        heatTokens: 'Tokens',
        heatLead: 'Total',
        heatHeroNote: ' (last {weeks} weeks)',
        heatPeak: 'peak day',
        heatStreak: '{days}-day streak',
        heatWindow: 'window {first} – {last}',
        heatRangeGroup: 'Time range',
        heatRange7d: '7d',
        heatRange30d: '30d',
        heatRangeAll: 'All',
        heatModels: 'Model usage',
        heatModelNote: 'by session',
        heatUnknownModel: 'Unknown model',
        heatNoModels: 'No session with a recorded model in this window',
        vialUsage: 'This session',
        vialUsageCache: 'Cache hit',
        vialUsageSpeed: 'Decode speed',
        vialUsageTurns: 'Turns / steps',
        vialUnavailable: 'Context usage is unavailable',
        vialLoading: 'Reading…',
        vialClose: 'Close',
        effortAria: 'Reasoning level',
        effortFailed: 'Switch failed: ',
        levelsTitle: 'Tiers',
        ghScopesLabel: 'Token scopes',
        ghScopesNone: 'not reported',
        levelGentle: 'Gentle',
        levelLight: 'Light',
        levelStandard: 'Standard',
        levelAggressive: 'Aggressive',
        levelMax: 'Max',
        auto: 'Auto ',
        retain: 'keep ',
        sep: ': ',
        currentLabel: 'Current tier',
        applying: 'Switching…',
        applied: 'Switched to',
        loadFailed: 'Could not read the settings: ',
        applyFailed: 'Switch failed: ',
        loading: 'Loading…',
        engines: 'Compaction engines',
        lastCompact: 'Last compaction',
        lastCompactSummary: 'Last compaction summary',
        never: 'none yet',
        settingsPath: 'Settings file',
        rulesTitle: 'Global rules',
        rulesLabel: 'Rules',
        rulesPlaceholder: 'For example: answer in Chinese; read AGENTS.md before a change.',
        rulesSave: 'Save',
        rulesSaving: 'Saving…',
        rulesSaved: 'Saved.',
        rulesLoadFailed: 'Could not read: ',
        rulesSaveFailed: 'Could not save: ',
        rulesChars: 'Characters',
        rulesPathLabel: 'File',
        rulesLoading: 'Loading…',
        rulesMissing: 'missing; saving creates it.',
        workspaceRulesTitle: 'Workspace rules',
        workspaceNone: 'No workspace registered yet',
        workspaceSelectLabel: 'Workspace',
        memoryTitle: 'Memory',
        memoryWorkspaceLabel: 'Memory workspace',
        memoryNone: 'No workspace registered yet',
        memoryDir: 'Memory directory',
        memoryEntries: 'entries',
        memoryIndex: 'Index',
        memoryPromises: 'Promises',
        memoryPromiseOpen: 'open',
        memoryPromiseOverdue: 'overdue',
        memoryPromiseDone: 'done',
        memoryPromiseDropped: 'dropped',
        memoryDrift: 'Drift',
        memoryEvidenceMissing: 'missing evidence',
        memoryExpired: 'expired',
        memoryDuplicates: 'near-duplicates',
        memoryConflicts: 'conflicts',
        memoryQuarantine: 'Quarantine',
        memoryRecent: 'Recent memories',
        memoryNoEntries: 'No memory entries yet',
        memoryOver: 'over budget',
        memoryForeign: 'foreign content',
        memoryReload: 'Re-check',
        memoryDream: 'Propose',
        memoryBusy: 'Working…',
        memoryDone: 'Updated',
        memoryFailed: 'Action failed: ',
        memoryLoadFailed: 'Could not read memory: ',
        memoryProposalsTitle: 'Proposals',
        memoryProposals: 'open proposals',
        memoryProposalEmpty: 'No open proposals',
        memoryProposalAccepted: 'Accepted',
        memoryProposalRejected: 'Rejected',
        memoryProposalSkipped: 'skipped',
        memoryProposalMerge: 'merge',
        memoryProposalRetire: 'retire',
        memoryProposalConflict: 'conflict',
        memoryProposalSimilarity: 'similarity',
        memoryProposalImportance: 'importance',
        memoryProposalDays: 'days',
        memoryProposalKeep: 'keep',
        memoryProposalDrop: 'retire',
        memoryProposalAccept: 'Accept',
        memoryProposalReject: 'Reject',
        memoryProposalCounts: 'accepted / rejected',
        memoryDreamTitle: 'Nightly dreaming',
        memoryDreamEnabled: 'On',
        memoryDreamDisabled: 'Off',
        memoryDreamEnable: 'Enable',
        memoryDreamDisable: 'Disable',
        memoryDreamInterval: 'Interval (hours)',
        memoryDreamNext: 'Next',
        memoryDreamLast: 'Last',
        memoryDreamNever: 'never',
        memoryDreamRunning: 'Running…',
        memoryDreamSave: 'Save schedule',
        memoryDreamRun: 'Propose now',
        memoryDreamDone: 'Proposals generated; the list was refreshed',
        memoryDreamSaved: 'Schedule saved',
        memoryDreamClean: 'No schedule change',
        memoryDreamFailed: 'Nightly dreaming failed: ',
        memoryDreamRoots: 'roots',
        memoryDreamProposed: 'proposed',
        memoryDreamOpen: 'open',
        memoryDreamApplied: 'auto-applied',
        memoryDreamAi: 'AI workspaces',
        memoryDreamFallback: 'rule fallback',
        memoryDreamCompute: 'next automatic run',
        workspaceRulesLabel: 'Supplemental rules (placed at the top of AGENTS.md)',
        workspaceRulesPlaceholder: 'For example: this workspace only touches src/; run the tests before committing.',
        workspaceRulesMissing: 'missing; saving creates it.',
        workspaceRulesLoadFailed: 'Could not read: ',
        workspaceRulesSaveFailed: 'Could not save: ',
        workspaceRulesSaved: 'Saved.',
        componentsTitle: 'Models & components',
        componentsListLabel: 'Components',
        componentsLoadFailed: 'Could not read the component state: ',
        componentsActionFailed: 'Action failed: ',
        modelsLabel: 'Local models',
        modelsFetching: 'Fetching',
        modelsLoadFailed: 'Could not read the model state: ',
        modelsActionFailed: 'Model download failed: ',
        localModelTitle: 'Local runtime',
        localModelStart: 'Start local server',
        localModelStop: 'Stop local server',
        localModelStarting: 'Starting…',
        localModelRunning: 'Running',
        localModelStopped: 'Stopped',
        localModelFailed: 'Runtime error',
        localModelNoBinary: 'llama-server was not found; install llama.cpp first',
        localModelMissing: 'The model file is not downloaded completely',
        localModelEndpoint: 'Endpoint',
        localModelContext: 'Context',
        localModelProvider: 'DSH provider',
        localModelStartFailed: 'Could not start: ',
        localModelStopFailed: 'Could not stop: ',
        localModelLog: 'Server log',
        localModelRegister: 'Register with DSH',
        localModelUnregister: 'Remove registration',
        localModelRegistered: 'Registered with DSH',
        localModelUnregistered: 'Not registered with DSH',
        localModelNoSettings: 'This DSH has no settings service, so no model route can be written',
        localModelRegisteredDone: 'Registered; the model now appears in the picker',
        localModelUnregisteredDone: 'Registration removed',
        localModelRegisterFailed: 'Could not register: ',
        localModelUnregisterFailed: 'Could not remove the registration: ',
        localModelChat: 'Test chat',
        localModelChatDone: 'Chat test finished: ',
        localModelChatFailed: 'Chat test failed: ',
        localModelChatEmpty: 'The chat test returned no text',
        toolsPathLabel: 'Download directory',
        toolsPathCurrent: 'Current directory',
        toolsPathSave: 'Move here',
        toolsPathReset: 'Reset to default',
        toolsPathSaved: 'Moved.',
        toolsPathInvalid: 'An absolute path is required.',
        toolsPathRunning: 'A download is running; move after it finishes.',
        toolsPathFailed: 'Could not move: ',
        ghAuthTitle: 'GitHub sign-in',
        probe: 'Re-check',
        openFolder: 'Open folder',
        openFolderNone: 'No folder to open yet',
        openFolderDone: 'Opened the folder',
        downloadIdle: 'Download',
        downloadKeep: 'Download again',
        downloadContinue: 'Resume download',
        downloadRetry: 'Retry',
        downloadRunning: 'Downloading ',
        downloadDone: 'Installed',
        downloadUnsupported: 'Unavailable on this system',
        stateMissing: 'Not installed',
        statePartial: 'Incomplete, can resume',
        stateFailed: 'Download failed',
        stateSystem: 'System install (PATH)',
        pathLabel: 'Path',
        ghAuthUnknown: 'Reading the sign-in state…',
        ghAuthUnavailable: 'cannot sign in',
        ghLoggedIn: 'Signed in: ',
        ghNotLoggedIn: 'Not signed in',
        ghLogin: 'Sign in to GitHub',
        ghRelogin: 'Sign in again',
        ghLoginStarting: 'Starting gh sign-in…',
        ghLoginWaiting: 'Waiting for authorization',
        ghLoginInactive: 'not signing in',
        ghLoginDone: 'Authorization finished; gh stored the credential.',
        ghLoginFailed: 'Sign-in did not finish; you can retry.',
        ghCopy: 'Copy code',
        ghCopied: 'Code copied',
        ghCopyFailed: 'The browser would not copy; select the code manually.',
        ghOpenDevice: 'Open authorization page',
        ghCancel: 'Cancel sign-in',
        ghLoadFailed: 'Could not read the GitHub CLI state: ',
        ghActionFailed: 'Action failed: ',
        ghNetwork: 'Check network',
        ghNetworkLabel: 'Network',
        ghNetworkDirect: 'direct works',
        ghNetworkProxy: 'needs the proxy',
        ghNetworkProxyDead: 'proxy unreachable',
        ghNetworkBlocked: 'GitHub unreachable',
        ghNetworkUnknown: 'unknown',
        ghDnsOff: 'DNS is not a GitHub address',
        ghScopeMissing: 'The token has no repo scope; pushing a private repository will fail.',
        toolsNotFound: 'not found',
        toolsManaged: 'managed',
        toolsSystem: 'system PATH',
        repoSelectLabel: 'Repo',
        repoSelectAria: 'Online repository (the github_push target)',
        repoTitle: 'github_push publishes to this online repository by default',
        repoUnbound: 'Not bound',
        repoNone: 'Not bound (use the git remote)',
        repoLoading: 'Loading repositories…',
        repoPrivate: 'private',
        repoTruncated: 'showing {shown} of {total}',
        repoUnavailable: 'gh is missing or signed out',
        repoNetwork: 'Network blocked the list',
        repoFailed: 'Could not list repositories',
        repoSaveFailed: 'Could not save: ',
        navComputer: 'Computer',
        navBackup: 'Backups',
        navKeys: 'Keys',
        keysTitle: 'API keys',
        keysStatus: 'Windows DPAPI · current user only',
        keysUnavailable: 'Windows DPAPI is unavailable on this platform; metadata is readable but keys cannot be saved or decrypted.',
        keysFile: 'Key file',
        keysDefault: 'Default',
        keysAlias: 'Alias',
        keysAliasPlaceholder: 'e.g. openai-images',
        keysBaseUrl: 'Base URL',
        keysBaseUrlPlaceholder: 'https://api.openai.com/v1',
        keysModel: 'Model',
        keysModelPlaceholder: 'gpt-image-1',
        keysApiKey: 'API key',
        keysApiKeyPlaceholder: 'sk-…',
        keysEditApiKeyPlaceholder: 'blank keeps the stored key',
        keysSave: 'Save key',
        keysEdit: 'Edit',
        keysSetDefault: 'Make default',
        keysRemove: 'Delete',
        keysNew: 'New',
        keysSaved: 'Key saved',
        keysDefaultSet: 'Default key changed',
        keysRemoved: 'Key deleted',
        keysWorking: 'Working…',
        keysLoadFailed: 'Could not read key management: ',
        keysActionFailed: 'Action failed: ',
        keysEmpty: 'No keys saved yet',
        keysBusy: 'Busy, please wait',
        keysAliasInvalid: 'Alias must be 1-32 letters, digits, dots, dashes or underscores',
        keysApiKeyRequired: 'API key is required for a new entry',
        trashEntry: 'Recycle bin',
        trashEntryAria: 'Open the session recycle bin',
        trashDialogTitle: 'Delete session',
        trashClose: 'Close the recycle bin',
        trashTitle: 'Session recycle bin',
        trashBin: 'Waiting to be deleted',
        trashOrphans: 'Orphans (parent gone)',
        trashEmpty: 'The bin is empty',
        trashNoOrphans: 'No orphan sessions',
        trashLive: 'live',
        trashSubagents: 'hidden subagents',
        trashForks: 'forks',
        trashMove: 'Delete session',
        trashRestore: 'Restore',
        trashPurge: 'Delete now',
        trashEmptyAll: 'Empty the bin',
        trashRefresh: 'Refresh',
        trashConfirmMove: 'Delete',
        trashCancel: 'Cancel',
        trashIncludeSubagents: 'Include the hidden subagents',
        trashPlanned: 'Move ',
        trashDirs: ' session dirs',
        trashMoved: 'Moved to the bin; the real deletion happens on the next DSH start',
        trashRestored: 'Restored; restart DSH before talking in it again',
        trashEmptyConfirm: 'Click "Empty the bin" again to confirm',
        trashPurgeConfirm: 'Click "Delete now" again to confirm',
        trashEmptied: 'Deleted',
        trashWorking: 'Working…',
        trashLoadFailed: 'Load failed: ',
        trashActionFailed: 'Action failed: ',
        trashTrashRoot: 'Bin location',
        trashSessionsRoot: 'Session root',
        trashSqliteNote: 'Sessions use the SQLite store: they live inside one database, so no session directory can be moved; emptying the bin still works.',
        computerTitle: 'Computer control',
        computerStatus: 'Status',
        computerWorker: 'Desktop worker',
        computerWeb: 'Web testing',
        computerControl: 'Control',
        computerStopHotkey: 'Stop hotkey',
        computerLease: 'Lease (minutes)',
        computerAudit: 'Recent actions',
        computerNoAudit: 'No actions recorded yet',
        computerSave: 'Save settings',
        computerSaved: 'Saved.',
        computerLoadFailed: 'Could not read the control state: ',
        computerActionFailed: 'Action failed: ',
        computerUnsupported: 'Unavailable on this system',
        computerRunning: 'running',
        computerStopped: 'stopped',
        computerActive: 'active',
        computerIdle: 'idle',
        computerHeadless: 'headless',
        computerHeaded: 'windowed',
        controlActive: 'AI is controlling {scope}',
        controlStopped: 'AI control stopped',
        controlWeb: 'the web',
        controlDesktop: 'the computer',
        controlStop: 'Stop',
        controlStopHint: 'Stop now and record it as a human stop (resume before the next action)',
        controlHint: 'Press {hotkey} to stop',
        controlResume: 'Resume',
        controlResumeHint: 'Clear the human stop so the next action can run',
        controlRelease: 'Release',
        controlReleaseHint: 'Give up the current lease only; the next action takes a new one',
        backupTitle: 'Local backups',
        backupAutoTitle: 'Automatic snapshot',
        backupAutoOn: 'Automatic snapshot on',
        backupAutoOff: 'Automatic snapshot off',
        backupAutoEnable: 'Turn on automatic snapshot',
        backupAutoDisable: 'Turn off automatic snapshot',
        backupAutoHours: 'Interval (hours)',
        backupAutoNext: 'Next automatic',
        backupTurnsOn: 'Per-turn backup on',
        backupTurnsOff: 'Per-turn backup off',
        backupTurnsEnable: 'Turn on per-turn backup',
        backupTurnsDisable: 'Turn off per-turn backup',
        backupTurnsTitle: 'Per-turn backup',
        backupTurnsKeep: 'Keep per session',
        backupTurnsLast: 'Last turn copy',
        backupTurnsNever: 'no turn copy yet',
        backupTurnsFailed: 'failed: ',
        backupHeatmap: 'heatmap files',
        backupHeatmapFailed: 'heatmap failed: ',
        backupKeep: 'Snapshot keep',
        backupPathLabel: 'Backup directory',
        backupPathDefault: 'default directory',
        backupRoot: 'Directory',
        backupLast: 'Last snapshot',
        backupNever: 'never',
        backupRunning: 'Backing up…',
        backupWorking: 'Working…',
        backupSave: 'Save settings',
        backupRun: 'Back up now',
        backupOpen: 'Open backup directory',
        backupExport: 'Export importable archive',
        backupExporting: 'Exporting…',
        backupExported: 'Exported ',
        backupExportFailed: 'Export failed: ',
        backupExportNote: 'Writes the chat.deepseek.com export format (v3) for the experimental "DeepSeek session import" plugin; it is not a restore path',
        backupSaved: 'Settings saved',
        backupStarted: 'Backup started',
        backupOpened: 'Opened the backup directory',
        backupClean: 'No unsaved changes',
        backupLoadFailed: 'Could not read the backup state: ',
        backupActionFailed: 'Action failed: ',
        backupSnapshots: 'Snapshots',
        backupNoSnapshots: 'No snapshots yet',
        backupFiles: 'files',
        backupLive: 'live session',
        backupErrors: 'errors',
        backupReport: 'Last result',
        backupReportOk: 'ok',
        backupReportFailed: 'failed',
        backupRemoved: 'pruned',
        backupOpenUnsupported: 'Opening a folder is unavailable on this system',
        backupSqliteNote: 'Sessions use the SQLite store: a snapshot holds the registry, projection cache and plugin settings but no session log, and the import bundle export is unavailable.',
        backupExportSqlite: 'The import bundle export does not support the SQLite session store',
      },
    }

    const CSS = `
/* One type scale for every surface this plugin paints: five steps, each a
   two-digit pixel value, and every font-size rule below reads one of them
   (3.13.4). The scale lives on the document root because two of our surfaces
   are host-side rows that never get .ct-skin (the session menu row and the
   sidebar bin entry); the names are namespaced and no host style reads them.
   Do not add a sixth step or a fluid size: a one-off size is exactly what made
   the sheet drift between 10px and 18px. */
:root {
  --ct-fs-xs: 11px;
  --ct-fs-sm: 12px;
  --ct-fs-md: 13px;
  --ct-fs-lg: 15px;
  --ct-fs-xl: 26px;
}
.ct-page {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  /* Reserve the scrollbar lane even on short pages: otherwise a taller page
     adds a scrollbar, the content box narrows by its width, and the centered
     shell slides sideways the moment you switch pages. */
  scrollbar-gutter: stable;
  padding: 22px 24px 48px;
  color: var(--dsw-alias-label-primary);
  /* Native page surface: the host paints the background; the plugin adds no
     glass, sheen, gradient or shadow here. */
  background: var(--dsw-alias-bg-base);
  /* The queries below measure this page, which is the panel's own width: a
     viewport media query would be wrong, because the sidebar takes a fixed slice
     of the window (a 1200px window leaves far less than 1200px here). The
     container has to be the page, not the shell: an element cannot be styled by
     a query on its own container, so a shell-level query would leave the shell
     in two columns and only flip its children. */
  container-type: inline-size;
}
/* The rail plus one page at a time: the panel is a small app shell, not one
   long scroll. */
.ct-shell {
  display: grid;
  grid-template-columns: 196px minmax(0, 1fr);
  gap: 20px;
  align-items: start;
  width: 100%;
  max-width: 980px;
  margin: 0 auto;
}
.ct-nav {
  position: sticky;
  /* Must stay 0: a positive offset repositions the rail inside the scrollbox,
     so at rest it already sits lower than the first card (18px measured 13–18px
     off, depending on how much room the grid row leaves) and the panel reads
     misaligned on every page. */
  top: 0;
  display: grid;
  gap: 3px;
  box-sizing: border-box;
  padding: 12px 10px;
  border: 0.5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
}
.ct-nav-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 8px 10px;
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-xs);
  font-weight: 600;
  line-height: 15px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.ct-nav-brand svg {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-state-business-primary);
}
.ct-nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  box-sizing: border-box;
  width: 100%;
  min-height: 34px;
  margin: 0;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: var(--ct-fs-md);
  line-height: 20px;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}
.ct-nav-item svg {
  flex: none;
  width: 15px;
  height: 15px;
  opacity: 0.8;
}
@media (hover: hover) {
  .ct-nav-item:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-primary);
  }
}
.ct-nav-item:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
/* The current page keeps the accent: tinted glass, a 2px bar and a soft glow,
   so the active row reads even against the blurred rail. */
.ct-nav-item[aria-current='page'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 16%, transparent);
  color: var(--dsw-alias-label-primary);
  box-shadow: inset 2px 0 0 var(--dsw-alias-state-business-primary), 0 0 22px color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent);
}
.ct-nav-item[aria-current='page'] svg {
  color: var(--dsw-alias-state-business-primary);
  opacity: 1;
}
.ct-content {
  display: grid;
  gap: 14px;
  min-width: 0;
  animation: ct-page-in 160ms ease-out;
}
@keyframes ct-page-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
/* Narrow panel: the rail turns into a horizontal strip above the page. The
   items wrap instead of scrolling, so no page can be clipped away. */
@container (max-width: 720px) {
  .ct-shell {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  .ct-nav {
    position: static;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    padding: 6px;
    border-radius: 16px;
  }
  .ct-nav-brand {
    display: none;
  }
  .ct-nav-item {
    flex: none;
    width: auto;
    padding: 0 12px;
  }
}
.ct-intro {
  margin: 0;
  font-size: var(--ct-fs-md);
  line-height: 20px;
  color: var(--dsw-alias-label-tertiary);
}
.ct-panel {
  display: grid;
  gap: 12px;
  padding: 16px 18px;
  /* Native DSH settings-card surface: the same fill, hairline and radius the
     host uses for its own cards; no glass, blur, sheen or custom shadow. */
  border: 0.5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
  contain: paint;
}
.ct-levels {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}
/* Five tiers stay on one row inside the page column; only a genuinely narrow
   panel drops to two. */
@container (max-width: 560px) {
  .ct-levels {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.ct-level {
  display: grid;
  gap: 2px;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  margin: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  padding: 10px 12px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-3) 34%, transparent);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}
.ct-level strong {
  font-size: var(--ct-fs-md);
  font-weight: 500;
}
.ct-level span {
  font-size: var(--ct-fs-sm);
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}
@media (hover: hover) {
  .ct-level:hover {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}
.ct-level-on,
.ct-level-on:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 50%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 18%, transparent);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 0 24px color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent);
}
.ct-level:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
.ct-summary {
  margin: 0;
  font-size: var(--ct-fs-md);
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.ct-compact-summary {
  margin: 8px 0 0;
  font-size: var(--ct-fs-sm);
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.ct-compact-summary summary {
  cursor: pointer;
  color: var(--dsw-alias-label-tertiary);
  list-style-position: inside;
}
.ct-compact-summary-text {
  margin: 6px 0 0;
  max-height: 220px;
  overflow: auto;
  white-space: pre-wrap;
}
.ct-note {
  margin: 0;
  font-size: var(--ct-fs-sm);
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}
/* A broken helper is a value the page shows, not an action it hides: the same
   note geometry, only the warning colour marks it. */
.ct-note--error {
  color: var(--dsw-alias-state-warn-primary, #f0b45c);
  overflow-wrap: anywhere;
}
.ct-status {
  margin: 0;
  min-height: 18px;
  font-size: var(--ct-fs-sm);
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
/* Scope names are one long run of identifiers: wrap on any boundary so a full
   token never pushes the panel sideways. */
.ct-scopes {
  overflow-wrap: anywhere;
}
/* An empty status or note line is dead space at the bottom of a panel: hide it
   while there is nothing to say, and let it appear together with the message. */
.ct-status:empty,
.ct-note:empty {
  display: none;
}
/* Floating human-takeover layer. It is portalled to <body>, so its geometry is
   viewport-relative and it never participates in the dock row's layout. The
   layer spans the viewport so the full-frame edge can be drawn; only the pill
   takes pointer events. */
.ct-control-layer {
  position: fixed;
  inset: 0;
  z-index: 60;
  pointer-events: none;
}
.ct-control-edge {
  position: absolute;
  inset: 0;
  pointer-events: none;
  /* No border and no border-radius: a 2px line plus a rounded frame was the
     same "too hard" edge the native glow just lost. Four stacked inset shadows
     make one even falloff that still touches every viewport edge. */
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-business-primary) 55%, transparent),
    inset 0 0 6px color-mix(in srgb, var(--dsw-alias-state-business-primary) 30%, transparent),
    inset 0 0 18px color-mix(in srgb, var(--dsw-alias-state-business-primary) 20%, transparent),
    inset 0 0 44px color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent);
}
.ct-control-pill {
  position: absolute;
  right: 18px;
  bottom: 18px;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: min(560px, calc(100vw - 36px));
  box-sizing: border-box;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: 999px;
  background: var(--dsw-specific-menu);
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
}
.ct-control-hint {
  flex: 0 0 auto;
  font-size: var(--ct-fs-xs);
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
}
.ct-control-dot {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--dsw-alias-state-business-primary) 18%, transparent);
}
.ct-control-dot[data-state='stopped'] {
  background: var(--dsw-alias-state-warn-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--dsw-alias-state-warn-primary) 18%, transparent);
}
.ct-control-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--ct-fs-sm);
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
}
.ct-audit {
  display: grid;
  gap: 2px;
}
.ct-audit-row {
  display: grid;
  grid-template-columns: 132px 84px minmax(0, 1fr) 18px;
  gap: 8px;
  align-items: baseline;
  padding: 3px 0;
  border-top: 1px solid var(--dsw-alias-border-l1);
  font-size: var(--ct-fs-sm);
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}
.ct-audit-time {
  white-space: nowrap;
}
.ct-audit-action {
  color: var(--dsw-alias-label-secondary);
}
.ct-audit-target {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ct-audit-state[data-ok='true'] {
  color: var(--dsw-alias-state-success-primary);
}
.ct-audit-state[data-ok='false'] {
  color: var(--dsw-alias-state-error-primary);
}
@container (max-width: 560px) {
  .ct-audit-row {
    grid-template-columns: 104px 72px minmax(0, 1fr) 18px;
  }
}
.ct-meta {
  display: grid;
  gap: 2px;
  font-size: var(--ct-fs-sm);
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  word-break: break-all;
}
.ct-rules-head {
  display: grid;
  gap: 4px;
}
.ct-rules-head h3 {
  margin: 0;
  font-size: var(--ct-fs-lg);
  font-weight: 600;
  letter-spacing: 0.01em;
}
.ct-field {
  display: grid;
  gap: 6px;
  font-size: var(--ct-fs-md);
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.ct-textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 148px;
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: var(--ct-fs-md);
  line-height: 20px;
  resize: vertical;
}
.ct-textarea::placeholder {
  color: var(--dsw-alias-label-tertiary);
}
.ct-textarea:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
.ct-input {
  box-sizing: border-box;
  flex: 1 1 240px;
  min-width: 0;
  margin: 0;
  padding: 6px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: var(--ct-fs-md);
  line-height: 20px;
}
.ct-input::placeholder {
  color: var(--dsw-alias-label-tertiary);
}
.ct-input:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
/* The workspace picker is a self-drawn control: a native select popup is
   painted by the OS with a light background and inherits the dark panel's
   light text, so its options are invisible. The trigger keeps the input
   geometry and the portalled listbox reuses the menu surface. */
/* The picker returns its trigger and the portalled menu in one element; the
   wrapper must not add a grid row of its own. */
.ct-select-field {
  display: contents;
}
.ct-select {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  justify-self: start;
  gap: 10px;
  box-sizing: border-box;
  width: min(100%, 360px);
  min-width: 220px;
  height: 34px;
  margin: 0;
  padding: 0 10px 0 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: var(--ct-fs-md);
  line-height: 20px;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}
@media (hover: hover) {
  .ct-select:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
    border-color: var(--dsw-alias-border-l3);
  }
}
.ct-select[aria-expanded='true'] {
  border-color: var(--dsw-alias-border-selected);
  background: var(--dsw-alias-bg-module-platform);
}
.ct-select:disabled {
  color: var(--dsw-alias-label-tertiary);
  cursor: default;
}
.ct-select:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
.ct-select-value {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ct-select-chevron {
  flex: none;
  width: 12px;
  height: 12px;
  color: var(--dsw-alias-label-tertiary);
  transition: transform 140ms ease;
}
.ct-select[aria-expanded='true'] .ct-select-chevron {
  transform: rotate(180deg);
}
.ct-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
/* One button standard for the whole page: the ct-btn base is the geometry,
   ct-btn--primary only changes emphasis. Every panel renders its actions in a
   ct-actions row so the GitHub, download-location and video panels cannot
   drift into different-looking buttons. */
.ct-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.ct-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  margin: 0;
  padding: 0 10px;
  border: 0.5px solid transparent;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px) var(--dsh-button-outline-color, var(--dsw-alias-border-l3));
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: var(--ct-fs-sm);
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
}
.ct-btn--primary {
  border-color: var(--dsw-alias-button-primary-fill);
  background: var(--dsw-alias-button-primary-fill);
  box-shadow: none;
  color: var(--dsw-alias-label-primary-foreground);
}
/* A destructive action keeps the same size and border as every other button and
   only takes the error colour; the primary modifier may be combined with it.
   The :disabled rule below still wins, so an unusable action reads as unusable. */
.ct-btn--danger {
  color: var(--dsw-alias-state-error-primary);
}
@media (hover: hover) {
  .ct-btn:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
  .ct-btn--primary:hover:not(:disabled) {
    background: var(--dsw-alias-button-primary-hover);
  }
}
.ct-btn:active:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-active);
}
.ct-btn--primary:active:not(:disabled) {
  background: var(--dsw-alias-button-primary-hover);
}
.ct-btn:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}
.ct-btn:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.ct-code {
  margin: 0;
  padding: 4px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--ct-fs-md);
  letter-spacing: 0.08em;
}
.ct-progress {
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--dsw-alias-border-l2);
}
.ct-progress span {
  display: block;
  height: 100%;
  background: var(--dsw-alias-state-business-primary);
}
.ct-tools-list {
  display: grid;
  gap: 4px;
}
.ct-tool {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  font-size: var(--ct-fs-sm);
  line-height: 18px;
}
.ct-tool-name {
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--ct-fs-sm);
}
/* Components and local models share one list. The page owns the only card
   (the only card on the page), so every managed item is a flat .ct-item line separated by a
   hairline and never by a surface of its own; the trailing edge of the line
   carries the buttons (download / re-check / open folder). Seven components plus
   the model therefore read as a list instead of a stack of mini cards. */
.ct-list {
  display: grid;
}
.ct-list-head {
  margin: 0;
  padding: 12px 0 0;
  border-top: 1px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-secondary);
  font-size: var(--ct-fs-sm);
  font-weight: 600;
}
.ct-list-head:first-child {
  padding-top: 0;
  border-top: 0;
}
.ct-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 10px;
  padding: 9px 0;
  border-top: 1px solid var(--dsw-alias-border-l2);
}
/* The section label above a list already draws the divider for its first row. */
.ct-list-head + .ct-list > .ct-item:first-child {
  border-top: 0;
}
.ct-item-main {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
}
.ct-item-name {
  color: var(--dsw-alias-label-primary);
  font-size: var(--ct-fs-md);
  font-weight: 600;
  white-space: nowrap;
}
.ct-item-pin {
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-sm);
}
.ct-item-state {
  color: var(--dsw-alias-label-secondary);
  font-size: var(--ct-fs-sm);
}
/* The action row keeps its one standard (.ct-actions holds buttons only); in a
   list row it sits on the trailing edge instead of under the text. */
.ct-item > .ct-actions {
  grid-column: 2;
  grid-row: 1;
  justify-content: flex-end;
}
.ct-item-path {
  grid-column: 1 / -1;
  word-break: break-all;
}
.ct-item > .ct-progress,
.ct-item > .ct-tools-list,
.ct-item > .ct-note,
.ct-item > .ct-status {
  grid-column: 1 / -1;
}
.ct-item > .ct-status {
  margin: 0;
}
/* The download location is a setting below the list, not another list row. */
.ct-section {
  display: grid;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--dsw-alias-border-l2);
}
/* The repository pill rides the composer dock: a full-width row directly above
   the input card, so it is present in a blank Session too (the title cluster is
   hidden there) and its menu can open upward without covering the input. */
.ct-repo-dock {
  box-sizing: border-box;
  /* The host gives every composer dock row the same box: the input card is
     centered on --dsh-composer-card-max-width, and the host's own rows (todo
     bar, goal bar, queue) are inset again by --dsh-composer-dock-inset on each
     side — their rule is 100% minus twice the clearance minus four insets,
     capped to card-max minus four insets. A row that hugged the card itself
     overhung those rows by 16px, so mirror the host's dock box instead: the
     pill's right edge now lands on the task bar's right edge. */
  width: calc(
    100% - var(--dsh-composer-side-clearance, 16px) * 2 - var(--dsh-composer-dock-inset, 8px) * 4
  );
  max-width: calc(var(--dsh-composer-card-max-width, 720px) - var(--dsh-composer-dock-inset, 8px) * 4);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
  padding: 0;
}
/* Blank Session: the host centers its welcome + composer block, leaving dead space
   under the input card. Shift that seat into the band so the composer sits low, the
   way upstream does, and only while our card is up. */
body[data-ct-blank='on'] [data-conversation-region='composer'] {
  transform: translateY(var(--ct-seat-shift, 0px));
}
.ct-heat-layer {
  position: fixed;
  z-index: 20;
  /* The card itself is interactive (range tabs, hover capsule); the layer is
     only a placement box, so it must not swallow clicks over the chat area. */
  pointer-events: none;
  /* Own container: the two-column chassis stacks below 660px. */
  container-type: inline-size;
}
/* Our own dialogs (the session bin and its move confirmation) mount inside the
   host's shell-overlay root, which stacks under this body-level layer: the board
   would otherwise be painted over the dialog. While one is open the board is
   hidden, which is also what a backdrop is supposed to do. */
body[data-ct-modal='on'] .ct-heat-layer {
  visibility: hidden;
}
.ct-heat-layer > .ct-heat {
  width: 100%;
  pointer-events: auto;
}
.ct-heat {
  display: flex;
  flex-direction: column;
  /* Upstream ag-v2-bento-heat-zone metrics kept 1:1: 15 / 18 / 14 padding and
     an 11px rhythm between head, grid and the scale zone. The chassis owns the
     padding now that the card has the same two columns as upstream. */
  width: 100%;
  border-radius: 14px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-specific-menu);
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  box-sizing: border-box;
  min-width: 0;
  overflow: hidden;
}
/* Upstream ag-v2-chassis-grid: heat zone 62fr + pools 38fr, one hairline apart. */
.ct-heat-chassis {
  display: grid;
  grid-template-columns: 62fr 38fr;
}
.ct-heat-left {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-right: 1px solid var(--dsw-alias-border-l1);
}
.ct-heat-zone {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 15px 18px 14px;
  min-width: 0;
}
.ct-heat-right {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 15px 18px;
  min-width: 0;
}
.ct-heat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}
.ct-heat-title {
  font-size: var(--ct-fs-sm);
  font-weight: 600;
  letter-spacing: 0;
  color: var(--dsw-alias-label-secondary);
}
/* Upstream ag-v2-seg-ctrl: 2px padded pill, 11px labels, active surface-2. */
.ct-heat-ranges {
  position: relative;
  display: inline-flex;
  flex: none;
  padding: 2px;
  gap: 2px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
}
.ct-heat-range {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2.5px 10px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: var(--ct-fs-xs);
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: color 160ms ease, transform 140ms ease;
}
.ct-heat-range:hover {
  color: var(--dsw-alias-label-primary);
}
.ct-heat-range:active {
  transform: scale(0.96);
}
.ct-heat-range[data-active='true'] {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  color: var(--dsw-alias-label-primary);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 0 0 0.5px var(--dsw-alias-border-l1), 0 1px 2px rgba(0, 0, 0, 0.18);
}
.ct-heat-range:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 2px;
}
/* Upstream ag-v2-heat-wrap + ag-v2-heat-grid: 26 equal columns, 7 auto rows,
   column-major, 3px gaps, square cells. */
.ct-heat-wrap {
  position: relative;
}
.ct-heat-grid {
  display: grid;
  grid-template-columns: repeat(26, minmax(0, 1fr));
  grid-template-rows: repeat(7, auto);
  grid-auto-flow: column;
  gap: 3px;
}
.ct-heat-cell {
  position: relative;
  aspect-ratio: 1;
  border-radius: 2px;
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 6%, transparent);
  transition: transform 120ms ease, box-shadow 120ms ease;
}
.ct-heat-cell[data-level='3'],
.ct-heat-cell[data-level='4'],
.ct-heat-cell[data-level='5'] {
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
}
.ct-heat-cell:hover {
  z-index: 2;
  transform: scale(1.3);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 55%, transparent), 0 2px 6px rgba(0, 0, 0, 0.3);
}
.ct-heat-cell[data-future='true'],
.ct-heat-cell[data-active='false'] {
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 3%, transparent);
  box-shadow: none;
}
.ct-heat-cell[data-level='1'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 18%, transparent);
}
.ct-heat-cell[data-level='2'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 34%, transparent);
}
.ct-heat-cell[data-level='3'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 52%, transparent);
}
.ct-heat-cell[data-level='4'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 72%, transparent);
}
.ct-heat-cell[data-level='5'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 92%, transparent);
}
/* Upstream ag-v2-heat-tip: zero-delay glass capsule, two lines, centered over
   the hovered square and lifted by 8px. */
.ct-heat-tip {
  position: absolute;
  left: var(--tip-x, 0);
  top: var(--tip-y, 0);
  z-index: 6;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 5px 8px 6px;
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-3);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), inset 0 0 0 1px var(--dsw-alias-border-l1), 0 6px 18px -4px rgba(0, 0, 0, 0.45);
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transform: translate(-50%, calc(-100% - 6px)) scale(0.96);
  transform-origin: 50% 100%;
  transition: opacity 120ms ease, transform 140ms ease;
}
.ct-heat-tip[data-show='true'] {
  opacity: 1;
  transform: translate(-50%, calc(-100% - 8px)) scale(1);
}
.ct-heat-tip strong {
  font-size: var(--ct-fs-xs);
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.ct-heat-tip span {
  font-family: ui-monospace, 'SF Mono', 'JetBrains Mono', Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: var(--ct-fs-xs);
  color: var(--dsw-alias-label-tertiary);
}
/* Upstream ag-v2-bento-scale-zone + ag-v2-hero-metric + ag-v2-scale-*. */
.ct-heat-foot {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 13px 18px 15px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.ct-heat-hero {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0;
  min-width: 0;
  margin: 0;
  font-size: var(--ct-fs-xl);
  font-weight: 500;
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums lining-nums;
}
.ct-heat-hero-num {
  font-weight: 600;
}
.ct-heat-hero-unit {
  margin-left: 6px;
  font-size: var(--ct-fs-sm);
  font-weight: 400;
  letter-spacing: 0;
  color: var(--dsw-alias-label-tertiary);
}
.ct-heat-hero-note {
  font-size: var(--ct-fs-sm);
  font-weight: 400;
  letter-spacing: 0;
  color: var(--dsw-alias-label-tertiary);
}
.ct-heat-sub {
  font-family: ui-monospace, 'SF Mono', 'JetBrains Mono', Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: var(--ct-fs-xs);
  line-height: 1.35;
  color: var(--dsw-alias-label-tertiary);
  word-break: keep-all;
}
/* Right column: upstream ag-v2-bento-right / ag-v2-pool-* / ag-v2-track-4px. */
.ct-heat-pool-note {
  font-family: ui-monospace, 'SF Mono', 'JetBrains Mono', Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: var(--ct-fs-xs);
  color: var(--dsw-alias-label-tertiary);
}
.ct-heat-pools {
  display: flex;
  flex-direction: column;
  gap: 13px;
  min-width: 0;
}
.ct-heat-pools-empty {
  margin: 0;
  font-size: var(--ct-fs-xs);
  color: var(--dsw-alias-label-tertiary);
}
.ct-heat-pool {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.ct-heat-pool-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.ct-heat-pool-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--ct-fs-sm);
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.ct-heat-pool-stats {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  flex: none;
  font-family: ui-monospace, 'SF Mono', 'JetBrains Mono', Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: var(--ct-fs-xs);
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
}
.ct-heat-pool-pct {
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.ct-heat-track {
  height: 5px;
  width: 100%;
  border-radius: 3px;
  overflow: hidden;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.28), inset 0 0 0 0.5px var(--dsw-alias-border-l1);
}
.ct-heat-track-fill {
  height: 100%;
  min-width: 5px;
  border-radius: 3px;
  background-color: var(--ct-heat-pool, var(--dsw-alias-state-business-primary));
  background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0) 70%);
  box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.35);
  transition: width 420ms ease;
}
.ct-heat-right-foot {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  font-family: ui-monospace, 'SF Mono', 'JetBrains Mono', Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: var(--ct-fs-xs);
  line-height: 1.35;
  color: var(--dsw-alias-label-tertiary);
  word-break: keep-all;
}
/* Telemetry bar under the chassis: our own row for the repository pill. */
.ct-heat-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-height: 0;
  padding: 8px 18px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.ct-heat-bar:empty {
  display: none;
}
.ct-repo-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
/* Narrow cards stack the two columns, like upstream's split view. */
@container (max-width: 660px) {
  .ct-heat-chassis {
    grid-template-columns: minmax(0, 1fr);
  }
  .ct-heat-left {
    border-right: none;
    border-bottom: 1px solid var(--dsw-alias-border-l1);
  }
}
.ct-repo-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.ct-repo-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 26px;
  max-width: 320px;
  min-width: 0;
  padding: 0 10px 0 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: var(--ct-fs-sm);
  line-height: 16px;
  white-space: nowrap;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}
@media (hover: hover) {
  .ct-repo-pill:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    border-color: var(--dsw-alias-border-l3);
  }
}
.ct-repo-pill:focus-within {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 1px;
}
.ct-repo-pill[data-bound='true'] {
  border-color: var(--dsw-alias-border-selected);
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 46%, transparent);
  background: var(--dsw-alias-bg-module-platform);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
}
.ct-repo-icon {
  flex: none;
  width: 13px;
  height: 13px;
  color: var(--dsw-alias-label-tertiary);
}
.ct-repo-pill[data-bound='true'] .ct-repo-icon {
  color: var(--dsw-alias-label-secondary);
}
.ct-repo-caption {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-xs);
}
.ct-repo-value {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.ct-repo-chevron {
  flex: none;
  width: 12px;
  height: 12px;
  color: var(--dsw-alias-label-tertiary);
  transition: transform 140ms ease;
}
.ct-repo-pill[aria-expanded='true'] .ct-repo-chevron {
  transform: rotate(180deg);
}
.ct-repo-pill[aria-expanded='true'] {
  border-color: var(--dsw-alias-border-l3);
  background: var(--dsw-alias-interactive-bg-hover);
}
.ct-repo-pill {
  font-family: inherit;
  cursor: pointer;
}
.ct-repo-pill:disabled {
  opacity: 0.55;
  cursor: default;
}
/* One surface for every portalled picker (the repository pill above the
   composer and the workspace picker in the panel). Popovers are portalled to
   body and fixed-positioned, so neither the composer nor the panel scrollport
   can clip them. The fill is layer-3, one step above the cards, plus a faint
   top sheen: layer-2 is exactly the card colour, which made the old menu read
   as floating text instead of a panel. */
.ct-menu {
  position: fixed;
  z-index: 2147483000;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-sizing: border-box;
  overflow: auto;
  padding: 6px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 16px;
  background: var(--dsw-menu-surface-fill, var(--dsw-specific-menu));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  box-shadow: var(--dsw-elevation-panel);
  color: var(--dsw-alias-label-primary);
  font-size: var(--ct-fs-sm);
  line-height: 16px;
  transform-origin: bottom center;
  animation: ct-menu-rise 140ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
/* The data-side attribute picks the entry direction; the route keeps at most
   the room on that side of the trigger. */
.ct-menu[data-side='down'] {
  transform-origin: top center;
  animation-name: ct-menu-drop;
}
.ct-menu:focus {
  outline: none;
}
@keyframes ct-menu-rise {
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
  to { opacity: 1; transform: none; }
}
@keyframes ct-menu-drop {
  from { opacity: 0; transform: translateY(-6px) scale(0.98); }
  to { opacity: 1; transform: none; }
}
.ct-menu-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px 7px;
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-xs);
  font-weight: 600;
  line-height: 15px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
/* How many rows the cap hid: a value line, not another option to pick. */
.ct-menu-foot {
  padding: 7px 10px 3px;
  margin-top: 2px;
  border-top: 1px solid var(--dsw-alias-border-l3);
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-xs);
  line-height: 15px;
}

/* The accent tick turns the head into a title bar instead of one more row. */
.ct-menu-head::before {
  content: '';
  flex: none;
  width: 2px;
  height: 12px;
  border-radius: 1px;
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 8px var(--dsw-alias-state-business-primary);
}
.ct-menu-sep {
  height: 1px;
  margin: 5px 8px;
  background: linear-gradient(90deg, transparent, var(--dsw-alias-border-l3) 18%, var(--dsw-alias-border-l3) 82%, transparent);
}
.ct-menu-option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  box-sizing: border-box;
  width: 100%;
  min-height: 34px;
  margin: 0;
  padding: 0 10px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 110ms ease, color 110ms ease;
}
@media (hover: hover) {
  .ct-menu-option:hover {
    background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 13%, transparent);
  }
}
.ct-menu-option:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: -2px;
}
.ct-menu-option-active {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 15%, transparent);
}
.ct-menu-option[aria-selected='true'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 20%, transparent);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
/* A 2px accent bar on the selected row survives the hover fill, so the current
   choice stays visible while the pointer moves over the list. */
.ct-menu-option[aria-selected='true']::before {
  content: '';
  position: absolute;
  left: 0;
  top: 7px;
  bottom: 7px;
  width: 2px;
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary);
}
.ct-menu-check {
  flex: none;
  width: 14px;
  color: var(--dsw-alias-state-business-primary);
  font-size: var(--ct-fs-sm);
  text-align: center;
}
.ct-menu-option-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ct-menu-tag {
  flex: none;
  margin-left: auto;
  padding: 1px 6px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 999px;
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-xs);
  line-height: 14px;
  letter-spacing: 0.04em;
}
.ct-menu-note {
  margin: 4px 8px 2px;
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-xs);
  line-height: 16px;
}
.ct-repo-note {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 180px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-sm);
  line-height: 18px;
}
/* ---- Skin palettes ------------------------------------------------------
   One pair, picked by the host scheme. 白昼冷晶 (upstream Obsidian Prism's light
   theme: #F4F7FB ground, #FFF cards, #2563EB accent) is the light half;
   深空黑曜 is the dark half. body[data-ds-dark-theme] — the attribute the host
   theme presenter sets — swaps in the dark one, so DSH's own 深色 / 亮色 switch
   is the only control. color-scheme is deliberately absent: html already
   carries the host's, and a local value here would fight it. */
.ct-skin[data-palette='auto'] {
  --dsw-alias-label-primary: #0f172a;
  --dsw-alias-label-secondary: #334155;
  --dsw-alias-label-tertiary: #4b5b73;
  --dsw-alias-state-business-primary: #2563eb;
  --dsw-alias-link: #1d4ed8;
  --dsw-alias-chart-system: #2563eb;
  --dsw-alias-chart-tools: #7c3aed;
  --dsw-alias-chart-messages: #059669;
  --dsw-alias-state-warn-primary: #d97706;
  --dsw-alias-state-error-primary: #dc2626;
}
body[data-ds-dark-theme] .ct-skin[data-palette='auto'] {
  --dsw-alias-label-primary: #f4f5f9;
  --dsw-alias-label-secondary: #c3c8d4;
  --dsw-alias-label-tertiary: #8a91a0;
  --dsw-alias-state-business-primary: #6f9bff;
  --dsw-alias-link: #8fb4ff;
  --dsw-alias-chart-system: #6f9bff;
  --dsw-alias-chart-tools: #b18cff;
  --dsw-alias-chart-messages: #5fd0c8;
  --dsw-alias-state-warn-primary: #f0b45c;
  --dsw-alias-state-error-primary: #ff7b72;
}
/* ---- Prism art layer (host surfaces) -------------------------------------
   The palette only repaints tokens, which leaves every host surface flat. The
   art upstream draws in its stylesheet — the smoked user bubble, hairline
   rules, slim scrollbars, the composer sheen — is addressed here through DSH's
   own semantic attributes; the backdrop itself is the one static gradient
   further down. applyOptics() is the only switch: it writes data-ct-palette and
   data-ct-art on <body> — always 'auto' and 'on' since 2.8.2, which dropped the
   art switch — and every rule below stays gated on data-ct-art='on'. */
body[data-ct-art='on'] [data-conversation-region='chat'] [data-message-bubble] {
  border-radius: 16px;
  padding: 10px 15px;
  border: 1px solid var(--dsw-alias-border-l2);
}
body[data-ct-art='on'][data-ds-dark-theme] [data-message-bubble] {
  background-image: linear-gradient(rgba(255, 255, 255, 0.022) 0%, transparent 55%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.058), 0 6px 20px -10px rgba(0, 0, 0, 0.44);
}
body[data-ct-art='on']:not([data-ds-dark-theme]) [data-message-bubble] {
  background-image: none;
  box-shadow: inset 0 1px 0 #ffffff, 0 4px 16px -10px rgba(15, 23, 42, 0.1);
}
/* CJK prose breathes a little wider than the host default. */
body[data-ct-art='on'] [data-conversation-region='chat'] :is(p, li) {
  line-height: 1.72;
  letter-spacing: 0.005em;
}
body[data-ct-art='on'] [data-conversation-region='chat'] hr {
  border: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent) 16%, color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent) 84%, transparent 100%);
}
body[data-ct-art='on'] [data-conversation-region='chat'] blockquote {
  position: relative;
  margin: 10px 0;
  padding: 7px 16px 7px 15px;
  border: 0;
  border-radius: 2px 0 0 2px;
  background-image: linear-gradient(90deg, color-mix(in srgb, var(--dsw-alias-state-business-primary) 4%, rgba(128, 128, 128, 0.028)) 0%, rgba(128, 128, 128, 0.022) 76%, transparent 98%);
}
body[data-ct-art='on'] [data-conversation-region='chat'] blockquote::before {
  content: '';
  position: absolute;
  left: 0;
  top: 2px;
  bottom: 2px;
  width: 1.5px;
  border-radius: 999px;
  background: linear-gradient(color-mix(in srgb, var(--dsw-alias-state-business-primary) 68%, transparent) 0%, color-mix(in srgb, var(--dsw-alias-chart-tools) 42%, transparent) 100%);
}
body[data-ct-art='on'] [data-conversation-scroll]::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
body[data-ct-art='on'] [data-conversation-scroll]::-webkit-scrollbar-track {
  background: transparent;
}
body[data-ct-art='on'] [data-conversation-scroll]::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent);
  border-radius: 999px;
}
body[data-ct-art='on'][data-ds-dark-theme] [data-composer-card] {
  background-image: linear-gradient(rgba(255, 255, 255, 0.03) 0%, transparent 58%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 10px 30px -18px rgba(0, 0, 0, 0.5);
}
/* The composer keeps every surface the host gives it. Its seat paints an opaque
   fade band that clips the transcript as it scrolls out from under the card, and
   the card itself stays opaque. 2.4.2 made both translucent so the old horizon
   glow could reach the window edge; that also let transcript text show through
   the card, so 2.4.8 returned them to the host. The card still gets the art's
   own sheen and shadow. */
body[data-ct-art='on']:not([data-ds-dark-theme]) [data-composer-card] {
  background-image: linear-gradient(rgba(255, 255, 255, 0.6) 0%, transparent 60%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 6px 20px -16px rgba(15, 23, 42, 0.28);
}
/* The conversation backdrop belongs to the host: 3.15.0 removed the static
   bottom-lit gradient and the composer-seat copy, so the transcript scrolls
   over the host's own flat surface. Do not add a background-image back here
   (and never a canvas); the removed glow's history is in docs/UI.md. */
/* The host's own context meter (ring + percentage in the composer footer) is
   the same reading the vial carries, so the art layer hides it. */
body[data-ct-art='on'] [data-composer-dock] button[aria-haspopup='dialog'] {
  display: none !important;
}
/* The composer stats line under the composer is the host's own text; the art
   layer hides it and the vial popover carries the same readings. */
body[data-ct-art='on'] [data-composer-stat] {
  display: none !important;
}

/* ---- Reasoning effort slider (inside the official model menu) -------------
   Injected as a sibling of the official 推理等级 row, so it inherits the menu
   surface and its tokens. Geometry follows the reference slider
   (dsh-codex-effort-slider): one 28px pill track, an accent fill that ends at
   the knob centre, a white circular knob that fills the tube, and 3px ticks at
   every level. */
.ct-effort {
  display: block;
  box-sizing: border-box;
  padding: 2px 10px 6px;
  --ct-effort-accent: hsl(240 92% 62%);
  --ct-effort-glow: hsl(240 92% 66% / 0.5);
}
.ct-effort-track {
  position: relative;
  display: block;
  height: 28px;
  border-radius: 999px;
  background: var(--dsw-alias-border-l1, rgba(15, 17, 21, 0.09));
  cursor: pointer;
  touch-action: none;
  transition: box-shadow 200ms ease;
}
.ct-effort-track:focus-visible {
  outline: 2px solid var(--ct-effort-accent);
  outline-offset: 2px;
}
.ct-effort-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 14px;
  border-radius: 14px 0 0 14px;
  background: var(--ct-effort-accent);
  pointer-events: none;
}
.ct-effort-dot {
  position: absolute;
  top: 50%;
  width: 3px;
  height: 3px;
  margin: -1.5px 0 0 -1.5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 26%, transparent);
  transition: opacity 140ms ease;
  pointer-events: none;
}
.ct-effort-gem {
  position: absolute;
  top: 50%;
  left: 14px;
  width: 28px;
  height: 28px;
  margin-top: -14px;
  margin-left: -14px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.34), 0 0 0 0.5px rgba(0, 0, 0, 0.06),
    0 0 calc(var(--ct-effort-energy, 0) * 12px) var(--ct-effort-glow);
  pointer-events: none;
  transition: left 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
/* Highest level: the tube glows violet and the fill turns violet at its end. */
.ct-effort[data-energy='1'] .ct-effort-track {
  box-shadow: 0 0 calc(var(--ct-effort-energy, 0) * 16px) color-mix(in srgb, var(--ct-effort-glow) 80%, transparent);
}
.ct-effort[data-energy='0'] .ct-effort-star,
.ct-effort[data-energy='0'] .ct-effort-energy-sweep {
  animation-play-state: paused;
}
/* The energy layer is the reference slider's violet nebula: it covers the filled
   part of the rail only, and one custom property drives its strength, so "turning
   on" is a colour interpolation the compositor does for us. */
.ct-effort-energy {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 14px;
  border-radius: 14px 0 0 14px;
  overflow: hidden;
  opacity: var(--ct-effort-energy, 0);
  transition: opacity 200ms ease;
  background: linear-gradient(90deg, #3b1178 0%, #6d28d9 30%, #9333ea 62%, #c084fc 100%);
  pointer-events: none;
}
.ct-effort-energy-sweep {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 18%, rgba(255, 255, 255, 0.3) 50%, transparent 82%);
  transform: translateX(100%);
  animation: ct-effort-sweep 2.4s linear infinite;
}
@keyframes ct-effort-sweep {
  0% { transform: translateX(100%); }
  100% { transform: translateX(-100%); }
}
/* Stardust rides its own layer: if it shared the nebula's opacity, the stars
   would sit at 0.25 on the high tier and read as absent. */
.ct-effort-stars {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 14px;
  border-radius: 14px 0 0 14px;
  overflow: hidden;
  opacity: var(--ct-effort-star-opacity, 0);
  transition: opacity 200ms ease;
  pointer-events: none;
}
.ct-effort-star {
  position: absolute;
  left: 0;
  right: 0;
  height: 3px;
  margin-top: -1.5px;
  animation-name: ct-effort-star-sweep;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  pointer-events: none;
}
.ct-effort-star-dot {
  position: absolute;
  left: 100%;
  top: 0;
  width: 3px;
  height: 3px;
  margin-left: -1.5px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 0 4px rgba(255, 255, 255, 0.85);
  opacity: var(--ct-effort-b, 1);
  transform: scale(var(--ct-effort-b, 1));
}
@keyframes ct-effort-star-sweep {
  0% { transform: translate3d(0, 0, 0); opacity: 0; }
  6% { opacity: 1; }
  94% { opacity: 1; }
  100% { transform: translate3d(-100%, 0, 0); opacity: 0; }
}
body[data-ds-dark-theme] .ct-effort-star-dot {
  background: #f5f3ff;
  box-shadow: 0 0 5px rgba(216, 180, 254, 0.95);
}
@media (prefers-reduced-motion: reduce) {
  .ct-effort-energy { transition: none; }
  .ct-effort-energy-sweep { display: none; }
}
.ct-effort[data-motion='off'] .ct-effort-star,
.ct-effort[data-motion='off'] .ct-effort-energy-sweep {
  animation-play-state: paused;
}
.ct-effort[data-motion='off'] .ct-effort-gem,
.ct-effort[data-motion='off'] .ct-effort-dot,
.ct-effort[data-motion='off'] .ct-effort-track {
  transition: none;
}
.ct-effort[data-busy='true'] .ct-effort-track {
  cursor: progress;
  opacity: 0.72;
}
.ct-effort-error {
  margin: 4px 0 0;
  color: var(--dsw-alias-state-error-primary);
  font-size: var(--ct-fs-xs);
  line-height: 15px;
}
.ct-effort-error:empty {
  display: none;
}

/* ---- Composer dock: vial + repository pill ------------------------------ */
.ct-dock-tools {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
  margin-left: auto;
}
.ct-vial {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 26px;
  margin: 0;
  padding: 0 10px 0 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  /* Same surface as the host's own composer dock rows (the todo bar paints
     --dsw-specific-menu): at layer-2 the chip read darker than the task bar
     and the input card right below it. */
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: var(--ct-fs-sm);
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}
@media (hover: hover) {
  .ct-vial:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    border-color: var(--dsw-alias-border-l3);
  }
}
.ct-vial:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 1px;
}
.ct-vial[aria-expanded='true'] {
  border-color: var(--dsw-alias-border-l3);
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-primary);
}
.ct-vial[data-critical='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 55%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.ct-vial-mini {
  display: block;
  flex: none;
  width: 10px;
  height: 16px;
  overflow: visible;
}
.ct-vial-track {
  fill: none;
  stroke: currentColor;
  stroke-width: 1;
  opacity: 0.45;
}
.ct-vial-liquid {
  fill: currentColor;
  opacity: 0.88;
  transition: y 600ms cubic-bezier(0.22, 1, 0.36, 1), height 600ms cubic-bezier(0.22, 1, 0.36, 1);
}
/* Motion tiers: "subtle" drops the page/menu entrances and the liquid height
   transition but leaves the companions alive; "off" also freezes the vial
   simulator (the JS passes reducedMotion) and the companions. */
.ct-page[data-motion='subtle'] .ct-content,
.ct-page[data-motion='off'] .ct-content {
  animation: none;
}
.ct-skin[data-motion='subtle'] .ct-vial-liquid,
.ct-skin[data-motion='off'] .ct-vial-liquid {
  transition: none;
}
.ct-vial-threshold {
  stroke: var(--dsw-alias-state-warn-primary);
  stroke-width: 1;
  opacity: 0.9;
}
.ct-vial-pct {
  font-weight: 500;
}
.ct-vial-popover {
  position: fixed;
  z-index: 2147483000;
  display: grid;
  gap: 10px;
  box-sizing: border-box;
  overflow: auto;
  padding: 12px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 16px;
  background: var(--dsw-menu-surface-fill, var(--dsw-specific-menu));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  box-shadow: var(--dsw-elevation-panel);
  color: var(--dsw-alias-label-primary);
  font-size: var(--ct-fs-sm);
  line-height: 16px;
  transform-origin: bottom left;
  animation: ct-menu-rise 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.ct-vial-popover[data-side='down'] {
  transform-origin: top left;
  animation-name: ct-menu-drop;
}
.ct-vial-popover:focus {
  outline: none;
}
.ct-vial-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-xs);
  font-weight: 600;
  line-height: 15px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.ct-vial-head-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.ct-vial-level {
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  font-size: var(--ct-fs-xs);
  font-weight: 500;
  line-height: 14px;
  letter-spacing: 0.04em;
  text-transform: none;
}
.ct-vial-bar i[data-kind='total'] {
  background: var(--dsw-alias-state-business-primary);
}
.ct-vial-close {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: var(--ct-fs-lg);
  line-height: 1;
  cursor: pointer;
}
@media (hover: hover) {
  .ct-vial-close:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-primary);
  }
}
.ct-vial-close:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 1px;
}
.ct-vial-body {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
.ct-vial-canvas {
  display: block;
  width: 96px;
  height: 220px;
}
.ct-vial-stats {
  display: grid;
  gap: 8px;
  align-content: start;
  min-width: 0;
}
.ct-vial-percent {
  font-size: var(--ct-fs-xl);
  font-weight: 600;
  line-height: 30px;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
.ct-vial[data-critical='true'] .ct-vial-percent,
.ct-vial-popover[data-critical='true'] .ct-vial-percent {
  color: var(--dsw-alias-state-warn-primary);
}
.ct-vial-numbers {
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
}
.ct-vial-rows {
  display: grid;
  gap: 5px;
  margin: 0;
}
/* The host's composer stats line is hidden by the art layer; these rows carry
   the same readings inside the vial, separated from the context numbers. */
.ct-vial-usage {
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.ct-vial-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.ct-vial-row dt {
  color: var(--dsw-alias-label-tertiary);
}
.ct-vial-row dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.ct-vial-bar {
  display: flex;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--dsw-alias-border-l2);
}
.ct-vial-bar i {
  display: block;
  height: 100%;
  min-width: 0;
}
.ct-vial-bar i[data-kind='system'] {
  background: var(--dsw-alias-chart-system);
}
.ct-vial-bar i[data-kind='tools'] {
  background: var(--dsw-alias-chart-tools);
}
.ct-vial-bar i[data-kind='messages'] {
  background: var(--dsw-alias-chart-messages);
}
.ct-vial-legend {
  display: grid;
  gap: 4px;
}
.ct-vial-legend-row {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-tertiary);
  font-size: var(--ct-fs-xs);
  line-height: 15px;
}
.ct-vial-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 2px;
}
.ct-vial-dot[data-kind='system'] {
  background: var(--dsw-alias-chart-system);
}
.ct-vial-dot[data-kind='tools'] {
  background: var(--dsw-alias-chart-tools);
}
.ct-vial-dot[data-kind='messages'] {
  background: var(--dsw-alias-chart-messages);
}
.ct-vial-legend-row span:last-child {
  margin-left: auto;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}

/* Session recycle bin: menu row, footer entry and the two overlays. */
.ct-trash-menu-sep {
  height: 1px;
  margin: 4px 0;
  background: var(--dsw-alias-border-l1);
  opacity: 0.7;
}
.ct-trash-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: var(--ct-fs-md);
  text-align: left;
  cursor: pointer;
}
.ct-trash-menu-item:hover {
  background: var(--dsw-alias-bg-layer-2);
}
/* The purge row is the destructive one: same metrics as every other menu row,
   error colour only (the icon inherits the current colour). */
.ct-trash-menu-item--danger,
.ct-trash-menu-item--danger:hover {
  color: var(--dsw-alias-state-error-primary);
}
.ct-trash-menu-item--danger:hover {
  background: var(--dsw-alias-state-error-secondary);
}
.ct-bin-entry {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: none;
  /* The bin is the destructive doorway in the rail: label and icon in the error
     colour, still 12px like the rest of the entry. */
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: var(--ct-fs-sm);
  cursor: pointer;
}
.ct-bin-entry:hover {
  background: var(--dsw-alias-state-error-secondary);
  color: var(--dsw-alias-state-error-primary);
}
.ct-bin-icon {
  display: inline-flex;
}
.ct-bin-badge {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
  font-size: var(--ct-fs-xs);
  line-height: 16px;
  text-align: center;
}
.ct-trash-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.24));
  -webkit-backdrop-filter: var(--dsw-mask-blur, none);
  backdrop-filter: var(--dsw-mask-blur, none);
}
.ct-trash-modal {
  position: relative;
  width: min(520px, 100%);
  max-height: min(80vh, 720px);
  overflow: auto;
  padding: 18px;
  border-radius: 16px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.38);
}
.ct-trash-modal-wide {
  width: min(880px, 100%);
}
.ct-trash-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.ct-trash-head h3 {
  margin: 0;
  font-size: var(--ct-fs-lg);
}
/* Only the delete confirmation takes the error colour; the bin panel's own
   heading stays neutral because opening the bin is not destructive. */
.ct-trash-title-danger {
  color: var(--dsw-alias-state-error-primary);
}
.ct-trash-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ct-trash-body .ct-panel {
  margin: 0;
  box-shadow: none;
}
.ct-trash-close {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--dsw-alias-label-secondary);
  font-size: var(--ct-fs-lg);
  line-height: 1;
  cursor: pointer;
}
.ct-trash-close:hover {
  background: var(--dsw-alias-bg-layer-3);
  color: var(--dsw-alias-label-primary);
}
`

    function percent(value) {
      return Math.round((Number(value) || 0) * 100) + '%'
    }

    function labelOf(t, id) {
      const key = 'level' + id.charAt(0).toUpperCase() + id.slice(1)
      return t(key)
    }

    /** Two directory spellings that name the same place, for the move button. */
    function samePathDraft(a, b) {
      const clean = function (value) {
        return String(value || '').trim().replace(/[\\/]+$/, '').toLowerCase()
      }
      return clean(a) === clean(b)
    }

    /** Absolute on Windows (`C:\x`, `\\host\share`) or POSIX (`/x`). */
    function looksAbsolute(value) {
      return /^([A-Za-z]:[\\/]|\\\\|\/)/.test(String(value || '').trim())
    }

    /**
     * The one button standard for this page. `ct-btn` is the geometry, the
     * `ct-btn--primary` modifier only adds emphasis, and `data-action` gives
     * tests a stable handle. No panel may style its own button.
     */
    function actionButton(action, label, options) {
      const config = options || {}
      return h('button', {
        // Rendered inside an array by actionRow(), so it needs its own key; the
        // action id is already unique within a row.
        key: action,
        type: 'button',
        className: 'ct-btn' + (config.primary ? ' ct-btn--primary' : '') + (config.danger ? ' ct-btn--danger' : ''),
        'data-action': action,
        disabled: config.disabled === true,
        title: config.title || '',
        onClick: config.onClick,
      }, label)
    }

    /** Every panel renders its buttons in this row and nothing else. */
    function actionRow(children) {
      return h('div', { className: 'ct-actions' }, children)
    }

    function timeLabel(value) {
      if (!value) return ''
      const date = new Date(value)
      return isNaN(date.getTime()) ? String(value) : date.toLocaleString()
    }

    function readJson(response) {
      return response.json().catch(function () { return null }).then(function (body) {
        if (!response.ok) {
          throw new Error(body && body.error ? body.error : 'HTTP ' + response.status)
        }
        return body
      })
    }

    function messageOf(error) {
      return error && error.message ? error.message : String(error)
    }

    /**
     * The account's repositories, cached for five minutes. The session header
     * remounts on every session switch, and listing repositories is a `gh`
     * round trip; a cache keeps switching sessions free.
     */
    const REPO_CACHE_MS = 5 * 60_000
    const repoCache = { repos: null, error: null, at: 0, pending: null }

    function loadOnlineRepos() {
      if (repoCache.repos && Date.now() - repoCache.at < REPO_CACHE_MS) {
        return Promise.resolve({ repos: repoCache.repos, error: repoCache.error })
      }
      if (repoCache.pending) return repoCache.pending
      repoCache.pending = fetch(GH_ONLINE_API, { credentials: 'same-origin' })
        .then(readJson)
        .then(function (body) {
          // `truncated` / `total` ride on the array so the picker can say
          // "showing N of M" without another state hook (the host caps the list
          // at `REPO_LIMIT`; the account can have more repositories than that).
          const repos = body && Array.isArray(body.repos) ? body.repos : []
          repos.truncated = Boolean(body && body.truncated === true)
          repos.total = Number(body && body.total) > 0 ? Number(body.total) : repos.length
          repoCache.repos = repos
          repoCache.error = body && body.error ? String(body.error) : null
          repoCache.at = Date.now()
          return { repos, error: repoCache.error }
        })
        .catch(function (error) {
          // Keep the rows a previous listing returned; only the note says it failed.
          repoCache.repos = repoCache.repos || []
          repoCache.error = 'failed'
          repoCache.at = Date.now()
          return { repos: repoCache.repos, error: 'failed', detail: messageOf(error) }
        })
        .then(function (result) {
          repoCache.pending = null
          return result
        })
      return repoCache.pending
    }

    /**
     * The local token heatmap for a blank Session, cached for a minute per range:
     * the dock remounts on every session switch, while the grid only moves when a
     * session ends. A failed read keeps whatever was already painted (or nothing).
     * The range tabs call the route again because the intensity steps are scaled
     * to the selected window, not to the whole board.
     */
    const USAGE_HEATMAP_MS = 60_000
    /* Gap between the card and the composer block above it: the card hangs just
       above the input area instead of floating at the top of an empty chat. */
    const HEAT_BOTTOM_GAP = 16
    /* Blank Session only: how far above the chat bottom the pushed-down composer seat stops. */
    const HEAT_SEAT_GAP = 24
    const HEAT_RANGES = [
      { id: '7d', label: 'heatRange7d' },
      { id: '30d', label: 'heatRange30d' },
      { id: 'all', label: 'heatRangeAll' },
    ]
    const usageHeat = { bodies: {}, at: {}, pending: {} }

    function loadUsageHeatmap(range) {
      const key = range === '7d' || range === '30d' ? range : 'all'
      const cached = usageHeat.bodies[key]
      if (cached && Date.now() - (usageHeat.at[key] || 0) < USAGE_HEATMAP_MS) {
        return Promise.resolve(cached)
      }
      if (usageHeat.pending[key]) return usageHeat.pending[key]
      usageHeat.pending[key] = fetch(USAGE_API + '?range=' + key, { credentials: 'same-origin' })
        .then(readJson)
        .then(function (body) {
          const grid = body && body.ok && Array.isArray(body.columns) ? body : null
          if (grid) {
            usageHeat.bodies[key] = grid
            usageHeat.at[key] = Date.now()
          }
          return usageHeat.bodies[key] || null
        })
        .catch(function () { return usageHeat.bodies[key] || null })
        .then(function (result) {
          usageHeat.pending[key] = null
          return result
        })
      return usageHeat.pending[key]
    }

    function repoErrorText(t, error) {
      if (error === 'gh-not-installed' || error === 'not-authenticated') return t('repoUnavailable')
      if (error === 'network') return t('repoNetwork')
      return t('repoFailed')
    }

    /** The tier spec the vial draws its threshold from. */
    function levelSpecOf(settings) {
      const level = settings && settings.level ? settings.level : 'standard'
      const list = settings && Array.isArray(settings.levels) ? settings.levels : []
      const found = list.find(function (item) { return item && item.id === level })
      if (found && Number.isFinite(Number(found.thresholdRatio))) return found
      return { id: 'standard', thresholdRatio: 0.6, retainRatio: 0.16 }
    }

    /**
     * The readings the host prints under the composer (session tokens, cache
     * hit, decode speed, turns/steps). The art layer hides that line, so the
     * vial carries the same numbers — read from the same two projections the
     * official pills use, and only when the host actually serves them.
     */
    function vialUsage(usage, stats) {
      const out = { total: null, cacheHit: null, speed: null, turns: null, steps: null }
      const count = (value) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0)
      if (usage && typeof usage === 'object') {
        const cacheRead = count(usage.cacheReadTokens)
        const prompt = count(usage.uncachedInputTokens) + cacheRead + count(usage.cacheWriteTokens)
        const total = prompt + count(usage.outputTokens)
        if (total > 0) {
          out.total = total
          if (prompt > 0) out.cacheHit = Math.round((cacheRead / prompt) * 100)
        }
      }
      if (stats && typeof stats === 'object') {
        if (typeof stats.turns === 'number' && stats.turns >= 0) out.turns = stats.turns
        if (typeof stats.steps === 'number' && stats.steps >= 0) out.steps = stats.steps
        const decodeMs = count(stats.decodeMs)
        const decodeTokens = count(stats.decodeTokens)
        if (decodeMs > 0 && decodeTokens > 0) out.speed = decodeTokens / (decodeMs / 1000)
      }
      return out
    }

    /**
     * Fold the official `contextPressure` projection into the numbers the vial
     * and the panel show. The threshold mirrors the documented server formula
     * `floor(min(W × ratio, W − 65,536))`; the output reservation is unknown on
     * the client, so this is the same upper bound `compression_context` reports.
     */
    function vialMeter(pressure, spec) {      const usedRaw = pressure && (pressure.projectedTokens !== undefined ? pressure.projectedTokens : pressure.pressureTokens)
      const used = Number(usedRaw)
      const window = Number(pressure && pressure.contextWindow)
      if (!Number.isFinite(used) || used < 0 || !Number.isFinite(window) || window <= 0) return null
      const ratio = Number(spec && spec.thresholdRatio)
      const retainRatio = Number(spec && spec.retainRatio)
      const threshold = Math.max(1, Math.floor(Math.min(
        window * (Number.isFinite(ratio) && ratio > 0 ? ratio : 0.6),
        window - CONTEXT_HEADROOM,
      )))
      const retain = Math.max(0, Math.floor(window * (Number.isFinite(retainRatio) && retainRatio >= 0 ? retainRatio : 0.16)))
      const until = Math.max(0, threshold - used)
      return {
        used,
        window,
        threshold,
        retain,
        until,
        percent: Math.min(1, used / window),
        thresholdPercent: Math.min(1, threshold / window),
        critical: until <= threshold * 0.15,
      }
    }

    /** Compact token labels for the dock and the vial popover. */
    function tokenLabel(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '—'
      if (number >= 1_000_000_000) {
        return (Math.round((number / 1_000_000_000) * 100) / 100) + 'B'
      }
      if (number >= 1_000_000) {
        const scaled = number / 1_000_000
        return (scaled >= 10 ? Math.round(scaled) : Math.round(scaled * 10) / 10) + 'M'
      }
      if (number >= 1_000) {
        const scaled = number / 1_000
        return (scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10) + 'K'
      }
      return String(Math.round(number))
    }

    /** Byte counts for the model rows: 15.98 GB, 168 MB, 44 KB. */
    function bytesLabel(value) {
      const number = Number(value)
      if (!Number.isFinite(number) || number <= 0) return '0 B'
      if (number >= 1e9) return String(Math.round((number / 1e9) * 100) / 100).replace(/\.0+$/, '') + ' GB'
      if (number >= 1e6) return Math.round(number / 1e6) + ' MB'
      if (number >= 1e3) return Math.round(number / 1e3) + ' KB'
      return Math.round(number) + ' B'
    }

    /**
     * Whether the host theme is dark. A palette no longer decides this: the two
     * palettes carry both modes and ride whatever DSH is set to, so the vial
     * reads the document instead of the setting. `body[data-ds-dark-theme]` is
     * the presenter's own attribute, so it wins when present; the CSS
     * `color-scheme` and the media query are the fallbacks for a host without
     * the presenter.
     */
    function hostIsDark() {
      try {
        if (typeof document !== 'undefined' && document.body
          && typeof document.body.hasAttribute === 'function'
          && document.body.hasAttribute('data-ds-dark-theme')) {
          return true
        }
        const scheme = typeof window !== 'undefined' && window.getComputedStyle
          ? window.getComputedStyle(document.documentElement).colorScheme
          : ''
        if (scheme) return scheme.indexOf('dark') >= 0
      } catch {
        // Fall through to the media query.
      }
      return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
        : true
    }

    /**
     * Load one vendored UMD module once. The scripts are served by the host
     * route `/compression-tiers/vendor/<name>`; the version query keeps a stale
     * copy from surviving a plugin update in the browser cache.
     */
    function loadVendor(key) {
      const spec = VENDOR_SCRIPTS[key]
      if (!spec) return Promise.reject(new Error('unknown vendor script: ' + key))
      if (spec.pending) return spec.pending
      spec.pending = new Promise(function (resolve, reject) {
        if (typeof window === 'undefined' || typeof document === 'undefined' || !document.head) {
          reject(new Error('no document'))
          return
        }
        if (window[spec.global]) {
          resolve(window[spec.global])
          return
        }
        const script = document.createElement('script')
        script.src = VENDOR_BASE + spec.file + '?v=' + PLUGIN_VERSION
        script.async = true
        script.onload = function () {
          const lib = window[spec.global]
          if (lib) resolve(lib)
          else reject(new Error('vendor global is missing: ' + spec.global))
        }
        script.onerror = function () {
          reject(new Error('vendor script failed: ' + spec.file))
        }
        document.head.appendChild(script)
      })
      spec.pending.catch(function () {
        // A transient failure (for example the plugin was still activating)
        // must not poison the module for the rest of the session.
        spec.pending = null
      })
      return spec.pending
    }

    /**
     * The settings snapshot is shared by the panel and the composer dock: one
     * request fills the tier spec, the palette and the mascot flag. Actions that
     * write settings hand the response back here so both surfaces agree.
     */
    const settingsCache = { body: null, at: 0, pending: null, listeners: new Set() }
    const SETTINGS_CACHE_MS = 60_000

    function rememberSettings(body) {
      if (!body || typeof body !== 'object') return
      settingsCache.body = body
      settingsCache.at = Date.now()
      // The dock and the composer row read the same snapshot as the panel; a
      // save in the panel must reach them without waiting for a remount.
      settingsCache.listeners.forEach(function (listener) {
        try {
          listener(body)
        } catch {
          // One stale surface must not break the write that just succeeded.
        }
      })
    }

    function subscribeSettings(listener) {
      settingsCache.listeners.add(listener)
      return function () {
        settingsCache.listeners.delete(listener)
      }
    }

    function loadSettingsSnapshot() {
      if (settingsCache.body && Date.now() - settingsCache.at < SETTINGS_CACHE_MS) {
        return Promise.resolve(settingsCache.body)
      }
      if (settingsCache.pending) return settingsCache.pending
      settingsCache.pending = fetch(API, { credentials: 'same-origin' })
        .then(readJson)
        .then(function (body) {
          rememberSettings(body)
          return body
        })
        .catch(function (error) {
          // A stale snapshot still beats nothing, but a first load failure has to
          // stay visible: the caller shows it instead of pretending the defaults
          // on screen are what the file says.
          if (settingsCache.body) return settingsCache.body
          throw error
        })
        .then(function (body) {
          settingsCache.pending = null
          return body
        }, function (error) {
          settingsCache.pending = null
          throw error
        })
      return settingsCache.pending
    }

    /** Ratios for the vial's hover slices; zero usage yields a neutral split. */
    function breakdownRatios(breakdown) {
      if (!breakdown) return [0.08, 0.27, 0.12]
      const system = Number(breakdown.systemTokens) || 0
      const tools = Number(breakdown.toolsTokens) || 0
      const messages = Number(breakdown.messageTokens) || 0
      const total = system + tools + messages
      return total > 0 ? [system / total, tools / total, messages / total] : [0.08, 0.27, 0.12]
    }

    /**
     * Anchor a portalled menu to its trigger. Menus open upward by default:
     * the composer dock sits right above the input card, and the panel picker
     * usually sits in the lower half of the frame. A trigger with too little
     * room above and more room below flips down instead of clipping. A
     * right-aligned trigger (the repository pill) also right-aligns its menu, so
     * the list grows toward the middle instead of past the card edge.
     */
    function placeMenu(node, options) {
      const opts = options || {}
      const rect = node && typeof node.getBoundingClientRect === 'function'
        ? node.getBoundingClientRect()
        : { top: 0, bottom: 0, left: 0, width: 260 }
      const win = typeof window === 'undefined' ? null : window
      const viewportWidth = win && win.innerWidth ? win.innerWidth : 1024
      const viewportHeight = win && win.innerHeight ? win.innerHeight : 768
      const minWidth = typeof opts.minWidth === 'number' ? opts.minWidth : 240
      const extraWidth = typeof opts.extraWidth === 'number' ? opts.extraWidth : 0
      const cap = typeof opts.maxHeight === 'number' ? opts.maxHeight : 320
      const width = Math.min(
        Math.max(minWidth, Math.round(rect.width) + extraWidth),
        Math.max(220, viewportWidth - 24),
      )
      const rawLeft = opts.align === 'end' ? rect.left + rect.width - width : rect.left
      const left = Math.max(8, Math.min(Math.round(rawLeft), Math.round(viewportWidth - width - 8)))
      const gap = 8
      const roomAbove = Math.round(rect.top - gap - 8)
      const roomBelow = Math.round(viewportHeight - rect.bottom - gap - 8)
      const up = roomAbove >= 200 || roomAbove >= roomBelow
      if (up) {
        return {
          up: true,
          left,
          width,
          bottom: Math.round(viewportHeight - rect.top + gap),
          maxHeight: Math.max(140, Math.min(cap, roomAbove)),
        }
      }
      return {
        up: false,
        top: Math.round(rect.bottom + gap),
        left,
        width,
        maxHeight: Math.max(140, Math.min(cap, roomBelow)),
      }
    }

    /** The fixed-position style of a placed menu (see `placeMenu`). */
    function menuStyle(placement) {
      const at = placement || { up: false, left: 0, width: 288, maxHeight: 320 }
      const style = { left: at.left + 'px', width: at.width + 'px', maxHeight: at.maxHeight + 'px' }
      if (at.up) style.bottom = at.bottom + 'px'
      else style.top = at.top + 'px'
      return style
    }

    /**
     * Close a menu from outside: a mousedown on anything but the trigger or the
     * menu, Escape, or a window resize (a fixed-position menu would otherwise
     * keep pointing at where its trigger used to be).
     */
    function useMenuDismiss(open, close, triggerRef, menuRef) {
      React.useEffect(function () {
        if (!open) return undefined
        const doc = typeof document === 'undefined' ? null : document
        const win = typeof window === 'undefined' ? null : window
        const onDown = function (event) {
          const target = event && event.target
          if (triggerRef.current && target && triggerRef.current.contains(target)) return
          if (menuRef.current && target && menuRef.current.contains(target)) return
          close()
        }
        const onKey = function (event) {
          if (event.key !== 'Escape') return
          close()
          // Escape is a keyboard action: focus belongs back on the trigger
          // rather than on a menu that is about to unmount.
          const node = triggerRef && triggerRef.current
          if (node && typeof node.focus === 'function') {
            try { node.focus() } catch { /* the trigger may already be gone */ }
          }
        }
        const onResize = function () { close() }
        if (doc) doc.addEventListener('mousedown', onDown)
        if (doc) doc.addEventListener('keydown', onKey)
        if (win) win.addEventListener('resize', onResize)
        return function () {
          if (doc) doc.removeEventListener('mousedown', onDown)
          if (doc) doc.removeEventListener('keydown', onKey)
          if (win) win.removeEventListener('resize', onResize)
        }
      }, [open])
    }

    /** Move focus into the open menu so the arrow keys work without a click. */
    function useMenuFocus(open, menuRef) {
      React.useLayoutEffect(function () {
        if (!open) return
        const node = menuRef.current
        if (node && typeof node.focus === 'function') node.focus()
      }, [open])
    }

    /**
     * The index a listbox key moves the highlight to, or null when the key is
     * not a move: Enter selects and Escape closes, and both belong to the
     * caller.
     */
    function menuMove(key, current, count) {
      if (count <= 0) return null
      if (key === 'Home') return 0
      if (key === 'End') return count - 1
      const index = typeof current === 'number' && current >= 0 ? current % count : 0
      if (key === 'ArrowDown') return (index + 1) % count
      if (key === 'ArrowUp') return (index - 1 + count) % count
      return null
    }

    /**
     * The optical context vial. The dock shows a one-line reading; opening it
     * mounts the vendored shallow-water vial in a portalled dialog with the
     * live pressure, the tier threshold and the system/tools/conversation
     * split from the official `contextBreakdown` projection.
     */
    function ContextVial(props) {
      const t = props.t
      const meter = props.meter || null
      const breakdown = props.breakdown || null
      const usage = props.usage || { total: null, cacheHit: null, speed: null, turns: null, steps: null }
      const appearance = APPEARANCE
      const [open, setOpen] = React.useState(false)
      const [failed, setFailed] = React.useState(false)
      const triggerRef = React.useRef(null)
      const panelRef = React.useRef(null)
      const canvasRef = React.useRef(null)
      const controllerRef = React.useRef(null)
      const loopRef = React.useRef(0)
      const openRef = React.useRef(false)
      const placement = React.useRef(null)
      const stateRef = React.useRef(null)
      const lastTickRef = React.useRef(0)
      openRef.current = open

      const ratios = breakdownRatios(breakdown)
      stateRef.current = {
        fill: meter ? Math.max(0.06, Math.min(0.95, meter.percent)) : 0.06,
        maxTokens: meter ? meter.window : 512000,
        isDark: hostIsDark(),
        critical: Boolean(meter && meter.critical),
        streaming: false,
        hoveredSlice: -1,
        ratios: ratios,
        accentTone: 'cobalt',
        lightPreset: 'crystal',
      }

      function startLoop() {
        if (loopRef.current || typeof requestAnimationFrame !== 'function') return
        lastTickRef.current = 0
        const tick = function (now) {
          loopRef.current = 0
          const controller = controllerRef.current
          if (!controller || !openRef.current) return
          if (!lastTickRef.current) lastTickRef.current = now
          const dt = Math.max(0.001, Math.min(0.05, (now - lastTickRef.current) / 1000))
          lastTickRef.current = now
          controller.step(dt)
          if (!controller.isSettled()) loopRef.current = requestAnimationFrame(tick)
        }
        loopRef.current = requestAnimationFrame(tick)
      }

      React.useEffect(function () {
        if (!open) return undefined
        setFailed(false)
        let disposed = false
        loadVendor('vial').then(function (lib) {
          if (disposed || !canvasRef.current || typeof lib.mountPhysicalWaterVial !== 'function') return
          controllerRef.current = lib.mountPhysicalWaterVial(canvasRef.current, {
            fill: stateRef.current.fill,
            maxTokens: stateRef.current.maxTokens,
            isDark: stateRef.current.isDark,
            accentTone: 'cobalt',
            camp: 'gemini',
            streaming: false,
            reducedMotion: appearance.motion === 'off',
            getState: function () { return stateRef.current },
            onWake: function () { startLoop() },
          })
          startLoop()
        }).catch(function () {
          if (!disposed) setFailed(true)
        })
        return function () {
          disposed = true
          if (loopRef.current) {
            cancelAnimationFrame(loopRef.current)
            loopRef.current = 0
          }
          const controller = controllerRef.current
          controllerRef.current = null
          if (controller && typeof controller.dispose === 'function') {
            try { controller.dispose() } catch { /* the canvas may already be gone */ }
          }
        }
      }, [open])

      // New numbers, palette or motion tier wake the settled simulator.
      React.useEffect(function () {
        if (!open) return
        const controller = controllerRef.current
        if (!controller) return
        if (typeof controller.wake === 'function') controller.wake()
        startLoop()
      }, [open, meter && meter.used, appearance.palette, appearance.motion])

      useMenuDismiss(open, closeVial, triggerRef, panelRef)

      // A brand new Session has no official reading yet, and the host does not
      // paint its own context meter there either. A disabled "—" capsule would
      // be the only token UI in that state, so render nothing: the vial shows up
      // with the first reading and leaves again if the projection goes away.
      React.useEffect(function () {
        if (!meter) setOpen(false)
      }, [meter ? 1 : 0])
      if (!meter) return null

      function closeVial() {
        setOpen(false)
        const node = triggerRef.current
        if (node && typeof node.focus === 'function') {
          try { node.focus() } catch { /* focus can fail while unmounting */ }
        }
      }

      function toggle() {
        if (open) {
          closeVial()
          return
        }
        const node = triggerRef.current
        if (!node || typeof node.getBoundingClientRect !== 'function') return
        placement.current = placeMenu(node, { minWidth: 392, extraWidth: 8, maxHeight: 380, align: 'end' })
        setOpen(true)
      }

      const percentText = Math.min(100, Math.round(meter.percent * 100)) + '%'
      const ariaLabel = t('vialAria') + ' ' + percentText
      const fillRatio = Math.max(0.06, Math.min(1, meter.percent))
      const liquidHeight = 15 * fillRatio
      const liquidY = 16.5 - liquidHeight
      const thresholdY = 16.5 - 15 * meter.thresholdPercent

      const trigger = h('button', {
        key: 'vial-trigger',
        type: 'button',
        ref: triggerRef,
        className: 'ct-vial',
        'data-critical': meter.critical ? 'true' : 'false',
        'aria-haspopup': 'dialog',
        'aria-expanded': open ? 'true' : 'false',
        'aria-label': ariaLabel,
        title: ariaLabel,
        onClick: toggle,
      },
      h('svg', { className: 'ct-vial-mini', viewBox: '0 0 10 18', 'aria-hidden': 'true' },
        h('rect', { className: 'ct-vial-track', x: '2', y: '1.5', width: '6', height: '15', rx: '2.4' }),
        h('rect', { className: 'ct-vial-liquid', x: '2.8', y: String(liquidY), width: '4.4', height: String(liquidHeight), rx: '1.6' }),
        h('line', { className: 'ct-vial-threshold', x1: '1.2', x2: '8.8', y1: String(thresholdY), y2: String(thresholdY) })),
      h('span', { className: 'ct-vial-pct' }, percentText))

      if (!open) return trigger

      const usedParts = breakdown
        ? {
            system: Number(breakdown.systemTokens) || 0,
            tools: Number(breakdown.toolsTokens) || 0,
            messages: Number(breakdown.messageTokens) || 0,
          }
        : null
      const usedTotal = usedParts ? usedParts.system + usedParts.tools + usedParts.messages : 0
      const barSegments = usedParts && usedTotal > 0
        ? [
            { kind: 'system', width: usedParts.system / usedTotal * 100 },
            { kind: 'tools', width: usedParts.tools / usedTotal * 100 },
            { kind: 'messages', width: usedParts.messages / usedTotal * 100 },
          ].filter(function (part) { return part.width > 0 })
        : [{ kind: 'total', width: 100 }]

      function row(key, label, value) {
        return h('div', { className: 'ct-vial-row', key: key },
          h('dt', null, label),
          h('dd', null, value))
      }

      const body = [
        h('div', { className: 'ct-vial-stats', key: 'stats' },
          h('div', { className: 'ct-vial-percent' }, percentText),
          h('div', { className: 'ct-vial-numbers' }, tokenLabel(meter.used) + ' / ' + tokenLabel(meter.window)),
          h('dl', { className: 'ct-vial-rows' },
            row('used', t('vialUsed'), tokenLabel(meter.used)),
            row('window', t('vialWindow'), tokenLabel(meter.window)),
            row('threshold', t('vialThreshold'), tokenLabel(meter.threshold) + ' · ' + Math.round(meter.thresholdPercent * 100) + '%'),
            row('retain', t('vialRetain'), tokenLabel(meter.retain)),
            row('until', t('vialUntil'), tokenLabel(meter.until))),
          h('div', { className: 'ct-vial-bar', role: 'presentation' },
            barSegments.map(function (part) {
              return h('i', { key: part.kind, 'data-kind': part.kind, style: { width: part.width + '%' } })
            })),
          usedParts
            ? h('div', { className: 'ct-vial-legend' },
                h('div', { className: 'ct-vial-legend-row' },
                  h('span', { className: 'ct-vial-dot', 'data-kind': 'system' }),
                  h('span', null, t('vialSystem')),
                  h('span', null, tokenLabel(usedParts.system))),
                h('div', { className: 'ct-vial-legend-row' },
                  h('span', { className: 'ct-vial-dot', 'data-kind': 'tools' }),
                  h('span', null, t('vialTools')),
                  h('span', null, tokenLabel(usedParts.tools))),
                h('div', { className: 'ct-vial-legend-row' },
                  h('span', { className: 'ct-vial-dot', 'data-kind': 'messages' }),
                  h('span', null, t('vialMessages')),
                  h('span', null, tokenLabel(usedParts.messages))))
            : null,
          usage.total !== null || usage.speed !== null || usage.turns !== null
            ? h('dl', { className: 'ct-vial-rows ct-vial-usage' },
                usage.total !== null ? row('usageTotal', t('vialUsage'), tokenLabel(usage.total)) : null,
                usage.cacheHit !== null ? row('usageCache', t('vialUsageCache'), usage.cacheHit + '%') : null,
                usage.speed !== null ? row('usageSpeed', t('vialUsageSpeed'), (Math.round(usage.speed * 10) / 10) + ' tok/s') : null,
                usage.turns !== null || usage.steps !== null
                  ? row('usageTurns', t('vialUsageTurns'),
                      (usage.turns === null ? '—' : usage.turns) + ' / ' + (usage.steps === null ? '—' : usage.steps))
                  : null)
            : null)
      ]

      const popover = h('div', {
        key: 'vial-popover',
        ref: panelRef,
        className: 'ct-vial-popover ct-skin',
        'data-palette': appearance.palette,
        'data-motion': appearance.motion,
        'data-side': placement.current && placement.current.up === false ? 'down' : 'up',
        'data-critical': meter && meter.critical ? 'true' : 'false',
        role: 'dialog',
        'aria-label': t('vialTitle'),
        tabIndex: -1,
        style: menuStyle(placement.current),
      },
      h('div', { className: 'ct-vial-head' },
        h('span', { className: 'ct-vial-head-title' },
          h('span', null, t('vialTitle')),
          h('span', { className: 'ct-vial-level' }, labelOf(t, props.level))),
        h('button', {
          type: 'button',
          className: 'ct-vial-close',
          'aria-label': t('vialClose'),
          title: t('vialClose'),
          onClick: closeVial,
        }, '×')),
      h('div', { className: 'ct-vial-body' },
        h('canvas', { className: 'ct-vial-canvas', ref: canvasRef, width: 96, height: 220, 'aria-hidden': 'true' }),
        body),
      failed ? h('p', { className: 'ct-note', role: 'status' }, t('vialUnavailable')) : null)

      return [
        trigger,
        typeof ReactDOM !== 'undefined' && ReactDOM && typeof ReactDOM.createPortal === 'function'
          ? ReactDOM.createPortal(popover, document.body)
          : popover,
      ]
    }

    /* ---- Reasoning effort slider -------------------------------------------
       DSH has a real reasoning level. The official model menu's root pane has
       a model row and a reasoning-level row — the latter only when the current
       model advertises `reasoning.efforts`. This slider is injected under that
       row and writes through the same per-session directory the official menu
       writes through, so the official row shows the new level as soon as the
       selection settles and the two entry points can never disagree.

       Everything here is fail-open: a host without the `modelDirectories`
       service, a session without a directory, a closed menu, a model without
       levels or a rejected selection all leave the official menu exactly as it
       was. There is no decorative control: if the write cannot happen, the
       slider is not rendered. */
    let modelDirectories = null
    const EFFORT_MIN_LEVELS = 2
    const EFFORT_KNOB = 28
    /* The row is labelled `menu.effort` in the official dictionaries (zh
       推理等级 / en Effort). Free-tier and subscription pickers can contribute
       extra rows to the same pane, so the label decides and the two-row layout
       is only the positional fallback — painting the rail under a Speed row
       would make the slider write the wrong setting. */
    const EFFORT_ROW_LABELS = [
      '推理等级', '推理强度', '強度', '推論の強さ',
      'Effort', 'Reasoning effort', 'Effort de raisonnement',
      'Esfuerzo', 'Aufwand', 'Esforço',
      'Усилие', 'Интенсивность рассуждений',
    ]
    /* `directoryFor()` throws while the session scope is not ready yet and the
       host rebuilds the directory when the model generation changes, so the
       instance is re-resolved instead of being cached for the session's life. */
    const EFFORT_RETRY_DELAYS = [60, 240, 540, 960, 1500, 3000]
    const EFFORT_LOAD_GAP = 400

    /** The current model's reasoning levels, or null when there is nothing to slide. */
    function effortStateOf(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return null
      const current = snapshot.current
      if (!current || typeof current.provider !== 'string' || typeof current.model !== 'string') return null
      const groups = Array.isArray(snapshot.groups) ? snapshot.groups : []
      let reasoning = null
      for (const group of groups) {
        if (!group || group.id !== current.provider || !Array.isArray(group.models)) continue
        for (const model of group.models) {
          if (model && model.id === current.model && model.reasoning) reasoning = model.reasoning
        }
      }
      if (!reasoning || !Array.isArray(reasoning.efforts)) return null
      const levels = []
      for (const effort of reasoning.efforts) {
        if (!effort || typeof effort.id !== 'string' || !effort.id) continue
        levels.push({
          id: effort.id,
          name: typeof effort.name === 'string' && effort.name ? effort.name : effort.id,
        })
      }
      if (levels.length < EFFORT_MIN_LEVELS) return null
      const saved = typeof current.reasoningEffort === 'string' && current.reasoningEffort
        ? current.reasoningEffort
        : ''
      const fallback = typeof reasoning.defaultEffort === 'string' ? reasoning.defaultEffort : ''
      const at = levels.findIndex(function (level) { return level.id === (saved || fallback) })
      return {
        provider: current.provider,
        model: current.model,
        levels: levels,
        index: at < 0 ? 0 : at,
        busy: snapshot.status === 'selecting' || snapshot.status === 'loading',
      }
    }

    function effortRatio(pct) {
      const value = Number(pct)
      if (!Number.isFinite(value)) return 0
      return Math.min(1, Math.max(0, value))
    }

    /** Where the knob sits: half a knob inset at both ends, so it never leaves the rail. */
    function effortKnobLeft(pct) {
      const ratio = Math.round(effortRatio(pct) * 1000) / 1000
      return 'calc(' + EFFORT_KNOB / 2 + 'px + (100% - ' + EFFORT_KNOB + 'px) * ' + ratio + ')'
    }

    /** The level under a pointer position, as an index on the same rail. */
    function effortIndexAt(pct, count) {
      const steps = Math.max(1, Number(count) - 1)
      return Math.round(effortRatio(pct) * steps)
    }

    function stepEffort(index, delta, count) {
      const steps = Math.max(1, Number(count) - 1)
      const at = Math.min(Math.max(0, Math.round(Number(index) || 0)), steps)
      return Math.min(Math.max(0, at + (Number(delta) || 0)), steps)
    }

    /**
     * Colour by position, not by level name: a light level and a heavy level may
     * be called anything in any locale, but the rail is always short → long.
     */
    function effortRamp(pct) {
      const hue = Math.round(205 + effortRatio(pct) * 80)
      return {
        hue: hue,
        accent: 'hsl(' + hue + ' 92% 62%)',
        soft: 'hsl(' + hue + ' 88% 62% / 0.3)',
        glow: 'hsl(' + hue + ' 92% 66% / 0.5)',
      }
    }

    /* Energy curve of the reference slider: nothing before the second tier, half
       strength on `high`, full on `max`. It is driven by position, not by level
       names, so any model's ladder gets the same feel. */
    const EFFORT_ENERGY_START = 1 / 3
    const EFFORT_STAR_COUNT = 22
    const EFFORT_GOLDEN = 0.6180339887498949
    const EFFORT_MIN_HEIGHT_SLOTS = 2
    const EFFORT_STAR_BASE_SECONDS = 2

    function effortEnergy(pct) {
      const t = effortRatio(pct)
      return Math.max(0, Math.min(1, (t - EFFORT_ENERGY_START) / (1 - EFFORT_ENERGY_START)))
    }

    /** More energy, faster stardust — 0.55× on the left, 2× at the top. */
    function effortSpeed(pct) {
      return Math.min(2, Math.max(0.55, 3 * effortRatio(pct) - 1))
    }

    function effortHash01(index, salt) {
      const value = ((index + 1) * salt * 2654435761) % 4294967296
      return ((value >>> 8) % 1000) / 1000
    }

    /* Deterministic starfield: phases from a golden-ratio sequence (any prefix of
       it spreads evenly), heights from a hashed permutation of evenly spaced
       slots. No random number, so a re-render never reshuffles the sky. */
    const EFFORT_STARS = (function buildEffortStars() {
      const count = EFFORT_STAR_COUNT
      const stars = []
      for (let i = 0; i < count; i += 1) {
        stars.push({ y: 0, phase: ((i + 1) * EFFORT_GOLDEN) % 1, duration: 0, delay: 0 })
      }
      const byPhase = stars.map(function (_, i) { return i })
      byPhase.sort(function (a, b) { return stars[a].phase - stars[b].phase })
      let slots = null
      for (let salt = 71; salt < 4000 && slots === null; salt += 1) {
        const candidate = stars.map(function (_, i) { return i })
        candidate.sort(function (a, b) {
          const ha = effortHash01(a, salt)
          const hb = effortHash01(b, salt)
          return ha === hb ? a - b : ha - hb
        })
        let ok = true
        for (let k = 1; k < count && ok; k += 1) {
          if (Math.abs(candidate[k] - candidate[k - 1]) < EFFORT_MIN_HEIGHT_SLOTS) ok = false
        }
        if (ok) slots = candidate
      }
      if (slots === null) {
        slots = []
        for (let i = 0; i < count; i += 1) slots.push((i * 5) % count)
      }
      for (let rank = 0; rank < count; rank += 1) {
        stars[byPhase[rank]].y = 8 + (slots[rank] / (count - 1)) * 84
      }
      for (let i = 0; i < count; i += 1) {
        // Per-star duration spread (±8%) keeps them from marching in lockstep.
        const spread = 0.92 + 0.16 * effortHash01(i, 29)
        stars[i].duration = EFFORT_STAR_BASE_SECONDS * spread
        const jitter = effortHash01(i, 53) * 0.03
        stars[i].delay = -((stars[i].phase + jitter) % 1) * stars[i].duration
      }
      return stars
    })()

    /**
     * The injected control: one 28px pill track, an accent fill, 3px ticks and a
     * white circular knob — the geometry of the reference slider, drawn with our
     * own DOM because it lives inside a React-owned menu.
     */
    function createEffortSlider(doc, handlers) {      const hooks = handlers || {}
      const root = doc.createElement('div')
      root.setAttribute('class', 'ct-effort')
      root.setAttribute('role', 'presentation')

      const track = doc.createElement('div')
      track.setAttribute('class', 'ct-effort-track')
      track.setAttribute('role', 'slider')
      track.setAttribute('tabindex', '0')
      track.setAttribute('aria-valuemin', '0')
      root.appendChild(track)

      const fill = doc.createElement('span')
      fill.setAttribute('class', 'ct-effort-fill')
      fill.setAttribute('aria-hidden', 'true')
      track.appendChild(fill)

      const energy = doc.createElement('span')
      energy.setAttribute('class', 'ct-effort-energy')
      energy.setAttribute('aria-hidden', 'true')
      const sweep = doc.createElement('span')
      sweep.setAttribute('class', 'ct-effort-energy-sweep')
      energy.appendChild(sweep)
      track.appendChild(energy)

      const stars = doc.createElement('span')
      stars.setAttribute('class', 'ct-effort-stars')
      stars.setAttribute('aria-hidden', 'true')
      track.appendChild(stars)
      const starNodes = EFFORT_STARS.map(function (star, index) {
        const row = doc.createElement('span')
        row.setAttribute('class', 'ct-effort-star')
        row.setAttribute('data-star', String(index))
        row.style.setProperty('top', star.y + '%')
        row.style.setProperty('animation-duration', star.duration.toFixed(3) + 's')
        row.style.setProperty('animation-delay', star.delay.toFixed(3) + 's')
        const dot = doc.createElement('span')
        dot.setAttribute('class', 'ct-effort-star-dot')
        dot.style.setProperty('--ct-effort-b', (0.5 + 0.5 * effortHash01(index, 61)).toFixed(3))
        row.appendChild(dot)
        stars.appendChild(row)
        return { row: row, dot: dot }
      })

      const knob = doc.createElement('span')
      knob.setAttribute('class', 'ct-effort-gem')
      knob.setAttribute('aria-hidden', 'true')
      track.appendChild(knob)
      const ticks = []

      const error = doc.createElement('p')
      error.setAttribute('class', 'ct-effort-error')
      error.setAttribute('role', 'alert')
      root.appendChild(error)

      const view = { levels: [], index: 0, busy: false, motion: 'full' }
      let dragging = false
      let preview = -1

      function paint() {
        const count = view.levels.length
        const at = preview >= 0 ? preview : view.index
        const steps = Math.max(1, count - 1)
        const pct = count <= 1 ? 0 : Math.min(1, Math.max(0, at / steps))
        const ramp = effortRamp(pct)
        // Pill geometry: the knob centre runs from 14px to (100% - 14px), and the
        // fill ends at that same centre (the reference slider's fill radius).
        // The tube keeps the host accent; only the top level turns violet (the
        // reference's "energy" state) and picks up a glow.
        root.style.setProperty('--ct-effort-accent', 'var(--dsw-alias-state-business-primary, #4d93f8)')
        root.style.setProperty('--ct-effort-glow', pct >= 0.999 ? 'hsl(270 86% 62% / 0.55)' : ramp.glow)
        fill.style.setProperty('width', effortKnobLeft(pct))
        knob.style.setProperty('left', effortKnobLeft(pct))
        const energyLevel = effortEnergy(pct)
        const left = effortKnobLeft(pct)
        energy.style.setProperty('width', left)
        stars.style.setProperty('width', left)
        root.style.setProperty('--ct-effort-energy', energyLevel.toFixed(3))
        root.setAttribute('data-energy', energyLevel > 0.001 ? '1' : '0')
        stars.style.setProperty('--ct-effort-star-opacity', (0.6 + 0.4 * energyLevel).toFixed(3))
        // Stars arrive one by one as the rail fills: the k-th dot needs its own
        // slice of the remaining travel, and only the last few stay faint.
        starNodes.forEach(function (node, index) {
          const threshold = index / EFFORT_STARS.length
          const reveal = Math.min(1, Math.max(0, (energyLevel - threshold) / 0.22))
          node.dot.style.setProperty('opacity', reveal.toFixed(3))
        })
        const rate = effortSpeed(pct)
        starNodes.forEach(function (node) {
          const anims = typeof node.row.getAnimations === 'function' ? node.row.getAnimations() : []
          for (const anim of anims) {
            try { anim.playbackRate = rate } catch { /* animation may be gone */ }
          }
        })
        ticks.forEach(function (tick, index) {
          const tickPct = count <= 1 ? 0 : index / steps
          tick.style.setProperty('left', effortKnobLeft(tickPct))
          tick.style.setProperty('opacity', index <= at ? '0.9' : '0.4')
        })
        while (ticks.length < count) {
          const tick = doc.createElement('span')
          tick.setAttribute('class', 'ct-effort-dot')
          tick.setAttribute('aria-hidden', 'true')
          track.insertBefore(tick, knob)
          ticks.push(tick)
        }
        const level = view.levels[at]
        root.setAttribute('data-busy', view.busy ? 'true' : 'false')
        root.setAttribute('data-motion', view.motion === 'off' ? 'off' : 'full')
        root.setAttribute('data-levels', String(count))
        track.setAttribute('aria-valuemax', String(Math.max(0, count - 1)))
        track.setAttribute('aria-valuenow', String(at))
        track.setAttribute('aria-valuetext', level ? level.name : '')
        track.setAttribute('aria-label', hooks.ariaLabel || '')
        error.textContent = hooks.errorText || ''
      }

      function commit(index) {
        preview = -1
        if (view.busy || index === view.index) {
          paint()
          return
        }
        view.index = index
        paint()
        if (typeof hooks.onChange === 'function') hooks.onChange(index)
      }

      function ratioAt(clientX) {
        const rect = typeof track.getBoundingClientRect === 'function' ? track.getBoundingClientRect() : null
        if (!rect || !rect.width) return 0
        const pad = EFFORT_KNOB / 2
        return (Number(clientX) - rect.left - pad) / Math.max(1, rect.width - EFFORT_KNOB)
      }

      track.addEventListener('pointerdown', function (event) {
        if (view.busy) return
        if (event.preventDefault) event.preventDefault()
        dragging = true
        preview = effortIndexAt(ratioAt(event.clientX), view.levels.length)
        paint()
        try { track.setPointerCapture(event.pointerId) } catch { /* older engines */ }
      })
      track.addEventListener('pointermove', function (event) {
        if (!dragging) return
        preview = effortIndexAt(ratioAt(event.clientX), view.levels.length)
        paint()
      })
      track.addEventListener('pointerup', function (event) {
        if (!dragging) return
        dragging = false
        commit(effortIndexAt(ratioAt(event.clientX), view.levels.length))
      })
      track.addEventListener('pointercancel', function () {
        dragging = false
        preview = -1
        paint()
      })
      track.addEventListener('keydown', function (event) {
        const key = event && event.key
        if (!key) return
        let next = null
        if (key === 'ArrowRight' || key === 'ArrowUp') next = stepEffort(view.index, 1, view.levels.length)
        else if (key === 'ArrowLeft' || key === 'ArrowDown') next = stepEffort(view.index, -1, view.levels.length)
        else if (key === 'Home') next = 0
        else if (key === 'End') next = Math.max(0, view.levels.length - 1)
        if (next === null) return
        if (event.preventDefault) event.preventDefault()
        commit(next)
      })

      paint()

      return {
        element: root,
        update: function (next) {
          if (!next) return
          view.levels = Array.isArray(next.levels) ? next.levels : []
          view.index = Math.max(0, Math.min(view.levels.length - 1, Number(next.index) || 0))
          view.busy = next.busy === true
          view.motion = next.motion === 'off' ? 'off' : 'full'
          paint()
        },
        isDragging: function () { return dragging },
        destroy: function () {
          if (root.parentNode) root.parentNode.removeChild(root)
        },
      }
    }

    /** The label a menu row shows: its first `span`, else its own text. */
    function effortRowLabel(row) {
      if (!row) return ''
      let text = ''
      if (typeof row.querySelectorAll === 'function') {
        const spans = row.querySelectorAll('span')
        const first = spans && spans[0] ? spans[0] : null
        if (first && typeof first.textContent === 'string') text = first.textContent
      }
      if (!text && typeof row.textContent === 'string') text = row.textContent
      return text.replace(/\s+/g, ' ').trim()
    }

    /** True when `node` still sits directly after `row` — React may move both. */
    function effortFollowsRow(node, row) {
      if (!node || !row || node.parentNode !== row.parentNode) return false
      if (node.previousSibling !== undefined) return node.previousSibling === row
      const children = row.parentNode && row.parentNode.childNodes
      if (!children) return false
      const at = Array.prototype.indexOf.call(children, row)
      return at >= 0 && children[at + 1] === node
    }

    /**
     * Find the official reasoning row. Semantic attributes only — DSH's class
     * names are CSS-module hashes and change between builds. The label decides
     * which row it is; a pane with exactly two rows is the documented layout.
     */
    function findReasoningRow(doc) {
      if (!doc || typeof doc.querySelectorAll !== 'function') return null
      const triggers = doc.querySelectorAll('button[aria-haspopup="menu"][aria-expanded="true"]')
      const candidates = []
      for (let i = 0; i < triggers.length; i += 1) {
        const trigger = triggers[i]
        const id = typeof trigger.getAttribute === 'function' ? trigger.getAttribute('aria-controls') : ''
        if (!id || typeof doc.getElementById !== 'function') continue
        const menu = doc.getElementById(id)
        if (!menu || typeof menu.querySelectorAll !== 'function') continue
        const rows = menu.querySelectorAll('button[role="menuitem"]')
        if (!rows || rows.length < EFFORT_MIN_LEVELS) continue
        let row = null
        let labelled = false
        for (let r = 0; r < rows.length; r += 1) {
          const text = effortRowLabel(rows[r])
          if (text) labelled = true
          if (!row && EFFORT_ROW_LABELS.indexOf(text) >= 0) row = rows[r]
        }
        /* Unknown rows stay untouched: an unknown second row may belong to
           another picker. Unlabelled panes fall back to the documented layout. */
        if (!row && !labelled && rows.length === 2) row = rows[1]
        if (!row) continue
        const owned = typeof trigger.closest === 'function' && trigger.closest('[data-composer-card]')
        candidates.push({ trigger: trigger, menu: menu, row: row, owned: Boolean(owned) })
      }
      const preferred = candidates.filter(function (item) { return item.owned })
      if (preferred.length > 0) return preferred[0]
      return candidates.length > 0 ? candidates[0] : null
    }

    /**
     * The bridge between the per-session model directory and the injected
     * slider: subscribes to the directory, follows the menu opening and
     * closing, and writes selections back through `directory.select`.
     */
    const effortBridge = {
      directory: null,
      sessionId: '',
      observer: null,
      unsubscribe: null,
      frame: 0,
      retryTimer: 0,
      retryIndex: 0,
      loadAt: 0,
      node: null,
      menu: null,
      slider: null,
      view: null,
      labels: { ariaLabel: '', errorPrefix: '' },
      motion: 'full',
      error: '',
    }

    /** The document the bridge reads; tests swap in a fake one. */
    let effortDocument = null
    function effortDoc() {
      if (effortDocument) return effortDocument
      return typeof document === 'undefined' ? null : document
    }

    /** Ask the directory to fill itself; the store renders its own load state. */
    function kickEffortLoad(directory) {
      if (!directory || typeof directory.load !== 'function') return
      const now = Date.now()
      if (now - effortBridge.loadAt < EFFORT_LOAD_GAP) return
      effortBridge.loadAt = now
      try {
        Promise.resolve(directory.load()).catch(function () { /* the store carries the error */ })
      } catch { /* sync throw: same, the store reports it */ }
    }

    function releaseEffortSubscription() {
      if (!effortBridge.unsubscribe) return
      try { effortBridge.unsubscribe() } catch { /* already gone */ }
      effortBridge.unsubscribe = null
    }

    /**
     * The live directory for this session, or null. Re-resolved on every read:
     * `directoryFor()` throws until the session scope is ready, and the host
     * swaps the instance out when the model generation changes. A failed
     * re-resolve keeps the instance we already had — the store subscription
     * still feeds it, and dropping it would make the rail vanish mid-session.
     */
    function resolveEffortDirectory() {
      if (!modelDirectories || typeof modelDirectories.directoryFor !== 'function' || !effortBridge.sessionId) {
        return effortBridge.directory || null
      }
      let fresh = null
      try { fresh = modelDirectories.directoryFor(effortBridge.sessionId) } catch { fresh = null }
      if (!fresh || !fresh.store || typeof fresh.store.getSnapshot !== 'function') return effortBridge.directory || null
      if (fresh === effortBridge.directory) return fresh
      releaseEffortSubscription()
      effortBridge.directory = fresh
      if (typeof fresh.store.subscribe === 'function') {
        try {
          effortBridge.unsubscribe = fresh.store.subscribe(function () { scheduleEffortSync() })
        } catch {
          effortBridge.unsubscribe = null
        }
      }
      kickEffortLoad(fresh)
      scheduleEffortSync()
      return fresh
    }

    /** Retry a directory that is not ready yet, a few times, then stop asking. */
    function scheduleEffortRetry() {
      if (effortBridge.retryTimer || effortBridge.retryIndex >= EFFORT_RETRY_DELAYS.length) return
      const delay = EFFORT_RETRY_DELAYS[effortBridge.retryIndex]
      effortBridge.retryIndex += 1
      effortBridge.retryTimer = setTimeout(function () {
        effortBridge.retryTimer = 0
        if (!effortBridge.sessionId) return
        if (resolveEffortDirectory()) {
          effortBridge.retryIndex = 0
          scheduleEffortSync()
          return
        }
        // Without this the first failed retry would end the self-heal chain and
        // the control would stay dead for the rest of the session.
        scheduleEffortRetry()
      }, delay)
    }

    function detachEffortSlider() {
      if (effortBridge.slider) {
        try { effortBridge.slider.destroy() } catch { /* already gone with the menu */ }
      }
      effortBridge.slider = null
      effortBridge.node = null
      effortBridge.menu = null
    }

    /** Paint the attached slider from the directory; attaches when the menu just opened. */
    function syncEffortSlider() {
      effortBridge.frame = 0
      const doc = effortDoc()
      if (!doc) return
      const directory = resolveEffortDirectory()
      if (!directory || !directory.store || typeof directory.store.getSnapshot !== 'function') {
        detachEffortSlider()
        if (effortBridge.sessionId) scheduleEffortRetry()
        return
      }
      /* An idle store has no levels yet; `load()` shares the catalog the
         official row uses and answers from cache once it is ready. */
      kickEffortLoad(directory)
      let snapshot = null
      try { snapshot = directory.store.getSnapshot() } catch { snapshot = null }
      const view = effortStateOf(snapshot)
      effortBridge.view = view
      if (!view) {
        detachEffortSlider()
        return
      }
      const found = findReasoningRow(doc)
      if (!found) {
        detachEffortSlider()
        return
      }
      /* React may reuse the row and drop our node when it swaps panes, so the
         attachment is re-checked on every pass instead of trusting the flag. */
      const attached = effortBridge.slider && effortBridge.menu === found.menu
        && effortFollowsRow(effortBridge.node, found.row)
      if (!attached) {
        detachEffortSlider()
        const slider = createEffortSlider(doc, {
          ariaLabel: effortBridge.labels.ariaLabel,
          errorText: effortBridge.error,
          onChange: function (index) { selectEffort(index) },
        })
        const parent = found.row.parentNode
        if (!parent || typeof parent.insertBefore !== 'function') return
        parent.insertBefore(slider.element, found.row.nextSibling || null)
        effortBridge.slider = slider
        effortBridge.node = slider.element
        effortBridge.menu = found.menu
        /* No `resize` dispatch here: some hosts close the menu on resize, and
           a CSS-anchored menu follows the added height by itself. */
      }
      if (effortBridge.slider) {
        effortBridge.slider.element.setAttribute('data-busy', view.busy ? 'true' : 'false')
        effortBridge.slider.update({
          levels: view.levels,
          index: view.index,
          busy: view.busy,
          motion: effortBridge.motion,
        })
        const error = effortBridge.slider.element.querySelector
          ? effortBridge.slider.element.querySelector('.ct-effort-error')
          : null
        if (error) error.textContent = effortBridge.error
      }
    }

    function scheduleEffortSync() {
      if (effortBridge.frame) return
      const run = function () { syncEffortSlider() }
      if (typeof requestAnimationFrame === 'function') {
        effortBridge.frame = requestAnimationFrame(run)
      } else {
        effortBridge.frame = setTimeout(run, 16)
      }
    }

    /** Write one level through the official directory; roll back on refusal. */
    function selectEffort(index) {
      const directory = resolveEffortDirectory()
      const view = effortBridge.view
      if (!directory || !view || typeof directory.select !== 'function') return
      const level = view.levels[index]
      if (!level) return
      // Roll back to what the host actually holds, not to the optimistic paint.
      let confirmed = view.index
      try {
        const state = effortStateOf(directory.store.getSnapshot())
        if (state) confirmed = state.index
      } catch { /* keep the painted index */ }
      const previous = confirmed
      effortBridge.error = ''

      let pending = null
      try {
        pending = Promise.resolve(directory.select({
          provider: view.provider,
          model: view.model,
          reasoningEffort: level.id,
        }))
      } catch (error) {
        pending = Promise.reject(error)
      }
      effortBridge.view = { ...view, index: index, busy: true }
      if (effortBridge.slider) {
        effortBridge.slider.update({
          levels: effortBridge.view.levels,
          index: index,
          busy: true,
          motion: effortBridge.motion,
        })
      }
      pending.then(function (result) {
        if (result && result.ok === false) {
          effortBridge.error = effortBridge.labels.errorPrefix + messageOf(result.error)
          effortBridge.view = { ...effortBridge.view, index: previous, busy: false }
          scheduleEffortSync()
          return
        }
        scheduleEffortSync()
      }).catch(function (error) {
        effortBridge.error = effortBridge.labels.errorPrefix + messageOf(error)
        effortBridge.view = { ...effortBridge.view, index: previous, busy: false }
        scheduleEffortSync()
      })
    }

    /** Mount the bridge for one session; returns its disposer (React effect shape). */
    function mountEffortBridge(sessionId, options) {
      const opts = options || {}
      if (typeof document === 'undefined' || !sessionId || !modelDirectories
        || typeof modelDirectories.directoryFor !== 'function') {
        return function () {}
      }
      effortBridge.sessionId = sessionId
      effortBridge.motion = opts.motion === 'off' ? 'off' : 'full'
      effortBridge.labels = {
        ariaLabel: typeof opts.ariaLabel === 'string' ? opts.ariaLabel : '',
        errorPrefix: typeof opts.errorPrefix === 'string' ? opts.errorPrefix : '',
      }
      effortBridge.error = ''
      effortBridge.retryIndex = 0
      /* The directory may still be refused here — the session scope is created
         right around this mount, and `directoryFor()` throws until it exists.
         The observer and the retry chain keep the bridge alive until it does. */
      if (resolveEffortDirectory()) effortBridge.retryIndex = 0
      else scheduleEffortRetry()
      if (typeof document.body !== 'undefined' && typeof MutationObserver === 'function') {
        effortBridge.observer = new MutationObserver(function () { scheduleEffortSync() })
        try {
          effortBridge.observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['aria-expanded'],
          })
        } catch {
          effortBridge.observer = null
        }
      }
      scheduleEffortSync()
      return function () {
        if (effortBridge.observer) {
          try { effortBridge.observer.disconnect() } catch { /* already gone */ }
          effortBridge.observer = null
        }
        if (effortBridge.retryTimer) {
          clearTimeout(effortBridge.retryTimer)
          effortBridge.retryTimer = 0
        }
        releaseEffortSubscription()
        if (effortBridge.frame) {
          if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(effortBridge.frame)
          else clearTimeout(effortBridge.frame)
          effortBridge.frame = 0
        }
        detachEffortSlider()
        effortBridge.sessionId = ''
        effortBridge.retryIndex = 0
        effortBridge.loadAt = 0
        effortBridge.directory = null
        effortBridge.view = null
        effortBridge.error = ''
      }
    }

    /**
     * Renders nothing: it only owns the bridge's lifetime for the session the
     * composer dock belongs to.
     */
    function EffortBridge(props) {
      const sessionId = props.sessionId || (props.session && props.session.id) || ''
      const t = props.t
      React.useEffect(function () {
        return mountEffortBridge(sessionId, {
          motion: props.motion,
          ariaLabel: typeof t === 'function' ? t('effortAria') : '',
          errorPrefix: typeof t === 'function' ? t('effortFailed') : '',
        })
      }, [sessionId, props.motion])
      return null
    }

    /**
     * The "active trail" card Obsidian Prism paints on its home board, folded
     * into the composer row for a blank Session: head row with the 7天 / 30天 /
     * 全部 tabs, 26 weeks (columns) by weekday (rows), five intensity steps, then
     * the headline number and the small print. Every number comes from the
     * official session projection cache through our own route — nothing is
     * estimated, and a day after today stays blank instead of painting an empty
     * square.
     */
    const HEAT_LEVELS = [1, 2, 3, 4, 5]

    /** Glass capsule above the hovered square, like upstream's `.ag-v2-heat-tip`. */
    function showHeatTip(wrap, cell) {
      if (!wrap || !cell || typeof wrap.querySelector !== 'function') return
      const tip = wrap.querySelector('.ct-heat-tip')
      if (!tip) return
      const text = String(cell.getAttribute('data-tip') || '')
      if (!text) return
      const bar = text.indexOf('|')
      const strong = tip.querySelector('strong')
      const sub = tip.querySelector('span')
      if (strong) strong.textContent = bar < 0 ? text : text.slice(0, bar)
      if (sub) sub.textContent = bar < 0 ? '' : text.slice(bar + 1)
      const wrapRect = wrap.getBoundingClientRect()
      const rect = cell.getBoundingClientRect()
      const half = (tip.offsetWidth || 120) / 2
      const x = Math.max(half, Math.min(wrapRect.width - half, rect.left - wrapRect.left + rect.width / 2))
      tip.style.setProperty('--tip-x', x.toFixed(1) + 'px')
      tip.style.setProperty('--tip-y', (rect.top - wrapRect.top).toFixed(1) + 'px')
      tip.setAttribute('data-show', 'true')
    }

    function hideHeatTip(wrap) {
      if (!wrap || typeof wrap.querySelector !== 'function') return
      const tip = wrap.querySelector('.ct-heat-tip')
      if (tip) tip.setAttribute('data-show', 'false')
    }

    function UsageHeatmap(props) {
      const t = props.t
      // Which window the card is showing; the route rescales the intensity steps
      // per window, so a range change is a refetch, not a client-side filter.
      const [range, setRange] = React.useState('all')
      const [grid, setGrid] = React.useState(props.heat || null)
      React.useEffect(function () {
        let alive = true
        loadUsageHeatmap(range).then(function (body) {
          if (alive && body) setGrid(body)
        }, function () {
          // Keep the previous board rather than blanking the card.
        })
        return function () { alive = false }
      }, [range])
      const heat = grid
      if (!heat || !Array.isArray(heat.columns) || heat.columns.length === 0) return null

      const cells = []
      heat.columns.forEach(function (column) {
        const days = Array.isArray(column.days) ? column.days : []
        days.forEach(function (day) {
          if (!day || typeof day.date !== 'string') return
          const tip = day.active
            ? day.date + '|' + tokenLabel(day.tokens) + ' token · ' + (Number(day.sessions) || 0) + ' ' + t('heatSessions')
            : ''
          cells.push(h('i', {
            key: day.date,
            className: 'ct-heat-cell',
            'data-level': String(Number(day.level) || 0),
            'data-future': day.future ? 'true' : 'false',
            'data-active': day.active ? 'true' : 'false',
            'data-tip': tip,
            'aria-hidden': 'true',
          }))
        })
      })

      const weeks = Number(heat.weeks) || heat.columns.length
      const total = tokenLabel(Number(heat.totalTokens) || 0)
      const sub = (Number(heat.sessions) || 0) + ' ' + t('heatSessions')
        + ' · ' + (Number(heat.activeDays) || 0) + ' ' + t('heatDays')
        + ' · ' + t('heatPeak') + ' ' + tokenLabel(Number(heat.maxDayTokens) || 0)
      const meta = t('heatStreak').replace('{days}', String(Number(heat.streak) || 0))
        + ' · ' + t('heatWindow').replace('{first}', String(heat.firstDay || '')).replace('{last}', String(heat.lastDay || ''))
      const models = Array.isArray(heat.models) ? heat.models : []

      // Same two-column chassis as upstream: heat zone + scale zone on the left
      // (62fr), the model pools on the right (38fr), a telemetry bar underneath.
      const heatZone = h('div', { key: 'zone', className: 'ct-heat-zone' },
        h('div', { key: 'head', className: 'ct-heat-head' },
          h('span', { className: 'ct-heat-title' }, t('heatTitle')),
          h('div', { key: 'ranges', className: 'ct-heat-ranges', role: 'group', 'aria-label': t('heatRangeGroup') },
            HEAT_RANGES.map(function (item) {
              const active = range === item.id
              return h('button', {
                key: item.id,
                type: 'button',
                className: 'ct-heat-range',
                'data-range': item.id,
                'data-active': String(active),
                'aria-pressed': String(active),
                onClick: function () { setRange(item.id) },
              }, h('span', null, t(item.label)))
            }))),
        h('div', {
          key: 'wrap',
          className: 'ct-heat-wrap',
          onPointerOver: function (event) {
            const cell = event.target && event.target.closest ? event.target.closest('.ct-heat-cell') : null
            if (cell) showHeatTip(event.currentTarget, cell)
          },
          onPointerOut: function (event) {
            const cell = event.target && event.target.closest ? event.target.closest('.ct-heat-cell') : null
            if (!cell) return
            const to = event.relatedTarget && event.relatedTarget.closest ? event.relatedTarget.closest('.ct-heat-cell') : null
            if (!to) hideHeatTip(event.currentTarget)
          },
        },
          h('div', {
            key: 'grid',
            className: 'ct-heat-grid',
            role: 'img',
            'aria-label': t('heatTitle') + ' ' + total + ' ' + t('heatTokens') + ' · ' + sub,
          }, cells),
          h('div', { key: 'tip', className: 'ct-heat-tip', 'aria-hidden': 'true' },
            h('strong', null),
            h('span', null))))

      const scaleZone = h('div', { key: 'foot', className: 'ct-heat-foot' },
        h('div', { key: 'hero', className: 'ct-heat-hero' },
          h('span', null, t('heatLead') + ' '),
          h('span', { className: 'ct-heat-hero-num' }, total),
          h('span', { className: 'ct-heat-hero-unit' }, ' ' + t('heatTokens')),
          h('span', { className: 'ct-heat-hero-note' },
            t('heatHeroNote').replace('{weeks}', String(weeks)))),
        h('div', { key: 'sub', className: 'ct-heat-sub' }, sub))

      const poolHead = h('div', { key: 'pool-head', className: 'ct-heat-head' },
        h('span', { className: 'ct-heat-title' }, t('heatModels')),
        h('span', { className: 'ct-heat-pool-note' }, t('heatModelNote')))
      const pools = h('div', { key: 'pools', className: 'ct-heat-pools' },
        models.length === 0
          ? h('p', { key: 'empty', className: 'ct-heat-pools-empty' }, t('heatNoModels'))
          : models.map(function (item, index) {
            const label = item.model || item.provider || t('heatUnknownModel')
            const ratio = Math.max(0, Math.min(1, Number(item.share) || 0))
            const share = Math.round(ratio * 100)
            const pctText = share === 0 && ratio > 0 ? '<1%' : share + '%'
            return h('div', { key: item.id || 'model-' + index, className: 'ct-heat-pool' },
              h('div', { key: 'top', className: 'ct-heat-pool-top' },
                h('span', { className: 'ct-heat-pool-name', title: item.id || label }, label),
                h('span', { className: 'ct-heat-pool-stats' },
                  h('strong', { className: 'ct-heat-pool-pct' }, pctText),
                  h('span', null, (Number(item.sessions) || 0) + ' ' + t('heatSessions')))),
              h('div', { key: 'track', className: 'ct-heat-track' },
                h('div', {
                  className: 'ct-heat-track-fill',
                  style: { width: Math.max(1, share) + '%', '--ct-heat-pool': 'var(--dsw-alias-chart-' + ((index % 6) + 1) + ', var(--dsw-alias-state-business-primary))' },
                })))
          }))
      const rightFoot = h('div', { key: 'right-foot', className: 'ct-heat-right-foot' }, meta)

      return h('section', { className: 'ct-heat', 'aria-label': t('heatTitle') },
        h('div', { key: 'chassis', className: 'ct-heat-chassis' },
          h('div', { key: 'left', className: 'ct-heat-left' }, heatZone, scaleZone),
          h('div', { key: 'right', className: 'ct-heat-right' }, poolHead, pools, rightFoot)),
        h('div', { key: 'bar', className: 'ct-heat-bar' }, props.footer || null))
    }

    /**
     * Upstream paints the trail card inside the conversation area, with the
     * composer pinned to the bottom of the window — not squeezed into the row
     * right above the input. So the card leaves the dock row entirely: it is
     * portaled to the body and centered in the host's chat region, above the
     * composer, and the dock row keeps only the vial trigger and the pill.
     *
     * Geometry is read from the host's own semantic regions and recomputed on
     * any resize; the layer never writes to host nodes. A short window shrinks
     * the card (down to a floor) so it never covers the host's own empty-state
     * row that sits at the top of the composer seat.
     */
    function placeHeatLayer(layer) {
      if (!layer || typeof window === 'undefined' || typeof document === 'undefined') return
      document.body.setAttribute('data-ct-blank', 'on')
      const chat = document.querySelector('[data-conversation-region="chat"]')
      const seat = document.querySelector('[data-conversation-region="composer"]')
      const viewHeight = window.innerHeight || 0
      const chatRect = chat
        ? chat.getBoundingClientRect()
        : { left: 0, top: 0, width: window.innerWidth || 0, height: viewHeight }
      // The host centers its empty-state block (welcome row + composer) in the
      // chat area, leaving a band of dead space under the input card: on a blank
      // Session that block is shifted into the band so the composer sits low,
      // like upstream. Our own transform shows up in getBoundingClientRect, so
      // clear it before measuring — a re-run (window resize) would otherwise read
      // the shifted seat, compute a shift of zero and drop the block back up.
      const rootStyle = document.documentElement.style
      rootStyle.setProperty('--ct-seat-shift', '0px')
      const seatRect = seat ? seat.getBoundingClientRect() : null
      if (seatRect) {
        const shift = Math.max(0, Math.round(chatRect.top + chatRect.height - HEAT_SEAT_GAP - seatRect.bottom))
        rootStyle.setProperty('--ct-seat-shift', shift + 'px')
      }
      // The card keeps the geometry of the host's own layout (the seat's real
      // place, never the shifted one): moving the block down must not drag the
      // heatmap with it.
      const composerRect = seatRect
      const roomTop = chatRect.top
      const roomBottom = composerRect ? composerRect.top : chatRect.top + chatRect.height
      const room = Math.max(0, roomBottom - roomTop)
      const maxWidth = Math.max(360, Math.min(900, chatRect.width - 64))
      // The card shrinks (until the grid stops reading) rather than overlap the
      // host's empty state; on a normal desktop window it stays at full width.
      let width = maxWidth
      let height = 0
      for (let attempt = 0; attempt < 8; attempt += 1) {
        layer.style.width = Math.round(width) + 'px'
        height = layer.offsetHeight || 0
        if (room <= 0 || height <= room - 24 || width <= 360) break
        width = Math.max(360, width - 40)
      }
      const top = roomTop + Math.max(12, room - height - HEAT_BOTTOM_GAP)
      layer.style.left = Math.round(chatRect.left + (chatRect.width - Math.max(360, Math.min(width, chatRect.width))) / 2) + 'px'
      layer.style.top = Math.round(top) + 'px'
    }

    function HeatOverlay(props) {
      const layerRef = React.useRef(null)
      React.useEffect(function () {
        const layer = layerRef.current
        if (!layer || typeof document === 'undefined') return undefined
        const raf = typeof requestAnimationFrame === 'function'
          ? requestAnimationFrame
          : function (fn) { return setTimeout(fn, 16) }
        const cancel = typeof cancelAnimationFrame === 'function'
          ? cancelAnimationFrame
          : function (handle) { clearTimeout(handle) }
        let frame = 0
        const place = function () {
          if (frame) return
          frame = raf(function () {
            frame = 0
            placeHeatLayer(layer)
          })
        }
        placeHeatLayer(layer)
        place()
        window.addEventListener('resize', place)
        let observer = null
        if (typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(place)
          observer.observe(layer)
          const chat = document.querySelector('[data-conversation-region="chat"]')
          if (chat) observer.observe(chat)
          const composer = document.querySelector('[data-conversation-region="composer"]')
          if (composer) observer.observe(composer)
        }
        return function () {
          window.removeEventListener('resize', place)
          if (observer) {
            try { observer.disconnect() } catch { /* already gone */ }
          }
          if (frame) cancel(frame)
          document.body.removeAttribute('data-ct-blank')
          document.documentElement.style.removeProperty('--ct-seat-shift')
        }
      }, [])
      if (!props.children) return null
      const appearance = props.appearance || {}
      const layer = h('div', {
        key: 'layer',
        className: 'ct-heat-layer ct-skin',
        'data-palette': appearance.palette,
        'data-motion': appearance.motion,
        ref: layerRef,
      }, props.children)
      return typeof document !== 'undefined' && ReactDOM && typeof ReactDOM.createPortal === 'function'
        ? ReactDOM.createPortal(layer, document.body)
        : layer
    }

    /**
     * Floating takeover pill. It is portalled so it is available while the
     * panel is closed; it only exists while a lease is active or stopped.
     */
    function ControlOverlay(props) {
      const t = props.t
      const appearance = props.appearance || APPEARANCE
      const [payload, setPayload] = React.useState(null)
      const [busy, setBusy] = React.useState(false)
      React.useEffect(function () {
        let alive = true
        let timer = 0
        function load() {
          fetch(CONTROL_API, { credentials: 'same-origin' })
            .then(readJson)
            .then(function (body) {
              if (alive) setPayload(body)
            })
            .catch(function () {})
        }
        load()
        timer = window.setInterval(load, 2500)
        return function () {
          alive = false
          window.clearInterval(timer)
        }
      }, [])
      const control = payload && payload.control ? payload.control : null
      if (!control || (!control.active && !control.stopped)) return null
      function act(action) {
        if (busy) return
        setBusy(true)
        fetch(CONTROL_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: action }),
        })
          .then(readJson)
          .then(function (body) { setPayload(body) })
          .catch(function () {})
          .then(function () { setBusy(false) })
      }
      const stopped = control.stopped === true
      const live = control.active === true && !stopped
      const hotkey = typeof control.stopHotkey === 'string' && control.stopHotkey ? control.stopHotkey : 'Ctrl+Shift+E'
      const scope = control.scope === 'desktop' ? t('controlDesktop') : t('controlWeb')
      const label = stopped ? t('controlStopped') : t('controlActive').replace('{scope}', scope)
      // The in-page rim can only frame the DSH renderer. A desktop lease is
      // outlined by the native screen-wide glow instead, and since 3.16.10 the
      // browser lane paints that same glow, so the rim is now the fallback for a
      // host where the window cannot exist at all. Gating on the
      // glow being *available* (not on "running") keeps the DSH-only frame from
      // flashing for a poll or two while the helper starts.
      const computer = payload && payload.computer ? payload.computer : null
      const nativeGlow = Boolean(computer && computer.supported === true && computer.overlay && !computer.overlay.error)
      const drawEdge = live && !nativeGlow
      const layer = h('div', {
        key: 'control-layer',
        className: 'ct-control-layer ct-skin',
        'data-palette': appearance.palette,
        'data-motion': appearance.motion,
      },
      drawEdge ? h('div', {
        className: 'ct-control-edge',
        'data-state': 'active',
        'aria-hidden': 'true',
      }) : null,
      h('div', { className: 'ct-control-pill', role: 'status', 'aria-live': 'polite' },
        h('span', { className: 'ct-control-dot', 'data-state': stopped ? 'stopped' : 'active', 'aria-hidden': 'true' }),
        h('span', { className: 'ct-control-label' }, label),
        live ? h('span', { className: 'ct-control-hint' }, t('controlHint').replace('{hotkey}', hotkey)) : null,
        stopped
          ? actionButton('controlResume', t('controlResume'), {
            primary: true,
            disabled: busy,
            title: t('controlResumeHint'),
            onClick: function () { act('resume') },
          })
          : actionButton('controlStop', t('controlStop'), {
            primary: true,
            disabled: busy,
            title: t('controlStopHint'),
            onClick: function () { act('stop') },
          }),
        // Releasing after a stop would be a no-op: only "resume" clears the
        // human-stop record. Offer one clear choice per state.
        stopped ? null : actionButton('controlRelease', t('controlRelease'), {
          disabled: busy,
          title: t('controlReleaseHint'),
          onClick: function () { act('release') },
        })))
      return typeof document !== 'undefined' && ReactDOM && typeof ReactDOM.createPortal === 'function'
        ? ReactDOM.createPortal(layer, document.body)
        : layer
    }

    /**
     * Composer dock row: which online repository this session publishes to.
     * The row sits above the input card, so a blank Session shows it too (the
     * title cluster is hidden there) and the listbox can open upward.
     */
    function RepoBinding(props) {
      const t = props.t
      const session = props.session || null
      const sessionId = props.sessionId || (session && (session.id || session.sessionId)) || ''
      const [repos, setRepos] = React.useState(repoCache.repos)
      // The first load has to say something while the list is on its way.
      const [bound, setBound] = React.useState('')
      const [note, setNote] = React.useState(repoCache.repos ? '' : t('repoLoading'))
      const [busy, setBusy] = React.useState(false)
      const [open, setOpen] = React.useState(false)
      const [active, setActive] = React.useState(0)
      // The palette and motion tier come from the same snapshot the panel uses.
      const [settings, setSettings] = React.useState(settingsCache.body)
      // The heatmap is only for a blank Session, so its grid is read lazily and
      // kept across session switches (module cache inside loadUsageHeatmap).
      const [heat, setHeat] = React.useState(usageHeat.bodies.all || null)
      const pillRef = React.useRef(null)
      const menuRef = React.useRef(null)
      const placement = React.useRef(null)
      const mounted = React.useRef(true)
      // Official token-meter projections. The dock slot is session-scoped, so
      // these stay live while the conversation runs; older hosts without the
      // hook simply render the vial without a reading.
      const useProjection = props && typeof props.useProjection === 'function' ? props.useProjection : null
      const pressure = useProjection ? useProjection('contextPressure') : undefined
      const breakdown = useProjection ? useProjection('contextBreakdown') : undefined
      const appearance = APPEARANCE
      const spec = levelSpecOf(settings)
      const level = settings && settings.level ? settings.level : 'standard'
      const tokenUsage = useProjection ? useProjection('tokenUsage') : undefined
      const sessionStats = useProjection ? useProjection('sessionStats') : undefined
      const usage = vialUsage(tokenUsage, sessionStats)
      const meter = vialMeter(pressure, spec)
      // Blank is the host's own flag, never "the reading is missing": switching
      // Sessions remounts this row before the new projection arrives, and a
      // missing reading would paint the board (and push the host block down) in
      // a conversation that has messages. `blank` is what the host uses for its
      // welcome row, so the two surfaces agree by construction.
      const blankSession = session && typeof session.blank === 'boolean'
        ? session.blank === true && session.awaitingFirstTurn !== true
        : meter == null

      // A blank Session has no context reading: that is exactly where the host
      // board would be, so the row draws the local token grid instead. Once the
      // first turn produces a reading the grid makes room for the vial.
      React.useEffect(function () {
        if (!blankSession || heat) return undefined
        let alive = true
        loadUsageHeatmap('all').then(function (body) {
          if (alive && body) setHeat(body)
        }, function () {
          // No grid is better than an invented one; the row stays as it was.
        })
        return function () { alive = false }
      }, [blankSession ? 1 : 0])

      React.useEffect(function () {
        mounted.current = true
        const unsubscribe = subscribeSettings(function (body) {
          if (mounted.current) setSettings(body)
        })
        loadSettingsSnapshot().then(function (body) {
          if (mounted.current && body) setSettings(body)
        }, function () {
          // The dock keeps its last snapshot; the panel reports the failure.
        })
        if (sessionId) {
          fetch(GH_BINDING_API + '?session=' + encodeURIComponent(sessionId), { credentials: 'same-origin' })
            .then(readJson)
            .then(function (body) {
              if (mounted.current) setBound(body && typeof body.repo === 'string' ? body.repo : '')
            })
            .catch(function (error) {
              if (mounted.current) setNote(t('repoSaveFailed') + messageOf(error))
            })
        }
        loadOnlineRepos().then(function (result) {
          if (!mounted.current) return
          setRepos(result.repos)
          setNote(result.error ? repoErrorText(t, result.error) : '')
        })
        return function () {
          mounted.current = false
          unsubscribe()
        }
      }, [sessionId])

      function selectRepo(value) {
        if (!sessionId) return
        setBusy(true)
        setNote('')
        fetch(GH_BINDING_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ session: sessionId, repo: value }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setBound(body && typeof body.repo === 'string' ? body.repo : '')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setNote(t('repoSaveFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function chooseRepo(value) {
        setOpen(false)
        selectRepo(value)
      }

      /**
       * Place the listbox by its bottom edge and cap it at the room above the
       * pill: the dock is above the composer, so the list opens upward. A short
       * window (or a pill near the top) flips it downward instead of clipping.
       */
      function toggleMenu() {
        if (open) {
          setOpen(false)
          return
        }
        const node = pillRef.current
        if (!node || typeof node.getBoundingClientRect !== 'function') return
        placement.current = placeMenu(node, { minWidth: 288, extraWidth: 24, maxHeight: 320, align: 'end' })
        setActive(0)
        setOpen(true)
      }

      useMenuDismiss(open, function () { setOpen(false) }, pillRef, menuRef)
      useMenuFocus(open, menuRef)

      const rows = Array.isArray(repos) ? repos : []
      // `gh repo list` used to cap the picker at the owned repositories and at
      // 100 rows; the listing now asks for every affiliation and reports how
      // many it could not fit (2026-11-30 report: "仓库显示不完全").
      const truncated = rows.truncated === true
      const total = Number(rows.total) > 0 ? Number(rows.total) : rows.length
      const known = new Set(rows.map(function (row) { return row.nameWithOwner }))
      const items = [{ value: '', label: t('repoNone'), private: false }]
      // A bound repository the listing no longer returns must stay selectable.
      if (bound && !known.has(bound)) items.push({ value: bound, label: bound, private: false })
      rows.forEach(function (row) {
        items.push({ value: row.nameWithOwner, label: row.nameWithOwner, private: row.private === true })
      })

      const pill = h('button', {
        type: 'button',
        ref: pillRef,
        className: 'ct-repo-pill',
        'data-bound': bound ? 'true' : 'false',
        'aria-haspopup': 'listbox',
        'aria-expanded': open ? 'true' : 'false',
        'aria-label': t('repoSelectAria'),
        // The bound name is ellipsised in the pill, so the tooltip carries the
        // full owner/name plus the listing's own note.
        title: (bound ? bound + ' · ' : '') + t('repoTitle') + (note ? ' — ' + note : ''),
        disabled: busy || !sessionId,
        onClick: toggleMenu,
      },
      h('svg', {
        className: 'ct-repo-icon',
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '1.4',
        'aria-hidden': 'true',
      },
      h('rect', { x: '2.5', y: '2.5', width: '11', height: '11', rx: '2.5' }),
      h('path', { d: 'M5.5 6.5h5M5.5 9.5h3.5', strokeLinecap: 'round' })),
      h('span', { className: 'ct-repo-caption' }, t('repoSelectLabel')),
      h('span', { className: 'ct-repo-value' }, bound || t('repoUnbound')),
      h('svg', {
        className: 'ct-repo-chevron',
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '1.6',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      }, h('path', { d: 'M4.5 6.25 8 9.75l3.5-3.5' })))

      const activeIndex = items.length === 0
        ? 0
        : (((typeof active === 'number' ? active : 0) % items.length) + items.length) % items.length
      const at = placement.current || { up: false, left: 0, width: 288, maxHeight: 320 }
      const menuPos = menuStyle(at)
      // Head line + separator keep "no repository" apart from the real list, so
      // the menu reads as a titled picker rather than a flat run of names.
      const menuChildren = [h('div', { key: '__head', className: 'ct-menu-head', role: 'presentation' },
        t('repoSelectLabel') + (rows.length ? ' · ' + rows.length + (truncated ? '/' + total : '') : ''))]
      items.forEach(function (item, index) {
        if (index === 1) menuChildren.push(h('div', { key: '__sep', className: 'ct-menu-sep', role: 'presentation' }))
        const selected = item.value === bound
        menuChildren.push(h('button', {
          key: item.value || '__none',
          id: 'ct-repo-option-' + index,
          type: 'button',
          role: 'option',
          tabIndex: -1,
          'aria-selected': selected ? 'true' : 'false',
          className: 'ct-menu-option'
            + (index === activeIndex ? ' ct-menu-option-active' : ''),
          onMouseEnter: function () { setActive(index) },
          onClick: function () { chooseRepo(item.value) },
        },
        h('span', { className: 'ct-menu-check' }, selected ? '✓' : ''),
        h('span', { className: 'ct-menu-option-name' }, item.label),
        item.private ? h('span', { className: 'ct-menu-tag' }, t('repoPrivate')) : null))
      })
      if (truncated) {
        menuChildren.push(h('div', { key: '__foot', className: 'ct-menu-foot', role: 'presentation' },
          t('repoTruncated').replace('{shown}', String(rows.length)).replace('{total}', String(total))))
      }
      // The listbox itself owns focus, so the arrow keys move the highlight and
      // Enter picks it without turning the pill into a second control.
      function onMenuKey(event) {
        const key = event && event.key
        if (!key) return
        if (key === 'Escape') {
          if (event.preventDefault) event.preventDefault()
          setOpen(false)
          return
        }
        const next = menuMove(key, activeIndex, items.length)
        if (next !== null) {
          if (event.preventDefault) event.preventDefault()
          setActive(next)
          return
        }
        if (key === 'Enter' || key === ' ') {
          if (event.preventDefault) event.preventDefault()
          chooseRepo(items[activeIndex].value)
        }
      }
      const menu = open && ReactDOM && typeof ReactDOM.createPortal === 'function'
        ? ReactDOM.createPortal(h('div', {
          ref: menuRef,
          className: 'ct-menu ct-skin',
          'data-palette': appearance.palette,
          role: 'listbox',
          tabIndex: -1,
          'data-side': at.up ? 'up' : 'down',
          'aria-label': t('repoSelectAria'),
          'aria-activedescendant': items.length === 0 ? undefined : 'ct-repo-option-' + activeIndex,
          style: menuPos,
          onKeyDown: onMenuKey,
        }, menuChildren), document.body)
        : null

      // A blank Session draws the upstream-style trail card instead of a row
      // above the input: the card is portaled into the chat area (composer stays
      // at the bottom), and the repository pill rides the card's footer. That
      // way the host's own empty-state row keeps the exact position stock DSH
      // gives it — our row is not there to push it up.
      const repoGroup = h('span', { key: 'repo', className: 'ct-repo-group' }, pill, menu)
      const repoSlot = h('span', { key: 'repo-slot', className: 'ct-repo-inline' },
        note ? h('span', { className: 'ct-repo-note', role: 'status', title: note }, note) : null,
        repoGroup)
      if (blankSession && heat) {
        return h(HeatOverlay, { key: 'heat', t: t, appearance: appearance },
          h(EffortBridge, {
            key: 'effort',
            sessionId: sessionId,
            motion: appearance.motion,
            t: t,
          }),
          h(UsageHeatmap, { key: 'card', t: t, heat: heat, footer: repoSlot }),
          h(ControlOverlay, { key: 'control', t: t, appearance: appearance }))
      }

      // The dock row renders in place above the composer: the vial trigger, an
      // optional network note and the repository pill, all flush with the input
      // card's right edge.
      return h('div', {
        className: 'ct-repo-dock ct-skin',
        'data-palette': appearance.palette,
        'data-motion': appearance.motion,
      },
      h('div', { key: 'tools', className: 'ct-dock-tools' },
        h(EffortBridge, {
          key: 'effort',
          sessionId: sessionId,
          motion: appearance.motion,
          t: t,
        }),
        h(ContextVial, {
          t: t,
          meter: meter,
          breakdown: breakdown,
          usage: usage,
          level: level,
          appearance: appearance,
        }),
        note ? h('span', { className: 'ct-repo-note', role: 'status', title: note }, note) : null,
        repoGroup),
      h(ControlOverlay, { key: 'control', t: t, appearance: appearance }),
      )
    }

    /**
     * A self-drawn picker for the workspace block. A native `<select>` popup is
     * painted by the OS: it keeps the dark panel's light text on its own light
     * background, so every option is invisible until it is hovered. This keeps
     * the input look, portals the listbox to body and shares the menu surface,
     * placement and keyboard rules with the repository pill.
     */
    function Select(props) {
      const t = props.t
      const items = Array.isArray(props.items) ? props.items : []
      const value = typeof props.value === 'string' ? props.value : ''
      const disabled = props.disabled === true
      const [open, setOpen] = React.useState(false)
      const [active, setActive] = React.useState(0)
      const triggerRef = React.useRef(null)
      const menuRef = React.useRef(null)
      const placement = React.useRef(null)
      const selectedIndex = items.findIndex(function (item) { return item.value === value })
      const current = selectedIndex >= 0 ? items[selectedIndex] : null

      function choose(next) {
        setOpen(false)
        if (next !== value && typeof props.onChange === 'function') props.onChange(next)
      }

      function toggle() {
        if (disabled) return
        if (open) {
          setOpen(false)
          return
        }
        const node = triggerRef.current
        if (!node || typeof node.getBoundingClientRect !== 'function') return
        placement.current = placeMenu(node, { minWidth: 260, maxHeight: 320 })
        setActive(selectedIndex >= 0 ? selectedIndex : 0)
        setOpen(true)
      }

      useMenuDismiss(open, function () { setOpen(false) }, triggerRef, menuRef)
      useMenuFocus(open, menuRef)

      const activeIndex = items.length === 0
        ? 0
        : (((typeof active === 'number' ? active : 0) % items.length) + items.length) % items.length
      const at = placement.current || { up: false, left: 0, width: 260, maxHeight: 320 }
      const menuChildren = [h('div', { key: '__head', className: 'ct-menu-head', role: 'presentation' }, t('workspaceSelectLabel'))]
      items.forEach(function (item, index) {
        const selected = item.value === value
        menuChildren.push(h('button', {
          key: item.value,
          id: 'ct-select-option-' + index,
          type: 'button',
          role: 'option',
          tabIndex: -1,
          'aria-selected': selected ? 'true' : 'false',
          className: 'ct-menu-option' + (index === activeIndex ? ' ct-menu-option-active' : ''),
          onMouseEnter: function () { setActive(index) },
          onClick: function () { choose(item.value) },
        },
        h('span', { className: 'ct-menu-check' }, selected ? '✓' : ''),
        h('span', { className: 'ct-menu-option-name' }, item.label)))
      })
      function onMenuKey(event) {
        const key = event && event.key
        if (!key) return
        if (key === 'Escape') {
          if (event.preventDefault) event.preventDefault()
          setOpen(false)
          return
        }
        const next = menuMove(key, activeIndex, items.length)
        if (next !== null) {
          if (event.preventDefault) event.preventDefault()
          setActive(next)
          return
        }
        if ((key === 'Enter' || key === ' ') && items[activeIndex]) {
          if (event.preventDefault) event.preventDefault()
          choose(items[activeIndex].value)
        }
      }
      const menu = open && ReactDOM && typeof ReactDOM.createPortal === 'function'
        ? ReactDOM.createPortal(h('div', {
          ref: menuRef,
          className: 'ct-menu ct-skin',
          'data-palette': props.palette || 'auto',
          role: 'listbox',
          tabIndex: -1,
          'data-side': at.up ? 'up' : 'down',
          'aria-label': t('workspaceSelectLabel'),
          'aria-activedescendant': items.length === 0 ? undefined : 'ct-select-option-' + activeIndex,
          style: menuStyle(at),
          onKeyDown: onMenuKey,
        }, menuChildren), document.body)
        : null

      return h('span', { className: 'ct-select-field' },
        h('button', {
          key: '__trigger',
          type: 'button',
          ref: triggerRef,
          className: 'ct-select',
          'aria-haspopup': 'listbox',
          'aria-expanded': open ? 'true' : 'false',
          'aria-label': t('workspaceSelectLabel'),
          disabled: disabled,
          onClick: toggle,
        },
        h('span', { className: 'ct-select-value' }, current ? current.label : ''),
        h('svg', {
          className: 'ct-select-chevron',
          viewBox: '0 0 16 16',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.6',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        }, h('path', { d: 'M4.5 6.25 8 9.75l3.5-3.5' }))),
        menu)
    }

    /**
     * The live control page: both surfaces, the stop/resume buttons, the lease
     * settings and the append-only audit tail. It reads only the control route;
     * the rest of the settings page is not involved.
     */
    function ComputerPage(props) {
      const t = props.t
      const [payload, setPayload] = React.useState(null)
      const [message, setMessage] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [hotkey, setHotkey] = React.useState('')
      const [lease, setLease] = React.useState('')
      const mounted = React.useRef(true)
      React.useEffect(function () {
        mounted.current = true
        load()
        const timer = window.setInterval(load, 2500)
        return function () {
          mounted.current = false
          window.clearInterval(timer)
        }
      }, [])
      function apply(body) {
        setPayload(body)
        const settings = body && body.settings && body.settings.computer ? body.settings.computer : null
        if (settings) {
          setHotkey(function (current) { return current || settings.stopHotkey || '' })
          setLease(function (current) { return current || String(settings.leaseMinutes || 10) })
        }
      }
      function load() {
        fetch(CONTROL_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            apply(body)
            setMessage(body && body.error ? t('computerLoadFailed') + body.error : '')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setMessage(t('computerLoadFailed') + messageOf(error))
          })
      }
      function act(action, extra) {
        if (busy) return
        setBusy(true)
        setMessage('')
        fetch(CONTROL_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: action, ...(extra || {}) }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            apply(body)
            setMessage(t('computerSaved'))
          })
          .catch(function (error) {
            if (!mounted.current) return
            setMessage(t('computerActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }
      function save() {
        act('settings', { stopHotkey: hotkey, leaseMinutes: Number(lease) })
      }
      const computer = payload && payload.computer ? payload.computer : null
      const web = payload && payload.webTest ? payload.webTest : null
      const control = payload && payload.control ? payload.control : null
      const supported = Boolean(computer && computer.supported === true)
      const running = Boolean(computer && computer.worker && computer.worker.running === true)
      const scope = control && control.scope === 'desktop' ? t('controlDesktop') : t('controlWeb')
      const workerText = computer
        ? (running ? t('computerRunning') + ' · pid ' + computer.worker.pid : t('computerStopped'))
        : '—'
      const webText = web
        ? (web.running ? t('computerRunning') : t('computerStopped')) + ' · ' + (web.headless ? t('computerHeadless') : t('computerHeaded'))
        : '—'
      const controlText = control
        ? (control.stopped ? t('computerStopped') : (control.active ? t('computerActive') + ' · ' + scope : t('computerIdle')))
        : '—'
      const statusText = !payload ? t('loading') : (!supported ? t('computerUnsupported') : workerText)
      // Errors are values, not actions: a broken worker, hotkey helper or
      // overlay shows up here instead of behind a "re-check" button.
      const errorText = computer
        ? [computer.hotkeyError, computer.overlayError].filter(Boolean).join(' · ')
        : ''
      const audit = control && Array.isArray(control.audit) ? control.audit : []
      const auditNodes = audit.length
        ? audit.slice().reverse().map(function (entry, index) {
          return h('div', { className: 'ct-audit-row', key: (entry.at || '') + index },
            h('span', { className: 'ct-audit-time' }, entry.at ? timeLabel(entry.at) : ''),
            h('span', { className: 'ct-audit-action' }, String(entry.action || '')),
            h('span', { className: 'ct-audit-target', title: String(entry.target || '') }, String(entry.target || '')),
            h('span', { className: 'ct-audit-state', 'data-ok': entry.ok !== false ? 'true' : 'false' }, entry.ok === false ? '×' : '✓'))
        })
        : [h('p', { className: 'ct-note', key: 'audit-empty' }, t('computerNoAudit'))]
      return h('section', { className: 'ct-panel', key: 'computer', 'data-computer': true },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('computerTitle')),
          h('p', { className: 'ct-note', role: 'status' }, statusText)),
        h('p', { className: 'ct-note' }, t('computerWorker') + t('sep') + workerText),
        h('p', { className: 'ct-note' }, t('computerWeb') + t('sep') + webText),
        h('p', { className: 'ct-note' }, t('computerControl') + t('sep') + controlText
          + (computer && computer.stopHotkey ? ' · ' + t('computerStopHotkey') + t('sep') + computer.stopHotkey : '')),
        // Stopping, resuming and releasing live in exactly one place: the
        // floating takeover pill next to the stop hotkey. Repeating them here
        // made the page look like a settings form with four mostly-grey buttons
        // (user: "不需要备用，单入口减少用户信息决策"). What a human needs from
        // this page is the state and, when something is broken, the error text.
        errorText
          ? h('p', { className: 'ct-note ct-note--error', role: 'alert' }, errorText)
          : null,
        h('div', { className: 'ct-section', key: 'computer-settings' },
          h('label', { className: 'ct-field' },
            h('span', null, t('computerStopHotkey')),
            h('input', {
              className: 'ct-input',
              type: 'text',
              value: hotkey,
              disabled: busy,
              onChange: function (event) { setHotkey(event.target.value) },
            })),
          h('label', { className: 'ct-field' },
            h('span', null, t('computerLease')),
            h('input', {
              className: 'ct-input',
              type: 'number',
              min: '1',
              max: '60',
              value: lease,
              disabled: busy,
              onChange: function (event) { setLease(event.target.value) },
            })),
          actionRow([
            actionButton('computerSave', t('computerSave'), {
              primary: true,
              disabled: busy,
              onClick: save,
            }),
          ])),
        h('h4', { className: 'ct-list-head' }, t('computerAudit')),
        h('div', { className: 'ct-audit' }, auditNodes),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, message))
    }

    /**
     * Local backups of the workspace registry and the session logs. The page
     * owns its own polling: the snapshot is taken by the host (on the automatic
     * clock or on demand), and only the `running` flag needs watching. Every
     * action button stays rendered and explains itself when a run is busy or
     * the platform cannot open a folder; the state lines are values, paths and
     * the last result only.
     */
    function KeysPage(props) {
      const t = props.t
      const [payload, setPayload] = React.useState(null)
      const [alias, setAlias] = React.useState('')
      const [baseUrl, setBaseUrl] = React.useState('https://api.openai.com/v1')
      const [model, setModel] = React.useState('gpt-image-1')
      const [apiKey, setApiKey] = React.useState('')
      const [editing, setEditing] = React.useState('')
      const [message, setMessage] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const mounted = React.useRef(true)
      const entries = payload && Array.isArray(payload.entries) ? payload.entries : []
      const available = payload ? payload.available !== false : true

      React.useEffect(function () {
        mounted.current = true
        load()
        return function () { mounted.current = false }
      }, [])

      function load() {
        setBusy(true)
        fetch(KEYS_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setPayload(body)
            if (body && typeof body.error === 'string') setMessage(t('keysLoadFailed') + body.error)
          })
          .catch(function (error) {
            if (mounted.current) setMessage(t('keysLoadFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function apply(body) {
        setPayload(body)
      }

      function act(action, label) {
        if (busy) return
        setBusy(true)
        setMessage(t('keysWorking'))
        fetch(KEYS_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(action),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            apply(body)
            setMessage(label)
          })
          .catch(function (error) {
            if (mounted.current) setMessage(t('keysActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function beginEdit(entry) {
        setEditing(entry.alias)
        setAlias(entry.alias)
        setBaseUrl(entry.baseUrl || '')
        setModel(entry.model || '')
        setApiKey('')
        setMessage('')
      }

      function beginNew() {
        setEditing('')
        setAlias('')
        setBaseUrl('https://api.openai.com/v1')
        setModel('gpt-image-1')
        setApiKey('')
        setMessage('')
      }

      function save() {
        if (busy) return
        const cleanAlias = alias.trim()
        if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(cleanAlias)) {
          setMessage(t('keysAliasInvalid'))
          return
        }
        const existing = entries.some(function (entry) { return entry.alias === cleanAlias })
        if (!existing && !apiKey.trim()) {
          setMessage(t('keysApiKeyRequired'))
          return
        }
        setBusy(true)
        setMessage(t('keysWorking'))
        fetch(KEYS_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            action: 'save',
            alias: cleanAlias,
            baseUrl: baseUrl.trim(),
            model: model.trim(),
            apiKey: apiKey.trim(),
          }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            apply(body)
            setEditing(cleanAlias)
            setApiKey('')
            setMessage(t('keysSaved'))
          })
          .catch(function (error) {
            if (mounted.current) setMessage(t('keysActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      const statusText = payload
        ? (available ? t('keysStatus') : t('keysUnavailable'))
        : t('loading')
      const rows = entries.length
        ? entries.map(function (entry) {
          return h('div', { className: 'ct-item', key: entry.alias, 'data-key-alias': entry.alias },
            h('div', { className: 'ct-item-main' },
              h('strong', { className: 'ct-item-name' }, entry.alias),
              entry.isDefault ? h('span', { className: 'ct-item-pin' }, t('keysDefault')) : null,
              h('span', { className: 'ct-item-state' }, entry.masked + ' · ' + entry.model),
              h('div', { className: 'ct-item-path' }, entry.baseUrl)),
            actionRow([
              actionButton('keyEdit:' + entry.alias, t('keysEdit'), {
                disabled: busy,
                title: busy ? t('keysBusy') : '',
                onClick: function () { beginEdit(entry) },
              }),
              actionButton('keyDefault:' + entry.alias, t('keysSetDefault'), {
                disabled: busy || entry.isDefault,
                title: entry.isDefault ? t('keysDefault') : (busy ? t('keysBusy') : ''),
                onClick: function () { act({ action: 'default', alias: entry.alias }, t('keysDefaultSet')) },
              }),
              actionButton('keyRemove:' + entry.alias, t('keysRemove'), {
                danger: true,
                disabled: busy,
                title: busy ? t('keysBusy') : '',
                onClick: function () { act({ action: 'remove', alias: entry.alias }, t('keysRemoved')) },
              }),
            ]))
        })
        : [h('p', { className: 'ct-note', key: 'keys-empty' }, t('keysEmpty'))]

      return h('section', { className: 'ct-panel', key: 'keys', 'data-keys': true },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('keysTitle')),
          h('p', { className: 'ct-note', role: 'status' }, statusText)),
        payload && payload.file
          ? h('p', { className: 'ct-note' }, t('keysFile') + t('sep') + payload.file)
          : null,
        h('div', { className: 'ct-list', 'data-keys-list': true, key: 'keys-list' }, rows),
        h('h4', { className: 'ct-list-head' }, editing || t('keysNew')),
        h('label', { className: 'ct-field' },
          h('span', null, t('keysAlias')),
          h('input', {
            className: 'ct-input',
            type: 'text',
            spellCheck: false,
            autoComplete: 'off',
            value: alias,
            placeholder: t('keysAliasPlaceholder'),
            disabled: busy,
            onChange: function (event) { setAlias(event.target.value) },
          })),
        h('label', { className: 'ct-field' },
          h('span', null, t('keysBaseUrl')),
          h('input', {
            className: 'ct-input',
            type: 'text',
            spellCheck: false,
            autoComplete: 'off',
            value: baseUrl,
            placeholder: t('keysBaseUrlPlaceholder'),
            disabled: busy,
            onChange: function (event) { setBaseUrl(event.target.value) },
          })),
        h('label', { className: 'ct-field' },
          h('span', null, t('keysModel')),
          h('input', {
            className: 'ct-input',
            type: 'text',
            spellCheck: false,
            autoComplete: 'off',
            value: model,
            placeholder: t('keysModelPlaceholder'),
            disabled: busy,
            onChange: function (event) { setModel(event.target.value) },
          })),
        h('label', { className: 'ct-field' },
          h('span', null, t('keysApiKey')),
          h('input', {
            className: 'ct-input',
            type: 'password',
            spellCheck: false,
            autoComplete: 'new-password',
            value: apiKey,
            placeholder: editing ? t('keysEditApiKeyPlaceholder') : t('keysApiKeyPlaceholder'),
            disabled: busy,
            onChange: function (event) { setApiKey(event.target.value) },
          })),
        actionRow([
          actionButton('keysSave', t('keysSave'), {
            primary: true,
            disabled: busy || !payload || !available,
            title: !available ? t('keysUnavailable') : (busy ? t('keysBusy') : ''),
            onClick: save,
          }),
          actionButton('keysNew', t('keysNew'), {
            disabled: busy,
            title: busy ? t('keysBusy') : '',
            onClick: beginNew,
          }),
        ]),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, message))
    }

    function BackupPage(props) {
      const t = props.t
      const [payload, setPayload] = React.useState(null)
      const [turnsEnabled, setTurnsEnabled] = React.useState(true)
      const [autoEnabled, setAutoEnabled] = React.useState(true)
      const [autoHoursDraft, setAutoHoursDraft] = React.useState('24')
      const [pathDraft, setPathDraft] = React.useState('')
      const [keepDraft, setKeepDraft] = React.useState('7')
      const [turnsKeepDraft, setTurnsKeepDraft] = React.useState('50')
      const [message, setMessage] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const mounted = React.useRef(true)

      const backup = payload && payload.backup ? payload.backup : null
      const running = Boolean(backup && backup.running === true)
      const storage = backup && typeof backup.storage === 'string' ? backup.storage : ''
      const sqlite = storage === 'sqlite'
      const turns = backup && backup.turns ? backup.turns : null
      const auto = backup && backup.auto ? backup.auto : null
      const limits = backup && backup.limits
        ? backup.limits
        : { minKeep: 1, maxKeep: 30, minAutoHours: 1, maxAutoHours: 168, minTurnKeep: 1, maxTurnKeep: 200 }

      React.useEffect(function () {
        mounted.current = true
        load()
        return function () { mounted.current = false }
      }, [])

      React.useEffect(function () {
        if (!running) return undefined
        const timer = window.setInterval(function () { load(true) }, 1500)
        return function () { window.clearInterval(timer) }
      }, [running])

      function apply(body, syncDraft) {
        setPayload(body)
        const state = body && body.backup ? body.backup : null
        if (state && state.running !== true && syncDraft !== false) {
          setTurnsEnabled(state.turns && state.turns.enabled === true)
          setAutoEnabled(state.auto && state.auto.enabled === true)
          setAutoHoursDraft(String(state.auto && state.auto.intervalHours !== undefined ? state.auto.intervalHours : 24))
          setPathDraft(typeof state.path === 'string' ? state.path : '')
          setKeepDraft(String(state.keep))
          setTurnsKeepDraft(String(state.turns && state.turns.keep !== undefined ? state.turns.keep : 50))
        }
      }

      function load(quiet) {
        if (!quiet) setBusy(true)
        fetch(BACKUP_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            apply(body, quiet !== true)
            // A quiet poll exists only to watch a run finish; the final one
            // clears the "started" line instead of leaving it up forever.
            if (quiet && body && body.backup && body.backup.running !== true) setMessage('')
            else setMessage(body && body.error ? t('backupLoadFailed') + body.error : '')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setMessage(t('backupLoadFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current && !quiet) setBusy(false)
          })
      }

      function act(action, label) {
        if (busy) return
        setBusy(true)
        setMessage(t('backupWorking'))
        fetch(BACKUP_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(action),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            apply(body, action.action === 'save')
            setMessage(label)
          })
          .catch(function (error) {
            if (!mounted.current) return
            setMessage(t('backupActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      // Import-ready export: writes one chat.deepseek.com v3 archive under the
      // backup root's `import/` folder. Explicit and on demand; it never runs as
      // part of a scheduled snapshot.
      function exportArchive() {
        if (busy) return
        setBusy(true)
        setMessage(t('backupExporting'))
        fetch(BACKUP_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'export' }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            if (body && body.export) setMessage(t('backupExported') + body.export.sessions + ' · ' + body.export.path)
            else setMessage(t('backupExportFailed') + (body && body.error ? body.error : ''))
          })
          .catch(function (error) {
            if (mounted.current) setMessage(t('backupExportFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function save() {
        act({
          action: 'save',
          path: pathDraft,
          keep: Number(keepDraft),
          autoEnabled: autoEnabled,
          autoHours: Number(autoHoursDraft),
          turnsEnabled: turnsEnabled,
          turnsKeep: Number(turnsKeepDraft),
        }, t('backupSaved'))
      }

      function runNow() {
        act({ action: 'run' }, t('backupStarted'))
      }

      function openFolder() {
        if (busy) return
        setBusy(true)
        setMessage(t('backupWorking'))
        fetch(BACKUP_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'open' }),
        })
          .then(readJson)
          .then(function () {
            if (mounted.current) setMessage(t('backupOpened'))
          })
          .catch(function (error) {
            if (mounted.current) setMessage(t('backupActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function toggle() {
        setTurnsEnabled(function (value) { return !value })
        setMessage('')
      }

      function toggleAuto() {
        setAutoEnabled(function (value) { return !value })
        setMessage('')
      }

      const dirty = Boolean(backup) && (
        Boolean(backup.turns && backup.turns.enabled === true) !== turnsEnabled
        || Boolean(backup.auto && backup.auto.enabled === true) !== autoEnabled
        || String(backup.auto && backup.auto.intervalHours) !== autoHoursDraft
        || String(backup.path || '') !== pathDraft.trim()
        || String(backup.keep) !== keepDraft
        || String(backup.turns && backup.turns.keep) !== turnsKeepDraft
      )
      const statusText = !backup
        ? t('loading')
        : (auto && auto.enabled ? t('backupAutoOn') : t('backupAutoOff'))
          + ' · ' + (turns && turns.enabled ? t('backupTurnsOn') : t('backupTurnsOff'))
      const rootText = backup
        ? t('backupRoot') + t('sep') + backup.root + (backup.path ? '' : ' · ' + t('backupPathDefault'))
        : ''
      const snapshotText = backup
        ? t('backupKeep') + t('sep') + backup.keep
          + ' · ' + t('backupLast') + t('sep') + (backup.lastRunAt ? timeLabel(backup.lastRunAt) : t('backupNever'))
          + (running ? ' · ' + t('backupRunning') : '')
        : ''
      const autoText = backup
        ? t('backupAutoTitle') + t('sep') + (auto && auto.enabled ? t('backupAutoOn') : t('backupAutoOff'))
          + ' · ' + t('backupAutoHours') + t('sep') + (auto ? auto.intervalHours : '—')
          + (backup.nextRunAt && auto && auto.enabled
            ? ' · ' + t('backupAutoNext') + t('sep') + timeLabel(backup.nextRunAt)
            : '')
        : ''
      const turnReport = turns && turns.lastReport ? turns.lastReport : null
      const turnsText = backup
        ? t('backupTurnsTitle') + t('sep') + (turns && turns.enabled ? t('backupTurnsOn') : t('backupTurnsOff'))
          + ' · ' + t('backupTurnsKeep') + t('sep') + (turns ? turns.keep : '—')
          + ' · ' + t('backupTurnsLast') + t('sep') + (turns && turns.lastAt ? timeLabel(turns.lastAt) : t('backupTurnsNever'))
          + (turnReport && turnReport.heatmap ? ' · ' + t('backupHeatmap') + ' ' + turnReport.heatmap.files : '')
          + (turnReport && turnReport.ok === false && turnReport.error ? ' · ' + t('backupTurnsFailed') + turnReport.error : '')
          + (turnReport && turnReport.heatmap && turnReport.heatmap.ok === false ? ' · ' + t('backupHeatmapFailed') + (turnReport.heatmap.error || '') : '')
        : ''
      const report = backup && backup.lastReport ? backup.lastReport : null
      const reportText = report
        ? t('backupReport') + t('sep') + (report.ok ? t('backupReportOk') : t('backupReportFailed'))
          + ' · ' + timeLabel(report.ranAt)
          + ' · ' + (report.files || 0) + ' ' + t('backupFiles')
          + ' · ' + bytesLabel(report.bytes)
          + (report.removed && report.removed.length ? ' · ' + t('backupRemoved') + ' ' + report.removed.length : '')
          + (report.errors && report.errors.length ? ' · ' + report.errors.length + ' ' + t('backupErrors') : '')
          + (report.ok ? '' : ' · ' + (report.error || ''))
        : ''
      const snapshots = payload && Array.isArray(payload.snapshots) ? payload.snapshots : []
      const snapshotNodes = snapshots.length
        ? snapshots.slice(0, 20).map(function (snapshot) {
          const state = (snapshot.files || 0) + ' ' + t('backupFiles')
            + (snapshot.errors ? ' · ' + snapshot.errors + ' ' + t('backupErrors') : '')
          return h('div', { className: 'ct-item', key: snapshot.name, 'data-snapshot': snapshot.name },
            h('div', { className: 'ct-item-main' },
              h('strong', { className: 'ct-item-name' }, snapshot.name),
              snapshot.live ? h('span', { className: 'ct-item-pin' }, t('backupLive')) : null,
              h('span', { className: 'ct-item-state' }, state)),
            h('div', { className: 'ct-item-path' },
              (snapshot.createdAt ? timeLabel(snapshot.createdAt) : '')
              + ' · ' + bytesLabel(snapshot.bytes)
              + (snapshot.pluginVersion ? ' · v' + snapshot.pluginVersion : '')))
        })
        : [h('p', { className: 'ct-note', key: 'backup-empty' }, t('backupNoSnapshots'))]

      return h('section', { className: 'ct-panel', key: 'backup', 'data-backup': true },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('backupTitle')),
          h('p', { className: 'ct-note', role: 'status' }, statusText)),
        rootText ? h('p', { className: 'ct-note' }, rootText) : null,
        snapshotText ? h('p', { className: 'ct-note' }, snapshotText) : null,
        autoText ? h('p', { className: 'ct-note' }, autoText) : null,
        turnsText ? h('p', { className: 'ct-note' }, turnsText) : null,
        sqlite ? h('p', { className: 'ct-note ct-note--error', role: 'status' }, t('backupSqliteNote')) : null,
        reportText ? h('p', { className: 'ct-note' }, reportText) : null,
        h('label', { className: 'ct-field' },
          h('span', null, t('backupPathLabel')),
          h('input', {
            className: 'ct-input',
            type: 'text',
            spellCheck: false,
            value: pathDraft,
            placeholder: backup ? backup.defaultPath : '',
            disabled: busy,
            onChange: function (event) { setPathDraft(event.target.value) },
          })),
        h('label', { className: 'ct-field' },
          h('span', null, t('backupKeep')),
          h('input', {
            className: 'ct-input',
            type: 'number',
            min: String(limits.minKeep),
            max: String(limits.maxKeep),
            value: keepDraft,
            disabled: busy,
            onChange: function (event) { setKeepDraft(event.target.value) },
          })),
        h('label', { className: 'ct-field' },
          h('span', null, t('backupAutoHours')),
          h('input', {
            className: 'ct-input',
            type: 'number',
            min: String(limits.minAutoHours),
            max: String(limits.maxAutoHours),
            value: autoHoursDraft,
            disabled: busy,
            onChange: function (event) { setAutoHoursDraft(event.target.value) },
          })),
        h('label', { className: 'ct-field' },
          h('span', null, t('backupTurnsKeep')),
          h('input', {
            className: 'ct-input',
            type: 'number',
            min: String(limits.minTurnKeep),
            max: String(limits.maxTurnKeep),
            value: turnsKeepDraft,
            disabled: busy,
            onChange: function (event) { setTurnsKeepDraft(event.target.value) },
          })),
        actionRow([
          actionButton('backupAutoToggle', autoEnabled ? t('backupAutoDisable') : t('backupAutoEnable'), {
            disabled: busy,
            onClick: toggleAuto,
          }),
          actionButton('backupTurnsToggle', turnsEnabled ? t('backupTurnsDisable') : t('backupTurnsEnable'), {
            disabled: busy,
            onClick: toggle,
          }),
          actionButton('backupSave', t('backupSave'), {
            disabled: busy || !dirty,
            title: dirty ? '' : t('backupClean'),
            onClick: save,
          }),
          actionButton('backupRun', t('backupRun'), {
            primary: true,
            disabled: busy || running,
            title: running ? t('backupRunning') : '',
            onClick: runNow,
          }),
          actionButton('backupOpen', t('backupOpen'), {
            disabled: busy || !backup || backup.openable === false,
            title: backup && backup.openable === false ? t('backupOpenUnsupported') : '',
            onClick: openFolder,
          }),
          actionButton('backupExport', t('backupExport'), {
            disabled: busy || sqlite,
            title: sqlite ? t('backupExportSqlite') : t('backupExportNote'),
            onClick: exportArchive,
          }),
        ]),
        h('h4', { className: 'ct-list-head' }, t('backupSnapshots')),
        h('div', { className: 'ct-list', 'data-backup-list': true, key: 'backup-list' }, snapshotNodes),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, message))
    }

    /**
     * Session recycle bin: DSH can archive a session but never delete it, so
     * this page owns the two-step delete. Moving a session only renames its
     * directory (restorable); the real deletion of the bin's content happens on
     * the next DSH start or when the user empties the bin on purpose. Every
     * destructive action is clicked here — there is no agent tool for it.
     */
    function TrashPage(props) {
      const t = props.t
      const [payload, setPayload] = React.useState(null)
      const [message, setMessage] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [plan, setPlan] = React.useState(null)
      const [includeSubagents, setIncludeSubagents] = React.useState(false)
      const [confirmPurge, setConfirmPurge] = React.useState('')
      const [confirmEmpty, setConfirmEmpty] = React.useState(false)
      const mounted = React.useRef(true)

      React.useEffect(function () {
        mounted.current = true
        load()
        return function () { mounted.current = false }
      }, [])

      function load() {
        setBusy(true)
        fetch(TRASH_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setPayload(body && body.ok !== false ? body : null)
            setMessage(body && body.error ? t('trashLoadFailed') + body.error : '')
          })
          .catch(function (error) {
            if (mounted.current) setMessage(t('trashLoadFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function post(body, success) {
        if (busy) return
        setBusy(true)
        setMessage(t('trashWorking'))
        fetch(TRASH_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
          .then(readJson)
          .then(function () {
            if (!mounted.current) return null
            setMessage(t(success))
            if (typeof props.onChanged === 'function') props.onChanged()
            setPlan(null)
            setIncludeSubagents(false)
            setConfirmPurge('')
            setConfirmEmpty(false)
            return fetch(TRASH_API, { credentials: 'same-origin' })
              .then(readJson)
              .then(function (next) {
                if (mounted.current && next && next.ok !== false) setPayload(next)
              })
              .catch(function () {})
          })
          .catch(function (error) {
            if (mounted.current) setMessage(t('trashActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function askPlan(sessionId) {
        if (busy) return
        setBusy(true)
        setMessage('')
        setConfirmPurge('')
        setConfirmEmpty(false)
        fetch(TRASH_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'plan', sessionId: sessionId, includeSubagents: false }),
        })
          .then(readJson)
          .then(function (result) {
            if (!mounted.current) return
            setPlan(result.plan)
            setIncludeSubagents(false)
          })
          .catch(function (error) {
            if (mounted.current) setMessage(t('trashActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function purgeOne(sessionId) {
        if (busy) return
        if (confirmPurge !== sessionId) {
          setConfirmPurge(sessionId)
          setConfirmEmpty(false)
          setMessage(t('trashPurgeConfirm'))
          return
        }
        post({ action: 'empty', sessionIds: [sessionId] }, 'trashEmptied')
      }

      function emptyAll() {
        if (busy) return
        if (!confirmEmpty) {
          setConfirmEmpty(true)
          setConfirmPurge('')
          setMessage(t('trashEmptyConfirm'))
          return
        }
        post({ action: 'empty' }, 'trashEmptied')
      }

      function titleOf(row) {
        return row && row.title ? row.title : (row ? row.id : '')
      }

      function confirmNode(row) {
        if (!plan || plan.sessionId !== row.id) return null
        return h('div', { className: 'ct-field', key: 'plan' },
          h('p', { className: 'ct-note' },
            t('trashPlanned') + plan.targets.length + t('trashDirs')
            + (plan.forkCount > 0 ? ' · ' + t('trashForks') + ' ' + plan.forkCount : '')
            + (plan.targets.some(function (target) { return target.live }) ? ' · ' + t('trashLive') : '')),
          plan.subagentCount > 0
            ? h('label', { className: 'ct-field' },
              h('input', {
                type: 'checkbox',
                checked: includeSubagents,
                disabled: busy,
                onChange: function (event) { setIncludeSubagents(event.target.checked) },
              }),
              h('span', null, t('trashIncludeSubagents') + ' (' + plan.subagentCount + ')'))
            : null,
          actionRow([
            actionButton('trash-confirm-' + row.id, t('trashConfirmMove'), {
              primary: true,
              danger: true,
              disabled: busy,
              onClick: function () {
                post({ action: 'move', sessionId: row.id, includeSubagents: includeSubagents }, 'trashMoved')
              },
            }),
            actionButton('trash-cancel-' + row.id, t('trashCancel'), {
              disabled: busy,
              onClick: function () { setPlan(null); setMessage('') },
            }),
          ]))
      }

      const pending = payload && Array.isArray(payload.pending) ? payload.pending : []
      const orphans = payload && Array.isArray(payload.orphans) ? payload.orphans : []
      const sqlite = Boolean(payload && payload.storage === 'sqlite')

      // The bin lists deleted sessions only: every row comes from `session-trash`.
      // A session that still lives in DSH is deleted from its own "…" menu, so
      // nothing that has not been moved is drawn here. The orphan sweep stays —
      // those sessions have no row left anywhere else, which makes the bin their
      // only entry point.

      const pendingNodes = pending.length
        ? pending.map(function (row) {
          return h('div', { className: 'ct-item', key: row.id, 'data-trash-binned': row.id },
            h('div', { className: 'ct-item-main' },
              h('strong', { className: 'ct-item-name' }, titleOf(row)),
              h('span', { className: 'ct-item-state' }, row.projectDir)),
            actionRow([
              actionButton('trash-restore-' + row.id, t('trashRestore'), {
                disabled: busy || sqlite,
                title: sqlite ? t('trashSqliteNote') : '',
                onClick: function () { post({ action: 'restore', sessionId: row.id }, 'trashRestored') },
              }),
              actionButton('trash-purge-' + row.id, t('trashPurge'), {
                disabled: busy,
                title: confirmPurge === row.id ? t('trashPurgeConfirm') : '',
                onClick: function () { purgeOne(row.id) },
              }),
            ]))
        })
        : [h('p', { className: 'ct-note', key: 'trash-bin-empty' }, t('trashEmpty'))]

      const orphanNodes = orphans.length
        ? orphans.map(function (row) {
          return h('div', { className: 'ct-item', key: row.id, 'data-trash-orphan': row.id },
            h('div', { className: 'ct-item-main' },
              h('strong', { className: 'ct-item-name' }, titleOf(row)),
              h('span', { className: 'ct-item-pin' }, row.kind === 'fork' ? t('trashForks') : t('trashSubagents')),
              h('span', { className: 'ct-item-state' }, row.id)),
            actionRow([
              actionButton('trash-orphan-' + row.id, t('trashMove'), {
                disabled: busy || sqlite,
                title: sqlite ? t('trashSqliteNote') : '',
                danger: true,
                onClick: function () { askPlan(row.id) },
              }),
            ]),
            confirmNode(row))
        })
        : [h('p', { className: 'ct-note', key: 'trash-orphans-empty' }, t('trashNoOrphans'))]

      const rootText = payload ? t('trashTrashRoot') + t('sep') + (payload.trashRoot || '—') : ''
      const sessionsRootText = payload ? t('trashSessionsRoot') + t('sep') + (payload.sessionsRoot || '—') : ''
      const statusText = !payload
        ? t('loading')
        : t('trashBin') + ' ' + pending.length

      return h('section', { className: 'ct-panel', key: 'trash', 'data-trash': true },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('trashTitle')),
          h('p', { className: 'ct-note', role: 'status' }, statusText)),
        rootText ? h('p', { className: 'ct-note' }, rootText) : null,
        sessionsRootText ? h('p', { className: 'ct-note' }, sessionsRootText) : null,
        sqlite ? h('p', { className: 'ct-note ct-note--error', role: 'status' }, t('trashSqliteNote')) : null,
        h('h4', { className: 'ct-list-head' }, t('trashBin')),
        h('div', { className: 'ct-list', 'data-trash-bin': true }, pendingNodes),
        h('h4', { className: 'ct-list-head' }, t('trashOrphans')),
        h('div', { className: 'ct-list', 'data-trash-orphans': true }, orphanNodes),
        actionRow([
          actionButton('trash-empty', t('trashEmptyAll'), {
            disabled: busy || pending.length === 0,
            title: pending.length === 0 ? t('trashEmpty') : (confirmEmpty ? t('trashEmptyConfirm') : ''),
            onClick: emptyAll,
          }),
          actionButton('trash-refresh', t('trashRefresh'), {
            disabled: busy,
            onClick: load,
          }),
        ]),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, message))
    }

    /* ── Session recycle bin: menu row, footer entry, two overlays ────────
     * DSH archives sessions but cannot delete them, so this plugin owns the
     * two-step delete. That is a session action, not a plugin setting: it lives
     * in the session "…" menu (move to bin), in a sidebar footer entry (open the
     * bin, with a pending count), and in two overlays (the move confirmation and
     * the bin panel). The bin panel lists what the bin holds — a session that
     * still exists in DSH is not drawn there; its own "…" menu is the delete
     * entry. The settings panel keeps only plugin configuration.
     */
    const trashUi = { open: false, request: null, version: 0 }
    const trashListeners = new Set()

    function trashPublish() {
      // One of our own dialogs owns the screen while it is up. The blank-session
      // usage board is portalled to <body> at `z-index: 20`, which sits above the
      // host's shell-overlay root (where these dialogs mount) — so without this
      // it floats over the dialog. The board stands down instead of fighting
      // over z-index; `visibility` keeps its measurements alive.
      if (typeof document !== 'undefined' && document.body
        && typeof document.body.setAttribute === 'function') {
        const modal = trashUi.open === true || Boolean(trashUi.request)
        if (modal) document.body.setAttribute('data-ct-modal', 'on')
        else document.body.removeAttribute('data-ct-modal')
      }
      for (const listener of Array.from(trashListeners)) listener(trashUi)
    }

    function trashSet(patch) {
      Object.assign(trashUi, patch)
      trashPublish()
    }

    function trashBump() {
      trashUi.version += 1
      trashPublish()
    }

    function useTrashUi() {
      const [state, setState] = React.useState(trashUi)
      React.useEffect(function () {
        const listener = function (next) {
          setState({ open: next.open, request: next.request, version: next.version })
        }
        trashListeners.add(listener)
        return function () { trashListeners.delete(listener) }
      }, [])
      return state
    }

    function TrashIcon() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
        'aria-hidden': true,
      },
      h('path', { d: 'M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 9h5.8l.6-9M6.5 7v4M9.5 7v4' }))
    }

    /** One call to the host route, folded into `{ ok, value, message }`. */
    function trashCall(action, payload) {
      return fetch(TRASH_API, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.assign({ action: action }, payload || {})),
      })
        .then(readJson)
        .then(function (body) {
          if (body && body.ok !== false) return { ok: true, value: body }
          const message = body && typeof body.error === 'string' ? body.error : ''
          return { ok: false, message: message }
        })
        .catch(function (error) {
          return { ok: false, message: messageOf(error) }
        })
    }

    /** Session "…" menu row: close the menu, then raise the confirmation. */
    function SessionPurgeMenuItem(props) {
      const t = props.t
      const menu = typeof props.useMenuOpenState === 'function' ? props.useMenuOpenState() : [false, function () {}]
      const setMenuOpen = typeof menu[1] === 'function' ? menu[1] : function () {}
      return h(React.Fragment, null,
        h('div', { className: 'ct-trash-menu-sep', 'aria-hidden': true }),
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'ct-trash-menu-item ct-trash-menu-item--danger',
          onClick: function () {
            setMenuOpen(false)
            props.requestPurge(props.sessionId, typeof props.displayTitle === 'string' ? props.displayTitle : '')
          },
        },
        h(TrashIcon, null),
        h('span', null, t('trashMove'))))
    }

    /**
     * The confirmation surface. It asks the host for a plan first, so the
     * dialog lists what actually moves (directories, live, subagents) before
     * anything is renamed.
     */
    function SessionPurgeDialog(props) {
      const t = props.t
      const request = props.request
      const [include, setInclude] = React.useState(true)
      const [plan, setPlan] = React.useState(null)
      const [failure, setFailure] = React.useState('')
      const [busy, setBusy] = React.useState(false)

      React.useEffect(function () {
        let cancelled = false
        setPlan(null)
        setFailure('')
        trashCall('plan', { sessionId: request.sessionId, includeSubagents: include }).then(function (result) {
          if (cancelled) return
          if (result.ok) setPlan(result.value.plan)
          else setFailure(result.message || t('trashActionFailed'))
        })
        return function () { cancelled = true }
      }, [request.sessionId, include])

      React.useEffect(function () {
        function onKey(event) {
          if (event.key === 'Escape' && !busy) trashSet({ request: null })
        }
        window.addEventListener('keydown', onKey)
        return function () { window.removeEventListener('keydown', onKey) }
      }, [busy])

      function confirm() {
        if (busy || plan === null) return
        setBusy(true)
        trashCall('move', { sessionId: request.sessionId, includeSubagents: include }).then(function (result) {
          setBusy(false)
          if (!result.ok) {
            setFailure(result.message || t('trashActionFailed'))
            return
          }
          trashSet({ request: null })
          trashBump()
        })
      }

      const name = request.displayTitle === '' ? request.sessionId : request.displayTitle
      const targets = plan && Array.isArray(plan.targets) ? plan.targets : []
      return h('div', {
        className: 'ct-trash-backdrop',
        role: 'presentation',
        onClick: function (event) {
          if (event.target === event.currentTarget && !busy) trashSet({ request: null })
        },
      },
      h('section', {
        className: 'ct-trash-modal ct-skin',
        'data-palette': APPEARANCE.palette,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': t('trashDialogTitle'),
      },
      h('div', { className: 'ct-trash-head' },
        h('div', null,
          h('h3', { className: 'ct-trash-title-danger' }, t('trashDialogTitle')),
          h('p', { className: 'ct-note' }, name))),
      plan === null
        ? h('p', { className: 'ct-note' }, failure || t('loading'))
        : h('div', { className: 'ct-trash-body' },
          h('p', { className: 'ct-note' },
            t('trashPlanned') + targets.length + t('trashDirs')
            + (plan.forkCount > 0 ? ' · ' + t('trashForks') + ' ' + plan.forkCount : '')
            + (targets.some(function (target) { return target.live }) ? ' · ' + t('trashLive') : '')),
          plan.subagentCount > 0
            ? h('label', { className: 'ct-field' },
              h('input', {
                type: 'checkbox',
                checked: include,
                disabled: busy,
                onChange: function (event) { setInclude(event.target.checked) },
              }),
              h('span', null, t('trashIncludeSubagents') + ' (' + plan.subagentCount + ')'))
            : null,
          failure ? h('p', { className: 'ct-status', role: 'alert' }, failure) : null),
      actionRow([
        actionButton('trash-dialog-cancel', t('trashCancel'), {
          disabled: busy,
          onClick: function () { trashSet({ request: null }) },
        }),
        actionButton('trash-dialog-move', busy ? t('trashWorking') : t('trashConfirmMove'), {
          primary: true,
          danger: true,
          disabled: busy || plan === null,
          onClick: confirm,
        }),
      ])))
    }

    /** The overlay entry that renders the confirmation when raised. */
    function SessionPurgeOverlay(props) {
      const ui = useTrashUi()
      if (ui.request === null) return null
      return h(SessionPurgeDialog, {
        key: ui.request.sessionId,
        request: ui.request,
        t: props.t,
      })
    }

    /** Sidebar footer entry: opens the bin and carries the pending count. */
    function RecycleBinAction(props) {
      const t = props.t
      const ui = useTrashUi()
      const [count, setCount] = React.useState(0)

      React.useEffect(function () {
        let cancelled = false
        fetch(TRASH_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (cancelled || !body || body.ok === false) return
            const pending = Array.isArray(body.pending) ? body.pending.length : 0
            const orphans = Array.isArray(body.orphans) ? body.orphans.length : 0
            setCount(pending + orphans)
          })
          .catch(function () {})
        return function () { cancelled = true }
      }, [ui.version])

      return h('button', {
        type: 'button',
        className: 'ct-bin-entry',
        'aria-label': t('trashEntryAria'),
        title: t('trashEntryAria'),
        onClick: function () { trashSet({ open: true }) },
      },
      h('span', { className: 'ct-bin-icon', 'aria-hidden': true }, h(TrashIcon, null)),
      h('span', { className: 'ct-bin-label' }, t('trashEntry')),
      count > 0 ? h('span', { className: 'ct-bin-badge' }, String(count)) : null)
    }

    /** The overlay that holds the bin panel, with the panel's own close button. */
    function RecycleBinOverlay(props) {
      const t = props.t
      const ui = useTrashUi()

      React.useEffect(function () {
        if (!ui.open) return undefined
        function onKey(event) {
          if (event.key === 'Escape') trashSet({ open: false })
        }
        window.addEventListener('keydown', onKey)
        return function () { window.removeEventListener('keydown', onKey) }
      }, [ui.open])

      if (!ui.open) return null
      return h('div', {
        className: 'ct-trash-backdrop',
        role: 'presentation',
        onClick: function (event) {
          if (event.target === event.currentTarget) trashSet({ open: false })
        },
      },
      h('section', {
        className: 'ct-trash-modal ct-trash-modal-wide ct-skin',
        'data-palette': APPEARANCE.palette,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': t('trashTitle'),
      },
      h('button', {
        type: 'button',
        className: 'ct-trash-close',
        'aria-label': t('trashClose'),
        title: t('trashClose'),
        onClick: function () { trashSet({ open: false }) },
      }, '\u00d7'),
      h('div', { className: 'ct-trash-body' },
        h(TrashPage, {
          t: t,
          embedded: true,
          onClose: function () { trashSet({ open: false }) },
          onChanged: trashBump,
        }))))
    }

    function Page(props) {
      const t = props.t
      const [state, setState] = React.useState(null)
      const [message, setMessage] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [rules, setRules] = React.useState(null)
      const [rulesText, setRulesText] = React.useState('')
      const [rulesMessage, setRulesMessage] = React.useState('')
      const [rulesBusy, setRulesBusy] = React.useState(false)
      // One payload for the whole component panel: the four rows and the shared
      // download root they all install below.
      const [components, setComponents] = React.useState(null)
      const [componentsMessage, setComponentsMessage] = React.useState('')
      const [componentsBusy, setComponentsBusy] = React.useState(false)
      // Local models live on the same page but have their own status route.
      const [models, setModels] = React.useState(null)
      const [modelsMessage, setModelsMessage] = React.useState('')
      const [modelsBusy, setModelsBusy] = React.useState(false)
      const [pathDraft, setPathDraft] = React.useState(null)
      const [pathBusy, setPathBusy] = React.useState(false)
      // The gh device-code flow; the gh binary itself is a component row.
      const [login, setLogin] = React.useState(null)
      const [auth, setAuth] = React.useState(null)
      const [ghMessage, setGhMessage] = React.useState('')
      const [ghBusy, setGhBusy] = React.useState(false)
      const [network, setNetwork] = React.useState(null)
      // Workspace rules: a fenced supplement the panel prepends to each
      // registered workspace's `AGENTS.md`. The registry is the allow list, and
      // the block lives on the rules page next to the global editor.
      const [workspaceRules, setWorkspaceRules] = React.useState(null)
      const [workspaceId, setWorkspaceId] = React.useState('')
      const [workspaceText, setWorkspaceText] = React.useState('')
      const [workspaceMessage, setWorkspaceMessage] = React.useState('')
      const [workspaceBusy, setWorkspaceBusy] = React.useState(false)
      // Memory: the store below one registered workspace (`<workspace>/memory`).
      // The page reads its health and triggers index / consolidation / reconcile.
      const [memory, setMemory] = React.useState(null)
      const [memoryWorkspace, setMemoryWorkspace] = React.useState('')
      const [memoryMessage, setMemoryMessage] = React.useState('')
      const [memoryBusy, setMemoryBusy] = React.useState(false)
      // Nightly dreaming: schedule draft plus the last bounded batch report.
      const [memoryDream, setMemoryDream] = React.useState(null)
      const [dreamEnabled, setDreamEnabled] = React.useState(false)
      const [dreamInterval, setDreamInterval] = React.useState('24')
      const [dreamMessage, setDreamMessage] = React.useState('')
      const [dreamBusy, setDreamBusy] = React.useState(false)
      // The proposal queue: accepting or rejecting one proposal at a time is
      // the only panel action that can tombstone an entry.
      const [proposalMessage, setProposalMessage] = React.useState('')
      const [proposalBusy, setProposalBusy] = React.useState(false)
      // Which page of the shell is open. Declared last so the hook order above
      // stays stable for the test harness.
      const [section, setSection] = React.useState('levels')
      const mounted = React.useRef(true)
      const buttons = React.useRef({})

      React.useEffect(function () {
        mounted.current = true
        load()
        loadRules()
        loadComponents()
        loadModels()
        loadLogin()
        loadAuth()
        loadNetwork()
        loadWorkspaceRules()
        loadMemory()
        loadDream()
        return function () {
          mounted.current = false
        }
      }, [])

      const dreamRunningPoll = Boolean(memoryDream && memoryDream.running === true)
      React.useEffect(function () {
        if (!dreamRunningPoll) return undefined
        const timer = window.setInterval(function () { loadDream(true) }, 1500)
        return function () { window.clearInterval(timer) }
      }, [dreamRunningPoll])

      const loggingIn = login ? login.active === true : false
      // The device flow runs in the background: the one-time code shows up a
      // moment after the click, and the outcome only later. Poll while a
      // session is live, otherwise the panel sits on "—" and looks dead
      // (2026-11-30: "点击「登录 GitHub」啥也弹出来"). One timer only.
      React.useEffect(function () {
        if (!loggingIn) return undefined
        const timer = window.setInterval(function () { loadLogin() }, 1500)
        return function () { window.clearInterval(timer) }
      }, [loggingIn])

      // Any managed install (or model download) in flight keeps the panel
      // refreshing; the payload itself reports progress, so no second timer per
      // row is needed.
      const anyRunning = (components && Array.isArray(components.components)
        ? components.components.some(function (row) { return row && row.running === true })
        : false) || Boolean(models && (models.running === true
          || (models.local && models.local.state === 'starting')))
      React.useEffect(function () {
        if (!anyRunning) return undefined
        const timer = window.setInterval(function () {
          loadComponents({ quiet: true })
          loadModels({ quiet: true })
        }, 1200)
        return function () { window.clearInterval(timer) }
      }, [anyRunning])

      function load() {
        fetch(API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            rememberSettings(body)
            setState(body)
            setMessage('')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setMessage(t('loadFailed') + (error && error.message ? error.message : String(error)))
          })
      }

      function applyRules(body) {
        setRules(body || null)
        setRulesText(body && typeof body.text === 'string' ? body.text : '')
      }

      function loadRules() {
        fetch(RULES_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyRules(body)
            setRulesMessage('')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setRulesMessage(t('rulesLoadFailed') + (error && error.message ? error.message : String(error)))
          })
      }

      /**
       * Workspace rules: the payload carries every registered workspace with
       * its current text, so switching the selector never re-reads the disk and
       * only a save talks to the host.
       */
      function applyWorkspaceRules(body) {
        const list = body && Array.isArray(body.workspaces) ? body.workspaces : []
        // An empty registry is still a loaded registry: the page has to say
        // "no workspace yet" instead of going back to its loading state.
        setWorkspaceRules({ workspaces: list })
        if (list.length === 0) {
          setWorkspaceId('')
          setWorkspaceText('')
          return
        }
        const current = list.find(function (item) { return item.id === workspaceId }) || list[0]
        setWorkspaceId(current.id)
        setWorkspaceText(typeof current.text === 'string' ? current.text : '')
      }

      /**
       * Memory health for one registered workspace. The payload already carries
       * the whole store summary, so switching the selector is one read and the
       * actions just re-read the same route. The injected index needs no action
       * of its own: the host repairs it while serving this read.
       */
      function applyMemory(body) {
        setMemory(body || null)
        if (body && typeof body.workspace === 'string' && body.workspace) setMemoryWorkspace(body.workspace)
      }

      function loadMemory(id, options) {
        const quiet = options && options.quiet === true
        const workspace = typeof id === 'string' && id ? id : memoryWorkspace
        if (!quiet) setMemoryBusy(true)
        fetch(MEMORY_API + (workspace ? '?workspace=' + encodeURIComponent(workspace) : ''), { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyMemory(body)
            setMemoryMessage(body && body.error ? t('memoryFailed') + body.error : '')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setMemoryMessage(t('memoryLoadFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current && !quiet) setMemoryBusy(false)
          })
      }

      function pickMemoryWorkspace(id) {
        setMemoryWorkspace(id)
        setMemoryMessage('')
        loadMemory(id)
      }

      function memoryAction(action) {
        if (!memoryWorkspace) return
        setMemoryBusy(true)
        setMemoryMessage(t('memoryBusy'))
        fetch(MEMORY_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspaceId: memoryWorkspace, action: action }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyMemory(body)
            const result = body && body.result ? body.result : null
            const extra = result && typeof result.proposed === 'number'
              ? ' · ' + t('memoryDreamProposed') + ' ' + result.proposed
              : ''
            setMemoryMessage(t('memoryDone') + extra)
          })
          .catch(function (error) {
            if (!mounted.current) return
            setMemoryMessage(t('memoryFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setMemoryBusy(false)
          })
      }

      /**
       * Accept or reject one proposal. A conflict proposal is accepted with the
       * suggestion the queue stored (`suggestKeep`), which the row shows, so the
       * human sees which side survives before clicking.
       */
      function decideProposal(proposal, approve) {
        if (!proposal || !memoryWorkspace) return
        const payload = proposal.payload && typeof proposal.payload === 'object' ? proposal.payload : {}
        setProposalBusy(true)
        setProposalMessage(t('memoryBusy'))
        fetch(MEMORY_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            workspaceId: memoryWorkspace,
            action: 'decide',
            approve: approve ? [proposal.id] : [],
            reject: approve ? [] : [proposal.id],
            keep: approve && proposal.kind === 'conflict' && payload.suggestKeep ? payload.suggestKeep : '',
          }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyMemory(body)
            const result = body && body.result ? body.result : {}
            const skipped = result && Array.isArray(result.skipped) ? result.skipped.length : 0
            setProposalMessage((approve ? t('memoryProposalAccepted') : t('memoryProposalRejected'))
              + (skipped ? ' · ' + t('memoryProposalSkipped') + ' ' + skipped : ''))
          })
          .catch(function (error) {
            if (!mounted.current) return
            setProposalMessage(t('memoryFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setProposalBusy(false)
          })
      }

      // A pass runs in the background; the panel only learns it finished when
      // a poll sees running flip back to false. The mounted ref object carries
      // that last reading (another hook would shift the panel's hook order for
      // no gain), so the message line reports completion instead of leaving
      // whatever the click wrote there.
      function applyDream(body, syncDraft) {
        const dream = body && body.dream ? body.dream : null
        const runningNow = Boolean(dream && dream.running === true)
        if (mounted.dreamRunning === true && !runningNow && !(body && body.error)) {
          setDreamMessage(t('memoryDreamDone'))
          // The pass wrote proposals to disk; refresh the queue the panel shows.
          loadMemory()
        }
        mounted.dreamRunning = runningNow
        setMemoryDream(dream)
        if (dream && syncDraft !== false) {
          setDreamEnabled(dream.enabled === true)
          setDreamInterval(String(dream.intervalHours))
        }
        if (body && body.error) setDreamMessage(t('memoryDreamFailed') + body.error)
      }

      function loadDream(quiet) {
        fetch(DREAM_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyDream(body, quiet !== true)
            if (!quiet) setDreamMessage('')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setDreamMessage(t('memoryDreamFailed') + messageOf(error))
          })
      }

      function dreamRequest(payload, label, onOk) {
        setDreamBusy(true)
        setDreamMessage(t('memoryBusy'))
        fetch(DREAM_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyDream(body, payload.action === 'save')
            setDreamMessage(label)
            if (typeof onOk === 'function') onOk(body)
            if (payload.action === 'run') loadDream(true)
          })
          .catch(function (error) {
            if (!mounted.current) return
            setDreamMessage(t('memoryDreamFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setDreamBusy(false)
          })
      }

      function saveDream() {
        dreamRequest({ action: 'save', enabled: dreamEnabled, intervalHours: Number(dreamInterval) }, t('memoryDreamSaved'))
      }

      function runDreamNow() {
        // The 202 means "started", not "working": the status line already says
        // 运行中…, so the message must not keep a stale 处理中… after the POST
        // returns (the pass itself finishes later, in the background).
        dreamRequest({ action: 'run' }, '', function (body) {
          const running = Boolean(body && body.dream && body.dream.running === true)
          if (!running) setDreamMessage(t('memoryDreamDone'))
        })
      }

      function toggleDream() {
        setDreamEnabled(function (value) { return !value })
        setDreamMessage('')
      }
      function loadWorkspaceRules() {
        fetch(WORKSPACE_RULES_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyWorkspaceRules(body)
            setWorkspaceMessage('')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setWorkspaceMessage(t('workspaceRulesLoadFailed') + messageOf(error))
          })
      }

      function pickWorkspace(id) {
        setWorkspaceId(id)
        const list = workspaceRules && Array.isArray(workspaceRules.workspaces) ? workspaceRules.workspaces : []
        const row = list.find(function (item) { return item.id === id })
        setWorkspaceText(row && typeof row.text === 'string' ? row.text : '')
        setWorkspaceMessage('')
      }

      function saveWorkspaceRules() {
        if (!workspaceId) return
        setWorkspaceBusy(true)
        setWorkspaceMessage('')
        fetch(WORKSPACE_RULES_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspaceId: workspaceId, rules: workspaceText }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            const saved = body && body.workspace ? body.workspace : null
            const list = workspaceRules && Array.isArray(workspaceRules.workspaces) ? workspaceRules.workspaces : []
            if (saved) {
              setWorkspaceRules({
                ...(workspaceRules || {}),
                workspaces: list.map(function (item) { return item.id === saved.id ? saved : item }),
              })
              // The server normalizes the draft (BOM, line endings, trailing
              // blanks); align the editor with what was stored, or the dirty
              // check would keep the save button enabled forever.
              setWorkspaceText(typeof saved.text === 'string' ? saved.text : workspaceText)
            }
            setWorkspaceMessage(t('workspaceRulesSaved'))
          })
          .catch(function (error) {
            if (!mounted.current) return
            setWorkspaceMessage(t('workspaceRulesSaveFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setWorkspaceBusy(false)
          })
      }

      /** The device-code flow state; the gh binary lives in the component rows. */
      function applyLogin(body) {
        setLogin(body && body.login ? body.login : null)
      }

      function loadLogin() {
        return fetch(GH_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyLogin(body)
            if (body && body.login && body.login.state === 'success') {
              loadAuth()
              // A fresh credential changes what the picker can see: drop the
              // cached list so the next open asks gh again.
              repoCache.repos = null
              repoCache.at = 0
            }
          })
          .catch(function (error) {
            if (!mounted.current) return
            setGhMessage(t('ghLoadFailed') + messageOf(error))
          })
      }

      function loadAuth() {
        return fetch(GH_AUTH_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setAuth(body && body.auth ? body.auth : null)
          })
          .catch(function () {
            if (!mounted.current) return
            setAuth(null)
          })
      }

      function githubAction(payload) {
        return fetch(GH_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        }).then(readJson)
      }

      function loginGh() {
        if (ghBusy) return
        setGhBusy(true)
        setGhMessage('')
        githubAction({ action: 'login' })
          .then(function (body) {
            if (!mounted.current) return
            applyLogin(body)
          })
          .catch(function (error) {
            if (!mounted.current) return
            setGhMessage(t('ghActionFailed') + (error && error.message ? error.message : String(error)))
          })
          .then(function () {
            if (mounted.current) setGhBusy(false)
          })
      }

      function cancelLogin() {
        if (ghBusy) return
        setGhBusy(true)
        githubAction({ action: 'cancel' })
          .then(function (body) {
            if (!mounted.current) return
            applyLogin(body)
            setGhMessage('')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setGhMessage(t('ghActionFailed') + (error && error.message ? error.message : String(error)))
          })
          .then(function () {
            if (mounted.current) setGhBusy(false)
          })
      }

      function copyCode() {
        if (!login || !login.code) return
        try {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(login.code).then(
              function () { if (mounted.current) setGhMessage(t('ghCopied')) },
              function () { if (mounted.current) setGhMessage(t('ghCopyFailed')) },
            )
            return
          }
        } catch {
          // Fall through to the manual-copy hint.
        }
        setGhMessage(t('ghCopyFailed'))
      }

      function openDevice() {
        const url = login && login.url ? login.url : 'https://github.com/login/device'
        window.open(url, '_blank', 'noopener,noreferrer')
      }

      function loadNetwork() {
        return fetch(GH_NETWORK_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setNetwork(body && body.network ? body.network : null)
          })
          .catch(function () {
            if (!mounted.current) return
            setNetwork(null)
          })
      }

      /**
       * The four component rows plus the shared download root. `quiet` keeps the
       * current status line (a refetch after an action must not erase its own
       * "migrated" message).
       */
      function loadComponents(options) {
        const quiet = Boolean(options && options.quiet)
        return fetch(COMPONENTS_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setComponents(body)
            if (!quiet) setComponentsMessage('')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setComponentsMessage(t('componentsLoadFailed') + messageOf(error))
          })
      }

      /** Start one component's managed install; the poll shows its progress. */
      function downloadComponent(id) {
        if (componentsBusy) return
        setComponentsBusy(true)
        setComponentsMessage('')
        fetch(COMPONENTS_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: id, action: 'download' }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setComponents(body)
          })
          .catch(function (error) {
            if (!mounted.current) return
            setComponentsMessage(t('componentsActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setComponentsBusy(false)
          })
      }

      /** Open one component's managed folder; the host resolves and checks it. */
      function openComponentFolder(id) {
        setComponentsBusy(true)
        setComponentsMessage('')
        fetch(COMPONENTS_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: id, action: 'open' }),
        })
          .then(readJson)
          .then(function () {
            if (mounted.current) setComponentsMessage(t('openFolderDone'))
          })
          .catch(function (error) {
            if (!mounted.current) return
            setComponentsMessage(t('componentsActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setComponentsBusy(false)
          })
      }

      /** The local-model rows: pinned files already on disk and live progress. */
      function loadModels(options) {
        const quiet = Boolean(options && options.quiet)
        return fetch(MODELS_API, { credentials: 'same-origin' })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setModels(body)
            if (!quiet) setModelsMessage('')
          })
          .catch(function (error) {
            if (!mounted.current) return
            setModelsMessage(t('modelsLoadFailed') + messageOf(error))
          })
      }

      /** Start one model download; the running poll shows its progress. */
      function downloadModel(id) {
        if (modelsBusy) return
        setModelsBusy(true)
        setModelsMessage('')
        fetch(MODELS_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: id, action: 'download' }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setModels(body)
          })
          .catch(function (error) {
            if (!mounted.current) return
            setModelsMessage(t('modelsActionFailed') + messageOf(error))
            loadModels({ quiet: true })
          })
          .then(function () {
            if (mounted.current) setModelsBusy(false)
          })
      }

      /** Start or stop the managed llama-server behind the local provider, or
       * add/remove its route in DSH's own model plane. */
      function localAction(action, modelKey) {
        if (modelsBusy) return
        setModelsBusy(true)
        setModelsMessage('')
        fetch(MODELS_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: action, model: modelKey }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            const chat = body && body.chat ? body.chat : null
            setModels(body)
            if (action === 'local-chat') {
              setModelsMessage(chat
                ? (chat.ok
                    ? t('localModelChatDone') + String(chat.ms || 0) + 'ms'
                    : t('localModelChatFailed') + (chat.error || t('localModelChatEmpty')))
                : t('localModelChatEmpty'))
              return
            }
            setModelsMessage(action === 'local-start'
              ? t('localModelRunning')
              : action === 'local-register'
                ? t('localModelRegisteredDone')
                : action === 'local-unregister'
                  ? t('localModelUnregisteredDone')
                  : t('localModelStopped'))
          })
          .catch(function (error) {
            if (!mounted.current) return
            setModelsMessage((action === 'local-start'
              ? t('localModelStartFailed')
              : action === 'local-register'
                ? t('localModelRegisterFailed')
                : action === 'local-unregister'
                  ? t('localModelUnregisterFailed')
                  : t('localModelStopFailed')) + messageOf(error))
            loadModels({ quiet: true })
          })
          .then(function () {
            if (mounted.current) setModelsBusy(false)
          })
      }

      /** Open one model's folder; nothing exists until the download starts. */
      function openModelFolder(id) {
        setModelsBusy(true)
        setModelsMessage('')
        fetch(MODELS_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: id, action: 'open' }),
        })
          .then(readJson)
          .then(function () {
            if (mounted.current) setModelsMessage(t('openFolderDone'))
          })
          .catch(function (error) {
            if (!mounted.current) return
            setModelsMessage(t('modelsActionFailed') + messageOf(error))
          })
          .then(function () {
            if (mounted.current) setModelsBusy(false)
          })
      }

      /** Move every managed component to `target` and persist it. */
      function migratePath(target) {
        if (pathBusy) return
        setPathBusy(true)
        setComponentsMessage('')
        fetch(TOOLS_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'migrate', path: target }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            setPathDraft(null)
            setComponentsMessage(t('toolsPathSaved'))
            // Every binary location changed, so every row is stale.
            loadComponents({ quiet: true })
          })
          .catch(function (error) {
            if (!mounted.current) return
            setComponentsMessage(t('toolsPathFailed') + messageOf(error))
            loadComponents({ quiet: true })
          })
          .then(function () {
            if (mounted.current) setPathBusy(false)
          })
      }

      function select(id) {
        if (busy || !state || state.level === id) return
        setBusy(true)
        setMessage(t('applying'))
        fetch(API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ level: id }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            rememberSettings(body)
            setState(body)
            setMessage(t('applied') + ' ' + labelOf(t, id))
          })
          .catch(function (error) {
            if (!mounted.current) return
            setMessage(t('applyFailed') + (error && error.message ? error.message : String(error)))
          })
          .then(function () {
            if (mounted.current) setBusy(false)
          })
      }

      function saveRules() {
        if (rulesBusy || !rules || rulesText === rules.text) return
        setRulesBusy(true)
        setRulesMessage(t('rulesSaving'))
        fetch(RULES_API, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ rules: rulesText }),
        })
          .then(readJson)
          .then(function (body) {
            if (!mounted.current) return
            applyRules(body)
            setRulesMessage(t('rulesSaved'))
          })
          .catch(function (error) {
            if (!mounted.current) return
            setRulesMessage(t('rulesSaveFailed') + (error && error.message ? error.message : String(error)))
          })
          .then(function () {
            if (mounted.current) setRulesBusy(false)
          })
      }

      function onKeyDown(event) {
        if (!state) return
        const at = LEVELS.indexOf(state.level)
        let target = -1
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') target = (at + 1) % LEVELS.length
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') target = (at - 1 + LEVELS.length) % LEVELS.length
        else if (event.key === 'Home') target = 0
        else if (event.key === 'End') target = LEVELS.length - 1
        if (target < 0) return
        event.preventDefault()
        const id = LEVELS[target]
        select(id)
        const node = buttons.current[id]
        if (node && typeof node.focus === 'function') node.focus()
      }

      /**
       * The one download control shared by every component row: identical state
       * line and button label for identical states, so the four rows (and any
       * component added later) cannot drift into different-looking controls.
       */
      function downloadControl(model) {
        const loading = model.loading === true
        const unsupported = model.unsupported === true
        const running = model.running === true
        const system = model.system === true
        const installed = model.installed === true && !system
        const percent = model.percent == null ? '' : model.percent + '%'
        const stateText = loading
          ? t('loading')
          : unsupported ? t('downloadUnsupported')
            : running ? t('downloadRunning') + percent
              : system ? t('stateSystem')
                : installed ? t('downloadDone')
                  : model.failed === true ? t('stateFailed')
                    : model.partial === true ? t('statePartial')
                      : t('stateMissing')
        const label = loading
          ? t('loading')
          : unsupported ? t('downloadUnsupported')
            : running ? t('downloadRunning')
              : system ? t('downloadKeep')
                : installed ? t('downloadDone')
                  : model.failed === true ? t('downloadRetry')
                    : model.partial === true ? t('downloadContinue')
                      : t('downloadIdle')
        return {
          stateText,
          label,
          disabled: loading || unsupported || running || installed,
        }
      }
      const levels = state && Array.isArray(state.levels) && state.levels.length ? state.levels : LEVELS.map(function (id) {
        return { id: id }
      })
      const current = state ? state.level : ''
      const engineCount = state && typeof state.engines === 'number' ? state.engines : 0
      const last = state && state.lastCompact
      const lastText = last && last.at
        ? timeLabel(last.at) + (last.compacted === false ? ' (' + (last.note || last.error || 'skipped') + ')' : '')
        : t('never')
      const lastSummary = last && last.compacted !== false && typeof last.summary === 'string'
        ? last.summary.trim()
        : ''

      const panel = state
        ? h('section', { className: 'ct-panel', key: 'levels' },
          h('div', { className: 'ct-rules-head' },
            h('h3', null, t('levelsTitle'))),
          h('div', { className: 'ct-levels', role: 'radiogroup', 'aria-label': t('levelsAria') },
            levels.map(function (level) {
              const id = level.id
              const selected = id === current
              return h('button', {
                key: id,
                type: 'button',
                role: 'radio',
                'aria-checked': selected ? 'true' : 'false',
                tabIndex: selected ? 0 : -1,
                disabled: busy,
                ref: function (node) { buttons.current[id] = node },
                className: 'ct-level' + (selected ? ' ct-level-on' : ''),
                onClick: function () { select(id) },
                onKeyDown: onKeyDown,
              },
              h('strong', null, labelOf(t, id)),
              h('span', null, t('auto') + percent(level.thresholdRatio)),
              h('span', null, t('retain') + percent(level.retainRatio)))
            })),
          h('p', { className: 'ct-summary' }, t('currentLabel') + t('sep') + labelOf(t, current)),
          lastSummary
            ? h('details', { className: 'ct-compact-summary', key: 'last-compact-summary' },
              h('summary', null, t('lastCompactSummary')),
              h('p', { className: 'ct-note ct-compact-summary-text' }, lastSummary))
            : null,
          h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, message))
        : h('p', { className: 'ct-intro', key: 'levels', role: 'status' }, message || t('loading'))

      const dirty = rules ? rulesText !== rules.text : false
      const rulesCount = rules && typeof rules.chars === 'number' ? rules.chars : 0
      const rulesLimit = rules && typeof rules.maxChars === 'number' ? rules.maxChars : 0
      const rulesPanel = h('section', { className: 'ct-panel', key: 'rules' },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('rulesTitle'))),
        h('label', { className: 'ct-field' },
          h('span', null, t('rulesLabel')),
          h('textarea', {
            className: 'ct-textarea',
            rows: 8,
            spellCheck: false,
            value: rulesText,
            placeholder: t('rulesPlaceholder'),
            disabled: rulesBusy || !rules,
            onChange: function (event) { setRulesText(event.target.value) },
          })),
        h('p', { className: 'ct-note' }, rules
          ? t('rulesChars') + ' ' + rulesCount + ' / ' + rulesLimit
          : (rulesMessage ? '' : t('rulesLoading'))),
        actionRow([
          actionButton('rulesSave', rulesBusy ? t('rulesSaving') : t('rulesSave'), {
            disabled: rulesBusy || !rules || !dirty,
            onClick: saveRules,
            primary: true,
          }),
        ]),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, rulesMessage),
        rules && rules.path
          ? h('p', { className: 'ct-note' }, t('rulesPathLabel') + t('sep') + rules.path + (rules.exists === false ? ' — ' + t('rulesMissing') : ''))
          : null)

      /**
       * The binaries of a multi-binary component: one line per found binary.
       * Nothing is listed when none is found — the title already names the pair
       * and the state line already says 未安装, so a "未找到" line would only
       * repeat it. A single missing binary gets one line naming just that one.
       * The path is deliberately absent (3.13.1): the row has one 打开文件目录
       * button instead of printing where every binary lives.
       */
      function componentToolLines(row) {
        if (!row || !row.tools) return null
        const found = row.tools.filter(function (tool) { return Boolean(tool.path) })
        if (found.length === 0) return null
        const missing = row.tools.filter(function (tool) { return !tool.path })
        const lines = found.map(function (tool) {
          return h('div', { className: 'ct-tool', key: tool.name },
            h('span', { className: 'ct-tool-name' }, tool.name),
            h('span', { className: 'ct-note' }, (tool.managed ? t('toolsManaged') : t('toolsSystem')) + (tool.version ? ' v' + tool.version : '')))
        })
        if (missing.length > 0) {
          lines.push(h('div', { className: 'ct-tool', key: 'missing' },
            h('span', { className: 'ct-tool-name' }, missing.map(function (tool) { return tool.name }).join(' / ')),
            h('span', { className: 'ct-note' }, t('toolsNotFound'))))
        }
        return h('div', { className: 'ct-tools-list' }, lines)
      }

      // ---- component panel: four rows plus the download root they share ----
      const rootInfo = components && components.root ? components.root : null
      const rootPath = rootInfo && rootInfo.path ? String(rootInfo.path) : ''
      const rootDefault = rootInfo && rootInfo.defaultPath ? String(rootInfo.defaultPath) : ''
      const rootRunning = Boolean(rootInfo && rootInfo.running && ['gh', 'git', 'ffmpeg', 'python', 'comfyui', 'comfy-mcp', 'models'].some(function (id) {
        return rootInfo.running[id] === true
      }))
      const rowsById = {}
      if (components && Array.isArray(components.components)) {
        components.components.forEach(function (row) {
          if (row && row.id) rowsById[row.id] = row
        })
      }
      // Components and local models render as one list: the page owns the only
      // card, and every managed item is a flat row whose trailing edge carries
      // the two buttons. A component whose payload has not arrived still renders
      // its buttons, disabled, instead of vanishing from the panel.
      const componentNodes = COMPONENT_ROWS.map(function (def) {
        const row = rowsById[def.id] || null
        const control = downloadControl({
          loading: !row,
          unsupported: Boolean(row && row.supported === false),
          running: Boolean(row && row.state === 'downloading'),
          installed: Boolean(row && row.state === 'installed'),
          partial: Boolean(row && row.state === 'partial'),
          failed: Boolean(row && row.state === 'error'),
          system: Boolean(row && row.state === 'system'),
          percent: row ? row.percent : null,
        })
        // A numeric pin reads as a version (`v2.76.2`); a source tree pinned to
        // a commit reads as what it is (`commit 6c43880`).
        const pinned = row && row.version ? (/^\d/.test(row.version) ? 'v' : '') + row.version : ''
        const used = row && row.toolVersion ? ' (' + row.toolVersion + ')' : ''
        // A row that covers several binaries says so in its title, so "ffprobe
        // is part of this row" stays visible even when there is nothing to list.
        const title = row && row.tools
          ? row.tools.map(function (tool) { return tool.name }).join(' / ')
          : (row && row.name ? row.name : def.name)
        const bar = Boolean(row) && row.percent != null
          && (row.state === 'downloading' || row.state === 'partial' || row.state === 'error')
        return h('div', { className: 'ct-item', key: def.id, 'data-component': def.id },
          h('div', { className: 'ct-item-main' },
            h('strong', { className: 'ct-item-name' }, title),
            pinned ? h('span', { className: 'ct-item-pin' }, pinned) : null,
            h('span', { className: 'ct-item-state' }, control.stateText + used)),
          actionRow([
            actionButton('download:' + def.id, control.label, {
              disabled: componentsBusy || control.disabled,
              onClick: function () { downloadComponent(def.id) },
              primary: true,
            }),
            actionButton('probe:' + def.id, t('probe'), { onClick: function () { loadComponents(); loadAuth() } }),
            actionButton('open:' + def.id, t('openFolder'), {
              disabled: componentsBusy || !row || !row.folder,
              title: row && row.folder ? '' : t('openFolderNone'),
              onClick: function () { openComponentFolder(def.id) },
            }),
          ]),
          componentToolLines(row),
          row && row.error ? h('p', { className: 'ct-status', role: 'alert' }, row.error) : null,
          bar ? h('div', { className: 'ct-progress' }, h('span', { style: { width: (row.percent || 0) + '%' } })) : null)
      })

      // The shared download root sits in the same panel: it is what a component
      // installs below, so moving it is a component action. Both buttons stay
      // rendered and go disabled while a download runs or the draft is unchanged.
      const pathValue = pathDraft === null ? rootPath : pathDraft
      const pathClean = String(pathValue == null ? '' : pathValue).trim()
      const pathInvalid = pathClean.length > 0 && !looksAbsolute(pathClean)
      const pathChanged = rootPath !== '' && !samePathDraft(pathClean, rootPath)
      const pathDisabled = pathBusy || rootRunning || !rootPath || !pathClean || pathInvalid || !pathChanged
      const pathTitle = rootRunning ? t('toolsPathRunning') : pathInvalid ? t('toolsPathInvalid') : ''
      const pathBlock = h('div', { className: 'ct-rules-head' },
        h('label', { className: 'ct-field' },
          h('span', null, t('toolsPathLabel')),
          h('div', { className: 'ct-row' },
            h('input', {
              className: 'ct-input',
              type: 'text',
              spellCheck: false,
              value: pathValue,
              placeholder: rootDefault,
              disabled: pathBusy,
              onChange: function (event) { setPathDraft(event.target.value) },
            }))),
        h('p', { className: 'ct-note' }, rootPath
          ? t('toolsPathCurrent') + t('sep') + rootPath
          : (componentsMessage ? '' : t('loading'))),
        rootRunning ? h('p', { className: 'ct-note' }, t('toolsPathRunning')) : null,
        actionRow([
          actionButton('toolsPathMigrate', pathBusy ? t('rulesSaving') : t('toolsPathSave'), {
            disabled: pathDisabled,
            title: pathTitle,
            onClick: function () { migratePath(pathClean) },
            primary: true,
          }),
          actionButton('toolsPathReset', t('toolsPathReset'), {
            disabled: pathBusy || rootRunning || !rootDefault || samePathDraft(rootPath, rootDefault),
            title: rootRunning ? t('toolsPathRunning') : '',
            onClick: function () { migratePath(rootDefault) },
          }),
        ]))

      // ---- local models: pinned files below <root>/models ----
      // Models are not PATH entries, so they have their own rows and their own
      // status route; the bytes come from the pinned sizes, not from a guess.
      const modelRows = models && Array.isArray(models.models) ? models.models : []
      const modelNodes = MODEL_ROWS.map(function (def) {
        const row = modelRows.filter(function (item) { return item && item.id === def.id })[0] || null
        const control = downloadControl({
          loading: !row,
          unsupported: false,
          running: Boolean(row && row.running === true),
          installed: Boolean(row && row.installed === true),
          partial: Boolean(row && row.state === 'partial'),
          failed: Boolean(row && row.error),
          system: false,
          percent: row ? row.percent : null,
        })
        const total = row && Number(row.total) > 0 ? bytesLabel(row.total) : ''
        const detail = row && row.detail ? ' · ' + row.detail : ''
        const progress = Boolean(row) && (row.running === true || row.state === 'partial' || Boolean(row.error))
        return h('div', { className: 'ct-item ct-model', key: def.id, 'data-model': def.id },
          h('div', { className: 'ct-item-main' },
            h('strong', { className: 'ct-item-name' }, row && row.name ? row.name : def.name),
            total ? h('span', { className: 'ct-item-pin' }, total) : null,
            h('span', { className: 'ct-item-state' }, control.stateText + detail)),
          actionRow([
            actionButton('model:' + def.id, control.label, {
              disabled: modelsBusy || control.disabled,
              onClick: function () { downloadModel(def.id) },
              primary: true,
            }),
            actionButton('modelProbe:' + def.id, t('probe'), {
              onClick: function () { loadModels() },
            }),
            actionButton('modelOpen:' + def.id, t('openFolder'), {
              disabled: modelsBusy || !row || !row.folder,
              title: row && row.folder ? '' : t('openFolderNone'),
              onClick: function () { openModelFolder(def.id) },
            }),
          ]),
          row && row.running && row.file
            ? h('p', { className: 'ct-note' }, t('modelsFetching') + t('sep') + row.file + (Number(row.speed) > 0 ? ' · ' + bytesLabel(row.speed) + '/s' : ''))
            : null,
          row && row.error ? h('p', { className: 'ct-status', role: 'alert' }, row.error) : null,
          progress ? h('div', { className: 'ct-progress' }, h('span', { style: { width: (row.percent || 0) + '%' } })) : null)
      })

      // ---- local llama.cpp runtime ------------------------------------------
      // The provider route is written into DSH's own pi-ai entry through the
      // settings service; this block starts the process that route points at.
      // Status always renders (loading or missing binary included) so the
      // buttons never appear and disappear.
      const localModels = models && models.local && Array.isArray(models.local.models) ? models.local.models : []
      const localBlockFor = function (local) {
      const localKey = local && local.key ? local.key : 'local'
      const localRunning = Boolean(local && (local.state === 'running' || local.state === 'starting'))
      const localRegistered = Boolean(local && local.registered)
      const localStateText = !local
        ? t('loading')
        : local.state === 'running'
          ? t('localModelRunning')
          : local.state === 'starting'
            ? t('localModelStarting')
            : local.state === 'error' ? t('localModelFailed') : t('localModelStopped')
      const localReason = !local
        ? ''
        : !local.binary
          ? t('localModelNoBinary')
          : !local.modelReady
            ? t('localModelMissing')
            : local.error || ''
      const localLog = local && local.state === 'error' && local.log ? local.log.split('\n').slice(-6).join('\n') : ''
      const localStartTitle = !local
        ? t('loading')
        : !local.binary
          ? t('localModelNoBinary')
          : !local.modelReady ? t('localModelMissing') : localRunning ? localStateText : ''
      const localStopTitle = !local ? t('loading') : localRunning ? '' : t('localModelStopped')
      const localRoutes = local && Array.isArray(local.models) && local.models.length > 0
        ? ' · ' + local.models.join(', ')
        : ''
      const localRegisterTitle = !local
        ? t('loading')
        : local.registered
          ? t('localModelRegistered')
          : local.supported === false ? t('localModelNoSettings') : ''
      const localUnregisterTitle = !local ? t('loading') : local.registered ? '' : t('localModelUnregistered')
      const localChat = local && local.chat ? local.chat : null
      const localBlock = h('div', { className: 'ct-section', 'data-local-model': localKey, key: 'local-model:' + localKey },
        h('p', { className: 'ct-note' }, local && local.name ? local.name : localKey),
        h('p', { className: 'ct-note' }, localStateText
          + (local && local.endpoint ? ' · ' + t('localModelEndpoint') + t('sep') + local.endpoint : '')
          + (local && local.contextWindow ? ' · ' + t('localModelContext') + t('sep') + String(local.contextWindow) : '')),
        local && local.provider
          ? h('p', { className: 'ct-note' }, t('localModelProvider') + t('sep') + local.provider + ' · ' + local.modelId)
          : null,
        h('p', { className: 'ct-note', 'data-local-registration': true },
          (localRegistered ? t('localModelRegistered') : t('localModelUnregistered'))
          + (local && local.settingsNs ? ' · ' + local.settingsNs : '')
          + localRoutes),
        localReason ? h('p', { className: 'ct-note ct-note--error', role: 'alert' }, localReason) : null,
        local && local.registrationError
          ? h('p', { className: 'ct-note ct-note--error', role: 'alert' }, local.registrationError)
          : null,
        localChat && localChat.text ? h('p', { className: 'ct-note', 'data-local-chat': true }, localChat.text.slice(0, 400)) : null,
        localChat && !localChat.ok
          ? h('p', { className: 'ct-note ct-note--error', role: 'alert', 'data-local-chat-error': true }, localChat.error || t('localModelChatEmpty'))
          : null,
        localLog ? h('p', { className: 'ct-note' }, localLog) : null,
        actionRow([
          actionButton('localStart:' + localKey, local && local.state === 'starting' ? t('localModelStarting') : t('localModelStart'), {
            disabled: modelsBusy || !local || localRunning || !local.binary || !local.modelReady,
            title: localStartTitle,
            onClick: function () { localAction('local-start', localKey) },
            primary: Boolean(local && !localRunning),
          }),
          actionButton('localStop:' + localKey, t('localModelStop'), {
            disabled: modelsBusy || !local || !localRunning,
            title: localStopTitle,
            onClick: function () { localAction('local-stop', localKey) },
          }),
          actionButton('localProbe:' + localKey, t('probe'), {
            disabled: modelsBusy,
            onClick: function () { loadModels() },
          }),
          actionButton('localChat:' + localKey, t('localModelChat'), {
            disabled: modelsBusy || !local || !localRegistered,
            title: !local ? t('loading') : localRegistered ? '' : t('localModelUnregistered'),
            onClick: function () { localAction('local-chat', localKey) },
          }),
          actionButton('localRegister:' + localKey, t('localModelRegister'), {
            disabled: modelsBusy || !local || localRegistered || local.supported === false,
            title: localRegisterTitle,
            onClick: function () { localAction('local-register', localKey) },
          }),
          actionButton('localUnregister:' + localKey, t('localModelUnregister'), {
            disabled: modelsBusy || !local || !localRegistered,
            title: localUnregisterTitle,
            onClick: function () { localAction('local-unregister', localKey) },
          }),
        ]))
      return localBlock
      }
      const localBlocks = localModels.map(localBlockFor)

      const componentsPanel = h('section', { className: 'ct-panel', key: 'components' },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('componentsTitle'))),
        h('h4', { className: 'ct-list-head' }, t('componentsListLabel')),
        h('div', { className: 'ct-list', 'data-components': true, key: 'component-list' }, componentNodes),
        h('h4', { className: 'ct-list-head' }, t('modelsLabel')),
        h('div', { className: 'ct-list', 'data-models': true, key: 'model-list' }, modelNodes),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, modelsMessage),
        h('h4', { className: 'ct-list-head' }, t('localModelTitle')),
        ...localBlocks,
        h('div', { className: 'ct-section' }, pathBlock),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, componentsMessage))

      const authText = auth === null
        ? t('ghAuthUnknown')
        : !auth.available
          ? t('ghAuthUnavailable')
          : auth.authenticated
            ? t('ghLoggedIn') + (auth.account || 'GitHub')
            : t('ghNotLoggedIn')
      // The token's scopes are read from `gh auth status`; the token itself never
      // leaves gh. A signed-in account without `repo` can list but not push.
      const scopeList = auth && Array.isArray(auth.scopes)
        ? auth.scopes.filter(function (scope) { return typeof scope === 'string' && scope })
        : []
      const scopeText = auth && auth.available && auth.authenticated
        ? t('ghScopesLabel') + t('sep') + (scopeList.length > 0 ? scopeList.join(' · ') : t('ghScopesNone'))
        : ''
      // The sign-in block is always rendered: a button that only exists while a
      // condition holds makes the panel jump. Unusable actions go disabled with
      // the reason in `title` instead.
      const loginActive = Boolean(login && login.active)
      const loginCode = login && login.code ? login.code : ''
      const loginLead = !login
        ? ''
        : loginActive
          ? (loginCode ? t('ghLoginWaiting') : (login.note || t('ghLoginStarting')))
          : login.state === 'success' ? t('ghLoginDone') : login.state === 'error' ? t('ghLoginFailed') : ''
      const loginInactiveTitle = loginActive ? '' : t('ghLoginInactive')
      const ghLoginBlock = h('div', { className: 'ct-rules-head' },
        h('p', { className: 'ct-note' }, loginLead),
        h('div', { className: 'ct-row' }, h('code', { className: 'ct-code' }, loginCode || '—')),
        actionRow([
          actionButton('ghCopy', t('ghCopy'), {
            disabled: ghBusy || !loginCode,
            title: loginCode ? '' : t('ghLoginInactive'),
            onClick: copyCode,
          }),
          actionButton('ghOpenDevice', t('ghOpenDevice'), {
            disabled: ghBusy || !loginActive,
            title: loginInactiveTitle,
            onClick: openDevice,
            primary: true,
          }),
          actionButton('ghCancel', t('ghCancel'), {
            disabled: ghBusy || !loginActive,
            title: loginInactiveTitle,
            onClick: cancelLogin,
          }),
        ]),
        login && login.error ? h('p', { className: 'ct-status', role: 'alert' }, login.error) : null)
      const networkText = !network
        ? ''
        : network.verdict === 'direct' ? t('ghNetworkDirect')
          : network.verdict === 'proxy' ? t('ghNetworkProxy') + (network.proxy ? ' ' + network.proxy.url : '')
            : network.verdict === 'proxy-dead' ? t('ghNetworkProxyDead') + (network.proxy ? ' ' + network.proxy.url : '')
              : network.verdict === 'blocked' ? t('ghNetworkBlocked')
                : t('ghNetworkUnknown')
      const dnsNote = network && network.dns && Array.isArray(network.dns.resolved) && network.dns.resolved.length > 0 && network.dns.knownGithub === false
        ? t('ghDnsOff')
        : ''
      const networkBlock = h('div', { className: 'ct-rules-head' },
        networkText
          ? h('p', { className: 'ct-note' }, t('ghNetworkLabel') + t('sep') + networkText + (dnsNote ? ' · ' + dnsNote : ''))
          : null,
        actionRow([
          actionButton('ghNetwork', t('ghNetwork'), { onClick: function () { loadNetwork() } }),
        ]))

      // The signed-in account, the device flow and the network probe. The `gh`
      // binary itself is one row in the component panel above.
      const ghAuthPanel = h('section', { className: 'ct-panel', key: 'github' },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('ghAuthTitle'))),
        h('p', { className: 'ct-note' }, authText),
        // gh 2.104 answers a dead token with `{"state":"error","login":…}` and
        // exit code 0, so the reason has to be printed instead of a cheerful
        // "已登录" over an empty repository list (2026-11-30).
        auth && auth.available && auth.authenticated === false && auth.error
          ? h('p', { className: 'ct-note ct-note--error', role: 'alert' }, auth.error)
          : null,
        scopeText ? h('p', { className: 'ct-note ct-scopes' }, scopeText) : null,
        actionRow([
          actionButton('ghLogin', auth && auth.authenticated ? t('ghRelogin') : t('ghLogin'), {
            disabled: ghBusy || loggingIn || !auth || !auth.available,
            title: ghBusy || loggingIn ? '' : (!auth ? t('loading') : (auth.available ? '' : t('ghLoginInactive'))),
            onClick: loginGh,
            primary: true,
          }),
        ]),
        auth && auth.missingRepoScope
          ? h('p', { className: 'ct-status', role: 'alert' }, t('ghScopeMissing'))
          : null,
        ghLoginBlock,
        networkBlock,
        ghMessage ? h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, ghMessage) : null)

      // Workspace rules: the registry names the only workspaces this block may
      // touch. The card sits on the rules page below the global editor; an empty
      // registry says so instead of leaving the reader without an editor.
      const workspaceList = workspaceRules && Array.isArray(workspaceRules.workspaces)
        ? workspaceRules.workspaces
        : []
      const workspaceLoaded = workspaceRules !== null
      const workspaceEmpty = workspaceLoaded && workspaceList.length === 0
      const workspaceNote = !workspaceLoaded
        ? t('loading')
        : workspaceEmpty ? t('workspaceNone') : ''
      const workspaceRow = workspaceList.find(function (item) { return item.id === workspaceId }) || null
      const workspaceDirty = Boolean(workspaceRow)
        && (typeof workspaceRow.text === 'string' ? workspaceRow.text : '') !== workspaceText
      const workspacePanel = h('section', { className: 'ct-panel', key: 'workspace' },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('workspaceRulesTitle')),
          workspaceNote ? h('p', { className: 'ct-note', role: 'status' }, workspaceNote) : null),
        // Nothing to pick or type until the registry names a workspace.
        workspaceList.length === 0
          ? null
          : [
            h('div', { className: 'ct-field', key: 'picker' },
              h('span', null, t('workspaceSelectLabel')),
              h(Select, {
                t: t,
                palette: APPEARANCE.palette,
                items: workspaceList.map(function (item) {
                  return { value: item.id, label: item.title }
                }),
                value: workspaceId,
                disabled: workspaceBusy,
                onChange: pickWorkspace,
              })),
            h('label', { className: 'ct-field', key: 'text' },
              h('span', null, t('workspaceRulesLabel') + ' · ' + workspaceText.length + ' ' + t('rulesChars')),
              h('textarea', {
                className: 'ct-textarea',
                rows: 8,
                spellCheck: false,
                value: workspaceText,
                placeholder: t('workspaceRulesPlaceholder'),
                disabled: workspaceBusy,
                onChange: function (event) { setWorkspaceText(event.target.value) },
              })),
          ],
        workspaceRow
          ? h('p', { className: 'ct-note' }, t('rulesPathLabel') + t('sep') + workspaceRow.file
            + (workspaceRow.exists === false ? ' — ' + t('workspaceRulesMissing') : ''))
          : null,
        actionRow([
          actionButton('workspaceRulesSave', workspaceBusy ? t('rulesSaving') : t('rulesSave'), {
            disabled: workspaceBusy || !workspaceRow || !workspaceDirty,
            title: workspaceRow ? '' : (workspaceEmpty ? t('workspaceNone') : workspaceLoaded ? '' : t('loading')),
            onClick: saveWorkspaceRules,
            primary: true,
          }),
        ]),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, workspaceMessage))

      // Memory: one registered workspace at a time. The card reports the store
      // health (entries, injected index budget, promises, drift, quarantine) and
      // owns the three maintenance actions; entries themselves are written by
      // the memory_write / memory_dream tools, never from the panel.
      const memoryLoaded = memory !== null
      const memoryList = memory && Array.isArray(memory.workspaces) ? memory.workspaces : []
      const memoryEmpty = memoryLoaded && memoryList.length === 0
      const memoryReady = Boolean(memory && memory.memory)
      const memoryStore = memoryReady ? memory.memory : null
      const memoryNote = !memoryLoaded
        ? t('loading')
        : memoryEmpty ? t('memoryNone') : ''
      const memoryText = memoryStore
        ? t('memoryDir') + t('sep') + memoryStore.dir
        : ''
      const memoryCounts = memoryStore
        ? t('memoryEntries') + t('sep') + memoryStore.entries
          + ' · ' + t('memoryPromises') + ' ' + t('memoryPromiseOpen') + ' ' + memoryStore.promises.open.length
          + ' / ' + t('memoryPromiseOverdue') + ' ' + memoryStore.promises.overdue.length
          + ' / ' + t('memoryPromiseDone') + ' ' + memoryStore.promises.done
          + ' / ' + t('memoryPromiseDropped') + ' ' + memoryStore.promises.dropped
        : ''
      const memoryIndexText = memoryStore
        ? t('memoryIndex') + t('sep')
          + (memoryStore.index.exists
            ? memoryStore.index.lines + ' / ' + memoryStore.index.maxLines + ' · ' + memoryStore.index.bytes + ' / ' + memoryStore.index.maxBytes
            : '—')
          + (memoryStore.index.over ? ' · ' + t('memoryOver') : '')
          + (memoryStore.index.foreign ? ' · ' + t('memoryForeign') : '')
        : ''
      const memoryDriftText = memoryStore
        ? t('memoryDrift') + t('sep')
          + t('memoryEvidenceMissing') + ' ' + memoryStore.drift.missingEvidence.length
          + ' · ' + t('memoryExpired') + ' ' + memoryStore.drift.expired.length
          + ' · ' + t('memoryDuplicates') + ' ' + memoryStore.duplicates.length
          + ' · ' + t('memoryConflicts') + ' ' + memoryStore.conflicts.length
          + ' · ' + t('memoryQuarantine') + ' ' + memoryStore.quarantine
        : ''
      const memoryRows = memoryStore && Array.isArray(memoryStore.recent) ? memoryStore.recent : []
      const memoryRowNodes = memoryRows.length
        ? memoryRows.map(function (row) {
          return h('div', { className: 'ct-item', key: row.id },
            h('div', { className: 'ct-item-main' },
              h('strong', { className: 'ct-item-name' }, row.claim),
              h('span', { className: 'ct-item-pin' }, row.kind),
              h('span', { className: 'ct-item-state' }, row.id)),
            h('div', { className: 'ct-item-path' }, row.at ? timeLabel(row.at) : ''))
        })
        : [h('p', { className: 'ct-note', key: 'memory-empty' }, memoryStore ? t('memoryNoEntries') : '')]
      const dreamInfo = memoryDream && typeof memoryDream === 'object' ? memoryDream : null
      const dreamLimits = dreamInfo && dreamInfo.limits ? dreamInfo.limits : { minIntervalHours: 1, maxIntervalHours: 168 }
      const dreamOn = dreamInfo ? dreamInfo.enabled === true : dreamEnabled
      const dreamRunning = dreamInfo ? dreamInfo.running === true : false
      // A pass always runs to completion: the panel offers no cancel, so the
      // running flag only disables the controls that would start another one.
      const dreamDirty = Boolean(dreamInfo) && (
        (dreamInfo.enabled === true) !== dreamEnabled
        || String(dreamInfo.intervalHours) !== String(dreamInterval)
      )
      const dreamNote = !dreamInfo
        ? t('loading')
        : (dreamOn ? t('memoryDreamEnabled') : t('memoryDreamDisabled'))
          + t('sep') + t('memoryDreamInterval') + t('sep') + dreamInfo.intervalHours + 'h'
      const dreamSchedule = dreamInfo
        ? t('memoryDreamLast') + t('sep') + (dreamInfo.lastRunAt ? timeLabel(dreamInfo.lastRunAt) : t('memoryDreamNever'))
          + ' · ' + t('memoryDreamCompute') + t('sep') + (dreamInfo.nextAt ? timeLabel(dreamInfo.nextAt) : '—')
          + (dreamRunning ? ' · ' + t('memoryDreamRunning') : '')
        : ''
      const dreamTotals = dreamInfo && dreamInfo.lastReport && dreamInfo.lastReport.totals
        ? t('memoryDreamRoots') + t('sep') + (dreamInfo.lastReport.totals.roots || 0)
          + ' · ' + t('memoryDreamProposed') + ' ' + (dreamInfo.lastReport.totals.proposed || 0)
          + ' · ' + t('memoryDreamOpen') + ' ' + (dreamInfo.lastReport.totals.open || 0)
          + (dreamInfo.lastReport.totals.applied ? ' · ' + t('memoryDreamApplied') + ' ' + dreamInfo.lastReport.totals.applied : '')
          + (dreamInfo.lastReport.totals.aiRoots ? ' · ' + t('memoryDreamAi') + ' ' + dreamInfo.lastReport.totals.aiRoots : '')
          + (dreamInfo.lastReport.totals.fallbackRoots ? ' · ' + t('memoryDreamFallback') + ' ' + dreamInfo.lastReport.totals.fallbackRoots : '')
        : ''
      const dreamSection = h('div', { className: 'ct-section', 'data-dream': true, key: 'dream' },
        h('h4', { className: 'ct-list-head' }, t('memoryDreamTitle')),
        h('p', { className: 'ct-note', role: 'status' }, dreamNote),
        dreamSchedule ? h('p', { className: 'ct-note' }, dreamSchedule) : null,
        dreamTotals ? h('p', { className: 'ct-note' }, dreamTotals) : null,
        h('label', { className: 'ct-field' },
          h('span', null, t('memoryDreamInterval')),
          h('input', {
            className: 'ct-input',
            type: 'number',
            min: String(dreamLimits.minIntervalHours),
            max: String(dreamLimits.maxIntervalHours),
            value: dreamInterval,
            disabled: dreamBusy || dreamRunning,
            onChange: function (event) { setDreamInterval(event.target.value) },
          })),
        actionRow([
          actionButton('memoryDreamToggle', dreamEnabled ? t('memoryDreamDisable') : t('memoryDreamEnable'), {
            disabled: dreamBusy,
            onClick: toggleDream,
          }),
          actionButton('memoryDreamSave', t('memoryDreamSave'), {
            disabled: dreamBusy || !dreamDirty,
            title: dreamDirty ? '' : t('memoryDreamClean'),
            onClick: saveDream,
          }),
          actionButton('memoryDreamRun', t('memoryDreamRun'), {
            disabled: dreamBusy || dreamRunning || memoryEmpty,
            title: memoryEmpty ? t('memoryNone') : '',
            onClick: runDreamNow,
            primary: true,
          }),
        ]),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, dreamMessage))
      // Memory proposals: the queue dreaming leaves behind. Every row is one
      // explicit decision; accepting is the only way an entry is tombstoned from
      // the panel, and a conflict row names the side that will survive.
      const proposalStore = memoryStore && memoryStore.proposals ? memoryStore.proposals : null
      const openProposals = proposalStore && Array.isArray(proposalStore.list) ? proposalStore.list : []
      const proposalCountText = proposalStore
        ? t('memoryProposals') + t('sep') + (proposalStore.open || 0)
          + ' · ' + t('memoryProposalCounts') + t('sep') + (proposalStore.accepted || 0) + ' / ' + (proposalStore.rejected || 0)
        : ''
      const proposalKindLabel = function (kind) {
        if (kind === 'merge') return t('memoryProposalMerge')
        if (kind === 'retire') return t('memoryProposalRetire')
        return t('memoryProposalConflict')
      }
      const proposalDetail = function (proposal) {
        const payload = proposal.payload && typeof proposal.payload === 'object' ? proposal.payload : {}
        if (proposal.kind === 'merge') {
          const score = payload.similarity && payload.similarity.score !== undefined ? payload.similarity.score : '—'
          return t('memoryProposalKeep') + t('sep') + (payload.keep || '—')
            + ' · ' + t('memoryProposalDrop') + t('sep') + ((payload.drop || []).join(', ') || '—')
            + ' · ' + t('memoryProposalSimilarity') + t('sep') + score
        }
        if (proposal.kind === 'retire') {
          return t('memoryProposalImportance') + t('sep') + (payload.importance === undefined ? '—' : payload.importance)
            + ' · ' + (payload.ageDays === undefined ? '—' : payload.ageDays) + ' ' + t('memoryProposalDays')
            + (payload.reason ? ' · ' + payload.reason : '')
        }
        const pair = Array.isArray(payload.claims) ? payload.claims.map(function (row) { return row.id }) : []
        return t('memoryProposalKeep') + t('sep') + (payload.suggestKeep || '—')
          + ' · ' + pair.join(' ⟷ ')
      }
      const proposalRowNodes = openProposals.length
        ? openProposals.map(function (proposal) {
          const payload = proposal.payload && typeof proposal.payload === 'object' ? proposal.payload : {}
          const claims = Array.isArray(payload.claims) ? payload.claims : []
          return h('div', { className: 'ct-item', key: proposal.id, 'data-proposal': proposal.id },
            h('div', { className: 'ct-item-main' },
              h('strong', { className: 'ct-item-name' }, claims.map(function (row) { return row.claim }).join(' ⟷ ')),
              h('span', { className: 'ct-item-pin' }, proposalKindLabel(proposal.kind)),
              h('span', { className: 'ct-item-state' }, proposal.id)),
            h('div', { className: 'ct-item-path' }, proposalDetail(proposal)),
            actionRow([
              actionButton('memoryProposalAccept:' + proposal.id, t('memoryProposalAccept'), {
                disabled: proposalBusy || memoryBusy,
                onClick: function () { decideProposal(proposal, true) },
                primary: true,
              }),
              actionButton('memoryProposalReject:' + proposal.id, t('memoryProposalReject'), {
                disabled: proposalBusy || memoryBusy,
                onClick: function () { decideProposal(proposal, false) },
              }),
            ]))
        })
        : [h('p', { className: 'ct-note', key: 'proposal-empty' }, proposalStore ? t('memoryProposalEmpty') : '')]
      const proposalSection = h('div', { className: 'ct-section', 'data-proposals': true, key: 'proposals' },
        h('h4', { className: 'ct-list-head' }, t('memoryProposalsTitle')),
        proposalCountText ? h('p', { className: 'ct-note' }, proposalCountText) : null,
        h('div', { className: 'ct-list', 'data-proposal-list': true, key: 'proposal-list' }, proposalRowNodes),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, proposalMessage))
      const memoryPanel = h('section', { className: 'ct-panel', key: 'memory' },
        h('div', { className: 'ct-rules-head' },
          h('h3', null, t('memoryTitle')),
          memoryNote ? h('p', { className: 'ct-note', role: 'status' }, memoryNote) : null),
        memoryList.length === 0
          ? null
          : h('div', { className: 'ct-field' },
            h('span', null, t('memoryWorkspaceLabel')),
            h(Select, {
              t: t,
              palette: APPEARANCE.palette,
              items: memoryList.map(function (item) {
                return { value: item.id, label: item.title }
              }),
              value: memoryWorkspace,
              disabled: memoryBusy,
              onChange: pickMemoryWorkspace,
            })),
        memoryText ? h('p', { className: 'ct-note' }, memoryText) : null,
        memoryCounts ? h('p', { className: 'ct-note' }, memoryCounts) : null,
        memoryIndexText ? h('p', { className: 'ct-note' }, memoryIndexText) : null,
        memoryDriftText ? h('p', { className: 'ct-note' }, memoryDriftText) : null,
        h('h4', { className: 'ct-list-head' }, t('memoryRecent')),
        h('div', { className: 'ct-list', 'data-memory': true, key: 'memory-list' }, memoryRowNodes),
        actionRow([
          actionButton('memoryReload', t('memoryReload'), {
            disabled: memoryBusy || memoryEmpty,
            title: memoryEmpty ? t('memoryNone') : '',
            onClick: function () { loadMemory(memoryWorkspace) },
          }),
          actionButton('memoryDream', t('memoryDream'), {
            disabled: memoryBusy || !memoryWorkspace,
            title: memoryWorkspace ? '' : t('memoryNone'),
            onClick: function () { memoryAction('propose') },
            primary: true,
          }),
        ]),
        h('p', { className: 'ct-status', role: 'status', 'aria-live': 'polite' }, memoryMessage),
        proposalSection,
        dreamSection)

      // Navigation rail: every page is always listed, so a page never disappears
      // just because its data is empty.
      const sections = SECTIONS
      const activeSection = sections.some(function (item) { return item.id === section })
        ? section
        : sections[0].id
      const nav = h('nav', { className: 'ct-nav', 'aria-label': t('navAria') },
        h('div', { className: 'ct-nav-brand' },
          h('svg', {
            viewBox: '0 0 16 16',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: '1.3',
            strokeLinecap: 'round',
            'aria-hidden': 'true',
          }, h('path', { d: 'M2.5 3.75h11M2.5 6.5h9M2.5 9.25h6.5M2.5 12h4' })),
          h('span', null, t('sectionLabel'))),
        sections.map(function (item) {
          return h('button', {
            key: item.id,
            type: 'button',
            className: 'ct-nav-item',
            'data-section': item.id,
            'aria-current': item.id === activeSection ? 'page' : undefined,
            onClick: function () { setSection(item.id) },
          },
          h('svg', {
            viewBox: '0 0 16 16',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: '1.35',
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            'aria-hidden': 'true',
          }, h('path', { d: item.icon })),
          h('span', null, t(item.navLabel)))
        }))

      const meta = state
        ? h('div', { className: 'ct-meta', key: 'meta' },
          h('span', null, t('engines') + t('sep') + engineCount),
          h('span', null, t('lastCompact') + t('sep') + lastText),
          state.paths && state.paths.settings
            ? h('span', null, t('settingsPath') + t('sep') + state.paths.settings)
            : null)
        : null

      // The rules page carries both editors: the global file and the supplement
      // each registered workspace gets at the top of its own AGENTS.md.
      const pages = {
        levels: [panel, meta],
        memory: [memoryPanel],
        rules: [rulesPanel, workspacePanel],
        components: [componentsPanel],
        github: [ghAuthPanel],
        keys: [h(KeysPage, { key: 'keys-page', t: t })],
        backup: [h(BackupPage, { key: 'backup-page', t: t })],
        // Frozen: no nav entry reaches this page, so it is not built at all.
        ...(COMPUTER_CONTROL_FROZEN ? {} : { computer: [h(ComputerPage, { key: 'computer-page', t: t })] }),
      }

      return h('section', {
        className: 'ct-page ct-skin',
        'data-palette': APPEARANCE.palette,
        'data-motion': APPEARANCE.motion,
      },
        h('div', { className: 'ct-shell' },
          nav,
          h('div', { className: 'ct-content', key: activeSection }, pages[activeSection])))
    }

    /**
     * The stylesheet is global: the composer dock pill renders outside the
     * toolbox panel, so a `<style>` scoped to that panel would leave the pill
     * unstyled (default 300x150 SVG boxes) until the panel was opened once.
     */
    function installStyles() {
      if (typeof document === 'undefined' || !document.createElement || !document.head) {
        return function () {}
      }
      const existing = typeof document.querySelector === 'function'
        ? document.querySelector('style[data-compression-tiers]')
        : null
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
      const style = document.createElement('style')
      style.setAttribute('data-compression-tiers', '')
      style.textContent = CSS
      document.head.appendChild(style)
      return function () {
        if (style.parentNode) style.parentNode.removeChild(style)
      }
    }

    // ---- in-page rendering probe -------------------------------------------
    // The agent's `app_test` tool queues one command; this half long-polls the
    // plugin route, executes the command against the panel it renders in the
    // live DSH page and posts the result back. It never moves the mouse and it
    // only accepts selectors inside the panel root. This is how the panel is
    // verified in the real window instead of in a separate headless browser.
    function appTestSleep(ms) {
      return new Promise(function (resolve) { setTimeout(resolve, ms) })
    }

    function appTestPanelRoot() {
      try {
        return document.querySelector(APP_TEST_ROOT)
      } catch {
        return null
      }
    }

    function appTestText(element, limit) {
      if (!element) return ''
      const raw = typeof element.innerText === 'string' ? element.innerText : (element.textContent || '')
      return String(raw).replace(/\s+/g, ' ').trim().slice(0, limit || 160)
    }

    function appTestBox(element) {
      try {
        const rect = element.getBoundingClientRect()
        return {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        }
      } catch {
        return null
      }
    }

    /** Bounded tree of the panel subtree the agent asked to inspect. */
    function appTestSerialize(element, maxNodes, maxDepth) {
      const budget = { left: maxNodes, count: 0 }
      function walk(node, depth) {
        if (!node || budget.left <= 0) return null
        budget.left -= 1
        budget.count += 1
        const childCount = node.children ? node.children.length : 0
        const row = {
          tag: String(node.tagName || '').toLowerCase(),
          id: typeof node.id === 'string' ? node.id : '',
          class: typeof node.className === 'string' ? node.className.slice(0, 160) : '',
          role: node.getAttribute ? String(node.getAttribute('role') || '') : '',
          text: childCount === 0 ? appTestText(node, 120) : '',
          box: appTestBox(node),
          children: [],
        }
        if (depth < maxDepth) {
          for (let index = 0; index < childCount; index += 1) {
            if (budget.left <= 0) {
              row.truncated = true
              break
            }
            const child = walk(node.children[index], depth + 1)
            if (child) row.children.push(child)
          }
        } else if (childCount > 0) {
          row.truncated = true
        }
        return row
      }
      const tree = walk(element, 0)
      return { tree: tree, count: budget.count }
    }

    function appTestOutline(node, lines, depth) {
      if (!node || lines.length >= 140) return
      const indent = '  '.repeat(depth)
      const classes = String(node.class || '').split(/\s+/).filter(Boolean).slice(0, 3).map(function (name) { return '.' + name }).join('')
      const id = node.id ? '#' + node.id : ''
      const text = node.text ? ' "' + node.text.slice(0, 80) + '"' : ''
      const box = node.box ? ' @' + node.box.x + ',' + node.box.y + ' ' + node.box.width + 'x' + node.box.height : ''
      lines.push(indent + node.tag + id + classes + text + box)
      for (const child of node.children) appTestOutline(child, lines, depth + 1)
      if (node.truncated && lines.length < 140) lines.push(indent + '  …')
    }

    const APP_TEST_STYLE_KEYS = ['display', 'position', 'width', 'height', 'color', 'backgroundColor', 'borderColor', 'borderRadius', 'fontSize', 'fontWeight', 'lineHeight', 'padding', 'margin', 'gap', 'overflow', 'opacity', 'visibility']

    function appTestStyles(element) {
      const computed = window.getComputedStyle(element)
      const style = {}
      for (const key of APP_TEST_STYLE_KEYS) {
        const value = computed[key]
        style[key] = value === undefined ? '' : String(value)
      }
      return style
    }

    /**
     * Compare the boxes of several panel elements. Each edge/axis reports the
     * most common value as the expected one and lists every element more than
     * `tolerance` pixels away. This is the "are these rows aligned?" check:
     * it reads geometry only, nothing is clicked and nothing moves.
     */
    function appTestAlign(root, selectors, tolerance) {
      const rows = selectors.map(function (selector) {
        let element = selector === APP_TEST_ROOT ? root : null
        if (!element) {
          try {
            element = root.querySelector(selector)
          } catch {
            throw new Error('invalid selector: ' + selector)
          }
        }
        if (!element) throw new Error('selector not found inside the panel: ' + selector)
        if (element !== root && !root.contains(element)) throw new Error('selector escapes the panel root')
        const box = appTestBox(element)
        if (!box) throw new Error('element has no box: ' + selector)
        return {
          selector: selector,
          tag: String(element.tagName || '').toLowerCase(),
          box: box,
          edges: {
            left: box.x,
            right: box.x + box.width,
            top: box.y,
            bottom: box.y + box.height,
            centerX: box.x + box.width / 2,
            centerY: box.y + box.height / 2,
            width: box.width,
            height: box.height,
          },
        }
      })
      const EDGES = ['left', 'right', 'top', 'bottom', 'centerX', 'centerY', 'width', 'height']
      const alignment = {}
      const deviations = []
      for (const edge of EDGES) {
        const values = rows.map(function (row) { return { selector: row.selector, value: Math.round(row.edges[edge] * 10) / 10 } })
        const counts = new Map()
        for (const row of values) counts.set(row.value, (counts.get(row.value) || 0) + 1)
        let expected = values[0].value
        let best = 0
        for (const [value, count] of counts.entries()) {
          if (count > best) {
            best = count
            expected = value
          }
        }
        const outliers = values
          .filter(function (row) { return Math.abs(row.value - expected) > tolerance })
          .map(function (row) { return { selector: row.selector, value: row.value, delta: Math.round((row.value - expected) * 10) / 10 } })
        alignment[edge] = { aligned: outliers.length === 0, expected: expected, outliers: outliers }
        for (const outlier of outliers) deviations.push({ edge: edge, expected: expected, ...outlier })
      }
      const lines = ['对齐（容差 ' + tolerance + 'px）：']
      for (const edge of EDGES) {
        const row = alignment[edge]
        lines.push(row.aligned
          ? '- ' + edge + '：✓ ' + row.expected + 'px'
          : '- ' + edge + '：✗ 期望 ' + row.expected + 'px；' + row.outliers.map(function (item) { return item.selector + ' 偏 ' + item.delta + 'px' }).join('，'))
      }
      for (const row of rows) lines.push('- ' + row.selector + ' @' + row.box.x + ',' + row.box.y + ' ' + row.box.width + 'x' + row.box.height)
      return {
        ok: true,
        tolerance: tolerance,
        boxes: rows.map(function (row) { return { selector: row.selector, tag: row.tag, box: row.box } }),
        alignment: alignment,
        deviations: deviations,
        text: lines.join('\n'),
      }
    }

    function appTestClick(element) {
      if (typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'center', inline: 'nearest' })
      if (typeof element.click === 'function') element.click()
      else element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }))
    }

    function appTestFill(element, value) {
      const tag = String(element.tagName || '').toLowerCase()
      if (tag !== 'input' && tag !== 'textarea') throw new Error('fill only accepts an input or textarea (got ' + tag + ')')
      if (element.disabled === true) throw new Error('the field is disabled')
      const prototype = tag === 'textarea' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
      const setter = Object.getOwnPropertyDescriptor(prototype, 'value')
      if (setter && setter.set) setter.set.call(element, String(value))
      else element.value = String(value)
      element.dispatchEvent(new Event('input', { bubbles: true }))
      element.dispatchEvent(new Event('change', { bubbles: true }))
      return element.value
    }

    /** Capture client errors while the probe is mounted, for `console`. */
    function appTestConsole() {
      const entries = []
      let active = true
      function push(level, values) {
        if (!active) return
        const text = values.map(function (value) {
          if (typeof value === 'string') return value
          if (value instanceof Error) return value.message
          try {
            return JSON.stringify(value)
          } catch {
            return String(value)
          }
        }).join(' ').replace(/\s+/g, ' ').trim().slice(0, 400)
        if (!text) return
        entries.push({ level: level, text: text, at: new Date().toISOString() })
        if (entries.length > 50) entries.shift()
      }
      const originalError = console.error
      const originalWarn = console.warn
      console.error = function () {
        push('error', Array.prototype.slice.call(arguments))
        return originalError.apply(console, arguments)
      }
      console.warn = function () {
        push('warn', Array.prototype.slice.call(arguments))
        return originalWarn.apply(console, arguments)
      }
      const onError = function (event) { push('error', [event && event.message ? event.message : 'window error']) }
      const onRejection = function (event) {
        const reason = event && event.reason
        push('error', ['unhandled rejection: ' + (reason && reason.message ? reason.message : String(reason))])
      }
      window.addEventListener('error', onError)
      window.addEventListener('unhandledrejection', onRejection)
      return {
        entries: entries,
        stop: function () {
          active = false
          console.error = originalError
          console.warn = originalWarn
          window.removeEventListener('error', onError)
          window.removeEventListener('unhandledrejection', onRejection)
        },
      }
    }

    async function appTestRunCommand(command, ctx, consoleLog) {
      const action = command && command.action
      const args = command && command.args && typeof command.args === 'object' ? command.args : {}
      if (action === 'open') {
        if (!ctx.layout || typeof ctx.layout.selectPanel !== 'function') throw new Error('layout service is unavailable in this client')
        ctx.layout.selectPanel(APP_TEST_PANEL_ID)
        const started = Date.now()
        let root = null
        while (Date.now() - started < 4000) {
          root = appTestPanelRoot()
          if (root) break
          await appTestSleep(100)
        }
        if (!root) throw new Error('panel did not render after selectPanel')
        return { ok: true, opened: true, text: '面板已打开：' + APP_TEST_ROOT }
      }
      const root = appTestPanelRoot()
      if (!root) throw new Error('面板没有打开：先执行 app_test action:"open"')
      if (action === 'console') {
        const entries = consoleLog ? consoleLog.entries.slice(-50) : []
        return {
          ok: true,
          entries: entries,
          text: entries.length ? entries.map(function (entry) { return '[' + entry.level + '] ' + entry.text }).join('\n') : '没有捕获到客户端错误或警告。',
        }
      }
      if (action === 'align') {
        const selectors = Array.isArray(args.selectors) ? args.selectors.filter(function (item) { return typeof item === 'string' && item.trim() }) : []
        if (selectors.length < 2) throw new Error('align needs at least two selectors')
        const requested = Number(args.tolerance)
        const tolerance = Number.isFinite(requested) ? Math.min(Math.max(requested, 0), 8) : 1
        return appTestAlign(root, selectors, tolerance)
      }
      const selector = typeof args.selector === 'string' && args.selector ? args.selector : (action === 'snapshot' ? APP_TEST_ROOT : '')
      if (!selector) throw new Error(action + ' needs a selector')
      let element = selector === APP_TEST_ROOT ? root : null
      if (!element) {
        try {
          element = root.querySelector(selector)
        } catch {
          throw new Error('invalid selector: ' + selector)
        }
      }
      if (!element) throw new Error('selector not found inside the panel: ' + selector)
      if (element !== root && !root.contains(element)) throw new Error('selector escapes the panel root')
      if (action === 'snapshot') {
        const maxNodes = Math.min(Math.max(Number(args.maxNodes) || 300, 10), 600)
        const maxDepth = Math.min(Math.max(Number(args.depth) || 8, 1), 20)
        const serialized = appTestSerialize(element, maxNodes, maxDepth)
        const lines = []
        appTestOutline(serialized.tree, lines, 0)
        return { ok: true, nodes: serialized.count, tree: serialized.tree, text: lines.join('\n') }
      }
      if (action === 'read') {
        return { ok: true, text: appTestText(element, 4000), box: appTestBox(element) }
      }
      if (action === 'styles') {
        const style = appTestStyles(element)
        return {
          ok: true,
          style: style,
          text: Object.keys(style).map(function (key) { return key + ': ' + style[key] }).join('\n'),
        }
      }
      if (action === 'click') {
        appTestClick(element)
        return { ok: true, clicked: true, tag: String(element.tagName || '').toLowerCase(), text: '已点击 ' + selector + '「' + appTestText(element, 80) + '」' }
      }
      if (action === 'fill') {
        const value = appTestFill(element, args.value === undefined ? '' : args.value)
        return { ok: true, value: value, text: '已填入 ' + selector + '：「' + String(value).slice(0, 80) + '」' }
      }
      if (action === 'wait') {
        const waitMs = Math.min(Math.max(Number(args.waitMs) || 3000, 100), 8000)
        const started = Date.now()
        let found = null
        while (Date.now() - started < waitMs) {
          found = root.querySelector(selector)
          if (found) break
          await appTestSleep(100)
        }
        if (!found) throw new Error('timed out after ' + waitMs + 'ms waiting for ' + selector)
        if (found !== root && !root.contains(found)) throw new Error('selector escapes the panel root')
        return { ok: true, found: true, box: appTestBox(found), text: '已等到 ' + selector }
      }
      throw new Error('unknown command: ' + action)
    }

    function installAppTestDriver(ctx) {
      // No listener support or no fetch in a non-page context: the probe stays
      // uninstalled and no request is ever issued (the unit-test sandbox).
      if (typeof document === 'undefined' || !document) return function () {}
      if (typeof window === 'undefined' || !window || typeof window.addEventListener !== 'function') return function () {}
      if (typeof fetch !== 'function') return function () {}
      const consoleLog = appTestConsole()
      let stopped = false
      let started = false
      async function loop() {
        let delay = 800
        while (!stopped) {
          try {
            const response = await fetch(APP_TEST_API + '?wait=20000', { credentials: 'same-origin', cache: 'no-store' })
            if (!response || response.ok !== true) throw new Error('app-test route answered ' + (response ? response.status : 'nothing'))
            const body = await response.json()
            if (stopped) break
            if (body && body.command && typeof body.command.id === 'string') {
              let result
              try {
                result = await appTestRunCommand(body.command, ctx, consoleLog)
              } catch (error) {
                result = { ok: false, error: error && error.message ? error.message : String(error) }
              }
              if (!stopped) {
                await fetch(APP_TEST_API, {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({ id: body.command.id, result: result }),
                }).catch(function () {})
              }
            }
            delay = 800
          } catch {
            if (stopped) break
            await appTestSleep(delay)
            delay = Math.min(delay * 2, 15000)
          }
        }
      }
      function start() {
        if (started || stopped) return
        started = true
        void loop()
      }
      // The client bundle can run before <body> exists; poll briefly instead of
      // giving up, because the probe has to survive a cold page load.
      let tries = 0
      function waitForBody() {
        if (stopped || started) return
        if (document.body) {
          start()
          return
        }
        tries += 1
        if (tries <= 50) setTimeout(waitForBody, 100)
      }
      waitForBody()
      return function () {
        stopped = true
        consoleLog.stop()
      }
    }

    /** Five descending bars: the sidebar row's mark for the tier control. */
    function PanelIcon(props) {
      const size = props && props.size ? props.size : 16
      return h('svg', {
        viewBox: '0 0 16 16',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '1.3',
        strokeLinecap: 'round',
        'aria-hidden': 'true',
      },
      h('path', { d: 'M2.5 3.75h11M2.5 6.5h9M2.5 9.25h6.5M2.5 12h4' }))
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      // Seams for the unit tests: the palette table, the skin runtime and the
      // reasoning bridge are the things a fake renderer cannot reach.
      __test: {
        skinSpec: skinSpec,
        setSkinPalette: setSkinPalette,
        skinRuntime: skinRuntime,
        applyOptics: applyOptics,
        vialUsage: vialUsage,
        // Frozen lanes: the panel must expose neither the computer page nor its
        // nav entry while the host registers no `computer_use` tool.
        freeze: {
          computerControl: COMPUTER_CONTROL_FROZEN,
          sections: SECTIONS.map(function (section) { return section.id }),
        },
        // The local heatmap cache: the seam a fake renderer cannot reach, since
        // its grid arrives from our own route rather than a host projection.
        heatmap: {
          cache: usageHeat,
          load: loadUsageHeatmap,
          overlay: HeatOverlay,
        },
        // The takeover pill and the live control page.
        control: {
          overlay: ControlOverlay,
          page: ComputerPage,
        },
        // Local backups: the panel page is reachable without a host renderer.
        backup: {
          page: BackupPage,
        },
        keys: {
          page: KeysPage,
          api: KEYS_API,
        },
        // The session recycle bin: menu row, footer entry and two overlays.
        trash: {
          page: TrashPage,
          api: TRASH_API,
          menu: SessionPurgeMenuItem,
          action: RecycleBinAction,
          bin: RecycleBinOverlay,
          dialog: SessionPurgeOverlay,
          state: trashUi,
          set: trashSet,
        },
        // The in-page probe: the page executor is reachable without a real
        // browser renderer, so the confinement rules can be unit-tested.
        appTest: {
          run: appTestRunCommand,
          install: installAppTestDriver,
          root: APP_TEST_ROOT,
          panelId: APP_TEST_PANEL_ID,
        },
        // The shared settings snapshot: the panel writes it, the dock subscribes.
        settings: {
          subscribe: subscribeSettings,
          remember: rememberSettings,
          load: loadSettingsSnapshot,
        },
        setSkinTheme: function (theme) {
          skinRuntime.theme = theme
          paintSkin()
        },
        // The geometry and colour ramps are pure, the DOM controller takes a
        // fake document, and the bridge can be pointed at a fake model directory.
        effort: {
          stateOf: effortStateOf,
          knobLeft: effortKnobLeft,
          indexAt: effortIndexAt,
          step: stepEffort,
          ramp: effortRamp,
            findRow: findReasoningRow,
          createSlider: createEffortSlider,
          bridge: effortBridge,
          setDocument: function (doc) { effortDocument = doc || null },
          setDirectory: function (directory) { effortBridge.directory = directory || null },
          setService: function (service) { modelDirectories = service || null },
          mount: mountEffortBridge,
          setLabels: function (labels) {
            effortBridge.labels = {
              ariaLabel: labels && labels.ariaLabel ? labels.ariaLabel : '',
              errorPrefix: labels && labels.errorPrefix ? labels.errorPrefix : '',
            }
          },
          sync: function () { syncEffortSlider() },
          select: function (index) { selectEffort(index) },
        },
      },
      apply(ctx) {
        ctx.effect(function () {
          return installStyles()
        }, 'compression-tiers: styles')

        // Whole-app skin: the host's theme service composes our palette layer on
        // top of the active theme. Optional on purpose — a host without the
        // service keeps the panel and the dock, it just does not repaint.
        if (typeof ctx.inject === 'function') {
          ctx.inject(['theme'], function (scope) {
            skinRuntime.theme = scope.theme
            paintSkin()
            return function () {
              skinRuntime.theme = null
              dropSkin()
            }
          })
        }
        // Reasoning effort: the official model directory owns the levels, so
        // this service is the only way in. Optional — a host without it keeps
        // the dock and the menu exactly as they are (the slider never mounts).
        if (typeof ctx.inject === 'function') {
          ctx.inject(['modelDirectories'], function (scope) {
            modelDirectories = scope && scope.modelDirectories ? scope.modelDirectories : null
            return function () {
              modelDirectories = null
            }
          })
        }
        // One skin pair and no setting to read: flip the body switches now and
        // let the theme service (injected above) add its token layer.
        setSkinPalette()
        applyOptics()
        ctx.effect(function () {
          return ctx.locale.register(NS, DICTIONARIES)
        }, 'compression-tiers: locale')
        // The in-page rendering probe: one long-poll held open while the DSH
        // page lives, so an agent tool can inspect the panel it renders here.
        ctx.effect(function () {
          return installAppTestDriver(ctx)
        }, 'compression-tiers: app-test driver')
        const t = ctx.locale.bind(NS)
        function ToolboxPanel() {
          return h(Page, { t: t })
        }
        // The sidebar row selects the toolbox as a main panel. The old Settings
        // section is gone on purpose: one entry, one page.
        ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({
            name: 'sidebar.panellist',
            id: 'compression-tiers',
            order: 47,
            label: function () { return t('sectionLabel') },
          }, PanelIcon)
        })
        ctx.slots.inject('main', function () {
          return ctx.slots.register({
            name: 'main',
            key: 'compression-tiers',
          }, ToolboxPanel)
        })
        // Composer dock: which online repository this session publishes to.
        // The dock renders in a blank Session too, unlike the title cluster.
        // DOCK_ORDER_FIRST puts this plugin row above the host's own rows, so
        // the agent's task bar stays between us and the input card.
        ctx.slots.inject('conversation.input.dock', function () {
          return ctx.slots.register({
            name: 'conversation.input.dock',
            id: 'compression-repo',
            order: DOCK_ORDER_FIRST,
            locale: NS,
          }, RepoBinding)
        })
        // Session recycle bin: deletion is a session action, so it lives on the
        // session row ("…" menu after the host's own rows) and in a sidebar
        // footer entry with the pending count. The bin itself is an overlay,
        // never a settings page — plugin settings handle plugin settings.
        ctx.slots.inject('sidebar.workspaces.session.menu.item', function () {
          return ctx.slots.register({
            name: 'sidebar.workspaces.session.menu.item',
            id: 'compression-tiers.trash.menu',
            order: 500,
            locale: NS,
            inject: function () {
              return {
                requestPurge: function (sessionId, displayTitle) {
                  trashSet({ request: { sessionId: sessionId, displayTitle: displayTitle } })
                },
              }
            },
          }, SessionPurgeMenuItem)
        })
        ctx.slots.inject('sidebar.footer.action', function () {
          return ctx.slots.register({
            name: 'sidebar.footer.action',
            id: 'compression-tiers.trash.bin',
            order: 600,
            locale: NS,
            inject: function () { return {} },
          }, RecycleBinAction)
        })
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'compression-tiers.trash.panel',
            locale: NS,
            inject: function () { return {} },
          }, RecycleBinOverlay)
        })
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'compression-tiers.trash.dialog',
            locale: NS,
            inject: function () { return {} },
          }, SessionPurgeOverlay)
        })
      },
    }
  },
})

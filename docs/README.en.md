<div align="center">

<img src="../icon.svg" width="88" height="88" alt="Compression tiers & workbench" />

# Compression tiers & workbench · dsh-harness-toolbox

**Five compression tiers and a full workbench for DeepSeek Harness**

Five tiers · a moving context vial · a local usage board for blank sessions · two local models plus six managed components · video / online video / GIF / subtitles / audio through the `media` tool · two palettes that follow the host theme · global and workspace rules · per-session repository publishing · project memory (four tools, an index budget and proposal-first dreaming)

[**简体中文**](../README.md) | [**English**](README.en.md) · [**CHANGELOG**](CHANGELOG.md) · [**Issues**](https://github.com/Homer4033/dsh-harness-toolbox/issues) · [**npm**](https://www.npmjs.com/package/dsh-harness-toolbox) · [**Plugin detail**](DETAIL.md)

<p>
  <a href="https://www.npmjs.com/package/dsh-harness-toolbox"><img src="https://img.shields.io/npm/v/dsh-harness-toolbox?style=flat-square&color=3186ff&label=npm" alt="npm version" /></a>
  <img src="https://img.shields.io/badge/Version-3.16.10-0f172a?style=flat-square" alt="Version 3.16.10" />
  <img src="https://img.shields.io/badge/DSH-0.2.2--rc.3%20~%200.3.0-1e293b?style=flat-square" alt="DSH runtime range" />
  <a href="https://github.com/Homer4033/dsh-harness-toolbox/actions"><img src="https://img.shields.io/github/actions/workflow/status/Homer4033/dsh-harness-toolbox/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" /></a>
  <img src="https://img.shields.io/badge/Tests-538%20passing-16a34a?style=flat-square" alt="538 tests passing" />
  <a href="../LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-2563eb?style=flat-square" alt="License: GPL-3.0" /></a>
  <a href="../NOTICE"><img src="https://img.shields.io/badge/Attribution-Required%20(NOTICE)-8b5cf6?style=flat-square" alt="Attribution Required" /></a>
</p>

<img src="screenshots/hero.png" width="100%" alt="The context vial popover and the repository pill above the input card, obsidian palette" />

<sub>Every screenshot is produced by the offline render stage, which runs this repository's own front-end source; the sessions, repositories and numbers in them are invented.</sub>

</div>

> **Non-Affiliation Disclaimer**
>
> This is an independent open-source DSH plugin. It is not affiliated with, sponsored by, or endorsed by DeepSeek.
> The interface concepts and the ported script come from [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) (GPL-3.0-only); neither its author nor that project endorses this plugin.

---

## Table of contents

- [Highlights](#highlights)
- [Screens](#screens)
  - [1. The conversation: vial and the row above the input](#1-the-conversation-vial-and-the-row-above-the-input)
  - [2. The panel: glass shell, seven pages](#2-the-panel-glass-shell-seven-pages)
  - [3. A blank session: the local usage board](#3-a-blank-session-the-local-usage-board)
- [Install](#install)
  - [Way one: from npm](#way-one-from-npm-recommended)
  - [Way two: from a local checkout](#way-two-from-a-local-checkout-developers)
  - [Upgrading and rolling back](#upgrading-and-rolling-back)
- [Usage](#usage)
  - [The seven pages](#the-seven-pages)
  - [Memory](#memory)
  - [Local backups](#local-backups)
  - [Trash: two-step session deletion](#trash-two-step-session-deletion)
  - [Rules: global and per workspace](#rules-global-and-per-workspace)
  - [Theme art](#theme-art)
  - [The models and components page](#the-models-and-components-page)
  - [The row above the input](#the-row-above-the-input)
  - [The usage board of a blank session](#the-usage-board-of-a-blank-session)
  - [The reasoning slider inside the official model menu](#the-reasoning-slider-inside-the-official-model-menu)
  - [The twelve agent tools](#the-twelve-agent-tools)
- [The five tiers](#the-five-tiers)
- [Managed components](#managed-components)
- [Internals](#internals)
- [Compatibility and limits](#compatibility-and-limits)
- [License, forks and credits](#license-forks-and-credits)
  - [Forking and redistribution](#1-forking-and-redistribution-gpl-30-only--notice)
  - [Upstream projects and credits](#2-upstream-projects-and-credits)
  - [Community](#3-community)
- [Development](#development)

---

## Highlights

- **Five tiers, one click, written where it counts**: `gentle` / `light` / `standard` / `aggressive` / `max` are synced into every mounted preset compaction engine as soon as you pick one, with no restart; the host's own pressure compaction stays on in every tier.
- **Context you can see, reasoning you can touch**: the vial above the input shows the occupancy in real time — the liquid level is `used / window`, the tick marks are the tier's compact threshold. Opening it lists used, window, threshold, retained tail and the distance to the threshold, plus the system / tools / conversation split. The official model menu gains one reasoning slider that writes the session's reasoning effort.
- **A blank session gets a local usage board**: before the first message there is no context reading, so a card floats up instead — the upstream Studio bento layout: left column "activity trail" (header row + a full-width 26-week × 7-day grid + a hairline + the big total), right column "model usage" (one 5px track per model, percentage and session count), with the repository pill in the footer. The host's greeting and input card are pushed to the bottom while the board **stays put**. Every number is read from the host's own session cache (read-only, never copied), and the first message hands the space back to the vial.
- **Local models live in their own folder**: the models and components page downloads three models — **FLUX.2 [klein] 4B** (the 4-step distilled build of `black-forest-labs/FLUX.2-klein-4B`, 18 diffusers files, about 15.98 GB), **DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic** as a single GGUF Q4_K_M (`mradermacher/…-GGUF`, about 5.78 GB, fits an 8 GB card) and **Qwen4-35B-A3B-Uncensored** as a single GGUF IQ4_XS (`benthecarman/…-GGUF`, about 30.3 GiB; the 20.5B Engram table is inside the file, so it needs 32 GB of RAM and MoE expert offload, not an 8 GB card on its own) — into a separate `models/` directory under the download root; resumable, and only a complete file is renamed into place.
- **A local model that really lands in DSH's model picker**: the panel hosts `llama-server` (`127.0.0.1:11435`, 65536 context for the 9B; `11436`, 32768 and `--n-cpu-moe 99` for Qwen4 — one server at a time) and registers `local-llama` / `local-qwen4` providers inside the official `llm-pi-ai` entry — not a second pi-ai instance, and nothing else on the host plane. "Test chat" goes through the official `ctx.llm.stream`, which is the only way to prove the picker choice actually talks. Registration waits for a complete GGUF, and "Remove registration" keeps it removed.
- **One skin pair that repaints the whole app and follows DSH**: the appearance page was removed in 2.8.2, so there is nothing to pick — DSH's own dark / light switch chooses the half. Dark uses 深空黑曜 (near-black slate, indigo accent); light uses 白昼冷晶, upstream Obsidian Prism's white (`#F4F7FB` ground, `#FFF` cards, `#2563EB` accent). The sidebar, bubbles, input card, menus, cards and code blocks repaint together — not just this plugin's own surfaces.
- **The theme art comes with it, always on**: tokens alone leave host surfaces flat, so a layer of art is drawn on top — 16px smoked user bubbles, an accent bar on quotes, an 84%-wide hairline for `hr`, 6px scrollbars, a sheen on the input card. The skin only decides which tokens paint it.
- **The conversation glow is gone**: 3.15.0 removed every background gradient the art layer used to paint on the conversation region, so the host's own flat surface shows through. Neither the canvas horizon renderer nor the later static glow is coming back.
- **Rules exist in exactly one place**: the global rules are `<DSH home>/AGENTS.md`; workspace rules are the `AGENTS.md` at each workspace root (the plugin owns only a managed block at its top, the rest of the file belongs to the workspace). Nothing is copied or cached, no agent tool can rewrite them — only a human, in the panel.
- **Six components, one download root**: GitHub CLI, git, ffmpeg / ffprobe and Python can use a PATH copy or a managed download (resume, self-check, atomic swap, rollback on failure); ComfyUI and the official ComfyUI MCP are two source trees (GitHub archive, no PATH probing) downloaded and swapped the same way. The whole root can be migrated from the panel.
- **One publishing entry point**: `github_push` runs a network probe → secret scan → a 60-second push → failure classification; the repository pill above the input decides where the current session publishes, and it is there in a blank session too.
- **Snapshots live outside DSH**: the workspace registry, the session transcripts and the projection cache are the only copy DSH keeps, so they are copied to a manifest-carrying snapshot under `Documents` (not inside `.dsh`), rotated by count, and never uploaded. Restoring means closing DSH, copying the snapshot back and starting again.
- **Light and well-behaved**: the panel uses official theme tokens only and never imports a host client package; managed binaries are prepended to this process's PATH, never to the system environment; the one ported UMD module is served from a same-origin route and loaded on demand.

---

## Screens

All three images are **offline stage** output: the stylesheet and the component tree are taken verbatim from `client.js`, dressed in DSH theme tokens and captured in headless Chrome — so the pictures cannot drift from the code. The sessions, repositories, paths and numbers are invented.

### 1. The conversation: vial and the row above the input

<p align="center">
  <img src="screenshots/hero.png" width="100%" alt="The context vial popover: level, threshold, retained tail and the three-part breakdown; above the input sit the vial trigger and the repository pill" />
</p>

The row right above the input card holds only a right-aligned tool cluster: the vial trigger (with the occupancy percentage), an optional status note, and the **repository pill** for the current session. Opening the vial gives a popover: the liquid level is `used / window`, the ticks on the left are 25% / 50% / 75% of the window and the small line at the top right is the tier's compact threshold; the popover then lists the percentage, `used / window`, the threshold (with its ratio), the retained tail, the distance to the threshold, the system / tools / conversation split with a legend, and a last block with this session's usage. Every number comes from the official projections `contextPressure` / `contextBreakdown` / `tokenUsage` / `sessionStats`; with no reading the vial is not drawn at all (never a fake 0).

That row also decides where `github_push` publishes: the repository selected in the pill is the target of this session.

### 2. The panel: glass shell, seven pages

<p align="center">
  <img src="screenshots/panel.png" width="100%" alt="The models and components page: the page rail on the left, six components and the local models in the same card list" />
</p>

The panel hangs off the sidebar row "compression tiers" and shows one page at a time, always in this order: **tiers / memory / rules / models and components / GitHub / computer / backups**. Every page is always in the rail — an empty page still renders and says so inside its card (with no registered workspace, the rules page still shows that card and writes "no workspaces yet").

### 3. A blank session: the local usage board

<p align="center">
  <img src="screenshots/heat.png" width="100%" alt="The local usage board floating in a blank session: a 26-week activity trail on the left, model usage on the right, the repository pill in the footer" />
</p>

A blank session has no context reading, so that space holds a **local usage board**: the left column is the activity trail (26 weeks × 7 days, five intensity steps, the big total), the right column is model usage, and the footer carries the repository pill. The host's greeting and input card are shifted to the bottom and the board floats 16px above them. The data is read (never copied) from the host's own session cache, and after the first message the vial takes over. Details in [Usage](#usage).

---

## Install

Requires **Node.js `^24.22.3 || >=26.13.1`** and a DSH runtime between **`0.2.2-rc.3` (inclusive) and `0.3.0` (exclusive)** — that is the `engines` declaration in `package.json`, and the loader refuses anything outside it. The Desktop build bundles 24.22.3, so a hand-managed runtime matches DSH's own Node requirement.

### Way one: from npm (recommended)

1. DSH → **Plugins → Add plugin**, enter the package name `dsh-harness-toolbox` (pin a version with `dsh-harness-toolbox@3.16.10`);
2. after it installs, open a new session — a **compression tiers** panel shows up in the sidebar;
3. the first page is the five tier buttons; pick one.

You can also ask the agent to install the package with `plugin_manager`. Installation and activation belong to DSH — **never hand-edit** the profile's `package.json` / `cordis.patch.yml`.

> The npmmirror in mainland China can lag behind: if the plugin page cannot find a fresh release, check `npm view dsh-harness-toolbox version`, then wait for the mirror or switch registries.

### Way two: from a local checkout (developers)

```bash
git clone https://github.com/Homer4033/dsh-harness-toolbox.git

# In DSH: Plugins → Add plugin → pick this directory
```

Installed as a local link, the host packages (`@deepseek-ai/dsh-home-paths`, `@deepseek-ai/dsh-tools`) come from the runtime; this package only lists them as optional `peerDependencies`. Missing that declaration makes the host half fail to import and the plugin never activates.

### Upgrading and rolling back

- **1.x → 2.0.0 / 2.2.0**: `settings.json` gains an `appearance` block (defaults are `host` / `full` / art on). Rules, components, the download root and session bindings are untouched.
- **2.4.x → 2.5.0**: the pixel companions are removed for good; an old `appearance.mascots` key is ignored (not written back, not an error). A local-model row appears but nothing is downloaded automatically.
- **2.5.x → 2.6.0**: the models and components page gains ComfyUI and ComfyUI MCP (GitHub archives, extracted only — no venv, no launch). Settings, installed components and the download root are untouched, and nothing downloads until you click.
- **2.6.1 → 2.6.2**: the page goes from one card per component to one card holding two lists (six component rows + one model row), with two buttons at the trailing edge and the path / progress / error spanning the row. Data and behaviour are unchanged — pure layout — and the next download resumes from the existing `.part`.
- **2.6.2 → 2.6.3**: the dock row's `order` was raised from 90 to 1000 (reversed again in 2.6.4, so 2.6.3 can be skipped). No data, settings or layout changes.
- **2.6.3 → 2.6.4**: the same row flips to `order: -1000`, i.e. **above** the host's own rows (task list 0 / worktree 5 / goal 10 / queue 20), so top to bottom is "repository row and vial → task bar → input card": native UI that belongs next to the input card stays next to it, the plugin row goes above. Nothing to do after upgrading.
- **2.6.4 → 2.6.5**: that row's width now mirrors the host's dock box (card width minus four insets), so the pill's right edge lands on the task bar's right edge; the vial trigger's surface becomes `--dsw-specific-menu`, the same surface the host uses for that row. Nothing to do after upgrading.
- **2.6.5 → 2.6.6**: no more grey "—" vial. Before the first message there is no `contextPressure` and the host does not paint its own meter either, so a blank session used to show a dead grey capsule; now the vial simply is not rendered and appears with the reading (and disappears with it).
- **2.6.6 → 2.7.0**: a blank session's dock row gains a local usage heatmap (26 weeks × 7 days, five steps) drawn above the vial trigger and giving way once a reading exists. It only reads the host's session projection cache; nothing is written or copied.
- **2.7.0 → 2.7.1**: the same heatmap is rebuilt as a card following the upstream Studio home layout — header row, a 26 × 7 grid whose columns share the card width, a hairline, the big total and one line of summary. Appearance only.
- **2.7.1 → 2.7.2**: the board moves into the chat area and gains the upstream two columns — a blank session no longer occupies the row above the input, the card is a centred overlay, the right column adds model usage, the header gains 7d / 30d / all range tabs, and the repository pill moves to the card footer. The route gains `?range=`.
- **2.7.2 → 2.7.3**: the board is pinned above the composer (16px above its top edge) instead of being vertically centred in an empty chat area. A constant, nothing else.
- **2.7.3 → 2.7.4**: in a blank session the host's "greeting + quick buttons + input card" block is pushed down to the bottom (24px above the chat area's bottom). It only applies while blank (`body[data-ct-blank]` plus one CSS variable), and the first message — the first reading — restores the host's own position.
- **2.7.4 → 2.7.5**: the board no longer follows that block. `placeHeatLayer()` clears the shift variable before measuring, so the card is placed against the host's original seat while only the greeting and input card move down; this also fixes the "resize pops everything back" measurement-order bug. The changelog file moved from the repository root to `docs/CHANGELOG.md`.
- **2.7.5 → 2.7.6**: the board only appears in a session the host itself flags as blank. Blankness used to be inferred from a missing reading, so switching sessions could flash the card (and push the host block down) before the new projection arrived; it now reads `session.blank`, and a session with history always draws just the row above the input.
- **2.7.6 → 2.7.7**: docs and screenshots only. The README becomes one page with three images (conversation / panel / usage board) and gains this English edition; the plugin detail pages are rewritten as "table of contents + prose" instead of a single image; every screenshot is reshot from the 2.7.6 interface by the offline stage, so the pixel companions removed in 2.5.0 and the retired palettes and pages no longer appear. Code, routes, settings and downloaded files are all untouched.
- **2.8.2**: the appearance page is gone. The skin now follows DSH's own dark / light switch with one pair (深空黑曜 / 白昼冷晶), and "follow the host", the motion tiers and the optics switch are removed with it; the silver rim on the composer card is removed on request too. An old `appearance` block is dropped on read and never written back — no configuration change needed.
- **3.16.0**: local inference. `src/local-model.js` hosts `llama-server` on `127.0.0.1:11435` (8192 context, `-ngl 99`, `--jinja`, ends with the plugin), and `src/local-registration.js` registers a `local-llama` route by writing `providers['local-llama']` into the official `llm-pi-ai` entry through the settings service — a second pi-ai instance cannot register (duplicate catalog directory), which the first implementation proved. Registration is idempotent, only happens from a request context (a composition-time write hits "HMR transactions cannot be nested"), requires a complete GGUF and `local.autoRegister`, and "Remove registration" clears the entry and the flag. The panel gains six always-rendered buttons including "Test chat", which streams through the official `ctx.llm`. Tests 510 → 526. Dedicated host-picker screenshot not verified on this machine: the picker lives in the host UI, outside `app_test`'s reach.
- **3.14.0**: a new `media` agent tool — local / online video, GIF, subtitles and audio. Video recognition is frame-based: one exact time, an arbitrary range with adjustable fps, an even count, or scene changes; frames come back as image attachments with exact timestamps. Online sources use a pinned managed yt-dlp (Bilibili / YouTube / direct URLs, background download with resume), subtitles come before speech, and transcription reuses the official local SenseVoice service. No cookies, no DRM or login-wall bypass; the cache stays below the DSH home and only an explicit `cleanup` removes it. Tests 481 → 507.
- **3.13.4**: one five-step type scale (`--ct-fs-xs` 11 / `sm` 12 / `md` 13 / `lg` 15 / `xl` 26, every value a two-digit pixel size) and all 61 `font-size` declarations now read it; 10px→11, 14px→13, 18px→15, and the hero `clamp()`→26. A static scan keeps the rule honest: one literal or fluid size fails the suite. Tests stay 481.
- **3.13.3**: "Move to bin" becomes **"Delete session"** (confirm button "Delete"), and the delete entries plus the sidebar "Recycle bin" take the error colour: a new `ct-btn--danger` modifier changes the text colour only — size, border and padding stay — and `:disabled` still wins. Tests stay 481.
- **3.13.2**: fixes "the recycle bin is covered by the usage board" — on a blank session that board is a fixed layer on `<body>` (`z-index: 20`), while the bin panel mounts in the host's `shell.overlay` root, which stacks lower. While one of our dialogs is open `<body>` now carries `data-ct-modal='on'` and the board stands down with `visibility: hidden`, so the dialog is always on top. Tests 480 → 481 under the test/ scope (486 → 487 with the old script); `npm test` is now scoped to `test/*.test.js` so leftover scratch scripts under `temp/` are no longer run as tests.
- **3.13.1**: component and model rows no longer print a path; each row gains an "open folder" button. The page sends only an id, the host resolves the folder from the managed layout, checks it exists and spawns `explorer.exe` with that directory (400 off Windows, 404 when it is missing); a path coming from the page is never executed, and the backup page's "open directory" now reuses the same helper. Tests 481 → 486 (old scope; 480 under the test/ scope explained in 3.13.2).
- **3.13.0**: two "expert" buttons leave the memory card. **Rebuild index is gone**: every write regenerates `MEMORY.md` anyway, and the host now repairs a missing or lagging copy while it serves the page read (a store with no entries never grows a file, and a hand-written one is left alone). **Cancel rest is gone**: a dreaming pass simply runs to completion (the host route still accepts `cancel`, and `shouldStop` is still checked only between projects). The card's action row drops from three buttons to two (re-check / propose) and the schedule row from four to three (enable·disable / save / propose now). Tests 480 → 481.
- **3.12.2**: documentation-only release — ships the corrected 3.12.1 detail pages (per-turn copies, heatmap mirror, five actions, no time schedule) in the npm package. No code or behaviour change; tests stay 480.
- **3.12.1**: the blank-session usage heatmap is backed up too — on every completed turn, alongside the per-turn transcript copy, the host mirrors `<DSH home>/storages/session_projcache/sessions/*.json` into `<backupRoot>/heatmap/sessions/` (one rolling latest copy, with sessions removed from the cache pruned); full snapshots already carried it. Restore by copying it back into the projection cache. Tests 479 → 480.
- **3.12.0**: backups become **per-turn incremental** — every completed turn copies just that session log to `<backupRoot>/turns/<workspace>/<session>/<stamp>-turn-<n>.jsonl[.zstd]`, keeping 50 turns per session by default. The full snapshot stays as the manual "Back up now" action, and the **time schedule (enabled / intervalHours / due check) is removed**; old fields are dropped on read. The page now offers a turn-backup on/off button plus the two keep inputs, with five always-rendered actions. Tests 475 → 479.
- **3.11.6**: early follow-up for DSH 0.2.3-alpha.1/2/3. **Fixes the whole panel on the alphas**: they drop `connection.requestRejection` and keep only `admit()`, while the plugin's `guard()` knew only the old method, so every `/compression-tiers/api/*` answered 503 — both connection surfaces are now supported (legacy first, then `{ peer }` / `{ rejection }`, fail-closed otherwise). **SQLite session storage**: new `src/session-storage.js` recognises `compactStorage()` and `.segments/sessions.sqlite`; export refuses before writing, the backup page says a snapshot carries no session log and disables export, and the recycle bin disables move / restore while keeping "empty the bin". **Compaction summary**: captures `compaction/summary`, stores a bounded `lastCompact.summary`, and shows it in a collapsed `details` on the tiers card. `engines.node` now matches DSH's `^24.22.3 || >=26.13.1`. Tests 456 → 475.
- **3.11.5**: swept for the same class of bug — 19 API routes against 38 `fetch` calls, checking response shapes vs. what the page reads, whether async work is polled, whether any status reads a failure as success, and whether errors are swallowed. Nothing else disagreed (the duplicate login poll from 3.11.4 is now a single 1.5s timer) and the five silent catches are all subordinate refreshes. A new `test/routes-contract.test.js` (4 cases) now fails `npm test` when the two halves disagree. Tests 452 → 456.
- **3.11.4**: fixes "clicking 'sign in with GitHub' shows nothing" — the `login` / `cancel` actions of `POST /api/github` spread the device-flow snapshot at the top level while the client read `body.login`, so the click immediately dropped the session and the code plus the three buttons stayed at "—"; nothing polled the flow either, and the code only exists after the click. The POST now mirrors `GET` (`{ login }`), a live session is polled every 2 seconds, and a successful sign-in clears the repository cache. Tests 451 → 452.
- **3.11.3**: fixes "the panel says signed in while the repository list stays empty" — for a **dead token** `gh` 2.104 answers `gh auth status --json hosts` with `state: "error"` plus the login name and exit code 0, and the old parser counted any login name as signed in, so the page said "signed in" (scopes "not reported") while every API call 401'd. Only `state: "success"` counts now, and a refusal prints `HTTP 401: Bad credentials` on the GitHub page. Tests 449 → 451.
- **3.11.2**: fixes "the repository list is incomplete" — the picker only ran `gh repo list --limit 100`, and that command lists **repositories you own**, so organization and collaboration repos never appeared and the list was capped at 100. It now uses `gh api graphql` `viewer.repositories` (`OWNER / COLLABORATOR / ORGANIZATION_MEMBER`, newest push first, paged up to 300 with the real total); `gh repo list` stays as the fallback for an old `gh`. The menu title reads "repos · shown/total", a capped list gets a non-selectable "showing N of M" footer, and the pill tooltip carries the full `owner/name`. Tests 444 → 449.
- **3.11.1**: a finished desktop run stops painting the screen — 120 seconds after the last action the lease releases itself, the worker / hotkey / overlay go away and the heartbeat is removed (again a release, not a human stop), and the contract plus the tool description require the agent to finish with `stop`. **The computer page keeps a single entry point**: the "stop / take over", "resume", "release" and "re-check" buttons are gone (they sat greyed out in a settings page), so the page shows only state, errors, settings and the audit tail (its one button is "save settings"); stopping uses the hotkey, resume and release use the bottom-right pill, and a broken helper prints its `hotkeyError` / `overlayError` on the page. Tests 441 → 444.
- **3.11.0**: an agent's own `computer_use stop` no longer records a human stop — it used to share `stop()` with the panel and the hotkey, so after the AI tidied up you still had to press "resume". It now only releases the lease and tears the worker / hotkey / overlay down (`released: true`, `stopped: false`); a human stop that is already in force is left untouched. Only the hotkey and the panel can record a human stop, and only the panel can clear it. Tests 439 → 441.
- **3.10.1**: fixes `computer_use type` being rejected by the host on every real call ("value is not lossless JSON") — the type view carried `value` / `matched`, which the worker never returns on the click-and-send path, and a single `undefined` voided the whole result even though the typing had already landed, so the model saw a failure and could retype. Tool results now go through `losslessResult()` (drops `undefined` recursively, turns non-finite numbers into `null`) and the type line reports `(click at x,y)`. Tests 436 → 439.
- **3.10.0**: desktop control is now **mouse-first** — element actions no longer default to the UIA patterns (they fire inside the target process, so the cursor never moves and you cannot see what the AI is clicking). The worker moves the **real cursor to the element's centre and clicks there**, reporting `method: "mouse"`; typing clicks into the field first (`click-unicode`) and then sends the text, and `replace` covers the old value with the new `SendSelectAll()` helper (Ctrl+A via `SendInput`). UIA patterns remain only as a fallback for elements with no clickable point, off-screen elements, or a window that refuses foreground input; when all four patterns are unavailable the worker now throws and asks for a fresh `snapshot` instead of silently succeeding. Tests stay 436 (the existing static assertions grew).
- **3.9.1**: removes the "Refresh proposals" button — now that the model authors proposals and the guarded subset is applied automatically, the queue is re-read on mount, on a workspace switch, after every decision and at the end of every pass, so a manual refresh was just noise. Accept / reject, the counts line and the empty state are unchanged. Tests stay 436.
- **3.9.0**: **proposals are now generated by AI and applied automatically.** Dreaming (Propose now and the nightly batch) no longer runs only the deterministic rules: it hands the active entries of the workspace plus the existing proposal keys to the **profile's default model** (official `ctx.llm.stream`, route from `agentDefaultModel.currentSelection()`), and the model only picks what to merge / retire / resolve, with a reason. Every payload (claims, similarity, importance, age) is recomputed locally, so a hallucinated id is dropped. The safe subset goes straight to a tombstone: `rule` / `decision` / open promises, merges below 0.45 similarity and anything past 20 auto-applications per project stay as open proposals for a human (or the session AI) to decide; both the auto-apply and a manual decision go through `decideProposals()` (`by: 'ai'`). When the model is missing, times out or answers garbage, the old rule engine runs instead (proposals only, nothing applied) and the report says "rule fallback". The panel status line gains "auto-applied / AI workspaces / rule fallback". Tests 424 → 436.
- **3.8.3**: fixes “Propose now” sticking at “Working…” — `memoryBusy` was used as the success message while the 202 only means “started”, and nothing updated it when the background pass finished. Now the status line shows “running…”, and when the poll sees it end the message becomes “proposals generated, list refreshed” and the proposal queue is re-read. It also states plainly: **proposals were not generated by AI at that time** (3.9.0 changed that) — they came from the offline deterministic rules (similarity / forgetting score / candidates) and only write `proposals.jsonl`; a model only took part through `memory_dream review` / `decide` in a session, and a human decides the same way in the panel.
- **3.8.2**: two takeover follow-ups. (1) The DSH-only rim no longer flashes before the rainbow edge appears — the in-page edge is now a fallback only for a host that cannot draw the native glow (or one where it errored), instead of gating on `overlay.running`. (2) "Resume" and "Release" are unambiguous: after a stop the pill offers only Resume, the panel's Release is disabled without a live lease, and all three actions carry a `title` (Stop records a human stop / Resume clears it / Release just gives up the lease). Tests stay 424.
- **3.8.1**: fixes the 3.8.0 artifact/tag mismatch — the npm 3.8.0 tarball was built before two follow-up commits, so it lacks "create the stop file's directory on the first press", the stronger glow and the `stopped: true` marker on a retry after a stop. 3.8.1 matches `v3.8.1` exactly and is functionally the 3.8.0 repository state; this entry also records the live check after installing 3.8.0 and restarting DSH: the screen-wide gradient glow, `Ctrl+Shift+E` really stopping, the panel flipping to "stopped" and resume from the panel.
- **3.8.0**: desktop takeover becomes a **screen-wide native gradient glow** and the stop key stops being unreliable. A live probe on 3.7.2 showed `Ctrl+Shift+E` had in fact killed the UIA worker (exit code `4294967295`), but the in-page edge only framed the DSH renderer and `status` never consumed the stop file, so there was no visible "stopped" and the panel kept saying a lease was live. Now:
  - New `src/native/windows-overlay.ps1` (WPF, `-STA`): a topmost transparent window over the whole virtual screen that draws **three gradient bands per monitor** (cyan → violet → pink → amber, slowly rotating and breathing) plus an "AI takeover · press <hotkey> to stop" badge on the primary screen; `WS_EX_TRANSPARENT | NOACTIVATE | TOOLWINDOW` keeps it click-through, non-activating and out of Alt+Tab.
  - The glow and the hotkey are **their own processes**, no longer attached to the UIA worker. They start with a desktop lease and end on stop, a panel stop, a worker crash or plugin unload. The window itself watches the stop file, the lease end in the heartbeat file and the parent pid, so an orphaned glow cannot survive (all three close paths verified live).
  - The hotkey no longer requires a live worker, and when `RegisterHotKey` fails (the combination is taken by another app) it falls back to a **`WH_KEYBOARD_LL` low-level keyboard hook**; status reports `register` / `hook` / the error. Both paths were verified with injected keys writing the stop file.
  - `control.status()` now consumes the stop file the hotkey writes, so the panel poll flips to "AI control stopped"; `computer_use` reports a worker killed by the hotkey as `stopped: true` instead of a crash.
  - The in-page `.ct-control-edge` is now only for `web_test` leases; a desktop lease is outlined by the native glow (the rim stays as the fallback when that window did not start). Tests 414 → **424**.
- **3.7.2**: `app_test` gains **`align`**: pass 2–20 selectors inside the panel (or `.ct-page`) plus a tolerance; it takes the mode of eight axes (left/right/top/bottom, centers, width/height) and lists every element outside the tolerance with its pixel delta. Geometry only — nothing is clicked and nothing moves. The tool schema adds `selectors` / `tolerance` (at least two selectors, 0–8px). The previous entry's count stays 414; this one only adds assertions.
- **3.7.1**: takeover indication now matches Trae — the overlay spans the viewport and a **full-frame edge** (business-accent border plus inner glow, not drawn after a stop) marks a live lease, while the pill shows "Press <hotkey> to stop". The **default stop hotkey moved from `Esc` to `Ctrl+Shift+E`**; a stored old `Esc` is migrated on read and any other custom key is kept. Buttons, audit and lease logic are unchanged. Tests 413 → 414.
- **3.7.0**: adds the **in-page rendering probe `app_test`** ("reference how Trae does web rendering tests … introduce a browserTab-style driver for the app's own webContents"). Trae's path drives its own BrowserView/webContents, so it needs no second browser and no mouse; this plugin applies the same idea to its own panel: the browser half holds a long-poll to `/compression-tiers/api/app-test`, and `app_test` queues one command on the host side (open / snapshot / read / styles / click / fill / wait / console) which the page executes inside `.ct-page` and posts back. `open` only calls the official `ctx.layout.selectPanel('compression-tiers')`, selectors must stay inside the panel root, `click` dispatches a DOM event and `fill` only writes input / textarea. No screenshot, no other host DOM, no host window control and no real mouse. The client reconnects with 0.8s → 15s backoff and every pending call is rejected when the plugin unloads. Tests 401 → 413.
- **3.6.2**: fixes `web_test` element screenshots capturing the wrong slice after scrolling. The clip was built from the viewport-relative `getBoundingClientRect()`, while `Page.captureScreenshot.clip` is in page coordinates, so a scrolled element captured whatever sat at the same offset from the top of the document (a 300x200 target came back solid red in a live probe). The clip now adds `window.scrollX/Y`, and clipped captures set `captureBeyondViewport: true` so an element taller than the viewport is captured in full; the live probe returns the green target after a 2400px scroll and a complete 300x1500 capture of a tall gradient. Modelled on Trae's screenshot clip calculation. Tests 400 → 401.
- **3.6.1**: fixes `memory_dream action:"review"` failing in the real host with `tool "memory_dream" returned invalid output: value is not lossless JSON`. The review rows wrote type-specific gaps as `undefined` (`importance` / `ageDays` on a merge, `similarity` on a retirement), and the host round-trips a tool result through JSON, where undefined keys disappear. Review rows now come from `proposalReviewRows()` in `src/memory.js`: every field is always present, missing numbers are `null`, and `key` / `drop` / `reason` were added for screening. Tests 399 → 400.
- **3.6.0**: **dreaming is proposal-first** ("make dreaming proposal-based and have the AI screen the merges and conflicts; strengthen forgetting and duplicate detection; skip knowledge synthesis for now"). A pass no longer changes an entry: it appends `merge` / `retire` / `conflict` proposals to `<project>/memory/proposals.jsonl`, one per target set, and `decideProposals()` is the only function that turns a proposal into a tombstone. The session agent screens through `memory_dream` (`propose` → `review` → `decide` with `approve` / `reject` / `keep`), a human through the proposal section on the Memory page, and the old `apply: true` is refused outright. Similarity now blends CJK bigrams, ASCII words and containment, with a numeric-disagreement guard; the forgetting score combines type weight, access and freshness against an age penalty, and rules, decisions and open promises are never proposed for retirement. Access is logged to `touches.jsonl`. No knowledge synthesis.
- **3.5.0**: the Backups page gains **Export importable archive**: sessions are written as a chat.deepseek.com export v3 ZIP (`manifest.json` + `chat_session_index.json` + `chat_sessions/<id>.json`) under the backup root's `import/`, ready for the experimental "DeepSeek session import" plugin. Turns map to `REQUEST` / `RESPONSE` / `THINK` and failed turns carry `FAILED`; limits are 1000 sessions / 512 MiB archive / 256 MiB per entry / 80-byte titles. It is a portable copy, not a restore path — lossless restore still copies the directory snapshot — and it runs on demand, never inside the scheduled backup.
- **3.4.0**: the recycle bin is now a **session-level entry point**, not a settings page (`sidebar.workspaces.session.menu.item` row + `sidebar.footer.action` entry + two `shell.overlay` surfaces), matching the upstream `dsh-plugin-session-purge`. The eighth panel page is gone (seven pages again); the plan / move / restore / empty routes and the three lists are unchanged, just rendered in the overlay. See [UI.md](UI.md).
- **3.3.3**: fixes `computer_use` not refusing the DSH window itself. The contract says the host window is off limits, but only `DenyPid` (this process) was enforced; the plugin runs in an Electron utility process, so the pid never matched the main process and a real `snapshot` read the host window. It now also passes `-DenyExe process.execPath` and the worker denies the whole DSH application by executable path (`Test-DeniedExe`, case-insensitive), reporting `denyExe` in status. Verified against a real worker: host hwnd → denied, Chrome hwnd → ok (4 nodes). Test count unchanged (assertions added to an existing case).
- **3.3.2**: fixes the Trash page failing in the real host. 3.3.1 read `ctx.sessionPersistence` directly, but Cordis throws `cannot get property "sessionPersistence" without inject` for a service the plugin never injected, so the page only showed "read failed". Both reads now go through `ctx.get()` (like the workspace registry and session services) and refuse with "no session root" when it is absent. The test fake is now a Cordis-strict Proxy (reading an uninjected property throws, services come only from `ctx.get()`), plus one dedicated strict-context case; tests 379 → 380. **All eight pages were walked in the installed 3.3.1 DSH Web GUI; the Trash fix needs 3.3.2 installed and a DSH restart before it can be re-checked.**
- **3.3.1**: contract and repository tooling only, no runtime change. `AGENTS.md` drops from 86,341 to 23,998 bytes (inside the 32,768-byte hard budget): the fact sources, the full text of the 28 rules, the verification requirements and the document index move into [FACTS.md](FACTS.md) / [CONSTRAINTS.md](CONSTRAINTS.md) / [VERIFY.md](VERIFY.md) / [INDEX.md](INDEX.md), leaving the table of contents, scope, one-line facts and rules, the verification entry point and page pointers on top. A new gate `npm run check:instructions` (`scripts/instructions.mjs`, a CLI and `test/instructions.test.js`, run by `npm test` and CI) enforces the byte and line budget, TOC-to-heading parity, every relative link and anchor, the delegated-page pointers and `docs/INDEX.md` registration; ten pre-existing dead links (eight in `HISTORY.md`, three GitHub anchors in the READMEs) are fixed along the way. See [CHANGELOG.md](CHANGELOG.md).
- **3.3.0**: a new **Trash** page and `src/session-purge.js`. DSH can archive a session but never delete it, so this adds deletion in two steps: move the session into a recycle bin (a directory rename, fully restorable), then the real deletion happens on the next DSH start or on demand. It removes workspace membership, the projection-cache record, the session directory and spill output, and never touches attachment bytes or the search index. A live session is stopped and evicted before its files move; orphan sessions (parent gone) get their own list. There is **no agent tool** — only a human click deletes. See [SESSION-PURGE.md](SESSION-PURGE.md).
- **3.2.0**: both live surfaces closed their P0/P1 gaps. `web_test` now hit-tests click / hover / drag first (covered, off-screen, hidden or `pointer-events: none` targets fail with the occluder and a next step; `force: true` is only for transparent layers), validates `fill` / `type` targets and writes through the native value setter, adds hover / drag / select_option / scroll / back / forward / reload plus `withSnapshot`, keeps one page per session (four by default, least recently used evicted) with per-session console / network buffers. `computer_use` window rows carry the process name, password managers and the Windows credential / UAC / lock / security surfaces are refused, move / drag / window (minimize, maximize, restore, close) are available, a near-black capture is retried from the screen and still-blank frames fail instead of being returned, snapshots skip pattern probing for off-screen or zero-box nodes, and `Rect.Empty` no longer breaks a snapshot. See [WEB-COMPUTER.md](WEB-COMPUTER.md).
- **3.1.0**: a new **Backups** page and `src/backup.js` copy `storages/workspace.json`, `sessions/**/session.v4.jsonl*`, the session projection cache, the global `AGENTS.md` and this plugin's `settings.json` to a directory **outside the DSH home** (default `%USERPROFILE%\Documents\dsh-harness-backups`). Every snapshot carries a `manifest.json` and the newest seven are kept; directory, interval (1–168 hours) and keep count are editable, the actions are save / back up now / open the directory. Credentials, profiles and browser data are never included. See [BACKUP.md](BACKUP.md).
- **License**: since 2.0.0 the whole package is **GPL-3.0-only** (it ports upstream GPL code); `1.10.3` and older are still MIT.
- **Uninstalling**: remove it from the plugin page. Managed component directories stay where they are; delete the directory to clean up completely.

A successful install is whatever the plugin page's `application` result and the panel / tools in a new session say — not the logs and not the download progress.

---

## Usage

### The seven pages

| Page | What it does | Single source of truth |
| :--- | :--- | :--- |
| **Tiers** | five buttons, one click writes every mounted preset compaction engine | `COMPRESSION` in `src/levels.js` |
| **Memory** | store health of the selected workspace, injected-index budget, promises, drift, proposals, plus three maintenance actions | that workspace's `<project>/memory/` (`entries.jsonl` / `quarantine.jsonl` / `proposals.jsonl` / `touches.jsonl` + the generated `MEMORY.md`) |
| **Rules** | the global rules edited as one file; the lower card edits the selected workspace's supplement (prepended to its `AGENTS.md`) | `<DSH home>/AGENTS.md`, `<DSH home>/storages/workspace.json` + each workspace's `AGENTS.md` |
| **Models and components** | status, download, re-check and the shared download root of six components, plus two local models | `COMPONENTS` in `src/components.js`, `MODELS` in `src/models.js` |
| **GitHub** | account, token scopes, device-code login, network probe | `gh`'s own storage (the plugin never reads credentials) |
| **Computer** | desktop-worker and web-test state, the control lease, the stop key and the recent audit tail | `src/control.js` (lease and stop file) |
| **Backups** | per-turn session copies (50 turns kept by default) plus manual full snapshots: directory, keeps, last result | `src/backup.js`, `backup` in `settings.json` |

Every action button is always rendered: when a condition is not met it is disabled with the reason in its `title` instead of disappearing. Below 720px of panel width the rail becomes a wrapping horizontal bar.

### Rules: global and per workspace

The global rules are written as one file to `<DSH home>/AGENTS.md`. Workspace rules only own a **managed block** which is prepended to the workspace's `AGENTS.md` (created when missing); everything below the block is preserved verbatim and is never shown in the panel. Both writes are atomic, strip a BOM, normalise CRLF to LF and keep a single trailing newline; the limit is 100,000 characters per write and exceeding it returns 413 instead of truncating. The system prompt only carries a 2,000-character summary of the newest rules.

The managed block only counts at the very top of the file: the fence must be the first non-empty line and the end marker must be a line of its own — mentioning the markers inside the prose does not count (this repository's own `AGENTS.md` mentions them twice). A half fence (start without end) is treated as an empty block and saving never creates a second start marker; a whole-line marker inside the supplement returns 400 and the file is not touched.

### Memory

The Memory page keeps **conclusions across sessions**, which is not the same job as compaction (rewriting this session's history). The store lives in the project, not inside the plugin directory: the selected workspace gets `<project>/memory/` with four append-only JSONL files (`entries.jsonl`, `quarantine.jsonl`, `proposals.jsonl`, `touches.jsonl`) and a **plugin-generated** `MEMORY.md` index. That index is what a session injects at start, and it has a hard budget of **200 lines / 25 KB** — going over it is reported as over budget instead of being truncated silently. A `MEMORY.md` without the plugin marker is moved aside once and reported, never silently overwritten.

Four tools read and write it, and `memory_write` only stores what a later session would otherwise re-derive: decisions and their reasons, rejected options, verified rules, failure root causes, promises, open questions. Every write passes three gates — an exact duplicate returns the existing entry instead of storing a second copy; a near-duplicate needs `supersedes` or an explicit `force`, decided by a **three-channel blend**: CJK-bigram Jaccard, ASCII-word Jaccard and containment of the shorter claim (each side needs at least five tokens), where a blended score ≥ 0.8 **or** containment ≥ 0.9 counts; two claims that both name numbers and share none ("cap 5000" vs "cap 8000") are kept apart; a claim that contradicts an existing rule must supersede it. `source: "external"` (web pages, asset stores, third-party PRs) only ever goes to quarantine: it can never become a rule or a decision and never enters the index. `memory_search` ranks by term and CJK-bigram overlap and logs a hit into `touches.jsonl` (used only by the forgetting score), while `memory_reconcile` reports overdue promises, missing evidence paths, expired entries, near-duplicates, conflicts, open proposals, retirement candidates and the quarantine.

**Consolidation is proposal-first (3.6.0)**: `memory_dream` no longer merges anything. Its default `propose` action only appends `merge` / `retire` / `conflict` proposals to `proposals.jsonl`, one per target set, and a rejected proposal is not offered again. The session agent calls `review` to read the open proposals (both claims, similarity, importance and the suggested keep side) and then `decide` with `approve` / `reject` / `keep` / `reason`; only an approval writes a tombstone (`merged` / `retired` / `conflict`). The old `apply: true` is refused with directions, and there is no auto-apply switch anywhere. Retirement candidates are ranked by the **forgetting score** — type weight (rule 3 / decision 3 / fact 2 / promise 1.5 / skill 1.2 / episode 1 / question 0.8) + access + a 180-day-half-life freshness term − 0.3 per started 90 days of age — and only entries older than 90 days with a score below 0.6, or past `expiresAt`, are proposed; rules, decisions and open promises never are. The whole path is deterministic and calls no model; paraphrases that swap every word can still be missed — the semantic version waits for a model endpoint.

The panel does these things: pick a workspace, show the health (entries, promises, index lines/bytes, drift, quarantine), trigger "Re-check / Propose", and accept or reject each open proposal in the proposal section. There is no rebuild-index button: every write regenerates `MEMORY.md` and the host repairs a missing or lagging copy while serving the read. Entries themselves are written only by the tools; the panel never invents one and offers no direct delete that bypasses the queue. The route is `GET/POST /compression-tiers/api/memory` (`index` / `propose` / `decide` / `reconcile`).

**Nightly dreaming (2.10.0, proposals only since 3.6.0)**: the bottom of the same card holds the schedule — enable / disable, interval hours (1–168, default 24), last and next run, and the last pass's workspace / new-proposal / open counts, with three always-rendered actions: enable·disable, save the schedule and propose now. The schedule lives in `settings.json` under `memory.dream`; once enabled the host half checks every five minutes (the first check runs 10 seconds after activation so it cannot compete with the engine reconciler), and one pass runs `dream(propose) + reconcile` over **every registered workspace** in turn. A broken project fails alone; the pass hands the event loop back between projects, so the panel's poll can show "running…" and the interval field plus "propose now" stay disabled until it ends. There is no cancel button (3.13.0): a pass just runs to completion, while the host route still accepts `cancel` for scripts and checks `shouldStop` only between projects. Each pass writes back `lastRunAt` plus a **bounded report** (≤50 workspaces, ≤8 KB: proposed / merge / retire / conflict / open / over-budget index / foreign index / evidence drift / overdue promises). The route is `GET/POST /compression-tiers/api/memory/dream` (`save` / `run` / `cancel`); the matching tool mode is `memory_dream` with `propose` + `all: true`.

### Local backups

Every workspace and session exists in exactly one place, `<DSH home>`, so deleting that directory deletes the data. Since 3.1.0 the **Backups** page copies the handful of files a restore actually needs to a directory outside it (default `%USERPROFILE%\Documents\dsh-harness-backups`). **Since 3.12.0 every completed turn copies just that session log** (the newest 50 turns per session by default), the full snapshot became the manual "Back up now" action, and the time schedule is gone:

| Content | Path (relative to `<DSH home>`) | When missing |
| :--- | :--- | :--- |
| workspace registry | `storages/workspace.json` | a run with no sessions at all reports "nothing to back up" |
| session transcripts | `sessions/<workspace>/<session>/session.v4.jsonl[.zstd]` (symbolic links skipped) | — |
| session projection cache | `storages/session_projcache/sessions/*.json` | — |
| global rules | `AGENTS.md` | counted as skipped |
| plugin settings | `compression-tiers/settings.json` | counted as skipped |

After `turn/end` — about 500 ms later — the host copies that session log to `<backupRoot>/turns/<workspace>/<session>/<stamp>-turn-<n>.jsonl[.zstd]`, keeping the newest **50** turns per session (1–200 configurable); the copy is retried while the log is still growing and ends up flagged `live: true`. A manual run writes one `backup-YYYYMMDD-HHmmss/` directory (staged as `.staging-*` and renamed whole, so a reader never sees half a snapshot). Its `manifest.json` records the source home, the plugin version, file and byte counts and each file's `sha256` / `mtime` / `live` flag. A session that is still growing while it is copied is retried twice and flagged `live: true` instead of failing the run. The newest **7** snapshots are kept by default (1–30 configurable); rotation only deletes directories whose name matches and whose manifest validates — everything else in the backup root is left alone. Nothing is compressed, uploaded or sent to a model.

The page only shows values, paths and results: the effective directory, the last snapshot, the last turn-copy time / error, the last snapshot result (ok / failed, files, size, pruned count, error count), the snapshot list, three inputs (directory / snapshot keep / turn keep) and five always-rendered buttons (turn on·off / save / back up now / open the directory / export import bundle). Settings live in `settings.json` under `backup`; there is no time schedule and no "next run", and the actions are `save` / `run` / `export` / `open`. The directory must be an absolute path outside the DSH home: a value inside it is rejected with 400 by the route and falls back to the default on read.

**Not backed up**: `.credentials.yaml`, `profiles/`, Chrome or any browser data, and the code or files inside a workspace. Restore steps, the manifest format and the limits are in [BACKUP.md](BACKUP.md).

### Import-ready export (for "DeepSeek session import")

3.5.0 adds an explicit **Export importable archive** action on the Backups page: sessions are written as a **chat.deepseek.com export v3** ZIP (`manifest.json` + `chat_session_index.json` + `chat_sessions/<id>.json`) under the backup root's `import/`, named `deepseek_data-<time>.zip`. Enable the experimental "DeepSeek session import" plugin, then use the upload arrow next to "New session" to bring the conversations into any workspace.

- Mapping: user turns → `REQUEST`, assistant text → `RESPONSE`, reasoning → `THINK`; failed or blocked turns carry `status: "FAILED"` (the importer shows them as error rows and keeps them out of context). Tool calls, attachments and compaction history are dropped.
- The importer's limits are enforced: ≤ 1000 sessions, ZIP ≤ 512 MiB, ≤ 256 MiB per entry, titles cut to 80 bytes; an over-limit run reports the numbers and writes nothing.
- **It is not a restore path**: workspace binding, cwd, model selection, tool calls and attachments are lost. Lossless restore still means copying the directory snapshot (`backup-*/sessions/...`) back into `<DSH home>/sessions/`.

### Trash: two-step session deletion

DSH can archive a session but never delete it. Deletion is a **session action**, so its entry points follow the session (like the upstream `dsh-plugin-session-purge`) instead of living in the plugin settings panel:

- **Session “…” menu**: one extra row, **Delete session**, placed after the host archive row. It shows a confirmation first (directories to move, live badge, subagents optionally unticked).
- **Sidebar footer entry**: **Recycle bin** with the pending count. It opens the bin overlay, which lists only sessions that were **already moved into the bin** (restore / delete now) plus orphans, with Empty the bin / Refresh. There is no trash page in the panel rail.

1. **Move to the bin**: the session's running work is stopped, its in-memory store entry is detached (which releases the Windows write handle immediately), it is removed from every workspace's membership (this is what makes the sidebar row disappear), and then the whole session directory is *renamed* into the bin. Not one byte is deleted, so this is fully reversible.
2. **Real deletion**: happens on the **next DSH start** (the plugin scans the bin when it activates) or from the bin overlay ("Empty the bin" / "Delete now"). It removes the session directory, the projection-cache record, spill output, workspace membership and the archive / pin flags.

The overlay has two lists: **waiting to be deleted** (restore / delete now) and **orphans** (hidden sub-sessions and forks whose parent is gone — the sidebar has no entry for them any more, so they are handled here). Since 3.16.3 it no longer draws a "sessions you can delete" list: a session that still exists in DSH is never shown as a bin row — delete it from its own “…” menu. The bin lives at `<DSH home>/compression-tiers/session-trash/`.

**Not removed**: attachment bytes (content-addressed and shared across sessions) and the derived search index (it reconciles itself). There is **no agent tool**: a model cannot delete a session, only a human click can. After a restore, restart DSH once before chatting in that session again (the runtime and page state are built at start-up). Details, routes and safety gates are in [SESSION-PURGE.md](SESSION-PURGE.md).

### Palettes: 深空黑曜 in the dark, 白昼冷晶 in the light

The appearance page was removed in 2.8.2: no palette picker, no "follow the host", no motion tier and no optics switch. There is one skin pair, and DSH's own dark / light switch decides which half is used, live:

| Theme | Attribute | Canvas | Accent | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **深空黑曜** | `body[data-ds-dark-theme]` | `#0A0A0C` | `#6F9BFF` | used on DSH's dark theme: near-black slate with an indigo accent |
| **白昼冷晶** | default (light) | `#F4F7FB` | `#2563EB` | used on DSH's light theme: upstream Obsidian Prism's white (`#F4F7FB` ground, `#FFF` cards, `#2563EB` accent) |

The skin goes through the host's official theme service (`overrideTokens`): the panel page, the dock row and the portal menus each keep their own token set, and the whole set is layered onto the host theme so the sidebar, bubbles, input card, menus and code blocks repaint together. An old `appearance` block (including the 2.0.0 `warm` / `alabaster` ids) is dropped on read and does not affect the upgrade.

### Theme art

Tokens alone leave host surfaces flat, so a layer of art is drawn with **semantic anchors**: smoked 16px user bubbles (2.2% sheen, 1px stroke, inner highlight, deep shadow), a 1.5px accent-to-violet bar on quotes, an 84%-wide hairline gradient for `hr`, 6px slim scrollbars and a 3% sheen on the input card; body text line-height opens up to 1.72. Every selector uses DSH's own semantic attributes (`[data-conversation-region]`, `[data-message-bubble]`, `[data-composer-card]`, `[data-conversation-scroll]`) and never a hashed class name — where it does not match, nothing happens.

**The conversation floor no longer carries a glow**: 3.15.0 removed the static linear gradient and the composer-seat `::before` copy, along with the `--ct-glow-height` measurement code. The conversation background belongs to the host again; the stylesheet has no background canvas, no frames and no animation. The input card and its mask still belong to the host: the card stays opaque and content is clipped above it.

The art layer is always on since 2.8.2 (there is no optics switch any more). While it is on, the host's pale stats row (`[data-composer-stat]`) and the `○ 5%` context ring in the composer dock (`aria-haspopup='dialog'`) are hidden — those numbers already live in the vial popover.

### The models and components page

One card holding two lists: six managed components on top, three local models below. Each row is name + pinned version, state, and three buttons at the trailing edge (download, re-check, open folder); no path is printed on the row (progress with its live speed, binary names with their source, and errors stay), rows are not cards, and a row whose status has not arrived still renders with disabled buttons. **Opening the folder is a host action**: the page only sends an id, the host resolves the folder from the managed layout (`<toolsPath>/<id>`, `<root>/models/<id>`) and checks that it exists — the button is disabled with a reason until then, and a path coming from the page is never executed (a page cannot start Explorer, and should not open arbitrary paths). The download root (`toolsPath` in `settings.json`) sits below the list; migrating it takes an absolute path, moves all six components together, and returns 409 while any download is running.

There are three local models:

| Model | Source / license | Size | Location |
| :--- | :--- | :--- | :--- |
| **FLUX.2 [klein] 4B** (4-step distilled) | [`black-forest-labs/FLUX.2-klein-4B`](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B), Apache-2.0; the [official ModelScope mirror](https://modelscope.cn/models/black-forest-labs/FLUX.2-klein-4B) has the same paths and bytes | 18 diffusers files, about **15.98 GB** | `<root>/models/flux2-klein-4b` |
| **DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic** (GGUF Q4_K_M) | [`mradermacher/…-GGUF`](https://huggingface.co/mradermacher/DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic-GGUF), Apache-2.0; no ModelScope mirror | one GGUF, about **5.78 GB**, fits an 8 GB card | `<root>/models/deepseek-v4-pro-qwen3.5-9b-heretic-gguf` |
| **Qwen4-35B-A3B-Uncensored** (GGUF IQ4_XS) | [`benthecarman/…-GGUF`](https://huggingface.co/benthecarman/Qwen4-35B-A3B-uncensored-GGUF), Apache-2.0; no ModelScope mirror | one GGUF, about **30.3 GiB** (20.5B Engram included), needs 32 GB of RAM | `<root>/models/qwen4-35b-a3b-uncensored-gguf` |

FLUX fetches only the diffusers minimum set (transformer, both text encoders, VAE, tokenizer / scheduler / configs); the duplicate single-file transformer and the three preview images in the repository are skipped. DeepSeek fetches only the Q4_K_M GGUF; the repo's mmproj, F16 and larger quants are skipped, so these are text-only weights. Qwen4 fetches only one IQ4_XS file; its Q2_K / Q4_K_M / Q5 / Q6 / Q8, mmproj and MTP files are skipped. It needs a llama.cpp build with Qwen4 support (mainline since `ggml-org/llama.cpp#33626`), and an 8 GB card relies on MoE expert offload. Each file downloads with HTTP Range resume — a `.part` survives a failure and continues next time, and only a complete file is renamed into place, which is why there are exactly three states: missing / partially downloaded / installed. The route is `GET/POST /compression-tiers/api/models`; only one download runs at a time and a second click returns 409.

Endpoints are tried **ModelScope first, then the `hf-mirror.com` mirror, then `huggingface.co`**: `huggingface.co` is unreachable on most networks in mainland China (the first release only knew it, which is where `fetch failed (gave up after 4 attempts)` came from); `hf-mirror.com` connects but redirects large files to `cas-bridge.xethub.hf.co` at about 150 KB/s measured (a day for 15.98 GB); ModelScope carries an official BFL mirror with the same 18 files, the same paths and the same bytes, measuring 33–38 MiB/s on the same machine. The DeepSeek GGUF has no ModelScope mirror, so it falls through to `hf-mirror.com`; neither does the Qwen4 repo, and 30.3 GiB at about 150 KB/s takes days, so point `DSH_HF_ENDPOINT` at a faster mirror when needed. The `.part` is shared across endpoints. Set `DSH_HF_ENDPOINT` to prefer another mirror. When every endpoint fails, the row's error names **each host and its reason** instead of a bare `fetch failed`.

### Local inference: the local model inside DSH's picker

Below the model list the same card carries a **local runtime** block: a state line (service state · endpoint), the provider line (`local-llama` · model alias), a registration line (**Registered with DSH** / not registered · settings entry · the model id the route actually answers), an error line, the last six log lines while the service is in error, and six always-rendered buttons: **Start local server / Stop local server / Re-check / Test chat / Register with DSH / Remove registration**. Anything unavailable is disabled with the reason in its tooltip. Since 3.18.0 the block renders once per `LOCAL_MODELS` spec: the 9B on `local-llama` (11435) and Qwen4 on `local-qwen4` (11436, fixed 32768 context, `--n-cpu-moe 99`, q8 KV, no DRY). Only one server fits the 8GB card, so starting one stops the other; both providers stay registered, so both models are selectable.

- **The service belongs to the plugin.** Starting it spawns `llama-server` per spec: the 9B on `127.0.0.1:11435` (`-c <window>`, `-ngl 99`, `--alias deepseek-v4-pro-qwen3.5-9b-heretic`, `--repeat-penalty 1.1`, `--repeat-last-n 256`, `--no-context-shift`) or Qwen4 on `11436` (`-c 32768`, `--n-cpu-moe 99`, `-fa on`, q8 KV, `--repeat-penalty 1.0`), and waits until `/v1/models` reports that alias; stopping it, unloading the plugin or closing DSH ends the process, so no orphan keeps the GPU busy. The binary is not shipped: `llama-server` is looked up on PATH (`winget install llama.cpp` works), and the panel says so when it is missing instead of downloading another ~200MB runtime.
- **64k context by default, and adjustable.** The 8192 of 3.16.0 could not hold even one request: DSH's system prompt plus tool schemas is ~17,900 tokens, which llama-server rejected with `exceed_context_size_error`; the 32768 default of 3.16.1 is too small for the other half of the story — the official compactor reserves 65,536 tokens of headroom and refuses a route whose window is smaller, so automatic compaction never ran. Since 3.16.4 the default is `-c 65536`, and a stored 32768 migrates to it on read (any other value is kept). To change it edit `local.contextWindow` in `settings.json` (8192–131072) and **restart the local server** (`-c` is a process argument). The panel's state line shows the current window, and the registered route follows it. Measured on this 8 GB card: 32k loads and processes a 16k-token prompt in 12.3 s; 64k also loads (KV spills to host memory, slower).
- **The local model compacts too, so long chats stop looping.** The official `dsh-compaction-basic` threshold is `min(window × tier ratio, window − output reserve − 65,536)`, and a window smaller than that 65,536 headroom makes it reject the route outright (`TargetPressureConfigError`, warned once) — which is why context used to grow to the window edge, llama-server truncated the history, and the model started repeating itself. The plugin now writes a local-only `modelPolicies` headroom (4,096–24,576, derived from the window; at 65,536 the standard tier fires at **32,768 tokens** and keeps ~9,175 verbatim — the output reserve became 8,192 in 3.16.11), the `[context]` line reports the same budget, and `compression_tiers` `routeLines` can still override it. The spawn adds `--repeat-penalty 1.1` / `--repeat-last-n 256` plus DRY sampling (`--dry-multiplier 0.4` / `--dry-base 1.75` / `--dry-allowed-length 3` / `--dry-penalty-last-n 1024`) against long-chat looping and `--no-context-shift` so the server never silently drops the oldest turns — overflow must surface as an error for DSH to shrink the history instead of showing the model a headless fragment. Restart the local server for these to take effect.
- **Registration goes through the official settings service.** A DSH provider route *is* the configuration of the official `llm-pi-ai` entry, so the plugin writes exactly `providers['local-llama']` / `providers['local-qwen4']` (one provider per local model) — a second `llm-pi-ai` instance cannot work (every instance declares the whole catalog directory and the second one hits `DUPLICATE_DIRECTORY`). It is idempotent, never overwrites a profile you edited, re-reads the live registry after writing, and reports failure instead of pretending success. Removal unsets one path and leaves every other provider alone.
- **Thinking is DSH's own reasoning control.** The reasoning row in the model menu (the same row this plugin injects its slider into) offers **Off / High** for the local model: Off sends `enable_thinking: false` into the llama.cpp chat template — measured on this GGUF, "2+2" drops from 29 tokens with `reasoning_content` to 2 tokens without it — and High reasons first. **3.16.11 defaults to Off**: thinking-on multi-turn chats start re-planning the same answer in `thinking` from turn 3 and return an empty answer once the budget is gone, while the thinking-off seven-turn run showed no repetition at all; pick High in the menu when you want reasoning. No extra panel switch, no server restart.
- **Automatic, but only from a request context.** The settings write runs inside the config editor's HMR transaction, which cannot be nested inside composition — so the automatic attempt rides on `GET /compression-tiers/api/models` and requires a complete GGUF, `local.autoRegister` not `false`, and a 60-second cooldown. "Test chat" streams through the official `ctx.llm`, i.e. the same path a session uses.

> Measured on an 8 GB card: `-ngl 99` with an 8192 context fits this Q4_K_M, and a cold start plus the first reply took about 10 seconds.

### The row above the input

`conversation.input.dock` is the full-width slot right above the input card, and the plugin registers `compression-repo` there:

- **vial trigger**: the current occupancy percentage; opens the context vial popover;
- **repository pill**: binds an online repository to the current session, which is where `github_push` publishes by default. It renders in a blank session too, and its menu opens upward;
- **status note**: one line to the left of the pill while the repository list is loading or a binding failed to save.

The slot sorts rows by `order` ascending (small on top) and the principle is **native UI that belongs next to the input card comes first, plugin surfaces after**: the agent's task list (`todo`, order 0), worktree progress (5), goal bar (10) and queue (20) all hug the input card, and this row takes `order: -1000` to sit above all of them. Top to bottom is therefore always **repository row and vial → task bar → input card**.

The liquid in the vial is not an image: the ported `vial-core.js` runs a 24-node shallow-water simulation on a 96×220 canvas, so the surface sloshes when you tilt or open the popover. Menus open upward by default and only flip down when there is less than 200px above and more below; ↑ / ↓ / Home / End / Enter / Esc all work.

### The usage board of a blank session

The local usage board only floats up when the host itself flags the session as blank (`session.blank`, i.e. no message yet): there is no `contextPressure` then, and the vial is not rendered at all. A session with history **never draws the board** — not even while switching, before the new projection arrives — so it cannot flash and cannot push the host block down. The board follows the upstream Studio home bento card:

- **Placement**: the card is portalled to `body` (`.ct-heat-layer`, `position: fixed`) and placed from the measured chat and composer rectangles — centred on the chat area, bottom edge 16px above the composer's top edge; on a short window it shrinks from 900 down to 360px rather than covering the host's greeting. **The row above the input is not rendered at all in a blank session**, and the input card stays at the bottom;
- **the block moves down with it**: the host centres "greeting + quick buttons + input card" in the chat area; in a blank session it is pushed to the bottom (24px above the chat area's bottom) while the board keeps the host's **original** seat, so only that block travels. The shift is controlled by `body[data-ct-blank='on']` plus one CSS variable, and both are removed with the first reading;
- **two columns**: left "activity trail" (header row → full-width grid → hairline → big total + one line of summary), right "model usage" (one 5px track per model, percentage, session count); below 660px the columns stack;
- **header row**: "activity trail" on the left, the 7d / 30d / all range tabs on the right — switching refetches and rescales the intensity against the window's peak;
- **grid**: 26 weeks × 7 days, 182 cells, column-major (one column per week, Monday through Sunday, Monday-aligned); days after today and days outside the window stay blank; columns share the card width and cells scale into squares;
- **five intensity steps**: one cell per **local day**, coloured by the log of that day's tokens against the window peak, five steps; days with no usage get a faint base. Hovering floats a glass capsule with the date and "tokens · sessions";
- **model usage**: each session is bucketed by the model it last used (the cache only has `modelSelection.val.lastUsed`, which is why the card says "by session"), up to six rows by share;
- **read-only data**: it reads the host's own `<DSH home>/storages/session_projcache/sessions/*.json`; a session's tokens are `uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens`, bucketed by the local day of `identity.createdAt`. Broken JSON and sessions without a usage row are skipped, a missing directory is an empty grid — **no invented zeros and no fake data**;
- **route**: `GET /compression-tiers/api/usage?range=7d|30d|all` returns the grid and the summary per window; the client caches each window for 60 seconds.

### The reasoning slider inside the official model menu

The model button in the composer opens the official model menu: two rows at the root (model / reasoning effort) and, below them, the rail this plugin injects.

- Drag the rail, click a level, or press ↑ / ↓ / Home / End: the write happens immediately and both the official row and the trigger's subtitle update;
- level names (off / low / high / max …) come from the host with the model — the plugin neither translates nor hard-codes them;
- geometry follows the reference plugin [`dsh-codex-effort-slider`](https://github.com/Microqian2th/dsh-codex-effort-slider): a 28px capsule rail, a white knob as tall as the rail, 3px level dots, the fill ending at the knob's centre; past the middle level the rail "powers up" — a violet nebula covers the filled part, a sweep crosses it and 22 star motes drift across, brightest at maximum;
- while writing, the rail goes busy and locks; a rejected write (the session is held by a writer, say) prints the reason under the rail and the knob returns to the level the host confirmed.

Mounting is fail-open: no `modelDirectories` service, a model without `reasoning.efforts`, a single level, a closed menu or a rejected write all leave the official menu exactly as it was. The anchors are semantic only (`aria-haspopup="menu"` + `aria-controls` to find the menu, a `role="menuitem"` row whose leading label reads "reasoning effort", `[data-composer-card]` to decide ownership) — never a hashed class name.

### Web testing and computer control

3.0.0 adds two live surfaces that share one control lease, stop key and audit trail:

- **`web_test` (the mouse stays put)**: an isolated headless Chromium is driven over the DevTools Protocol. `snapshot` returns the accessibility tree with `ref`s; click / hover / drag / fill / select / type / read act on those refs (selector, text and coordinates remain as fallbacks), and scroll, back / forward, reload, wait, evaluate, screenshot, console and network are available. Input goes through the browser's own pipeline, so the real cursor and the foreground window never move. **Actionability is checked before input**: a target that is covered, outside the viewport, hidden or `pointer-events: none` fails with the occluder and a next step instead of silently clicking whatever sits on top (`force: true` is only for transparent layers that forward pointer events). `fill` / `type` refuse non-text targets and write through the native value setter with `input` / `change` events; `select_option` needs a native `<select>`. Each session gets its own page (four by default, least recently used closed) and its own console / network buffer. `open` accepts only http(s), `about:blank` and `data:text/html`; the browser closes after 10 idle minutes. Screenshots land under `<DSH home>/compression-tiers/web-test/shots/` and are also returned as image blocks when the host has an `attachments` service.
- **`computer_use` (Windows)**: UI Automation lists windows, snapshots a control tree and clicks / hovers / drags / sets values / scrolls by element id, and can minimize, maximize, restore or close a window; real mouse and keyboard are the fallback when no element can be addressed. The worker is a persistent Windows PowerShell 5.1 process; element ids belong to the latest snapshot. Window rows carry the process name, password managers and the Windows credential / UAC / lock / security surfaces are refused, and the DSH host window is refused by pid. Screenshots use `PrintWindow`; a near-black frame is re-captured from the screen and still-blank frames are reported as failures instead of being handed back as a picture.
- **Human takeover (a screen-wide hint since 3.8.0)**: the Computer page in the panel and the floating pill stop both surfaces; the stop key defaults to **`Ctrl+Shift+E`** (configurable to a combination such as `Ctrl+Alt+Q`). A desktop takeover lights a **native gradient glow around the whole screen** with a "press <hotkey> to stop" badge, visible in any other application (a topmost transparent WPF window over the virtual screen — click-through, non-activating, out of Alt+Tab); a `web_test` lease still uses the in-page rim. Stop clears the lease, closes the web browser, ends the UIA worker and the glow, and the turn must not retry; resuming is panel-only and the agent has no resume action. The hotkey process is independent of the UIA worker and falls back to a low-level keyboard hook when `RegisterHotKey` is taken by another app. Every action appends one audit line (up to 500).
- **Settings**: `computer.stopHotkey` / `leaseMinutes` / `audit` and `webTest.headless` / `timeoutMs` in `settings.json`.
- **Limits**: Windows only for desktop control; no macOS / Linux, VM or remote-desktop isolation, OCR or vision grounding. Web testing does not switch iframes or handle uploads/downloads, native HTML5 drag-and-drop may need the page's own support, and the protected-application list has no "allow anyway" switch. Full mechanics in [WEB-COMPUTER.md](WEB-COMPUTER.md).
- **Verification**: `npm test` covers the lease, the pure web functions and per-session pages, the computer formatting and the blank-frame decision; a live run on this machine confirmed the occlusion refusal and `force` re-check, `select_option` / `hover` / `scroll` / `drag` / back-forward / two-session pages, stale refs, and screenshot without moving the cursor, plus UIA window rows with process names, the protected-target refusal, snapshot and `PrintWindow` capture. **The panel and the floating pill have not been re-checked in an installed DSH window.**

### Video, audio and subtitles (`media`)

3.14.0 adds `media`: it turns a video into the two things a model can read — **timestamped text** and **frames taken on demand**. The whole video is never pushed into context: ffprobe probes it, a download happens only when needed, and the agent picks the exact moments; a second question about the same video reads the cache.

- **Four ways to take frames**: `at` with one or more exact times (a single frame is one time), `start` / `end` plus `fps` for any range at an adjustable rate (0.1–10), `count` for an even sample, and `scene` for a shot-change threshold (falls back to an even sample and says so when nothing is detected). Defaults: 24 frames per call (max 48), 1280 px wide, so the visual-token budget stays bounded.
- **Frames come back to the conversation**: each frame is an image attachment, and the text lists the same order as `[HH:MM:SS.mmm] path`; the model sees the picture, the agent cites the timestamp.
- **Online video**: Bilibili, YouTube and direct media URLs go through yt-dlp (managed copy pinned to `2026.11.23`, SHA-256 checked, `--version` probed, atomic swap; a PATH copy also works). `download` transfers in the background and `status` reports progress; defaults are 720p, 30 minutes, 2 GB, and live streams are refused. Without yt-dlp, a direct media URL still falls back to ffmpeg.
- **Subtitles first**: `subtitles` covers `list` / `fetch` / `extract` / `read` for online tracks, embedded tracks and local `.srt` / `.vtt` / `.ass`; `fetch` downloads no video. Use `transcribe` only when no trustworthy track exists.
- **Audio and transcription**: `audio` extracts 16 kHz mono audio; `transcribe` chunks it into the official local SenseVoice provider (the `voice-input` bundle) and writes `.txt` / `.srt` / `.json`. One call defaults to 10 minutes (max 60); the provider returns whole-recording text, so SRT timestamps are chunk-level (coarse) and the result says so.
- **Boundaries**: only http(s) URLs and local paths; `file:` / `data:` / `ftp:`, URLs with credentials, localhost and private networks are refused; **no browser cookies, no login / paywall / DRM bypass**. Bilibili 1080p, YouTube reachability and the speech model download depend on the platform and network; failures carry the reason. The cache lives under `<DSH home>/compression-tiers/media/`; `cleanup` removes cache entries, never the original file.
- **Install**: ffmpeg from the Models & components page; yt-dlp with `media action=install target=yt-dlp`; speech needs the official voice-input bundle enabled in the plugin settings (about 239 MB on first use). `media status` names what is missing.

Full parameters, cache layout, troubleshooting and verification: [MEDIA.md](MEDIA.md).

### The twelve agent tools

| Tool | What it does |
| :--- | :--- |
| `compression_tiers` | reads or switches the tier; per-route `headroomTokens` overrides are accepted (`provider model headroom [retain]` lines) |
| `compression_context` | reads the live occupancy, this tier's threshold and the remaining room; the `[context]` line at the end of a conversation carries the same numbers |
| `compression_compact` | queues one manual compaction that runs after this turn; it does **not** start another round by itself (the session waits for you afterwards); a message you send meanwhile cancels the queue |
| `github_push` | publishes the current workspace: probe → secret scan → 60-second push → failure classification; a secret hit blocks the push unless a human confirms with `force: true` |
| `memory_write` | stores one project memory behind three gates: exact dedupe, near-duplicate supersede, contradicting-rule replacement; external sources go to quarantine |
| `memory_search` | deterministic term / CJK-bigram search over the store, filterable by kind and scope, quarantine excluded by default |
| `memory_reconcile` | read-only health check: overdue promises, index budget, evidence drift, expired entries, duplicates, conflicts, quarantine |
| `memory_dream` | proposal-first consolidation: `propose` only writes merge / retire / conflict proposals (no entry changes), `review` lists the open ones, `decide` with `approve` / `reject` / `keep` is what writes tombstones; `all: true` proposes across every registered workspace |
| `web_test` | headless CDP web testing: open / snapshot refs / hit-tested click, hover, drag / fill, select / scroll, back-forward-reload / read / screenshot / wait / eval / console / network; the real mouse does not move and every session gets its own page |
| `app_test` | in-page rendering probe: drives this plugin's own panel inside the DSH page (open / snapshot / read / styles / click / fill / wait / align / console), no mouse and no other host UI |
| `computer_use` | Windows UIA desktop control: list windows with process names / snapshot / element click, hover, drag, set value, key / scroll / window minimize, maximize, restore, close / screenshot / wait; protected applications are refused and the stop key interrupts |
| `media` | video / online video (Bilibili, YouTube, direct URLs) / GIF / subtitles / audio: probe, background download, single frame or arbitrary range at an adjustable fps, scene changes, subtitle list / fetch / extract / read, audio extraction and local SenseVoice transcription; frames return as image attachments and the cache is removable |

Manual compaction always yields to a human: speaking cancels the queue, and a compaction that is already running is not interrupted — it just does not inject a resume message afterwards. Multiple repositories are handled by the agent calling `github_push` in each session; the plugin has no repository list and no push button.

---

## The five tiers

| Tier | Auto trigger | Verbatim tail | Positioning |
| :--- | ---: | ---: | :--- |
| `gentle` | 80% | 20% | the official default; the most expensive, the latest |
| `light` | 70% | 18% | one step earlier than the official default |
| `standard` | 60% | 16% | **default** |
| `aggressive` | 50% | 10% | cost first |
| `max` | 40% | 6% | the cheapest |

The official threshold formula is kept verbatim: `floor(min(W × thresholdRatio, W − O − 65,536))`, with a verbatim tail of `(W − O) × retainRatio`. The panel and the vial display the same formula, and `0.80` is the most expensive tier, not the middle one.

---

## Managed components

The six managed components live under one configurable root. The first four are executables: a copy on the system PATH is detected, the managed copy wins, and it is prepended to this process's PATH (the system environment is never touched). The last two are source trees — no executable, and therefore no PATH entry.

| Component | Managed source | Location | PATH directory |
| :--- | :--- | :--- | :--- |
| GitHub CLI | `cli/cli` release, pinned `2.76.2` | `<root>/gh` | `<root>/gh/bin` |
| git | MinGit, pinned `2.56.1` | `<root>/git` | `<root>/git/cmd` |
| ffmpeg / ffprobe | gyan.dev essentials (floating release) | `<root>/ffmpeg` | `<root>/ffmpeg/bin` |
| Python | python-build-standalone, pinned `3.11.18+20261110` | `<root>/python` | `<root>/python`, `<root>/python/Scripts` |
| ComfyUI | `Comfy-Org/ComfyUI` archive, pinned to tag `v0.46.0` | `<root>/comfyui` | none |
| ComfyUI MCP | `Comfy-Org/comfy-mcp` archive, pinned to commit `6c43880` | `<root>/comfy-mcp` | none |

- **Downloads**: HTTP Range resume, a 20-minute timeout, automatic retries with exponential backoff, and a "no new bytes for 60 seconds" rule that treats a half-open connection as a dropout (so the progress bar can never freeze at one number); extraction happens in `<root>/.staging/<id>` and every build self-checks first (executables run `--version` / `-version`, source trees look for `main.py` / `pyproject.toml`), after which the whole tree is swapped atomically — on failure the old copy is restored and the `.part` is kept.
- **Source trees download only**: the result is two trees you can inspect and take over yourself; the plugin creates no venv, installs no torch and never launches ComfyUI — `<root>/comfyui/main.py` and `<root>/comfy-mcp/pyproject.toml` are the proof of installation. GitHub's `/archive/<ref>.zip` wraps the repository in an extra `ComfyUI-0.46.0/` directory, which is stripped so the install directory is the repository root.
- **Windows locks**: the swap goes through `moveIntoPlace()` — rename with backoff and, if that still fails, a copy — so a binary still being scanned by antivirus no longer turns into `EPERM`.
- **Download root**: `toolsPath` in `settings.json` (empty means `<DSH home>/compression-tiers`). Migration takes an absolute path only, moves all six components together, returns 409 while a download runs, refuses an existing target, degrades to copy-then-delete across volumes and rolls the target back (keeping the source) when a copy fails halfway, so the next attempt is still possible.
- **Routes**: `GET/POST /compression-tiers/api/components` (read the six rows / `{id, action:'download'}` / `{id, action:'open'}`) and `GET/POST /compression-tiers/api/tools` (read the root / `{action:'migrate', path}`).
- **Boundary**: the managed sources for gh / git / ffmpeg / Python are Windows-only; Linux and macOS only probe PATH and report "unavailable on this system". The ComfyUI and MCP archives are platform-independent and install on both.

---

## Internals

<details>
<summary><strong>Halves, vial physics, thresholds, palette plumbing and safety boundaries</strong></summary>

**Version `3.16.10`** changes neither the host's compaction algorithm nor the `compaction-basic` row on the host plane; it works only through official slots, official projections and the preset scope:

- **Two halves, Host and Client**: `index.js` registers the twelve tools, the system-prompt summary, the HTTP routes and a reconciler that syncs the tier into the compaction engine inside the preset scope; `client.js` renders the sidebar panel and the row above the input using only `ctx.slots`, `ctx.locale`, `ctx.effect` and theme tokens. The panel imports no host client package — dropdowns, menus and buttons are all self-drawn.
- **The ported module loads as a plain `<script>`**: `vial-core.js` (about 75 KB) is the upstream 1.0.8-beta.1 script served from the same-origin route `GET /compression-tiers/vendor/<name>` (a whitelist of exactly this one file name, `text/javascript; charset=utf-8`, `cache-control: public, max-age=3600`, with `?v=3.11.6` in the URL so a stale cache cannot outlive a release). That keeps the UMD body out of `client.js` and avoids `eval`. After the 2.4.6 horizon renderer and the 2.5.0 companion rig were removed, the whitelist went from three names to one.
- **The vial is physical**: `vial-core.js` exports `createWaterVialPhysics` and `mountPhysicalWaterVial`, running a 24-node shallow-water simulation with damping and surface tension on a 96×220 canvas; the host drives RAF and `step(dt)` and stops redrawing when `isSettled()` is true. The fill ratio and the threshold tick are computed by the panel from the official formula — the physics layer knows nothing about tokens.
- **Numbers come from official projections**: occupancy and window from `useProjection('contextPressure')`, the three-part split from `useProjection('contextBreakdown')`. With no reading at all (before the first message of a new session) the vial is not rendered — the host does not paint its own `ContextMeter` then either, so there is no dead grey "—". The popover environment (port, theme, `reducedMotion`) is passed in by the client; the ported module reads no host globals.
- **Repainting has two legs**: the plugin's own panel, dock and popovers use the tokens declared on `.ct-skin[data-palette='…']` (so the host UI is unaffected and the plugin still has a skin when the theme service is missing); the whole DSH interface is repainted by layering `ctx.theme.overrideTokens('compression-tiers', tokens)`, which the host writes as inline CSS variables on `<body>`. Every token must be a `{ light, dark }` pair (the service deliberately rejects bare strings) and both modes must be complete — that is exactly how the skin follows DSH's light/dark: the host picks which half to use.
- **A palette only covers its own root**: `.ct-skin[data-palette='…']` is declared on the panel page, the dock row and portalled menus, so those values never leak into the host UI; `host` is the empty set and leaves the official theme alone. Both palettes carry two local token sets: the default block is what a light host sees, and `body[data-ds-dark-theme]` (the attribute the host's own theme presenter writes) switches to the dark one. `color-scheme` is not written here — `html` already has the host's.
- **The skin never flips the user's theme**: 2.0.0 used to set the host appearance preference to dark when a dark palette was picked; 2.2.0 removed that write, because each palette carries both modes and follows the official theme instead.
- **The art layer only speaks semantic attributes**: `applyOptics()` writes `data-ct-palette` / `data-ct-art` on `<body>`, every art rule in the stylesheet starts with `body[data-ct-art='on']`, and the selectors use only DSH's own `[data-conversation-region]`, `[data-conversation-scroll]`, `[data-message-bubble]`, `[data-composer-card]`, plus the conversation's `hr` and `blockquote`. No match, no effect; no hashed class names.
- **The slider hangs off the official row and writes through the official path**: the client injects `modelDirectories`, reads `groups[].models[].reasoning.efforts` from `store.getSnapshot()`, writes with `directory.select({ provider, model, reasoningEffort })` and follows the official row through `store.subscribe()`. The DOM bridge uses semantic attributes only and identifies the row by its label rather than its position (with exactly two rows in the root pane the official layout is the fallback; with more rows and no label match it injects nothing). The directory is re-resolved on demand — `directoryFor()` throws before the session scope is ready, so it retries with 60 / 240 / 540 / 960 / 1500 / 3000ms backoff — and a replaced instance means dropping the old subscription and subscribing again. A rejected write prints the reason under the rail and returns the knob to the level the host confirms; it never fakes success.
- **State lives in one file**: `<DSH home>/compression-tiers/settings.json`, always written as "temp file + rename"; a hand-broken JSON falls back to defaults instead of crashing. `appearance` is normalised on both read and write, so an unknown palette or motion falls back to the default rather than erroring. The `backup` block carries the enabled flag, the directory, the interval, the keep count and the last bounded report; a directory inside `<DSH home>` is dropped on read.
- **Snapshots are copied, not moved**: `src/backup.js` lists the registry, the transcripts and the projection cache, copies them into a staging directory, hashes what it wrote and renames the directory into place once the manifest is complete. A live transcript that changes during the copy is retried (up to three attempts) and marked `live`; rotation only removes manifest-valid snapshots past the keep count.
- **Rule writes**: BOM stripped, CRLF to LF, a single trailing newline kept, a 100,000-character limit (413 with no write beyond it); the system prompt carries only the newest 2,000-character summary and never the whole file, and the summary is never written back.
- **Local usage is read-only**: `<DSH home>/storages/session_projcache/sessions/*.json` is written by the host; the plugin only reads it, never writes it, never copies it.
- **Managed installs**: download → `.staging` → self-check → `moveIntoPlace()` atomic swap → rollback on failure. A finished archive is reused on the next attempt instead of being downloaded twice — but **only a complete download becomes an archive** (a body shorter than `content-length` is a retryable resume), and an archive that does not yield the expected binary, or whose staged build fails its self-check, is deleted first so the next attempt downloads fresh instead of unpacking the same broken file again.
- **Publishing boundary**: a session's bound repository only changes `github_push`'s target — no clone, no branch switch, no change to the session's working directory; bindings are normalised to `owner/name`, invalid values are dropped, at most 200 are kept.
- **Tests**: `npm test` runs 538 `node:test` cases covering the tiers and the formula, routes, engine sync, the global rules and the workspace managed block (create / replace / keep the body / read only the block / a whole-line marker returns 400), `gh` / components / the download root (short reads, the 60-second stall, the PowerShell fallback, a failed copy that leaves the second half retryable), **local backups** (source discovery and symlink skipping, manifest counts and hashes, `live` retry, keep-N rotation and foreign directories, missing home / in-home target, report bounding), source-tree components (`any` assets, stripping GitHub's wrapper directory, marker-file detection, no PATH entry, one row shape, dock ordering), the component and model lists (one card, two lists, three trailing buttons including open-folder, no path on the row, no `ct-component`), the two local models (FLUX's 18 diffusers files and DeepSeek's single Q4_K_M GGUF, both total sizes, endpoint order and fallback, `DSH_HF_ENDPOINT`, three states, `.part` resume, 409 while downloading, 404 for an unknown id), **the local usage heatmap** (four token buckets and invalid ones, broken JSON / no usage row / missing directory, 26-week Monday alignment and future days, several sessions on one day, monotone intensity up to 5, local-day bucketing, the three windows, 182 cells for a blank session, yielding to a reading, no board without data, the 16px gap above the composer, the seat shift only while the switch is present, and **blankness read only from the host's `session.blank`**), the publishing flow, the ported UMD loading and attribution (the whitelist is `vial-core.js` alone), the single skin pair's token sets / an old `appearance` block dropped on read / one skin layer, the slider (level mapping, rail geometry, semantic anchors, directory backoff and rebuild, writes and rollback), renderer fallback, the settings snapshot push, the removed conversation glow (`__test.glow` absent, no `--ct-glow-height` / background gradient / seat `::before` copy), hiding the host's context ring, the manifest and the locale; CI runs the same suite on Windows and Linux.

</details>

---

## Compatibility and limits

- **Window size**: the five tiers are designed for windows of 256k tokens or more; on a 128k window only the retained tail differs, and a 64k window is pinned by the official 65,536-token output headroom — use `compression_tiers`'s `routeLines` to give that route a smaller `headroomTokens`.
- **Host plane**: only the compaction engines inside the preset scope are updated. If another plugin manages the same engines, the two overwrite each other — keep one.
- **Network**: GitHub and npm operations need `github.com`; when a proxy dies or DNS is poisoned, the network probe tells you which. ffmpeg needs `www.gyan.dev`; git / Python / ComfyUI / MCP need `github.com`; the local models try `modelscope.cn`, then `hf-mirror.com`, then `huggingface.co` (neither GGUF repo has a ModelScope mirror, so they land on `hf-mirror.com`).
- **Managed copies shadow system versions**: once a managed git / Python is installed, this process prefers it; delete `<root>/git` or `<root>/python` and restart to fall back.
- **ComfyUI and MCP are code only**: those rows download repository archives, leaving two source trees. The plugin creates no venv, installs no dependencies (torch is yours) and starts nothing; "installed" only means the archive is extracted and the marker file is there. Delete the directory to remove it.
- **The reasoning slider is not in every session**: it appears only when the current model really exposes `reasoning.efforts` (two or more levels). Sub-agent sessions, hosts without a `modelDirectories` service and models without reasoning levels render nothing at all.
- **The local models are yours to download**: FLUX.2 [klein] 4B is about 15.98 GB, the DeepSeek GGUF Q4_K_M is about 5.78 GB and the Qwen4 GGUF IQ4_XS is about 30.3 GiB (needs 32 GB of RAM); the plugin only downloads them and checks file sizes — it ships no weights and verifies no hashes. Delete `<root>/models/<id>` to clean up. A `.part` left by a dropped connection resumes next time, and a download that stalls for 60 seconds reconnects and resumes.
- **Art is decoupled from the palette**: since 2.4.2 "follow the host" also draws the art layer with host tokens instead of turning it off; the optics switch stays visible and clickable, and turning it off only removes the art, leaving the palette tokens applied.
- **Screenshots and rendering**: the three images in the README and the detail pages come from the offline stage (same-origin static preview plus headless Chrome running this repository's `client.js`). **The final look in a real DSH window still needs a page refresh to confirm**; the reasoning slider has no image of its own — its mounting, drag writes, official-row sync and rejected-write rollback are covered by unit tests.
- **Repository UI**: there is no repository list and no push button. Multiple repositories are the agent's job in each session via `github_push`; the pill only picks the current session's target.
- **Backups are local snapshots, not sync**: they are written to this machine (by default under `Documents`), never compressed, uploaded or model-processed, and they cover only the registry, the transcripts, the projection cache, the global rules and this plugin's settings — **not** credentials, profiles, Chrome or workspace files. A transcript is copied while a session may still be appending, so a restore made after DSH is closed is the reliable one.
- **Restore with DSH closed**: copy `storages/`, `sessions/`, `AGENTS.md` and `compression-tiers/settings.json` from the snapshot back into `<DSH home>`, then start DSH. Overwriting session files while DSH runs loses whatever the current session appended. Steps are in [BACKUP.md](BACKUP.md).

---

## License, forks and credits

### 1. Forking and redistribution (`GPL-3.0-only` + `NOTICE`)

**dsh-harness-toolbox** (`Copyright (C) 2026 Homer and the dsh-harness-toolbox contributors`) is released under the **[GNU General Public License v3.0 (`GPL-3.0-only`)](../LICENSE)**, together with **[`NOTICE`](../NOTICE)** and **[`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md)**.

If you modify, fork, port or repackage this project, you must:

1. **Stay copyleft**: any derivative plugin that contains or modifies this project must be released under **GPL-3.0** with its complete corresponding source code.
2. **Keep the attribution chain**: the derivative repository's root must keep [`LICENSE`](../LICENSE), [`NOTICE`](../NOTICE) and [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md), and its README must keep the links to the original author `RMvdesi` and the upstream repository `RMvdesi/obsidian-prism`.
3. **Mark your changes**: modified upstream files must carry the modification date and a summary of the change (this project does that in each vendor file's header); never publish a derivative under the name "Obsidian Prism official".

> **License change**: `1.10.3` and older were released under MIT; since `2.0.0` the package ports GPL-3.0-only upstream code and is therefore **GPL-3.0-only** as a whole. Versions already published under MIT are unaffected.

#### Attribution template for downstream READMEs

```markdown
> Built upon [dsh-harness-toolbox](https://github.com/Homer4033/dsh-harness-toolbox) by Homer, licensed under [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html).
> Optical vial and motion concepts ported from [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by [@RMvdesi](https://github.com/RMvdesi) (GPL-3.0-only). Upstream component notices are preserved in `NOTICE` and `THIRD_PARTY_NOTICES.md`.
```

### 2. Upstream projects and credits

- **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** (`1.0.8-beta.1`) — `GPL-3.0-only`, `Copyright (C) 2026 RMvdesi`: this project ports `vial-core.js` (the shallow-water vial) and rebuilds the panel shell, the two palettes and the motion tiers in its optical interface language; that file's header records its origin and the modification. The previously ported `dual-mascot-rig.js` (the pixel companion rig) was removed on request in 2.5.0 and is no longer included.
- Upstream itself absorbed several MIT projects (compatible with GPL-3.0); the full notices live in [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md). Those directly relevant here:
  - **[0DNANCY/agy-claude-style](https://github.com/0DNANCY/agy-claude-style)** — `MIT`, `Copyright (c) 2026 0DNANCY` (the palette framework and the pixel-pet base).
  - **[wp3171216237/dsh-TUI](https://github.com/wp3171216237/dsh-TUI)** — `MIT`, `Copyright (c) 2026 chimney (@wp3171216237)` (the Deepy desktop-pet outline palette reference).

### 3. Community

Questions and ideas go to [Issues](https://github.com/Homer4033/dsh-harness-toolbox/issues); changes go through Pull Requests. Run `npm test` and `npm run check:secrets` before submitting.

---

## Development

```bash
npm test               # node:test: tiers, routes, state, engine sync, rules, GitHub, publishing, components, heatmap, the ported module and the manifest
npm run check:secrets  # repository secret scan (shared by CI and local runs)
```

Docs: this file and the Chinese original ([`../README.md`](../README.md)) are for users; the plugin detail pages are [DETAIL.md](DETAIL.md) / [DETAIL.zh.md](DETAIL.zh.md). Per-release notes live in [CHANGELOG.md](CHANGELOG.md), older ones are archived in [HISTORY.md](HISTORY.md), the backup contents and restore steps are in [BACKUP.md](BACKUP.md), and the panel / popover implementation spec is [UI.md](UI.md). The screenshots are generated by `scripts/stage/render.mjs` + `scripts/stage/shoot.mjs` (not part of the package).

```text
dsh-harness-toolbox/
├── package.json                  # manifest: engines.dsh, GPL-3.0-only, files/exports (vendor included)
├── LICENSE / NOTICE              # the full GPL-3.0 text + derivative attribution and changes
├── THIRD_PARTY_NOTICES.md        # full notices for upstream and the MIT projects it absorbed
├── icon.svg                      # the panel icon
├── index.js                      # host half: twelve tools, system prompt, panel routes, backup scheduler, reconciler, vendor route
├── client.js                     # client half: sidebar panel (seven pages), composer dock, vial, usage heatmap, self-drawn popovers
├── vendor/obsidian-prism/        # the ported UMD module (vial-core.js)
├── src/
│   ├── levels.js                 # the five tiers and the threshold formula (single source)
│   ├── presets.js                # compaction engine sync inside the preset scope
│   ├── context-meter.js          # live occupancy and the [context] tail line
│   ├── manual-compact.js         # the manual compaction queue (human input first)
│   ├── store.js                  # state reads and writes (atomic; no appearance since 2.8.2)
│   ├── rules.js                  # global rules: paths, validation, atomic writes, summary
│   ├── workspace-rules.js        # workspace rules: registry, managed block, atomic writes
│   ├── memory.js                 # project memory: append-only store, gates, search, reconcile, proposal-first dreaming, forgetting score, index rebuild
│   ├── memory-dream.js           # nightly pass: due time, proposal batch, bounded report
│   ├── gh.js                     # GitHub CLI: managed download, PATH, device flow, repository list
│   ├── ffmpeg.js                 # managed ffmpeg / ffprobe download and PATH
│   ├── components.js             # managed components: git / Python binaries + ComfyUI / MCP source trees
│   ├── component-rows.js         # the single row shape the panel renders
│   ├── models.js                 # the local model: pinned file list, state, per-file resumable download
│   ├── usage-heatmap.js          # local usage heatmap: session cache, local-day buckets, five steps
│   ├── backup.js                 # local snapshots: sources, copy and manifest, rotation, due time
│   ├── tools-path.js             # the download root and its migration
│   ├── swap.js                   # install-tree replacement (rename retries, copy fallback)
│   ├── publish.js                # network probe, push, secret scan, repository creation
│   └── push-flow.js              # the publishing flow shared by the tool and the panel
├── docs/
│   ├── README.en.md              # this English edition
│   ├── UI.md                     # the panel and popover spec (surface layers, grid, motion, checklist)
│   ├── CHANGELOG.md / HISTORY.md # per-release notes and the archive
│   ├── DETAIL.md / DETAIL.zh.md  # plugin detail pages (English / Chinese, contents + prose)
│   ├── BACKUP.md                 # what a backup contains, restore steps and limits
│   └── screenshots/              # the three screenshots used by the README and the detail pages
├── locale/                       # zh / en metadata and descriptions
├── scripts/check-secrets.mjs     # the secret-scan entry point
├── scripts/stage/                # the offline render stage: CSS extraction, component tree, headless shots (shipped with scripts/, never loaded at runtime)
├── test/                         # node:test cases
└── .github/workflows/ci.yml      # Windows + Linux: npm test → check:secrets
```

When documents disagree, the order is **[AGENTS.md](../AGENTS.md) > README > locale copy**. For UI work read [UI.md](UI.md) first.



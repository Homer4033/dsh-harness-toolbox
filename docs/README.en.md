<div align="center">

<img src="../icon.svg" width="88" height="88" alt="Compression tiers & workbench" />

# Compression tiers & workbench · dsh-harness-toolbox

**Five compression tiers and a full workbench for DeepSeek Harness**

Five tiers · context vial · local usage board · local models and seven managed components · rules / memory / backup / publishing · API keys / image generation · twelve agent tools

[**简体中文**](../README.md) | [**English**](README.en.md) · [**Docs index**](INDEX.md) · [**Changelog**](CHANGELOG.md) · [**Issues**](https://github.com/Homer4033/dsh-harness-toolbox/issues) · [**npm**](https://www.npmjs.com/package/dsh-harness-toolbox) · [**Plugin details**](DETAIL.md)

<p>
  <a href="https://www.npmjs.com/package/dsh-harness-toolbox"><img src="https://img.shields.io/npm/v/dsh-harness-toolbox?style=flat-square&color=3186ff&label=npm" alt="npm version" /></a>
  <img src="https://img.shields.io/badge/Version-3.21.0-0f172a?style=flat-square" alt="Version 3.21.0" />
  <img src="https://img.shields.io/badge/DSH-0.2.2--rc.3%20~%200.4.0-1e293b?style=flat-square" alt="DSH runtime range" />
  <a href="https://github.com/Homer4033/dsh-harness-toolbox/actions"><img src="https://img.shields.io/github/actions/workflow/status/Homer4033/dsh-harness-toolbox/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" /></a>
  <img src="https://img.shields.io/badge/Tests-553%20passing-16a34a?style=flat-square" alt="553 tests passing" />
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

## Contents

- [Why use it](#why-use-it)
- [Quick start](#quick-start)
- [What it does](#what-it-does)
- [Repository layout](#repository-layout)
- [Documentation](#documentation)
- [Engineering constraints](#engineering-constraints)
- [License and credits](#license-and-credits)

## Why use it

DSH ships its own context compression, rules, memory and tools, but every piece has to be configured by hand and you cannot see when the context is being rewritten. This plugin gathers them into one panel and adds what the official surface does not have: five tiers that apply with one click, a visible context vial and local usage, local models inside the model picker, one managed root for seven components, a session trash and local backups.

- It does not change the host's compression algorithm and never touches the `compaction-basic` row on the host plane; it works only through official slots, official projections and the preset isolation domain.
- The panel uses only official theme tokens and its own controls and does not import the host's client packages; dropdowns, menus and buttons are all drawn by the plugin.
- Managed copies are only prepended to this process's PATH, never written to system environment variables; the ported UMD module is served from a same-origin script route and loaded on demand.

## Quick start

Requires **Node.js `^24.22.3 || >=26.13.1`** and a DSH runtime between **`0.2.2-rc.3` (inclusive) and `0.4.0` (exclusive)** (`engines` in `package.json`; the loader rejects incompatible versions with it, and the 0.3.0 alpha, rc and stable builds all fall inside).

1. In DSH → **Plugins → Add plugin**, enter the package name `dsh-harness-toolbox` (to pin the version, write `dsh-harness-toolbox@3.21.0`);
2. After installation, open a new session → the **Compression tiers** panel appears in the sidebar;
3. The panel's first page is the five tier buttons; pick one.

You can also ask the agent in a session to install this package with `plugin_manager`. Installation and enabling go through DSH; **do not hand-edit** the profile's `package.json` / `cordis.patch.yml`. Installation succeeded only if the plugins page reports `application` and the panel / tools show up in a new session; do not infer it from logs or download progress.

- **From a local checkout** (developers): `git clone https://github.com/Homer4033/dsh-harness-toolbox.git`, then pick that directory on the plugins page.
- **Upgrading and rolling back**: most upgrades need no action; migrations worth noting are in [docs/UPGRADE.md](UPGRADE.md).
- **Mirror lag**: when the plugins page cannot install a just-released version, run `npm view dsh-harness-toolbox version` to confirm the published version, then wait for the mirror to sync or switch registries.

## What it does

- **Five tiers, written in one click**: `gentle` / `light` / `standard` / `aggressive` / `max`; picking one syncs it into every mounted preset compaction engine and records it, with no restart. See [five-tier parameters](LEVELS.md).
- **Context you can see**: the vial above the input shows occupancy in real time — the liquid level is `used / window`, the ticks are the compaction threshold; opening it lists the three-part split and the distance to the threshold, and the official model menu gains one reasoning slider. See [interface overview](INTERFACE.md).
- **A local usage board for blank sessions**: before the first message it floats a 26-week activity trail and model usage; the data is read-only from the session cache the host writes itself.
- **Local models in DSH's model picker**: three rows of GGUF / diffusers downloads plus a managed `llama-server`, registering the `local-llama` and `local-qwen4` providers; "Test chat" goes through the official `ctx.llm.stream`. See [local models](MODELS.md).
- **Seven components, one root**: GitHub CLI, git, ffmpeg / ffprobe, Python and uv — PATH detection or managed download; ComfyUI and ComfyUI MCP are two source trees. Resumable downloads, self-check before atomic replacement, rollback on failure, and the whole root can be migrated. See [seven managed components](COMPONENTS.md).
- **Rules exist once**: global rules go to `<DSH home>/AGENTS.md`; workspace rules are the managed block at the top of each workspace root's `AGENTS.md`; the plugin never copies or caches them.
- **Project memory: bounded auto-recall + proposal-first tidying (3.23.0)**: one fail-open recall per accepted direct-user turn, injected as untrusted historical context in a user-role message (never as system rules), local BM25 hybrid search, a derived overview page and strict index budgets. `memory_dream` only proposes; tombstones need an explicit decision and AI never auto-deletes raw entries. Optional background capture is off by default. See [usage](USAGE.md).
- **Backup, export and trash**: incremental per-turn session copies + a manual full-tree snapshot (kept outside the DSH home), importable-bundle export, and two-step session deletion. See [usage](USAGE.md).
- **One publishing entry**: `github_push` probe → secret scan → 60-second push → failure classification; the repository pill above the input decides where the current session publishes.
- **API keys & image generation (3.24.0)**: a dedicated Keys page stores OpenAI-compatible key metadata and secrets with Windows DPAPI and only shows masked last-4 hints; the new `image_generate` tool calls `/images/generations`, saves the image and returns its path / attachment without echoing the key in errors. See [usage](USAGE.md) and [agent tools](TOOLS.md).
- **Twelve agent tools**: compression, publishing, memory, web / in-app testing, media and image generation share one control lease and emergency stop; desktop control is frozen since 3.21.0 and belongs to the official Computer Use bundle. Tool-definition footprint can be estimated with `npm run tools:tokens`. See [agent tools](TOOLS.md).

## Repository layout

```text
dsh-harness-toolbox/
├── index.js              # host entry: tools, system prompt, panel routes, reconciler, vendor route
├── client.js             # client: sidebar panel (seven pages), input dock, vial, usage board, overlays
├── src/                  # tiers, preset sync, rules, memory, components, models, backup, publishing, control plane
├── vendor/               # ported UMD modules (vial-core.js)
├── docs/                 # docs index and topic pages (see "Documentation" below)
├── locale/               # zh / en metadata and description
├── scripts/              # check:secrets / check:instructions and the offline render stage
├── test/                 # node:test cases
└── .github/workflows/    # Windows + Linux: npm test → check:secrets
```

File-level detail (what each `src/*.js` owns) is in [docs/INDEX.md](INDEX.md).

## Documentation

The docs are split by topic; the entry point is [docs/INDEX.md](INDEX.md) (reading routes, the complete list and documentation conventions).

| Document | Content |
| :--- | :--- |
| [Usage](USAGE.md) | Seven panel pages, rules, memory, backup and export, trash |
| [Five tiers](LEVELS.md) | Five tier values, threshold formula, preset sync, local route headroom |
| [Local models and managed inference](MODELS.md) | Three model rows, download endpoints, the two local providers, timeouts and thinking effort |
| [Six managed components](COMPONENTS.md) | Component sources and versions, install rules, download-root migration |
| [Interface overview](INTERFACE.md) | Vial, dock row, usage board, reasoning slider, skin and art |
| [Agent tools](TOOLS.md) | Tool overview and the boundaries of each control surface |
| [Compatibility and limits](COMPAT.md) | Runtime, platform boundaries, network and recovery |
| [Upgrade and rollback](UPGRADE.md) | Settings migration, what each version needs, uninstall |
| [UI conventions](UI.md) / [Web & computer](WEB-COMPUTER.md) / [Media](MEDIA.md) / [Backup](BACKUP.md) / [Trash](SESSION-PURGE.md) | Implementation conventions and mechanism detail |

## Engineering constraints

- The contract is [AGENTS.md](../AGENTS.md): scope, single sources of truth, 30 hard constraints, verification entry points and the page index; when documents conflict the priority is **AGENTS.md > README.md > locale strings**.
- After a change `npm test` must be all green; after touching the contract or any `/docs` page `npm run check:instructions` must be all green (byte budget, line count, TOC, links and anchors).
- State writes are atomic (temp file + rename); bad JSON falls back to defaults instead of crashing the plugin; new runtime files update both `files` and `exports` in `package.json`.
- The panel carries only control labels, current values, paths and error messages, never tutorial prose; every action button is always rendered — when a condition is not met it is disabled with the reason written next to it.

## License and credits

**dsh-harness-toolbox** (`Copyright (C) 2026 Homer and the dsh-harness-toolbox contributors`) is released under the **[GNU General Public License v3.0 (`GPL-3.0-only`)](../LICENSE)**, with [`NOTICE`](../NOTICE) and [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md). Derivative plugins must likewise publish their full source under GPL-3.0, keep the three attribution files, and state modifications to upstream files (versions `1.10.3` and earlier were released under MIT).

The ported `vial-core.js` comes from [RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism) (GPL-3.0-only); the MIT projects absorbed upstream keep their notices in [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md). Full secondary-development terms, attribution templates and credits are in [docs/DETAIL.md](DETAIL.md).

Questions and suggestions go to [Issues](https://github.com/Homer4033/dsh-harness-toolbox/issues), changes go through Pull Request; before submitting, run `npm test` and `npm run check:secrets`.

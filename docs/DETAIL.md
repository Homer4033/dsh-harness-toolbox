# Compression tiers & workbench

> DSH plugin `dsh-harness-toolbox` · version **3.18.3** · `GPL-3.0-only` · [repository](https://github.com/Homer4033/dsh-harness-toolbox) · [npm](https://www.npmjs.com/package/dsh-harness-toolbox)

Five context compression tiers plus the workbench around them: a context vial above the input, a local usage board for blank sessions, seven managed components and three local models, one palette that follows the host theme, global and per-workspace rules, project memory, per-session repository publishing, and local session snapshots kept outside the DSH home.

## Table of contents

- [What it is](#what-it-is)
- [Three screens](#three-screens)
- [Seven pages](#seven-pages)
- [Twelve tools](#twelve-tools)
- [Local backups](#local-backups)
- [Session trash](#session-trash)
- [Install](#install)
- [Boundaries and license](#boundaries-and-license)

## What it is

DSH already ships five compaction tiers and automatic pressure compaction, but nothing puts "where the tier is written, how much is used right now, when it compacts and what it keeps" in one place. That is what this plugin adds:

- **The tier lands in the engines**: pick one and `compression_tiers` syncs it into every mounted preset compaction engine, with no restart; the host's own pressure compaction stays on in every tier.
- **Occupancy you can see**: the vial above the input shows used, threshold and remaining room using the official formula; opening it also lists the system / tools / conversation split.
- **No fake numbers when there is no reading**: before the first message a new session has no `contextPressure`, so the vial is not drawn at all — the chat area carries a read-only local usage board instead.
- **A local model you can actually pick**: the models page hosts `llama-server` (`127.0.0.1:11435`, 65536 context; Qwen4 on `11436`, 32768, `--n-cpu-moe 99`) and registers `local-llama` / `local-qwen4` providers inside the official `llm-pi-ai` entry, so the model shows up in DSH's own picker; "Test chat" streams through the official `ctx.llm.stream` to prove a pick actually talks, and "Remove registration" keeps it removed.
- **Rules in exactly one place**: the global rules are `<DSH home>/AGENTS.md`; workspace rules own only a managed block at the top of each workspace's `AGENTS.md`. Nothing is copied or cached, and no agent tool can rewrite them.

## Three screens

**The vial and the row above the input** — the trigger shows the occupancy percentage and opens the popover; next to it sits the current session's repository pill, which decides where `github_push` publishes. That row sorts before every host row (`order: -1000`), so top to bottom is "repository row and vial → task bar → input card".

<p align="center">
  <img src="screenshots/hero.png" width="100%" alt="The context vial popover and the repository pill above the input, obsidian palette" />
</p>

**The panel: native host appearance, seven pages** — it hangs off the sidebar row "compression tiers" and shows one page at a time. Every action button is always rendered: an unavailable one is disabled with the reason in its `title` rather than disappearing. The picture shows the models and components page: two lists in one card, three buttons at each row's trailing edge (download, re-check, open folder), no path printed on the row, progress and errors spanning it.

<p align="center">
  <img src="screenshots/panel.png" width="100%" alt="The models and components page: the page rail on the left, seven components and the local models in one card list" />
</p>

**The usage board of a blank session** — it only appears when the host flags the session as blank (`session.blank`): a 26-week activity trail on the left, model usage on the right, the repository pill in the footer. The host's greeting and input card are shifted to the bottom and the board floats 16px above them. A session with history never draws it.

<p align="center">
  <img src="screenshots/heat.png" width="100%" alt="The local usage board in a blank session" />
</p>

## Seven pages

| Page | What it does |
| :--- | :--- |
| **Tiers** | five buttons — `gentle` / `light` / `standard` / `aggressive` / `max`; one click writes every mounted engine |
| **Memory** | the selected workspace's `<project>/memory/` health, index budget, promises, drift and proposals, plus two constant actions: re-check / propose (the host repairs a missing or lagging index while serving the read, and leaves a hand-written file alone), with accept and reject on each open proposal; the card footer holds the nightly schedule (enable, interval, last/next, save / propose now) |
| **Rules** | the upper card edits the whole global `AGENTS.md`; the lower card edits the managed block at the top of the selected workspace's `AGENTS.md`, leaving the rest of the file untouched and hidden |
| **Models and components** | seven rows (GitHub CLI / git / ffmpeg+ffprobe / Python / uv / ComfyUI / ComfyUI MCP) plus three local models, FLUX.2 [klein] 4B, DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic (GGUF Q4_K_M) and Qwen4-35B-A3B-Uncensored (GGUF IQ4_XS), and the shared download root below them |
| **GitHub** | account and token scopes, the `gh` device-code login, the network probe; the plugin never reads or stores credentials |
| **Backups** | per-turn session copies (50 turns/session by default) plus an automatic full snapshot (every 24 hours by default, 1–168 configurable, and "back up now" on demand): directory, two keep counts, last result, with six constant actions |

The computer page is frozen since 3.21.0: desktop control belongs to the official Computer Use, so the panel no longer has that page.


Tier parameters (official formula `floor(min(W × thresholdRatio, W − O − 65,536))`, retained tail `(W − O) × retainRatio`):

| Tier | Auto trigger | Verbatim tail |
| :--- | ---: | ---: |
| `gentle` | 80% | 20% |
| `light` | 70% | 18% |
| `standard` (default) | 60% | 16% |
| `aggressive` | 50% | 10% |
| `max` | 40% | 6% |

## Twelve tools

| Tool | What it does |
| :--- | :--- |
| `compression_tiers` | reads or switches the tier; per-route `headroomTokens` overrides are accepted |
| `compression_context` | reads the live occupancy, this tier's threshold and the remaining room |
| `compression_compact` | queues one manual compaction that runs after this turn and does not resume by itself; a human message cancels the queue |
| `github_push` | publishes the current workspace: probe → secret scan → 60-second push → failure classification |
| `memory_write` | stores one project memory behind dedupe, near-duplicate and contradicting-rule gates; external sources go to quarantine |
| `memory_search` | term / CJK-bigram search, filterable by kind and scope |
| `memory_reconcile` | read-only health check: overdue promises, index budget, evidence drift, expired entries, duplicates, conflicts, quarantine |
| `memory_dream` | proposal-first consolidation: `propose` only writes merge / retire / conflict proposals (no entry changes), `review` lists the open ones, `decide` writes the tombstones |
| `web_test` | headless CDP web testing: open / snapshot refs / hit-tested click, hover, drag / fill, select / scroll, back-forward-reload / read / screenshot / wait / eval / console / network; the real mouse does not move and every session gets its own page |
| `app_test` | in-page rendering probe: drives this plugin's own panel inside the DSH page (open / snapshot / read / styles / click / fill / wait / align / console), `align` reports edge drift, no mouse and no other host UI |
| ~~`computer_use`~~ | Frozen since 3.21.0 (official Computer Use owns desktop control). Windows UIA desktop control: list windows with process names / snapshot / element click, hover, drag, set value, key / scroll / window minimize, maximize, restore, close / screenshot / wait; protected applications are refused and the stop key interrupts |
| `media` | video / online video (Bilibili, YouTube, direct URLs) / GIF / subtitles / audio: probe, background download, single frame or arbitrary range at an adjustable fps, scene changes, subtitle list / fetch / extract / read, audio extraction and local SenseVoice transcription; frames return as image attachments and the cache is removable |

Both live surfaces share one control lease: the Computer page or the floating pill stops them, the stop key defaults to **`Ctrl+Shift+E`** (a low-level keyboard hook takes over when the combination is already taken), a stopped turn must not retry, and only the panel can resume; every action is audited. A desktop takeover lights a native gradient glow around the whole screen with the stop hotkey on it (visible while working in another app); a `web_test` lease paints the same native glow (badged for browser tests); the in-page rim is the fallback when that window is unavailable. See [WEB-COMPUTER.md](WEB-COMPUTER.md).

`media` turns a video into the two things a model can read: timestamped text and frames taken on demand. Frames support one exact time, an arbitrary range with an adjustable fps, an even count, or scene changes, and come back as image attachments. Online sources (Bilibili / YouTube / direct URLs) use a pinned managed yt-dlp, subtitles come before speech, and transcription reuses the official local SenseVoice service. No cookies, no login / paywall / DRM bypass; the cache stays below the DSH home. See [MEDIA.md](MEDIA.md).

## Local backups

Every completed turn copies just that session log to `turns/<workspace>/<session>/<stamp>-turn-<n>.jsonl[.zstd]` (50 turns per session by default) and mirrors the blank-session heatmap source `storages/session_projcache/sessions/*.json` into `heatmap/sessions/`; the manual "Back up now" action (or the automatic interval) additionally writes a full snapshot of `storages/workspace.json`, `sessions/**/session.v4.jsonl*`, the projection cache, and the global `AGENTS.md` plus this plugin's `settings.json` when present — to a directory outside `<DSH home>`, by default `%USERPROFILE%\Documents\dsh-harness-backups`. Every snapshot carries a `manifest.json` (source home, plugin version, file and byte counts, each file's `sha256` and `live` flag) and is staged as `.staging-*` before being renamed whole.

The newest seven snapshots are kept by default (1–30 configurable); rotation only deletes directories whose name matches and whose manifest validates. A transcript still growing while it is copied is retried and marked `live`. Full snapshots run automatically every 24 hours by default (1–168 hours, measured from the last snapshot of any kind, one lock shared with the manual run): the panel edits the directory, the snapshot keep count, the automatic interval and the per-turn keep count, with six actions — automatic snapshot on·off / turn on·off / save / back up now / open the directory / export import bundle. Credentials, profiles, browser data and workspace files are never backed up; restoring requires DSH to be closed first — see [BACKUP.md](BACKUP.md).

## Session trash

DSH can archive a session but never delete it. Deletion is a **session action**: the session “…” menu gets a “Move to recycle bin” row and the sidebar footer gets a “Recycle bin” entry with the pending count, which opens the bin overlay. It works in two steps: **move to the bin** only renames the session directory into `<DSH home>/compression-tiers/session-trash/` (work stopped, store entry evicted, workspace membership dropped — no byte deleted, fully restorable); **real deletion** happens on the next DSH start or through "Empty the bin" / "Delete now" in the panel, and removes the session directory, projection cache, spill output and the archive / pin flags while leaving attachment bytes and the search index alone. A live session is stopped before its files move; hidden sub-sessions and forks whose parent is gone get their own list. There is **no agent tool**: a model cannot delete a session. Restart DSH after a restore before chatting in it again. See [SESSION-PURGE.md](SESSION-PURGE.md).

## Install

DSH → **Plugins → Add plugin**, enter `dsh-harness-toolbox` (pin it with `dsh-harness-toolbox@3.24.1`), then open a new session and the "compression tiers" panel is in the sidebar. Requires Node.js `^24.22.3 || >=26.13.1` and a DSH runtime between `0.2.2-rc.3` (inclusive) and `0.4.0` (exclusive). The full install, upgrade, component and model documentation is in the [README](README.en.md); per-release notes are in the [CHANGELOG](CHANGELOG.md).

## Boundaries and license

- It changes neither the host's compaction algorithm nor the `compaction-basic` row on the host plane; it works only through official slots, official projections and the preset scope.
- Managed components live under a configurable download root and only have their `bin` directories prepended to this process's PATH — the system environment is never written. ComfyUI and ComfyUI MCP only download source trees: no venv, no dependencies, no service.
- There is no repository list and no push button: multiple repositories are handled by the agent calling `github_push` in each session.
- Backups are local snapshots, not sync: nothing is compressed, uploaded or model-processed, and only the registry, transcripts, per-turn copies, the heatmap projection cache, global rules and this plugin's settings are covered — no credentials, profiles, Chrome or workspace files. Restoring means copying the files back while DSH is closed.
- Known limits: The managed sources (gh / git / ffmpeg / Python / uv) are Windows-only; the reasoning slider only appears when the current model really exposes two or more levels; the local models (FLUX.2 [klein] 4B, the DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic GGUF Q4_K_M and the Qwen4-35B-A3B-Uncensored GGUF IQ4_XS) ship no weights and verify no hashes. The full list is in [compatibility and limits](COMPAT.md).
- Licensed **GPL-3.0-only** (since 2.0.0, because it ports upstream GPL code; 1.10.3 and older were MIT). Forks must keep the attribution chain in [`LICENSE`](../LICENSE), [`NOTICE`](../NOTICE) and [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md). The screenshots are produced by the offline render stage running this repository's own front-end source; their content is invented.


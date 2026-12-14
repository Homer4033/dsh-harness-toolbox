# AGENTS.md

> 本仓库是 DeepSeek Harness 插件 `dsh-harness-toolbox`的维护契约。任何工程代码、资产或系统变更操作前先读本文件。
>
> 本文件是**判定入口与硬约束**：每条约束的一句话在 [分页索引](#分页索引) 的 `/docs` 全文展开，同等效力，冲突以本文件为准。预算 32,768 字节 / 200 行，超限 CI 失败（见 [预算门禁](#指令文件预算与门禁)）。

## 目录

- [范围](#范围)
- [事实来源](#事实来源)
- [工程约束](#工程约束)
- [验证入口](#验证入口)
- [指令文件预算与门禁](#指令文件预算与门禁)
- [分页索引](#分页索引)

## 范围

- 负责：本插件的五档上下文压缩（档位参数、左栏「压缩分档」面板 `sidebar.panellist`+`main`、同步预设隔离域的 `compaction-basic` 引擎）；十二个智能体工具（`compression_tiers` / `compression_context` / `compression_compact` / `github_push` / `memory_write` / `memory_search` / `memory_reconcile` / `memory_dream` / `web_test` / `app_test` / `media` / `image_generate`；`computer_use` 已冻结）；全局与已注册工作区 `AGENTS.md` 的读取与原子写入（工作区那份只拥有开头一个受管块）；七套托管组件（GitHub CLI / git / ffmpeg+ffprobe / Python / uv / ComfyUI / ComfyUI MCP）与共用的下载根目录迁移；`gh` 设备码登录与网络体检；`github_push` 发布流程与按会话绑定的在线仓库胶囊；面板七个分页（档位 / 记忆 / 规则 / 模型和组件 / GitHub / Key 管理 / 备份），以及会话级的回收站入口（会话「…」菜单一行 / 侧栏页脚 / 两个 `shell.overlay` 浮层）；输入框上方的上下文试管与运行期皮肤；本机用量热力图；本地模型下载（FLUX.2 [klein] 4B、DeepSeek-V4-Pro-Qwen3.5-9B-heretic 与 Qwen4-35B-A3B-Uncensored 的 GGUF）与托管推理（启停 llama-server、注册路由）；项目记忆（召回/捕获/派生页）；Web 测试与（已冻结的）电脑控制及共用的租约 / 急停 / 审计；`media` 媒体工具（视频/在线/GIF/字幕/音频）；本机备份；会话回收站（两段式删除、`src/session-purge.js`），以及可导入包导出。
- 不负责：`dsh-compaction-basic` 的压缩算法、会话历史内容（不改写/删除/摘要；仅 `memory.capture` 开启时把 completed 回合读入捕获日志，回收站不变）、摘要模型选择、官方 `/compact`；不解析或改写规则内容（只当文本原样保存）；不实现 PR / 检查 / 评审 / 工作树面板本身（官方 `dsh-experimental-forge-bundle` 负责），只保证它找得到已登录的 `gh`；不实现 macOS / Linux 桌面控制、虚拟机、远程桌面隔离、OCR / 视觉定位；不接管用户自己的浏览器 profile（Web 测试只用一次性临时 profile）；不提供改写全局或工作区规则的智能体工具（高优先级契约只能由人在面板保存）；不维护 `homerdsh-workbench` 的其它子系统；不提供跨项目共享记忆、托管向量/图数据库或外部模型记忆托管；允许本地可重建派生视图。
- 不得加回（历史删除项）：仓库列表面板（1.5.0 删）、像素伙伴与左段（2.5.0 删）、地平线 canvas 渲染器（2.4.6 删）、输入卡光学层与外观/动效档位（2.8.2 删）、`dual-mascot-rig.js` / `horizon-glow.js` 两个 vendor 文件。理由与逐版本经过见 [docs/HISTORY.md](docs/HISTORY.md)，本文件不再复述。

## 事实来源

- 当前策略：`<DSH home>/compression-tiers/settings.json`；引擎配置是派生态，可重建。
- 全局规则唯一来源：`<DSH home>/AGENTS.md`，由官方 `dsh-agent-instructions` 读取；插件不复制、不缓存，删文件即等于没有规则。
- 工作区规则唯一来源：每个已注册工作区根目录的 `AGENTS.md`（清单来自 `<DSH home>/storages/workspace.json` 的 `global.workspaceIds` + `tables.workspaces`）；插件只拥有文件**开头一个受管块**，其余正文不显示、不解析、保存时原样保留；只读注册表、不写注册表。
- GitHub CLI 版本：`src/gh.js` 的 `GH_VERSION`（当前 `2.76.2`）与官方 release URL；托管副本在 `<toolsPath>/gh`，凭据在 `gh` 自己的存储里。
- 下载位置：`settings.json` 的 `toolsPath`（空 = `<DSH home>/compression-tiers`），由 `src/tools-path.js` 解析；`gh` / `git` / `ffmpeg` / `python` / `uv` / `comfyui` / `comfy-mcp` / `models` 各自子目录，任何模块不得硬编码可见安装目录。
- 档位参数：`src/levels.js` 的 `COMPRESSION`；文档与界面不得写出不一致的比例。
- 发布目录：`src/push-flow.js` 的 `resolvePushCwd`（显式路径 → 会话工作目录，无兜底）；插件自己的检出目录不得作为默认值。
- 会话发布目标：`settings.json` 的 `sessionRepos`（会话 id → `owner/name`），`github_push` 把它变成 `<url>.git` 作为 `target`，无绑定回落 `github.remote`。
- 音视频托管源：`src/ffmpeg.js` 的 `SOURCES`；源码树与 git / Python 托管源：`src/components.js` 的 `COMPONENTS`（ComfyUI tag `v0.46.0`、MCP commit `6c43880`、MinGit `2.56.1`、Python `3.11.18+20261110`、uv `0.13.14`，资产键 `any` 的源码树不分平台）。
- 组件行：`src/component-rows.js` 的 `COMPONENT_ORDER` 与三个 mapper；面板不得自行拼装组件状态、版本或路径。
- 运行时兼容：`package.json` 的 `engines.dsh`（当前 `>=0.2.2-rc.3 <0.4.0`）。
- 插件显示名：`locale/zh.json` / `locale/en.json` 的 `meta.title` + `client.js` 两个 `DICTIONARIES` 的 `title` + README H1 / 三处 `alt` + `package.json` description，六处同步；**包名、加载器 id、槽位 id、状态目录 `<DSH home>/compression-tiers` 与工具名一律不动**。
- 官方阈值公式：`floor(min(W × thresholdRatio, W − O − 65,536))`，逐字保留 `(W − O) × retainRatio`。
- 皮肤：`SKIN_FAMILIES.cool` 只覆标签/强调/状态/图表色；背景/边框/按钮/卡片/弹层用宿主原生 token；`SKIN_PALETTES` 只有 `auto`，无 `appearance` 字段。
- Key/生图：`src/keys.js` 把 Key 的 DPAPI CurrentUser 密文存于 `<DSH home>/compression-tiers/keys/keys.json`（面板只读遮罩元数据，文件不进 settings/备份/仓库/日志）；`src/image-gen.js` 为 `image_generate` 调已保存的 OpenAI 兼容 `/images/generations`，图存 `<DSH home>/compression-tiers/images`（可 `saveDir`）。
- 本机用量：`<DSH home>/storages/session_projcache/sessions/*.json`，只读；总量 = `uncachedInputTokens` + `outputTokens` + `cacheReadTokens` + `cacheWriteTokens`，按 `identity.createdAt` 本地日归集；坏 JSON 与无 usage 一律跳过，不得用 0 冒充。
- 本地模型：`src/models.js` 的 `MODELS` 与 `MODEL_ENDPOINTS`（ModelScope→hf-mirror→HF）；FLUX.2 取 diffusers 最小集，DeepSeek 取 Q4_K_M GGUF，Qwen4 取 IQ4_XS。托管推理的唯一来源是 `src/local-model.js` 的 `LOCAL_MODELS`（9B 在 11435、窗口随 `local.contextWindow` 默认 65536；Qwen4 在 11436、固定 32768、`--n-cpu-moe 99`、KV q8；同时只跑一个；`-ngl 99`、`--jinja`、思考走 DSH 推理档）与 `src/local-registration.js`（每 spec 一个 provider：`local-llama` / `local-qwen4`）；注册意愿在 `settings.json` 的 `local.autoRegister`。
- 推理档位：官方 `ctx.modelDirectories.directoryFor(sessionId)`，写入只走 `directory.select`；插件不保存档位表、不翻译档位名。
- 移植模块：`vendor/obsidian-prism/vial-core.js` 唯一一份（上游 `1.0.8-beta.1`），文件名集合由 `index.js` 与 `client.js` 的 `VENDOR_SCRIPTS` 共同限定。
- 记忆唯一来源：所选工作区 `<项目>/memory/`；`entries`/`quarantine`/`proposals`/`touches`/`captures` 五份 JSONL 只追加（`captures` 是原始捕获，不进索引/搜索/召回），`MEMORY.md`/`pages/overview.md` 只由 `rebuildIndex()`/`rebuildPages()` 生成，索引硬上限 200 行/25KB、超限报 `over`。外部来源只进隔离区；相似度/数字冲突/BM25/遗忘分只在 `src/memory.js`，模型只提案与 payload 重算在 `src/memory-ai.js`；召回/捕获在 `src/memory-recall.js`/`src/memory-capture.js`；`memory.recall`/`memory.capture`/`memory.dream` 只存 `settings.json`。
- 许可与署名：`LICENSE`（GPL-3.0）、`NOTICE`（衍生声明 + 上游 NOTICE）、`THIRD_PARTY_NOTICES.md`（上游吸收的 MIT 项目）；三份不得删改署名段。
- 实时控制：`src/control.js` 是唯一租约/急停/审计状态；stop 文件 `<home>/compression-tiers/control/stop`，审计同目录 `audit.jsonl`（最多 500 条）；相关设置只来自 `settings.json`。
- 本机备份：`src/backup.js` 的 `defaultBackupRoot()`、`BACKUP_*`、`listSources()` 与 `autoBackupDue()`（`backup.auto` 默认 24 小时 / 1–168 小时，自动或手动）；快照只含注册表 / 会话日志 / 投影缓存 / 可选 `AGENTS.md` 与插件设置，**不得**含凭据、profiles、浏览器数据、工作区文件、托管组件；目录必须在 home 之外。
- 可导入包导出唯一来源（3.5.0）：`src/export.js` 的 `exportImportBundle` / `createZip` / `readSessionEvents` 与 `EXPORT_LIMITS`。产物只写 `<备份根>/import/deepseek_data-<ts>.zip`（`export_format_version: 3`），供实验性「DeepSeek 会话导入」插件读取；**它是可移植副本，不是恢复路径**，映射与上限见 [docs/FACTS.md](docs/FACTS.md)，只由面板 `export` 动作按需触发。
- Web 测试：`src/web-test.js` 的浏览器候选、URL 白名单、动作表、`HIT_TEST_FN` / `clickRefusal()` / `fillTargetProblem()` 与 `MAX_SESSION_PAGES`（4），CDP 在 `src/cdp.js`。
- 应用内渲染自检（3.7.0）：`src/app-test.js` 的 `AppTestBridge` / `APP_TEST_ACTIONS` / `normalizeAppTestCommand`，客户端驱动在 `client.js` 的 `installAppTestDriver` / `appTestRunCommand`，长轮询 `GET/POST /compression-tiers/api/app-test`；命令只有 open / snapshot / read / styles / click / fill / wait / align / console，选择器必须落在 `.ct-page`，`open` 只调 `ctx.layout.selectPanel('compression-tiers')`。
- 桌面控制（3.21.0 冻结，见约束 26）：`src/computer.js` 包装 `src/native/windows-uia.ps1`（UIA worker）、`windows-hotkey.ps1`（停止热键，register / hook 两种方式）与 `windows-overlay.ps1`（屏幕级接管光晕）；受保护应用唯一来源 `SENSITIVE_APP_PATTERN`（`-DenyApps` → `Test-DeniedTarget`，无放行开关）；黑帧判定唯一来源 `screenLooksBlank()`；接管心跳是 `computer/takeover.json`（`until` / `at` / `hotkey`），由 `ensureTakeover()` 写。
- 会话回收站：`src/session-purge.js` 的 `SessionPurger` 与 `SESSION_ID_PATTERN`；回收站根 `<home>/compression-tiers/session-trash/<项目目录>/<会话 id>/`；会话根只认 `sessionPersistence.root`，取不到才回落 `<home>/sessions`，都不成立就拒绝。
- 全文与逐条解释：[docs/FACTS.md](docs/FACTS.md)。

## 工程约束

1. 不手工改已安装 profile 的 `package.json` / `cordis.patch.yml`；安装与启用走 `plugin_manager`。`link:` 换 registry / git 前先让插件页移除条目（清 Junction）；删 Junction 只能 `cmd /c rmdir`，禁止递归删除。
2. 新增运行时文件必须同时更新 `package.json` 的 `files` 与 `exports`；locale、图标、详情文档留在包内。
3. 不引入 Harness Client 包作为模块；面板只用主题 token 与自有控件。
4. 状态写入必须原子（临时文件 + rename）；坏 JSON 回落默认值，不得让插件崩溃。
5. 预设结构访问保持防御式：拿不到结构就放弃更新，保留官方默认。
6. 插件不写 `$DSH_HOME/cordis.patch.yml`，不改宿主平面上的 `compaction-basic` 行。
7. 文档冲突优先级：AGENTS.md > README.md > locale 文案。
8. 全局规则面板只写 `<DSH home>/AGENTS.md`；工作区规则只写注册表内工作区根目录的 `AGENTS.md`，且**只动开头受管块**（读全文 → 剥旧块 → 新块前置 → 写回），块下正文逐字保留、不进面板。两处写入都要原子、去 BOM、CRLF→LF、保留单个结尾换行，超 100,000 字符返回 413 而不是截断；**读侧也归一**。
9. 系统提示只带规则的最新 2,000 字符摘要，不得整份注入或把摘要写回文件。
10. GitHub CLI 钉 `GH_VERSION` 与官方 URL；解压后先跑 `--version` 自检再原子替换、失败回滚；只把托管 `bin` 插到本进程 PATH 最前。下载完整性：短读按可重试并从 `.part` 续传，`DOWNLOAD_IDLE_TIMEOUT_MS`（60 秒）无新字节按掉线，只有完整文件才改名；解压失败 / 找不到目标二进制 / 暂存自检失败先删归档再抛错。zip 先 `tar -xf`，Windows 兜底 Expand-Archive，stderr 一起报。
11. 登录只驱动 `gh auth login --web` 设备码流程；不读、不复制、不代存 `gh` 凭据；取消时结束子进程并丢弃会话状态。
12. ffmpeg/ffprobe 用 `SOURCES` 的 URL 与 Range 续传；解压后暂存二进制各跑 `-version` 再原子替换、失败回滚；只插本进程 PATH。托管源只有 Windows，其它平台只做 PATH 检测；归档规则同第 10 条；备份清理失败（占用）不得回滚已自检通过的安装。
13. 会话发布仓库只允许改 `github_push` 的推送目标：不克隆、不切分支、不动会话工作区；绑定必须是 `owner/name`，非法值丢弃，最多 200 条。
14. 输入框上方那一行只注册在官方 `conversation.input.dock`（id `compression-repo`，order -1000，先于所有宿主行）：不碰标题、工作区选择器与其它 slot，不挂回 `session.header.actions`，不 portal 到 `[data-conversation-tabs]`。行宽照抄宿主 dock 盒子（`--dsh-composer-side-clearance` × 2 + `--dsh-composer-dock-inset` × 4，`margin: 0 auto`），表面色用 `--dsw-specific-menu`；菜单 portal 到 body、默认上拉。空白会话（宿主 `session.blank`）整行不渲染，热力图改 body 固定浮层；`--ct-seat-shift` 只在 `data-ct-blank='on'` 时下移宿主那段，卡片一律按清零位移后的原始座位定位；**不得**用「没有 `contextPressure` 读数」推断空白。不得加回像素伙伴、左段或容器查询。详见 [第 14 条全文](docs/CONSTRAINTS.md#第-14-条)。
15. 面板只放控件标签、当前值、路径与错误信息：不写教学性说明段，`intro` / `*Note` 一类键不得新增，旧键删除后不得加回；示例值只能做 `placeholder`。
16. 所有动作按钮常显：条件不满足时 `disabled` 并用 `title` 或同行状态说明原因，不得用条件渲染隐藏；组件行状态未到也要渲染（「正在读取…」+ 置灰）。
17. `toolsPath` 只接受绝对路径，非法 / 相对回落默认（写库归一为空串）；迁移前完整预检（目标已有同名组件即拒绝、任一下载中 409），七套组件要么全搬要么不动；跨卷 EXDEV 复制后删除；**复制中途/删源失败必须回滚目标、保留源**；成功才写库，失败留旧值；迁移后换掉 PATH 旧目录。
18. 动作按钮统一 `actionButton()`（`ct-btn`，主操作 `ct-btn--primary` 只改描边与底色、不改尺寸），动作行统一 `actionRow()`（`ct-actions`，行内只放按钮）；标签走共享键，禁止按面板分裂。七套组件与本地模型是同一张卡片的 `.ct-list` + `.ct-item`（行尾三个按钮，行内不显示路径，进度与错误横跨整行），不得给单个组件套卡片、圆角或底色。
19. 托管安装（git / Python / uv / ComfyUI / ComfyUI MCP）用 `COMPONENTS` 钉住的 URL 与 Range 续传；解压与暂存必须在 `<toolsPath>/.staging/<id>`（不能放组件目录内）；可执行组件先对暂存二进制 `--version` 再整树原子替换、失败回滚；源码树用 `any` 资产、`archiveTree()` 只剥单层包裹、标记文件判定安装；都不建 venv、不装依赖、不启动服务、不进 PATH。
20. 安装替换必须经 `src/swap.js` 的 `moveIntoPlace()`（锁重试 → 复制兜底），不得裸 `renameSync` 到安装目录；已下载归档要复用，存在就不再下载。
21. 工作区规则清单唯一来源是 `<DSH home>/storages/workspace.json`：只编辑清单内且 `path` 为绝对路径的工作区，未注册 id 404，同目录去重、最多 50 个。读接口只回受管块，绝不回文件其余正文；**围栏只认文件开头**（首个非空行 START、END 必须整行），行内提及不算，孤儿 START 按空块；补充规则出现整行围栏标记返回 400 且文件不动；清空只去围栏、不给无文件工作区建空文件；注册表去 BOM；规则页常驻、工作区卡片常渲染（空清单写「目前无工作区」、保存置灰）。详见 [第 21 条全文](docs/CONSTRAINTS.md#第-21-条)。
22. 面板与弹层遵守 [docs/UI.md](docs/UI.md)：`.ct-page` 是滚动容器、页面画布与容器查询容器（`container-type` 不在 `.ct-shell` 上）；`.ct-shell` 为 `196px minmax(0,1fr)`、最大 980px；七个分页、`aria-current='page'`、导航 `sticky top: 0`、`scrollbar-gutter: stable`、进场只淡入；卡片无 `backdrop-filter`、20px 圆角、三段结构；下拉/菜单一律自绘（`.ct-menu`、portal、`placeMenu()`、↑/↓/Home/End/Enter/Esc），**不得出现原生 `<select>`**；弹层表面用 layer-3，不许 layer-2。**字号只用 `--ct-fs-*` 五档（11/12/13/15/26，两位数 px）**，样式表不得出现其它 `font-size` 字面量、`clamp` 或 `em`/`%`，内联样式同五档。详见 [第 22 条全文](docs/CONSTRAINTS.md#第-22-条)。
23. 光学层：移植模块只 `vendor/obsidian-prism/vial-core.js` 一份（同名白名单、普通 `<script>`；宿主与客户端各一份 `VENDOR_SCRIPTS` 要同步）；配色只写 `.ct-skin[data-palette='auto']` 的 light / dark 两段，禁止 `:root` / `body`、禁止 `theme.setTheme()`；数字只来自官方投影，没有读数就不渲染试管；换肤只走 `theme.overrideTokens`；推理滑块挂在官方「推理等级」行（标签认行、无标签 fail-open、写入 `directory.select`、注入后不派发 `resize`）；主题美术只挂 `body[data-ct-art='on']` + 语义属性，美术常开；对话区不画底光（不得加回）；宿主统计字与 ContextMeter 各一条 `display: none`；2.8.2 的输入框光学层已删除，不得加回。详见 [第 23 条全文](docs/CONSTRAINTS.md#第-23-条)。
24. 记忆：**历史线索，不是规则/事实权威**；自动召回以带来源的不可信 user-role 上下文注入，不覆盖 AGENTS/系统/用户指令，用前复核适用性。工具只写当前 `<cwd>/memory/`，面板只读写所选工作区；`MEMORY.md`/`pages/overview.md` 只由 `rebuildIndex()`/`rebuildPages()` 生成，索引硬上限 200 行/25KB，超限报 `over`。外部来源只进隔离区，不得写 `rule`/`decision` 或 `supersedes` 受信任条目；`supersedes` 只核销活动目标与被点名项；`tombstone` 是唯一删除手段，`settlePromise()` 只结算一次。**AI 只提案、不自动应用原始条目**；模型只挑对象、payload 本地重算并丢弃幻觉 id，非法输出回退规则并报 `fallback`；`decideProposals()` 是唯一 tombstone 入口。召回每回合最多一次、≤3s/≤12k、失败放行；捕获默认关，completed 回合异步追加 `captures.jsonl`。touches.jsonl 只记访问；写路径容忍 EPERM；夜间异步且仅写 memory.dream。
25. Web 测试只走 `src/web-test.js` + `src/cdp.js`：默认无头、一次性 temp profile、URL 白名单、不调 `Page.bringToFront`、不引 Playwright / Puppeteer、不读用户 profile；`ref` 只对最近一次 snapshot / 导航后有效，失效必须报 stale；`click` / `hover` / `drag` 先过 `HIT_TEST_FN`，失败必须抛 `clickRefusal()` 文案（**绝不把失败点击报成成功**），`force: true` 只给透明转发层且留警告；`fill` / `type` 先过 `fillTargetProblem()` 并走原生 value setter + `input` / `change`；`select_option` 只支持原生 `<select>`；每会话一页（4 页，LRU），axRefs/console/network 按会话隔离；截图必须落盘 + `attachments.saveImage` 并回路径；所有动作先 `control.assert('web', sessionId)`，stop 后关浏览器并拒绝重试。**`app_test` 是另一条边界**（3.7.0）：只用插件自己的客户端长轮询驱动本插件在 DSH 页面里渲染的面板，选择器必须落在 `.ct-page`，`open` 只走官方 `ctx.layout.selectPanel`；不移动真实鼠标、不读宿主其它 DOM、不做通用应用控制，也不替代 `web_test` 的隔离浏览器。
26. 电脑控制只在 Windows 可用（**3.21.0 起冻结**）：worker 是独立 `powershell.exe -STA`、JSON 行协议；`DenyPid` 必须是本进程 pid，DSH 自己的窗口拒绝操作；元素 id 只对最近 snapshot 有效，名称 / 类型 / 中心漂移超 35% 报 stale；**鼠标优先（3.10.0）**：点击移动真实光标、输入先点进输入框，UIA 只在不可用时兜底；每个 mutating 动作先 `control.assert('desktop', sessionId)`。`SENSITIVE_APP_PATTERN` 经 `-DenyApps` 由 `Test-DeniedTarget` 在每次解析目标时执行，密码管理器与 Windows 凭据 / UAC / 锁定屏 / 安全中心**没有放行开关**，密码字段不取值；DSH 自己的窗口除 `DenyPid` 外还要按 `-DenyExe process.execPath` 拒绝。截图默认 `PrintWindow`，黑帧改 `CopyFromScreen`，仍空必须 `ok: false`；快照跳过屏外 / 零矩形节点，`Rect.Empty` 先判无框；worker 崩溃或超时必须 kill 并重建。
27. 人类接管：`control` 只允许一个租约；人工停止只来自热键与（冻结前）面板（写 stop 文件、清租约、拆除 hotkey / 光晕 / worker，停后工具返回 `stopped` 且不得重试）；冻结后人工停止只剩热键与浮层；agent 的 `computer_use stop` 只是释放 + 拆除，桌面任务结束必须自己调它，空闲 120 秒也会自动释放；面板电脑页只有状态 / 错误 / 停止键 / 租约设置 / 最近操作，没有停止、恢复、释放、重新检测按钮，`resume` 只能由人从浮层 POST，`release` 不记为人工停止；审计一个动作一行、最多 500 条；默认停止热键 Ctrl+Shift+E（旧 `Esc` 读时迁移），热键先 `RegisterHotKey`、被占用退 `WH_KEYBOARD_LL`，光晕是覆盖整个虚拟屏幕的 topmost 鼠标穿透窗口；`.ct-control-edge` 只在原生光晕不可用时兜底（`web_test` 也走原生光晕，不按 `overlay.running` 判断）。详见 [第 27 条全文](docs/CONSTRAINTS.md#第-27-条)。
28. 会话回收站只有人能删会话（会话「…」菜单 + 侧栏页脚 + 两个浮层），**不注册智能体工具**：路由 `/compression-tiers/api/session-purge`（GET `list`；POST `plan` / `move` / `restore` / `empty`），会话 id 匹配 `SESSION_ID_PATTERN`；`survey` 拿不到会话根返回 404 并拒绝，不猜路径；带 `callerSessionId` 且目标集合含它一律拒绝。`list` 的 `pending` 只来自回收站目录，**浮层不列仍在 DSH 里的会话**（从「…」菜单删），孤儿单独列且不与回收站重复；`move` 只 rename 进回收站，真删只在下次启动的 `purgePending()` 或回收站浮层手动清空；活会话先 `workspace/session-stop` → `store.get(id).detach()` → `api-session/removed`，冷会话补发同一通知；删工作区名单（真删补 `unarchiveSession` / `unpinSession`）、投影缓存、会话目录与 spill，**不删**附件字节与搜索索引；子会话默认连带可取消勾选，可见 fork 永不连带；`restore` 只 rename 回 + 重新挂回 + `api-session/added`，并提示重启 DSH。**宿主服务一律用 `ctx.get()` 读**（未注入的服务会抛错）。
29. 媒体只有 `media` 一个工具：ffmpeg 复用托管，在线视频走 `src/ytdlp.js`，语音只读官方 `speechToText`；不带 cookies，缓存固定于 DSH home 下。
30. 本地推理：`llama-server` 只由面板启停、随插件卸载结束（不留孤儿进程），`src/local-model.js` 的 `LOCAL_*` 与面板显示同源；**DSH 模型路由只经 `ctx.get('settings')` 写已挂载 `llm-pi-ai` 条目的 `providers['local-llama']` / `providers['local-qwen4']`**——不装第二个 `dsh-llm-pi-ai`（必撞 `DUPLICATE_DIRECTORY`），不写 `$DSH_HOME/cordis.patch.yml`，不碰该条目的其它键；写前查 live llm.listProviders()、写后回查，失败报错不回滚；自动注册只在 GGUF 完整、`settings.json` 的 `local.autoRegister` 不为 false、且从请求上下文（非 compose 阶段）发起时执行，`移除注册` 清空条目并把它置 false；缺窗口或思考能力时重写；`测试对话` 必须走官方 `ctx.llm.stream`，不得直接打 `/v1/chat/completions` 冒充。详见 [第 30 条全文](docs/CONSTRAINTS.md#第-30-条)。
31. Key 与生图：Key 只存 DPAPI 密文文件，面板只列遮罩元数据，不注册 Key 读写工具；`image_generate` 只引用别名，密钥只进 Authorization 头，图片 URL 二次下载不带密钥，错误与结果不得回显密钥。

## 验证入口

- 总则：任何改动后 `npm test` 必须全绿；新增档位、路由或同步逻辑必须补 `node:test` 用例；无法在浏览器里确认的视觉交付必须写明「渲染未验证」。
- 改本契约、任何 `/docs` 分页或索引后：`npm run check:instructions` 必须全绿（字节预算、行数、TOC、链接与锚点、分页指针）。
- 按改动面查用例（每行都还要读 [docs/VERIFY.md#按改动面](docs/VERIFY.md#按改动面) 里该条的逐项断言）：

| 改动面 | 必须覆盖 |
|---|---|
| 档位 / 预设同步 | `test/levels.test.js`、`test/presets.test.js`、`test/routes.test.js` |
| 全局规则 / 工作区规则 | `test/rules.test.js`、`test/workspace-rules.test.js`、`test/client.test.js` |
| 工具与路由接线 | `test/wiring.test.js`（`index.js` 里每个 `name(` 调用都已 import）、`test/http.test.js`（`guard()` 的 Peer / 两代连接面） |
| 记忆 | `test/memory*.test.js`、`test/store.test.js` |
| 组件 / 下载根 / 安装替换 | `test/components.test.js`、`test/component-rows.test.js`、`test/tools-path.test.js`、`test/swap.test.js`、`test/ffmpeg.test.js`、`test/gh.test.js`、`test/models.test.js` |
| 发布流程 / 会话仓库 | `test/publish.test.js`、`test/push-flow.test.js`、`test/gh.test.js` |
| 控制面（租约 / Web / 桌面） | `test/control.test.js`、`test/web-test.test.js`、`test/computer.test.js` |
| 媒体 | `test/media.test.js`、`test/ytdlp.test.js`、`test/wiring.test.js` |
| 应用内渲染自检（`app_test`） | `test/app-test.test.js`、`test/client.test.js`、`test/wiring.test.js` |
| 备份 / 可导入包导出 | `test/backup.test.js`、`test/export.test.js`、`test/store.test.js` |
| 会话回收站 | `test/session-purge.test.js`、`test/client.test.js` |
| 面板布局 / 皮肤 / 试管 / 推理滑块 | `test/client.test.js`，并确认 [docs/UI.md](docs/UI.md) 与实现一致 |
| manifest / locale / 图标 / vendor | `test/manifest.test.js`、`test/vendor.test.js` |
| 会话发布仓库（`sessionRepos`） | `test/store.test.js`、`test/client.test.js` |
| 主动压缩队列 | `test/manual-compact.test.js` |
| 本地推理 / DSH 路由注册 | `test/local-model.test.js`、`test/local-registration.test.js`、`test/client.test.js`、`test/wiring.test.js` |

- 发布前：`npm run check:secrets` + `npm run check:instructions`；版本号、`docs/CHANGELOG.md`、tag `vX.Y.Z` 三处一致。

## 指令文件预算与门禁

- **硬预算**：本文件 ≤ **32,768 字节**（Codex 的默认上限）、≤ **200 行**（Claude Code 的舒适线）。超限即 CI 失败。DSH 按字节砍尾部、只留开头，越靠后越先消失——重要规则写在前半部分。
- **拆什么**：本文件只放全局性、战略性内容：范围、唯一来源、约束、验证入口与分页指针。实现细节、逐条理由与例外、逐版本历史、逐条用例断言一律进 `/docs` 分页（[分页索引](#分页索引)）。
- **门禁检查项**（`npm test` 与 CI 都跑）：字节预算与行数；目录与 `##` 标题一一对应且锚点可解析；全文相对链接与锚点可解析（含 `/docs` 分页之间的交叉链接）；四个分页指针必须存在（`docs/FACTS.md` / `docs/CONSTRAINTS.md` / `docs/VERIFY.md` / `docs/INDEX.md`）；根目录不得出现第二份同类契约副本。
- **实现与维护**：规则在 `scripts/instructions.mjs`，CLI 是 `scripts/check-instructions.mjs`，`test/instructions.test.js` 在 `npm test` 里跑同一份规则，CI 的 secret scan 之前再跑一次 CLI。改门禁必须同时改这三处与 CI，并补 `test/instructions.test.js` 的用例。
- 新增 / 修改分页时：登记到 [docs/INDEX.md](docs/INDEX.md)，在 [分页索引](#分页索引) 挂锚点，然后跑一次 `npm run check:instructions`。

## 分页索引

- 契约分页：[FACTS](docs/FACTS.md) · [CONSTRAINTS](docs/CONSTRAINTS.md) · [VERIFY](docs/VERIFY.md)。
- 使用分页：[USAGE](docs/USAGE.md) · [LEVELS](docs/LEVELS.md) · [MODELS](docs/MODELS.md) · [COMPONENTS](docs/COMPONENTS.md) · [UPGRADE](docs/UPGRADE.md) · [COMPAT](docs/COMPAT.md) · [INTERFACE](docs/INTERFACE.md) · [TOOLS](docs/TOOLS.md)。
- 规范与记录：[UI](docs/UI.md) · [WEB-COMPUTER](docs/WEB-COMPUTER.md) · [MEDIA](docs/MEDIA.md) · [BACKUP](docs/BACKUP.md) · [SESSION-PURGE](docs/SESSION-PURGE.md) · [CHANGELOG](docs/CHANGELOG.md) · [HISTORY](docs/HISTORY.md) · [INDEX](docs/INDEX.md)。

每个分页的内容、阅读顺序与文档规范见 [docs/INDEX.md](docs/INDEX.md#文档清单)。

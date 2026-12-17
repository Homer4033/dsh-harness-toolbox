# 变更记录

> 版本号以 `package.json` 为准，每个发布版本对应一个 `vX.Y.Z` tag。安装方可以锁 `git+https://github.com/Homer4033/dsh-harness-toolbox.git#v2.5.0`。

## 3.24.1 — 2026-12-17

- **修复 DSH 0.3.0-rc.3 上的菜单半透明与弹窗灰底**：rc.3 把 `--dsw-specific-menu` 改为 `--dsw-menu-surface-fill`（深色 `rgba(48,49,54,.64)` / 浅色 `rgba(252,253,254,.7)`），原生菜单靠配对的 `backdrop-filter: var(--dsw-menu-backdrop-filter)`（blur 40px + saturate 150%）才可读；3.23.1 把插件的背景模糊一并删掉，因此仓库下拉、工作区选择器、试管浮窗等变成可直接透视文字的半透明层。现在 `.ct-menu` / `.ct-vial-popover` 使用 `var(--dsw-menu-surface-fill, var(--dsw-specific-menu))` + `backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%))`，`.ct-control-pill` / `.ct-heat` / `.ct-vial` 同样补回原生背景模糊；不改宿主 token、不恢复自定义玻璃/渐变/阴影。
- **修复回收站与删除会话弹窗后面一片灰**：rc.3 的 `--dsw-alias-bg-overlay` 是不透明表面色（深色 neutral-bluish-700 / 浅色 neutral-bluish-150），不再是旧版的半透明遮罩。`.ct-trash-backdrop` 改用原生 Modal 的 recipe：`background: var(--dsw-alias-bg-mask-1, rgba(0,0,0,.24))`（rc.3 深色 .5 / 浅色 .24）+ `backdrop-filter: var(--dsw-mask-blur, none)`，窗口后面重新可见/模糊而不是被涂成不透明灰。`.ct-trash-modal` 本身仍用 `--dsw-alias-bg-layer-2`。
- `test/client.test.js` 新增断言：菜单/浮窗背景为原生 surface fill 且同时带 `--dsw-menu-backdrop-filter`；`.ct-vial` / `.ct-control-pill` / `.ct-heat` 带原生模糊；`.ct-trash-backdrop` 用 `--dsw-alias-bg-mask-1` + `--dsw-mask-blur` 且不再引用 `--dsw-alias-bg-overlay`；全表不再有手写的 18px 模糊。文档（UI / FACTS / CONSTRAINTS 第 22 条 / UPGRADE / CHANGELOG）同步；版本 3.24.1。测试 586 全绿（582 pass / 4 skip），check:instructions 29939 字节 / 130 行。**渲染未验证**：未在真实 rc.3 窗口点击复验，按 rc.3 官方 token 与原生 MenuSurface/Modal CSS 修复。

## 3.24.0 — 2026-12-15

- **新增 Key 管理分页（第七个面板分页，GitHub 之后、备份之前）**：独立组件 KeysPage + `/compression-tiers/api/keys`（GET 列表，POST `save` / `default` / `remove`）。新增 [src/keys.js](../src/keys.js)：在 Windows 上用 Windows DPAPI `CurrentUser` 加密 API Key（`ProtectedData.Protect`，固定应用 entropy，PowerShell 只经 stdin 收 base64），密文以原子写（临时文件 + rename、0600）保存到 `<DSH home>/compression-tiers/keys/keys.json`；文件不进 settings / 备份 / 仓库 / 日志。列表只返回 alias、baseUrl、model、遮罩末 4 位、默认标记与时间，绝不返回 cipher/apiKey；没有 Key 读写工具。别名 1–32 位字母数字点横线，最多 50 条；Base URL 默认 `https://api.openai.com/v1`，只接受 https 或 localhost http；模型默认 `gpt-image-1`。面板支持新增、编辑元数据（留空 apiKey 保留旧密文）、替换 Key、设为默认与删除；非 Windows 显示明确不可用并禁用保存。旧 `appearance` 与 settings 结构不变。
- **新增第十二个启用工具 `image_generate`**：新增 [src/image-gen.js](../src/image-gen.js)，按 `keyAlias`（默认面板默认 Key）取 DPAPI 密文解出后调用 `<baseUrl>/images/generations`，请求 `{model,prompt,n:1,size}`；API Key 只进入该次请求的 Authorization 头。支持 `data[0].b64_json`，若提供方给 `data[0].url` 则二次下载且**不带 Authorization**；按 PNG/JPEG/WebP/GIF 魔数验证、最大 30MB、请求 120s/下载 60s；默认保存到 `<DSH home>/compression-tiers/images/`（绝对 `saveDir` 可覆盖），返回 `{ok,path,mediaType,bytes,model,size,keyAlias,text}`；index.js 把它注册为 `image_generate`（prompt/size/model/keyAlias/saveDir），保存后通过 `attachments.saveImage` 返回图片块。错误分类为 auth-failed / rate-limited / provider-rejected / timeout 等，消息与结果都替换掉 API key，不回显密钥。
- **工具 token 审计**：新增 [scripts/tool-tokens.mjs](../scripts/tool-tokens.mjs) 与 `npm run tools:tokens`（只读估算，CJK 1 字≈1 token、ASCII 4 字符≈1 token，不是精确 tokenizer）。改前 12 个启用工具估算约 **4,654 tokens**，web_test（1,168）/ media（1,017）合计约 47%；精简 web_test、media、app_test 与系统提示重复的长描述后约 **4,229 tokens**（约 -425，-9.1%），新增的 image_generate 为 212 tokens；未合并工具名、未缩减参数校验。系统提示已有完整的 Web/媒体工作流说明，工具 schema 只保留精简摘要。
- **测试**：新增 `test/keys.test.js`（DPAPI 真实往返 + 加密/遮罩/保留/轮换/默认/删除/非法/损坏）、`test/image-gen.test.js`（b64 与 URL、无密钥二次下载、错误脱敏、输入校验）、`test/client.test.js` 新增 Key 管理页渲染与不可用/加载态用例，分页期望更新为七页；总数 **586**（582 pass / 4 skip）。`npm run check:instructions` 通过（AGENTS 29,939 字节 / 130 行）。渲染未验证：新页面只在测试沙箱中渲染，尚未在重启后的真实 DSH 窗口打开确认。
- **文档与版本**：AGENTS（范围、Key/生图事实、约束 31、七页）、FACTS、CONSTRAINTS 第 31 条、USAGE（Key 管理与生图）、TOOLS（image_generate）、VERIFY、UI、INDEX、INTERFACE、DETAIL 中英、README 中英、UPGRADE、locale、package.json 描述与版本；`client.js` 的 `PLUGIN_VERSION` 升到 3.24.0。

## 3.23.1 — 2026-12-15

- **按钮与背景改回 DSH 原生外观**（用户：「使用按钮和背景原生的外观，其他地方不变」）：`SKIN_FAMILIES.cool` 保留标签/强调/状态/图表/焦点类 token，但 `skinSpec()` 过滤掉 `--dsw-alias-bg-*` / `border-*` / `button-*` / `card-*` / `interactive-bg-*` / `settings-card-*` / `tooltip-*` / `toast-*` / `markdown-*` / `scrollbar-*` / `elevation-*` 及 `--dsw-specific-*` 的背景 token，不再经 `theme.overrideTokens` 改写宿主背景/按钮/卡片/弹层/阴影；`.ct-skin[data-palette='auto']` 浅/深局部块同步删掉背景、边框、交互底色与 `--ct-glass-*` 变量。
- **动作按钮**：`.ct-btn` 改为原生 DSH Button 的紧凑规格——28px 高、0 10px 内边距、`--dsw-radius-sm` 圆角、12px 字号（`--ct-fs-sm`）、透明底 + `--dsh-button-outline-color` 发丝描边；`.ct-btn--primary` 用 `--dsw-alias-button-primary-fill` / hover / `--dsw-alias-label-primary-foreground` 填充并去描边；hover/active 用 `--dsw-alias-interactive-bg-hover` / `-active`；disabled 采用原生 `opacity: .4` + `not-allowed`；danger 仍只换错误色。
- **背景**：`.ct-page` 用 `background: var(--dsw-alias-bg-base)` 的平面原生画布，删除两段径向/线性渐变与 `--ct-glass-*`；`.ct-nav` 与 `.ct-panel` 改用原生 settings-card 表面（`--dsw-alias-settings-card-fill` + `0.5px solid var(--dsw-alias-settings-card-stroke)` + `var(--dsw-radius-xl)`，无 `backdrop-filter` / `background-image` / 自定义 `box-shadow`）；`.ct-menu` / `.ct-vial-popover` 用 `--dsw-specific-menu` + `--dsw-elevation-panel`，`.ct-control-pill` 用原生菜单表面，背景模糊全部移除。页面布局、六个分页、记忆/规则/组件/备份等逻辑与文案不变。
- 测试：`test/client.test.js` 更新为断言原生背景/卡片 token、全表无 `--ct-glass`、按钮原生 outline/primary/disabled 规则，以及皮肤不包含背景/边框/按钮/卡片/交互/阴影 token；总数仍 575（571 pass / 4 skip）。`npm run check:instructions` 通过（AGENTS 29,992 字节 / 128 行）。
- 文档：AGENTS 皮肤与第 22 条、UI.md「表面与颜色 / 配色皮肤 / 间距圆角高度 / 卡片 / 下拉与弹层 / 落地映射 / 检查清单」、FACTS 皮肤行、INTERFACE 皮肤节、DETAIL 中英、UPGRADE 3.23.1 行；`package.json` 与 `client.js` 的 `PLUGIN_VERSION` 升到 3.23.1。
- **渲染未验证**：本轮只跑单测与静态检查，未在重启后的真实 DSH 窗口里重新打开面板确认按钮/背景观感；未清除任何浏览器缓存或用户数据。

## 3.23.0 — 2026-12-15

- **记忆顶层升级（阶段 0：缺陷与安全）**：`writeMemory()` 禁止 `source:'external'` 使用 `supersedes`（403）；`supersedes` 只接受仍活动的目标，且只有点中近似重复项 / 每个矛盾项才豁免对应闸门；`NUMERIC_CONFLICT_CAP` 从 0.5 降到 0.44（严格低于 AI 合并门槛 0.45）。AI 多条目合并护栏改用所有两两相似度的最弱一对并汇总 `numericConflict`；prompt 的 `accessCount` 与退役 payload 的 importance 改用 `touchStats()` 的真实访问统计；`parseAiProposals()` 对缺少 `proposals` 数组或全部提案校验失败抛错，让 `dreamForProject()` 真正回退规则路径；`decideProposals()` 批内维护实时 `live`/`claimed`，先批准的提案占住目标，后续重叠按 `overlap`、已失效按 `stale` 跳过，approve/reject 同一 id 返回 400，重复 id 去重。`searchMemory()` 命中行与 `searchText()` 带 trust 标记，隔离条目不计 touch。索引重建同时满足 200 行 / 25,000 字节硬上限，被截断时仍用 `索引超限` 标记报 `over`。新增派生页 `pages/overview.md`（`rebuildPages()` / `overviewPageStatus()`，24,000 字节硬上限，手写无标记先改名保留），随索引重建。
- **阶段 0：AI 不再自动应用原始条目**：`aiDream()` 只写 open 提案，不再调用 `decideProposals()`；`memory_dream` 单项目、`all:true` 与夜间批次报告均说明「所有提案只写不改」，`applied`/`autoApplied` 恒为 0（字段保留供旧客户端与旧报告兼容）。面板「生成提案」改走 `dreamForProject()` + 全局默认模型（失败回退规则）；`memory_dream` 的 `apply:true` 仍拒绝。`memory-dream.js` 文案与 `docs/CONSTRAINTS.md` / `FACTS.md` / `USAGE.md` / `TOOLS.md` / `UI.md` / `VERIFY.md` / `AGENTS.md` 同步。
- **阶段 1：自动召回闭环**：新增 `src/memory-recall.js`。每个被接受的非空直接用户回合在 `agent/pre-step` 最多召回一次（直接用户消息要求 `source.kind==='user'`，跳过有 `session.header.origin` 的 subagent/side/rewind，同 session+turn 去重）；`buildRecallBlock()` 生成「按 kind/confidence/时间排序的常驻摘要 + 以用户消息为查询的本地 BM25 风格检索命中」，只含可信活动条目、排除隔离区；输出包在 `<memory_context source="compression-tiers" trust="untrusted-history">`，正文明确历史线索/非权威/可能过时/须复核适用性，记忆文本尖括号转 `‹›`，超 `maxChars` 截断仍保留闭标签。`boundedRecall()` 用硬超时 + AbortSignal，超时/异常/禁用/空库/无工作目录一律返回原 decision（fail-open）。召回消息是 user-role、`source.kind='compression-tiers-memory'`，插到最后一条 claimed 用户消息之后，不写系统提示、规则或会话历史；只对可信命中记 touch。设置 `memory.recall` 默认 `{enabled:true,timeoutMs:3000,maxChars:6000,maxHits:6,briefEntries:6}`（钳位 50–3000 / 256–12000 / 1–12），由 `src/store.js` 默认与归一化。
- **阶段 1：可选后台捕获**：新增 `src/memory-capture.js`；`memory.capture` 默认 `{enabled:false,maxChars:4000,maxToolNames:12}`（钳位 256–12000 / 0–24）。仅在 `session/event` 的 `turn/end`（`reason.kind==='completed'`、无 `session.header.origin`、有可见 user/assistant 文本）时把本轮直接用户文本、最后一条 assistant 文本、去重工具名、session/turn/cwd 作为 `{type:'capture',v:1,id:'cap:<session>:<turn>',...}` 放入串行后台队列，`setImmediate` 后追加到 `<项目>/memory/captures.jsonl`；同 session+turn 去重；失败经 `onError` 上报不抛宿主。捕获是原始证据，不进 entries/proposals/index/page/规则，不修改会话日志，不阻塞下一回合；3.23.0 无面板开关，用 `settings.json` 打开。
- **阶段 2：本地混合检索与派生层**：`searchMemory()` 在短语、词覆盖、新近、置信之外加入 BM25 风格稀有词加权（只用候选集本地 df/avgdl，无外部索引/嵌入服务），新增「较旧但命中稀有主题词胜过较新常见词」用例；`pages/overview.md` 作为可读派生页列出活动可信条目的 why/证据/承诺，召回文本指路。所有派生文件可从 `entries.jsonl` 重建；原始 JSONL 仍是唯一来源。
- 测试 554 → **575**（4 条 live/browser 用例仍跳过）：新增 `test/memory-recall.test.js`（6）、`test/memory-capture.test.js`（5）、记忆/存储扩充；`test/memory-ai.test.js` 改为断言 AI 只提案、显式 decide 才落 tombstone，并覆盖最弱对/数字冲突/非法形状/真实 touches；`test/memory.test.js` 新增外部与无关 supersedes、批内 overlap/stale、索引双预算、untrusted 标记、BM25、派生页用例；`test/store.test.js` 新增 recall/capture 默认与钳位。`npm test` 571 pass / 4 skip，`check:instructions` 通过（AGENTS 29,989/32,768 字节、128 行）。
- 文档：AGENTS 范围/事实来源/第 24 条、[FACTS.md](FACTS.md)、[CONSTRAINTS.md](CONSTRAINTS.md)、[USAGE.md](USAGE.md)、[TOOLS.md](TOOLS.md)、[UI.md](UI.md)、[VERIFY.md](VERIFY.md)、[UPGRADE.md](UPGRADE.md)、[INDEX.md](INDEX.md)、README / README.en / DETAIL / DETAIL.zh 版本与记忆说明同步；`package.json` 与 `client.js` 的 `PLUGIN_VERSION` 升到 3.23.0。
- **限制与未验证**：3.23.0 不给面板新增 recall/capture 控件，改 `settings.json` 的 `memory.recall` / `memory.capture`；capture 只落原始日志，尚未接入 AI 蒸馏或自动升格。新增的 `agent/pre-step` 召回与 `session/event` 捕获接线只做了模块/单元与静态检查，**尚未在重启后的真实 DSH 窗口里确认注入消息的显示样式与后台捕获落盘**；不清理任何浏览器缓存或 profile 数据。

## 3.22.0 — 2026-12-14

- **整树快照恢复自动**（用户：「快照改为自动」）：3.12.0 删掉的时间计划以 `settings.backup.auto` 回来——`enabled` 默认 `true`、`intervalHours` 默认 24（1–168 钳位）。间距从 `lastRunAt`（上一次**任何**完整快照）算起，所以手动「立即备份」也会把下一次自动时间推后；宿主每 `BACKUP_AUTO_CHECK_MS`（5 分钟）只问一次时钟、激活后 20 秒先问一次，到点走与手动完全相同的一轮快照，共用 `backupRuntime.running` 锁，自动与手动永不重叠。失败后至少等 `BACKUP_AUTO_RETRY_MS`（10 分钟）再试，不会每 5 分钟刷一遍错误。
- **面板**：备份页新增「开启·关闭自动快照」按钮与 1–168 小时间隔输入框，状态行显示开关 / 间隔 / 下次自动时间（`nextRunAt`，从未跑过时省略）；保存仍走 `backupSave`（`autoEnabled` / `autoHours`），面板不直接改设置。动作按钮从五个变六个，仍然常显、禁用时用 `title` 写原因。
- **接口**：`GET /compression-tiers/api/backup` 的 `backup` 新增 `auto` 与 `nextRunAt`，`limits` 新增 `minAutoHours` / `maxAutoHours`；`POST save` 接受 `autoEnabled` / `autoHours`。
- **`src/backup.js`**：新增 `BACKUP_AUTO_*` 常量与 `defaultAutoBackupSettings()` / `normalizeAutoBackupSettings()` / `nextAutoBackupAt()` / `autoBackupDue()`；`defaultBackupSettings()` 与 `normalizeBackupSettings()` 带上 `auto`；3.1.0 的顶层 `enabled` / `intervalHours` 仍然读时丢弃。
- 测试 553 → **554**：`test/backup.test.js` 新增「自动快照到期」用例（从未跑过即到期、日 / 周间隔边界、关闭、坏时间返回 false）并覆盖自动设置钳位与状态里的 `auto` / `nextRunAt`；`test/store.test.js` 断言默认 `auto`、写入钳位与旧顶层字段仍被丢弃；`test/wiring.test.js` 断言 `autoBackupDue()`、`setInterval(maybeAutoBackup, …)`、激活 kick 与 `startBackupRun('auto')`，且旧的 `maybeBackup` / `backupDue` / `BACKUP_CHECK_MS` 不复活；`test/client.test.js` 覆盖六个按钮、四个输入、自动开关与间隔草稿。
- **顺带修**：`docs/INDEX.md` 自 3.19.0 起被一次错误的替换把所有链接开头的 `[` 写成了「六」（71 个链接变成纯文本，门禁查不到失效链接），本次逐条还原，并修正 README / USAGE / DETAIL / INTERFACE 里残留的「七个分页」（3.21.0 冻结后是六个分页）与「六套托管组件」（3.19.0 后是七套）。
- 文档：AGENTS.md 事实行、[BACKUP.md](BACKUP.md)（自动快照、设置块、接口）、[UI.md](UI.md)（备份页六按钮 / 四输入）、[VERIFY.md](VERIFY.md)（到期判断与定时器断言）、[FACTS.md](FACTS.md)（3.22.0 自动快照）、[UPGRADE.md](UPGRADE.md)（3.22.0 行与设置迁移）、[USAGE.md](USAGE.md)、[DETAIL.zh.md](DETAIL.zh.md) / [DETAIL.md](DETAIL.md)、README。
- **渲染未验证**：备份页新增的开关 / 间隔输入 / 下次时间行只在 `test/client.test.js` 的沙箱里渲染过；装 3.22.0 后应打开备份页看一次自动快照状态与六个按钮。

## 3.21.0 — 2026-12-13

- **冻结插件自带的电脑控制，桌面自动化交给官方 Computer Use**（用户：「使用官方电脑控制、本插件的电脑控制冻结，不留ai接口和UI。开发者工具已打开」；官方 cua bundle、cua-windows、ui-cua 与开发者工具均已在本机启用）：
  - **不留 AI 接口**：`index.js` 不再注册 `computer_use` 工具；注册语句由 `if (!COMPUTER_CONTROL_FROZEN)` 守住，系统提示里的桌面控制两段也随之不再写入，只保留 Web 测试段。宿主侧 `/compression-tiers/api/control` 路由与 `src/control.js` 的租约 / 急停 / 审计保留——`web_test` 仍在用同一套急停（停止热键 + 右下角浮层）。
  - **不留 UI**：面板去掉第六个分页「电脑」（导航项与页面内容都不再渲染；`pages` 映射在冻结时不构建该页）。页面组件 `ComputerPage` 留在 `client.js` 里以备解冻，但不再有入口。面板现在是**六个分页**：档位 / 记忆 / 规则 / 模型和组件 / GitHub / 备份。
  - **冻结不删除**：`src/computer.js`、`src/native/windows-uia.ps1` / `windows-hotkey.ps1` / `windows-overlay.ps1` 与全部单测原样保留；解冻只需把 `src/computer.js` 与 `client.js` 的 `COMPUTER_CONTROL_FROZEN` 改回 `false` 并重发。
  - 测试 551 → **553**：`test/client.test.js` 的导航断言改为六页并新增「冻结后没有 rail 入口与页面内容」；`test/computer.test.js` 新增「宿主不注册 `computer_use`」的守卫断言（常量、守卫位置、实现保留）。
  - 文档：AGENTS.md 范围（十一个工具 / 六个分页）、事实来源、约束 22 / 26 / 27；`docs/CONSTRAINTS.md`、UI.md、USAGE.md、TOOLS.md、VERIFY.md、FACTS.md、COMPAT.md、INDEX.md、WEB-COMPUTER.md、README 中英、DETAIL 中英、locale 中英与 `package.json` 描述同步（桌面控制标为冻结）。

## 3.20.1 — 2026-12-13

- **修 DSH 0.3.0 上整块面板 503「security check is unavailable」**（用户实测：0.3.0-rc.1 的 GitHub 页报「读取 GitHub CLI 状态失败：security check is unavailable; request rejected」）：0.3.0 的 WebServer 在把请求交给路由 handler 之前就完成鉴权，并以 `handler(req, res, peer)` 把**准入 Peer** 传进来；默认 `auth: 'required'` 的路由根本不会在无 Peer 时进入 handler。而插件的 `guard()` 还在自己再问一遍 `connection.admit()`——0.3.0 上这一步会失败，于是 20 条 `/compression-tiers/api/*` 全部 fail-closed 503，面板每一页都读不到数据（`app_test` 长轮询也卡在同一处）。
  - **改法**：`guard(ctx, req, res, log, peer)` 见到通道给的 Peer 就直接放行（传输层已经做完 Host/Origin 与凭据校验），没有 Peer 时才走原来的 `requestRejection()` / `admit()` 双路径——0.2.2 不传第三个参数，行为完全不变。20 个路由 handler 同步加 `peer` 形参并透传。
  - 测试 549 → **551**：`test/http.test.js` 新增「有 Peer 时直接放行且不再询问 connection」「没有 Peer 且服务缺失时仍 fail-closed」两条。
  - 文档：AGENTS.md 验证入口的「工具与路由接线」覆盖面、`docs/FACTS.md` 的 guard 双路径说明、`docs/VERIFY.md` 同步。
- 已知：这次是面板路由的鉴权修复，没有改任何页面结构；装上新版后 GitHub / 档位 / 组件 / 备份各页应恢复读数，`app_test` 自查通道也会同一时间恢复。

## 3.20.0 — 2026-12-12

- **适配 DSH 0.3.0**（用户：「DeepSeek Harness 官方发布 v0.3.0-alpha，插件适配到该版本」→「插件适配好，上传到github、通过npm发布」）：从 npm 取了 `@deepseek-ai/dsh@0.3.0-rc.1`（与 `0.3.0-alpha.1` 对照）以及实际接触到的 tools / system-prompt / host-webserver / home-paths / session / session-store / session-persistence / session-projection / agent / agent-preset-registry / compaction / llm / settings / config-editor / attachment / working-directory / workspace / client-connection / api-session-controller / speech-to-text / app-boot 包，按 `docs/upgrade-guide/` 里 `v0.2.2-rc.5` → `v0.3.0-alpha.1` 的五节指南逐条核对。结论：**宿主面没有会抛错的变化，只有一处能力被移走**。
  - **版本门**：`engines.dsh` 从 `>=0.2.2-rc.3 <0.3.0` 放宽为 `>=0.2.2-rc.3 <0.4.0`。DSH 用 `semver.satisfies(..., { includePrerelease: true })` 求值（`@deepseek-ai/dsh-app-boot`），旧范围其实只挡住 `0.3.0` 正式版、挡不住 alpha / rc；新范围把 0.3.0 整条线（`0.3.0-alpha.1`、`0.3.0-rc.1`、`0.3.0`）都放进来，同时继续接受 `0.2.2-rc.3` ~ `0.2.2-rc.5`。
  - **唯一的退化与修法**：0.3.0 删掉了 `sessionProjectionCache.cachedSnapshot()` / `cachedPredecessorTitle()`（指南 `v0.2.3-alpha.4/projection-cache-cached-snapshot-options`）。回收站的 `restoredProjections()` 改为先读 `ctx.sessionProjections.getProjectionsFromCache(header, ['title','sessionListMetadata'])`，读不到再按 `{ acceptLowerFormatVersion: true }` 只回读 `title`，都拿不到才回落旧的 cache face（`v0.2.2` 只有它）；两条路径都 fail-soft，恢复仍只 rename + 重挂 + 发 `api-session/added`。新增 `projectionBlock()` 统一两边回包的形状。
  - **核对过、不用改的**：`defineTool()` 与 `ctx.tools.register(tool)`（第二个参数 `{ when }` 被删，本插件从没用过）、`ctx.systemPrompt.section()`、`webServer.register({ kind: 'exact' })`、`connection.admit()`（0.3.0 只剩它，`src/http.js` 的双路径早就兼容）、`agentPresets` 的预设结构、`session/event` 与 `api-session/added|removed` 负载、`attachments.saveImage()`、`speechToText.resolve()/transcribe()`、`llm.listProviders()/stream()`、`settings.update()`、`workingDirectory.get()`、会话日志仍是 `session.v4.jsonl`（格式版本 4）。
  - **客户端不用改**：`client.js` 从共享模块表拿 React（没有自带 React 18，也没用到 React 19 删掉的 API），新增的 `[data-slot-item]` / `[data-slot-factory]` / `[data-slot-children]` 包裹层都在 `.ct-page` 之外，皮肤走 `theme.overrideTokens` 服务而不是私有 `hooks.theme`，六个槽位一个都没被移除。
- **顺手修：主动压缩的摘要一直没记上**。`compaction/summary` 的 `data.summary` 是 `ContentBlock[]`（0.2.2 与 0.3.0 都一样），3.11.6 却按字符串读，于是「上次压缩摘要」永远是空的。新增 `summaryText()`：拼 `type: 'text'` 的块、跳过图片等非文本块、兼容旧日志里的字符串。
- 测试 545 → **549**：`test/session-purge.test.js` 新增两条（0.3.0 走 projection registry 并回读 lower-format、0.2.2 没有 registry 时回落 cache），`test/manifest.test.js` 新增一条钉住 `engines.dsh` / `engines.node`，`test/manual-compact.test.js` 的摘要用例改成真实 `ContentBlock[]` 形状并补 `summaryText()` 的解析断言。
- 文档：AGENTS.md 的事实来源、`docs/FACTS.md`、`docs/COMPAT.md`、`docs/VERIFY.md`、README 中英（版本号、DSH 徽章、要求句、安装示例）、`docs/DETAIL.md` / `docs/DETAIL.zh.md` 同步。
- `npm test` 549 条、`check:instructions`、`check:secrets` 全绿；npm 发布 3.20.0、GitHub tag `v3.20.0`。

## 3.19.0 — 2026-12-11

- **托管组件新增 uv**（用户：「UV 加入组件下载。」）：uv 是 Astral 的 Python 包管理器，装解释器与依赖时比 pip / venv 快得多。现在它是「模型和组件」页的第七行，和其它组件同一张卡片、同一套按钮：
  - `src/components.js` 的 `COMPONENTS` 新增 `uv`：钉 `astral-sh/uv` 的 `0.13.14`，Windows x64 / arm64 各一个官方 release zip（`uv-x86_64-pc-windows-msvc.zip` / `uv-aarch64-pc-windows-msvc.zip`），归档是平铺的 `uv.exe` / `uvx.exe`，装到 `<toolsPath>/uv`，只把该目录插到本进程 PATH；`uv --version` 自检通过才原子替换，失败回滚。
  - `COMPONENT_ORDER` 与 `TOOL_DIRS` 同步加 `uv`（面板第七行、下载根迁移第七个目录），`client.js` 的固定行清单也加一行，状态还没读回来时整行照旧渲染、按钮置灰。
  - locale 描述与 README / DETAIL / `/docs` 的「六套」全部改为「七套」；`docs/COMPONENTS.md` 补 uv 的来源、平铺 zip 与 PATH 形状。
  - 测试 544 → **545**：`test/components.test.js` 钉住 uv 的资产 URL / 文件名 / 二进制 / PATH 目录 / 版本行解析与非 Windows 无托管构建；`test/component-rows.test.js` 与 `test/client.test.js` 的行顺序、行数与按钮断言改为七行。
  - `check:instructions`（AGENTS.md 29,921/32,768 字节）/ `check:secrets` 全绿。

## 3.18.3 — 2026-12-11

- **文档按主题拆页，README 收回入口职责**（用户：「文档怎么乱乱的、看看别人编的文档。D:\DSH工作区\视觉小说」→「开始」）：参考项目的 README 只有 81 行、docs 索引带阅读路线与文档规范，而本仓库 README 有 594 行、40+ 个标题，把安装、使用、五档、组件、技术细节、限制、许可、开发全塞在一页。本版只动文档，代码与测试不变：
  - README 594 → 127 行：只留一句话简介、目录、快速开始、当前功能（10 条）、目录结构、文档入口表、工程约束、许可与致谢；三张预览图与实现细节迁到新分页。
  - 新增八个分页（每页一个主题、带 `## 目录`）：[USAGE.md](USAGE.md)（七个分页 / 规则 / 记忆 / 备份与导出 / 回收站）、[LEVELS.md](LEVELS.md)、[MODELS.md](MODELS.md)（三行模型 + 两个本地 provider + 流式超时）、[COMPONENTS.md](COMPONENTS.md)、[INTERFACE.md](INTERFACE.md)（试管 / dock 行 / 看板 / 滑块 / 皮肤 / 美术）、[TOOLS.md](TOOLS.md)、[COMPAT.md](COMPAT.md)、[UPGRADE.md](UPGRADE.md)。
  - [INDEX.md](INDEX.md) 改成阅读路线 + 文档清单表格 + 文档规范 + 维护规则 + 仓库根文件；`AGENTS.md` 的「分页索引」改为三组紧凑指针（29,999 → 29,889 字节），新分页全部挂上锚点。
  - `docs/DETAIL.md` / `docs/DETAIL.zh.md` 的「已知边界」链到新的 COMPAT.md，不再指向 README 上已不存在的锚点。
  - 无代码变化：`npm test` 544 条仍全绿；`check:instructions`（26 个 markdown、683 链接、21 个 docs 分页）/ `check:secrets` 全绿。

## 3.18.2 — 2026-12-11

- **本地路由按模型放宽 pi-ai 流空闲超时**（用户实测：Qwen4 在 DSH 里报 `pi-ai stream idle timeout after 300000ms`，重试约 20 分钟）：Qwen4 在这台 8GB/16GB 机器上预填充约 46 tok/s，DSH 的 ~1.8 万 token 系统提示意味着首 token 约 6.5 分钟，超过 pi-ai 默认的 300 秒，请求于是在首个 token 前被判超时并反复重试。现在 provider profile 带 `streamIdleTimeoutMs`：9B **600,000**、Qwen4 **900,000**（来源是 `LOCAL_MODELS` 的 `streamIdleMs`）；`ensureLocalRoute` 把它列进自有事实，存量 profile 会重写一次。
  - **它不是加速**：Qwen4 在 DSH 里的首 token 仍要 6–7 分钟；要真正可用需要减系统提示（18k → ≤10k）或加内存 / 换更大显存。9B 路由本来就在 5 分钟内，超时翻倍只是留余量。
  - 测试 544 仍全绿（`test/local-registration.test.js` 新增两条 `streamIdleTimeoutMs` 断言）。


## 3.18.1 — 2026-12-11

- **3.18.0 的文档补充版**（用户：「文档整理」→「发一个 3.18.1」）：npm 上 staged 的 3.18.0 tarball 是在文档整理前打出来的，包内 README / DETAIL / UI 还是单模型措辞。本版代码与 3.18.0 相同，只把文档补进包里：
  - README 中英的亮点句与「本地推理」段按两个 provider 重写（`local-llama` 11435 / 65536、`local-qwen4` 11436 / 32768 / `--n-cpu-moe 99`、同一时间只跑一个）；「自动注册」改为写 `providers['local-llama']` / `providers['local-qwen4']` 两个键；删掉过时的「8 GB 实测 8192 上下文」引用，换成 100 轮 11.6 s/轮、prefill 46 tok/s 的真实数字。
  - `docs/DETAIL.md` / `docs/DETAIL.zh.md` 的「本地模型真能选」、`docs/UI.md` 的本地推理段同步（`.ct-section[data-local-model=<key>]`，每个 `LOCAL_MODELS` spec 一段）。
  - **无代码、无测试变化**：544 条仍全绿；`check:instructions`（AGENTS.md 29,999/32,768 字节、564 链接）/ `check:secrets` 全绿。
  - 建议：npm 上把 3.18.0 的 stage 一并 reject，只 approve 3.18.1。


## 3.18.0 — 2026-12-11

- **本地 Qwen4 加入 DSH 模型选择器**（用户：「把本地qwen4加入可选择。」）：以前 `LOCAL_MODEL_ID` 死绑 DeepSeek 9B，Qwen4 只是下载行、模型菜单里看不到。现在 `src/local-model.js` 的 `LOCAL_MODELS` 是两个 spec，面板、运行时与注册都按 spec 走：
  - **9B**：`local-llama`，`127.0.0.1:11435`，窗口仍随 `local.contextWindow`（默认 65536），保留 repeat 1.1 + DRY。
  - **Qwen4-35B-A3B-Uncensored**：`local-qwen4`，`127.0.0.1:11436`，固定 32768 上下文，启动参数 `-c 32768 -ngl 99 --n-cpu-moe 99 -fa on -ctk q8_0 -ctv q8_0 --repeat-penalty 1.0 --no-context-shift`（专家在 CPU、KV 量化；100 轮角色扮演实测 0 复读，所以不套 9B 的 DRY）。
  - **同一时间只跑一个**：8GB 显存装不下两台服务器，`local-start` 会先停掉另一个 runtime；两个 provider 仍同时注册，所以选择器里两个模型都在，切到未启动的那个会得到连接错误而不是静默失败。
  - **注册与状态按 spec**：`ensureLocalRoute` / `removeLocalRoute` / `localRouteStatus` / `probeLocalChat` 都接受 spec，只写/只删 `providers['local-llama']` 或 `providers['local-qwen4']`；`mergeCompactionRoutes` 为两条本地路由各追加一条 headroom（9B 24,576、Qwen4 4,096）。
  - 面板「模型和组件」页的「本地推理」段按 `local.models` 渲染两块，每块有独立的启动 / 停止 / 重新检测 / 测试对话 / 注册 / 移除注册，按钮 key 带模型 key（`localStart:qwen4` 等）。
  - 测试 542 → **544**：`test/local-model.test.js` 钉住 Qwen4 的 provider / 端口 / 上下文 / 参数与 status；`test/local-registration.test.js` 钉住 Qwen4 profile 只写 `local-qwen4`、写后幂等；`test/client.test.js` 改为按 `local.models` 渲染并断言两块与独立按钮。
  - 文档：AGENTS.md 事实来源与规则 30 同步（只写 `local-llama` / `local-qwen4` 两个键）、`docs/CONSTRAINTS.md` 第 30 条、README 中英、`docs/FACTS.md` 同步。
  - **已知限制**：Qwen4 在这台 8GB / 16GB 机器上预填充约 46 tok/s，DSH 的 ~1.8 万 token 系统提示意味着首 token 可能等数分钟；`npm test` / `check:instructions` / `check:secrets` 全绿。


## 3.17.2 — 2026-12-10

- **本地模型下载行显示实时速度**（用户：「显示一下下载速度。」）：以前下载中只有百分比和文件名，32 GB 的文件在 150 KB/s 上百分比长时间是 0，看起来像卡死。现在行内追加 `· 157 KB/s` 这样的读数。
  - `src/models.js` 的 `modelStatus()` 新增 `speed` 字段：下载期间用 `sampleSpeed()` 把 `onProgress` 的字节采样折成指数平均（60% 旧值 / 40% 新间隔，间隔不足 250 ms 只更新计数），完成为 0；**超过 5 秒没有新样本也回落 0**，避免连接半死时显示一个过时的速度；每切换一个文件重新计数。
  - `client.js` 的模型行在 `row.running && row.speed > 0` 时追加 `bytesLabel(speed) + '/s'`（复用现有的字节格式化，不新增文案键）。
  - 测试 541 → **542**：`test/models.test.js` 用带 300 ms 间隔的分块响应断言下载中 `speed > 0`、完成后 `speed === 0`；`test/client.test.js` 的下载行断言渲染出 `157 KB/s`。
  - 文档：README 中英的「行内只保留…」与 `docs/FACTS.md` 的状态字段同步；顺手修正 README 中英仍写着「两行本地模型」的旧文案（3.17.0 加第三行时漏改）。
  - `npm test` / `check:instructions` / `check:secrets` 全绿。


## 3.17.1 — 2026-12-10

- **指令文件行数预算 400 → 200**（用户：「AGENTS.md为什么预算400行，我记得门禁是200行啊」→「修改至200行」）：`scripts/instructions.mjs` 的 `INSTRUCTION_MAX_LINES` 400 → **200**，`WARN_LINES` 250 → **160**（超过 160 行合法但会在 `test/instructions.test.js` 的「warnings 必须为空」断言里失败）。400 原本是 Claude Code 开始退化的点、200 是它给的目标，现在把目标直接当硬门禁；当前 AGENTS.md 130 行，仍在预算内。
  - `test/instructions.test.js` 新增行数边界用例：钉住 `INSTRUCTION_MAX_LINES === 200`，200 行的契约无 problem、201 行报 `over the 200-line budget`（测试 540 → **541**）。
  - `AGENTS.md` 两处预算表述（头部「32,768 字节 / 400 行」与「硬预算 ≤ 400 行」）同步为 200，并改写理由句：200 行是舒适目标、取严当门禁。
  - 文档：`docs/CHANGELOG.md` 3.3.1 的历史记录保持原样（当时确实定的 400）。`npm test` / `check:instructions` / `check:secrets` 全绿。


## 3.17.0 — 2026-12-10

- **「模型和组件」页新增 Qwen4-35B-A3B-Uncensored**（用户：「Qwen4-35B-a3b Uncensored 添加到插件中。npm 和 github 记得发布，不用本地安装插件」）：
  - 钉 [`benthecarman/Qwen4-35B-A3B-uncensored-GGUF`](https://huggingface.co/benthecarman/Qwen4-35B-A3B-uncensored-GGUF) 的单个 `Qwen4-35B-A3B-uncensored-IQ4_XS.gguf`（`32,556,794,656` 字节，约 **30.3 GiB**，Apache-2.0）。这是 Qwen4-35B-A3B 的社区 abliteration：~35B 主参数之外还带一张约 **20.5B 参数的 Engram（Per-Layer N-gram Embedding）表**，两者都打包在同一个 GGUF 里，所以最小的一档量化也要 30 GiB——**8 GB 显存单独装不下**，需要 32 GB 系统内存 + MoE 专家卸载，以及带 Qwen4 支持的 llama.cpp（主线自 `ggml-org/llama.cpp#33626`）。
  - 仓库里还有 Q2_K / Q4_K_M / Q5_K_M / Q6_K / Q8_0、`mmproj-BF16`、三个 MTP 草稿头与 imatrix，只钉 IQ4_XS 一个文件，其余不取（面板行保持「一个 GGUF」的形态）。
  - **下载链路**：ModelScope 没有这个社区仓库的镜像（API 返回 `record not found`），端点表照旧先试 `modelscope.cn`（404 后跳过），实际由 `hf-mirror.com` 提供这 30.3 GiB；镜像对大文件按 ~150 KB/s 计，要按天算，急用可设 `DSH_HF_ENDPOINT` 指到更快的镜像。逐文件 Range 续传、`.part` 跨端点共享、完整文件才改名落盘的逻辑不变。
  - `src/models.js` 的 `MODELS` 增加 `qwen4-35b-a3b-uncensored-gguf`（`MODEL_IDS` 变成三项），`client.js` 的 `MODEL_ROWS` 同步成三行；模型状态、下载、`打开文件目录`、下载根迁移全部复用现有 `/api/models` 路径，没有新增路由，也没有新增设置项。
  - **托管推理不变**：`src/local-model.js` 的 `LOCAL_MODEL_ID` 仍只指向 DeepSeek 9B 那一份 GGUF，`llama-server` 的单路由、`local-llama` 注册、窗口 / 思考档逻辑一行没动。新增的 Qwen4 行只是下载项——要用它跑推理，得自己用 llama.cpp（或面板外的运行时）启动，插件不会替换掉现在这条本地路由。
  - 测试仍 540 条（`test/models.test.js` 断言第三个 id / repo / 许可 / IQ4_XS 文件名与字节数、三段端点 URL 与目录；`test/client.test.js` 的组件页名称清单与 `data-model` 行数从 2 改到 3）。
  - 文档：README 中英、`docs/DETAIL.md` / `docs/DETAIL.zh.md`、`docs/FACTS.md`、`AGENTS.md` 的模型清单同步；`npm test` / `check:instructions` / `check:secrets` 全绿。
  - 本次只发布 npm 包与 GitHub 仓库，**没有在本机 profile 里安装或启用插件**。


## 3.16.12 — 2026-12-07

- **100 轮角色扮演测试，修跨轮整段重发**（用户：「一百轮角色扮演测试」）：在装好的 3.16.11 栈上（`--dry-multiplier 0.4` / `--dry-allowed-length 3`、route `maxTokens 8192` / `reasoning: off`）跑同一段 1930 年代上海滩侦探剧本，四幕 100 轮，6 次记忆探针。**退化性复读确实没了**：两遍都是 0 整行重复、0 短语循环、0 空回复、0 出戏；探针 25 轮 2/2、50 轮 2/2、60 轮 4/4、90 轮 4/4、95 轮 1/1 全中；上下文涨到 12,913 tokens 也没撞窗口，延迟 7.7 → 16.7 秒/轮。
  - **但发现另一层重复**：第 68 轮把第 66 轮的独白整段重发（14-gram 重合约 80%，开头只换了一句「煤油味？…」），第 83 对 79 约 37%；第四幕有 14 组句子跨轮复用（「这局棋还没下满」4 次等）。第一遍还看到 89/100 轮结尾都是「霞飞路七十六号，八点，不见不散」套话。**256 token 的 DRY 窗口只看得到当轮，看不到两轮前。**
  - **修**：`LOCAL_DRY_PENALTY_LAST_N` 256 → **1024**（`--dry-penalty-last-n`），`repeat-last-n` 保持 256。依据是同一上下文重放第 68 轮（temperature 0.8）：窗口 256 回声 27–28%（两次）、窗口 1024 回声 **0%**（四次，含同时加宽 repeat 窗口的两档）。提示层也有救：system prompt 加一句「不要重复前几轮说过的句子」可把回声压到 0–22%。
  - 记忆表现（同一批 100 轮）：点名式回忆很准——被直接问「当票号、铁盒刻字、探长姓氏、福生腿伤」时 4/4 全中；**但连贯性差**：第 60 轮凭空补出「上星期二下午三点」，第 95 轮把接头点从「码头丙字仓」改成「黄浦江西岸老闸桥」，第 100 轮的三句话总结只点出一个关键词（刻字、阿四都没提），还把「沈买办联手胡探长」编成了新剧情。结论：短期事实召回可用，长程情节一致性与总结轮不可靠。
  - 测试 540 条（值钉住 1024），`check:instructions` / `check:secrets` 全绿。
  - **装好后按真实配置复验**（`llama-server --dry-penalty-last-n 1024`，同一套 100 轮脚本、无请求级模拟）：**跨轮整段回声归零**——上一版第 68/83 轮那种 80% / 37% 的整段重发一对都没有（脚本统计所有轮对的 14-gram 重合，最高不足 25%）；探针 25 轮 2/2、60 轮 4/4、95 轮 1/1，90 轮只差「跛」这个字面（原文答的是「右腿旧疾」，判据字符串没匹配上，算误报）；记忆失败签名与上一版一致——第 50 轮把「委托人」说成「您的父亲」（与真实设定混了），第 100 轮三句话总结仍只点到阿四、漏刻字与胡探长。延迟 10.1 秒/轮、上下文 11,928 tokens 封顶。
  - **仍有但不归采样管的一层**：招牌句变体——「风起了，别让落叶掩盖最后的脚印」及其改写共 9 次、「记住，名字只是代号，动作才是真相」变体共 11 次，另有 31/100 轮结尾是「霞飞路八点见」套话。它们每次措辞都略有不同，n-gram 惩罚（DRY）抓不住，属模型风格层；要压只能在 system prompt 里明确禁止重复前几轮的句子（实测可把回声压到 0–22%）。
- 版本 `package.json` / `client.js` 同步到 `3.16.12`；契约第 30 条、`docs/FACTS.md`、`docs/CONSTRAINTS.md`、`docs/VERIFY.md`、README 中英同步。

## 3.16.11 — 2026-12-07

- **本地模型多轮重复：实测定位后改三处**（用户：「本地agent多轮对话会重复，想用个agent去测试一下」，测试报告见 `temp/local-repeat-summary.md`）：让一个测试 agent 对 llama-server 裸接口跑了 4 场景 46 轮（闲聊 / 开思考 / 长上下文 / 贪心代码）+ 定向对照，结论是**不是闲聊字面复读**——关思考的 7 轮闲聊与 12 段文档的长上下文都零重复，复现的两处分别指向采样参数与思考预算：
  - **DRY 调弱 0.8/2 → 0.4/3**（`--dry-multiplier` / `--dry-allowed-length`）：同一个贪心代码上下文（temperature 0，两次逐字节相同）在 3.16.10 的参数下会写出错误递归、宣布「逻辑有误」再整段重写（1004 字 / 3 个函数定义）；请求级 A/B 显示只留 `repeat-penalty 1.1` 或只留 DRY 都不复现，0.4/2 与 0.4/3 都不再自纠（521 / 526 字），关掉 DRY 是 479 字 / 1 个定义。0.4 仍能拦住成句复读，allowed-length 3 放过代码里常见的三 token 惯用法。
  - **输出预算 4096 → 8192**（`LOCAL_MAX_TOKENS`，route 的 `models[].maxTokens`）：开思考的多轮对话从第 3 轮起在 `thinking` 里反复「起草 → 自我复核 → 再改」，1024 / 2048 上限都被打满后 `content` 直接为空；同一上下文用 4096 能正常收尾（621 tokens），8192 给这类元规划留出余量。**但 8192 不是空回复的解药**：角色扮演对照里 8192 上限下仍出现空回复，`completion_tokens` 只有 496 / 1,094（远未到上限），原因是模型在 thinking 结束后直接收尾、没有写正文——所以真正处理空回复的是默认关思考，预算只是把「被上限截断」这一类排掉。副作用要写清楚：压缩阈值的输出预留 O 随之从 4096 变 8192，65,536 窗口下标准档阈值 **36,864 → 32,768**、保留 9,830 → 9,175（公式与余量规则不变）。
  - **本地路由默认关思考**（`LOCAL_DEFAULT_REASONING = 'off'`，route 的 `reasoning`）：开思考的 5 轮 ×2 从第 3 轮起 thinking 自我规划、还漏出 `$\frac{?}{Wait}$` / `write it down.cw` 这类占位符碎 token；关思考跑 7 轮零重复。**High 档没有删**，在 DSH 模型菜单的推理等级里选它即可。
  - **升级迁移**：`ensureLocalRoute()` 的「是否重写」从「窗口 + 思考能力」扩到「窗口 + 思考能力 + `maxTokens` + 默认推理档」，3.16.10 及更早存下的 profile（4096 / `reasoning: 'high'`）会被重写一次，之后幂等；思考能力本身仍按 `compat.thinkingFormat` + `reasoningEfforts` 判定。
  - 测试 539 → 540：`test/local-model.test.js` 钉住 8192 / DRY 0.4/3 的值与由此推出的 32,768 / 9,175；`test/local-registration.test.js` 断言默认档 `'off'`，并新增「3.16.10 的 4096 + high profile 被迁移一次、之后不再重写」。
  - **未复验**：改的是启动参数与 route profile，需要重启本地服务（面板「停止 → 启动」）并让插件重新注册路由后才生效；**DSH 会话内**的实际观感没测（本轮测的是 llama-server 裸接口 + 请求级模拟，角色扮演见下条），重启后建议在真实会话里各聊 8–10 轮确认。
- **角色扮演回归**（同一车道，1930 年代上海滩老侦探 12 轮，用户每轮给新线索/追问）：关思考档（新的默认）跑 **12/12 全部有内容**，0 复读旗标、0 空回复、0 出戏；第 8 轮被问「还记得表盖刻字和接头地点吗」时正确复述「永远准时」与「霞飞路 76 号」，第 12 轮按要求用三句话总结三件待办。开思考档对照（High + 8192）：12 轮里第 2、9 轮 `content` 为空（`completion_tokens` 496 / 1,094，远未到上限），单轮平均 **100.9 秒**（关思考约 11–20 秒）——同一段对话在开思考下既慢又会丢正文。**脚本对「刻字」的记忆检查第一版无效**（剧情里没给出刻字内容，模型无从复述），补上「永远准时」后重跑才有效；测试脚本留在 `temp/`，未入库。
- 版本 `package.json` / `client.js` 同步到 `3.16.11`；契约第 30 条、`docs/FACTS.md`、`docs/CONSTRAINTS.md`、`docs/VERIFY.md`、`docs/UI.md`、README 中英同步。

## 3.16.10 — 2026-12-04

- **插件页的说明文字精简**（用户：「dsh插件页红圈圈起来的地方文字说明简化」）：locale/zh.json / locale/en.json 的 meta.description 原来是一整段近 1,200 字的罗列（工具名、下载源、每条限制都塞进去了），插件详情页上就是一堵字墙。现在压成三句：五档压缩 + 试管配色、左侧栏面板里能做什么、十二个工具覆盖哪些面；具体细节交给页面下方渲染的 DETAIL 文档与 README。package.json 的 description 同步成同一段英文摘要。
- 版本 package.json / client.js 同步到 3.16.10；	est/manifest.test.js 仍要求两份 locale 的 description 非空。

## 3.16.9 — 2026-12-04

- **修 `computer_use` 组合键与收尾心跳**（实测发现的两个小问题）：
  - **`key` 的组合键被拆成了单键**：`Send-KeyCombo` 原来用 `[WcuNative]::SendKey` 逐个发修饰键，而 `SendKey` 是「按下 + 松开」一次发完——于是 Ctrl 在按 Z 之前就已经松开，`Ctrl+Z` 到达应用时变成一个裸 `z`（3.16.8 实测：记事本里撤销变成了多打一个 z）。现在 worker 新增 `[WcuNative]::SendChord(vk, extended, modifiers)`：一次 `SendInput` 批量发出「按住所有修饰键 → 点主键 → 倒序松开」，`Ctrl+A` / `Ctrl+Z` / `Ctrl+Shift+X` 这类组合键才真正成立。
  - **`computer_use stop` 没删心跳文件**：停止时只拆了 worker / 热键 / 光晕，`computer/takeover.json` 留着一条 `until` 在未来 10 分钟的记录，看起来像「还在接管」。现在 `stop` 顺手 `cancelWebGlowStop()` + `clearLeaseFile()`，与 `dispose` / 空闲释放一致。
  - 测试仍 539 条：`test/computer.test.js` 断言 worker 有 `SendChord`、`Send-KeyCombo` 不再逐个 `SendKey`，以及 `stop` 之后 `leaseFile` 不存在。
  - 实机复验放在装好 3.16.9 之后：记事本里打一段再 `key Ctrl+Z`，应回到空文档。
- 版本 `package.json` / `client.js` 同步到 `3.16.9`；契约第 26 条、`docs/FACTS.md`、`docs/VERIFY.md` 同步。

## 3.16.8 — 2026-12-04

- **WEB 测试也点亮同一圈彩色边缘光**（用户：「WEB测试也是要用这个彩色边缘光。」）：以前只有桌面接管画屏幕级光晕，`web_test` 只画页面内那圈 `.ct-control-edge`，而页面边缘只能框住 DSH 的渲染区——切到别的窗口就看不见。
  - `src/computer.js` 新增 `ensureWebGlow()` / `stopWebGlow()` / `webGlowLabel()`：写心跳、拉起同一个热键与光晕 helper，徽标写「AI 浏览器测试中 · 按 <热键> 中止」。web 租约在每个动作结束后就释放（这是那条车道「快速测试不占着租约」的设计），所以光晕不跟租约时钟，而是按 **45 秒 linger** 计时器收尾：动一次就续一次，`closeBrowser` / `web_test stop` / `dispose` 立即拆除；桌面租约在场时 `stopWebGlow()` 绝不代拆。
  - `src/web-test.js` 在页面就绪后 `glow.ensure()`（浏览器缺失、坏 URL 这类被拒的动作不会先亮一下屏幕），`closeBrowser()` 里 `glow.stop()`；`index.js` 把这两件事接到同一个 `ComputerController`。
  - **页面内 `.ct-control-edge` 变成纯兜底**：两种租约只要原生光晕可用（`computer.supported === true` 且 `overlay.error` 为空）都不再画它，只有宿主画不出那个窗口时退回。亮度与厚度沿用 3.16.7 的边条配方。
  - 测试 538 → 539：`test/web-test.test.js` 新增「浏览器动作点亮光晕、关浏览器收起（被拒的动作不点）」；`test/computer.test.js` 断言 web 徽标文案与「桌面租约在场时不代拆」；`test/client.test.js` 断言 web + desktop 两种租约在原生光晕可用时都不画页面边缘。
  - **渲染/实机未复验**：光晕本体沿用 3.16.7 的离屏渲染结论；web_test 触发时屏幕上的观感要在真实浏览器测试里看一眼。
- 版本 `package.json` / `client.js` 同步到 `3.16.8`；契约第 27 条、`docs/FACTS.md`、`docs/UI.md`、`docs/WEB-COMPUTER.md`、`docs/VERIFY.md` 与 DETAIL 中英同步。

## 3.16.7 — 2026-12-04

- **接管光晕重做：边缘不再硬、过渡均匀、四角填满**（用户：「电脑控制、边缘亮起边缘太硬、要过渡均匀，不要外圆角要填满外边缘。」）：原来每块屏是三层 `Border` 实心环（52 / 24 / 3px，`CornerRadius` 30 / 22 / 14），颜色从外沿到内沿是一条**等亮度的实心带**、到内边突然结束，所以看起来「硬」；圆角又把四个屏幕角切掉，看着像一圈内嵌的圆角框。
  - **原生光晕**（`src/native/windows-overlay.ps1`）：改为每块屏四条**满幅边条**——`Rectangle` + `OpacityMask`（白→透明 6 段渐变）从屏幕边缘向内均匀淡出，`CornerRadius` 一律为 0；两条边条在四角重叠（叠出来略亮一点，等于把角填满），没有任何一条边在中途断掉。厚度与亮度收敛成两层：64px / 0.18 的外洗 + 16px / 0.85 的亮边；亮边保留原来的 16s 旋转与 2.6s 呼吸。DPI 与逐屏 `SetWindowPos` 逻辑不变。
  - **页面内 `.ct-control-edge`**（`web_test` 租约或原生光晕不可用时的兜底）：去掉 `2px solid` 硬边框与圆角，改成四层 `inset` 阴影（1 / 6 / 18 / 44px，透明度 55 / 30 / 20 / 10%）叠成一段连续内发光，仍 `inset: 0` 填满视口。
  - 测试仍 538 条：`test/computer.test.js` 断言脚本走 `Add-EdgeStrip` / `OpacityMask`、不再 `New-Object System.Windows.Controls.Border` 且没有 `CornerRadius = …`、左右两条边按整屏高度铺满；`test/client.test.js` 断言 `.ct-control-edge` 没有 `2px` 边框、没有 `border-radius`、阴影含 `inset 0 0 44px`。
  - **渲染验证**：用同一段绘制代码离屏渲染 PNG 检查（`temp/preview-glow.ps1`，不入库）：四角填满、没有中缝与硬内边、向内淡出均匀。**实机光晕未在真实 desktop 接管里复验**（需要在屏幕上做一次真实接管）；页面内边缘的视觉同样未在浏览器里截图复验。
- 版本 `package.json` / `client.js` 同步到 `3.16.7`；契约第 27 条、`docs/FACTS.md`、`docs/UI.md`、`docs/WEB-COMPUTER.md` 同步。

## 3.16.6 — 2026-12-04

- **主动压缩不再自己开下一轮**（用户：「模型主动压缩上下文时不要让他进行下一轮对话，单轮对话压缩可以接着完成任务」）：`compression_compact` 排队、`turn/end` 后压缩的流程不变，但 **3.16.6 起压缩完成不再注入 `agent.followup` 续跑消息**——模型要求压缩、压缩跑完，会话就停在摘要上等人开口，而不是插件替它开下一轮。**官方回合内（automatic / 溢出恢复）压缩完全不受影响**：引擎在步骤之间压完，同一轮继续把任务做完，所以单轮任务照样能完成。工具返回文案、系统提示、`[context]` 尾行与 README 的表格同步改成「压缩后等你说话」。`test/manual-compact.test.js` 改为断言 `agent.followup` 一次都不调用（成功 / 宿主已压缩 / 真人抢话三条路径），排队与去重、`aborted` 丢弃、真人优先取消都保留。
- **本地模型聊久仍会复读**（用户：「还是会重复、显卡太小？」）：3.16.4 把压缩修好了（面板里 4 个引擎都带上了本地 `modelPolicies`，窗口 65,536，服务也确认用上了新参数），但重复惩罚只惩罚**单 token**，抓不住「成句复读」这种 n-gram 循环。
  - 启动参数再加 **DRY 采样**：`--dry-multiplier 0.8`、`--dry-base 1.75`、`--dry-allowed-length 2`、`--dry-penalty-last-n 256`（本机 llama-server `1.0.0-dev (build 12602)` 支持）。DRY 惩罚重复的多 token 序列，正好对应「一整句、一整段重复」的复读形状；0.8 这档保守到不影响正常行文。
  - 常量仍是 `LOCAL_*`（`LOCAL_DRY_MULTIPLIER` / `LOCAL_DRY_BASE` / `LOCAL_DRY_ALLOWED_LENGTH` / `LOCAL_DRY_PENALTY_LAST_N`），面板与文档同源，不写死第二份。
  - 测试仍 538 条（spawn 断言加重：四个 DRY 参数与值逐个核对）。
- **关于「显卡太小」**：8 GB 能跑这个 9B Q4_K_M（权重约 5.78 GB），瓶颈是 65,536 窗口的 KV 要溢出到内存（慢），不是显存不足到跑不动；复读是采样与长上下文退化，不是 OOM。真想让速度更稳可以调小 `local.contextWindow`（3.16.4 起小窗口也会自动缩小压缩余量、压缩仍然能触发）。
- 版本 `package.json` / `client.js` 同步到 `3.16.6`；契约第 30 条、`docs/FACTS.md`、`docs/VERIFY.md` 与 README 中英同步。

## 3.16.4 — 2026-12-04

- **本地模型以前根本没在压缩，聊久了还会自我复读**（用户：「本地模型好像没有压缩会话。」「本地这个模型…聊久会进入复读。」）：两个问题同一个根。官方 `dsh-compaction-basic` 的阈值是 `min(W × 档位比例, W − 输出预留 − 65,536)`，并且要求 `W − 输出预留 − 余量 > 0`；本地窗口（32,768，甚至 65,536）都小于官方余量，于是 `resolveCompactSpec()` 抛 `TargetPressureConfigError`，引擎对这条路由只警告一次就继续本轮——**自动压缩一次都不会发生**。上下文于是一路涨到窗口上限，llama-server 按默认行为静默丢掉最旧的历史（system prompt 都在里面），模型看到没有开头的残片就开始复读。
  - **本地路由自带压缩余量**：`src/local-registration.js` 新增 `localCompactionPolicy()` / `mergeCompactionRoutes()`，写进引擎的 `modelPolicies` 里总是追加 `{ provider: 'local-llama', model: <别名>, headroomTokens }`；余量由 `src/local-model.js` 的 `localCompactionHeadroom(window)` 按窗口给出（上限 24,576，按 `W − maxTokens − 24,576` 收缩，下限 4,096）。65,536 窗口下标准档阈值 **36,864**、保留 9,830，五个档位都有真实预算。用户在 `compression_tiers` 的 `routeLines` 里给同一 target 写的覆盖优先，插件不覆盖。
  - **窗口默认 32768 → 65536**：32768 连 18k 的 system prompt + 工具 schema 都只剩 ~14k 历史，阈值再低也会压完立刻再触发；65536 才留得下「提示 + 保留 + 再涨一段」的空间（实测 8 GB 卡可加载）。旧配置里存着的 32768 读时按「未设置」迁到 65536，其它值原样保留。
  - **采样护栏**：`llama-server` 启动参数加 `--repeat-penalty 1.1`、`--repeat-last-n 256`（llama.cpp 默认不惩罚重复）与 `--no-context-shift`（超窗要变成提供方错误交给 DSH 的 overflow 恢复，**不再**静默丢历史）。实测本机 `llama-server 1.0.0-dev (build 12602)` 三个参数都支持。
  - **计量同口径**：`effectiveCompaction` / `distinctThresholds` / `compactionWindowNote` 增加 `headroomTokens` 参数，`attachContextMeter` 增加 `headroomForSession`，本地会话的 `[context]` 行与实际阈值一致（计量不含输出预留，是引擎阈值的上界）。
  - 测试 532 → 538：新增余量随窗口收缩、spawn 参数、`mergeCompactionRoutes` 的用户覆盖优先、计量口径与本地会话注入、`effectiveCompaction` 第四参数；`test/local-model.test.js` 的默认窗口断言改为 65536。
- 版本 `package.json` / `client.js` 同步到 `3.16.4`；契约第 30 条、`docs/FACTS.md`、`docs/CONSTRAINTS.md`、`docs/VERIFY.md` 与 README 中英同步。

## 3.16.3 — 2026-12-03

- **回收站不再显示没被删掉的会话**（用户：「回收站不要显示未删除的会话项。」）：回收站浮层原来把 `list()` 返回的整份「可删除的会话」目录也画了进去，于是还在 DSH 侧栏里的会话（包括运行中的、带隐藏子会话的）全都躺在回收站里，看起来像回收站装了一堆没删掉的东西。
  - 服务端：`SessionPurger.list()` 不再返回 `sessions`，`sessionCatalog()` 删除；`pending` 依旧只来自回收站目录树（`scanBin()`），所以浮层里的每一条都真的被 `move` 移进过 `<home>/compression-tiers/session-trash/`。孤儿段（父会话已不在的隐藏子会话 / 可见分叉）保留，但已进回收站的 id 会被剔除，同一个会话不会在两段里各出现一次。
  - 面板：删除「可删除的会话」段与 `trashSessions` / `trashNoSessions` 两个键（中英），标题旁的状态行只写回收站条数；空状态变成「回收站为空」/「没有孤儿会话」。复活的会话从它自己的「…」菜单删，入口不变。
  - 孤儿的 `删除会话` 在 SQLite 会话存储下也置灰并写原因（原来是唯一没接上的目录型动作）。
  - 测试 531 → 532：`test/session-purge.test.js` 改为断言 payload 没有 `sessions`、活会话 id 不进 `pending` / `orphans`、已进回收站的 id 不进孤儿段；`test/client.test.js` 新增「喂进 `sessions` 的活会话不渲染」的用例，并保留 SQLite 下孤儿按钮置灰的断言。
  - **渲染未验证**：新形态没有在装好的 DSH 窗口里截图复验（浮层挂在宿主的 `shell.overlay` 里，`app_test` 只能驱动 `.ct-page`）；结论来自组件树断言（无 `data-trash-session` / `data-trash-sessions`、活会话标题与 cwd 不出现）。
- 版本 `package.json` / `client.js` 同步到 `3.16.3`；契约第 28 条、`docs/CONSTRAINTS.md`、`docs/UI.md`、`docs/VERIFY.md` 与 README 同步说明。

## 3.16.2 — 2026-12-03

- **本地模型的「思考」交给 DSH 自己的推理档控制**（用户：「本地模型的思考添加开关控制」「跟 DSH 的开关一样」）：不再由插件另做开关，而是把思考能力声明在注册的 route 上，用官方模型菜单里那行推理等级来开关——这和 DSH 自己模型的做法完全一致，也会一并出现在本插件注入的那条滑块里。
  - route profile 增加 `reasoning: 'high'`（默认思考）、`compat.thinkingFormat: 'qwen-chat-template'` 与 `models[].reasoningEfforts: { off: null, high: 'high' }`。pi-ai 的这个格式发出的正是 llama.cpp 读的那套：`chat_template_kwargs = { enable_thinking: <是否选了档位>, preserve_thinking: true }`。
  - **实测这台机器上的 GGUF**（`--jinja`，32768 上下文）：不带 kwarg 时「2+2」消耗 29 tokens 且带 `reasoning_content`；`enable_thinking: false` 时只剩 **2 tokens、没有 reasoning_content**，答案仍然正确；`true` 时恢复思考。所以「Off」是真的关掉，不是只把选项隐藏。
  - 只提供 **Off / High** 两档：llama.cpp 没有档位梯度，多列几档只是假承诺。`ensureLocalRoute()` 的「是否需要重写」从只比窗口扩展为比窗口 + 思考能力，所以从 3.16.1 升上来的已存 profile 会被自动补齐一次，之后不再动用户改过的内容。
  - 测试 530 → 531：profile 断言补上 `reasoning` / `compat` / `reasoningEfforts`，并新增「3.16.1 存下来的 profile 会被重写一次、之后不再写」的用例。
- 版本 `package.json` / `client.js` 同步到 `3.16.2`；契约第 30 条、`docs/FACTS.md`、`docs/UI.md`、`docs/VERIFY.md` 与 README 中英同步说明。

## 3.16.1 — 2026-12-03

- **修本地模型根本装不下一次 DSH 请求**（用户实测：`400 exceed_context_size_error: request (17900 tokens) exceeds the available context size (8192 tokens)`）：3.16.0 把 `llama-server` 钉在 `-c 8192`，而 DSH 一次会话请求的 system prompt + 工具 schema 就有 **17,900 tokens**，所以模型还没看到问题就被服务端拒绝了——不是量化太小，是窗口太小。
  - 默认上下文改为 **32768**，可用 `settings.json` 的 `local.contextWindow` 调整（`8192`–`131072`，越界/非数字回落默认，`normalizeLocalContext()` 一处归一）。实测这台 8 GB 卡（Vulkan 后端、KV 溢出到内存）：32768 能加载并 **12.3 秒处理完 16,018 tokens 的提示**并正常回复；65536 也能加载，131072 是上限。
  - `LocalModelRuntime` 的 `contextWindow` 现在可以是数字或**读取函数**（面板设置每次启动现读），`status()` 报的就是它，`-c` 与状态同源。
  - 路由跟着窗口走：`ensureLocalRoute(host, { contextWindow })` 用 `settings.describe()` 读出已存 profile 的窗口，**不一致就重写**（用户手改名/换端口的其它字段仍然不覆盖；读不到就不动）；面板的「重新启动服务」会顺手把路由窗口同步过来。
  - 面板状态行补上「上下文 32768」，面板截图重出。
  - 测试 526 → 530：新增 `normalizeLocalContext` 的边界、运行时按数字/函数/抛错读取、`-c` 与 status 同源、`ensureLocalRoute` 的窗口不一致重写与「读不到就不动」、`settings.json` 的 `local.contextWindow` 归一（越界回落、字符串数字接受、`false` 才表示不注册），以及面板状态行的上下文。
- 版本 `package.json` / `client.js` 同步到 `3.16.1`；契约第 30 条、`docs/FACTS.md`、`docs/UI.md`、`docs/VERIFY.md`、README 中英同步「窗口可调 + 路由同步」。

## 3.16.0 — 2026-12-03

- **本地模型接入 DSH 自己的模型面**（用户：「添加 DSH 支持本地模型」，并选定「插件托管并自动注册（改动最大）」+「llama.cpp（已下载 GGUF 可直接用）」）：
  - **托管推理**：新增 [`src/local-model.js`](../src/local-model.js) 的 `LocalModelRuntime`——在 `127.0.0.1:11435` 上拉起 `llama-server`（`-c 8192`、`-ngl 99`、`--alias deepseek-v4-pro-qwen3.5-9b-heretic`、`--jinja`），spawn 前先探测该端口是否已被别的 OpenAI 兼容服务占用，起来后轮询 `/v1/models`、等到别名出现才报 ready；停止走 `taskkill /T /F`（非 Windows 先 SIGTERM）并等子进程退出，插件卸载时 `dispose()` 一并结束，不留孤儿进程。二进制不随包分发：只从 PATH 找 `llama-server`（WinGet 安装即可），找不到就在面板写明原因，不另下 ~200MB 运行时。
  - **自动注册**：新增 [`src/local-registration.js`](../src/local-registration.js)——DSH 的 provider 路由就是 `llm-pi-ai` 条目的配置，所以注册只经 `ctx.get('settings')`（与官方「模型」页同一个服务）往已挂载条目的 `providers['local-llama']` 写一份 profile：`api: openai-completions`、`baseURL http://127.0.0.1:11435/v1`、`authorization: Bearer local`（pi-ai 的客户端不接受既无 key 又无 Authorization 的路由，llama-server 忽略该值）、模型 `deepseek-v4-pro-qwen3.5-9b-heretic`（8192 / 4096）。幂等：已服务就不再写，用户手改过的 profile 不被覆盖；写前查实时 `llm.listProviders()`、写后回查，失败就报错而不是报成功。移除只 `mutate` 一个路径，其它 provider 原样保留；我们的路由是最后一个时顺手清掉空 `providers` 键，让设置写入器把整行删掉。
  - **为什么不是第二条 `llm-pi-ai` 行**：先按「在 `cordis.patch.yml` 里插第二个 `@deepseek-ai/dsh-llm-pi-ai` 实例」实现，实测行不通——每个实例都声明完整 catalog 目录，第二次 `registerConfigurableProviders()` 必抛 `DUPLICATE_DIRECTORY`，apply 直接失败、路由也注册不上；`app.asar` 里读 `dsh-llm-pi-ai` 与 `dsh-llm` 的源码确认了这条路径。于是改为写已存在条目的配置（那条实现已从 `cordis.patch.yml` 撤回）。
  - **自动注册只能从请求上下文发起**：设置写入走 config editor 的 HMR 事务，在 compose 阶段调用会报 `HMR transactions cannot be nested`（实测：装完插件 hot-reload 时自动注册必失败，日志里连续 5 次）。因此自动注册挂在 `GET /compression-tiers/api/models` 上，条件是 GGUF 完整 + `settings.json` 的 `local.autoRegister` 不为 false + 距上次尝试 60 秒；「移除注册」把它置 false（下次启动也不写回），「注册到 DSH」置回 true。
  - **面板**：「模型和组件」页本地模型列表下面增加「本地推理」段（同一张卡片，不是新分页）：状态行（服务状态 · 端点）、提供方行、注册行（已注册 / 未注册 · 设置条目 id · 路由实际回答的模型 id）、错误行与最近 6 行日志，以及六个常显按钮——启动本地服务 / 停止本地服务 / 重新检测 / **测试对话** / **注册到 DSH** / **移除注册**，不可用时置灰并在 `title` 写原因。「测试对话」走官方 `ctx.llm.stream`（真的走 DSH 的模型面，不是直接打 `/v1/chat/completions`），回复与错误都落在段内 `.ct-note`，不进会话。
  - **测试 510 → 526**：新增 `test/local-model.test.js` 5 条（常量同源、PATH 查找、status、缺二进制 / 缺 GGUF 拒绝、空闲 stop）与 `test/local-registration.test.js` 9 条（profile 形状、命名空间发现、坏服务回落、幂等注册、失败与「写了但没注册」、只删自己那条并保留其它 provider、测试对话的成功 / 空回复 / aborted / 抛错 / 未注册 / 无服务）；`test/client.test.js` 新增 1 条覆盖六个按钮的禁用原因、注册行文字、`registrationError` 与测试对话的回复 / 错误。
  - **实机验证**：装 3.16.0（本地 `link:` 安装）后，面板启动服务 → `/v1/models` 有别名 → 注册行变「已注册到 DSH」→「测试对话」9.7 秒拿回一段完整文本（走的是 `ctx.llm`，不是直连）；点「移除注册」后 profile patch 里 `llm-pi-ai` 那行整行消失、`local.autoRegister` 变 `false`，再点「注册到 DSH」恢复。**宿主模型选择器未能在本机窗口里截图确认**：选择器在宿主界面里，`app_test` 只覆盖插件面板、`computer_use` 又拒绝 DSH 自己的窗口，所以「选择器里出现 (local) 那一项」的直接证据要人工看一眼。
- 版本 `package.json` / `client.js` 同步到 `3.16.0`，`PLUGIN_VERSION` 跟随；契约新增第 30 条（本地推理与 DSH 路由注册），`docs/FACTS.md`、`docs/UI.md`、`docs/VERIFY.md`、README 中英、DETAIL 中英与 locale 描述同步。

## 3.15.0 — 2026-12-03

- **「模型和组件」页新增 8 GB 可装的 DeepSeek GGUF**（用户：「『组件和模型』添加 DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORDE-heretic」「8g显卡可安装的量化版本」）：
  - 正确名字是 `DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic`（用户原话少了一个 D）。官方权重是 `xtools-at/...` 的四个 bf16 分片（约 19.3 GB），对 8 GB 显卡不现实，所以改钉 [`mradermacher/...-GGUF`](https://huggingface.co/mradermacher/DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic-GGUF) 的单个 `Q4_K_M.gguf`（`5,780,092,768` 字节，Apache-2.0）；mmproj / F16 / 更大的量化文件不取，保持纯文本权重与 8 GB 可加载的体积。
  - `src/models.js` 的 `MODELS` 增加 `deepseek-v4-pro-qwen3.5-9b-heretic-gguf`（`MODEL_IDS` 变成两项），面板的 `MODEL_ROWS` 同步成两行；模型状态、逐文件 Range 续传、下载中 409、`打开文件目录` 与下载根迁移全部复用现有 `/api/models` 路径，没有新增路由。
  - 这个社区仓库没有 ModelScope 镜像，端点顺序仍是 ModelScope → `hf-mirror.com` → `huggingface.co`，第一个 404 后由 hf-mirror 提供文件；README 与 `docs/FACTS.md` 写明这一点。
  - 测试 510 条（不新增用例数，改写了模型与面板断言）：`test/models.test.js` 断言两个模型 id、DeepSeek 的仓库 / 许可 / 单文件 / 总字节 / 8 GB 标注与三个端点 URL；`test/client.test.js` 断言两行模型、名称与 `5.78 GB` 体积、下载 / 重检 / 打开目录三个按钮。
- **取消对话区底光**（用户：「对话栏渐变背景取消」）：
  - 删除 `body[data-ct-art='on'] [data-conversation-region='chat']` 上的 `linear-gradient(to top, …)`、`[data-conversation-region='composer']::before` 复制层，以及 `measureGlow()` / `watchGlow()` / `glowRuntime` / `--ct-glow-height` 整套实测代码和 `plugin.__test.glow` seam；`applyOptics()` 与 `RepoBinding` 不再调用测量。对话背景归还宿主，美术层其余规则（气泡、引用块、`hr`、滚动条、输入卡顶部光泽、宿主统计字与 ContextMeter 的隐藏）不变。
  - `test/client.test.js` 的底光用例改写为「对话区没有背景 `background-image`、没有 composer `::before`、没有 `--ct-glow-height`、`__test.glow` 不存在」，并删掉底座高度测量用例。
  - 文档：`AGENTS.md` 第 23 条、`docs/CONSTRAINTS.md` 第 23 条、`docs/FACTS.md`、`docs/UI.md`（「对话区底光」改为「对话区背景」与检查清单）、`docs/VERIFY.md`、README 中英、DETAIL 中英；`scripts/stage/shoot.mjs` 不再注入 `--ct-glow-height`，离线舞台不再需要接缝测量。
- 版本 `package.json` / `client.js` 同步到 `3.15.0`，`PLUGIN_VERSION` 跟随；离线舞台重出 `docs/screenshots/hero.png` / `panel.png` / `heat.png` 三张图（`scripts/stage/render.mjs` 的模型 mock 也补上第二行），截图里对话背景已经是宿主平面、模型页是两行。**真宿主渲染未验证**：新模型行与取消底光后的对话背景只在离线舞台与单测沙箱里验证，装 3.15.0 后应在真实窗口再看一眼「模型和组件」页的第二行与输入框后方。

## 3.14.1 — 2026-12-01

- **修 `transcribe` 被官方语音服务判成 "Invalid speech WAV"**：`speechToText` 的 `validateWave()` 只接受**规范 44 字节头**的 16 kHz 单声道 PCM16 WAV（`fmt ` 在 12、长度正好 16、`data` 在 36、不许有别的 chunk、RIFF/data 长度必须自洽），而 ffmpeg 默认会在 `data` 前面写一个 `LIST`/`ISFT`（`Lavf63.1.100`）chunk，`data` 因此落到 36 之后，校验直接失败。
  - `extractAudio()` 对 wav 追加 `-fflags +bitexact -flags:a +bitexact -map_metadata -1`，让 ffmpeg 的 wav muxer 不再写 `LIST`；mp3 / m4a 不受影响。
  - 新增 `isCanonicalWav()` / `canonicalWav()`：`transcribe` 在把字节交给 `service.resolve({ audio })` 之前先判一次，非规范就按 chunk 重排成规范头（只留 `fmt ` + `data`，奇数尾字节按 RIFF 对齐截掉），这样别的 muxer 或旧缓存也不会再撞这条限制；`fmt ` 不是 PCM16 / 16 kHz / 单声道时报明确错误而不是让服务端拒收。
  - 用 DSH 自带的那份 `validateWave()` 实测：ffmpeg 默认输出被拒（"Audio must be a canonical 16 kHz mono PCM16 WAV recording"），`+bitexact` 输出与 `canonicalWav()` 重写后的输出都被接受（8.287 s）。
- **测试 507 → 510**：`test/media.test.js` 新增 3 条——规范缓冲原样返回、带 `LIST` chunk 的缓冲被重写成规范头且 payload 不变、非 RIFF / 立体声直接报错；转写路径喂进去的是带 `LIST` 的 wav，断言到达服务端时已经规范；`audio` 的 ffmpeg 参数断言包含三面 bitexact 与 `-ar 16000` / `-ac 1`。
- **语音链路的两个前置条件（本机实测记录）**：① profile 里那份 voice-input 必须与 DSH 版本对齐，0.1.7-alpha.1 的 peer 要 `^0.1.7` 的核心包，在 0.2.2-rc.5 上四行 speech 插件会被启动时拒载；② SenseVoice 的模型资产按 `runtime/assets.json` 钉住字节数与 SHA-256，本机 `huggingface.co` 直连被阻断（HTTP 000）而 `hf-mirror.com` 可用，按同一路径取回三个文件、逐个核对 SHA-256 后放进 `<DSH home>/speech-to-text/sensevoice/models/`，provider 自检后即为 `ready`。
- **端到端实测（装好 3.14.1 之后）**：`media status` 报 `sensevoice-local (ready)`，`media action=transcribe` 对 8.287 秒中文合成语音输出「大家好，这是语音识别测试。 今天天气很好，我们一起去公园散步。」，与朗读稿逐字一致；`.txt`（92 B）/ `.srt`（124 B）/ `.json`（313 B）三份产物落盘，SRT 时间戳是 chunk 级并带 `coarse` 说明。

## 3.14.0 — 2026-12-01

- **新增 `media` 智能体工具：视频 / 在线视频 / GIF / 字幕 / 音频**（用户：「插件添加 AIagent 识别视频、在线视频（B站、youtube、视频地址）、GIF、字幕、音频功能；视频识别可单帧、任意选取时间段、可调帧率」）。先做开源社区调研：claudetube（MIT，yt-dlp + faster-whisper + 按需抽帧）、videoctx（Apache-2.0，ffmpeg 关键帧 + 场景切分 + 转写索引）、amagi-watch 与 video-vision-mcp（关键帧 + transcript、`frame_interval`）的共识是「文字时间轴 + 按需画面」，而不是把整段视频交给模型。插件沿用这条路线但不引 Python：
  - **抽帧**：`at` 单帧 / 多时间点、`start`+`end`+`fps`（0.1–10）、`count` 均匀取帧、`scene` 场景阈值（无切点回退均匀取帧并写明）。单次默认 24 帧、最大 48，宽默认 1280、最大 1920；帧按毫秒时间戳命名，经 `attachments.saveImage` 作为图片块返回，文字清单同步列出时间戳与路径。片尾时间退后半帧并带 `-sseof -1` 兜底。
  - **在线视频**：新增 [`src/ytdlp.js`](../src/ytdlp.js)——钉 `YTDLP_VERSION` `2026.11.23` 的官方 `yt-dlp_win.zip`（SHA-256 `824860…`、解压后 `--version` 自检、`moveIntoPlace` 原子替换），已存在的 PATH 副本也可用；`probe` 只读元数据，`download` 是独立后台动作，`status` 轮询，默认 720p / 30 分钟 / 2 GB、直播拒绝；yt-dlp 合并音视频时显式带 `--ffmpeg-location`，没有 yt-dlp 的直链退回 ffmpeg。
  - **字幕 / 音频 / 转写**：`subtitles` 的 list / fetch / extract / read 覆盖在线、内嵌与本地 `.srt` / `.vtt` / `.ass`，fetch 只下字幕不下视频；`audio` 抽 16 kHz 单声道；`transcribe` 分块调用 `ctx.get('speechToText')`（官方 voice-input bundle 的本地 SenseVoice），写 `.txt` / `.srt` / `.json`，单次默认 10 分钟、最多 60，provider 只给整段文本时 SRT 标 `coarse`。未启用 provider 时返回 `speech-unavailable` / `speech-preparing`，不静默失败。
  - **安全与缓存**：[`src/media.js`](../src/media.js) 的 `classifySource()` 只放行 http(s) 与本地路径，拒绝 `file:` / `data:` / `ftp:`、带凭据 URL、localhost 与私有网段；**不带 cookies、不读浏览器 profile、不绕过登录 / 付费 / DRM**。缓存固定在 `<DSH home>/compression-tiers/media/<cache-key>/`（`meta.json` / `source.*` / `frames/` / `subs/` / `audio/` / `transcript/`），`cleanup` 只清缓存并保护进行中的下载。
- **测试 481 → 507**：新增 `test/media.test.js` 17 条（时间码、四种取帧、ffprobe 摘要、yt-dlp 元数据、SRT/VTT/ASS、来源校验、缓存清理、probe / frames / subtitles / audio / transcribe、下载参数、status 与工具接线）与 `test/ytdlp.test.js` 9 条（钉住的 URL / 字节 / SHA-256、版本、PATH 优先级、五态、`sha256File`、无托管构建）；`test/wiring.test.js` 仍全绿。
- **实机验证**：用 ffmpeg 生成的 12 秒测试片验证单帧、`range+fps`、`count`、场景回退、内嵌字幕与 16 kHz 音频；用 B站公开视频验证 yt-dlp 探测、360p 下载、下载中 `downloading` 状态与下载后抽帧。**YouTube 在本机网络下被阻断，未做端到端验证**；语音转写要等 DSH 重启加载官方 voice-input bundle 后再验（本机已安装并启用该官方 bundle，应用结果标记 restart-required）。
- 契约与文档：`AGENTS.md` 范围 / 媒体唯一来源 / 第 29 条 / 验证表 / 分页索引；[CONSTRAINTS.md](CONSTRAINTS.md) 第 29 条全文、[FACTS.md](FACTS.md) 媒体唯一来源、[VERIFY.md](VERIFY.md) 媒体断言、[INDEX.md](INDEX.md) 登记 [MEDIA.md](MEDIA.md)；README 中英、DETAIL 中英、CHANGELOG；版本 `3.14.0`。

## 3.13.4 — 2026-12-01

- **字号收成一套五档刻度，只用两位数 px**（用户：「强化字号规范、仅使用双数字号」）：
  - 新增 `:root` 上的五档 `--ct-fs-xs` 11px / `--ct-fs-sm` 12px / `--ct-fs-md` 13px / `--ct-fs-lg` 15px / `--ct-fs-xl` 26px，整份样式表的 61 条 `font-size` 全部改成 `var(--ct-fs-*)`。
  - 收拢遗留值：10px ×5 → 11px（可读下限）；14px ×2（`.ct-level strong`、`.ct-code`）→ 13px；18px（`.ct-trash-close`）→ 15px；热力图 hero 的 `clamp(20px, 2vw, 25px)` → 26px（那一行本来就是 `flex-wrap: wrap`，窄卡片换行而不是溢出）。
  - 刻度挂在 `:root` 而不是 `.ct-skin`：会话菜单行与侧栏回收站入口是宿主侧元素、拿不到 `.ct-skin`；变量带 `--ct-` 前缀、宿主不读，不属于「配色写 `:root`」那条禁令。
  - 契约与文档：`AGENTS.md` 第 22 条加了一句硬约束；`docs/CONSTRAINTS.md` 第 22 条全文、`docs/UI.md` 新增「字号刻度」一节、`docs/VERIFY.md` 加断言。
  - 测试仍 **481**：`test/client.test.js` 静态扫描整份样式表——每条 `font-size` 必须是五档之一，`:root` 上恰好五档且每档都是两位数 px；多一个字号、一个 `clamp()` 或一个 `%` 都直接失败；热力图 hero 的断言从 clamp 改成 `--ct-fs-xl`。
  - **渲染未验证**：字号变化只在样式断言里验证；装好后应看一次热力图 hero（固定 26px）与回收站关闭键（15px）。

## 3.13.3 — 2026-12-01

- **「放入回收站」改叫「删除会话」，删除入口用危险色**（用户：「『放入回收站』改为『删除会话』，字体改红色，『回收站』字体改红色」）：
  - 文案：`trashMove` 与确认框标题 `trashDialogTitle` 都改成「删除会话」（en `Delete session`），确认按钮 `trashConfirmMove` 由「确认放入」改成「确认删除」（en `Delete`）。会话菜单一行、可删除会话列表、孤儿列表、确认浮层的标题与确认按钮同时生效；行为不变（仍是两段式：移入回收站，真删在下次启动或「清空回收站」）。
  - 颜色：新增 `ct-btn--danger`——**只**用 `--dsw-alias-state-error-primary` 改文字颜色，尺寸 / 边框 / 内边距不动，`:disabled` 照旧压过它；`actionButton()` 多了 `danger: true`。会话行、孤儿行与确认浮层的删除按钮都带上它，菜单行加 `.ct-trash-menu-item--danger`（悬停底色 `--dsw-alias-state-error-secondary`），侧栏页脚的「回收站」入口改成图标与文字都是危险色。确认浮层标题加 `.ct-trash-title-danger`。
- 测试 481 → **481**（新增断言、不新增用例）：`test/client.test.js` 断言中英字典的三个新文案、`ct-btn--danger` 只改 `color`、菜单行与删除按钮的类名、`.ct-bin-entry` 的错误色。
- 文档：[UI.md](UI.md)（回收站入口 / 确认浮层 / SQLite 注记的措辞）、[CONSTRAINTS.md](CONSTRAINTS.md) 第 18 条全文（危险色修饰符）、[VERIFY.md](VERIFY.md)（删除语义与危险色的断言）。**渲染未验证**：红色与文案只在单测沙箱与样式断言里验证过。

## 3.13.2 — 2026-12-01

- **回收站页面被用量卡片压住**（用户：「回收站页面和热力图 UI 重叠，应该是回收站页面在上」）：空白会话的本机用量卡片是 body 上的固定浮层（`.ct-heat-layer`，`z-index: 20`），而回收站面板与移入确认挂在宿主的 `shell.overlay` 槽里，那个叠加根在 body 这一层之下——所以对话框即使有 `.ct-trash-backdrop` 也压不过它。现在 `trashPublish()` 在任一插件浮层打开时给 `<body>` 挂 `data-ct-modal='on'`、关闭时清除，样式表加一条 `body[data-ct-modal='on'] .ct-heat-layer { visibility: hidden }`：用量卡片让位（本来就是「模态遮罩该盖住的东西」），用 `visibility` 保留布局测量，不去和宿主抢 `z-index`。
- 测试 480 → **481**；顺手把 `npm test` 收窄成 `node --test "test/*.test.js"`——此前不带参数的 `node --test` 会把 `temp/` 下两个遗留的一次性脚本也当测试跑（多 6 条，其中 `temp/archive/fix-test.mjs` 还会去改 `test/client.test.js`，并在一次并发运行里把套件跑挂）。`test/client.test.js` 新增 1 条——面板打开 / 关闭与移入确认三种状态下 `<body>` 的 `data-ct-modal` 变化，以及样式表用的是 `visibility: hidden` 而不是改 `z-index`。
- 文档：[UI.md](UI.md)（回收站浮层一节）、[CONSTRAINTS.md](CONSTRAINTS.md) 第 14 条全文、[VERIFY.md](VERIFY.md)（布局断言）。
- **渲染未验证**：只在单测沙箱与样式断言里验证；装好后应在空白会话打开回收站，确认用量卡片不再盖在对话框上。

## 3.13.1 — 2026-11-30

- **组件 / 模型行不再显示路径，改成「打开文件目录」按钮**（用户：「组件和模型的路径取消显示，直接添加对应『打开文件目录』按钮打开跳转到文件夹」）：六套组件与本地模型的行尾从两个按钮变三个（下载 / 重新检测 / 打开文件目录），行内的 `.ct-item-path` 与每二进制那一行的 `.ct-tool-path` 整块删除——行只保留名称、钉住版本、状态、二进制明细（名称 + 来源 + 版本）、进度与错误。
- **打开目录是宿主动作**：新增 [`src/open-folder.js`](../src/open-folder.js) 的 `openFolder()` / `existingFolder()`——只接受已存在的目录、只 `spawn('explorer.exe', [dir], { detached: true })`、非 Windows 400、目录不存在 404；`src/backup.js` 的 `openBackupRoot()` 改为复用它（不再自带一份 spawn）。面板只发 `{ id, action: 'open' }`，组件路由按托管布局（`GH` → `<toolsPath>/gh`、ffmpeg → `<toolsPath>/ffmpeg`、其余 → `<toolsPath>/<id>`）自己解析目录，模型路由按 `modelDir()` 解析，**页面传来的路径一律不执行**。**实机踩到一个坑**：`explorer.exe "D:/Components/ffmpeg"` 这类正斜杠参数会被资源管理器当成 URL，静默打开「文档」而不是目标文件夹；现在交给 Explorer 之前统一换成反斜杠（`D:\Components\ffmpeg`），实机复验正、反斜杠两种写法都能打开。
- **`folder` 字段**：`src/component-rows.js` 新增 `componentFolder()`，`componentRows()` 给每行带上 `folder`（目录存在才是它，否则 `null`），`src/models.js` 的 `modelStatus()` 同样带 `folder`。按钮在没有目录时置灰、`title` 写「还没有可打开的目录」；状态没读到时也照常渲染。
- 测试 481 → **486**（旧口径；`test/` 口径为 480——当时 `npm test` 还会把 `temp/` 里两个遗留脚本一起跑，3.13.2 起收窄）：新增 `test/open-folder.test.js` 2 条（目录 / 文件 / 缺失判定，spawn 参数与「被拒时不启动进程」）；`test/component-rows.test.js` 新增 `folder` 取值 1 条；`test/wiring.test.js` 新增「面板只发 id、宿主自己解析目录」1 条；`test/client.test.js` 改为三按钮、行内无路径、`open:<id>` / `modelOpen:<id>` 的置灰与 `title`。
- 契约与文档：`AGENTS.md` 第 18 条、[CONSTRAINTS.md](CONSTRAINTS.md) 第 16 / 18 条全文、[UI.md](UI.md)（组件列表段、类名表、检查清单）、[FACTS.md](FACTS.md)（组件行 / 打开目录唯一来源）、[VERIFY.md](VERIFY.md)（两条断言）、DETAIL 中英、README 中英（组件页与接口）。
- **渲染未验证**：三按钮行只在 `test/client.test.js` 的沙箱里渲染过；装好后应打开「模型和组件」页确认行尾三个按钮不换行、未安装的行按钮置灰。

## 3.13.0 — 2026-11-30

- **记忆页去掉两个按钮**（用户：「重建索引和取消剩余取消没问题吧，不想让用户操作复杂的东西」）：
  - **「重建索引」删除，改为读取时自动补**：`MEMORY.md` 本来由每条写入路径重建（`memory_write`、结算承诺、提案决定、做梦自动应用），面板却还摆着一个手动重建。新增 [`src/memory.js`](../src/memory.js) 的 `ensureIndex()`，宿主在 `GET /compression-tiers/api/memory` 读状态前调用：索引缺失或落后于 `entries.jsonl`（崩溃、手删）就重建；没有 `entries.jsonl` 时不动；缺插件标记的手写文件在这里不动（仍由下一次 `rebuildIndex` 移开，面板照旧标「外部写入」）。
  - **「取消剩余」删除**：面板不再提供中断整批的入口，批次开始后只会跑完；宿主 `POST /api/memory/dream` 的 `cancel` 与 `dreamProjects()` 的 `shouldStop`（契约第 24 条：只在项目之间检查）都保留，接口层面仍可停，只是不再是面板操作。
- 面板形状：记忆卡片动作行三个 → 两个（`重新检测` / `生成提案`），做梦区四个 → 三个（`启用·停用` / `保存计划` / `立即提案`）；字典删除 `memoryRebuild` / `memoryDreamCancel` / `memoryDreamCancelSent`（中英各一份），批次在跑时间隔输入与「立即提案」置灰。
- 测试 480 → **481**：`test/memory.test.js` 新增 `ensureIndex()` 两条（缺失 / 落后自动重建，新鲜与手写不动）；`test/client.test.js` 重写字典、动作行与做梦区断言，并断言两个旧按钮不再渲染、三个旧键不得加回。
- 文档：[UI.md](UI.md)（记忆页两处）、DETAIL 中英、README 中英；顺手修掉 README 中英与 CHANGELOG 里三处 **`` `n `` 字面量**（此前 PowerShell 替换把换行吞成了字面量）。
- **顺手修掉离线截图舞台的错位**：`scripts/stage/render.mjs` 的 `HOOK_ORDER` 停在 `workspaceBusy`，而面板在那之后还有 11 个记忆 / 提案 hook，于是 `section` 的取值被 `memory` 吃掉——`panel-rules` / `panel-components` / `panel-github` 三份 HTML 其实全是档位页（文件长度一模一样）。补上 11 个占位 hook 后四页各不相同（档位页字节不变），复核过 `panel-components` 已是组件页。
- **渲染未验证**：新的两按钮 / 三按钮动作行只在 `test/client.test.js` 的沙箱里渲染过。

## 3.12.2 — 2026-11-30

- **纯文档版本**：3.12.1 发布后补充的 DETAIL 详情页修正（每轮增量、热力图镜像、五个动作、没有时间计划）原先只在 GitHub；现在随 npm 包一起发布，代码、设置与行为不变。
- 版本号 `package.json` / `client.js` / README 中英 / DETAIL 中英同步为 3.12.2；测试仍 480。

## 3.12.1 — 2026-11-30

- **新会话热力图纳入备份**（用户：「新会话中的热力图我也需要备份」）：热力图读的是 `<DSH home>/storages/session_projcache/sessions/*.json`，此前只有手动完整快照包含它，逐轮增量只复制会话日志。现在每完成一轮，宿主在 `copyTurnBackup()` 之后调用 `src/backup.js` 的 `copyProjectionCache()`，把整个投影缓存目录镜像到 `<备份根>/heatmap/sessions/`（覆盖式最新一份，并删除缓存里已不存在的会话文件），随 `turns.lastReport.heatmap` 记录 `{ ok, files, bytes, error }`；完整快照的内容不变。面板的每轮状态行追加「热力图文件 N」。
- 恢复：把 `<备份根>/heatmap/sessions/*.json` 复制回 `<DSH home>/storages/session_projcache/sessions/` 即可让热力图恢复；`docs/BACKUP.md` 的两种副本、目录树、恢复步骤与接口说明已同步。
- 测试 479 → **480**：`test/backup.test.js` 新增投影缓存镜像 / 覆盖 / 清理已删除会话 / home 内目录拒绝；`test/wiring.test.js` 断言宿主调用 `copyProjectionCache()`；`test/client.test.js` 覆盖状态行与两个新文案键。版本 3.12.1。
- **渲染未验证**：状态行里的「热力图文件」只在单测沙箱中渲染过。
## 3.12.0 — 2026-11-30

- **备份改成每轮增量**（用户：「每轮增量备份实现、取消时间备份」）：每完成一轮（`session/event` 的 `turn/end`，延迟 500ms 等日志落盘），宿主只把这一条会话的日志复制到 `<备份根>/turns/<项目目录>/<会话 id>/<本地时间>-<毫秒>-turn-<轮次>.jsonl[.zstd]`。每会话默认保留最近 **50** 轮（1–200 可调），`pruneTurnBackups()` 只轮转该会话目录；复制沿用已有的稳定性检查（前后大小 / mtime，最多重试三次，最后仍变则标 `live`）。面板新增「开启·关闭每轮备份」按钮与保留轮数输入，状态行显示上次每轮时间 / 错误。
- **时间备份删除**：`backup.enabled` / `intervalHours` / `nextAt` / `backupDue()` / `nextBackupAt()` / `BACKUP_CHECK_MS` 与每 5 分钟定时器全部删除，旧配置字段读时丢弃。整树快照（`backup-YYYYMMDD-HHmmss/` + `manifest.json`）保留为手动「立即备份」，`keep` 默认 7（1–30）不变；`src/backup.js` 新增 `copyTurnBackup()` / `findSessionLog()` / `pruneTurnBackups()` / `turnBackupRoot()`，`settings.backup` 新增 `turns: { enabled, keep, lastAt, lastReport }`。
- **SQLite 与每轮增量**：SQLite 会话存储没有逐轮文件可复制，宿主跳过逐轮复制；面板仍按 `backup.storage === 'sqlite'` 显示「快照不含会话日志 / 导出不可用」的注记。SQLite 下的完整快照仍不包含数据库（3.11.6 的限制未变）。
- 测试 475 → **479**：`test/backup.test.js` 新增逐轮复制与轮转、日志定位拒绝、非法 root 拒绝、只删 turn 文件 4 条；`test/wiring.test.js` 新增宿主监听 `turn/end`、调用 `copyTurnBackup` / `compactTurnReport`、且不再有定时调度的断言；`test/store.test.js` 与 `test/client.test.js` 改为新设置形状（旧 `enabled` / `intervalHours` 读时丢弃、面板五按钮 / 两档保留数）。
- 文档：[BACKUP.md](BACKUP.md)（两种副本、`turns/` 结构、按轮恢复、接口）、[UI.md](UI.md)（备份页与检查清单）、[VERIFY.md](VERIFY.md)（逐轮复制与无定时器断言）、[FACTS.md](FACTS.md)（逐轮副本唯一来源）、README 中英、DETAIL 中英。版本 3.12.0。
- **实机验证（不装插件）**：直接对真实 `<DSH home>/sessions/.../session.v4.jsonl.zstd` 调 `copyTurnBackup()`，复制 16.5 MB 到临时备份根，`turns/<项目>/<会话>/<时间>-turn-1.jsonl.zstd` 与 `live: false` 均符合预期；临时目录已删除。
- **渲染未验证**：备份页的五按钮 / 两档保留数只在 `test/client.test.js` 的沙箱里渲染过，没有在装好的 DSH 窗口里实机点过；装 3.12.0 后应看一次「每轮备份」开关、保留轮数与上次时间。

## 3.11.6 — 2026-11-30

- **提前跟进 DSH 0.2.3-alpha.1 / alpha.2 / alpha.3**（用户：「dsh有新版本…看看插件有没有可以提前跟进的地方」）。从 npm 取了三份 `@deepseek-ai/dsh` 与相关的 client / connection / persistence / tools 包，按三份升级指南逐条核对本插件的实际接触面；结论是大部分面安全（React 19、list / hoc / factory 的 DOM 根、标准 props、工具注册、`section()`、压缩引擎 API、`engines.dsh` 的预发布判定都不用改），但有一个阻断项与三处值得顺手补的：
  - **P0 阻断：alpha 上整块面板会 503**。`@deepseek-ai/dsh-client-connection@0.2.3-alpha.*` 已经删掉 `requestRejection()`，只留 `admit(request)`（`{ peer }` 或 `{ rejection: 401 | 403 | 503 }`）；安装中的 `0.2.2-rc.5` 还留着兼容垫片，所以现在看不出来。插件的 [`guard()`](../src/http.js) 只认旧方法，11 个路由注册点都过它，于是 alpha 上每个 `/compression-tiers/api/*`（档位、规则、记忆、组件、GitHub、备份、回收站、`app_test` 长轮询……）都会 fail-closed 503。现在两条路径都支持：旧方法优先，没有则调 `admit()`；既无 peer 又无 rejection、服务缺失或抛错仍一律 503。`test/http.test.js` 从 1 条扩到 9 条，覆盖两代连接面、两者共存时的优先级与 fail-closed。
  - **SQLite 会话存储不再静默成功**：新增 [`src/session-storage.js`](../src/session-storage.js)——`sessionStorageKind()` 用 SQLite 提供方独有的 `compactStorage()` 识别，`sqliteStorageAt()` 认 `<root>/.segments/sessions.sqlite`，`sessionStorageKindAt()` 让服务识别优先、标记兜底。`exportImportBundle()` 见到标记在写盘前抛错；备份页 `backup.storage` 为 `sqlite` 时显示「快照不含会话日志」并禁用「导出可导入包」；回收站 `list()` 透传 `storage`，`survey()` 回 `sqlite-storage`，页面上移动 / 恢复置灰、清空仍可用。否则导出会产出 0 会话的「成功」包、回收站会显示一个空计划。
  - **上次压缩摘要**：`src/manual-compact.js` 在任务运行中捕获 `compaction/summary` 的 `event.data.summary`，经 `onFinished({ summary })` 交给 `recordCompact()`；`settings.lastCompact.summary` 截到 4,000 字符，失败记录不保留旧摘要。档位卡片在当前档位下面多一个默认收起的 `details.ct-compact-summary`。
  - **`engines.node` 对齐**：`>=24.9.0` → `^24.22.3 || >=26.13.1`，与 DSH 0.2.3-alpha.2 起的要求一致；README / DETAIL 中英同步。
- 测试 456 → **475**（新增 `test/session-storage.test.js` 3 条、guard 8 条、purge 2 条，以及 export / backup / manual-compact / client 的 SQLite 与摘要用例）。改过的文档：[UI.md](UI.md)（SQLite 注记、摘要折叠条、检查清单）、[VERIFY.md](VERIFY.md)、[FACTS.md](FACTS.md)（guard 双路径、SQLite 探测、摘要捕获）、README 中英。版本 3.11.6。
- **渲染未验证**：档位卡片的摘要折叠条、备份页与回收站的 SQLite 注记只在 `test/client.test.js` 的沙箱里渲染过；当前 profile 里跑着的仍是旧版本，没有在装好的 DSH 窗口里实机打开确认（装 3.11.6 后应看一次：档位页出现默认收起的「上次压缩摘要」，SQLite profile 的备份 / 回收站出现对应注记与置灰）。

## 3.11.5 — 2026-11-30

- **顺手把同类错误一次性查了一遍**（用户：「有检查其他地方类似错误吗？」）。审的是 3.11.3 / 3.11.4 暴露出来的四类问题：路由回包结构与页面读取形状不一致、异步动作开始后没人轮询、状态字段把「失败」读成「成功」、失败被静默吞掉。逐个核对 19 条 `/compression-tiers/api/*` 路由与 38 处 `fetch` 调用：
  - **形状不一致**：除已修的 GitHub `login` 外没有第二处。`rules` / `workspace-rules` / `memory` / `memory/dream` / `backup` / `session-purge` / `github/auth|network|online|binding` / `tools` / `ffmpeg` / `components` / `models` / `usage` / `control` / `app_test` 两边字段名逐一对上（`backup`、`dream`、`auth`、`network`、`repo` 都是同名的具名对象）；`session-purge` 的 `restoredTo`、`tools` 的 `report` 服务端有、页面不读，它们只是补充信息，页面靠状态行与重读列表告知结果，不算错位。
  - **缺轮询**：除登录外都已具备——控制浮层与电脑页 2.5s、备份与夜间做梦在跑时 1.5s、组件 / 本地模型在跑时 1.2s、`app_test` 是长轮询。**同时发现 3.11.4 里我把登录轮询写了两份**（新增的 2s 与原有的 1.5s），现在合成一条 1.5s 的定时器，避免每次登录都双倍拉 `/api/github`。
  - **状态把失败读成成功**：除 `gh` 已修的 `state: 'error'` 外，其余状态都有强判据——worker 看 `exitCode === null`、组件看整树原子替换后的标记文件、模型看 `MODELS` 清单文件、`web_test` 同时要求 browser + proc + cdp 三者存在、备份与做梦用运行时标志。没有第二处「有名字就算成功」的写法。
  - **静默吞错**：客户端 5 处 `.catch(function () {})` 都是刷新 / 角标 / 结果回传这类从属路径（控制浮层轮询、回收站移动后重读、待删角标、`app_test` 回传结果），用户主动动作的失败都有可见状态行，不掩盖失败。
- **新增静态契约测试** `test/routes-contract.test.js`（4 条）：页面调用的每个 `/compression-tiers/api/*` 端点必须在宿主注册；GitHub `login` / `cancel` 必须回 `{ ok: true, login: … }` 且页面只读 `body.login`；具名对象路由（`auth` / `network` / `repo` / `dream`）必须保留键名；仓库清单必须把 `total` / `truncated` 透传并配 `.ct-menu-foot`。这类「两个文件对不上」以后在 `npm test` 就会红，不用等人点到。
- 测试 452 → **456**。契约与文档：[VERIFY.md](VERIFY.md)、[FACTS.md](FACTS.md)、[UI.md](UI.md)、README 中英。版本 3.11.5。

## 3.11.4 — 2026-11-30

- **修「点『登录 GitHub』什么也不出来」**（用户：点登录啥也弹不出来，页面只剩「—」和三个灰按钮）：`POST /compression-tiers/api/github` 的 `login` / `cancel` 把设备码快照**摊在响应顶层**（`{ ok, active, state, code }`），而客户端 `applyLogin()` 读的是 `body.login`——于是点完立刻把会话置空，设备码、`打开授权页`、`复制验证码` 全部回到「—」，看起来就是「什么都没发生」。`GET /api/github` 本来就是 `{ login }` 形状，现在 POST 与它一致（`{ ok: true, login: … }`）。
- **第二个原因：登录开始后没有任何轮询**。设备码是 `gh` 在点击之后才打印的，成功/失败更晚；页面只在挂载时读一次，所以即使响应形状对了，也要刷新页面才看得到码。现在只要会话 `active` 就每 2 秒 `loadLogin()`；成功后额外 `loadAuth()` 并把仓库列表缓存清空（新凭据能看到不同仓库）。
- **实机验证**：`app_test` 在装好 3.11.3 的面板里点「登录 GitHub」，面板确实只留下「—」；`gh` 子进程在跑、设备码却永远不显示——与上面两处完全对得上。修复后的路径需要装 3.11.4 后复验（点一次应当出现 8 位码、`打开授权页` 变可点，2 秒内自动刷新到「等待授权」）。
- 测试 451 → **452**：`test/client.test.js` 新增「等待授权时显示设备码并启用复制/打开/取消，没有会话时三个按钮置灰」。
- 契约与文档：[UI.md](UI.md)（GitHub 页的登录块）、[VERIFY.md](VERIFY.md)、[FACTS.md](FACTS.md)（POST 响应形状）。版本 3.11.4。

## 3.11.3 — 2026-11-30

- **修「面板说已登录、仓库却是空的」**（用户：3.11.2 装好后「还是没有啊」，截图里 GitHub 页写着「已登录：Homer4033、授权范围：未报告」）：`gh` 2.104 的 `gh auth status --json hosts` 对**失效 token** 返回 `{"state":"error","error":"HTTP 401: Bad credentials","login":"Homer4033"}`，而且**退出码是 0**。原来的 `parseGhAuthJson()` 只回退到「有 login 就算登录」，于是面板把死凭据显示成「已登录」；同一个响应里也没有 `scopes`，所以「授权范围」跟着写「未报告」。真实状态是每次 API 都 401，仓库清单当然永远是空的。
- **改法**：只有 `state === 'success'` 才算登录（`error` / `failed` 一律按未登录），并把 `entry.error` 带出来；`ghAuthStatus()` 新增 `error` 字段（文本路径下从 `The token … is invalid` / `Bad credentials` 提取），未登录时 `account` 置空。GitHub 页把原因直接渲染成 `.ct-note--error`（`role="alert"`），不再用「未报告」糊过去——人点「重新登录」之前就知道是 token 失效，而不是以为已经登录了。
- 测试 449 → **451**：`test/gh.test.js` 新增「死 token 不算登录」（`state: 'error'` + login 名字 + 错误原文；`state: 'failed'` 也按未登录），`test/client.test.js` 新增「被拒 token 显示未登录 + 错误注记，不出现已登录文案」。
- 契约与文档：[FACTS.md](FACTS.md)（登录状态口径）、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)（GitHub 页）、README 中英。版本 3.11.3。

## 3.11.2 — 2026-11-30

- **修「仓库栏显示不完全」**（用户：「为什么我的仓库栏仓库显示不完全。」，确认是「列表里少了仓库」）：仓库胶囊的清单原来只跑 `gh repo list --limit 100`。这个子命令只列**自己拥有**的仓库，组织仓库和别人邀请你协作的仓库根本不在里面，而且上限 100 条——于是列表看起来少了一大截。现在主路径换成 `gh api graphql` 的 `viewer.repositories(affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER], orderBy: PUSHED_AT DESC)`，按 100 一页向上翻到 `REPO_LIMIT`（300），并回报 `total` / `truncated`；`gh repo list` 只保留为旧版 `gh` 的兜底（结果标 `fallback: true`）。行校验抽成 `normalizeRepoRows()`（只收 `owner/name`、≤200 字符、跨页去重），401 归 `not-authenticated`、连不通归 `network`。
- **界面上把「截断」说清楚**：菜单标题行写「仓库 · 已列出/总数」（如 `仓库 · 2/137`），截断时底部再加一行不可选的 `.ct-menu-foot`「只列出前 N 个，共 M 个」；胶囊的值仍是单行省略，但 `title` 现在带上完整 `owner/name`，长仓库名不再是「只能看一截」。
- 顺带说明：排查时发现这台机器的 `gh` **token 已经失效**（`gh auth status` 报 `The token in default is invalid`，`gh repo list` 返回 `HTTP 401`）。插件刷新失败时会保留上一次的列表并只加一条注记，这也是「看起来停在某个旧版本」的一个来源；重新登录后才会拉到新清单。
- 测试 444 → **449**：`test/gh.test.js` 新增 `parseRepoGraphql`（总数 / 游标 / 非法行去重）与 `listRepos` 的三条（声明三种 affiliation、翻页并标 `truncated`、GraphQL 被拒回落 `gh repo list`），以及 401 归 `not-authenticated`；`test/client.test.js` 新增截断标题 + `.ct-menu-foot` + 胶囊 `title` 带全名。
- 契约与文档：[FACTS.md](FACTS.md)（仓库清单唯一来源）、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)（胶囊与下拉）、README 中英。版本 3.11.2。

## 3.11.1 — 2026-11-30

- **收尾的光晕会挂到租约到期**（用户：「你结束对话为什么不关掉电脑控制？」）：3.11.0 之前那次实机复验结束后我没有调 `stop`，接管光晕与 worker 就留在屏幕上，直到 10 分钟租约到期才消失。现在两处收紧：其一，契约（[AGENTS.md](../AGENTS.md) 第 27 条）与 `computer_use` 工具描述都要求**桌面任务结束必须自己调 `stop`**；其二，最后一次 mutating 动作后 `IDLE_RELEASE_MS`（120 秒）没有新动作时，控制器自己 `release('idle')` 并停掉 worker / 热键 / 光晕、删心跳文件——是 release 不是人工停止，新动作照常取租约；`actionStamp` 让新动作作废旧定时器，显式 `stop` 与 `dispose()` 都会取消它，定时器 `unref()` 不拖住院进程退出。
- **电脑页撤掉接管按钮，只留一个入口**（用户：「不需要备用，单入口减少用户信息决策，三个按钮全撤」「『重新检测』那也是 AI 检测吧，人不需要检测吧，如果有错误人只需要看到返回的错误信息就行了吧」）：原来并排的「停止 / 接管」「恢复」「释放」「重新检测」四个按钮都在设置页里、平时大半是灰的，用户不会为一次急停跑进去。现在面板只显示 worker / Web 测试 / 控制权三条状态、错误文本、停止键与租约设置、最近操作，唯一的按钮是「保存设置」；停止走热键、恢复与释放走右下浮层。「重新检测」也撤掉——那是 agent 的诊断入口（`computer_use probe` 与 `POST /api/control` 的 `probe` 都保留），人只需要**在出错时看到错误**：`hotkeyError` / `overlayError` 直接以 `.ct-note--error` 显示在页面上。顺带修掉一处误报：以前点任何动作完成都弹「已保存。」，现在只剩保存会。
- 测试 441 → **444**：新增空闲收尾的三条（到点 release 并拆 helper、新动作把时钟推后、显式 `stop` 取消定时器），`fakeController` 接受 `idleMs`；电脑页断言改成「只有 `computerSave`、四个接管动作一律不出现、错误以 `.ct-note--error` 渲染」。
- **实机验证空闲收尾**：临时 home + 真实 `control`、真实 helper，`move (40,40)` 拿到租约并起光晕后不再动作，`idleMs` 设成 3 秒 → 到期后 `control.status()` 变 `active=false / stopped=false`、`worker` / `hotkey` / `overlay` 全为 null、心跳 `takeover.json` 删除、`EnumWindows` 查不到 `DSH takeover` 窗口（`windows: 0`）；随后一次 `move (60,60)` 又正常取到新租约。
- 契约与文档：[AGENTS.md](../AGENTS.md) 第 27 条、[CONSTRAINTS.md](CONSTRAINTS.md#第-27-条)（第 27 条新增「第三个 / 第四个改动」两段）、[FACTS.md](FACTS.md)、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)（电脑控制页）、[WEB-COMPUTER.md](WEB-COMPUTER.md)、README 中英、`computer_use` 工具描述。版本 3.11.1。

## 3.11.0 — 2026-11-30

- **agent 自己收尾的 `stop` 不再记成「人工停止」**（用户：「『AI 控制已停止』之后我为什么还要人工停止？」）：装好 3.10.0 后我实机复验完调了一次 `computer_use stop` 收尾，面板随即变成「AI 控制已停止」并只给「恢复」——可那一次停止是我自己做的，用户并没有按停止键或热键，却不得不点一次「恢复」才能让我继续。根因是 `computer_use` 的 `stop` 与面板「停止」、停止热键共用同一个 `control.stop()`，把「agent 让出控制」和「人按下急停」写成了同一条粘性记录。
- **改法**：`computer_use stop` 改走 `control.release('computer_use stop')` + 拆掉 worker / 热键 / 光晕，返回 `released: true` / `stopped: false`，租约没了、人工停止记录没写，下一次动作自己重新取租约，浮层直接消失（`active === false && stopped === false` 不渲染），面板回到初始置灰态；**调用时人工停止已经生效**的话只拆 helper，原样保留 `stopped: true`，绝不代替人清除。人工停止仍然只有热键与面板能写、只有面板能 `resume`，agent 依旧没有 resume 动作——急停开关还握在人手里；审计里 `stop` 现在也留一行（`released the lease` / `already stopped by a human`）。
- 测试 439 → **441**：新增「agent 的 stop 只 release、不写人工停止」与「agent 的 stop 不清已生效的人工停止」；`fakeControl` 补 `stopped` / `stopCalls` / `releaseCalls` 计数，以免措辞对了而实际调错 API。
- 契约与文档：[AGENTS.md](../AGENTS.md) 第 27 条、[CONSTRAINTS.md](CONSTRAINTS.md#第-27-条)（写明三种停止来源与 3.11.0 的理由）、[FACTS.md](FACTS.md)、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)（电脑控制页）、[WEB-COMPUTER.md](WEB-COMPUTER.md)、README 中英、`computer_use` 工具描述。版本 3.11.0。
## 3.10.1 — 2026-11-29

- **修 `computer_use type` 在真实宿主里每次都被拒收**：装好 3.10.0 实机一调就报 `tool "computer_use" returned invalid output: value is not lossless JSON`。原因是 `typeView` 把 `value: info.value` 与 `matched: info.matched` 带进了结果，而「点击 + `SendInput`」这条路径的 worker 从来不返回这两个字段——宿主对工具结果做严格 JSON 往返校验，一个 `undefined` 就让整次调用作废。**动作其实已经执行**：实机两次报错的调用分别把 `preexisting鼠标优先 3.10.0` 写进文本框、把 `replaced by 3.10.0` 写进 RichTextBox，只有回给模型的结果被丢掉，所以模型既看不到成功、还可能重试造成重复输入。同一类问题 3.6.1 在 `memory_dream` 上已经遇到过一次。
- **改法**：`src/computer.js` 新增 `losslessResult()`（递归丢掉 `undefined`、非有限数字落 `null`），`run()` 统一经它返回，任何视图以后都漏不出来；`typeView` 另改成只在 `value` 是字符串 / `matched` 是布尔时才带这两个键，并在文案里补 `(click at x,y)`，与 `click` 的回报一致。
- 测试 436 → **439**：新增 `losslessResult` 的归一化用例、`type` 结果能无损 JSON 往返且整棵结果树没有 `undefined`、setValue 路径仍报 `value` / `matched`。
- **装好 3.10.0 并重启 DSH 后的实机复验**：`list_windows` 里宿主窗口仍被拒绝（`the DSH host window`），目标窗口 `CT mouse target 3.10.0` 正常；`snapshot` 后 `click` 元素 **e4** 回报 `method: mouse (click at 318,381)`，正好是该按钮中心，按钮回调记录的 `Cursor.Position` 也是 `318,381`（点击前把光标 park 到 6,6），审计里留下 `click e4 ok detail "click at 318,381"`；`type` 到 **e2** 文本落盘为 `preexisting鼠标优先 3.10.0`；`type --replace` 到 **e3**（初值 `old value to replace`）落盘为 `replaced by 3.10.0`，证明 Ctrl+A 覆盖在真实宿主里同样生效；最后 `stop` 拆掉 worker / 热键 / 光晕并留下 stop 文件。
- 文档：本页、README 中英。版本 3.10.1。
- 顺带记一笔：**3.9.1 没有发布到 npm**（那个 stage 按用户决定作废，改动随 3.10.0 一起上线），仓库里仍保留 `v3.9.1` tag 与本节历史。

## 3.10.0 — 2026-11-29

- **电脑控制改成鼠标优先**（用户：「电脑控制默认是控制鼠标光标。」，并选定「改成鼠标优先（默认动光标）」）：原来按元素操作走的是 UIA 模式——`InvokePattern` 之类在进程内触发，光标不动、前台也不一定变，所以用户在屏幕上看不到「AI 正在点这里」。现在默认走真实鼠标，UIA 只在做不到时兜底。
- worker（`src/native/windows-uia.ps1`）：`Invoke-Element` 先 `GetClickablePoint()` + `[WcuNative]::Click()`，把光标移到元素中心再按下抬起，结果回报 `method: "mouse"` 与 `detail: "click at <x>,<y>"`；取不到可点击点 / 屏外 / 窗口拒绝前台输入时才依次退 `InvokePattern` → `TogglePattern` → `SelectionItemPattern` → `ExpandCollapsePattern`，四种模式都不可用时改为 `throw "no clickable point or UIA pattern for <id>; take a new snapshot"`（以前可能静默成功）。
- `'type'` 先点进输入框（`method: "click-unicode"`，Sleep 60ms 等焦点）再 `Send-TextToForeground`；点不进去才 `SetFocus()`；`replace: true` 与 `Set-ElementValue` 改用新增的 `SendSelectAll()`（C# 里 `KeyInput()` 发 Ctrl+A 四个 SendInput 事件）全选后覆盖，不再依赖三条独立命令拼时序。
- `src/computer.js` 顶部协议注释、`index.js` 的 `computer_use` 描述同步成鼠标优先（写清点击/输入会动真实光标，UIA 兜底）。
- 测试仍 436 条（`test/computer.test.js` 的原静态断言加码）：断言 `function SendSelectAll` 存在、`Invoke-Element` 体内 `GetClickablePoint` / `[WcuNative]::Click` 出现在 `InvokePattern` **之前**、`'type'` 体内先 `GetClickablePoint` 再 `SendSelectAll` 与 `Send-TextToForeground`。
- **实机验证（临时 WinForms 窗口，2026-11-29）**：`snapshot` 后对一个 240×60 按钮发 `click`（`elementId`），回报 `method: "mouse"` / `detail: "click at 318,381"`，正是窗口里该按钮的中心；抓到的按钮回调记录的 `Cursor.Position` 就是 `318,381`（先把光标 park 到 6,6 再点，所以只有真实移动才可能命中），点击回调恰好触发一次。`type` 到文本框回报 `method: "click-unicode"` 且文本逐字进入；`replace: true` 到一个初始文本为 `old value to replace` 的 RichTextBox，按 `TextChanged` 落盘的内容是 `replaced by 3.10.0`，证明 `SendSelectAll()` 真的全选覆盖而不是追加。
- 契约与文档：[AGENTS.md](../AGENTS.md) 第 26 条、[CONSTRAINTS.md](CONSTRAINTS.md#第-26-条)、[FACTS.md](FACTS.md)、[VERIFY.md](VERIFY.md)、[WEB-COMPUTER.md](WEB-COMPUTER.md)（动作顺序、限制与实机口径），顺带修掉该页仍写默认停止键为 `Esc` 的旧文案。版本 3.10.0。

## 3.9.1 — 2026-11-29

- **去掉「刷新提案」按钮**（用户：「都AI批提案了，『刷新提案』应该就不需要了吧」）：3.9.0 起提案由模型生成并在护栏内自动决定，队列在挂载、切换工作区、每次决策成功与每一轮提案结束时都会自动重读，手动刷新只剩噪音。移除 `memoryProposalRefresh` 按钮与中英字典键；提案区的接受 / 驳回按钮、计数行、空态与状态行不变。
- 测试 436 条不变（两条断言改为「刷新按钮不存在」）。
- 契约与文档：[UI.md](UI.md)（提案段）、[VERIFY.md](VERIFY.md)、README 中英。版本 3.9.1。

## 3.9.0 — 2026-11-29

- **提案转由 AI 生成并自动决定**（用户：「提案转由 AI 处理。」，并选定「生成 + 自动决定」与「全局默认模型」）。新增 [src/memory-ai.js](../src/memory-ai.js)：`aiDream()` 通过官方 `ctx.llm.stream` 调模型，provider / model 取自 `ctx.agentDefaultModel.currentSelection()`；提示里只给 `id / kind / 截断 claim / ageDays / confidence / accessCount` 与已存在的提案 key，模型只回 `{"proposals":[{"kind":"merge","ids":[...],"keep":"…","reason":"…"}]}`（退役用单 id，矛盾用 `suggestKeep`）。
- **护栏**（写进 AGENTS 第 24 条）：模型只挑选对象，`claims` / `similarity` / `importance` / `ageDays` 全部本地重算，不在 active 集合里的 id 直接丢弃；`rule` / `decision` / 未决 `promise`、相似度 < 0.45 的合并、每项目每轮 20 条之后的提案**只写不改**；自动应用统一走 `decideProposals(..., { by: 'ai' })`（tombstone 的唯一入口）；模型不可用 / 超时 / 输出非法时整套回退规则引擎（只提案、不自动应用），报告记 `fallback`。
- `src/memory.js` 新增 `writeProposals()`（与 `dream()` 同结构、同去重、同预算的写入器）与 `activeEntries()`，`PROPOSAL_DECIDERS` 增加 `'ai'`；`src/memory-dream.js` 的 `dreamProjects(projects, { ai })` 逐项目先试 AI、失败回退规则，报告新增 `ai` / `model` / `applied` / `pending` / `fallback` 与 totals `aiRoots` / `fallbackRoots` / `applied` / `pending`；`index.js` 用 `safeGet(ctx,'llm')` 与 `safeGet(ctx,'agentDefaultModel')` 接线，`memory_dream` 的单项目与 `all: true` 提案、夜间批次都走同一条管线。
- **面板**：夜间做梦状态行的最近总量追加「自动应用 n / AI 工作区 n / 回退规则 n」，字典中英同步。
- **测试 424 → 436**：新增 `test/memory-ai.test.js` 10 条（提示上限与 claim 截断、围栏与非法 JSON、未知 id / 非法 kind / 重复组丢弃、keep / suggestKeep 校正、payload 本地重算、护栏拒绝受保护与低相似度、空库不调模型、AI 自动应用与 `decidedBy: 'ai'`、受保护提案保持 open 且二跑去重、失败 / 非法输出回退规则）；`test/memory.test.js` 补 `writeProposals()` 去重与 `by:'ai'` 决策、`activeEntries()`；`test/memory-dream.test.js` 文案断言更新。
- 契约与文档：[AGENTS.md](../AGENTS.md) 事实来源与第 24 条、[FACTS.md](FACTS.md)、[CONSTRAINTS.md](CONSTRAINTS.md#第-24-条)、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)（夜间做梦区）、README 中英、`package.json` description。版本 3.9.0。**AI 生成的提案质量与真实模型调用需要在装好 3.9.0 后复验**（默认路由是否可用、回退是否触发）。

## 3.8.3 — 2026-11-29

- **修「立即提案」一直显示「处理中…」**（用户：「点『立即提案』一直显示处理中…。提案是 AI 处理吗？」）：`runDreamNow()` 把 `memoryBusy`（「处理中…」）当成了 POST 成功后的提示文案，而 `action: 'run'` 的 202 只表示「已开始」——真正的批次在后台跑，轮询看到 `running` 变回 false 时没有任何代码去改这条消息，于是它永远停在「处理中…」。实机核对：19:58:29 那次手动批次其实已经跑完（4 个工作区全部 ok、proposed 0、protectedCandidates 1），只是界面没更新。
- **改法**：点击后的 202 不再写「处理中…」，改由状态行显示「运行中…」；轮询看到 `running` 从 true 变 false 时把消息改成「提案已生成，列表已刷新」，并顺带刷新记忆页（提案队列走另一个接口，不刷新就看不到新提案）。上一次 running 读数记在 `mounted` 引用对象上，不新增 hook（避免打乱面板 hook 顺序、也避免测试里的 ref 队列错位）。
- **提案不是 AI 生成的**：`dream()` / `dreamProjects()` 是确定性规则（`similarityV2` 相似度、`importanceOf` 遗忘分、`retireCandidates` 候选），只读写 `proposals.jsonl`，**不调用任何模型**；模型只有在会话里通过 `memory_dream` 的 `review` / `decide` 参与筛选，人在面板提案区做同样的决定。这一点写进了 FACTS。
- 测试 424 条不变：`memoryDreamDone` 进字典必备键，并断言 `runDreamNow` 不再用 `memoryBusy` 当成功文案、完成边沿存在。
- 契约与文档：[FACTS.md](FACTS.md)（提案是离线规则、面板刷新行为）、README 中英、CHANGELOG。版本 3.8.3。

## 3.8.2 — 2026-11-29

- **修「启动彩虹边缘前先闪一圈 DSH 旧边缘」**（用户：「为啥启动彩虹边缘前还有之前 DSH 窗口的边缘显示」）：客户端原来用 `computer.overlay.running` 判断要不要画页面内的 `.ct-control-edge`，而租约是在 `ensureWorker` 之前建立的，原生光晕要等 helper 启动后才 real running——中间那 1–3 秒里面板轮询会先画出一圈只框住 DSH 窗口的网页边框，看起来就是旧版残留。现在改按「原生光晕是否可得」判断：`computer.supported === true` 且 `overlay.error` 为空就交给原生光晕，**即使 `running` 还是 false 也不画页面边缘**；只有 `supported` 为假（非 Windows）或光晕真的报错时才退回页面边缘兜底。单测覆盖了四种分支（可得 / 启动中 / 报错 / 非 Windows），租约建立后的第一次轮询就已经不画旧边框。
- **把「恢复」和「释放」的区别写进界面**（用户：「‘恢复’和‘释放’有啥差别、意义不明」）：两者都只是让 agent 下一轮能继续，但语义不同——`stop()` 停一切并记为人工停止（下一动作被拒）、`resume()` 只清「人工停止」记录、`release()` 只让出当前租约且不记停止。原来面板在停止状态下仍可点「释放」，点了什么也不会变（`release()` 不动 `stopped`），所以看起来莫名其妙。现在：面板的「释放」只在有活跃租约时可用（停止后置灰），三个动作都带说明语义的 `title`（「停止＝立即停止并记为人工停止」「恢复＝清除人工停止」「释放＝只让出租约、不记为人工停止」）；右下角浮层在停止状态**只给「恢复」**，不再并列一个无意义的「释放」。
- 测试仍 424 条（新增断言挂在原用例里）：停止后浮层只有 `controlResume`、面板「释放」在无租约时置灰、desktop 租约在 `overlay.running === false` 且无错误时不画页面边缘、`overlay.error` 或非 Windows 时才退回边缘。
- 契约与文档：[AGENTS.md](../AGENTS.md) 第 27 条、[FACTS.md](FACTS.md)、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)（电脑控制页与接管浮层）、[CONSTRAINTS.md](CONSTRAINTS.md#第-27-条)、README 中英。版本 3.8.2。

## 3.8.1 — 2026-11-29

- **修 3.8.0 的发布产物与 tag 不一致**：npm 上的 `dsh-harness-toolbox@3.8.0`（staged tarball shasum `5bd1afed`）是在两个后续提交（`9be5526`、`53cc5e9`）之前构建的，与 `v3.8.0` 指向的 `53cc5e9` 不同，所以发布出去的文件少了三处修复：热键首次写 stop 文件前自建父目录、光晕三圈改为 52 / 24 / 3px 与 0.14 / 0.34 / 0.95、停止后再次动作返回 `stopped: true`。3.8.1 与 tag `v3.8.1` 完全一致，功能上等同 3.8.0 的仓库状态。
- **装好 3.8.0 并重启 DSH 后的实机复验**：`computer_use move` 建租约 → `status` 报 `hotkey: register (pid …)` / `overlay: wpf (pid …)`；抓屏可见整块屏幕四周渐变光晕与原生胶囊「AI 接管中 · 按 Ctrl+Shift+E 中止」，页面右下浮层显示「AI 正在控制电脑」且**不再画页面边缘**（原生光晕接管）；注入真实 `Ctrl+Shift+E` 后 `status` 变为 `control: idle · stopped`、热键与光晕进程退出、`EnumWindows` 已查不到 `DSH takeover` 窗口；随后 `move` 被拒（「a human stopped control; resume it from the panel…」）；在面板「电脑」页点「恢复」后回到 `control: idle`。审计尾同时留下成功 `move (60,60)` 与被拒 `move` 两条。
- 版本 3.8.1；测试仍 424。

## 3.8.0 — 2026-11-29

- **现场复盘：上一版的热键其实按到了，只是没人看见**（用户：「Ctrl+Shift+E 没看到中止，而且你这个全屏周边亮起是全屏 DSH 窗口，操作别的软件不是没了吗?周边亮起应该还有渐变不是单独一个框」）。3.7.2 实测 `computer_use wait` 返回 `UIA worker exited (4294967295)`：`4294967295` 就是 `-1`，正是热键进程 `Stop-Process -Force` 杀掉 worker 的退出码。也就是说热键生效了，但 ① 页面里的 `.ct-control-edge` 是 `position: fixed` 的网页浮层，只能框住 DSH 渲染区；② `control.status()` 从不读热键写的 stop 文件，面板继续显示「接管中」；③ 工具把被杀的 worker 报成崩溃。三处都不给反馈，于是看起来像「没中止」。
- **新增屏幕级原生光晕 `src/native/windows-overlay.ps1`（WPF、`-STA`）**：覆盖整个虚拟屏幕的 `WindowStyle=None`、`AllowsTransparency`、`Topmost` 透明窗口；按 `Screen.AllScreens` 每块屏幕叠三圈 `Border`（52px 外晕 / 24px 中带 / 3px 亮边），用 5 段 `LinearGradientBrush` 走青 → 紫 → 粉 → 琥珀 → 青，中带做 16s 旋转与 2.6s 呼吸，主屏底部胶囊写「AI 接管中 · 按 <热键> 中止」且状态点闪烁。窗口先 `SetProcessDpiAwarenessContext(PER_MONITOR_AWARE_V2)`（依次退回 `SetProcessDpiAwareness` / `SetProcessDPIAware`）再 `SetWindowPos` 到物理像素虚拟屏幕，避免 125% / 150% 缩放下贴错边。
- **不抢输入、不进 Alt+Tab**：`SourceInitialized` 里给扩展样式加 `WS_EX_TRANSPARENT | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW`（`ShowActivated=False`、`Focusable=False`、内容 `IsHitTestVisible=False`），鼠标/键盘全部穿透；每秒 `SetWindowPos(HWND_TOPMOST, …, SWP_NOMOVE|NOSIZE|NOACTIVATE)` 重新压到最上层，其它 topmost 窗口不会盖住提示。
- **生命周期独立、不留孤儿**：光晕由 `src/computer.js` 在 desktop 租约建立时以**独立进程**启动（不再挂在 UIA worker 上），`stop`、面板停止、worker 崩溃、插件卸载都会结束它；窗口自己每 700ms 检查 ① stop 文件 ② 心跳文件 `computer/takeover.json` 里的租约到期时间 ③ 父进程 pid ④ 可选 TTL，任一成立就 `Close()`。心跳由 `ensureTakeover()` 在每次 mutating 动作写一次（`{ until, at, hotkey }`，临时文件 + rename），租约延长时光晕不必重启。PowerShell / WPF 不可用时只写 `{"type":"error"}` 退出，控制功能照常，`status` 里带 `overlay` 与 `overlayError`。
- **热键不再依赖 worker、并加了钩子兜底**：上一版 `startHotkey()` 有 `if (!this.worker) return`，worker 先死就永远没有热键；现在无论 worker 在不在都会启动，`-KillPid 0` 表示没有要杀的 pid。`windows-hotkey.ps1` 重写为 `-Mode auto|register|hook`：先试 `RegisterHotKey`，被别的软件占用（返回 false）时自动退到 `SetWindowsHookEx(WH_KEYBOARD_LL)`，钩子回调里直接写 stop 文件、杀 worker、再 `PostThreadMessage` 唤醒消息循环退出；`ready` 行带 `mode`，`status` 回报 `hotkey: { running, pid, mode, error }`。两条路径都已用 `keybd_event` 注入真实 `Ctrl+Shift+E` 验证：`register` 模式与「先占住组合键、再让同一条命令退到 hook」模式都写出了 `{"at":…,"reason":"hotkey Ctrl+Shift+E"}`。
- **停止语义补齐**：`src/control.js` 的 `status()` 先 `applyStopFile()`，面板每 2.5s 的轮询就能把热键停下的事实翻成「AI 控制已停止」并给出恢复按钮；`src/computer.js` 在 worker 退出、请求超时、kill 三条路径用 `tagStop()` 打 `code: 'stopped'`，`run()` 把这类失败返回成 `{ ok: false, stopped: true, control }` 而不是 `failed`，并顺手停掉光晕与热键。`controlPayload()` 现在把 `stopHotkey` 一起返回（此前浮层一直读不到它、只能显示默认键）。
- **页面浮层只留给 `web_test`**：`client.js` 的 `ControlOverlay` 在 `control.scope === 'desktop'` 且 `computer.overlay.running` 为真时不画 `.ct-control-edge`（原生光晕负责），原生窗口没起来时仍退回页面边缘；胶囊、按钮与审计不变。
- **实机验证**：`windows-overlay.ps1` 单独运行 → `ready` 行含 `dpi: true`、`scale: 1`、虚拟屏幕 2560×1440；`EnumWindows` 查到 `DSH takeover` 窗口 `visible=True`、`ex=0x080800A8`（`TOPMOST|TRANSPARENT|TOOLWINDOW|LAYERED|NOACTIVATE`）、矩形正好 0,0,2560,1440；抓屏可见四周渐变光晕与「AI 接管中 · 按 Ctrl+Shift+E 中止」胶囊（中文经 Node `spawn` 参数直达 PowerShell 显示正常）。三种关闭路径实测：写 stop 文件 2s 内退出、租约到期 5s 内退出、父进程退出后不留孤儿。再用真实 `ComputerController` 跑一遍完整链路：`startHotkey()` + `startOverlay()` → `status` 显示 `hotkey: register (pid …)` / `overlay: wpf (pid …)` 与心跳 `{until, at, hotkey}` → 注入真实 `Ctrl+Shift+E` → stop 文件写出 `{"at":…,"reason":"hotkey Ctrl+Shift+E"}`、热键进程退出、光晕自行关闭（热键 `-KillPid` 未指向 worker 时同样工作）。**多显示器与 125% / 150% 缩放下的像素对齐尚未实机复验**（本机单屏 100%），按「渲染未验证」记录。
- **测试 414 → 424**：`test/computer.test.js` 新增「热键在没有 worker 时也能启动并回报 hook」「光晕是独立 helper 且回报 wpf + 心跳字段」「心跳跟随租约到期、dispose 清理」「stop 同时拆掉 worker / 热键 / 光晕」「被热键杀的 worker 报 stopped」「已记录停止后再次动作返回 `stopped: true`」「原生脚本含 Topmost / 透明 / 逐屏 / 钩子兜底标记」，`fakeController` 补 `startOverlay` / `stopOverlay` 桩；`test/control.test.js` 新增「只读 status 也会消费 stop 文件」；`test/client.test.js` 新增 desktop + 原生光晕不画页面边缘、原生窗口缺席时退回边缘两条断言。
- **契约与文档**：[AGENTS.md](../AGENTS.md) 事实来源「桌面控制」一行、第 27 条；[FACTS.md](FACTS.md)、[CONSTRAINTS.md](CONSTRAINTS.md)、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)、[WEB-COMPUTER.md](WEB-COMPUTER.md)（人类接管一节）、[DETAIL.md](DETAIL.md) / [DETAIL.zh.md](DETAIL.zh.md)、README 中英。版本 3.8.0。

## 3.7.2 — 2026-11-29

- **`app_test` 新增 `align`**（用户：「加入『看元素是否对齐』」）：传 2–20 个面板内选择器（或 `.ct-page` 本身）与容差（0–8px，默认 1），页面按 `left / right / top / bottom / centerX / centerY / width / height` 八个轴取众数作为期望值，列出超过容差的元素与像素偏差；返回 `boxes`、`alignment`、`deviations` 与可读文本，纯几何读取，不点击不移动。
- 工具 schema 增加 `selectors`（数组）与 `tolerance`；`normalizeAppTestCommand` 校验至少两个选择器、去空、截断与钳位；`APP_TEST_ACTIONS` 变为 open / snapshot / read / styles / click / fill / wait / align / console。客户端执行器同样只允许 `.ct-page` 内的选择器，找不到或越界直接拒绝。
- 测试：`test/app-test.test.js` 覆盖 align 参数归一与「少于两个选择器」400；`test/client.test.js` 用两个假盒模型断言 `left` 偏差、`deviations` 与文本行。
- 契约与文档：AGENTS 第 25 条、FACTS、VERIFY、README 中英、DETAIL 中英同步。版本 3.7.2。

## 3.7.1 — 2026-11-29

- **接管提示对齐 Trae**（用户：「加全屏边缘接管提示 + 中止快捷键文案，快捷键改组合快捷键 ctrl+shift+e」）：接管浮层 `.ct-control-layer` 改为铺满视口（`inset: 0`、`pointer-events: none`），接管中画一圈 `.ct-control-edge`（2px business accent 边框 + 内发光，停止后不画），胶囊里新增 `.ct-control-hint`「按 <热键> 中止」；热键取自 `control.stopHotkey`。胶囊改为绝对定位到右下，按钮与审计逻辑不动。
- **默认停止热键从 `Esc` 改为 `Ctrl+Shift+E`**（`Esc` 会和大大小小的对话框抢键）：`DEFAULT_STOP_HOTKEY` 与工具文案同步；`src/store.js` 读库时把旧的 `Esc` 迁移到新默认，其它自定义键原样保留。hotkey worker 的解析器本来就支持修饰键组合，无需改动。
- 测试 413 → **414**：`test/control.test.js` 更新默认回退并新增 `ctrl+shift+e → Ctrl+Shift+E`；`test/store.test.js` 新增旧 Esc 迁移 / 自定义键保留用例；`test/client.test.js` 断言接管中边缘与中止提示存在、停止后两者都不渲染。
- 契约：[AGENTS.md](../AGENTS.md) 第 27 条、[FACTS.md](FACTS.md)、[UI.md](UI.md)（接管浮层一节）、[VERIFY.md](VERIFY.md)、README 中英。版本 3.7.1。

## 3.7.0 — 2026-11-29

- **新增第十一个工具 `app_test`：应用内渲染自检**（用户：「Trae 那个也不会强鼠标，引入像 Trae 的 browserTab 那样驱动应用自己的 webContents」）。Trae 的 browserTab 驱动的是它自己的 BrowserView/webContents，所以不另开浏览器、不动鼠标；本插件把同一思路落到自己的面板上：插件浏览器半区本来就跑在 DSH 页面里，`GET /compression-tiers/api/app-test` 常驻一条长轮询取命令，在页面内执行后 `POST` 回传。宿主侧 `src/app-test.js` 的 `AppTestBridge` 一次只跑一条命令（15 秒超时、256,000 字符结果上限、断开即 504 文案），客户端断开按 0.8s→15s 退避重连，插件卸载时 `close()` 拒绝所有等待。
- **命令与边界**：`open` / `snapshot` / `read` / `styles` / `click` / `fill` / `wait` / `console`，`status` 仅宿主；`open` 只调官方 `ctx.layout.selectPanel('compression-tiers')`，其余选择器必须落在 `.ct-page` 内（`root.contains()` 校验，越界拒绝）；`click` 派发页面内 DOM 事件、`fill` 只写 input/textarea。**不截图、不读宿主其它 DOM、不驱动宿主窗口、不移动真实鼠标**；它不替代 `web_test` 的隔离 headless 浏览器。
- **面板验收终于闭环**：此前 headless 浏览器没有 DSH 会话、宿主窗口又被 `computer_use` 按可执行文件路径拒绝，提案段只能靠单测；现在 `app_test open` → `snapshot` → `click` 切页可以读到真实渲染的 `.ct-page`、`.ct-item[data-proposal]` 与计算样式。
- 测试 401 → **413**：`test/app-test.test.js` 10 条（动作白名单与钳位、状态行、排队命令交给长轮询、先挂起的长轮询、cancel、504 超时、空等待、超大/非对象结果、close 释放）、`test/client.test.js` 新增执行器用例（open 走 selectPanel、click 真触发 DOM click、snapshot 带 box 与叶子文本、面板外选择器被拒、console 捕获行、单测沙箱不启动轮询）、`test/wiring.test.js` 接线。
- 契约：AGENTS 范围改为十一个工具、事实来源新增一行、第 25 条尾补 `app_test` 边界、验证表新增「应用内渲染自检」；[FACTS.md](FACTS.md)、[CONSTRAINTS.md](CONSTRAINTS.md#第-25-条)、[VERIFY.md](VERIFY.md)、README 中英、DETAIL 中英同步；版本 3.7.0。

## 3.6.2 — 2026-11-29

- **修 `web_test` 的元素截图在滚动后截错位置**（对照 Trae 的截图实现时现场复现）：`screenshot` 按 `selector` 裁剪时把 `getBoundingClientRect()` 的**视口坐标**直接当成了 `Page.captureScreenshot` 的 `clip`，而 Chrome 的 clip 是**页面坐标**。先在 5000px 页面上滚动再截 `#t`，实际落盘的是文档同偏移处的另一块（实测全红，目标本应是绿色），并且高于视口的元素不会被完整捕获。
- **修法**：`src/web-test.js` 的 clip 改为 `rect.left + window.scrollX` / `rect.top + window.scrollY`（页面坐标），并对裁剪截图统一带 `captureBeyondViewport: true`，使高元素也能越过视口完整落盘；视口截图仍不带 clip、不放大成整页。思路对照 Trae 的截图实现（Electron `webContents.debugger` + `Page.captureScreenshot`，clip 同样把 `window.scrollX/Y` 加进 `getBoundingClientRect()`）。
- **实测**：滚动 2400px 后截 `#t` → 300×200 全绿（修前全红）；1500px 高的渐变元素 → 300×1500，顶部洋红、底部青色，完整无裁切。
- **测试**：`test/web-test.test.js` 新增「an element screenshot clips in page coordinates and reaches past the viewport」——断言 `Page.captureScreenshot` 的 `clip` 是页面坐标、裁剪截图 `captureBeyondViewport: true`、视口截图无 clip 且不放大；400 → **401**。
- 文档：[FACTS.md](FACTS.md)（Web 测试元素截图坐标）、[VERIFY.md](VERIFY.md)（按改动面断言）、README 中英；版本 3.6.2。

## 3.6.1 — 2026-11-29

- **修 3.6.0 的 `memory_dream action:'review'` 在真实宿主里直接失败**（装好 3.6.0、重启 DSH 后现场发现）：调用返回 `tool "memory_dream" returned invalid output: value is not lossless JSON`。原因是 review 行里按提案类型缺省的字段写成了 `undefined`——合并提案有 `importance: undefined` 与 `ageDays: undefined`，退役提案有 `similarity: undefined`——宿主的工具层会对结果做一次严格 JSON 往返校验，`undefined` 键在往返中消失，于是整次调用被判为无效；`propose` / `decide` / `reconcile` / `search` / `write` 当场都正常。
- **修法**：新增 `src/memory.js` 的 `proposalReviewRows()` 作为 review 行的唯一来源——每个字段恒定存在、缺失的数值写 `null`、`similarity` 要么是完整对象要么是 `null`，行内只放可 JSON 往返的值；`index.js` 的 `review` 分支改用它，不再自己拼对象。顺手补上对筛选有用的 `key` / `drop` / `reason`。
- **测试**：`test/memory.test.js` 新增「review rows are JSON-lossless」——同时造出合并与退役两种提案，断言 `JSON.parse(JSON.stringify(rows))` 与原值相等、每个字段都不为 `undefined`、退役行的 `similarity` 是 `null` 而 `importance` / `ageDays` 是数字；399 → **400**。
- 文档：[FACTS.md](FACTS.md)（review 行唯一来源）、[VERIFY.md](VERIFY.md)（JSON-lossless 断言）、README 中英；版本 3.6.1。

## 3.6.0 — 2026-11-29

- **做梦改成提案制**（用户：「做梦改成『提案制』和矛盾处理一起由 AI 来筛选吧。遗忘策略、重复识别加强。知识提炼先不做」）：`dream()` 不再写 tombstone。每轮只往 `<项目>/memory/proposals.jsonl` 追加 `merge` / `retire` / `conflict` 三类提案（`{ v:1, id, kind, key, at, by, payload }`），同一组目标只提一次（open / 已接受 / 已驳回都算提过，目标集合变化才会重新提）。新增 `readProposals()`（状态记录按最后一条折叠，与 tombstone 语义一致）、`decideProposals()`（**唯一**会把提案变成 tombstone 的函数，`by: 'agent' | 'human'`，冲突必须给 `keep`、默认用提案里的 `suggestKeep`；目标已被别的路径取代时按 `stale` 跳过而不是整批失败）、`proposalsText()`。没有 `autoApply` 开关：定时批次、`memory_dream` 的默认动作与面板「生成提案」都只写提案。
- **AI 与人走同一个队列**：`memory_dream` 扩展为 `action: 'propose' | 'review' | 'decide'`——会话里的 AI 先 `review` 看 open 提案（含 claims、相似度、重要度、`suggestKeep`），再 `decide` 传 `approve` / `reject` / `keep` / `reason`；旧参数 `apply: true` 被显式拒绝并指路，绝不静默自动合并。人则在面板「记忆」页的提案段逐条「接受 / 驳回」。矛盾处理与合并共用同一个队列、同一份决策记录。
- **重复识别加强**：写入门槛从单一 token 集 Jaccard 升级为 `similarityV2()` 的三通道混合——CJK 二元组 Jaccard、ASCII 词 Jaccard（少于 2 个词的通道记 0）、短句包含度（两边各 ≥ 5 token，× 0.95），取最大值；两侧都带数字且没有共同数字（`numericConflict`）时分数压到 0.5 以下且包含度归零，所以「上限 5000」与「上限 8000」不会被当成重复。近似重复门槛仍是 `score ≥ 0.8`（`NEAR_DUPLICATE`），另加 `containment ≥ 0.9`（`NEAR_DUPLICATE_CONTAINMENT`）；提案聚簇用更低的 0.72（`DREAM_MERGE_THRESHOLD`）。词面匹配的天花板照实写进文档：换了词的同义改写仍可能漏。
- **遗忘策略加强**：新增 `importanceOf()`（类型权重 rule 3 / decision 3 / fact 2 / promise 1.5 / skill 1.2 / episode 1 / question 0.8 + 访问 `min(2, log1p(count) × 0.6)` + 180 天半衰期新鲜度 × 1.2 − 每满 90 天 0.3 的年龄惩罚，最多 1.2）与 `retireCandidates()`（年龄 ≥ 90 天且分 < 0.6，或已过 `expiresAt`；`rule` / `decision` 与未决承诺永不入选，只产候选不产 tombstone）。访问来自新的 `touches.jsonl`：`memory_search` 命中即记、`touchStats()` 聚合，不进索引、不算条目。
- **面板**：记忆页在卡片与夜间计划区之间新增提案段（`.ct-section[data-proposals]` + `.ct-list[data-proposal-list]`）：每条一行，类型、提案 id、依据（合并的相似度与保留 / 退役 id、退役的重要度与天龄、矛盾的 `suggestKeep`）与「接受 / 驳回」两个常显按钮；空队列写「没有待处理提案」，决策中全部置灰。记忆卡片的「做梦整理」改名「生成提案」，计划区总量行改成工作区 / 新增提案 / 待处理。`POST /api/memory` 的 `dream` 语义改为只提案，新增 `decide` 动作（`approve` / `reject` / `keep` / `reason`）。
- **不做知识提炼**：不合成新结论、不写摘要条目；embedding 版留待有模型端点之后再做。
- 测试 387 → **399**：`test/memory.test.js` 14 → 23（相似度四通道与数字反例、包含度闸门、只提案不改条目、批准 / 驳回 / 重复决策 / stale、冲突建议与 `keep` 覆盖、重要度与保护、touches 聚合），`test/memory-dream.test.js` 报告字段与「批次只提案」，`test/client.test.js` 新增提案段 3 条（列表与按钮、矛盾显示建议、决策中置灰与空队列）。
- 文档：AGENTS.md 第 24 条与事实来源、[FACTS.md](FACTS.md)、[CONSTRAINTS.md](CONSTRAINTS.md#第-24-条)、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)、README 同步；版本 3.6.0。

## 3.5.0 — 2026-11-29

- **备份页新增「导出可导入包」**（承接「能做成可预备导入的规范吗？DSH 有个实验性功能『DeepSeek 会话导入』」）：把会话写成 **chat.deepseek.com 导出格式 v3** 的 ZIP，落在 `<备份根>/import/deepseek_data-<时间>.zip`，供实验性插件 `@deepseek-ai/dsh-deepseek-chat-import` 直接导入。新增 `src/export.js`：`exportImportBundle`（扫描会话根、逐会话转换、限额预检、原子落盘）、`sessionToExport`（事件 → `REQUEST` / `RESPONSE` / `THINK`，失败轮次 `FAILED`）、`readSessionEvents`（多帧 zstd 逐帧解压）、零依赖的 `createZip`（stored ZIP + CRC32 + 中央目录）。
- **只做按需导出**：`POST /compression-tiers/api/backup` 新增 `export` 动作（可选 `sessionIds`），备份页动作行加第五个常显按钮 `backupExport`；定时快照与目录级恢复路径完全不动——导出包是可移植副本，不是恢复路径（工作区、cwd、模型选择、工具调用、压缩历史、附件都不带）。
- **限额照导入器**：≤ 1000 会话、ZIP ≤ 512 MiB、单条目 ≤ 256 MiB、标题 80 字节；超限在写盘前抛错，不产出 `.partial`。
- 测试 381 → **387**：新增 `test/export.test.js` 6 条（v3 文档结构、REQUEST+THINK+RESPONSE 映射、失败轮次 `FAILED`、多帧 zstd、空会话跳过、id 过滤与标题截断、剩余窗口/上限拒绝、ZIP CRC 与中央目录）；`test/client.test.js` 的备份页断言 4 → 5 个按钮并检查 `backupExport` 的 `title`。
- 文档：AGENTS 事实来源与验证表、[FACTS.md](FACTS.md)、[VERIFY.md](VERIFY.md)、[UI.md](UI.md)（备份页第五节按钮）、[BACKUP.md](BACKUP.md)（新一节）、README 中英同步；版本 3.5.0。

## 3.4.0 — 2026-11-29

- **回收站改成会话级入口，不再占设置面板**（用户：「回收站怎么做到设置里？参考不是这么做的吧。」）。对照上游 `OliYogSothoth/dsh-plugin-session-purge`：它的入口是**会话「…」菜单一行**（`sidebar.workspaces.session.menu.item`，order 500，排在归档之后）+ **侧栏页脚的「回收站」入口**（`sidebar.footer.action`，带待删数量）+ **两个 `shell.overlay` 浮层**（移动确认框、回收站面板）。3.3.x 把回收站做成插件设置面板的第 8 个分页，等于把会话管理混进插件配置；该分页已删除，面板回到 7 页。
- 新增四个 slot 注册：菜单行 `compression-tiers.trash.menu`、页脚入口 `compression-tiers.trash.bin`、回收站浮层 `compression-tiers.trash.panel`、确认浮层 `compression-tiers.trash.dialog`。浮层复用原来的三段列表（恢复 / 立刻删除 / 清空 / 刷新）与 `plan → move` 两段确认；页脚数量 = 回收站条目数 + 孤儿会话数，任何一次 move/restore/empty 后自动刷新。
- 新增样式：`.ct-trash-menu-sep` / `.ct-trash-menu-item`、`.ct-bin-entry` / `.ct-bin-icon` / `.ct-bin-badge`、`.ct-trash-backdrop` / `.ct-trash-modal` / `.ct-trash-head` / `.ct-trash-body` / `.ct-trash-close`。浮层支持 Esc 与点遮罩关闭；菜单行沿用宿主菜单的键盘管理，点击时先 `useMenuOpenState()` 收起菜单。
- 测试 381 条不变：导航断言 8 → 7，字典键 `navTrash` 换成 `trashEntry` / `trashEntryAria` / `trashDialogTitle` / `trashClose`；slot 注册集合断言补三项；新增「回收站是会话动作、不是设置页」用例（四个 slot id、菜单行只渲染一个 `menuitem`、页脚入口 `aria-label`、浮层初始关闭）。
- 文档：README 中英、DETAIL 中英、[UI.md](UI.md)（「会话回收站」一节按菜单行 / 页脚 / 浮层重写）、[SESSION-PURGE.md](SESSION-PURGE.md)（入口清单）、AGENTS.md 第 22 / 28 条、[CONSTRAINTS.md](CONSTRAINTS.md#第-28-条)、[VERIFY.md](VERIFY.md) 同步；版本 3.4.0。

## 3.3.3 — 2026-11-29

- **修电脑控制不拒绝 DSH 自己的窗口**（全线上测试发现）。契约与工具说明都写着「DSH 自己的窗口不可操作」，但 3.2.0 起只靠 `DenyPid` = 本进程 pid；插件实际跑在 Electron 的 utility process 里，DSH 窗口属于主进程，pid 对不上——实测 `computer_use snapshot` 直接读到了宿主窗口（pid 3100）。现在 `src/computer.js` 额外传 `-DenyExe process.execPath`，worker 新增 `Get-ProcessExe` / `Test-DeniedExe`，`Test-DeniedTarget` 与 `Get-OwnDeniedReason` 都按**可执行文件路径**拒绝整个 DSH 应用（大小写不敏感），status 里回报 `denyExe`。
- 真实 worker 复验（不依赖插件重装）：直接用 `powershell -STA -File src/native/windows-uia.ps1 -DenyPid <当前 node pid> -DenyExe "…\DeepSeek Harness.exe"` 起 worker，`snapshot` 宿主 hwnd → `ok: false, denied: this is the DSH host window`；`snapshot` Chrome hwnd → `ok: true`（4 个节点，进程名 `chrome`）。`test/computer.test.js` 补 `-DenyExe` / `Test-DeniedExe` / `denyExe = $DenyExe` 静态断言。
- 文档：AGENTS.md 第 26 条、[CONSTRAINTS.md](CONSTRAINTS.md#第-26-条)、[WEB-COMPUTER.md](WEB-COMPUTER.md) 的拒绝清单、[FACTS.md](FACTS.md)、[VERIFY.md](VERIFY.md) 同步。
- 测试 380（回归断言挂在原有用例里，条数不变）。

## 3.3.2 — 2026-11-29

- **修「回收站」页在真实宿主里读不出会话**（全线上测试发现）。3.3.0 / 3.3.1 的 `src/session-purge.js` 直接读 `this.ctx.sessionPersistence`，可插件从没注入过这个服务；Cordis 的 Context 对未注入的服务不是返回 `undefined`，而是抛 `cannot get property "sessionPersistence" without inject`，于是面板第 8 页只显示「读取失败：…」，`GET /compression-tiers/api/session-purge` 直接 500。现在两处都改走既有的 `service()` → `ctx.get('sessionPersistence')`（与 `workspaceRegistry` / `sessions` / `agents` 一致），拿不到就按「没有会话根」拒绝，不猜路径。
- **测试为什么没抓到**：单测的假 ctx 把 `sessionPersistence` 当普通属性给出，天然不会触发 Cordis 的注入检查。现在 `test/session-purge.test.js` 的共用 ctx 换成 **Cordis-strict Proxy**：未注入的属性一读就抛同样的错误，服务只经 `ctx.get()` 提供；另加一条专门用例，断言严格 ctx 下 `sessionsRoot()` 回落到 `<home>/sessions`、`list()` 正常返回空列表。
- 真实宿主复验：在 DSH Web GUI（127.0.0.1:8326，已装 3.3.1）里逐页走完 8 个分页——档位 / 记忆 / 规则 / 模型和组件 / GitHub / 电脑 / 备份都正常，回收站页复现上述报错；修完需要重装 3.3.2 并重启 DSH 才能复验该页。
- 契约补一句（[AGENTS.md](../AGENTS.md) 第 28 条与 [CONSTRAINTS.md](CONSTRAINTS.md#第-28-条)）：宿主服务一律用 `ctx.get()` 读，未注入的服务在 Cordis 里会抛错。
- 测试 379 → **380**。

## 3.3.1 — 2026-11-29

- **契约拆分**：`AGENTS.md` 从 86,341 字节降到 **23,998 字节**（-72%），行数 162 → 122。事实来源、工程约束第 1–28 条全文、验证要求、文档索引分别迁进 [FACTS.md](FACTS.md)、[CONSTRAINTS.md](CONSTRAINTS.md)、[VERIFY.md](VERIFY.md)、[INDEX.md](INDEX.md)（原文逐字迁移，链接按 `docs/` 相对路径重写）；顶层只留目录、范围、一条一句的事实来源与约束、验证入口、预算说明与分页索引。变更记录不再在 AGENTS.md 保留副本，统一看本文件。
- **新增门禁**（`npm run check:instructions`）：`scripts/instructions.mjs` 是规则唯一来源，`scripts/check-instructions.mjs` 是 CLI，`test/instructions.test.js` 的 7 条在 `npm test` 里跑同一份规则，CI 在 secret scan 之前再跑一次。检查项：`AGENTS.md` ≤ **32,768 字节**（OpenAI Codex 的 `project_doc_max_bytes` 默认值，也是 DSH 每链 65,536 字节预算的安全上限）与 ≤ 400 行；目录与 `##` 标题一一对应；全文相对链接与锚点可解析；四个分页指针存在；`docs/INDEX.md` 登记每个 `docs/*.md`；根目录 `CLAUDE.md` 不得与契约分叉。
- **锚点算法对齐 GitHub**：空白逐字符转 `-`（不折叠），所以 `## 2.10.0 — 2026-11-28` 的锚点是 `#2100--2026-11-28`，`## 2. 面板：玻璃外壳 + 八个分页` 是 `#2-面板玻璃外壳--八个分页`。
- **修死链**：`docs/HISTORY.md` 8 处 `docs/` 重复前缀（这些条目从 AGENTS.md 迁下来时留下的）、README 与英文版三个 GitHub 锚点（单连字符 vs 双连字符）。门禁第一次跑就把它们全抓出来了。
- 测试 372 → **379**（新增 `test/instructions.test.js` 7 条：仓库契约达标且无告警、链接与分页索引覆盖量、超预算、死链 / 死锚点、目录与标题不匹配、未登记分页、CLAUDE.md 分叉）。
- 运行时代码零改动；`package.json`、`client.js` 的 `PLUGIN_VERSION` 与文档同步到 3.3.1。

## 3.3.0 — 2026-11-29

- **新增「回收站」分页：两步删除会话**（用户：「`OliYogSothoth/dsh-plugin-session-purge` 这个功能加到插件来」）。DSH 只能归档会话、不能删除；本插件补上删除，做法与上游一致：**先移进回收站（可恢复），真正删除发生在下次启动 DSH 时或手动清空**。移植自 MIT 许可的上游插件，按本插件的路由（`/compression-tiers/api/session-purge`）、状态目录（`<home>/compression-tiers/session-trash`）、测试与面板重写；宿主逻辑在 `src/session-purge.js`，**没有智能体工具**，模型不能自己删会话。
- **删什么**：工作区成员名单（WorkspaceRegistry 的 `detachSession`，真删时再 `unarchiveSession` / `unpinSession`）、投影缓存（storage domain 的 `session_projcache` / `sessions` 表 `delete`）、会话目录（会话存储根下 `<项目目录>/<会话 id>/` 的全部日志世代）、spill 溢出目录（`dsh-spill-*/session-<sha256 前 12 位>`）。**不删**附件字节（内容寻址、跨会话共用）与搜索索引（派生数据自行对账）。
- **两段式**：`move` 只 rename 目录、不删字节；`purgePending()` 在插件激活时（下一次启动）真正删除，面板「清空回收站」/「立刻删除」也可以现在删。活着的会话不会被拒绝，而是先 `workspace/session-stop` 停工作、再 `store detach` 驱逐内存条目（释放 Windows 写句柄），然后才动文件；从未打开过的会话补发 `api-session/removed`。
- **安全闸门**：会话 id 必须匹配 `^[A-Za-z0-9._-]{1,200}$`；会话根取 `sessionPersistence.root`，取不到退回 `<DSH home>/sessions`，两者都没有就拒绝；请求带 `callerSessionId` 且目标集合包含它 → 拒绝；子会话（`origin: 'subagent'`）默认随父一起移入、可在确认框取消勾选，可见的 fork 永远不连带。
- **面板**：第 8 个分页「回收站」，三段列表——可删除的会话（标 `live` / 隐藏子会话数 / 分叉数，行内「放入回收站」→ 先 `plan`、确认框显示目录数并可勾选连带子会话）、待删除（「恢复」/「立刻删除」，后者两段点击确认）、孤儿会话（父会话已不在，逐个放入）。底部「清空回收站」（两段确认）与「刷新」；恢复后提示重启 DSH 才能继续对话。
- **孤儿会话**：隐藏子代理（`origin === 'subagent'`）与可见 fork（有 `parentSession`、无 `origin`）在父会话不在会话根清单时没有侧栏入口，单独一段列出，语义与普通会话一致。
- **测试 358 → 372 条**：新增 `test/session-purge.test.js` 12 条（id 校验、plan 的五类拒绝、子会话 / 分叉遍历与计数、目录定位、move 摘名单并移目录、live 会话先停工作再驱逐、冷会话补发移除通知、list 的回收站标题 / 孤儿 / 可删目录、restore 移回并重新挂载 + `api-session/added`、empty 删目录 / 缓存 / spill / 归档与置顶 / 清空项目层、按 id 局部清空、启动清空、无服务上下文不抛错）；`test/client.test.js` 新增回收站页与接线断言，导航断言 7 → 8 项，字典键同步。
- 文档：新增 [docs/SESSION-PURGE.md](SESSION-PURGE.md)；README 中英、[docs/DETAIL.md](DETAIL.md) / [docs/DETAIL.zh.md](DETAIL.zh.md)、[docs/UI.md](UI.md)、AGENTS.md（范围 / 事实来源 / 第 28 条 / 验证要求 / 文档索引 / 变更记录）同步；`THIRD_PARTY_NOTICES.md` 新增上游 MIT 全文、`NOTICE` 增加署名；`package.json` 3.3.0。**回收站页尚未在装好的 DSH 窗口里复验；真实删除只在临时目录验证，未碰用户的 `<DSH home>`。**

## 3.2.0 — 2026-11-29

- **两条实时操作面按调研结论补齐 P0/P1**（用户先问「看看 `Grok Bot` 和 `Trae CN` 的做法、有没有优化的地方」，在看到对照分析后说「P0+P1 补齐」）。调研对象是本机 Trae CN（VS Code fork，未打包 JS）的 `IICubeBrowserUseToolingService` + `@byted-solo/computer-use-mcp`，以及 Grok Bot（Cursor/sand 内核 `app.asar`）的 browser subagent / Playwright MCP provider 与 computer-use sidecar；结论存在分析里，落地的是**正确性闸门**与**动作面**两条线，不复制它们的原生二进制。
- **`web_test` 动作前命中测试（P0，本轮最高风险项的修复）**：3.1.0 实测过一个假成功——在按钮上盖一层透明 div，`snapshot` 给出 `ref`、`click` 返回成功，但 `window.__hit` 证明点击落在遮罩上。现在 `click` / `hover` / `drag` 先把目标滚进视口，检查盒子、`display` / `visibility`、`pointer-events`、可见矩形与视口是否有交集，再用 `document.elementFromPoint`（穿 shadow root）确认落点是目标或其后代；被挡、屏外、隐藏、忽略指针事件一律**失败**，错误里写清遮挡者（标签 / id / 前两个 class / role / 文本）、是否在弹窗内，以及下一步（关弹窗、先滚动、点遮挡者自己的控件）。`force: true` 只留给透明转发层，用了会在结果里留 `forced past` 警告；坐标点击不判定但回报落点元素。
- **`fill` / `type` 校验目标并改用原生 setter（P0）**：只接受 `<input>`（除 checkbox / radio / file / button / submit / reset / image / range / color / hidden）、`<textarea>`、`[contenteditable]`；disabled / read-only / `<select>` / 自定义 ARIA 文本框各有明确说法（`select` 指向 `select_option`）。写入走原生 value setter 并派发 `input` + `change`（React / Vue 受控输入需要的做法），回读值不一致时在结果里注明。
- **`web_test` 动作面（P1）**：新增 `hover`、`drag`（`ref` / `selector` / `x,y` → `toRef` / `toSelector` / `toX,toY`，默认 12 步插值，可调 2–40）、`select_option`（原生 `<select>`，`value` / `label` / `index`，支持数组与 `multiple`；自定义下拉返回「先点触发器再点选项」与可用选项列表）、`scroll`（`direction` + `amount`，一格 120px，可指向元素）、`back` / `forward`（`Page.getNavigationHistory`）、`reload`，以及 `withSnapshot: true`——动作结果顺带一份紧凑快照和新的 ref，省掉一次往返。
- **`web_test` 会话隔离（P1）**：一个浏览器里每会话一页（`Target.createTarget` + `attachToTarget`），默认最多 4 页（`MAX_SESSION_PAGES`），超出关掉最久未用的那一页；`ref`、console、network 都跟着会话走，另一个会话的 `open` 不再换掉你的页面；`status` 列出每页地址与当前页。CDP 事件按 `sessionId` 路由到对应页的缓冲。
- **`computer_use` 受保护应用（P0）**：`list_windows` 现在带 `processName` / `className`，拒绝列表由 `src/computer.js` 的 `SENSITIVE_APP_PATTERN` 一处定义（KeePass / KeePassXC / 1Password / Bitwarden / LastPass / Dashlane / Enpass / NordPass / RoboForm / Proton Pass / Password Safe；`CredentialUIBroker` / `LogonUI` / `LockApp` / `WinLogon` / `LSASS` / `consent` / `SecurityHealth*` / `wscui`），作为 `-DenyApps` 传给 worker，由 `Test-DeniedTarget` 在每次解析目标时执行——快照、点击、输入、拖拽、窗口操作、截图一条路都绕不过；命中时错误写明进程名与 pid。没有「仍然允许」开关；密码字段照旧不取值、不操作。`DenyPid`（DSH 自身）保持不变。
- **`computer_use` 截图黑帧（P0）**：`PrintWindow` 对 GPU 合成或已最小化的窗口**不报失败、给一张全黑图**。worker 现在采样 16×16 网格算平均亮度与颜色数，近全黑（颜色 ≤ 2 且平均亮度 ≤ 12）时由 Node 侧改请求 `mode: "screen"` 重拍一次；仍为空返回 `ok: false` 并说明窗口可能最小化或未绘制，绝不把黑图当截图交回。也可以直接要 `mode: "screen"`。
- **`computer_use` 动作面（P1）**：新增 `move`（悬停 / 移动光标，元素或坐标）、`drag`（起终点都可以是元素或坐标，默认 12 步插值，`SendInput` 会被目标应用看到真实的按下 / 移动 / 抬起）、`window`（`minimize` / `maximize` / `restore` / `close`，`close` 走 `WM_CLOSE`），都在租约与受保护检查之内。
- **UIA 快照的两个真实缺陷（P1）**：① 屏外或矩形为空的节点不再探测 7 种 UIA 模式（每个模式一次跨进程调用），`patterns` 为空但树与元素 id 不变；② UIA 对没有盒子的元素返回 `Rect.Empty`（四个值为无穷大），`[int]` 强转会抛「Value was either too large or too small for an Int32」让整次快照失败——3.1.0 在本机 Notepad 上就是这样炸的，现在先判无框再转整数。**没有采用 `CacheRequest`**：实测 `TreeWalker` 导航下的子元素 `Cached` 属性为空，缓存不生效，硬上只会得到一堆无名节点。
- **测试 343 → 358 条（354 passed / 4 skipped live）**：`test/web-test.test.js` 10 → 17 条（新增 `fillTargetProblem`、`clickRefusal`、`scrollDeltaOf` / `dragStepsOf` / `selectRequestsOf`、每会话分页与 LRU 淘汰、console / network 不串台，以及两条 `CT_WEB_LIVE=1` 的真实用例：遮挡拒绝（拒绝时按钮 onclick 一次都不触发、去掉遮罩后才触发、`force` 复核）与 `select_option` / `hover` / `scroll` / `drag` / 前进后退 / 刷新 / 双会话分页 / `withSnapshot`）；`test/computer.test.js` 8 → 16 条（受保护应用匹配、黑帧判定与重拍 / 不重拍、`move` / `drag` / `window` 参数与回报、拒绝透传，以及 worker 脚本的 `-DenyApps` / `Get-ProcessName` / `Test-DeniedTarget` / `Measure-Bitmap` / `Get-NodeRect` 静态断言）。真实 headless 与本机 worker 都跑过一轮（`CT_WEB_LIVE=1` 17 条全绿、无残留浏览器进程；真实 UIA 的 `probe` / `list_windows` / `snapshot` / `screenshot` / `window restore`）。
- 文档：`docs/WEB-COMPUTER.md` 的「工具」「Web 测试」「电脑控制」「社区坑点」「同类工具」「验证与限制」「安全与隐私」全部按 3.2.0 重写；README 与英文版（版本徽章、锁版本示例、3.2.0 条目、实时操作面六条、十个工具表）、[docs/DETAIL.md](DETAIL.md) / [docs/DETAIL.zh.md](DETAIL.zh.md) 的两行工具表、AGENTS.md 范围 / 事实来源 / 第 25–26 条 / 验证要求 / 变更记录同步；`package.json` 3.2.0。**面板与浮层仍未在装好的 DSH 窗口里复验；本版本没有新增设置项。**

## 3.1.0 — 2026-11-29

- **新增「备份」分页与本机快照**（用户：「插件添加工作区会话本地备份功能」；背景是上一轮 DSH home 被外部清理、会话 `322b013b` 的 `session.v4.jsonl.zstd` 无法恢复）：`src/backup.js` 把 DSH 仅存一份的数据复制到 **`<DSH home>` 之外**——`storages/workspace.json`、`sessions/**/session.v4.jsonl[.zstd]`（跳过符号链接）、`storages/session_projcache/sessions/*.json`，以及存在时的全局 `AGENTS.md` 与 `compression-tiers/settings.json`；**不备份** `.credentials.yaml`、`profiles/`、Chrome / 浏览器数据与工作区文件。默认根 `%USERPROFILE%\Documents\dsh-harness-backups`，目录必须是 home 之外的绝对路径（面板保存返回 400，`store.js` 读取时回落空 = 默认）。
- **快照格式**：`<root>/backup-YYYYMMDD-HHmmss/`，先写 `.staging-*`、完成后整目录 rename；`manifest.json` 记录 `kind` / `format` / `createdAt` / 来源 home / `pluginVersion` / `counts` / 每个文件的 `path` / `bytes` / `mtime` / `sha256` / `live` / `errors`。运行中的会话复制前后比较大小与 mtime，最多重试三次，仍在变则标 `live: true` 而不让整轮失败。轮转保留最近 N 份（默认 7，1–30），只删「名字匹配 + manifest 合法」的目录，备份根里的其它文件不碰；单轮失败也会写出一份带 `errors` 的快照。
- **调度与接口**：`settings.json` 新增 `backup: { enabled, path, intervalHours, keep, lastRunAt, lastReport }`，默认启用、24 小时、7 份；`enabled` 只在显式 `false` 时关闭，`intervalHours` 钳到 1–168，`keep` 钳到 1–30，`lastReport` 有界（10 条错误 / 50 条清理 / ≤8000 字节）。宿主每 5 分钟检查到期、激活后 10 秒起跑，手动与定时共用一把锁。新增 `GET/POST /compression-tiers/api/backup`：GET 返回状态与快照列表，POST 接受 `save` / `run`（202，重复 409）/ `open`（Windows `explorer.exe`）。
- **面板**：第 7 个分页「备份」（`navBackup`），页内一张卡片——启用状态、当前目录（空 = 默认）、间隔 / 保留 / 上次 / 下次、上次结果、快照列表（复用 `.ct-list` + `.ct-item`，`data-snapshot`），三个输入与四个常显按钮（启用·停用 / 保存设置 / 立即备份 / 打开备份目录）；没有教学段，空状态写「还没有快照」，目录输入为空时用 `placeholder` 显示默认目录。运行中每 1.5 秒静默刷新。
- **测试 328 → 343 条**：新增 `test/backup.test.js` 12 条（路径校验、计划钳位、到期 / 下次、源清单与可选缺失、符号链接跳过、快照内容与 manifest / `sha256` / 同秒后缀、`live` 重试、保留 N 份与外来目录 / 非法 manifest、缺失 home 与指向 home 内、状态 payload、报告上限）；`test/store.test.js` 新增 1 条（默认值、绝对路径、home 内与相对路径回落、旧配置补默认）；`test/client.test.js` 新增 1 条备份页（按钮常显 / 禁用与 `title`、状态行、快照行、三个输入、加载态），导航断言从 6 项改为 7 项，字典键同步；`test/vendor.test.js` 的版本断言随 3.1.0 更新。
- 文档：新增 [docs/BACKUP.md](BACKUP.md)（内容、默认路径、快照结构、恢复步骤、安全与限制、接口）；[docs/UI.md](UI.md) 新增「本地备份页」；README / 英文版 / 详情页中英 / AGENTS.md / locale 描述同步；`package.json` 3.1.0（description 与 keywords 加备份）。**「备份」页尚未在装好的 DSH 窗口里复验渲染；调度器只有单测，未在真实宿主上跑过一轮定时备份。**

## 3.0.0 — 2026-11-29

- **新增 `web_test`（无头 Web 测试）与 `computer_use`（Windows 电脑控制）**（用户：「插件添加 AI agents『WEB 测试』工具不抢鼠标，以及 AI 控制电脑工具。提供人类接管手段、先上网调研」）。调研结论：Web 可以靠无头 Chromium + CDP 做到真不移动系统光标；Windows 桌面没有第二个光标，UIA 能后台操作控件，但 Chromium 内部 / Canvas / 游戏仍只能借用真实输入。于是按「Web 默认不抢鼠标、桌面允许前台输入、两条面共用人类接管」落地。
- `src/cdp.js` + `src/web-test.js`：Node 24 全局 `WebSocket` 的最小 CDP 客户端；`web_test` 动作 `status/open/snapshot/click/fill/type/press/read/screenshot/wait/eval/console/network/stop/close`；默认 `--headless=new`、一次性临时 profile、`--remote-debugging-port=0`；URL 只放 http(s) / about:blank / data:text/html；`snapshot` 读 `Accessibility.getFullAXTree` 返回带 `ref` 的无障碍树，`click/fill/type/read` 可用 ref（`DOM.resolveNode`）替代 CSS 选择器；启动握手容忍 `DevToolsActivePort` 半写与监听未就绪，截图前临时压白底避免未绘制区域变黑，spawn 失败转成可读错误；截图走 `Page.captureScreenshot` + `attachments.saveImage`；本机 POC 与真实 smoke 均确认点击命中、光标坐标不变、前台窗口不变。
- `src/computer.js` + `src/native/windows-uia.ps1` + `src/native/windows-hotkey.ps1`：持久 Windows PowerShell 5.1 / UIA worker（JSON 行协议）、`list_windows` / `snapshot` / `invoke` / `setValue` / `type` / `key` / `scroll` / `screenshot` / `wait`；元素 id 名称/类型/中心漂移 fail closed；`PrintWindow(PW_RENDERFULLCONTENT)` 截图；`DenyPid` 拒绝 DSH 自己的窗口；全局停止键默认 `Esc`，与面板共用同一个 stop 文件。
- `src/control.js`：单租约、stop/resume、stop 文件、审计 `audit.jsonl`；`web_test` / `computer_use` 每个动作前 `assert`；stop 后本轮不得重试，resume 只允许面板。
- 面板新增第六个「电脑」分页（状态、五个常显按钮、停止键/租约设置、审计尾）与右下角 `.ct-control-layer` 接管浮层（active 停止 / stopped 恢复）；字典中英同步。
- 测试 **328 条（326 passed / 2 skipped live）**：新增 `test/control.test.js` 6 条、`test/web-test.test.js` 10 条（含 `snapshotLines` 的 ref / ignored / 截断断言，以及 `CT_WEB_LIVE=1` 的真实 headless 与 ref 用例）、`test/computer.test.js` 8 条与 `test/client.test.js` 2 条控制页/浮层断言；分页断言从 5 项改为 6 项；本机额外验证了 UIA 只读、离屏 WinForms 测试窗口的 Invoke/SetValue、真实 UIA 截图与 headless CDP 点击。
- 文档：新增 [docs/WEB-COMPUTER.md](WEB-COMPUTER.md)，其中「社区坑点与同类实现」记录了 Chrome 136+ 远程调试开关、端口文件时序、`fromSurface` 黑块、DPI/UIPI、Electron 无障碍树等核对过的问题，并与本机 Trae CN（native messaging host + Playwright-MCP 风格 snapshot/ref）和 Grok Bot（app 级 computer-use sidecar + 敏感应用拒绝清单）做了对照；[docs/UI.md](UI.md) 新增「电脑控制页与接管浮层」；AGENTS.md 范围 / 事实来源 / 第 25–27 条 / 验证要求 / 文档索引 / 变更记录；README 与英文版、详情页、locale、`package.json` 3.0.0。**面板与浮层尚未在装好的 DSH 窗口里复验，视觉按「渲染未验证」记录。**

## 2.10.2 — 2026-11-28

- **修 `memory_reconcile` 工具必然失败**（用户：「最新的插件安装了，测试一下」——装好 2.10.1 后第一次真调用就报 `memory_reconcile failed: reconcileText is not defined`）：`index.js` 的成功路径调 `reconcileText(report)`，但 2.9.0 引入这个工具时 import 列表漏了 `reconcileText`，于是**只要对账成功就抛 ReferenceError**，该工具从 2.9.0 起一直不可用；`src/memory.js` 里的函数本身没问题（单测直接 import 它，所以 287 条用例全绿也照不出来）。修法是补 import，并新增 `test/wiring.test.js`：扫 `src/*.js` 的导出名，凡是 `index.js` 里以 `name(` 形式调用的，必须出现在它的 `import` 或本地声明里——这类「接线漏一手」不是类型错误，只有真正跑到才会炸。
- **同一轮在真实安装副本上验证了 2.10.1 的取消语义**（独立 node 进程，临时目录，不碰用户记忆）：`defaultYield.hostTickRanBeforeFinish = true`（先排的 `setImmediate` 在整批结束前跑掉，说明批量真的让出了事件循环）、3 个工作区 `ok 3 / failed 0 / merged 1 / expired 1`、`options.pause` 里置取消得到 `pauses 1 / stopped true / roots 1 / 第一个工作区 ok true`、`dreamStatus()` 的 `cancelRequested` 运行时为真、空闲为假。
- 测试 **300 → 301**（新增 `test/wiring.test.js` 1 条；它第一次跑正好只报一个违规：`reconcileText`）。
- 文档：AGENTS.md 验证要求新增这条接线检查、变更记录（2.10.1 条目移入 [docs/HISTORY.md](HISTORY.md)）；README、英文版、详情页版本号同步；`package.json` 与 `PLUGIN_VERSION` 2.10.2。**面板渲染仍未在装好的窗口里复验**（本机 Web 帧源未启用，`browser_capabilities` 返回 `ADAPTER_DISABLED`）。

## 2.10.1 — 2026-11-28

- **修掉「取消剩余」按不动的问题**（用户问「『取消剩余』干什么的？」）：2.10.0 把整批整理写成一段**同步循环**（`dreamProjects()` 一个 `for` 跑完所有工作区），跑起来就把宿主事件循环占住——取消请求要等整批结束才读得到，那时已经没有「剩余」可停，按钮实际上按不出任何效果，面板的 `running` 轮询同样拿不到中间状态。现在 `dreamProjects()` 是 `async`，**每整理完一个工作区就让出一次事件循环**（`yieldToHost()` = `setImmediate`），`shouldStop` 仍然只在两个项目之间检查，正在整理的那个照旧做完；只在「后面还有项目」时暂停，最后一个是直接出报告。`options.pause` 可替换那次让出，用例用它把取消塞进间隙。
- **接口与面板状态**：`POST { action: 'cancel' }` 在没有批次在跑时回 200 + `applied: false`（不再回 409 —— 按钮本来就是置灰的，抢跑不该弹英文错误）；`run` 的 202 现在带真实 `running: true`；`dreamStatus()` 多一个 `cancelRequested`（只在 `running` 时才可能为 true）。面板新增 `dreamCancelSent` 状态：点过取消后按钮置灰、`title` 写「已请求取消，当前工作区做完就停」，本轮结束后自动复位；接口回 `applied: false` 时不写这句话，只清掉状态行。字典新增 `memoryDreamCancelSent`（中英各一条）。
- 测试 **297 → 300**：`test/memory-dream.test.js` 改成 `async` 用例并新增 2 条（取消落在项目之间的间隙里：只暂停一次、只处理第一个工作区、被碰到的那轮不中断、`stopped` 为真；默认让出真的把事件循环交回去——排在前面的 `setImmediate` 会在整批结束前跑掉），`dreamStatus` 补 `cancelRequested` 断言（没有 `running` 时永远 false）；`test/client.test.js` 新增 1 条（`cancelRequested` 或本地已点都让按钮置灰且 `title` 一致，空闲时只是 `disabled` 而没有 `title`），`HOOK_ORDER` / `BASE_PAGE` / 字典键同步。
- 文档同步：AGENTS.md 第 24 条与验证要求、变更记录（2.10.0 条目移入 [docs/HISTORY.md](HISTORY.md)，归档范围改为 1.0 – 2.10.0）；README、[docs/README.en.md](README.en.md) 补中文计划区段落与取消语义；[docs/UI.md](UI.md) 新增「记忆页的计划区」一条（占位、四个常显按钮、取消后置灰）；顺手修掉 README 2.10.0 条目里上一次 PowerShell 反引号事故留下的 `memory_dream 增加 ll: true`（应为 `all: true`）与断行的 `npm test`。**面板渲染与真实夜间调度仍未在宿主里复验**。

## 2.10.0 — 2026-11-28

- **夜间做梦：可调度的批量整理 + 漂移对账报告**（用户：「接着 ②」）：新增 `src/memory-dream.js`——`normalizeDreamSettings()`（默认停用、间隔钳到 1–168 小时）、`dreamDue()` / `nextDreamAt()`、`dreamProjects()`（对所有已注册工作区逐个 `dream(apply) + reconcile`，单个目录缺失或坏库只记一条错误；`shouldStop` 在项目之间生效——但 2.10.0 的整批是同步循环，取消请求要等整批跑完才读得到，见 2.10.1）、`dreamReportText()` 与 `compactReport()`（≤50 个工作区、≤8KB，报告写回 `settings.json` 的 `memory.dream.lastReport`）。`src/store.js` 新增 `memory.dream` 默认值与归一化，旧配置无该块时按默认值补齐。宿主半区新增调度：每 5 分钟检查是否到期，激活后 10 秒起跑，`setImmediate` 执行避免阻塞激活；新增 `GET/POST /compression-tiers/api/memory/dream`（`save` / `run` / `cancel`，运行中重复 run 返回 409）。`memory_dream` 工具增加 `all: true` 批量模式并返回批量报告。面板「记忆」卡片底部新增计划区：启用/停用、间隔输入、上次/下次、保存计划 / 立即做梦 / 取消剩余四个常显按钮；运行中每 1.5 秒轮询状态，轮询不回写间隔草稿。
- 测试 **287 → 297**：新增 `test/memory-dream.test.js` 6 条（默认与钳位、到期/下次、批量含坏项目、`shouldStop`、报告截断、状态 payload），`test/store.test.js` 1 条（记忆计划默认与旧配置补齐），`test/client.test.js` 3 条（四个按钮、运行中禁用保存/运行、无工作区禁止运行）与 `HOOK_ORDER` / 字典键同步。
- 文档同步：AGENTS.md 事实来源与第 24 条、验证要求、文档索引；README 与英文版新增夜间做梦段、工具表、目录树与版本；[docs/UI.md](UI.md) 记忆页计划区；详情页；locale；`package.json` 2.10.0。**渲染未在装好 2.10.0 的窗口里复验；调度器只有单测，未在真实宿主上跑过一轮夜间任务**。
## 2.9.0 — 2026-11-28

- **新增「记忆」分页与四个记忆工具**（用户：「产出一版 v1.1，做成加入插件『记忆』功能」）：按 v1.1 的 7 处修正落地——索引硬上限、三道写入闸、外部来源隔离、单写者/tombstone、承诺台账、面板只读状态、确定性检索。`src/memory.js`：`entries.jsonl` / `quarantine.jsonl` 只追加，`tombstone` 记录取代 / 过期 / 完成；`rebuildIndex()` 生成带 `INDEX_MARKER` 的 `MEMORY.md`（`MAX_INDEX_LINES` 200 / `MAX_INDEX_BYTES` 25,000，超限报 `over`，手写文件先改名 `.foreign-<ts>` 保留）；`writeMemory()` 闸门为完全重复、Jaccard ≥ `NEAR_DUPLICATE` 0.8 的近似重复、`rule`/`decision` 否定矛盾，`source: 'external'` 只进隔离区；`settlePromise()` 只能结算一次；`atomicWrite()` 对 Windows `EPERM` 重试退避后回退原地写。工具四个：`memory_write` / `memory_search` / `memory_reconcile` / `memory_dream`；路由 `GET/POST /compression-tiers/api/memory`；面板第 2 个分页「记忆」（工作区选择器 + 条目/承诺/索引预算/漂移/隔离区状态行 + 最近记忆列表 + 常显「重新检测 / 重建索引 / 做梦整理」）。`SECTIONS` 回到 5 项，字典 +26 键，`__test` 无新增。
- 测试 **270 → 287**：新增 `test/memory.test.js` 14 条（空库、写入 + 索引、完全重复、近似重复与 `force`/`supersedes`、矛盾与取代链、外部隔离、输入校验、CJK 检索、承诺逾期与 settle、证据漂移与过期、做梦 dry/apply、手写索引改名、索引超限、面板 payload）与 `test/client.test.js` 3 条（记忆页三按钮、空工作区、超限与外部写入），改写 5 处分页断言与 `HOOK_ORDER`。
- 文档同步：AGENTS.md 第 22 / 24 条、事实来源、验证要求、文档索引；README / README.en 新增「记忆」节并改分页与工具计数；[docs/UI.md](UI.md) 分页表与检查清单；`docs/DETAIL.md` / `DETAIL.zh.md`；locale 中英描述；`package.json` 2.9.0（新增 `agent-memory` / `memory` 关键词）。**渲染未在装好 2.9.0 的窗口里复验；工具与路由只有单测，未在真实会话里调用过**。
## 2.8.2 — 2026-11-27

- **输入卡光学层整体取消**（用户：「棱镜流光取消掉吧」）：2.8.0 的四种光效与 2.8.1 剩下的银白流光边一起删掉——`client.js` 删除 `ComposerOptics` / `mountComposerOptics` / `opticsPlan()` / `rimPoint()` / `findComposerCard()` / `composerRadius()` / `RIM_REACH`、`RepoBinding` 里的两处挂载、`__test.optics` 导出与全部 `.ct-optics-*` 样式。宿主输入卡回到完全原样（这条边界本来就在：`composerStack` 是 fixed 的包含块，光效只能是只读叠层，现在叠层也没有了）。`test/client.test.js` 的九条光效用例与 `opticsNodes` 一类 helper 一并删除。
- **设置里的「外观」页取消**（用户：「设置『外观』页取消」）：`SECTIONS` 从 5 项收成 4 项（档位 / 规则 / 模型和组件 / GitHub），删除色板 `PALETTES`、动效 `MOTIONS`、`normalizeAppearance()`、`LEGACY_PALETTES`、`DEFAULT_APPEARANCE`、`applyAppearance()` / `appearancePanel()` / `loadAppearance()`、`appearanceBusy` / `appearanceMessage`、中英字典里的 `navAppearance` / `appearanceTitle` / `palette*` / `motion*` / `art*` / `appearanceApplied` / `appearanceFailed` 与 `.ct-swatch*` / `.ct-segment*` 样式。换成 `client.js` 里一个常量 `APPEARANCE = { palette: 'auto', motion: 'full', art: true }`：面板、dock 行与试管都从这里取，启动时不再读设置（少一次 `/api/settings` 往返），`applyOptics()` 只负责写 `data-ct-palette='auto'` / `data-ct-art='on'` / `data-ct-motion='full'` 并 `watchGlow()`。
- **配色只跟随 DSH 的深色 / 亮色**（用户：「『跟随宿主」外观取消，『深空黑耀』对应 DSH 深色主题、『白昼冷晶』对应 DSH 浅色主题，跟随 DSH『深色』『亮色』设置就好了」）：`SKIN_PALETTES` 只剩 `{ auto: { family: 'cool' } }`，`SKIN_TINTS` 删除，`skinSpec('auto')` 直接把 `SKIN_FAMILIES.cool` 的 light / dark 成对交给 `theme.overrideTokens`；样式表里 `.ct-skin[data-palette='auto']` 的默认段是浅色，`body[data-ds-dark-theme] .ct-skin[data-palette='auto']` 段是深色——DSH 自己的外观开关就是唯一开关，插件不再调 `theme.setTheme()` 改用户偏好。启动路径变成 `setSkinPalette(); applyOptics()`。
- **「白昼冷晶」按上游 Obsidian Prism 浅色主题重做**（用户：「『白昼冷晶』好像不是 obsidian-prism 中的白色」）：旧值是自拟的冷灰（`#f6f8fb` 一类），上游 `style.css` 的浅色主题是更亮的一档——画布 `#F4F7FB`、卡片 `#FFF`、次层 `#E9EFF8`、弱底 `#EEF3FA`、侧栏 `#E8EEF6`、正文 `#0F172A`、次级正文 `#334155`、弱化正文 `#4B5B73`、accent / primary `#2563EB`、链接 `#1D4ED8`、边框 `rgba(15,23,42,.11)`、卡边框 `.15`、阴影 `0 10px 28px -6px rgba(30,58,138,.1)`，警示色 `#DC2626` / `#D97706` / `#059669`。`SKIN_FAMILIES.cool.light` 逐项换成这套值，深色「深空黑曜」保持 `#0A0A0C` / `#6F9BFF` 不变。
- **设置接口不再收 `appearance`**：`src/store.js` 删除 `APPEARANCE_PALETTES` / `LEGACY_PALETTES` / `APPEARANCE_MOTIONS` / `defaultAppearance()` / `normalizeAppearance()`，`defaultSettings()` 不再写这个字段，`normalizeSettings()` 直接 `delete next.appearance`——旧 `settings.json` 里的 `appearance`（含 2.0.0 的 `warm` / `alabaster`）读时丢弃、不回写。`index.js` 的 `POST /compression-tiers/api/settings` 只接受 `level` / `routeLines`，没有可改字段时报 `nothing to update: pass level and/or routeLines`。
- 测试 **283 → 270**：删掉 9 条光效用例；外观页那条改写成「外观页已删除」（导航只有 4 项、没有 `.ct-swatch*` / `.ct-segment*`）；皮肤用例改写为单一 auto 皮肤（浅色 `#f4f7fb` / `#ffffff` / `#2563eb`，深色 `#0a0a0c`）；`test/store.test.js` 的 appearance 用例换成「schema 里没有、旧配置读时丢弃、写回不含它」。第 22 / 23 条、事实来源、验证要求、[UI.md](UI.md)、README 与英文版同步；版本 2.8.2。**渲染未在装好 2.8.2 的窗口里复验（本地装的是 2.8.1）**。

## 2.8.1 — 2026-11-27

- **只留银白流光边，另外三种光效删除**（用户：「棱镜流光边改为银白色。停止按钮彩虹环、升空彩虹环、焦散扫光，这3个效果取消。」）：输入卡光学层从四种收成一种。`client.js` 删掉 `STOP_RING_PAD` / `LIFTOFF_MS` / `SWEEP_MS` / `SWEEP_FLOOR_MS` 四个常量、`stopRingBox()` / `liftoffOrigin()` / `sweepDue()` / `isStopControl()` / `stopControlOf()` 五个纯函数、停止环 / 升空环 / 扫光的全部样式与 `ct-prism-orbit` / `ct-prism-liftoff` / `ct-prism-sweep` / `ct-prism-sweep-tint` 四个 keyframes、卡片 click 捕获与 turn 计时（`opticsTurnStart`）、`prefersReducedMotion()` 这套开关判断。`opticsPlan()` 只剩 `rim` 一项（`art === false` 或 `motion === 'off'` 时不渲染；`subtle` 与 `full` 相同），`mountComposerOptics()` 只描卡片矩形并写 `--ct-rim-x` / `--ct-rim-y` / `--ct-rim-strength` 与 `data-on`。流光边颜色由棱镜四色 `--ct-prism-*` 换成三段银白 `--ct-rim-hi / mid / lo`（浅色 `#ffffff / #dfe4ea / #8f98a5`，深色 `#ffffff / #e6eaef / #b3bcc7`）。减少动态效果不再隐藏效果，只去掉 220ms 的淡入淡出。`__test.optics` 只导出 `plan` / `rimPoint` / `findCard` / `mount` / `setDocument` / `reach`；`test/client.test.js` 十条用例改写为九条（283 → **282**），并断言样式表里不得再出现 `ct-optics-stop` / `-liftoff` / `-sweep` / `ct-prism` 与 `@keyframes ct-prism*`。第 23 条、事实来源、验证要求、[UI.md](UI.md)、README 与英文版同步；版本 2.8.1。**渲染未在装好 2.8.1 的窗口里复验（本地装的是 2.8.0）**。

## 2.8.0 — 2026-11-27

- **输入框光学层：上游输入卡的四种光效加入插件**（用户：「停止按钮彩虹环、升空彩虹环、焦散扫光。这4个效果加入插件」，按用户列出的四项实现：棱镜流光边 / 停止按钮彩虹环 / 升空彩虹环 / 焦散扫光，不做换模型的阵营弧光）：`client.js` 新增 `opticsPlan()` 开关表与 `rimPoint` / `stopRingBox` / `liftoffOrigin` / `sweepDue` 四个纯函数，`ComposerOptics` 把一个 `pointer-events: none` 的 `.ct-optics-layer` portal 到 `<body>`，只读宿主 `[data-composer-card]` 的矩形与按钮：① 1px 棱镜流光边（`radial-gradient` 以指针为圆心、两层 mask 只留 1px 描边，指针进入卡片 280px 内点亮、强度随距离递减）；② 停止按钮彩虹环（认 `button > svg > rect` 的方形停止字形，不认本地化 `aria-label`；5 段 conic + `steps(38)` 1.9s，只在 `session.running` 时挂上）；③ 发送升空环（点主按钮时从按钮中心扩散 520ms）；④ 焦散扫光（一轮 ≥6s 的 turn 结束后，1px 光带从右往左掠过卡片上边并整卡淡染 880ms）。宿主输入卡**不改任何样式或子节点**：层是只读叠层，几何用 `getBoundingClientRect` + `ResizeObserver` + 捕获 `scroll` + `resize` 重算，卡片被 React 换掉时重取重绑，指针合并进一个 rAF。开关沿用现有的 `appearance.art` / `appearance.motion`：`full` 全开、`subtle` 只留流光边与彩虹环、`off` 与「光学外观」关闭时整层不渲染，`prefers-reduced-motion` 下停转并隐藏两个瞬时效果。棱镜四色是这层的常量（浅色 / 深色各一套），换三套配色不改彩虹。`test/client.test.js` 新增 10 条（273 → **283**），覆盖开关表、几何纯函数、停止按钮识别、按会话找卡片、mount 的矩形写入与卸载清理、宿主换卡片后重绑、组件树与样式约定。第 23 条、事实来源、验证要求、[UI.md](UI.md)、README 同步；2.7.6 / 2.7.7 移入 [HISTORY.md](HISTORY.md)（归档范围改为 1.0 – 2.7.7）；版本 2.8.0。**渲染未在装好 2.8.0 的窗口里复验（当前装的是 2.7.7，插件在 npm 上）**。

## 2.7.7 — 2026-11-27

- **文档中英双语**（用户：「更新github说明、中英双语」）：`README.md` 保持中文，顶部加 `简体中文 | English` 切换；新增英文版 [README.en.md](README.en.md)，章节顺序、目录、徽章、表格与中文版一一对应，链接改成从 `docs/` 出发的相对路径。两份 README 的版本引用与徽章一起更新到 2.7.7，测试徽章从 268 修正为 **273**（2.7.6 起就是 273，之前一直是旧数字）。
- **截图全部重拍，只留三张**（用户：「图片换无多余插件截图」，随后「简单2/3张图片展示就可以了」）：旧图是 1.10 时代的产物——`hero.png` 里还挂着 2.5.0 已删除的像素伙伴、旧的侧栏与旧试管样式，`palettes.png` 与 `panel.png` 还画着已经下线的暖炭玄岩 / 暖白画册两套配色和「像素伙伴」开关。现在 `docs/screenshots/` 只有三张：`hero.png`（对话里的试管浮窗 + 输入框上方那一行）、`panel.png`（「模型和组件」页）、`heat.png`（空白会话的用量看板）；`palettes.png` / `skins.png` / `art.png` / `background.png` / `vial.png` / `effort.png` 全部删除。
- **截图由离线渲染舞台重做**（`scripts/stage/render.mjs` + `scripts/stage/shoot.mjs` + `scripts/stage/install.mjs`；`files` 里的 `scripts` 是整个目录，所以它们随包发布，但运行时不加载）：从 `client.js` 原样抽出 `CSS` 模板串，在 `node:vm` 里用一套队列驱动的 hooks 跑真实的 `apply()` 与组件树，把面板五页、dock 行、空白会话卡片与试管浮窗序列化成 HTML，再套 DSH 主题 token 用无头 Chrome 截图（2x DPR）。试管里的液体由真实的 `vendor/obsidian-prism/vial-core.js` 在页面里绘制；推理滑块用 `__test.effort.createSlider` 在页面里现搭。旧的 `temp/preview-build.mjs` 上手写 HTML，因此才会出现「样式表里有、页面里没有」的组件（例如早已删除的 `.ct-component`）。
- **DSH 端插件说明改成「目录 + 正文」**（用户：「DSH端插件说明更新，目录+内容的形式」）：[DETAIL.zh.md](DETAIL.zh.md) 与 [DETAIL.md](DETAIL.md) 从「只有一行图片」变成真正的说明页——目录、它是什么、三个界面（三张新图）、五个分页、四个工具、安装、边界与许可。`test/manifest.test.js` 的断言随之改写：不再要求「恰好一行图片」，改为要求目录块、至少五个分节、目录里的锚点、图片都真实存在，以及正文行数。
- 只动文档、截图与 `PLUGIN_VERSION`；`package.json` 的 `files` 本来就含 `docs`，所以三张新图随包发布，六张旧图从包里消失（包体积略降）。测试仍 **273**（`test/manifest.test.js` 的详情页断言重写，条数不变）。[docs/README.en.md](README.en.md) 新增到文档索引；2.7.4 移入 [docs/HISTORY.md](HISTORY.md)（归档范围改为 1.0 – 2.7.4）；版本 2.7.7。**渲染未在装好 2.7.7 的窗口里复验**。

## 2.7.6 — 2026-11-27

- **空白只看宿主的 `session.blank`，不再用「没有读数」推断**（用户：「切换不同的会话时为什么会看到热力图」）：2.7.0–2.7.5 的条件是 `meter == null`（拿不到 `contextPressure` 就认为空白）。可投影是异步的：切到别的会话时这一行先拿不到新会话的读数，冷会话（重启后没继续聊过的）甚至根本不发，于是模块缓存的用量卡片被画了出来，`data-ct-blank` 一起生效，宿主那一段也跟着被推下去。headless 实测切到 6 天前的会话时有 **17 帧 / 约 250ms** 的卡片 + 位移。
- 现在 `RepoBinding` 读宿主已经给到的 `props.session.blank`（宿主画自己欢迎语用的同一个标志）：`blank === true` 且 `awaitingFirstTurn !== true` 才画卡片；`blank === false` 时哪怕一个读数都没有也只画 dock 行，绝不进空白分支；旧宿主没有这个字段时才回落到读数判断。
- 测试 270 → **273**：新增三条用例（有历史但没读数 → 只有 dock 行；等首轮回复 → 不画；`blank` 为真 → 直接挂卡片），`renderVial` 支持传入 `session`。第 14 条、验证要求、[docs/UI.md](UI.md)、README（§5、升级说明）、AGENTS 变更记录同步；2.7.3 移入 [docs/HISTORY.md](HISTORY.md)（归档范围改为 1.0 – 2.7.3）；版本 2.7.6。**渲染未在装好 2.7.6 的窗口里复验**。

## 2.7.5 — 2026-11-27

- **热力图不跟着宿主那一块下移**（用户：「红圈没有圈热力图，你移下来干什么？」）：2.7.4 把宿主座位推下去之后，卡片是按移位后的座位贴边的，等于连带把热力图也挪到了下面——而红圈圈的只有宿主的欢迎语 + 输入卡。现在 `placeHeatLayer()` **测量前先把 `--ct-seat-shift` 清零**，量到的永远是宿主自己的座位；移位量只写回变量，卡片一律按这个**原始座位**算位置：红圈那块往下走，热力图留在原地。顺带修掉一个真实 bug——旧实现第二次调用读到的是移位后的矩形，`shift` 会算成 0，窗口一 resize 整块就弹回原位。
- **变更记录搬进 `docs/`**（用户：「除了 AGENTS.md，其余文档收到 docs」）：`CHANGELOG.md` → [docs/CHANGELOG.md](CHANGELOG.md)，文件里指向 `docs/*` 的链接改成同级、指向 `AGENTS.md` 的改成 `../AGENTS.md`；`package.json` 的 `files` 去掉根级 `CHANGELOG.md`（`docs` 整个目录本来就在 `files` 里，包里仍然带着它）。README 留在根（GitHub 首页与 npm 包页要用），LICENSE / NOTICE / THIRD_PARTY_NOTICES.md 也留在根（许可与署名识别）。
- 测试仍 **270**。第 14 条、验证要求、[docs/UI.md](UI.md)、README（§5 与升级说明）、AGENTS 变更记录同步；2.7.1 / 2.7.2 的变更记录移入 [docs/HISTORY.md](HISTORY.md)（归档范围改为 1.0 – 2.7.2）；版本 2.7.5。**空白会话的最终渲染只在 headless 注入里验证，未在装好 2.7.5 的窗口里复验**。

## 2.7.4 — 2026-11-27

- **空白会话把宿主那一段（欢迎语 + 快捷按钮 + 输入卡）整块下移**（用户先发截图画圈、再纠正「啥啊，红圈地方往下移，我说卡片了吗？」——红框圈的是宿主的空会话块，2.7.3 只挪了我们自己的卡片，所以屏幕上几乎没动）：先量出根因——空会话里宿主的 `.composerStack` 由宿主自己在聊天区居中，1584×905 窗口实测 seat `y 265 → 680`、下方空着 225px 死区，插件行在不在都不改变它；`docs` 里那条「只读宿主几何、不写宿主节点」的约束因此只能由用户明确要求来打破。
- 实现：`placeHeatLayer()` 先算 `shift = max(0, chatBottom − HEAT_SEAT_GAP(24) − seatBottom)`（该窗口 201px）写进根节点的 `--ct-seat-shift`，样式表只加一条 `body[data-ct-blank='on'] [data-conversation-region='composer'] { transform: translateY(var(--ct-seat-shift, 0px)) }`；`data-ct-blank` 由 `HeatOverlay` 挂载时写入、卸载时连变量一起删除，有 `contextPressure` 读数时整条规则不成立。写完变量必须**重新取一次 seat 矩形**再算卡片位置（transform 会反映进 `getBoundingClientRect`），顺序颠倒卡片会停在旧位置。
- 产物：seat 从 `265 → 680` 变成 `466 → 881`，看板随之落在新的输入区上沿之上，宿主 hero 与输入卡之间仍是原样的间距。这是一次**明确由用户要求的宿主布局覆写**（与 2.5.0 的 `display: none` 同类）：只走 `body[data-ct-blank='on']` + 一个 CSS 变量，空白会话结束即撤销。
- 测试仍 **270**（`test/client.test.js` 补一条样式规则断言，确认那条 `translateY` 只挂在 `body[data-ct-blank='on']` 下）。
- 第 14 条、验证要求、[docs/UI.md](UI.md)（「本机用量热力图」新增第 3 条、禁止项、类名表、检查清单同步）、README（亮点、§4、§5、升级说明）、AGENTS 变更记录同步；2.6.5 / 2.6.6 / 2.7.0 的变更记录移入 [docs/HISTORY.md](HISTORY.md)（归档范围改为 1.0 – 2.7.0，AGENTS.md 回到 65,536 字节预算以内）；版本 2.7.4。**空白会话的最终渲染只在 headless 注入里验证，未在装好 2.7.4 的窗口里复验**。

## 2.7.3 — 2026-11-27

- **看板贴到输入区上沿**（用户发截图、从对话栏画了一条往下的箭头：「移下来不行吗？」）：2.7.2 把卡片垂直居中在「聊天区顶 → 输入区顶」之间，空聊天区里它浮在半空、离下面的对话栏还差一截。现在改成底部对齐——卡片底边落在输入区上沿再减 `HEAT_BOTTOM_GAP`（16px），顶到聊天区顶时保底 12px；窗口矮时先缩宽度再贴边。`placeHeatLayer()` 的公式从 `(room - height) / 2` 换成 `room - height - 16`，其余不动。测试仍 **270**。
- 顺带核实：宿主的空会话 hero（问候语 + 快捷按钮）与输入卡由宿主自己在聊天区里居中，插件行有没有都不改变它们的位置——所以「对话栏在底下」这一条属于宿主布局，插件只挪自己的浮层卡，不碰宿主 DOM（第 14 条）。
- 第 14 条、验证要求、[docs/UI.md](UI.md)、README、CHANGELOG 同步；版本 2.7.3。

## 2.7.2 — 2026-11-27

- **看板搬进聊天区、补齐上游双栏底盘**（用户连着三条：「他的热力图是不是在中间、对话栏是不是在底下？」「为什么热力图抄一半另一半不抄？」「左边红圈放原版DSH位置。」）：①位置。上游把「活跃轨迹」画在对话区里、输入框钉在窗口底部；2.7.1 却把卡片塞进输入框上方那一行，等于把宿主的空会话 hero（问候语 + 快捷按钮）往上顶了一行。现在空白会话里 **`conversation.input.dock` 这一行整行不渲染**（`RepoBinding` 直接返回浮层），卡片经 `ReactDOM.createPortal` 挂到 `document.body` 的 `.ct-heat-layer`（`position: fixed`、`pointer-events: none`、`container-type: inline-size`、`z-index: 20`），按 `[data-conversation-region='chat']` 与 `[data-conversation-region='composer']` 的实测矩形水平居中、在输入区上方垂直居中；窗口不够高就 900 → 360px 逐级缩小，绝不盖住宿主 hero。`HeatOverlay` 监听 `resize` + `ResizeObserver`（层 / chat / composer）重算，只读几何、不写宿主节点。宿主的 hero 回到原版位置，输入卡仍在最底部。
- ②另一半。补上上游的右栏：`.ct-heat-chassis` 是 `62fr 38fr` 双栏 + 1px 分隔线（窄于 660px 堆叠），右栏「模型用量」把每个会话按 `modelSelection.val.lastUsed` 归到模型桶（`readSessionUsage` 新增 `sessionModel()`；窗口内过滤、`tokens > 0` 才上榜、份额按窗口总量算），每行一条 5px 轨道 + 百分比 + 会话数，底部 10px mono 写「连续活跃 N 天 · 窗口 起 – 止」；份额四舍五入到 0 但确实有量时写 `<1%`。
- ③左栏照上游补上标题行右侧的 7天 / 30天 / 全部 分段控件（切换重新取数，强度按窗口内峰值重算、总量 / 活跃日 / 峰值日 / 模型分桶都跟着窗口走）、发丝线下的大号总量与 mono 小字、网格悬停 8px 处的玻璃胶囊；仓库胶囊搬进卡片底部 `.ct-heat-bar`，空会话不再有独立 dock 行。
- `GET /compression-tiers/api/usage` 新增 `?range=7d|30d|all`（未知值回落 `all`），`buildUsageHeatmap()` 多了 `active` / `range` / `streak` / `peakDay` / `models`，客户端按窗口各缓存 60 秒；字典补 `heatModels` / `heatModelNote` / `heatUnknownModel` / `heatNoModels`，删掉 2.7.1 的 `heatRange` 与图例键。
- 测试 269 → **270**：`test/usage-heatmap.test.js` 新增三窗口用例（窗口外 `active=false` 且归零、强度按窗口峰值重算、总量 / 会话数 / 活跃日 / 峰值日跟着窗口走、未知窗口回落 `all`、`streak` 跳过今天这类空尾）；`test/client.test.js` 改为断言双栏底盘（`ct-heat-chassis` / `ct-heat-left` / `ct-heat-right`）、模型行与 5px 轨道、分段控件三个按钮、浮层（`ct-heat-layer` + `ct-skin`）与卡底栏。
- 第 14 条、事实来源、验证要求、[docs/UI.md](UI.md)（「本机用量热力图」整节重写成浮层 + 双栏，类名表、禁止项、检查清单同步）、README（亮点、§5、升级说明）、AGENTS 变更记录同步；2.5.1 / 2.6.3 / 2.6.4 的变更记录移入 [docs/HISTORY.md](HISTORY.md)（归档范围改为 1.0 – 2.6.4）；版本 2.7.2。**空白会话的最终渲染只在 headless 注入里验证（见 `temp/heatmap-preview.png`），未在装好 2.7.2 的窗口里复验**。

## 2.7.1 — 2026-11-27

- **用量热力图按上游 Studio 的排版重做**（用户：「参考obsidian-prism的排版啊，你这样放乱放是吗？」）：2.7.0 把它做成 `width: fit-content` 的裸块——标题与摘要挤在同一行小字里、182 个写死 10px 的方格贴着右缘，读起来像一团随手放上去的控件。上游 `ag-v2-bento-heat-zone` 是一张卡：标题行（左「活跃轨迹」、右时段切换位）→ 满宽网格（`repeat(26, minmax(0,1fr))`，列宽均分、`aspect-ratio: 1` 的方格）→ 发丝线 → 大号总量 + 一行小字（`相当于写下 14.2 本书` + `累计 3.56M Tokens · 1,284 条消息`）。
- 现在 `.ct-heat` 是同一套结构：`width: min(100%, 560px)`、`margin-left: auto`（卡面与仓库胶囊共用右缘）、`--dsw-specific-menu` 底 + 1px `border-l2` + 14px 圆角 + 14/16/13 内边距；`.ct-heat-head` 左标题（12px/600）右图例（「少 → 多」五个 8px 方块）；`.ct-heat-grid` 改成 `grid-template-columns: repeat(26, minmax(0, 1fr))` + `grid-template-rows: repeat(7, auto)` + `grid-auto-flow: column`，格子 `aspect-ratio: 1` 随卡宽缩放、悬停 `scale(1.25)`；`.ct-heat-foot` 一条 `border-top` 后放 `.ct-heat-hero-num`（20px/600/`tabular-nums`）+「Tokens」与 11px 的「近 26 周 · 95 个会话 · 23 个活跃日」。图例从网格下方移到标题行右侧，摘要从标题行移进卡脚。字典新增 `heatTokens`。
- 测试仍 **268**（client 的两条热力图用例改为断言卡片结构：head 里有标题与图例、hero 是 20px 的 `5.12B`、脚注写会话与活跃日、网格按 26 列均分且格子 `aspect-ratio: 1`、`.ct-heat` 是 `min(100%, 560px)` + `margin-left: auto` 且不再有 `fit-content` / `.ct-heat-range`）。
- [docs/UI.md](UI.md)（「本机用量热力图」整节重写 + 类名表 + 禁止项 + 检查清单）、README（亮点、§5、升级说明）同步；版本 2.7.1。实机排版已用注入 shipped CSS + 真实 payload 的截图核对（`temp/heatmap-preview.png`）。2.7.0 的 npm 版本未获批准，可以直接跳到 2.7.1。

## 2.7.0 — 2026-11-26

- **空白会话上方画出本机 token 热力图**（用户先纠正「是新会话token 热力图HUD，不是试管」，再定位置「obsidian-prism中显示在上方、对话栏往下移了吧」）：上游 Obsidian Prism 的 Studio 首页有一条「活跃轨迹」——26 周 × 7 天的方格网格，DSH 没有那块板子。现在同一张网格放进本插件自己的 `conversation.input.dock` 行，**只在空白会话出现**：没有 `contextPressure` 读数时这一行先画热力图（工具区在下面），发出第一条消息、试管拿到读数后热力图整块让位。
- `src/usage-heatmap.js`（新增）只读宿主自己写的会话投影缓存 `<DSH home>/storages/session_projcache/sessions/*.json`：一条会话的 token = `uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens`，按 `record.identity.createdAt` 的**本地日**归集（缓存没有逐轮时间戳，跨夜会话记在创建日）；坏 JSON、没有 usage 行的会话跳过，目录不存在就是空网格。`GET /compression-tiers/api/usage` 出网格（`weeks` / `firstDay` / `lastDay` / `totalTokens` / `maxDayTokens` / `activeDays` / `sessions` / `columns[w].days[d]{date,tokens,sessions,level,future}`），窗口固定 26 周、周一对齐、今天之后不画，五档强度由 `levelOf()` 按当日峰值取 `floor(4 × log1p(t) / log1p(max)) + 1`。
- 客户端 `UsageHeatmap` 画 10px 方格（`grid-auto-flow: column` + 7 行 = 列优先，一列一周）、五档 `color-mix` 的 accent 18% → 92%、空格 6% 淡底、未来日 3%、悬停给「日期 · token · 会话数」，标题行左侧「活跃轨迹」、右侧摘要（`近 26 周 · 5.13B token · 23 个活跃日`），右下角「少 → 多」图例。`.ct-repo-dock` 因此从单行改成 `flex-direction: column; align-items: stretch`（行宽与胶囊右缘不变），热力图自己 `width: fit-content; margin-left: auto` 贴右缘。客户端按 60 秒缓存，取不到时保留上一次的网格。
- 本机实测（2026-11-26 快照）：**95 个会话 / 23 个活跃日 / 5,133,407,254 token**，窗口 2026-06-01 – 2026-11-29，单日峰值 2026-10-22 的 1.50B。
- 测试 258 → **268**：`test/usage-heatmap.test.js` 6 条（四桶求和与非法桶、缓存读取与坏 JSON、缺目录空网格、26 周周一对齐 + future 标记 + 同日相加、强度单调到 5、本地时区归日）+ client 4 条（空白会话画 182 格、有读数时让位给试管、无缓存不画、dock 行是列布局与五档色阶）。
- 事实来源（新增「本机用量唯一来源」段）、第 14 条、验证要求、[docs/UI.md](UI.md)（新增「本机用量热力图」一节 + 类名表 + 禁止项 + 检查清单）、README（亮点、§5、升级说明、测试条数）同步；2.6.0–2.6.2 的变更记录移入 [docs/HISTORY.md](HISTORY.md)（归档范围改为 1.0 – 2.6.2）；版本 2.7.0。

## 2.6.6 — 2026-11-26

- **没有读数就不画试管**（用户：「新会话的token HUD好像还没有」）：实机核对（headless Chrome 连桌面端 `127.0.0.1:1250`）——空白会话里 `conversation.input.dock` 照常渲染，但 `.ct-vial` 是 `disabled` 的灰胶囊、只写「—」、点不开，而宿主自己的 `ContextMeter` 在第一条消息之前压根不渲染（`[data-composer-dock]` 里 0 个按钮）；对照有内容的会话，试管显示 `9%` 并接管了被美术层隐藏的宿主占用环。根因是 `contextPressure` 在首条消息之前没有值，旧规则要求「取不到就渲染『—』并禁用触发器」，于是空白会话里这支灰胶囊成了唯一的 token UI。
- 现在 `ContextVial` 在 `meter` 为 null 时直接 `return null`：触发器、浮窗、`data-empty` 属性与 `.ct-vial-empty` 样式一并删除，有读数才出现、读数消失（换会话）就跟着消失；dock 行与仓库胶囊照旧渲染，headless 实测空白会话里胶囊右缘仍在任务栏右缘上（`dockRight = pillRight = 1345`，行宽不变）。
- 测试仍 **258** 条：两条旧用例改为「新会话不渲染试管」「有读数才出现」（并断言不再有 `data-empty` / `disabled`）。第 23 条、验证要求、[docs/UI.md](UI.md)、README §5 与升级说明同步；版本 2.6.6。

## 2.6.5 — 2026-11-26

- **2.6.4 装到实机后的两处视觉修正**（用户发截图：「右边缘没对齐，仓库那行左移动对齐任务栏的右边缘。试管底色好像跟对话栏和任务栏底色不一样。」）：
  - **右缘要贴的是宿主 dock 行，不是输入卡本身**：宿主给每个 composer dock 行都套了同一层盒子——在卡宽基础上每边再内缩 `--dsh-composer-dock-inset`（宿主规则是 `width: calc(100% - 2 × clearance - 4 × inset)`、`max-width: calc(card-max - 4 × inset)`，实测任务栏左右各内缩 16px）。`.ct-repo-dock` 原来只按卡宽收窄，胶囊右缘因此比任务栏多出 16px（2560 宽窗口实测 `dockRight - todoRight = +16`、行宽 952 vs 任务栏 920）。现在照抄宿主盒子：`width: calc(100% - var(--dsh-composer-side-clearance) * 2 - var(--dsh-composer-dock-inset) * 4)` + `max-width: calc(var(--dsh-composer-card-max-width) - var(--dsh-composer-dock-inset) * 4)` + `margin: 0 auto`，实测 `dockRight - todoRight = 0`、行宽 920 = 任务栏 920，左右边缘都对齐。
  - **试管底色跟宿主 dock 行同一层表面**：`.ct-vial` 从 `--dsw-alias-bg-layer-2`（#17171b，也是输入卡基色）换成 `--dsw-specific-menu`（#202026，宿主 `TodoPanel` 画的 token），与任务栏同色；截图取色旧值是 (23,23,27) vs 任务栏 (32,32,38)，新值两者都是 (32,32,38)。
- 测试仍 **258** 条：注册用例新增 `--dsh-composer-dock-inset`、`max-width: calc(var(--dsh-composer-card-max-width…` 与 `.ct-vial` 的 `--dsw-specific-menu` 断言。
- 第 14 条、验证要求、README §5 与升级说明、docs/UI.md（「胶囊必须正对输入卡」改成「对齐宿主 dock 行」+ 类名表）同步；版本 2.6.5。实机渲染已验证（headless Chrome 连桌面端 `127.0.0.1:12410`，注入新规则后测量并截图）。
## 2.6.4 — 2026-11-26

- **反转输入框上方 dock 的次序——插件行在宿主原生行上面**（用户更正 2.6.3 的要求：「写错了。任务栏要在对话栏上面，没有任务栏时上到下：仓库栏和试管、对话栏。有任务栏时上到下：仓库栏和试管、任务栏、对话栏。既跟原版对话栏亲密性强的UI优先靠近对话栏，插件次之。」）：`conversation.input.dock` 按 `order` **升序**渲染（上小下大），所以「插件行在上、宿主原生 UI 贴着输入卡」等于取负值：`client.js` 的 `DOCK_ORDER_LAST = 1000` 换成 `DOCK_ORDER_FIRST = -1000`，注册行的 `order` 同步。宿主自己的行——智能体 `todo_write` 起的任务清单条 `todo`（0）、工作树进度 `forge-panel.worktree`（5）、目标条 `goal`（10）、队列 `queue`（20）——从此全部落在仓库行与输入卡之间，上到下固定为「仓库栏和试管 → 任务栏 → 输入卡」；没有任务条时仓库行直接贴在输入卡上方。
- 测试仍 **258** 条：注册用例与「仓库行排在宿主每一行之前」的用例都断言 `order === -1000` 且小于 0 / 5 / 10 / 20。
- 第 14 条「行的次序」段（改成「原生 UI 优先靠近输入卡，插件次之」的产品原则，并禁止把 order 改成非负值）、验证要求、README §5 与升级说明、docs/UI.md（「输入框上方那一行」与类名表）同步；2.6.3 取 1000 的方向正好相反，未获批准、可跳过。版本 2.6.4。**有任务条时的堆叠渲染未验证**。
## 2.6.3 — 2026-11-25

- **把「任务栏 → 仓库栏和试管 → 输入卡」的次序写死**（用户：「任务栏要在对话栏上面。没有任务栏时上到下：仓库栏和试管、对话栏；有任务栏时上到下：任务栏、仓库栏和试管、对话栏」）：`conversation.input.dock` 是 `list` 槽，宿主按 `order` **升序**渲染（`[...rows].sort((a, b) => a.order - b.order)`）。智能体用 `todo_write` 起的「任务」清单条 `todo` 是 order 0、本来就在最上面，工作树进度 `forge-panel.worktree` 5、目标条 `goal` 10、队列 `queue` 20 也都在我们上面；扩展文档自带的示例用 100。本行原来是 order 90，虽然刚好排在所有现存宿主行之后，但只要以后有插件按文档示例取 100，就会插到仓库行和输入卡之间。现在改成常量 `DOCK_ORDER_LAST = 1000`：仓库行永远是输入卡正上方那一行，任务栏永远在它上面，没有任务时这一行直接贴着输入卡。
- 测试 257 → **258**：新增「仓库行是 composer dock 的最后一行」用例，断言 order 同时大于宿主已知的 0 / 5 / 10 / 20 与扩展示例 100、并等于 1000；原有注册用例同步改成断言 1000。
- 第 14 条（新增「行的次序」段）、验证要求、README §5 与升级说明、docs/UI.md（「输入框上方那一行」与类名表，顺手修掉 2.5.0 遗留的「容器查询的容器」）同步；版本 2.6.3。仓库行贴着输入卡已在 headless Chrome 里实测（行 `y=429`、输入卡 `y=463`，行宽 867 与卡同宽），**有任务条时的堆叠未截图验证**。（方向在 2.6.4 按用户更正反转：插件行改到宿主任务条上面；2.6.3 的 npm stage 未获批准、可跳过。）

## 2.6.2 — 2026-11-25

- **「模型和组件」页改成列表，不再一个组件一张卡**（用户：「重新编排『模型和组件』分页的组件和模型，使用列表排列，不要使用一个卡牌排一个组件」）：整页现在只有一张卡片，卡片里是两段列表——一条 `.ct-list-head`（「组件」/「本地模型」）加 `.ct-list` 里的 `.ct-item` 行。行首是名称、钉住版本（数字钉 `v2.76.2`、源码树 `commit 6c43880`）与状态，行尾的 `.ct-actions` 放两个常显按钮（下载在左、重新检测在右）；路径、进度条、二进制明细与错误横跨整行，行与行之间只有 1px 分隔线。下载目录从卡片里的子块改成列表下方的 `.ct-section`。旧的 `.ct-component*` / `.ct-models` 样式与类名整块删除，单行不再有卡片、圆角或底色。
- 测试 256 → **257**：整页只有一张卡片、两段列表、七行 `.ct-item`、每行行尾恰好两个按钮、样式表里不得再有 `ct-component`。
- 第 18 条与验证要求、README §8、docs/UI.md（列表行规格、类名表、检查清单）、client 字典（新增 `componentsListLabel`）同步；版本 2.6.2。

## 2.6.1 — 2026-11-25

- **本地模型下载改走 ModelScope，`hf-mirror.com` 退到第二**（用户实测 2.6.0 面板里 FLUX.2 [klein] 4B「下不动」，问「可以登录 huggingface.co 来下吗」）：登录不解决，也没法解决——`huggingface.co` 在这台机器上 TCP 都连不上（`curl` 21 秒超时），而这个模型在 Hugging Face 上本来就是 Apache-2.0、免登录的，没有可登录的东西。真正的问题是速度：`hf-mirror.com` 能把请求转给 `cas-bridge.xethub.hf.co`，但实测只有约 150 KB/s，7.75 GB 的 transformer 要 14 小时以上。`MODEL_ENDPOINTS` 现在先试 ModelScope 上 BFL 的官方镜像仓库（18 个文件与上游同路径同字节，逐个核对过），同一台机器实测约 38 MB/s；`hf-mirror.com` 与 `huggingface.co` 留在后面兜底。
- **端点结构从字符串改成 `{ host, base, revision }`**：ModelScope 的路径是 `/models/<repo>/resolve/master/<path>`，上游两家是 `/<repo>/resolve/main/<path>`，`modelFileUrl()` 按端点自己的 revision 拼；`DSH_HF_ENDPOINT` 仍按上游形状排在首选，`modelFileUrls()` 的返回值与 `.part` 续传语义不变。
- 测试 255 → **256**：端点顺序与新 URL 形状（`resolve/master` vs `resolve/main`）、三家主机依次回落、`DSH_HF_ENDPOINT` 覆盖。
- 真实下载验证：`D:\Components\models\flux2-klein-4b` 的 18 个文件从 ModelScope 落盘，14.88 GiB 用了 456 秒（约 33 MiB/s，全程没有停住），`modelStatus` 报 installed（18/18、15,980,131,745 字节）。
- README §5 与限制、AGENTS.md 事实来源与验证要求、docs/UI.md、locale 描述同步；版本 2.6.1。

## 2.6.0 — 2026-11-25

- **组件页新增 ComfyUI 与官方 ComfyUI MCP 两棵源码树**（用户：「组件添加ComfyUI+MVC」，确认 MVC = ComfyUI-MCP、范围 = 只下载解压）：`src/components.js` 新增 `comfyui`（钉 `Comfy-Org/ComfyUI` 的 tag `v0.46.0`）与 `comfy-mcp`（钉 commit `6c43880`，它没有 release，分支名不能当钉）。两者都是 GitHub 的 `/archive/<ref>.zip`，资产键用 `any`（同一份归档不分平台），装到 `<下载根>/comfyui` 与 `<下载根>/comfy-mcp`。
- **源码树没有可执行文件**：新增 `marker`（`main.py` / `pyproject.toml`）与 `componentEntryPath()`，安装自检从跑 `--version` 改成找标记文件；`archiveTree()` 剥掉 GitHub 多包的那一层 `ComfyUI-0.46.0/`（只在解压目录里恰好一个目录时剥，其它布局原样保留让标记检查报错），装完就是仓库根。它们不建 venv、不装依赖、不启动服务、不进 PATH，面板路径显示安装根、版本位显示 `· v0.46.0` 与 `· commit 6c43880`。
- **六套统一**：`COMPONENT_ORDER` / `TOOL_DIRS` / `componentRows()` / `componentsPayload` / `toolsStatus.running` 与整体迁移都改成六套；客户端 `COMPONENT_ROWS` 六行，版本位对非数字钉不加 `v`；`prependComponentPath()` 对没有 binary 的项直接返回 false，`parseComponentVersion()` 对没有 `versionPattern` 的项返回 null。
- **顺便补上下载的空闲闸门**（`src/gh.js`，gh / ffmpeg / git / Python / 模型共用）：半开连接上 `fetch` 不会自己报错，ComfyUI 归档实测在 9.8 MB 处停住 8 分钟毫无反应，`pipeline` 就一直等着。现在 `downloadWithResume` 带 `idleTimeoutMs`（默认 `DOWNLOAD_IDLE_TIMEOUT_MS` 60 秒），超过没有新字节即按可重试错误处理，下一次尝试从 `.part` 续传——这也顺带治好了 16 GB 模型下载可能永远「下载中」的问题。测试覆盖「body 停住不来数据 → 重试并从 `.part` 续传」。
- 测试 249 → **255**：`any` 资产在任意平台返回同一份归档、`archiveTree()` 只剥单层包裹、标记文件存在才算 installed、源码树不进 PATH、六行顺序与按钮一致性、迁移集合含新目录；README、AGENTS.md、docs/UI.md、locale 描述同步，2.4.6 / 2.4.7 的变更记录移入 docs/HISTORY.md（归档范围改为 1.0 – 2.4.7）。

## 2.5.1 — 2026-11-25

- **模型下载在国内网络下必失败**（用户实测：`D:\Components\models\flux2-klein-4b` 报 `fetch failed (gave up after 4 attempts)`）：2.5.0 只认 `huggingface.co`，而这台机器上 `huggingface.co:443` 不可达、`hf-mirror.com:443` 可达。现在 `src/models.js` 新增 `MODEL_ENDPOINTS = ['https://hf-mirror.com', 'https://huggingface.co']`：逐个文件按顺序试，镜像失败再回落到上游；`.part` 跨端点共享（字节相同，换端点继续续传，不会重下已下的部分）；`DSH_HF_ENDPOINT` 可覆盖首选端点。两个端点都失败时错误信息列出每个 host 与原因（如 `hf-mirror.com: fetch failed (ENOTFOUND)`），不再只有一句 `fetch failed`。
- **顺手修掉分块响应的长度判定**（`src/gh.js`）：`Number(headers.get('content-length'))` 在没有该头时得到 `0` 而不是 `null`，于是任何 chunked 响应都会被判成「0 字节短读」。现在缺头即视为未知长度；`downloadWithResume` 新增 `expectedBytes` 参数，模型下载把钉住的字节数传下去，这种响应上仍然能做短读校验（不完整文件绝不改名落盘）。gh / ffmpeg / 组件共用这个下载器，一并受益。
- 测试 245 → **249**：`test/models.test.js` 补端点顺序与回落、双端全挂时的错误文案、无 `content-length` 时按钉住字节判短读；`test/gh.test.js` 补「chunked 不当作 0 字节」与 `expectedBytes` 兜底。
- 真实下载验证：用 `startModelDownload` 的 `files` 注入只取两个真实小文件（`model_index.json` 446 B、`transformer/config.json` 541 B），从 `hf-mirror.com` 3.2 秒落地、字节数吻合（同一路径下大文件的 `Range` 也验过返回 206 + `content-range`）。
- README §5 补镜像与排查说明；AGENTS.md 的本地模型事实来源、验证要求同步；2.4.0 – 2.4.5 的变更记录移入 [docs/HISTORY.md](HISTORY.md)，AGENTS.md 只保留 2.4.6 起。

## 2.5.0 — 2026-11-25

- **删掉像素伙伴，输入框上方那一行只剩控件**（用户：「像素伙伴相关功能删除。」）：`MascotStage`、`vendor/obsidian-prism/dual-mascot-rig.js`、`.ct-dock-mascots` / `.ct-mascot-stage` 样式、`appearance.mascots` 字段、外观页的「像素伙伴」开关与 `mascotsLabel` / `mascotsOn` / `mascotsOff` 文案、`@container (max-width: 620px)` 收伙伴规则全部删除；`.ct-repo-dock` 不再需要 `container-type`，改为 `justify-content: flex-end`，`.ct-dock-tools` 仍然右对齐。旧 `settings.json` 里残留的 `mascots` 字段被读侧忽略（不报错、不复活）。`VENDOR_SCRIPTS` 只剩 `vial-core.js`，`NOTICE` 的衍生文件清单同步；`test/vendor.test.js` 断言两个文件都不再随包发布。
- **宿主底栏的上下文环（○ 5%）在美术层打开时隐藏**（用户指的就是 DSH 自己那个 `ContextMeter`）：`body[data-ct-art='on'] [data-composer-dock] button[aria-haspopup='dialog'] { display: none !important }`，读数与三段构成改由试管浮窗承担（和 2.4.6 隐藏 `[data-composer-stat]` 同一套思路）；关掉「光学外观」宿主的控件回来。不加开关（用户：「不需要开启按钮。」）。
- **底光接缝修平**（用户问「这个渐变是不是有断层？」）：2.4.9 在底座上重画渐变时用的是**底座自身高度**的百分比停靠点（底边 accent 16% → 距顶 36px 处 chart-tools 11% → 顶边透明），和上方那条 accent 渐变在接缝处颜色、坡度都对不上，输入框上方那行的顶边会看到一条淡色带。现在不再替换底座的 `background-image`（宿主的遮罩原样保留），改成在 `[data-conversation-region='composer']::before` 上重画**同一条渐变**：`background-size: 100% var(--ct-glow-height, 100%)` 按对话区高度取尺度，再用 `mask-image: linear-gradient(180deg, transparent 0px, #000 36px)` 按宿主遮罩同样的 36px 淡入，两层相消；`--ct-glow-height` 由客户端量对话区 `clientHeight` 写入（`ResizeObserver` + `resize` + 每次会话挂载重测）。截图逐行实测：接缝处单行变化 ≤1/255。
- **「组件」页改名「模型和组件」，新增本地模型下载**（用户：「『组件』改成『模型和组件』，添加本地模型下载 FLUX.2 [klein] 4B 蒸馏 4 步，本地模型单独放一个文件夹。」）：导航与标题改为「模型和组件 / Models & components」。新增 `src/models.js`：钉住 `black-forest-labs/FLUX.2-klein-4B`（蒸馏 4 步、guidance 1.0、Apache-2.0、免登录免同意），只取 diffusers 最小集 18 个文件（transformer 7.75GB + Qwen3-4B 文本编码器两片 8.04GB + VAE 168MB + scheduler / tokenizer），**不**取仓库里重复的单文件 transformer 与预览图；每个文件的大小按 Hugging Face tree API 的 LFS 字节数钉死，下载走 2.4.10 的 Range 续传与短读重试，只有完整文件才 `rename` 到目标路径。模型放在下载根下**单独的 `models/` 目录**（`<root>/models/<id>`），四套组件仍在 `<root>/<id>`；`migrateTools` 现在把 `models` 一起搬并按同一个预检/回滚规则处理，任一下载（含模型）进行中返回 409。新路由 `GET/POST /compression-tiers/api/models`（GET 状态、POST `download` / `probe`，16GB 的任务在后台跑、面板轮询），面板在同一页多一段「本地模型」行：名称 + 状态 + 总量（15.98 GB）+ 进度条 + 当前文件 + 目录 + 下载 / 重新检测两个常显按钮。
- 测试 238 → **245** 条：新增 `test/models.test.js`（钉住的仓库/许可/文件集/总字节/URL、missing / partial / installed 三态与不虚报字节、`.part` 续传与改名、单飞 409、未知 id 404）；`test/tools-path.test.js` 覆盖 `models` 目录与 `running.models`；`test/client.test.js` 覆盖模型行的四种状态与按钮常显、改名后的文案、旧 `mascots` 字段仍能渲染 dock。
- `PLUGIN_VERSION` 与 `package.json` 同步到 `2.5.0`；AGENTS.md（范围、事实来源、第 14 / 23 条、验证要求与变更记录）、README、[docs/UI.md](UI.md)、`locale/*.json`、`NOTICE`、`package.json` 的 `files` / keywords 同步。
- **渲染未验证**：模型行、宿主上下文环的隐藏、底光接缝与试管在真宿主里的观感要装上看；`docs/screenshots/` 仍是 2.4.x 的产物（含已删除的像素伙伴），下次截图时再重出。

## 2.4.10 — 2026-11-25

- **整理 + 代码审查后的修复版**（用户说「整理文件、文档。然后审查代码。」）：整理部分已单独提交（`46d9165`：README 过时描述、死代码、temp 归档、文档链接）。审查用只读审计代理逐文件过了一遍，下面每条都先在代码里复现、再修、再补用例；没有「顺手重构」。
- **`gh` 解压的 PowerShell 兜底其实一直是坏的**（`src/gh.js`）：`powershell.exe -Command 'Expand-Archive … $args[0] …'` 后面跟的参数不会进 `$args`（PowerShell 把它们当命令行的其余部分），实测 `count=0`，兜底永远失败。改成 `& { param($a, $b) Expand-Archive -LiteralPath $a -DestinationPath $b -Force }` 再跟两个路径，失败时把 tar 与 PowerShell 两边的 stderr 一起报出来。`extractArchive()` 增加可注入的 `run`，用例断言参数声明与位置参数。
- **短读的下载会变成永久坏归档**：body 比 `content-length` 短时 `pipeline` 仍然正常结束，`.part` 被改名成归档，之后每次「重试」都解压同一个坏文件。现在 `received !== total` 抛可重试错误（断点续传从磁盘字节继续），只有完整下载才落到归档路径。解压失败、归档里找不到二进制、暂存自检失败同样会删掉归档再抛错，让重试重新下载（`gh` / `ffmpeg` / 组件三处一致）。
- **验证通过的安装被一次清理失败回滚**（`src/ffmpeg.js`、`src/components.js`）：成功路径里的 `rmSync(backup)` 在 Windows 上遇到占用会抛错，落进 `catch` 后删掉刚验证过的新目录、再把旧目录搬回来，用户看到「安装失败」。备份清理改成独立 `try/catch`：清理失败只留一个陈旧备份，不动已装好的版本。
- **迁移失败后永远无法重试**（`src/tools-path.js`）：跨卷 `EXDEV` 走 `cpSync`，复制中途失败会留下半份目标目录，下一次预检看到「源和目标都在」直接 409。现在复制失败（以及复制成功后删源失败）会回滚目标、保留源，重试可以完整跑完。
- **补充规则里的整行围栏标记会截断受管块**（`src/workspace-rules.js`）：如果人在补充规则里写了一整行 START/END，下一次读会在那里提前收尾、下一次保存会把剩余部分当正文抄走。现在保存前就返回 400（`the supplement must not contain a whole line with the fence marker`），文件一个字不动；行内提及仍然允许。顺手给工作区注册表读取加了 BOM 剥离（手改过的 JSON 带 BOM 时原本会「没有任何工作区」）。
- **外观引导的重试是死代码**（`client.js`）：`loadSettingsSnapshot()` 原先在 catch 里返回旧快照（首次为 `null`），所以「失败 → 重试」分支永远不执行，冷启动时还会用默认值盖掉用户的配色。现在首次失败会 reject（有旧快照时仍回退到它），重试真的发生；用例断言第一次失败后**没有**写 `data-ct-*`，重试后才写入。
- **dock 行跟不上面板里的外观改动**：设置快照加了订阅（`subscribeSettings` / `rememberSettings`），面板保存档位或外观后把响应推给 dock，不必等切会话重挂载；dock 的 effect 同时补了 rejection 分支与退订。
- **取不到投影时试管触发器没有禁用**：规则 23 写的是「渲染「—」并禁用触发器」，实现只加了 `data-empty`；现在 `disabled: !meter`，用例断言有/无投影两种状态。
- **动效关掉后扫光还在跑**：`[data-motion='off']` 只暂停了 `.ct-effort-star`，没暂停 `.ct-effort-energy-sweep`；两条选择器合并。菜单按 Esc 关闭后焦点回到触发器（此前留在即将卸载的菜单上）。
- **两处小校验**：`POST /api/settings` 的 `appearance.art` 非布尔现在 400（和 palette / motion / mascots 一致）；`sessionRepos` 的查表改用 `Object.hasOwn`（`constructor` 之类的键不再变成远端）；GitHub 页登录按钮补上禁用时的 `title`。
- 测试 225 → **238** 条：`test/gh.test.js` 补短读重试、PowerShell 兜底参数、双 stderr、设备码解析；`test/tools-path.test.js` 补「复制失败回滚后半程可重试」；`test/workspace-rules.test.js` 补整行标记 400、行内提及放行、带 BOM 的注册表；`test/client.test.js` 补试管禁用态、扫光暂停、设置快照推送、外观引导失败不涂抹；`test/rules.test.js` 与 `test/workspace-rules.test.js` 补「手改的 BOM/CRLF 文件读回已归一，编辑器一打开不会就是脏的」。
- **顺带修掉两处读侧不一致**：`readRules()` / `readWorkspaceRules()` 现在把 BOM 与 CRLF 归一后再交给面板——textarea 拿回来的是 LF，不归一的话一个 CRLF 的 `AGENTS.md` 刚打开就被判成「已修改」，保存按钮一直可点；工作区保存成功后编辑器对齐到服务端归一后的文本（草稿结尾的换行不会再把脏态卡住）。**明确没改**：`MAX_RULES_CHARS` 仍按输入字符计（结尾那一个换行不算超限，不改变已保存文件）；请求路径里的同步读文件保持原样（体积小、失败有兜底）；`Select` 菜单的 Tab 焦点顺序不动（Esc 的焦点归还已补）。
- `PLUGIN_VERSION` 与 `package.json` 同步到 `2.4.10`；AGENTS.md 第 10 / 12 / 17 / 21 / 23 条与验证要求、[docs/UI.md](UI.md) 的动效与试管小节同步。
- **渲染未验证**：试管禁用态、dock 跟随面板、扫光暂停在真宿主里的观感要装上看。

## 2.4.9 — 2026-11-25

- **工作区规则卡不再显示 `AGENTS.md` 正文**（用户说「工作区规则不是说不显示 AGENTS.md 的内容吗？用户写好注入到 AGENTS.md 开头就行了」）：2.4.8 的受管块用 `indexOf` 在**整份文件**里找围栏，而这个工作区的 `AGENTS.md` 在正文里描述受管块时把两个标记各写了一次——于是「正文里那对标记之间」被当成补充规则读进面板，点保存还会把这段正文剥出来重新前置，等于用截断的契约覆盖文件。现在围栏**只认文件开头**：首个非空行必须是 START、END 必须是后面一整行，行内顺口提到的标记一律不算；半个围栏（只有 START 没有 END）按空块处理，保存后不会出现第二个 START，围栏下面那段文字当别人的正文原样保留。
- **底光被输入区底座截断**（用户说「怎么把渐变也给切掉了？」）：2.4.8 把 composer 交还宿主后，`[data-conversation-region='composer']` 底座自带的遮罩（顶边透明、36px 处变不透明 `bg-base`，用来挡住滚出去的正文）也把底光截在底座顶边——用户截图取样 y≈1110 最亮、y≥1190 起回落到 `(10,10,12)` 并保持平直。现在在底座上再画一遍底光、叠在遮罩之上，最后 36px 按遮罩斜率淡出，两层相加正好等于原渐变；36px 以下遮罩已不透明，底光自己铺到窗口底边。选择器 `body[data-ct-art='on'] [data-conversation-region='chat'][data-content-phase='active'] [data-conversation-region='composer']`（特指度 0,4,1 压过宿主的 0,3,0，不用 `!important`），`background-image` 两层——第一层是底光，第二层**照抄宿主遮罩**（整条 `background-image` 会被替换）。只改 `background-image`：卡片底色、遮罩、透明度都没动，正文照样在卡上方被裁住。
- 离线舞台验证（`temp/seat-preview.html` 三个变体，1440×900 截图 + Pillow 取列）：与「没有底座遮罩」的同一渐变相比整列像素差 ≤3/255、行间最大跳变 3/255；2.4.8 的对照在 36px 内从 25 掉到 10 然后全平。
- 测试 222 → **225** 条：`test/workspace-rules.test.js` 新增「标记在正文行内不算围栏」「只提到标记的文件保存后正文逐字保留」「孤儿 START 不产生第二个开头」；`test/client.test.js` 断言底座那一层规则（含 `calc(100% - 36px)` 与照抄的遮罩）、只此一条且只在 active 相位、仍无 `[data-composer-seat]`、卡片规则仍无 `background-color` / `!important`。
- `PLUGIN_VERSION` 与 `package.json` 同步到 `2.4.9`；[docs/UI.md](UI.md) 的「对话区底光」补上底座层与接缝算式、「主题美术」第 6 条澄清 seat 只多一层背景，README §3 与规则段同步。
- **渲染未验证**：底光在真宿主里的接缝观感与底座高度相关，要装上看。

## 2.4.8 — 2026-11-25

- **全局规则与工作区规则合成一页**（用户说「全局规则和工作区规则用同一页面」）：`SECTIONS` 从六页收成五页——档位 / 规则 / 组件 / 外观 / GitHub，规则页上面一张卡是全局 `AGENTS.md`，下面一张卡是所选工作区的规则；`navWorkspace` 文案键一并删除，导航里不再有独立的「工作区」入口。原来「工作区页在清单为空时仍留在导航里、写『目前无工作区』」的约束，改为「工作区卡片仍渲染在规则页里、写『目前无工作区』」。
- **工作区规则改为「注入 AGENTS.md 开头」**（用户说「工作区规则不要显示的 AGENTS.md 内容，注入在 AGENTS.md 开头，没有 AGENTS.md 则创建一个」）：面板不再把工作区 `AGENTS.md` 的正文灌进文本域，文本域里只剩插件自己的受管块——保存时把 `<!-- compression-tiers:workspace-rules:start -->` … `<!-- compression-tiers:workspace-rules:end -->` 插到文件**开头**，块下面原有的正文逐字保留；没有文件就创建。`GET /api/workspace-rules` 只返回受管块内容（`readWorkspaceRules` 先剥围栏），所以别人的那份契约永远不进面板。清空编辑器再保存只去掉围栏、保留文件其余正文，且不会给没有文件的工作区创建空文件。字段标签改为「补充规则（置于 AGENTS.md 开头）」，新增 `workspaceRulesLabel` 键。
- **正文不再透过输入卡**（用户说「文字透过了对话框，应该是在对话栏上方就裁减了才对」）：2.4.2 / 2.4.4 为了旧辉光「到底」关掉了 `[data-composer-seat]` 的底遮罩、把输入卡改成 76% 半透明（`!important`），正文滚到卡下面时会从半透明卡片里透出来。底光在 2.4.6 已改成静态渐变，这两条覆盖随之删除：遮罩回到宿主手里、卡片保持不透明，正文在输入卡上方就被裁住；卡片上的顶光泽与落影保留。
- 测试 219 → **222** 条：`test/workspace-rules.test.js` 重写为受管块的四件事（只读受管块、块前置且正文保留、再次保存替换旧块、空保存不建空文件 / 不清正文），`test/client.test.js` 改成「规则页两张卡 + 五个分页 + 工作区只显示补充规则」，并新增「输入卡不得有底色覆盖、样式表不得出现 `[data-composer-seat]`」的断言。
- `PLUGIN_VERSION` 与 `package.json` 同步到 `2.4.8`；[docs/UI.md](UI.md) 的「地平线辉光」一节改写为「对话区底光」、分页从六页改五页、工作区卡片语义重写，README 的分页表与规则段同步。
- **渲染未验证**：规则页两张卡的配色与高度、正文在输入卡上方被裁住的效果都要装上看。

## 2.4.7 — 2026-11-25

- **中文显示名改为「压缩分档与综合工作台」**（英文 `Compression tiers & workbench`）：用户说「『压缩分档与工具箱 · dsh-harness-toolbox』github 中文名落后了，现在是个综合工作台了」。功能早就不止「压缩分档」——档位、全局与工作区规则、四套托管组件、两套配色与美术层、会话仓库发布，也早就不止「工具箱」。这次只改**显示名**：`locale/zh.json` 与 `locale/en.json` 的 `meta.title`、`client.js` 两个 `DICTIONARIES` 的 `title`、README 的 H1 与三处 `alt`；包名 `dsh-harness-toolbox`、加载器 id、槽位 id、状态目录 `<DSH home>/compression-tiers`、四个工具名**全都不动**，已装用户不用迁移。
- **两处 `meta.description` 开头同步**：中文「加一套光学工具栏」→「加一套综合工作台」，英文「plus an optical toolbar」→「plus a workbench」；`package.json` 的 description 改成「a DeepSeek Harness workbench built around five-tier context compaction」（原文只有压缩分档一面），keywords 增补 `workbench`（保留 `toolbox`，老搜索词仍命中）。
- **README 技术细节修掉两处 2.4.6 遗留的过时描述**：vendor 白名单在 2.4.6 已从三个名字收成两个（`horizon-glow.js` 随渲染器一起下线），但技术细节仍写「约 17 KB 的地平线渲染器 / 只服务这三个文件名」、测试清单里仍写「地平线辉光的挂载」——已改成两个名字并注明 2.4.6 起白名单只剩 `vial-core.js` 与 `dual-mascot-rig.js`。
- `client.js` 的 `PLUGIN_VERSION`（vendor 路由的 `?v=` 缓存失效参数）同步到 `2.4.7`。
- 测试仍是 219 条，但 `test/vendor.test.js` 里那条 `assert.equal(manifest.version, '2.4.6')` 改成**跟着变**的断言：读 `client.js` 的 `PLUGIN_VERSION` 与 `package.json` 的 `version` 比相等——原本每发一版都要改那个字面量，而真正要防的是「忘了同步缓存失效参数」。`test/manifest.test.js` 只断言 `meta.description.length > 40`，不锁显示名，所以改名不动它。
- **渲染未验证**：显示名出现在插件管理器列表与面板标题栏两处，装上看一眼即可。

## 2.4.6 — 2026-11-25

- **背景不再动**：用户说「背景动效不要了吧、改为纯线性渐变」，2.4.6 把 2.4.0 起的 canvas 地平线渲染器整层删掉——`vendor/obsidian-prism/horizon-glow.js`、`auraRuntime` / `auraAllowed` / `auraMotion` / `syncAura` / `drawAuraFrame` / `ensureAuraGlow` / `watchAura`、`.ct-aura-*` 样式、`VENDOR_SCRIPTS` 的第三个名字、`NOTICE` 里的那条衍生声明、vendor 测试一起下线。现在对话区底部只有一条静态渐变：`linear-gradient(to top, accent 16% → chart-tools 9% @26% → transparent @54%)`，挂在 `body[data-ct-art='on'] [data-conversation-region='chat']` 上，没有 canvas、没有帧、没有 `requestAnimationFrame`。
- **输入框下方那行浅色统计字并进试管**：用户在截图里框的就是它（`[data-composer-stat]`：轮/步、tok/s、总 token、缓存命中）。美术层打开时 `display: none !important` 隐藏，同样读数改到试管浮窗底部的「本会话用量」一段：新增纯函数 `vialUsage(tokenUsage, sessionStats)`，读官方 `useProjection('tokenUsage')` 与 `useProjection('sessionStats')`；投影缺失就整行不渲染，不用 0 冒充。四个新文案键（`vialUsage` / `vialUsageCache` / `vialUsageSpeed` / `vialUsageTurns`）。
- 测试仍 219 条（两处用例改写：静态渐变 + 无 aura 控制器；`vialUsage` 读数与 null 回落；vendor 用例改成「渲染器已下线、白名单只有两个」）。
- 截图：新增 `docs/screenshots/background.png`，删除 `aura.png` / `aura-hero.png`。
- **渲染未验证**：截图来自离线舞台，真实窗口里底光与「统计字消失后输入卡上方更干净」的观感要装上看。

## 2.4.5 — 2026-11-25

- **推理滑块补上星尘粒子**：用户说「推理条没有粒子效果」。参考插件 `dsh-codex-effort-slider` 的满档是「紫色星云 + 扫光 + 22 颗星尘」，2.4.1 只抄了轨道几何和满档紫光，能量层和粒子没搬。现在补上：`.ct-effort-energy`（四段紫渐变星云，只覆盖已填充段，强度由 `--ct-effort-energy` 一个变量驱动）+ 扫光 + `.ct-effort-stars` 里 22 颗 3px 星尘，横向整轨 `translate3d(-100%)` 扫过。粒子位置全部由下标算出（相位取黄金比低差异序列、高度取带最小间隔的哈希排列），不用 `Math.random`，重渲染不跳变；`animation-duration` 与负 `animation-delay` 内联在元素上（写进样式表时负相位在真宿主里不生效）。能量曲线按**位置**算：`pct ≤ 1/3` 为 0、`2/3` 为 0.5、满档 1，速度 0.55×–2×（用 `playbackRate` 缩放、不动 duration/delay，所以拖动不会倒着走）；`data-energy='0'` 与外观页动效 `off` 都会 `animation-play-state: paused`。
- **分页切换卡顿**：切页会把所有卡片重建一遍，而每张 `.ct-panel` 都带 `backdrop-filter: blur(22px)`——每个新出现的模糊面都要重新采样背景，4 核机器上就是肉眼可见的顿一下。现在卡片不再模糊（保留半透明底 + 顶光 + `contain: paint`），模糊只留给导航栏一处，半径 26px → 16px。
- 测试仍 219 条（新增星尘数量 / 能量层 / `--ct-effort-energy` 断言；面板用例改成「卡片不得有 `backdrop-filter: blur`、导航栏仍有」）。`docs/screenshots/effort.png` 按 2 倍放大重出，能看到满档的星尘。

## 2.4.4 — 2026-11-25

- **输入卡底遮罩的 `!important`**：2.4.2 想用 `body[data-ct-art='on'] [data-composer-seat]` 关掉 DSH 那条渐到 `bg-base` 的底遮罩，但那台机器装的是 2.4.2、截图里辉光仍被截在卡片上方——原因是 DSH 的遮罩来自 `.root[data-phase='active'] .composerSeat`（特指度 0,3,0），压过了我们只靠属性选择器的规则。现在两条覆盖都加 `!important`，辉光才能真的画到窗口底边。
- 2.4.3 的画布顶部 `mask-image` 一并生效：辉光不再有上下两条硬边。
- 测试仍 219 条。

## 2.4.3 — 2026-11-25

- **辉光顶部不再有一条硬缝**：用户截图（2.4.1）里辉光是一条**两端都有硬边**的横带——下边被输入卡的底遮罩截断（2.4.2 已修），上边是画布自己的顶边：窗口高的时候 `reach` 0.85 的地平线会画到画布之外，于是出现一条横贯对话区的直线。现在画布顶部加 16% 的 `mask-image` 淡出，任何窗口尺寸下都是软过渡。
- 2.4.2 的改动一并生效：美术层只由「光学外观」开关决定（跟随宿主也画），输入卡底遮罩让位、卡片 76% 半透明，辉光一直到底。
- 测试仍 219 条；`docs/screenshots/aura.png` 按 1400×900 重出（顶部已是软过渡）。

## 2.4.2 — 2026-11-25

- **美术层不再依赖「选一套配色」**：用户报「另一台机器升到 2.4.1、新会话既没有渐变也没有动效」。根因是 2.3.0 把美术层绑在「配色 ≠ 跟随宿主」上——而 `跟随宿主` 正是默认值，所以新装的机器上这一整层永远是关的，哪怕开关显示「开」。现在 `applyOptics()` 只按 `appearance.art` 决定 `data-ct-art`（默认开），配色只决定用哪套 token 画：跟随宿主的机器用 DSH 自己的颜色画泛光、气泡与辉光，新会话（含空会话的首页）也有。
- **外观页的「光学外观」开关不再置灰**：它以前在跟随宿主时 `disabled` + `title` 说明；现在任何配色下都能开/关，只由它自己决定美术层。
- **辉光「没到底」**：DSH 的 `[data-composer-seat]` 会在底部 36px 铺一条到 `--dsw-alias-bg-base` 的遮罩，正好把辉光截在输入卡上方。美术层打开时这条遮罩让位（`background: none`），改由输入卡自己半透明（`bg-layer-3` 76%）承担过渡，辉光一直画到窗口底边。
- 测试仍 219 条（改断言：`host + art: true` → `data-ct-art='on'`；外观页开关 `disabled === false` 且没有 `title`）。
- 离线舞台新增「跟随宿主 + 空会话」变体（`temp/aura-hero-host.html`）并出图 `docs/screenshots/aura-hero.png`——就是另一台机器升级后首页应有的样子。
- **渲染未验证**：截图仍来自离线舞台；真实窗口里首页与半透明输入卡的观感要装上看一眼。

## 2.4.1 — 2026-11-25

- **推理滑块换成参考插件的几何**：用户看到 2.4.0 的注入滑块后说「开源的进度条好像不是这个样子的」。上游参考插件 `dsh-codex-effort-slider` 是 28px 胶囊轨道 + 白色圆钮；我们之前自己做了一颗切工水晶旋钮和一条 4px 细轨。现在改成同一套几何：28px 胶囊（底色 `--dsw-alias-border-l1`）、填充用 `--dsw-alias-state-business-primary` 并停在旋钮圆心（`width: calc(14px + (100% - 28px) × 位置)`）、旋钮是 28px 白色圆钮、档位点 3px；**只有满档**才把填充末端转成紫色并给轨道加 `0 0 14px` 紫色泛光（`data-energy='1'`）。切面宝石 SVG 与按位置取色的色阶一并删除。
- **辉光更明显，且不再可能「整层消失」**：真实窗口里 32% 高度 + `reach` 0.72 的辉光只在窗口最底边留一条几乎看不见的边。现在高度 40%、`reach` 0.85、深色强度 0.95；canvas 下面再垫一层 `.ct-aura-fallback`（两个缓慢漂移的径向色块，26s 交替，GPU 合成的 `transform`），在 canvas 报首帧后淡出，渲染器取不到或起不来时它就是这一层，不会留一块死黑。
- **启动时补齐外观**：以前只在启动时读一次设置，读失败（宿主还没就绪）就会让整个美术层整场都不生效。现在失败按 1.5s × 次数退避重试 5 次；动效档位同时写到 `<body>` 的 `data-ct-motion`，CSS 兜底层按它降速或停用。
- 测试仍 219 条：`test/client.test.js` 增补 `data-ct-motion` 写入、`.ct-aura-fallback` 与 `data-ct-motion='off'` 的样式断言；滑块几何用例改成断言填充与旋钮共用同一条中心线。
- 文档：README 的「推理滑块」小节与截图换新（`docs/screenshots/effort.png`）、「会动的背景」小节更新高度与兜底层；[docs/UI.md](UI.md) 的「推理滑块」几何与颜色两条重写、新增兜底层条目；[AGENTS.md](../AGENTS.md) 第 23 条与验证要求同步。
- **渲染未验证**：两张截图都来自离线舞台（真实 `client.js` 样式表 + 真实 `horizon-glow.js` + 无头 Chrome），真实窗口里仍需看一眼。

## 2.4.0 — 2026-11-25

- **补上上游真正的动效**：2.3.0 把美术层补成静态之后，用户问「跟 RMvdesi/obsidian-prism 一样吗？我感觉他有动效呢」。查上游仓库确认：它的动效不是 CSS keyframes，而是 `conv-aura.js` + `ripple-core.js` 里的 canvas 程序化渲染——逐像素画对话区底部的地平线辉光（两个正弦波叠出的 curtain、`valueNoise` 的 jitter、halftone 点阵、深色钴蓝→青 / 浅色宝蓝水彩）。`style.css` 里那批 keyframes 只是 Obsidian 自身 DOM（spinner、思考流、侧栏行）的微交互，DSH 没有对应结构。
- **新增移植文件 `vendor/obsidian-prism/horizon-glow.js`**（2026-12-01 从 `ripple-core.js` 逐字抽出）：`createBrandHorizon2DRenderer` 加它的依赖（`hash` / `valueNoise` / `smooth` / `horizonPrismRgb` / `DEFAULT_HORIZON_AURA` / `clampFinite` / `isCanvasDocHidden`），带出处与抽取说明；**不含** WebGL 渲染器、glyph field、ripple 与 spectrum 检测路径。宿主白名单与客户端 `VENDOR_SCRIPTS` 同步加上这个名字（同源路由照旧、`?v=` 跟着版本走）。
- **控制器在 `client.js`**（`auraRuntime` / `auraAllowed` / `auraMotion` / `syncAura` / `drawAuraFrame` / `watchAura`）：画布作为 `[data-conversation-region='chat']` 的第一个子节点挂在一个 `aria-hidden` 的 `.ct-aura-host` 里，绝对定位贴底 32%、`z-index: 0`，同时把 `[data-conversation-scroll]` 提到 `z-index: 1`——辉光在底色之上、正文之下，不接点击也不参与排版。`rAF` 上限 ~30fps（与上游一致），设备像素比按 `min(dpr, 1.5) × 0.72` 出图。
- **三档动效直接管它**：`full` 原速；`subtle` 速度 ×0.45、强度 0.5；`off` 只画一帧静态图并停止排帧。渲染 `reach` 用 0.72（上游默认 0.47 是给没有输入卡遮挡的画布用的，DSH 的输入卡压住底部约 150px）。`document.hidden` 时不排帧；React 换掉对话区节点时每 1.2s 复核并重新挂载。
- **闸门不变**：`host` 配色或 `art: false` 时连 canvas 都不挂（控制器与静态美术共用 `applyOptics()` 的两个 body 属性），vendor 脚本也是美术层开启后才取。
- 测试 216 → **219** 条：`test/vendor.test.js` 新增出处头 / 抽取范围（不得把 GL、glyph、ripple 路径带进来）/ `mount` 的 resize-draw-clear / 无 2d context 的降级；`test/client.test.js` 新增「挂在对话区第一个子节点且 `aria-hidden`」「`subtle` / `off` / 未知值分档」「`off` 不再排帧」「`host` 切换后画布被移除」「vendor 就绪后先 sizing 再出帧」。
- 文档：README 新增「界面预览 3. 会动的背景」小节与 `docs/screenshots/aura.png`，亮点 / 技术细节 / 测试数同步；[docs/UI.md](UI.md) 新增「地平线辉光」一节（挂载点、三档、重建、为什么不加 keyframes）；[AGENTS.md](../AGENTS.md) 第 23 条拆出「地平线辉光是美术层唯一的动效」、范围 / 事实来源 / 验证要求同步；`NOTICE` 补 `horizon-glow.js` 的衍生声明。
- **渲染未验证**：`docs/screenshots/aura.png` 来自离线舞台（真实 `horizon-glow.js` + 按 DSH 语义属性搭的对话区 + 黑曜 token，由无头 Chrome 截图），真实窗口里的速度与浓度仍需装上后确认。

## 2.3.0 — 2026-11-25

- **补上主题美术这一半**：2.0.0–2.2.1 的「主题预设」只复刻了配色 token，上游 `style.css` 里那层美术（背景泛光、烟熏气泡、发丝分隔线、细滚动条、输入卡光泽）一直没搬——宿主表面换完色仍然是一片平。这次按上游的配方补齐，并且只在**选了配色**时生效。
- **背景泛光**：对话区（`[data-conversation-region='chat']`）底部一层 accent 径向泛光（20% → 66% 处透明）+ 右上角 chart-tools 冷光（11%）+ 顶部 4% 竖向提亮。上游那块是 canvas 着色器（`conv-aura` / `brand-glow`），没有对应 CSS，这里用同一套配色语言重画成静态泛光，不是逐像素复刻。
- **烟熏用户气泡**：`[data-message-bubble]` 改成 16px 圆角、`10px 15px` 内边距、1px 描边；深色加 `linear-gradient(rgba(255,255,255,.022), transparent 55%)` 顶部光泽与 `inset 0 1px 0 rgba(255,255,255,.058)` + `0 6px 20px -10px rgba(0,0,0,.44)`；浅色按上游换 `inset 0 1px 0 #fff` + `0 4px 16px -10px rgba(15,23,42,.10)`。
- **对话栏排版**：正文 `p` / `li` 的 `line-height` 1.72、`letter-spacing` .005em（上游给中日韩正文的同一条处理）；引用块左侧 1.5px accent→冷紫渐变竖条 + accent 4% 横向淡染；`hr` 收成 84% 宽的发丝渐变；对话滚动条 6px、thumb 16% label-primary；输入卡加 3% 顶部光泽（浅色 60%）与更深的落影。
- **开关只有两个 body 属性**：`applyOptics()` 写 `data-ct-palette` / `data-ct-art`，样式表里每条美术规则都以 `body[data-ct-art='on']` 开头；`host` 或外观页「光学外观」关闭时是 `off`，DSH 原样一点不动。选择器只用 DSH 自己的语义属性（`[data-conversation-region]` / `[data-conversation-scroll]` / `[data-message-bubble]` / `[data-composer-card]`、对话区的 `hr` / `blockquote`），不碰哈希类名，命中不到就自然不生效。
- **外观页多一组控件**：`appearance.art`（默认开）与配色 / 动效 / 伙伴并列；跟随宿主时按钮置灰、`title` 写「选一套配色后生效」（第 16 条：禁用要说明原因）。`src/store.js` 与 `client.js` 两侧的归一化都接受 `art`，只有显式 `false` 才关。
- 测试 215 → **216** 条：新增「美术层挂在两个 body 属性上、宿主配色永远不上」（含未知值回落、样式表必须逐条以 `body[data-ct-art='on']` 开头、不得出现哈希类名钩子）与外观页第 4 个开关的断言。
- 文档：README 新增「界面预览 2. 主题美术」小节与 `docs/screenshots/art.png`、亮点 / 技术细节 / 兼容性与限制同步；[docs/UI.md](UI.md) 新增「主题美术（宿主表面）」一节（三层配方、开关边界、不抄的部分）与检查清单；[AGENTS.md](../AGENTS.md) 第 23 条与验证要求同步。
- **渲染未验证**：截图来自离线渲染舞台（按 DSH 的语义属性搭的对话区副本 + 本仓库真实样式表 + 2.2.x 的配色 token），真实 DSH 窗口里的观感（尤其宿主是不是把这些属性都挂上）仍需装上新版本后点一遍。

## 2.2.1 — 2026-11-25

- **推理滑块改成按标签认行，不再按位置认**：官方模型菜单根面板的行里，只有行首标签命中官方 `menu.effort` 文案（`推理等级` / `Effort` 及各语言写法）的那一行才是推理等级行；根面板恰好两行时按官方布局取第 2 行兜底，行更多又没有标签命中就什么都不加。原因是 Codex / 订阅类选择器会往同一个面板里再加 Speed / Verbosity 行——按位置取会把滑条挂到别的设置上，拖一下改的不是推理等级。
- **不再派发 `resize`**：2.2.0 在注入轨道后用 `window.dispatchEvent(new Event('resize'))` 想让官方菜单重新测量高度。参考插件（`dsh-codex-effort-slider@1.1.9`，已装在 DSH 里实测可用）的源码里明确写着不要派发——部分宿主在 `resize` 上挂了「关闭菜单」的兜底监听，派发会让菜单刚打开就收起来。现在官方菜单用 CSS 锚点定位，加高自己会跟着走。
- **会话目录按需重取，不长期缓存**：`directoryFor(sessionId)` 在会话作用域就绪前会抛错，宿主还会在模型代次变化时换掉目录实例。所以每次读、每次写都重新解析；拿不到就按 60 / 240 / 540 / 960 / 1500 / 3000ms 退避重试（第一次重试失败也要继续排下一次，否则一次启动期抖动就是永久失效），换到新实例时退掉旧订阅、重新订阅并按 400ms 节流调一次 `load()`（`load()` 已就绪时直接回缓存，与官方行共享同一份目录）。React 切换子面板时可能复用行、也可能把我们的节点移掉，所以每轮复核「节点仍是该行的下一个兄弟」，丢了就重建。
- 测试 213 → **215** 条：新增「标签优先于位置」（三行菜单，标签命中第 3 行；去掉推理行后剩下的两行不再被认领）、「`directoryFor()` 先抛错后可用」（退避重试接上、换实例后重订阅并跟着重画、节点被丢掉后重建、dispose 清掉会话）。
- 文档：[docs/UI.md](UI.md) 的「推理滑块」一节补「认行靠标签不靠位置」「注入后不派发 `resize`」「目录按需重取」三条与检查清单；README 的滑块段与技术细节同步；[AGENTS.md](../AGENTS.md) 第 23 条与验证要求同步。
- **2.2.0 的 staged 记录未审批发布，由 2.2.1 取代**（2.2.0 那份 tarball 里还是按位置认行、且会派发 `resize` 的版本）。

## 2.2.0 — 2026-11-25

- **配色只留两套，并且跟随 DSH 自己的深浅**：外观页剩「跟随宿主 / 深空黑曜 / 白昼冷晶」。两套配色各自带亮、暗两份 token，宿主切深浅时皮肤跟着切；**删掉了 2.1.0 的 `theme.setTheme()` 写入**——选配色不再改用户的外观偏好（浅色用户不会被一套皮肤掰成深色）。
- **深空黑曜与白昼冷晶现在是两套真的不同的配色**：共享同一条结构色阶（深色近黑石板 / 浅色冷纸白），差在色调——黑曜是靛蓝 accent，冷晶把同一色阶压得更冷（冰青 accent、表面带蓝，深色端 `#070B12`、浅色端 `#EEF6FF`）。因为两套都带两种模式、且模式由宿主决定，所以它们在深色和浅色下都互不相同，不会出现「两个选项看起来一样」。
- **本地皮肤也跟着宿主模式走**：`.ct-skin[data-palette='…']` 每套写两段——默认块给浅色宿主，`body[data-ds-dark-theme] .ct-skin[data-palette='…']` 给深色宿主（`data-ds-dark-theme` 是官方主题 presenter 自己写的属性）。`.ct-skin` 里不再写 `color-scheme`：`html` 上已经有宿主设的那一份，本地再写会打架。
- **下线暖炭玄岩 / 暖白画册**：`APPEARANCE_PALETTES` 变 `host` / `obsidian` / `crystal`，`LEGACY_PALETTES` 把旧值按冷暖性格迁移（`warm → obsidian`、`alabaster → crystal`）；`src/store.js` 与 `client.js` 各留一份同表，升级后旧配置不会白丢皮肤、也不会静默回落成「跟随宿主」。
- 试管不再按配色猜深浅：`paletteIsDark(palette)` 换成 `hostIsDark()`（先读 `body[data-ds-dark-theme]`，再读 CSS `color-scheme`，最后才是 `prefers-color-scheme`）。
- 测试 207 → 208 条：外观页断言改成 3 个色板；皮肤用例改成「两套配色都在主题服务里装成对值、晶体与黑曜的 accent 不同、旧 id 迁移、`host` 只卸载不加层」，并新增「tint 只能覆盖已存在的 token」（拼错的名字会被静默丢弃，这条拦住它）；`test/store.test.js` 新增旧配色迁移用例。
- **推理滑块 + 切工水晶（补上 2.1.0 说「不做」的那一项）**：官方模型菜单根面板第二行是「推理等级」，插件在那行下面注入一条 28px 轨道与一颗切面随档位点亮的宝石旋钮。读写都走官方那条路——`ctx.inject(['modelDirectories'])` → `directoryFor(sessionId).store.getSnapshot()` 读 `groups[].models[].reasoning.efforts`，`directory.select({ provider, model, reasoningEffort })` 写，`store.subscribe()` 同步；因此官方行与触发器副标题会立刻跟着变。**2.1.0 那句「DSH 客户端没有任何 effort 标识」是错的**：那是解包 `app.asar` 时漏了 `dsh-client-ui-model-selection` 与 `dsh-llm-deepseek` 得出的结论，2.1.0 的条目里已加更正。
- **DOM 桥只用语义属性**：`button[aria-haspopup="menu"][aria-expanded="true"]` + `aria-controls` 找菜单、`button[role="menuitem"]` 第 2 行定位、`[data-composer-card]` 判归属；挂载用 `MutationObserver`（childList/subtree + `aria-expanded`）+ store 订阅 + rAF 节流。宿主没有 `modelDirectories`、模型没有档位、只有一档、菜单没开、锚点认不出——一律什么都不加，官方菜单保持原样。
- **写失败不谎报**：`select` 返回 `ok:false`（例如 `session/writer-held`）或抛错时，`.ct-effort-error` 写原因、旋钮退回**宿主确认**的那一档（不是退回上一次乐观值）；写入中 `data-busy='true'` 锁住轨道。切工水晶是自绘 SVG（4 个切面，按位置由冰蓝到紫罗兰），`createElementNS` 不可用时退化成圆点旋钮。
- 测试 208 → 213 条：新增档位映射（含「一档不算滑轨」「别的 provider 的同名模型不认」）、轨道几何与位置色、语义锚点查找（含 1 行菜单 / 关闭菜单 / 无 composer card 的兜底）、注入后与官方行的兄弟顺序、键盘写入 `reasoningEffort`、被拒回滚、关菜单即移除，以及 dock 只挂桥不渲染标记。
- 离线舞台里跑通了整条链路（挂载 → 点击 → 官方行变「最高」→ 旋钮到最右），截图见 `docs/screenshots/effort.png`；真实 DSH 菜单里的最终位置仍需在窗口里确认。
- 文档：README 亮点 / 界面预览（新增「推理滑块与切工水晶」小节与 `screenshots/effort.png`）/ 配色表 / 使用 / 技术细节 / 兼容性改写；[docs/UI.md](UI.md) 新增「推理滑块（注入官方模型菜单）」整节，并同步配色皮肤（两段式、不再写 `color-scheme`）、全局皮肤（删除「选深色会改偏好」那条）、禁止项、落地映射与检查清单；[AGENTS.md](../AGENTS.md) 范围 / 事实来源 / 第 23 条同步；`PLUGIN_VERSION` 与 `package.json` 升到 2.2.0（vendor 路由的 `?v=` 跟着换）。
- 渲染未验证：截图仍来自离线渲染舞台；两套配色在真实 DSH 窗口里切换深浅、以及滑块在真实模型菜单里的位置，都要装上新版本后确认。

## 2.1.0 — 2026-11-25

- **配色改成换整个 DSH 界面**：原来 `.ct-skin[data-palette]` 只覆盖插件自己的节点（面板页、dock 行、portal 菜单、试管浮窗）。现在另外接宿主的主题服务——`ctx.inject(['theme'], …)` 后调 `scope.theme.overrideTokens('compression-tiers', tokens)`，宿主把这一层写成 `<body>` 上的内联 CSS 变量，侧栏、消息气泡、输入框、菜单、卡片、代码块、滚动条、焦点环、阴影一并换色，视觉上就是「整个 GUI 换了一套」。
- **皮肤表**：两套色族 × 两种模式（冷调 / 暖调 × 深 / 浅），四套配色各 62 个 token，全部是 `{ light, dark }` 成对值——主题服务故意拒绝裸字符串，因为单个值在用户切换亮暗后必然读不清；同族的另一模式随皮肤一起装好，事后在「设置 → 外观」手切亮暗也不会花。
- **选深色配色会一并把宿主外观偏好切到深色**（`theme.setTheme('dark'|'light')`，「深空黑曜」在浅色宿主里名不副实）；这是可见、可回退的一次写入。服务缺席（旧宿主）时静默降级，只保留插件自己的皮肤。
- **不做推理滑块与切工水晶**：这两样在上游是给 Antigravity 的模型菜单做的，依赖宿主有「推理等级 / effort」。DSH 的客户端包（chat / conversation / theme / layout / settings 等）里没有任何 `effort`、`reasoningEffort`、`thinkingBudget` 标识，没有可挂的宿主控件；按「不显示假数据」的规矩，不添加拨动后无效果的装饰控件，等宿主暴露真实推理强度再移植。**（本节结论后来被证伪：判断源于一份不完整的 `app.asar` 解包，漏了 `dsh-client-ui-model-selection` 与 `dsh-llm-deepseek`；DSH 确实有真实推理等级，2.2.0 已按官方数据通路移植滑块。）**
- 设置即皮肤：插件启动时读自己的 `settings.json` 把上次的配色装回去，不必先打开外观页；写入失败仍回滚到上一个配色（连同全局层一起回滚）。
- 测试 205 → 207 条：新增「四套配色经主题服务重绘整个界面」用例（每个 token 必须是 `--dsw-*` 且带 light/dark、`host` 只卸载不加层、暖调 / 暖白取到对应底色）。
- 文档：README 的亮点、外观页与技术细节补上全局换肤，兼容性里写明为什么没有推理滑块与切工水晶；[docs/UI.md](UI.md) 增「全局皮肤（宿主主题服务）」小节；[AGENTS.md](../AGENTS.md) 第 23 条同步；`PLUGIN_VERSION` 与 `package.json` 升到 2.1.0（vendor 路由的 `?v=` 跟着换，旧缓存不会跨版本存活）。
- 渲染未验证：跟 2.0.0 一样，截图来自离线渲染舞台；全局 token 的实际观感要在真实 DSH 窗口里换一遍确认。

## 2.0.0 — 2026-11-25

- **移植 [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) 的光学界面**：`vendor/obsidian-prism/vial-core.js`（浅水波上下文试管）与 `dual-mascot-rig.js`（像素伙伴装配）是上游 `1.0.8-beta.1` 的 UMD 模块，逐字移植，只在文件头部加了出处与修改说明（2026-11-25）。它们不被打包进 `client.js`：新增同源路由 `GET /compression-tiers/vendor/<name>`（只服务这两个文件名，`text/javascript; charset=utf-8`，`cache-control: public, max-age=3600`），客户端用普通 `<script src="…?v=2.0.0">` 按需加载，不用 `eval`、不背 300KB。
- **许可证改为 `GPL-3.0-only`**：`LICENSE` 换成 GNU GPL v3 全文；新增 `NOTICE`（衍生作品声明 + 上游 NOTICE 全文）与 `THIRD_PARTY_NOTICES.md`（上游吸收的 MIT 项目完整声明）。`package.json` 的 `license`、`files`（`vendor` / `NOTICE` / `THIRD_PARTY_NOTICES.md`）与 `exports`（`./vendor/*`）同步。**1.10.3 及更早仍是 MIT。**
- **输入框上方那一行重做**：原来只有仓库胶囊，现在是「像素伙伴 + 工具区」两段——伙伴占 220×84，工具区右对齐放试管触发器、状态小字与仓库胶囊。`.ct-repo-dock` 加 `container-type: inline-size`，`@container (max-width: 620px)` 时伙伴让位，只留控件（按行宽判断，不按窗口宽度）。
- **上下文试管**：`ContextVial` 在工具区渲染一个 26px 胶囊（10×16 的 SVG 迷你试管 + 百分比），点开是 portal 到 body 的浮窗——96×220 的 canvas 交给移植模块跑物理，右侧列出已用 / 窗口 / 压缩阈值 / 保留原文 / 距阈值，下面是系统 / 工具 / 对话三段构成条与图例。数字全部来自官方投影 `contextPressure` 与 `contextBreakdown`，缺失时显示「—」而不是 0；浮窗上拉，Esc / 外部点击关闭并把焦点还给触发器。
- **像素伙伴**：`MascotStage` 用 `'minis'` 编队（小紫猫 + Clawd + 三只迷你蟹）跑 canvas 像素画，点一下 `poke()`；模块加载失败时整块收起，不留空白框。**默认开启**——这是 2.0.0 算大版本的原因之一，不想要就在外观页关掉。
- **外观页（第六个分页）**：配色 5 选 1（跟随宿主 / 深空黑曜 / 暖炭玄岩 / 白昼冷晶 / 暖白画册）、动效 3 档（完整 / 克制 / 关闭）、像素伙伴开关。点选即乐观 `POST /compression-tiers/api/settings`，失败回滚并在卡片底部报错；请求进行中三个控件一起置灰。`src/store.js` 新增 `APPEARANCE_PALETTES` / `APPEARANCE_MOTIONS` / `defaultAppearance()`（`host` / `full` / 伙伴开启）与 `normalizeAppearance()`，`settings.appearance` 在读写两侧都归一化，未知值回落默认。
- **配色是整份 token 覆盖，但只覆盖自己的根**：`.ct-skin[data-palette='…']` 定义在面板页、dock 行、portal 菜单与试管浮窗上，四套值不渗到宿主界面；`host` 是空集。浅色两套同时设 `color-scheme: light`（否则原生滚动条与输入框还是深色），玻璃变量也跟着换（白底高透 + 冷/暖阴影）。
- **动效档位**：`subtle` 去掉分页 / 菜单进场与液面过渡，`off` 再把 `reducedMotion` 传给试管与伙伴；实现只有两条 CSS 加一处 JS 传参，新增动效时必须三档都过一遍。
- 新增 `test/vendor.test.js`（UMD 用 `node:vm` 装载、出处头、GPL 文件、vendor 路由、manifest 许可与 `files`）与外观 / 试管 / 伙伴 / 设置归一化用例；`test/client.test.js` 的 harness 跟着六页与新增 hooks 更新。测试 192 → **205** 条。
- **README 按上游体例重写**：居中图标 + 标题 + 徽章 + 主图、非官方声明、亮点、界面预览（配色表 / 试管 / 伙伴 / 面板）、快速安装、使用、档位与组件表、`<details>` 技术细节、GPL 与上游致谢、开发与目录树；新增 `docs/screenshots/` 五张截图，`docs/DETAIL*.md` 的单图换成 `screenshots/hero.png`（`docs/preview.svg` 删除）。[docs/UI.md](UI.md) 增补配色皮肤、外观页、输入框上方那一行、动效档位与检查清单；[AGENTS.md](../AGENTS.md) 范围 / 事实来源 / 约束 / 验证 / 索引同步。
- 渲染未验证：截图与几何结论来自离线渲染舞台（同源静态预览 + 无头 Chrome，直接运行本仓库 `client.js` 与移植模块）；真实 DSH 窗口（当前安装的是 1.10.1）里的最终观感要装上新版本后刷新确认。

## 1.10.3 — 2026-11-25

- **导航栏不再比卡片高一头**：`.ct-nav` 原来写的是 `position: sticky; top: 18px`。粘性定位的正 `top` 不是「留 18px 呼吸」，而是「相对滚动口把盒子往下压」——于是静止状态下导航栏就比右侧第一张卡片低一截（1400×792 实测：档位页低 13px、规则页低 18px；用户窗口里是 10px）。现在 `top: 0`，导航栏与第一张卡片同在 `.ct-page` 的 `padding-top` 处（实测差值 0），滚动时也不再跳。
- **切页不再横向挪一下**：`.ct-page` 是 `overflow-y: auto` 却没固定滚动条槽，档位页内容短、没有滚动条，规则页内容高、多出一条 15px 的滚动条，内容盒跟着变窄，居中的 `.ct-shell` 就横向位移。加上 `scrollbar-gutter: stable` 后五页实测 `shellLeft` 恒为 318.5、`gutter` 恒为 15。
- **分页进场只淡入**：`ct-page-in` 去掉了 `translateY(3px)`，只留 160ms 的 `opacity 0→1`；位移叠在前两条上，读起来正好是「点击规则的时候页面有小小的位移」。
- 测试 192 条不变：`test/client.test.js` 新增三条断言——`.ct-nav` 必须是 `sticky` 且 `top: 0`（不得出现 `top: 18px`）、`.ct-page` 必须有 `scrollbar-gutter: stable`、`@keyframes ct-page-in` 里不得出现 `transform`。
- 文档：[AGENTS.md](../AGENTS.md) 第 22 条与验证要求、[docs/UI.md](UI.md)（布局、分页导航、动效、禁止项、检查清单）同步写明「正的 `sticky` `top` 会把导航栏推离卡片」。
- 渲染未验证：几何结论来自无头 Chrome（同源静态预览，1400×792 / 600×792）的 `getBoundingClientRect` 测量，真实 DSH 窗口刷新后请再确认一次。

## 1.10.2 — 2026-11-25

- **工作区页常驻**：面板是「导航 + 一次一页」，而工作区页在没有注册工作区时整页消失（1.9.0 起的「清单为空就整块不渲染」，1.10.x 的导航又把这个规则一起继承下来）——分页是固定的地图，不该因为没数据少一格。现在五个分页始终在导航里；打开工作区页时如果没有注册工作区，页面照常显示并写「目前无工作区」，不出选择器与文本域，保存按钮常显、置灰、`title` 写同一条说明。
- **加载态不再冒充空态**：以前「还没读到」和「读到了但为空」都用 `workspaceRules === null` 表示，页面分不出来。现在空清单也是一个已加载结果（`applyWorkspaceRules` 写入 `{ workspaces: [] }`），未加载时显示「正在读取…」，加载完但为空才显示「目前无工作区」。新增 `workspaceNone` 文案键（中/英）。
- 测试 192 条：新增「空清单页仍在导航里并写目前无工作区」「未加载时写正在读取」两条用例，导航断言改成五页恒定（`levels/rules/workspace/components/github`）。
- 文档：[AGENTS.md](../AGENTS.md) 第 21 条与验证要求改写（1.9.0 的「整块不渲染」作废）、[docs/UI.md](UI.md) 增加「空状态写在卡片里，不写进导航」、README 工作区一栏同步。

## 1.10.1 — 2026-11-25

- **删掉 1.10.0 的「许可」页**：那一页列的是本插件与四套托管组件的软件许可（MIT / GPL / PSF），不是要的东西。许可页、`PLUGIN_LICENSE` / `LICENSE_ROWS` 常量、`.ct-license*` 样式与五个字典键全部删除，导航回到五个分页（档位 / 规则 / 工作区 / 组件 / GitHub）。
- **GitHub 页改为显示 GitHub 的授权范围**：账号行下面新增一行 `.ct-scopes`，直接显示 `gh auth status` 报出的 token scope（`授权范围：repo · read:org · workflow`），`overflow-wrap: anywhere` 防止长 scope 撑宽卡片；`gh` 不报 scope 时写「未报告」；未登录或没有 `gh` 时不渲染这一行。缺 `repo` 时仍照旧给一条 `role="alert"` 说明只能读不能推。scope 是 `gh` 的输出，插件不读、不存 token 本身。
- 测试仍 191 条：许可页用例换成「授权范围行」用例（有 scope / 无 scope / 未登录三种），并加了「`navLicense`、`licenseTitle` 等五个键不得回到字典里」「样式表里不得再出现 `.ct-license`」两条回归断言。

## 1.10.0 — 2026-11-25

- **面板改成「液体玻璃外壳 + 左侧分页导航」**：原来那条长滚动 + 两栏拼贴换成一个小外壳——`.ct-shell` 是 `196px minmax(0,1fr)` 栅格（最大 980px、间距 20px），左列固定导航栏，右列**一次只渲染一页**（`key` 切换触发 160ms `ct-page-in` 进场）。六个分页：档位 / 规则 / 工作区 / 组件 / GitHub / 许可；顺序由新的 `SECTIONS` 常量统一给出，没注册工作区时「工作区」页连同导航项一起消失。导航项 34px、12px 圆角，当前页用 `aria-current="page"` + accent 16% 淡染 + 40% 描边 + `inset 2px 0 0` 左竖条 + 柔光。
- **玻璃配方只有一套**：`--ct-glass-fill` / `-rail` / `-sheen` / `-edge` / `-shadow` / `-inner` 定义在 `.ct-page` 上，导航栏与所有卡片共用；卡片圆角 16→20px，导航栏比卡片低一层（layer-2 混合）。画布用三段 accent 径向渐变（26% / 15% / 8%）压在 base 上——玻璃块背后没有明暗差就只是一块灰。
- **修掉容器查询写错位置**：`container-type: inline-size` 原来放在 `.ct-shell` 上，而元素不会被**自己**的容器查询命中，于是外壳留在两栏、`@container` 只把导航项改成横向，结果导航被裁在 196px 的槽里（1.10.0 预览时发现）。现在容器是 `.ct-page`，`.ct-shell` 只做栅格；面板宽度 ≤720px 时导航栏变成页面上方的横向条并**换行**（不用 `overflow-x` 横滚，被裁掉的页面等于没有入口）。
- **新增「许可」页**：本插件 MIT，加四套托管组件的标识与许可全文链接——GitHub CLI（MIT）、Git for Windows / MinGit（GPL-2.0）、FFmpeg（GPL-2.0-or-later）、python-build-standalone（PSF-2.0 · MIT），并说明这些程序不随插件分发、面板下载的是各自发行方的构建。新增 `PLUGIN_LICENSE` / `LICENSE_ROWS` 常量与 `.ct-license*` 样式（名称 + 标识 pill + 链接，链接 `target="_blank" rel="noreferrer noopener"`）。
- **仓库胶囊终于站到输入卡上**：`conversation.input.dock` 渲染在整宽的 `.composerStack` 里，而输入卡自己按 `--dsh-composer-card-max-width` 居中——1.9.x 的整宽行只做到「不贴窗口边」，胶囊停在输入卡右侧很远。`.ct-repo-dock` 现在按 `min(calc(100% - 2 × --dsh-composer-side-clearance), --dsh-composer-card-max-width)` 收窄并 `margin: 0 auto`，胶囊右缘与输入卡右缘对齐。
- 新增 `test/client.test.js` 用例：外壳与导航（一次一页、`aria-current`、工作区页缺席）、容器在页面而不在外壳、窄面板换行、玻璃变量与 20px 卡片圆角、许可页四套组件；旧的 `.ct-page-inner` / `.ct-columns` / `.ct-col` 断言改成「必须不存在」。测试 191 条。
- `actionButton()` 补上 `key: action`：动作行是用数组传给 `actionRow()` 的，真实 React 里每个按钮都需要自己的 key（此前只有测试用的假 React 掩盖了这一点）。
- 文档：[docs/UI.md](UI.md) 重写（玻璃配方、分页导航、布局与容器查询的坑、许可行、胶囊对齐），[AGENTS.md](../AGENTS.md) 第 14/22 条与验证要求同步，README 的使用与许可两节更新。
- 渲染未验证：静态预览（`temp/preview-build.mjs` + 无头 Chrome，深色 token 取真实主题值）确认了外壳、分页、玻璃、许可页与胶囊对齐；真实 DSH 窗口里的最终观感要刷新页面后确认。

## 1.9.1 — 2026-11-25

- **新增 UI 规范 `docs/UI.md`**：表面层级（页面 base → 卡片 layer-2 → 弹层 layer-3）、间距刻度、圆角、控件高度、卡片三段结构、自绘下拉规则、动效与禁止项、类名映射与检查清单。以后改面板先改规范再改样式。
- **面板改成 960px 两栏栅格**：`.ct-page-inner` 760→960px，新增 `.ct-columns` / `.ct-col`——宽窗两列，左列档位 + 全局规则，右列工作区规则 + 组件管理 + GitHub 登录；按面板自身宽度判断（容器查询 880px，不看窗口宽度），更窄时回落单列。卡片保留 16px 圆角与 16px 间距，档位按钮里的两个比例拆成两行，「自动 80% · 留 20%」在半宽卡里不再被挤成三行。
- **工作区下拉换成自绘 `Select`**：原生 `<select>` 的弹层由系统绘制，深色主题下是浅底 + 从面板继承来的浅字，选项在白底上看不见（只有悬停行显形）。现在是一个触发器按钮 + portal 到 body 的 listbox：`aria-haspopup` / `aria-expanded` / `aria-activedescendant`，↑ / ↓ / Home / End / Enter / Esc 与外部点击、窗口 resize 关闭，和仓库胶囊共用 `placeMenu()` / `useMenuDismiss()` / `useMenuFocus()` / `menuMove()`。
- **仓库上拉菜单重做**：弹层改用 layer-3 玻璃表面（layer-2 与卡片同色，旧菜单读起来就是一行浮着的文字）、accent 混合描边 + 光晕 + 顶部高光、16px 圆角、`0 24px 64px` 阴影；标题行前加 2px accent 竖条，分隔线改成两端淡出的渐变；选项 34px、10px 圆角，悬停/键盘高亮用 accent 淡染，选中项再加左侧 2px accent 竖条与勾选位，「私有」变成 pill 标签；上拉/下拉各一套 140ms 进场。右对齐的胶囊用 `align: 'end'` 定位，菜单右缘与输入卡对齐、朝页面中间展开。
- 胶囊绑定态改用 accent 淡染底与 accent 混合描边；`.ct-select` 展开时描边转选中色、箭头 180° 旋转。
- 测试 190 条（新增两栏结构、自绘下拉两条用例；原有的菜单用例改用 `.ct-menu` 系列类名，并断言旧 `.ct-repo-menu` / `.ct-repo-option` 不再出现在样式表里）。
- 渲染未验证：静态预览（`temp/preview-build.mjs` + 无头 Chrome，深色 token 取真实主题值）确认了两栏落位、胶囊与菜单的层次和右对齐；真实 DSH 窗口里的最终观感要刷新页面后确认。

## 1.9.0 — 2026-11-25

- **设置页搬进左侧栏**：删除 `settings.section` 注册，改为 `sidebar.panellist`（id `compression-tiers`，order 47，五条横线图标）+ `main` 面板，原来那四栏（档位 / 全局规则 / 组件管理 / GitHub 登录）整页搬过去，系统设置里不再出现本插件。面板自己是滚动容器（`.ct-page` + `.ct-page-inner`），不撑高主面板；`dsh.client.inject` 从 settings 换成 layout / sidebar / conversation。
- **新增工作区规则**：左侧栏面板里多一块「工作区规则」——从 `<DSH home>/storages/workspace.json` 读出已注册工作区，选一个就编辑它根目录的 `AGENTS.md`。新增 `src/workspace-rules.js` 与 `GET/POST /compression-tiers/api/workspace-rules`：只认清单里的 id（其它一律 404），写入与全局规则同样归一化、同样 100,000 字符上限，原子替换；**清单为空时整块不渲染**（不是置灰）。
- **仓库胶囊搬到输入框上方**：从 `conversation.session.header.actions` 换到 `conversation.input.dock`。旧位置在新会话里根本不渲染——空会话的标题栏被 `hideChrome` 隐藏，整个 `titleCluster`（含标签行）都不在，所以 1.6.2 起那个 portal 在新会话里无处可挂；dock 在空会话也渲染，正好在输入卡正上方、右对齐。
- **菜单改成上拉**：按 `bottom` 定位（`bottom = viewportHeight - rect.top + 8`），`max-height` 取胶囊上方空间，空间不足 200px 且小于下方时才翻成向下（`data-side='down'`）；不再测量菜单高度，长列表也不会溢出屏幕。
- **菜单观感重做**（社区里常见的 Radix/shadcn 风格）：14px 圆角、6px 内边距、分组标题 11px 加字距、分隔线用 `border-l2`、选项 32px 高 / 9px 圆角、悬停与活动项同一个 token、选中项加粗 + 勾、上拉/下拉各一套 130ms 进场动画（淡入 + 4px 位移 + 0.985 缩放）、`0 18px 44px` 双层阴影。键盘：菜单自己接管焦点，↑ / ↓ / Home / End 移动活动项，Enter / 空格选中，Esc 关闭，`aria-activedescendant` 跟着走。
- 测试 188 条（新增 `test/workspace-rules.test.js` 8 条与上拉/翻向/活动项/侧边栏注册/工作区区块 5 条）。
- 渲染未验证：本机浏览器工具在当前环境不可用，侧边栏面板与上拉菜单只做了结构断言与静态样式核对；真实 DSH 窗口里的最终观感要装上新版、重启 DSH 后刷新页面确认。

## 1.8.10 — 2026-11-24

- **按官方体例重写插件说明**：翻了 DSH 自带的 `references/plugin-details.md`（插件详情规范）和仓库里能拿到的其它插件——官方插件基本是「标题 + 一句话」（`计时服务 — 为其他插件提供延时和周期执行能力。`，17–40 字），第三方里最长的「红利量化」也只有 486 字。上一版（1.8.9）压到 669 字仍然像说明书。
- 现在中文 438 字、英文 971 字符，一段话七句：第一句是整包的定位（插件列表把说明裁成一行，只有这句会露出来），随后按「档位 / 组件 / 仓库 / 四个工具 / 联网与关闭后的变化 / 限制」展开，并补上规范要求的「数据去了哪里」与「关掉插件会怎样」。
- 规范里另外两条也确认过了：详情文档只能是一行图片（`docs/DETAIL*.md` 保持原样），功能与用法一律写在 `meta.description` 里。
- 8.9 的 stage 作废，改用这一版的 stage。

## 1.8.9 — 2026-11-24

- **插件说明重写**：插件页里那段说明原来是 1,343 字（英文 3,190 字符）的一大段流水账——GitHub CLI 讲了两遍、「组件管理」栏出现两次、还留着早已删掉的 1.4.x 仓库面板。先按「五档压缩 / 四个工具 / 全局规则 / 组件管理 / 会话仓库 / 限制」分成六块，中文 669 字、英文 1,668 字符（各减一半）；随后在 1.8.10 里按官方体例进一步压到 438 / 971。
- **显示名改为「压缩分档与工具箱」**（英文 `Compression tiers & toolbox`）：功能早就超出「压缩分档」，包名也是 toolbox；加载器 id、状态目录、工具名都不变。
- `package.json` 的 `description` 从 470 字符压到 235，`keywords` 补 `toolbox` / `ffmpeg` / `github`，npm 搜索页不再是一长串。
- 说明里同步了这几版的新事实：掉线自动重试、已完成归档复用、安装替换失败回滚、会话标题下的仓库选择器。

## 1.8.8 — 2026-11-21

- **修 `EPERM: rename 'staged-bin' -> 'bin'`**：包已经下完、二进制也自检通过，最后一步把暂存目录挪进安装位置时被 Windows 拒了——目录里还有文件被占用（杀毒在扫刚写出的 110 MB `ffmpeg.exe`，或者 `-version` 子进程还没退干净）时，`rename` 会报 `EPERM`。新增 `src/swap.js` 的 `moveIntoPlace()`：先按 200ms→400ms→…→6s 退避重试 7 次，锁还在就改用复制（读不锁、改名才锁），安装照样完成。`src/ffmpeg.js`、`src/components.js`（git / python）、`src/gh.js` 里所有到安装目录的移动都改走它，包括回滚路径。
- **重试不再白下**：下载完成的归档（`<root>/<id>/download/<file>`）现在会被复用——重试时先看它在不在，在就直接解压安装，不重新拉 110+ MB。这条对刚才那种「下完了、装的时候失败」的情况是最直接的救回。
- 测试 176 条（新增 `test/swap.test.js` 6 条：首试成功、锁重试后成功、锁不释放退化为复制、`ENOENT` 早退、跨卷 `EXDEV` 直接复制、错误分类）。

## 1.8.7 — 2026-11-21

- **组件下载掉线自动重试**：以前只有「断点续传」——中断后 `.part` 留在磁盘上，但必须人再点一次「继续下载」。现在 `downloadWithResume` 自己在掉线时重试：默认 3 次（共 4 次尝试），退避 1.5s / 3s / 6s，**每次重试都从 `.part` 的字节偏移继续**（`Range: bytes=N-`），所以哪怕下到 100 MB 掉线也只补差额。gh / ffmpeg / git / python 四套组件共用这一段，一起生效。
- 不会重试的情况：`404` / `403` 这类再试也不会变的回答（`429` / `5xx` / `408` 会重试）、以及已经 `aborted` 的信号（20 分钟超时或人取消）——这两种立刻失败，省掉没有意义的十几秒等待。重试预算用尽后错误信息会带上「(gave up after N attempts)」，`.part` 依然保留，页面照旧给「继续下载」。
- 测试 170 条（新增 4 条：掉线重试并从 `.part` 续传、4xx 不重试、`aborted` 不重试且 `.part` 保留、预算用尽时报出尝试次数）。

## 1.8.6 — 2026-11-21

- **会话头仓库胶囊挪到标题下面**：以前它被 `margin-left: auto` 甩到 View 标签行的最右端，和标题隔着上千像素的空白。现在紧跟标签之后，就在标题正下方、和「对话 / 轨迹」同一行；`margin-top: -4px` 让 24px 胶囊与标签文字基线对齐（由官方 `.tab` 的 -10px 外边距 + 10px 内边距推出，实测偏差 0px）。没有改官方 `titleRow` / `tabs` 的布局——header 高度是桌面窗口 chrome 几何的锚点。
- **胶囊更轻一点**：高度 26 → 24px，圆角胶囊、边距收紧；描边默认 `border-l2`、悬停升到 `border-l3`（深色主题里 l3 比 l2 明显）；展开时箭头旋转 180° 并带 140ms 过渡；标题「仓库」降到 11px，仓库名加 500 字重；`max-width` 260 → 300px，`owner/name` 不再被截断（实测 30 字符名字自然宽度 266px）。
- **下拉菜单加了结构**：顶部一行标题「仓库」，`不使用仓库` 与仓库列表之间有分隔线；选项高度 30 → 32px，选中项名字加粗。仍然只有一份 portal、Esc / 外部点击 / resize 关闭。
- 测试 166 条（新增菜单标题 + 分隔线顺序、胶囊位置两条断言）。
- 渲染验证方式：把官方 `ConversationRoot` 的编译后 CSS 与插件样式表拼成一个静态页，用无头 Chromium 量出胶囊与标签文字中心线 `dy = 0.0px`、无文本截断，并截图核对（`output/capture/`）。真实 DSH 窗口内的最终观感仍需刷新页面确认。

## 1.8.5 — 2026-11-20

- **修复 `github_push` 崩溃**：工具读会话绑定时用的是 `settings.github`（只有 github 块），而 `sessionRepos` 在**顶层** settings 上，于是报 `Cannot read properties of undefined (reading 'session-…')`，工具完全不可用。新增 `src/push-flow.js` 的 `sessionTarget()`（读顶层、缺 map 时返回空串），工具与绑定查询共用；`test/push-flow.test.js` 补回归用例（含旧 settings 没有 `sessionRepos` 的情况）。
- **README 精简**：从 280 行压到 88 行，按「安装 / 使用 / 五档参数 / 智能体工具 / 组件管理 / 全局规则 / 兼容性与限制 / 开发」重排，删掉长论证与重复细节，保留可查的表（档位、四套组件）。
- 测试 164 条。

## 1.8.4 — 2026-11-20

- **用户输入优先于主动压缩**：`compression_compact` 排队后，如果人在 AI 结束本轮之前就发了消息，以前只在「压缩正在跑」时才认这条输入，排队中的任务会照样执行，并在你的问题后面再补一句「继续未完成任务」。现在任何一条真人消息都会取消排队中的压缩，并阻止续跑消息；已经开始的压缩不会被中断，但结束后同样不再注入续跑。真人消息永远按正常轮次处理，不会被压缩流程丢弃。
- 新增 `test/manual-compact.test.js`（7 条）：排队 → 轮次结束 → 压缩 + 续跑；重复请求拒绝；`aborted` 丢弃；结束前用户发言取消；压缩中用户发言只取消续跑；宿主已按阈值压缩时不重复压缩但仍续跑；工具名与引擎解析。共 164 条。

## 1.8.3 — 2026-11-20

- **一个组件只说一次「没有」**：ffmpeg 行的标题现在就是 `ffmpeg / ffprobe`（它覆盖的两个二进制），所以两个都没装时只有一行「ffmpeg / ffprobe　未安装」，不再在下面补「ffmpeg / ffprobe　未找到」——「未安装」和「未找到」说的是同一件事。
- 只缺一个时仍然保留那一行（例如 `ffprobe　未找到`），因为此时状态行说的是「未完成，可续传」而不是「未找到」，两者不同义。
- 测试：改「都没有时不另列缺失行」用例，共 157 条。

## 1.8.2 — 2026-11-20

- **ffmpeg 一行不再三重否定**：整行已经写着「未安装」，下面又列「ffmpeg 未找到」「ffprobe 未找到」，同一件事说三遍。现在找到的二进制各自一行（带来源、版本、路径），所有缺的合并成一行「ffmpeg / ffprobe　未找到」；只缺一个时那一行就只写缺的那个。
- 测试：新增「两个二进制都缺只出现一行」用例，共 157 条。

## 1.8.1 — 2026-11-20

- **ffprobe 不再消失**：ffmpeg 那一行固定列出 `ffmpeg` 与 `ffprobe` 两个二进制，缺哪个就显示「未找到」，不再因为整对都没装就把副行整个省掉。
- **「仍要下载」改为「重新下载」**（`downloadKeep`）：PATH 里已有系统副本时，按钮文案说明的是「再装一份托管版」，不是「坚持要装」；英文同步改为 `Download again`。
- **面板底部不再留空**：状态行是空的（`ct-status` / `ct-note` 无内容）时直接收起，档位面板与规则面板底部原来会多出约 30px 的空白（网格 `gap` + 预留的 18px 行高），现在没有消息就不占位。
- 测试：`test/component-rows.test.js` 覆盖「缺一个二进制仍列两行」与「未找到」；`test/client.test.js` 覆盖 `toolsNotFound` 副行与空状态收起的样式规则；共 156 条。

## 1.8.0 — 2026-11-21

- **「音视频工具」改成「组件管理」**：设置页最后一栏不再只管 ffmpeg，而是把四套托管组件放在一栏里——GitHub CLI、git、ffmpeg/ffprobe、Python。每一行都长一样：名称 + 钉住的版本 + 实际用的版本 + 状态（未安装 / 未完成可续传 / 下载中 / 已安装 / 系统已安装 / 下载失败 / 当前系统不可用）+ 实际二进制路径 →「下载」「重新检测」一行两个按钮。原来的 GitHub CLI 下载行与「下载位置」面板都并进这一栏。
- **新增 `git` 与 `Python` 的托管下载**：新增 `src/components.js`，钉住 MinGit `2.56.1`（`MinGit-2.56.1-64-bit.zip` / `-arm64.zip`）与 python-build-standalone `3.11.18+20261110`（`...-x86_64-pc-windows-msvc-install_only.tar.gz`，URL 里的 `+` 保持 `%2B`）。同样是 HTTP Range 续传、解压后先在临时目录跑一次 `--version` 自检、再原子换上整棵目录（失败回滚），最后把 `<root>/git/cmd`、`<root>/python`、`<root>/python/Scripts` 插到本进程 PATH 最前。
- **新的拖放区**：安装的解包/暂存目录放在 `<root>/.staging/<id>`，不再放在组件目录里——否则「把暂存的树 rename 成 `<root>/<id>`」会踩到自己的父目录。
- **「下载位置」并入同一栏**：仍然是 `settings.json` 的 `toolsPath`（空 = `<DSH home>/compression-tiers`），仍然只接受绝对路径、下载中 409、目标已存在预检拒绝、跨卷 `EXDEV` 退化为复制后删除、支持半迁移重试。变化是迁移现在整体搬**四个**组件（`gh` / `git` / `ffmpeg` / `python`），PATH 里的旧目录也一并换掉。
- **GitHub 栏只留登录**：`GitHub CLI` 面板改名为 `GitHub 登录`，只剩账号状态、`gh auth login --web` 设备码、复制/打开/取消与网络体检；二进制的下载与检测搬到组件管理栏。
- **接口**：新增 `GET /compression-tiers/api/components`（返回 `root` 与四行 `components`，每行 `id/name/version/toolVersion/state/supported/ready/managed/system/path/percent/error/running/tools`）与 `POST` `{"id":"git","action":"download"}`（202 + 刷新的列表，未知 id 返回 400）。四行的映射放在新增的 `src/component-rows.js`，与宿主服务解耦、可单独测试。
- **共享按钮标准的范围扩大**：`downloadControl()` 与 `actionButton()` 现在服务四行而不是两个面板；按面板分裂的标签键（`ghDownload` / `toolsInstall` …）继续禁止回归，`toolsPathTitle` / `ghTitle` / `ghPathLabel` / `toolsLoadFailed` 等旧键随面板合并删除，`ghPathLabel` 由共享的 `pathLabel` 取代。
- 测试：新增 `test/components.test.js`（资产钉住、`git --version` / `Python 3.11.18` 解析、PATH 检测、状态 missing/installed/system/partial、PATH 前插去重、未知组件与无托管构建的早退）与 `test/component-rows.test.js`（四行顺序、state→ready/managed/system/running 映射、ffmpeg 双二进制、缺失状态丢行）；`test/client.test.js` 按新面板重写组件、位置与登录用例；`test/tools-path.test.js` 覆盖四组件迁移，共 154 条。

## 1.7.1 — 2026-11-20

- **按钮统一成一套标准**：以前每个面板各自拼 `<button class="ct-save">`，GitHub CLI 与音视频两栏越改越不像（一个把状态文字塞进按钮行、一个把工具列表插在按钮上方）。现在所有动作按钮经 `actionButton()` 渲染：基础类 `ct-btn`（30px 高、`0 12px` 内边距、10px 圆角），主操作只多一个 `ct-btn--primary`（选中色描边 + 模块底色），尺寸、字号、间距、禁用态、焦点圈完全一致；旧的 `ct-save` 删除。
- **两个下载面板同构**：「下载」与「重新检测」在 GitHub CLI 和 ffmpeg/ffprobe 两栏里位置、顺序、样式都一样——状态行 → 进度条 → 路径/错误行 → 一行两个按钮（下载在左、重新检测在右），按钮只放在 `ct-actions` 行里，状态文字另起一行。
- **共享状态与标签**：新增 `downloadControl()`，两个面板用同一套规则算出状态文案与按钮标签（`downloadIdle` / `downloadKeep` / `downloadContinue` / `downloadRetry` / `downloadRunning` / `downloadDone` / `downloadUnsupported`、`stateMissing` / `statePartial` / `stateFailed` / `stateSystem`、`probe`），删掉 `ghDownload`、`ghProbe`、`ghInstalled`、`toolsInstall`、`toolsProbe`、`toolsDownloading`、`toolsUnsupported`、`toolsLoading` 等按面板分裂的副本；PATH 里只有系统副本时两边都显示「仍要下载」且可点。
- 测试：新增四个按钮一致性用例（类名、标签键、禁用态、行内顺序、PATH-only 强制下载、运行中的进度），共 135 条；`test/client.test.js` 同时断言按面板分裂的标签键不会回归。

## 1.7.0 — 2026-11-19

- **统一下载位置**：`gh` 与 `ffmpeg` / `ffprobe` 不再各自找目录，两套托管文件共用一个根目录 `<toolsPath>`（`gh` 在 `<toolsPath>/gh`，ffmpeg 在 `<toolsPath>/ffmpeg`）。`settings.json` 新增 `toolsPath`；留空即默认 `<DSH home>/compression-tiers`，与 1.6.x 的两个目录完全一致，升级不搬动任何文件。
- **可迁移**：设置页新增「下载位置」面板（绝对路径输入 + 「迁移」+「恢复默认」）。迁移整体搬两棵目录、写完 `settings.json`、并把本进程 PATH 里的旧 `bin` 目录换成新的。规则：只接受绝对路径；下载进行中返回 409；目标已有同名组件时预检拒绝（什么都不动）；跨卷 `rename` 失败（`EXDEV`）退化为复制后删除；「搬一半失败」可以重试补完。接口 `GET/POST /compression-tiers/api/tools`。
- **新模块** `src/tools-path.js`：`defaultToolsPath` / `parseToolsPath` / `normalizeToolsPath` / `resolveToolsPath` / `toolsStatus` / `migrateTools`。`src/gh.js` 与 `src/ffmpeg.js` 的首个参数从 DSH home 改为共享根目录，并新增 `ghDownloadRunning` / `ffmpegDownloadRunning` 供迁移前检查。
- **设置页不再写说明文**：删掉页面 intro、档位点评、规则/GitHub/音视频三个面板的说明段、`ghToolNote` 与设备码操作说明，界面只留控件标签、当前值、路径与错误信息；这类文字写进 `AGENTS.md`（新增第 15 条）。
- **按钮常显**：设备码「复制验证码」/「打开授权页」/「取消登录」三个按钮不再按条件渲染，空闲时照常显示并置灰，原因写在 `title`（`AGENTS.md` 新增第 16 条）。下载位置的两个按钮同样常显。
- **测试**：新增 `test/tools-path.test.js`（默认根、绝对路径校验、整体迁移、目标已存在预检、下载中 409、`EXDEV` 回退、半迁移重试）；`test/store.test.js` 覆盖 `toolsPath` 归一化；`test/client.test.js` 覆盖三个常显按钮、下载位置面板的禁用态与「说明段键已删除」；共 131 条。

## 1.6.4 — 2026-11-19

- 会话头仓库选择器不再用原生 `<select>`：原生弹层是系统白底，且会继承胶囊的浅色文字，几乎看不见选项。改成自绘深色弹层（portal 到 `document.body`、`position: fixed` 锚在胶囊下方）：主题底色、圆角、阴影、`max-height` 滚动；每行 30px，左侧勾选位、名称省略、右侧「私有」标记；第一行固定「不绑定（用 git remote）」，已绑定但列表里没有的仓库仍保留。
- 交互：点胶囊开关弹层；点外部、按 Esc、窗口缩放都会关闭；`aria-haspopup` / `aria-expanded` / `role=listbox` / `role=option` 齐备。
- 测试改成断言胶囊按钮与弹层选项（含退役仓库、私有标记、禁用态），不再依赖原生 select。

## 1.6.3 — 2026-11-19

- 修复会话头胶囊**没有样式**的问题：样式表以前是作为设置页里的 `<style>` 渲染的，只有打开过设置页才生效，于是首屏的胶囊按 SVG 默认 300×150 撑爆了标签行。现在插件加载时就把 `style[data-compression-tiers]` 注入 `document.head`，卸载时移除；设置页不再自带 `<style>`。
- 测试：新增断言样式表在 `apply` 阶段注入且包含胶囊规则，设置页树里不再有 `<style>`。

## 1.6.2 — 2026-11-19

- 会话头的在线仓库选择器改成**标题下方 View 标签行右侧**的胶囊控件：仓库图标 +「仓库」标签 + 当前 `owner/name`（未绑定显示「未绑定」）+ 箭头；有绑定时用选中色描边，悬停/聚焦有反馈，长名字省略。官方 header 会裁剪标题旁的动作（`.titleCluster { overflow: clip }`），所以胶囊通过 React portal 挂到 `[data-conversation-tabs]` 所在行的末尾；没有标签行（少于两个 View）时退回标题旁内联显示。
- 原生 `<select>` 仍铺在胶囊上负责键盘与选择行为；原来的裸下拉与灰色提示文字被这层外观替换。

## 1.6.1 — 2026-11-19

- **包名改为 `dsh-harness-toolbox`**：功能已经不止压缩（全局规则、`gh` 管理、`github_push`、会话发布仓库、ffmpeg/ffprobe），旧名不再贴切。加载器行 id（`compression-tiers`）、状态目录、工具名都不变；bundle 名就是包名，所以升级要在插件页移除旧条目再添加本目录。
- **npm 发布改走暂存**：npm 已对 2FA-bypass token 关闭直接发布，`npm publish` 会被拒；改为 `npm stage publish`，再由维护者在 npmjs.com 的 Staged Packages 或 `npm stage approve <id>` 完成 2FA 审批。旧名下的 `0.0.0-stage` 占位版本不再使用。
- 音视频面板在状态还没读到时不再误报「当前系统没有托管版」，改为「读取中…」；只有平台确实没有托管源时才显示不可用。

## 1.6.0 — 2026-11-19

- **兼容新运行时**：`engines.dsh` 从钉死的 `0.2.2-rc.3` 放宽为 `>=0.2.2-rc.3 <0.3.0`，`0.2.2-rc.5` 不再报「不兼容」；用 Node 自带 semver 验证过 rc.3 / rc.5 满足、0.3.0 拒绝。
- **会话发布仓库**：会话标题右侧新增「仓库」选择器，按持久会话 id 把当前会话绑到某个在线仓库（`settings.json` 的 `sessionRepos`，最多 200 条）。绑定后 `github_push` 默认推到 `https://github.com/<owner/name>.git`——只换推送目标，不克隆、不切分支、不改工作区。列表来自 `GET /api/github/online`（`gh repo list --limit 100`，客户端缓存 5 分钟，未安装/未登录/网络不通分别说明），绑定接口是 `GET/POST /api/github/binding?session=…`。
- **音视频工具管理**：设置页新增「音视频工具」面板，检测 `ffmpeg` / `ffprobe`（托管版优先、再看 PATH），显示两者版本与路径；可从 gyan.dev 下载 Windows essentials 构建（约 110 MB，HTTP Range 断点续传、20 分钟超时），解压后先跑 `-version` 自检暂存副本再原子替换 `bin` 目录、失败回滚，最后插到本进程 PATH 最前。接口 `GET/POST /api/ffmpeg`。
- 新模块 `src/ffmpeg.js`；`src/gh.js` 增加 `listRepos` / `parseRepoList` 并把 `runCommand` / `extractArchive` 导出复用；`src/http.js` 增加 `queryParam`；`src/store.js` 增加 `sessionRepos` 归一化（`normalizeRepoName` / `normalizeSessionRepos`）；`src/push-flow.js` 的 `pushFlow` 新增 `target`（URL 作为远端时不取仓库快照）。
- 客户端：新增会话头 `conversation.session.header.actions` 注册（id `compression-repo`，order 60）与设置页音视频面板、对应 zh/en 文案与样式。
- 测试：新增 `test/ffmpeg.test.js`、`test/http.test.js`，并补 `parseRepoList` / `listRepos`、`sessionRepos` 归一化、`pushFlow` 的 `target` 与报告文案、设置页音视频面板与会话头选择器；共 113 条。

## 1.5.1 — 2026-11-19

- **设置页不再有仓库**：删掉「默认仓库」输入框、仓库状态行、推送 / 建仓 / 查看按钮与仓库路径的保存动作。GitHub 这一栏只剩 `gh` 的安装、登录与网络体检；发布只走 `github_push` 工具。
- 接口收敛：`/api/github` 只保留 `download` / `login` / `cancel`，`configure` / `push` / `create` / `view` 下线；`GET /api/github/repo` 删除；网络体检固定在本插件检出目录上跑（只为读 git 的 `http.proxy`）。
- 设置里删掉 `github.repoPath`（升级后下一次写入即清掉），`resolveRepoPath` 一并移除；`github_push` 的目录选择变成「显式 `path` → 本会话工作目录」，不再有配置兜底。
- 测试同步：`test/push-flow.test.js` 覆盖「显式 → 会话、无兜底」，`test/store.test.js` 断言 `repoPath` / `repos` 从内存与磁盘上一起消失；共 92 条。

## 1.5.0 — 2026-11-19

- **删掉左侧栏「仓库」面板**：官方「变更请求与工作树」bundle 已经在管仓库与工作树 UI，自建面板与它重复。移除 `sidebar.panellist` / `main` 两个注册、面板组件与图标、`repos*` 文案、`GET /api/github/repos` 路由和 `configure` 的 `repos` 字段（现在返回 400 说明已下线）。
- **发布能力改成工具 `github_push`**：默认推本会话的工作目录（`workingDirectory`），其次设置页的「默认仓库」，可用 `repo` 指定绝对路径。内部固定走「网络体检 → 密钥扫描 → 60 秒超时的 push → 失败分类 + 待推列表」，命中密钥时阻止并提示可 `force`。
- 新模块 `src/push-flow.js`：`resolvePushCwd` / `pushFlow` / `pushReportText`，设置页的 `push` 动作与工具共用同一段流程，安全规则不会两边不一致。
- `github.repos` 从状态与归一化里移除（升级后下一次写入即清掉旧字段）；`push`/`create`/`view` 的 `repo` 参数改为接受任意存在的绝对目录。
- 设置页 GitHub 一节补一句说明：那一栏只推默认仓库，工作区发布交给 `github_push`。
- 新增 `test/push-flow.test.js`（目录解析、密钥拦截与放行、失败分类、报告文案、无仓库早退）。

## 1.4.1 — 2026-11-19

- **面板不再有隐式仓库**：列表为空就是空面板，不会再自动出现插件自己的检出目录（之前那份兜底确实容易让人以为「没填路径也能推」）。github.repos 只装你显式添加的仓库。
- 「默认仓库」只服务设置页那一节和单仓库动作；设置页推送现在显式带上它自己的路径。

## 1.4.0 — 2026-11-18

- **左侧栏「仓库」面板**（`sidebar.panellist` id `compression-repos` + `main`）：每个仓库独立成行，各自推送；多个 agent 同时推不同仓库时不再互相覆盖全局路径。
- `github.repos`：绝对路径数组，按平台去重；列表为空时回落到插件自己的检出目录。设置页那一项改为「默认仓库」，只作兜底。
- 新增 `GET /api/github/repos`；`configure` 接受 `repos` 数组并校验目录存在；`push` / `create` / `view` 接受 `repo` 参数，且只接受配置列表内的路径（否则 400）。
- 面板沿用密钥扫描：命中即阻止，行下会出现「仍然推送」按钮（带 `force`，只作用于该仓库）。

## 1.3.1 — 2026-11-18

- **推送前密钥扫描**：`scanSecrets` 检查将被发布的文件——文件名（`.env`、`keys.json`、`*token*.txt`、`*.pem`、`id_rsa`）和内容（GitHub / OpenAI / AWS / Slack 令牌、私钥头、`token = "…"` 这类赋值）。命中时设置页阻止推送并列出 `文件:行`，人工确认后可以「仍然推送」。
- `npm run check:secrets` 与 CI 复用同一扫描，终端里的推送也能在 CI 被拦下。
- CI 覆盖 Windows 与 Linux（前者是主要开发平台）。
- 发布规范：补本文件，按版本打 tag。

## 1.3.0 — 2026-11-18

- **网络体检**：DNS、直连 443、对 `https://github.com/` 的 HEAD、代理端口分层探测，结论为 `direct` / `proxy` / `proxy-dead` / `blocked`。只有 HTTPS 成功才算可达——被污染的解析结果照样能完成 TCP 握手。
- **代理**：优先级为显式设置 → git `http.proxy` → 系统代理；push 时用 `-c http.proxy=…` 注入，不改全局配置。
- **推送看门狗**：60 秒硬超时，超时结束整棵进程树（`taskkill /T /F`），并设 `GIT_TERMINAL_PROMPT=0`、`GCM_INTERACTIVE=never`；失败按 DNS / 网络代理 / 认证 / 非快进 / 仓库不存在分类，回带未推提交列表。
- **仓库**：快照（本地/远端 HEAD、待推、未提交）、路径可配置、建仓（默认私有，需二次确认）、`gh repo view`。
- **认证**：`gh auth status --json hosts` 读取 scopes，缺 `repo` scope 时提前提示。

## 1.2.1 — 2026-11-18

- 把 `@deepseek-ai/dsh-home-paths`、`@deepseek-ai/dsh-tools` 声明为可选 `peerDependencies`：以本地目录链接（linked root）方式安装时，DSH 的解析层靠 peer 声明把宿主导入路由到运行时实现；缺声明会导致 Host 半区导入失败、插件不激活。

## 1.2.0 — 2026-11-18

- 合并 GitHub CLI 管理：固定 `gh 2.76.2`、断点续传下载、解压后探测暂存副本再原子替换（失败回滚）、PATH 检测与托管插前、`gh auth login --web` 设备码登录；新增 `/compression-tiers/api/github` 与 `/auth` 路由和设置页面板。

## 1.1.1 — 2026-11-17

- 设置页文案精简：档位说明改为一句话，删除主动压缩说明段，规则面板文案缩短。

## 1.1.0 — 2026-11-17

- 合并全局规则编辑：`src/rules.js` 与 `/compression-tiers/api/rules`，设置页规则面板，系统提示带最新 2,000 字符摘要；`src/store.js` 增加原子文本写入。

## 1.0.0 — 2026-11-17

- 从 `homerdsh-workbench` 拆出的独立插件：五档上下文压缩、`compression_tiers` / `compression_context` / `compression_compact` 三个工具、把档位同步进预设隔离域的 `compaction-basic` 引擎、设置页。

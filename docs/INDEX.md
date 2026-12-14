# 文档索引

> 本页是 `/docs` 的唯一入口，也是 [AGENTS.md](../AGENTS.md) 分页索引的落地清单。新增、删除或移动文档时必须同步更新本页——契约门禁（`npm run check:instructions`）会检查每个分页是否登记在这里。

## 目录

- [阅读路线](#阅读路线)
- [文档清单](#文档清单)
- [文档规范](#文档规范)
- [维护规则](#维护规则)
- [仓库根文件](#仓库根文件)

## 阅读路线

- 初次接触：先读 [README](../README.md)，再读 [使用](USAGE.md) 与 [五档参数](LEVELS.md)。
- 改档位或预设同步：读 [五档参数](LEVELS.md)，逐条断言在 [VERIFY.md](VERIFY.md#按改动面)。
- 改面板、dock 行或皮肤：读 [界面总览](INTERFACE.md) 与 [UI 规范](UI.md)。
- 改工具或控制面：读 [十二个智能体工具](TOOLS.md)，机制细节在 [WEB-COMPUTER.md](WEB-COMPUTER.md) 与 [MEDIA.md](MEDIA.md)。
- 改本地模型或组件：读 [本地模型与托管推理](MODELS.md)、[七套托管组件](COMPONENTS.md)。
- 排查与运维：读 [兼容性与限制](COMPAT.md)、[升级与回退](UPGRADE.md)、[本地备份](BACKUP.md)、[会话回收站](SESSION-PURGE.md)。
- 改契约或验收：先读 [AGENTS.md](../AGENTS.md)，全文在 [FACTS.md](FACTS.md) / [CONSTRAINTS.md](CONSTRAINTS.md) / [VERIFY.md](VERIFY.md)。
- 查历史：逐版本 [CHANGELOG.md](CHANGELOG.md)，1.0 – 2.10.1 归档在 [HISTORY.md](HISTORY.md)。

## 文档清单

| 文档 | 内容 |
| :--- | :--- |
| [使用](USAGE.md) | 面板七个分页、Key 管理与生图、全局与工作区规则、记忆（自动召回 / 受控捕获 / 提案制整理）、本地备份、可导入包、会话回收站 |
| [五档参数](LEVELS.md) | 五档数值、阈值公式、点一下写进哪里、压缩余量与按路由覆盖、验证口径 |
| [本地模型与托管推理](MODELS.md) | 三行本地模型、下载端点顺序、两个 provider、启动参数与窗口、流式超时、思考档、实测 |
| [七套托管组件](COMPONENTS.md) | 组件来源与钉住版本、下载与安装规则、下载根迁移、接口与边界 |
| [界面总览](INTERFACE.md) | 三张预览图、上下文试管与 dock 行、用量看板、推理滑块、皮肤与主题美术、实现要点 |
| [十二个智能体工具](TOOLS.md) | 十二个启用工具一览（另 `computer_use` 冻结）、压缩三件、发布、记忆四件、控制面边界、`media`、`image_generate` |
| [兼容性与限制](COMPAT.md) | 运行环境、档位与窗口、宿主平面、网络与下载源、各功能已知限制、备份与恢复口径 |
| [升级与回退](UPGRADE.md) | 升级方式、设置迁移、按版本要做什么、卸载、镜像滞后 |
| [UI 规范](UI.md) | 面板、输入框上方那一行与自绘弹层的规范（表面层级、配色皮肤、栅格、卡片、下拉、动效、检查清单） |
| [Web 与电脑](WEB-COMPUTER.md) | Web 测试与 Windows 电脑控制（CDP / UIA 机制、租约与急停、审计；电脑控制自 3.21.0 冻结） |
| [媒体](MEDIA.md) | 视频 / 在线视频 / GIF / 字幕 / 音频（参数、四种取帧方式、字幕与转写、缓存、边界） |
| [本地备份](BACKUP.md) | 备份内容、默认路径与保留策略、快照结构、恢复步骤、安全限制与接口 |
| [会话回收站](SESSION-PURGE.md) | 两步删除的语义、删什么与不删什么、孤儿会话、安全闸门、接口与上游署名 |
| [事实来源](FACTS.md) | 唯一来源、阈值公式、皮肤、记忆、许可、控制、备份、Web / 桌面、媒体、回收站 |
| [工程约束](CONSTRAINTS.md) | 工程约束第 1–31 条全文（完整表述、边界与例外） |
| [验证要求](VERIFY.md) | 逐条断言点、临时目录约束、按改动面的用例矩阵与 live 用例口径 |
| [更新日志](CHANGELOG.md) | 逐版本变更记录与 tag |
| [历史归档](HISTORY.md) | 1.0 – 2.10.1 的逐条变更记录 |
| [插件详情（中文）](DETAIL.zh.md) / [详情（英文）](DETAIL.md) | 插件管理器详情页（目录 + 正文 + 三张图） |
| [English README](README.en.md) | 英文版说明（与 README 同章节顺序，链接从 `docs/` 出发） |
| [screenshots/](screenshots/) | README、详情页与 [界面总览](INTERFACE.md) 共用的三张截图（离线渲染舞台产物，示例内容为虚构） |

## 文档规范

1. 每篇文档以 `# 标题` 开头，紧随 `## 目录` 与 TOC 链接列表；TOC 只列 `##` 一级。
2. 长内容按主题拆分到 `/docs`，单页聚焦一个主题，避免超过约 200 行。
3. 标题层级不跳级；代码块标注语言；路径、命令、键名、设置字段使用行内代码。
4. 引用仓库内文件时使用相对链接，例如 [`src/levels.js`](../src/levels.js)；跨页引用带锚点，例如 [VERIFY.md#按改动面](VERIFY.md#按改动面)。
5. 中文文案与全角标点优先；专有名词、包名、工具名保持原文。
6. 文档里的比例、端口、版本号、设置键必须与代码一致：改代码时同一次提交里改文档。

## 维护规则

- 新增文档：在「文档清单」登记表格行，在 [AGENTS.md](../AGENTS.md) 的「分页索引」挂一条指针（注意字节预算 ≤ 32,768），然后跑 `npm run check:instructions`。
- 删除文档：清理本页条目、其它文档里的失效链接与锚点，以及 AGENTS.md 的对应指针。
- 重命名文件：用 Git 记录重命名，修正所有引用；`docs/INDEX.md` 是门禁的登记处，漏改会直接失败。
- 修改档位比例、端口、组件版本、设置键或工具名：必须检查并更新对应的分页文档与用例。
- 契约（[AGENTS.md](../AGENTS.md)）只放全局性、战略性内容；实现细节、逐条理由与逐版本历史一律进 `/docs`。

## 仓库根文件

- [AGENTS.md](../AGENTS.md)：顶层契约（范围、一句话事实来源、30 条硬约束、验证入口、指令文件预算与门禁）。
- [README.md](../README.md)：安装、功能、目录结构、文档入口、工程约束、许可。
- [LICENSE](../LICENSE)、[NOTICE](../NOTICE)、[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)：GPL-3.0 全文、衍生作品署名与修改说明、上游及其吸收项目的完整声明。
- [package.json](../package.json)：清单（`engines.dsh`、`files` / `exports`、版本号）。
- [index.js](../index.js) / [client.js](../client.js)：Host 与客户端两个半区。
- [src/](../src/)：档位、预设同步、规则、记忆、组件、模型、备份、发布、控制面等模块。
- [vendor/obsidian-prism/](../vendor/obsidian-prism/)：移植的 UMD 模块（`vial-core.js`，上游 `1.0.8-beta.1`）。
- [locale/en.json](../locale/en.json)、[locale/zh.json](../locale/zh.json)：插件管理器元数据与描述。
- [scripts/check-secrets.mjs](../scripts/check-secrets.mjs) 与 [scripts/check-instructions.mjs](../scripts/check-instructions.mjs)：`npm run check:secrets` / `check:instructions` 的 CLI 入口。
- [scripts/stage/](../scripts/stage/)：离线渲染舞台（抽出 CSS、跑组件树、无头截图；随 scripts 发布，运行时不加载）。
- [test/](../test/)：`node:test` 单元测试与 manifest / 契约规范检查。

<div align="center">

<img src="icon.svg" width="88" height="88" alt="压缩分档与综合工作台" />

# 压缩分档与综合工作台 · dsh-harness-toolbox

**为 DeepSeek Harness 打造的五档上下文压缩与综合工作台**

五档压缩 · 上下文试管 · 本机用量看板 · 本地模型与七套托管组件 · 规则 / 记忆 / 备份 / 发布 · 十二个智能体工具

[**简体中文**](README.md) | [**English**](docs/README.en.md) · [**文档索引**](docs/INDEX.md) · [**更新日志**](docs/CHANGELOG.md) · [**问题反馈**](https://github.com/Homer4033/dsh-harness-toolbox/issues) · [**npm 包**](https://www.npmjs.com/package/dsh-harness-toolbox) · [**插件详情**](docs/DETAIL.zh.md)

<p>
  <a href="https://www.npmjs.com/package/dsh-harness-toolbox"><img src="https://img.shields.io/npm/v/dsh-harness-toolbox?style=flat-square&color=3186ff&label=npm" alt="npm version" /></a>
  <img src="https://img.shields.io/badge/Version-3.24.1-0f172a?style=flat-square" alt="Version 3.24.1" />
  <img src="https://img.shields.io/badge/DSH-0.2.2--rc.3%20~%200.4.0-1e293b?style=flat-square" alt="DSH runtime range" />
  <a href="https://github.com/Homer4033/dsh-harness-toolbox/actions"><img src="https://img.shields.io/github/actions/workflow/status/Homer4033/dsh-harness-toolbox/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" /></a>
  <img src="https://img.shields.io/badge/Tests-553%20passing-16a34a?style=flat-square" alt="553 tests passing" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-2563eb?style=flat-square" alt="License: GPL-3.0" /></a>
  <a href="./NOTICE"><img src="https://img.shields.io/badge/Attribution-Required%20(NOTICE)-8b5cf6?style=flat-square" alt="Attribution Required" /></a>
</p>

<img src="docs/screenshots/hero.png" width="100%" alt="对话里的上下文试管浮窗与输入框上方的仓库胶囊（深空黑曜配色）" />

<sub>以上画面由离线渲染舞台直接运行本仓库前端源码截图，示例会话、仓库与数字均为虚构。</sub>

</div>

> **非官方项目与商标免责声明 (Non-Affiliation Disclaimer)**
>
> 本项目是独立的开源 DSH 插件，与 DeepSeek 无隶属、赞助或官方背书关系。
> 界面概念与移植脚本来自 [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism)（GPL-3.0-only）；原作者与该项目不因此为本项目背书。

## 目录

- [为什么用它](#为什么用它)
- [快速开始](#快速开始)
- [当前功能](#当前功能)
- [目录结构](#目录结构)
- [文档](#文档)
- [工程约束](#工程约束)
- [许可与致谢](#许可与致谢)

## 为什么用它

DSH 自带一套上下文压缩、规则、记忆与工具面，但每次都要手写配置、也看不见上下文在什么时候被改写。本插件把这些收进一个面板，并补上官方没有的几块：能点一下生效的五档压缩、看得见的上下文试管与本机用量、本地模型进模型选择器、七套组件一个托管根目录、会话回收站与本机备份。

- 不改宿主的压缩算法，也不碰宿主平面上的 `compaction-basic` 行，只通过官方 slot、官方投影与预设隔离域工作。
- 面板只用官方主题 token 与自有控件，不引入 Host 的 Client 包；下拉、菜单、按钮全部自绘。
- 托管副本只插本进程 PATH，不写系统环境变量；移植的 UMD 模块走同源脚本路由，按需加载。

## 快速开始

要求 **Node.js `^24.22.3 || >=26.13.1`**、DSH 运行时在 **`0.2.2-rc.3`（含）到 `0.4.0`（不含）** 之间（`package.json` 的 `engines` 声明，加载器据此拒绝不兼容版本；0.3.0 的 alpha / rc / 正式版都在范围内）。

1. DSH → **插件 → 添加插件**，输入包名 `dsh-harness-toolbox`（要锁版本就写 `dsh-harness-toolbox@3.24.1`）；
2. 安装完成后打开新会话 → 左侧栏出现 **压缩分档** 面板；
3. 面板第一页就是五个档位按钮，选一个即可。

也可以在会话里让智能体用 `plugin_manager` 安装这个包名。安装与启用都交给 DSH，**不要手改** profile 的 `package.json` / `cordis.patch.yml`。

- **从本地目录安装**（开发者）：`git clone https://github.com/Homer4033/dsh-harness-toolbox.git`，然后在插件页选择这个目录。
- **升级与回退**：大部分版本升级后不需要任何操作，需要留意的迁移见 [docs/UPGRADE.md](docs/UPGRADE.md#按版本要做什么)。
- **镜像滞后**：插件页装不到刚发布的版本时，先 `npm view dsh-harness-toolbox version` 确认线上版本，再等镜像同步或换 registry。

安装是否成功以插件页的 `application` 结果和新会话里的面板 / 工具为准，不以日志或下载进度推断。

## 当前功能

- **五档压缩，点一下写进去**：`gentle` / `light` / `standard` / `aggressive` / `max`，选中即同步进所有已挂载的预设压缩引擎并留档，不重启。见 [五档参数](docs/LEVELS.md)。
- **看得见的上下文**：输入框上方的试管实时显示占用，液面是 `已用 / 窗口`，刻度是压缩阈值；点开能读三段构成与距阈值，官方模型菜单里还多一条推理滑块。见 [界面总览](docs/INTERFACE.md)。
- **空白会话的本机用量看板**：第一条消息之前浮起 26 周活跃轨迹与模型用量，数据只读宿主自己写的会话缓存。
- **本地模型进 DSH 的模型选择器**：三行 GGUF / diffusers 下载 + 托管的 `llama-server`，注册 `local-llama` 与 `local-qwen4` 两个 provider，「测试对话」走官方 `ctx.llm.stream`。见 [本地模型](docs/MODELS.md)。
- **七套组件一个根目录**：GitHub CLI、git、ffmpeg / ffprobe、Python 与 uv 都能检测系统 PATH 副本或下载托管版，ComfyUI 与 ComfyUI MCP 是两棵源码树；断点续传、自检后原子替换、失败回滚，整个根目录可迁移。见 [七套托管组件](docs/COMPONENTS.md)。
- **规则只有一份**：全局规则写 `<DSH home>/AGENTS.md`，工作区规则写各工作区根目录那份 `AGENTS.md` 里开头一个受管块，插件不复制、不缓存。
- **项目记忆：自动召回 + 提案制整理（3.23.1）**：每回合一次有界、失败放行的自动召回（标为不可信历史线索，注入 user-role 上下文而不是系统规则），本地 BM25 混合检索，派生项目页与严格索引预算；`memory_dream` 只产提案且显式决定才落 tombstone，AI 不再自动删除原始条目；可选后台捕获默认关闭。见 [使用](docs/USAGE.md#记忆)。
- **备份、导出与回收站**：每轮增量会话副本 + 自动整树快照（默认 24 小时，放在 DSH home 之外）、可导入包导出、两步删除会话。见 [使用](docs/USAGE.md)。
- **一条发布入口**：`github_push` 体检 → 密钥扫描 → 60 秒超时推送 → 失败分类，输入框上方的仓库胶囊决定当前会话推到哪里。
- **Key 管理与生图（3.24.0）**：独立 Key 管理页用 Windows DPAPI 加密保存 OpenAI 兼容的 Key / Base URL / 模型，列表只显示末 4 位；新增 `image_generate` 工具调用 `/images/generations`，保存图片并返回路径 / 附件，错误不回显密钥。见 [使用](docs/USAGE.md#key-管理与生图) 与 [智能体工具](docs/TOOLS.md)。
- **十二个智能体工具**：压缩、发布、记忆、Web / 应用内测试、媒体与生图，共用一个控制租约与急停；桌面控制自 3.21.0 冻结，交给官方 Computer Use。工具定义可用 `npm run tools:tokens` 估算占用。见 [智能体工具](docs/TOOLS.md)。

## 目录结构

```text
dsh-harness-toolbox/
├── index.js              # Host 入口：工具、系统提示、面板路由、reconciler、vendor 路由
├── client.js             # 客户端：侧栏面板（七个分页）、输入框 dock、试管、看板、浮层
├── src/                  # 档位、预设同步、规则、记忆、组件、模型、备份、发布、控制面
├── vendor/               # 移植的 UMD 模块（vial-core.js）
├── docs/                 # 文档索引与分页文档（见下方「文档」一节）
├── locale/               # zh / en 元数据与描述
├── scripts/              # check:secrets / check:instructions 与离线渲染舞台
├── test/                 # node:test 用例
└── .github/workflows/    # Windows + Linux：npm test → check:secrets
```

文件级说明（每个 `src/*.js` 负责什么）在 [docs/INDEX.md](docs/INDEX.md#仓库根文件)。

## 文档

文档按主题分页，入口是 [docs/INDEX.md](docs/INDEX.md)（含阅读路线、完整清单与文档规范）。

| 文档 | 内容 |
| :--- | :--- |
| [使用](docs/USAGE.md) | 面板七个分页、Key 管理与生图、规则、记忆、备份与导出、回收站 |
| [五档参数](docs/LEVELS.md) | 五档数值、阈值公式、预设同步、本地路由余量 |
| [本地模型与托管推理](docs/MODELS.md) | 三行模型、下载端点、两个本地 provider、超时与思考档 |
| [七套托管组件](docs/COMPONENTS.md) | 组件来源与版本、安装规则、下载根迁移 |
| [界面总览](docs/INTERFACE.md) | 试管、dock 行、用量看板、推理滑块、皮肤与美术 |
| [十二个智能体工具](docs/TOOLS.md) | 工具一览与各条控制面的边界 |
| [兼容性与限制](docs/COMPAT.md) | 运行环境、平台边界、网络与恢复口径 |
| [升级与回退](docs/UPGRADE.md) | 设置迁移、按版本要做什么、卸载 |
| [UI 规范](docs/UI.md) / [Web 与电脑](docs/WEB-COMPUTER.md) / [媒体](docs/MEDIA.md) / [备份](docs/BACKUP.md) / [回收站](docs/SESSION-PURGE.md) | 实现规范与机制细节 |

## 工程约束

- 契约是 [AGENTS.md](AGENTS.md)：范围、唯一来源、30 条硬约束、验证入口与分页索引；文档冲突时优先级 **AGENTS.md > README.md > locale 文案**。
- 改动后 `npm test` 必须全绿；改契约或任何 `/docs` 分页后 `npm run check:instructions` 必须全绿（字节预算、行数、TOC、链接与锚点）。
- 状态写入原子（临时文件 + rename），坏 JSON 回落默认值，不让插件崩；新增运行时文件同时更新 `package.json` 的 `files` 与 `exports`。
- 面板只放控件标签、当前值、路径与错误信息，不写教学性说明段；所有动作按钮常显，条件不满足就置灰并写原因。

## 许可与致谢

**dsh-harness-toolbox**（`Copyright (C) 2026 Homer and the dsh-harness-toolbox contributors`）采用 **[GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE)** 发布，并附带 [`NOTICE`](./NOTICE) 与 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。衍生插件须同样以 GPL-3.0 开放完整源码、保留三份署名文件，并注明对上游文件的修改（`1.10.3` 及更早版本以 MIT 发布）。

移植的 `vial-core.js` 来自 [RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)（GPL-3.0-only），上游吸收的 MIT 项目声明保留在 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。完整的二次开发条款、署名模板与致谢见 [docs/DETAIL.zh.md](docs/DETAIL.zh.md)。

问题与建议走 [Issues](https://github.com/Homer4033/dsh-harness-toolbox/issues)，改动走 Pull Request；提交前请先跑 `npm test` 与 `npm run check:secrets`。

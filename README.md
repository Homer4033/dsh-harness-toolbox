<div align="center">

<img src="icon.svg" width="88" height="88" alt="压缩分档与综合工作台" />

# 压缩分档与综合工作台 · dsh-harness-toolbox

**为 DeepSeek Harness 打造的五档上下文压缩与综合工作台**

五档压缩 · 会流动的上下文试管 · 空会话的本机用量热力图 · 本地模型与六套托管组件 · 深色深空黑曜 / 浅色白昼冷晶（跟随 DSH 深浅） · 全局与工作区规则 · 会话仓库发布 · 项目记忆（四个记忆工具 + 索引预算 + 提案制整理）

[**简体中文**](README.md) | [**English**](docs/README.en.md) · [**更新日志 (CHANGELOG)**](./docs/CHANGELOG.md) · [**问题反馈 (Issues)**](https://github.com/Homer4033/dsh-harness-toolbox/issues) · [**npm 包**](https://www.npmjs.com/package/dsh-harness-toolbox) · [**插件详情**](./docs/DETAIL.zh.md)

<p>
  <a href="https://www.npmjs.com/package/dsh-harness-toolbox"><img src="https://img.shields.io/npm/v/dsh-harness-toolbox?style=flat-square&color=3186ff&label=npm" alt="npm version" /></a>
  <img src="https://img.shields.io/badge/Version-3.16.10-0f172a?style=flat-square" alt="Version 3.16.10" />
  <img src="https://img.shields.io/badge/DSH-0.2.2--rc.3%20~%200.3.0-1e293b?style=flat-square" alt="DSH runtime range" />
  <a href="https://github.com/Homer4033/dsh-harness-toolbox/actions"><img src="https://img.shields.io/github/actions/workflow/status/Homer4033/dsh-harness-toolbox/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" /></a>
  <img src="https://img.shields.io/badge/Tests-538%20passing-16a34a?style=flat-square" alt="538 tests passing" />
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

---

## 目录

- [亮点](#亮点)
- [界面预览](#界面预览)
  - [1. 对话：上下文试管与输入框上方那一行](#1-对话上下文试管与输入框上方那一行)
  - [2. 面板：玻璃外壳 + 七个分页](#2-面板玻璃外壳--七个分页)
  - [3. 空白会话：本机用量看板](#3-空白会话本机用量看板)
- [快速安装指南](#快速安装指南)
  - [方式一：从 npm 安装](#方式一从-npm-安装推荐)
  - [方式二：从本地目录安装](#方式二从本地目录安装推荐开发者)
  - [升级与回退](#升级与回退)
- [使用](#使用)
  - [面板的七个分页](#面板的七个分页)
  - [规则：全局与工作区](#规则全局与工作区)
  - [记忆](#记忆)
  - [本地备份](#本地备份)
  - [回收站：两步删除会话](#回收站两步删除会话)
  - [主题美术](#主题美术)
  - [模型和组件页](#模型和组件页)
  - [输入框上方那一行](#输入框上方那一行)
  - [空白会话的用量看板](#空白会话的用量看板)
  - [官方模型菜单里的推理滑块](#官方模型菜单里的推理滑块)
  - [Web 测试与电脑控制](#web-测试与电脑控制)
  - [十二个智能体工具](#十二个智能体工具)
- [五档参数](#五档参数)
- [组件管理](#组件管理)
- [技术细节](#技术细节)
- [兼容性与限制](#兼容性与限制)
- [开源协议、二次开发与致谢](#开源协议二次开发与致谢)
  - [二次开发与分发协议](#1-二次开发与分发协议-gpl-30-only--notice)
  - [上游项目与致谢](#2-上游项目与致谢-upstream-credits)
  - [社区](#3-社区)
- [开发](#开发)

---

## 亮点

- **五档压缩，点一下写进去**：`gentle` / `light` / `standard` / `aggressive` / `max` 五档，选中即同步进所有已挂载的预设压缩引擎并留档，不重启；每档都保留官方自动压力压缩。
- **看见的上下文与摸得到的推理档**：输入框上方的小试管实时显示占用——液面就是 `已用 / 窗口`，刻度线是对应的压缩阈值；点开能读到已用、窗口、压缩阈值、保留原文、距阈值，以及系统 / 工具 / 对话三段构成。官方模型菜单里则多一条推理滑块，直接改当前会话的推理等级。
- **空白会话中间是一块本机用量看板**：第一条消息之前拿不到上下文读数，于是浮起一张卡——照上游 Studio 的 bento 双栏排：左栏「活跃轨迹」（标题行 + 26 周 × 7 天满宽网格 + 发丝线 + 大号总量），右栏「模型用量」（每个模型一条 5px 轨道、百分比与会话数），卡底放仓库胶囊；宿主的问候语与输入卡这一整块同时被推到底部，看板**留在原处**。数据来自宿主自己写的会话缓存（只读、不复制），发第一条消息后整块让位给试管。
- **本地模型单独一个文件夹**：「模型和组件」页能一键下载三个模型——**FLUX.2 [klein] 4B** 的蒸馏 4 步版本（`black-forest-labs/FLUX.2-klein-4B`，18 个 diffusers 文件、约 15.98 GB）、**DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic** 的 GGUF Q4_K_M（`mradermacher/....-GGUF`，单个文件、约 5.78 GB，8 GB 显存可加载）和 **Qwen4-35B-A3B-Uncensored** 的 GGUF IQ4_XS（`benthecarman/...-GGUF`，单个文件、约 30.3 GiB，含 20.5B Engram，需 32 GB 内存与 MoE 专家卸载，8 GB 显存单独装不下），都装在下载根下单独的 `models/` 目录里，和六套组件分开放；断点续传，只有完整文件才落盘。
- **本地模型真的进 DSH 的模型选择器**：面板托管 `llama-server`（9B 在 `127.0.0.1:11435`、65536 上下文；Qwen4 在 11436、32768、`--n-cpu-moe 99`，同一时间只跑一个），并往官方 `llm-pi-ai` 条目里注册 `local-llama` / `local-qwen4` 两个 provider——不是第二条 pi-ai 实例，也不改宿主别的行；「测试对话」走官方 `ctx.llm.stream`，确认选择器里能选、选了能聊。GGUF 完整时才注册，「移除注册」之后也不再偷偷写回。
- **一套配色，深色深空黑曜、浅色白昼冷晶，跟着 DSH 走**：外观页在 2.8.2 取消，没有「跟随宿主」，也不用再挑皮肤——插件按 DSH 的深色 / 浅色自动选：深色用深空黑曜（近黑石板 + 靛蓝 accent），浅色用白昼冷晶（取自上游 Obsidian Prism 的白：#F4F7FB 画布、#FFF 卡片、#2563EB accent）。侧栏、消息气泡、输入框、菜单、卡片与代码块一起换，不只是插件自己的面板。
- **主题美术也一起搬，而且常开**：光换 token 宿主表面还是平的，所以还会画一层美术——16px 圆角的烟熏用户气泡、引用块左侧 accent 竖条、84% 宽的发丝分隔线、6px 细滚动条、输入卡顶部光泽；配色只决定这层用哪套 token 画。
- **对话区底光已取消**：3.15.0 起美术层不再往对话区画任何背景渐变，宿主自己的平面原样保留；canvas 地平线渲染器与后来的静态底光都不再加回。
- **规则只有一份**：全局规则写 `<DSH home>/AGENTS.md`，工作区规则写各工作区根目录的 `AGENTS.md`（插件只占其中开头一个受管块，文件其余部分是工作区自己的）；插件不复制、不缓存，智能体没有改写它们的工具，只能由人在面板里保存。
- **六套组件一个根目录**：GitHub CLI、git、ffmpeg / ffprobe、Python 都能检测系统 PATH 副本或下载托管版，断点续传、自检后原子替换、失败回滚；ComfyUI 与官方 ComfyUI MCP 是两棵源码树（GitHub 仓库归档，不做 PATH 检测），同样下载、自检、原子替换；整个根目录可在面板里迁移。
- **视频、在线视频、GIF、字幕和音频一个工具**：`media` 先探测、再按需取帧——单帧、任意时间段 + 可调帧率、均匀取 N 帧或场景切换都能选，帧以图片附件回到对话并带精确时间戳；B站 / YouTube / 直链走托管的 yt-dlp（断点续传、SHA-256、自检），字幕优先于语音，音频转写复用官方 SenseVoice 本地服务。**不带 cookies、不碰 DRM / 登录墙**，缓存放在 DSH home 下、只由显式动作清理。
- **快照放在 DSH 外面**：工作区注册表、会话日志与投影缓存是 DSH 唯一的副本，插件把它们复制成带 `manifest.json` 的本机快照（默认在 `Documents` 下、绝不放进 `.dsh`），按份数轮转，不上传、不调模型；恢复时关掉 DSH 把快照复制回去即可。
- **发布只有一个入口**：`github_push` 依次做网络体检 → 密钥扫描 → 60 秒超时推送 → 失败分类；输入框上方的「仓库」胶囊决定当前会话推到哪里，胶囊在空会话里也在。
- **轻、守规矩**：面板只用官方主题 token、不引入 Host 的 Client 包；托管副本只插本进程 PATH，不写系统环境变量；移植的那份 UMD 模块走同源脚本路由，按需加载。

---

## 界面预览

三张图都是**离线渲染舞台**的产物：从 `client.js` 里原样抽出样式表与组件树，套一套 DSH 主题 token，用无头 Chrome 截图——所以画面不会和代码漂移。示例会话、仓库、路径与数字都是虚构的。

### 1. 对话：上下文试管与输入框上方那一行

<p align="center">
  <img src="docs/screenshots/hero.png" width="100%" alt="上下文试管浮窗：液面、阈值、保留量与三段构成；输入框上方是试管触发器与仓库胶囊" />
</p>

输入框正上方那一行只有右对齐的工具区：试管触发器（显示占用百分比）、状态小字，以及当前会话的**在线仓库胶囊**。试管点开是一张浮窗——液面高度就是 `已用 / 窗口`，试管左侧刻度是窗口的 25% / 50% / 75%，右上方的小横线是对应档位的压缩阈值；浮窗里再读百分比、`已用 / 窗口`、压缩阈值（含比例）、保留原文、距阈值，以及系统 / 工具 / 对话三段构成与图例，最下面一段「本会话用量」。数字全部来自官方投影 `contextPressure` / `contextBreakdown` / `tokenUsage` / `sessionStats`，没有读数就整支不出现（不编一个 0）。

这一行还决定 `github_push` 推到哪里：胶囊里选中的仓库就是这个会话的发布目标。

### 2. 面板：玻璃外壳 + 七个分页

<p align="center">
  <img src="docs/screenshots/panel.png" width="100%" alt="压缩分档面板的「模型和组件」页：左侧分页导航，六套组件与本地模型在同一张卡片的列表里" />
</p>

面板挂在左侧栏的「压缩分档」上，一次只显示一页，顺序固定：**档位 / 记忆 / 规则 / 模型和组件 / GitHub / 电脑 / 备份**。七页的入口永远都在导航里——数据空着时页面照样渲染，只是把状态写在卡片里（例如没有注册工作区时，规则页那张卡照旧存在并写「目前无工作区」）。

### 3. 空白会话：本机用量看板

<p align="center">
  <img src="docs/screenshots/heat.png" width="100%" alt="空白会话里浮起的本机用量看板：左侧 26 周活跃轨迹，右侧模型用量，卡底是仓库胶囊" />
</p>

宿主的空会话本没有上下文读数，所以那里放的是一块**本机用量看板**：左栏「活跃轨迹」（26 周 × 7 天、五档强度、大号总量），右栏「模型用量」，卡底放仓库胶囊；宿主的问候语与输入卡整块被推到底部，看板浮在它们上方 16px。数据只读宿主自己写的会话缓存，发第一条消息后整块让位给试管。细节见[使用](#使用)。

---

## 快速安装指南

要求 **Node.js `^24.22.3 || >=26.13.1`**、DSH 运行时在 **`0.2.2-rc.3`（含）到 `0.3.0`（不含）** 之间（`package.json` 的 `engines` 声明，加载器据此拒绝不兼容版本；桌面版自带 24.22.3，手装环境与 DSH 自身的 Node 要求一致）。

### 方式一：从 npm 安装（推荐）

1. DSH → **插件 → 添加插件**，输入包名 `dsh-harness-toolbox`（要锁版本就写 `dsh-harness-toolbox@3.3.0`）；
2. 安装完成后打开新会话 → 左侧栏出现 **压缩分档** 面板；
3. 面板第一页就是五个档位按钮，选一个即可。

也可以在会话里让智能体用 `plugin_manager` 安装这个包名。安装与启用都交给 DSH，**不要手改** profile 的 `package.json` / `cordis.patch.yml`。

> 国内镜像（npmmirror）同步可能滞后：插件页装不到刚发布的版本时，先 `npm view dsh-harness-toolbox version` 确认线上版本，再等镜像同步或换 registry。

### 方式二：从本地目录安装（推荐开发者）

```bash
git clone https://github.com/Homer4033/dsh-harness-toolbox.git

# 在 DSH 里：插件 → 添加插件 → 选择这个目录
```

以本地目录链接方式安装时，宿主包（`@deepseek-ai/dsh-home-paths`、`@deepseek-ai/dsh-tools`）由运行时提供，本包只声明为可选 `peerDependencies`——缺这条声明会导致 Host 半区导入失败、插件不激活。

### 升级与回退

- **1.x → 2.0.0 / 2.2.0**：`settings.json` 里多一个 `appearance` 块（缺省即 `host` / `full` / 美术层开启），规则、组件、下载目录、会话仓库绑定都不动，不需要搬文件。
- **2.4.x → 2.5.0**：像素伙伴整块删除，旧 `settings.json` 里的 `appearance.mascots` 会被直接忽略（不回写、不报错）。新增「本地模型」一行，但不会自动下载任何东西。
- **2.5.x → 2.6.0**：「模型和组件」页多出 ComfyUI 与 ComfyUI MCP 两行（GitHub 仓库归档，只下载解压，不建 venv、不启动）。设置、已装组件与下载目录都不动，也不会自动下载；点了才下。
- **2.6.1 → 2.6.2**：「模型和组件」页从「一个组件一张卡」改成一张卡片里的两段列表（组件六行 + 本地模型一行），行尾两个按钮，路径 / 进度 / 错误横跨整行；数据与行为都不变，只是排版。面板、设置与已下好的文件都不动，升级后再点「下载」会从原 `.part` 接着下。
- **2.6.2 → 2.6.3**：输入框上方那一行（仓库栏 + 试管）在 `conversation.input.dock` 里的 `order` 从 90 抬到 1000，把次序写死并补了回归测试（方向在 2.6.4 按用户更正反转，2.6.3 可以跳过、直接升 2.6.4）。数据、设置与界面布局都不动。
- **2.6.3 → 2.6.4**：同一个 dock 行的次序反转——插件行改取 `order: -1000`，排到宿主自己的行（任务清单条 0 / 工作树 5 / 目标 10 / 队列 20）**上面**，上到下变成「仓库栏和试管 → 任务栏 → 输入卡」：跟原版输入卡亲密性强的宿主 UI 贴着输入卡，插件行次之。升级后不需要任何操作。
- **2.6.4 → 2.6.5**：同一行的横向几何与底色修正——行宽改成照宿主 dock 行收（卡宽再每边内缩 `--dsh-composer-dock-inset`），胶囊右缘从此压在任务栏右缘上；试管触发器的底色换成宿主 dock 行那一层表面 `--dsw-specific-menu`。升级后不需要任何操作。
- **2.6.5 → 2.6.6**：没有读数时不再画那支灰色「—」试管。新会话在第一条消息之前拿不到官方 `contextPressure`，宿主那时也不画自己的上下文环，所以空白会话里原来只剩一个点不动的灰胶囊；现在整支试管不出现，发出第一条消息就照常出现。dock 行与仓库胶囊不变。
- **2.6.6 → 2.7.0**：空白会话的 dock 行多一张本机用量热力图（26 周 × 7 天、五档色阶），画在试管触发器上面，有读数后让位给试管。只读宿主的会话投影缓存，不写、不复制；升级后在新会话里就能看到。
- **2.7.0 → 2.7.1**：同一张热力图按上游 Studio 首页的排版重做——不再是一团贴着右缘的小方格，而是一张卡：标题行、列宽均分卡面的 26 × 7 网格、发丝线、大号总量与一行小字摘要。只动外观，数据与接口不变。
- **2.7.1 → 2.7.2**：看板搬进聊天区并补全上游双栏——空白会话不再占用输入框上方那一行，卡片是居中浮层；右栏新增「模型用量」，标题行右侧改成 7天 / 30天 / 全部 分段控件，仓库胶囊移到卡片底部。接口多了 `?range=` 参数。
- **2.7.2 → 2.7.3**：看板从「空聊天区里垂直居中」改成「贴着输入区上沿」——底边离输入区 16px。只改定位常量，数据与接口不变。
- **2.7.3 → 2.7.4**：空白会话里，宿主的「欢迎语 + 快捷按钮 + 输入卡」整块被往下推，落到底部（离聊天区底 24px）。只在空白会话生效（`body[data-ct-blank]` + 一个 CSS 变量），发出第一条消息、试管拿到读数后立刻回到宿主原位。
- **2.7.4 → 2.7.5**：看板不再跟着宿主那一块下移——`placeHeatLayer()` 测量前先把位移变量清零，卡片按宿主原始座位算位置，于是只有「欢迎语 + 输入卡」往下走、热力图留在原地。顺带修掉「窗口一 resize 整块弹回原位」的测量顺序 bug；变更记录文件从根目录移到 `docs/CHANGELOG.md`。
- **2.7.5 → 2.7.6**：看板只在宿主标成空白的会话里出现——以前用「没有上下文读数」推断空白，切换会话时新读数还没到，卡片会闪一下、还连带把宿主那一段推下去；现在读宿主自己的 `session.blank`，有消息的会话永远只画输入框上方那一行。
- **2.7.6 → 2.7.7**：只有文档与截图。README 改成一页三图（对话 / 面板 / 用量看板），并新增英文版 [docs/README.en.md](docs/README.en.md)；详情页从「一张图」改写成「目录 + 正文」；截图全部由离线渲染舞台按 2.7.6 的界面重拍，2.5.0 已删除的像素伙伴、已下线的旧配色与旧分页都不再出现在图里。代码、接口、设置与已下好的文件全都不动。
- **3.14.0**：新增 `media` 智能体工具——本地 / 在线视频、GIF、字幕与音频。视频识别按帧进行：单帧、任意时间段 + 可调帧率、均匀取 N 帧、场景切换四种方式；帧以图片附件回到对话并带精确时间戳。在线源走钉住的托管 yt-dlp（B站 / YouTube / 直链，后台下载、断点续传），字幕先于语音，音频转写复用官方 SenseVoice 本地服务。不带 cookies、不碰 DRM / 登录墙，缓存只写 DSH home 下、由显式 `cleanup` 清理。测试 481 → 507。
- **3.13.4**：字号收成一套五档刻度（`--ct-fs-xs` 11 / `sm` 12 / `md` 13 / `lg` 15 / `xl` 26，全是两位数 px），61 条 `font-size` 全部走 token；10px→11、14px→13、18px→15、hero 的 `clamp()`→26。测试用静态扫描把这条规则钉死，多一个字面量或流体值即失败。测试仍 481。
- **3.13.3**：「放入回收站」改叫「删除会话」（确认按钮「确认删除」），删除入口与侧栏「回收站」用危险色：新增 `ct-btn--danger`，只改文字颜色、不动尺寸，`:disabled` 照旧压过它。测试仍 481。
- **3.13.2**：修「回收站页面被热力图压住」——空白会话的用量卡片是 body 上的固定浮层（`z-index: 20`），而回收站面板挂在宿主 `shell.overlay`（叠加根更低）。现在插件浮层打开时 `<body>` 带 `data-ct-modal='on'`，用量卡片 `visibility: hidden` 让位，按钮与文字都不再被遮。测试 480 → 481（`test/` 口径；旧口径 486 → 487）；`npm test` 收窄为 `node --test "test/*.test.js"`，不再连 `temp/` 的遗留脚本一起跑。
- **3.13.1**：组件 / 模型行不再显示路径，行尾多一个「打开文件目录」——面板只发 id，宿主按托管布局解析目录、校验存在后 `spawn('explorer.exe', [dir])`（非 Windows 400、目录不存在 404），页面传来的路径一律不执行；`src/backup.js` 的「打开备份目录」改为复用同一实现。测试 481 → 486（旧口径；`test/` 口径 480，见 3.13.2）。
- **3.13.0**：记忆页去掉两个「专家」按钮——**「重建索引」删除**，索引改由宿主在读取状态时自动补齐（缺失或落后于 `entries.jsonl` 就重建；没有条目文件不凭空造，手写文件不动），每条写入本来就会重建它；**「取消剩余」删除**，做梦批次一开始就只会跑完（宿主接口仍收 `cancel`，`shouldStop` 仍只在项目之间检查）。面板动作行从三个变两个（重新检测 / 生成提案），做梦区从四个变三个（启用·停用 / 保存计划 / 立即提案）。测试 480 → 481。
- **3.12.2**：纯文档版本——把 3.12.1 的 DETAIL 详情页修正（每轮增量、热力图镜像、五个动作、没有时间计划）随 npm 包一起发出去，代码与行为不变。测试仍 480。
- **3.12.1**：新会话的用量热力图也纳入备份——每完成一轮，与逐轮会话副本一起把 `<DSH home>/storages/session_projcache/sessions/*.json` 镜像到 `<备份根>/heatmap/sessions/`（覆盖式最新一份，删除缓存里已不存在的会话）；完整快照本来就包含它。恢复时把它复制回投影缓存目录即可。测试 479 → 480。
- **3.12.0**：备份改为**每轮增量**——每完成一轮把该会话日志复制到 `<备份根>/turns/<工作区>/<会话>/<时间>-turn-<n>.jsonl[.zstd]`，每会话默认保留 50 轮；整树快照保留为手动「立即备份」，**时间计划（enabled / intervalHours / 到期检查）删除**，旧字段读时丢弃。面板相应改为「开启·关闭每轮备份 + 两档保留数」，五个常显按钮。测试 475 → 479。
- **3.11.6**：提前跟进 DSH 0.2.3-alpha.1/2/3。**修 alpha 上整块面板失效**：0.2.3 alphas 删掉了 `connection.requestRejection`，只留下 `admit()`，而插件的 `guard()` 只认旧方法，所有 `/compression-tiers/api/*` 会 503——现在两代连接面都支持（旧方法优先，新方法按 `{ peer }` / `{ rejection }` 判定，都没有就 fail-closed）。**SQLite 会话存储**：新增 `src/session-storage.js`，识别 `compactStorage()` 与 `.segments/sessions.sqlite`；导出在写盘前拒绝，备份页显示「快照不含会话日志」并禁用导出，回收站禁用移动 / 恢复但保留清空。**压缩摘要**：从 `compaction/summary` 捕获摘要，写入有界的 `lastCompact.summary`，档位卡片里用默认收起的 `details` 展示。`engines.node` 对齐 DSH 的 `^24.22.3 || >=26.13.1`。测试 456 → 475。
- **3.11.5**：把同类错误查了一遍——19 条 API 路由 × 38 处 `fetch` 逐个核对「回包结构 / 页面读取」「异步动作是否有轮询」「状态是否把失败读成成功」「错误是否被静默吞掉」；除已修的 GitHub 登录外没有第二处形状不一致，轮询矩阵完备（另把 3.11.4 里重复的登录轮询合成一条 1.5s），状态判据都是强判据，5 处静默 catch 全在从属刷新路径。新增 `test/routes-contract.test.js` 4 条静态契约测试，`npm test` 会拦住这类「两边对不上」。测试 452 → 456。
- **3.11.4**：修「点『登录 GitHub』什么也不出来」——`POST /api/github` 的 `login` / `cancel` 把设备码快照摊在响应顶层，而客户端读的是 `body.login`，于是点完立刻把会话置空，设备码与三个按钮停在「—」；另外登录开始后没有轮询，设备码是点击之后才打印的，所以永远不显示。现在 POST 与 `GET` 一样回 `{ login }`，会话活跃时每 2 秒自动刷新（成功后清空仓库列表缓存）。测试 451 → 452。
- **3.11.3**：修「面板说已登录、仓库却是空的」——`gh` 2.104 对**失效 token** 的 `gh auth status --json hosts` 返回 `state: "error"` + `login` 名字，并且退出码是 0，旧解析只按「有 login 就算登录」，于是死凭据被显示成「已登录」、授权范围写「未报告」，仓库清单永远是空的。现在只有 `state: "success"` 才算登录，被拒时把 `HTTP 401: Bad credentials` 原文直接显示在 GitHub 页上。测试 449 → 451。
- **3.11.2**：修「仓库栏显示不完全」——仓库胶囊的清单原来只跑 `gh repo list --limit 100`，而这个子命令**只列自己拥有的仓库**，组织仓库与协作仓库不在里面，还会被 100 条上限裁掉。现在主路径是 `gh api graphql` 的 `viewer.repositories`（`OWNER / COLLABORATOR / ORGANIZATION_MEMBER`，按推送时间倒序，翻页到 300 条并回报总数），`gh repo list` 只作旧版兜底；菜单标题写「仓库 · 已列出/总数」，被截断时底部多一行「只列出前 N 个，共 M 个」，胶囊的 `title` 也带上完整 `owner/name`。测试 444 → 449。
- **3.11.1**：收尾不再等租约到期——最后一次操作后 120 秒没有新动作就自动释放租约、关掉 worker / 热键 / 光晕并删心跳（是 release，不是人工停止），契约与工具描述也要求 agent 结束桌面任务时自己调 `stop`。**电脑页撤掉接管按钮，只留一个入口**：「停止 / 接管」「恢复」「释放」「重新检测」四个按钮都是设置页里大半时候灰着的摆设，现在面板只有状态、错误文本、设置与最近操作（唯一按钮是「保存设置」），停止靠热键、恢复与释放靠右下浮层，出错时页面直接显示 `hotkeyError` / `overlayError`。测试 441 → 444。
- **3.11.0**：agent 自己收尾的 `computer_use stop` 不再记成「人工停止」——之前它和面板「停止」、停止热键共用同一个 `stop()`，于是 AI 让出控制后你还要多点一次「恢复」。现在它只 `release` 租约并拆掉 worker / 热键 / 光晕，返回 `released: true` / `stopped: false`；调用时人工停止已经生效则只拆 helper、原样保留。人工停止仍然只有热键与面板能写、只有面板能恢复。测试 439 → 441。
- **3.10.1**：修 `computer_use type` 在真实宿主里每次都被「value is not lossless JSON」拒收——`typeView` 把 worker 从不返回的 `value` / `matched` 带进了结果，一个 `undefined` 就让整次调用作废，而动作其实已经执行（文本早已落盘），模型却看不到成功还可能重试。现在工具结果统一经 `losslessResult()`（递归去掉 `undefined`、非有限数字落 `null`），`type` 文案补上 `(click at x,y)`；测试 436 → 439。
- **3.10.0**：电脑控制改成**鼠标优先**——按元素操作不再默认走 UIA 模式（进程内触发、光标不动、屏幕上看不出 AI 在点什么），而是把**真实光标移到元素中心再点击**，结果回报 `method: "mouse"`；输入也先点进输入框（`click-unicode`）再送字，`replace` 用 worker 里新增的 `SendSelectAll()` 发 Ctrl+A 覆盖。UIA 模式只在取不到可点击点、元素屏外、窗口拒绝前台输入时兜底，四条模式都不行就报错要求重新 `snapshot`，不再静默成功。测试仍 436（原静态断言加码）。
- **3.9.1**：去掉「刷新提案」按钮——提案由模型生成并在护栏内自动决定后，队列在挂载、切换工作区、每次决策成功与每轮提案结束时都会自动重读，手动刷新只剩噪音。接受 / 驳回按钮、计数行与空态不变。测试仍 436。
- **3.9.0**：**提案转由 AI 生成并自动决定**。做梦（「立即提案」与夜间批次）不再只跑确定性规则：它把当前工作区的有效条目与已存在的提案 key 交给**全局默认模型**（官方 `ctx.llm.stream`，路由取自 `agentDefaultModel.currentSelection()`），模型只挑「合并 / 退役 / 矛盾」的对象并给理由；payload（claims、相似度、重要度、天龄）全部本地重算，幻觉 id 丢弃。安全的子集直接落 tombstone：`rule` / `decision` / 未决承诺、相似度 < 0.45 的合并、每项目每轮 20 条之后的一律只写不改，留给人或会话里的 AI 决定；自动应用与人工决定都只能经 `decideProposals()`（`by: 'ai'`）。模型不可用 / 超时 / 输出非法时回退原来的规则引擎（只产提案、不自动应用），报告里写明「回退规则」。面板状态行新增「自动应用 / AI 工作区 / 回退规则」。测试 424 → 436。
- **3.8.3**：修「立即提案」一直显示「处理中…」——把 `memoryBusy` 当成了成功文案，而 202 只表示「已开始」，后台批次跑完后没人改这条消息。现在点击后让状态行显示「运行中…」，轮询看到结束就改成「提案已生成，列表已刷新」并重读提案队列。顺带明确：**当时提案不是 AI 生成的**（3.9.0 起改由模型生成），它是离线确定性规则（相似度 / 遗忘分 / 候选），只写 `proposals.jsonl`；模型只在会话里用 `memory_dream review` / `decide` 参与筛选，人在面板提案区做同样的决定。
- **3.8.2**：接管提示两处收尾。① 启动时不再先闪一圈只框住 DSH 窗口的旧边缘——页面边缘只在非 Windows 或原生光晕报错时兜底，不再等 `overlay.running`；② 「恢复」与「释放」的区别写进界面：停止后浮层只给「恢复」，面板「释放」只在有租约时可用，三个动作都带语义 `title`（停止 = 记为人工停止 / 恢复 = 清除人工停止 / 释放 = 只让出租约）。测试仍 424。
- **3.8.1**：修 3.8.0 的发布产物与 tag 不一致——npm 上的 3.8.0 是在两个后续提交之前构建的，少了「热键首次写 stop 文件前自建目录」「光晕亮度」「停止后重试返回 `stopped: true`」三处修复。3.8.1 与 `v3.8.1` 完全一致，功能上等同 3.8.0 的仓库状态；本条也记录了装好 3.8.0 并重启 DSH 后的实机复验：屏幕级渐变光晕、`Ctrl+Shift+E` 真的停止、面板翻成「已停止」并可点「恢复」。
- **3.8.0**：桌面接管改成**屏幕级原生渐变光晕**，停止键不再掉链子。3.7.2 实测时按 `Ctrl+Shift+E` 其实已经杀掉了 UIA worker（退出码 `4294967295`），但页面里的边缘只框住 DSH 窗口、`status` 也不读 stop 文件，所以既看不到「已中止」，面板还继续显示接管中。现在：
  - 新增 `src/native/windows-overlay.ps1`（WPF、`-STA`）：覆盖整个虚拟屏幕的 topmost 透明窗口，**按显示器各画三圈渐变光晕**（青 → 紫 → 粉 → 琥珀循环，缓慢旋转 + 呼吸）并在主屏底部标注「AI 接管中 · 按 <热键> 中止」；`WS_EX_TRANSPARENT | NOACTIVATE | TOOLWINDOW` 保证鼠标穿透、不抢焦点、不上 Alt+Tab。
  - 光晕与热键都是**独立进程**，不再挂在 UIA worker 上；desktop 租约建立时启动，stop / 面板停止 / worker 崩溃 / 插件卸载都会结束。窗口自己盯 stop 文件、心跳文件里的租约到期时间与父进程 pid，任一成立即关闭，所以不会留下孤儿光晕（三种关闭路径都已实机验证）。
  - 热键去掉「worker 必须先活着」的前置条件；`RegisterHotKey` 失败（组合键被别的软件占用）时自动退回 **`WH_KEYBOARD_LL` 低级键盘钩子**，`status` 回报 `register` / `hook` / 错误。两条路径都已用真实按键注入验证会在按下 `Ctrl+Shift+E` 后写出 stop 文件。
  - `control.status()` 现在会消费热键写的 stop 文件：面板轮询就能翻成「AI 控制已停止」；`computer_use` 把被热键杀掉的 worker 报成 `stopped: true` 而不是崩溃。
  - 页面里的 `.ct-control-edge` 只留给 `web_test` 租约；desktop 租约由原生光晕负责（原生窗口没起来时仍退回页面边缘）。测试 414 → **424**。
- **3.7.2**：`app_test` 新增 **`align`**：传 2–20 个面板内选择器（或 `.ct-page`）与容差，按八个轴（左右上下、中心、宽高）取众数并列出超差元素与像素值，纯几何读取、不点击不移动；工具 schema 增加 `selectors` / `tolerance`，至少两个选择器、钳位 0–8px。测试 413 → 414（3.7.1 计入）后本条只加断言。
- **3.7.1**：接管提示对齐 Trae——接管浮层铺满视口，接管中画一圈 **全屏边缘**（business accent 边框 + 内发光，停止后不画），胶囊里显示「按 <热键> 中止」；**默认停止热键从 `Esc` 改成 `Ctrl+Shift+E`**，旧的 `Esc` 读库时自动迁移，自定义键保留。按钮、审计与租约逻辑不动。测试 413 → 414。
- **3.7.0**：新增**应用内渲染自检 `app_test`**（「参考 Trae 是怎么进行 WEB 渲染测试的……引入像 browserTab 那样驱动应用自己的 webContents」）。Trae 的做法是驱动应用自己的 BrowserView/webContents，所以不用另开浏览器、也不动鼠标；本插件把同一思路落到自己的面板上：浏览器半区常驻一条到 `/compression-tiers/api/app-test` 的长轮询，`app_test` 在宿主侧排队一条命令（open / snapshot / read / styles / click / fill / wait / console），页面在 `.ct-page` 内执行并存回结果。`open` 只走官方 `ctx.layout.selectPanel('compression-tiers')`，选择器必须落在面板根内，`click` 派发页面内 DOM 事件、`fill` 只写 input/textarea；不截图、不读宿主其它 DOM、不碰宿主窗口、不移动真实鼠标。客户端断开按 0.8s→15s 退避重连，插件卸载时拒绝所有等待中的调用。测试 401 → 413。
- **3.6.2**：修 `web_test` 的**元素截图在滚动后截错位置**——按 `selector` 裁剪时把 `getBoundingClientRect()` 的视口坐标直接当成了 `Page.captureScreenshot.clip`，而 Chrome 的 clip 是页面坐标，滚动后落盘的是文档同偏移处的另一块（实测目标 300×200 元素截成全红）。现在 clip 加上 `window.scrollX/Y`，裁剪截图统一带 `captureBeyondViewport: true`，高于视口的元素也能完整落盘；实测 2400px 滚动后元素截图为全绿、1500px 高元素完整 300×1500。此修复参照 Trae 的截图 clip 计算（`getBoundingClientRect()` + `scrollX/Y`）。测试 400 → 401。
- **3.6.1**：修 3.6.0 的 `memory_dream action:'review'` 在真实宿主里报 `tool "memory_dream" returned invalid output: value is not lossless JSON`——review 行里按提案类型缺省的 `importance` / `ageDays` / `similarity` 写成了 `undefined`，宿主对工具结果做严格 JSON 往返校验时整次拒收。现在 review 行统一由 `src/memory.js` 的 `proposalReviewRows()` 生成：字段恒定存在、缺失数值写 `null`，并补上 `key` / `drop` / `reason`；测试 399 → 400。
- **3.6.0**：**做梦改成提案制**（「做梦改成『提案制』和矛盾处理一起由 AI 来筛选吧。遗忘策略、重复识别加强。知识提炼先不做」）。做梦不再改条目：每轮只往 `<项目>/memory/proposals.jsonl` 追加 `merge` / `retire` / `conflict` 三类提案，同一组目标只提一次；`decideProposals()` 是唯一会把提案变成 tombstone 的函数，会话里的 AI 用 `memory_dream` 的 `review` → `decide` 筛选，人在面板「记忆」页的提案段接受 / 驳回，旧参数 `apply: true` 被明确拒绝。重复识别升级为 CJK 二元组 / ASCII 词 / 包含度三通道混合，数字不一致时不会误判重复；遗忘分按类型权重 + 访问 + 新鲜度 − 年龄惩罚计算，`rule` / `decision` 与未决承诺永不进退役提案。访问记录写 `touches.jsonl`。不做知识提炼。
- **3.5.0**：备份页新增**导出可导入包**：把会话写成 chat.deepseek.com 导出格式 v3 的 ZIP（`manifest.json` + `chat_session_index.json` + `chat_sessions/<id>.json`），落在备份根 `import/`，供实验性「DeepSeek 会话导入」插件直接导入。映射 `REQUEST` / `RESPONSE` / `THINK`，失败轮次标 `FAILED`；上限 1000 会话 / 512 MiB 包 / 256 MiB 条目 / 80 字节标题。它只是可移植副本、不是恢复路径，无损恢复仍走目录级快照；按需触发，不参与定时备份。
- **3.4.0**：回收站改成**会话级入口**，不再占设置面板（「回收站怎么做到设置里？参考不是这么做的吧。」）。对照上游 `dsh-plugin-session-purge`：入口是会话「…」菜单里的一行「放入回收站」（`sidebar.workspaces.session.menu.item`，order 500，排在归档之后）+ 侧栏页脚的「回收站」入口（`sidebar.footer.action`，带待删数量）+ 两个 `shell.overlay` 浮层（移动确认框、回收站面板）。面板第 8 个分页删除，导航回到 7 页；`trash` 的取数、两段确认与三段列表都保留，只是搬进浮层。详见 [docs/UI.md](docs/UI.md)。
- **3.3.3**：修电脑控制**没有拒绝 DSH 自己的窗口**——契约写着「宿主窗口不可操作」，但只靠 `DenyPid`（本进程 pid），插件跑在 Electron 的 utility process 里，pid 对不上主进程，实测 `computer_use snapshot` 直接读到了宿主窗口。现在额外传 `-DenyExe process.execPath`，worker 按**可执行文件路径**拒绝整个 DSH 应用（`Test-DeniedExe`，大小写不敏感），status 回报 `denyExe`。真实 worker 复验：宿主 hwnd → `denied`，Chrome hwnd → `ok`（4 个节点）。测试条数不变（断言挂在原用例里）。
- **3.3.2**：修「回收站」页在真实宿主里读不出会话——3.3.1 直接读 `ctx.sessionPersistence`，而 Cordis 对未注入的服务会抛 `cannot get property "sessionPersistence" without inject`，页面因此只显示「读取失败」。两处改走 `ctx.get()`（与工作区注册表 / 会话服务一致），拿不到就按「没有会话根」拒绝。单测的假 ctx 换成 Cordis-strict Proxy（未注入属性一读就抛），并加一条严格 ctx 用例；测试 379 → 380。**8 个分页已在装好 3.3.1 的 DSH Web GUI 里逐页走查，回收站页的修复需要装 3.3.2 并重启 DSH 后再复验。**
- **3.3.1**：只动契约与仓库工具，不改运行时代码。`AGENTS.md` 从 86,341 字节拆到 23,998 字节（32,768 字节硬预算内）：事实来源、28 条约束全文、验证要求、文档索引分别迁到 [docs/FACTS.md](docs/FACTS.md) / [docs/CONSTRAINTS.md](docs/CONSTRAINTS.md) / [docs/VERIFY.md](docs/VERIFY.md) / [docs/INDEX.md](docs/INDEX.md)，顶层只留目录、范围、一条一句的事实来源与约束、验证入口与分页指针。新增契约门禁 `npm run check:instructions`（`scripts/instructions.mjs` + CLI + `test/instructions.test.js`，`npm test` 与 CI 都跑）：字节与行数预算、目录与标题一一对应、全文相对链接与锚点、分页指针、`docs/INDEX.md` 登记；顺带修掉 `docs/HISTORY.md` 8 处重复前缀与 README 三个 GitHub 锚点。详见 [docs/CHANGELOG.md](docs/CHANGELOG.md)。

- **3.3.0**：新增「回收站」分页与 `src/session-purge.js`——DSH 只能归档会话、不能删除，本插件补上删除：先移进回收站（只 rename 目录、可恢复），真正删除发生在下次启动 DSH 时或手动清空；删工作区成员名单、投影缓存、会话目录、spill 溢出，不删附件字节与搜索索引。活着的会话先停工作、驱逐内存条目再动文件；孤儿会话（父会话已不在）单独一段列出。**没有智能体工具**，只有人点面板才会删。详见 [docs/SESSION-PURGE.md](docs/SESSION-PURGE.md)。
- **3.2.0**：两条实时操作面按调研结论补齐正确性与能力——`web_test` 的 `click` / `hover` / `drag` 先做命中测试（被遮挡、屏外、隐藏或 `pointer-events: none` 一律失败并写清原因与下一步，`force: true` 只留给透明转发层），`fill` / `type` 校验目标类型并改用原生 value setter，新增 `hover` / `drag` / `select_option` / `scroll` / `back` / `forward` / `reload` 与 `withSnapshot`，每个会话各自一页（默认 4 页、最久未用淘汰），console / network 缓冲跟着会话走；`computer_use` 的窗口列表带进程名，密码管理器与 Windows 凭据 / UAC / 锁定屏 / 安全中心一律拒绝，新增 `move` / `drag` / `window`（最小化 / 最大化 / 还原 / 关闭），截图会识别近全黑帧并改用屏幕捕获、仍为空就报失败，快照对屏外与无框节点不再探测 UIA 模式，`Rect.Empty` 也不会再让快照崩掉。详见 [docs/WEB-COMPUTER.md](docs/WEB-COMPUTER.md)。
- **3.1.0**：新增「备份」分页与 `src/backup.js`——按计划把 `storages/workspace.json`、`sessions/**/session.v4.jsonl*`、会话投影缓存、全局 `AGENTS.md` 与插件 `settings.json` 复制到 **DSH home 之外**（默认 `%USERPROFILE%\Documents\dsh-harness-backups`），每份快照带 `manifest.json`、默认保留 7 份；目录、间隔（1–168 小时）与保留份数可在面板改，动作只有「立即备份 / 打开备份目录 / 保存设置」。不备份凭据、profile 与浏览器数据。详见 [docs/BACKUP.md](docs/BACKUP.md)。
- **3.0.0**：新增 `web_test`（无头 CDP Web 测试，默认不移动真实鼠标）与 `computer_use`（Windows UIA 电脑控制，允许前台输入），两条面共用一套控制租约、急停与审计；面板新增第六个「电脑」分页与右下角接管浮层，停止键默认 `Esc`。详见 [docs/WEB-COMPUTER.md](docs/WEB-COMPUTER.md)。**面板与浮层尚未在装好的窗口里复验。**
- **2.10.2**：修 `memory_reconcile` 工具——它对账成功时调 `reconcileText`，但 2.9.0 起这个名字一直没被 import，所以工具一调就报 `reconcileText is not defined`（单测直接 import 函数，照不出来）。补上 import，并新增一条接线测试：`index.js` 里以 `name(` 形式调用的每个 `src/*.js` 导出名，都必须出现在 import 或本地声明里。
- **2.10.1**：修掉「取消剩余」实际上按不动的问题——整批整理原来是一段同步循环，跑起来就把事件循环占住，取消请求要等整批跑完才读得到。现在每整理完一个工作区就让出一次事件循环，取消会停在「还没轮到的」那些工作区上（正在整理的那个照旧做完）；请求发出后按钮置灰、`title` 写明原因，接口 `cancel` 在没有批次在跑时回 200 + `applied: false`（不再回 409）。
- **2.10.0**：新增夜间做梦——按 settings.json 的计划（默认关闭、间隔 1–168 小时）在后台对**所有已注册工作区**批量整理，报告写回设置并显示在「记忆」页；不会调模型、只写各项目自己的 memory/。`memory_dream` 增加 `all: true` 批量模式。`npm test` 从 287 升到 297。旧配置无 memory 块时按默认值（停用、24 小时）补齐。
- **2.9.0**：新增「记忆」分页与四个记忆工具（`memory_write` / `memory_search` / `memory_reconcile` / `memory_dream`）。记忆存在所选工作区的 `<项目>/memory/`（append-only JSONL + 插件生成的 `MEMORY.md` 索引，硬上限 200 行 / 25KB），面板可重建索引与做梦整理；外部来源只进隔离区，永远不能写成规则。不迁移任何旧数据，不装即无影响。
- **2.8.2**：外观页取消，配色跟着 DSH 的深色 / 浅色自动切换（深空黑曜 / 白昼冷晶），「跟随宿主」与动效档位、光学外观开关一并删除；输入卡上的银白流光边按用户要求取消。旧 `settings.json` 里的 `appearance` 块读取时直接丢弃，下次写入不再保留；不需要改任何配置。
- **许可证**：2.0.0 起整包改为 **GPL-3.0-only**（因为移植了上游 GPL 代码）；`1.10.3` 及更早的版本仍是 MIT。
- **卸载**：插件页移除即可，托管组件目录留在原处，删掉目录即彻底清理。

安装是否成功以插件页的 `application` 结果和新会话里的面板 / 工具为准，不以日志或下载进度推断。

---

## 使用

### 面板的七个分页

| 分页 | 做什么 | 唯一事实来源 |
| :--- | :--- | :--- |
| **档位** | 五个按钮，点一下写入所有已挂载的预设压缩引擎 | `src/levels.js` 的 `COMPRESSION` |
| **记忆** | 所选工作区记忆库的状态、索引预算、承诺与漂移，以及三个维护动作（含提案审批） | 该工作区的 `<项目>/memory/`（`entries.jsonl` / `quarantine.jsonl` / `proposals.jsonl` / `touches.jsonl` + 生成的 `MEMORY.md`） |
| **规则** | 全局规则整份编辑；下半张卡编辑所选工作区的补充规则（插到它 `AGENTS.md` 开头） | `<DSH home>/AGENTS.md`、`<DSH home>/storages/workspace.json` + 各工作区 `AGENTS.md` |
| **模型和组件** | 六套组件的状态、下载、重新检测与下载根目录，以及两行本地模型 | `src/components.js` 的 `COMPONENTS`、`src/models.js` 的 `MODELS` |
| **GitHub** | 账号、token scope、设备码登录、网络体检 | `gh` 自己的存储（插件不读凭据） |
| **电脑** | 桌面 worker / Web 测试状态、控制租约、急停与最近审计 | `src/control.js` 的租约与 stop 文件 |
| **备份** | 每轮增量会话副本（默认保留 50 轮）+ 手动整树快照：目录、保留份数、上次结果 | src/backup.js、settings.json 的 `backup` |

所有动作按钮都常显：条件不满足时渲染成置灰并用 `title` 写原因，不会整块消失。面板宽度 ≤ 720px 时导航条变横向并换行。

### 规则：全局与工作区

全局规则整份写入 `<DSH home>/AGENTS.md`；工作区规则只写插件自己的**受管块**，保存时插到该工作区 `AGENTS.md` 的**开头**（没有文件就创建），块下面原有的正文原样保留，面板也不显示这份文件的内容。两处写入都原子、去 BOM、CRLF→LF、保留单个结尾换行，单次上限 100,000 字符，超出直接 413 而不是截断；系统提示只带最新 2,000 字符摘要。

受管块只认文件开头：围栏必须是首个非空行加上后面一整行的结束标记，正文里顺口提到这两个标记不算（本仓库自己的 `AGENTS.md` 就提到过两次）；半个围栏（只有开头没有结尾）按空块处理，保存后不会出现第二个开头；补充规则里出现整行围栏标记时直接 400、文件不动。

### 记忆

「记忆」页管的是**跨会话保留结论**，和压缩（改写本次会话历史）是两件事。记忆放在项目里，而不是藏进插件目录：所选工作区的 `<项目>/memory/` 下是四份只会追加的 JSONL（`entries.jsonl`、`quarantine.jsonl`、`proposals.jsonl`、`touches.jsonl`）和一份**由插件生成**的 `MEMORY.md` 索引。索引就是会话开头注入的那一份，硬上限 **200 行 / 25KB**，超了页面直接写「超限」而不是静默截断；没有插件标记的 `MEMORY.md` 会被当成手写文件移开一次并在页面报告，绝不静默覆盖。

四个工具读写这份记忆，`memory_write` 只存「以后会重新推导一遍」的东西：决策与理由、被否方案、验证过的规则、失败根因、承诺、待决问题。写之前过三道闸——完全重复直接返回原条目（不写第二份）；近似重复要么 `supersedes` 旧条目、要么显式 `force`，判定是**三通道混合**：CJK 二元组 Jaccard、ASCII 词 Jaccard、短句包含度（两边各 ≥ 5 个 token），综合分 ≥ 0.8 或包含度 ≥ 0.9 都算；两侧都带数字且没有共同数字时（「上限 5000」对「上限 8000」）不会被当成重复；与既有规则矛盾的必须取代旧条目，否则拒绝。`source: "external"`（网页、素材站、第三方 PR）只能进隔离区，**永远不能成为 rule / decision**，也不进索引。`memory_search` 按词与字符二元组重叠打分，命中会记一次访问（`touches.jsonl`，只用于遗忘分）；`memory_reconcile` 报逾期承诺、证据路径消失、过期条目、近重复、矛盾、待处理提案、遗忘候选与隔离区。

**整理是提案制（3.6.0）**：`memory_dream` 不再自动合并。默认动作 `propose` 只往 `proposals.jsonl` 写 `merge` / `retire` / `conflict` 三类提案，一条也不改；同一组目标只会有一份提案，被驳回后也不再提。会话里的 AI 先 `review` 看 open 提案（含两条 claim、相似度、重要度与建议保留方），再 `decide` 传 `approve` / `reject` / `keep` / `reason`——只有批准才会落下 tombstone（`merged` / `retired` / `conflict`）。旧的 `apply: true` 会被明确拒绝并指路，插件没有任何「自动应用」开关。退役候选按**遗忘分**排序：类型权重（rule 3 / decision 3 / fact 2 / promise 1.5 / skill 1.2 / episode 1 / question 0.8）+ 访问 + 180 天半衰期的新鲜度 − 每满 90 天 0.3 的年龄惩罚；只有「年龄 ≥ 90 天且分 < 0.6」或已过 `expiresAt` 的条目会被提议，`rule` / `decision` 与未决承诺永不入选。这条链路完全是确定性的，不调模型；换词的同义改写仍可能漏掉——语义版要等有模型端点之后再做。

面板只做这几件事：切工作区、看状态（条目数、承诺、索引行数/字节、漂移、隔离区）、触发「重新检测 / 生成提案」，以及在提案段逐条「接受 / 驳回」。索引没有单独的重建按钮：每条写入都会重建 `MEMORY.md`，面板读状态时宿主再自动补一次（缺失或落后于 `entries.jsonl` 就重写，手写文件不动）。条目本身只由工具写，面板不会替人编一条记忆，也不提供绕过提案的直接删除。接口是 `GET/POST /compression-tiers/api/memory`（`index` / `propose` / `decide` / `reconcile`）。

卡片最后一节是**夜间做梦计划**（2.10.0，3.6.0 起只产提案）：启用 / 停用、间隔 1–168 小时（默认 24）、上次与下次运行、最近一轮的工作区 / 新增提案 / 待处理数，动作行三个按钮常显（启用·停用 / 保存计划 / 立即提案）。计划存在 `settings.json` 的 `memory.dream`；启用后宿主每 5 分钟查一次到期（激活后 10 秒起跑，避开引擎重建），每轮对**所有已注册工作区**逐个 `dream(propose) + reconcile`，一个坏项目只失败它自己。整批在项目之间**让出事件循环**（2.10.1），所以面板轮询读得到「运行中…」、间隔输入与「立即提案」在此期间置灰。**没有「取消剩余」**（3.13.0 删）：批次一开始就只会跑完，面板不给人再学一个按钮；宿主接口仍收 `cancel`，`shouldStop` 也仍只在项目之间检查。每轮把 `lastRunAt` 与一份有界报告（≤50 个工作区、≤8 KB：新增提案 / 合并 / 退役 / 矛盾 / 待处理 / 索引超限 / 外部写入 / 证据漂移 / 逾期承诺）写回设置。接口 `GET/POST /compression-tiers/api/memory/dream`（`save` / `run` / `cancel`），工具侧对应 `memory_dream` 的 `propose` + `all: true`。

### 本地备份

DSH 的工作区与会话都只存在 `<DSH home>` 一处，目录被删就什么都没有了。3.1.0 的「备份」页把**恢复会话真正需要的那几样**复制到 DSH home 之外，默认 `%USERPROFILE%\Documents\dsh-harness-backups`；**3.12.0 起每完成一轮就增量复制这一条会话日志**（默认每会话保留最近 50 轮），整树快照改为手动「立即备份」，时间计划删除：

| 内容 | 路径（相对 `<DSH home>`） | 缺省时 |
| :--- | :--- | :--- |
| 工作区注册表 | `storages/workspace.json` | 没有可备份的会话时跳过本轮 |
| 会话日志 | `sessions/<工作区>/<会话>/session.v4.jsonl[.zstd]`（跳过符号链接） | — |
| 会话投影缓存 | `storages/session_projcache/sessions/*.json` | — |
| 全局规则 | `AGENTS.md` | 记一条「跳过」 |
| 插件设置 | `compression-tiers/settings.json` | 记一条「跳过」 |

每完成一轮，宿主在 `turn/end` 后约 500ms 把该会话日志复制到 `<备份根>/turns/<工作区>/<会话>/<时间>-turn-<轮次>.jsonl[.zstd]`，每会话只保留最近 **50** 轮（1–200 可调）；复制时比较前后大小与 mtime，仍在增长就重试，最后仍变则标 `live: true`。手动「立即备份」写一个 `backup-YYYYMMDD-HHmmss/` 目录（先写 `.staging-*` 再整目录改名），里面 `manifest.json` 记录来源 home、插件版本、文件数、字节数与每个文件的 `sha256` / `mtime` / `live`；默认保留最近 **7** 份（1–30 可调），轮转只删「名字匹配且 manifest 合法」的目录。不压缩、不上传、不调模型。

save|run|open }` 之外，目录必须是 DSH home 之外的绝对路径，写在 home 里会被 400 拒绝并在读取时回落默认值。'save'|'run'|'open' }` 之外，目录必须是 DSH home 之外的绝对路径，写在 home 里会被 400 拒绝并在读取时回落默认值。

**不备份**：`.credentials.yaml`、`profiles/`、Chrome 或任何浏览器数据、工作区里的代码与文件。恢复步骤、manifest 格式与限制见 [docs/BACKUP.md](docs/BACKUP.md)。

### 导出可导入包：给「DeepSeek 会话导入」用

3.5.0 在备份页加了一个显式动作「导出可导入包」：把会话写成 **chat.deepseek.com 导出格式 v3** 的 ZIP（`manifest.json` + `chat_session_index.json` + `chat_sessions/<id>.json`），放在备份根下的 `import/`，文件名 `deepseek_data-<时间>.zip`。在插件页启用实验性「DeepSeek 会话导入」后，用「新会话」旁的上传箭头选这个包，就能把对话导进任意工作区继续聊。

- 映射：用户消息 → `REQUEST`，助手正文 → `RESPONSE`，推理 → `THINK`；失败 / 被拦的轮次写 `status: "FAILED"`（导入器把它显示成错误行、不进模型上下文）；工具调用、附件、压缩历史不带。
- 限制照导入器来：一次 ≤ 1000 个会话、ZIP ≤ 512 MiB、单条目 ≤ 256 MiB、标题截到 80 字节；超限直接报数字，不产出半个包。
- **它不是恢复路径**：工作区绑定、cwd、模型选择、工具调用与附件都会丢；无损恢复仍用目录级快照（把 `backup-*/sessions/...` 复制回 `<DSH home>/sessions/`）。

### 回收站：两步删除会话

DSH 本身只能归档会话，不能删除。3.3.0 起本插件补上删除，并把它拆成**两步**。删会话是**会话级动作**，入口跟着会话走（与上游 `dsh-plugin-session-purge` 一致），不在插件设置面板里：

- **会话「…」菜单**里多一行「删除会话」，排在宿主自己的归档之后：先出确认框（列出将移出的目录数、运行中标记，子会话可以取消勾选），确认后才动。
- **侧栏页脚的「回收站」入口**（带待删数量）：点开是回收站浮层，只列出**已经删进回收站**的会话（恢复 / 立刻删除）与孤儿会话，底部是「清空回收站」与「刷新」。面板导航里没有回收站分页。

1. **放入回收站**：停掉该会话正在跑的工作、驱逐宿主内存里的条目（Windows 上写句柄因此立刻释放）、从工作区成员名单里摘掉它（这一条让侧栏行消失），然后把**整个会话目录** rename 进回收站。这一步**不删任何字节**，随时可以恢复。
2. **真正删除**：发生在**下次启动 DSH** 时（插件激活时扫描回收站），或在回收站浮层里点「清空回收站」/「立刻删除」。删的是会话目录、投影缓存记录、spill 溢出、工作区成员名单与归档 / 置顶标志。

浮层只有两段：**待删除**（恢复 / 立刻删除）与**孤儿会话**（父会话已不在的隐藏子会话与分叉会话，侧栏已经没有入口，只能在这里逐个处理）。3.16.3 起浮层不再列「可删除的会话」——还在 DSH 里的会话不会显示成回收站条目，删它请用那个会话自己的「…」菜单。回收站位置是 `<DSH home>/compression-tiers/session-trash/`。

**不删**附件字节（内容寻址、多个会话共用）与搜索索引（派生数据自行对账）。**没有智能体工具**：模型不能自己删会话，只有你手点才会发生。恢复后要**重启一次 DSH** 才能继续在那个会话里对话（运行时与页面状态是启动时建立的）。细节、接口与安全闸门见 [docs/SESSION-PURGE.md](docs/SESSION-PURGE.md)。

### 配色：深色深空黑曜，浅色白昼冷晶

外观页在 2.8.2 取消：没有配色选择器、没有「跟随宿主」、也没有动效档位与光学外观开关。皮肤只有一套配对，由 DSH 自己的深色 / 浅色决定用哪一半，切 DSH 主题就跟着切，不用回面板：

| 主题 | 属性 | 画布 | accent | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| **深空黑曜** | `body[data-ds-dark-theme]` | `#0A0A0C` | `#6F9BFF` | DSH 深色时启用：近黑石板 + 靛蓝 accent |
| **白昼冷晶** | 默认（浅色） | `#F4F7FB` | `#2563EB` | DSH 浅色时启用：上游 Obsidian Prism 的白（`#F4F7FB` 画布、`#FFF` 卡片、`#2563EB` accent） |

皮肤走宿主官方的主题服务（`overrideTokens`）：面板页、输入框上方那一行、portal 到 body 的菜单各带一份 token，同时把整套 token 叠加到宿主主题上，于是侧栏、消息气泡、输入框、菜单与代码块一起换色。旧配置里的 `appearance`（包括 2.0.0 的 `warm` / `alabaster`）读取时丢弃，不影响升级。

### 主题美术

只换 token 的话宿主表面还是平的。插件还会把上游 `style.css` 里能用**语义锚点**表达的那层美术画上去：用户气泡换成 16px 圆角的烟熏表面（顶部 2.2% 光泽 + 1px 描边 + 内侧高光 + 深落影）、引用块左侧 1.5px 的 accent→冷紫竖条、`hr` 收成 84% 宽的发丝渐变、滚动条收成 6px 细条、输入卡顶部一层 3% 光泽；对话正文的行距放宽到 1.72。所有选择器只用 DSH 自己的语义属性（`[data-conversation-region]`、`[data-message-bubble]`、`[data-composer-card]`、`[data-conversation-scroll]`），不碰哈希类名，命中不到就自然不生效。

**对话区不再画底光**：3.15.0 取消了对话区底部那条静态渐变和输入区底座上的 `::before` 复制层，也一并删掉 `--ct-glow-height` 的实测代码；对话背景归还宿主，样式表里没有背景 canvas、没有帧、没有动画。输入卡与遮罩仍然归宿主：卡片保持不透明，正文滚到卡上方就被裁住。

美术层常开（2.8.2 取消「光学外观」开关），打开时还会顺手把宿主那行浅色统计字（`[data-composer-stat]`）和底栏那颗 `○ 5%` 上下文环（`[data-composer-dock]` 里 `aria-haspopup='dialog'` 的按钮）藏起来——同样的读数已经在试管浮窗里。

### 模型和组件页

一张卡片里的两段列表：上面是六套托管组件，下面是三行本地模型，每行是名称与钉住版本、状态、行尾「下载 / 重新检测 / 打开文件目录」；行内不显示路径（只保留进度与实时下载速度、二进制名称与来源、错误），单行不套卡片，状态没读到时整行仍在、按钮置灰。**打开文件目录**由宿主执行：面板只发 id，宿主按托管布局（`<toolsPath>/<id>`、`<root>/models/<id>`）自己解析目录并校验存在，目录还没有时按钮置灰写原因，页面传来的路径一律不执行——浏览器打不开资源管理器，也不该打开任意路径。列表下方是下载目录（`settings.json` 的 `toolsPath`），迁移只接受绝对路径、整体搬六套组件、任一下载进行中 409。

本地模型目前有三个：

| 模型 | 来源 / 许可 | 体积 | 位置 |
| :--- | :--- | :--- | :--- |
| **FLUX.2 [klein] 4B**（蒸馏 4 步） | [`black-forest-labs/FLUX.2-klein-4B`](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B)，Apache-2.0；[ModelScope 官方镜像](https://modelscope.cn/models/black-forest-labs/FLUX.2-klein-4B)同路径同字节 | 18 个 diffusers 文件，约 **15.98 GB** | `<下载根>/models/flux2-klein-4b` |
| **DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic**（GGUF Q4_K_M） | [`mradermacher/…-GGUF`](https://huggingface.co/mradermacher/DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic-GGUF)，Apache-2.0；ModelScope 无镜像 | 1 个 GGUF，约 **5.78 GB**，适合 8 GB 显存 | `<下载根>/models/deepseek-v4-pro-qwen3.5-9b-heretic-gguf` |
| **Qwen4-35B-A3B-Uncensored**（GGUF IQ4_XS） | [`benthecarman/…-GGUF`](https://huggingface.co/benthecarman/Qwen4-35B-A3B-uncensored-GGUF)，Apache-2.0；ModelScope 无镜像 | 1 个 GGUF，约 **30.3 GiB**（含 20.5B Engram），需 32 GB 内存 | `<下载根>/models/qwen4-35b-a3b-uncensored-gguf` |

FLUX 只取 diffusers 最小集（transformer、两段文本编码器、VAE、tokenizer / scheduler / 配置）；仓库里那份重复的单文件 transformer 与三张预览图不取。DeepSeek 只取 Q4_K_M 那个 GGUF，仓库里的 mmproj、F16 与更大的量化文件不取，所以是纯文本权重。Qwen4 同样只取一个 IQ4_XS 文件，仓库里的 Q2_K / Q4_K_M / Q5 / Q6 / Q8、mmproj 与 MTP 草稿头都不取；它需要带 Qwen4 支持的 llama.cpp（主线自 `ggml-org/llama.cpp#33626`），8 GB 显存得靠 MoE 专家卸载。下载逐文件走 HTTP Range 续传，失败留下的 `.part` 下次接着下，只有完整文件才改名落盘——所以状态只有「未安装 / 下了一部分 / 已安装」三种。接口是 `GET/POST /compression-tiers/api/models`，同一时间只允许一个下载任务，下载中再点返回 409。

下载端点默认**先走 ModelScope，再走镜像 `hf-mirror.com`，最后回落 `huggingface.co`**：`huggingface.co` 在国内多数网络不可达（第一版只认它，用户看到的就是 `fetch failed (gave up after 4 attempts)`）；`hf-mirror.com` 连得上，但大文件被转到 `cas-bridge.xethub.hf.co`，实测只有约 150 KB/s（15.98 GB 要一天）；ModelScope 上有一份官方 BFL 镜像仓库，18 个文件与上游**同路径同字节**，同一台机器实测大文件约 33–38 MiB/s。DeepSeek 这个社区仓库没有 ModelScope 镜像，会落到 `hf-mirror.com`；Qwen4 也没有镜像，30.3 GiB 走 150 KB/s 的镜像要按天计，急用可以设 `DSH_HF_ENDPOINT` 指到更快的镜像。每个文件都按这个顺序尝试，`.part` 在各端点之间共享。要换别的镜像就设环境变量 `DSH_HF_ENDPOINT`。所有端点都失败时，面板那一行的错误会写清**每个 host 与原因**，不再只有一句 `fetch failed`。

### 本地推理：让 DSH 模型选择器里出现本地模型

下载完 GGUF 之后，列表下方还有一段「本地推理」（同一张卡片，不是新分页）：状态行（服务状态 · 端点）、提供方行（`local-llama` · 模型别名）、注册行（**已注册到 DSH** / 未注册 · 设置条目 · 路由实际回答的模型 id）、错误行与最近 6 行服务日志，以及六个常显按钮：**启动本地服务 / 停止本地服务 / 重新检测 / 测试对话 / 注册到 DSH / 移除注册**，不可用时置灰并在悬停提示里写原因。

3.18.0 起这一段按 `LOCAL_MODELS` 渲染两块：DeepSeek 9B（`local-llama`，11435）与 Qwen4（`local-qwen4`，11436、固定 32768、`--n-cpu-moe 99`、KV q8、不加 DRY），每块有自己的六个按钮。8GB 显存装不下两台服务，**启动一块会先停掉另一块**；两个 provider 同时注册，所以模型菜单里两个都能选。

- **服务归插件托管**：启动后插件按 spec 在 `127.0.0.1:11435`（9B）或 `11436`（Qwen4）上拉起 `llama-server`——9B 带 `-c <窗口>`、`-ngl 99`、`--alias deepseek-v4-pro-qwen3.5-9b-heretic`、`--repeat-penalty 1.1` 等；Qwen4 带 `-c 32768`、`--n-cpu-moe 99`、`-fa on`、`-ctk/-ctv q8_0`、`--repeat-penalty 1.0`——等到 `/v1/models` 报出对应别名才算就绪；停止、卸载插件或关掉面板都会结束它，不留孤儿进程。二进制不随包分发，从 PATH 找 `llama-server`（例如 `winget install llama.cpp`），找不到就在面板里写明，不替你下 ~200MB 的运行时。
- **上下文默认 64k，可调**：3.16.0 的 8192 连一次请求都装不下（DSH 的 system prompt + 工具 schema 就有 17,900 tokens，llama-server 直接回 `exceed_context_size_error`）；3.16.1 的默认 32768 又太小——官方压缩器要留 65,536 的输出余量，窗口比它还小就干脆拒绝这条路由，自动压缩一次都不会发生。3.16.4 起默认 `-c 65536`，旧配置里的 32768 读到时按「未设置」迁到 65536，其它值原样保留。要改就编辑 `settings.json` 的 `local.contextWindow`（8192–131072），然后**重新启动本地服务**（`-c` 是进程级参数），面板状态行会显示当前窗口，注册的路由窗口会跟着同步。这台 8 GB 卡的实测：32k 能加载、16k tokens 的提示 12.3 秒处理完；64k 也能加载（KV 溢出到内存、更慢）。
- **本地模型也会压缩，不再聊久复读**：官方 `dsh-compaction-basic` 的阈值是 `min(窗口 × 档位比例, 窗口 − 输出预留 − 65,536)`，而本地窗口小于这个 65,536 余量时它会直接拒绝该路由（`TargetPressureConfigError`，只警告一次），所以以前用本地模型时上下文只会一路涨到窗口上限、靠 llama-server 截断历史，模型于是开始复读。现在插件给引擎写一条本地专用的 `modelPolicies` 余量（随窗口 4,096–24,576；65,536 窗口下标准档在 **32,768 tokens** 触发、保留约 9,175——输出预留 3.16.11 起是 8,192），`[context]` 行按同一口径报告，你也可以用 `compression_tiers` 的 `routeLines` 覆盖它。启动参数另加 `--repeat-penalty 1.1` / `--repeat-last-n 256`，外加 DRY 采样（`--dry-multiplier 0.4` / `--dry-base 1.75` / `--dry-allowed-length 3` / `--dry-penalty-last-n 1024`）压住成句复读，并用 `--no-context-shift` 禁止服务端静默丢历史——超窗应该报错给 DSH 处理，而不是让模型看到没有 system prompt 的残片。改完这些要**重启本地服务**才生效。
- **自动注册**：DSH 的 provider 路由就是官方 `llm-pi-ai` 条目的配置，所以注册走官方设置服务、只写 `providers['local-llama']` / `providers['local-qwen4']` 两个键（每个本地模型一个 provider）——不装第二个 `llm-pi-ai` 实例（每个实例都声明完整 catalog 目录，第二个必撞 `DUPLICATE_DIRECTORY`），也不改宿主别的行。具备三个条件（GGUF 完整、`settings.json` 的 `local.autoRegister` 不为 `false`、距上次尝试超过 60 秒）时，打开这一页就会自动注册，两个模型随即出现在 DSH 的模型选择器里；「移除注册」把它置为 false，下次启动也不会偷偷写回。
- **思考开关就是 DSH 的推理档**：模型菜单里那行推理等级（也是插件滑块的位置）对本地模型只给 **Off / High** 两档——Off 会把 `enable_thinking: false` 发进 llama.cpp 的 chat template，实测「2+2」从 29 tokens 降到 2 tokens 且不再产出 `reasoning_content`；High 恢复思考。**3.16.11 起默认是 Off**：开思考的多轮对话从第 3 轮起会在 thinking 里反复自我规划，预算打满后直接返回空内容，关思考的 7 轮闲聊零重复；想用推理在菜单里选 High 即可。没有另做面板开关，也不需要重启服务。
- **测试对话**走官方 `ctx.llm.stream`，也就是真的从 DSH 的模型面走一遍 pi-ai → llama-server，回一段文本或一条错误，用来确认「选择器里能选、选了能聊」，而不是另开一条 `/v1/chat/completions` 直连冒充。

> 8 GB 显卡上的实测：9B 用 `-ngl 99` + 65536 上下文能装下；Qwen4 用 `-c 32768 --n-cpu-moe 99` 也能跑（100 轮角色扮演平均 11.6 s/轮），但预填充只有约 46 tok/s，DSH 的 1.8 万 token 系统提示意味着首 token 要等几分钟。同一时间只能启动一个本地服务。

### 输入框上方那一行

`conversation.input.dock` 是输入框正上方的整宽槽，插件在这里注册 `compression-repo`：

- **试管触发器**：显示当前占用百分比，点开上下文试管浮窗；
- **仓库胶囊**：给当前会话绑定一个在线仓库，`github_push` 默认推到它；空会话里也渲染，菜单向上弹出；
- **状态小字**：胶囊还在读仓库列表、或保存绑定失败时，在胶囊左边写一行状态。

槽里按 `order` 升序排队（上小下大），原则是**跟原版输入卡亲密性强的 UI 优先靠近输入卡，插件次之**：智能体用 `todo_write` 起的「任务」清单条（`todo`，order 0）、工作树进度（5）、目标条（10）、队列（20）这些宿主自己的行都贴着输入卡，本行取 `order: -1000` 排在它们全部之前。所以上到下固定是 **仓库栏和试管 → 任务栏 → 输入卡**。

试管里的液体不是一张图：移植的 `vial-core.js` 在 96×220 的 canvas 上跑一个 24 节点的浅水波模拟，倾斜或开关浮窗时液面会荡一下。菜单默认上拉，上方不足 200px 且小于下方时才翻成向下；↑ / ↓ / Home / End / Enter / Esc 全键盘可用。

### 空白会话的用量看板

只有当宿主把会话标成空白（`session.blank`，也就是还没发过第一条消息）时才浮起本机用量看板：这种情况下拿不到 `contextPressure`，试管整支不出现。有消息的会话**永远不画看板**——切换会话时投影还没到也一样，所以不会闪一下、也不会把宿主那一段推下去。看板照搬上游 Studio 首页那张 bento 卡的排版：

- **位置**：卡片 portal 到 body（`.ct-heat-layer`，`position: fixed`），按聊天区与输入区的实测矩形落位——水平居中于聊天区、底边贴着输入区上沿 16px；窗口不够高就 900 → 360px 逐级缩小，绝不盖住宿主的问候语。**输入框上方那一行在空白会话里整行不渲染**，输入卡仍在最底部；
- **对话栏一起下移**：宿主原本把「欢迎语 + 快捷按钮 + 输入卡」整块居中在聊天区，现在空白会话里把整块推到底部、离聊天区底 24px；看板按宿主**原始**座位定位，所以往下走的只有红圈那一块。这层位移只由 `body[data-ct-blank='on']` 与一个 CSS 变量控制，有读数时属性与变量一起撤掉；
- **双栏**：左栏「活跃轨迹」（标题行 → 满宽网格 → 发丝线 → 大号总量 + 小字摘要），右栏「模型用量」（每个模型一条 5px 轨道 + 百分比 + 会话数）；窄于 660px 两栏堆叠；
- **标题行**：左边「活跃轨迹」，右边 7天 / 30天 / 全部 分段控件——切换会重新取数，强度按窗口内峰值重算；
- **网格**：26 周 × 7 天共 182 格，列优先（一列一周、从上到下周一…周日，周一对齐），今天之后与窗口外的格子留空；列宽均分卡面、格子随宽度缩放成方格；
- **五档强度**：一格一个**本地日**，颜色按当日 token 占窗口内峰值的对数分五档，没有用量的日子是淡底；悬停浮出玻璃胶囊，写「日期」与「token · 会话数」；
- **模型用量**：每个会话按它最后使用的模型归桶（缓存只有 `modelSelection.val.lastUsed`，卡片自己也写「按会话归属」），按份额排序最多六行；
- **数据只读、不复制**：读的是宿主自己写的 `<DSH home>/storages/session_projcache/sessions/*.json`，一条会话的 token = `uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens`，按 `identity.createdAt` 的本地日归集；坏 JSON 与没有 usage 行的会话跳过，目录不存在就是空网格，**不编 0 也不摆假数据**；
- **接口**：`GET /compression-tiers/api/usage?range=7d|30d|all` 按窗口出网格与汇总，客户端按窗口各缓存 60 秒。

### 官方模型菜单里的推理滑块

输入框里的「模型」按钮点开就是官方模型菜单：根面板两行（模型 / 推理等级），下面多出插件注入的那一条轨道。

- 拖动轨道、点某一档、或按 ↑ / ↓ / Home / End：写入立刻发生，官方行与触发器副标题同时更新；
- 档位名（关闭 / 低 / 高 / 最高 ……）由宿主随模型下发，插件不翻译、不写死；
- 几何对齐参考插件 [`dsh-codex-effort-slider`](https://github.com/Microqian2th/dsh-codex-effort-slider)：28px 胶囊轨道、直径等于轨道高度的白色圆钮、3px 档位点，填充停在旋钮圆心；过了中间档轨道开始「通电」——紫色星云盖住已填充段、一道扫光横过、22 颗星尘横向飘过，满档最亮；
- 写入中轨道变忙碌态并锁住；被拒（会话被写者占用等）则在轨道下方写原因，旋钮退回宿主确认的档位。

挂载是 fail-open 的：宿主没有 `modelDirectories` 服务、当前模型没有 `reasoning.efforts`、只有一档、菜单没开、或者写入被拒，都退回「什么都不加」。锚点只用语义属性（`aria-haspopup="menu"` + `aria-controls` 找菜单、`role="menuitem"` 的行配上行首标签文字认出「推理等级」、`[data-composer-card]` 判归属），不认 DSH 的哈希类名。

### Web 测试与电脑控制

3.0.0 新增两条实时操作面，共用一个控制租约、急停与审计：

- **`web_test`（默认不抢鼠标）**：在一个一次性 profile 的无头 Chromium 里打开网页，用 `snapshot` 拿带 `ref` 的无障碍树，再按 `ref` 点击 / 悬停 / 拖拽 / 填表 / 选择 / 按键 / 读取，也可以滚动、前进后退、刷新、等待、执行表达式、截图、查看 console / network。页面输入走浏览器自己的输入管线，**真实光标与前台窗口不会移动**；`open` 只接受 http(s)、`about:blank`、`data:text/html`，浏览器空闲 10 分钟自动关闭。**点之前先判定能不能点**：被弹层挡住、在视口外、隐藏或忽略指针事件的元素会直接失败并给出遮挡者与下一步，绝不把「点在遮罩上」报成成功（`force: true` 只用于透明转发层）；`fill` / `type` 只接受输入框、文本域或 `contenteditable`，写入走原生 value setter 并派发 `input` / `change`，`select_option` 只支持原生 `<select>`。每个会话各自一页（默认 4 页，最久未用的被关闭），console / network 缓冲互不串台。截图写 `<DSH home>/compression-tiers/web-test/shots/`，有 `attachments` 服务时同时作为图片块返回。
- **`computer_use`（Windows）**：通过 UI Automation 列窗口、读控件树、按元素 id 点击 / 悬停 / 拖拽 / 赋值 / 按键 / 滚动，也可以最小化、最大化、还原或关闭窗口；没有可寻址元素时才用真实鼠标键盘。worker 是独立的 Windows PowerShell 5.1 进程，元素 id 只对最近一次 snapshot 有效。窗口列表带进程名，**密码管理器与 Windows 凭据 / UAC / 锁定屏 / 安全中心一律拒绝**，DSH 自己的窗口按 pid 拒绝。截图用 `PrintWindow`，结果近全黑就改用屏幕捕获，仍为空则报失败而不是交回一张黑图。
- **人类接管（3.8.0 起桌面是屏幕级提示）**：面板「电脑」页或右下角浮层可以随时停止；停止快捷键默认 **`Ctrl+Shift+E`**（可在面板改成 `Ctrl+Alt+Q` 这类组合）。桌面接管时整个屏幕四周亮起**原生渐变光晕**并标出「按 <热键> 中止」，切到任何软件都看得见（覆盖虚拟屏幕的 WPF topmost 透明窗口，鼠标穿透、不抢焦点、不上 Alt+Tab）；`web_test` 租约仍用页面内那圈边缘。停止会同时清租约、关闭 Web 浏览器、结束 UIA worker 与光晕，本轮不得重试；恢复只允许在面板点「恢复」，agent 没有 resume 动作。热键进程独立于 UIA worker，`RegisterHotKey` 被别的软件占用时自动退回低级键盘钩子。每个动作写一行审计（最多 500 条）。
- **设置**：`settings.json` 的 `computer.stopHotkey` / `computer.leaseMinutes` / `computer.audit` 与 `webTest.headless` / `webTest.timeoutMs`；面板「电脑」页可改停止键与租约分钟。
- **限制**：只做 Windows 桌面；不做 macOS / Linux、虚拟机 / 远程桌面隔离、OCR 或视觉定位；iframe 切换、文件上传下载尚未实现，HTML5 原生拖放可能需要页面自身配合；密码管理器等受保护应用没有「仍然允许」开关。详见 [docs/WEB-COMPUTER.md](docs/WEB-COMPUTER.md)。
- **验证状态**：`npm test` 覆盖租约、Web 纯函数与按会话分页、电脑控制格式化与黑帧判定；本机已实测 headless 的遮挡拒绝与 `force` 复核、`select_option` / `hover` / `scroll` / `drag` / 前进后退 / 双会话分页、导航后旧 ref 失效、截图不移动光标，以及 UIA 的窗口列表进程名、受保护应用拒绝、快照与 `PrintWindow` 截图。**面板与浮层尚未在装好的 DSH 窗口里复验，视觉按「渲染未验证」记录。**

### 视频、音频与字幕（media）

3.14.0 新增 `media`：把视频变成模型真正能读的两样东西——**带时间戳的文字**与**按需截取的画面**。它不把整段视频塞进上下文，而是先用 ffprobe 探测、需要时下载，再让智能体挑时间点取帧；同一段视频第二次提问直接读缓存。

- **三种取帧方式**：`at` 给一个或多个精确时间（单帧就是只给一个）；`start` / `end` + `fps` 覆盖任意时间段并调帧率（0.1–10）；`count` 均匀取 N 帧；另外可用 `scene` 阈值自动找镜头切换，找不到切点时回退均匀取帧并在结果里写明。单次默认 24 帧、最多 48 帧，宽度默认 1280，避免视觉 token 爆炸。
- **帧回到对话**：每帧是一张图片附件，文字清单按 `[HH:MM:SS.mmm] 路径` 列出同样的顺序；模型看到的是图片，智能体引用的是时间戳。
- **在线视频**：B站、YouTube 与直链走 yt-dlp（托管副本钉 `2026.11.23`，SHA-256 校验、`--version` 自检、原子替换；PATH 上的副本也可用）。`download` 在后台传输，`status` 看进度；默认最高 720p、30 分钟、2 GB，直播流拒绝。没有 yt-dlp 但 URL 本身是直链媒体时，ffmpeg 直接抓流。
- **字幕优先**：`subtitles` 的 `list` / `fetch` / `extract` / `read` 覆盖在线字幕、内嵌字幕与本地 `.srt` / `.vtt` / `.ass`；`fetch` 只下字幕不下视频。只有在没有字幕或字幕不可信时才 `transcribe`。
- **音频与转写**：`audio` 只抽 16 kHz 单声道音频；`transcribe` 分块调用 DSH 官方 `voice-input` bundle 的本地 SenseVoice，写成 `.txt` / `.srt` / `.json`。单次默认 10 分钟（最多 60），provider 只返回整段文本，所以 SRT 时间轴是块级的（coarse），结果里会明确写出来。
- **边界**：只接受 http(s) 与本地路径；拒绝 `file:` / `data:` / `ftp:`、带凭据的 URL、localhost 与私有网段；**不读浏览器 cookies、不绕过登录 / 付费 / DRM**。B站 1080p 与会员内容、YouTube 的可达性受平台与网络限制，失败会带原因。缓存位于 `<DSH home>/compression-tiers/media/`，`cleanup` 只清缓存、不删原文件。
- **安装**：ffmpeg 用「模型和组件」页装；yt-dlp 用 `media action=install target=yt-dlp`；语音识别需在插件设置里启用官方 voice-input bundle（首次约 239 MB）。`media status` 会逐项说明缺什么。

完整参数、缓存布局、故障排查与验证口径见 [docs/MEDIA.md](docs/MEDIA.md)。

### 十二个智能体工具

| 工具 | 作用 |
| :--- | :--- |
| `compression_tiers` | 读或切档位；可带按路由的 `headroomTokens` 覆盖（`provider model headroom [retain]` 行） |
| `compression_context` | 读实时占用、本档阈值与剩余空间；对话尾部的 `[context]` 行给的是同样的数字 |
| `compression_compact` | 排队一次主动压缩，本轮结束后执行；**不会**自己开始下一轮（压缩完等你说话）；期间你发的消息会取消排队任务 |
| `github_push` | 发布当前工作区：体检 → 密钥扫描 → 60 秒超时推送 → 失败分类；密钥命中会阻止推送，人工确认后 `force: true` 放行 |
| `memory_write` | 写一条项目记忆：去重、近似重复、规则矛盾三道闸；外部来源进隔离区 |
| `memory_search` | 按词与字符二元组检索记忆，可按 kind / scope 过滤，默认排除隔离区 |
| `memory_reconcile` | 只读体检：逾期承诺、索引超限、证据漂移、过期、近重复、矛盾、隔离区 |
| `memory_dream` | 提案制整理：`propose` 只写合并 / 退役 / 矛盾提案（不改条目），`review` 看 open 提案，`decide` 传 `approve` / `reject` / `keep` 才落 tombstone；`all: true` 跨工作区批量提案 |
| `web_test` | 无头 CDP Web 测试：打开 / snapshot 取 ref / 命中测试后点击、悬停、拖拽 / 填表、选下拉 / 滚动、前进后退刷新 / 读取 / 截图 / 等待 / eval / console / network；默认不移动真实鼠标，按会话分页 |
| `app_test` | 应用内渲染自检：在 DSH 页面里驱动本插件自己的面板（open / snapshot / read / styles / click / fill / wait / align / console），`align` 比较元素盒模型并报出偏差，不移动鼠标、不碰宿主其它 UI |
| `computer_use` | Windows UIA 电脑控制：列窗口（带进程名）/ snapshot / 按元素点击、悬停、拖拽、赋值、按键 / 滚动 / 窗口最小化、最大化、还原、关闭 / 截图 / 等待；受保护应用直接拒绝，停止键随时中断 |
| `media` | 视频 / 在线视频（B站、YouTube、直链）/ GIF / 字幕 / 音频：探测、后台下载、单帧或任意时间段 + 可调帧率取帧、场景切换、字幕列出 / 抓取 / 提取 / 读取、音频抽取与本地 SenseVoice 转写；帧以图片附件返回，缓存可清理 |

主动压缩永远让位于真人输入：你开口，排队就作废；正在跑的压缩不中断，但结束后不再注入续跑消息。多仓库场景由智能体在各自会话里调用 `github_push`——插件没有仓库列表，也没有推送按钮。记忆工具只写当前会话工作目录下 `<cwd>/memory/`，没有工作目录时直接拒绝。

---

## 五档参数

| 档位 | 自动触发 | 逐字保留 | 定位 |
| :--- | ---: | ---: | :--- |
| `gentle` 极轻 | 80% | 20% | 与官方默认一致，最贵最晚 |
| `light` 轻量 | 70% | 18% | 比官方早一档 |
| `standard` 标准 | 60% | 16% | **默认** |
| `aggressive` 积极 | 50% | 10% | 成本优先 |
| `max` 最大 | 40% | 6% | 最省 |

官方阈值公式逐字保留：`floor(min(W × thresholdRatio, W − O − 65,536))`，逐字保留量是 `(W − O) × retainRatio`。面板与试管按同一公式显示，`0.80` 是最贵的一档而不是中间档。

---

## 组件管理

六套托管组件装在同一个可配置根目录下。前四套是可执行程序：能识别系统 PATH 里的副本，托管副本优先，并插到本进程 PATH 最前（不写系统环境变量）。后两套是源码树，没有可执行文件，也就没有 PATH 那一段。

| 组件 | 托管源 | 位置 | PATH 目录 |
| :--- | :--- | :--- | :--- |
| GitHub CLI | `cli/cli` release，钉 `2.76.2` | `<root>/gh` | `<root>/gh/bin` |
| git | MinGit，钉 `2.56.1` | `<root>/git` | `<root>/git/cmd` |
| ffmpeg / ffprobe | gyan.dev essentials（浮动 release） | `<root>/ffmpeg` | `<root>/ffmpeg/bin` |
| Python | python-build-standalone，钉 `3.11.18+20261110` | `<root>/python` | `<root>/python`、`<root>/python/Scripts` |
| ComfyUI | `Comfy-Org/ComfyUI` 仓库归档，钉 tag `v0.46.0` | `<root>/comfyui` | 无 |
| ComfyUI MCP | `Comfy-Org/comfy-mcp` 仓库归档，钉 commit `6c43880` | `<root>/comfy-mcp` | 无 |

- **下载**：HTTP Range 续传、20 分钟超时、失败自动重试（指数退避），body 超过 60 秒没有新字节按掉线重试（半开连接不会让进度条永远停在一个数上）；解压到 `<root>/.staging/<id>` 后先自检（可执行组件跑 `--version` / `-version`，源码树找标记文件 `main.py` / `pyproject.toml`），通过才整棵目录原子替换，失败回滚并保留 `.part`。
- **源码树只负责下载**：装完是两棵可以直接查看、自行接管依赖的树，插件不建 venv、不装 torch，也不启动 ComfyUI——`<root>/comfyui/main.py`、`<root>/comfy-mcp/pyproject.toml` 就是安装完成的凭据。GitHub 的 `/archive/<ref>.zip` 会在仓库外面多包一层 `ComfyUI-0.46.0/`，这一层会被剥掉，所以安装目录就是仓库根。
- **Windows 占用**：替换经 `moveIntoPlace()`——rename 重试退避，仍失败就复制过去，不再因为杀毒扫描刚写出的二进制而报 `EPERM`。
- **下载目录**：`settings.json` 的 `toolsPath`（空 = `<DSH home>/compression-tiers`）。迁移只接受绝对路径、整体搬六套组件、任一下载进行中 409、目标已存在拒绝、跨卷自动退化为复制后删除，复制中途失败会回滚目标并保留源，好让下一次还能重试。
- **接口**：`GET/POST /compression-tiers/api/components`（读六行状态 / `{id, action:'download'}` / `{id, action:'open'}`），`GET/POST /compression-tiers/api/tools`（读目录状态 / `{action:'migrate', path}`）。
- **边界**：gh / git / ffmpeg / Python 的托管源只有 Windows，Linux / macOS 只做 PATH 检测并显示「当前系统不可用」；ComfyUI 与 MCP 的仓库归档不分平台，两种系统都能装。

---

## 技术细节

<details>
<summary><strong>分层、试管物理、阈值、配色跟随与安全边界（点击展开）</strong></summary>

**版本 `3.16.10`** 不改宿主的压缩算法、不碰宿主平面上的 `compaction-basic` 行，只通过官方 slot、官方投影与预设隔离域工作：

- **Host / Client 两个半区**：`index.js` 注册十二个工具、系统提示摘要、HTTP 路由与 reconciler（把档位同步进预设隔离域里的压缩引擎）；`client.js` 只拿 `ctx.slots` / `ctx.locale` / `ctx.effect` 与主题 token 渲染侧栏面板与输入框上方那一行。面板不 import 宿主的 Client 包，下拉、菜单、按钮全部自绘。
- **普通 `<script>` 加载移植模块**：`vial-core.js`（约 75 KB）是上游 1.0.8-beta.1 的脚本，走同源路由 `GET /compression-tiers/vendor/<name>`（白名单只有这一个文件名，`text/javascript; charset=utf-8`，`cache-control: public, max-age=3600`，URL 带 `?v=3.16.10` 防止旧缓存跨版本存活）。这样 `client.js` 不用背 UMD 内容，也不用 `eval`。2.4.6 撤掉地平线渲染器、2.5.0 删除像素伙伴装配之后，白名单从三个名字收成一个。
- **试管是物理的**：`vial-core.js` 导出 `createWaterVialPhysics` 与 `mountPhysicalWaterVial`，在 96×220 的 canvas 上跑 24 节点浅水波、阻尼与表面张力；宿主负责驱动 RAF 与 `step(dt)`，`isSettled()` 为真时停止重绘。液面比例与阈值刻度由面板按官方公式算好后传给物理层——物理层不认识 token。
- **数字来自官方投影**：占用与窗口来自 `useProjection('contextPressure')`，三段构成来自 `useProjection('contextBreakdown')`。没有任何读数时（新会话的第一条消息之前）整支试管不渲染——宿主自己那时也不画 `ContextMeter`，所以不摆一个点不动的灰「—」；试管浮窗的环境（端口、主题、`reducedMotion`）由客户端传进去，移植模块不读宿主全局。
- **换肤是两条腿**：插件自己的面板 / dock / 弹层用 `.ct-skin[data-palette='…']` 上的 token（宿主界面不受影响，主题服务缺席时也不至于没皮肤）；整个 DSH 界面则由 `ctx.theme.overrideTokens('compression-tiers', tokens)` 叠一层，宿主把它写成 `<body>` 上的内联 CSS 变量。每个 token 必须是 `{ light, dark }` 成对值（服务故意拒绝裸字符串），两套模式都齐备——这正是「皮肤跟随 DSH 深浅」的实现方式：宿主自己挑用哪一半。
- **配色只覆盖自己的根**：`.ct-skin[data-palette='…']` 定义在面板页、dock 行与 portal 出去的菜单上，这些值不会渗到宿主界面；`host` 是空集，保持官方主题不变。两个配色的本地 token 也按宿主模式分两份：默认块是浅色宿主读到的值，`body[data-ds-dark-theme]`（官方主题 presenter 自己写的属性）下换成深色那份；这里不写 `color-scheme`，`html` 上已经有宿主设的那一份。
- **皮肤不掰用户的主题**：2.0.0 选深色配色会把宿主外观偏好一并切到深色，2.2.0 去掉了这次写入——配色自带亮暗两份值，用户切官方主题时皮肤跟着走。
- **美术层只认语义属性**：`applyOptics()` 在 `<body>` 上写 `data-ct-palette` / `data-ct-art`，样式表里每条美术规则都以 `body[data-ct-art='on']` 开头，选择器只用 DSH 自己的 `[data-conversation-region]` / `[data-conversation-scroll]` / `[data-message-bubble]` / `[data-composer-card]` 与对话区的 `hr` / `blockquote`；命中不到就不生效，不碰哈希类名。
- **推理滑块挂官方那一行，写入走官方那条路**：客户端 `ctx.inject(['modelDirectories'])` 拿到每个会话的模型目录，读 `store.getSnapshot()` 的 `groups[].models[].reasoning.efforts`，写 `directory.select({ provider, model, reasoningEffort })`，并用 `store.subscribe()` 跟官方行同步。DOM 桥只用语义属性，认行靠标签不靠位置（根面板恰好两行时按官方布局兜底，更多行且无标签命中就不注入）；目录按需重取（会话作用域就绪前 `directoryFor()` 会抛错，按 60 / 240 / 540 / 960 / 1500 / 3000ms 退避重试），实例被换掉时退旧订阅、重新订阅。写失败会在轨道下方写原因并把旋钮退回宿主确认的档位，不谎报成功。
- **状态只落一个文件**：`<DSH home>/compression-tiers/settings.json`，所有写入是「临时文件 + rename」；手改坏的 JSON 回落到默认值，不让插件崩。`appearance` 在读写两侧都归一化，未知配色 / 动效值直接回落默认而不是报错。
- **规则写入**：去 BOM、CRLF 归一 LF、保留单个结尾换行，单次上限 100,000 字符（超出 413 且不落盘）；系统提示只带最新 2,000 字符摘要，从不整份注入，也不把摘要写回文件。
- **本机用量只读**：`<DSH home>/storages/session_projcache/sessions/*.json` 由宿主自己写，插件只读、不写、不复制。
- **托管安装**：下载 → `.staging` → 自检 → `moveIntoPlace()` 原子替换 → 失败回滚；已下载完的归档在下一次重试时复用，不再白下第二遍——但**只有完整下载才落成归档**（body 比 `content-length` 短算可重试的断点续传），归档解压不出二进制或暂存自检失败时会先删掉它，下一次重新下载而不是反复解压同一个坏文件。
- **发布边界**：会话绑定的仓库只改 `github_push` 的推送目标，不克隆、不切分支、不动会话工作区；绑定归一化为 `owner/name`，非法值丢弃，最多 200 条。
- **测试**：`npm test` 538 条 `node:test` 用例，覆盖档位与公式、路由、引擎同步、**本机备份**（源清单与符号链接跳过、manifest 计数与哈希、`live` 重试、保留 N 份的轮转与外来目录、缺失 home / 指向 home 内、报告上限）、全局规则与工作区受管块（创建 / 替换 / 保留正文 / 只读受管块 / 整行围栏标记 400）、`gh` / 组件 / 下载位置（含短读重试、停住 60 秒的掉线重试、PowerShell 兜底、复制失败回滚后半程可重试）、源码树组件（仓库归档的 `any` 资产、剥掉 GitHub 的外层目录、按标记文件判定安装、不参与 PATH、六行统一形状、dock 次序）、组件与模型的列表页（一张卡片、两段列表、行尾三个按钮含「打开文件目录」、行内不再有路径、不再有 `ct-component`）、两个本地模型（FLUX 的 18 个 diffusers 文件与 DeepSeek 的单个 Q4_K_M GGUF、各自总字节数、端点顺序与回落、`DSH_HF_ENDPOINT` 覆盖、三态、`.part` 续传、下载中 409、未知 id 404）、**本机用量热力图**（四个 token 桶求和与非法桶、坏 JSON / 无 usage 行 / 缺失目录、26 周周一对齐与未来日、同日多会话相加、强度单调到 5、本地时区归日、三个窗口，以及空白会话画 182 格、有读数时让位、无数据不画、贴输入区上沿、只在下移开关存在时移宿主 seat、**空白只看宿主 `session.blank`**）、发布流程、移植模块的 UMD 装载与署名（白名单只剩 `vial-core.js`）、单一皮肤配对的成对 token / 旧 `appearance` 读时丢弃 / 皮肤只叠一层、推理滑块的档位映射 / 轨道几何 / 语义锚点查找 / 目录退避与重建 / 写入与回滚、渲染器降级守护、设置快照推送、对话区不再画底光（`__test.glow` 不存在、样式表里没有 `--ct-glow-height` / 背景渐变 / 底座 `::before` 复制层）、宿主上下文环隐藏，manifest 与 locale；CI 在 Windows 与 Linux 两侧跑同一套。

</details>

---

## 兼容性与限制

- **窗口大小**：五档按 ≥ 256k tokens 的窗口设计；128k 窗口下各档只剩「保留量」不同，≤ 64k 的窗口会被官方 65,536 的输出余量卡住——用 `compression_tiers` 的 `routeLines` 给该路由写更小的 `headroomTokens`。
- **宿主平面**：只更新预设隔离域里的引擎；如果别的插件也管同一批引擎，两边会互相覆盖，只留一个。
- **网络**：GitHub 与 npm 相关操作要能访问 `github.com`；代理死掉或 DNS 被污染时用「网络体检」定位。ffmpeg 需要能访问 `www.gyan.dev`，git / Python / ComfyUI / ComfyUI MCP 需要能访问 `github.com`，本地模型先试 `modelscope.cn`、再试 `hf-mirror.com`、最后 `huggingface.co`。`media` 的在线视频还需要 `bilibili.com` / `youtube.com` 等站点可达；B站高清、YouTube 与 speech 模型下载受平台与网络限制，失败会带原因。
- **媒体工具不碰账号**：`media` 不带 cookies、不读浏览器 profile、不绕过登录 / 付费 / DRM；只处理公开可访问或用户本地提供的媒体，拒绝 localhost 与私有网段。缓存只写 `<DSH home>/compression-tiers/media/`，`cleanup` 不删原文件。
- **托管副本会盖过系统版本**：装了托管 git / Python 后，本进程内的 `git` / `python` 优先用托管副本；删掉 `<root>/git`、`<root>/python` 并重启即回退。
- **ComfyUI / MCP 只装代码**：两行下载的是仓库归档，装完是两棵源码树，插件不建 venv、不装依赖（torch 等要自己装）、也不启动服务；「已安装」只代表归档解开且标记文件在，删掉目录即清掉。
- **推理滑块不是每条会话都有**：它只在当前模型真的暴露 `reasoning.efforts`（≥2 档）时出现；子智能体会话、没有 `modelDirectories` 服务的宿主、或模型没有推理档位时不渲染任何东西。
- **本地模型要自己下**：FLUX.2 [klein] 4B 约 15.98 GB，DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic 的 GGUF Q4_K_M 约 5.78 GB，Qwen4-35B-A3B-Uncensored 的 GGUF IQ4_XS 约 30.3 GiB（需 32 GB 内存）；插件只负责下载与文件大小校验，不内置权重、也不校验哈希；删掉 `<root>/models/<id>` 即彻底清掉。下载中途断网留在原地的 `.part` 下次接着下，卡住 60 秒不动也会自动重连续传。
- **美术层常开**：2.8.2 起没有「光学外观」开关，气泡 / 分隔线 / 引用块这些美术始终按当前 skin 的 token 画；对话区底光已在 3.15.0 取消。皮肤只有一套配对（深色深空黑曜、浅色白昼冷晶），由 DSH 自己的深浅决定。
- **截图与渲染**：README 与详情页里的三张图来自离线渲染舞台（同源静态预览 + 无头 Chrome，直接运行本仓库的 `client.js`），**真实 DSH 窗口里的最终观感仍需刷新页面后确认**；推理滑块没有单独出图，它的挂载、拖动写入、官方行同步与被拒回滚由单元测试覆盖。
- **仓库 UI**：没有仓库列表，也没有推送按钮。多仓库由智能体在各自会话里调用 `github_push`；胶囊只决定当前会话的目标。
- **备份不是同步、也不进云端**：快照只写本机（默认在 `Documents` 下），不压缩、不上传、不调模型；只备注册表、会话日志、投影缓存、全局规则与插件设置，**不备凭据、profile、Chrome 或工作区文件**。运行中的会话复制后若仍在增长会重试并标 `live`，恢复时以 DSH 关闭后的复制为准。
- **恢复必须关 DSH 再做**：先把快照里的 `storages/`、`sessions/`、`AGENTS.md`、`compression-tiers/settings.json` 复制回 `<DSH home>`，再启动 DSH；运行中覆盖会话文件会丢本轮追加。步骤见 [docs/BACKUP.md](docs/BACKUP.md)。

---

## 开源协议、二次开发与致谢

### 1. 二次开发与分发协议 (`GPL-3.0-only` + `NOTICE`)

**dsh-harness-toolbox**（`Copyright (C) 2026 Homer and the dsh-harness-toolbox contributors`）采用 **[GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE)** 发布，并附带 **[`NOTICE`](./NOTICE)** 与 **[`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)**。

基于本项目做修改、二次开发、移植或打包再分发时，须遵守：

1. **同源开源（Copyleft）**：任何包含或修改自本项目的衍生插件，整体须同样以 **GPL-3.0** 开放完整对应源代码。
2. **保留署名链**：衍生仓库根目录须完整保留 [`LICENSE`](./LICENSE)、[`NOTICE`](./NOTICE) 与 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)，并在 README 保留对原作者 `RMvdesi` 与上游仓库 `RMvdesi/obsidian-prism` 的来源链接。
3. **标注修改**：修改过的上游文件须注明修改日期与变更摘要（本项目在 vendor 文件的头部写明）；不得用未修改的「Obsidian Prism 官方原版」名义发布衍生版本。

> **许可证变更**：`1.10.3` 及更早版本以 MIT 发布；`2.0.0` 起移植了 GPL-3.0-only 的上游代码，整包改为 **GPL-3.0-only**。已经在 MIT 下发布的旧版本不受影响。

#### 下游二次开发 README 署名模板

```markdown
> Built upon [dsh-harness-toolbox](https://github.com/Homer4033/dsh-harness-toolbox) by Homer, licensed under [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html).
> Optical vial and motion concepts ported from [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by [@RMvdesi](https://github.com/RMvdesi) (GPL-3.0-only). Upstream component notices are preserved in `NOTICE` and `THIRD_PARTY_NOTICES.md`.
```

### 2. 上游项目与致谢 (Upstream Credits)

- **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** (`1.0.8-beta.1`) — `GPL-3.0-only`, `Copyright (C) 2026 RMvdesi`：本项目移植了 `vial-core.js`（浅水波试管），并沿用它那套光学界面语言重做了本插件的面板外壳、两套配色与动效档位；该文件头部写有出处与修改说明。2.5.0 按用户要求删除了此前移植的 `dual-mascot-rig.js`（像素伙伴装配），不再包含这份衍生代码。
- 上游本身又吸收了若干 MIT 项目（与 GPL-3.0 兼容），完整版权与许可全文保留在 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)，其中与本插件直接相关的有：
  - **[0DNANCY/agy-claude-style](https://github.com/0DNANCY/agy-claude-style)** — `MIT`, `Copyright (c) 2026 0DNANCY`（配色框架与像素宠物底座）。
  - **[wp3171216237/dsh-TUI](https://github.com/wp3171216237/dsh-TUI)** — `MIT`, `Copyright (c) 2026 chimney (@wp3171216237)`（Deepy 桌宠轮廓配色参考）。

### 3. 社区

问题与建议走 [Issues](https://github.com/Homer4033/dsh-harness-toolbox/issues)，改动走 Pull Request；提交前请先跑 `npm test` 与 `npm run check:secrets`。

---

## 开发

```bash
npm test               # node:test：档位、路由、状态、引擎同步、规则、GitHub、发布、组件、热力图、移植模块与 manifest
npm run check:secrets  # 仓库密钥扫描（CI 与本地共用）
```

文档分工：本文件（以及英文版 [docs/README.en.md](docs/README.en.md)）面向使用者，插件详情页在 [docs/DETAIL.zh.md](docs/DETAIL.zh.md) / [docs/DETAIL.md](docs/DETAIL.md)；逐版本变更见 [docs/CHANGELOG.md](docs/CHANGELOG.md)，旧版本归档在 [docs/HISTORY.md](docs/HISTORY.md)；Web 测试与电脑控制的机制、租约与限制在 [docs/WEB-COMPUTER.md](docs/WEB-COMPUTER.md)；本机备份的内容、快照结构与恢复步骤在 [docs/BACKUP.md](docs/BACKUP.md)；面板与弹层的实现规范在 [docs/UI.md](docs/UI.md)。截图由 `scripts/stage/render.mjs` + `scripts/stage/shoot.mjs` 生成（不在包内）。

```text
dsh-harness-toolbox/
├── package.json                  # 清单：engines.dsh、GPL-3.0-only、files/exports（含 vendor）
├── LICENSE / NOTICE              # GPL-3.0 全文 + 衍生作品署名与修改说明
├── THIRD_PARTY_NOTICES.md        # 上游及其吸收的 MIT 项目的完整声明
├── icon.svg                      # 面板图标
├── index.js                      # Host 入口：十二个工具、系统提示、面板路由、备份调度、reconciler、vendor 路由
├── client.js                     # 客户端：侧栏面板（七个分页）、输入框 dock、试管、用量热力图、接管浮层、自绘弹层
├── vendor/obsidian-prism/        # 移植的 UMD 模块（vial-core.js）
├── src/
│   ├── levels.js                 # 五档参数与阈值公式（唯一来源）
│   ├── presets.js                # 预设隔离域引擎同步
│   ├── context-meter.js          # 实时占用与 [context] 尾行
│   ├── manual-compact.js         # 主动压缩队列（真人输入优先）
│   ├── store.js                  # 状态读写（原子；2.8.2 起不再有 appearance）
│   ├── rules.js                  # 全局规则：路径、校验、原子写入、摘要
│   ├── workspace-rules.js        # 工作区规则：注册表读取、受管块注入、原子写入
│   ├── memory.js                  # 项目记忆：append-only 存储、写入闸门、检索、对账、提案制做梦、遗忘分、索引重建
│   ├── memory-dream.js            # 夜间做梦：到期计算、批量提案、有界报告
│   ├── gh.js                     # GitHub CLI：托管下载、PATH、设备码登录、仓库列表
│   ├── ffmpeg.js                 # ffmpeg / ffprobe 托管下载与 PATH
│   ├── components.js             # 托管组件：git / Python 可执行文件 + ComfyUI / MCP 源码树
│   ├── component-rows.js         # 面板六行组件的统一形状
│   ├── models.js                 # 本地模型：钉住的文件清单、状态、逐文件续传下载
│   ├── usage-heatmap.js          # 本机用量热力图：读会话投影缓存、按本地日归集、五档分色
│   ├── backup.js                 # 本机快照：源清单、副本与 manifest、轮转、到期计算
│   ├── tools-path.js             # 下载根目录与整体迁移
│   ├── swap.js                   # 安装树替换（rename 重试 → 复制回退）
│   ├── publish.js                # 网络体检、push、密钥扫描、建仓
│   └── push-flow.js              # 发布流程（工具与面板共用）
├── docs/
│   ├── README.en.md              # 英文版说明
│   ├── UI.md                     # 面板与弹层的 UI 规范（表面层级、栅格、动效、检查清单）
│   ├── CHANGELOG.md / HISTORY.md # 逐版本变更记录与旧版本归档
│   ├── DETAIL.md / DETAIL.zh.md  # 插件详情页（英文 / 中文，目录 + 正文）
│   ├── BACKUP.md                 # 本机备份的内容、恢复步骤与限制
│   └── screenshots/              # README 与详情页用的三张截图
├── locale/                       # zh / en 元数据与描述
├── scripts/check-secrets.mjs     # 密钥扫描入口
├── scripts/stage/                # 离线渲染舞台：抽出 CSS、跑组件树、无头截图（随 scripts 发布，运行时不加载）
├── test/                         # node:test 用例
└── .github/workflows/ci.yml      # Windows + Linux：npm test → check:secrets
```

文档冲突时优先级：**[AGENTS.md](AGENTS.md) > README.md > locale 文案**。UI 相关问题先读 [docs/UI.md](docs/UI.md)。


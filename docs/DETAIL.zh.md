# 压缩分档与综合工作台

> DSH 插件 `dsh-harness-toolbox` · 版本 **3.18.3** · `GPL-3.0-only` · [仓库](https://github.com/Homer4033/dsh-harness-toolbox) · [npm](https://www.npmjs.com/package/dsh-harness-toolbox)

五档上下文压缩，加上一整套围着它的工作台：输入框上方的上下文试管、空白会话的本机用量看板、七套托管组件与三个本地模型、一套跟着 DSH 深浅自动切换的配色、全局与工作区规则、项目记忆、按会话绑定的仓库发布，以及一份放在 DSH 之外的本机会话快照。

## 目录

- [它是什么](#它是什么)
- [三个界面](#三个界面)
- [七个分页](#七个分页)
- [十二个工具](#十二个工具)
- [本机备份](#本机备份)
- [会话回收站](#会话回收站)
- [安装](#安装)
- [边界与许可](#边界与许可)

## 它是什么

DSH 自己已经有五档压缩与自动压力压缩，但没有一个地方把「档位写在哪、现在占了多少、什么时候会压、压掉之后留什么」说清楚。这个插件补的就是这几件事：

- **档位落到引擎里**：选一档，`compression_tiers` 把它同步进所有已挂载的预设压缩引擎并留档，不重启；每档都保留官方自动压力压缩。
- **占用看得见**：输入框上方的小试管按官方阈值公式显示占用、阈值与余量，点开还能读到系统 / 工具 / 对话的三段构成。
- **没有读数时不摆假数字**：新会话在第一条消息之前拿不到 `contextPressure`，试管整支不出现，聊天区中间放一块只读本机会话缓存的本机用量看板。
- **本地模型真能选**：「模型和组件」页托管 `llama-server`（9B 在 `127.0.0.1:11435`、65536 上下文；Qwen4 在 11436、32768、`--n-cpu-moe 99`；同一时间只跑一个），并往官方 `llm-pi-ai` 条目里注册 `local-llama` / `local-qwen4` 两个 provider，模型随即出现在 DSH 自己的模型选择器里；「测试对话」走官方 `ctx.llm.stream`，确认选了能聊。移除注册之后不再偷偷写回。
- **规则只有一份**：全局规则是 `<DSH home>/AGENTS.md`，工作区规则只占各工作区 `AGENTS.md` 开头一个受管块；插件不复制、不缓存，智能体没有改写它们的工具。

## 三个界面

**对话里的试管与输入框上方那一行**——试管触发器显示占用百分比，点开是浮窗；右边是当前会话的仓库胶囊，它决定 `github_push` 推到哪里。这一行排在任何宿主行之前（`order: -1000`），所以上到下是「仓库栏和试管 → 任务栏 → 输入卡」。

<p align="center">
  <img src="screenshots/hero.png" width="100%" alt="上下文试管浮窗与输入框上方的仓库胶囊（深空黑曜配色）" />
</p>

**面板：玻璃外壳 + 七个分页**——面板挂在左侧栏的「压缩分档」上，一次只显示一页。所有动作按钮常显：条件不满足时置灰并用 `title` 写原因，不会整块消失。下图是「模型和组件」页：一张卡片里两段列表，行尾三个按钮，行内不显示路径，进度与错误横跨整行。

<p align="center">
  <img src="screenshots/panel.png" width="100%" alt="「模型和组件」页：左侧分页导航，七套组件与两个本地模型在同一张卡片的列表里" />
</p>

**空白会话的本机用量看板**——只在宿主把会话标成空白时出现（`session.blank`）：左栏 26 周活跃轨迹，右栏模型用量，卡底放仓库胶囊；宿主的问候语与输入卡整块被推到底部，看板浮在它们上方 16px。有消息的会话永远不画这块板。

<p align="center">
  <img src="screenshots/heat.png" width="100%" alt="空白会话里的本机用量看板" />
</p>

## 七个分页

| 分页 | 做什么 |
| :--- | :--- |
| **档位** | 五个按钮：`gentle` / `light` / `standard` / `aggressive` / `max`，选一个即写入所有已挂载引擎 |
| **记忆** | 所选工作区 <项目>/memory/ 的状态、索引预算、承诺、漂移与提案；两个常显动作：重新检测 / 生成提案（索引由宿主在读取时自动补齐：缺失或落后于条目文件就重建，手写文件不动），提案段逐条接受 / 驳回；做梦区三个动作：启用·停用 / 保存计划 / 立即提案 |
| **规则** | 上半张卡编辑全局 `AGENTS.md`（整份）；下半张卡编辑所选工作区 `AGENTS.md` 开头那个受管块，块下面的正文原样保留、面板不显示 |
| **模型和组件** | GitHub CLI / git / ffmpeg+ffprobe / Python / uv / ComfyUI / ComfyUI MCP 七行，加 FLUX.2 [klein] 4B、DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic（GGUF Q4_K_M）与 Qwen4-35B-A3B-Uncensored（GGUF IQ4_XS）三行本地模型；下面一行是共用的下载根目录 |
| **GitHub** | 账号与 token scope、`gh` 设备码登录、网络体检；插件不读、不存凭据 |
| ~~**电脑**~~ | 3.21.0 冻结：桌面控制交给官方 Computer Use，面板不再有这一页 |
| **备份** | 每轮增量会话副本（默认每会话 50 轮）+ 手动整树快照：目录、两档保留数、上次结果；五个常显动作 |


档位参数（官方阈值公式 `floor(min(W × thresholdRatio, W − O − 65,536))`，保留量 `(W − O) × retainRatio`）：

| 档位 | 自动触发 | 逐字保留 |
| :--- | ---: | ---: |
| 极轻 `gentle` | 80% | 20% |
| 轻量 `light` | 70% | 18% |
| 标准 `standard`（默认） | 60% | 16% |
| 积极 `aggressive` | 50% | 10% |
| 最大 `max` | 40% | 6% |

## 十二个工具

| 工具 | 作用 |
| :--- | :--- |
| `compression_tiers` | 读或切档位；可带按路由的 `headroomTokens` 覆盖 |
| `compression_context` | 读实时占用、本档阈值与剩余空间 |
| `compression_compact` | 排队一次主动压缩，本轮结束后执行；不自动续跑，压缩完等真人发言；真人发言优先，排队任务作废 |
| `github_push` | 发布当前工作区：体检 → 密钥扫描 → 60 秒超时推送 → 失败分类 |
| `memory_write` | 写一条项目记忆：去重、近似重复、规则矛盾三道闸；外部来源只进隔离区 |
| `memory_search` | 按词与字符二元组检索，可按 kind / scope 过滤 |
| `memory_reconcile` | 只读体检：逾期承诺、索引超限、证据漂移、过期、近重复、矛盾、隔离区 |
| `memory_dream` | 提案制整理：`propose` 只写合并 / 退役 / 矛盾提案（不改条目），`review` 看 open 提案，`decide` 批准才落 tombstone |
| `web_test` | 无头 CDP Web 测试：打开 / snapshot 取 ref / 命中测试后点击、悬停、拖拽 / 填表、选下拉 / 滚动、前进后退刷新 / 读取 / 截图 / 等待 / eval / console / network；默认不移动真实鼠标，按会话分页 |
| `app_test` | 应用内渲染自检：在 DSH 页面里驱动本插件自己的面板（open / snapshot / read / styles / click / fill / wait / align / console），`align` 报出元素对齐偏差；不移动鼠标、不碰宿主其它 UI |
| ~~`computer_use`~~ | 3.21.0 冻结（官方 Computer Use 负责桌面控制）。原实现：Windows UIA 电脑控制：列窗口（带进程名）/ snapshot / 按元素点击、悬停、拖拽、赋值、按键 / 滚动 / 窗口最小化、最大化、还原、关闭 / 截图 / 等待；受保护应用直接拒绝，停止键随时中断 |
| `media` | 视频 / 在线视频（B站、YouTube、直链）/ GIF / 字幕 / 音频：探测、后台下载、单帧或任意时间段 + 可调帧率取帧、场景切换、字幕列出 / 抓取 / 提取 / 读取、音频抽取与本地 SenseVoice 转写；帧以图片附件返回，缓存可清理 |

两条实时操作面共用一个控制租约（电脑控制已冻结，以下入口随之缩减）：右下角浮层与停止热键可以停止，停止键默认 **`Ctrl+Shift+E`**（热键被占用时自动改用低级键盘钩子），停止后本轮不得重试，恢复只允许在面板点「恢复」；每个动作写审计。桌面接管时整个屏幕四周亮起**原生渐变光晕**并标注中止热键（切到别的软件也看得见），`web_test` 也用同一圈原生彩色光晕（徽标写「AI 浏览器测试中」）；页面内的边缘只在原生光晕不可用时兜底。详见 [WEB-COMPUTER.md](WEB-COMPUTER.md)。

`media` 把视频变成模型能读的两样东西：带时间戳的文字与按需截取的画面。抽帧支持单帧、任意时间段 + 可调帧率、均匀取 N 帧与场景切换；帧作为图片附件回到对话。在线源（B站 / YouTube / 直链）走钉住的托管 yt-dlp，字幕优先于语音，音频转写复用官方本地 SenseVoice。不带 cookies、不绕过登录 / 付费 / DRM，缓存只写 DSH home 下。详见 [MEDIA.md](MEDIA.md)。

## 本机备份

「备份」页把 DSH 仅存一份的东西复制到 `<DSH home>` 之外，默认 `%USERPROFILE%\\Documents\\dsh-harness-backups`。**每完成一轮**只复制这一条会话的日志到 `turns/<工作区>/<会话>/<时间>-turn-<轮次>.jsonl[.zstd]`（每会话默认保留 50 轮），同时把新会话热力图的数据源 `storages/session_projcache/sessions/*.json` 镜像到 `heatmap/sessions/`；手动「立即备份」再拍一份整树快照：`storages/workspace.json`、`sessions/**/session.v4.jsonl*`、投影缓存，以及存在时的全局 `AGENTS.md` 与插件 `settings.json`。每份快照目录里有 `manifest.json`（来源 home、插件版本、文件数 / 字节数、每个文件的 `sha256` 与 `live` 标记），先写 `.staging-*` 再整目录改名。

快照默认保留最近 7 份（1–30 可调），只删名字匹配且 manifest 合法的目录；复制时还在增长的会话会重试并标 `live`。**没有时间计划**：面板可改目录、快照保留份数与每轮保留轮数，动作是开启·关闭每轮备份 / 保存设置 / 立即备份 / 打开备份目录 / 导出可导入包。不备份凭据、profile、浏览器数据与工作区文件；恢复必须先关 DSH，步骤见 [BACKUP.md](BACKUP.md)。

## 会话回收站

DSH 只能归档会话、不能删除。删除是**会话级动作**：会话「…」菜单里有一行「放入回收站」，侧栏页脚有「回收站」入口（带待删数量），点开是回收站浮层。删除拆成两步：**放入回收站**只把会话目录 rename 进 `<DSH home>/compression-tiers/session-trash/`（停工作、驱逐内存条目、摘掉工作区名单，不删任何字节、可恢复）；**真正删除**发生在下次启动 DSH 时或面板里的「清空回收站」/「立刻删除」，删会话目录、投影缓存、spill 溢出与归档 / 置顶标志，不删附件字节与搜索索引。活着的会话先停工作再动文件；父会话已不在的隐藏子会话与分叉会话单独一段列出。**没有智能体工具**：模型不能自己删会话。恢复后需重启 DSH 才能继续对话。详见 [SESSION-PURGE.md](SESSION-PURGE.md)。

## 安装

DSH → **插件 → 添加插件**，输入 `dsh-harness-toolbox`（要锁版本写 `dsh-harness-toolbox@3.21.0`），装完打开新会话即可在左侧栏看到「压缩分档」。要求 Node.js `^24.22.3 || >=26.13.1`、DSH 运行时 `0.2.2-rc.3`（含）到 `0.4.0`（不含）。完整的安装、升级、组件与模型说明见 [README](../README.md)，逐版本变更见 [CHANGELOG](CHANGELOG.md)。

## 边界与许可

- 不改宿主的压缩算法，不碰宿主平面上的 `compaction-basic` 行，只通过官方 slot、官方投影与预设隔离域工作。
- 托管组件装在可配置的下载根目录下，只把 `bin` 目录插到本进程 PATH 最前，不写系统环境变量；ComfyUI 与 ComfyUI MCP 只下载源码树，不建 venv、不装依赖、不启动服务。
- 没有仓库列表，也没有推送按钮：多仓库由智能体在各自会话里调用 `github_push`。
- 备份是本机快照，不是同步：不压缩、不上传、不调模型；只备注册表、会话日志、逐轮副本、热力图投影缓存、全局规则与插件设置，不备凭据、profile、Chrome 或工作区文件；恢复必须在 DSH 关闭时把文件复制回去。
- 已知边界：托管源（gh / git / ffmpeg / Python）只有 Windows；推理滑块只在当前模型真的暴露两档以上时出现；本地模型不内置权重、不校验哈希（目前是 FLUX.2 [klein] 4B、DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic 的 GGUF Q4_K_M 与 Qwen4-35B-A3B-Uncensored 的 GGUF IQ4_XS）。完整清单见 [兼容性与限制](COMPAT.md)。
- 许可 **GPL-3.0-only**（2.0.0 起，因为移植了上游 GPL 代码；1.10.3 及更早是 MIT）。二次开发须保留 [`LICENSE`](../LICENSE)、[`NOTICE`](../NOTICE) 与 [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md) 的署名链。截图由离线渲染舞台运行本仓库前端源码生成，示例内容为虚构。


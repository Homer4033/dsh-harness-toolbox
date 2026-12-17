# 工程约束详解

> 本页是 [AGENTS.md](../AGENTS.md)「工程约束」的分页全文，与顶层契约同等效力；两者冲突时以 [AGENTS.md](../AGENTS.md) 为准。

## 目录

- [第 1 条](#第-1-条)
- [第 2 条](#第-2-条)
- [第 3 条](#第-3-条)
- [第 4 条](#第-4-条)
- [第 5 条](#第-5-条)
- [第 6 条](#第-6-条)
- [第 7 条](#第-7-条)
- [第 8 条](#第-8-条)
- [第 9 条](#第-9-条)
- [第 10 条](#第-10-条)
- [第 11 条](#第-11-条)
- [第 12 条](#第-12-条)
- [第 13 条](#第-13-条)
- [第 14 条](#第-14-条)
- [第 15 条](#第-15-条)
- [第 16 条](#第-16-条)
- [第 17 条](#第-17-条)
- [第 18 条](#第-18-条)
- [第 19 条](#第-19-条)
- [第 20 条](#第-20-条)
- [第 21 条](#第-21-条)
- [第 22 条](#第-22-条)
- [第 23 条](#第-23-条)
- [第 24 条](#第-24-条)
- [第 25 条](#第-25-条)
- [第 26 条](#第-26-条)
- [第 27 条](#第-27-条)
- [第 28 条](#第-28-条)
- [第 29 条](#第-29-条)
- [第 30 条](#第-30-条)

### 第 1 条

不手工改已安装 profile 的 `package.json` / `cordis.patch.yml`；安装与启用通过 `plugin_manager`。把 `link:` 本地链接换成 registry / git 安装时，必须先让插件页移除该条目（它会清掉 `node_modules` 里的 Junction）；pnpm 不能用 rename 覆盖 Junction，会报 `ERR_PNPM_EPERM` 并把 profile 清单里的条目一起弄丢。删 Junction 只能用 `cmd /c rmdir <link>`，禁止递归删除。

### 第 2 条

新增运行时文件必须同时更新 `package.json` 的 `files` 与 `exports`；locale、图标、详情文档保持在包内。

### 第 3 条

不引入 Harness Client 包作为模块；面板只用主题 token 与自有控件。

### 第 4 条

状态写入必须原子（临时文件 + rename）；手改坏的 JSON 回落到默认值，不得让插件崩溃。

### 第 5 条

预设结构访问保持防御式：拿不到结构时放弃更新，保留官方默认。

### 第 6 条

插件不写 `$DSH_HOME/cordis.patch.yml`，不改宿主平面上的 `compaction-basic` 行。

### 第 7 条

文档内容冲突时优先级：AGENTS.md > README.md > locale 文案。

### 第 8 条

全局规则面板只写 `<DSH home>/AGENTS.md`；工作区规则面板只写注册表里那个工作区根目录的 `AGENTS.md`（见第 21 条），不得读写未注册目录。工作区那份**只动开头受管块**：保存是「读全文 → 剥旧块 → 新块前置 → 写回」，块下面原有的正文逐字保留，面板也不显示它。两处写入都必须原子、去 BOM、CRLF 归一为 LF、保留单个结尾换行，超过 100,000 字符返回 413 而不是截断；**读侧也归一**（`readRules` / `readWorkspaceRules` 去 BOM、CRLF→LF），否则 textarea 拿回 LF、比较时把 CRLF 文件一打开就判成「已修改」。

### 第 9 条

系统提示只带规则的最新 2,000 字符摘要，不得整份注入或把摘要写回文件。

### 第 10 条

GitHub CLI 下载固定 `GH_VERSION` 与官方 release URL；解压后必须先跑 `--version` 探测暂存副本再原子替换，失败回滚旧二进制；只把托管 `bin` 目录插到本进程 PATH 最前，不改系统环境变量。**下载完整性**：body 比 `content-length` / `content-range` 报的总长短时按可重试错误处理（断点续传从磁盘字节继续），**body 停住超过 `DOWNLOAD_IDLE_TIMEOUT_MS`（60 秒）没有新字节也按掉线处理**（半开连接上 `fetch` 不会自己报错，没有这道闸门，16 GB 的模型下载会永远显示「下载中」），只有完整文件才改名成归档；归档解压失败、里面找不到目标二进制、或暂存自检失败时先删归档再抛错，下一次重新下载，不得反复解压同一个坏文件。**解压兜底**：zip 先走 `tar -xf`，Windows 上失败再用 PowerShell——`-Command` 后面的参数**不会**进 `$args`，必须写成 `& { param($a, $b) Expand-Archive -LiteralPath $a -DestinationPath $b -Force }` 再跟两个路径（脚本参数可注入，供用例断言），两次都失败时两边的 stderr 一起报。

### 第 11 条

登录只驱动 `gh auth login --web` 的设备码流程，不读取、不复制、不代存 `gh` 凭据；取消时结束子进程并丢弃会话状态。

### 第 12 条

ffmpeg / ffprobe 下载用 `SOURCES` 里的 URL 与 HTTP Range 续传；解压后必须先对暂存的两个二进制各跑一次 `-version`，再原子替换 `bin` 目录、失败回滚旧版本；只把托管 `bin` 目录插到本进程 PATH 最前，不写系统环境变量。托管源只有 Windows，其它平台只做 PATH 检测。归档复用与失效规则同第 10 条；备份目录的清理失败（Windows 占用）只留一个陈旧备份，**不得**因此回滚已经自检通过的安装。

### 第 13 条

会话发布仓库只允许改 `github_push` 的推送目标：不得因此克隆仓库、切换分支或改动会话工作区；绑定归一化必须是 `owner/name`，非法值丢弃，最多保留 200 条。

### 第 14 条

会话发布仓库胶囊注册在官方 `conversation.input.dock`（id `compression-repo`，order -1000）：这是输入框正上方的 full-width 槽，空会话也渲染（新会话的 `titleCluster` 被 `hideChrome` 隐藏，标题旁的动作不出现，1.6.2–1.8.x 的旧做法因此在新会话里无入口）。不得改标题、工作区选择器或其它官方 slot 的注册；不要把胶囊挂回 `conversation.session.header.actions`，也不要再 portal 到 `[data-conversation-tabs]`。胶囊在 dock 行内右对齐，且右缘必须落在**宿主原生任务栏的右缘**上——官方 `.composerStack` 是整宽列、输入卡自己按 `--dsh-composer-card-max-width` 居中，而宿主的行（智能体任务栏 `todo`、目标条、队列）在卡宽基础上**每边再内缩 `--dsh-composer-dock-inset`**（宿主自己的规则是 `width: calc(100% - 2 × clearance - 4 × inset)`、`max-width: calc(card-max - 4 × inset)`）；所以这一行必须照抄这个盒子：`width: calc(100% - var(--dsh-composer-side-clearance) * 2 - var(--dsh-composer-dock-inset) * 4)` + `max-width: calc(var(--dsh-composer-card-max-width) - var(--dsh-composer-dock-inset) * 4)` + `margin: 0 auto`（2.6.5 起按这个盒子收窄；1.9.x 的整宽行会让胶囊停在输入卡右侧很远），不得用负 margin 贴边。**表面色也跟宿主 dock 行一致**：试管触发器 `.ct-vial` 用 `background: var(--dsw-specific-menu)`（宿主的 `TodoPanel` 就画这个 token），不要用 `--dsw-alias-bg-layer-2`——那比任务栏和输入卡都暗一档。菜单用 `createPortal` 挂 body、`position: fixed`，默认**上拉**：按 `bottom` 定位（`bottom = viewportHeight - rect.top + gap`），`max-height` 取胶囊上方空间；上方不足 200px 且小于下方时才翻转成向下（`data-side='down'`）。菜单顶部有标题行，`不使用仓库` 与仓库列表之间有分隔线；键盘支持 ↑ / ↓ / Home / End / Enter / Esc。2.0.0 起这一行只有右对齐的工具区 `.ct-dock-tools`（试管触发器 + 状态小字 `.ct-repo-note` + 胶囊）；2.5.0 按用户要求整块删除像素伙伴（原左段 `.ct-dock-mascots`，220×84）后**没有左段**：`.ct-repo-dock` 用 `justify-content: flex-end`、不带 `container-type`，样式表里不再有 `@container (max-width: 620px)` 这类按行宽收伙伴的规则——不要为了给未来控件留位再引入容器查询。**行的次序（2.6.4 固化的产品原则）**：`conversation.input.dock` 是 `list` 槽，宿主 `renderOutletContent` 按 `[...rows].sort((a, b) => a.order - b.order)` **升序**渲染（上小下大）。**跟原版输入卡亲密性强的 UI 优先靠近输入卡，插件次之**（用户 2.6.4 的原话）——宿主自己的行：智能体用 `todo_write` 起的「任务」清单条 `todo`（order **0**，用户说的「任务栏」，条目 1/2/3/4 排开）、工作树进度 `forge-panel.worktree`（5）、目标条 `goal`（10）、队列 `queue`（20），它们都贴着输入卡；本插件这一行取 **order -1000**（`client.js` 的 `DOCK_ORDER_FIRST`），排在它们全部之前。上到下固定为「仓库栏和试管 → 任务栏 → 输入卡」；没有任务条时就是「仓库栏和试管 → 输入卡」。**不得**把 order 改成非负值（那会把仓库行插到宿主 UI 和输入卡之间），也不得为了抢位置改宿主条目的 order。**空白会话画本机用量热力图（2.7.0 起；2.7.2 抄全上游双栏底盘并移出这一行）**：宿主把会话标成空白（`props.session.blank === true` 且 `awaitingFirstTurn !== true`，旧宿主没给这个字段时才回落到「没有读数」）时这一行**整行不渲染**——热力图改成 body 上的固定浮层卡（`.ct-heat-layer`：`position: fixed`、`pointer-events: none`、`container-type: inline-size`；卡片本身 `pointer-events: auto`），按 `[data-conversation-region='chat']` 与 `[data-conversation-region='composer']` 的测量值水平居中、**贴着输入区上沿 16px 挂**（不再浮在空聊天区顶部；放不下就按 360–900px 逐级缩小，绝不盖住宿主的空会话 hero 行），因此宿主自己的 hero 回到原版位置、输入卡仍在最底部。**2.7.4 空白会话把宿主那一段（欢迎语 + 快捷按钮 + 输入卡）整块下移**（用户：「红圈地方往下移」——红框圈的是宿主的空会话块，不是我们的卡片）：宿主的 `.composerStack` 在空会话里由宿主自己在聊天区居中，实测下方空着 225px 死区，插件行在不在都不改变它，所以这只能是一次**明确由用户要求的宿主布局覆写**（与白名单里的 `display: none` 同类），范围和开关必须收得很紧——`placeHeatLayer()` 先算 `shift = max(0, chatBottom − 24 − seatBottom)`（`HEAT_SEAT_GAP` = 24px）写进根节点的 `--ct-seat-shift`，样式表里只有一条 `body[data-ct-blank='on'] [data-conversation-region='composer'] { transform: translateY(var(--ct-seat-shift, 0px)) }`；`data-ct-blank` 由 `HeatOverlay` 挂载时写入、卸载时和变量一起删除，有 `contextPressure` 读数（不是空白会话）时整条规则失效。**测量前必须先把 `--ct-seat-shift` 清零再读 seat**（我们自己写的 transform 会反映进 `getBoundingClientRect`，带着上次的位移再算会得到 shift=0，窗口一 resize 整块就弹回原位）；**卡片一律按清除位移后量到的宿主原始座位来计算位置，绝不按移位后的座位贴边**——用户只要求把这块往下移，热力图不能跟着动。卡片照抄上游 `ag-v2-bento-heat-zone` + `ag-v2-bento-right`：`62fr / 38fr` 双栏 + 1px 分隔线；左栏是标题行（左「活跃轨迹」、右 7天/30天/全部 分段控件，换窗口要重新取数，强度按窗口内峰值重算）→ `repeat(26, minmax(0, 1fr))` 均分 26 周 × 7 天方格（`aspect-ratio: 1`、五档色阶、空格与未来日更淡、悬停 8px 处的玻璃胶囊给日期 / token / 会话数）→ 发丝线下的「累计 X Tokens（近 26 周）」与 mono 小字；右栏是「模型用量」按会话 `modelSelection.val.lastUsed` 分桶（5px 轨道 + 百分比 + 会话数）与 10px 脚注；窄于 660px 时两栏堆叠。仓库胶囊放进卡片底部 `.ct-heat-bar`。有读数后整块让位给试管，`data-ct-blank` 与 `--ct-seat-shift` 同时撤掉。除这条下移与两个开关外，仍然只读宿主区域几何、不写宿主节点。**2.7.6：空白只看宿主的 `session.blank`，绝不用「没有 `contextPressure` 读数」来推断**——切换会话时新会话的投影还没到（冷会话根本不发），按读数推断会在有消息的会话里画出卡片、还把宿主那一段推下去；`blank` 是宿主画自己欢迎语用的同一个标志，两处表面因此永远一致。**3.13.2：插件自己的浮层对话框（回收站面板 / 移入确认）打开时，`trashPublish()` 给 `<body>` 挂 `data-ct-modal='on'`，样式表里 `body[data-ct-modal='on'] .ct-heat-layer { visibility: hidden }` 让热力图让位**——`shell.overlay` 的叠加根在 body 这一层之下，热力图（`z-index: 20`）会盖在对话框上面（用户实机截图：回收站页面被用量卡片压住）；用 `visibility` 而不是 `display` 保留测量，也不跟宿主抢 z-index。

### 第 15 条

面板只放控件标签、当前值、路径与错误信息。不写教学性说明段（面板介绍、原理、操作步骤、"为什么需要它"）：这类文字写进本文件或 README，界面上的 `intro` / `*Note` 一类键不再新增；旧键删除后不得加回。示例值只能作为输入框 `placeholder`，不能变成段落。

### 第 16 条

所有动作按钮必须常显：条件不满足时渲染为 `disabled` 并用 `title`（或同一行的状态文本）说明原因，不得用条件渲染把按钮整个隐藏（弹层、菜单、进度条不在此列，它们不是动作按钮）。面板现有按钮——档位、规则保存、组件行下载/重新检测/打开文件目录、`gh` 登录、设备码复制/打开授权页/取消、网络体检、下载目录迁移/恢复默认——都按这条执行；组件行在状态还没读到时也要渲染（显示「正在读取…」并置灰），不得整行消失。

### 第 17 条

下载根目录规则：`toolsPath` 只接受绝对路径，非法或相对值回落默认（写库时归一化为空串）；迁移前先做完整预检（目标已有同名组件即拒绝、任一下载进行中返回 409），七套组件要么都搬、要么都不动；跨卷 `EXDEV` 退化为复制后删除，**复制中途失败（或复制成功后删源失败）必须回滚目标目录、保留源**，否则下一次预检看到「源和目标都在」会永远 409，用户再也没有重试入口；迁移成功才写 `toolsPath`，失败保留旧值以便重试；迁移后必须把本进程 PATH 里的旧目录（`gh/bin`、`git/cmd`、`ffmpeg/bin`、`python` 与 `python/Scripts`、`uv`）换成新的。

### 第 18 条

面板按钮只有一套标准：所有动作按钮经 `actionButton()` 渲染（基础类 `ct-btn`，主操作 `ct-btn--primary` 只加描边与底色、不改尺寸；危险动作 `ct-btn--danger` 只用 `--dsw-alias-state-error-primary` 改文字颜色，尺寸 / 边框 / 内边距一律不动，`:disabled` 的样式仍压过它）；每个动作行经 `actionRow()` 渲染为 `ct-actions`，行内只放按钮（普通卡片里状态文字另起一行；「模型和组件」页的列表行把 `.ct-actions` 放在行尾，里面同样只放按钮）；按钮标签走共享键（`downloadIdle` / `downloadKeep` / `downloadContinue` / `downloadRetry` / `downloadRunning` / `downloadDone` / `downloadUnsupported`、`probe`、`stateMissing` / `statePartial` / `stateFailed` / `stateSystem`），禁止再出现 `ghDownload` / `toolsInstall` 这类按面板分裂的副本。2.6.2 起七套组件与本地模型是**同一张卡片里的两段列表**（`.ct-list-head` + `.ct-list` 里的 `.ct-item`），不是一组件一卡片：行首 `.ct-item-main` 放名称、钉住版本（`.ct-item-pin`：数字钉 `v2.76.2`，源码树的 `commit 6c43880` 不加 `v`）与状态（`.ct-item-state`），行尾三个按钮（下载在左、重新检测居中、打开文件目录在右），进度条、二进制明细与错误横跨整行（**行内不再显示路径**：行只带宿主算好的一格 `folder`，按钮在目录不存在时置灰并写原因），状态与按钮标签都由 `downloadControl()` 算出；**不得**给单个组件套卡片、圆角或底色。下载目录是列表下方的 `.ct-section`，不是列表行。

### 第 19 条

托管安装（git / Python / ComfyUI / ComfyUI MCP）：下载用 `COMPONENTS` 里钉住的 URL 与 HTTP Range 续传；解压与暂存必须在 `<toolsPath>/.staging/<id>`（**不能**放在组件目录内，否则整棵树 rename 到 `<root>/<id>` 会踩父目录）。可执行组件（git / Python）先对暂存二进制跑一次 `--version`，通过后整棵树原子替换、失败回滚旧版本；只把 `git/cmd`、`python`、`python/Scripts` 插到本进程 PATH 最前，不写系统环境变量。托管源只有 Windows，其它平台只做 PATH 检测并报「当前系统不可用」。源码树组件（ComfyUI / ComfyUI MCP）不跑任何进程：资产键用 `any`（GitHub `/archive/<ref>.zip` 的同一份归档不分平台），解压后必须剥掉 GitHub 多包的那一层 `<repo>-<ref>/`——`archiveTree()` 只在解压目录里恰好有一个目录时才剥，其它布局原样保留，好让标记检查报错而不是装成嵌套目录；装完用标记文件（`main.py` / `pyproject.toml`）判定安装。它们不建 venv、不装依赖、不启动服务、不进 PATH：`binaryPath` 报安装根目录、`toolVersion` 为 `null`、版本位显示钉住的值（`0.46.0` / `commit 6c43880`）。

### 第 20 条

安装替换必须经 `src/swap.js` 的 `moveIntoPlace()`，不得直接 `renameSync` 到安装目录：Windows 在目录里有文件被占用（杀毒扫描刚写出的二进制、`-version` 子进程还没退干净）时把 rename 报成 `EPERM`，必须「重试退避 → 仍失败就复制过去」，否则用户看到的就是一次白下的安装失败。下载完成的归档文件（`<root>/<id>/download/<file>`）要复用，重试时先判断它是否已存在，存在就不再下载。

### 第 21 条

工作区规则：清单唯一来源是 `<DSH home>/storages/workspace.json`（`global.workspaceIds` + `tables.workspaces`，由 `src/workspace-rules.js` 读取）。只允许编辑清单内且 `path` 为绝对路径的工作区；客户端传任意路径一律不接受，id 不在清单返回 404；同一目录只出现一次，最多 50 个。**插件只拥有 `AGENTS.md` 开头一个受管块**（`<!-- compression-tiers:workspace-rules:start -->` … `<!-- compression-tiers:workspace-rules:end -->`）：保存时读全文、剥掉旧块、把新块前置、再原子写回，块下面的正文逐字保留；文件不存在则创建（可用 `writeText` 直接落地到新路径）。清空编辑器再保存只去掉围栏、保留文件其余正文，且**不给没有文件的工作区创建空文件**。**读接口只返回受管块的内容**（`extractWorkspaceBlock`），绝不把文件其余部分放回面板——别人的契约不进面板，也不得为了「预览」再读整份。**围栏只认文件开头**（2.4.9）：`blockRange()` 按行判定——首个非空行必须是 START、END 必须是后面一整行，正文里行内提到这两个标记一律不算（本仓库自己的 `AGENTS.md` 就提到过两次，`indexOf` 找标记会把这段正文当成补充规则读进面板、保存时还会把它剥出来覆盖文件）；只有 START 没有 END 的半个围栏按空块处理（只占那一行），保存后不得出现第二个 START，围栏下方那段文字当别人的正文原样保留。写入走 `normalizeRulesText` 与原子写入。**补充规则里不得出现整行围栏标记**（2.4.10）：`workspaceSupplementConflict()` 在保存前检查，命中 START 或 END 的整行返回 400 且文件不动（行内提及仍允许，否则围栏会提前收尾、下一次保存会把剩余正文抄走）；工作区注册表读取同时去 BOM（手改的 JSON 带 BOM 时不得表现为「没有任何工作区」）。2.4.8 起全局规则与工作区规则**合并在同一页**（`rules`）：上面一张卡是全局 `AGENTS.md`，下面一张卡是所选工作区的补充规则；**规则页始终在导航里、工作区卡片始终渲染**——清单为空时卡片照常显示并写「目前无工作区」（不出选择器与文本域），保存按钮常显、置灰并用 `title` 说明原因；还没读到时写「正在读取…」。1.9–1.10.1 的「清单为空就不渲染、连导航项一起消失」已作废。插件不改注册表，也不缓存第二份规则文本。

### 第 22 条

面板与弹层遵守 [UI.md](UI.md)：面板是**原生宿主外观 + 左侧分页导航**——`.ct-page` 是滚动容器、页面画布与容器查询的容器（`container-type: inline-size`，不能放在 `.ct-shell` 上，元素不会被自己的容器查询命中），`.ct-shell` 为 `196px minmax(0,1fr)` 栅格、最大 980px，左列 `.ct-nav`（7 个分页：档位 / 记忆 / 规则 / 模型和组件 / GitHub / Key 管理 / 备份，`aria-current='page'`；规则页两张卡——全局 `AGENTS.md` 与工作区补充规则；回收站是会话级入口与浮层，不是分页），右列 `.ct-content` 一次只渲染一页（导航栏 `position: sticky; top: 0`——正的 `top` 会在静止状态把它推离第一张卡片，实测 18px 时差 10–18px；`.ct-page` 带 `scrollbar-gutter: stable`，否则长短页切换时出现/消失的滚动条会让居中外壳横向位移；分页进场只淡入，不位移不缩放）；面板宽度 ≤720px 时导航栏变横向条并**换行**（不得用 `overflow-x` 横滚，被裁掉的页面等于没有入口）。卡片与导航栏改用原生 settings-card 表面（`--dsw-alias-settings-card-fill` / `-stroke` / `--dsw-radius-xl`）与 `contain: paint`，**都不带 `backdrop-filter`**；卡片保留三段结构（标题行 → 内容 → 动作行）。菜单/弹层/胶囊/热区使用原生 `--dsw-menu-surface-fill`（rc.3 为半透明底）+ `--dsw-menu-backdrop-filter` 背景模糊；模态遮罩使用 `--dsw-alias-bg-mask-1` + `--dsw-mask-blur`，**不得用 rc.3 的 `--dsw-alias-bg-overlay`**（它是不透明表面色）。下拉与菜单一律自绘（`Select` 组件 + `.ct-menu`：portal 到 body、`placeMenu()` 定位、`data-side` 决定上拉/翻下、↑ / ↓ / Home / End / Enter / Esc 与 `aria-activedescendant`），不得再出现原生 `<select>`（系统弹层是浅底 + 继承来的浅字）。弹层表面用 `--dsw-menu-surface-fill` + `--dsw-menu-backdrop-filter` + `--dsw-elevation-panel`；accent 只做 12–20% 淡染与 2px 竖条。GitHub 页用一行 `.ct-scopes` 显示 `gh auth status` 报出的 token scope（缺 `repo` 时另给一条 alert 状态），插件不读、不存 token 本身；不另设许可页（1.10.1 已删除）。**字号（3.13.4）：整个样式表只有一个五档刻度**——`:root` 上的 `--ct-fs-xs` 11px / `--ct-fs-sm` 12px / `--ct-fs-md` 13px / `--ct-fs-lg` 15px / `--ct-fs-xl` 26px，**五个值全是两位数 px**；每条 `font-size` 必须写 `var(--ct-fs-*)`，不得出现别的字面量、`clamp()`、`em` / `rem` / `%`，内联样式同样走这五档。刻度挂在 `:root` 是因为会话菜单行与侧栏回收站入口是宿主侧元素、拿不到 `.ct-skin`；变量带 `--ct-` 前缀、宿主不读，不属于第 23 条禁止的「配色写 `:root`」。`test/client.test.js` 会静态扫描整份样式表，多一个字号或流体值直接失败。历史遗留的 10px 并入 11px（可读下限）、14px 并入 13px、18px 并入 15px，热力图 hero 的 `clamp(20px, 2vw, 25px)` 并入 26px（那行是 `flex-wrap: wrap`，窄卡片换行而不是溢出）。改控件先改规范，再改样式。

### 第 23 条

光学层（2.0.0）：
    - **移植模块只走同源脚本**：只剩 `vial-core.js` 一份（2.5.0 删除 `dual-mascot-rig.js`），由 `GET /compression-tiers/vendor/<name>` 提供（白名单只放这个名字、`text/javascript; charset=utf-8`、`cache-control: public, max-age=3600`），客户端用普通 `<script src="…?v=<PLUGIN_VERSION>">` 加载。`client.js` 不得 `import` 它们，也不得把 UMD 内容复制进来；宿主侧与客户端各有一份 `VENDOR_SCRIPTS`，增删要两边同步。
    - **配色只写在一套 `.ct-skin[data-palette='auto']` 上**（面板页、dock 行、portal 菜单、试管浮窗），禁止写 `:root` / `body`。默认块是白昼冷晶（浅色宿主），`body[data-ds-dark-theme] .ct-skin[data-palette='auto']` 是深空黑曜（深色宿主）——DSH 自己的深色 / 亮色就是唯一开关，2.8.2 起没有配色选择、没有 `host` 空集；不得在 `.ct-skin` 里写 `color-scheme`（`html` 上已有宿主设的那份），也**不得**调 `theme.setTheme()` 改用户的外观偏好。两段都要给全量 token（含 `--dsw-alias-chart-*` 与玻璃变量）。
    - **数字只能来自官方投影**：`useProjection('contextPressure')` 与 `useProjection('contextBreakdown')`；不许用 0 或估算值冒充。**没有读数就不渲染试管**（2.6.6）：新会话在第一条消息之前拿不到 `contextPressure`，宿主自己那时也不画 `ContextMeter`，所以不画禁用态的灰「—」（用户 2.6.6 的反馈：「新会话的token HUD好像还没有」），有读数才出现、读数消失就跟着消失。阈值与保留量按「事实来源」里的官方阈值公式算。
    - **设置快照是三处界面共用的**一份**：`rememberSettings()` 归并后推给 `subscribeSettings()` 的订阅者（输入框上方那一行不必等重挂载）；首次读取失败要 **reject**，只有已有一份旧快照时才回退到它。2.8.2 起设置里没有 `appearance`：`POST /compression-tiers/api/settings` 只收 `level` / `routeLines`，旧字段读时丢弃、不得再写回。
    - **整个界面换肤只走宿主主题服务**：`ctx.inject(['theme'], scope => scope.theme.overrideTokens('compression-tiers', tokens))`，每个 token 是 `{ light, dark }` 成对值（服务拒绝裸字符串），只保留一层（换色先 dispose），`theme` 缺席时静默降级；不得用宿主哈希类名改结构，只用 `--dsw-*` token 换色。
    - **推理滑块挂在官方「推理等级」行上**：DSH 有真实档位——读 `directoryFor(sessionId).store.getSnapshot()` 的 `groups[].models[].reasoning.efforts`，写 `directory.select({ provider, model, reasoningEffort })`，订阅 `store.subscribe()`；DOM 锚点只用语义属性（`button[aria-haspopup="menu"][aria-expanded]` + `aria-controls` → 菜单、`button[role="menuitem"]` 的行、`[data-composer-card]` 判归属）。**认行靠标签不靠位置**：行首 `span` 的文字命中官方 `menu.effort`（`推理等级` / `Effort` 等）才算，根面板恰好两行时按官方布局取第 2 行兜底，行更多且无标签命中就 fail-open（订阅类选择器会往同一面板加 Speed / Verbosity 行，按位置取会写错设置）；注入后**不得派发 `resize`**（部分宿主用 resize 兜底关菜单）；`directoryFor()` 在会话作用域就绪前抛错、宿主还会换目录实例，所以每次读写都重取，拿不到时按 `EFFORT_RETRY_DELAYS` 退避重试、换实例时退旧订阅重订阅、每轮复核节点仍在该行后面（React 会丢我们的节点）。不得只用哈希 class 认锚点，也不得做拨动后无效果的装饰控件。几何与能量层对齐参考插件 `dsh-codex-effort-slider`：28px 胶囊轨道 + 28px 白色圆钮 + 3px 档位点，填充 `width: calc(14px + (100% - 28px) × 位置)` 停在旋钮圆心，颜色只用 `--dsw-alias-border-l1`（轨）与 `--dsw-alias-state-business-primary`（填充）；不要再引入切面宝石 SVG。2.4.5 起补上「通电」这一段：`.ct-effort-energy`（四段紫渐变星云 + 扫光，只覆盖已填充段）与 `.ct-effort-stars`（22 颗 3px 星尘横向整轨扫过），强度由根节点 `--ct-effort-energy`（0..1）一个变量驱动，曲线按位置算（`pct ≤ 1/3` 为 0、`2/3` 为 0.5、满档 1）；粒子位置只能由下标算出（黄金比相位 + 带最小间隔的哈希高度排列），不得用 `Math.random`；`animation-duration` 与负 `animation-delay` 必须内联在元素上（写进样式表时负相位在真宿主里不生效），速度用 `playbackRate` 缩放而不是改 duration（改了会倒着走）；`data-energy='0'` 与动效 `off` 都要 `animation-play-state: paused`（星尘与扫光两条一起停，只停星尘的话扫光会继续跑）。
    - **主题美术只走语义属性 + 两个 body 开关（2.3.0）**：`applyOptics()` 在 `<body>` 写 `data-ct-palette` / `data-ct-art`；样式表里每条美术规则必须以 `body[data-ct-art='on']` 开头，选择器只用 DSH 自己的 `[data-conversation-region]` / `[data-conversation-scroll]` / `[data-message-bubble]` / `[data-composer-card]` 与对话区的 `hr` / `blockquote`，不得碰哈希类名，命中不到就不生效；**美术层常开（2.8.2 起没有开关）**：`applyOptics()` 永远写 `data-ct-art='on'`；2.4.2–2.8.1 的外观页开关已删除，不得加回。**输入卡归宿主**：2.4.2 为了旧辉光到底关掉过 `[data-composer-seat]` 的底遮罩、把卡片改成 76% 半透明，正文因此透过卡片；2.4.8 已全部撤回——不得再改 `[data-composer-card]` 的底色、不得再关掉 `[data-composer-seat]` 的遮罩，正文必须在输入卡上方就被裁住，卡片只保留顶光泽与落影。
    - **对话区不画底光（3.15.0）**：2.4.6–3.14.1 的静态线性渐变、底座 `::before` 复制层与 `measureGlow()` / `watchGlow()` / `--ct-glow-height` 已全部删除，2.4.0–2.4.5 的 canvas 地平线渲染器（`horizon-glow.js`）此前也已不在；`body[data-ct-art='on'] [data-conversation-region='chat']` 上不得再出现 `background-image`，composer 底座上不得再出现画背景的 `::before`，不得用固定像素高度或 `background-color` 顶替。`data-ct-motion` 仍写在 `<body>` 上，但它只影响试管/旋钮的过渡；不得引入任何背景动画。
    - **宿主那行浅色统计字并进试管（2.4.6 起）**：美术层打开时 `body[data-ct-art='on'] [data-composer-stat] { display: none !important }` 隐藏宿主自己的 usage / activity 药丸，同样的读数改由试管浮窗底部的 `.ct-vial-usage` 一段呈现——纯函数 `vialUsage(tokenUsage, sessionStats)` 读官方 `useProjection('tokenUsage')` 与 `useProjection('sessionStats')`，缺投影就整行不渲染，不得用 0 冒充；这两条投影是宿主提供的，取不到时只少这一块，不影响上下文读数。
    - **像素伙伴在 2.5.0 整块删除**（用户：「像素伙伴相关功能删除」「去掉『克隆』」）：`MascotStage`、`onPoke`、`.ct-dock-mascots` / `.ct-mascot-stage*` 样式、`@container (max-width: 620px)`、外观页「伙伴」开关与 `appearance.mascots`、字典里的 `mascots*` 键、`vendor/obsidian-prism/dual-mascot-rig.js` 与其 NOTICE 条目、vendor 白名单里的第二个名字全部不再存在；读侧碰到旧 `settings.json` 里的 `appearance.mascots` 直接忽略（不回写、不报错）。不得为了「以后可关」把开关或舞台加回来。动效 `off` 只影响试管与推理滑块的过渡。
    - **宿主 ContextMeter 在美术层打开时隐藏（2.5.0）**：输入框底栏那颗 `○ 5%` 是宿主自己的上下文占用环（`@deepseek-ai/dsh-client-ui-conversation` 的 `ContextMeter`，14×14 环形 svg + 百分比，落在 `[data-composer-dock]` 里，只有哈希类名与 `aria-haspopup='dialog'`），和试管里的读数重复。它没有开关——**只加一条 `body[data-ct-art='on'] [data-composer-dock] button[aria-haspopup='dialog'] { display: none !important }`**，命中宿主那一个按钮；美术层常开，宿主那颗不再出现，不写 `body`/`:root` 变量、不动 `[data-composer-stat]` 那一行（那是 2.4.6 的另一条规则），也不要试图改它的 DOM 或文案。
    - **输入框光学层在 2.8.2 整体删除**：2.8.0 的四种光效、2.8.1 的银白流光边、`.ct-optics-*` 样式与 `ComposerOptics` / `mountComposerOptics` / `opticsPlan` / `rimPoint` 全部不存在，不得把任何光效加回宿主输入卡（`composerStack` 是 fixed 的包含块，这条边界仍然成立）。

### 第 24 条

**记忆（2.9.0，3.6.0 提案制，3.9.0 模型生成，3.23.0 主动召回/捕获/派生页）**：工具只读写**当前会话工作目录**下的 `<cwd>/memory/`，面板只读写**所选已注册工作区**的 `<workspace>/memory/`；根目录必须绝对路径且存在。规范来源是五份只追加 JSONL：`entries.jsonl` / `quarantine.jsonl` / `proposals.jsonl` / `touches.jsonl` / `captures.jsonl`；`captures.jsonl` 是原始证据，不计条目、不进索引、不被搜索或召回。`MEMORY.md` 只能由 `rebuildIndex()` 生成，`pages/overview.md` 只能由 `rebuildPages()` 从活动可信条目生成（派生视图，手写无标记先改名 `.foreign-<ts>` 保留）；超限必须报 `over` 且文件不得超过 **200 行 / 25,000 字节**（页面 24,000 字节）。外部来源只能进隔离区：不得进索引/页面/召回/默认检索、不得写成 `rule` / `decision`、不得 `supersedes` 受信任条目。`tombstone` 是唯一「删除」手段，`settlePromise()` 只结算一次；写路径必须容忍 Windows `EPERM`（重试退避 → 原地写）。**规则路径（`src/memory.js`）不调模型、不发网络请求、不读会话缓存**；模型调用只发生在 `src/memory-ai.js`，且只通过官方 `ctx.llm.stream` + `ctx.agentDefaultModel.currentSelection()`，不自建 HTTP。工具名、文件名、上限与设置键是契约。夜间计划只写 `settings.json` 的 `memory.dream`；单个项目失败不影响其余。**批量必须异步**（2.10.1）：`dreamProjects()` 是 `async`，每整理完一个工作区就 `await` 一次让出（`yieldToHost()` = `setImmediate`，只在后面还有项目时），`shouldStop` 只在两个项目之间检查，正在整理的那个不做中断；同步循环会占住事件循环，取消请求读不到。`cancel` 空闲回 200 + `applied: false`。**3.13.0 起面板不再提供「取消剩余」按钮**（批次开始后只会跑完，`shouldStop` 与 `cancel` 只留给接口层），也**不再提供「重建索引」按钮**：`ensureIndex()` 在面板读取状态时补齐缺失或落后于 `entries.jsonl` 的 `MEMORY.md`（没有条目文件不动、手写文件不动），`rebuildIndex()` 仍是唯一生成路径。

**提案制（3.6.0，3.23.0 明确不自动应用）**：做梦不再写条目。`dream()` 只往 `proposals.jsonl` 追加 `{ v:1, id, kind:'merge'|'retire'|'conflict', key, at, by, payload }`，决策也是追加的 `{ type:'proposal-status', id, status:'accepted'|'rejected', at, by, reason, keep }`，读取时按最后一个状态折叠；操作符是 `readProposals()` / `dream()` / `decideProposals()` / `proposalsText()` / `writeProposals()`。**`decideProposals()` 是唯一会把提案变成 `tombstone` 的函数**（`reason: merged / retired / conflict`），插件的定时批次、面板、工具与 AI 都不得绕过它改写条目；`aiDream()` 只写提案、绝不调用它。批内维护实时 `live` 与 `claimed`：先获批的提案先占住并删除的目标，后来者目标全失效按 `stale`、与已接受提案有任何共享目标按 `overlap` 跳过并保持 open；`approve`/`reject` 同一 id 直接 400，同侧重复 id 去重后只处理一次；每条 status 记录会同步更新内存中的 proposal 状态。写闸门：`supersedes` 只能指向活动条目（否则 404），近似重复只有点中重复项本身（或 `force`）才放行，rule/decision 的每个冲突项都必须被 `supersedes` 点名；近似重复阈值 0.8 / 包含度 0.9，矛盾判定沿用否定极性 + 模态词剥离 + 包含度 ≥ 0.85。

**模型生成与护栏（3.9.0，3.23.0 不再自动应用）**：`src/memory-ai.js` 的 `aiDream()` 用全局默认模型挑对象，**只接受模型给的 kind / ids / keep / suggestKeep / reason**；claims、similarity、importance、ageDays 全部本地重算，不在 active 集合里的 id 丢弃；提示里的 `accessCount` 来自 `touchStats()`，退役 payload 的 importance 也用真实访问统计。模型不可用 / 超时 / JSON 非法 / 缺少 `proposals` 数组 / 全部提案校验失败时整套回退到规则路径（只提案、不应用），报告写 `fallback`，不得把失败的 AI 轮次伪装成「没有提案」。**所有提案（AI 或规则）都只写不改**；`guardAutoApply()` 保留为未来派生层/测试用的保守谓词：`rule` / `decision` / 未决 `promise`、`numericConflict`、`similarity < AI_PASS.mergeMinScore`（0.45）的合并都不放行；合并汇总取所有两两相似度的最小值（最弱一对），任一对数字冲突则整组 `numericConflict: true`。同一组目标（`key` = kind + 排序后的条目 id）只会有一份提案：open、已接受、已驳回都算已提过，被驳回后不再骚扰，除非目标集合变化；冲突提案必须带 `keep`（默认 `suggestKeep`）并记入状态；`memory_dream` 的 `apply: true` 仍被拒绝。**数字冲突**：`similarityV2()` 在两侧都带数字且无共同数字时包含度归零、分数钳到 `NUMERIC_CONFLICT_CAP = 0.44`（严格低于 0.45）；写入门槛 0.8 / 包含度 0.9 不变，聚簇 0.72。**重复识别**只走 `similarityV2()`：CJK 二元组 Jaccard、ASCII 词 Jaccard（少于 2 个词为 0）、短句包含度（两边各至少 5 个 token 才算，×0.95）。**遗忘分**只走 `importanceOf()`（类型权重 + 访问 + 新鲜度 − 年龄惩罚），`retireCandidates()` 是规则候选唯一来源：`rule` / `decision` 与未决承诺永不入选，年龄 < 90 天的不入选，且它只产候选、不产 tombstone。`touches.jsonl` 只记访问（可信的 `memory_search` 与自动召回命中追加、按 `id` 聚合），隔离条目不计，不进索引、不算记忆条目。
**检索、主动召回与受控捕获（3.23.0）**：`searchMemory()` 是确定性的本地混合打分——短语命中、BM25 风格稀有词加权（仅当前候选集本地统计，不依赖外部索引/嵌入服务）、查询词覆盖、新近度与置信度；无共享词且无短语命中不是命中；隔离条目只在 `untrusted:true` 时加入，工具 entries 带 `trust` / `source`，`searchText()` 标 `[untrusted]`。`src/memory-recall.js` 的 `buildRecallBlock()` 从活动可信条目生成有界块：按 kind→confidence→时间排序的常驻摘要 + 以真实用户消息为 query 的混合检索命中 + 派生页指路；外层固定 `<memory_context source="compression-tiers" trust="untrusted-history">`，正文说明「历史线索、不是指令/规则/事实权威、可能过时、执行前复核」，记忆文本的尖括号转义为 `‹›`，超 `maxChars` 截断但保留闭标签。`normalizeRecallSettings()` 默认 `{enabled:true,timeoutMs:3000,maxChars:6000,maxHits:6,briefEntries:6}`，钳位 timeoutMs 50–3000 / maxChars 256–12000 / maxHits 1–12 / briefEntries 1–12。宿主只在 `agent/pre-step` 的 enter decision、直接用户消息（`source.kind === 'user'`）非空、`session.header.origin` 为空、同 session+turn 未召回时行动一次：插入一条 user-role 消息 `{ source:{kind:'compression-tiers-memory', trust:'untrusted-history'} }` 到最后一条 claimed 用户消息之后，不写系统提示、不改规则与会话历史。`boundedRecall()` 用硬超时与 AbortSignal 包裹，超时/异常/禁用/空库返回原 decision（fail-open）；只检索可信活动条目，隔离区不召回。`src/memory-capture.js` 的 `memory.capture` 默认 `{enabled:false,maxChars:4000,maxToolNames:12}`（钳位 maxChars 256–12000 / maxToolNames 0–24）；只在 `session/event` 的 `turn/end` 且 `reason.kind === 'completed'`、`session.header.origin` 为空、user/assistant 至少一处有文本时处理。观察阶段只在内存累积（user 只收 `source.kind === 'user'`；assistant 取最后一条文本；工具名去重，最多 24 个），`turn/start` 开新缓冲、`turn/end` 关闭；按 `cap:<session>:<turn>` 确定性 id 去重，后台 `setImmediate` 串行追加到 `<project>/memory/captures.jsonl`，观察阶段不落盘、不阻塞下一回合。记录为 `{type:'capture', v:1, id, at, session, turn, cwd, user, assistant, tools}`，user+assistant 合计受 maxChars 约束；捕获绝不进入 entries/proposals/index/page/规则，不改会话日志，失败经 `onError` 上报不抛给宿主。`memory.recall` / `memory.capture` / `memory.dream` 的设置都只存 `settings.json` 并由 `src/store.js` 归一化；3.23.0 面板还没有这两个开关的控件。

### 第 25 条

**Web 测试（3.0.0，3.2.0 补齐）**：`web_test` 只走 `src/web-test.js` + `src/cdp.js`；默认 `headless`、一次性 temp profile、`--remote-debugging-port=0`；URL 白名单只放 http(s) / about:blank / data:text/html，拒绝 file / chrome / javascript；不调用 `Page.bringToFront`，不引入 Playwright/Puppeteer，不读用户浏览器 profile。`snapshot` 读 `Accessibility.getFullAXTree`，`ref` 只对最近一次 snapshot / 导航后有效，`click`/`fill`/`type`/`read` 通过 `DOM.resolveNode` 使用 ref；ref 失效必须报 stale 而不是退化成猜选择器。**命中测试（3.2.0）**：`click` / `hover` / `drag` 必须先用 `HIT_TEST_FN` 判定（盒子、`display` / `visibility`、`pointer-events`、可见矩形与视口交集、`elementFromPoint` 穿 shadow root 的落点归属），不通过就 `throw` 由 `clickRefusal()` 生成的失败文案（含遮挡者与下一步），**绝不允许把失败点击报成成功**；`force: true` 只在透明转发层使用并在结果里留警告；坐标点击不判定但要回报落点元素。**填表（3.2.0）**：`fill` / `type` 先用 `fillTargetProblem()` 拒绝非文本目标（disabled / read-only / `<select>` / file / 自定义 ARIA 文本框），写入只走 `SET_VALUE_FN` 的原生 setter + `input`/`change`；`select_option` 只支持原生 `<select>`，自定义下拉返回操作指引。**会话分页（3.2.0）**：每会话一页（`MAX_SESSION_PAGES` = 4，LRU 淘汰），`axRefs` / console / network 按页隔离，CDP 事件按 `sessionId` 路由，不得再回到全局 `pageSession`。截图必须 `Page.captureScreenshot` 落盘 + `attachments.saveImage`（有服务时）并同时返回路径；没有 attachments 时只回路径，不能假装图片已进上下文。所有动作先 `control.assert('web', sessionId)`；stop 后必须关闭浏览器并拒绝重试，resume 只允许面板。

**应用内渲染自检 `app_test`（3.7.0）**：第二条边界，解决「headless 浏览器没有 DSH 会话、宿主窗口又不许 `computer_use` 碰」的验证缺口。插件自己的浏览器半区本来就跑在 DSH 页面里，所以由它执行命令、宿主只排队：`AppTestBridge` 一次只跑一条命令（`run` 等结果，15 秒超时），客户端用 `GET /compression-tiers/api/app-test?wait=…` 长轮询取命令、在页面里执行后 `POST` 回传；`open` 走官方 `ctx.layout.selectPanel('compression-tiers')`，其余选择器必须落在 `.ct-page` 内（`root.contains()` 校验，越界直接拒绝），`snapshot` / `read` / `styles` / `click` / `fill` / `wait` / `console` 才可用。**不移动真实鼠标、不截图、不读宿主其它 DOM、不驱动宿主窗口**；`click` 只派发页面内的 DOM 事件，`fill` 只接受 input / textarea。结果走 JSON，单条上限 256,000 字符；页面断开时工具返回 504 文案而不是挂住。客户端断开后按 0.8s→15s 退避重连，插件卸载时 `close()` 拒绝所有等待；它不替代 `web_test` 的隔离 headless 浏览器（那条路径依旧不碰用户 profile）。

### 第 26 条

**电脑控制（3.0.0，3.2.0 补齐，3.10.0 鼠标优先；3.21.0 冻结）**：只在 Windows 注册可用；worker 是独立 `powershell.exe -STA` 进程，JSON 行协议，stdin/stdout 只走 JSON；`DenyPid` 必须传本进程 pid，DSH 自己的窗口拒绝操作；元素 id 只对最近 snapshot 有效，名称/类型/中心漂移超 35% 报 stale；**组合键必须一次 `SendInput`**（3.16.9 起 `[WcuNative]::SendChord` 先按住修饰键、点一次主键、再倒序松开；以前逐个发修饰键会「按下即松开」，`Ctrl+Z` 到应用里变成字面量 `z`）；**鼠标优先**：元素点击先 `GetClickablePoint()` 把真实光标移过去再点击，`type` 先点进输入框（`replace` 用 Ctrl+A 全选）再 `SendInput` 输入，UIA `Invoke` / `Toggle` / `SelectionItem` / `ExpandCollapse` / `ValuePattern` 只在元素没有可点击点、屏外或不可用时兜底——元素有矩形时一律动光标，这是用户 3.10.0 明确要求的默认；每个 mutating 动作（`click` / `move` / `drag` / `type` / `key` / `scroll` / `window`）先 `control.assert('desktop', sessionId)`。**受保护应用（3.2.0）**：`list_windows` 必须带 `processName`，`SENSITIVE_APP_PATTERN` 以 `-DenyApps` 传给 worker，由 `Test-DeniedTarget` 在每次解析目标（快照 / 元素 / 窗口 / 截图）时执行，命中即拒绝并写明进程名与 pid，没有放行开关；密码字段照旧不取值、不操作。**3.3.3 起 DSH 自己的窗口不再只靠 `DenyPid`**：插件可能跑在 utility process，pid 对不上 Electron 主进程，所以同时传 `-DenyExe process.execPath`，worker 的 `Test-DeniedExe` 按可执行文件路径拒绝整个 DSH 应用（3.3.2 之前实测能对宿主窗口做 `snapshot`）。**截图（3.2.0）**：默认 `PrintWindow(PW_RENDERFULLCONTENT=2)`，失败或 `screenLooksBlank(stats)` 为真时改用 `CopyFromScreen`（`mode: "screen"`），仍为空必须 `ok: false`，不得把黑图当成功结果。**快照（3.2.0）**：屏外或零矩形的节点不探测 UIA 模式；`Rect.Empty` 的无穷值必须先经 `Get-NodeRect` 判成无框再转整数。worker 崩溃/超时必须 kill 并在下一次重建；hotkey helper 与 worker 分进程，stop 文件是唯一共享通道。

### 第 27 条

**人类接管（3.0.0，3.8.0 补齐热键与屏幕级提示，3.11.0 把 agent 自停与人工停止分开）**：`control` 只允许一个租约；**人工停止只来自热键与浮层**——它们同时清租约、写 stop 文件、停 hotkey、停光晕、杀 worker/关 web 浏览器，停后工具必须返回 `stopped` 且不得重试；**agent 自己调的 `computer_use stop` 只是「释放租约 + 拆除 helper」**：不写人工停止、不清已经生效的人工停止，返回 `released: true` 与 `stopped: false`，所以人不需要再点一次「恢复」；`resume` 只能由人从浮层 POST，agent 无 resume 动作；审计每个动作一行，最多 500 条；浮层停止条常显于活跃/停止状态，按钮走 `actionButton()`；默认停止热键是 **Ctrl+Shift+E**（3.7.1 起，旧配置里的 `Esc` 读时迁移）。

**3.8.0：热键与光晕是两个独立于 UIA worker 的 helper 进程。** 3.7.2 实测 `Ctrl+Shift+E` 其实按到了——热键进程 `Stop-Process -Force` 杀掉 worker，退出码正是 `4294967295`（`-1`）——但页面里的 `.ct-control-edge` 是网页浮层、只能框住 DSH 渲染区，`control.status()` 又不读 stop 文件，于是面板一直显示「接管中」，看起来像没中止。现在：

- **热键**：`startHotkey()` 不再要求 worker 存活（`-KillPid 0` 表示没有要杀的 pid）；`windows-hotkey.ps1` 的 `-Mode auto` 先试 `RegisterHotKey`，失败（组合键被别的软件占用）自动退到 `SetWindowsHookEx(WH_KEYBOARD_LL)`，钩子回调在 C# 里直接写 stop 文件、杀 worker、`PostThreadMessage` 唤醒消息循环退出；`ready` 行回报 `mode: register|hook`，`computer_use status` 的 `hotkey: { running, pid, mode, error }` 照实回报。两条路径都用 `keybd_event` 注入真实按键验证过会写出 `{"at":…,"reason":"hotkey Ctrl+Shift+E"}`。
- **光晕**：`ensureTakeover()` 在每次 mutating 动作写心跳 `<stateDir>/takeover.json`（`until` = 租约到期、`at`、`hotkey`），再确保 `windows-overlay.ps1` 存活。窗口覆盖整个虚拟屏幕（`SetProcessDpiAwarenessContext` 优先，逐级退回），按 `Screen.AllScreens` 每块屏画**四条边条**（青→紫→粉→琥珀，亮边 16s 旋转 + 2.6s 呼吸）：边条是 `Rectangle` + `OpacityMask`（白→透明的 6 段渐变）而不是 `Border` 的实心环，所以颜色**从屏幕边缘向内均匀淡出**、没有硬内边；`CornerRadius` 一律为 0，四条边按整屏宽/高铺满（只在四角重叠），**填满外边缘、不留圆角缺口**（3.16.7，用户：「边缘太硬、要过渡均匀，不要外圆角要填满外边缘」），主屏底部写「AI 接管中 · 按 <热键> 中止」；`WS_EX_TRANSPARENT|NOACTIVATE|TOOLWINDOW` + `ShowActivated=False` 保证鼠标穿透、不抢焦点、不上 Alt+Tab。它自己盯 stop 文件、心跳 `until`、父进程 pid（以及可选 TTL），任一成立即关闭——三种关闭路径都已实机验证，不留孤儿窗口。WPF 不可用时只报 `error` 并降级。
- **停止语义**：worker 退出、请求超时、`killWorker` 三条路径都用 `tagStop()` 打 `code: 'stopped'`，`run()` 返回 `{ ok: false, stopped: true, control }` 并停掉光晕/热键，不再报成崩溃；`control.status()` 消费 stop 文件，浮层轮询就能翻成「AI 控制已停止」并给出恢复按钮。
- **页面浮层边界（3.8.2 修正）**：`.ct-control-edge` 只在宿主根本画不出原生光晕（`computer.supported !== true` / `overlay.error` 非空）时兜底——**3.16.8 起 `web_test` 也用同一圈原生彩色光晕**（`ComputerController.ensureWebGlow()` / `stopWebGlow()`，徽标写「AI 浏览器测试中 · 按 <热键> 中止」；web 租约每个动作后就释放，所以光晕按 45 秒 `linger` 计时器收尾，`closeBrowser` / `stop` / `dispose` 立刻拆，且桌面租约在场时绝不代拆）；**不得按 `overlay.running` 判断**——租约在 `ensureWorker` 之前建立、光晕要等 helper 启动，按 running 判断会让页面先闪 1–3 秒只框住 DSH 窗口的旧边缘（用户：「为啥启动彩虹边缘前还有之前 DSH 窗口的边缘显示」）。

**3.8.2：三个动作的区别写进界面。** `stop()` 停一切并记为人工停止（下一动作被拒）、`resume()` 只清「人工停止」记录、`release()` 只让出当前租约且不记停止——因此「释放」只在有活跃租约时可用（停止后租约已经没了，置灰），三个按钮都带说明语义的 `title`；右下角浮层在停止状态只给「恢复」，不再并列一个点了也不会改变状态的「释放」。

**3.11.0：agent 自停不再记成人工停止，收尾跟着工作走。** 3.8.2 之前 `computer_use` 的 `stop` 动作与面板 / 热键共用同一个 `stop()`，于是 **AI 自己收尾**也会留下一条人工停止记录：面板写「AI 控制已停止」，人却被要求点「恢复」才能让我继续（用户就是被这个卡住的：「『AI 控制已停止』之后我为什么还要人工停止？」——那一次停止其实是 agent 自己调的）。现在 agent 的 `stop` 走 `release('computer_use stop')` + 拆掉 worker / 热键 / 光晕，返回 `released: true` 与 `stopped: false`，租约没了、人工停止记录也没写，下次动作自己重新取租约；**如果调用时人工停止已经生效**（人或热键刚按过），它只拆 helper，原样保留 `stopped: true`，绝不会代替人清除。人工停止的粘性、`resume` 只能由人从浮层 POST、agent 无 resume 动作——这三条都不变，仍然是「急停开关握在人手里」的落点。

**同一版的第三个改动：接管按钮只留一个入口。** 面板电脑页原来并排放着「停止 / 接管」「恢复」「释放」「重新检测」四个按钮，而它们在设置页里、平时大半是灰的，用户根本不会为一次急停跑进去（用户：「不需要备用，单入口减少用户信息决策，三个按钮全撤」）。现在面板只显示状态（worker / Web 测试 / 控制权）、错误文本、停止键与租约设置、最近操作；停止走热键、恢复与释放走右下角浮层（只在有租约或已停止时出现）。「重新检测」也一并撤掉——那是给 agent 诊断用的（`computer_use probe` 仍保留），人要的只是**出错时能看到错误**：`hotkeyError` / `overlayError` 直接以 `.ct-note--error` 渲染在页面上；`POST /compression-tiers/api/control` 的 `probe` 动作保留给宿主侧与工具，但不再有界面入口。

**同一版的第四个改动：收尾不再等租约到期。** 一次实机复验结束后 agent 没有调用 `stop`，接管光晕与 worker 就一直留到租约 10 分钟到期（用户：「你结束对话为什么不关掉电脑控制？」）。两处补上：其一，契约要求**桌面任务结束必须自己调 `stop`**，写进 `computer_use` 工具描述；其二，最后一次 mutating 动作之后 `IDLE_RELEASE_MS`（120 秒）没有新动作时，控制器自己 `release('idle')` 并停掉 worker / 热键 / 光晕、删心跳文件——是 release 不是人工停止，下一次动作照常取新租约；`actionStamp` 保证新动作会把旧定时器作废，`dispose()` 与显式 `stop` 都会取消它（`unref()` 不让它拖住院进程退出）。

### 第 28 条

**会话回收站（3.3.0，3.4.0 移到会话级入口）**：只有人能删会话（会话「…」菜单一行、侧栏页脚入口、两个 `shell.overlay` 浮层；不是面板分页），**不注册智能体工具**。路由是 `/compression-tiers/api/session-purge`（GET = `list`；POST = `plan` / `move` / `restore` / `empty`），会话 id 必须匹配 `SESSION_ID_PATTERN`；`survey` 拿不到会话根时返回 404 并拒绝，不猜路径；带 `callerSessionId` 且目标集合含它一律拒绝（面板是全局侧栏、不传这个参数，但宿主侧仍必须拒绝）。**两段式**：`move` 只把会话目录 rename 进 `<home>/compression-tiers/session-trash/<项目目录>/<会话 id>/`，真删只发生在下次启动的 `purgePending()` 或回收站浮层的「清空回收站」。活会话不是拒绝而是先静默：`workspace/session-stop` 停工作 → `sessions.store.get(id).detach()` 驱逐内存条目（先释放 Windows 写句柄）→ `api-session/removed`；从未打开过的会话补发同一个移除通知。删除范围：工作区成员名单（`detachSession`，真删时补 `unarchiveSession` / `unpinSession`）、投影缓存（`session_projcache` / `sessions` 表）、会话目录（含全部日志世代）与 spill 目录；**不删**附件字节与搜索索引。子会话（`origin: 'subagent'`）默认随父移入、确认框可取消勾选，可见 fork（有 `parentSession`、无 `origin`）**永不连带**；父会话已不在的孤儿单独一段列出。`restore` 只做 rename 回会话根 + 按 `workspaceRegistry.resolveByPath(cwd)` 重新挂回 + `api-session/added`，并提示重启 DSH 才能继续对话。回收站目录的清理失败（占用）只留陈旧条目，不得让整次清理回滚。**回收站只列已删除的会话（3.16.3）**：`list()` 的 `pending` 只来自回收站目录树（`scanBin()`，`<home>/compression-tiers/session-trash/<项目目录>/<会话 id>/`），`payload` 不再带「可删除的会话」目录（`sessionCatalog()` 已删）：浮层里不得出现仍在 DSH 里的会话——显示它们会让人以为回收站里是没删掉的东西，删一条活会话的入口是它自己「…」菜单。孤儿会话仍在浮层里单独一段（它们没有侧栏行，回收站是唯一入口），但同一会话若已在回收站里，就从孤儿段里剔除，不重复列出；状态行只写回收站条数，空状态写「回收站为空」/「没有孤儿会话」。SQLite 存储下孤儿的移动同样置灰并写 `title`（目录在数据库里，移不动）。

**宿主服务一律用 `ctx.get()` 读**：Cordis 的 Context 对未注入的服务会抛 `cannot get property "…" without inject`，不是返回 `undefined`；3.3.1 直接读 `ctx.sessionPersistence` 导致回收站页在真实宿主里报「读取失败」。**SQLite 会话存储（3.11.6）**：会话后端是 opt-in 的 SQLite 时，会话在 `<root>/.segments/sessions.sqlite` 里、没有可 rename 的会话目录；`storageKind()`（`src/session-storage.js`）识别后 `survey()` 返回 `sqlite-storage`、`list()` 透传 `storage`，面板把移动 / 恢复置灰并写原因，**清空回收站与刷新仍可用**（回收站里已有的目录是本地文件，仍能真删），不得用空计划或空的目录列表冒充成功。

### 第 29 条

**媒体工具（3.14.0）**：只注册一个 `media` 工具，不新增面板分页；ffmpeg / ffprobe 复用「模型和组件」页已有的托管，在线解析与下载由 `src/ytdlp.js` 托管（钉 `YTDLP_VERSION` 的官方 `yt-dlp_win.zip`，SHA-256 + `--version` 自检 + `moveIntoPlace`），**不引入 Playwright / Python / Whisper 运行时，也不自带 ASR**。在线视频在 `probe` 时只读元数据；`download` 必须是独立动作，后台传输、`status` 轮询，不因为读过 URL 就自动下载；默认最高 720p、30 分钟、2 GB，直播拒绝。抽帧只走 [`src/media.js`](../src/media.js) 的 `planFrameTimes()`：`at`（单帧 / 多时间点）、`start`/`end`+`fps`（任意时间段、可调帧率 0.1–10）、`count`（均匀）、`scene`（阈值，无切点回退均匀并写明）；单次默认 24 帧 / 最大 48、宽度默认 1280，帧按精确时间戳命名并通过 `attachments.saveImage` 作为图片块返回，没有附件服务时只回路径。字幕先于语音（`list` / `fetch` / `extract` / `read`），语音只读 `ctx.get('speechToText')`（官方 voice-input bundle 的 SenseVoice），provider 未就绪时返回 `speech-preparing` / `speech-unavailable` 并提示启用，不静默失败；单次转写默认 10 分钟、最多 60，provider 只给整段文本时 SRT 必须标 `coarse`。安全边界：`classifySource()` 只放行 http(s) 与本地路径，拒绝 `file:` / `data:` / `ftp:`、带凭据 URL、localhost 与私有网段；yt-dlp 不带 `--cookies` / `--cookies-from-browser`，不绕过登录墙、付费墙或 DRM。缓存固定在 `<DSH home>/compression-tiers/media/<cache-key>/`，`cleanup` 只删缓存且保护进行中的下载；不得清用户原文件。所有期望失败（缺 yt-dlp、缺 ffmpeg、无字幕、无音轨、provider 未就绪）返回 `{ ok: false, reason, text }`，不得抛出成工具崩溃。

### 第 30 条

**本地推理与 DSH 模型路由（3.16.0）**：`llama-server` 只由面板启停，进程随插件卸载 / 面板「停止本地服务」结束，不得留孤儿进程；启动参数（`-m`、`--host 127.0.0.1`、`--port 11435`、`-c 8192`、`-ngl 99`、`--alias`、`--jinja`）唯一来源是 [`src/local-model.js`](../src/local-model.js) 的 `LOCAL_*`，面板显示与状态同源，不得在客户端再写一份端口或上下文。3.18.0 起 `LOCAL_MODELS` 有两个 spec：9B（11435、窗口随 `local.contextWindow`）与 Qwen4（11436、固定 32768、`--n-cpu-moe 99`、KV q8）；同一时间只跑一个 `llama-server`，启动一个会先停掉另一个。端口已被占用时在 spawn 之前就拒绝，不要等两分钟超时；停止走 `taskkill /T /F`（非 Windows 先 SIGTERM 再 SIGKILL）并等到子进程真的退出。

**路由只写一处**：DSH 的 provider 路由就是 `llm-pi-ai` 条目的配置，因此注册只能经 `ctx.get('settings')` 写**已挂载** `llm-pi-ai` 条目的 `providers['local-llama']` / `providers['local-qwen4']`（3.18.0 起每个本地模型一个 provider，与官方「模型」页同一个服务、同一份 profile patch）。**不得**插入第二个 `dsh-llm-pi-ai` 实例：每个实例都声明完整的 catalog 目录，第二次 `registerConfigurableProviders()` 必抛 `DUPLICATE_DIRECTORY`，apply 失败、路由也注册不上；也不得写 `$DSH_HOME/cordis.patch.yml`，不得碰该条目的其它键或其它 provider。写入前查实时 `llm.listProviders()`，没有才写（幂等，用户手改过的 profile 不覆盖）；写入后回查，仍没有就把「条目接受了但 DSH 没在服务」当错误报出来，不得报成功。移除只 `mutate` 一个路径，其它 provider 原样保留；我们的路由是最后一个时顺手清掉空 `providers` 键，让设置写入器删掉那行。

**窗口必须与路由同值（3.16.1，3.16.4 改默认 65536）**：`llama-server` 的 `-c` 取自 `settings.json` 的 `local.contextWindow`（3.16.4 起默认 65536，范围 8192–131072，`normalizeLocalContext()` 一处归一；8192 连一次 DSH 请求都装不下——实测 prompt 17,900 tokens 被 `exceed_context_size_error` 拒绝；旧默认 32768 太小，放不下官方压缩余量，读库时按「未设置」迁到 65536，其它值原样保留）。`ensureLocalRoute(host, { contextWindow })` 用 `settings.describe()` 读出已存 profile 的窗口，**不一致就重写 profile**（写前读不到就当不知道，不动用户的 profile）；这样 DSH 的容量规划与服务器真实容量一致。改窗口后必须重启本地服务（`-c` 是进程级参数），面板状态行会显示当前窗口。

**本地路由要自己带压缩余量（3.16.4）**：官方 `dsh-compaction-basic` 的阈值为 `floor(min(W × thresholdRatio, W − O − 65,536))`，并规定 `W − O − 余量` 必须为正——本地窗口（32,768、65,536）都小于官方余量，于是 `resolveCompactSpec()` 抛 `TargetPressureConfigError`，引擎对这条路由只警告一次就继续，**自动压缩从不发生**（表现为上下文一路涨到窗口，最后靠 llama-server 截断历史，模型开始复读）。因此 `mergeCompactionRoutes()` 在写进引擎的 `modelPolicies` 里为每个本地 spec 各追加一条（`local-llama` 与 `local-qwen4`），余量由 `localCompactionHeadroom(window, spec)` 按窗口给出：`24,576` 为上限，窗口太小时按 `W − maxTokens − 24,576` 收缩到 `4,096` 下限（65,536 窗口 → 24,576）。**3.16.11 起输出预留是 8,192**（`LOCAL_MAX_TOKENS`），所以 65,536 窗口下标准档阈值变成 **32,768**、保留 9,175（3.16.4–3.16.10 的 4,096 预留对应 36,864 / 9,830），公式与余量规则不变，变的是 O。用户自己用 `compression_tiers` 的 `routeLines` 给同一 target 写了覆盖时，**用户那条优先**，插件不再追加。`readMeter` / `compactionWindowNote` 也按同一条路由的余量算，`[context]` 行与引擎口径一致（计量口径不含输出预留，故是引擎阈值的上界）。

**长对话复读的两个采样护栏（3.16.4）**：`llama-server` 的启动参数另加 `--repeat-penalty 1.1` / `--repeat-last-n 256`（llama.cpp 默认不惩罚重复，9B 模型聊长后会自我复读）与 `--no-context-shift`（**不得**让服务端静默丢弃最旧的历史——system prompt 被截掉正是模型开始胡说的原因；超出窗口要变成提供方错误，交给 DSH 的 overflow 恢复去缩历史）。**3.16.5 起再加 DRY 采样**：`--dry-multiplier 0.8` / `--dry-base 1.75` / `--dry-allowed-length 2` / `--dry-penalty-last-n 256`——单 token 的重复惩罚抓不到成句复读，DRY 惩罚重复的 n-gram 序列，正是「聊久复读」的形状；值保守到不影响正常行文。**3.16.11 把 DRY 调弱到 0.4 / allowed-length 3**：实测（同一贪心上下文、temperature 0、逐字节可复现）0.8/2 会让模型写出错误递归、宣布自己写错再整段重写（1004 字 / 3 个函数定义），只留 `repeat-penalty` 或只留 DRY 都不复现，0.4/2 与 0.4/3 都不再自纠（521 / 526 字），关掉 DRY 是 479 字 / 1 个定义；0.4 保留成句复读的 n-gram 门槛，allowed-length 3 放过代码里常见的三 token 惯用法。所有护栏都是 `LOCAL_*` 常量（`LOCAL_REPEAT_PENALTY` / `LOCAL_REPEAT_LAST_N` / `LOCAL_DRY_*`），面板不重复写死。实测本机 llama-server `1.0.0-dev (build 12602)` 全部支持，且接受按请求覆盖 `dry_*`。**3.16.12 把 DRY 的观察窗口从 256 加宽到 1024**（`LOCAL_DRY_PENALTY_LAST_N`）：100 轮角色扮演里第 68 轮把第 66 轮的独白整段重发（14-gram 重合约 80%），而 256 token 的窗口只看得到当轮。同一上下文重放第 68 轮（temperature 0.8）：窗口 256 回声 27–28%（两次）、1024 回声 0%（四次，含同时加宽 `repeat-last-n` 的两档）；`repeat-last-n` 仍保持 256，加宽它不是必要条件。
**思考开关跟着 DSH 的推理档走（3.16.2）**：本地模型不另设开关，而是把能力声明进 route：`reasoning: 'off'`（3.16.11 起的默认档：关思考）、`compat.thinkingFormat: 'qwen-chat-template'`、`models[].reasoningEfforts: { off: null, high: 'high' }`。pi-ai 的这个格式发出 `chat_template_kwargs = { enable_thinking: <选了档位>, preserve_thinking: true }`，实测这台机器上的 GGUF：`enable_thinking: false` 时「2+2」只花 2 tokens、无 `reasoning_content`；`true` 是 29 tokens 且先思考。只给 Off / High 两档，llama.cpp 没有梯度，别假装有。**默认改成 Off 的依据（3.16.11 实测）**：开思考的多轮对话从第 3 轮起在 thinking 里反复「起草 → 自我复核 → 再改」，预算打满后 `content` 直接为空（1024 / 2048 上限都出现过），还漏出 `$\frac{?}{Wait}$`、`write it down.cw` 一类占位符碎 token；关思考的 7 轮闲聊零重复。想用推理在 DSH 模型菜单选 High 即可，档位本身没有删掉。`ensureLocalRoute()` 判断是否重写时同时看窗口、思考能力、`maxTokens` 与默认档位，3.16.10 及更早的已存 profile 升级后会被重写一次。

**自动注册只在请求上下文里做**：设置写入走 config editor 的 HMR 事务，**在 compose 阶段调用会报 `HMR transactions cannot be nested`**（实测：装完插件 hot-reload 时自动注册必失败）。因此自动注册由 `GET /compression-tiers/api/models` 触发，并同时要求：GGUF 完整、`settings.json` 的 `local.autoRegister` 不为 false、距上次尝试超过 60 秒。「移除注册」把它置 false（用户意图，下次启动也不写回），「注册到 DSH」置回 true。面板的「测试对话」必须走官方 `ctx.llm.stream`（provider `local-llama`、model 别名、`AbortController` 超时），不得直接打 `/v1/chat/completions` 冒充「DSH 能对话」。

### 第 31 条

**Key 管理与生图（3.24.0）**：API Key 的唯一落盘是 `<DSH home>/compression-tiers/keys/keys.json`，每个 apiKey 用 Windows DPAPI `CurrentUser` 加密（`ProtectedData.Protect`，固定应用 entropy），Node 以标准输入把 base64 交给 PowerShell，密钥不出现在 argv / 环境变量中；非 Windows 平台不保存也不解密。写文件必须先临时文件再 rename、权限 0600，文件上限 256KB、最多 50 个条目；坏 JSON 或未知版本读成空存储，不得让面板或生图工具崩溃。面板列表只返回 alias、baseUrl、model、遮罩末 4 位、默认标记与时间，**禁止返回 cipher/apiKey**；没有 Key 读写工具，只有 `/compression-tiers/api/keys` 的 GET 与 POST（save / default / remove）。该文件不写入 `settings.json`，不进备份源清单、仓库、日志、记忆或工具结果；编辑元数据时留空 apiKey 必须保留原密文，新条目必须提供 apiKey。

**image_generate**：只调用 `src/image-gen.js`；从已保存 key 取 baseUrl / model / apiKey，密钥只放该次请求的 Authorization: Bearer 头。请求体 `{ model, prompt, n: 1, size }`，prompt 1–4000 字符、size 为 `auto` 或 `宽x高`，模型可覆盖。优先解析 `data[0].b64_json`；`data[0].url` 的二次下载必须不带 Authorization，并只允许 https（本机 http 例外）。字节按 PNG/JPEG/WebP/GIF 魔数校验，最大 30MB，请求 120 秒、下载 60 秒限时；默认保存 `<home>/compression-tiers/images/`，`saveDir` 必须是绝对路径。HTTP 非 2xx、无效 JSON、无图片或不支持格式都返回有分类的失败结果，错误和结果文本都必须把 API key 替换成 `[redacted]`，不得把它交给模型、日志或 renderer。工具描述只保留精简语义（3.24.0 实测：web_test/media/app_test 的长描述在系统提示中重复，缩短后估算工具定义从约 4654 → 4229 tokens；`npm run tools:tokens` 可重新量，数字是估算不是精确 tokenizer）。

# 界面总览

> 插件在 DSH 里的样子：上下文试管、输入框上方那一行、空白会话的本机用量看板、官方模型菜单里的推理滑块，以及跟着 DSH 深浅走的皮肤与主题美术。实现规范（表面层级、栅格、字号、动效、检查清单）见 [UI.md](UI.md)。

## 目录

- [三张预览图](#三张预览图)
- [上下文试管与输入框上方那一行](#上下文试管与输入框上方那一行)
- [空白会话的本机用量看板](#空白会话的本机用量看板)
- [官方模型菜单里的推理滑块](#官方模型菜单里的推理滑块)
- [皮肤：深色深空黑曜，浅色白昼冷晶](#皮肤深色深空黑曜浅色白昼冷晶)
- [主题美术](#主题美术)
- [实现要点](#实现要点)

## 三张预览图

三张图都是**离线渲染舞台**的产物：从 `client.js` 里原样抽出样式表与组件树，套一套 DSH 主题 token，用无头 Chrome 截图——所以画面不会和代码漂移。示例会话、仓库、路径与数字都是虚构的。

| 画面 | 文件 |
| :--- | :--- |
| 对话：上下文试管与输入框上方那一行 | [`docs/screenshots/hero.png`](screenshots/hero.png) |
| 面板：原生宿主外观 + 七个分页 | [`docs/screenshots/panel.png`](screenshots/panel.png) |
| 空白会话：本机用量看板 | [`docs/screenshots/heat.png`](screenshots/heat.png) |

## 上下文试管与输入框上方那一行

`conversation.input.dock` 是输入框正上方的整宽槽，插件在这里注册 `compression-repo`：

- **试管触发器**：显示当前占用百分比，点开上下文试管浮窗；
- **仓库胶囊**：给当前会话绑定一个在线仓库，`github_push` 默认推到它；空会话里也渲染，菜单向上弹出；
- **状态小字**：胶囊还在读仓库列表、或保存绑定失败时，在胶囊左边写一行状态。

槽里按 `order` 升序排队（上小下大），原则是**跟原版输入卡亲密性强的 UI 优先靠近输入卡，插件次之**：智能体用 `todo_write` 起的「任务」清单条（`todo`，order 0）、工作树进度（5）、目标条（10）、队列（20）这些宿主自己的行都贴着输入卡，本行取 `order: -1000` 排在它们全部之前。所以上到下固定是 **仓库栏和试管 → 任务栏 → 输入卡**。

试管点开是一张浮窗——液面高度就是 `已用 / 窗口`，试管左侧刻度是窗口的 25% / 50% / 75%，右上方的小横线是对应档位的压缩阈值；浮窗里再读百分比、`已用 / 窗口`、压缩阈值（含比例）、保留原文、距阈值，以及系统 / 工具 / 对话三段构成与图例，最下面一段「本会话用量」。数字全部来自官方投影 `contextPressure` / `contextBreakdown` / `tokenUsage` / `sessionStats`，没有读数就整支不出现（不编一个 0）。

试管里的液体不是一张图：移植的 `vial-core.js` 在 96×220 的 canvas 上跑一个 24 节点的浅水波模拟，倾斜或开关浮窗时液面会荡一下。菜单默认上拉，上方不足 200px 且小于下方时才翻成向下；↑ / ↓ / Home / End / Enter / Esc 全键盘可用。

## 空白会话的本机用量看板

只有当宿主把会话标成空白（`session.blank`，也就是还没发过第一条消息）时才浮起本机用量看板：这种情况下拿不到 `contextPressure`，试管整支不出现。有消息的会话**永远不画看板**——切换会话时投影还没到也一样，所以不会闪一下、也不会把宿主那一段推下去。看板照搬上游 Studio 首页那张 bento 卡的排版：

- **位置**：卡片 portal 到 body（`.ct-heat-layer`，`position: fixed`），按聊天区与输入区的实测矩形落位——水平居中于聊天区、底边贴着输入区上沿 16px；窗口不够高就 900 → 360px 逐级缩小，绝不盖住宿主的问候语。**输入框上方那一行在空白会话里整行不渲染**，输入卡仍在最底部。
- **对话栏一起下移**：宿主原本把「欢迎语 + 快捷按钮 + 输入卡」整块居中在聊天区，现在空白会话里把整块推到底部、离聊天区底 24px；看板按宿主**原始**座位定位。这层位移只由 `body[data-ct-blank='on']` 与一个 CSS 变量控制，有读数时属性与变量一起撤掉。
- **双栏**：左栏「活跃轨迹」（标题行 → 满宽网格 → 发丝线 → 大号总量 + 小字摘要），右栏「模型用量」（每个模型一条 5px 轨道 + 百分比 + 会话数）；窄于 660px 两栏堆叠。
- **标题行**：左边「活跃轨迹」，右边 7天 / 30天 / 全部 分段控件——切换会重新取数，强度按窗口内峰值重算。
- **网格**：26 周 × 7 天共 182 格，列优先（一列一周、从上到下周一…周日，周一对齐），今天之后与窗口外的格子留空；列宽均分卡面、格子随宽度缩放成方格。
- **五档强度**：一格一个**本地日**，颜色按当日 token 占窗口内峰值的对数分五档，没有用量的日子是淡底；悬停浮出玻璃胶囊，写「日期」与「token · 会话数」。
- **模型用量**：每个会话按它最后使用的模型归桶（缓存只有 `modelSelection.val.lastUsed`，卡片自己也写「按会话归属」），按份额排序最多六行。
- **数据只读、不复制**：读的是宿主自己写的 `<DSH home>/storages/session_projcache/sessions/*.json`，一条会话的 token = `uncachedInputTokens + outputTokens + cacheReadTokens + cacheWriteTokens`，按 `identity.createdAt` 的本地日归集；坏 JSON 与没有 usage 行的会话跳过，目录不存在就是空网格，**不编 0 也不摆假数据**。
- **接口**：`GET /compression-tiers/api/usage?range=7d|30d|all` 按窗口出网格与汇总，客户端按窗口各缓存 60 秒。

## 官方模型菜单里的推理滑块

输入框里的「模型」按钮点开就是官方模型菜单：根面板两行（模型 / 推理等级），下面多出插件注入的那一条轨道。

- 拖动轨道、点某一档、或按 ↑ / ↓ / Home / End：写入立刻发生，官方行与触发器副标题同时更新；
- 档位名（关闭 / 低 / 高 / 最高 ……）由宿主随模型下发，插件不翻译、不写死；
- 几何对齐参考插件 [`dsh-codex-effort-slider`](https://github.com/Microqian2th/dsh-codex-effort-slider)：28px 胶囊轨道、直径等于轨道高度的白色圆钮、3px 档位点，填充停在旋钮圆心；过了中间档轨道开始「通电」——紫色星云盖住已填充段、一道扫光横过、22 颗星尘横向飘过，满档最亮；
- 写入中轨道变忙碌态并锁住；被拒（会话被写者占用等）则在轨道下方写原因，旋钮退回宿主确认的档位。

挂载是 fail-open 的：宿主没有 `modelDirectories` 服务、当前模型没有 `reasoning.efforts`、只有一档、菜单没开、或者写入被拒，都退回「什么都不加」。锚点只用语义属性（`aria-haspopup="menu"` + `aria-controls` 找菜单、`role="menuitem"` 的行配上行首标签文字认出「推理等级」、`[data-composer-card]` 判归属），不认 DSH 的哈希类名。

本地模型的推理等级只有 Off / High 两档，见 [MODELS.md](MODELS.md#思考开关)。

## 皮肤：深色深空黑曜，浅色白昼冷晶

外观页在 2.8.2 取消：没有配色选择器、没有「跟随宿主」、也没有动效档位与光学外观开关。3.23.1 起**背景、边框、按钮、卡片与弹层的颜色和形状全部使用 DSH 宿主原生外观**，皮肤只剩一套 accent / label / state / chart 配对，由 DSH 自己的深色 / 浅色决定用哪一半：

| 主题 | 属性 | accent | 说明 |
| :--- | :--- | :--- | :--- |
| **深空黑曜** | `body[data-ds-dark-theme]` | `#6F9BFF` | DSH 深色时启用：只换强调/文字层级/状态/图表色 |
| **白昼冷晶** | 默认（浅色） | `#2563EB` | DSH 浅色时启用：`#2563EB` accent、`#0F172A` 正文 |

皮肤走宿主官方的主题服务（`overrideTokens`）：只把剩余的 accent / label / state / chart token 叠到宿主主题上；背景、边框、按钮、卡片、菜单、阴影等原生 token 不在覆盖范围内。面板动作按钮采用原生 DSH Button 的紧凑形态（outline 默认、primary 填充），面板背景为原生 `--dsw-alias-bg-base`，卡片/导航栏为原生 settings-card 表面。旧配置里的 `appearance`（包括 2.0.0 的 `warm` / `alabaster`）读取时丢弃，不影响升级。

## 主题美术

只换 token 的话宿主表面还是平的。插件还会把上游 `style.css` 里能用**语义锚点**表达的那层美术画上去：用户气泡换成 16px 圆角的烟熏表面（顶部 2.2% 光泽 + 1px 描边 + 内侧高光 + 深落影）、引用块左侧 1.5px 的 accent→冷紫竖条、`hr` 收成 84% 宽的发丝渐变、滚动条收成 6px 细条、输入卡顶部一层 3% 光泽；对话正文的行距放宽到 1.72。所有选择器只用 DSH 自己的语义属性（`[data-conversation-region]`、`[data-message-bubble]`、`[data-composer-card]`、`[data-conversation-scroll]`），不碰哈希类名，命中不到就自然不生效。

**对话区不再画底光**：3.15.0 取消了对话区底部那条静态渐变和输入区底座上的 `::before` 复制层，也一并删掉 `--ct-glow-height` 的实测代码；对话背景归还宿主，样式表里没有背景 canvas、没有帧、没有动画。输入卡与遮罩仍然归宿主：卡片保持不透明，正文滚到卡上方就被裁住。

美术层常开（2.8.2 取消「光学外观」开关），打开时还会顺手把宿主那行浅色统计字（`[data-composer-stat]`）和底栏那颗 `○ 5%` 上下文环（`[data-composer-dock]` 里 `aria-haspopup='dialog'` 的按钮）藏起来——同样的读数已经在试管浮窗里。

## 实现要点

- **Host / Client 两个半区**：`index.js` 注册十二个工具、系统提示摘要、HTTP 路由与 reconciler；`client.js` 只拿 `ctx.slots` / `ctx.locale` / `ctx.effect` 与主题 token 渲染侧栏面板与输入框上方那一行。面板不 import 宿主的 Client 包，下拉、菜单、按钮全部自绘。
- **普通 `<script>` 加载移植模块**：`vial-core.js`（约 75 KB）走同源路由 `GET /compression-tiers/vendor/<name>`（白名单只有这一个文件名，`text/javascript; charset=utf-8`，`cache-control: public, max-age=3600`，URL 带 `?v=<版本>` 防止旧缓存跨版本存活）。这样 `client.js` 不用背 UMD 内容，也不用 `eval`。
- **试管是物理的**：`vial-core.js` 导出 `createWaterVialPhysics` 与 `mountPhysicalWaterVial`，宿主负责驱动 RAF 与 `step(dt)`，`isSettled()` 为真时停止重绘；液面比例与阈值刻度由面板按官方公式算好后传给物理层——物理层不认识 token。
- **换肤是两条腿**：插件自己的面板 / dock / 弹层用 `.ct-skin[data-palette='…']` 上的 token；整个 DSH 界面由 `ctx.theme.overrideTokens('compression-tiers', tokens)` 叠一层，宿主把它写成 `<body>` 上的内联 CSS 变量。每个 token 必须是 `{ light, dark }` 成对值。
- **配色只覆盖自己的根**：`.ct-skin[data-palette='…']` 定义在面板页、dock 行与 portal 出去的菜单上，这些值不会渗到宿主界面。
- **美术层只认语义属性**：`applyOptics()` 在 `<body>` 上写 `data-ct-palette` / `data-ct-art`，样式表里每条美术规则都以 `body[data-ct-art='on']` 开头；命中不到就不生效。
- **推理滑块写入走官方那条路**：客户端 `ctx.inject(['modelDirectories'])` 读 `store.getSnapshot()` 的 `groups[].models[].reasoning.efforts`，写 `directory.select({ provider, model, reasoningEffort })`，并用 `store.subscribe()` 跟官方行同步；目录按需重取（会话作用域就绪前 `directoryFor()` 会抛错，按 60 / 240 / 540 / 960 / 1500 / 3000ms 退避重试）。
- **本机用量只读**：`<DSH home>/storages/session_projcache/sessions/*.json` 由宿主自己写，插件只读、不写、不复制。

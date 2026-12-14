# 十二个智能体工具

> 插件向 DSH 注册的全部智能体工具，一行一个。参数与返回值以工具 schema 为准；机制、租约与限制见 [WEB-COMPUTER.md](WEB-COMPUTER.md)、[MEDIA.md](MEDIA.md)，记忆的存储与闸门见 [USAGE.md](USAGE.md#记忆)。

## 目录

- [工具一览](#工具一览)
- [压缩三件](#压缩三件)
- [发布：github_push](#发布githubpush)
- [记忆四件](#记忆四件)
- [控制面：web_test / app_test / computer_use](#控制面webtest--apptest--computeruse)
- [media](#media)
- [生图：image_generate](#生图imagegenerate)
- [边界](#边界)

## 工具一览

| 工具 | 作用 |
| :--- | :--- |
| `compression_tiers` | 读或切档位；可带按路由的 `headroomTokens` 覆盖（`provider model headroom [retain]` 行） |
| `compression_context` | 读实时占用、本档阈值与剩余空间；对话尾部的 `[context]` 行给的是同样的数字 |
| `compression_compact` | 排队一次主动压缩，本轮结束后执行 |
| `github_push` | 发布当前工作区：体检 → 密钥扫描 → 60 秒超时推送 → 失败分类 |
| `memory_write` | 写一条项目记忆：去重、近似重复、规则矛盾三道闸 |
| `memory_search` | 短语 + BM25 稀有词 + 覆盖 + 新近 + 置信的本地混合检索，带 trust 标记与 kind / scope 过滤 |
| `memory_reconcile` | 只读体检：逾期承诺、索引超限、证据漂移、过期、近重复、矛盾、隔离区 |
| `memory_dream` | 提案制整理：`propose` / `review` / `decide` / `all: true`；AI 只提案，显式决定才落 tombstone |
| `web_test` | 无头 CDP Web 测试，默认不移动真实鼠标，按会话分页 |
| `app_test` | 应用内渲染自检：在 DSH 页面里驱动本插件自己的面板 |
| ~~`computer_use`~~ | 3.21.0 冻结：不再注册；桌面控制交给官方 Computer Use |
| `media` | 视频 / 在线视频 / GIF / 字幕 / 音频：探测、下载、取帧、字幕、转写 |
| `image_generate` | 用 Key 管理页已保存的 OpenAI 兼容 Key 生成一张图，保存并返回路径/附件 |

## 压缩三件

- `compression_tiers`：读当前档位、切档位，或写 `routeLines` 覆盖某条路由的余量；写入立刻同步进已挂载的预设压缩引擎，不重启。档位数值见 [LEVELS.md](LEVELS.md)。
- `compression_context`：只读，报告已用 / 窗口 / 本档阈值 / 剩余空间，与对话尾部的 `[context]` 行同源。
- `compression_compact`：排队一次主动压缩，**不会**自己开始下一轮——压缩完等你说话；期间你发的消息会取消排队任务。

主动压缩永远让位于真人输入：你开口，排队就作废；正在跑的压缩不中断，但结束后不再注入续跑消息。

## 发布：github_push

依次做网络体检 → 密钥扫描 → 60 秒超时推送 → 失败分类，返回失败家族与仍在本地的内容。密钥命中会阻止推送，只有人工看过之后才能用 `force: true` 放行。

推送到哪里由**当前会话绑定的仓库胶囊**决定（输入框上方那一行，空会话里也在）；没有绑定才回落全局 `github.remote`。绑定只改推送目标——不克隆、不切分支、不动会话工作区。多仓库场景由智能体在各自会话里调用，插件没有仓库列表，也没有推送按钮。

## 记忆四件

- `memory_write`：只存「以后会重新推导一遍」的东西——决策与理由、被否方案、验证过的规则、失败根因、承诺、待决问题。写之前过三道闸：完全重复返回原条目；近似重复只有 `supersedes` 点名该重复项或显式 `force` 才放行；与既有规则矛盾的必须用 `supersedes` 点名冲突项，否则拒绝。`supersedes` 只能指向仍活动的条目。`source: "external"` 只能进隔离区，永远不能成为 `rule` / `decision`，也不能 `supersedes` 受信任条目。
- `memory_search`：确定性本地混合打分——短语命中、BM25 风格稀有词加权（只用当前候选集本地统计）、查询覆盖、新近与置信；命中记一次访问（只用于遗忘分），隔离命中不记。默认排除隔离区；`untrusted: true` 会混入隔离区，结果行与文本都带 trust 标记。
- `memory_reconcile`：只读健康检查，报逾期承诺、索引超限、证据路径消失、过期、近重复、矛盾、待决提案、遗忘候选与隔离区。
- `memory_dream`：`propose`（默认）只写合并 / 退役 / 矛盾提案，一条也不改；优先用全局默认模型挑选对象，模型失败或输出非法时回退规则并报 `fallback`；AI 不自动应用原始条目。`review` 看 open 提案；`decide` 显式传 `approve` / `reject` / `keep` / `reason` 才落 tombstone（同批先接受的提案占住目标，重叠或过期目标跳过）；`all: true` 跨所有已注册工作区批量提案。

记忆工具只写当前会话工作目录下 `<cwd>/memory/`，没有工作目录时直接拒绝；面板读写的是所选已注册工作区的记忆库。宿主还会在每回合自动召回可信活动条目（有界、失败放行、明确标为不可信历史线索），并在 `memory.capture.enabled` 打开时把已完成回合后台追加到 `captures.jsonl`（默认关闭，不自动升格）。存储布局、索引预算、自动召回与捕获设置见 [USAGE.md](USAGE.md#记忆)。

## 控制面：web_test / app_test / computer_use

三条面共用一个控制租约、急停与审计，但边界各不相同：

- `web_test`：一次性 temp profile 的无头 Chromium，走 CDP。`open` 只接受 http(s)、`about:blank`、`data:text/html`；点之前先做命中测试，被遮挡 / 屏外 / 隐藏 / `pointer-events: none` 一律失败并写清原因，`force: true` 只给透明转发层；`fill` / `type` 走原生 value setter，`select_option` 只支持原生 `<select>`。每个会话各自一页（默认 4 页，LRU 淘汰），缓存与截图按会话隔离。
- `app_test`：不另开浏览器、不移动鼠标，只用插件自己的客户端长轮询驱动本插件在 DSH 页面里渲染的面板；选择器必须落在 `.ct-page`，`open` 只走官方 `ctx.layout.selectPanel('compression-tiers')`。`align` 比较多个选择器的盒模型边缘并报出偏差，纯几何读取。
- `computer_use`（3.21.0 冻结，实现保留在 `src/computer.js`）：Windows 专用，鼠标优先——按元素操作会把真实光标移到元素中心再点击，输入先点进输入框；UIA 模式只在没有可点击点、屏外、窗口拒绝前台输入时兜底。密码管理器与 Windows 凭据 / UAC / 锁定屏 / 安全中心没有放行开关，DSH 自己的窗口也拒绝操作。桌面任务结束必须自己调 `stop` 释放租约并拆掉光晕与 worker。

停止由热键（默认 `Ctrl+Shift+E`）或面板触发，停止后本轮不得重试；`resume` 只能由人点。机制与验证口径见 [WEB-COMPUTER.md](WEB-COMPUTER.md)。

## media

一个工具覆盖本地 / 在线视频、GIF、字幕与音频：`probe` 读元数据，`frames` 按精确时间、时间段 + 帧率、均匀 N 帧或场景切换取帧，帧以图片附件回对话并带时间戳；`subtitles` 先于语音，`transcribe` 复用官方 SenseVoice；在线源走托管 yt-dlp，不带 cookies、不碰 DRM 与登录墙，缓存只写 `<DSH home>/compression-tiers/media/`，`cleanup` 只清缓存。参数与故障排查见 [MEDIA.md](MEDIA.md)。

## 生图：image_generate

参数只有 `prompt`（必填，1–4000 字符）、`size`（默认 `1024x1024`，接受 `auto` 或 `宽x高`）、`model`（可选，覆盖 Key 条目的模型）、`keyAlias`（可选，默认 Key 管理页的默认别名）、`saveDir`（可选，必须是绝对路径；默认 `<DSH home>/compression-tiers/images/`）。

它调用已保存 Base URL 下的 `/images/generations`，返回图片附件和保存路径。API Key 只从 DPAPI 密文解出并放进这一次请求的 `Authorization: Bearer` 头；如果提供方返回 `url`，二次下载不带 Authorization。错误按 `auth-failed` / `rate-limited` / `provider-rejected` / `timeout` / `invalid-response` 等分类，消息会脱敏，结果不含密钥。Key 在面板「Key 管理」分页维护，见 [USAGE.md](USAGE.md#key-管理与生图)。工具定义前暂无 Key 或未配置默认别名时会返回明确的失败文本，不会要求模型索要密钥。

## 边界

- 工具不提供改写全局 / 工作区规则的入口，也不提供删会话的入口——这两件事只能由人在面板与浮层里做。
- `web_test` 不接管用户浏览器 profile；`app_test` 不读宿主其它 DOM、不做通用应用控制；`computer_use`（冻结前）不做 macOS / Linux、虚拟机 / 远程桌面隔离、OCR 或视觉定位。
- 所有动作先过一次租约检查；人工停止后工具返回 `stopped`，不重试。

# 使用

> 面板、规则、记忆、备份、回收站与可导入包。安装见 [README](../README.md#快速开始)；档位数值见 [LEVELS.md](LEVELS.md)；工具参数见 [TOOLS.md](TOOLS.md)。

## 目录

- [面板的七个分页](#面板的七个分页)
- [Key 管理与生图](#key-管理与生图)
- [规则：全局与工作区](#规则全局与工作区)
- [记忆](#记忆)
- [本地备份](#本地备份)
- [导出可导入包](#导出可导入包)
- [回收站：两步删除会话](#回收站两步删除会话)

## 面板的七个分页

面板挂在左侧栏的「压缩分档」上，一次只显示一页，顺序固定：**档位 / 记忆 / 规则 / 模型和组件 / GitHub / Key 管理 / 备份**（电脑页自 3.21.0 撤掉）。七页的入口永远都在导航里——数据空着时页面照样渲染，只是把状态写在卡片里（例如没有注册工作区时，规则页那张卡照旧存在并写「目前无工作区」）。

  分页   做什么   唯一事实来源  
  :---   :---   :---  
  **档位**   五个按钮，点一下写入所有已挂载的预设压缩引擎   [`src/levels.js`](../src/levels.js) 的 `COMPRESSION`  
  **记忆**   所选工作区记忆库的状态、索引预算、承诺与漂移，以及三个维护动作（含提案审批）   该工作区的 `<项目>/memory/`（`entries.jsonl` / `quarantine.jsonl` / `proposals.jsonl` / `touches.jsonl` + 生成的 `MEMORY.md`）  
  **规则**   全局规则整份编辑；下半张卡编辑所选工作区的补充规则（插到它 `AGENTS.md` 开头）   `<DSH home>/AGENTS.md`、`<DSH home>/storages/workspace.json` + 各工作区 `AGENTS.md`  
  **模型和组件**   六套组件的状态、下载、重新检测与下载根目录，以及三行本地模型与本地推理   [`src/components.js`](../src/components.js) 的 `COMPONENTS`、[`src/models.js`](../src/models.js) 的 `MODELS`  
  **GitHub**   账号、token scope、设备码登录、网络体检   `gh` 自己的存储（插件不读凭据）  
  **Key 管理**   API Key 别名、Base URL、模型、遮罩末 4 位、默认项；保存 / 编辑 / 删除只在本页，明文不回显   插件状态目录的 `keys/keys.json`（Windows DPAPI CurrentUser 密文，不进 settings / 备份 / 仓库）
  **备份**   每轮增量会话副本（默认保留 50 轮）+ 自动整树快照（默认 24 小时，也可立即备份）：目录、两档保留份数、上次结果与下次时间   [`src/backup.js`](../src/backup.js)、`settings.json` 的 `backup`  

电脑页自 3.21.0 撤掉（桌面控制交给官方 Computer Use）；`web_test` 的急停仍走全局停止热键与右下角浮层。所有动作按钮都常显：条件不满足时渲染成置灰并用 `title` 写原因，不会整块消失。面板宽度 ≤ 720px 时导航条变横向并换行。模型和组件页的两段列表见 [MODELS.md](MODELS.md) 与 [COMPONENTS.md](COMPONENTS.md)。

## Key 管理与生图

**Key 管理**是独立分页，只在 Windows 上可用（用 Windows DPAPI CurrentUser 加密）。每个条目有别名（1–32 位字母、数字、点、横线、下划线）、OpenAI 兼容 Base URL（默认 `https://api.openai.com/v1`，只接受 https 或本机 http）、模型名（默认 `gpt-image-1`）与 API Key。列表只显示遮罩末 4 位；保存新 Key、编辑元数据（留空 API Key 保留原密文）、替换 Key、设为默认、删除。面板只通过 `GET/POST /compression-tiers/api/keys` 读写，**不注册任何 Key 读写工具**，也不会把密文或明文返回给模型。

密钥文件是 `<DSH home>/compression-tiers/keys/keys.json`（原子写、0600），不写入 `settings.json`，不进本机备份、仓库与日志，读取时坏 JSON 回落空存储。非 Windows 平台仍能查看元数据，但不能保存或解密 Key。

**生图**走 `image_generate` 工具：用已保存的别名（不传则用默认 Key）调用 OpenAI 兼容 `POST <baseUrl>/images/generations`，请求 `{ model, prompt, n: 1, size }`。返回图片保存到 `<DSH home>/compression-tiers/images/`（可用绝对路径 `saveDir` 覆盖），作为图片附件与路径返回；支持 PNG / JPEG / WebP / GIF 魔数校验，单张上限 30 MB，请求超时 120 秒、URL 下载 60 秒。若提供方返回图片 URL，二次下载不携带 Authorization 头；错误信息会替换掉 Key，任何结果都不回显密钥。Key 的 Base URL / 模型可在面板里改，**插件不代填也不猜测厂商**。

## 规则：全局与工作区

全局规则整份写入 `<DSH home>/AGENTS.md`；工作区规则只写插件自己的**受管块**，保存时插到该工作区 `AGENTS.md` 的**开头**（没有文件就创建），块下面原有的正文原样保留，面板也不显示这份文件的内容。

- 两处写入都原子、去 BOM、CRLF→LF、保留单个结尾换行；单次上限 100,000 字符，超出直接 413 而不是截断。
- 系统提示只带最新 2,000 字符摘要，从不整份注入，也不把摘要写回文件。
- 受管块只认文件开头：围栏必须是首个非空行加上后面一整行的结束标记，正文里顺口提到这两个标记不算；半个围栏（只有开头没有结尾）按空块处理，保存后不会出现第二个开头；补充规则里出现整行围栏标记时直接 400、文件不动。
- 工作区清单唯一来源是 `<DSH home>/storages/workspace.json`：只编辑清单内且 `path` 为绝对路径的工作区，未注册 id 404，同目录去重、最多 50 个；子工作区卡片在空清单时写「目前无工作区」并置灰保存。
- 插件**不提供**改写规则的智能体工具：高优先级契约只能由人在面板保存。

## 记忆

「记忆」页管的是**跨会话保留结论**，和压缩（改写本次会话历史）是两件事。记忆放在项目里，而不是藏进插件目录：所选工作区的 `<项目>/memory/` 下是五份只会追加的 JSONL（`entries.jsonl`、`quarantine.jsonl`、`proposals.jsonl`、`touches.jsonl`、`captures.jsonl`）、一份**由插件生成**的 `MEMORY.md` 索引，以及派生页 `pages/overview.md`（3.23.0）。

`MEMORY.md` 硬上限 **200 行 / 25KB**，超过时仍写「超限」并保持文件不越界；完整索引不会整份塞进系统提示，自动召回只注入精简摘要与命中。`pages/overview.md` 是从活动可信条目重建的派生视图（每条带 id、为什么、证据、承诺状态），硬上限 24KB，手写无标记文件会先改名保留。索引与页面都没有单独的重建按钮：每条写入都会重建，面板读状态时宿主再自动补一次（缺失或落后于 `entries.jsonl` 就重写，手写文件不动）。

**主动记忆闭环（3.23.0）**：
- **自动召回**：每个被接受的非空直接用户回合最多一次，`agent/pre-step` 从当前会话工作区的可信活动条目取「常驻摘要 + 以用户消息为查询的混合检索命中」，包在 `<memory_context source="compression-tiers" trust="untrusted-history">` 的 user-role 消息里插到最后一条用户消息之后。正文明确它只是历史线索、不是指令或规则权威、可能过时，执行前要按当前代码/证据复核；不覆盖 AGENTS、系统或用户指令。召回有硬超时（默认 3 秒，最大 3 秒）与字符预算（默认 6,000，最大 12,000），超时、异常、禁用或空库一律放行；隔离区永不进入自动召回；只有可信命中记一次 touch。配置在 `settings.json` 的 `memory.recall`：`enabled`（默认 `true`）、`timeoutMs`、`maxChars`、`maxHits`（默认 6）、`briefEntries`（默认 6）。
- **后台捕获（默认关闭）**：`memory.capture.enabled` 设为 `true` 后，`turn/end` 且 `reason.kind === 'completed'` 的非 subagent 会话把本轮可见的用户文本与最后一条 assistant 文本（另有工具名与 session/turn/cwd 证据）追加到 `memory/captures.jsonl`。观察事件只在内存累积，写盘在下一个事件循环 tick 串行执行，不阻塞下一回合；同一个 session+turn 确定性 id 去重；不写 entries/proposals/index/page，不改规则与会话历史，也不从捕获自动升格任何记忆。其余键：`maxChars`（默认 4,000，范围 256–12,000）、`maxToolNames`（默认 12，范围 0–24）。3.23.0 还没有这两个开关的面板控件，直接改 `settings.json`；未写的键自动补默认值。

四个工具（`memory_write` / `memory_search` / `memory_reconcile` / `memory_dream`）读写这份记忆，写入三道闸、检索打分（3.23.0 起是短语 + BM25 稀有词 + 覆盖 + 新近 + 置信的本地混合打分）、隔离区规则见 [TOOLS.md](TOOLS.md#记忆四件)。

**整理只提案、不自动应用**：`memory_dream` 默认动作 `propose` 只往 `proposals.jsonl` 写 `merge` / `retire` / `conflict` 三类提案，一条也不改；同一组目标只会有一份提案，被驳回后也不再提。3.9.0 起 `propose` 优先由全局默认模型挑选对象（`review` 看 open 提案，含 claim、相似度、重要度与建议保留方），模型不可用、超时、输出非法（包括缺少 `proposals` 数组）时回退确定性规则，报告写明 `fallback`；prompt 的 `accessCount` 与退役 payload 的 importance 都取真实 `touches.jsonl` 统计。模型只提对象，payload 全部本地重算；AI 不会自动删改原始条目。会话里的 AI 用 `decide` 显式传 `approve` / `reject` / `keep` / `reason` 才会落下 tombstone；面板提案段同样逐条「接受 / 驳回」。同一批里先接受的提案会占住目标，后续重叠提案以 `overlap` 跳过、目标已失效的以 `stale` 跳过并保持 open；同一 id 同时 approve/reject 返回 400。`supersedes` 只能指向仍活动的条目且只豁免被点名的重复/冲突项；外部来源不能 `supersedes` 受信任条目。数值不同的合并相似度被钳到 0.44（低于 AI 合并门槛 0.45）。

退役候选按**遗忘分**排序：类型权重（rule 3 / decision 3 / fact 2 / promise 1.5 / skill 1.2 / episode 1 / question 0.8）+ 访问 + 180 天半衰期的新鲜度 − 每满 90 天 0.3 的年龄惩罚；只有「年龄 ≥ 90 天且分 < 0.6」或已过 `expiresAt` 的条目会被提议，`rule` / `decision` 与未决承诺永不入选。自动召回与 `memory_search` 的可信命中记 touch，隔离条目不记。

面板只做这几件事：切工作区、看状态（条目数、承诺、索引行数/字节、漂移、隔离区、派生页字节）、触发「重新检测 / 生成提案」，以及在提案段逐条「接受 / 驳回」。「生成提案」3.23.0 起与 `memory_dream` 单项目共用 `dreamForProject()` + 全局默认模型（失败回退规则）。条目本身只由工具写，面板不会替人编一条记忆，也不提供绕过提案的直接删除。接口是 `GET/POST /compression-tiers/api/memory`（`index` / `propose` / `decide` / `reconcile`）。

**夜间做梦计划**（2.10.0，3.6.0 起只产提案）：启用 / 停用、间隔 1–168 小时（默认 24）、上次与下次运行、最近一轮的工作区 / 新增提案 / 待处理数，动作行三个按钮常显（启用·停用 / 保存计划 / 立即提案）。计划存在 `settings.json` 的 `memory.dream`；启用后宿主每 5 分钟查一次到期（激活后 10 秒起跑，避开引擎重建），每轮对**所有已注册工作区**逐个 `dreamForProject(propose) + reconcile`，一个坏项目只失败它自己。整批在项目之间让出事件循环，所以面板轮询读得到「运行中…」；批次一开始就只会跑完，没有「取消剩余」。每轮把 `lastRunAt` 与一份有界报告（≤50 个工作区、≤8 KB）写回设置。接口 `GET/POST /compression-tiers/api/memory/dream`（`save` / `run` / `cancel`）。状态行里的「自动应用」是旧报告兼容字段，新报告恒为 0，不再显示。

## 本地备份

DSH 的工作区与会话都只存在 `<DSH home>` 一处，目录被删就什么都没有了。「备份」页把**恢复会话真正需要的那几样**复制到 DSH home 之外，默认 `%USERPROFILE%\Documents\dsh-harness-backups`。3.12.0 起每完成一轮就增量复制这一条会话日志（默认每会话保留最近 50 轮）；3.22.0 起整树快照默认每 24 小时自动拍一份（1–168 小时可调，「立即备份」随时补拍）：

  内容   路径（相对 `<DSH home>`）   缺省时  
  :---   :---   :---  
  工作区注册表   `storages/workspace.json`   没有可备份的会话时跳过本轮  
  会话日志   `sessions/<工作区>/<会话>/session.v4.jsonl[.zstd]`（跳过符号链接）   —  
  会话投影缓存   `storages/session_projcache/sessions/*.json`   —  
  全局规则   `AGENTS.md`   记一条「跳过」  
  插件设置   `compression-tiers/settings.json`   记一条「跳过」  

每完成一轮，宿主在 `turn/end` 后约 500ms 把该会话日志复制到 `<备份根>/turns/<工作区>/<会话>/<时间>-turn-<轮次>.jsonl[.zstd]`，每会话只保留最近 **50** 轮（1–200 可调）；复制时比较前后大小与 mtime，仍在增长就重试，最后仍变则标 `live: true`。整树快照（自动或「立即备份」）写一个 `backup-YYYYMMDD-HHmmss/` 目录（先写 `.staging-*` 再整目录改名），里面 `manifest.json` 记录来源 home、插件版本、文件数、字节数与每个文件的 `sha256` / `mtime` / `live`；默认保留最近 **7** 份（1–30 可调），轮转只删「名字匹配且 manifest 合法」的目录。自动间距从上次任何快照算起，与手动共用一把锁；不压缩、不上传、不调模型。

覆盖目录必须是 DSH home 之外的绝对路径，写在 home 里会被 400 拒绝并在读取时回落默认值。**不备份** `.credentials.yaml`、`profiles/`、Chrome 或任何浏览器数据、工作区里的代码与文件。恢复步骤、manifest 格式与限制见 [BACKUP.md](BACKUP.md)。

## 导出可导入包

备份页还有一个显式动作「导出可导入包」：把会话写成 **chat.deepseek.com 导出格式 v3** 的 ZIP（`manifest.json` + `chat_session_index.json` + `chat_sessions/<id>.json`），放在备份根下的 `import/`，文件名 `deepseek_data-<时间>.zip`。在插件页启用实验性「DeepSeek 会话导入」后，用「新会话」旁的上传箭头选这个包，就能把对话导进任意工作区继续聊。

- 映射：用户消息 → `REQUEST`，助手正文 → `RESPONSE`，推理 → `THINK`；失败 / 被拦的轮次写 `status: "FAILED"`（导入器把它显示成错误行、不进模型上下文）；工具调用、附件、压缩历史不带。
- 限制照导入器来：一次 ≤ 1000 个会话、ZIP ≤ 512 MiB、单条目 ≤ 256 MiB、标题截到 80 字节；超限直接报数字，不产出半个包。
- **它不是恢复路径**：工作区绑定、cwd、模型选择、工具调用与附件都会丢；无损恢复仍用目录级快照。

## 回收站：两步删除会话

DSH 本身只能归档会话，不能删除。3.3.0 起本插件补上删除，并把它拆成**两步**。删会话是**会话级动作**，入口跟着会话走，不在插件设置面板里：

- **会话「…」菜单**里多一行「删除会话」，排在宿主自己的归档之后：先出确认框（列出将移出的目录数、运行中标记，子会话可以取消勾选），确认后才动。
- **侧栏页脚的「回收站」入口**（带待删数量）：点开是回收站浮层，只列出**已经删进回收站**的会话（恢复 / 立刻删除）与孤儿会话，底部是「清空回收站」与「刷新」。面板导航里没有回收站分页。

1. **放入回收站**：停掉该会话正在跑的工作、驱逐宿主内存里的条目（Windows 上写句柄因此立刻释放）、从工作区成员名单里摘掉它（这一条让侧栏行消失），然后把**整个会话目录** rename 进回收站。这一步**不删任何字节**，随时可以恢复。
2. **真正删除**：发生在**下次启动 DSH** 时（插件激活时扫描回收站），或在回收站浮层里点「清空回收站」/「立刻删除」。删的是会话目录、投影缓存记录、spill 溢出、工作区成员名单与归档 / 置顶标志。

浮层只有两段：**待删除**（恢复 / 立刻删除）与**孤儿会话**（父会话已不在的隐藏子会话与分叉会话，侧栏已经没有入口，只能在这里逐个处理）。3.16.3 起浮层不再列「可删除的会话」——还在 DSH 里的会话不会显示成回收站条目。回收站位置是 `<DSH home>/compression-tiers/session-trash/`。

**不删**附件字节（内容寻址、多个会话共用）与搜索索引（派生数据自行对账）。**没有智能体工具**：模型不能自己删会话，只有你手点才会发生。恢复后要**重启一次 DSH** 才能继续在那个会话里对话。细节、接口与安全闸门见 [SESSION-PURGE.md](SESSION-PURGE.md)。

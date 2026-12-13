# 本机备份

> 3.1.0 起，插件把 DSH 的工作区注册表与会话日志复制到 **`<DSH home>` 之外**。3.12.0 起改为**每轮增量备份**：每完成一轮对话，只把这一条会话的日志复制到 `turns/`（默认保留最近 50 轮）。3.22.0 起整树快照重新**自动**运行（默认每 24 小时一份，可在 1–168 小时之间调），「立即备份」按钮照旧。本文件说明备份了什么、两种副本长什么样、怎样恢复，以及哪些东西**不**在备份里。

## 目录

- [为什么要备份](#为什么要备份)
- [两种副本](#两种副本)
- [存放位置与保留份数](#存放位置与保留份数)
- [运行方式](#运行方式)
- [快照结构](#快照结构)
- [恢复步骤](#恢复步骤)
- [安全与限制](#安全与限制)
- [接口](#接口)

## 为什么要备份

DSH 的工作区清单 `<DSH home>/storages/workspace.json` 和每条会话的 `sessions/<工作区>/<会话>/session.v4.jsonl.zstd` 都只存在 `<DSH home>` 这一处。这个目录被删除、磁盘损坏或被别的程序清空时，DSH 里没有第二份副本，也没有「从回收站恢复全部会话」这种入口。

本机备份要解决的就是这件事：会话每完成一轮就复制一份**放在同一个目录树之外**的增量副本；整树副本按 `backup.auto` 的间隔自动拍一份，「立即备份」按钮随时可手动补拍，并且让人在面板里看得见上次有没有成功、下次什么时候跑。

它**不是**同步盘、不是版本库、不会上传；插件不上传任何数据、不调用模型、不把会话内容发给网络。

## 两种副本

| 副本 | 触发 | 内容 | 保留 |
| :--- | :--- | :--- | :--- |
| 每轮增量（`turns/`） | 每完成一轮（`turn/end`，延迟约 0.5 秒等日志落盘） | **只复制刚完成那一轮的会话日志**：`session.v4.jsonl` 或 `.jsonl.zstd` | 每条会话最近 `turns.keep` 轮，默认 50，可调 1–200 |
| 热力图投影缓存（`heatmap/`） | 每完成一轮，与上面的日志副本一起 | `<home>/storages/session_projcache/sessions/*.json` → `<备份根>/heatmap/sessions/` | 覆盖式最新一份（缓存很小，几十 KB） |
| 完整快照（`backup-*`） | 自动（默认每 24 小时，可调 1–168 小时）或面板「立即备份」 | 下表的本机关键文件 + `manifest.json` | 最近 `keep` 份，默认 7，可调 1–30 |

**每轮增量**只认文件名 `session.v4.jsonl` / `session.v4.jsonl.zstd`，按会话目录找到日志；复制时比较前后大小与 mtime，日志仍在增长就重试（最多三次），最后一次仍变则保留副本并标 `live`。拷贝落在 `<备份根>/turns/<项目目录>/<会话 id>/<时间>-turn-<轮次>.jsonl[.zstd]`，只轮转该会话目录里的副本，不碰别的文件。SQLite 会话存储下没有逐轮文件可复制，逐轮备份跳过（面板按 `backup.storage === 'sqlite'` 给注记）。

**完整快照**的源清单（路径都相对 `<DSH home>`）：

| 内容 | 路径 | 缺失时 |
| :--- | :--- | :--- |
| 工作区注册表 | `storages/workspace.json` | 没有可备份的文件时整轮报告「no workspace or session files to back up」 |
| 会话日志 | `sessions/<工作区>/<会话>/session.v4.jsonl` 或 `session.v4.jsonl.zstd` | — |
| 会话投影缓存 | `storages/session_projcache/sessions/*.json` | — |
| 全局规则 | `AGENTS.md` | 记一条「跳过」（`skipped`） |
| 插件设置 | `compression-tiers/settings.json` | 记一条「跳过」 |

会话日志只认文件名 `session.v4.jsonl` 与 `session.v4.jsonl.zstd`，目录最多递归四层；**符号链接一律跳过**，不跟着链接走出 DSH home。会话日志原样复制（zstd 仍压缩），不解析、不改写。

**不备份**（这些文件要么是凭据，要么可以被重建，要么不属于 DSH）：

- `.credentials.yaml` 与任何令牌、`profiles/`；
- Chrome / Edge 等浏览器的 profile、书签、Cookie、密码；
- 工作区里的代码、模型权重、生成的图片与视频；
- 托管组件（gh / git / ffmpeg / Python / ComfyUI / ComfyUI MCP）的安装目录；
- 会话附件、`web-test/shots/` 截图、控制审计 `control/audit.jsonl`。

## 存放位置与保留份数

- 默认根目录：`%USERPROFILE%\Documents\dsh-harness-backups`。其它平台同样取「用户目录 / Documents / dsh-harness-backups」；「打开备份目录」按钮只在 Windows 可用（`explorer.exe`），其它平台该按钮置灰。
- 可在「备份」页改成任意**绝对路径**，但必须是 DSH home 之外的目录。指向 `<DSH home>` 内部（包括 home 本身）会被拒绝：`POST /compression-tiers/api/backup` 返回 400，`settings.json` 里的值在读取时也会回落成空（= 默认目录）。
- 保留份数 `keep` 默认 **7**，可调 1–30。轮转只删**同时满足**「目录名匹配 `backup-YYYYMMDD-HHmmss`（允许 `-N` 后缀）」与「`manifest.json` 的 `kind` / `format` 合法」的目录；备份根里的其它文件与目录一律不碰。
- 每轮增量按会话保留 `turns.keep` 轮，默认 **50**，可调 1–200；轮转只删该会话目录下匹配 `*-turn-*.jsonl[.zstd]` 的副本。
- 备份根里不会留下 `.staging-*`：一份快照要么完整改名为 `backup-*`，要么在失败时被删掉。

## 运行方式

计划存在 `<DSH home>/compression-tiers/settings.json` 的 `backup` 块：

```json
{
  "backup": {
    "path": "",
    "keep": 7,
    "auto": {
      "enabled": true,
      "intervalHours": 24
    },
    "turns": {
      "enabled": true,
      "keep": 50,
      "lastAt": null,
      "lastReport": null
    },
    "lastRunAt": null,
    "lastReport": null
  }
}
```

- `turns.enabled` 默认 `true`；关闭后不再复制每轮增量，只剩完整快照（自动与手动）。
- `turns.keep` 默认 50，允许 1–200，超出范围按边界值归一化。
- `auto.enabled` 默认 `true`；`auto.intervalHours` 默认 24，允许 1–168，超出范围按边界值归一化。两者都由面板「自动快照」开关与「间隔（小时）」输入框写入。
- 宿主每 5 分钟只问一次时钟（`autoBackupDue()`），激活后 20 秒先问一次；到点就调用与「立即备份」相同的那一轮快照，共用一把锁，所以定时与手动永不重叠。间距从**上一次任何快照**（`lastRunAt`）算起，所以手动补拍也会把下一次自动时间推后。
- 自动那轮失败时，下一次尝试至少在 10 分钟后（`BACKUP_AUTO_RETRY_MS`），不会每 5 分钟刷一遍错误；成功或失败都会写 `lastRunAt`，失败原因进 `lastReport`。
- 宿主监听 `session/event` 的 `turn/end`：每完成一轮，约 500ms 后复制该会话日志，然后把 `lastAt` 与一份有界 `lastReport`（`ok` / `turn` / `file` / `bytes` / `live` / `pruned` / `error`）写回 `settings.json`。
- 旧配置里顶层的 `enabled` / `intervalHours`（3.1.0 的时间计划）读取时直接丢弃，计划只认 `auto` 块。
- 手动完整快照与每轮增量互不阻塞；同一会话的逐轮复制串行（后一轮排队）。
- 完整快照结束（成功或失败）写回 `lastRunAt` 与一份**有界报告**（最多 10 条文件错误、50 条清理记录、300 字符错误摘要，整体 ≤ 8000 字节），面板读的就是它。

## 快照结构

```text
<备份根>/
└── backup-20261129-101500/
    ├── manifest.json
    ├── AGENTS.md
    ├── compression-tiers/settings.json
    ├── sessions/--D-DSH...--/session-9632880b.../session.v4.jsonl.zstd
    └── storages/
        ├── workspace.json
        └── session_projcache/sessions/*.json
```

每轮增量副本长这样（与快照并列，互不覆盖）：

```text
<备份根>/
└── turns/
    └── --D-DSH...--/
        └── session-9632880b.../
            ├── 20261130-015655-120-turn-12.jsonl.zstd
            └── 20261130-015812-044-turn-13.jsonl.zstd
```

与 `turns/` 并列还有 `<备份根>/heatmap/sessions/*.json`：每轮同步一次的投影缓存最新镜像（热力图的数据源）。

README 的「新会话用量热力图」读的就是 `<home>/storages/session_projcache/sessions/*.json`，所以每轮同时把它镜像到 `<备份根>/heatmap/sessions/`；恢复时复制回去即可。完整快照本来就包含这份缓存。

文件名 `<本地时间>-<毫秒>-turn-<轮次>.jsonl[.zstd]`；同一个会话目录只保留最近 `turns.keep` 个。它是**原始会话日志的副本**，不是导出格式，直接替换回 `sessions/<工作区>/<会话>/session.v4.jsonl[.zstd]` 即可带回该轮之后的状态。

`manifest.json` 示例：

```json
{
  "kind": "dsh-harness-backup",
  "format": 1,
  "createdAt": "2026-11-29T02:15:00.000Z",
  "home": "C:\\Users\\Administrator\\.dsh",
  "root": "C:\\Users\\Administrator\\Documents\\dsh-harness-backups",
  "pluginVersion": "3.1.0",
  "counts": { "files": 5, "bytes": 1234, "live": 0, "errors": 0, "skipped": 0 },
  "items": [
    {
      "path": "sessions/--D-DSH...--/session-9632880b.../session.v4.jsonl.zstd",
      "bytes": 1879781,
      "mtime": "2026-11-29T02:14:58.000Z",
      "sha256": "…64 hex chars…",
      "live": false
    }
  ],
  "errors": []
}
```

- `path` 一律用 `/` 分隔，方便在别的平台上读；
- `sha256` 是**快照里那份文件**的哈希，恢复后可以逐个核对；
- `live: true` 表示复制期间源文件还在增长（见下），这份副本可能落后一个事件；
- `errors` 列出复制失败的文件（路径 + 原因）；有错误时 `ok` 为 `false`，但快照仍会写出来，下一次运行会重新尝试。

**运行中的会话**：DSH 正在写的 `session.v4.jsonl.zstd` 会在复制期间追加。`src/backup.js` 每复制一个文件都比较复制前后源文件的大小与 mtime，变了就重试，最多三次；最后一次仍在变则保留副本并标 `live: true`。这不会中断整轮备份，但**要拿一份完全一致的会话，最好在 DSH 关闭后再备份或恢复**。

## 导出可导入包（3.5.0）

备份页的「导出可导入包」把会话写成 **chat.deepseek.com 导出格式 v3**，也就是 DSH 实验性插件「DeepSeek 会话导入」（`@deepseek-ai/dsh-deepseek-chat-import`）唯一接受的格式：

| 成员 | 内容 |
| :--- | :--- |
| `manifest.json` | `{ "export_format_version": 3 }` |
| `chat_session_index.json` | 每个会话一行：`{ id, inserted_at, updated_at }`（RFC3339 UTC） |
| `chat_sessions/<id>.json` | `{ id, title, current_message_id, inserted_at, messages }` |

消息映射：`user/message`（`source.kind === "user"`）→ `USER` + `REQUEST`；同一轮的多个 `assistant/message` 合并成一条 `ASSISTANT`，正文 → `RESPONSE`、推理 → `THINK`；`turn/end` 的 `error` / `blocked`（以及没有正文的 `aborted` / `interrupted`）把该条标成 `FAILED`，其余 `FINISHED`。工具调用、附件、压缩事件不带。

- 产物：`<备份根>/import/deepseek_data-<时间>.zip`，先写 `*.partial` 再改名。
- 限制（照导入器）：≤ 1000 会话、ZIP ≤ 512 MiB、单条目 ≤ 256 MiB、标题按 80 字节截断（不劈开多字节字符）。超限直接抛错，不写任何文件。
- 会话日志是多个独立 zstd 帧拼接的，读取时按帧魔数逐帧解压；读不出的半个尾巴忽略，不影响导出。
- 按需触发（`POST /compression-tiers/api/backup` 的 `export`），**不参与完整快照**；它也不是恢复路径——工作区、cwd、模型选择、工具调用、压缩历史与附件都会丢，无损恢复请用目录级快照。

## 恢复步骤

1. **先关闭 DSH**（包括托盘 / 后台进程）。运行中覆盖 `<DSH home>/sessions` 会丢掉当前会话在本轮追加的内容，DSH 也可能覆盖回去。
2. 打开备份根，进入要恢复的 `backup-YYYYMMDD-HHmmss/`。
3. 把快照里的这些内容复制回 `<DSH home>`，覆盖同名文件：
   - `storages/workspace.json`
   - `sessions/`（整棵目录）
   - `storages/session_projcache/sessions/`（投影缓存；删掉也可以，DSH 会重建，只是首次读取会慢一点；热力图要用它，也可以从 `<备份根>/heatmap/sessions/` 复制回来）
   - `AGENTS.md`（如果用了全局规则）
   - `compression-tiers/settings.json`（如果恢复的是插件设置；这一份包含备份设置本身）
4. 如果只想恢复一条会话，可以只复制它的 `sessions/<工作区>/<会话>/` 目录；会话 id 就是目录名。**按轮恢复**则从 `<备份根>/turns/<工作区>/<会话>/` 挑最新的 `*-turn-<n>.jsonl[.zstd]`，复制成该会话目录下的 `session.v4.jsonl` / `session.v4.jsonl.zstd`（改回原文件名，不要保留时间前缀）。
5. 启动 DSH，确认左侧栏的工作区列表与会话都在。

> 恢复是覆盖式的：快照之后新产生的会话不会被「合并」进来。需要保留两边时，先把当前的 `sessions/` 另存一份再覆盖。

## 安全与限制

- **不备份凭据**：`.credentials.yaml`、`gh` 的登录凭据、浏览器 Cookie / 密码都不在快照里。恢复后需要重新登录 DSH 与 `gh`。
- **快照是明文**：`settings.json`、`AGENTS.md` 与会话日志都会原样落盘。会话语义上有隐私内容，备份根不要放到共享盘或公开同步目录。
- **只覆盖 DSH 自己的数据**：不读、不写工作区里的文件，不读浏览器 profile，也不改 `workspace.json` 之外的注册表。
- **活会话可能落后一个事件**：`live: true` 的快照是尽力而为的一致副本；重要恢复请以 DSH 关闭时的复制为准。
- **失败不会静默**：目录不可写、home 不存在、没有可备份文件，都会写进 `lastReport` / `turns.lastReport` 并由面板状态行显示；轮转失败（Windows 文件占用）只记一条错误，不影响已经完成的副本。
- **不做自动恢复、不做云端**：插件没有「一键还原」按钮，面板只负责备份、轮转与显示状态；恢复由人按上面的步骤完成。

## 接口

`GET /compression-tiers/api/backup`

返回：

```json
{
  "ok": true,
  "backup": {
    "path": "",
    "root": "C:\\Users\\Administrator\\Documents\\dsh-harness-backups",
    "defaultPath": "C:\\Users\\Administrator\\Documents\\dsh-harness-backups",
    "keep": 7,
    "auto": { "enabled": true, "intervalHours": 24 },
    "nextRunAt": "2026-12-14T15:53:25.817Z",
    "turns": { "enabled": true, "keep": 50, "lastAt": "2026-11-30T01:58:12.000Z", "lastReport": { "ok": true, "turn": 13, "bytes": 1234, "live": false, "pruned": 0, "error": "" } },
    "lastRunAt": "2026-11-29T02:15:00.000Z",
    "running": false,
    "storage": "jsonl",
    "lastReport": { "ok": true, "files": 5, "bytes": 1234, "removed": [], "errors": [] },
    "openable": true,
    "limits": { "minKeep": 1, "maxKeep": 30, "minAutoHours": 1, "maxAutoHours": 168, "minTurnKeep": 1, "maxTurnKeep": 200 }
  },
  "snapshots": [
    { "name": "backup-20261129-101500", "createdAt": "…", "files": 5, "bytes": 1234, "live": 0, "errors": 0, "pluginVersion": "3.12.0" }
  ]
}
```

`POST /compression-tiers/api/backup`：

| 请求体 | 行为 |
| :--- | :--- |
| `{ "action": "save", "path": "", "keep": 7, "autoEnabled": true, "autoHours": 24, "turnsEnabled": true, "turnsKeep": 50 }` | 校验并写回 `settings.json`，返回与 GET 相同的负载 |
| `{ "action": "run" }` | 启动一轮后台完整快照，返回 **202**；已经在跑时返回 **409** |
| `{ "action": "export" }` | 按需导出可导入包（见上节） |
| `{ "action": "open" }` | 用 `explorer.exe` 打开有效备份目录；非 Windows 返回 400 |

`path` 为空表示使用默认目录；非空时必须是绝对路径且不在 DSH home 内，否则 **400**。`keep` / `autoHours` / `turnsKeep` 由 `src/backup.js` 归一化，非法值取默认或边界值。`nextRunAt` 在上一次快照存在时给出下一次自动时间，从未跑过或是关闭状态时为 `null`。

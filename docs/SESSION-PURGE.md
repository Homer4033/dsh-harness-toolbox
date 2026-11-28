# 会话回收站（两步删除）

> DSH 只能归档会话，不能删除。本插件的「回收站」分页补上删除，做法是**两步**：先移进回收站（可恢复），真正删除发生在下次启动 DSH 时或手动清空。移植自 MIT 许可的 [dsh-plugin-session-purge](https://github.com/OliYogSothoth/dsh-plugin-session-purge)，按本插件的路由、状态目录与测试重写。

## 目录

- [范围](#范围)
- [入口](#入口)
- [删什么、不删什么](#删什么不删什么)
- [两段式删除](#两段式删除)
- [安全闸门](#安全闸门)
- [孤儿会话](#孤儿会话)
- [接口](#接口)
- [验证与限制](#验证与限制)
- [许可](#许可)

## 范围

- 会话「…」菜单里的一行「放入回收站」（order 500，排在归档之后）：先出确认框（列出要移的目录、`live` 标记、可取消勾选的子会话），确认后才 rename。
- 侧栏页脚的「回收站」入口（带待删数量）：点开是回收站浮层，列出待删除、待恢复与孤儿会话，提供「恢复」「立刻删除」「清空回收站」「刷新」。
- **没有智能体工具**：模型不能自己删会话，只有人在面板里点才会发生。
- 不负责会话内容本身（不读、不改、不摘要），也不删附件字节与搜索索引：附件是内容寻址、多个会话共用；搜索索引是派生数据，自己按 persistence 清单对账。

## 入口

面板「回收站」页，三段列表：

1. **可删除的会话**：顶层会话与可见的分叉会话（隐藏子会话通过父会话的勾选框处理），每行「放入回收站」。行上标出 `live`（本进程里开着 / 正在跑）、隐藏子会话数、分叉会话数。
2. **待删除**：回收站里的会话，每行「恢复」或「立刻删除」。
3. **孤儿会话（父会话已不在）**：父会话已经不在会话根里的隐藏子会话与分叉会话——侧栏已经没有它们的入口，只能在这一段里逐个放入回收站。

点「放入回收站」先取 `plan`：列出将移出的目录数、会连带移出的隐藏子会话数（可取消勾选）、分叉会话数、是否 `live`，确认后才执行。

## 删什么、不删什么

真正删除时，按会话分别清掉：

1. **工作区登记**：每个 Workspace 的 `sessionIds`，以及注册表全局的归档集合与置顶集合——走 WorkspaceRegistry 自己的 API（`detachSession` / `unarchiveSession` / `unpinSession`），**不由插件直接改 `workspace.json`**。
2. **投影缓存**：走 storage domain 自己的表（`session_projcache` / `sessions`）的 `delete`，内存表与磁盘文档一起掉。
3. **会话目录**：`<sessions root>/<项目目录>/<会话 id>/`，压缩日志的全部世代。
4. **spill 溢出目录**：`<OS 临时目录>/dsh-spill-*/session-<会话 id 的 sha256 前 12 位>`，只删名字精确匹配的那一个。

**不删**：附件字节（内容寻址、跨会话共用）与搜索索引（派生数据，自己按 persistence 清单对账）。

## 两段式删除

1. **放入回收站**（点菜单那一刻）：停掉该会话的工作 → 驱逐宿主内存里的条目（释放 Windows 上的写句柄）→ 摘掉工作区成员名单（这一条让侧栏行消失）→ 把**整个会话目录**移进回收站。此阶段**不删任何字节**，也不碰归档 / 置顶 / 投影缓存。
2. **真正删除**（下次启动 DSH，或面板里「清空回收站」/「立刻删除」）：删目录 + 投影缓存 + spill + 工作区成员名单 + 归档 / 置顶集合。

回收站清单的**唯一来源就是目录本身**：会话 id 是目录名，原项目目录是上一层，没有清单文件或旁挂元数据。恢复 = 把目录移回去，`cwd` 从会话自己的日志头里读回来，会话回到原工作区。

**位置**：`<DSH home>/compression-tiers/session-trash/<项目目录>/<会话 id>/`（`<DSH home>` 默认 `~/.dsh`）。

**⚠️ 恢复后的已知限制**：恢复只把**文件**移回去——DSH 的会话运行时与页面状态是启动时建立的，所以**恢复后要重启一次 DSH** 才能正常显示内容并继续对话。重启之前在恢复的会话里发消息不会被保存。

## 安全闸门

- **会话 id 必须是普通路径段**（`^[A-Za-z0-9._-]{1,200}$`）：`../x`、绝对路径、带分隔符的一律拒绝。
- **会话根解析不出来就拒绝**：先取 `sessionPersistence.root`，取不到退回 `<DSH home>/sessions`；两个都没有就拒绝，不猜路径。
- **调用方声明了自己的会话身份**（请求里带 `callerSessionId`）而要删的集合里包含它 → 拒绝。面板是全局侧栏、不带这个字段；这条留给以后按会话挂载的入口。
- 会话在本进程里**活着**不会被拒绝，而是先停工作、驱逐内存条目，再动文件；`plan` 会把每个目标的 `live` 标出来，确认框会提示。
- **隐藏子会话**：`origin: 'subagent'` 的隐藏后代默认一起移入回收站，可在确认框里取消勾选；**可见的分叉会话永远不连带**（它是独立会话）。

## 孤儿会话

判定：① 隐藏子代理（`origin === 'subagent'`）；② 分叉会话（有 `parentSession` 但没有 `origin`）。两者都要求 `parentSession` **不在会话根清单里**——父会话在回收站里或已被真删，都表现为「不在清单里」。这些会话没有侧栏入口，所以单独一段列出，逐个「放入回收站」；语义与普通会话完全一致（先入回收站、下次启动真删、随时可恢复）。

## 接口

`GET /compression-tiers/api/session-purge` 返回：

```json
{
  "sessionsRoot": "…/.dsh/sessions",
  "trashRoot": "…/.dsh/compression-tiers/session-trash",
  "sessions": [{ "id": "…", "title": "…", "cwd": "…", "live": false, "subagentCount": 0, "forkCount": 0 }],
  "pending": [{ "id": "…", "projectDir": "…", "title": "…", "origin": "", "parentSession": "" }],
  "orphans": [{ "id": "…", "kind": "subagent|fork", "title": "…" }],
  "lastPurged": []
}
```

`POST /compression-tiers/api/session-purge`，body `{ action }`：

| action | 额外字段 | 说明 |
|---|---|---|
| `plan` | `sessionId`、`includeSubagents`、`callerSessionId?` | 只出清单，不动文件 |
| `move` | 同上 | 先 survey 再执行：停工作、驱逐、摘名单、移目录 |
| `restore` | `sessionId` | 把回收站里的目录移回原位并重新挂到工作区 |
| `empty` | `sessionIds?` | 立刻真删；带 `sessionIds` 时只删这几条，不带就是清空 |

标题只读：恢复回执与回收站/孤儿行会读投影缓存自己的 `cachedSnapshot(header, ['title', 'sessionListMetadata'])`，只读、只问已知键、从不写；取不到就留空，面板回落显示会话 id。

## 验证与限制

- `test/session-purge.test.js` 12 条：会话 id 校验、plan 的四类拒绝（空 / 非法 / 未知 / 调用方自己 / 无会话根）、子会话与分叉的遍历与计数、目录定位、`move` 摘名单并移目录、live 会话先停工作再驱逐、冷会话补发移除通知、`list` 的回收站标题 / 孤儿 / 可删目录、`restore` 移回并重新挂载 + `api-session/added`、`empty` 删目录 / 投影缓存 / spill / 归档与置顶标志 / 清空项目层、`empty` 只删指定 id、启动清空、无服务上下文不抛错。
- 真实删除只在临时目录验证；测试不碰用户的 `<DSH home>`。
- Windows 上活着的会话持有写句柄，所以第二步必须等下一次启动或显式清空；`quiesce` 会先停工作、驱逐内存条目，让「打开着的会话」也能直接放入回收站。
- 面板视觉未在装好的 DSH 窗口里复验。

## 许可

本功能的宿主逻辑移植自 MIT 许可的 `dsh-plugin-session-purge`（Copyright (c) 2026 dsh-plugin-session-purge contributors），按本插件的路由、状态目录、测试与面板重写；完整许可文本见 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)。

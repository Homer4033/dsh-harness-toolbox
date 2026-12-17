# 升级与回退

> 从旧版本升上来要做什么、设置怎么迁移、怎么彻底卸载。逐版本的功能变更见 [CHANGELOG.md](CHANGELOG.md)，1.0 – 2.10.1 的归档见 [HISTORY.md](HISTORY.md)。

## 目录

- [升级方式](#升级方式)
- [设置迁移](#设置迁移)
- [按版本要做什么](#按版本要做什么)
- [卸载](#卸载)
- [镜像滞后](#镜像滞后)

## 升级方式

在 DSH 的**插件**页把 `dsh-harness-toolbox` 更新到新版本，然后开一个新会话确认面板在。安装与启用都交给 DSH，**不要手改** profile 的 `package.json` / `cordis.patch.yml`。

以本地目录链接方式安装时，宿主包（`@deepseek-ai/dsh-home-paths`、`@deepseek-ai/dsh-tools`）由运行时提供，本包只声明为可选 `peerDependencies`——缺这条声明会导致 Host 半区导入失败、插件不激活。

装好之后以插件页的 `application` 结果和新会话里的面板 / 工具为准，不以日志或下载进度推断。

## 设置迁移

设置只有一份：`<DSH home>/compression-tiers/settings.json`，所有写入是「临时文件 + rename」。手改坏的 JSON 回落到默认值，不让插件崩；旧配置里的未知字段读时归一、不写回。几个明确的迁移：

- `appearance`（含 2.0.0 的 `warm` / `alabaster` 与后来的动效档位）读取时直接丢弃，下次写入不再保留。
- `local.contextWindow` 的旧值 32768 按「未设置」迁到 65536，其它值原样保留。
- 桌面停止热键的旧 `Esc` 读库时自动迁移到默认的 `Ctrl+Shift+E`，自定义键保留。
- 备份的时间计划 3.12.0 删除、3.22.0 以 `backup.auto`（`enabled` / `intervalHours`）回来；3.1.0 的顶层旧字段 `enabled` / `intervalHours` 仍读时丢弃。

## 按版本要做什么

大多数版本升级后**不需要任何操作**。需要留意的只有这些：

| 版本 | 变化 | 升级后要做什么 |
| :--- | :--- | :--- |
| 2.0.0 / 2.2.0 | 设置里多一个 `appearance` 块；2.2.0 不再改写宿主外观偏好 | 无 |
| 2.5.0 | 像素伙伴整块删除；「模型和组件」页新增本地模型一行 | 无。旧 `appearance.mascots` 被忽略，不会自动下载任何模型 |
| 2.6.0 | 新增 ComfyUI 与 ComfyUI MCP 两行（只下载解压，不建 venv、不启动） | 无。点了才下 |
| 2.6.2 – 2.7.6 | 「模型和组件」页从一卡一组件改成一卡两段列表；dock 行次序与几何修正；空白会话加用量看板并改由宿主 `session.blank` 判定 | 无。已下好的文件不动，再点「下载」从原 `.part` 接着下 |
| 2.8.2 | 外观页取消：配色跟随 DSH 深浅，动效档位与光学外观开关删除，输入卡银白流光边取消 | 无。旧 `appearance` 读时丢弃 |
| 2.7.7 | 快照根目录移到 DSH home 之外；变更记录从根目录移到 `docs/CHANGELOG.md` | 无 |
| 3.12.0 | 备份改为每轮增量（默认每会话 50 轮）+ 手动「立即备份」，面板五个常显按钮 | 无 |
| 3.22.0 | 整树快照恢复自动（`backup.auto`，默认 24 小时、1–168 可调），备份页六个常显按钮 | 无。升级后首次激活时若上次快照已超过间隔，会自动补拍一份 |
| 3.23.0 | 记忆增加有界自动召回（`memory.recall` 默认开）、可选后台捕获（`memory.capture` 默认关）、派生页与 BM25 本地检索；AI 不再自动应用原始条目 | 无破坏性迁移。旧 `memory.dream` 报告仍可读；新字段由 store 自动补默认值。已有 `memory/` 保持原样 |
| 3.23.1 | 面板按钮与背景改用 DSH 原生外观（宿主 bg/settings-card/button/menu/elevation token；皮肤只留 accent/label/state/chart） | 无。原生背景与按钮 token 不再由插件覆盖；旧 `appearance` 仍读时丢弃 |
| 3.24.0 | 面板新增 Key 管理分页（Windows DPAPI 加密）；新增 `image_generate` 工具与 `npm run tools:tokens` 估算；精简 web_test / media / app_test 的描述 | 无破坏性迁移。Key 单独存 `<DSH home>/compression-tiers/keys/keys.json`，不进 settings / 备份；需在面板保存 OpenAI 兼容 Key 后才能生图 |
| 3.24.1 | 适配 DSH 0.3.0-rc.3 原生表面：菜单/弹层/胶囊/热区补回 `--dsw-menu-backdrop-filter` 背景模糊，模态遮罩改用 `--dsw-alias-bg-mask-1` + `--dsw-mask-blur`（不再用不透明的 `--dsw-alias-bg-overlay`） | 无。修复 rc.3 上升/下拉菜单可透视与回收站/删除会话弹窗背景一片灰 |
| 3.13.0 | 记忆页去掉「重建索引」「取消剩余」两个按钮 | 无。索引由宿主自动补齐 |
| 3.14.0 | 新增 `media` 工具 | 需要在线视频再装 yt-dlp；语音转写要先启用官方 voice-input bundle |
| 3.16.4 | 本地推理默认窗口改 65536 | **重启本地服务**（`-c` 是进程级参数） |
| 3.18.0 | Qwen4 成为第二个可选本地模型（`local-qwen4`，11436） | 下完 GGUF 后在「本地推理」里启动并注册即可；同时只跑一个服务 |
| 3.18.2 | 本地路由的流式超时按模型分开（9B 600 秒、Qwen4 900 秒） | 无。已注册的路由会在下次确保路由时重写 |
| 3.19.0 | 托管组件新增 uv（`astral-sh/uv` `0.13.14`，装在 `<root>/uv`，同一张组件卡片多一行） | 无。想要就点「下载」；已装的其它组件与设置不动 |

更早的 2.x 细节（dock `order` 从 90 到 1000 又在 2.6.4 反转为 -1000 等）不影响数据，只有界面次序，直接升到当前版即可。

## 卸载

插件页移除即可。托管组件目录（`gh` / `git` / `ffmpeg` / `python` / `comfyui` / `comfy-mcp` / `models`）留在原处，删掉目录即彻底清理；插件设置与回收站目录在 `<DSH home>/compression-tiers/`，一并删掉即回到「从未安装」的状态。会话回收站里的内容在删目录前请先在浮层里恢复或清空。

## 镜像滞后

国内镜像（npmmirror）同步可能滞后：插件页装不到刚发布的版本时，先 `npm view dsh-harness-toolbox version` 确认线上版本，再等镜像同步或换 registry。

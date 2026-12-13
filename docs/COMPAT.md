# 兼容性与限制

> 运行环境、平台边界与各功能已知限制。改动 `package.json` 的 `engines` 或任一模块的平台分支时同步本页。

## 目录

- [运行环境](#运行环境)
- [档位与窗口](#档位与窗口)
- [宿主平面](#宿主平面)
- [网络与下载源](#网络与下载源)
- [媒体工具不碰账号](#媒体工具不碰账号)
- [托管副本会盖过系统版本](#托管副本会盖过系统版本)
- [ComfyUI / MCP 只装代码](#comfyui--mcp-只装代码)
- [推理滑块不是每条会话都有](#推理滑块不是每条会话都有)
- [本地模型要自己下](#本地模型要自己下)
- [界面与截图](#界面与截图)
- [仓库 UI](#仓库-ui)
- [备份不是同步](#备份不是同步)
- [恢复必须关 DSH 再做](#恢复必须关-dsh-再做)

## 运行环境

- Node.js `^24.22.3 || >=26.13.1`（桌面版自带 24.22.3，手装环境与 DSH 自身的 Node 要求一致）。
- DSH 运行时 `>=0.2.2-rc.3 <0.4.0`，写在 `package.json` 的 `engines.dsh`，加载器据此拒绝不兼容版本。0.3.0 这条线（`0.3.0-alpha.1`、`0.3.0-rc.1` 与正式版）都在范围内；DSH 用 `includePrerelease: true` 求值（`@deepseek-ai/dsh-app-boot`），范围里写的是发行线而不是某个预发布串。
- 桌面控制自 3.21.0 冻结：插件不再注册 `computer_use`，面板也没有电脑页；桌面自动化交给官方「电脑控制」插件（macOS + Windows）。解冻只需把 `src/computer.js` 的 `COMPUTER_CONTROL_FROZEN` 改回 false 并重发。

## 档位与窗口

五档按 ≥ 256k tokens 的窗口设计；128k 窗口下各档只剩「保留量」不同，≤ 64k 的窗口会被官方 65,536 的输出余量卡住——用 `compression_tiers` 的 `routeLines` 给该路由写更小的 `headroomTokens`。公式与本地路由的专用余量见 [LEVELS.md](LEVELS.md)。

## 宿主平面

插件只更新预设隔离域里的压缩引擎，不写 `$DSH_HOME/cordis.patch.yml`、不改宿主平面上的 `compaction-basic` 行；如果别的插件也管同一批引擎，两边会互相覆盖，只留一个。

## 网络与下载源

- GitHub 与 npm 相关操作要能访问 `github.com`；代理死掉或 DNS 被污染时用面板「网络体检」定位。
- ffmpeg 需要 `www.gyan.dev`，git / Python / ComfyUI / ComfyUI MCP 需要 `github.com`。
- 本地模型下载先试 `modelscope.cn`，再试 `hf-mirror.com`，最后回落 `huggingface.co`；可设 `DSH_HF_ENDPOINT` 换镜像。国内直连 `huggingface.co` 多数不可达，镜像大文件可能只有约 150 KB/s，见 [MODELS.md](MODELS.md#下载端点)。
- `media` 的在线视频还需要 `bilibili.com` / `youtube.com` 等站点可达；B站高清、YouTube 与语音模型下载受平台与网络限制，失败会带原因。

## 媒体工具不碰账号

`media` 不带 cookies、不读浏览器 profile、不绕过登录 / 付费 / DRM；只处理公开可访问或用户本地提供的媒体，拒绝 `file:` / `data:` / `ftp:`、带凭据的 URL、localhost 与私有网段。缓存只写 `<DSH home>/compression-tiers/media/`，`cleanup` 不删原文件。

## 托管副本会盖过系统版本

装了托管 git / Python 后，本进程内的 `git` / `python` 优先用托管副本；删掉 `<root>/git`、`<root>/python` 并重启即回退。托管副本只插本进程 PATH，不写系统环境变量。

## ComfyUI / MCP 只装代码

两行下载的是仓库归档，装完是两棵源码树，插件不建 venv、不装依赖（torch 等要自己装）、也不启动服务；「已安装」只代表归档解开且标记文件在，删掉目录即清掉。详见 [COMPONENTS.md](COMPONENTS.md)。

## 推理滑块不是每条会话都有

它只在当前模型真的暴露 `reasoning.efforts`（≥2 档）时出现；子智能体会话、没有 `modelDirectories` 服务的宿主、或模型没有推理档位时不渲染任何东西。挂载是 fail-open 的。

## 本地模型要自己下

插件不内置权重、也不校验哈希，只负责下载与文件大小校验：FLUX.2 [klein] 4B 约 15.98 GB，DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic 的 GGUF Q4_K_M 约 5.78 GB，Qwen4-35B-A3B-Uncensored 的 GGUF IQ4_XS 约 30.3 GiB（需 32 GB 内存）。删掉 `<root>/models/<id>` 即彻底清掉。下载中途断网留在原地的 `.part` 下次接着下，卡住 60 秒不动也会自动重连续传。清单与托管推理参数见 [MODELS.md](MODELS.md)。

## 界面与截图

插件自带一套皮肤配对（深色深空黑曜、浅色白昼冷晶），由 DSH 自己的深浅决定用哪半，没有单独的配色选择器；美术层常开，对话区底光已在 3.15.0 取消。README 与详情页里的三张图来自离线渲染舞台（同源静态预览 + 无头 Chrome，直接运行本仓库的 `client.js`），**真实 DSH 窗口里的最终观感仍需刷新页面后确认**；推理滑块没有单独出图，它的挂载、拖动写入、官方行同步与被拒回滚由单元测试覆盖。界面结构见 [INTERFACE.md](INTERFACE.md)，实现规范见 [UI.md](UI.md)。

## 仓库 UI

没有仓库列表，也没有推送按钮。多仓库由智能体在各自会话里调用 `github_push`；输入框上方的胶囊只决定当前会话的目标。

## 备份不是同步

快照只写本机（默认在 `Documents` 下），不压缩、不上传、不调模型；只备注册表、会话日志、投影缓存、全局规则与插件设置，**不备凭据、profile、Chrome 或工作区文件**。运行中的会话复制后若仍在增长会重试并标 `live`。详见 [BACKUP.md](BACKUP.md)。

## 恢复必须关 DSH 再做

先把快照里的 `storages/`、`sessions/`、`AGENTS.md`、`compression-tiers/settings.json` 复制回 `<DSH home>`，再启动 DSH；运行中覆盖会话文件会丢本轮追加。步骤见 [BACKUP.md](BACKUP.md)。

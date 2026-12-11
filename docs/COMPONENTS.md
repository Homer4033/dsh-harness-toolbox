# 七套托管组件

> 「模型和组件」页上半段那张列表里的七套组件：来源、安装规则、下载根迁移与边界。唯一来源是 [`src/components.js`](../src/components.js) 的 `COMPONENTS` 与 [`src/component-rows.js`](../src/component-rows.js) 的 `COMPONENT_ORDER`。

## 目录

- [组件清单](#组件清单)
- [下载与安装规则](#下载与安装规则)
- [源码树只负责下载](#源码树只负责下载)
- [下载根目录与迁移](#下载根目录与迁移)
- [接口](#接口)
- [边界](#边界)

## 组件清单

七套托管组件装在同一个可配置根目录下。前五套是可执行程序：能识别系统 PATH 里的副本，托管副本优先，并插到本进程 PATH 最前（不写系统环境变量）；其中 uv 是单个静态二进制，装好就是一个目录里的 `uv.exe`。后两套是源码树，没有可执行文件，也就没有 PATH 那一段。

| 组件 | 托管源 | 位置 | PATH 目录 |
| :--- | :--- | :--- | :--- |
| GitHub CLI | `cli/cli` release，钉 `2.76.2` | `<root>/gh` | `<root>/gh/bin` |
| git | MinGit，钉 `2.56.1` | `<root>/git` | `<root>/git/cmd` |
| ffmpeg / ffprobe | gyan.dev essentials（浮动 release） | `<root>/ffmpeg` | `<root>/ffmpeg/bin` |
| Python | python-build-standalone，钉 `3.11.18+20261110` | `<root>/python` | `<root>/python`、`<root>/python/Scripts` |
| uv | `astral-sh/uv` release，钉 `0.13.14` | `<root>/uv` | `<root>/uv` |
| ComfyUI | `Comfy-Org/ComfyUI` 仓库归档，钉 tag `v0.46.0` | `<root>/comfyui` | 无 |
| ComfyUI MCP | `Comfy-Org/comfy-mcp` 仓库归档，钉 commit `6c43880` | `<root>/comfy-mcp` | 无 |

列表里每行是名称与钉住版本、状态，行尾三个按钮「下载 / 重新检测 / 打开文件目录」；行内不显示路径，只保留进度、实时下载速度、二进制名称与来源、错误。状态没读到时整行仍在、按钮置灰。**打开文件目录**由宿主执行：面板只发 id，宿主按托管布局解析目录并校验存在，页面传来的路径一律不执行。

## 下载与安装规则

- **下载**：HTTP Range 续传、20 分钟超时、失败自动重试（指数退避）；body 超过 60 秒没有新字节按掉线重试（半开连接不会让进度条永远停在一个数上）。
- **暂存**：解压到 `<root>/.staging/<id>`（不放在组件目录内），先自检——可执行组件跑 `--version` / `-version`，源码树找标记文件 `main.py` / `pyproject.toml`——通过才整棵目录原子替换，失败回滚并保留 `.part`。
- **替换**：经 `src/swap.js` 的 `moveIntoPlace()`（`rename` 重试退避 → 复制兜底），不裸 `renameSync` 到安装目录。
- **归档复用**：已下载完的归档下一次重试直接复用，不再白下第二遍；只有完整下载才落成归档，解压不出二进制或暂存自检失败时先删掉归档再抛错。
- **zip 解压**：先 `tar -xf`，Windows 兜底 `Expand-Archive`，两边 stderr 一起报。
- **uv 是平铺的单个 zip**：解压后 `uv.exe` / `uvx.exe` 就在归档根，`<root>/uv` 是唯一 PATH 目录；静态 Rust 二进制，不需要 Python 运行时（`uv python install` 自己下解释器），`uv --version` 自检通过才算装好。

## 源码树只负责下载

ComfyUI 与 ComfyUI MCP 装完是两棵可以直接查看、自行接管依赖的树：插件不建 venv、不装 torch、不启动 ComfyUI——`<root>/comfyui/main.py`、`<root>/comfy-mcp/pyproject.toml` 就是安装完成的凭据。GitHub 的 `/archive/<ref>.zip` 会在仓库外面多包一层 `ComfyUI-0.46.0/`，这一层会被剥掉，所以安装目录就是仓库根。

## 下载根目录与迁移

`settings.json` 的 `toolsPath`（空 = `<DSH home>/compression-tiers`）由 [`src/tools-path.js`](../src/tools-path.js) 解析，`gh` / `git` / `ffmpeg` / `python` / `comfyui` / `comfy-mcp` / `models` 各自一个子目录，任何模块不得硬编码可见安装目录。

迁移规则：

- 只接受绝对路径，非法 / 相对路径回落默认（写库归一为空串）；
- 迁移前完整预检：目标已有同名组件即拒绝，任一组件正在下载返回 409；
- 七套组件要么全搬要么不动；跨卷 `EXDEV` 复制后删除，**复制中途失败或删源失败必须回滚目标、保留源**；
- 成功才写库，失败保留旧值；迁移后换掉本进程 PATH 里的旧目录。

## 接口

- `GET/POST /compression-tiers/api/components`：读七行状态 / `{id, action:'download'}` / `{id, action:'open'}`。
- `GET/POST /compression-tiers/api/tools`：读目录状态 / `{action:'migrate', path}`。

## 边界

- gh / git / ffmpeg / Python 的托管源只有 Windows，Linux / macOS 只做 PATH 检测并显示「当前系统不可用」；ComfyUI 与 MCP 的仓库归档不分平台，两种系统都能装。
- 装了托管 git / Python 后，本进程内的 `git` / `python` 优先用托管副本；删掉 `<root>/git`、`<root>/python` 并重启即回退。
- ComfyUI / MCP 的「已安装」只代表归档解开且标记文件在，删掉目录即清掉。
- 下载源需要能访问 `github.com`；ffmpeg 需要能访问 `www.gyan.dev`。网络体检与发布流程见 [TOOLS.md](TOOLS.md)。

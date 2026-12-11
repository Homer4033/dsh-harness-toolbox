# 本地模型与托管推理

> 「模型六组件」页下半段：三行可下载的本地模型，以及由插件托管的 `llama-server` 与它在 DSH 模型选择器里注册的两条路由。唯一来源是 [`src/models.js`](../src/models.js) 的 `MODELS` / `MODEL_ENDPOINTS` 与 [`src/local-model.js`](../src/local-model.js) 的 `LOCAL_MODELS`。

## 目录

- [三行本地模型](#三行本地模型)
- [每个模型取什么](#每个模型取什么)
- [下载端点](#下载端点)
- [本地推理面板](#本地推理面板)
- [两个 provider](#两个-provider)
- [启动参数与窗口](#启动参数与窗口)
- [压缩余量与流式超时](#压缩余量与流式超时)
- [自动注册](#自动注册)
- [思考开关](#思考开关)
- [测试对话与实测](#测试对话与实测)

## 三行本地模型

| 模型 | 来源 / 许可 | 体积 | 位置 |
| :--- | :--- | :--- | :--- |
| **FLUX.2 [klein] 4B**（蒸馏 4 步） | [`black-forest-labs/FLUX.2-klein-4B`](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B)，Apache-2.0；[ModelScope 官方镜像](https://modelscope.cn/models/black-forest-labs/FLUX.2-klein-4B)同路径同字节 | 18 个 diffusers 文件，约 **15.98 GB** | `<下载根>/models/flux2-klein-4b` |
| **DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic**（GGUF Q4_K_M） | [`mradermacher/…-GGUF`](https://huggingface.co/mradermacher/DeepSeek-V4-Pro-Qwen3.5-9B-UNCENSORED-heretic-GGUF)，Apache-2.0；ModelScope 无镜像 | 1 个 GGUF，约 **5.78 GB**，适合 8 GB 显存 | `<下载根>/models/deepseek-v4-pro-qwen3.5-9b-heretic-gguf` |
| **Qwen4-35B-A3B-Uncensored**（GGUF IQ4_XS） | [`benthecarman/…-GGUF`](https://huggingface.co/benthecarman/Qwen4-35B-A3B-uncensored-GGUF)，Apache-2.0；ModelScope 无镜像 | 1 个 GGUF，约 **30.3 GiB**（含 20.5B Engram），需 32 GB 内存 | `<下载根>/models/qwen4-35b-a3b-uncensored-gguf` |

三行都装在下载根下单独的 `models/` 目录里，六六套组件（[COMPONENTS.md](COMPONENTS.md)）分开放。下载逐文件走 HTTP Range 续传，失败留下的 `.part` 下次接着下，只有完整文件才改名落盘——所以状态只有「未安装 / 下了一部分 / 已安装」三种。面板那一行显示进度与实时速度；接口是 `GET/POST /compression-tiers/api/models`，同一时间只允许一个下载任务，下载中再点返回 409。

## 每个模型取什么

- **FLUX**：只取 diffusers 最小集（transformer、两段文本编码器、VAE、tokenizer / scheduler / 配置）；仓库里那份重复的单文件 transformer 与三张预览图不取。
- **DeepSeek 9B**：只取 Q4_K_M 那个 GGUF，仓库里的 mmproj、F16 与更大的量化文件不取，所以是纯文本权重。
- **Qwen4**：同样只取一个 IQ4_XS 文件，仓库里的 Q2_K / Q4_K_M / Q5 / Q6 / Q8、mmproj 与 MTP 草稿头都不取；它需要带 Qwen4 支持的 llama.cpp（主线自 `ggml-org/llama.cpp#33626`），8 GB 显存得靠 MoE 专家卸载。

## 下载端点

端点顺序是 **ModelScope → `hf-mirror.com` → `huggingface.co`**：

- `huggingface.co` 在国内多数网络不可达（第一版只认它，用户看到的就是 `fetch failed (gave up after 4 attempts)`）。
- `hf-mirror.com` 连得上，但大文件被转到 `cas-bridge.xethub.hf.co`，实测只有约 150 KB/s（15.98 GB 要一天）。
- ModelScope 上有一份官方 BFL 镜像仓库，18 个文件与上游**同路径同字节**，同一台机器实测大文件约 33–38 MiB/s。
- DeepSeek 与 Qwen4 这两个社区仓库没有 ModelScope 镜像，会落到 `hf-mirror.com`；30.3 GiB 走 150 KB/s 的镜像要按天计，急用可以设 `DSH_HF_ENDPOINT` 指到更快的镜像。

每个文件都按这个顺序尝试，`.part` 在各端点之间共享。所有端点都失败时，面板那一行的错误会写清**每个 host 与原因**，不再只有一句 `fetch failed`。

## 本地推理面板

列表下方是一段「本地推理」（同一张卡片，不是新分页）：状态行（服务状态 · 端点）、提供方行（provider · 模型别名）、注册行（已注册 / 未注册 · 设置条目 · 路由实际回答的模型 id）、错误行与最近 6 行服务日志，以及六个常显按钮：**启动本地服务 / 停止本地服务 / 重新检测 / 测试对话 / 注册到 DSH / 移除注册**，不可用时置灰并在悬停提示里写原因。

这一段按 `LOCAL_MODELS` 渲染两块——DeepSeek 9B 与 Qwen4，每块各有自己的六个按钮；8 GB 显存装不下两台服务，**启动一块会先停掉另一块**。

服务归插件托管：启动后按 spec 在对应端口拉起 `llama-server`，等到 `/v1/models` 报出对应别名才算就绪；停止、卸载插件或关掉面板都会结束它，不留孤儿进程。二进制不随包分发，从 PATH 找 `llama-server`（例如 `winget install llama.cpp`），找不到就在面板里写明，不替你下约 200 MB 的运行时。

## 两个 provider

| provider | 模型 id | 端口 | 窗口 | 主要参数 |
| :--- | :--- | ---: | ---: | :--- |
| `local-llama` | `deepseek-v4-pro-qwen3.5-9b-heretic` | 11435 | 随 `local.contextWindow`（默认 65536，8192–131072） | `-ngl 99`、`--jinja`、`--repeat-penalty 1.1` / `--repeat-last-n 256`、DRY、`--no-context-shift` |
| `local-qwen4` | `qwen4-35b-a3b-uncensored` | 11436 | 固定 32768 | `-c 32768`、`--n-cpu-moe 99`、`-fa on`、`-ctk/-ctv q8_0`、`--repeat-penalty 1.0`、`--no-context-shift` |

DSH 的 provider 路由就是官方 `llm-pi-ai` 条目的配置，所以注册走官方设置服务、只写 `providers['local-llama']` / `providers['local-qwen4']` 两个键（每个本地模型一个 provider）——不装第二个 `llm-pi-ai` 实例（每个实例都声明完整 catalog 目录，第二个必撞 `DUPLICATE_DIRECTORY`），也不改宿主别的行。两个 provider 同时注册，所以模型菜单里两个都能选。写前查 live `llm.listProviders()`、写后回查，失败只报错不回滚成静默。

## 启动参数与窗口

- **9B 的上下文可调**：3.16.0 的 8192 连一次请求都装不下（DSH 的 system prompt + 工具 schema 就有 17,900 tokens，llama-server 直接回 `exceed_context_size_error`）；3.16.1 的默认 32768 又太小——官方压缩器要留 65,536 的输出余量，窗口比它还小就干脆拒绝这条路由。3.16.4 起默认 `-c 65536`，旧配置里的 32768 读到时按「未设置」迁到 65536，其它值原样保留。要改就编辑 `settings.json` 的 `local.contextWindow`，然后**重新启动本地服务**（`-c` 是进程级参数）。
- **Qwen4 固定 32768**：MoE 权重被卸载到内存（`--n-cpu-moe 99`），窗口不再随设置浮动；KV 缓存压成 q8_0 省显存。
- **禁止服务端丢历史**：两台服务都用 `--no-context-shift`，超窗应该报错给 DSH 处理，而不是让模型看到没有 system prompt 的残片。

## 压缩余量与流式超时

本地窗口小于官方 65,536 余量时，官方压缩器会拒绝该路由（`TargetPressureConfigError`，只警告一次），上下文只会一路涨到窗口上限、靠 llama-server 截断历史，模型于是开始复读。插件给引擎写一条本地专用的 `modelPolicies` 余量（见 [LEVELS.md](LEVELS.md#本地路由的余量)），`[context]` 行按同一口径报告。

流式超时按模型分别设置（3.18.2）：9B 600 秒、Qwen4 900 秒。Qwen4 的预填充只有约 46 tok/s，DSH 的 1.8 万 token 系统提示意味着首 token 要等几分钟，默认的 300 秒会在等待中被判超时。超时调大只是让 DSH 等得起，不会让模型更快；要真正缩短等待得裁掉本地模型面前的系统提示。

## 自动注册

具备三个条件时，打开这一页就会自动注册：GGUF 完整、`settings.json` 的 `local.autoRegister` 不为 `false`、距上次尝试超过 60 秒。注册只在从请求上下文（非 compose 阶段）发起时执行，避免 HMR 事务嵌套报错。「移除注册」把 `local.autoRegister` 置为 false，下次启动也不会偷偷写回。

## 思考开关

模型菜单里那行推理等级（也是推理滑块的位置）对本地模型只给 **Off / High** 两档：Off 会把 `enable_thinking: false` 发进 llama.cpp 的 chat template，实测「2+2」从 29 tokens 降到 2 tokens 且不再产出 `reasoning_content`；High 恢复思考。**3.16.11 起默认 Off**：开思考的多轮对话从第 3 轮起会在 thinking 里反复自我规划，预算打满后直接返回空内容。没有另做面板开关，也不需要重启服务。

## 测试对话与实测

**测试对话**走官方 `ctx.llm.stream`，真的从 DSH 的模型面走一遍 pi-ai → llama-server，回一段文本或一条错误，用来确认「选择器里能选、选了能聊」，而不是另开 `/v1/chat/completions` 直连冒充。

8 GB 显卡上的实测：9B 用 `-ngl 99` + 65536 上下文能装下；Qwen4 用 `-c 32768 --n-cpu-moe 99` 也能跑（100 轮角色扮演平均 11.6 s/轮），但预填充只有约 46 tok/s，DSH 的 1.8 万 token 系统提示意味着首 token 要等几分钟。同一时间只能启动一个本地服务。

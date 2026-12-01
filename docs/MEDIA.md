# 视频、音频与字幕

> 本页是 `media` 智能体工具的唯一说明页：支持本地视频、在线视频（B站 / YouTube / 直链）、GIF、字幕与音频；视频识别按帧进行，可单帧、任意时间段、可调帧率。与 [AGENTS.md](../AGENTS.md) 冲突时以契约和 [FACTS.md](FACTS.md) 为准。

## 目录

- [为什么不是「把视频交给模型」](#为什么不是把视频交给模型)
- [前置条件](#前置条件)
- [动作与示例](#动作与示例)
  - [status / install](#status--install)
  - [probe](#probe)
  - [download](#download)
  - [frames](#frames)
  - [subtitles](#subtitles)
  - [audio / transcribe](#audio--transcribe)
  - [cleanup](#cleanup)
- [缓存与文件布局](#缓存与文件布局)
- [边界、隐私与许可](#边界隐私与许可)
- [限制与故障排查](#限制与故障排查)
- [验证状态](#验证状态)

## 为什么不是「把视频交给模型」

社区里同类项目的共识是**先把视频变成模型能读的两种东西：文字时间轴与按需截取的画面**：

- [claudetube](https://pypi.org/project/claudetube/)（MIT）：yt-dlp 下载 + faster-whisper 转写 + 按时间点按需抽帧、缓存结果；
- [videoctx](https://pypi.org/project/videoctx/)（Apache-2.0）：一次建立索引（ffmpeg 关键帧 + PySceneDetect 镜头切分 + faster-whisper），之后按需取帧；
- [amagi-watch](https://pypi.org/project/amagi-watch/) 与 [video-vision-mcp](https://pypi.org/project/video-vision-mcp/)：关键帧 + transcript，支持 `frame_interval` 调帧率。

本插件采用同样的路线，但不引入 Python 运行时：ffmpeg 已经由「模型和组件」页托管，在线解析用单文件 yt-dlp，语音识别复用 DSH 官方的本地 SenseVoice 服务。一帧最多约 1024 个视觉 token，抽 24 帧远小于把整段视频硬塞进上下文；同一段视频第二次提问时帧与字幕直接从缓存读取。

## 前置条件

- **ffmpeg / ffprobe**：探测、抽帧、转码、内嵌字幕与音频抽取都依赖它们。安装入口是面板「模型和组件」页的 ffmpeg 行；`media status` 会显示实际使用的路径与来源。
- **yt-dlp**：在线视频（B站、YouTube、直链）需要它。首次使用前让智能体调用：

  ```text
  media action=install target=yt-dlp
  ```

  托管副本装在 `<toolsPath>/yt-dlp/yt-dlp.exe`（钉 `2026.11.23`，SHA-256 校验、解压后 `--version` 自检、原子替换）；已在本机 PATH 上的 yt-dlp 也可以直接用，托管副本优先。安装是后台任务，用 `media action=status` 看进度。
- **语音识别（可选）**：`transcribe` 复用 DSH 官方 `voice-input` bundle 的本地 SenseVoice 服务。若未启用，`media status` 会写 `speech: unavailable`，`transcribe` 会返回明确的启用提示；视频帧、字幕、音频抽取不受影响。启用后首次转写会由官方服务自行准备约 239 MB 的 int8 模型，`media status` 能看到 provider 的 `phase`。

## 动作与示例

`media` 只有一组参数，常用的是 `source` + `action`；下面每个示例省略的 `action` 已写在标题里。

### status / install

```text
media action=status
media action=install target=yt-dlp
media action=install target=speech
```

`status` 不读网络、不启动下载，只报告 ffmpeg / ffprobe / yt-dlp / 语音 provider / 缓存与正在跑的下载。`install target=yt-dlp` 在后台开始下载，返回后轮询 `status`；`install target=speech` 让官方 provider 开始准备模型（或报告已就绪）。

### probe

```text
media action=probe source="D:\videos\demo.mp4"
media action=probe source="https://www.bilibili.com/video/BV1GJ411x7h7"
```

返回时长、容器、视频流（编码、分辨率、帧率）、音频流（编码、采样率、声道）、内嵌字幕轨道与 GIF 信息；在线源先走 yt-dlp 元数据，直链在没有 yt-dlp 时回退到 ffprobe。URL 的元数据缓存一小时，`refresh: true` 强制重查。

### download

```text
media action=download source="<URL>" height=720 maxMinutes=30
```

`download` **在传输完成前就返回**，不会把一次长下载挂在工具调用里；用 `status` 看进度，下载完成后再调 `frames` / `subtitles` / `audio` / `transcribe`。默认最高 720p、最长 30 分钟、单文件 2 GB；`height=0` 表示不限制高度，`maxMinutes` 最多 120。下载走 yt-dlp（自动把托管 ffmpeg 通过 `--ffmpeg-location` 交给它合并音视频）；没有 yt-dlp 但 URL 本身是直链媒体时，退回 ffmpeg 直接抓流。直播流明确拒绝。

### frames

视频识别的主入口。返回一条按时间戳命名的文字清单 + 若干图片附件（`richToolOutput` 的 `images`），图片就是模型看到的帧。

```text
# 单帧
media action=frames source="D:\videos\demo.mp4" at="3.5"

# 任意时间段 + 可调帧率
media action=frames source="D:\videos\demo.mp4" start="00:01:00" end="00:01:30" fps=2

# 均匀取 N 帧
media action=frames source="D:\videos\demo.mp4" start="2" end="6" count=4

# 场景切换（自动找关键画面）
media action=frames source="D:\videos\demo.mp4" scene=0.35

# GIF 同样可用
media action=frames source="D:\anim.gif" at="0.5, 2"
```

| 参数 | 含义 |
| :--- | :--- |
| `at` | 一个或多个精确时间（秒或 `HH:MM:SS`，逗号分隔）；单帧就是只给一个时间 |
| `start` / `end` | 任意时间段；缺省为全片 |
| `fps` | 帧率，0.1–10，默认 1；与 `count` 二选一 |
| `count` | 在时间段内均匀取 N 帧（1–48） |
| `scene` | 场景切换阈值（0.05–0.95）；没有检测到切点时回退为均匀取帧，并在结果里写明 |
| `maxFrames` | 单次上限，默认 24、最大 48；超出会截断并给出下一次的起点 |
| `width` | 最大宽度，默认 1280、最大 1920；小于该宽度的源不放大 |
| `quality` | JPEG 质量 2–31，默认 2 |
| `format` | `jpg`（默认）或 `png` |

实现细节：每个时间点单独 `-ss <t> -i <file> -frames:v 1`，比先抽一段再切更准；帧文件名自带毫秒时间戳与宽度 / 质量；片尾精确时间会退后半帧并带 `-sseof -1` 兜底，避免「最后一帧取不到」。场景模式用 ffmpeg 的 `select=gt(scene,T),showinfo`，时间从 `pts_time` 读取，帧直接落在缓存目录。

### subtitles

```text
media action=subtitles source="<URL>" mode=list
media action=subtitles source="<URL>" mode=fetch languages="zh-Hans,zh-CN,zh,en"
media action=subtitles source="D:\videos\demo.mkv" mode=extract
media action=subtitles source="D:\subs\a.ass" mode=read
```

- `list`：在线源列出 yt-dlp 看到的字幕语言（区分人工 / 自动），本地源列出内嵌字幕轨；
- `fetch`：只下载字幕、不下载视频（`--skip-download --write-subs --write-auto-subs --convert-subs srt`），默认语言顺序 `zh-Hans,zh-CN,zh,en`，优先选中文；
- `extract`：从本地 / 已下载的视频里用 ffmpeg 导出内嵌字幕轨（`-map 0:s:<序号>`）；
- `read`：直接读 `.srt` / `.vtt` / `.ass` 文件。

返回既包含带时间戳的文本（默认最多 20,000 字符），也包含完整的字幕文件路径。**先查字幕再转写**：字幕更便宜、更准，而且不会把音乐或噪声当成语音。

### audio / transcribe

```text
media action=audio source="D:\videos\demo.mp4" start="1" end="3" format=wav
media action=transcribe source="D:\videos\demo.mp4" language=zh
media action=transcribe source="<URL>" start="00:00:00" end="00:05:00" maxMinutes=10
```

- `audio` 只抽取音频（默认 16 kHz 单声道 WAV），不调用模型；
- `transcribe` 从本地文件或已缓存的在线视频里按块抽 16 kHz 单声道 WAV，逐块调用官方 `speechToText` provider（默认 SenseVoice，`language` 支持 `auto` / `zh` / `en` / `yue` / `ja` / `ko`），把结果写成 `.txt` / `.srt` / `.json` 并返回有界文本；
- 单次调用默认最多 10 分钟（`maxMinutes` 最多 60），超过就要求传 `start` / `end`——一次工具调用不该悄悄跑一小时；
- provider 只返回整段文本，所以 SRT 的时间轴是**块级（coarse）**的，结果里会明确写出来；需要精确字幕时优先用 `subtitles`，或让智能体按时间点再多问几次。

### cleanup

```text
media action=cleanup olderThanDays=30
media action=cleanup all=true
```

只删 `<DSH home>/compression-tiers/media/` 下的缓存条目，不删用户的原文件；正在下载的条目会被保护。默认 `all=true` 也只删一小时前的条目，给刚生成的帧 / 字幕留出读取窗口。

## 缓存与文件布局

```text
<DSH home>/compression-tiers/media/<cache-key>/
  meta.json       probe 摘要、下载信息、字幕轨
  source.<ext>    在线视频的本地副本
  frames/         抽出的帧（文件名带毫秒时间戳、宽度、质量）
  subs/           抓取或提取的字幕
  audio/          抽出的音频
  transcript/     .txt / .srt / .json 转写
```

- 本地文件的 `cache-key` 含路径、大小与 mtime：改了源文件会自动换一份缓存，不需要 watcher。
- URL 的 `cache-key` 是规范化 URL 的 SHA-256；下载完成前不会把 `source.<ext>` 当作已完成文件，因此 `frames` 不会读到半个文件。
- 默认总缓存上限 8 GB；`cleanup` 按最久未用清理，`status` 报告条目数与总字节。

## 边界、隐私与许可

- 只接受 http(s) URL 与本地路径；拒绝 `file:` / `data:` / `ftp:` 等 scheme，拒绝带用户名密码的 URL，拒绝 localhost 与私有网段（避免把工具变成内网探针）。
- **不带 cookies、不读浏览器 profile、不绕过登录墙、DRM、付费墙或平台限制**；需要登录才能看的内容会失败并明确提示，不会偷偷拿账号。
- 在线下载遵循用户显式请求，不因为读过 URL 就自动下载；`download` 是独立动作。
- 许可：yt-dlp 是 Unlicense（release 包内含其第三方许可），ffmpeg 按构建自带许可，SenseVoice / sherpa-onnx 由 DSH 官方 voice-input bundle 负责；本插件不打包这些二进制，只在运行时下载或调用。

## 限制与故障排查

- **B站 1080p / 会员内容**：没有 cookies 时通常只能拿到较低清晰度，这是平台限制，不是工具错误；错误文案会说明。
- **YouTube 需要系统代理在线**：本机对 YouTube 的 DNS 是被污染的（`youtube.com` → `174.132.167.252`，`i.ytimg.com` → `2001::1` / `157.240.7.20`），直连 TCP 一律超时。能通是因为系统代理开着（`HKCU\...\Internet Settings` 的 `ProxyServer` = `127.0.0.1:18081`，GoGoJumpVPN 的 core），而 **yt-dlp 通过 Python 的 `urllib` 自动读取 Windows 注册表里的系统代理**——所以不需要给工具加 `--proxy`，也不需要设置 `HTTPS_PROXY`。代理关掉时表现为探测超时或 yt-dlp 报网络错误，打开后重试即可；提取器本身变化时的报错仍然照常透传。
- **场景检测找不到切点**：ffmpeg 的场景分数是启发式的，静态画面或渐变转场可能没有切点；结果会回退为均匀取帧并写明 `notes`。需要精确时间点时用 `at` 或 `range`。
- **语音输入必须是规范 WAV**：官方 `speechToText` 的 `validateWave()` 只认 44 字节规范头（`fmt ` 在 12 且长度 16、`data` 在 36、不许有别的 chunk、RIFF 与 data 长度自洽）。ffmpeg 默认会在 `data` 前写 `LIST`/`ISFT`，所以 `extractAudio()` 对 wav 必须带 `-fflags +bitexact -flags:a +bitexact -map_metadata -1`，`transcribe()` 再用 `canonicalWav()` 兜底重排 chunk；动这两个函数时先跑 `test/media.test.js` 里那三条用例。
- **语音不可用**：`status` 写 `speech: unavailable` 时，需启用 DSH 官方的 voice-input bundle，而且**它的版本必须与正在运行的 DSH 对齐**。若 profile 里装着一份更旧的 voice-input（例如 peer 写成 `^0.1.7-alpha.1` 的 0.1.7 系列），DSH 启动时会因为 peer 要求不被满足而把四行 `speech-to-text` / `speech-to-text-sensevoice` / `api-speech-to-text` / `ui-voice-input` 直接拒掉（`list_plugins` 里表现成 `enabled:false`、`fiberPhase:null`，而 patch 层其实并没有 disable 它们），`media status` 仍然写 `unavailable`。修法：停掉 DSH，用 `dsh plugin --profile <name> remove @deepseek-ai/dsh-experimental-voice-input-bundle` 去掉 profile 里的旧副本，再启动 DSH，让它使用安装目录里同版本的那份。provider 处于 `unprepared` / `failed` 时 `transcribe` 会触发或报告准备状态，而不是假装成功。
- **下载慢或超时**：托管 yt-dlp 的下载走 `downloadWithResume`，有 `.part` 续传与 60 秒无新字节重试；视频本身的下载超时是 15 分钟，长视频请提高 `maxMinutes` 或改用字幕。
- **缓存占用**：`cleanup` 只清缓存；想彻底移除在线副本，删 `<DSH home>/compression-tiers/media/<cache-key>/source.*` 即可。

## 验证状态

- `test/media.test.js`：时间码 / 抽帧计划 / ffprobe 摘要 / yt-dlp 元数据 / SRT-VTT-ASS 解析 / 缓存统计与清理 / 探测 / 抽帧 / 字幕 / 音频 / 语音 provider 注入 / 下载参数 / 工具接线。
- `test/ytdlp.test.js`：钉住的 URL 与哈希、版本解析、PATH 与托管优先级、四种状态、`.part`、无托管构建。
- 实机：用 ffmpeg 生成的 12 秒测试视频验证了单帧、`range + fps`、`count`、场景回退、内嵌字幕提取与 16 kHz 音频抽取；用 B站公开视频验证了 yt-dlp 探测、720p/360p 下载、下载中 `downloading` 状态与下载后的抽帧。
- YouTube 端到端（系统代理在线时）：`https://www.youtube.com/watch?v=jNQXAC9IVRw` 探测到 `Me at the zoo`（19 s，en/de 字幕含自动轨）→ `frames at=2,10,17` 先返回 `downloading`、重试后出三帧（1280 宽，画面为象舍前的人物）→ `subtitles` 拿到 6 条 en 字幕 → `transcribe language=en` 输出英文整段文本。英文识别质量明显低于中文，**有字幕时优先用 `subtitles`**，转写只作兜底。
- 语音端到端（3.14.1）：把 profile 里的旧 voice-input 换成与 DSH 同版本的那份后，四行 speech 插件 `enabled:true` / `fiberPhase:active`，`media status` 报 `sensevoice-local (ready)`；SenseVoice 的三个模型资产在 `huggingface.co` 直连被阻断时改由 `hf-mirror.com` 取回，逐个核对 `runtime/assets.json` 钉住的字节数与 SHA-256 后放进 `<DSH home>/speech-to-text/sensevoice/models/`，provider 自检即 `ready`（无需再下载）。`media action=transcribe` 对 8.287 秒中文合成语音返回「大家好，这是语音识别测试。 今天天气很好，我们一起去公园散步。」，与朗读文本逐字一致，`.txt` / `.srt` / `.json` 三份产物都落盘（SRT 为 chunk 级时间戳，符合 `coarse` 说明）。

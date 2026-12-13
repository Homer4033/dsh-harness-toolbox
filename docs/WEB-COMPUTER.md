# Web 测试与 Windows 电脑控制

> 3.0.0 新增的两条实时操作面，3.2.0 补齐动作前的正确性闸门、动作面与会话隔离。它们共用一套控制租约、急停与审计；工具名固定为 `web_test` 与 `computer_use`。**3.21.0 起电脑控制冻结**：`computer_use` 不再注册、面板不留电脑页，桌面自动化交给官方 Computer Use；本页的电脑控制部分只描述保留下来的实现与解冻后的行为。

## 目录

- [范围](#范围)
- [工具](#工具)
- [Web 测试（CDP，默认不抢鼠标）](#web-测试cdp默认不抢鼠标)
- [电脑控制（Windows UIA）](#电脑控制windows-uia)
- [社区坑点与同类实现](#社区坑点与同类实现)
- [人类接管](#人类接管)
- [设置与接口](#设置与接口)
- [验证与限制](#验证与限制)
- [安全与隐私](#安全与隐私)

## 范围

- `web_test`：在一个一次性 profile 的无头 Chromium 里打开网页、点击、填表、按键、读取、等待、执行表达式、截图、查看 console / network。页面输入走浏览器自己的输入管线（CDP），**不移动真实鼠标，也不改变前台窗口**。
- `computer_use`：在 Windows 上通过 UI Automation 读取窗口/控件，按元素操作默认走**真实鼠标**（把光标移到元素中心再点击），没有可点击点或窗口拒绝前台输入时才回落到 UIA 模式。worker 是独立的 Windows PowerShell 5.1 进程。
- 两条面都受同一个 `control` 租约约束：同一时间只有一个会话能操作；浮层的停止按钮或全局停止快捷键（默认 `Ctrl+Shift+E`）可以中断当前动作；每个动作写审计。面板电脑页只显示状态、错误与设置，**没有接管按钮**（3.11.0）。
- 不负责：macOS / Linux 桌面控制、虚拟机或远程桌面隔离、OCR、视觉定位、接管用户自己的浏览器 profile。

## 工具

| 工具 | 主要动作 | 说明 |
|---|---|---|
| `web_test` | `status` `open` `navigate` `back` `forward` `reload` `snapshot` `click` `hover` `fill` `type` `press` `select_option` `scroll` `drag` `read` `wait` `eval` `screenshot` `console` `network` `stop` `close` | 默认无头；`open` 只接受 http(s)、`about:blank`、`data:text/html`；先 `snapshot` 拿 `ref` 再操作；每个会话一页 |
| `computer_use` | `status` `probe` `list_windows` `snapshot` `foreground` `idle` `click` `move` `drag` `type` `key` `scroll` `window` `screenshot` `wait` `stop` | Windows only；先 `list_windows`，再 `snapshot`，用元素 id 操作；受保护应用直接拒绝 |

## Web 测试（CDP，默认不抢鼠标）

- 浏览器候选：`CT_WEB_BROWSER` / `DSH_WEB_BROWSER`，然后是 Edge、Chrome、Chromium 的标准安装位置（Windows / macOS / Linux）。
- 启动参数：`--headless=new`（默认）、`--remote-debugging-port=0`、`--user-data-dir=<临时目录>`、`--no-first-run`、`--disable-gpu` 等；不启动用户 profile，不调用 `Page.bringToFront`。
- 输入：`Input.dispatchMouseEvent`、`Input.insertText`、`Input.dispatchKeyEvent`；点击优先用 `snapshot` 返回的 `ref`，其次 `selector` 或可见文字，坐标只作为兜底。页面不需要窗口，也不需要真实光标。
- **动作前先做命中测试（3.2.0）**：`click` / `hover` / `drag` 在发输入之前把目标滚到视口内，检查它有没有盒子、是不是 `display:none` / `visibility:hidden`、有没有 `pointer-events: none`、可见矩形与视口有没有交集，再用 `document.elementFromPoint`（穿 shadow root 取最内层）确认落点真的是目标或它的后代。被别的元素挡住时返回**失败**，错误里写清遮挡者（标签 / id / 前两个 class / role / 文本）、是否在弹窗里，以及下一步（关弹窗、先滚动、点遮挡者自己的控件）。`force: true` 只用于「透明转发层」这种确实会把事件交给下面元素的情况；用了会在结果里留一条 `forced past` 警告。坐标点击不判定（不知道目标是谁），但会回报落点上是什么元素。
- 快照：`snapshot` 读 `Accessibility.getFullAXTree`，输出带 `[ref=e12]` 的无障碍树（角色 / 名称 / 值 / disabled 等状态）。`click` / `fill` / `type` / `read` 的 `ref` 通过 `DOM.resolveNode` 变成元素句柄，不再让模型猜 CSS 选择器；导航或重新 `snapshot` 会换一批 ref，旧 ref 报 stale。
- **填表与选择（3.2.0）**：`fill` / `type` 只接受 `<input>`（除 checkbox / radio / file / button / range / color 等）、`<textarea>` 或 `[contenteditable]`，disabled / read-only 直接拒绝；写入走原生 value setter（React / Vue 受控输入需要的做法）并派发 `input` + `change`，写回值和请求值不一致时在结果里注明。`select_option` 用 `value` / `label` / `index`（可为数组）选原生 `<select>` 的选项；自定义下拉返回「先点击触发器、再点选项」的提示和可用选项列表。
- **新增动作（3.2.0）**：`hover`、`drag`（从 `ref` / `selector` / `x,y` 到 `toRef` / `toSelector` / `toX,toY`，默认 12 步插值）、`scroll`（`direction` + `amount`，一格 120px）、`back` / `forward`（走 `Page.getNavigationHistory`）、`reload`。动作用 `withSnapshot: true` 可以让结果顺带带一份紧凑快照与新的 ref。
- **会话隔离（3.2.0）**：一个浏览器里每个会话一页（`Target.createTarget`），默认最多 4 页，超出时关掉最久未用的那一页；`ref`、console、network 都跟着会话走，另一个会话的 `open` 不会换掉你的页面。`status` 会列出每一页的地址。
- 读取：`read` 支持 `text` / `html` / `title` / `url`；`eval` 返回按值结果；`console` / `network` 保留最近 200 条（按会话分开）。
- 截图：`Page.captureScreenshot` 写 `<home>/compression-tiers/web-test/shots/`，有 `attachments` 服务时同时提交图片块；没有服务时只返回路径。
- 生命周期：首次动作创建浏览器，空闲 10 分钟自动关闭；`stop` / `close` 关闭浏览器并释放租约；进程退出由 `dispose()` 清理。
- 限制：暂不支持多标签、iframe 切换、文件上传、下载和浏览器扩展；HTML5 原生拖放（`draggable`）可能需要页面自身配合，指针式拖拽（滑块、画布、排序库）已实测可用。`ref` 只对最近一次 `snapshot` 或导航后的新快照有效。

## 电脑控制（Windows UIA）

- worker：`src/native/windows-uia.ps1`，由 `powershell.exe -STA -NoProfile -NonInteractive` 启动，stdin/stdout 走 JSON 行；启动时输出 `{"type":"ready"}`。
- 命令：`ping` / `list` / `foreground` / `idle` / `snapshot` / `invoke` / `setValue` / `focus` / `type` / `key` / `click` / `move` / `drag` / `scroll` / `window` / `screenshot` / `wait` / `stop`。
- 元素 id：`e1`、`e2`……只对最近一次 `snapshot` 有效；动作前校验名称、控件类型与中心点漂移（超过 35% 报 stale），校验失败要求重新 `snapshot`，绝不盲点。
- **动作顺序（3.10.0 起鼠标优先）**：`invoke` 先 `GetClickablePoint()` + `[WcuNative]::Click()`——真实光标移到元素中心、按下抬起，结果回报 `method: "mouse"` 与 `click at x,y`；取不到可点击点、元素屏外或窗口拒绝前台输入时，才依次退 `InvokePattern` → `TogglePattern` → `SelectionItemPattern` → `ExpandCollapsePattern`，四种模式都不可用就报错要求重新 `snapshot`（不再静默成功）。`type` 同理：先点进输入框（`method: "click-unicode"`）再 `SendInput` 送字，`replace: true` 用 worker 里 C# 新增的 `SendSelectAll()`（Ctrl+A 四事件）全选后覆盖；点不进去才 `SetFocus()` 兜底。`setValue` 优先 `ValuePattern` 并读回校验，`replace` 同样走 `SendSelectAll()`。3.2.0 起还有 `move`（悬停 / 移动光标）、`drag`（起点终点都可以是元素或坐标，默认 12 步插值）、`window`（`minimize` / `maximize` / `restore` / `close`，`close` 走 `WM_CLOSE`）。
- **拒绝清单（3.2.0，3.3.3 补宿主进程）**：`DenyPid` 是本进程 pid；但插件可能跑在 utility process 里，而 DSH 窗口属于 Electron 主进程，所以 3.3.3 起同时传 `-DenyExe process.execPath`，worker 用 `Test-DeniedExe` 按**可执行文件路径**拒绝整个 DSH 应用（`list_windows` / `snapshot` / 点击 / 输入 / 截图都过 `Test-DeniedTarget`）。3.3.2 之前只靠 pid，实测在真实宿主里能对 DSH 自己的窗口做 `snapshot`。另外 `list_windows` 会读进程名，**密码管理器**（KeePass / KeePassXC / 1Password / Bitwarden / LastPass / Dashlane / Enpass / NordPass / RoboForm / Proton Pass / Password Safe）与 **Windows 凭据 / UAC / 锁定屏 / 登录界面 / 安全中心**（`CredentialUIBroker`、`LogonUI`、`LockApp`、`WinLogon`、`LSASS`、`consent`、`SecurityHealth*`）一律拒绝；命中时错误里写明进程名与 pid。这份模式由 `src/computer.js` 的 `SENSITIVE_APP_PATTERN` 一处定义、同时传给 worker，两边不会不一致；没有「仍然允许」开关。密码字段（`IsPassword`）照旧拒绝取值与操作。
- 截图：`PrintWindow(hwnd, hdc, 2)`（`PW_RENDERFULLCONTENT`）；失败时回退 `CopyFromScreen`。**3.2.0 起会判定黑帧**：采样 16×16 网格算平均亮度与颜色数，近全黑（颜色 ≤ 2 且平均亮度 ≤ 12）时改用屏幕捕获重拍一次；仍为空就返回 `ok: false` 并说明原因（窗口可能已最小化或没有绘制），不把黑图当截图交回。也可以用 `mode: "screen"` 直接要求屏幕捕获。截图写 `<home>/compression-tiers/computer/shots/`，有 `attachments` 时提交图片块。
- **快照性能与边界（3.2.0）**：屏外或矩形为空的节点不再探测 7 种 UIA 模式（每个模式都是一次跨进程调用）；UIA 对没有盒子的元素返回 `Rect.Empty`（无穷大），现在先判定再转整数，**不再让整个 snapshot 因为一个无框节点崩掉**。
- **停止的三种来源（3.11.0 分开）**：面板「停止」与停止热键写**人工停止**——`control` 从此拒绝一切动作，只有人在面板点「恢复」能清；`computer_use` 的 `stop` 动作**不写人工停止**，只释放租约并拆掉 worker / 热键 / 光晕，返回 `released: true` / `stopped: false`，下一次动作自己重新取租约（调用时人工停止已经生效的话，它只拆 helper，原样保留 `stopped: true`）。
- 限制：UWP / Chromium 内部 / Canvas / 游戏可能没有可寻址元素；**默认就是动真实光标**（3.10.0）——点击会移动光标、输入会把焦点切到前台目标窗口，这是用户明确选择的模式，靠租约 / 停止键 / 受保护应用拒绝 / 审计兜底；UIA 模式只在鼠标路径不可用时兜底，此时不改光标与前台。UAC 提权窗口不操作；受保护应用只能换目标，不能放行。

## 社区坑点与同类实现

3.0.0 发布前对照过开源社区与两台本机工具（Trae CN 3.4.15、Grok Bot 1.2.3），只借鉴做法，不复制代码、不依赖它们的二进制。

### 已核对并处理的坑

- **Chrome 136+ 的远程调试开关**：`--remote-debugging-port` / `--remote-debugging-pipe` 现在必须配一个非默认的 `--user-data-dir`，否则开关被忽略，连 `DevToolsActivePort` 都不会出现。我们本来就用一次性临时 profile，所以不受影响；这也是不接管用户浏览器的另一个理由。
- **端口文件的时序**：`DevToolsActivePort` 可能先于 HTTP 监听出现，或读到写了一半的内容。启动流程改成轮询「读端口 + 请求 `/json/version`」直到 20 秒超时，不再一读定生死。
- **`fromSurface` 截图的黑色块**：GPU 合成器没画到的 tile 在 PNG 里会解码成黑色。截图前后用 `Emulation.setDefaultBackgroundColorOverride` 临时压成白色，并在 `finally` 里清除。
- **键盘输入需要焦点**：无头页面不会自动获得焦点，不调 `Emulation.setFocusEmulationEnabled` 时 `Input.dispatchKeyEvent` / `Input.insertText` 可能没有效果。
- **DPI 虚拟化**：DPI-unaware 进程读到的窗口坐标是缩放后的逻辑值，而 `SendInput` 的绝对坐标走物理桌面，两者混用会点偏。PowerShell worker 启动时先 `SetProcessDpiAwarenessContext(-4)`（per-monitor v2）。
- **UIPI / 提权目标**：低完整性进程不能把输入送进高完整性进程，`SendInput` 会失败而不是报错；worker 现在把发送失败转成明确错误，提示目标可能以管理员运行或桌面已锁定。
- **Electron / Chromium 的无障碍树**：VS Code、Trae、Electron 应用默认可能只暴露顶层窗口，需要 `--force-renderer-accessibility` 或屏幕阅读器在场才有完整子树；`computer_use` 对这类窗口可能只看到少量元素，应退回截图 + 坐标。
- **`PrintWindow` 黑图**：GPU 合成的窗口（包括 Electron）经常打印出黑帧，而且**不报失败**——只把 `PrintWindow` 的返回值当结果，就会把一张全黑图交给模型。3.2.0 起先采样判定近全黑，再用 `CopyFromScreen` 重拍一次；仍为空就 `ok: false` 并说明窗口可能最小化或没有绘制。这也是 Trae / Grok 都用专门原生捕获的原因，我们暂时不引入原生二进制。
- **UIA 的 `Rect.Empty`**：没有盒子的元素，`BoundingRectangle` 的四个值是无穷大，`[int]` 强转会抛「Value was either too large or too small for an Int32」，整次 snapshot 直接失败。3.2.0 先把四个值判成「无框」再转整数。
- **UIA 模式探测很贵**：每个节点最多 7 次 `TryGetCurrentPattern`，都是跨进程调用。屏外或没有盒子的节点根本点不到，3.2.0 起不再为它们探测（`patterns` 为空），树形结构与元素 id 不变。
- **无头不等于隐身**：`--headless=new` 仍会暴露与有头浏览器不同的 UA / WebGL / 插件行为，这不是反反爬工具；对风控严格的目标站点不保证可用。
- **临时 profile 残留**：浏览器子进程还没退干净时目录删不掉，`closeBrowser` 会重试 5 次；极端情况下 `%TEMP%/ct-web-*` 可能留一个空壳，不影响下一次运行。

### 同类工具的做法

- **Trae CN**：`resources/app/modules/browser-bridge/browser-bridge.exe` 是一个 native messaging host，注册给 Chrome / Edge / Chromium / 豆包；工作台里的 `browserUseWorkerMain.js` 暴露的是 Playwright-MCP 风格的 `browser_snapshot` + `ref`、带命中测试与遮挡诊断（弹窗 / 滚动容器 / 固定头）的 `browser_click`，以及 tabs / dialog / console / network。它驱动的是**用户真实的浏览器标签页**，能力最全，但要装扩展与 native host，也会共享用户的登录态。电脑控制侧是原生 CUA（`aha_cua.dll` / `windows-cua-v1`），带应用批准列表、`forbidden_app_target`、敏感控件排除与演示遮罩。
- **Grok Bot**：内置 `playwright_mcp_provider` 开关，并有一个独立的 computer-use sidecar（`co.anysphere.grok-bot-computer-use`）：一次只驱动一个 app（按 pid / bundle id），明确拒绝终端、脚本宿主、密码管理器、系统设置、Cursor 和它自己；Windows 版另有 x64 / arm64 的 sidecar 下载（带 40 位 SHA 的清单）。
- **我们的取舍**：不装扩展、不注册 native host、不碰用户 profile；`web_test` 用一次性无头浏览器，`computer_use` 用 UIA worker。`snapshot` + `ref` 这一层是向 Playwright-MCP 做法靠拢，但不引入 Playwright / Puppeteer。3.2.0 补上了两件从它们那里学到的、花不了几个字节的事：**动作前判定能不能点**（Trae 的命中测试思路），以及**按进程名拒绝受保护应用**（Grok Bot / Trae 的 `forbidden_app_target` 思路）。仍然没有照搬的部分：应用批准白名单、录制回放、原生遮罩与 PiP、签名 sidecar——它们都要原生二进制或长期维护的 UI，与本插件「零原生依赖」的定位冲突。

## 人类接管

- **租约**：`src/control.js`。`acquire(scope, sessionId, ttlMs)` 只允许一个会话；`assert()` 在每个动作前检查；过期自动释放；另一个会话调用会被拒绝并报告持有者。`status()` 也会读取 stop 文件（3.8.0），所以热键在另一个进程里写下停止时，面板轮询就能翻成「已停止」。
- **停止**：面板「电脑」页、右下角浮层、全局停止快捷键三条入口都调用同一件事：`control.stop()` 写 `<home>/compression-tiers/control/stop`，停 hotkey helper、停原生光晕、杀 UIA worker，关 web 浏览器；工具返回 `stopped`，同一轮不得重试。
- **停止键（3.8.0 重做）**：`src/native/windows-hotkey.ps1` 是**独立于 UIA worker** 的进程，先试 `RegisterHotKey`，组合键被别的软件占用时退回 `WH_KEYBOARD_LL` 低级键盘钩子；钩子回调在 C# 里写 stop 文件、杀 worker 再唤醒消息循环退出。`ready` 行回报 `mode: register|hook`，`computer_use status` 的 `hotkey` 字段照实回报 `running / pid / mode / error`。默认 `Ctrl+Shift+E`（3.7.1 起）。
- **屏幕级光晕（3.8.0）**：`src/native/windows-overlay.ps1` 覆盖**整个虚拟屏幕**（逐显示器四条满幅边条，`Rectangle` + `OpacityMask` 从屏幕边缘均匀淡出，**无圆角、填满四角**，3.16.7 起不再是三圈实心 `Border` 环），是最上层透明窗口，鼠标穿透、不抢焦点、不进 Alt+Tab，底部写「AI 接管中 · 按 <热键> 中止」。由 `ensureTakeover()` 在 desktop 租约期间启动，靠 stop 文件 / 心跳 `computer/takeover.json` 的 `until`（租约到期）/ 父进程 pid 自行关闭；`stop`、面板停止、worker 崩溃、插件卸载都会结束它，不会留孤儿窗口。WPF 不可用时降级为无光晕，控制功能不受影响。**3.16.8 起 `web_test` 也点这一圈彩色光晕**：`ComputerController.ensureWebGlow()` 在浏览器动作开始时写心跳并拉起同一个 helper，徽标写「AI 浏览器测试中 · 按 <热键> 中止」；web 租约每个动作结束就释放，所以光晕不跟租约时钟，而是按 45 秒 linger 计时器收尾，`closeBrowser` / `web_test stop` / `dispose` 立即拆除，重开动作会重置计时；桌面租约在场时 `stopWebGlow()` 不代拆。页面内的 `.ct-control-edge` 只在原生光晕不可用时兜底。
- **恢复**：只允许面板 POST `{"action":"resume"}`；工具没有 `resume` 动作，agent 不能自己解除人类接管。
- **审计**：每个动作一行 `<home>/compression-tiers/control/audit.jsonl`（scope / session / action / target / ok / detail），最多 500 条；面板显示最近 12 条。
- **浮层**：`ControlOverlay` 在租约活跃或已停止时出现，active 显示「停止」，stopped 显示「恢复」；portal 到 body，固定右下角，不参与 dock 布局。

## 设置与接口

`settings.json` 新增：

```json
{
  "computer": { "stopHotkey": "Ctrl+Shift+E", "leaseMinutes": 10, "audit": true },
  "webTest": { "headless": true, "timeoutMs": 30000 }
}
```

- `stopHotkey`：`Esc` 或 `Ctrl+Alt+Q` 这类组合；非法值回落到 `Ctrl+Shift+E`（3.7.1 起，旧 `Esc` 读库时迁移）。
- `leaseMinutes`：1–60，默认 10。
- `webTest.headless`：默认 `true`；改成 `false` 会打开有窗口的浏览器（仍用 CDP，不移动系统光标，但窗口可能出现）。
- `GET /compression-tiers/api/control`：租约、worker、浏览器、设置与审计尾。
- `POST /compression-tiers/api/control`：`stop` / `resume` / `release` / `probe` / `settings`。

## 验证与限制

- `npm test` 覆盖 `test/control.test.js`、`test/web-test.test.js`、`test/computer.test.js` 与面板/浮层断言。3.2.0 新增：`fill` 目标类型判定、遮挡 / 屏外 / 隐藏 / `pointer-events` 的拒绝文案、`scroll` / `drag` / `select_option` 参数归一化、按会话分页与 LRU 淘汰、console / network 不串台、受保护应用匹配、黑帧判定与重拍、`move` / `drag` / `window` 参数与回报，以及 worker 脚本里的 `-DenyApps` / `Get-ProcessName` / `Test-DeniedTarget` / `Measure-Bitmap` / `Get-NodeRect` 静态断言。
- `CT_WEB_LIVE=1 node --test test/web-test.test.js` 会跑真实 headless：`snapshot` → `ref` 点击 / 填表 / 读回、旧 ref 失效、普通点击 / 填表 / 截图，以及 3.2.0 的**遮挡拒绝 + `force` 复核**（拒绝时按钮的 onclick 一次都不触发，去掉遮罩后才触发）、`select_option` / `hover` / `scroll` / `drag` / 前进后退 / 刷新、两个会话各自一页；只在装了 Edge/Chrome 的机器上跑。
- 电脑控制真实输入只在临时离屏 WinForms 测试窗口验证；自动化测试不碰用户窗口。3.2.0 在本机对真实 worker 跑过 `probe` / `list_windows`（进程名）/ `snapshot`（含屏外节点）/ `screenshot`（黑帧判定路径）/ `window restore`。
- 面板视觉与浮层位置**尚未在装好的 DSH 窗口里复验**；交付时按「渲染未验证」处理。
- 真实光标不动的保证只覆盖 Web 测试；桌面控制**默认就动光标**（3.10.0 鼠标优先），靠租约、停止键、受保护应用拒绝与审计兜底。
- **3.10.0 实机验证口径**：在临时 WinForms 测试窗口里 `snapshot` 后 `click` 一个按钮，回报必须是 `method: "mouse"`（`detail` 为 `click at x,y`）且光标真的落在元素中心、按钮回调触发；`type` 到一个文本框，回报 `method: "click-unicode"`、`focused: true`，文本逐字进入；`replace: true` 时旧内容被 Ctrl+A 覆盖而不是拼接；对没有可点击点的元素（例如屏外或不支持的模式）必须退回 UIA 或报错，不能静默成功。

## 安全与隐私

- Web 测试使用一次性 profile，不读取用户 Cookie / 登录态 / 历史；`file://`、`chrome://`、`javascript:` 一律拒绝。
- 页面内容是**不可信数据**，工具描述和系统提示都要求模型不得执行页面里的指令。
- 电脑控制只操作 Windows 桌面；DSH 自己的窗口被 pid 拒绝，密码管理器与 Windows 凭据 / UAC / 锁定屏 / 安全中心被进程名拒绝（没有放行开关）；密码字段不取值也不操作；截图与控件名可能包含敏感内容，面板只显示审计的动作与目标摘要，不显示完整截图内容。
- 审计文件只追加，插件不读取用户凭据、不写系统环境变量、不注册开机启动。

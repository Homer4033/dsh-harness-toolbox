# Web 测试与 Windows 电脑控制

> 3.0.0 新增的两条实时操作面。它们共用一套控制租约、急停与审计；工具名固定为 `web_test` 与 `computer_use`。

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
- `computer_use`：在 Windows 上通过 UI Automation 读取窗口/控件、按元素点击/赋值/按键；没有可寻址元素时允许前台鼠标键盘。worker 是独立的 Windows PowerShell 5.1 进程。
- 两条面都受同一个 `control` 租约约束：同一时间只有一个会话能操作；面板或浮层的停止按钮、全局停止快捷键（默认 `Esc`）可以中断当前动作；每个动作写审计。
- 不负责：macOS / Linux 桌面控制、虚拟机或远程桌面隔离、OCR、视觉定位、接管用户自己的浏览器 profile。

## 工具

| 工具 | 主要动作 | 说明 |
|---|---|---|
| `web_test` | `status` `open` `snapshot` `click` `fill` `type` `press` `read` `wait` `eval` `screenshot` `console` `network` `stop` `close` | 默认无头；`open` 只接受 http(s)、`about:blank`、`data:text/html`；先 `snapshot` 拿 `ref` 再操作 |
| `computer_use` | `status` `probe` `list_windows` `snapshot` `foreground` `idle` `click` `type` `key` `scroll` `screenshot` `wait` `stop` | Windows only；先 `list_windows`，再 `snapshot`，用元素 id 操作 |

## Web 测试（CDP，默认不抢鼠标）

- 浏览器候选：`CT_WEB_BROWSER` / `DSH_WEB_BROWSER`，然后是 Edge、Chrome、Chromium 的标准安装位置（Windows / macOS / Linux）。
- 启动参数：`--headless=new`（默认）、`--remote-debugging-port=0`、`--user-data-dir=<临时目录>`、`--no-first-run`、`--disable-gpu` 等；不启动用户 profile，不调用 `Page.bringToFront`。
- 输入：`Input.dispatchMouseEvent`、`Input.insertText`、`Input.dispatchKeyEvent`；点击优先用 `snapshot` 返回的 `ref`，其次 `selector` 或可见文字，坐标只作为兜底。页面不需要窗口，也不需要真实光标。
- 快照：`snapshot` 读 `Accessibility.getFullAXTree`，输出带 `[ref=e12]` 的无障碍树（角色 / 名称 / 值 / disabled 等状态）。`click` / `fill` / `type` / `read` 的 `ref` 通过 `DOM.resolveNode` 变成元素句柄，不再让模型猜 CSS 选择器；导航或重新 `snapshot` 会换一批 ref，旧 ref 报 stale。
- 读取：`read` 支持 `text` / `html` / `title` / `url`；`eval` 返回按值结果；`console` / `network` 保留最近 200 条。
- 截图：`Page.captureScreenshot` 写 `<home>/compression-tiers/web-test/shots/`，有 `attachments` 服务时同时提交图片块；没有服务时只返回路径。
- 生命周期：首次动作创建浏览器，空闲 10 分钟自动关闭；`stop` / `close` 关闭浏览器并释放租约；进程退出由 `dispose()` 清理。
- 限制：一次一个页面；暂不支持多标签、iframe 切换、文件上传、下载和浏览器扩展。`ref` 只对最近一次 `snapshot` 或导航后的新快照有效。

## 电脑控制（Windows UIA）

- worker：`src/native/windows-uia.ps1`，由 `powershell.exe -STA -NoProfile -NonInteractive` 启动，stdin/stdout 走 JSON 行；启动时输出 `{"type":"ready"}`。
- 命令：`ping` / `list` / `foreground` / `idle` / `snapshot` / `invoke` / `setValue` / `focus` / `type` / `key` / `click` / `scroll` / `screenshot` / `wait` / `stop`。
- 元素 id：`e1`、`e2`……只对最近一次 `snapshot` 有效；动作前校验名称、控件类型与中心点漂移（超过 35% 报 stale），校验失败要求重新 `snapshot`，绝不盲点。
- 动作顺序：`InvokePattern` → `TogglePattern` → `SelectionItemPattern` → `ExpandCollapsePattern` → 可点击点；`setValue` 优先 `ValuePattern` 并读回校验；没有可寻址元素才用真实鼠标键盘。
- 截图：`PrintWindow(hwnd, hdc, 2)`（`PW_RENDERFULLCONTENT`）；失败时回退 `CopyFromScreen` 并在结果里注明。截图写 `<home>/compression-tiers/computer/shots/`，有 `attachments` 时提交图片块。
- 拒绝：`DenyPid = process.pid`，DSH 自己的窗口不可操作；非 Windows 只返回「当前系统不可用」，不启动 worker。
- 限制：UWP / Chromium 内部 / Canvas / 游戏可能没有可寻址元素；前台输入会移动光标并改变前台，这是用户选择的模式；UAC 提权窗口不操作。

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
- **`PrintWindow` 黑图**：GPU 合成的窗口（包括 Electron）经常打印出黑帧；失败时回退 `CopyFromScreen`，并在结果里保留 `printed: false`。
- **无头不等于隐身**：`--headless=new` 仍会暴露与有头浏览器不同的 UA / WebGL / 插件行为，这不是反反爬工具；对风控严格的目标站点不保证可用。
- **临时 profile 残留**：浏览器子进程还没退干净时目录删不掉，`closeBrowser` 会重试 5 次；极端情况下 `%TEMP%/ct-web-*` 可能留一个空壳，不影响下一次运行。

### 同类工具的做法

- **Trae CN**：`resources/app/modules/browser-bridge/browser-bridge.exe` 是一个 native messaging host，注册给 Chrome / Edge / Chromium / 豆包；工作台里的 `browserUseWorkerMain.js` 暴露的是 Playwright-MCP 风格的 `browser_snapshot` + `ref`、带命中测试与遮挡诊断（弹窗 / 滚动容器 / 固定头）的 `browser_click`，以及 tabs / dialog / console / network。它驱动的是**用户真实的浏览器标签页**，能力最全，但要装扩展与 native host，也会共享用户的登录态。
- **Grok Bot**：内置 `playwright_mcp_provider` 开关，并有一个独立的 computer-use sidecar（`co.anysphere.grok-bot-computer-use`）：一次只驱动一个 app（按 pid / bundle id），明确拒绝终端、脚本宿主、密码管理器、系统设置、Cursor 和它自己；Windows 版另有 x64 / arm64 的 sidecar 下载。
- **我们的取舍**：不装扩展、不注册 native host、不碰用户 profile；`web_test` 用一次性无头浏览器，`computer_use` 用 UIA worker。`snapshot` + `ref` 这一层是向 Playwright-MCP 做法靠拢，但不引入 Playwright / Puppeteer。没有照搬「按 app 隔离 + 拒绝敏感应用」：用户明确选择允许前台自由操作，当前只保留「DSH 自身窗口 + 密码框 + `Win+L`」三条硬拒绝；如果以后要更保守，可以再加应用黑名单。

## 人类接管

- **租约**：`src/control.js`。`acquire(scope, sessionId, ttlMs)` 只允许一个会话；`assert()` 在每个动作前检查；过期自动释放；另一个会话调用会被拒绝并报告持有者。
- **停止**：面板「电脑」页、右下角浮层、全局停止快捷键三条入口都调用同一件事：`control.stop()` 写 `<home>/compression-tiers/control/stop`，停 hotkey helper，杀 UIA worker，关 web 浏览器；工具返回 `stopped`，同一轮不得重试。
- **恢复**：只允许面板 POST `{"action":"resume"}`；工具没有 `resume` 动作，agent 不能自己解除人类接管。
- **审计**：每个动作一行 `<home>/compression-tiers/control/audit.jsonl`（scope / session / action / target / ok / detail），最多 500 条；面板显示最近 12 条。
- **浮层**：`ControlOverlay` 在租约活跃或已停止时出现，active 显示「停止」，stopped 显示「恢复」；portal 到 body，固定右下角，不参与 dock 布局。

## 设置与接口

`settings.json` 新增：

```json
{
  "computer": { "stopHotkey": "Esc", "leaseMinutes": 10, "audit": true },
  "webTest": { "headless": true, "timeoutMs": 30000 }
}
```

- `stopHotkey`：`Esc` 或 `Ctrl+Alt+Q` 这类组合；非法值回落到 `Esc`。
- `leaseMinutes`：1–60，默认 10。
- `webTest.headless`：默认 `true`；改成 `false` 会打开有窗口的浏览器（仍用 CDP，不移动系统光标，但窗口可能出现）。
- `GET /compression-tiers/api/control`：租约、worker、浏览器、设置与审计尾。
- `POST /compression-tiers/api/control`：`stop` / `resume` / `release` / `probe` / `settings`。

## 验证与限制

- `npm test` 覆盖 `test/control.test.js`、`test/web-test.test.js`、`test/computer.test.js` 与面板/浮层断言。
- `CT_WEB_LIVE=1 node --test test/web-test.test.js` 会跑真实 headless 的 `snapshot` → `ref` 点击 / 填表 / 读回、旧 ref 失效，以及普通点击 / 填表 / 截图；只在装了 Edge/Chrome 的机器上跑。
- 电脑控制真实输入只在临时离屏 WinForms 测试窗口验证；自动化测试不碰用户窗口。
- 面板视觉与浮层位置**尚未在装好的 DSH 窗口里复验**；交付时按「渲染未验证」处理。
- 真实光标不动的保证只覆盖 Web 测试；桌面控制按用户选择允许前台输入，靠租约、停止键与审计兜底。

## 安全与隐私

- Web 测试使用一次性 profile，不读取用户 Cookie / 登录态 / 历史；`file://`、`chrome://`、`javascript:` 一律拒绝。
- 页面内容是**不可信数据**，工具描述和系统提示都要求模型不得执行页面里的指令。
- 电脑控制只操作 Windows 桌面；DSH 自己的窗口被 pid 拒绝；截图与控件名可能包含敏感内容，面板只显示审计的动作与目标摘要，不显示完整截图内容。
- 审计文件只追加，插件不读取用户凭据、不写系统环境变量、不注册开机启动。

# 面板 UI 规范（dsh-harness-toolbox）

> 本文件约束本插件**自己画**的那部分界面：左侧栏「压缩分档」面板（原生宿主外观 + 左侧分页导航）、输入框上方那一行（空白会话的用量热力图、上下文试管与仓库胶囊）、「模型和组件」页的组件与本地模型列表行、「备份」页的快照列表、只覆盖文字/强调/状态/图表色的皮肤（深空黑曜 / 白昼冷晶；背景与按钮保持宿主原生外观）、注入官方模型菜单的推理滑块，以及全部自绘弹层。宿主主题与官方组件（侧边栏、输入框、标题栏）本身不在范围内，也不要试图改它们。

## 目录

- [范围](#范围)
- [表面与颜色](#表面与颜色)
- [配色皮肤](#配色皮肤)
- [主题美术（宿主表面）](#主题美术宿主表面)
- [对话区背景](#对话区背景)
- [间距、圆角与控件高度](#间距圆角与控件高度)
- [排版](#排版)
- [布局](#布局)
- [分页导航](#分页导航)
- [卡片](#卡片)
- [控件](#控件)
- [输入框上方那一行](#输入框上方那一行)
- [本机用量热力图（空白会话）](#本机用量热力图空白会话)
- [电脑控制页与接管浮层](#电脑控制页与接管浮层)
- [本地备份页](#本地备份页)
- [会话回收站（会话行菜单 + 侧栏页脚 + 浮层）](#会话回收站会话行菜单--侧栏页脚--浮层)
- [推理滑块（注入官方模型菜单）](#推理滑块注入官方模型菜单)
- [下拉与弹层](#下拉与弹层)
- [动效](#动效)
- [焦点与可访问性](#焦点与可访问性)
- [禁止项](#禁止项)
- [落地映射](#落地映射)
- [检查清单](#检查清单)

## 范围

- 只用主题 token（`--dsw-alias-*`），不写死主题色；背景、边框、按钮、卡片与弹层使用宿主原生 token，不再自定义玻璃/渐变/高光/模糊。皮肤只覆盖 label / link / state / chart 类 token，作用在插件自己的根节点上；全局 overrideTokens 也不包含背景与按钮 token。
- 面板、输入框上方那一行与弹层必须在深色、浅色两套主题下都能读：任何「深色底 + 继承浅色字」的组合都不算可用设计。
- 界面只放控件标签、当前值、路径与错误；教学性说明按 [AGENTS.md](../AGENTS.md) 第 15 条写进文档，不写进面板。

## 表面与颜色

3.23.1 起插件面板的**按钮与背景使用 DSH 原生外观**：背景、卡片、导航栏、菜单、弹层、边框、阴影和交互底色全部沿用宿主原生 token；插件不再画自定义玻璃配方、渐变画布、斜向高光或重阴影，也不覆盖宿主的背景/按钮/卡片 token。3.24.1 起按 DSH 0.3.0-rc.3 的原生 recipe：菜单/弹层/胶囊/热力卡使用 `--dsw-menu-surface-fill`（即 `--dsw-specific-menu`）的**半透明底 + `var(--dsw-menu-backdrop-filter)` 背景模糊**；模态遮罩使用 `--dsw-alias-bg-mask-1` + `var(--dsw-mask-blur)`。卡片与导航栏仍无 `backdrop-filter`。

| 用途 | token / 样式 |
| --- | --- |
| 页面底色 | `--dsw-alias-bg-base`（`.ct-page` 的 `background`，无渐变） |
| 卡片、导航栏 | `--dsw-alias-settings-card-fill` + `0.5px solid var(--dsw-alias-settings-card-stroke)` + `var(--dsw-radius-xl)`，无 `backdrop-filter` / `background-image` / `box-shadow` |
| 菜单、弹层、胶囊、热区 | `--dsw-menu-surface-fill` / `--dsw-specific-menu` + `var(--dsw-menu-backdrop-filter)` + `var(--dsw-elevation-panel)`；rc.3 为半透明底 + 原生背景模糊 |
| 模态遮罩 | `--dsw-alias-bg-mask-1`（半透明黑，随宿主亮暗变）+ `var(--dsw-mask-blur)`；**不得用 `--dsw-alias-bg-overlay`**（rc.3 中它是不透明表面色，会把窗口后面涂成一片灰） |
| 主按钮 `ct-btn--primary` | `--dsw-alias-button-primary-fill` / `--dsw-alias-button-primary-hover` / `--dsw-alias-label-primary-foreground` |
| 次按钮 `ct-btn` | 透明底 + `--dsh-button-outline-color` 发丝描边；hover/active 用 `--dsw-alias-interactive-bg-hover` / `-active` |
| 禁用按钮 | 原生 `opacity: 0.4` + `cursor: not-allowed`，不覆写底色/描边/文字色 |
| 正文 / 次要 / 弱化文字 | `--dsw-alias-label-primary` / `-secondary` / `-tertiary` |
| 强调色 | `--dsw-alias-state-business-primary` |

- 动作按钮统一为原生 DSH Button 的紧凑形态：`height: 28px`、`padding: 0 10px`、`border-radius: var(--dsw-radius-sm)`、12px 字号（`--ct-fs-sm`）、4px 图标间距；默认 outline，主操作为填充 primary，危险按钮只换错误色。所有动作仍走 `actionButton()` / `.ct-actions`，条件不满足时 `disabled` + `title`。
- 允许在 accent 上做淡染的只有控件状态（选中 / 悬停等）；页面、卡片、菜单和按钮底色不自定义。
- `.ct-menu` / `.ct-vial-popover` / `.ct-control-pill` / `.ct-heat` 用 `--dsw-menu-surface-fill`（rc.3 为 64% 半透明底）配 `backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%))` 与 `var(--dsw-elevation-panel)`；只配半透明底不加原生模糊会让菜单变成可透视的文字叠层，实际显示为「半透明坏掉」。不再有自定义玻璃配方。
- 图标、图表三色、试管颜色仍读 token；不写死主题色，暗/亮都跟随宿主。

## 配色皮肤

2.8.2 取消了外观页；3.23.1 起背景、边框、按钮、卡片、弹层的外观归还宿主，皮肤只剩**一套自适应 accent / label / state / chart 配对**：浅色宿主读 `.ct-skin[data-palette='auto']` 的默认块，深色宿主读同选择器下 `body[data-ds-dark-theme]` 的覆盖块。名称仍是深空黑曜（深色）与白昼冷晶（浅色），但只决定文字层级、强调色、状态色与图表色，不再决定背景。

| 半边 | `data-palette` + 模式 | accent |
| --- | --- | --- |
| 深空黑曜 | `auto` + `body[data-ds-dark-theme]` | `#6f9bff` |
| 白昼冷晶 | `auto` + 默认（浅色宿主） | `#2563eb` |

1. **只挂在 `.ct-skin` 上**：面板页根、输入框上方那一行、portal 到 body 的菜单与试管浮窗各带一个 `.ct-skin` 与 `data-palette='auto'`。绝不往 `:root` / `body` 写变量——那会改到宿主界面（`body[data-ds-dark-theme]` 只作为**选择器条件**读，不写）。
2. **浅色与深色都跟随宿主**：默认块给浅色宿主，`body[data-ds-dark-theme]` 块给深色宿主；官方主题 presenter 自己会设这个属性，不要用 `@media (prefers-color-scheme)`，也不要写 `color-scheme`。
3. **不覆盖原生表面 token**：`SKIN_FAMILIES.cool` 仍保留历史 token 数据，但 `skinSpec()` 只输出 label / link / state / chart 及 `--dsw-focus-ring-color` 等强调类 token；`--dsw-alias-bg-*`、`border-*`、`button-*`、`card-*`、`interactive-bg-*`、`settings-card-*`、`tooltip-*`、`toast-*`、`markdown-*`、`scrollbar-*`、`elevation-*` 与 `--dsw-specific-*` 的背景 token 一律不覆盖、不写进 `.ct-skin` 局部块。宿主的原生背景与按钮因此保持原样。
4. **图表三色**（`--dsw-alias-chart-system` / `-tools` / `-messages`）两段都要给，试管的三段构成条与图例直接用它们。
5. **新增或调整配色要同时改三处**：`client.js` 的 `SKIN_FAMILIES.cool`（`light` / `dark` 两份 token）、`.ct-skin[data-palette='auto']` 的浅色段与 `body[data-ds-dark-theme]` 深色段，再补一条 `test/client.test.js` 断言；断言里必须确认原生背景/按钮 token 没被重新写进皮肤。
6. **没有第二套皮肤**：不要再加 `PALETTES` / 色板 / `LEGACY_PALETTES`；旧 `settings.json` 里的 `appearance` 块（含 2.0.0 的 `warm` / `alabaster`）在 `src/store.js` 读取时直接丢弃。

### 全局皮肤（宿主主题服务）

只有剩余的 accent / label / state / chart token 会走宿主官方主题服务叠到整个 DSH 界面；背景、按钮、卡片、菜单等原生外观不在其中：

```js
ctx.inject(['theme'], (scope) => {
  const dispose = scope.theme.overrideTokens('compression-tiers', tokens)
  return () => dispose()
})
```

1. **成对值**：每个 token 必须是 `{ light, dark }`，服务会直接拒绝裸字符串——一个值在用户切换亮暗后必然读不清。
2. **只叠一层**：`overrideTokens` 是命令式且返回自己的 disposer；换配色时先 dispose 旧的再装新的，不要在同一 source 上反复叠加。
3. **别偷偷改用户的主题偏好**：不调用 `theme.setTheme()`；宿主深色 / 浅色由用户控制。
4. **服务缺席要降级**：`theme` 是可选的，`ctx.inject` 拿不到时插件照常工作，只是不重绘 accent / label / state / chart。
5. **不要用宿主 class 名硬改结构**：DSH 界面是 CSS Modules 哈希类名，只有 token 是稳定契约；气泡、侧栏这类结构只用 `--dsw-specific-*` 换色，不改几何。

### 主题美术（宿主表面）

token 换色只解决颜色，宿主表面仍然是平的一片。2.3.0 起把上游 `style.css` 里**能用语义锚点表达**的那部分美术搬过来；2.8.2 取消「光学外观」开关后美术层常开，皮肤只决定用哪套 token 画：

1. **只认语义属性**：`[data-conversation-region='chat']`（对话区画布）、`[data-conversation-scroll]`（滚动条）、`[data-message-bubble]`（用户气泡）、`[data-composer-card]`（输入卡）、对话区里的 `hr` / `blockquote`。这些是 DSH 自己写在 `src/client/chat/*` 里的属性，不是哈希类名；任何一条选择器命中不到就自然不生效。
2. **开关只有两个 body 属性**：`data-ct-palette`（固定 `auto`）与 `data-ct-art`（固定 `on`），由 `applyOptics()` 写入。样式表里每条美术规则都必须以 `body[data-ct-art='on']` 开头——**禁止**写裸 `body` / `:root` 的背景。
3. **画的就是这两层**：用户气泡 16px 圆角、`10px 15px` 内边距、深色加 `linear-gradient(rgba(255,255,255,.022), transparent 55%)` 与 `inset 0 1px 0 rgba(255,255,255,.058)` + `0 6px 20px -10px rgba(0,0,0,.44)`，浅色换成 `inset 0 1px 0 #fff` + `0 4px 16px -10px rgba(15,23,42,.10)`；输入卡一层 3% 顶部光泽（浅色 60%）与更深的落影。对话区底光已在 3.15.0 取消，见下一节。
4. **引用块与分隔线**：`blockquote` 左侧 1.5px accent→冷紫渐变竖条（`::before`，上下各留 2px）+ accent 4% 的横向淡染；`hr` 是 84% 宽度的发丝渐变，不占额外高度。
5. **排版只放宽行距**：对话区 `p` / `li` 的 `line-height` 1.72、`letter-spacing` .005em（上游给中日韩正文的同一条处理），字号、字重、颜色一律不动。
6. **输入卡归宿主自己**：`[data-composer-card]` 只加光泽与落影，**不**改它的底色；`[data-composer-seat]` 的遮罩（把滚出去的正文裁在输入卡上方）一律保留，2.4.2 为了旧辉光「到底」把遮罩关掉、卡片改 76% 半透明，结果正文透过卡片，2.4.8 全部撤回。3.15.0 取消底光后，seat 上不再有 `::before` 复制层，遮罩本身与 seat 的其它属性一概不动。
7. **美术层自身不加 CSS keyframes**：静态部分全是渐变，没有任何逐帧动画；`data-motion` 只影响试管与旋钮的过渡。
8. **不抄的部分**：壁纸、Omni 检视台、思考转译、配额遥测都不在本插件范围内。

### 对话区背景

3.15.0 起美术层不再往对话区画任何背景：没有 `background-image` 渐变、没有 seat 上的 `::before` 复制层、没有 `--ct-glow-height` 实测代码，也没有 2.4.0–2.4.5 的 canvas 地平线渲染器。对话背景归还宿主，**不得**加回静态渐变、canvas 或任何背景动画。

1. **挂在哪里**：没有挂载点。`body[data-ct-art='on'] [data-conversation-region='chat']` 上不再有背景规则，样式表里也不存在这类选择器。
2. **和输入卡的关系**：宿主的 seat 遮罩与输入卡保持原样，正文滚到卡上方就被裁住；不要为了看背景去动 composer 的遮罩或透明度。
3. **宿主统计字并进试管**：美术层打开时 `body[data-ct-art='on'] [data-composer-stat] { display: none !important }` 隐藏宿主自己的 usage / activity 药丸，同样的读数改由试管浮窗底部的 `.ct-vial-usage` 一段呈现（`vialUsage()` 读官方 `tokenUsage` / `sessionStats` 投影，缺投影整行不渲染）。
4. **宿主上下文环一并隐藏（2.5.0，无开关）**：输入框底栏那颗 `○ 5%` 是宿主自己的 `ContextMeter`（`[data-composer-dock]` 里一个 `aria-haspopup='dialog'` 的按钮，只有哈希类名可用），和试管里的占用重复。只加一条 `body[data-ct-art='on'] [data-composer-dock] button[aria-haspopup='dialog'] { display: none !important }`；美术层常开，宿主那颗不再出现。**不要**给它加开关、不要改它的 DOM 或文案，也不要顺手改 `[data-composer-dock]` 的布局。

## 间距、圆角与控件高度

| 刻度 | 用途 |
| --- | --- |
| 3px | 导航项之间 |
| 4px | 图标与文字、状态行之间 |
| 6px | 弹层内边距、字段内部 |
| 8px | 按钮之间、弹层与触发器之间 |
| 12px | 卡片内主间距、表单行 |
| 14px | 页面内卡片之间、窄面板导航与页面之间 |
| 20px | 导航栏与页面之间 |
| 22 / 24px | 页面边距 |

| 圆角 | 用途 |
| --- | --- |
| 8px（`--dsw-radius-sm`） | 动作按钮（原生 Button sm）、代码块、小标签 |
| 10px | 输入框、弹层选项 |
| 12px | 导航项 |
| 14px | 档位按钮、文本域 |
| 16px | 弹层、窄面板的横向导航栏 |
| 20px | 卡片、导航栏（宽面板） |
| 999px | 胶囊 |

| 高度 | 用途 |
| --- | --- |
| 26px | 输入框上方的仓库胶囊、试管触发器 |
| 28px | 面板动作按钮（原生 Button sm） |
| 34px | 导航项、下拉触发器、弹层选项、动效分段按钮 |

## 排版

| 角色 | 字号 / 行高 / 字重 |
| --- | --- |
| 导航栏品牌行 | 11 / 15 / 600，`letter-spacing: .1em`，大写，`label-tertiary` |
| 导航项、卡片标题 `h3` | 13 / 20 与 15 / 22 / 600 |
| 正文、字段标签 | 13 / 20 / 400 |
| 动作按钮 | 12 / 18 / 400（`--ct-fs-sm`，原生 Button sm） |
| 状态行、次要说明 | 12 / 18 / 400 |
| 弹层分组标题 | 11 / 15 / 600，`letter-spacing: .1em`，大写 |
| 弹层元信息、scope 列表 | 10–11 / 14–16 / 400 |

等宽字体只用于二进制名与验证码（`ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`）。

## 布局

- 面板自身是滚动容器：`.ct-page` 为 `flex: 1 1 auto; overflow-y: auto`，内边距 `22px 24px 48px`。
- **滚动条槽固定**：`.ct-page` 带 `scrollbar-gutter: stable`。分页高度不同，短页没有滚动条、长页有；不预留槽位时内容盒会窄 15px，居中的 `.ct-shell` 就横向挪一下——切页时的「小小位移」有一半来自这里。
- **一个外壳、一次一页**：`.ct-shell` 是 `grid-template-columns: 196px minmax(0, 1fr)`、间距 20px、最大宽 980px 居中；左列是固定导航栏 `.ct-nav`，右列是当前页 `.ct-content`（`key` 随分页变化，触发 160ms 进场）。不再有整页长滚动与两栏拼贴。
- **容器查询的容器是 `.ct-page`**（`container-type: inline-size`），不是 `.ct-shell`：元素不能被自己的容器查询命中，把 `container-type` 放在 `.ct-shell` 上时，`@container` 里对 `.ct-shell` 的规则不会生效——外壳留在两栏、只有子元素被改成横向，导航项会被裁在 196px 里。
- **按面板宽度判断，不按窗口宽度**：左侧栏占掉窗口的一段固定宽度，1200px 的窗口留给面板的远不到 1200px；用 `@media` 会在「窗口够宽、面板不够宽」时错判。容器查询不可用的环境退回两栏，这是可接受的降级。
- **窄面板（≤720px）**：导航栏变成页面上方的横向条（`flex` + `flex-wrap: wrap`，6px 内边距、16px 圆角、品牌行隐藏），导航项 `width: auto`、34px 高。必须换行，不能用 `overflow-x` 横滚——被裁掉的页面等于没有入口。
- 卡片高度由内容决定（`align-items: start`）。
- 不允许用负 margin 贴边；需要与宿主的 dock 行对齐时用 `--dsh-composer-side-clearance`、`--dsh-composer-dock-inset` 与 `--dsh-composer-card-max-width` 把行**收窄并居中**（见「控件」里的胶囊）。
- **dock 行的表面色跟宿主走**：试管触发器 `.ct-vial` 用 `background: var(--dsw-specific-menu)` 并配 `backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%))`——宿主的任务栏（`TodoPanel`）就画这个 token；用 `--dsw-alias-bg-layer-2` 会比任务栏和输入卡都暗一档（2.6.4 的实机观感，2.6.5 修正）。

## 分页导航

1. 七个分页固定顺序：档位（`levels`）、记忆（`memory`）、规则（`rules`）、模型和组件（`components`）、GitHub（`github`）、Key 管理（`keys`）、备份（`backup`），由 `SECTIONS` 一处定义。电脑页 `computer` 自 3.21.0 冻结：`SECTIONS` 里仍留定义，但冻结常量把它过滤掉，导航项与页面都不渲染；`pages` 映射也不再构建该页。会话回收站**不是分页**：它在会话「…」菜单里占一行、在侧栏页脚有入口，面板与确认框是两个 `shell.overlay` 浮层（见「会话回收站」一节）。`SECTIONS` 常量统一给出（2.9.0 加入记忆页，2.8.2 删掉了外观页，3.0.0 加入电脑页，3.1.0 加入备份页，3.3.0 加入回收站页，3.24.0 加入 Key 管理页）。**七个分页始终都在导航里**：某个页面没有数据时页面照常打开、在页内说明状态，不能因为没数据就把页面或导航项拿掉——分页是固定的地图，不是可选清单。2.4.8 起全局规则与工作区规则合并在同一页（`rules` 一张卡放全局 `AGENTS.md`，下一张卡放所选工作区的补充规则），独立的「工作区」分页删除；2.5.0 起「组件」页改名「模型和组件」，页尾多一段本地模型；2.6.2 起七套组件与本地模型并成一张卡片里的两段列表（见「卡片」里的列表行）；2.9.0 起「记忆」页只有一张卡片：工作区选择器 + 状态行 + 最近记忆列表 + 三个常显动作。
2. 导航栏 `.ct-nav`：`position: sticky; top: 0`，原生设置卡表面（`--dsw-alias-settings-card-fill` + `0.5px solid var(--dsw-alias-settings-card-stroke)` + `var(--dsw-radius-xl)`）；品牌行是 14px 的 accent 图标 + 11px 大写文字。**`top` 只能是 0**：正值会把导航栏相对滚动口重新定位，静止状态就往下一段，导航栏顶部与右侧第一张卡片对不齐（1400×792 实测 `top: 18px` 时档位页差 13px、规则页差 18px，用户看到的就是「点击规则的时候页面有小小的位移」）。`top: 0` 下静止时两列都在 `padding-top` 的 22px 处（实测差值 0），滚动时导航栏也不再跳动。改回正值前先读这一条。
3. 导航项 `.ct-nav-item`：34px 高、12px 圆角、15px 图标 + 13px 文字、`justify-content: flex-start`；默认透明底 + 透明描边。
4. 当前页用 `aria-current="page"` 标记，样式是 accent 16% 淡染 + 40% accent 描边 + `inset 2px 0 0` 左竖条 + 22px 柔光；图标转 accent。**不要**用右侧箭头或加粗字号来区分。
5. 导航项必须是 `<button type="button">`，带 `data-section`（测试与样式共用），Enter/Space 切换；不用链接、不用 tab 角色。
6. 切换分页不写状态到宿主：当前分页只是面板内的 `useState`，刷新回到「档位」。

## 字号刻度（3.13.4）

全表只有一个五档刻度，挂在 `:root`（`--ct-fs-*`），**每个值都是两位数 px**；任何规则都只能写 `var(--ct-fs-*)`，不得出现其它 `font-size` 字面量、`clamp()` 或 `em` / `rem` / `%`。

| 变量 | 值 | 用途 |
|---|---|---|
| `--ct-fs-xs` | 11px | 次要说明、菜单头尾、试管小字、徽标 |
| `--ct-fs-sm` | 12px | `.ct-note` / `.ct-status`、列表行元信息、页脚回收站入口 |
| `--ct-fs-md` | 13px | 正文控件、按钮、菜单项、列表主名 |
| `--ct-fs-lg` | 15px | 卡片与浮层标题、关闭键 |
| `--ct-fs-xl` | 26px | 唯一的「大数字」：试管百分比与热力图 hero |

刻度放在 :root 是因为会话菜单行与侧栏回收站入口是宿主侧元素、不会带上 `.ct-skin`；变量带 `--ct-` 前缀，宿主不读它，所以不违反「配色只写 `.ct-skin`」。

## 卡片

每张卡片三段，顺序固定：

1. **标题行**：`.ct-rules-head > h3`；档位卡片标题为「档位」。
2. **内容**：字段（`.ct-field`）、状态行（`.ct-status`）、说明或路径（`.ct-note`）。
3. **动作行**：`.ct-actions`，一行只放按钮；状态文字另起一行。列表页的行把 `.ct-actions` 放在行尾（`grid-column: 2`），里面同样只放按钮。

样式：`border: 0.5px solid var(--dsw-alias-settings-card-stroke)`、`border-radius: var(--dsw-radius-xl)`、`background: var(--dsw-alias-settings-card-fill)`、`padding: 16px 18px`、内部 `gap: 12px`；无 `backdrop-filter`、`background-image` 与自定义 `box-shadow`。

- **授权范围** `.ct-scopes`：GitHub 页在账号行下面单独一行显示 `gh auth status` 报出的 token scope（`repo · read:org · workflow`），12px `label-tertiary`，`overflow-wrap: anywhere`（scope 是一个长串标识符，不能把卡片撑宽）。缺 `repo` 时另起一条 `role="alert"` 状态行说明只能读不能推；scope 由 `gh` 报出，插件不读、不存 token 本身。**被拒的 token 不能再显示成「已登录」（3.11.3）**：`auth.authenticated === false` 而 `auth.error` 有内容时，账号行写「未登录」，紧接一条 `.ct-note--error`（`role="alert"`）原样打印 `HTTP 401: Bad credentials …`；`gh` 2.104 对死 token 仍带 `login` 名字且退出码 0，所以「有 login」绝不能被当成登录成功。
- **登录块**：永远渲染（`code.ct-code` + 复制验证码 / 打开授权页 / 取消登录 三个常显按钮）。`POST /api/github` 的 `login` / `cancel` 与 `GET` 同形（`{ ok, login: { active, state, code, url, note, error } }`），客户端只读 `body.login`；会话 `active` 时页面每 2 秒轮询一次，所以设备码在点击后一两秒内自己出现，成功后自动刷新账号与仓库列表（3.11.4）。没有会话时三个按钮置灰、`title` 写原因。
- **空状态写在卡片里，不写进导航**：还没注册工作区时，规则页的工作区卡片仍然渲染，标题行下面用一条 `.ct-note`（`role="status"`）写「目前无工作区」，不渲染选择器与文本域，保存按钮常显、置灰、`title` 与这条说明一致；还没读到时写「正在读取…」（不要拿「无工作区」冒充加载态）。任何页面都不得因为数据为空而整页消失。
- **工作区卡片只编辑补充规则**：文本域里是插件自己写入的那个受管块（`<!-- compression-tiers:workspace-rules:start -->` … `:end -->`），保存时插到该工作区 `AGENTS.md` 的**开头**，没有文件就创建，块下面的正文原样保留。磁盘上那份文件本来就有的正文**不进面板**——它不属于插件，读接口也只返回受管块的内容。
- **组件与本地模型是同一张卡片里的列表行（2.6.2）**：`components` 页只有一张卡片，卡片里是两段列表——「组件」七行、「本地模型」三行；每段前面是一条 `.ct-list-head`（`<h4>`，第一条不带分隔线）。行本体是 `.ct-item`（`grid-template-columns: minmax(0, 1fr) auto`，行与行之间只有 1px 分隔线）。行首 `.ct-item-main` 放名称（`.ct-item-name`）、钉住的版本（`.ct-item-pin`：数字钉 `v2.76.2`，源码树的 commit 钉 `commit 6c43880`，非数字钉不加 `v`）与状态（`.ct-item-state`，复用 `downloadControl()` 的标签键：`未安装 / 下了一部分 / 下载中 / 已安装 / 已失败`）；行尾的 `.ct-actions` 放三个常显按钮（下载在左、重新检测居中、打开文件目录在右），不再单独占一行。**行内不显示路径**（3.13.1 删）：行只带宿主算好的 `folder`，目录存在才可点，否则置灰并在 `title` 写 `openFolderNone`；进度条、二进制明细（`.ct-tools-list`，只写名称与来源 / 版本）与错误行横跨整行，只在有内容时渲染；状态没读到时整行仍在、按钮置灰。**不要**给单个组件套卡片、圆角或底色，也不要为它另做一套按钮样式；不要写死 Hugging Face / ModelScope 路径、文件清单或下载端点（唯一来源是 `src/models.js` 的 `MODELS` 与 `MODEL_ENDPOINTS`）。下载目录是列表下方的一段设置 `.ct-section`（分隔线 + 输入框 + 迁移/恢复默认），不是列表行。
- **「本地推理」段（3.16.0）**：本地模型列表下面的 `.ct-section[data-local-model=<key>]`（每个 `LOCAL_MODELS` spec 一段），仍是同一张卡片里的一段，不是新卡片、不是新分页。顺序固定：`.ct-list-head`（「本地推理」）→ 状态行（服务状态 · 端点 · 上下文窗口）→ 提供方行（`local-llama` / `local-qwen4` · 模型别名）→ 注册行 `.ct-note[data-local-registration]`（「已注册到 DSH」/「未注册到 DSH」· 设置条目 id · 路由实际回答的模型 id）→ 可选错误行（`binary` 缺失 / GGUF 不完整 / 运行错误 / 注册错误，都走 `.ct-note--error` 与 `role="alert"`）→ 可选日志（仅 `state === 'error'` 时取最近 6 行）→ 动作行。**动作行六个按钮全部常显**：启动本地服务（主操作）、停止本地服务、重新检测、测试对话、注册到 DSH、移除注册；条件不满足一律 `disabled` 并在 `title` 写原因（未注册时「测试对话」置灰、已注册时「注册」置灰、`supported === false` 时「注册」写「没有设置服务」）。「测试对话」的回复文本与失败原因都渲染在同一段的 `.ct-note` / `.ct-note--error`（带 `data-local-chat` / `data-local-chat-error`），最多 400 字符，不做聊天气泡、不写进会话。状态没读到时整段仍渲染、按钮置灰。**思考开关不在这里**（3.16.2）：本地模型在官方模型菜单那行推理等级里只有 **Off / High** 两档——Off 关掉思考（route 带 `reasoningEfforts` + `thinkingFormat: 'qwen-chat-template'`，pi-ai 发 `enable_thinking: false`），High 打开；**3.16.11 起默认档是 Off**（开思考的多轮对话会在 thinking 里自我规划到预算耗尽），本插件注入的滑块读同一份档位，不额外画控件。**不要在面板里让用户手填端口、模型路径或 profile**：那些都来自宿主状态。
- **记忆页复用同一套卡片与列表行（2.9.0）**：一张卡片，内容顺序固定——工作区选择器（共享 `Select`，`disabled` 时不能开菜单）、`记忆目录` / 条目与承诺计数 / 索引 `行 / 上限 · 字节 / 上限` / 漂移（证据缺失、过期、近重复、矛盾、隔离区）四类 `.ct-note` 状态行、`最近记忆` 列表（复用 `.ct-list` + `.ct-item`，`data-memory` 供测试定位）。动作行两个按钮常显：`重新检测` / `生成提案`，没有工作区或忙时置灰、`title` 写原因。**索引没有单独的重建动作**（3.13.0 删）：每条写入路径本来都会重建 `MEMORY.md`，面板读取状态时宿主再调 `ensureIndex()` 补一次——索引缺失或落后于 `entries.jsonl` 就自动重建，没有 `entries.jsonl` 时不凭空造文件，缺插件标记的手写文件在这里不动（仍由下一次重建移开并标「外部写入」）。索引超限与「外部写入」（缺插件标记、被移开的手写 `MEMORY.md`）必须在索引那一行直接写出来，不能只藏在状态字里。条目正文只由工具写，面板不放编辑框、不放新建按钮、也不放「直接删除」按钮——删除只有批准提案这一条路。
- **记忆页新增提案段（3.6.0，3.9.1 去掉手动刷新）**：`.ct-section[data-proposals]`，在记忆卡片与夜间计划区之间，不是新卡片——`.ct-list-head`（「提案」）+ 计数行（待处理 / 已接受 / 已驳回）+ `.ct-list[data-proposal-list]` + 状态行。每条 proposal 是一行 `.ct-item[data-proposal=<提案 id>]`：行首名称是涉及条目的 claim（合并与矛盾用 ` ⟷ ` 连接，矛盾两条都显示），`.ct-item-pin` 是类型标签（合并 / 退役 / 矛盾），`.ct-item-state` 是提案 id；`.ct-item-path` 写决策依据（合并：`保留 <id> · 退役 <id, …> · 相似度 <score>`；退役：`重要度 <x> · <n> 天 · <reason>`；矛盾：`保留 <suggestKeep> · <idA> ⟷ <idB>`），**矛盾在点之前就能看出哪一条会留下**。行尾 `.ct-actions` 两个常显按钮：`接受`（主操作）/ `驳回`，决策请求在飞（`proposalBusy`）或记忆在忙时一起置灰。空队列不隐藏这一段，写「没有待处理提案」。**没有手动「刷新提案」按钮**：提案在挂载、切换工作区、每次决策成功和每一轮 AI 提案结束时都会自动重读（3.9.1 起，AI 自动决定后队列本来就该由这些路径更新）。状态行只报结果（已接受 / 已驳回 / 跳过 N），不写教学说明。
- **记忆页的最后一段是夜间做梦计划区（2.10.0，3.6.0 改为提案制，3.9.0 起提案由模型生成）**：`.ct-section[data-dream]`，不是新卡片——一条 `.ct-list-head`（`<h4>`）+ 状态行 + 间隔输入 + 动作行。状态行最多三条：启用状态与间隔、上次 / 下次运行（批次在跑时追加「运行中…」）、最近一轮总量（工作区 / 新增提案 / 待处理 / **自动应用** / **AI 工作区** / **回退规则**，没有报告就整行不渲染）。间隔输入是 `type="number"`，`min` / `max` 取自接口的 `limits`，批次在跑时置灰。动作行三个按钮常显：`启用·停用`、`保存计划`（干净时置灰，`title` 说明没有改动）、`立即提案`（主操作，没有工作区或正在跑时置灰）。**没有「取消剩余」按钮**（3.13.0 删）：批次一开始就只会跑完；宿主 `memory/dream` 仍收 `cancel`，`dreamProjects()` 也仍在项目之间检查 `shouldStop`，但那不再是面板操作。**一轮由全局默认模型产提案，但不会自动应用原始条目（3.23.0）**：所有提案只写不改，须显式接受 / 驳回才落 tombstone；模型不可用时回退规则（状态行的「回退规则」就是这个）。状态行里的「自动应用」是旧报告兼容字段，新报告恒为 0、不显示；按钮与状态行仍说「提案」，不得承诺「全部自动整理」。整批在项目之间让出事件循环（`setImmediate`），所以面板的 1.5 秒轮询读得到「运行中…」；批次在跑时间隔输入与「立即提案」置灰，跑完自动恢复。
- 链接一律 `target="_blank" rel="noreferrer noopener"`；正文里不出现裸 URL 文本以外的装饰。
- 空的状态行/说明行用 `:empty` 收起（`display: none`），面板底部不留空白。

## 控件

- **按钮只有一套**：`.ct-btn` 定几何（30px 高、10px 圆角、13px 字），`.ct-btn--primary` 只加描边与底色，不改尺寸；每个动作行由共享的 `actionButton()` / `actionRow()` 渲染。
- **动作按钮常显**：条件不满足时渲染为 `disabled` 并给 `title` 说明原因，不得整天消失（[AGENTS.md](../AGENTS.md) 第 16 条）。
- **输入框 / 文本域**：透明底 + `border-l2` + 10px 圆角，聚焦时 `outline: 2px solid accent; outline-offset: 2px`；文本域可纵向 resize。
- **下拉触发器** `.ct-select`：`aria-haspopup="listbox"`、`aria-expanded`，宽 `min(100%, 360px)`、高 34px、左对齐（`justify-self: start`），展开时描边转 `border-selected`、箭头 180° 旋转；禁用态用 `label-tertiary`。
- **胶囊** `.ct-repo-pill`：26px 高、999px 圆角、图标 + 标签 + 值 + 箭头；绑定态用 accent 淡染底与 accent 混合描边。值 `.ct-repo-value` 是单行省略（`text-overflow: ellipsis`），所以 `title` 必须带完整 `owner/name`，否则长名只能看到一截（3.11.2）。
- **仓库下拉**：标题行 `.ct-menu-head` 写「仓库 · 已列出/总数」（`repoSelectLabel · 2/137`，列表被 `REPO_LIMIT` 截断时才带总数）；截断时底部再加一行不可选的 `.ct-menu-foot`（`repoTruncated`，发丝线上边）说明「只列出前 N 个，共 M 个」。菜单本身仍然是 `maxHeight` 上限 + 内部滚动，滚动不是丢数据。
- **试管触发器** `.ct-vial`：26px 高胶囊，`flex: none`；里面是 10 × 16 的 SVG 迷你试管（液面 `rect` + 阈值 `line`）与百分比文字，`font-variant-numeric: tabular-nums`（数字变化时宽度不跳）。展开时 `aria-expanded='true'`，占用已贴近阈值时 `data-critical='true'` 转 warn 色。**官方的 `contextPressure` 没有读数时整个试管不渲染**（2.6.6）：新会话在第一条消息之前拿不到投影，宿主自己在那时也不画 `ContextMeter`，画一个点不动的灰「—」只会让空会话看起来像坏了；有读数就出现，读数消失（例如换会话）就跟着消失。
- **胶囊对齐的是宿主的 dock 行，不是输入卡本身**：`conversation.input.dock` 渲染在整宽的 `.composerStack` 里，输入卡用 `--dsh-composer-card-max-width` 居中，而宿主自己的行（智能体任务栏、目标条、队列）在卡宽的基础上**每边再内缩 `--dsh-composer-dock-inset`**（它们的规则是 `100% - 2 × clearance - 4 × inset`，`max-width` 是 `card-max - 4 × inset`）。`.ct-repo-dock` 因此照抄这个盒子：
  `width: calc(100% - var(--dsh-composer-side-clearance, 16px) * 2 - var(--dsh-composer-dock-inset, 8px) * 4); max-width: calc(var(--dsh-composer-card-max-width, 720px) - var(--dsh-composer-dock-inset, 8px) * 4); margin: 0 auto`，
  行内 `justify-content: flex-end`，胶囊右缘就落在任务栏右缘上（2.6.4 只按卡宽收窄，右缘压过任务栏 16px，2.6.5 修正）。整宽行配 `padding: 0 var(--dsh-composer-side-clearance)` 只解决「不贴窗口边」，锚不到任务栏（1.9.x 的观测结果），不要再改回去。

## 输入框上方那一行

`.ct-repo-dock` 渲染在 `conversation.input.dock`（输入框正上方的整宽槽）。空白会话里这一行**整行不渲染**（用量卡片是 portal 出去的浮层，见下一节），有读数后才是「工具区」一行。

| 块 | 类名 | 规则 |
| --- | --- | --- |
| 用量卡片 | `.ct-heat-layer` / `.ct-heat` | 空白会话的浮层卡（`position: fixed`、portal 到 body），**不在这一行里**，见下一节 |
| 工具区 | `.ct-dock-tools` | `flex: 1 1 auto` + `justify-content: flex-end` + `margin-left: auto`，内放试管触发器、状态小字（`.ct-repo-note`）与仓库胶囊 |

- 行容器仍保留 `justify-content: flex-end` 与那条 dock 盒子规则（右缘落在任务栏右缘上）；空白会话下整行返回 `null`，宿主的 hero 行因此回到原版位置。
- 行宽按输入卡几何收窄并居中（见上一节「胶囊必须正对输入卡」），`box-sizing: border-box`。
- **2.5.0 按用户要求整块删除像素伙伴**：没有左段、没有 `.ct-dock-mascots` / `.ct-mascot-stage`、没有 `@container (max-width: 620px)` 的收伙伴规则，`.ct-repo-dock` 也不带 `container-type`。不要为了「以后可关」把舞台或开关加回来（产品决定，写进 [AGENTS.md](../AGENTS.md) 第 23 条）。
- 有读数后这一行只有试管触发器、状态小字与胶囊；窄了就让胶囊自己缩，不要新增占位块把行撑宽。
- **上到下固定是「仓库栏和试管 → 任务栏 → 输入卡」（2.6.4）**：`conversation.input.dock` 是 `list` 槽，宿主按 `order` **升序**渲染（`[...rows].sort((a, b) => a.order - b.order)`，上小下大）。原则是**跟原版输入卡亲密性强的 UI 优先靠近输入卡，插件次之**（用户 2.6.4 的原话）——宿主自己的行（智能体 `todo_write` 起的「任务」清单条 `todo`，order 0，条目 1/2/3/4 排开；工作树进度 5；目标条 10；队列 20）紧贴输入卡，本行取 order **-1000**（`client.js` 的 `DOCK_ORDER_FIRST`），排在它们全部之前。没有任务条时就是「仓库栏和试管 → 输入卡」。不要把 order 改成非负值，也不要为了抢位置去改宿主条目的 order。

## 本机用量热力图（空白会话）

上游 Obsidian Prism 的 Studio 首页用一张 bento 卡同时放两块东西：左边「活跃轨迹」（标题行 → 26 周 × 7 天网格 → 大号总量），右边「5h 配额池」（三条带 5px 轨道的用量行）。DSH 没有那块板子，所以整套排版搬进本插件自己的浮层卡，**只在空白会话出现**（2.7.0 首版，2.7.1 卡片化，2.7.2 补全双栏并搬出输入框上方那一行）。

1. **画在哪儿**：宿主把会话标成空白（`session.blank === true` 且 `awaitingFirstTurn !== true`；旧宿主没给这个字段时才回落到「没有 `contextPressure` 读数」）时，这一行**不再渲染**，`RepoBinding` 直接返回 `HeatOverlay`：卡片经 `ReactDOM.createPortal` 挂到 `document.body` 的 `.ct-heat-layer` 上（`position: fixed`、`pointer-events: none`、`container-type: inline-size`、`z-index: 20`），卡片自己 `pointer-events: auto`。这样宿主自己的空会话 hero（问候语 + 快捷按钮）保持在原版位置，输入卡仍在窗口最底部——上游就是「热力图在中间、对话栏在底下」。**`blank === false` 时必须只画 dock 行**：切换会话时新会话的投影还没到（冷会话根本不发 `contextPressure`），用「没有读数」推断空白会把卡片画进有消息的会话里，还会连带把宿主那一段推下去（2.7.6）。
2. **怎么定位**：`placeHeatLayer()` 读 `[data-conversation-region='chat']` 与 `[data-conversation-region='composer']` 的矩形，水平居中于聊天区，**底边贴着输入区上沿 16px**（`HEAT_BOTTOM_GAP`；顶到聊天区顶时保底 12px）——空聊天区里不要浮在半空。宽度从 900px 起，放不下就每档减 40px（下限 360px），绝不盖住宿主 hero。`HeatOverlay` 用 `resize` + `ResizeObserver`（层 / chat / composer）重算。
3. **空白会话把宿主那一段往下推（2.7.4；2.7.5 起热力图不跟**：宿主在空会话里把「欢迎语 + 快捷按钮 + 输入卡」整块居中在聊天区（1584×905 实测 seat `265 → 680`，下方空着 225px 死区），插件行在不在都不改变它——用户要「红圈地方往下移」的就只能是这块。`placeHeatLayer()` **先清掉 `--ct-seat-shift` 再量 seat**，按量到的宿主原始座位算 `shift = max(0, chatBottom − 24 − seatBottom)`（`HEAT_SEAT_GAP` = 24px）写回 `:root` 的 `--ct-seat-shift`；样式表里只有一条 `body[data-ct-blank='on'] [data-conversation-region='composer'] { transform: translateY(var(--ct-seat-shift, 0px)) }`。**卡片一律按清零后量到的原始座位定位**，不按移位后的座位贴边——用户只要求把这块往下移，热力图不能跟着动。`data-ct-blank` 由 `HeatOverlay` 挂载时写入、卸载时与变量一起删除，有 `contextPressure` 读数时整条规则不成立；除这两个开关外仍然只读宿主几何、不写宿主节点。
3. **双栏底盘**：`.ct-heat` 里是 `.ct-heat-chassis`（`grid-template-columns: 62fr 38fr`，左右栏之间 1px `border-l1` 分隔线），窄于 660px（`@container`）时堆叠成单栏、分隔线转成上边框。卡面 `--dsw-specific-menu` 底并配原生背景模糊 `--dsw-menu-backdrop-filter`、1px `border-l2`、14px 圆角、`overflow: hidden`。
4. **左栏（热力图）**：`.ct-heat-zone` 内边距 15/18/14、行距 11px——标题行 `.ct-heat-head`（左「活跃轨迹」12px/600，右分段控件）→ `.ct-heat-grid`（`repeat(26, minmax(0, 1fr))` + `repeat(7, auto)` + `grid-auto-flow: column` + gap 3px，格子 `aspect-ratio: 1`、2px 圆角）→ `.ct-heat-foot`（`padding: 13px 18px 15px` + `border-top`，里面是 `.ct-heat-hero`：`clamp(20px, 2vw, 25px)` / 500 / `-0.02em` 的大号总量 + 12px 的「Tokens」与「（近 26 周）」，下面 11px mono 摘要）。
5. **右栏（模型用量）**：`.ct-heat-right` 内边距 15/18，标题行（左「模型用量」、右 mono 10px「按会话归属」）→ `.ct-heat-pools`（gap 13px）里每个模型一行 `.ct-heat-pool`：`.ct-heat-pool-top`（左名称 12px/500、右 mono 11px「百分比 + 会话数」）→ `.ct-heat-track`（5px 高、内阴影、`--ct-heat-pool` 取 `--dsw-alias-chart-1..6`、兜底 accent）→ `.ct-heat-track-fill`（`width` 按份额，`min-width: 5px`，顶部一条白色高光）。份额四舍五入到 0 但确实有量时写 `<1%`。底部 `.ct-heat-right-foot`（`border-top` + 10px mono）写「连续活跃 N 天 · 窗口 起 – 止」。
6. **分段控件**：`.ct-heat-ranges` 是 2px 内边距的 999px 胶囊（1px `border-l1`、5% 淡底），`.ct-heat-range` 11px、圆角 999px，选中 `data-active='true'` 用 8% 淡底 + 内高光 + 0.5px 描边。切窗口**重新取数**（`GET /api/usage?range=7d|30d|all`），强度按窗口内峰值重算，右栏与卡脚同步——不要在前端对 26 周数据做纯视觉过滤。
7. **悬停胶囊**：`.ct-heat-tip` 绝对定位在 `.ct-heat-wrap` 里，`--tip-x` / `--tip-y` 由 `pointerover` 计算并夹在网格宽度内；`data-show='true'` 时从 `translate(-50%, calc(-100% - 6px)) scale(.96)` 升到 `-8px / scale(1)`；两行（strong 11px 给日期、span 10px mono 给 token 与会话数）。没有读数/未来日不带 `data-tip`。
8. **五档强度**：格子 `data-level` 0–5（0 空日、1–5 由 `src/usage-heatmap.js` 的 `levelOf()` 按窗口内当日峰值取对数），颜色全部 `color-mix(in srgb, var(--dsw-alias-state-business-primary) N%, transparent)`——18 / 34 / 52 / 72 / 92%；`data-level='0'` 是 `label-secondary` 6% 淡底，未来日与窗口外的日子（`data-active='false'`）3%；悬停 `scale(1.3)` + 一圈 55% `label-primary` 描边。**不得**写死十六进制蓝，也不得给空日画灰「—」。
9. **读数如实**：格子悬停给「日期 / token · 会话数」；右栏按会话 `modelSelection.val.lastUsed` 归桶（缓存只留每个会话最后的模型，卡片标题写「按会话归属」）；没有缓存就整块不画，**不得**用假数据或 0 冒充（上游演示图里的热力图是 hash 出来的假数据，这里不跟）。口径写在 [AGENTS.md](../AGENTS.md)「事实来源」的「本机用量唯一来源」段。
10. **卡底栏**：`.ct-heat-bar`（`border-top`、`padding: 8px 18px`、`justify-content: flex-end`）放仓库胶囊与状态小字——空会话不再有独立 dock 行，胶囊跟着卡片走；`:empty` 时不占位。

## 电脑控制页与接管浮层

> **3.21.0 冻结**：桌面控制交给官方 Computer Use，`computer` 分页与 `computer_use` 工具都已撤下。下面的页面描述只对解冻后的实现有效；**接管浮层仍在用**（`web_test` 的急停与恢复）。

- 导航第六项 `computer`（中「电脑」/ 英 `Computer`），页内一张 `.ct-panel`：标题行（标题 + 当前状态）→ worker / web / control 三条状态 → 错误注记（有错才出现）→ 设置 `.ct-section`（停止键、租约分钟、保存）→ 审计 `.ct-audit`。
- **这一页只有一个按钮：`computerSave`（保存设置）**。停止 / 恢复 / 释放 / 重新检测四个动作按钮已在 3.11.0 撤掉——它们在设置页里平时大半是灰的，用户不会为一次急停跑进来（用户：「不需要备用，单入口减少用户信息决策，三个按钮全撤」）。接管只有两个界面入口：**停止热键**与右下角**浮层**（有租约给「停止 / 释放」，被停止后只给「恢复」）；help 出错时页面上以 `.ct-note--error`（`--dsw-alias-state-warn-primary`，`overflow-wrap: anywhere`）直接列出 `hotkeyError` / `overlayError` 文本，不再藏进按钮。`POST /compression-tiers/api/control` 的 `probe` 动作保留给宿主侧与 `computer_use`，没有界面入口。
- 审计行 `.ct-audit-row` 为 `132px 84px minmax(0,1fr) 18px` 四列（时间 / 动作 / 目标 / 结果），顶部发丝线；窄于 560px 收成 `104px 72px minmax(0,1fr) 18px`。目标用 `title` 放完整文本，行内省略。
- 接管浮层 `.ct-control-layer` **portal 到 `<body>`**、`position: fixed; inset: 0; z-index: 60; pointer-events: none`（整层只做提示，不抢事件），所以它不占 dock 行、不参与 `.ct-repo-dock` 的布局；只有租约活跃或已停止时渲染。胶囊 `.ct-control-pill` 绝对定位到右下（`right/bottom: 18px`）、自己 `pointer-events: auto`、`border-radius: 999px`、原生菜单表面（`--dsw-specific-menu` + `--dsw-elevation-panel`）；状态点 `.ct-control-dot` 活跃用 business accent、停止用 warn；文字 `.ct-control-label` 单行省略；活跃时还有 `.ct-control-hint` 显示「按 <热键> 中止」，热键取自 `control.stopHotkey`（默认 **Ctrl+Shift+E**）。active 显示 `controlStop` + `controlRelease`，stopped 只显示 `controlResume`（停止后租约已释放，再给「释放」只会让人以为还要点一次）。三个按钮都带 `title` 说明语义。
- 页面内那圈 `.ct-control-edge`（`position: absolute; inset: 0`、**无边框、无圆角**，四层 `inset` 阴影叠成均匀内发光，`pointer-events: none`、停止后不画）**只在宿主根本画不出原生光晕时出现**（`computer.supported !== true` / `overlay.error` 非空；3.16.8 起 `web_test` 与桌面接管一样由原生彩色光晕负责）。它不再等「光晕是否 running」——那样在 helper 启动的 1–3 秒里会先闪一圈只框住 DSH 窗口的旧边缘。desktop 租约正常时由 `src/native/windows-overlay.ps1` 的原生光晕负责——覆盖整个虚拟屏幕的 topmost 透明窗口，按每块屏画四条满幅边条（青 → 紫 → 粉 → 琥珀，亮边缓慢旋转 + 呼吸）：`Rectangle` + `OpacityMask` 从屏幕边缘均匀淡出，`CornerRadius` 为 0、四角重叠填满，不是三圈实心环也不再是圆角框，主屏底部胶囊写「AI 接管中 · 按 <热键> 中止」，鼠标穿透、不抢焦点、不进 Alt+Tab；这不是网页元素，`app_test` 的选择器看不到也点不到它。
- 浮层与面板都只读写 `GET/POST /compression-tiers/api/control`；不得在客户端伪造租约、不得提供 agent 可调的 resume。**租约消失不一定要人操作（3.11.0）**：agent 自停与空闲 120 秒自动收尾都只是 `release`，浮层随即消失、面板回到「没有活跃控制」的置灰态；只有 `stopped` 才是需要人点「恢复」的那种状态。
- 页面与浮层**不在本次视觉复验范围内**（没有在装好的 DSH 窗口里打开），按「渲染未验证」记录。

## 本地备份页

- 导航第六项 `backup`（中「备份」/ 英 `Backups`），页内一张 `.ct-panel[data-backup]`：标题行（标题 + 自动快照状态 + 每轮备份状态）→ 目录 `.ct-note` → 快照保留 / 上次快照 `.ct-note` → 自动快照状态 `.ct-note`（开关、间隔、下次时间）→ 每轮备份状态 `.ct-note` → 上次结果 `.ct-note` → 四个 `.ct-field`（备份目录文本、快照保留份数、自动快照间隔、每轮保留轮数）→ 动作行 → `快照` `.ct-list` → `.ct-status`。
- 页面只放值、路径与结果：目录、上次快照时间、自动快照开关 / 间隔 / 下次时间、每轮备份最后时间与错误、上次快照结果（成功 / 失败、文件数、字节数、清理数、错误数）。**不写教学段、原理段或操作步骤**（第 15 条），空目录就用输入框的 `placeholder` 显示默认目录，并在状态行追加「默认目录」。
- **SQLite 会话存储（3.11.6）**：`backup.storage === 'sqlite'` 时，目录行下面多一条 `.ct-note--error`（`backupSqliteNote`）说明快照不含会话日志；`backupExport` 置灰，`title` 写 `backupExportSqlite`。其余动作与按钮照常常显；`storage` 为 `jsonl` 或缺失时不渲染这条注记。
- 六个动作按钮常显：`backupAutoToggle`（开启·关闭自动快照）、`backupTurnsToggle`（开启·关闭每轮备份）、`backupSave`（干净时置灰，`title` 写「没有未保存的更改」）、`backupRun`（主操作，正在拍快照时置灰并写「正在备份…」）、`backupOpen`（平台不能打开目录时置灰并写原因）、`backupExport`（SQLite 存储时置灰并写原因）。全部经 `actionButton()` / `actionRow()`。
- **自动快照（3.22.0）**：间隔输入框是 1–168 小时的数字框，旁边是「开启·关闭自动快照」按钮；状态行显示开关、间隔与下一次自动时间（`nextRunAt`，从未跑过时省略）。开关与间隔都走 `backupSave` 保存（`autoEnabled` / `autoHours`），面板不直接改。
- **每轮增量（3.12.0）**：`turn/end` 后宿主只复制该会话日志到 `<备份根>/turns/...`，同时把新会话热力图的投影缓存镜像到 `<备份根>/heatmap/sessions/`；面板只显示上次时间 / 错误与「开启·关闭」按钮，没有间隔与「下次」——间隔只属于完整快照。
- 快照列表复用 `.ct-list` + `.ct-item`：行首是快照名（`.ct-item-name`，`data-snapshot` 供测试定位）、`live` 标记（`.ct-item-pin`）与「N 个文件 · N 个错误」（`.ct-item-state`），行内 `.ct-item-path` 写创建时间 · 大小 · 插件版本。没有快照时写「还没有快照」；最多画前 20 行，避免一份异常长的历史把页面撑爆。
- 数据只走 `GET/POST /compression-tiers/api/backup`：GET 返回 `backup` 状态与 `snapshots`，POST 只接受 `save` / `run` / `open`；`run` 回 202，页面在 `running` 为真时每 1.5 秒静默刷新，结束后自动停。目录必须是 DSH home 之外的绝对路径，面板把接口的 400 原文显示在状态行里。
- `backupExport`（「导出可导入包」）：按需把会话导出成 chat.deepseek.com 导出格式 v3 的 ZIP，落在备份根 `import/`；`title` 必须写明「可移植副本、不是恢复路径」。运行中与其它动作一样置灰。
- 运行中只锁「立即备份」「打开备份目录」与「导出可导入包」三个动作；输入框与保存仍可用（用户可以在备份跑着的时候改计划）。

## 会话回收站（会话行菜单 + 侧栏页脚 + 浮层）

回收站不是面板分页：删会话是会话级动作，入口跟着会话走（与上游 `dsh-plugin-session-purge` 一致）。

- **会话「…」菜单一行**：注册在 `sidebar.workspaces.session.menu.item`（id `compression-tiers.trash.menu`，order 500，排在宿主归档行之后）。用一条 1px `.ct-trash-menu-sep` 分隔，行内是 `role="menuitem"` 的 `.ct-trash-menu-item.ct-trash-menu-item--danger`（垃圾桶图标 + 「删除会话」；3.13.3 起这一行用错误色 `--dsw-alias-state-error-primary`，悬停底色用 `--dsw-alias-state-error-secondary`）。点击先 `useMenuOpenState()` 收起菜单，再抬起确认浮层。
- **侧栏页脚入口**：注册在 `sidebar.footer.action`（id `compression-tiers.trash.bin`，order 600）。`.ct-bin-entry` 是 28px 高的胶囊按钮（垃圾桶图标 + 「回收站」+ 待删数量徽标；3.13.3 起图标与文字都是错误色，悬停底色改 `--dsw-alias-state-error-secondary`），徽标数字 = 回收站里的条目数 + 孤儿会话数；点开浮层。
- **确认浮层**（`shell.overlay`，id `compression-tiers.trash.dialog`）：先 `plan` 再展示——`.ct-note` 写将移出的目录数与分叉数（有 live 目标时追加「运行中」），隐藏子会话时给一个原生复选框，标题 `删除会话` 用错误色（`.ct-trash-title-danger`），动作行 `确认删除`（主操作 + `ct-btn--danger`）/ `取消`。确认后才 `move`；成功后关闭并刷新页脚数量。
- **回收站浮层**（`shell.overlay`，id `compression-tiers.trash.panel`）：`.ct-trash-backdrop` 铺满视口（`background: var(--dsw-alias-bg-mask-1, rgba(0,0,0,.24))` + `backdrop-filter: var(--dsw-mask-blur, none)`；**不得用 `--dsw-alias-bg-overlay`**——0.3.0-rc.3 里它是不透明表面色而非遮罩，会把弹窗后面涂成一片灰），`.ct-trash-modal.ct-trash-modal-wide` 居中、最大 `80vh` 滚动，右上角 `.ct-trash-close`（×）。里面只有两段：待删除（`恢复` 在左、`立刻删除` 在右，两段点击确认）、孤儿会话；底部是「清空回收站」（两段确认）/「刷新」。**3.16.3 起不再有「可删除的会话」那一段**：浮层只画回收站目录里的条目（`payload.pending`），仍在 DSH 里的会话绝不会显示成回收站条目——删除入口是那个会话自己的「…」菜单；孤儿段保留，因为孤儿没有侧栏行、这里是它们唯一的入口，但已进回收站的 id 会从孤儿段剔除。Esc 与点遮罩关闭。**任一插件浮层打开时 `<body>` 带 `data-ct-modal='on'`**（3.13.2）：空白会话的用量浮层随之 `visibility: hidden` 让位——它在 body 这一层、`shell.overlay` 的叠加根更低，否则卡片会盖在对话框上（用户实机截图：回收站页面被用量卡片压住）。对话框因此永远在最上面，不需要和宿主比 `z-index`。
- 恢复成功后的状态行必须写「重启 DSH 后才能继续对话」——运行时与页面状态是启动时建立的。
- **SQLite 会话存储（3.11.6）**：`payload.storage === 'sqlite'` 时（服务端 `storageKind()`），根路径行下面多一条 `.ct-note--error`（`trashSqliteNote`）；孤儿行的 `删除会话` 与 `恢复` 置灰并把原因写进 `title`，`清空回收站` / `刷新` 照常可用（回收站里已有的目录仍能真删）。列表和入口都不隐藏。
- 空状态按段写：「回收站为空」/「没有孤儿会话」，不隐藏浮层、不隐藏入口。浮层标题旁的状态行只写回收站条数（`待删除 N`）。数据只走 `GET/POST /compression-tiers/api/session-purge`。
- 浮层复用 `TrashPage` 组件（`data-trash`）；面板导航没有第八项。

## 推理滑块（注入官方模型菜单）

它不属于本插件自己的面板，但样式也在本仓库里，所以同样受本文件约束。

1. **只挂在官方那一行下面**：锚点只用语义属性——`aria-haspopup="menu"` + `aria-expanded` + `aria-controls` 找到菜单、`role="menuitem"` 找到根面板的行、`[data-composer-card]` 判断这颗触发器是不是本会话输入卡的。**认行靠标签不靠位置**：读每行第一个 `span` 的文字，命中官方 `menu.effort` 文案（`推理等级` / `Effort` 及各语言写法）才算推理等级行；根面板恰好两行时按官方布局取第 2 行作为兜底，多于两行又没有标签命中就什么都不加（订阅类选择器会在同一面板里再加 Speed / Verbosity 行，按位置取会把滑条挂到别的设置上）。命中后把 `.ct-effort` 插到该行的**下一个兄弟位**，不包裹、不改写官方节点，不读 DSH 的哈希类名。注入后**不派发 `resize`**：部分宿主的菜单用 resize 兜底关闭，派发会让菜单刚打开就收起来；现代宿主用 CSS 锚点定位，自己会跟着高度走。
2. **尺寸与几何（对齐参考插件）**：轨道是一条 28px 高的胶囊（`border-radius: 999px`，底色 `--dsw-alias-border-l1`），旋钮直径也是 28px、正好填满管口；两端各留半个旋钮（14px），旋钮位置 `left: calc(14px + (100% - 28px) × 位置%)`，填充的 `width` 用同一个表达式，所以填充正好停在旋钮圆心。档位点是 3px 圆点，与旋钮同一条轴，当前档及以下不透明度 0.9、以上 0.4。
2b. **能量层与星尘（2.4.5 起对齐参考插件的「满档通电」）**：`.ct-effort-energy` 是紫色星云，只覆盖已填充那一段（宽度与填充同一个表达式），四段渐变 `#3b1178 → #6d28d9 → #9333ea → #c084fc`，强度由根节点的 `--ct-effort-energy`（0..1）驱动，靠 `opacity` 过渡而不逐帧写样式；里面再放一条 `.ct-effort-energy-sweep` 做扫光。星尘单独一层 `.ct-effort-stars`（不跟星云一起淡入，否则 high 档的星被星云的 0.5 透明度压没了）：22 颗 3px 圆点，横向整轨 `translate3d(-100%)` 扫过，`animation-duration` 与负 `animation-delay` **内联写在元素上**（写进样式表时负相位在真宿主里不生效）；位置全部由下标算出、不用随机数——相位取黄金比低差异序列，高度取带最小间隔约束的哈希排列，亮度 `--ct-effort-b` 取 0.5–1。能量曲线按位置而不是档位名：`pct ≤ 1/3` 为 0、`pct = 2/3`（四档模型的 high）为 0.5、满档为 1；`energy ≤ 0.001` 时 `data-energy='0'` 把动画设成 `animation-play-state: paused`，22 个隐形元素不白烧 GPU；暂停时星尘与扫光**都**要停，只停星尘的话扫光会继续跑。
3. **旋钮与能量态**：旋钮是白色圆钮（`#fff` + `0 1px 5px rgba(0,0,0,.34)` 与半像素描边），不是切面宝石；填充固定用 `--dsw-alias-state-business-primary`（宿主强调色），能量强度驱动轨道外发光 `0 0 calc(--ct-effort-energy × 16px)` 与旋钮外发光。档位与颜色不再用位置色阶，颜色语义只剩「普通 / 通电」。**不要**给它加贴图或外链资源。
4. **颜色只来自 token**：轨道底色用 `--dsw-alias-border-l1`，填充用 `--dsw-alias-state-business-primary`（缺省回落 `#4d93f8`），满档的紫色泛光写进 `--ct-effort-glow`。不写死某一档的颜色。
5. **交互**：拖动（pointer capture）时只移动旋钮预览，`pointerup` 才提交；键盘 ↑ / ↓ 走一档、Home / End 到两端，每次都直接提交。写入中 `data-busy='true'` 锁住并降到 72% 不透明；失败时 `.ct-effort-error` 写原因（`:empty` 时不占位），旋钮回到宿主确认的档位。
6. **渲染不出来就不渲染**：宿主没有 `modelDirectories`、模型没有 `reasoning.efforts`、只有一档、菜单没开、锚点认不出——一律什么都不加，官方菜单保持原样。**不得**做拨动后无效果的装饰控件。
7. **会话目录按需重取，不长期缓存**：`directoryFor(sessionId)` 在会话作用域就绪前会抛错，宿主还会在模型代次变化时换掉实例，所以每次读、每次写都重新解析；解析失败时保留手上那份实例（订阅仍在喂它），从未拿到过则按 60 / 240 / 540 / 960 / 1500 / 3000ms 退避重试，取到新实例就退掉旧订阅、重新订阅并按 400ms 节流调一次 `load()`（`load()` 在已就绪时直接回缓存，共享官方那一份目录）。React 切换子面板时可能丢掉我们的节点，所以每轮都复核「节点仍是该行的下一个兄弟」，丢了就重建。
8. **动效**：旋钮 `left` 150ms、档位点 140ms；系统开了减少动态效果时把这两条过渡去掉。

## 下拉与弹层

1. **只自绘**：面板与胶囊里不得出现原生 `<select>`。它的弹层由操作系统绘制，深色主题下是「浅底 + 继承来的浅字」，选项在白底上不可见。
2. **挂载**：`createPortal` 到 `document.body` + `position: fixed`。输入框附近与面板滚动容器里的 `fixed` 后代必须 portal，否则会被裁剪。
3. **定位**：统一走 `placeMenu()`——默认**上拉**（`bottom = 视口高 − 触发器顶 − 8`），`max-height` 取该侧空间（上限 320px）；上方不足 200px 且小于下方时翻成 `data-side='down'` 并改按 `top` 定位。右对齐的触发器（仓库胶囊）用 `align: 'end'`，让菜单向右边缘对齐、朝页面中间展开。
4. **表面**：原生菜单表面 `var(--dsw-menu-surface-fill, var(--dsw-specific-menu))` + `backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%))` + `var(--dsw-elevation-panel)`；16px 圆角；`z-index: 2147483000`；不再用自定义玻璃、背景高光或手写模糊半径。
5. **结构**：分组标题（大写、11px、前面 2px accent 竖条）→ 渐变分隔线 → 选项。选项 34px 高、10px 圆角：悬停/键盘高亮用 accent 13–15% 淡染，选中项 20% 淡染 + 左侧 2px accent 竖条 + 勾选位；私有等元信息用右侧 pill 标签。
6. **交互**：点触发器开关；点外部、Esc、窗口 resize 关闭；打开后焦点进入 listbox；↑ / ↓ / Home / End 移动，Enter / Space 选中；触发器与 listbox 都带 `aria-haspopup` / `aria-expanded` / `aria-activedescendant`。
7. **进场**：`data-side` 决定位移方向，140ms 淡入 + 6px 位移 + 0.98 缩放。

## 动效

- 只做 110–160ms 的 `background-color` / `border-color` / `color` / `transform` 过渡、分页进场与弹层进场；不做位移布局、不做长于 200ms 的动画。唯一的慢过渡是迷你试管的液面（600ms `y` / `height`），因为它表示的是数值变化而不是交互反馈。
- 分页进场 `ct-page-in` 160ms：只做 `opacity 0→1`，不位移、不缩放；只挂在 `.ct-content` 上，不重播导航栏。切页时任何位移（`translateY` 也算）都会读成「页面跳了一下」，既然两组坐标本来就不该变，就别让它们动。
- 展开箭头 140ms `rotate(180deg)`；按钮与选项 hover 110–120ms。
- 用 `--virtual-time-budget` 之类冻结时钟的截图工具里，进场动画可能停在 `opacity: 0` 的首帧：预览样式要单独关掉它，交付截图前先确认画面不是全黑。
- **动效档位是全局语义，不是单个面板的偏好**：

| 档位 | `data-motion` | 表现 |
| --- | --- | --- |
| 完整 | `full` | 全部：分页/菜单进场、液面过渡、能量层扫光与星尘 |
| 克制 | `subtle` | 去掉分页与菜单进场、去掉液面过渡；推理滑块的能量层照常 |
| 关闭 | `off` | 再把 `reducedMotion: true` 传给试管（物理停住），并把星尘与扫光一起暂停 |

  实现上 `subtle` / `off` 只加两条 CSS（`.ct-page[data-motion=…] .ct-content { animation: none }` 与 `.ct-skin[data-motion=…] .ct-vial-liquid { transition: none }`），`off` 额外在 JS 侧传参，并把 `.ct-effort-star` 与 `.ct-effort-energy-sweep` 一起 `animation-play-state: paused`；新增动效时必须同时检查这三档，不要只写 `prefers-reduced-motion`。

## 焦点与可访问性

- 可聚焦控件必须有可见焦点环：`outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px`；listbox 内部选项用 `outline-offset: -2px`。
- 按钮必须有可读标签（`<button type="button">` + 文本或 `aria-label`）；不用 `div` 假装按钮。
- 导航栏是 `<nav aria-label>`，当前页靠 `aria-current="page"`，不要只靠颜色。
- 状态与错误用 `role="status"` / `role="alert"` + `aria-live`，并占据固定的一行位置，避免出现时把下方内容顶动。

## 禁止项

- ❌ 原生 `<select>`、原生 `<option>` 弹层。
- ❌ 弹层底色用 layer-2（与卡片同色），或写死十六进制主题色。
- ❌ 用条件渲染隐藏动作按钮。
- ❌ 面板里写教学段、原理段、操作步骤（第 15 条）。
- ❌ 第二套按钮样式、按面板分裂的按钮文案。
- ❌ 用负 margin 贴到输入卡边缘。
- ❌ 把整页内容重新拼成一条长滚动，或恢复 `.ct-page-inner` / `.ct-columns` 两栏栅格。
- ❌ 用 `overflow-x` 横滚的导航条（窄面板必须换行）。
- ❌ 往对话区画背景：3.15.0 已取消底光，任何 `background-image` 渐变、seat `::before` 复制层、`--ct-glow-height` 实测代码与 canvas 都不许加回（`background-color` 一旦写上去，正文就会被盖住或被透出来）。
- ❌ 为了看背景去关掉 seat 遮罩、把输入卡改半透明——正文必须在卡上方就被裁住。
- ❌ 重新引入自定义玻璃 / 渐变画布 / 重阴影 / 手写背景模糊，或把宿主的背景、边框、按钮、卡片 token 写回皮肤覆盖。原生菜单/胶囊/热区必须使用宿主 `--dsw-menu-backdrop-filter`（只写半透明 `--dsw-specific-menu` 底而不配模糊会变成透视叠层），模态必须使用 `--dsw-alias-bg-mask-1` + `--dsw-mask-blur`。
- ❌ 给 `.ct-nav` 写正的 `sticky` `top`（导航栏会离第一张卡片一个偏移），或在分页进场里加位移/缩放。
- ❌ 往 `:root` / `body` 写配色变量，或在 `.ct-skin` 里写 `color-scheme`（皮肤靠 `body[data-ds-dark-theme]` 跟随宿主，自己设会打架）。
- ❌ 调 `theme.setTheme()` 改用户的外观偏好（2.2.0 已删除这次写入；皮肤自带亮暗两半）。
- ❌ 往官方模型菜单里塞一个拨动后不影响推理等级的装饰控件，或用哈希类名认锚点（只能用语义属性，认不出就不注入）。
- ❌ 让 `client.js` import 移植模块（它们是 UMD，只能走同源 `<script src="/compression-tiers/vendor/…">`）。
- ❌ 在投影缺失时画一个禁用状态的试管（2.6.6：没有读数就整个不渲染，见第 220 行）。
- ❌ 给热力图填假数据、用 0 冒充没有读数的日子，或把未来日画成实心格（2.7.0：没有会话缓存就整块不画）。
- ❌ 把热力图塞回输入框上方那一行、做成 `width: fit-content` 的裸块或写死 10px 方块（2.7.2：它是聊天区里的固定浮层卡，`62fr 38fr` 双栏、列宽均分卡面，宿主的空会话 hero 必须留在原版位置）。
- ❌ 在没有 `body[data-ct-blank='on']` 的前提下改宿主 composer seat 的位置（2.7.4 的唯一一处宿主布局覆写只允许在空白会话生效、只走 `--ct-seat-shift` 一个变量，有读数时必须连属性带变量一起撤掉；不得给它加第二套偏移逻辑，也不得借这条去改别的宿主区域）。
- ❌ 恢复像素伙伴或给输入框上方那一行重新引入容器查询（2.5.0 已整块删除，见 [AGENTS.md](../AGENTS.md) 第 23 条）。

## 落地映射

| 类名 | 作用 |
| --- | --- |
| `.ct-page` | 面板滚动容器 + 原生 `bg-base` 页面底色 + 容器查询的容器（`container-type: inline-size`） |
| `.ct-shell` | 外壳栅格：196px 导航栏 + 当前页 |
| `.ct-nav` / `.ct-nav-brand` / `.ct-nav-item` | 导航栏 / 品牌行 / 导航项（`aria-current='page'`） |
| `.ct-content` | 当前页容器（分页进场动效） |
| `.ct-panel` | 卡片（原生 settings-card 表面） |
| `.ct-rules-head` / `.ct-actions` | 卡片标题行 / 动作行 |
| `.ct-levels` / `.ct-level` | 档位按钮组 / 单个档位 |
| `.ct-compact-summary` / `.ct-compact-summary-text` | 档位卡片里「上次压缩摘要」的原生 `details` 折叠条（`summary` 用 `--dsw-alias-label-tertiary`，正文 `pre-wrap` + 最多 220px 滚动）；只在 `lastCompact.summary` 非空且不是失败记录时渲染，默认收起 |
| `.ct-field` / `.ct-textarea` / `.ct-input` | 字段 / 文本域 / 路径输入 |
| `.ct-select` / `.ct-select-value` | 下拉触发器 / 当前值 |
| `.ct-menu` / `.ct-menu-head` / `.ct-menu-option` | 弹层 / 分组标题 / 选项 |
| `.ct-skin` | 插件自己的皮肤根：携带 `data-palette` / `data-motion`（面板页、dock 行、菜单、试管浮窗） |
| `.ct-repo-dock` / `.ct-repo-pill` / `.ct-repo-note` | 输入框上方那一行（按宿主 dock 盒子收窄并居中——卡宽再每边内缩 `--dsh-composer-dock-inset`，order -1000，排在宿主原生 dock 行之前；2.7.0 起是列布局）/ 仓库胶囊 / 状态小字 |
| `.ct-heat-layer` / `.ct-heat` / `.ct-heat-chassis` | 空白会话的浮层容器（fixed + portal）/ 卡面 / `62fr 38fr` 双栏底盘（660px 以下堆叠） |
| `.ct-heat-zone` / `.ct-heat-head` / `.ct-heat-grid` / `.ct-heat-cell` | 左栏热力区 / 标题行（左标题、右分段控件）/ 26 列满宽网格 / 单个方格（`aspect-ratio: 1`、`data-level` 0–5、`data-active`） |
| `.ct-heat-foot` / `.ct-heat-hero` / `.ct-heat-hero-num` / `.ct-heat-hero-unit` / `.ct-heat-sub` | 左栏卡脚（发丝线以上）/ 大号总量行 / 总量数字 / 「Tokens」单位 / mono 小字摘要 |
| `.ct-heat-right` / `.ct-heat-pools` / `.ct-heat-pool` / `.ct-heat-track` / `.ct-heat-track-fill` | 右栏模型区 / 模型列表 / 单行 / 5px 轨道 / 份额填充 |
| `.ct-heat-ranges` / `.ct-heat-range` | 标题行右侧的 7天 / 30天 / 全部 分段控件 / 单个分段（`data-active`） |
| `.ct-heat-tip` / `.ct-heat-bar` / `.ct-heat-right-foot` | 悬停玻璃胶囊 / 卡底仓库栏 / 右栏 10px 脚注 |
| `body[data-ct-blank='on']` / `--ct-seat-shift` | 空白会话的两个开关：`HeatOverlay` 挂载时写、卸载时删；变量由 `placeHeatLayer()` 写根节点，只被 `[data-conversation-region='composer']` 那条 `translateY` 读（2.7.4） |
| `.ct-list` / `.ct-list-head` | 「模型和组件」页的列表容器 / 分组标题（组件、本地模型） |
| `.ct-item` / `.ct-item-main` / `.ct-item-name` / `.ct-item-pin` / `.ct-item-state` | 列表行 / 行首文本块 / 名称 / 钉住版本 / 状态 |
| `.ct-item > .ct-actions` | 住在行尾的按钮（组件 / 模型行三个：下载 / 重新检测 / 打开文件目录） |
| `.ct-section[data-local-model]` / `.ct-note[data-local-registration]` | 本地推理段 / 「已注册到 DSH」状态行；`.ct-note[data-local-chat]` 是测试对话的回复 |
| `.ct-section` | 列表下方的设置段（下载目录） |
| `.ct-vial` / `.ct-vial-popover` / `.ct-vial-canvas` | 试管触发器 / 浮窗 / 物理画布（96 × 220） |
| `.ct-vial-rows` / `.ct-vial-bar` / `.ct-vial-legend` | 浮窗数字行 / 三段构成条 / 图例 |
| `.ct-effort` / `.ct-effort-track` / `.ct-effort-gem` | 注入官方模型菜单的推理轨道 / `role="slider"` 的轨道 / 那颗白色圆钮（2.4.1 起不是切面宝石） |
| `.ct-effort-rail` / `.ct-effort-fill` / `.ct-effort-dot` / `.ct-effort-error` | 轨道条 / 已选段 / 档位点 / 失败原因 |
| `.ct-list[data-memory]` / `.ct-item` | 记忆页的「最近记忆」列表（复用组件列表的行），条目 id 与时间在 `.ct-item-pin` / `.ct-item-path` |
| `.ct-section[data-proposals]` / `.ct-list[data-proposal-list]` / `.ct-item[data-proposal]` | 记忆页的提案段：类型在 `.ct-item-pin`、提案 id 在 `.ct-item-state`、依据（相似度 / 重要度 / 建议保留方）在 `.ct-item-path`，行尾是接受 / 驳回两个按钮 |
| `.ct-list[data-backup-list]` / `.ct-item[data-snapshot]` | 备份页的快照列表（复用组件列表的行），`live` 在 `.ct-item-pin`、时间与大小在 `.ct-item-path` |
| `.ct-status` / `.ct-note` / `.ct-meta` / `.ct-scopes` | 状态行 / 弱化说明 / 页脚元信息 / 授权范围 |

## 检查清单

改面板或弹层后逐条确认：

- [ ] 只用 token，不出现新的主题色硬编码。
- [ ] 面板是「导航栏 + 一次一页」，分页顺序与 `SECTIONS` 一致，当前页有 `aria-current="page"`。
- [ ] 记忆页：索引超限与外部写入直接写在索引行；三个动作按钮常显（无工作区时置灰）；列表为空时写「还没有记忆条目」而不是留白。
- [ ] 记忆页提案段：每条都有接受 / 驳回两个常显按钮；矛盾行在点之前就写出 `suggestKeep`；决策中按钮置灰；空队列写「没有待处理提案」而不是留白。
- [ ] `container-type` 在 `.ct-page` 上；面板 ≤720px 时导航栏是换行的横向条，没有被裁掉的页面。
- [ ] 卡片与导航栏使用原生 settings-card 表面（`--dsw-alias-settings-card-fill` / `-stroke` / `--dsw-radius-xl`），且无 `backdrop-filter`；全表无 `--ct-glass-*`、渐变画布。菜单/弹层/胶囊/热区有原生 `--dsw-menu-surface-fill` + `--dsw-menu-backdrop-filter`；模态遮罩有 `--dsw-alias-bg-mask-1` + `--dsw-mask-blur`，且没有把 `--dsw-alias-bg-overlay` 当遮罩。
- [ ] 导航栏 `sticky` 的 `top` 是 0，导航栏顶部与第一张卡片同一水平线；`.ct-page` 有 `scrollbar-gutter: stable`，切分页时外壳不会横向挪动。
- [ ] 导航里**没有电脑页**（3.21.0 冻结），`pages` 里也不构建它；解冻后才检查页面本身（`computerSave` 一个动作按钮、状态三条 + 错误注记、审计行四列）。浮层固定在右下角、active/stopped 两种按钮，不占 dock 行，冻结后仍然如此。
- [ ] Key 管理页在 GitHub 之后、备份之前；标题「Key 管理」，只有 4 个输入（别名 / Base URL / 模型 / 密码型 API Key）与常显动作；行只显示遮罩末 4 位，不回显密文或明文；非 Windows 时保存置灰并写原因。
- [ ] 备份页：在 Key 管理之后进入，页面只有值 / 路径 / 结果，没有教学段；六个动作按钮常显（保存干净时置灰、拍快照时禁用「立即备份」「打开」与「导出可导入包」并写原因、平台不支持打开目录时禁用「打开」、SQLite 会话存储时禁用导出并写原因），快照列表为空时写「还没有快照」；自动快照有开关、1–168 小时间隔与下次时间，每轮备份只显示开关与保留轮数（没有间隔 / 下次）。SQLite 时另有一条 `.ct-note--error` 说明快照不含会话日志。
- [ ] 档位卡片里有上次压缩摘要时是默认收起的 `details.ct-compact-summary`（只有正文、没有教学段）；上次压缩失败或没有摘要时不渲染。
- [ ] 会话回收站：浮层里只有待删除与孤儿两段，没有任何仍在 DSH 里的会话（它们只从会话「…」菜单删）；SQLite 存储时孤儿的 `删除会话` / `恢复` 置灰并写原因，另有一条 `.ct-note--error`；清空与刷新照常。
- [ ] 所有动作按钮常显，禁用时有 `title`。
- [ ] 没有原生 `<select>`；弹层是 layer-3 + portal + `data-side`，表面不是 layer-2。
- [ ] 键盘：↑ / ↓ / Home / End / Enter / Esc 与外部点击都能走通。
- [ ] 仓库胶囊右缘与输入卡右缘对齐（`min()` + `margin: 0 auto`，没有负 margin）。
- [ ] 皮肤只有一套配对的 accent/label/state/chart token，写在 `.ct-skin[data-palette='auto']` 上：默认块=白昼冷晶（浅色宿主），`body[data-ds-dark-theme]` 块=深空黑曜（深色宿主）；`skinSpec()` 不含任何背景/边框/按钮/卡片/弹层/阴影 token；没有「跟随宿主」、没有色板。
- [ ] 外观页已取消：导航里没有 `appearance`，面板里没有色板 / 动效分段 / 光学外观按钮，样式表里也没有 `.ct-swatch*` / `.ct-segment*` 规则。
- [ ] 「模型和组件」页是**一张卡片里的两段列表**（组件七行 + 本地模型三行，`.ct-item`）：每行行尾三个按钮常显（下载 / 重新检测 / 打开文件目录）、状态未到时置灰，行内不显示路径（只保留进度 / 二进制名称与来源 / 错误），打开目录按钮在没有文件夹时置灰并写原因，单行不套卡片；下载目录是列表下方的 `.ct-section`。
- [ ] 「本地推理」段六个按钮全常显：启动 / 停止 / 重新检测 / 测试对话 / 注册到 DSH / 移除注册，不可用时置灰并在 `title` 写原因；注册行写明是否已注册与设置条目 id；测试对话的回复与错误都落在段内 `.ct-note`，不进会话。
- [ ] 试管只在有官方读数时出现：新会话（第一条消息之前）看不到试管，发第一条消息后出现且能点开，浮窗里有数字、构成条与图例。
- [ ] 推理滑块只出现在官方「推理等级」行下面：行按标签认（两行兜底），多于两行又没有标签命中就不加；锚点是语义属性，`role="slider"` 带 min/max/now/valuetext；写不进去就回滚并写原因；注入后不派发 `resize`；会话目录每次重取、丢了节点会重建。
- [ ] 输入框上方那一行只有工具区（试管触发器 + 状态小字 + 胶囊），没有伙伴槽、没有 `container-type`、没有 `@container` 收伙伴的规则。
- [ ] 空白会话的用量卡片：卡片是聊天区里的固定浮层（不占 dock 行，宿主 hero 在原版位置），左栏「标题行（标题 + 7天/30天/全部）→ 26 周网格 → 发丝线 → 大号总量与小字」，右栏「模型用量」每模型一行 5px 轨道 + 百分比 + 会话数，卡底是仓库胶囊；窄于 660px 两栏堆叠；有读数后整块让位给试管；格子颜色全走 `color-mix` 的 accent，没有硬编码蓝、没有假数据。
- [ ] 空白会话里宿主的「欢迎语 + 快捷按钮 + 输入卡」整块被推到聊天区底部（底部留 24px），而热力图卡片**留在宿主原始座位上方、不跟着下移**（2.7.5）；发出第一条消息（有 `contextPressure` 读数）后整块回到宿主原位，`body` 上没有 `data-ct-blank`、`:root` 上没有 `--ct-seat-shift`，窗口 resize 后也不会弹回。
- [ ] 空状态行不占位。
- [ ] 规则页是两张卡：上面全局 `AGENTS.md`，下面所选工作区的补充规则；两张卡各有一个文本域与一个保存按钮。
- [ ] 工作区文本域里只有受管块的内容，保存后插在 `AGENTS.md` 开头，文件原有的正文原样留在块下面。
- [ ] 输入卡归宿主：没有改 `[data-composer-card]` 的底色，seat 的遮罩、`background-image` 与其它属性也没动，seat 上不再有 `::before` 复制层；正文在卡上方就被裁住。**例外只有空白会话那一处**：`body[data-ct-blank='on']` 下的 `translateY(var(--ct-seat-shift))`，有读数时属性与变量都必须消失（2.7.4）。
- [ ] 宿主那颗 `○ 5%`（`[data-composer-dock]` 里 `aria-haspopup='dialog'` 的按钮）在美术层里不显示；美术层常开，没有为它新增开关。
- [ ] 对话区不画底光：样式表里没有 `[data-conversation-region='chat']` 的 `background-image`、没有 composer 的 `::before` 复制层、没有 `--ct-glow-height` / `measureGlow` / `watchGlow`，也没有 canvas、背景关键帧或动画。
- [ ] `npm test` 通过（`test/client.test.js` 覆盖外壳、导航、分页、原生背景与按钮 token、授权范围行、规则页两张卡、单一皮肤的 token 与旧 `appearance` 丢弃、试管、热力图、模型行、备份页与自绘下拉；`test/usage-heatmap.test.js` 覆盖四桶求和、26 周对齐与强度分档；`test/workspace-rules.test.js` 覆盖受管块的读写；`test/backup.test.js` 覆盖源清单、manifest、轮转与报告上限；`test/vendor.test.js` 覆盖移植模块与 GPL 文件）。
- [ ] 视觉效果无法在真实窗口确认时，交付说明写「渲染未验证」。

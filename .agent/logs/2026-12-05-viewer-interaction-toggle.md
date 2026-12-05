# 实现记录：Viewer 交互开关与焦点视觉清理

## 基本信息

- 日期：2026-12-05
- 关联需求：`.agent/requests/2026-12-05-viewer-interaction-toggle.md`
- 目标版本：`0.2.0` 开发线
- 分支/提交：未提交工作树

## 改动模块

- `src/ui/viewer/diagram-viewer.ts`
  - 在工具栏加入本地交互开关，默认关闭并使用 `aria-pressed` 表示状态。
  - 开关控制 `ViewportController` 的 wheel/pointer 手势，并在无图表内容时禁用。
- `src/ui/viewer/viewport-controller.ts`
  - 手势启用状态成为 wheel、pointer 和键盘缩放的统一前置条件。
  - 移除 pointerdown 的程序化 focus 路径，保留画布 `tabindex` 和键盘缩放能力。
- `src/core/i18n/strings.ts`
  - 增加中英文交互开关名称、状态和短标签。
- `styles.css`
  - 工具栏、工具栏动作容器、缩放徽标和画布使用默认箭头光标。
  - `touch-action` 与 overscroll 接管只在交互开启时生效。
  - 增加开关激活样式，保留键盘 `focus-visible` 轮廓。
- `src/adapters/obsidian/diagram-surface.ts`、`dev/harness.ts`
  - 同步新的 Viewer 标签契约。
- `scripts/core-config-tests.ts`
  - 覆盖默认关闭、按钮切换、关闭时 wheel 放行、开启后 wheel 拦截和平移生效、
    再次关闭后取消手势、画布键盘焦点入口保留。
- `README.md`、`.agent/architecture.md`、`.agent/status.md`、
  `test-vault/visual-editor-0.2-baseline-manual.md`
  - 同步产品行为、验证方式和人工回归项。

## 实现摘要

交互开关采用显式模式，不使用“首次点击图表后自动接管滚轮”的隐式选中方案。这样
用户无需猜测当前焦点是否会让滚轮缩放图表；默认关闭时，图表内 wheel 事件不会被
`preventDefault()`，整篇 Markdown 保持正常滚动。

开启后沿用原有滚轮锚点缩放、左键拖动、pinch 和键盘缩放逻辑；关闭时立即取消当前
pointer 状态。开关属于 Viewer 临时 UI 状态，不写入设置、Markdown 或布局元数据。

画布继续保留 Tab 焦点和 `focus-visible` 轮廓，但移除 pointerdown 的程序化 focus，
让鼠标点击不再主动制造紫色边框。工具栏空白区域通过显式 `cursor: default` 覆盖 CodeMirror
contenteditable 的文本输入光标。

## 关键决策

- 决策：使用显式交互开关，默认关闭。
- 原因：页面阅读和图表操作是两种明确意图；显式开关比单击选中态更可预测。
- 替代方案：单击画布进入交互模式。已否决，因为首次滚轮行为会在无提示时改变。
- 风险：希望打开笔记后直接滚轮缩放的用户需要先开启开关；按钮激活态和 tooltip
  提供必要反馈。

## 验证结果

- `npm run build`：通过。
- `npm run test:core`：通过。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- `git diff --check`：通过，仅有工作树既有 CRLF 提示。
- Browser harness：
  - 初始 `aria-pressed=false`、`is-gesture-enabled=false`、画布 `tabindex=0`。
  - 关闭时在画布上滚动一页，页面 `scrollY` 从 `0` 变为 `658`，缩放保持 `100%`。
  - 关闭时鼠标左键点击或拖拽后画布 transform 不变。鼠标点击后画布
    `:focus-visible=false`、`outline-style=none`；Shift+Tab 再 Tab 回到画布后
    `:focus-visible=true`，显示 2px 键盘焦点轮廓。
  - 开启后滚轮将缩放从 `100%` 改为 `50%`，页面 `scrollY` 保持不变。
  - 开启后真实左键拖拽将 translate 从 `177.25, 110.109375` 改为
    `237.25, 160.109375`。
  - 再次关闭后画布上滚轮恢复页面滚动，缩放保持 `50%`。
  - 工具栏空白采样点的计算光标均为 `default`。
- 测试过程未关闭、重启或操作真实 Obsidian 进程。
- 已同步到 `E:\Work\Test\.obsidian\plugins\mermaid-box`，源/目标 SHA-256 一致：
  - `main.js`：`242C7E8EF91193B2D9D0A8E55068EE28CA3FD782BA261173D579F1AAE5AB8B57`
  - `styles.css`：`1BDDE322A77E2C3300194A2AC2A4C942DA1CF46C4542709943D69A499C637C19`
  - `manifest.json`：`E33ECE2A12AC7485583D986AB8760AD2376922345D54ADED2EDFEB433D5BB356`

## 未验证项

- 真实 Obsidian 阅读视图、Live Preview 和 Modal 中的父级滚动容器表现。
- 触控板惯性滚动、移动端触控和主题差异。

## 回滚说明

- 移除交互按钮并将 wheel/pointer 恢复为内容存在时直接生效。
- 恢复 pointerdown 时的画布程序化 focus；无持久化数据需要迁移。

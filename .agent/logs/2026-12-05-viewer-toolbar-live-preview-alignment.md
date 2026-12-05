# 实现记录：统一 Viewer 工具栏与 Live Preview 展示

## 基本信息

- 日期：2026-12-05
- 关联需求：`.agent/requests/2026-12-05-viewer-toolbar-live-preview-alignment.md`
- 目标版本：`0.2.0` 开发线
- 分支/提交：未提交工作树

## 改动模块

- `src/ui/viewer/viewport-controller.ts`
  - 删除滚轮光标定时器和 `is-wheel-zooming` 状态。
  - wheel、pointer 和 click 改用捕获阶段监听，并阻止 CodeMirror 接管画布交互。
- `src/ui/viewer/viewer-state.ts`
  - 删除 `fit-page` 状态和计算分支，只保留宽度适配。
- `src/ui/viewer/diagram-viewer.ts`
  - 删除整页按钮、非按钮 `aria-label` 和所有运行时 `title`。
  - 使用 visually-hidden 文本维护 Canvas/缩放无障碍语义。
- `src/adapters/obsidian/live-preview.ts`
  - 删除原生 `.embed-actions`/fallback 源码按钮逻辑。
  - 源码入口统一由 Viewer 横条提供。
- `src/adapters/obsidian/diagram-surface.ts`
  - Viewer 始终接入 `onOpenSource`，不再按视图条件关闭。
- `styles.css`
  - Live Preview 宿主和 CodeMirror 嵌入块取消额外内边距、边框和 margin。
  - 阅读视图与 Live Preview 共用紧凑悬浮工具栏。
- `src/core/i18n/strings.ts`、`scripts/core-config-tests.ts`、`dev/harness.ts`
  - 同步删除整页适配和废弃提示文案，增加 Viewer 提示属性回归检查。
- `README.md`、`.agent/architecture.md`、`.agent/status.md`、
  `test-vault/visual-editor-0.2-baseline-manual.md`
  - 同步交互事实和人工验收步骤。

## 实现摘要

指针释放后的空闲状态保持普通箭头；按住左键后通过 `is-pointer-down` 显示
`grabbing`，滚轮不再切换任何光标。适配入口收敛为“宽度”，`1:1` 继续表示
SVG 固有像素大小。

按钮继续设置 `aria-label`，由 Obsidian 提供标准按钮提示；Canvas、Viewer
根节点和缩放徽标改用隐藏文本及 `aria-labelledby`，不再产生覆盖图表的黑色
悬浮提示。

Live Preview 的原生 `.embed-actions` 被隐藏，CodeMirror 嵌入块在本插件守卫类
下清零内边距、边框和阴影。Viewer 自身负责统一边框、背景和圆角，源码按钮位于
同一个悬浮横条中。事件监听改到捕获阶段并在有效画布手势中阻止继续冒泡，以降低
CodeMirror 抢占 wheel/pointer 的概率。

## 关键决策

- 决策：保留“宽度”而不是“整页”。
- 原因：默认画布高度已经随内容自然增长，宽度适配是当前自然布局下唯一可预测的显式适配。
- 替代方案：保留两个按钮。已否决，因为用户认为职责重复。
- 风险：超宽图在工具栏点击后仍可能因最大高度限制出现纵向裁剪。

## 验证结果

- `npm run build`：通过。
- `npm run test:core`：通过；新增 Viewer DOM 检查，确认无 `title`、Canvas 无
  `aria-label`、只有宽度适配按钮且横条源码入口存在。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- `git diff --check`：通过，仅保留工作树已有的 CRLF 提示。
- Browser harness：
  - Viewer 内 `[title]` 数量为 0；Canvas 使用 `aria-labelledby` 指向隐藏文本。
  - 工具栏只有 `Fit diagram to width` 和 `1:1`，`</>` 源码按钮数量为 1。
  - 常规宽度下工具栏尺寸约 `416.69 x 44` CSS px，Viewer 外壳为 1px 边框和 8px 圆角。
  - 真实滚轮输入将缩放从 `100%` 改为 `50%`，页面 `scrollY` 保持 0，
    `is-wheel-zooming` 不存在，SVG 光标为 `default`。
  - 左键按住期间 `is-pointer-down=true` 且光标为 `grabbing`，释放后恢复 `default`。
  - 真实拖拽 `(70, 50)` CSS px 后，`translateX`/`translateY` 分别准确增加
    `70`/`50`，`fitMode` 为 `manual`，页面不滚动。
- 已同步到 `E:\Work\Test\.obsidian\plugins\mermaid-box`，源/目标 SHA-256 一致：
  - `main.js`：`8B0384D50F3D2C051513854BEF04A36A4D849CB43E36155964472C4D43AC2842`
  - `styles.css`：`D7AF9A474314EB6FC9D9404C81B7E7C77EA5A8ED2991233DCF10B4C8D33F2640`
  - `manifest.json`：`E33ECE2A12AC7485583D986AB8760AD2376922345D54ADED2EDFEB433D5BB356`
- 手动验证：真实 Obsidian GUI 尚未执行。

## 未验证项

- 真实 Obsidian CodeMirror 捕获顺序、链接点击与拖动互斥。
- 阅读视图和 Live Preview 在不同主题、缩放比例和窄窗格下的像素级一致性。
- 触控板与移动端 pinch 行为。

## 回滚说明

- 恢复 `.embed-actions` 和 Live Preview 原有样式。
- 撤回 Viewer 捕获阶段监听及源码入口接线。
- 不涉及持久化数据，回滚不需要迁移。

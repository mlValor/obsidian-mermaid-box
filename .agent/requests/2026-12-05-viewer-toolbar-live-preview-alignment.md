# 功能需求：统一 Viewer 工具栏与 Live Preview 展示

## 基本信息

- 日期：2026-12-05
- 负责人：Codex
- 目标版本：`0.2.0` 开发线
- 关联讨论：用户对测试库中图表工具栏、光标、提示和 Live Preview 样式的反馈

## 用户问题

1. 滚轮缩放时切换为 `all-scroll` 光标不自然，应当始终保持普通箭头。
2. 工具栏同时提供“整页”和“宽度”适配，用户认为两者在当前自然高度画布中职责重复。
3. 画布区域会显示黑色的状态提示，遮挡内容；用户只需要按钮级提示。
4. Live Preview 顶部存在额外空白，原生源码编辑按钮仍在右上角，且展示样式与阅读视图不一致。
5. Live Preview 中的滚轮缩放和左键拖拽可能被 CodeMirror 抢断。

## 目标行为

- Viewer 内滚轮只改变缩放，不改变鼠标光标。
- 工具栏只保留“宽度”适配与 `1:1`，不再显示“整页”适配。
- 非按钮的画布、缩放徽标和状态区域不产生悬浮提示；按钮继续通过 `aria-label`
  使用 Obsidian 原生提示。
- 阅读视图、Live Preview 和放大模式共用同一套紧凑悬浮工具栏和 Viewer 外壳。
- Live Preview 隐藏原生 `.embed-actions`，源码入口统一为横条中的 `</>`。
- Live Preview 的 MermaidBox 外层填满 CodeMirror 嵌入块，不遗留额外标题带。
- Viewer 在捕获阶段处理 wheel/pointer 输入，避免 CodeMirror 截断缩放和平移。

## 范围

### 包含

- Viewer 工具栏、光标状态、提示属性和适配模式调整。
- Live Preview 宿主样式和源码入口接线。
- wheel/pointer 事件捕获与回归测试。
- 文档、人工验收清单和浏览器 harness 验证。

### 不包含

- 新增持久化设置。
- 修改 Mermaid 源码、坐标写回或 Visual Mode 结构编辑流程。
- 改变 PNG/SVG 导出格式和主题背景逻辑。
- 依赖 Obsidian 未公开的编辑器闭包或全局对象。

## 与现有基线的关系

- 是否影响全局渲染器开关：否。
- 是否影响阅读视图：是，仅统一 Viewer 工具栏呈现。
- 是否影响实时预览：是，隐藏重复原生操作并修正宿主样式。
- 是否影响源码编辑：是，源码入口从外部按钮迁移到 Viewer 横条。
- 是否影响主题：否，继续使用现有主题变量。
- 是否影响 i18n：是，删除不再使用的整页/画布提示文案。
- 是否影响设置迁移：否。

## 验收条件

- [ ] 滚轮缩放前后，Canvas 内光标始终为 `default`。
- [ ] 工具栏只有一个宽度适配按钮，不再出现整页适配。
- [ ] Viewer 内没有非按钮元素使用 `title` 或 `aria-label` 触发黑色提示。
- [ ] Live Preview 不显示原生编辑按钮，横条 `</>` 能定位当前源码。
- [ ] Live Preview 外层无额外顶部空白，与阅读视图共用 Viewer 边框、圆角和工具栏。
- [ ] Live Preview 内滚轮缩放和左键拖拽均生效，页面不跟随滚动。

## 测试计划

### 自动测试

- 构建、核心、Mermaid 和 visual-editor 全套验证。
- jsdom 检查 Viewer 无 `title`、Canvas 无 `aria-label`、只保留宽度适配。
- Browser harness 使用真实滚轮与拖拽输入检查缩放、平移、光标和页面滚动。

### Obsidian 手动验证

- 在测试库分别检查阅读视图和 Live Preview 的顶部边缘、悬浮工具栏、源码入口。
- 检查按钮提示正常、非按钮区域无黑色提示。
- 检查普通滚轮、左键拖动、链接点击和触控设备行为。

## 风险与回滚

- 主要风险：捕获 pointer 事件可能影响 Mermaid 链接或 CodeMirror 文本选择。
- 回滚方式：恢复 Viewer 监听阶段和 Live Preview 原生 `.embed-actions`，保留源码与设置模型不变。

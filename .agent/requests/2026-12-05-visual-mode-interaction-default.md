# 功能需求：Visual Mode 默认开启画布交互

## 基本信息

- 日期：2026-12-05
- 负责人：Codex
- 目标版本：`0.2.0` 开发线
- 关联讨论：用户对放大的 Visual Mode 中交互开关行为的反馈

## 用户问题

普通阅读画布需要避免意外接管页面滚动，但 Visual Mode 是用户主动打开的专注工作区。
进入后再手动打开画布交互会多一步，而且该模式中的交互开关没有保留必要。

## 目标行为

- 普通阅读视图和 Live Preview 中的 Viewer 保持原有行为：交互默认关闭，可手动切换。
- 放大的 Visual Mode 打开时立即允许普通滚轮缩放和左键拖动。
- Visual Mode 中隐藏画布交互开关按钮。
- 缩放按钮、宽度适配、`1:1`、复制、导出和源码入口保持不变。

## 范围

### 包含

- 为 `DiagramViewer` 增加默认交互状态和开关可见性配置。
- 由 `VisualModeModal` 使用“默认开启、隐藏开关”的配置。
- 同步 core 回归测试和行为文档。

### 不包含

- 不改变普通 Viewer 的默认关闭策略。
- 不持久化交互开关或 Visual Mode 视图状态。
- 不关闭、重启或操作用户的 Obsidian 进程。

## 验收条件

- [x] 普通 Viewer 仍默认关闭交互并显示开关。
- [x] Visual Mode Viewer 初始化后 `is-gesture-enabled=true`。
- [x] Visual Mode 中交互开关按钮为 `hidden`。
- [x] Visual Mode 的 wheel 缩放和左键拖动无需额外点击即可使用。
- [x] 所有既有 Viewer 控件和无障碍名称保持可用。

## 测试计划

- core/jsdom 覆盖普通 Viewer 和 Visual Mode 两种交互配置。
- Browser harness 保持普通 Viewer 默认关闭检查。
- 执行 build、core、Mermaid、visual-editor 与 diff 检查。

## 风险与回滚

- 主要风险：Modal 内滚轮会占用页面滚动，这是专注工作区的预期行为。
- 回滚方式：移除 Modal 的交互配置，恢复默认关闭和可见开关。

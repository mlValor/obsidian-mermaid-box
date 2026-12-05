# 缺陷需求：修复 Live Preview 中画布手势被 contenteditable 祖先阻断

## 基本信息

- 日期：2026-12-05
- 负责人：Codex
- 目标版本：`0.2.0` 开发线
- 关联讨论：阅读视图可缩放/拖动，但 Live Preview 仍完全无响应

## 用户问题

Mermaid Viewer 在阅读视图内可以滚轮缩放和左键拖动，但嵌入 Live Preview 后
两种操作都无效。工具栏仍可显示，说明 Viewer 已渲染且 Controller 处于交互状态。

## 根因

Live Preview 的 Mermaid 小组件位于 CodeMirror 的
`[contenteditable="true"]` 编辑器内容中。原实现用：

```text
target.closest(blockedSelector)
```

判断事件目标是否属于链接、表单或可编辑控件。由于 `closest()` 会跨出 Viewer
一直匹配到 CodeMirror 编辑器祖先，所有图表内部事件都被误判为
“contenteditable 交互”，从而提前返回。阅读视图没有这个祖先，所以正常。

## 目标行为

- 交互目标判断只在当前 Viewer 边界内生效。
- Viewer 外部的 CodeMirror `contenteditable` 不得阻断图表手势。
- Viewer 内部真正的链接、按钮、表单和 contenteditable 仍保留原行为。
- Live Preview 中滚轮缩放、左键拖动和光标状态与阅读视图一致。

## 验收条件

- [ ] 外层 `contenteditable=true` 时，左键 pointerdown 仍能进入画布平移。
- [ ] WheelEvent 被 Viewer 处理并缩放，不滚动笔记。
- [ ] 中键仍不启动平移。
- [ ] Viewer 内部链接和控件仍被排除。

## 测试计划

- jsdom 回归测试将 Viewer 放进 contenteditable 祖先，验证左键进入 pointer-down。
- 在真实 Obsidian 调试实例中检查 DOM 祖先、监听器、PointerEvent 和 WheelEvent。
- 执行完整 build/core/Mermaid/visual-editor 门槛。

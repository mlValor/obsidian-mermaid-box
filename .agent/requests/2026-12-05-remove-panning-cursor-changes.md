# 功能需求：平移和缩放不再改变光标

## 基本信息

- 日期：2026-12-05
- 负责人：Codex
- 目标版本：`0.2.0` 开发线
- 关联讨论：用户决定不再为画布平移和缩放提供专用光标

## 目标行为

- 鼠标位于 Mermaid 画布内时始终显示普通箭头。
- 左键拖动、滚轮缩放、释放和移出 Viewer 都不切换光标。
- 不引入自定义 cursor 图片，不添加 body 级光标覆盖。
- Mermaid 链接仍显示 pointer，并能正常点击。
- 拖动期间继续阻止文本选择。

## 验收条件

- [ ] `is-pointer-down` 或 `is-dragging` 不再包含 cursor 样式。
- [ ] 自定义 cursor 变量、body panning class 和不必要测试已删除。
- [ ] pointerdown 时 SVG 计算光标仍为 `default`。
- [ ] middle button、链接和画布平移行为不变。
- [ ] 完整构建与测试通过。

## 回滚方式

- 恢复上一版 body panning class、内嵌 cursor image 和 `is-pointer-down` cursor 规则。

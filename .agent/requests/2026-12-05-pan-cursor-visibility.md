# 缺陷需求：提高平移抓取光标在明暗主题下的可见性

## 基本信息

- 日期：2026-12-05
- 负责人：Codex
- 目标版本：`0.2.0` 开发线
- 关联讨论：拖动图表时抓取光标偶尔呈白色，难以辨认

## 用户问题

按住左键平移图表时，光标有时会变成难以看清的白色图标；松开后恢复普通箭头。

## 根因

1. 旧样式只在 `.mermaid-box-viewer-viewport.is-pointer-down` 内强制
   `cursor: grabbing`。Pointer Capture 可以继续把事件路由到 Viewer，但浏览器
   的实际光标命中仍可能落到 Viewer 外的 CodeMirror 或页面元素，导致光标在拖动
   过程中回退成文本/宿主光标，表现为“有时变白”。
2. 原生 `grabbing` 位图来自操作系统/Electron 光标主题，不同主题和缩放下可能
   呈白色或低对比度，插件无法保证其视觉清晰度。

## 目标行为

- 左键按下后，整个 Obsidian 文档临时使用同一个高对比度抓取光标。
- 光标为黑色主体、白色外描边与黑色内描边，在明暗背景上都可见。
- pointerup、pointercancel、失焦、禁用和销毁后立即撤除全局光标覆盖。
- Viewer 外的 CodeMirror、侧栏和工具栏在拖动期间不切换成文本或白色光标。

## 验收条件

- [ ] pointerdown 后 `body.mermaid-box-is-panning` 存在。
- [ ] body、Viewer、CodeMirror contenteditable 的计算光标均为内嵌两色 PNG。
- [ ] PNG 在 Obsidian Electron 中可解码为 32x32。
- [ ] pointerup 后 body class 移除，光标恢复 `auto`。
- [ ] 中键和 Viewer 内部 contenteditable 仍不会启动平移。

## 风险与回滚

- 主要风险：全局光标覆盖依赖 body class，必须在所有结束路径清理。
- 回滚方式：删除 body class 与自定义 cursor 规则，恢复原生 `grabbing`。

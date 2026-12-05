# 需求：校正默认布局、指针反馈与 PNG 导出控件

## 用户问题

1. 当前 viewer 默认以 SVG 固有像素宽高显示，与 Mermaid 官方
   `useMaxWidth` 默认布局不一致。宽图会保持固有宽度并依赖水平平移，
   而不是像普通 Mermaid 块一样缩小到编辑区域宽度。
2. viewer 内空闲状态显示抓手，容易与可点击内容混淆；用户希望默认保持
   普通箭头，仅按住左键拖动时显示抓手，滚轮缩放期间显示滚动光标。
3. PNG 导出同时暴露主题和 1x/2x/3x 按钮。用户希望固定使用当前主题，
   并用 1x-5x 滑杆选择倍率。

## 期望行为

- 默认布局采用 Mermaid 官方 `width: 100%; max-width: 固有宽度` 语义：
  - 图表小于容器时保持固有比例，不放大；
  - 图表宽于容器时等比缩小到容器可用宽度；
  - viewer 高度由当前布局后的内容高度决定。
- viewer 内的空闲光标保持普通箭头。
- 左键按下后立即显示 `grabbing`，释放后恢复箭头。
- 滚轮缩放期间显示 `all-scroll`，停止滚轮后短时间恢复箭头。
- PNG 导出不再显示背景/主题选择器，始终使用当前 Obsidian 主题背景。
- PNG 倍率使用 `1` 到 `5` 的滑杆，选择后通过一个导出按钮下载。

## 非目标

- 不改变 Mermaid 源码作为唯一真源。
- 不持久化 viewer 的缩放、平移或 PNG 倍率。
- 不改变 SVG 和 Mermaid 源码复制入口。
- 不重做 Visual Mode 或结构编辑流程。

## 验收条件

- `calculateMermaidDefaultViewport()` 对宽图返回缩小后的布局，对窄图返回
  100% 固有布局。
- 默认缩放徽标保持 `100%`，1:1 仍可显示 SVG 实际像素大小。
- 自动测试覆盖默认布局、缩放锚点、PNG 1x-5x 类型与双语文案。
- `npm run build`、`npm run test:core`、`npm run test:mermaid`、
  `npm run test:visual-editor`、`git diff --check` 通过。
- 浏览器 harness 验证空闲箭头、按下抓手、滚轮光标以及 PNG 滑杆可操作性。

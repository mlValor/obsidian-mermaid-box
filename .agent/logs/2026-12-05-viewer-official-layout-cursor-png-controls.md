# 实现记录：Mermaid 官方默认布局、光标反馈与 PNG 控件

## 对应需求

- `.agent/requests/2026-12-05-viewer-official-layout-cursor-png-controls.md`

## 官方 Mermaid 默认行为核对

Mermaid 12.4 的 `calculateSvgSizeAttrs()` 在 `useMaxWidth` 开启时输出：

```text
width="100%"
style="max-width: <intrinsic-width>px"
```

因此默认展示是 `min(容器可用宽度, SVG 固有宽度)`，并按 viewBox 等比计算高度。
它在容器过窄时缩小宽图，但不会把窄图放大到容器宽度。此前的 `actual` 布局强制
使用 SVG 固有像素宽高，所以虽然缩放徽标是 100%，视觉上仍与 Obsidian/Mermaid
默认块不同。

## 改动模块

- `src/ui/viewer/viewer-state.ts`
  - 新增 `default` fit mode 和 `baseScale`。
  - 新增 `calculateMermaidDefaultViewport()`，复现 Mermaid `useMaxWidth` 语义。
  - `scale` 保持相对于 Mermaid 默认布局的用户缩放，因此初始徽标仍为 `100%`。
  - `1:1` 使用 `1 / baseScale` 恢复 SVG 固有像素；缩放锚点同时考虑 `baseScale`。
- `src/ui/viewer/viewport-controller.ts`
  - 应用 transform 时使用 `baseScale * scale`。
  - 默认/复位回到 Mermaid 布局。
  - 左键按下立即添加 `is-pointer-down`，释放时清除。
  - wheel 事件添加 `is-wheel-zooming`，180ms 无输入后清除。
- `src/ui/viewer/diagram-viewer.ts`
  - 使用官方默认布局，移除固定水平/垂直留白和旧 actual 初始布局。
  - PNG 面板移除背景/主题选择器和 1x/2x/3x 按钮。
  - 新增 1x-5x range、动态倍率标签和单一 PNG 导出按钮。
- `src/ui/export/png-export.ts`
  - `PngExportScale` 扩展为 `1 | 2 | 3 | 4 | 5`。
- `src/adapters/obsidian/diagram-surface.ts`
  - PNG 始终传入当前主题背景。
- `src/core/i18n/strings.ts`
  - 增加 Mermaid 默认状态、PNG 倍率和导出动作中英文文案，删除背景选项文案。
- `styles.css`
  - viewer 默认最小高度从 120px 降为 1px，实际高度由内容决定。
  - SVG 空闲光标改为普通箭头。
  - `is-pointer-down` 显示 `grabbing`，`is-wheel-zooming` 显示 `all-scroll`。
  - PNG select/分段按钮样式改为 range 样式。
- `scripts/core-config-tests.ts`
  - 更新官方默认宽图/窄图、fit、scale/baseScale 和 5x 双语断言。
- `dev/harness.ts`
  - 同步 PNG request、主题背景和 layout 诊断。
- `README.md`、`.agent/architecture.md`、`.agent/status.md`
  - 同步默认布局和 PNG 控件事实。
- `test-vault/visual-editor-0.2-baseline-manual.md`
  - 改写 B18-B20，并新增 B21 PNG 主题/倍率验收。

## 关键决策

- 不把 Mermaid 默认宽度缩小直接暴露成低于 100% 的缩放徽标。`scale` 表示相对
  Mermaid 默认布局的用户缩放，`baseScale` 单独保存官方宽度适配比例。
- `actual` 仍表示 SVG 固有像素大小，不复用为“复位”；避免把 100% 概念与
  Mermaid 默认布局混为一谈。
- 光标在按下时立即切换，不等待 5px 拖动阈值；阈值仍只决定何时开始平移，避免
  点击被误判为拖拽。
- PNG 不持久化倍率，每次打开默认 2x，避免新增设置字段和迁移。

## 验证

- `npm run build`：通过。
- `npm run test:core`：通过；覆盖默认宽图缩小、窄图原生尺寸、baseScale 锚点缩放和
  5x 双语文案。
- `npm run test:mermaid`：44/44 有效块通过，4/4 无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- Browser harness：
  - 320px 容器下普通竖图渲染为 `276 x 402`，`scale: 1.000`、
    `base scale: 0.767`、`fit mode: default`。
  - 宽图固有尺寸 `1208.55 x 207` 缩为 `276 x 47.27`，viewer 高度 `48`，
    与 Mermaid `max-width` 行为一致。
  - 实际按住左键时 class 为 `is-pointer-down`，光标为 `grabbing`；释放恢复
    `default`。
  - 实际滚轮时 class 为 `is-wheel-zooming`，光标为 `all-scroll`，缩放从
    `100%` 到 `200%`，停止后恢复 `default`，页面 scrollY 未变化。
  - PNG 面板不存在背景选择器，滑杆为 `min=1 max=5 step=1`；选择 5x 后成功
    导出并显示 `PNG exported at 6043 x 1035 (5x)`。

## 未验证与后续

- 尚未在真实 Obsidian 阅读视图/实时预览中对照原生 Mermaid 块的像素级布局。
- Obsidian 父级滚动容器、触控板/移动端 pinch 和真实 PNG 文件下载仍需手动回填。
- PNG 的当前主题背景来自 `readThemeBackground()`；复杂主题变量和透明壁纸场景仍需
  真机视觉检查。

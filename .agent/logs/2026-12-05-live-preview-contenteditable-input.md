# 实现记录：修复 Live Preview 画布手势被 contenteditable 祖先阻断

## 基本信息

- 日期：2026-12-05
- 关联需求：`.agent/requests/2026-12-05-live-preview-contenteditable-input.md`
- 目标版本：`0.2.0` 开发线
- 分支/提交：未提交工作树

## 真实环境诊断

通过 Obsidian 1.15.1 的本地 DevTools 协议检查了 Test 测试库：

- Live Preview Viewer 为 `is-interactive`，缩放按钮未禁用。
- `document` 上存在 MermaidBox wheel/pointer 捕获监听器。
- PointerEvent 和 WheelEvent 均实际到达 Viewer 所在 DOM。
- 事件目标是 SVG `rect`，且位于 `.mermaid-box-viewer-viewport` 内。
- 但 `rect.closest(BLOCKED_INTERACTIVE_TARGETS)` 返回了 CodeMirror 的
  `.cm-content[contenteditable=true]`，该元素是 Viewer 的外部祖先。
- 因此 `isBlockedTarget()` 对所有 Live Preview 图表事件返回 `true`：
  - pointerdown 不进入平移；
  - wheel 不进入缩放；
  - 阅读视图没有 CodeMirror contenteditable 祖先，所以正常。

## 改动模块

- `src/ui/viewer/viewport-controller.ts`
  - 为交互目标判断增加 Viewer 边界参数。
  - 只有匹配到的阻塞元素位于当前 Viewer 内时，才阻止画布手势。
  - 保持链接、按钮、表单和 Viewer 内 contenteditable 的排除行为。
- `scripts/core-config-tests.ts`
  - 将 Viewer 放入 `contenteditable=true` 的测试祖先中。
  - 验证左键仍进入 pointer-down，中键仍不进入。
- `.agent/architecture.md`、`.agent/status.md`、
  `test-vault/visual-editor-0.2-baseline-manual.md`
  - 记录 contenteditable 边界规则和真实 Live Preview 回归步骤。

## 关键决策

- 决策：将 `closest()` 结果限制在当前 `viewportElement` 内。
- 原因：`closest()` 会沿 DOM 祖先无限上溯，而 Live Preview 编辑器本身合法地
  是 contenteditable；宿主输入容器不应被当成图表内部控件。
- 替代方案：删除 `[contenteditable]` 规则。已否决，因为会破坏未来 Viewer
  内部可编辑控件的交互保护。

## 验证结果

- `npm run build`：通过。
- `npm run test:core`：通过；覆盖 contenteditable 祖先场景。
- 真实 Obsidian Live Preview：
  - 左键 pointerdown 后 `is-pointer-down=true`、光标为 `grabbing`。
  - PointerMove `(60, 40)` 后 translate 精确增加 `(60, 40)`，`fitMode=manual`。
  - pointerup 后恢复普通箭头。
  - WheelEvent 被 `preventDefault()`，缩放从 `100%` 变为 `120%`，
    CodeMirror scroller 的 `scrollTop` 不变，光标保持 `default`。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- `git diff --check`：通过，仅有工作树既有 CRLF 提示。
- 已同步到 `E:\Work\Test\.obsidian\plugins\mermaid-box`，源/目标 SHA-256 一致：
  - `main.js`：`B19946B2CFB0CD0A8754E43B8AF5385549F72EDF1D3088427434975919B42EEC`
  - `styles.css`：`A8AA01BDE854182C315A51DFA3D4724D870C9EF5CB289918D6A24B24DDC7CC66`
  - `manifest.json`：`E33ECE2A12AC7485583D986AB8760AD2376922345D54ADED2EDFEB433D5BB356`

## 未验证项

- 真实鼠标滚轮的 OS 级输入通过 DevTools Input 域未稳定产生 WheelEvent，
  因而使用页面内真实 DOM WheelEvent 验证处理链；仍需用户在实际触控板/滚轮上回填。
- Mermaid 链接点击、拖拽与 Obsidian 其他内部手势的完整组合仍需手工回归。

## 回滚说明

- 恢复无边界参数的 `closest()` 判断即可回滚本修复；不涉及持久化数据。

# 实现记录：禁用中键拖动、强化 Live Preview 手势与停靠工具栏

## 基本信息

- 日期：2026-12-05
- 关联需求：`.agent/requests/2026-12-05-viewer-input-docked-toolbar.md`
- 目标版本：`0.2.0` 开发线
- 分支/提交：未提交工作树

## 改动模块

- `src/ui/viewer/viewport-controller.ts`
  - pointer/wheel 监听从 Viewport 捕获阶段提升到 document 捕获阶段。
  - 所有 handler 先检查事件目标是否属于当前 Viewport，避免跨 Viewer 或编辑器误处理。
  - 中键在画布内被吞掉且不进入 pointer-down；只有左键进入平移。
- `styles.css`
  - Viewer 工具栏由绝对定位浮层改为常规流中的停靠行。
  - 画布从工具栏下方开始，不再覆盖节点或边。
  - 保留窄屏折叠按钮和多行换行，重叠始终为 0。
- `scripts/core-config-tests.ts`
  - 增加中键 pointerdown 不启动画布平移的 jsdom 回归检查。
- `README.md`、`.agent/architecture.md`、`.agent/status.md`、
  `test-vault/visual-editor-0.2-baseline-manual.md`
  - 同步停靠工具栏、中键策略和输入仲裁说明。

## 实现摘要

工具栏现在位于 Viewer 外壳内部的正常文档流中，因此无论阅读视图、Live Preview
还是放大模式，画布都从工具栏底边之后开始。相比悬浮方案，这会固定占用一行高度，
但不再遮挡图表，也不需要根据 hover 动态改变画布 inset 或造成布局跳动。

pointer/wheel 使用 document 捕获阶段，是因为 Live Preview 的 CodeMirror 事件
链可能早于 Viewer 局部监听看到输入。每个 Controller 只在事件目标位于自己的
Viewport 内时处理；有效画布手势才阻止继续传播。中键会被吞掉以避免浏览器自动
滚动，但不会设置 pointer-down、不会进入拖动。

## 关键决策

- 决策：选择顶部停靠工具栏，而不是继续减少悬浮层透明度。
- 原因：遮挡是空间冲突，单靠透明度不能解决可用性问题。
- 替代方案：画布外浮动控件。交互更自由，但焦点、定位和移动端成本更高。
- 风险：窄窗格工具栏可能换成两行并占用更多高度，但不覆盖绘图内容。

## 验证结果

- `npm run build`：通过。
- `npm run test:core`：通过；新增中键 pointerdown 不进入画布平移的回归检查。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- `git diff --check`：通过，仅有工作树既有 CRLF 提示。
- Browser harness：
  - 760px 附近的工作区域中，停靠工具栏高约 `41.59px`，工具栏底边与
    Viewport 顶边完全相接，重叠为 `0`。
  - 320px 窄区域中工具栏换为两行，高约 `112.59px`，仍不覆盖画布。
  - 按住中键时 `is-pointer-down=false`，`fitMode` 和 transform 不变，页面不滚动。
  - 左键拖动 `(60, 40)` CSS px 后，translate 准确增加 `(60, 40)`，`fitMode=manual`。
  - Viewer 内滚轮将缩放从 `100%` 改为 `200%`，页面 `scrollY=0`，光标保持
    `default`。
- 已同步到 `E:\Work\Test\.obsidian\plugins\mermaid-box`，源/目标 SHA-256 一致：
  - `main.js`：`DEA8DF13100CDEA4B527430AC3BEE611D47FE9ADA8FF3E611CAB19323487FF67`
  - `styles.css`：`A8AA01BDE854182C315A51DFA3D4724D870C9EF5CB289918D6A24B24DDC7CC66`
  - `manifest.json`：`E33ECE2A12AC7485583D986AB8760AD2376922345D54ADED2EDFEB433D5BB356`
- Obsidian 手动验证：待执行。

## 未验证项

- 真实 Obsidian CodeMirror 事件链和多个编辑器窗格同时打开时的输入归属。
- Mermaid 链接点击与画布拖动互斥。
- 触控板、触屏 pinch 和中键在真实桌面环境中的系统级默认行为。

## 回滚说明

- 恢复 Viewport 局部 pointer/wheel 监听。
- 恢复上一版悬浮工具栏 CSS。
- 不涉及持久化字段，回滚不需要数据迁移。

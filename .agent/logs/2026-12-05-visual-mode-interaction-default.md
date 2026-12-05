# 实现记录：Visual Mode 默认开启画布交互

## 基本信息

- 日期：2026-12-05
- 关联需求：`.agent/requests/2026-12-05-visual-mode-interaction-default.md`
- 目标版本：`0.2.0` 开发线
- 分支/提交：未提交工作树

## 改动模块

- `src/ui/viewer/diagram-viewer.ts`
  - 新增 `DiagramViewerInteractionOptions`：`enabledByDefault` 与 `showToggle`。
  - Viewer 初始化时应用默认手势状态；交互按钮可按配置隐藏。
- `src/adapters/obsidian/diagram-surface.ts`
  - 将 Viewer 交互配置透传给共享画面。
- `src/adapters/obsidian/visual-mode-modal.ts`
  - Modal 使用 `enabledByDefault: true` 和 `showToggle: false`。
- `scripts/core-config-tests.ts`
  - 新增 Visual Mode 配置回归：交互默认开启、开关隐藏、wheel 被接管、左键可进入平移。
- README、架构、状态和人工回归清单
  - 同步普通 Viewer 与 Visual Mode 的不同交互策略。

## 实现摘要

普通阅读视图和 Live Preview 继续使用“交互默认关闭、显示开关”的配置，避免用户只想
滚动 Markdown 时被图表截获。Visual Mode 是用户主动进入的专注工作区，因此打开后
立即启用普通滚轮缩放和左键拖动，并不再显示交互开关。

该状态仍然只是 Viewer 内存状态，不写入 Markdown、设置或布局元数据。关闭 Modal
后状态随 Viewer 销毁。

## 关键决策

- 决策：把“默认状态”和“是否显示开关”做成独立配置。
- 原因：Visual Mode 需要默认开启并隐藏开关，但普通 Viewer 仍需保留用户切换能力。
- 替代方案：在 Modal 创建后模拟一次按钮点击并隐藏按钮。已否决，因为依赖 UI 时序且难测试。
- 风险：Modal 内 wheel 不再滚动底层页面。这是专注工作区的预期行为。

## 验证结果

- `npm run build`：通过。
- `npm run test:core`：通过；新增 Modal 交互配置断言。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- `git diff --check`：通过，仅有工作树既有 CRLF 提示。
- 测试过程未关闭、重启或操作用户的 Obsidian 进程。
- 已同步到 `E:\Work\Test\.obsidian\plugins\mermaid-box`，源/目标 SHA-256 一致：
  - `main.js`：`732EA978D4A7A13B8CC36A8618CF0D7F25C3539868CFFBB337754D2197E487EB`
  - `styles.css`：`D93EF5709E4334A6F752959A2B7862F62CA164E1CD4D9B82D7BD41E013DED105`
  - `manifest.json`：`E33ECE2A12AC7485583D986AB8760AD2376922345D54ADED2EDFEB433D5BB356`

## 未验证项

- 真实 Obsidian Modal 内 wheel、拖动、触控和父级滚动的最终手感。

## 回滚说明

- 移除 Visual Mode Modal 的两个交互配置，恢复默认关闭和可见开关。
- 无持久化数据需要迁移。

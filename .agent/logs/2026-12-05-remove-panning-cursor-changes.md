# 实现记录：移除平移和缩放光标变化

## 基本信息

- 日期：2026-12-05
- 关联需求：`.agent/requests/2026-12-05-remove-panning-cursor-changes.md`
- 目标版本：`0.2.0` 开发线
- 分支/提交：未提交工作树

## 改动模块

- `src/ui/viewer/viewport-controller.ts`
  - 删除拖动期间给 body 添加全局光标 class 的逻辑。
  - 保留 pointer/drag 状态用于平移、阈值和测试，但不再影响光标。
- `styles.css`
  - 删除内嵌 cursor image 与 body 级 cursor 覆盖。
  - `is-pointer-down` 仅保留 `user-select: none`。
  - 画布 SVG 内非链接元素继续使用普通箭头，链接继续使用 pointer。
- `scripts/core-config-tests.ts`
  - 删除 body panning cursor class 断言，保留左右/中键手势回归。
- `README.md`、`.agent/architecture.md`、`.agent/status.md`、
  `test-vault/visual-editor-0.2-baseline-manual.md`
  - 同步“平移和缩放不改变光标”的产品行为。

## 关键决策

- 决策：完全移除画布手势光标，而不是继续调整其颜色。
- 原因：用户明确选择普通箭头，避免抓取光标在不同宿主和系统主题下产生视觉干扰。
- 风险：拖动时缺少“正在抓住”的视觉隐喻，仍可通过图形实时平移获得反馈。

## 验证结果

- `npm run build`：通过。
- `npm run test:core`：通过。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- `git diff --check`：通过，仅有工作树既有 CRLF 提示。
- Browser harness：
  - 拖动前、按住期间和释放后，body、Viewport、SVG 的计算光标均为 `default`。
  - 拖动期间 `is-pointer-down=true`，但不存在 body panning class 或自定义 cursor 变量。
  - 滚轮从 `100%` 缩放到 `200%` 时，页面不滚动，光标仍为 `default`。
- 已同步到 `E:\Work\Test\.obsidian\plugins\mermaid-box`：
  - `main.js`：`A4112C31D6B1E9091788E9F096E9448A43791575CD530F3EED066943B92F50AA`
  - `styles.css`：`11F628D3B1B8B930D2BE801126A6BC0ED55D6341B789F859BC1E2D91AE7249FB`
  - `manifest.json`：`E33ECE2A12AC7485583D986AB8760AD2376922345D54ADED2EDFEB433D5BB356`

## 回滚说明

- 恢复内嵌 cursor image 和 body panning class 即可；无持久化数据变化。

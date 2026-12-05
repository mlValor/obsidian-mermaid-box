# 实现记录：修复平移抓取光标偶发不可见

## 基本信息

- 日期：2026-12-05
- 关联需求：`.agent/requests/2026-12-05-pan-cursor-visibility.md`
- 目标版本：`0.2.0` 开发线
- 分支/提交：未提交工作树

## 改动模块

- `src/ui/viewer/viewport-controller.ts`
  - 左键 pointerdown 时在当前文档 body 上添加 `mermaid-box-is-panning`。
  - pointerup、pointercancel、blur、禁用和销毁统一走 `updateCursorState()` 清理。
  - 全局 body class 只对鼠标指针生效，触控不切换桌面光标。
- `styles.css`
  - 增加内嵌 32x32 PNG 两色抓取光标：黑色主体、白色外描边、黑色内描边。
  - body class 覆盖文档及其全部子元素，避免 Pointer Capture 跨出 Viewer 后回退为
    CodeMirror 文本光标。
- `scripts/core-config-tests.ts`
  - 验证 pointerdown 添加 body class，pointerup 和中键路径不残留。

## 关键决策

- 决策：同时使用 body 级光标覆盖和自定义两色 cursor image。
- 原因：body 级覆盖解决光标命中回退；自定义图像解决原生白色/主题相关位图
  对比度不足。只做其中一个仍可能留下不可见场景。
- 替代方案：继续使用原生 `grabbing`。已否决，因为无法控制宿主与操作系统主题。
- 替代方案：改用 `move` 或 `all-scroll`。用户已明确不喜欢滚轮时的滚动光标，
  且这些语义不如拖动画布准确。

## 验证结果

- `npm run build`：通过。
- `npm run test:core`：通过；覆盖 body class 生命周期和中键排除。
- 真实 Obsidian 1.15.1：
  - 自定义 cursor CSS 被 Electron 接受；内嵌 PNG 成功解码为 `32x32`。
  - pointerdown 后 body class 为 `true`。
  - body、Viewer 和 CodeMirror `.cm-content` 的计算 cursor 均指向同一内嵌 PNG。
  - pointerup 后 body class 为 `false`，body cursor 恢复 `auto`。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- `git diff --check`：通过，仅有工作树既有 CRLF 提示。
- 已同步到 `E:\Work\Test\.obsidian\plugins\mermaid-box`，源/目标 SHA-256 一致：
  - `main.js`：`6CD8B254CE363C79418FFBFFD9EC3BD707F3ECBB193D0853F82C635C829773FA`
  - `styles.css`：`ABF57ADFCC9C7E6E1D38741B7267079F6B675A877C1CCE8A65B37F1859366930`
  - `manifest.json`：`E33ECE2A12AC7485583D986AB8760AD2376922345D54ADED2EDFEB433D5BB356`

## 未验证项

- 不同 Windows 光标缩放级别、远程桌面和第三方光标主题下的实际像素效果。
- macOS/Linux 的 cursor image 热点与 DPI 缩放仍需真机检查。

## 回滚说明

- 删除 body class 与自定义 cursor 规则即可恢复原生 `grabbing`，无数据迁移。

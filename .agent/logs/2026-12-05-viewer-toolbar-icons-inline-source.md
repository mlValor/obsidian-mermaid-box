# 实现记录：Viewer 工具栏图标与源码原位展开

## 基本信息

- 日期：2026-12-05
- 关联需求：`.agent/requests/2026-12-05-viewer-toolbar-icons-inline-source.md`
- 目标版本：`0.2.0` 开发线
- 分支/提交：未提交工作树

## 改动模块

- `src/ui/viewer/diagram-viewer.ts`
  - Visual Mode、宽度适配和交互开关改用内联 SVG 图标。
  - 新增无依赖的 `expand`、`fit-width`、`move` 三种图标。
  - 将缩小、缩放比例、放大移动到独立缩放控制组。
- `styles.css`
  - 增加图标尺寸、图标按钮和右侧缩放胶囊样式。
  - 移动端折叠时保留缩放控制组，展开后动作按钮换行显示。
- `src/adapters/obsidian/live-preview.ts`
  - `</>` 改为折叠光标到 Mermaid source 起点，不再用整个区间触发 `scrollIntoView`。
  - 记录点击前 CodeMirror `scrollDOM.scrollTop`，在下一帧恢复，避免源码展开时跳到下方。
- `main.ts`
  - 阅读视图切换到源码时以 block 起点做最小滚动，不再居中整个源码区间。
- `src/core/i18n/strings.ts`、`src/adapters/obsidian/diagram-surface.ts`、
  `dev/harness.ts`、`scripts/core-config-tests.ts`
  - 删除不再显示的短文字标签，保留完整双语 `aria-label`。
  - 增加图标和缩放控制组 DOM 回归。

## 实现摘要

工具栏现在形成两层语义：

1. 左侧动作区：展开 Visual Mode、开启画布交互、适配宽度、`1:1`、复制、导出和源码。
2. 右侧缩放区：`-`、当前百分比、`+` 组成连续胶囊控件。

三个新增图标均为 Viewer 内部创建的原生 SVG path，不引入图标库，不读取 Obsidian
私有图标对象。按钮文本为空，但 `aria-label`、disabled、键盘焦点和 tooltip 继续
由按钮提供。

Live Preview 的源码入口不再请求 CodeMirror 把整个 Mermaid 源码区间滚动到可见区域。
它把光标放到源码起点并恢复原 `scrollTop`，从而让原代码块尽量在当前阅读位置展开。
阅读视图切换源码模式时也改用 block 起点和最小滚动。

## 关键决策

- 决策：把 `+`/`-` 从普通动作按钮移到百分比两侧。
- 原因：三者表达同一件事，即当前画布缩放；集中后比分散在按钮串中更容易扫描。
- 替代方案：保留原位只调顺序。已否决，因为缩放比例与按钮仍缺少视觉关联。
- 风险：非 Obsidian 的浏览器测试环境可能被识别为 coarse pointer，工具栏会先显示折叠态；
  折叠态仍保留缩放控制组。

## 验证结果

- `npm run build`：通过。
- `npm run test:core`：通过。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期拒绝。
- `npm run test:visual-editor`：7 fixtures、3 source variants 通过。
- `git diff --check`：通过，仅有工作树既有 CRLF 提示。
- Browser harness：
  - 展开/宽度/交互按钮的 `data-icon` 分别为 `expand`、`fit-width`、`move`。
  - 三个按钮的可见文本均为空，完整 `aria-label` 保留。
  - 缩放控制组 DOM 顺序为 `button, output, button`，显示 `- 100% +`。
  - 窄屏展开工具栏后图标清晰可见，动作按钮换行且缩放控制组保持右对齐。
- 测试过程未关闭、重启或操作用户的 Obsidian 进程。
- 已同步到 `E:\Work\Test\.obsidian\plugins\mermaid-box`，源/目标 SHA-256 一致：
  - `main.js`：`C8F21B8A905B6E59D75AFBCE7B741E929277393A7D731AA831DF5516727D481C`
  - `styles.css`：`D93EF5709E4334A6F752959A2B7862F62CA164E1CD4D9B82D7BD41E013DED105`
  - `manifest.json`：`E33ECE2A12AC7485583D986AB8760AD2376922345D54ADED2EDFEB433D5BB356`

## 未验证项

- 真实 Obsidian Live Preview 中 `</>` 的最终滚动位置，需要在用户自行重启后手动确认。
- Obsidian 各主题对内联 SVG 描边和缩放胶囊对比度的影响。

## 回滚说明

- 恢复文字按钮和原动作按钮顺序。
- 恢复 Live Preview `scrollIntoView: true` 以及阅读视图居中的源码区间滚动。
- 无持久化数据需要迁移。

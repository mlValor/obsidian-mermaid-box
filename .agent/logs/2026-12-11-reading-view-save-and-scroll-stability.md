# 实现记录：阅读视图保存回归与文档流滚动稳定性

## 基本信息

- 日期：2026-12-11
- 关联需求：`.agent/requests/2026-12-11-reading-view-save-and-scroll-stability.md`
- 目标版本：`0.3.2`（用户明确要求 patch 版本）
- 分支/提交：`main` 工作区

## 改动模块

- `src/adapters/obsidian/reading-view.ts`
- `src/core/visual-editor/block-location.ts`
- `src/core/visual-editor/fenced-source.ts`（复用现有归一化语义）
- `src/ui/viewer/viewer-state.ts`
- `src/ui/viewer/diagram-viewer.ts`
- `src/ui/viewer/viewport-controller.ts`
- `src/adapters/obsidian/live-preview.ts`
- `main.ts`
- `scripts/core-config-tests.ts`

## 实现摘要

- 阅读视图读取 `codeBlock.textContent` 后立即按 `createMermaidSourceSlice` 去掉一个结构换行，使渲染、revision 和保存事务使用同一份源码。
- 阅读视图用 `getSectionInfo().text` 和精确源码查找 block 行号；section 缺失时返回带文件路径的占位 block，而不是直接放弃。
- 新增 `locateMermaidBlockBySource()`：在笔记文本中按归一化源码唯一定位 fenced block，重复源码返回 `ambiguous_block`。
- `openVisualMode()` 和 `openSourceEditor()` 在进入前由宿主解析真实 block：优先使用精确行号，失败后用唯一源码匹配。
- 文档流自然高度布局忽略 24px 以内的宽度变化；真实 resize 仍会累计后更新。
- 移除滚轮缩放 80ms 重绘中的同步 `getBoundingClientRect()`，避免打断页面滚动。
- 实时预览在渲染完成、隐藏原生输出和销毁 widget 后调用 `EditorView.requestMeasure()`。

## 关键决策

- 决策：阅读视图源码统一走 `createMermaidSourceSlice`。
- 原因：实时预览已归一化，阅读视图未归一化会让保存事务把末尾结构换行判成源码变化。
- 替代方案：在保存层同时接受带/不带末尾换行的 source；会放宽 revision 语义，未采用。
- 风险：极少数依赖末尾空行语义的 Mermaid 源码在渲染时被去掉一个结构换行；Mermaid 语法本身忽略该换行。

- 决策：用 24px 宽度容差抑制自然高度重算。
- 原因：Obsidian 滚动条/悬停 chrome 约 15px 的宽度抖动会改变 `baseScale` 和画布高度，进而让文档滚动位置跳变。
- 替代方案：`overflow-anchor: none`；会改变浏览器滚动锚定语义，未采用。
- 风险：小于 24px 的真实连续缩放会延迟到累计阈值后更新。

## 验证结果

```text
npm run test:core             PASS
npx tsc --noEmit --skipLibCheck PASS
npm run build                 PASS
npm run test:mermaid          58/58 valid, 4/4 expected-invalid PASS
git diff --check              PASS
```

- 构建：通过。
- Mermaid 测试：通过。
- 手动验证：未完成。用户用 Esc 中止了 Obsidian 自动化操作，未能执行阅读视图滚动与保存的最终人工验证。
- 未验证项：真实 Obsidian 中滚动停止后是否仍跳位；阅读视图编辑保存后预览刷新时序。

## 遗留问题

- 若真实跳位来自 Obsidian `content-visibility` 或自定义滚动容器，需要继续在宿主环境复测。

## 2026-12-11 追加：超长画布中键自动滚动跳位

- 用户补充场景：在超长 Mermaid 画布上方按住鼠标中键向上自动滚动整个 Markdown，接近画布顶部时突然跳到画布底部。
- 追加改动：`.mermaid-box-reading-host`、`.mermaid-box-live-host`、
  `.mermaid-box-viewer`、`.mermaid-box-rendered` 设置 `overflow-anchor: none`，
  避免 Chromium 把超长画布内部节点选作滚动锚点。
- 追加改动：自然高度布局忽略滚动重挂载期间的瞬时近零宽度测量，避免画布高度
  瞬间塌缩后把文档滚动位置夹到末尾。
- `styles.css` 仅新增锚定排除规则，不改颜色、间距或交互样式。

## 2026-12-11 追加：Live Preview 跳变与滚动卡顿

- 用户确认：阅读模式滚动正常，只有编辑模式（Live Preview）的 Markdown 滚动会跳变。
- 根因假设：CodeMirror 会随视口回收/重建超高 embed block；新 surface 先以
  180px 消息高度存在，再异步变成完整图表，CM 测量到高度差后修正滚动位置。
- 同时，原实现每次 `viewportChanged` / `docViewUpdate` 都会全量扫描 widget，
  滚动时反复执行 `posAtDOM`、fence 扫描和 DOM 检查，造成卡顿。
- 改动：
  - Live Preview 缓存每个源码的 SVG 内在尺寸，widget 重挂载时先用缓存尺寸占位，
    异步渲染完成后高度不再从 0/180px 突跳到完整高度。
  - 按“编辑器实例 + block 偏移 + 主题签名 + 源码”缓存官方 Mermaid SVG；
    滚动重挂载时直接复用，不再重复执行 Mermaid render。
  - 仅在文档变化、DOM 变化和显式刷新时扫描；移除 `viewportChanged` 与
    `docViewUpdate` 的逐帧全量扫描。
  - 已绑定的 widget 在非文档变化扫描中跳过源码重解析。
- 版本：按用户明确要求推进到 `0.3.2`。这与第 9.5 条“普通小修复不单独 patch”
  存在冲突；本次按用户本次明确要求执行，发布时需使用 `0.3.2` tag 与完整标题。
- 风险：SVG 缓存上限 24 条，主题/字体签名变化会自然 miss；同一分栏使用独立
  cache scope，避免重复 SVG id。

## 2026-12-11 追加：编辑模式绘制闪烁与首次渲染跳变

- 对照结果：原生 Mermaid 在编辑模式滚动不跳；本插件会跳，并伴随一次渲染闪烁。
- 根因：首次渲染时 native 输出与新 host 同时处于文档流，host 先贡献 180px
  消息高度，随后又变成完整图表高度；CodeMirror 在两次高度之间修正滚动。
- 改动：
  - MutationObserver 改为 microtask 扫描，接管动作在浏览器绘制前完成。
  - 未命中 SVG/尺寸缓存时，host 以 `is-preparing` 绝对定位且不可见，native
    输出继续独占 block 高度；首次渲染完成后在同一任务内切换为静态 host 并隐藏
    native 输出。
  - 命中缓存时直接使用预留高度，不再出现 native + host 双高度叠加。

## 2026-12-11 追加：Live Preview 空闲预热

- 新增 `listMermaidBlocks()`，从编辑器文档文本直接列出全部 fenced Mermaid block。
- 新增 `prewarmMermaidRender()` / `prewarmObsidianMermaidRender()`：在
  `requestIdleCallback` 中提前渲染视口外的图表，写入同一份 SVG 缓存和内在尺寸缓存。
- 预热策略：优先当前视口最近的 block，最多 24 个；跳过当前可见 block（由其
  surface 负责首次渲染）；滚动期间暂停，停止 350ms 后重新计算窗口；文档或主题
  变化时取消/失效。
- 工具栏背景改为透明，并由圆角 viewer 父容器提供背景，修复浅色主题下工具栏
  左右上角的白色露底；toolbar/footer 增加与 viewer 一致的圆角。
- 新增回归：`listMermaidBlocks` 的源码/偏移顺序，以及 SVG viewBox/width-height
  内在尺寸读取。
- 性能采样命令已按用户要求删除；`prewarm` 仍是空闲期行为，不再向用户暴露
  开发期计时面板。

## 2026-12-11 追加：分批 Viewer、延迟工具栏与代码块遮罩

- 用户反馈快速拖动 Live Preview 时会短暂看到 fenced 源码。根因是滚动后
  CodeMirror 挂载多个 embed widget，原实现会在一次扫描中同步构造所有
  `ObsidianDiagramSurface` 和 `DiagramViewer`，在下一帧绘制前抢占了过多主线程时间。
- 改为两阶段接管：
  1. `scan()` 只同步建立 host、隐藏/遮盖原生输出并登记待创建 widget；
  2. 每帧最多创建一个 Viewer，后续 widget 保持高度占位，内容稍后渲染。
- 高度优先策略：
  - 命中预热尺寸或原生 SVG 内在尺寸时，立即写入 viewer 高度占位并隐藏原生输出；
  - 未命中尺寸时保留原生 embed 作为高度所有者，并用不透明遮罩覆盖源码；
  - Viewer 首次渲染完成后移除遮罩、切到静态 host，并调用 `requestMeasure()`。
- 工具栏最终保持常驻形式：用户明确反对“交互后才出现”的体验。`DiagramViewer`
  回到创建 Viewer 时同步构建工具栏，Live Preview 与其它宿主一致；高度占位重新
  包含工具栏，Viewer 出现后不再发生工具栏显隐导致的布局变化。
- 用户反馈快速拖动仍能看到纯代码文本：根因是 CodeMirror 会在 Obsidian 生成
  `.cm-embed-block` 之前短暂绘制 fenced 源码，DOM 扫描此时还没有接管对象。
- 新增 Live Preview 行装饰：当光标不在 Mermaid block 内时，给整个 fenced
  block 的源码行加 `mermaid-box-live-source-reserve`，用 `visibility: hidden`
  保留行高并隐藏原始文本；若 Obsidian 已把 embed 放进被装饰的行，embed 自身
  显式恢复可见。仅在 `.markdown-source-view.is-live-preview` 下启用，源码模式
  不受影响；光标进入 block 后立即恢复源码显示，保证可编辑。
- 取舍：分批创建 Viewer 仍保留；工具栏不再是交互触发，而是随 Viewer 常驻。

### 验证结果

```text
npm run build                 PASS
npm run test:core             PASS
npm run test:mermaid          58/58 valid, 4/4 expected-invalid PASS
npm run test:visual-editor    PASS
npm run test:release          PASS
npm run test:review           PASS
git diff --check              PASS
```

- 最新构建已同步到
  `D:\Work\WorkSpace\personal-agents\s116.scientific-space-station\Hotfix\.obsidian\plugins\mermaid-box`，
  源/目标 SHA-256 一致。
- 未验证：真实 Obsidian 中快速拖动不闪源码、编辑模式中键长距离往返和首次悬停
  创建工具栏的实际手感。

## 回滚说明

- 回退本日志对应的 `src/`、`styles.css`、`scripts/core-config-tests.ts` 和
  `.agent/` 改动；不涉及设置、持久化格式或发布标签。

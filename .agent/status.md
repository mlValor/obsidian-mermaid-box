# 当前状态

## 发布基线

- 版本：`0.1.0`
- 标签：`0.1.0`
- 提交：`c686642`
- 状态：已发布基线

## 当前发布候选

- 版本：`0.2.0`
- 标签：尚未创建
- 范围：交互画布、复制/导出、源码入口和放大查看
- 状态：发布文件与自动验证收尾中

## 当前规划

- 日期：2026-12-05
- 路线图：`.agent/requests/2026-12-03-visual-editor-0.2-0.4-roadmap.md`
- 0.2 实施计划：`.agent/requests/2026-12-03-visual-editor-0.2-implementation-plan.md`
- 架构决策：`.agent/decisions/0001-visual-editor-source-patch-architecture.md`
- 状态：`0.2.0` 范围冻结为交互画布与放大查看；结构化可视化编辑顺延到 `0.3.0`；版本发布收尾中
- 产品形态：默认 Mermaid 交互画布 + 放大查看；不采用代码/预览双栏
- 交互方向：默认画布支持平移、缩放、适配、复位、复制源码和 PNG/SVG 导出；结构编辑不在 `0.2.0` 暴露
- 架构方向：官方 Mermaid 渲染 + 自研无损源码补丁编辑器，不持久化坐标，不直接复制 GPL 实现，不以 Visimer 作为运行时依赖
- 验证方向：开发期浏览器 harness 与 Obsidian 适配层共用 core/ui；每完成一组关键能力立即做 Obsidian 薄切片验证

## 当前实施进度

- `0.2-01` 已完成：新增简单图、注释/空行、不支持结构、错误样例和 LF/CRLF/行尾空白源码变体。
- `0.2-02` 已完成：建立 `src/core/i18n`、`src/core/settings`、`src/core/renderer`；Obsidian 语言读取隔离到适配层，设置归一化和 Mermaid 配置改为纯函数。
- `0.2-03` 已完成：新增无 Obsidian 类型的 host 契约、可注入的浏览器 mock host 和 Obsidian host action 适配占位实现。
- `0.2-04` 已完成：新增共享 Mermaid 渲染队列、UI SVG 解析和浏览器 harness；实际 Chrome 验证了简单图、暗色中文 Obsidian 调色板和无效源码错误状态。
- `0.2-05` 已完成：新增无 Obsidian 依赖的 `DiagramViewer` 外壳、`fit-width`/`manual` 内存状态、容器尺寸管理和 `ResizeObserver` 销毁边界。
- `0.2-06` 已完成：新增 `ViewportController`，支持左键、触控和 Space+拖动；早期中键拖动已按后续反馈移除，中键在画布内被吞掉但不启动平移。保留 5px 阈值、grabbing 光标、点击抑制、pointercancel/失焦/销毁保护。
- `0.2-07` 已完成：统一 scale/translate 状态，缩放范围 `0.1` 至 `4`；支持滚轮鼠标锚点缩放、pinch、`+`/`-`/`0`/`1` 键盘操作、宽度适配和复位。
- `0.2-08` 已完成：加入桌面/移动端工具栏、缩放徽标、状态 footer、双语 aria-label、焦点样式、Escape/外部点击收起和移动端折叠。
- `0.2-09` 已完成：复制 Mermaid 源码；导出独立 SVG，移除交互节点、MermaidBox class/属性和视图 transform，并支持安全文件名及可读失败反馈。
- `0.2-10` 已完成并修正：导出 PNG 1x-5x，固定使用当前 Obsidian 主题背景；以清洗后的 SVG 为唯一源，转换 `foreignObject` 标签以避免 canvas tainted，并释放 Blob URL/Image/canvas。
- `0.2-11` 已完成：阅读视图和实时预览接入共享 `ObsidianDiagramSurface`；新增阅读视图适配器，实时预览使用 `editorInfoField` 在当前编辑器内定位源码；关闭开关时移除 host/守卫并恢复原生输出。真实 Obsidian 手动矩阵仍待执行。
- `0.2-12` 已完成：新增 `src/types/editor.ts` 与 `src/core/visual-editor/source-model.ts`；建立 UTF-16 源码快照、EOL/末尾换行识别、区间校验、原子补丁应用、保护片段比较和 round-trip 测试。
- `0.2-13` 已完成：新增 `src/core/visual-editor/flowchart/parser.ts` 与 `src/types/visual-operations.ts`；建立 flowchart/graph 白名单解析、节点/边/标签区间、注释与空行 trivia、保护片段，以及 `full`/`partial`/`preview`/`invalid` 稳定分类。
- `0.2-14` 已完成：新增 `src/ui/mermaid/entity-map.ts`；使用 Mermaid 12.4 的 `g.node`、`path.flowchart-link[data-id]` 和 `g.edgeLabels` 建立节点/边绑定；重复边、自环和标签可校验，身份/数量/标签不一致时整体降级。真实浏览器 harness 已观察并固化节点/边 ID 结构。
- `0.2-15` 已完成：新增 `src/types/visual-session.ts` 与 `src/core/visual-editor/session.ts`；建立工作副本、脏状态、选择、操作记录、连续输入合并、撤销/重做、保存 rebase 和销毁边界。
- `0.2-16` 已完成：新增 `src/core/visual-editor/flowchart/operations.ts`；实现节点/边标签、边类型、新增/删除节点和边、唯一 ID、隐式节点声明插入和安全行插入/删除。所有操作只生成 `SourceEdit[]`，不直接写回。
- `0.2-17` 已完成：新增 `src/types/visual-validation.ts`、`src/core/visual-editor/validation.ts`、renderer parse/validation 回调和浏览器安全 SVG 验证回调；候选源码依次经过原子补丁、白名单重解析、结构/保护片段检查、官方 Mermaid parse/render 和异步版本检查，任一失败都不调用写回。
- `0.2-18` 已完成：新增 `src/types/visual-save.ts`、`src/core/visual-editor/block-location.ts`、`src/core/visual-editor/save.ts`、Obsidian block transaction 和 save service；通过路径/源码 revision 冲突检查、官方验证、单次 `Editor.transaction` 或 `vault.process` 写回和写后重读确认，保存失败保留草稿且不改动 fence 外内容。
- `0.2-19` 部分完成：新增 `VisualModeModal`，阅读视图和实时预览通过共享 host action 打开同一个放大画布；Modal 复用平移、缩放、复制、导出和源码编辑，关闭时销毁 surface 并避免递归 Visual Mode。viewer 默认复现 Mermaid 12.4 `useMaxWidth` 布局：宽图等比缩到编辑区域宽度，窄图保持固有尺寸，画布高度随比例后的内容变化。每个 Viewer 新增本地交互开关，默认关闭：关闭时滚轮继续滚动 Markdown，左键不移动画布；开启后才启用普通滚轮锚点缩放和从节点/边/文字/空白区开始的左键拖拽，再次关闭会立即取消未完成手势。开关不持久化。工具栏空白区域、画布空闲、拖动和缩放均保持普通箭头光标；中键在交互开启时不进入平移，链接和表单控件保留原交互。`fit-width`、`1:1`、键盘和 pinch 继续保留。阅读视图和 Live Preview 共用紧凑的顶部停靠工具栏，画布从工具栏下方开始且不重叠；Live Preview 隐藏原生 `.embed-actions` 和额外顶部空间，源码入口统一为横条 `</>`。Viewer 的非按钮状态不再使用会触发黑色提示的 `title`/`aria-label`，pointer/wheel 使用 document 捕获阶段避免 CodeMirror 抢占。交互目标阻塞判断已限制在 Viewer 边界内，避免 Live Preview 外层的 CodeMirror contenteditable 误吞滚轮和拖动。画布保留键盘焦点能力，但 pointerdown 不再程序化 focus，鼠标点击不会主动产生紫色焦点框。选择、检查器、正式编辑会话和保存/取消 UI 尚未完成。
- `0.2-19` 工具栏细化：Visual Mode、宽度适配和画布交互改用内联展开/左右箭头/十字箭头图标；`-`、缩放百分比、`+` 合并为右侧缩放控制组。Live Preview 的 `</>` 改为在源码起点原位展开并恢复点击前滚动位置，阅读视图源码定位也改为 block 起点最小滚动。
- `0.2-19` Visual Mode 交互策略：放大的 Visual Mode 打开后默认启用画布平移与滚轮缩放，并隐藏交互开关；普通阅读视图和 Live Preview 仍保持默认关闭、可手动切换。
- `npm run test:core`：设置、i18n、渲染配置、host、viewer fit/zoom、源码模型补丁、流程图白名单解析、SVG 实体映射、编辑会话/撤销重做、基础操作编译、候选验证/真实 Mermaid parse/过期请求、block 定位/revision、事务保存/冲突/取消/异步会话销毁、文件名、SVG 清洗和栅格化安全转换全部通过。
- `src/core`、`src/ui` 和 `src/types` 依赖检查：Obsidian import 为 0。
- `npm run test:mermaid`：44/44 有效块通过，4/4 故意无效块按预期被拒绝。
- `npm run test:visual-editor`：7 个基线和手动清单文件、3 个源码变体通过。
- 真实 Obsidian 手动回归清单已建立，但尚未在当前环境执行，实际结果需在 Obsidian 测试库中回填。

## 版本主题

| 版本 | 主题 |
| --- | --- |
| `0.2.0` | 交互画布与放大查看：平移缩放、复制/导出、源码入口和放大 Modal |
| `0.3.0` | 安全可视化编辑 MVP：选择、标签编辑、结构增删、撤销/重做、保存/取消和冲突恢复 |
| `0.4.0` | 多图型可视化编辑：驱动与能力模型、状态图、时序图，其他图型安全降级 |

## 已实现

- 接管标准 `mermaid` 代码块
- 插件打包的官方 Mermaid 渲染
- 阅读视图接管
- 实时预览接管
- 全局渲染器开关
- 源码编辑入口
- 跟随 Obsidian 的主题和 Mermaid 官方主题
- 中英文与跟随软件语言
- 共享交互 viewer：平移、缩放、pinch、适配、复位、键盘操作
- 复制源码、SVG 导出和当前主题 PNG 1x-5x 导出
- 桌面/移动端工具栏、状态反馈和基础无障碍

## 已知限制

- 交互 viewer 已接入阅读视图和实时预览适配层；Visual Mode Modal 双入口已接线。真实 Obsidian 中的双视图行为、Modal 布局/焦点、源码定位和下载权限仍需手动回归。
- 阅读视图与 Live Preview 已共用不遮挡画布的顶部停靠工具栏；Live Preview 隐藏原生编辑按钮并统一使用横条 `</>`，但不同主题、窄窗格与触控设备的实际观感仍需真机验证。
- Mermaid 官方 `useMaxWidth` 默认布局、交互开关默认关闭、关闭时页面滚动、开启后普通滚轮缩放与左键平移、无手势光标变化、宽度适配和 PNG 1x-5x 滑杆已在 browser harness 与 core 计算中验证，但真实 Obsidian 的页面高度、父级滚动容器、主题边框和触控体验仍需手动回归。
- `main.ts`、`src/adapters/obsidian/live-preview.ts` 和 `mermaid-runtime.ts` 仍承担较多宿主/展示职责，后续按计划继续拆分。
- PNG 栅格化会把 Mermaid 的 HTML 标签转换为普通 SVG 文本；富文本标签、图标和复杂换行的像素级一致性仍需在真实图表和 Obsidian 中回归。
- SVG 实体映射已覆盖简单节点、重复边、自环和标签，但尚未实现选择 overlay 在缩放/平移后的像素级对齐；这属于 0.2-20。
- 候选验证和事务写回已接入 core/适配层；真实 Obsidian 页面中的官方 Mermaid 渲染、跨窗格定位和手动下载/保存回归仍需在测试库中执行。
- PNG 栅格化需要在更多图表类型、宽图、高图、超小图和真实 Obsidian 环境中继续验证。
- 浏览器 HTML harness 不能替代 Obsidian 的 CodeMirror、Editor.transaction、主题、下载权限和生命周期验证。
- Gate A 前不启动 Visual Mode 结构编辑 UI；Gate B 前不开放任何源码写回能力。

## 下一步

1. 完成 `0.2.0` 发布收尾：版本号、构建、自动测试、README、GitHub Release 资产和不可变标签。
2. 在 `E:\Work\Test` 中使用最终 `0.2.0` 构建做一次用户验收，重点检查阅读视图、Live Preview、放大视图、源码定位、导出和全局开关。
3. 将原 `0.2-20` 至 `0.2-25` 的选择、检查器、编辑、保存/取消、冲突、硬化与发布工作纳入 `0.3.0` 计划。
4. 每个代码步骤继续执行 `npm run build`、`npm run test:core`、`npm run test:mermaid`、`npm run test:visual-editor` 和 `git diff --check`。

# Mermaid Box

[English](README.md) | [简体中文](README.zh.md)

一个面向 Obsidian 的交互式 Mermaid 画布与源码工作区，由插件内置的官方
Mermaid 渲染器驱动。

发布历史与维护说明见 [RELEASING.md](RELEASING.md)。产品里程碑使用 `x.y`；
manifest、Git 标签与 GitHub Release 使用完全一致的 `x.y.z` 版本号。

## 工作原理

Mermaid Box 内置官方 `mermaid` npm 包，并通过两个宿主接入点渲染标准
`mermaid` 代码块：

- 阅读视图：使用排序值为 `-100` 的 Markdown 后处理器，在 Obsidian 自己的
  后处理器运行前替换内置 Mermaid 输出。
- 实时预览：使用 CodeMirror 编辑器扩展识别 Mermaid 组件，从编辑器状态读取
  fenced 源码，并呈现共享的交互界面，同时保留原生源码编辑路径。

Obsidian 1.15 通过内部 `pele` 闭包渲染 Mermaid。只替换 `window.pele` 无法拦截
上述两条代码路径，因此插件采用上面的接入方式。

- 标准 `mermaid` 代码块使用插件内置的官方 Mermaid 版本。
- 不需要自定义代码块语言。
- 全局渲染器开关会立即重绘已打开的笔记。
- 关闭开关后恢复 Obsidian 内置渲染器。
- Mermaid 图形类图表使用 Mermaid 12.4 默认的 ELK 布局。
- 阅读视图和实时预览都从同一个查看器工具栏提供 Mermaid 源码编辑；实时预览会
  隐藏 Obsidian 重复的内嵌块操作。
- 图表配色可以跟随 Obsidian 明暗主题变量、使用 Mermaid 官方自动默认值，或强制
  使用 Mermaid 12.4 暴露的任意内置主题。
- 自定义外观可以覆盖常用的流程图颜色、字体和连线标签底板，并按顺序组合多个
  vault CSS 文件与进阶 CSS。所有自定义 CSS 都限定在 `.mermaid-box-viewer`
  内；`@import` 和网络 URL 会被拒绝。级联顺序固定为：Mermaid 基础主题 → 基础
  覆盖 → CSS 文件列表顺序 → 进阶 CSS。
- 插件界面支持英文、中文或跟随 Obsidian 当前语言。
- 交互式图表表面镜像 Mermaid 默认的 `width: 100%; max-width: intrinsic
  width` 尺寸策略：宽图收缩到编辑器宽度，窄图保持原生尺寸，高度按渲染后的
  宽高比计算。每个查看器都有独立的交互开关，用于启用普通滚轮/触控板缩放和
  左键平移；默认关闭，因此滚轮仍会滚动周围笔记。适应宽度、实际大小、复制源码、
  SVG 导出以及 PNG 1x-5x 导出始终可用。画布获得焦点时，键盘缩放快捷键仍然有效。
- 阅读视图和实时预览使用同一套查看器实现；实时预览通过 `editorInfoField`
  解析当前编辑器，避免分屏时取到错误的源码文件。
- `0.3.1` 在阅读视图和实时预览中提供 Mermaid Box 视觉模式。放大视图使用固定
  高度的节点编辑画布，默认启用平移/缩放交互，并显示点阵背景。兼容的 flowchart
  会自动进入结构编辑；其他 Mermaid 图型仍停留在普通放大查看器，不会显示编辑错误。
- 视觉模式编辑围绕标准 fenced Mermaid 源码构建。固定编辑器工具栏、左侧图形库、
  可选择的 SVG 实体、右侧检查器、空白画布右键菜单、四个连线锚点以及同步的只读
  源码抽屉协同工作，不会把坐标或编辑器状态写回笔记。工具栏提供撤销/重做按钮，
  并支持 `Ctrl/Cmd+Z`、`Ctrl/Cmd+Shift+Z` 和 `Ctrl/Cmd+Y`。
- 兼容的 flowchart 会立即进入编辑状态；`Source` 按钮只负责打开或关闭底部源码
  抽屉。冗余的工具栏“创建”按钮已移除，创建入口保留在左侧图形库和空白画布
  右键菜单中。
- 兼容的 flowchart 会一直保持编辑状态，直到关闭放大面板。保存会写入当前工作
  源码并保持编辑器打开；不保存直接关闭面板会丢弃工作会话，不再出现单独的
  “取消/继续编辑”对话框。按钮操作会清除当前画布选择，确保检查器始终对应明确的
  当前目标。`Delete`/`Backspace` 删除当前实体；左侧图形库、右侧检查器和底部
  源码抽屉都可以在限定范围内拖动调整大小。
- 连线检查器使用全局解析边索引，因此重复边和 self-loop 都可以选择、设置样式和
  删除。把锚点拖回起点可以创建 self-loop。线条和 marker 控件使用紧凑的符号
  下拉框，而不是一整排按钮。当起点 marker 非空时，起点和终点 marker 会成对
  使用，因为 Mermaid 12.4 只为同类型双端连接保留起点 marker。仅设置终点的
  箭头、圆点和交叉仍可独立配置。
- 一级分组在悬停/选中节点时显示成员拖拽柄。把节点拖到分组上可加入分组，拖到
  空白画布可移出分组，也可以直接拖到另一个分组。虚线节点 ghost 和 grabbing
  光标会让当前拖拽可见。结构编辑后重新渲染以及切换源码抽屉时，会保留当前缩放、
  fit 模式和平移。
- 分组背景保持可选中，同时不会覆盖 Mermaid 标题。命中测试通过显式层级遵循
  节点 > 连线 > 分组优先级，因此节点和跨组连线始终位于分组背景之上并可选择。
- 放大 Modal 的标题栏可以拖动，且不会改变图表相机。Mermaid 渲染错误提供复制
  完整错误文本的操作。
- 查看器和视觉编辑器工具栏共享一个本地点阵背景开关。点阵只属于展示状态：不会
  写入 Markdown，也不会改变相机状态。画布右键菜单提供复制（Mermaid 源码或 2×
  PNG 图片）、下载（PNG、SVG、MMD）、创建和重置视图。普通导出菜单也提供 MMD，
  并原样下载当前源码。
- 0.3 编辑器覆盖经典 bracket 节点形状，以及 Mermaid 12.4 公开的 53 个 metadata
  shape short name、实线/点线/粗线、Mermaid 支持的全部端点 marker、标签、链式
  连线、一级分组，并对受保护或不支持的语法安全降级为只读。Mermaid flowchart
  除无 marker、箭头、圆点和交叉外没有额外可见 marker 词汇；draw.io 专属 marker
  需要非标准渲染，因此有意不写入 Mermaid 源码。其不可见的 `~~~` 连线只用于
  布局，没有可选择的可见 SVG path。`config.layout` 等 Mermaid YAML frontmatter
  会被保留。图级检查器可以在 Mermaid 默认 ELK 和 Dagre 之间切换，并把选择写入
  图表级 `config.layout`。Mermaid 12.4 默认使用 ELK，而 ELK 忽略
  `flowchart.curve`，因此未显式设置布局或显式使用 ELK 时，curve 控件会禁用并
  显示说明；选择 Dagre 后即可启用。curve 编辑只能插入、更新或移除
  `config.flowchart.curve`，不会改动其他 frontmatter。中文选项标签会在括号中
  包含英文配置值。节点、连线和分组的填充/描边/文字颜色以及线宽可以通过标准
  `style`/`linkStyle` 语句编辑，包括 `linkStyle default` 继承。节点和分组 ID
  可编辑；节点 ID 改名会在一个撤销步骤中更新声明、引用、边端点、style target
  和已解析的 `class` 引用。`classDef` 仍受保护。全局“图表配色”设置与源码
  样式相互独立。
- 每次改动都会重新按本地白名单解析，由内置官方 Mermaid 渲染器渲染，检查源码
  版本冲突，并通过一次编辑器事务或原子 vault 更新写入。
- 交互模型曾参考 Merlay 和 draw.io 的选择、检查器切换、图形库位置和连线拖拽
  人体工学。没有复制第三方实现；Mermaid 源码补丁仍是唯一持久化路径。
- 阅读视图和实时预览共享一个紧凑的停靠工具栏。实时预览会移除原生内嵌块编辑
  操作，并把 `</>` 保留给 Mermaid 源码。
- 查看器操作使用紧凑的内联图标表示放大、适应宽度和平移/缩放；`-`、实时百分比
  和 `+` 组成一个右对齐的缩放控件。
- `</>` 操作会在实时预览的原始位置打开 Mermaid 源码，不会强制把代码块滚动到底部。
- 画布目标过滤限制在查看器自身范围内，因此 CodeMirror 外层的 `contenteditable`
  祖先不会阻止指针拖动或滚轮缩放。
- 按住鼠标左键或滚轮键都可以平移交互画布；滚轮键的浏览器自动滚动手势会被抑制。
- 画布悬停、拖动和滚轮缩放保持普通箭头光标；Mermaid 链接保留 pointer 光标。

## 环境要求

- Obsidian 桌面版 1.8.7 或更高版本
- Node.js 22.12 或更高版本（CI 和 Release 使用 Node 24 LTS）
- npm

## 安装依赖

```powershell
npm install
```

## 开发

```powershell
npm run dev
```

保持该进程运行。`main.ts` 变化时，Esbuild 会重新构建 `main.js`。

把开发构建放入测试库：

```text
TestVault/.obsidian/plugins/mermaid-box/
```

每次构建后把以下文件复制到该目录：

- `main.js`
- `manifest.json`
- `styles.css`

然后在 Obsidian 中启用插件：

```text
Settings -> Community plugins -> Turn off restricted mode -> Enable Mermaid Box
```

使用 `Ctrl+Shift+I` 打开 Obsidian 开发者工具检查错误。

## 浏览器 Harness

```powershell
npm run dev:harness
```

打开 `http://127.0.0.1:4173/`。Harness 使用内置 Mermaid 12.4 包、共享核心渲染器
配置、共享 SVG 解析器和共享 `DiagramViewer` 外壳进行渲染。它提供 fixture 选择、
源码编辑、明暗与语言切换、响应式容器控制、启用画布交互后的图表元素左键平移、
忽略中键拖动的普通滚轮指针锚定缩放、适应宽度/重置控件、键盘缩放快捷键、
复制源码、SVG 导出、使用当前主题背景的 PNG 1x-5x 导出、SVG 实体映射诊断、
布局与 observer 诊断、生命周期循环、经典与全部形状 fixture、边预设、分组、
样式与受保护语法 fixture，以及 mock 宿主操作。

可选查询参数让无头检查可重复：

```text
?fixture=comments&theme=dark&language=zh&colors=obsidian&width=760
?fixture=wide&width=320&lifecycle=20
```

`width` 控制渲染容器宽度，范围为 320 到 1200 CSS 像素。`lifecycle` 会在首次
渲染后重复挂载和销毁查看器，然后检查是否恰好保留一个 resize observer。Harness
仅用于开发，不属于生产插件包。

开发包写入被忽略的 `dev-dist/` 输出，不会被生产 `main.ts` 入口导入。

## 构建与测试

```powershell
npm run build
npm run test:core
npm run test:mermaid
npm run test:visual-editor
npm run test:release
npm run test:review
```

`npm run test:core` 检查设置归一化、双语词典一致性、语言解析、纯 Mermaid
渲染器配置、宿主契约、查看器 Mermaid 默认/fit-width/缩放计算、交互开关输入
路由、非按钮 tooltip 回归、源码快照/编辑范围不变量、flowchart 白名单解析与
兼容性分类、全部经典节点形状、边 marker 与标签、一级分组、受保护 class 语句、
SVG 实体映射、视觉编辑器 session 与多选撤销/重做、源码操作、大图分级、DOM
视觉模式工作区流程、块定位/替换、事务保存协调、导出文件名安全、SVG 清理，
以及无需加载 Obsidian 的 rasterization-safe PNG 导出使用的
foreignObject-to-text 转换。

`npm run test:mermaid` 使用内置官方 Mermaid 包解析 `test-vault/` 下的每个
Mermaid 代码块。带 `<!-- mermaid-box-test: expected-invalid -->` 标记的笔记
会被断言为失败，而不是当作回归。测试集还包含复杂 Flowchart、Grid Layout、
UML、chart、beta 和 railroad 模板。

`npm run test:visual-editor` 验证 0.2 查看 fixture、0.3 形状、全部形状、边、
分组、样式和受保护语法 fixture、LF/CRLF/尾随空白源码变体，以及生成的
50/150/300 节点性能源码。`test-vault/visual-editor-0.2-baseline-manual.md` 和
`test-vault/visual-editor-0.3-manual.md` 中的手动清单覆盖 Node 测试运行器无法
证明的 Obsidian 行为。

`npm run test:release` 校验 package、manifest、versions 和发布文件。
`npm run test:review` 校验 Obsidian 审核门槛，包括 CSS 禁用特性、静态设置标题、
`execCommand`、动态执行、`builtin-modules` 和 Release 标题版本。

`main.js` 由 esbuild 生成，并被 Git 有意忽略。发布插件时把它附加到 GitHub
Release。

## 设置

- `Use bundled official Mermaid renderer globally`：默认启用。关闭后恢复
  Obsidian 内置 Mermaid 渲染器。
- `Diagram colors`：
  - `Follow Obsidian` 使用当前 Obsidian 明暗配色。
  - `Official Mermaid default` 使用 Mermaid 12.4 官方明暗主题。
  - `Default`、`Dark`、`Forest`、`Neutral`、`Base`、`Neo`、`Neo Dark`、
    `Redux`、`Redux Dark`、`Redux Color` 和 `Redux Dark Color` 强制使用对应的
    Mermaid 12.4 内置主题。
- `自定义外观`：
  - 基础覆盖包含连线标签背景、连线/节点颜色、节点文字、字体、字号和默认点阵
    网格。
  - CSS 文件从当前 vault 选择，按列表顺序生效，并在修改、重命名或删除后自动
    刷新。
  - 进阶 CSS 是最后一层级联，支持 CSS nesting。
  - 级联顺序固定为：Mermaid 基础主题 → 基础覆盖 → CSS 文件列表顺序 → 进阶
    CSS。所有自定义 CSS 都限定在 `.mermaid-box-viewer` 内，不会影响 Obsidian
    其他界面。
  - `@import`、`url()`、`expression()`、`javascript:`、`behavior`、
    `-moz-binding`、`!important`，以及 `@media`、`@supports`、`@container`
    之外的其他 at-rule 会被拒绝；被拒绝的来源完全跳过。
  - CSS 只改变绘制，不改变 Mermaid 计算出的布局坐标。修改基础覆盖中的字体或
    字号会触发完整重新渲染。
  - 0.4.0 中 CSS 文件和进阶 CSS 只影响预览；导出的 SVG/PNG 可能不包含这些
    规则。基础字体设置和主题变量仍可能被 Mermaid 写入导出 SVG。
- `Enable Visual Mode diagram editing`：自动在视觉模式编辑器中打开兼容的
  flowchart。关闭后所有图型仍可使用放大只读查看器。
- `Language`：默认跟随 Obsidian，可覆盖为英文或中文。
- `Show startup notice`：插件加载时显示当前 Mermaid 版本。

## 项目结构

```text
manifest.json            Obsidian 插件元数据
main.ts                  插件入口、设置界面和生命周期组装
i18n.ts                  已迁移 i18n 模块的兼容桶文件
mermaid-runtime.ts       Obsidian Mermaid 适配器的兼容桶文件
src/core/                纯 i18n、设置、外观 CSS、渲染器、源码编辑模型、flowchart 解析器、会话、操作、校验和保存协调
src/ui/                  纯 DOM Mermaid 渲染器、SVG 映射、DiagramViewer、视口控制、视觉模式编辑器和导出
src/adapters/obsidian/   Obsidian CSS/主题运行时、自定义外观文件、阅读/实时视图、共享表面、宿主操作、块事务、保存服务和语言适配器
src/adapters/browser/    开发 Harness 的浏览器侧 mock 宿主
src/types/               不依赖 Obsidian 类型的共享宿主、源码编辑器、视觉会话、视觉操作、校验和保存契约
dev/                     仅开发使用的浏览器 Harness
styles.css               插件样式
scripts/                 Mermaid、核心配置、Harness 和视觉基线工具
test-vault/              Mermaid 与手动回归 fixture
esbuild.config.mjs       构建配置
version-bump.mjs         保持 manifest/版本元数据同步
versions.json            每个插件版本对应的最低应用版本
```

## 发布清单

1. 如有需要，更新 `minAppVersion`。
2. 运行 `npm version minor`（审核修复可使用 `npm version patch`）。
3. 运行完整构建和测试套件。
4. 推送版本提交和不可变版本标签。
5. 创建包含 `main.js`、`manifest.json` 和 `styles.css` 的 GitHub Release。
6. 不要把该 Obsidian 插件发布到 GitHub Packages。

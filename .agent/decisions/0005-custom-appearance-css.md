# ADR 0005：自定义外观与 vault CSS 覆盖

- 状态：已接受
- 日期：2026-12-14
- 决策者：MermaidBox 维护者

## 背景

MermaidBox 使用插件打包的官方 Mermaid 渲染器。用户需要调整连线标签底板、
节点与连线颜色、字体和箭头等外观，并希望复用 vault 中已有的 CSS 文件。
该能力不能污染 Obsidian UI，不能依赖外部网络资源，也不能改变 Mermaid 源码
这一唯一真源。

## 决策

- 设置中新增单一 `appearance` 对象，包含基础覆盖、有序 CSS 文件引用和进阶
  CSS。设置仍由 `MermaidBoxSettings` 持有，controller 只保留可重建的运行时缓存。
- 所有来源按“基础覆盖 → CSS 文件列表顺序 → 进阶 CSS”组合，并统一包在
  `.mermaid-box-viewer.mermaid-box-viewer` 作用域内。
- Mermaid 12.4 生成的 SVG 内嵌 `<style>` 使用带图 ID 的选择器（如
  `#diagram .flowchart-link`），class 作用域的特异性不足以覆盖。导入 SVG 时把
  这些直接 `<style>` 中选择器位置的 `#diagram` 改写为 `:where(#diagram)[id]`：
  `:where()` 保留按图隔离并去除 ID 特异性，`[id]` 补回一层 class 级权重。
  Mermaid 规则因此仍高于 Obsidian 默认规则（如 `.markdown-rendered p`，同等
  特异性下内嵌样式靠后），而 `.mermaid-box-viewer.mermaid-box-viewer` 作用域内
  的自定义 CSS 再高一层，无需生成 `!important`，也不改写用户选择器。
- CSS 文件通过 `vault.adapter` 读取，使用 vault 相对路径；拒绝绝对路径、URL、
  `..` 和非 `.css` 扩展名。
- 安全策略为整源拒绝：命中 `@import`、`url()`、网络图片函数、`expression()`、
  `javascript:`、`behavior`、`-moz-binding`、`!important` 或不允许的 at-rule
  时，该文件或进阶文本框完全不注入，其他来源继续生效。
- 单文件限制 200 KiB，进阶文本限制 100 KiB；生效总量按最终编译后的带作用域
  CSS 字节数计算，上限 1 MiB。超出时跳过该来源并显示状态，其他来源继续生效。
- 单个 controller 拥有唯一的 `<style>` 节点，只使用 `textContent`。渲染器关闭
  或插件卸载时移除该节点。
- 关闭或卸载插件时，若进阶 CSS 处于防抖待保存状态，controller 先同步更新
  内存设置并尽力发起一次保存，然后立即销毁计时器、监听器和 `<style>`；卸载后
  不再允许异步回调重新注入样式。
- 字体族和字号进入 Mermaid 配置并触发重新渲染；其他颜色和底板优先走作用域
  CSS。`obsidian` 和显式 Mermaid 主题可额外合并安全的 `themeVariables`，
  `official` 无显式主题时只走 CSS，避免改变官方配色语义。
- 0.4.0 不将 CSS 文件或进阶 CSS 内联进 SVG/PNG 导出；该限制必须在设置页和
  README 中说明。

## 备选方案

### 方案 A：直接拼接用户 CSS 到全局 style

- 优点：实现简单，支持任意 CSS。
- 缺点：会污染 Obsidian UI；难以审查；无法安全支持多来源级联。

### 方案 B：引入 PostCSS 或完整 CSS AST

- 优点：可做更精细的选择器转换和错误定位。
- 缺点：新增依赖和体积，移动端行为仍需验证，超出 0.4.0 需求。

### 方案 C：每个 viewer 创建独立 style 节点

- 优点：生命周期与 viewer 强绑定。
- 缺点：重复解析相同 CSS，多图页面开销高，热更新难度更大。

## 影响

- 架构影响：纯组合与安全扫描位于 `src/core/appearance/`；Obsidian 文件监听、
  controller 和设置 UI 位于适配层；样式节点位于纯 DOM UI 层。
- 兼容性影响：旧设置归一化后自动获得默认外观；关闭全局渲染器后不保留自定义
  style 节点。
- 测试影响：需要覆盖安全 bypass、级联顺序、大小限制、样式节点单例、grid
  override、渲染配置语义、Mermaid SVG 选择器特异性降级与幂等性以及连线/箭头/
  标签底板覆盖。
- 兼容性影响：Mermaid 内嵌样式从 ID 级降为“一层 class + 内部选择器”，仍高于
  Obsidian 内置默认规则（`app.css` 中相关规则最高为 `.markdown-rendered p`；
  同等特异性下内嵌样式靠后胜出）。改写后的导出 SVG 只依赖自身 `id` 属性，
  不依赖 viewer 祖先，仍可独立渲染。
- 验收教训（2026-12-17）：最初把 Mermaid 内嵌样式整体包进
  `@layer mermaid-box-base`，导致 Obsidian 的 unlayered `.markdown-rendered p`
  外边距规则压过 Mermaid 的 `p { margin: 0 }`，`foreignObject` 标签文字被裁切。
  该方案已撤销，不再使用 CSS cascade layer。
- 发布影响：自定义 CSS 预览与导出存在已知差异，必须写入 Release notes 和
  实现日志。

## 后续行动

- 评估 `export-css` 管线，将可转换的 CSS 内联进独立 SVG。
- 如需 profile、按笔记切换或 snippets 快捷入口，另立需求与 ADR。
- 在真实 Obsidian 中完成文件热更新、重命名、删除、移动端和卸载手动矩阵。

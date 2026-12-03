# MermaidBox 架构说明

## 1. 当前 0.1.0 结构

```text
main.ts
  插件入口、设置、阅读视图代码块处理、工作区刷新和设置页

live-preview.ts
  CodeMirror 实时预览接管、代码块源码定位和编辑入口

mermaid-runtime.ts
  官方 Mermaid 初始化、SVG 渲染和主题映射

i18n.ts
  中英文词典与语言选择

styles.css
  阅读视图、实时预览和错误状态样式

scripts/validate-mermaid-tests.mjs
  test-vault 中 Mermaid 代码块解析验证
```

### 当前数据流

1. Obsidian 打开标准 `mermaid` fenced code block。
2. 阅读视图 post-processor 或实时预览 CodeMirror 扩展识别该代码块。
3. 适配代码从 Markdown 源读取 Mermaid 文本。
4. `mermaid-runtime.ts` 使用打包的官方 Mermaid 生成 SVG。
5. 替换渲染输出，同时保留源码编辑入口和错误降级。
6. 设置中的全局开关关闭时，插件停止接管，Obsidian 恢复默认渲染。

## 2. 必须保持的宿主边界

当前扁平文件是 0.1.0 的兼容基线。后续新增复杂能力时，不得继续扩大“一个文件同时处理 Obsidian、DOM、渲染和业务状态”的模式。

目标结构：

```text
src/
├── core/
│   ├── renderer/          Mermaid 渲染与 SVG 规范化
│   ├── settings/          设置模型、默认值和迁移
│   ├── theme/             纯数据主题解析
│   └── i18n/              文案和语言解析
├── ui/                    原生 DOM 组件、工具栏、弹窗和交互状态
├── adapters/obsidian/     Obsidian 生命周期、编辑器、工作区和设置页
├── types/                 层间接口
└── main.ts                最小组装入口
```

### 依赖方向

```text
main -> adapters -> core
                  -> types
main -> ui       -> types
core -> types
adapters -> types
```

禁止反向依赖：

- `core` 不得依赖 `ui` 或 `adapters`
- `ui` 不得依赖 `adapters` 或 `obsidian`
- `adapters` 不得要求 `core` 读取 Obsidian 对象

### 数据传递

- 核心层输入：字符串、普通对象、只读配置、`AbortSignal` 或显式回调。
- 适配层负责将 Obsidian 的 CSS 变量、编辑器位置和文件状态转换为普通数据。
- UI 层通过回调请求编辑源码、保存设置或关闭弹窗，不直接访问笔记。

## 3. 渲染与实时预览

- 阅读视图和实时预览必须共享同一套 Mermaid 渲染配置，避免两种视图颜色或布局不一致。
- 渲染器必须区分每次渲染任务；新任务开始时使旧任务失效。
- SVG 进入 DOM 前必须按安全规则解析和清理。
- 实时预览必须继续保留源码编辑入口。
- 插件关闭全局接管后，任何替换节点和守卫样式都必须撤除。

## 4. 设置模型

设置模型必须满足：

- 有明确默认值
- 有权威内存实例
- 从 `data.json` 读取后进行未知值归一化
- 保存失败可观察
- 修改后可通知已打开视图刷新

推荐的设置分组：

```text
renderer.enabled
renderer.themeMode
ui.language
ui.showStartupNotice
```

设置字段不得散落在多个模块中各自持久化。

## 5. 错误模型

渲染错误分为：

- 源码语法错误
- Mermaid 初始化错误
- SVG 转换错误
- Obsidian 宿主接入失败

错误展示必须可读、可关闭或可重试，并且不得清空源码。技术细节可输出到控制台，但用户界面文案必须经过 i18n。
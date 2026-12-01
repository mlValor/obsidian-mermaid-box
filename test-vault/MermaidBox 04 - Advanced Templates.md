# MermaidBox 测试 04 - 高级与 Beta 模板

> 这一页覆盖 Mermaid 12.4.0 中其余内置图种，并给每个模板准备一个可读的复杂案例。
> 所有代码块都使用标准 `mermaid` 语言，测试脚本会逐个调用官方 `mermaid.parse()`。

## 1. Mindmap：项目能力地图

```mermaid
mindmap
  root((MermaidBox<br/>12.4.0))
    Rendering
      Official Mermaid
        ELK default
        redux-color + neo
        Strict SVG output
      Obsidian host
        Reading view
        Live preview
        Source edit action
    Theme
      Follow Obsidian
        Light palette
        Dark palette
        Accent fallback
      Mermaid default
        Light redux
        Dark redux
    Testing
      Flowchart
      Grid layout
      UML
      Charts
      Beta templates
```

## 2. Architecture Beta：边缘、服务、分组与汇合点

```mermaid
architecture-beta
  group edge(cloud)[Edge]
  group app(server)[Application]
  group data(database)[Data]

  service cdn(internet)[CDN] in edge
  service gateway(server)[API Gateway] in edge
  service api(server)[Render API] in app
  service worker(server)[Render Worker] in app
  service cache(disk)[Render Cache] in app
  service primary(database)[Primary DB] in data
  service replica(database)[Read Replica] in data

  junction fanout in app
  junction merge in data

  cdn:R -- L:gateway
  gateway:B -- T:api
  api:R -- L:fanout
  fanout:R -- L:worker
  fanout:B -- T:cache
  worker:B -- T:merge
  cache:B -- T:merge
  merge:R -- L:primary
  merge:R -- L:replica
```

## 3. C4 Context：Obsidian 中的 MermaidBox 系统边界

```mermaid
C4Context
  title MermaidBox 在 Obsidian 中的系统上下文

  Enterprise_Boundary(vault, "用户工作区") {
    Person(reader, "笔记作者", "编写和阅读 Mermaid 图表")
    System(obsidian, "Obsidian", "Markdown 编辑器与插件宿主")
    System_Boundary(plugin, "MermaidBox") {
      System(renderer, "官方 Mermaid 渲染器", "打包 Mermaid 12.4.0")
      SystemDb(cache, "渲染缓存与设置", "保存插件设置与缓存状态")
    }
  }

  System_Ext(mermaidDocs, "Mermaid 官方文档", "提供语法与主题规范")

  Rel(reader, obsidian, "编辑笔记")
  Rel(obsidian, renderer, "在阅读视图和实时预览中渲染")
  Rel(renderer, cache, "读取主题与设置")
  Rel(renderer, mermaidDocs, "遵循官方语法与默认值")
  Rel(reader, renderer, "查看右侧源码编辑入口")
```

## 4. Event Modeling：渲染与主题刷新链路

```mermaid
eventmodeling
  tf 01 ui EditorUI
  tf 02 cmd RenderDiagram
  tf 03 evt DiagramRendered
  tf 04 rmo PreviewState ->> 03
  rf 05 evt ThemeChanged
  tf 06 pcr ThemeObserver ->> 05
  tf 07 cmd RefreshDiagrams ->> 05
  tf 08 evt DiagramsRefreshed
  tf 09 ui EditorUI ->> 08
```

## 5. Venn Beta：能力重叠

```mermaid
venn-beta
  title "MermaidBox 能力重叠"
  set Render["官方渲染"]:24
  set Theme["Obsidian 主题"]:20
  set Live["实时预览"]:18
  union Render,Theme["主题一致"]:8
  union Render,Live["即时反馈"]:7
  union Theme,Live["明暗切换"]:6
  union Render,Theme,Live["完整体验"]:4
```

## 6. Ishikawa：渲染失败根因分析

```mermaid
ishikawa-beta
  Mermaid 图表渲染失败
  Process
    前端配置覆盖了主题
    首次渲染尚未完成
    缓存仍持有旧 SVG
  User
    切换插件设置过快
    在编辑过程中触发重绘
  Tooling
    Mermaid 版本不匹配
    Obsidian 内置渲染器仍在输出
    CSS 选择器误隐藏操作按钮
  Environment
    深色主题变量缺失
    社区主题覆盖了 CSS 变量
    窗口缩放后布局未更新
```

## 7. Wardley Beta：插件平台演进路线

```mermaid
wardley-beta
  title MermaidBox 平台策略
  size [1100, 720]

  evolution Genesis@0.25 -> Custom@0.5 -> Product@0.75 -> Commodity@1.0

  anchor Reader [0.92, 0.94]

  component "Obsidian Editor" [0.84, 0.86] (build)
  component "MermaidBox UI" [0.78, 0.72] (build)
  component "Official Renderer" [0.72, 0.62] (buy)
  component "Theme Adapter" [0.66, 0.55] (build)
  component "Render Cache" [0.55, 0.48] (buy)
  component "Obsidian API" [0.42, 0.82] (market)
  component "Mermaid Runtime" [0.34, 0.70] (buy)
  component "File System" [0.18, 0.92] (market)

  Reader -> "Obsidian Editor"
  "Obsidian Editor" -> "MermaidBox UI"
  "MermaidBox UI" -> "Official Renderer"
  "MermaidBox UI" -> "Theme Adapter"
  "Official Renderer" -> "Render Cache"
  "Official Renderer" -> "Mermaid Runtime"
  "Obsidian Editor" -> "Obsidian API"
  "Obsidian API" -> "File System"

  evolve "Official Renderer" 0.82
  evolve "Theme Adapter" 0.74
  evolve "Render Cache" 0.68

  accelerator "Official Mermaid releases" [0.72, 0.30]
  deaccelerator "Obsidian private DOM changes" [0.48, 0.38]

  annotations [0.10, 0.20]
  annotation 1,[0.82, 0.84] "编辑体验"
  annotation 2,[0.70, 0.60] "核心渲染层"
  annotation 3,[0.34, 0.70] "上游依赖"

  note "优先保持官方渲染行为" [0.70, 0.90]
  note "主题适配是差异化能力" [0.60, 0.48]
```

## 8. Cynefin Beta：故障响应决策域

```mermaid
cynefin-beta
  title 渲染故障响应

  complex
    "调查 CSS 覆盖链路"
    "运行多主题回归"
    "收集社区主题样本"

  complicated
    "分析 Mermaid 配置合并"
    "检查 SVG 尺寸与布局"
    "对比官方默认输出"

  clear
    "重启 Obsidian"
    "重新加载 MermaidBox"
    "恢复默认配色"

  chaotic
    "立即回退到内置渲染器"
    "关闭故障主题"
    "发布紧急修复版本"

  confusion
    "尚未复现的社区报告"

  complex --> complicated : "模式已确认"
  complicated --> clear : "形成标准修复"
  clear --> chaotic : "修复引发回归"
  chaotic --> complex : "服务已稳定"
```

## 9. TreeView Beta：插件目录结构

```mermaid
treeView-beta
  obsidian-mermaid-box/
    src/
      main.ts :::highlight ## 插件入口与设置
      live-preview.ts ## 实时预览接管
      mermaid-runtime.ts ## 官方 Mermaid 与主题适配
      i18n.ts ## 中英文文案
    test-vault/
      "MermaidBox 01 - Flowchart ELK Grid.md"
      "MermaidBox 02 - Core Diagrams.md"
      "MermaidBox 03 - Charts and Flows.md"
      "MermaidBox 04 - Advanced Templates.md"
    scripts/
      validate-mermaid-tests.mjs ## 全量语法检查
    manifest.json
    package.json
    README.md
```

## 10. Agentflow：渲染、主题与回归代理

```mermaid
agentflow TB
  connector llm["LLM API"]
  llm@{ protocol: "http", endpoint: "https://api.example.com/chat" }

  flow mermaidbox_team["MermaidBox Delivery Team"]
    request["用户反馈"]@{ shape: input, value: "按钮消失且主题偏紫" }

    flow renderer_agent["渲染代理"]
      inspect["inspect_widget"]@{ shape: tool, params: "source :: String", returns: "WidgetState" }
      render["render_with_mermaid"]@{ shape: tool, connectorRef: "llm.chat", returns: "SVG" }
      verify["SVG 与事件绑定正常?"]@{ shape: decision }
      request --> inspect --> render --> verify
    end
    renderer_agent@{ instruction: "保持 Obsidian 原生编辑入口，同时使用官方 Mermaid。" }

    flow theme_agent["主题代理"]
      observe["read_obsidian_tokens"]@{ shape: tool, returns: "Palette" }
      map["map_theme_variables"]@{ shape: task }
      preview["preview_light_dark"]@{ shape: task }
      observe --> map --> preview
    end

    flow quality_agent["质量代理"]
      parse["parse_all_templates"]@{ shape: tool, returns: "ParseReport" }
      build["build_plugin"]@{ shape: tool, returns: "BundleReport" }
      audit["检查源码编辑按钮"]@{ shape: decision }
      parse --> build --> audit
    end

    renderer_agent --> theme_agent
    theme_agent --> quality_agent
  end
```

## 11. Info

```mermaid
info
```

## 12. Railroad EBNF：Mermaid Fence 语法

```mermaid
railroad-ebnf-beta
  title "Mermaid Fence Grammar"

  document = block* ;
  block = fence opening_line* closing_fence ;
  fence = "mermaid-fence" newline ;
  opening_line = text newline ;
  closing_fence = "fence-close" newline? ;
  text = ? any character except newline ? ;
  newline = "\n" ;
```

## 13. Railroad ABNF：主题变量名

```mermaid
railroad-abnf-beta
  title "Theme Variable Grammar"

  variable = prefix 1*( ALPHA / DIGIT / "-" ) ;
  prefix = "--" ;
```

## 14. Railroad PEG：实时预览编辑入口

```mermaid
railroad-peg-beta
  title "Live Preview Action Grammar"

  widget <- host ( action / source )* ;
  host <- "mermaid-box-live-host" ;
  action <- "embed-actions" / "edit-block-button" ;
  source <- "mermaid" / "mermaid-wrapper" ;
```

## 15. Railroad IR：复杂表达式

```mermaid
railroad-beta
  title "Expression Grammar"

  expression = sequence(
    nonterminal("term"),
    zeroOrMore(sequence(
      choice(terminal("+"), terminal("-")),
      nonterminal("term")
    ))
  ) ;
  term = sequence(
    nonterminal("factor"),
    zeroOrMore(sequence(
      choice(terminal("*"), terminal("/")),
      nonterminal("factor")
    ))
  ) ;
  factor = choice(
    nonterminal("number"),
    sequence(terminal("("), nonterminal("expression"), terminal(")"))
  ) ;
  number = oneOrMore(nonterminal("digit")) ;
  digit = choice(
    terminal("0"), terminal("1"), terminal("2"), terminal("3"), terminal("4"),
    terminal("5"), terminal("6"), terminal("7"), terminal("8"), terminal("9")
  ) ;
```
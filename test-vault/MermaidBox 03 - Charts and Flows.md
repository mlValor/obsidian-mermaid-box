# MermaidBox 测试 03 - 图表与流程模板

## 1. User Journey

```mermaid
journey
  title 企业客户开通与使用流程
  section 发现
    搜索资料: 4: Customer
    阅读案例: 4: Customer
    参加演示: 5: Customer, Sales
  section 试用
    创建租户: 3: Customer, Support
    导入数据: 2: Customer, Engineer
    配置权限: 2: Customer, Security
  section 上线
    安全审查: 2: Security, Customer
    发布生产: 4: Engineer, Customer
    监控告警: 5: SRE
  section 扩展
    续费评估: 3: Customer, Success
    扩容: 4: SRE, Customer
```

## 2. Gantt

```mermaid
gantt
  title MermaidBox 发布计划
  dateFormat  YYYY-MM-DD
  axisFormat  %m-%d
  excludes weekends

  section 规格与设计
  主题调研             :done, spec1, 2026-11-02, 4d
  交互稿               :done, spec2, after spec1, 5d
  技术评审             :milestone, review, after spec2, 0d

  section 实现
  渲染接管             :active, dev1, 2026-11-16, 7d
  Obsidian 配色适配    :dev2, after dev1, 5d
  源码编辑入口         :dev3, after dev2, 3d
  ELK 与 Grid 测试     :dev4, after dev3, 4d

  section 发布
  回归测试             :test1, 2026-12-08, 4d
  文档与示例           :doc1, 2026-12-09, 3d
  发布 0.2.0           :milestone, release, 2026-12-15, 0d
```

## 3. Pie Chart

```mermaid
pie showData
  title 渲染耗时分布（毫秒）
  "Mermaid 解析" : 18
  "ELK 布局" : 42
  "SVG 生成" : 21
  "DOM 挂载" : 9
  "主题计算" : 6
```

## 4. Quadrant Chart

```mermaid
quadrantChart
  title 社区插件优先级
  x-axis 低实现成本 --> 高实现成本
  y-axis 低用户价值 --> 高用户价值
  quadrant-1 优先投入
  quadrant-2 快速改进
  quadrant-3 暂缓
  quadrant-4 评估收益
  ELK 默认布局: [0.35, 0.92]
  Grid Layout: [0.58, 0.86]
  ䷉Obsidian 主题跟随: [0.30, 0.80]
  源码编辑入口: [0.22, 0.74]
  全图导出: [0.76, 0.78]
  缩放与平移: [0.68, 0.65]
  批量迁移: [0.82, 0.42]
  自定义模板市场: [0.90, 0.35]
```

## 5. Git Graph

```mermaid
gitGraph
  commit id: "init" tag: "v0.1.0"
  branch develop
  checkout develop
  commit id: "renderer"
  branch feature/theme
  checkout feature/theme
  commit id: "obsidian-theme"
  commit id: "dark-mode"
  checkout develop
  merge feature/theme tag: "theme-ready"
  branch feature/live-preview
  checkout feature/live-preview
  commit id: "source-button"
  commit id: "layout-tests"
  checkout develop
  merge feature/live-preview
  checkout main
  merge develop tag: "v0.2.0"
  commit id: "release-notes"
  branch hotfix/safari
  checkout hotfix/safari
  commit id: "svg-firefox"
  checkout main
  merge hotfix/safari
```

## 6. Timeline

```mermaid
timeline
  title MermaidBox 路线图
  section 2026 Q4
    11 月 : 接管实时预览 : 修复编辑入口
    12 月 : 跟随 Obsidian 主题 : 补齐复杂测试集
  section 2027 Q1
    1 月 : 导出 SVG 与 PNG : 内置模板
    2 月 : 性能优化 : 大文档回归
    3 月 : 社区反馈迭代 : 发布 1.0
```

## 7. Sankey

```mermaid
sankey-beta
API,Ingress,420
Web,Ingress,260
Mobile,Ingress,180
Partner,Ingress,90
Ingress,Auth,650
Ingress,Cache,300
Auth,Database,520
Auth,Rejected,130
Cache,Hit,240
Cache,Miss,60
Database,Query,480
Database,Write,40
Query,Response,450
Query,Slow Query,30
```

## 8. XY Chart

```mermaid
xychart-beta
  title "MermaidBox 渲染性能"
  x-axis ["100 图", "500 图", "1000 图", "2000 图", "5000 图"]
  y-axis "耗时（毫秒）" 0 --> 1600
  bar "首次渲染" [120, 310, 540, 880, 1460]
  line "缓存命中" [35, 90, 150, 260, 410]
```

## 9. Block Diagram

```mermaid
block-beta
  columns 4
  client["Client"]
  edge["Edge"]
  auth["Auth"]
  api["API"]
  worker1["Worker"]
  worker2["Worker"]
  queue[("Queue")]
  db[("Database")]
  cache[("Cache")]
  observability["Observability"]

  client --> edge
  edge --> auth
  edge --> api
  api --> queue
  queue --> worker1
  queue --> worker2
  worker1 --> db
  worker2 --> db
  api --> cache
  edge --> observability
  worker1 --> observability
  worker2 --> observability

  style client fill:#dbeafe,stroke:#2563eb
  style db fill:#dcfce7,stroke:#16a34a
```

## 10. Packet Diagram

```mermaid
packet
  title MermaidBox Render Request
  +8: "Version"
  +8: "Flags"
  +16: "Diagram Type"
  +32: "Request ID"
  +32: "Source Length"
  +16: "Theme ID"
  +16: "Layout ID"
  +32: "Checksum"
  +64: "Source Preview"
```

## 11. Kanban

```mermaid
kanban
  backlog[Backlog]
    task1[补齐 Grid 嵌套测试]@{ ticket: MB-101, assigned: 'mlValor', priority: 'High' }
    task2[整理主题变量映射]@{ ticket: MB-102, assigned: 'mlValor', priority: 'Very High' }
  ready[Ready]
    task3[恢复源码编辑按钮]@{ ticket: MB-103, assigned: 'mlValor', priority: 'Very High' }
    task4[补充多语言文案]@{ ticket: MB-104, assigned: 'mlValor', priority: 'Low' }
  doing[In Progress]
    task5[验证 ELK 与 Dagre 差异]@{ ticket: MB-105, assigned: 'mlValor', priority: 'High' }
  review[Review]
    task6[检查浅色与深色主题]@{ ticket: MB-106, assigned: 'mlValor', priority: 'High' }
  done[Done]
    task7[替换 Obsidian 内置渲染器]@{ ticket: MB-100, assigned: 'mlValor', priority: 'Very High' }
```

## 12. Radar

```mermaid
radar-beta
  title 渲染器能力对比
  axis perf["性能"], compat["兼容性"], theme["主题"], layout["布局"], debug["诊断"], ux["编辑体验"]
  curve box["MermaidBox 12.4"]{4, 5, 5, 5, 4, 4}
  curve builtin["Obsidian 内置"]{5, 5, 4, 3, 4, 5}
  curve legacy["旧 Mermaid 模板"]{3, 4, 2, 2, 3, 3}
  graticule polygon
  max 5
  min 0
```

## 13. Treemap

```mermaid
treemap-beta
  "MermaidBox"
    "渲染"
      "Parser": 18
      "ELK Layout": 42
      "SVG Builder": 21
    "主题"
      "Obsidian Color": 12
      "Official Theme": 9
      "Dark Mode": 7
    "编辑体验"
      "Live Preview": 20
      "Source Toggle": 8
      "Settings": 6
    "测试"
      "Flowchart": 16
      "Grid": 12
      "Core UML": 15
```

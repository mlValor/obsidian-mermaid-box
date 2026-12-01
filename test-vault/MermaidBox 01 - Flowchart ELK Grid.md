# MermaidBox 测试 01 - Flowchart、ELK 与 Grid Layout

> 这一页重点验证 Mermaid 12.4.0 的官方默认外观、ELK 布局和 Grid Layout。
> 实时预览中把鼠标移到图右上角，应能看到 Obsidian 原来的代码块操作按钮。

## 1. 官方默认：不设置 layout

Mermaid 12.4.0 的默认布局是 ELK，默认流程图主题是 `redux-color`，外观是 `neo`。这个代码块故意不写任何布局配置。

```mermaid
flowchart TB
  subgraph ingress["入口与校验"]
    request["用户请求"]
    gateway["API Gateway"]
    auth{"身份有效?"}
    quota{"配额充足?"}
    reject["返回 401"]
    throttle["返回 429"]
  end

  subgraph processing["异步处理"]
    queue[("任务队列")]
    worker["Worker Pool"]
    enrich["补充上下文"]
    policy{"策略检查"}
    risk["风险评分"]
  end

  subgraph delivery["交付"]
    cache[("结果缓存")]
    notify["发送通知"]
    audit[("审计日志")]
    response["返回任务 ID"]
    failed["进入失败队列"]
  end

  request --> gateway --> auth
  auth -- 否 --> reject
  auth -- 是 --> quota
  quota -- 否 --> throttle
  quota -- 是 --> queue
  queue --> worker --> enrich --> policy
  policy -- 拒绝 --> failed
  policy -- 通过 --> risk
  risk --> cache
  risk --> notify
  risk --> audit
  cache --> response
  response -. 异步回查 .-> cache
```

## 2. 显式指定 ELK

```mermaid
---
config:
  layout: elk
  flowchart:
    curve: rounded
---
flowchart LR
  subgraph source["数据源"]
    web["Web"]
    mobile["Mobile"]
    partner["Partner API"]
  end

  subgraph platform["平台层"]
    ingest["Ingestion"]
    normalize["Normalize"]
    validate["Validate"]
    route{"Route"}
    stream["Stream Processor"]
    warehouse[("Warehouse")]
  end

  subgraph consumers["消费方"]
    bi["BI"]
    alert["Alerting"]
    ml["ML Feature Store"]
  end

  web --> ingest
  mobile --> ingest
  partner --> ingest
  ingest --> normalize --> validate --> route
  route -- 实时 --> stream --> alert
  route -- 批量 --> warehouse
  warehouse --> bi
  warehouse --> ml
  stream -. 特征回写 .-> ml
```

## 3. Grid Layout：显式行列

```mermaid
---
config:
  layout: grid
  grid:
    rowGap: 70
    columnGap: 80
    lineHops: gap
---
flowchart TB
  intake["需求进入"]@{ row: 1, column: 1 }
  classify{"分类"}@{ row: 1, column: 2 }
  urgent["紧急处理"]@{ row: 2, column: 2 }
  normal["常规处理"]@{ row: 1, column: 3 }
  review["人工复核"]@{ row: 2, column: 3 }
  deploy["发布"]@{ row: 2, column: 4 }
  close["关闭"]@{ row: 1, column: 4 }

  intake --> classify
  classify -- P0 --> urgent --> deploy
  classify -- P1 --> normal --> review
  review --> deploy
  review -. 拒绝 .-> close
```

## 4. Grid Layout：嵌套分组

```mermaid
---
config:
  layout: grid
  grid:
    columns: 3
    rowGap: 60
    columnGap: 60
    containerPadding: 24
    placements:
      API: { row: 1, column: 1 }
      worker: { row: 1, column: 2 }
      storage: { row: 1, column: 3 }
      groupA: { row: 2, column: 1 }
      groupB: { row: 2, column: 2 }
---
flowchart TB
  API["API"]
  worker["Worker"]
  storage[("Storage")]

  subgraph groupA["批处理组"]
    batch["Batch"] --> compact["Compact"]
  end

  subgraph groupB["实时组"]
    stream["Stream"] --> aggregate["Aggregate"]
    aggregate --> publish["Publish"]
  end

  API --> worker
  worker --> batch
  worker --> stream
  batch --> storage
  compact --> storage
  aggregate --> storage
  publish --> API
```

## 5. 复杂分支、子图、链接与样式

```mermaid
---
config:
  layout: elk
---
flowchart TB
  subgraph client["客户端"]
    editor["编辑器"]
    preview["实时预览"]
  end

  subgraph security["安全层"]
    sanitize["Sanitize"]
    trust{"可信内容?"}
    sandbox["Sandbox"]
  end

  subgraph render["渲染层"]
    parse["Parser"]
    layout["Layout"]
    svg["SVG Builder"]
    cache[("Render Cache")]
  end

  subgraph output["输出层"]
    reading["阅读视图"]
    live["实时预览"]
    export["导出"]
  end

  editor --> sanitize
  preview --> sanitize
  sanitize --> trust
  trust -- 否 --> sandbox --> parse
  trust -- 是 --> parse
  parse --> layout --> svg
  svg --> cache
  cache --> reading
  cache --> live
  cache --> export

  classDef hot fill:#fff4d6,stroke:#d97706,color:#7c2d12;
  classDef safe fill:#dcfce7,stroke:#16a34a,color:#14532d;
  class trust,render hot;
  class sandbox,cache safe;
  linkStyle default stroke-width:1.5px;
```

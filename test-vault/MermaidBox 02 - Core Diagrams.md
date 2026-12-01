# MermaidBox 测试 02 - 核心 UML 与结构化图

## 1. Sequence Diagram：缓存、异步与异常分支

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Web
  participant API
  participant Cache as Redis
  participant DB as PostgreSQL
  participant Queue as Event Queue
  participant Worker

  User->>Web: 提交订单
  activate Web
  Web->>API: POST /orders
  activate API
  API->>Cache: GET order:{requestId}

  alt 缓存命中
    Cache-->>API: 已有请求结果
  else 缓存未命中
    API->>DB: BEGIN
    API->>DB: INSERT order
    API->>DB: INSERT outbox
    API->>DB: COMMIT
    API->>Cache: SET order:{requestId}
  end

  par 异步处理
    API-)Queue: publish OrderCreated
    Queue-)Worker: consume
    Worker->>DB: UPDATE inventory
  and 返回客户端
    API-->>Web: 202 Accepted
    Web-->>User: 显示处理中
  end

  Note over API,Queue: 至少一次投递，业务侧幂等
  deactivate API
  deactivate Web
```

## 2. Class Diagram：命名空间、关系与注释

```mermaid
classDiagram
  direction LR
  namespace Sales {
    class Order {
      <<aggregate root>>
      +String id
      +OrderStatus status
      +Money total
      +submit() Result
      +cancel(reason) Result
    }
    class OrderLine {
      +String sku
      +int quantity
      +Money unitPrice
      +lineTotal() Money
    }
    class Customer {
      +String id
      +String email
      +CreditLevel creditLevel
    }
  }

  namespace Payments {
    class PaymentProcessor {
      <<interface>>
      +authorize(order, amount) Authorization
      +capture(authorizationId) Capture
      +refund(paymentId, amount) Refund
    }
    class StripeAdapter
  }

  class OrderStatus {
    <<enumeration>>
    DRAFT
    PENDING
    PAID
    CANCELLED
  }

  Customer "1" --> "many" Order : places
  Order "1" *-- "many" OrderLine : contains
  Order --> OrderStatus : state
  PaymentProcessor <|.. StripeAdapter : implements
  Order ..> PaymentProcessor : uses

  note for Order "提交后必须保持状态与事件一致"
```

## 3. State Diagram：复合状态、分叉与汇合

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Submitted: submit
  Submitted --> Rejected: reject
  Submitted --> Review

  state Review {
    [*] --> Waiting
    Waiting --> InProgress: assign reviewer
    InProgress --> Waiting: need more info
    InProgress --> Done: approve
    Done --> [*]
  }

  Rejected --> Draft: edit
  Review --> Approved: complete review

  state fork_state <<fork>>
  Approved --> fork_state
  fork_state --> Provisioning
  fork_state --> Notifying

  state join_state <<join>>
  Provisioning --> join_state
  Notifying --> join_state
  join_state --> Published

  Published --> Archived: archive
  Archived --> [*]

  note right of Review: 审核过程允许退回补充材料
```

## 4. Entity Relationship Diagram

```mermaid
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : referenced
  CUSTOMER ||--o{ ADDRESS : owns
  ORDER ||--o{ PAYMENT : paid_by
  PAYMENT }o--|| PAYMENT_METHOD : uses

  CUSTOMER {
    uuid id PK
    string email UK
    string display_name
    timestamp created_at
  }

  ORDER {
    uuid id PK
    uuid customer_id FK
    string status
    decimal subtotal
    decimal tax
    decimal total
  }

  ORDER_LINE {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
    int quantity
    decimal unit_price
  }

  PRODUCT {
    uuid id PK
    string sku UK
    string name
    decimal price
    boolean active
  }

  PAYMENT {
    uuid id PK
    uuid order_id FK
    string provider
    string status
    decimal amount
  }
```

## 5. Requirement Diagram

```mermaid
requirementDiagram
  requirement audit_trail {
    id: "SEC-001"
    text: Every privileged action must be auditable.
    risk: high
    verifymethod: test
  }

  functionalRequirement immutable_log {
    id: "FUNC-014"
    text: Audit records cannot be modified after write.
    risk: medium
    verifymethod: test
  }

  performanceRequirement query_latency {
    id: "PERF-003"
    text: Audit queries should return within 500 ms.
    risk: low
    verifymethod: analysis
  }

  element audit_test_suite {
    type: "test-suite"
  }

  element storage_cluster {
    type: "deployment"
  }

  audit_test_suite - verifies -> audit_trail
  audit_test_suite - verifies -> immutable_log
  audit_test_suite - verifies -> query_latency
  storage_cluster - satisfies -> immutable_log
```

## 6. Use Case Diagram Beta

```mermaid
usecase-beta
  direction LR
  actor Customer("Customer")
  actor Support("Support")
  actor Admin("Administrator")

  systemBoundary "Commerce Platform"
    Browse("Browse products")
    Checkout("Place order")
    Track("Track delivery")
    Refund("Issue refund")
    ManageCatalog("Manage catalog")
  end

  Customer --> Browse
  Customer --> Checkout
  Customer --> Track
  Support --> Track
  Support --> Refund
  Admin --> ManageCatalog
  Checkout --> Browse
  Track --> Refund
```

## 7. Swimlane Diagram Beta

```mermaid
swimlane-beta LR
  subgraph Customer
    request[提交问题]
    receive[接收解决方案]
  end

  subgraph Support
    triage[分类与优先级]
    diagnose[复现问题]
    reply[回复用户]
  end

  subgraph Engineering
    investigate[定位根因]
    patch[开发修复]
    release[发布版本]
  end

  subgraph QA
    regression[回归测试]
    verify[验证修复]
  end

  request --> triage --> diagnose
  diagnose -->|可自助解决| reply
  diagnose -->|需要修复| investigate
  investigate --> patch --> regression
  regression -->|失败| patch
  regression -->|通过| release --> verify --> reply --> receive
```

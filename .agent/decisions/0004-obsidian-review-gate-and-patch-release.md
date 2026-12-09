# ADR 0004：Obsidian 审核门槛与审核修复 patch release

- 状态：已接受
- 日期：2026-12-09
- 决策者：mlValor

## 背景

Obsidian 社区审核对 `0.3.0` 报告了源码错误、Release 标题不含完整版本、
`main.js` 超过 5 MB、剪贴板与 Mermaid 动态执行建议，以及 CSS lint 警告。
现有发布策略默认不创建 patch Release，但审核阻断会阻止插件进入社区目录。

## 决策

1. 把 Obsidian 审核 Error、Warning、Recommendation 的硬性规则写入 `AGENTS.md`。
2. 审核 Error 必须在发布前清零；无法消除的 Warning 必须记录原因和影响。
3. GitHub Release 标题必须包含完整 `x.y.z` 版本，例如 `Mermaid Box 0.3.1`。
4. 允许为 Obsidian 审核阻断发布 `x.y.z` patch Release，但仍使用新的不可变标签。
5. 保留官方 Mermaid 12.4 全量渲染能力，不通过删除图型来规避 5 MB warning。
6. 删除 `execCommand` 回退、静态样式赋值、无用 `clip-path` 和 `!important`；
   保留仅由用户触发的 `navigator.clipboard.writeText`。

## 备选方案

### 方案 A：不发布 patch，等待下一个里程碑

- 优点：严格遵循默认不发布 patch 的策略。
- 缺点：审核问题会持续阻断社区目录，用户无法及时获得修复。

### 方案 B：删除部分 Mermaid 图型以压低体积

- 优点：可能消除 5 MB warning。
- 缺点：破坏产品支持的官方 Mermaid 图型范围，不符合产品目标。

### 方案 C：只记录 warning，不修源码错误

- 优点：改动最小。
- 缺点：审核 Error 仍然阻断发布，不可接受。

## 影响

- 架构影响：无新架构边界；保持 `core/ui/adapters` 分层。
- 兼容性影响：生产构建启用 minify，`main.js` 体积显著下降，但仍高于 5 MB。
- 测试影响：新增审核相关构建和 CSS 检查项。
- 发布影响：`0.3.1` 为审核修复 patch Release；后续审核阻断可复用该例外。

## 后续行动

- 持续跟踪 `main.js` 体积；升级 Mermaid 后重新测量。
- 评估 Obsidian 1.13 的 `getSettingDefinitions()` 迁移。
- 在 Release notes 中说明剪贴板、Mermaid 动态执行和 5 MB 体积取舍。

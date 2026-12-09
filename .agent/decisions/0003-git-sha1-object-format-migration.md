# ADR 0003：Git 仓库对象格式迁移到 SHA-1

- 状态：已接受
- 日期：2026-12-09
- 决策者：mlValor

## 背景

仓库以 Git SHA-256 对象格式创建。SHA-256 仓库与 SHA-1 仓库不能互操作，
Git 没有原地转换命令，GitHub 仓库的对象格式也不能在创建后修改。用户明确
要求迁移为 SHA-1，并继续使用原仓库地址。

## 决策

1. 使用 `git fast-export` / `git fast-import` 将全部分支和标签导入新的
   `sha1` 对象格式仓库。
2. 保留提交信息和文件内容；commit、tree、blob 和 tag 的 OID 因对象格式
   改变而重新计算。
3. 将旧 GitHub 仓库改名为 `obsidian-mermaid-box-sha256-archive` 并归档。
4. 创建同名新仓库，创建时显式指定 `hash_algorithm: "sha1"`。
5. 标签名称保持不变，但标签目标提交更新；这是用户明确授权的已发布标签
   例外。
6. 重新创建 GitHub Release 并上传原有发布附件。旧 artifact attestation
   属于旧仓库，不随 Git 历史迁移。

## 备选方案

### 方案 A：保留 SHA-256

- 优点：无需重写历史，不改变标签 OID，无迁移风险。
- 缺点：不满足用户要求，部分旧工具链仍可能不兼容。

### 方案 B：修改现有仓库 config

- 优点：表面上命令最少。
- 缺点：Git 不支持这种方式；对象不会被转换，仓库会损坏。

### 方案 C：新建不同名称的 SHA-1 仓库

- 优点：完全保留旧仓库的 URL 和数据。
- 缺点：Obsidian 插件仓库 URL 变化，需要额外维护两套地址。

## 影响

- 架构影响：无源码架构变化。
- 兼容性影响：Git 对象格式变为 SHA-1；旧 SHA-256 对象和历史 hash 不再可用。
- 测试影响：需要新增历史完整性、标签和 Release 资产校验。
- 发布影响：已发布标签名称保留但 OID 改变；GitHub Release 必须重建，
  artifact attestation 需要在新仓库重新生成。

## 后续行动

- 完成新仓库推送和 Release 恢复。
- 更新 `RELEASING.md` 和 `.agent` 中的历史 hash。
- 在新仓库运行 CI，确认 `actions/checkout@v7` 与 SHA-1 兼容。

# 实现记录：Git SHA-1 对象格式迁移

## 基本信息

- 日期：2026-12-09
- 关联需求：`.agent/requests/2026-12-09-git-sha1-migration.md`
- 目标版本：`0.3.0` 发布后的基础设施迁移
- 分支/提交：`main`，迁移后重新计算 OID

## 改动模块

- Git 历史对象格式
- GitHub 仓库设置与 Release
- `RELEASING.md`
- `AGENTS.md`、`.agent/README.md`、`.agent/status.md`
- 本需求、ADR 和实现记录

## 实现摘要

- 从原 SHA-256 仓库导出 19 个提交和 3 个标签。
- 使用 `git fast-import` 重建 SHA-1 仓库。
- 保留提交信息、文件内容、分支和标签名称。
- 原仓库在 GitHub 上改名归档，新仓库使用原地址并显式创建为 SHA-1。
- Release 资产从旧仓库下载后重新上传到新仓库。

## 关键决策

- 决策：采用 `fast-export` / `fast-import`，不使用 config 修改。
- 原因：Git 不支持不同对象格式之间的原地转换。
- 替代方案：保留 SHA-256；新建不同名称仓库。
- 风险：提交、标签 OID 改变；GitHub 非 Git 数据和旧 attestation 不迁移。

## 验证结果

```text
git rev-parse --show-object-format
git fsck --full
git diff --check
npm run test:release
```

- 对象格式：待远端创建后复核
- 提交/标签数量：19 / 3，PASS
- 文件内容：`main` 179/179、`0.1.0` 21/21、`0.2.0` 137/137、
  `0.3.0` 178/178 逐文件 SHA-256 一致
- `git fsck --full`：PASS
- `git diff --check`：待最终执行
- Release 资产：待恢复后核对
- 未验证项：GitHub Actions CI、Release workflow 和新仓库下载

## 遗留问题

- 旧仓库的 Issues、PR、Stars、Actions 历史和 artifact attestation 不会迁移。
- 新 Release 如需要 attestation，需在新仓库重新运行 release workflow。

## 回滚说明

- 保留 `obsidian-mermaid-box-sha256-backup.bundle` 和归档仓库。
- 回滚时先把新仓库改名，再把归档仓库改回原名；必要时恢复本地 bundle。

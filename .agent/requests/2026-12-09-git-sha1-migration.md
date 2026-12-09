# 需求：将 GitHub 仓库迁移为 SHA-1 对象格式

## 基本信息

- 日期：2026-12-09
- 负责人：mlValor
- 目标版本：`0.3.0` 发布后的仓库基础设施迁移
- 关联 Issue/讨论：无

## 用户问题

仓库以 Git SHA-256 对象格式初始化。部分外部工具、宿主机或自动化仍默认
SHA-1，用户要求把仓库历史迁移为 SHA-1，同时继续使用原有 GitHub 仓库地址。

## 目标行为

- GitHub 仓库继续使用 `https://github.com/mlValor/obsidian-mermaid-box`。
- 本地与远端仓库的 Git 对象格式均为 `sha1`。
- 保留全部分支、提交、标签和标签名称。
- 保留 `0.3.0` Release 及发布附件，继续满足 Obsidian 目录下载要求。
- 旧 SHA-256 仓库改名归档，不直接删除。

## 范围

### 包含

- 使用 `git fast-export` / `git fast-import` 重建 SHA-1 历史。
- 校验提交数量、标签、文件内容和 Git 对象完整性。
- 将旧 GitHub 仓库改名归档，新建同名 SHA-1 仓库。
- 推送 `main`、全部标签，并恢复 GitHub Release 资产。
- 更新 `RELEASING.md`、`.agent/status.md` 和相关基线 hash。

### 不包含

- 不改变插件功能、版本号、manifest 或发布附件内容。
- 不重写提交信息、文件内容或发布说明。
- 不尝试保留 GitHub Issues、PR、Stars、Actions 运行历史或旧 artifact
  attestation 的仓库级归属。

## 与现有基线的关系

- 是否影响全局渲染器开关：否
- 是否影响阅读视图：否
- 是否影响实时预览：否
- 是否影响源码编辑：否
- 是否影响主题：否
- 是否影响 i18n：否
- 是否影响设置迁移：否
- 是否影响发布基础设施：是

## 验收条件

- [ ] `git rev-parse --show-object-format` 在本地和远端均为 `sha1`
- [ ] 迁移前后均为 19 个提交、3 个标签
- [ ] `0.1.0`、`0.2.0`、`0.3.0` 标签名称存在且 target 已更新
- [ ] `main` 与三个标签的文件内容逐文件一致
- [ ] `0.3.0` Release 仍有 `main.js`、`manifest.json`、`styles.css`
- [ ] 旧仓库以归档名称保留，原 URL 指向新仓库
- [ ] `git fsck --full` 通过

## 测试计划

### 自动测试

- `git fsck --full`
- 提交数量、标签列表和标签目标对比
- 对 `main` 与三个标签做逐文件 SHA-256 内容对比
- `git diff --check`
- `npm run test:release`

### Obsidian 手动验证

- 确认从新 Release 下载的 `main.js`、`manifest.json`、`styles.css` 可用于
  现有测试库；本次迁移不改变插件运行代码。

## 风险与回滚

- 主要风险：所有 commit/tag hash 改变；GitHub Issues、PR、Stars、Actions
  历史和旧 attestation 不会迁移到新仓库。
- 回滚方式：保留 SHA-256 bundle 与归档仓库；必要时删除新仓库并把归档仓库
  改回原名。删除新仓库属于不可逆操作，需再次确认。

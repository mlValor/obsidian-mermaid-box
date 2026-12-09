# 需求：处理 Obsidian 审核问题并发布 0.3.1

## 基本信息

- 日期：2026-12-09
- 负责人：mlValor
- 目标版本：`0.3.1`
- 关联：Obsidian Community 自动审核结果

## 用户问题

Obsidian 社区审核发现 2 类源码错误、Release 标题与版本号不一致、`main.js`
超过 5 MB、剪贴板和 Mermaid 动态执行建议，以及多项 CSS lint 警告。用户要求
处理审核问题，把审核禁忌写入 `AGENTS.md`，并发布 `0.3.1`。

## 目标行为

- 清除 Obsidian 审核中的源码 Error。
- Release 标题包含完整 manifest 版本号。
- CSS lint 中不再出现 `clip-path`、extended-system-fonts 和 `!important`。
- 保留官方 Mermaid 全量渲染能力；无法消除的体积 warning 必须记录。
- `AGENTS.md` 明确记录审核 Error、Warning、Recommendation 的处理规则。
- 发布 `0.3.1`，包含可验证的 GitHub Release 资产。

## 范围

### 包含

- 修复设置标题和静态样式赋值错误。
- 移除 `execCommand` 剪贴板回退。
- 启用生产 minify，替换 `builtin-modules`。
- 删除无引用的 CSS 死代码，替换不兼容字体和 `!important`。
- 修复控制字符正则、`requestAnimationFrame` 和部分不安全的 `any` 访问。
- 更新 Release workflow 标题、`AGENTS.md`、`RELEASING.md` 和 `.agent` 文档。

### 不包含

- 不通过删除 Mermaid 官方图型支持来强行压低 `main.js` 体积。
- 不在本次迁移 Obsidian 1.13 的 `getSettingDefinitions()` 声明式设置 API。
- 不重写已发布的 `0.1.0`、`0.2.0`、`0.3.0` 标签。

## 与现有基线的关系

- 全局渲染器开关、阅读视图、实时预览、源码编辑、主题和 i18n：保持。
- 发布策略：为 Obsidian 审核阻断新增 `0.3.1` patch release 例外。
- 构建：生产 `main.js` 从约 13 MB 降至约 5.5 MB，仍保留 Mermaid 全量能力。

## 验收条件

- [ ] Obsidian 审核源码 Error 清零
- [ ] Release 标题为 `Mermaid Box 0.3.1`
- [ ] `main.js`、`manifest.json`、`styles.css` 资产完整
- [ ] `main.js` 体积 warning 已记录
- [ ] 剪贴板和 Mermaid 动态执行建议已记录
- [ ] CSS lint 中三类可消除警告清零
- [ ] `AGENTS.md` 已写入审核门槛
- [ ] 全部自动测试通过

## 测试计划

### 自动测试

- `npm run build`
- `npm run test:core`
- `npm run test:mermaid`
- `npm run test:visual-editor`
- `npm run test:release`
- `git diff --check`

### Obsidian 手动验证

- 安装 `0.3.1` Release 资产，确认设置页、复制源码、Mermaid 渲染和 Visual Mode
  仍可用；完整矩阵由用户回填。

## 风险与回滚

- 主要风险：`main.js` 仍超过 5 MB；Mermaid 依赖内部仍有动态执行；剪贴板能力
  仍存在但仅限用户主动操作。
- 回滚方式：保留 `0.3.0` 标签和 Release；如 `0.3.1` 阻断，可回退到 `0.3.0`。

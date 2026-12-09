# 实现记录：Obsidian 审核修复与 0.3.1

## 基本信息

- 日期：2026-12-09
- 关联需求：`.agent/requests/2026-12-09-obsidian-review-0.3.1.md`
- 目标版本：`0.3.1`
- 分支/提交：`main`

## 改动模块

- `main.ts` 设置页标题
- `src/adapters/obsidian/` 静态样式、剪贴板、动态元素
- `src/ui/` 剪贴板、SVG 尺寸、连接预览
- `src/core/visual-editor/` 正则、样式属性遍历、元数据计数
- `esbuild.config.mjs` 生产压缩和 `node:module`
- `styles.css` 字体、`!important`、`clip-path`、死样式
- `.github/workflows/release.yml` Release 标题
- `README.md` / `README.zh.md` 双语入口
- `AGENTS.md`、`RELEASING.md`、`.agent` 文档

## 实现摘要

- 设置页标题改用 `new Setting(containerEl).setName(...).setHeading()`。
- 移除审核列出的静态样式赋值；动态值继续使用 CSS 类 + 内联属性。
- 删除 `execCommand` 剪贴板回退，只保留用户触发的 `navigator.clipboard.writeText`。
- 生产构建启用 minify，`main.js` 从约 13 MB 降至约 5.5 MB。
- 用 `node:module` 的 `builtinModules` 替换 `builtin-modules`。
- 删除无引用的 shape-glyph `clip-path` 样式和空规则。
- 将 `ui-monospace`/SFMono 替换为 `var(--font-monospace)`。
- 移除 CSS 中的 `!important`，通过选择器特异性覆盖。
- 修复控制字符正则、`instanceof HTMLButtonElement`、`requestAnimationFrame` 和部分不安全 `any` 遍历。
- 新增完整中文 `README.zh.md`，并在中英文 README 顶部加入语言切换。

## 关键决策

- 决策：保留官方 Mermaid 12.4 全量渲染能力，接受 5 MB 体积 warning。
- 原因：删除图型会破坏已发布的产品目标；体积主要来自官方 Mermaid。
- 替代方案：拆分 Mermaid 或删除图型，均会扩大兼容风险。
- 风险：Obsidian Sync Standard 用户可能无法同步 `main.js`；Release notes 必须提示。

## 验证结果

```text
npm run build
npm run test:core
npm run test:mermaid
npm run test:visual-editor
npm run test:release
npm run test:review
git diff --check
```

- 构建：PASS，`main.js` 约 5.5 MB
- Core：PASS
- Mermaid：58/58 valid，4/4 expected-invalid PASS
- Visual editor：15 fixtures，3 variants，3 generated sizes PASS
- Release：PASS，`0.3.1` 已发布，标题 `Mermaid Box 0.3.1`，资产为
  `main.js`、`manifest.json`、`styles.css`
- 资产 SHA-256：
  - `main.js`：`74990807a35af7d89a2d419ee549905bc0acfed420b150cda1462dac2d50fe77`
  - `manifest.json`：`268dfde05e15f50e76469c19b4d446512f578775f581a2e203064b5dd066ffb7`
  - `styles.css`：`b281df3107c976eeadd6163b493d71d8df89f2e8e75325a9037e262f2ba42433`
- GitHub artifact attestation：`main.js` 和 `styles.css` 均查询到 1 条有效证明
- Review gate：PASS
- 未验证项：Obsidian 官方审核复跑、真实 Obsidian 手动矩阵、Obsidian Sync

## 已知 warning

- `main.js` 超过 5 MB：官方 Mermaid 12.4 全量包固有体积。
- Clipboard Access：仅保留用户主动复制源码的写入能力。
- Dynamic Code Execution：Mermaid 依赖内部存在 `new Function`，`securityLevel` 保持 `strict`。
- PluginSettingTab `display()` / `getSettingDefinitions()`：声明式设置迁移留在后续版本。
- `src/ui/` 的 `document.createElement`：为保持 Obsidian-free 和 jsdom 可测试性保留。

## 遗留问题

- `0.3.1` Release 标题和资产已确认。
- `0.3.0` Release 已重建为正确 tag，标题为 `Mermaid Box 0.3.0`；迁移产生的
  untagged Release/标签已删除。

## 回滚说明

- 保留 `0.3.0` 标签和 Release；如 `0.3.1` 阻断，可回退到 `0.3.0`。

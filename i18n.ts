import { getLanguage } from "obsidian";

export type LanguageSetting = "auto" | "en" | "zh";
export type PluginLanguage = "en" | "zh";

export interface PluginStrings {
  ribbonTooltip: string;
  commandShowStatus: string;
  activeNotice: (mermaidVersion: string) => string;
  disabledNotice: string;
  settingsHeading: string;
  rendererSummary: (mermaidVersion: string) => string;
  rendererSummaryDisabled: string;
  rendererSwitchHint: string;
  useOfficialRendererName: string;
  useOfficialRendererDesc: string;
  colorThemeName: string;
  colorThemeDesc: string;
  colorThemeObsidian: string;
  colorThemeOfficial: string;
  colorThemeLight: string;
  colorThemeDark: string;
  colorThemeForest: string;
  colorThemeNeutral: string;
  colorThemeBase: string;
  sourceEditTooltip: string;
  languageName: string;
  languageDesc: string;
  languageAuto: string;
  languageEnglish: string;
  languageChinese: string;
  showStartupNoticeName: string;
  showStartupNoticeDesc: string;
  renderErrorTitle: string;
  emptyDiagramError: string;
}

const strings: Record<PluginLanguage, PluginStrings> = {
  en: {
    ribbonTooltip: "MermaidBox: show renderer status",
    commandShowStatus: "Show renderer status",
    activeNotice: (version) =>
      `MermaidBox is active. Notes are using the bundled official Mermaid ${version}.`,
    disabledNotice:
      "MermaidBox is disabled. Obsidian is using its built-in Mermaid renderer.",
    settingsHeading: "MermaidBox settings",
    rendererSummary: (version) =>
      `Global renderer: bundled official Mermaid ${version}`,
    rendererSummaryDisabled: "Global renderer: Obsidian built-in Mermaid",
    rendererSwitchHint:
      "The switch redraws open notes immediately. The status above shows the selected mode.",
    useOfficialRendererName: "Use bundled official Mermaid renderer globally",
    useOfficialRendererDesc:
      "Render standard Mermaid code blocks with the bundled official Mermaid package in reading view and live preview. Turn off to restore Obsidian's built-in renderer.",
    colorThemeName: "Diagram colors",
    colorThemeDesc:
      "Follow Obsidian uses the current app palette. Official Mermaid default keeps Mermaid 12.4's per-diagram defaults and switches to its official dark palette in dark mode. The other choices force a specific built-in Mermaid theme.",
    colorThemeObsidian: "Follow Obsidian",
    colorThemeOfficial: "Official Mermaid default (auto light/dark)",
    colorThemeLight: "Mermaid light (Default)",
    colorThemeDark: "Mermaid dark",
    colorThemeForest: "Mermaid Forest",
    colorThemeNeutral: "Mermaid Neutral",
    colorThemeBase: "Mermaid Base",
    sourceEditTooltip: "Edit Mermaid source",
    languageName: "Language",
    languageDesc:
      'Choose the plugin language. "Follow Obsidian" uses the current app language.',
    languageAuto: "Follow Obsidian",
    languageEnglish: "English",
    languageChinese: "中文",
    showStartupNoticeName: "Show startup notice",
    showStartupNoticeDesc: "Display a notice when MermaidBox is loaded.",
    renderErrorTitle: "Mermaid render error",
    emptyDiagramError: "The Mermaid code block is empty."
  },
  zh: {
    ribbonTooltip: "MermaidBox：查看渲染器状态",
    commandShowStatus: "查看渲染器状态",
    activeNotice: (version) =>
      `MermaidBox 已启用。笔记当前使用插件内置的官方 Mermaid ${version}。`,
    disabledNotice:
      "MermaidBox 已关闭。Obsidian 当前使用自带的 Mermaid 渲染器。",
    settingsHeading: "MermaidBox 设置",
    rendererSummary: (version) =>
      `全局渲染器：插件内置官方 Mermaid ${version}`,
    rendererSummaryDisabled: "全局渲染器：Obsidian 自带 Mermaid",
    rendererSwitchHint: "切换开关会立即重绘已打开的笔记，上方状态会同步更新。",
    useOfficialRendererName: "全局使用插件内置的官方 Mermaid 渲染器",
    useOfficialRendererDesc:
      "在阅读视图和实时预览中，用插件打包的官方 Mermaid 渲染标准 Mermaid 代码块。关闭后会恢复 Obsidian 自带的渲染器。",
    colorThemeName: "图表配色",
    colorThemeDesc:
      "跟随 Obsidian 会使用当前软件主题的调色板；官方 Mermaid 默认保留 Mermaid 12.4 各图表类型的官方默认配色，并在暗色模式下切换到官方深色主题；其他选项会强制使用指定的 Mermaid 内置主题。",
    colorThemeObsidian: "跟随 Obsidian",
    colorThemeOfficial: "官方 Mermaid 默认（自动明暗）",
    colorThemeLight: "Mermaid 浅色（Default）",
    colorThemeDark: "Mermaid 深色",
    colorThemeForest: "Mermaid Forest",
    colorThemeNeutral: "Mermaid Neutral",
    colorThemeBase: "Mermaid Base",
    sourceEditTooltip: "编辑 Mermaid 源码",
    languageName: "语言",
    languageDesc:
      "选择插件界面语言。“跟随 Obsidian”会使用软件当前语言。",
    languageAuto: "跟随 Obsidian",
    languageEnglish: "English",
    languageChinese: "中文",
    showStartupNoticeName: "启动时显示提示",
    showStartupNoticeDesc: "MermaidBox 加载时显示一条提示。",
    renderErrorTitle: "Mermaid 渲染错误",
    emptyDiagramError: "Mermaid 代码块内容为空。"
  }
};

export function resolveLanguage(setting: LanguageSetting): PluginLanguage {
  if (setting === "en" || setting === "zh") {
    return setting;
  }

  return getLanguage().toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function getStrings(setting: LanguageSetting): PluginStrings {
  return strings[resolveLanguage(setting)];
}

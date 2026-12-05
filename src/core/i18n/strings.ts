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
  visualModeTitle: string;
  languageName: string;
  languageDesc: string;
  languageAuto: string;
  languageEnglish: string;
  languageChinese: string;
  showStartupNoticeName: string;
  showStartupNoticeDesc: string;
  renderErrorTitle: string;
  emptyDiagramError: string;
  viewerLabel: string;
  viewerViewportLabel: string;
  viewerToolbarLabel: string;
  viewerToolbarToggleLabel: string;
  viewerVisualModeLabel: string;
  viewerInteractionEnableLabel: string;
  viewerInteractionDisableLabel: string;
  viewerZoomInLabel: string;
  viewerZoomOutLabel: string;
  viewerFitWidthLabel: string;
  viewerActualSizeLabel: string;
  viewerCopySourceLabel: string;
  viewerExportMenuLabel: string;
  viewerExportSvgLabel: string;
  viewerExportPngLabel: string;
  viewerExportPngScaleLabel: (scale: number) => string;
  viewerExportPngActionLabel: string;
  viewerOpenSourceLabel: string;
  viewerVisualModeUnavailable: string;
  viewerCopySuccess: string;
  viewerCopyFailed: string;
  viewerExportSvgSuccess: string;
  viewerExportSvgFailed: string;
  viewerExportPngSuccess: (scale: number) => string;
  viewerExportPngFailed: string;
  viewerOpenSourceFailed: string;
  viewerSourceLocationUnavailable: string;
  viewerZoomStatus: (percent: number) => string;
  viewerCanvasStatus: (
    percent: number,
    fitMode: "default" | "actual" | "fit-width" | "manual"
  ) => string;
}

export const strings: Record<PluginLanguage, PluginStrings> = {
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
    visualModeTitle: "Mermaid enlarged view",
    languageName: "Language",
    languageDesc:
      'Choose the plugin language. "Follow Obsidian" uses the current app language.',
    languageAuto: "Follow Obsidian",
    languageEnglish: "English",
    languageChinese: "中文",
    showStartupNoticeName: "Show startup notice",
    showStartupNoticeDesc: "Display a notice when MermaidBox is loaded.",
    renderErrorTitle: "Mermaid render error",
    emptyDiagramError: "The Mermaid code block is empty.",
    viewerLabel: "Mermaid diagram viewer",
    viewerViewportLabel: "Mermaid diagram canvas",
    viewerToolbarLabel: "Diagram controls",
    viewerToolbarToggleLabel: "Show or hide diagram controls",
    viewerVisualModeLabel: "Enlarge Mermaid diagram",
    viewerInteractionEnableLabel: "Enable diagram pan and zoom",
    viewerInteractionDisableLabel: "Disable diagram pan and zoom",
    viewerZoomInLabel: "Zoom in",
    viewerZoomOutLabel: "Zoom out",
    viewerFitWidthLabel: "Fit diagram to width",
    viewerActualSizeLabel: "Show diagram at actual size",
    viewerCopySourceLabel: "Copy Mermaid source",
    viewerExportMenuLabel: "Export diagram",
    viewerExportSvgLabel: "Export SVG",
    viewerExportPngLabel: "PNG export options",
    viewerExportPngScaleLabel: (scale) => `Export scale: ${scale}×`,
    viewerExportPngActionLabel: "Export PNG",
    viewerOpenSourceLabel: "Open Mermaid source editor",
    viewerVisualModeUnavailable: "Could not open the enlarged Mermaid view.",
    viewerCopySuccess: "Mermaid source copied.",
    viewerCopyFailed: "Could not copy Mermaid source.",
    viewerExportSvgSuccess: "SVG exported.",
    viewerExportSvgFailed: "Could not export SVG.",
    viewerExportPngSuccess: (scale) => `PNG exported at ${scale}×.`,
    viewerExportPngFailed: "Could not export PNG.",
    viewerOpenSourceFailed: "Could not open the Mermaid source editor.",
    viewerSourceLocationUnavailable:
      "The Mermaid source location is unavailable. Select the code block manually in source mode.",
    viewerZoomStatus: (percent) => `Zoom ${percent}%`,
    viewerCanvasStatus: (percent, fitMode) =>
      `Mermaid diagram canvas, ${percent}% zoom, ${
        fitMode === "default"
          ? "Mermaid default"
          : fitMode === "actual"
          ? "actual size"
          : fitMode === "fit-width"
            ? "fit width"
            : "manual view"
      }`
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
    visualModeTitle: "Mermaid 放大视图",
    languageName: "语言",
    languageDesc:
      "选择插件界面语言。“跟随 Obsidian”会使用软件当前语言。",
    languageAuto: "跟随 Obsidian",
    languageEnglish: "English",
    languageChinese: "中文",
    showStartupNoticeName: "启动时显示提示",
    showStartupNoticeDesc: "MermaidBox 加载时显示一条提示。",
    renderErrorTitle: "Mermaid 渲染错误",
    emptyDiagramError: "Mermaid 代码块内容为空。",
    viewerLabel: "Mermaid 图表查看器",
    viewerViewportLabel: "Mermaid 图表画布",
    viewerToolbarLabel: "图表控制",
    viewerToolbarToggleLabel: "显示或隐藏图表控制",
    viewerVisualModeLabel: "放大 Mermaid 图表",
    viewerInteractionEnableLabel: "开启画布平移与缩放",
    viewerInteractionDisableLabel: "关闭画布平移与缩放",
    viewerZoomInLabel: "放大图表",
    viewerZoomOutLabel: "缩小图表",
    viewerFitWidthLabel: "适配图表宽度",
    viewerActualSizeLabel: "按实际大小显示图表",
    viewerCopySourceLabel: "复制 Mermaid 源码",
    viewerExportMenuLabel: "导出图表",
    viewerExportSvgLabel: "导出 SVG",
    viewerExportPngLabel: "PNG 导出选项",
    viewerExportPngScaleLabel: (scale) => `导出倍率：${scale}×`,
    viewerExportPngActionLabel: "导出 PNG",
    viewerOpenSourceLabel: "打开 Mermaid 源码编辑器",
    viewerVisualModeUnavailable: "无法打开 Mermaid 放大视图。",
    viewerCopySuccess: "已复制 Mermaid 源码。",
    viewerCopyFailed: "无法复制 Mermaid 源码。",
    viewerExportSvgSuccess: "SVG 已导出。",
    viewerExportSvgFailed: "无法导出 SVG。",
    viewerExportPngSuccess: (scale) => `已按 ${scale}× 导出 PNG。`,
    viewerExportPngFailed: "无法导出 PNG。",
    viewerOpenSourceFailed: "无法打开 Mermaid 源码编辑器。",
    viewerSourceLocationUnavailable:
      "无法定位 Mermaid 源码，请在源码模式中手动选择代码块。",
    viewerZoomStatus: (percent) => `缩放 ${percent}%`,
    viewerCanvasStatus: (percent, fitMode) =>
      `Mermaid 图表画布，缩放 ${percent}%，${
        fitMode === "default"
          ? "Mermaid 默认"
          : fitMode === "actual"
          ? "实际大小"
          : fitMode === "fit-width"
            ? "适配宽度"
            : "手动视图"
      }`
  }
};

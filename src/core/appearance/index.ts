export {
  DEFAULT_BASIC_APPEARANCE_OVERRIDES,
  DEFAULT_CUSTOM_APPEARANCE_SETTINGS,
  normalizeAppearanceColor,
  normalizeAppearanceFontFamily,
  normalizeAppearanceFontSize,
  normalizeBasicAppearanceOverrides,
  normalizeCustomAppearance,
  normalizeCustomCssFiles,
  normalizeVaultCssPath,
  parseAppearanceFontSize,
  replaceCustomCssFilePath
} from "./normalize";
export {
  APPEARANCE_SCOPE_SELECTOR,
  composeAppearanceCss,
  composeBasicAppearanceCss,
  scopeAppearanceCss
} from "./compose-css";
export {
  MAX_ADVANCED_CSS_BYTES,
  MAX_CSS_FILE_BYTES,
  MAX_TOTAL_CSS_BYTES,
  readCssByteLength,
  sanitizeAppearanceCss
} from "./sanitize-css";
export { createMermaidAppearanceConfig } from "./mermaid-config";
export {
  compileAppearanceState,
  type AppearanceCssFileInput,
  type CompiledAppearanceSnapshot
} from "./compile";
export type {
  AppearanceCssSources,
  AppearanceSourceResult,
  BasicAppearanceOverrides,
  CompiledAppearanceCss,
  CssValidationFailure,
  CssValidationResult,
  CssValidationSuccess,
  CustomAppearanceRuntimeSnapshot,
  CustomAppearanceSettings,
  CustomCssAdvancedRuntimeState,
  CustomCssAdvancedStatus,
  CustomCssFileRef,
  CustomCssFileRuntimeState,
  CustomCssFileStatus,
  EdgeLabelBackgroundMode,
  MermaidAppearanceConfig
} from "./types";

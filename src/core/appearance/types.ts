export type EdgeLabelBackgroundMode =
  | "follow-theme"
  | "transparent"
  | "custom";

export interface BasicAppearanceOverrides {
  readonly edgeLabelBackground: EdgeLabelBackgroundMode;
  readonly edgeLabelBackgroundColor: string;
  readonly lineColor: string;
  readonly nodeBorderColor: string;
  readonly nodeTextColor: string;
  readonly fontFamily: string;
  readonly fontSize: string;
  readonly gridDefault: boolean;
}

export interface CustomCssFileRef {
  readonly path: string;
  readonly enabled: boolean;
}

export interface CustomAppearanceSettings {
  readonly basic: BasicAppearanceOverrides;
  readonly cssFiles: readonly CustomCssFileRef[];
  readonly advancedCss: string;
}

export type CustomCssFileStatus =
  | "loaded"
  | "disabled"
  | "missing"
  | "too-large"
  | "rejected"
  | "read-error"
  | "total-limit";

export type CustomCssAdvancedStatus =
  | "empty"
  | "loaded"
  | "too-large"
  | "rejected"
  | "total-limit";

export interface AppearanceSourceResult {
  readonly status: Exclude<CustomCssFileStatus, "disabled" | "total-limit">;
  readonly css: string;
  readonly bytes: number;
  readonly detail?: string;
}

export interface CustomCssFileRuntimeState {
  readonly path: string;
  readonly enabled: boolean;
  readonly status: CustomCssFileStatus;
  readonly detail?: string;
}

export interface CustomCssAdvancedRuntimeState {
  readonly status: CustomCssAdvancedStatus;
  readonly detail?: string;
}

export interface CustomAppearanceRuntimeSnapshot {
  readonly files: readonly CustomCssFileRuntimeState[];
  readonly advanced: CustomCssAdvancedRuntimeState;
  readonly cssBytes: number;
  readonly active: boolean;
  readonly saveFailed: boolean;
}

export interface MermaidAppearanceConfig {
  readonly fontFamily: string | null;
  readonly fontSizePx: number | null;
  readonly themeVariables: Readonly<Record<string, string>>;
  readonly signature: string;
}

export interface CssValidationSuccess {
  readonly ok: true;
  readonly css: string;
  readonly bytes: number;
}

export interface CssValidationFailure {
  readonly ok: false;
  readonly status: "too-large" | "rejected";
  readonly detail: string;
}

export type CssValidationResult = CssValidationSuccess | CssValidationFailure;

export interface AppearanceCssSources {
  readonly basicCss: string;
  readonly fileCss: readonly string[];
  readonly advancedCss: string;
}

export interface CompiledAppearanceCss {
  readonly css: string;
  readonly bytes: number;
}

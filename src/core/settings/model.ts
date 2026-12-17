import type { LanguageSetting } from "../i18n";
import type { DiagramColorTheme } from "../renderer";
import type { CustomAppearanceSettings } from "../appearance/types";
import { DEFAULT_CUSTOM_APPEARANCE_SETTINGS } from "../appearance/normalize";

export interface MermaidBoxSettings {
  useOfficialRenderer: boolean;
  visualEditorEnabled: boolean;
  colorTheme: DiagramColorTheme;
  language: LanguageSetting;
  showStartupNotice: boolean;
  appearance: CustomAppearanceSettings;
}

export const DEFAULT_SETTINGS: Readonly<MermaidBoxSettings> = {
  useOfficialRenderer: true,
  visualEditorEnabled: true,
  colorTheme: "official",
  language: "auto",
  showStartupNotice: false,
  appearance: DEFAULT_CUSTOM_APPEARANCE_SETTINGS
};

export function isLanguageSetting(value: unknown): value is LanguageSetting {
  return value === "auto" || value === "en" || value === "zh";
}

import {
  strings,
  type LanguageSetting,
  type PluginLanguage,
  type PluginStrings
} from "./strings";

export type {
  LanguageSetting,
  PluginLanguage,
  PluginStrings
} from "./strings";

export { strings };

export function resolveLanguage(
  setting: LanguageSetting,
  appLanguage: string
): PluginLanguage {
  if (setting === "en" || setting === "zh") {
    return setting;
  }

  return appLanguage.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function getStrings(
  setting: LanguageSetting,
  appLanguage: string
): PluginStrings {
  return strings[resolveLanguage(setting, appLanguage)];
}
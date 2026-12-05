import { getLanguage } from "obsidian";
import {
  getStrings as getCoreStrings,
  resolveLanguage as resolveCoreLanguage,
  type LanguageSetting,
  type PluginLanguage,
  type PluginStrings
} from "../../core/i18n";

export function resolveLanguage(setting: LanguageSetting): PluginLanguage {
  return resolveCoreLanguage(setting, getLanguage());
}

export function getStrings(setting: LanguageSetting): PluginStrings {
  return getCoreStrings(setting, getLanguage());
}
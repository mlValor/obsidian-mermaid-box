import type {
  BasicAppearanceOverrides,
  CustomAppearanceSettings,
  CustomCssFileRef,
  EdgeLabelBackgroundMode
} from "./types";

export const DEFAULT_BASIC_APPEARANCE_OVERRIDES: Readonly<BasicAppearanceOverrides> =
  {
    edgeLabelBackground: "follow-theme",
    edgeLabelBackgroundColor: "",
    lineColor: "",
    nodeBorderColor: "",
    nodeTextColor: "",
    fontFamily: "",
    fontSize: "",
    gridDefault: false
  };

export const DEFAULT_CUSTOM_APPEARANCE_SETTINGS: Readonly<CustomAppearanceSettings> =
  {
    basic: DEFAULT_BASIC_APPEARANCE_OVERRIDES,
    cssFiles: [],
    advancedCss: ""
  };

const MAX_FONT_FAMILY_LENGTH = 200;
const MIN_FONT_SIZE_PX = 8;
const MAX_FONT_SIZE_PX = 72;
const HEX_COLOR_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const FONT_SIZE_PATTERN = /^\s*(\d{1,2})(?:\.0+)?\s*px\s*$/i;
const REMOTE_PATH_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const WINDOWS_ABSOLUTE_PATH_PATTERN = /^[a-z]:[\\/]/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeEdgeLabelBackgroundMode(
  value: unknown
): EdgeLabelBackgroundMode {
  return value === "transparent" || value === "custom"
    ? value
    : "follow-theme";
}

export function normalizeAppearanceColor(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  if (!HEX_COLOR_PATTERN.test(trimmed)) {
    return "";
  }

  const hex = trimmed.slice(1).toLowerCase();
  if (hex.length === 3) {
    return `#${hex
      .split("")
      .map((character) => character + character)
      .join("")}`;
  }
  return `#${hex}`;
}

export function normalizeAppearanceFontFamily(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.length > MAX_FONT_FAMILY_LENGTH ||
    /[\u0000-\u001f<>{};]/.test(trimmed) ||
    /(?:url|expression)\s*\(/i.test(trimmed) ||
    /javascript\s*:/i.test(trimmed) ||
    /!important/i.test(trimmed)
  ) {
    return "";
  }

  return trimmed;
}

export function parseAppearanceFontSize(value: unknown): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const match = FONT_SIZE_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const size = Number.parseInt(match[1], 10);
  return size >= MIN_FONT_SIZE_PX && size <= MAX_FONT_SIZE_PX ? size : null;
}

export function normalizeAppearanceFontSize(value: unknown): string {
  const size = parseAppearanceFontSize(value);
  return size === null ? "" : `${size}px`;
}

/**
 * Vault paths are persisted as portable slash-separated paths. URL-like,
 * absolute, traversal, and non-CSS values are rejected instead of repaired so
 * a corrupt data.json cannot redirect reads outside the vault.
 */
export function normalizeVaultCssPath(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim().replace(/\\/g, "/");
  if (
    !trimmed ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    WINDOWS_ABSOLUTE_PATH_PATTERN.test(trimmed) ||
    REMOTE_PATH_PATTERN.test(trimmed) ||
    /[\u0000-\u001f?#]/.test(trimmed)
  ) {
    return null;
  }

  const segments = trimmed.split("/").filter((segment) => segment !== "");
  if (segments.some((segment) => segment === "." || segment === "..")) {
    return null;
  }

  const normalized = segments.join("/");
  return normalized.toLowerCase().endsWith(".css") ? normalized : null;
}

export function normalizeBasicAppearanceOverrides(
  value: unknown
): BasicAppearanceOverrides {
  const stored = isRecord(value) ? value : {};
  const rawBackgroundColor =
    typeof stored.edgeLabelBackgroundColor === "string"
      ? stored.edgeLabelBackgroundColor.trim()
      : "";
  const backgroundColor = normalizeAppearanceColor(
    stored.edgeLabelBackgroundColor
  );
  let edgeLabelBackground = normalizeEdgeLabelBackgroundMode(
    stored.edgeLabelBackground
  );
  if (
    edgeLabelBackground === "custom" &&
    rawBackgroundColor &&
    !backgroundColor
  ) {
    edgeLabelBackground = "follow-theme";
  }

  return {
    edgeLabelBackground,
    edgeLabelBackgroundColor: backgroundColor,
    lineColor: normalizeAppearanceColor(stored.lineColor),
    nodeBorderColor: normalizeAppearanceColor(stored.nodeBorderColor),
    nodeTextColor: normalizeAppearanceColor(stored.nodeTextColor),
    fontFamily: normalizeAppearanceFontFamily(stored.fontFamily),
    fontSize: normalizeAppearanceFontSize(stored.fontSize),
    gridDefault: normalizeBoolean(
      stored.gridDefault,
      DEFAULT_BASIC_APPEARANCE_OVERRIDES.gridDefault
    )
  };
}

export function normalizeCustomCssFiles(
  value: unknown
): readonly CustomCssFileRef[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set<string>();
  const files: CustomCssFileRef[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }

    const path = normalizeVaultCssPath(entry.path);
    if (!path || seen.has(path)) {
      continue;
    }

    seen.add(path);
    files.push({
      path,
      enabled:
        typeof entry.enabled === "boolean" ? entry.enabled : true
    });
  }
  return files;
}

export function replaceCustomCssFilePath(
  files: readonly CustomCssFileRef[],
  oldPath: string,
  newPath: string
): readonly CustomCssFileRef[] {
  const oldIndex = files.findIndex((file) => file.path === oldPath);
  if (oldIndex < 0) {
    return files;
  }

  const newIndex = files.findIndex((file) => file.path === newPath);
  if (newIndex < 0) {
    return files.map((file, index) =>
      index === oldIndex ? { path: newPath, enabled: file.enabled } : file
    );
  }

  const targetIndex = Math.min(oldIndex, newIndex);
  const mergedEnabled =
    files[oldIndex].enabled || files[newIndex].enabled;
  const insertionIndex = files
    .slice(0, targetIndex)
    .filter((file) => file.path !== oldPath && file.path !== newPath).length;
  const remaining = files.filter(
    (file) => file.path !== oldPath && file.path !== newPath
  );
  return [
    ...remaining.slice(0, insertionIndex),
    { path: newPath, enabled: mergedEnabled },
    ...remaining.slice(insertionIndex)
  ];
}

export function normalizeCustomAppearance(
  value: unknown
): CustomAppearanceSettings {
  const stored = isRecord(value) ? value : {};
  return {
    basic: normalizeBasicAppearanceOverrides(stored.basic),
    cssFiles: normalizeCustomCssFiles(stored.cssFiles),
    advancedCss:
      typeof stored.advancedCss === "string"
        ? stored.advancedCss.trim()
        : ""
  };
}

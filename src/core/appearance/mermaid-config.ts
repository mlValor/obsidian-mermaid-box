import type { DiagramColorTheme } from "../renderer/config";
import { parseAppearanceFontSize } from "./normalize";
import type {
  BasicAppearanceOverrides,
  MermaidAppearanceConfig
} from "./types";

export function createMermaidAppearanceConfig(
  basic: BasicAppearanceOverrides,
  colorTheme: DiagramColorTheme
): MermaidAppearanceConfig {
  const fontSizePx = parseAppearanceFontSize(basic.fontSize);
  const themeVariables: Record<string, string> = {};

  if (basic.fontFamily) {
    themeVariables.fontFamily = basic.fontFamily;
  }
  if (fontSizePx !== null) {
    themeVariables.fontSize = `${fontSizePx}px`;
  }

  // `official` intentionally has no explicit Mermaid theme. Merging palette
  // colors there would replace per-diagram defaults, so those colors are
  // applied through scoped CSS instead.
  if (colorTheme !== "official") {
    if (basic.lineColor) {
      themeVariables.lineColor = basic.lineColor;
    }
    if (basic.nodeBorderColor) {
      themeVariables.nodeBorder = basic.nodeBorderColor;
    }
    if (basic.edgeLabelBackground === "transparent") {
      themeVariables.edgeLabelBackground = "transparent";
    } else if (
      basic.edgeLabelBackground === "custom" &&
      basic.edgeLabelBackgroundColor
    ) {
      themeVariables.edgeLabelBackground =
        basic.edgeLabelBackgroundColor;
    }
  }

  return {
    fontFamily: basic.fontFamily || null,
    fontSizePx,
    themeVariables,
    signature: JSON.stringify([
      basic.fontFamily,
      basic.fontSize,
      colorTheme === "official" ? "" : basic.lineColor,
      colorTheme === "official" ? "" : basic.nodeBorderColor,
      colorTheme === "official" ? "" : basic.edgeLabelBackground,
      colorTheme === "official" ? "" : basic.edgeLabelBackgroundColor
    ])
  };
}

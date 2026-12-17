import {
  readCssByteLength
} from "./sanitize-css";
import type {
  AppearanceCssSources,
  BasicAppearanceOverrides,
  CompiledAppearanceCss
} from "./types";

export const APPEARANCE_SCOPE_SELECTOR =
  ".mermaid-box-viewer.mermaid-box-viewer";

export function scopeAppearanceCss(css: string): string {
  const trimmed = css.trim();
  if (!trimmed) {
    return "";
  }
  return `${APPEARANCE_SCOPE_SELECTOR} {\n${trimmed}\n}`;
}

export function composeBasicAppearanceCss(
  basic: BasicAppearanceOverrides
): string {
  const rules: string[] = [];

  if (basic.edgeLabelBackground !== "follow-theme") {
    const background =
      basic.edgeLabelBackground === "transparent"
        ? "transparent"
        : basic.edgeLabelBackgroundColor;
    if (background) {
      rules.push(
        [
          ".edgeLabel rect,",
          ".edgeLabel .label rect {",
          `  fill: ${background};`,
          "  opacity: 1;",
          "}",
          ".edgeLabel foreignObject > div,",
          ".edgeLabel .labelBkg,",
          ".edgeLabel .label,",
          ".edgeLabel p,",
          ".edgeLabel .label p,",
          ".edgeLabel {",
          `  background-color: ${background};`,
          "}"
        ].join("\n")
      );
    }
  }

  if (basic.lineColor) {
    rules.push(
      [
        ".flowchart-link,",
        ".edgePath path,",
        ".edgePaths path {",
        `  stroke: ${basic.lineColor};`,
        "}",
        ".arrowheadPath,",
        ".arrowMarkerPath,",
        ".marker,",
        "marker path,",
        "marker polygon,",
        "marker circle,",
        "marker rect,",
        ".marker path,",
        ".marker polygon,",
        ".marker circle,",
        ".marker rect {",
        `  fill: ${basic.lineColor};`,
        `  stroke: ${basic.lineColor};`,
        "}"
      ].join("\n")
    );
  }

  if (basic.nodeBorderColor) {
    rules.push(
      [
        ".node rect,",
        ".node circle,",
        ".node ellipse,",
        ".node polygon,",
        ".node path {",
        `  stroke: ${basic.nodeBorderColor};`,
        "}"
      ].join("\n")
    );
  }

  if (basic.nodeTextColor) {
    rules.push(
      [
        ".nodeLabel,",
        ".nodeLabel p,",
        ".node .label,",
        ".node .label text {",
        `  color: ${basic.nodeTextColor};`,
        `  fill: ${basic.nodeTextColor};`,
        "}"
      ].join("\n")
    );
  }

  if (basic.fontFamily) {
    rules.push(
      [
        ".nodeLabel,",
        ".edgeLabel,",
        ".node .label,",
        ".cluster-label {",
        `  font-family: ${basic.fontFamily};`,
        "}"
      ].join("\n")
    );
  }

  if (basic.fontSize) {
    rules.push(
      [
        ".nodeLabel,",
        ".edgeLabel,",
        ".node .label,",
        ".cluster-label {",
        `  font-size: ${basic.fontSize};`,
        "}"
      ].join("\n")
    );
  }

  return rules.join("\n\n");
}

export function composeAppearanceCss(
  sources: AppearanceCssSources
): CompiledAppearanceCss {
  const combined = [
    sources.basicCss.trim(),
    ...sources.fileCss.map((css) => css.trim()),
    sources.advancedCss.trim()
  ]
    .filter(Boolean)
    .join("\n\n");
  const css = scopeAppearanceCss(combined);
  return { css, bytes: readCssByteLength(css) };
}

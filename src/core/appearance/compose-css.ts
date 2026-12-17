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
      pushSelectorRules(
        rules,
        [".edgeLabel rect", ".edgeLabel .label rect"],
        [`fill: ${background}`, "opacity: 1"]
      );
      pushSelectorRules(
        rules,
        [
          ".edgeLabel foreignObject > div",
          ".edgeLabel .labelBkg",
          ".edgeLabel .label",
          ".edgeLabel p",
          ".edgeLabel .label p",
          ".edgeLabel"
        ],
        [`background-color: ${background}`]
      );
    }
  }

  if (basic.lineColor) {
    pushSelectorRules(
      rules,
      [".flowchart-link", ".edgePath path", ".edgePaths path"],
      [`stroke: ${basic.lineColor}`]
    );
    pushSelectorRules(
      rules,
      [
        ".arrowheadPath",
        ".arrowMarkerPath",
        ".marker",
        "marker path",
        "marker polygon",
        "marker circle",
        "marker rect",
        ".marker path",
        ".marker polygon",
        ".marker circle",
        ".marker rect"
      ],
      [`fill: ${basic.lineColor}`, `stroke: ${basic.lineColor}`]
    );
  }

  if (basic.nodeBorderColor) {
    pushSelectorRules(
      rules,
      [
        ".node rect",
        ".node circle",
        ".node ellipse",
        ".node polygon",
        ".node path"
      ],
      [`stroke: ${basic.nodeBorderColor}`]
    );
  }

  if (basic.nodeTextColor) {
    pushSelectorRules(
      rules,
      [".nodeLabel", ".nodeLabel p", ".node .label", ".node .label text"],
      [
        `color: ${basic.nodeTextColor}`,
        `fill: ${basic.nodeTextColor}`
      ]
    );
  }

  if (basic.fontFamily) {
    pushSelectorRules(
      rules,
      [".nodeLabel", ".edgeLabel", ".node .label", ".cluster-label"],
      [`font-family: ${basic.fontFamily}`]
    );
  }

  if (basic.fontSize) {
    pushSelectorRules(
      rules,
      [".nodeLabel", ".edgeLabel", ".node .label", ".cluster-label"],
      [`font-size: ${basic.fontSize}`]
    );
  }

  return rules.join("\n\n");
}

/**
 * Each selector gets its own rule and keeps one fixed specificity:
 * `&.mermaid-box-viewer :where(<selector>)` adds one class to the scope while
 * :where() discards the generated selector's own weight. This stays above
 * Mermaid's demoted (0, 2, 0) rules but does not outrank a single-class rule
 * from a later CSS file or advanced CSS. Splitting the selector list also
 * avoids CSS nesting inheriting the most specific list member's specificity.
 */
function pushSelectorRules(
  rules: string[],
  selectors: readonly string[],
  declarations: readonly string[]
): void {
  const body = declarations.map((line) => `  ${line};`).join("\n");
  for (const selector of selectors) {
    rules.push(
      `&.mermaid-box-viewer :where(${selector}) {\n${body}\n}`
    );
  }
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

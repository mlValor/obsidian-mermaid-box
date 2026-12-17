import type { ViewerContentSize } from "../viewer/viewer-state";

export function parseMermaidSvg(svgMarkup: string): SVGSVGElement {
  const parsed = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
  const parserError = parsed.querySelector("parsererror");

  if (parserError) {
    throw new Error("Mermaid returned invalid SVG markup.");
  }

  const root = parsed.documentElement;

  if (root.tagName.toLowerCase() !== "svg") {
    throw new Error("Mermaid did not return an SVG element.");
  }

  demoteMermaidSvgSelectorSpecificity(root);
  return document.importNode(root, true) as unknown as SVGSVGElement;
}

/**
 * Mermaid 12.4 prefixes every generated rule with the diagram ID. An ID
 * selector outranks the two-class viewer scope used by custom CSS, so scoped
 * overrides cannot win without !important.
 *
 * Wrapping the ID in :where() keeps per-diagram isolation while dropping its
 * specificity. Keeping one [id] attribute selector restores a single class
 * level: Mermaid still beats Obsidian defaults such as `.markdown-rendered p`
 * (equal specificity, later inline style wins), while custom CSS scoped by
 * `.mermaid-box-viewer.mermaid-box-viewer` beats Mermaid by one class.
 *
 * Do not move Mermaid's rules into @layer: unlayered Obsidian rules would
 * then override Mermaid's own layout resets and clip labels. This rewrite also
 * keeps exported SVGs working standalone because it only relies on the SVG's
 * own id attribute, not on an ancestor element.
 */
function demoteMermaidSvgSelectorSpecificity(root: Element): void {
  const diagramId = root.getAttribute("id");
  if (!diagramId) {
    return;
  }

  const selectorPattern = new RegExp(
    `(^|[{},])(\\s*)#${escapeRegExp(diagramId)}(?=[\\s{,:.#\\[>+~])`,
    "g"
  );
  const demotedSelector = `:where(#${diagramId})[id]`;

  for (const child of Array.from(root.children)) {
    if (child.tagName.toLowerCase() !== "style") {
      continue;
    }

    const css = child.textContent ?? "";
    if (!css.trim() || css.includes(demotedSelector)) {
      continue;
    }

    child.textContent = css.replace(
      selectorPattern,
      (_match: string, boundary: string, whitespace: string) =>
        `${boundary}${whitespace}${demotedSelector}`
    );
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function readSvgIntrinsicSize(
  svg: SVGSVGElement
): ViewerContentSize | null {
  const viewBox = svg.getAttribute("viewBox");
  if (viewBox) {
    const values = viewBox.trim().split(/[\s,]+/).map(Number);
    if (
      values.length === 4 &&
      values.every(Number.isFinite) &&
      values[2] > 0 &&
      values[3] > 0
    ) {
      return { width: values[2], height: values[3] };
    }
  }

  const width = readPixelDimension(svg.getAttribute("width"));
  const height = readPixelDimension(svg.getAttribute("height"));
  return width !== null && height !== null ? { width, height } : null;
}

function readPixelDimension(value: string | null): number | null {
  if (!value || value.endsWith("%")) {
    return null;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

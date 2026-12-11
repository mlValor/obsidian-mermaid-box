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

  return document.importNode(root, true) as unknown as SVGSVGElement;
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

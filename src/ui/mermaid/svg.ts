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
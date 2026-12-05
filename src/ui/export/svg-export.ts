export interface SvgExportOptions {
  readonly background?: string;
  readonly rasterizationSafe?: boolean;
}

export interface PreparedSvgExport {
  readonly svg: SVGSVGElement;
  readonly width: number;
  readonly height: number;
}

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const XLINK_NAMESPACE = "http://www.w3.org/1999/xlink";
const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
const INTERACTION_SELECTOR = [
  ".mermaid-box-hit-layer",
  ".mermaid-box-selection",
  ".mermaid-box-connection-handle",
  ".mermaid-box-toolbar",
  ".mermaid-box-export-menu",
  "[data-mermaid-box-interaction]"
].join(",");

export function prepareSvgForExport(
  source: SVGSVGElement,
  options: SvgExportOptions = {}
): PreparedSvgExport {
  const svg = source.cloneNode(true) as SVGSVGElement;
  for (const node of Array.from(svg.querySelectorAll(INTERACTION_SELECTOR))) {
    node.remove();
  }

  for (const element of [svg, ...Array.from(svg.querySelectorAll("*"))]) {
    removeMermaidBoxAttributes(element);
  }

  if (options.rasterizationSafe) {
    flattenForeignObjectsForRasterization(source, svg);
  }

  const viewBox = readViewBox(svg.getAttribute("viewBox"));
  const width =
    viewBox?.width ?? readPositiveDimension(svg.getAttribute("width"));
  const height =
    viewBox?.height ?? readPositiveDimension(svg.getAttribute("height"));
  if (width === null || height === null) {
    throw new Error("SVG export requires a positive width and height.");
  }

  if (!viewBox) {
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("xmlns", SVG_NAMESPACE);
  svg.setAttribute("xmlns:xlink", XLINK_NAMESPACE);

  if (options.background) {
    const bounds = viewBox ?? { x: 0, y: 0, width, height };
    const background = svg.ownerDocument.createElementNS(SVG_NAMESPACE, "rect");
    background.setAttribute("x", String(bounds.x));
    background.setAttribute("y", String(bounds.y));
    background.setAttribute("width", String(bounds.width));
    background.setAttribute("height", String(bounds.height));
    background.setAttribute("fill", options.background);
    svg.insertBefore(background, svg.firstChild);
  }

  return { svg, width, height };
}

export function serializeSvgForExport(
  source: SVGSVGElement,
  options: SvgExportOptions = {}
): { readonly markup: string; readonly width: number; readonly height: number } {
  const prepared = prepareSvgForExport(source, options);
  return {
    markup: new XMLSerializer().serializeToString(prepared.svg),
    width: prepared.width,
    height: prepared.height
  };
}

function flattenForeignObjectsForRasterization(
  source: SVGSVGElement,
  exported: SVGSVGElement
): void {
  const sourceLabels = Array.from(source.querySelectorAll("foreignObject"));
  const exportedLabels = Array.from(exported.querySelectorAll("foreignObject"));
  const view = source.ownerDocument.defaultView;

  exportedLabels.forEach((foreignObject, index) => {
    const sourceLabel = sourceLabels[index];
    const textElement = sourceLabel
      ? createSvgTextFromForeignObject(sourceLabel, view)
      : null;
    if (textElement) {
      foreignObject.replaceWith(textElement);
    } else {
      foreignObject.remove();
    }
  });
}

function createSvgTextFromForeignObject(
  foreignObject: SVGForeignObjectElement,
  view: Window | null
): SVGTextElement | null {
  const htmlLabel = foreignObject.firstElementChild;
  const text = readForeignObjectText(htmlLabel);
  if (!text) {
    return null;
  }

  const document = foreignObject.ownerDocument;
  const textElement = document.createElementNS(SVG_NAMESPACE, "text");
  const x = readCoordinate(foreignObject.getAttribute("x"));
  const y = readCoordinate(foreignObject.getAttribute("y"));
  const width = readCoordinate(foreignObject.getAttribute("width"));
  const height = readCoordinate(foreignObject.getAttribute("height"));
  const computed = htmlLabel && view ? view.getComputedStyle(htmlLabel) : null;
  const fontSize = readFontSize(computed?.fontSize);
  const lineHeight = readLineHeight(computed?.lineHeight, fontSize);
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const firstLineOffset = -((lines.length - 1) * lineHeight) / 2;

  textElement.setAttribute("x", String(centerX));
  textElement.setAttribute("y", String(centerY));
  textElement.setAttribute("text-anchor", "middle");
  textElement.setAttribute("dominant-baseline", "central");
  textElement.setAttribute("fill", computed?.color || "currentColor");
  textElement.setAttribute("font-family", computed?.fontFamily || "sans-serif");
  textElement.setAttribute("font-size", `${fontSize}px`);
  textElement.setAttribute("font-weight", computed?.fontWeight || "400");
  textElement.setAttribute("font-style", computed?.fontStyle || "normal");
  const transform = foreignObject.getAttribute("transform");
  if (transform) {
    textElement.setAttribute("transform", transform);
  }

  lines.forEach((line, index) => {
    const tspan = document.createElementNS(SVG_NAMESPACE, "tspan");
    tspan.setAttribute("x", String(centerX));
    tspan.setAttribute(
      "dy",
      String(index === 0 ? firstLineOffset : lineHeight)
    );
    tspan.textContent = line;
    textElement.append(tspan);
  });

  return textElement;
}

function readForeignObjectText(element: Element | null): string {
  if (!element) {
    return "";
  }

  if (element.namespaceURI === XHTML_NAMESPACE) {
    const htmlElement = element as HTMLElement;
    const innerText =
      typeof htmlElement.innerText === "string"
        ? htmlElement.innerText.trim()
        : "";
    if (innerText) {
      return innerText;
    }
  }

  return element.textContent?.trim() ?? "";
}

function readCoordinate(value: string | null): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function readFontSize(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 14;
}

function readLineHeight(value: string | undefined, fontSize: number): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fontSize * 1.2;
}

function removeMermaidBoxAttributes(element: Element): void {
  const classes = Array.from(element.classList).filter(
    (className) => !className.startsWith("mermaid-box-")
  );
  if (classes.length === 0) {
    element.removeAttribute("class");
  } else {
    element.setAttribute("class", classes.join(" "));
  }

  for (const attribute of Array.from(element.attributes)) {
    const name = attribute.name.toLowerCase();
    if (
      name.startsWith("data-mermaid-box-") ||
      name.startsWith("on") ||
      name === "tabindex" ||
      name === "contenteditable"
    ) {
      element.removeAttribute(attribute.name);
      continue;
    }

    if (
      (name === "href" || name === "xlink:href") &&
      isUnsafeUrl(attribute.value)
    ) {
      element.removeAttribute(attribute.name);
    }
  }
}

function readViewBox(
  value: string | null
): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | null {
  if (!value) {
    return null;
  }

  const values = value.trim().split(/[\s,]+/).map(Number);
  if (
    values.length !== 4 ||
    !values.every(Number.isFinite) ||
    values[2] <= 0 ||
    values[3] <= 0
  ) {
    return null;
  }

  return { x: values[0], y: values[1], width: values[2], height: values[3] };
}

function readPositiveDimension(value: string | null): number | null {
  if (!value || value.endsWith("%")) {
    return null;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isUnsafeUrl(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized.startsWith("javascript:") || normalized.startsWith("data:text/html");
}
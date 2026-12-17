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
 * Every selector is flattened to the same (0, 2, 0) specificity:
 * `:where(#id)[id][id] :where(<rest>)`. :where() keeps per-diagram isolation
 * while dropping both the ID and the original selector specificity; the two
 * repeated [id] attribute selectors restore a fixed two-class baseline.
 * Mermaid's own rules (including its high-specificity `data-look="neo"` and
 * colored-cluster rules) therefore still beat Obsidian defaults such as
 * `.markdown-rendered p`, while any custom CSS scoped by
 * `.mermaid-box-viewer.mermaid-box-viewer` beats Mermaid consistently.
 *
 * Do not move Mermaid's rules into @layer: unlayered Obsidian rules would
 * then override Mermaid's own layout resets and clip labels. This rewrite also
 * keeps exported SVGs working standalone because it only relies on the SVG's
 * own id attribute, not on an ancestor element.
 */
function demoteMermaidSvgSelectorSpecificity(root: Element): void {
  const diagramId = root.getAttribute("id");
  if (!diagramId || !/^[A-Za-z_][A-Za-z0-9_-]*$/.test(diagramId)) {
    return;
  }

  for (const child of Array.from(root.children)) {
    if (child.tagName.toLowerCase() !== "style") {
      continue;
    }

    const css = child.textContent ?? "";
    if (!css.trim()) {
      continue;
    }

    child.textContent = rewriteMermaidSvgCss(css, diagramId);
  }
}

function rewriteMermaidSvgCss(css: string, diagramId: string): string {
  const idSelector = `#${diagramId}`;
  if (!css.includes(idSelector)) {
    return css;
  }

  let index = 0;
  let output = "";

  while (index < css.length) {
    const segmentStart = index;
    index = skipWhitespaceAndComments(css, index);
    const leading = css.slice(segmentStart, index);
    if (index >= css.length) {
      output += leading;
      break;
    }

    const preludeStart = index;
    const preludeEnd = findPreludeEnd(css, index);
    if (preludeEnd < 0) {
      return css;
    }
    const prelude = css.slice(preludeStart, preludeEnd);
    const terminator = css[preludeEnd];

    if (terminator === ";") {
      output += leading + prelude + ";";
      index = preludeEnd + 1;
      continue;
    }
    if (terminator !== "{") {
      return css;
    }

    const blockEnd = findCssBlockEnd(css, preludeEnd);
    if (blockEnd < 0) {
      return css;
    }

    if (prelude.trimStart().startsWith("@")) {
      output += leading + prelude + css.slice(preludeEnd, blockEnd);
      index = blockEnd;
      continue;
    }

    const rewrittenPrelude = rewriteSelectorList(prelude.trim(), diagramId);
    if (rewrittenPrelude === null) {
      return css;
    }

    output += leading + rewrittenPrelude + css.slice(preludeEnd, blockEnd);
    index = blockEnd;
  }

  return output;
}

function rewriteSelectorList(
  selectorList: string,
  diagramId: string
): string | null {
  const selectors = splitSelectorList(selectorList);
  if (!selectors) {
    return null;
  }

  const rewritten: string[] = [];
  for (const selector of selectors) {
    const result = rewriteSingleSelector(selector, diagramId);
    if (result === null) {
      return null;
    }
    rewritten.push(result);
  }
  return rewritten.join(", ");
}

function rewriteSingleSelector(
  selector: string,
  diagramId: string
): string | null {
  const trimmed = selector.trim();
  const idSelector = `#${diagramId}`;
  if (!trimmed.startsWith(idSelector)) {
    return trimmed;
  }

  const suffix = trimmed.slice(idSelector.length);
  const splitIndex = findSelectorSplitIndex(suffix);
  const prefix = idSelector + suffix.slice(0, splitIndex);
  const remainder = suffix.slice(splitIndex).trim();
  const anchor = `:where(${prefix})[id][id]`;

  if (!remainder) {
    return anchor;
  }

  const combinatorMatch = /^([>+~])\s*/.exec(remainder);
  if (combinatorMatch) {
    const right = remainder.slice(combinatorMatch[0].length).trim();
    return right ? `${anchor} ${combinatorMatch[1]} :where(${right})` : null;
  }

  return `${anchor} :where(${remainder})`;
}

function findSelectorSplitIndex(suffix: string): number {
  let parentheses = 0;
  let brackets = 0;
  let index = 0;

  while (index < suffix.length) {
    const character = suffix[index];
    if (character === '"' || character === "'") {
      const stringEnd = skipCssString(suffix, index, character);
      if (stringEnd < 0) {
        return suffix.length;
      }
      index = stringEnd;
      continue;
    }
    if (character === "(") {
      parentheses += 1;
    } else if (character === ")") {
      parentheses = Math.max(0, parentheses - 1);
    } else if (character === "[") {
      brackets += 1;
    } else if (character === "]") {
      brackets = Math.max(0, brackets - 1);
    } else if (
      parentheses === 0 &&
      brackets === 0 &&
      (/\s/.test(character) ||
        character === ">" ||
        character === "+" ||
        character === "~")
    ) {
      return index;
    }
    index += 1;
  }
  return suffix.length;
}

function splitSelectorList(selectorList: string): string[] | null {
  const selectors: string[] = [];
  let start = 0;
  let parentheses = 0;
  let brackets = 0;
  let index = 0;

  while (index < selectorList.length) {
    const character = selectorList[index];
    if (character === "/" && selectorList[index + 1] === "*") {
      const commentEnd = selectorList.indexOf("*/", index + 2);
      if (commentEnd < 0) {
        return null;
      }
      index = commentEnd + 2;
      continue;
    }
    if (character === '"' || character === "'") {
      const stringEnd = skipCssString(selectorList, index, character);
      if (stringEnd < 0) {
        return null;
      }
      index = stringEnd;
      continue;
    }
    if (character === "(") {
      parentheses += 1;
    } else if (character === ")") {
      parentheses -= 1;
    } else if (character === "[") {
      brackets += 1;
    } else if (character === "]") {
      brackets -= 1;
    }
    if (parentheses < 0 || brackets < 0) {
      return null;
    }
    if (character === "," && parentheses === 0 && brackets === 0) {
      selectors.push(selectorList.slice(start, index).trim());
      start = index + 1;
    }
    index += 1;
  }
  if (parentheses !== 0 || brackets !== 0) {
    return null;
  }
  selectors.push(selectorList.slice(start).trim());
  return selectors.every(Boolean) ? selectors : null;
}

function findPreludeEnd(css: string, start: number): number {
  let parentheses = 0;
  let brackets = 0;
  let index = start;

  while (index < css.length) {
    const character = css[index];
    if (character === "/" && css[index + 1] === "*") {
      const commentEnd = css.indexOf("*/", index + 2);
      if (commentEnd < 0) {
        return -1;
      }
      index = commentEnd + 2;
      continue;
    }
    if (character === '"' || character === "'") {
      const stringEnd = skipCssString(css, index, character);
      if (stringEnd < 0) {
        return -1;
      }
      index = stringEnd;
      continue;
    }
    if (character === "(") {
      parentheses += 1;
    } else if (character === ")") {
      parentheses -= 1;
    } else if (character === "[") {
      brackets += 1;
    } else if (character === "]") {
      brackets -= 1;
    }
    if (parentheses < 0 || brackets < 0) {
      return -1;
    }
    if (
      parentheses === 0 &&
      brackets === 0 &&
      (character === "{" || character === ";" || character === "}")
    ) {
      return index;
    }
    index += 1;
  }
  return -1;
}

function findCssBlockEnd(css: string, openBraceIndex: number): number {
  let depth = 0;
  let index = openBraceIndex;

  while (index < css.length) {
    const character = css[index];
    if (character === "/" && css[index + 1] === "*") {
      const commentEnd = css.indexOf("*/", index + 2);
      if (commentEnd < 0) {
        return -1;
      }
      index = commentEnd + 2;
      continue;
    }
    if (character === '"' || character === "'") {
      const stringEnd = skipCssString(css, index, character);
      if (stringEnd < 0) {
        return -1;
      }
      index = stringEnd;
      continue;
    }
    if (character === "{") {
      depth += 1;
    } else if (character === "}") {
      depth -= 1;
      if (depth === 0) {
        return index + 1;
      }
    }
    index += 1;
  }
  return -1;
}

function skipWhitespaceAndComments(css: string, start: number): number {
  let index = start;
  while (index < css.length) {
    if (/\s/.test(css[index])) {
      index += 1;
      continue;
    }
    if (css[index] === "/" && css[index + 1] === "*") {
      const commentEnd = css.indexOf("*/", index + 2);
      if (commentEnd < 0) {
        return css.length;
      }
      index = commentEnd + 2;
      continue;
    }
    break;
  }
  return index;
}

function skipCssString(css: string, start: number, quote: string): number {
  let index = start + 1;
  while (index < css.length) {
    const character = css[index];
    if (character === "\\") {
      index += 2;
      continue;
    }
    if (character === quote) {
      return index + 1;
    }
    if (character === "\n" || character === "\r") {
      return -1;
    }
    index += 1;
  }
  return -1;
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

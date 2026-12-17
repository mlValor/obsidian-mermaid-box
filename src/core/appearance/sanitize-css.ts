import type { CssValidationResult } from "./types";

export const MAX_CSS_FILE_BYTES = 200 * 1024;
export const MAX_ADVANCED_CSS_BYTES = 100 * 1024;
export const MAX_TOTAL_CSS_BYTES = 1024 * 1024;

const ALLOWED_AT_RULES = new Set(["media", "supports", "container"]);
const FORBIDDEN_PROPERTIES = new Set(["behavior", "-moz-binding"]);
const FORBIDDEN_FUNCTIONS = new Set([
  "url",
  "expression",
  "image",
  "image-set",
  "-webkit-image-set",
  "cross-fade"
]);
const encoder = new TextEncoder();

export function readCssByteLength(css: string): number {
  return encoder.encode(css).byteLength;
}

export function sanitizeAppearanceCss(
  source: string,
  maximumBytes: number
): CssValidationResult {
  const css = source.trim();
  const bytes = readCssByteLength(css);
  if (bytes > maximumBytes) {
    return {
      ok: false,
      status: "too-large",
      detail: `${bytes} > ${maximumBytes}`
    };
  }
  if (!css) {
    return { ok: true, css: "", bytes: 0 };
  }

  const forbidden = findForbiddenCss(css);
  if (forbidden) {
    return { ok: false, status: "rejected", detail: forbidden };
  }

  return { ok: true, css, bytes };
}

/**
 * This is deliberately a reject-only scanner, not a CSS parser. It decodes
 * CSS escapes before comparing identifiers so `u\72l()` cannot bypass the
 * network URL ban, and it rejects structurally unbalanced input before the
 * browser sees it.
 */
function findForbiddenCss(css: string): string | null {
  let index = 0;
  let braces = 0;
  let parentheses = 0;

  while (index < css.length) {
    const character = css[index];

    if (character === "/" && css[index + 1] === "*") {
      const end = css.indexOf("*/", index + 2);
      if (end === -1) {
        return "unterminated comment";
      }
      index = end + 2;
      continue;
    }

    if (character === '"' || character === "'") {
      const end = skipCssString(css, index, character);
      if (end === -1) {
        return "unterminated string";
      }
      index = end;
      continue;
    }

    if (character === "@") {
      const atRule = readIdent(css, index + 1);
      if (!atRule) {
        return "invalid at-rule";
      }
      if (!ALLOWED_AT_RULES.has(atRule.value.toLowerCase())) {
        return `@${atRule.value} is not allowed`;
      }
      index = atRule.end;
      continue;
    }

    if (character === "!" && isImportantAhead(css, index + 1)) {
      return "!important is not allowed";
    }

    if (character === "\\" || isIdentCharacter(character)) {
      const identifier = readIdent(css, index);
      if (!identifier) {
        return "invalid CSS escape";
      }
      const name = identifier.value.toLowerCase();
      const next = skipWhitespaceAndComments(css, identifier.end);
      if (
        FORBIDDEN_PROPERTIES.has(name) &&
        css[next] === ":" &&
        isAfterDeclarationBoundary(css, index)
      ) {
        return `${identifier.value} is not allowed`;
      }
      if (identifier.end < css.length && css[identifier.end] === "(") {
        if (FORBIDDEN_FUNCTIONS.has(name)) {
          return `${identifier.value}() is not allowed`;
        }
      }
      if (
        name === "javascript" &&
        css[next] === ":" &&
        isAfterDeclarationBoundary(css, index)
      ) {
        return "javascript: is not allowed";
      }
      index = identifier.end;
      continue;
    }

    if (character === "{") {
      braces += 1;
    } else if (character === "}") {
      braces -= 1;
      if (braces < 0) {
        return "unbalanced braces";
      }
    } else if (character === "(") {
      parentheses += 1;
    } else if (character === ")") {
      parentheses -= 1;
      if (parentheses < 0) {
        return "unbalanced parentheses";
      }
    }
    index += 1;
  }

  if (braces !== 0) {
    return "unbalanced braces";
  }
  if (parentheses !== 0) {
    return "unbalanced parentheses";
  }
  return null;
}

interface CssIdent {
  readonly value: string;
  readonly end: number;
}

function readIdent(source: string, start: number): CssIdent | null {
  let index = start;
  let value = "";
  while (index < source.length) {
    const character = source[index];
    if (character === "\\") {
      const decoded = readEscape(source, index);
      if (!decoded) {
        return null;
      }
      value += decoded.value;
      index = decoded.end;
      continue;
    }
    if (!isIdentCharacter(character)) {
      break;
    }
    value += character;
    index += 1;
  }
  return value ? { value, end: index } : null;
}

function readEscape(
  source: string,
  start: number
): { readonly value: string; readonly end: number } | null {
  let index = start + 1;
  if (index >= source.length) {
    return null;
  }

  const hex = /^[0-9a-f]{1,6}/i.exec(source.slice(index, index + 6));
  if (hex) {
    index += hex[0].length;
    if (/\s/.test(source[index] ?? "")) {
      index += 1;
    }
    const codePoint = Number.parseInt(hex[0], 16);
    return {
      value:
        codePoint === 0 || codePoint > 0x10ffff
          ? "\ufffd"
          : String.fromCodePoint(codePoint),
      end: index
    };
  }

  return { value: source[index], end: index + 1 };
}

function skipCssString(
  source: string,
  start: number,
  quote: string
): number {
  let index = start + 1;
  while (index < source.length) {
    const character = source[index];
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

function isImportantAhead(source: string, start: number): boolean {
  const next = skipWhitespaceAndComments(source, start);
  const identifier = readIdent(source, next);
  return identifier?.value.toLowerCase() === "important";
}

function skipWhitespaceAndComments(source: string, start: number): number {
  let index = start;
  while (index < source.length) {
    if (/\s/.test(source[index])) {
      index += 1;
      continue;
    }
    if (source[index] === "/" && source[index + 1] === "*") {
      const end = source.indexOf("*/", index + 2);
      if (end === -1) {
        return source.length;
      }
      index = end + 2;
      continue;
    }
    break;
  }
  return index;
}

function isIdentCharacter(character: string): boolean {
  return /[a-zA-Z0-9_-]/.test(character);
}

function isAfterDeclarationBoundary(source: string, start: number): boolean {
  let index = start - 1;
  while (index >= 0 && /\s/.test(source[index])) {
    index -= 1;
  }
  return index < 0 || /[:;{}]/.test(source[index]);
}

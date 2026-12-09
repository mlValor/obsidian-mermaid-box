const INVALID_FILE_NAME_CHARACTER = /[<>:"/\\|?*]/;
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const MAX_BASE_NAME_LENGTH = 80;

function replaceUnsafeFileNameCharacters(value: string): string {
  return Array.from(value, (character) =>
    INVALID_FILE_NAME_CHARACTER.test(character) ||
    character.charCodeAt(0) < 0x20
      ? "-"
      : character
  ).join("");
}

export function sanitizeExportBaseName(
  input: string,
  fallback = "mermaid-diagram"
): string {
  const normalized = replaceUnsafeFileNameCharacters(input.normalize("NFKC"))
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "");
  const limited = Array.from(normalized).slice(0, MAX_BASE_NAME_LENGTH).join("");
  const candidate = limited || fallback;
  return WINDOWS_RESERVED_NAME.test(candidate) ? `_${candidate}` : candidate;
}

export function createExportFileName(
  baseName: string,
  extension: string,
  suffix = ""
): string {
  const safeBaseName = sanitizeExportBaseName(baseName);
  const safeSuffix = replaceUnsafeFileNameCharacters(suffix).trim();
  const safeExtension =
    extension.replace(/^\./, "").replace(/[^a-z0-9]/gi, "").toLowerCase() ||
    "txt";
  return `${safeBaseName}${safeSuffix}.${safeExtension}`;
}

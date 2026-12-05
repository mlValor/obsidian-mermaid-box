const INVALID_FILE_NAME_CHARACTERS = /[<>:"/\\|?*\u0000-\u001f]/g;
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const MAX_BASE_NAME_LENGTH = 80;

export function sanitizeExportBaseName(
  input: string,
  fallback = "mermaid-diagram"
): string {
  const normalized = input
    .normalize("NFKC")
    .replace(INVALID_FILE_NAME_CHARACTERS, "-")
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
  const safeSuffix = suffix.replace(INVALID_FILE_NAME_CHARACTERS, "-").trim();
  const safeExtension =
    extension.replace(/^\./, "").replace(/[^a-z0-9]/gi, "").toLowerCase() ||
    "txt";
  return `${safeBaseName}${safeSuffix}.${safeExtension}`;
}
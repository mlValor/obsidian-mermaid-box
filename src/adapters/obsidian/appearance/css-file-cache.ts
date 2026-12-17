import type { App } from "obsidian";
import {
  MAX_CSS_FILE_BYTES,
  readCssByteLength,
  sanitizeAppearanceCss,
  type AppearanceSourceResult
} from "../../../core/appearance";

export class CssFileCache {
  private readonly files = new Map<string, AppearanceSourceResult>();

  constructor(private readonly app: App) {}

  get(path: string): AppearanceSourceResult | undefined {
    return this.files.get(path);
  }

  set(path: string, file: AppearanceSourceResult): void {
    this.files.set(path, file);
  }

  delete(path: string): void {
    this.files.delete(path);
  }

  retain(paths: ReadonlySet<string>): void {
    for (const path of Array.from(this.files.keys())) {
      if (!paths.has(path)) {
        this.files.delete(path);
      }
    }
  }

  markMissing(path: string): void {
    this.files.set(path, {
      status: "missing",
      css: "",
      bytes: 0
    });
  }

  async read(path: string): Promise<AppearanceSourceResult> {
    try {
      const stat = await this.app.vault.adapter.stat(path);
      if (!stat || stat.type !== "file") {
        return { status: "missing", css: "", bytes: 0 };
      }
      if (stat.size > MAX_CSS_FILE_BYTES) {
        return {
          status: "too-large",
          css: "",
          bytes: stat.size
        };
      }

      const source = await this.app.vault.adapter.read(path);
      const validation = sanitizeAppearanceCss(
        source,
        MAX_CSS_FILE_BYTES
      );
      if (!validation.ok) {
        return {
          status: validation.status,
          css: "",
          bytes: readCssByteLength(source),
          detail: validation.detail
        };
      }
      return {
        status: "loaded",
        css: validation.css,
        bytes: validation.bytes
      };
    } catch (error) {
      return {
        status: "read-error",
        css: "",
        bytes: 0,
        detail: error instanceof Error ? error.message : String(error)
      };
    }
  }
}

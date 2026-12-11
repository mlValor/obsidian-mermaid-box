import type { MermaidConfig } from "mermaid";
import type { PluginStrings } from "../../core/i18n";
import { renderMermaidSvg } from "../../core/renderer";
import { copyTextToClipboard } from "../clipboard";
import type { ViewerContentSize } from "../viewer/viewer-state";
import { parseMermaidSvg, readSvgIntrinsicSize } from "./svg";

export interface MermaidDiagramRendererOptions {
  readonly getConfig: () => MermaidConfig;
  /**
   * Identifies one block's render inputs (source plus theme/typography).
   * Cache hits reuse the official Mermaid output after a widget remount.
   */
  readonly getCacheKey?: (source: string) => string;
  readonly getStrings: () => PluginStrings;
  readonly version: string;
}

interface CachedRender {
  readonly svg: string;
  readonly bindFunctions?: (element: HTMLElement) => void;
}

const RENDER_CACHE_LIMIT = 24;
const renderCache = new Map<string, CachedRender>();

/**
 * Renders a diagram ahead of the CodeMirror viewport during idle time and
 * stores the official SVG in the same cache used by mounted surfaces.
 */
export async function prewarmMermaidRender(
  source: string,
  config: MermaidConfig,
  cacheKey: string
): Promise<ViewerContentSize | null> {
  const trimmed = source.trim();
  if (!trimmed) {
    return null;
  }

  const cached = takeCachedRender(cacheKey);
  if (cached) {
    return readRenderSize(cached.svg);
  }

  const result = await renderMermaidSvg(trimmed, config);
  rememberCachedRender(cacheKey, result);
  return readRenderSize(result.svg);
}

function readRenderSize(svgMarkup: string): ViewerContentSize | null {
  try {
    return readSvgIntrinsicSize(parseMermaidSvg(svgMarkup));
  } catch {
    return null;
  }
}

/**
 * Host-neutral Mermaid SVG renderer. Platform adapters provide configuration
 * and localized labels so this component can also run outside Obsidian.
 */
export class MermaidDiagramRenderer {
  private renderVersion = 0;
  private destroyed = false;
  private readonly element: HTMLElement;
  private readonly options: MermaidDiagramRendererOptions;
  private source: string;

  constructor(
    element: HTMLElement,
    source: string,
    options: MermaidDiagramRendererOptions
  ) {
    this.element = element;
    this.source = source;
    this.options = options;
  }

  async refresh(): Promise<void> {
    const version = ++this.renderVersion;
    const text = this.options.getStrings();

    this.element.classList.remove("mermaid-box-error");
    this.element.classList.add("mermaid-box-official");

    if (!this.source.trim()) {
      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      showRenderError(
        this.element,
        text.emptyDiagramError,
        text.renderErrorTitle,
        text
      );
      return;
    }

    const cacheKey = this.options.getCacheKey?.(this.source);
    if (cacheKey) {
      const cached = takeCachedRender(cacheKey);
      if (cached) {
        try {
          const svg = parseMermaidSvg(cached.svg);
          svg.setAttribute("data-mermaid-box-version", this.options.version);
          this.element.dataset.mermaidBoxVersion = this.options.version;
          this.element.replaceChildren(svg);
          this.element.classList.remove("mermaid-box-error");
          cached.bindFunctions?.(this.element);
          return;
        } catch (error) {
          console.warn("MermaidBox: cached SVG could not be reused.", error);
        }
      }
    }

    try {
      const result = await renderMermaidSvg(
        this.source.trim(),
        this.options.getConfig()
      );

      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      const svg = parseMermaidSvg(result.svg);
      svg.setAttribute("data-mermaid-box-version", this.options.version);
      this.element.dataset.mermaidBoxVersion = this.options.version;
      this.element.replaceChildren(svg);
      this.element.classList.remove("mermaid-box-error");
      result.bindFunctions?.(this.element);
      if (cacheKey) {
        rememberCachedRender(cacheKey, result);
      }
    } catch (error) {
      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      console.error("MermaidBox: failed to render Mermaid diagram", error);
      const message = error instanceof Error ? error.message : String(error);
      showRenderError(this.element, message, text.renderErrorTitle, text);
    }
  }

  setSource(source: string): void {
    this.source = source;
  }

  destroy(): void {
    this.destroyed = true;
    this.renderVersion++;
    this.element.replaceChildren();
  }
}

function takeCachedRender(key: string): CachedRender | null {
  const cached = renderCache.get(key);
  if (!cached) {
    return null;
  }
  renderCache.delete(key);
  renderCache.set(key, cached);
  return cached;
}

function rememberCachedRender(key: string, render: CachedRender): void {
  renderCache.delete(key);
  renderCache.set(key, render);
  while (renderCache.size > RENDER_CACHE_LIMIT) {
    const oldest = renderCache.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    renderCache.delete(oldest);
  }
}

function showRenderError(
  element: HTMLElement,
  message: string,
  title: string,
  labels: PluginStrings
): void {
  element.replaceChildren();
  element.classList.add("mermaid-box-error");

  const header = document.createElement("div");
  header.className = "mermaid-box-error__header";
  const heading = document.createElement("div");
  heading.className = "mermaid-box-error__title";
  heading.textContent = title;
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.className = "mermaid-box-error__copy";
  copyButton.textContent = labels.renderErrorCopy;
  copyButton.addEventListener("click", () => {
    void copyTextToClipboard(message).then((copied) => {
      copyButton.textContent = copied
        ? labels.renderErrorCopied
        : labels.renderErrorCopyFailed;
      copyButton.classList.toggle("is-success", copied);
      copyButton.classList.toggle("is-error", !copied);
    });
  });
  header.append(heading, copyButton);

  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.textContent = message;
  pre.append(code);
  element.append(header, pre);
}

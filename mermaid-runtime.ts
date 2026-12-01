import mermaid from "mermaid";
import { getStrings, type LanguageSetting } from "./i18n";

export { mermaid };

export const MERMAID_VERSION = "12.4.0";

interface PeleRenderOptions {
  config?: Record<string, unknown>;
  fontFamily?: string;
  onRender?: (mounted: PeleMounted) => void;
  onError?: (error: unknown) => void;
}

export interface PeleMounted {
  readonly source: string;
  readonly error: unknown;
  readonly result: unknown;
  update(source: string): void;
  refresh(): void;
  destroy(): void;
}

export interface PeleApi {
  mount(
    element: HTMLElement,
    source: string,
    options?: PeleRenderOptions
  ): PeleMounted;
  [key: string]: unknown;
}

let renderCounter = 0;

export function createPeleAdapter(
  originalPele: PeleApi | undefined,
  getLanguage: () => LanguageSetting
): PeleApi {
  const adapter = Object.create(originalPele ?? Object.prototype) as PeleApi;

  const mount: PeleApi["mount"] = (
    element: HTMLElement,
    source: string,
    options: PeleRenderOptions = {}
  ): PeleMounted => {
    let currentSource = source;
    let currentError: unknown = undefined;
    let currentResult: unknown = undefined;
    let renderVersion = 0;
    let destroyed = false;

    const mounted: PeleMounted = {
      get source() {
        return currentSource;
      },
      get error() {
        return currentError;
      },
      get result() {
        return currentResult;
      },
      update(nextSource: string) {
        currentSource = nextSource;
        void render();
      },
      refresh() {
        void render();
      },
      destroy() {
        destroyed = true;
        renderVersion++;
        element.replaceChildren();
      }
    };

    const render = async (): Promise<void> => {
      const version = ++renderVersion;
      const language = getLanguage();
      const text = getStrings(language);

      element.classList.remove("mermaid-box-error");
      element.classList.add("mermaid-box-official");

      if (!currentSource.trim()) {
        currentError = new Error(text.emptyDiagramError);
        showError(element, text.emptyDiagramError, text.renderErrorTitle);
        options.onError?.(currentError);
        return;
      }

      try {
        mermaid.initialize({
          ...options.config,
          startOnLoad: false,
          securityLevel: "strict",
          suppressErrorRendering: true,
          theme: document.body.classList.contains("theme-dark")
            ? "dark"
            : "default",
          fontFamily:
            options.fontFamily ??
            getComputedStyle(document.body).getPropertyValue("--font-mermaid")
        });

        const id = `mermaid-box-${Date.now()}-${renderCounter++}`;
        const result = await mermaid.render(id, currentSource.trim());

        if (destroyed || version !== renderVersion) {
          return;
        }

        const svg = parseSvg(result.svg);
        svg.setAttribute("data-mermaid-box-version", MERMAID_VERSION);
        element.replaceChildren(svg);
        currentError = undefined;
        currentResult = result;
        result.bindFunctions?.(element);
        options.onRender?.(mounted);
      } catch (error) {
        if (destroyed || version !== renderVersion) {
          return;
        }

        currentError = error;
        const message = error instanceof Error ? error.message : String(error);
        console.error("MermaidBox: failed to render Mermaid diagram", error);
        showError(element, message, text.renderErrorTitle);
        options.onError?.(error);
      }
    };

    void render();
    return mounted;
  };

  Object.defineProperty(adapter, "mount", {
    configurable: true,
    enumerable: true,
    writable: true,
    value: mount
  });

  return adapter;
}

function parseSvg(svg: string): SVGSVGElement {
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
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

function showError(element: HTMLElement, message: string, title: string): void {
  element.replaceChildren();
  element.classList.add("mermaid-box-error");
  element.createDiv({ cls: "mermaid-box-error__title", text: title });
  element.createEl("pre").createEl("code", { text: message });
}
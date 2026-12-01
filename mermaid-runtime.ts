import mermaid from "mermaid";
import { getStrings, type LanguageSetting } from "./i18n";

export { mermaid };

export const MERMAID_VERSION = "12.4.0";

export class OfficialMermaidRenderer {
  private renderVersion = 0;
  private destroyed = false;
  private readonly element: HTMLElement;
  private readonly source: string;
  private readonly getLanguage: () => LanguageSetting;

  constructor(
    element: HTMLElement,
    source: string,
    getLanguage: () => LanguageSetting
  ) {
    this.element = element;
    this.source = source;
    this.getLanguage = getLanguage;
  }

  async refresh(): Promise<void> {
    const version = ++this.renderVersion;
    const language = this.getLanguage();
    const text = getStrings(language);

    this.element.classList.remove("mermaid-box-error");
    this.element.classList.add("mermaid-box-official");

    if (!this.source.trim()) {
      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      showError(this.element, text.emptyDiagramError, text.renderErrorTitle);
      return;
    }

    try {
      const result = await enqueueRender(async () => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          suppressErrorRendering: true,
          theme: document.body.classList.contains("theme-dark")
            ? "dark"
            : "default",
          fontFamily:
            getComputedStyle(document.body).getPropertyValue("--font-mermaid") ||
            "sans-serif"
        });

        return mermaid.render(nextRenderId(), this.source.trim());
      });

      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      const svg = parseSvg(result.svg);
      svg.setAttribute("data-mermaid-box-version", MERMAID_VERSION);
      this.element.dataset.mermaidBoxVersion = MERMAID_VERSION;
      this.element.replaceChildren(svg);
      this.element.classList.remove("mermaid-box-error");
      result.bindFunctions?.(this.element);
    } catch (error) {
      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      console.error("MermaidBox: failed to render Mermaid diagram", error);
      const message = error instanceof Error ? error.message : String(error);
      showError(this.element, message, text.renderErrorTitle);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.renderVersion++;
    this.element.replaceChildren();
  }
}

let renderQueue: Promise<void> = Promise.resolve();
let renderCounter = 0;

function enqueueRender<T>(task: () => Promise<T>): Promise<T> {
  const next = renderQueue.then(task, task);
  renderQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function nextRenderId(): string {
  return `mermaid-box-${Date.now()}-${renderCounter++}`;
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

const STYLE_ATTRIBUTE = "data-mermaid-box-appearance";

/**
 * Owns the single scoped custom-CSS node. The controller never uses innerHTML;
 * the browser receives the already-sanitized text only through textContent.
 */
export class AppearanceStyleElement {
  private element: HTMLStyleElement | null = null;
  private css = "";

  constructor(private readonly ownerDocument: Document = document) {}

  setCss(css: string): void {
    if (
      css === this.css &&
      (!css || this.element?.isConnected === true)
    ) {
      return;
    }

    this.css = css;
    if (!css) {
      this.remove();
      return;
    }

    const element = this.ensureElement();
    element.textContent = css;
  }

  clear(): void {
    this.css = "";
    this.remove();
  }

  destroy(): void {
    this.clear();
  }

  private ensureElement(): HTMLStyleElement {
    if (this.element?.isConnected) {
      return this.element;
    }

    const existing = this.ownerDocument.head.querySelector<HTMLStyleElement>(
      `style[${STYLE_ATTRIBUTE}]`
    );
    if (existing) {
      this.element = existing;
      return existing;
    }

    const element = this.ownerDocument.createElement("style");
    element.setAttribute(STYLE_ATTRIBUTE, "");
    this.ownerDocument.head.append(element);
    this.element = element;
    return element;
  }

  private remove(): void {
    this.element?.remove();
    this.element = null;
  }
}

import {
  EditorView,
  PluginValue,
  ViewPlugin,
  ViewUpdate
} from "@codemirror/view";
import type { LanguageSetting } from "./i18n";
import {
  OfficialMermaidRenderer,
  type DiagramColorTheme
} from "./mermaid-runtime";

const WIDGET_SELECTOR = ".cm-embed-block.cm-lang-mermaid";
const HOST_CLASS = "mermaid-box-live-host";
const HIDDEN_CLASS = "mermaid-box-live-hidden";
const GUARD_CLASS = "mermaid-box-live-guard";
const CORE_OUTPUT_SELECTOR = ".mermaid, .mermaid-wrapper";
const FENCE_PATTERN = /^\s*(`{3,}|~{3,})\s*([A-Za-z0-9_+-]*)/;
const CLOSING_FENCE_PATTERN = /^\s*(`{3,}|~{3,})\s*$/;

interface LivePreviewHost {
  isOfficialRendererEnabled(): boolean;
  getMermaidLanguage(): LanguageSetting;
  getDiagramColorTheme(): DiagramColorTheme;
  registerLivePreviewRescan(callback: (force: boolean) => void): () => void;
}

interface ManagedEntry {
  source: string;
  renderer: OfficialMermaidRenderer;
}

export function createLivePreviewExtension(plugin: LivePreviewHost) {
  return ViewPlugin.fromClass(
    class implements PluginValue {
      private readonly managed = new Map<HTMLElement, ManagedEntry>();
      private readonly observer: MutationObserver;
      private readonly unregisterRescan: () => void;
      private scheduled = false;
      private forceRender = false;
      private destroyed = false;

      constructor(private readonly view: EditorView) {
        this.observer = new MutationObserver(() => this.schedule());
        this.observer.observe(view.dom, { childList: true, subtree: true });
        this.unregisterRescan = plugin.registerLivePreviewRescan((force) => {
          this.forceRender = this.forceRender || force;
          this.schedule();
        });
        this.schedule();
      }

      update(update: ViewUpdate): void {
        if (update.docChanged || update.viewportChanged) {
          this.schedule();
        }
      }

      docViewUpdate(): void {
        this.scan();
      }

      destroy(): void {
        this.destroyed = true;
        this.unregisterRescan();
        this.observer.disconnect();
        for (const [widget, entry] of Array.from(this.managed)) {
          this.dispose(widget, entry);
        }
        this.managed.clear();
      }

      private schedule(): void {
        if (this.scheduled || this.destroyed) {
          return;
        }

        this.scheduled = true;
        window.requestAnimationFrame(() => {
          this.scheduled = false;
          if (!this.destroyed) {
            this.scan();
          }
        });
      }

      private scan(): void {
        if (this.forceRender) {
          for (const [widget, entry] of Array.from(this.managed)) {
            this.dispose(widget, entry);
            this.managed.delete(widget);
          }
          this.forceRender = false;
        }

        for (const [widget, entry] of Array.from(this.managed)) {
          if (!widget.isConnected) {
            this.dispose(widget, entry);
            this.managed.delete(widget);
          }
        }

        const widgets = Array.from(
          this.view.dom.querySelectorAll<HTMLElement>(WIDGET_SELECTOR)
        );

        for (const widget of widgets) {
          this.ensureRenderer(widget);
        }
      }

      private ensureRenderer(widget: HTMLElement): void {
        if (!plugin.isOfficialRendererEnabled()) {
          this.releaseWidget(widget);
          return;
        }

        const source = this.findSource(widget);
        if (source === null) {
          return;
        }

        const current = this.managed.get(widget);
        const host = widget.querySelector<HTMLElement>(`:scope > .${HOST_CLASS}`);

        if (current && current.source === source && host) {
          this.hideCoreOutput(widget, host);
          return;
        }

        if (current) {
          this.dispose(widget, current);
          this.managed.delete(widget);
        }

        const nextHost = createDiv({ cls: HOST_CLASS });
        widget.appendChild(nextHost);

        const renderer = new OfficialMermaidRenderer(
          nextHost,
          source,
          () => plugin.getMermaidLanguage(),
          () => plugin.getDiagramColorTheme()
        );
        this.managed.set(widget, { source, renderer });

        void renderer.refresh().then(() => {
          if (
            !this.destroyed &&
            widget.isConnected &&
            this.managed.get(widget)?.renderer === renderer
          ) {
            this.hideCoreOutput(widget, nextHost);
          }
        });
      }

      private hideCoreOutput(widget: HTMLElement, host: HTMLElement): void {
        if (
          !host.classList.contains("mermaid-box-official") &&
          !host.classList.contains("mermaid-box-error")
        ) {
          return;
        }

        widget.classList.add(GUARD_CLASS);
        for (const child of Array.from(widget.children)) {
          if (child !== host && child.matches(CORE_OUTPUT_SELECTOR)) {
            child.classList.add(HIDDEN_CLASS);
          }
        }
      }

      private releaseWidget(widget: HTMLElement): void {
        const entry = this.managed.get(widget);
        if (entry) {
          this.dispose(widget, entry);
          this.managed.delete(widget);
        }

        widget.querySelector(`:scope > .${HOST_CLASS}`)?.remove();
        widget.classList.remove(GUARD_CLASS);
        for (const child of Array.from(widget.children)) {
          child.classList.remove(HIDDEN_CLASS);
        }
      }

      private dispose(widget: HTMLElement, entry: ManagedEntry): void {
        widget.classList.remove(GUARD_CLASS);
        for (const child of Array.from(widget.children)) {
          child.classList.remove(HIDDEN_CLASS);
        }

        entry.renderer.destroy();
        widget.querySelector(`:scope > .${HOST_CLASS}`)?.remove();
      }

      private findSource(widget: HTMLElement): string | null {
        let offset: number;

        try {
          offset = this.view.posAtDOM(widget, 0);
        } catch {
          return null;
        }

        const doc = this.view.state.doc;
        const line = doc.lineAt(Math.max(0, Math.min(offset, doc.length)));

        let openLine = -1;
        let fenceChar = "";
        let fenceLength = 0;

        for (let n = line.number; n >= 1; n--) {
          const match = doc.line(n).text.match(FENCE_PATTERN);
          if (!match) {
            continue;
          }

          if (match[2].toLowerCase() !== "mermaid") {
            return null;
          }

          openLine = n;
          fenceChar = match[1][0];
          fenceLength = match[1].length;
          break;
        }

        if (openLine === -1) {
          return null;
        }

        for (let n = openLine + 1; n <= doc.lines; n++) {
          const match = doc.line(n).text.match(CLOSING_FENCE_PATTERN);
          if (!match || match[1][0] !== fenceChar || match[1].length < fenceLength) {
            continue;
          }

          const start = doc.line(openLine).to;
          const end = doc.line(n).from;
          const offsetInBlock =
            offset >= doc.line(openLine).from - 1 && offset <= doc.line(n).to + 1;

          if (!offsetInBlock) {
            return null;
          }

          return doc.sliceString(start, end).replace(/\n$/, "");
        }

        return null;
      }
    }
  );
}

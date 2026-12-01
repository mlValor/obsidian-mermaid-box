import {
  EditorView,
  PluginValue,
  ViewPlugin,
  ViewUpdate
} from "@codemirror/view";
import { setIcon } from "obsidian";
import { getStrings, type LanguageSetting } from "./i18n";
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

interface MermaidSource {
  text: string;
  from: number;
  to: number;
}

interface ManagedEntry {
  source: string;
  from: number;
  to: number;
  renderer: OfficialMermaidRenderer;
  fallbackEditButton?: HTMLButtonElement;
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

        if (current && current.source === source.text && host) {
          current.from = source.from;
          current.to = source.to;
          this.hideCoreOutput(widget, host, current);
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
          source.text,
          () => plugin.getMermaidLanguage(),
          () => plugin.getDiagramColorTheme()
        );
        const entry: ManagedEntry = {
          source: source.text,
          from: source.from,
          to: source.to,
          renderer
        };
        this.managed.set(widget, entry);

        void renderer.refresh().then(() => {
          if (
            !this.destroyed &&
            widget.isConnected &&
            this.managed.get(widget)?.renderer === renderer
          ) {
            this.hideCoreOutput(widget, nextHost, entry);
          }
        });
      }

      private hideCoreOutput(
        widget: HTMLElement,
        host: HTMLElement,
        entry: ManagedEntry
      ): void {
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
          } else {
            child.classList.remove(HIDDEN_CLASS);
          }
        }

        this.ensureSourceEditAction(widget, entry);
      }

      private ensureSourceEditAction(
        widget: HTMLElement,
        entry: ManagedEntry
      ): void {
        const actions = widget.querySelector<HTMLElement>(
          ":scope > .embed-actions"
        );
        const nativeEditAction = actions?.querySelector<HTMLElement>(
          ".edit-block-button, .embed-action"
        );

        if (actions && nativeEditAction) {
          actions.classList.remove(HIDDEN_CLASS);
          entry.fallbackEditButton?.remove();
          entry.fallbackEditButton = undefined;
          return;
        }

        if (entry.fallbackEditButton?.isConnected) {
          return;
        }

        const text = getStrings(plugin.getMermaidLanguage());
        const button = createEl("button", {
          cls: "mermaid-box-source-edit",
          attr: {
            "aria-label": text.sourceEditTooltip,
            "data-tooltip-position": "left",
            type: "button"
          }
        });

        setIcon(button, "code-2");
        button.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.selectSource(entry);
        });
        widget.appendChild(button);
        entry.fallbackEditButton = button;
      }

      private selectSource(entry: ManagedEntry): void {
        const max = this.view.state.doc.length;
        const from = Math.max(0, Math.min(entry.from, max));
        const to = Math.max(from, Math.min(entry.to, max));

        this.view.dispatch({
          selection: { anchor: from, head: to },
          scrollIntoView: true
        });
        this.view.focus();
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

        entry.fallbackEditButton?.remove();
        entry.fallbackEditButton = undefined;
        entry.renderer.destroy();
        widget.querySelector(`:scope > .${HOST_CLASS}`)?.remove();
      }

      private findSource(widget: HTMLElement): MermaidSource | null {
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

          const contentStart = doc.line(openLine).to;
          const contentEnd = doc.line(n).from;
          const offsetInBlock =
            offset >= doc.line(openLine).from - 1 && offset <= doc.line(n).to + 1;

          if (!offsetInBlock) {
            return null;
          }

          return {
            text: doc.sliceString(contentStart, contentEnd).replace(/\n$/, ""),
            from: doc.line(openLine).from,
            to: doc.line(n).to
          };
        }

        return null;
      }
    }
  );
}

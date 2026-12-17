import {
  Decoration,
  EditorView,
  PluginValue,
  ViewPlugin,
  ViewUpdate,
  type DecorationSet
} from "@codemirror/view";
import { RangeSetBuilder, type EditorState, type Text } from "@codemirror/state";
import { editorInfoField, MarkdownView } from "obsidian";
import type { LanguageSetting } from "../../core/i18n";
import type { BasicAppearanceOverrides } from "../../core/appearance";
import { createDiagramBaseName } from "./diagram-file-name";
import { ObsidianDiagramSurface } from "./diagram-surface";
import type { DiagramColorTheme } from "../../core/renderer";
import type { HostActions, MermaidBlockLocation } from "../../types/host";
import type { LocatedMermaidBlock } from "../../types/visual-save";
import { createMermaidSourceSlice } from "../../core/visual-editor/fenced-source";
import { listMermaidBlocks } from "../../core/visual-editor/block-location";
import {
  calculateMermaidDefaultViewport,
  type ViewerContentSize
} from "../../ui/viewer/viewer-state";
import { readSvgIntrinsicSize } from "../../ui/mermaid/svg";
import { prewarmObsidianMermaidRender } from "./mermaid-runtime";
import type { AppearanceAwareViewer } from "./appearance/viewer-registry";

const WIDGET_SELECTOR = ".cm-embed-block.cm-lang-mermaid";
const HOST_CLASS = "mermaid-box-live-host";
const HIDDEN_CLASS = "mermaid-box-live-hidden";
const GUARD_CLASS = "mermaid-box-live-guard";
const PENDING_CLASS = "mermaid-box-live-pending";
const PLACEHOLDER_CLASS = "mermaid-box-live-placeholder";
const CORE_OUTPUT_SELECTOR = ".mermaid, .mermaid-wrapper";
const MAX_CACHED_CONTENT_SIZES = 64;
const MAX_PREWARM_BLOCKS = 24;
const MAX_FAILED_PREWARMS = 32;
const PREWARM_SCROLL_QUIET_MS = 250;
const PREWARM_RETRY_MS = 350;
const VIEWER_CHROME_RESERVE_HEIGHT = 42;
const FALLBACK_VIEWER_WIDTH = 760;
const SOURCE_RESERVE_LINE = Decoration.line({
  class: "mermaid-box-live-source-reserve"
});
let nextLivePreviewScope = 1;
const FENCE_PATTERN = /^\s*(`{3,}|~{3,})\s*([A-Za-z0-9_+-]*)/;
const CLOSING_FENCE_PATTERN = /^\s*(`{3,}|~{3,})\s*$/;

interface LivePreviewHost {
  isOfficialRendererEnabled(): boolean;
  getMermaidLanguage(): LanguageSetting;
  getDiagramColorTheme(): DiagramColorTheme;
  getAppearanceBasic(): BasicAppearanceOverrides;
  getAppearanceGridDefault(): boolean;
  registerAppearanceViewer(
    viewer: AppearanceAwareViewer
  ): () => void;
  getHostActions(): HostActions;
  registerLivePreviewRescan(callback: (force: boolean) => void): () => void;
}

interface IdleDeadlineLike {
  readonly didTimeout: boolean;
  timeRemaining(): number;
}

interface MermaidSource {
  text: string;
  blockFrom: number;
  blockTo: number;
  sourceFrom: number;
  sourceTo: number;
}

interface ManagedEntry {
  source: string;
  block: MermaidBlockLocation;
  host: HTMLElement;
  surface: ObsidianDiagramSurface | null;
}

export function createLivePreviewExtension(plugin: LivePreviewHost) {
  return ViewPlugin.fromClass(
    class implements PluginValue {
      private readonly managed = new Map<HTMLElement, ManagedEntry>();
      private readonly contentSizes = new Map<string, ViewerContentSize>();
      private readonly failedPrewarms = new Set<string>();
      private readonly viewScope = nextLivePreviewScope++;
      private readonly observer: MutationObserver;
      private readonly unregisterRescan: () => void;
      private animationFrame: number | null = null;
      private microtaskQueued = false;
      private restoreScrollFrame: number | null = null;
      private viewerFrame: number | null = null;
      private readonly viewerQueue: HTMLElement[] = [];
      private readonly viewerQueueSet = new Set<HTMLElement>();
      private prewarmHandle: number | null = null;
      private prewarmTimer: number | null = null;
      private prewarmQueue: readonly LocatedMermaidBlock[] = [];
      private prewarmIndex = 0;
      private prewarmGeneration = 0;
      private prewarmRunning = false;
      private prewarmDoc: Text | null = null;
      private prewarmDocPath = "";
      private prewarmBlocks: readonly LocatedMermaidBlock[] = [];
      private lastScrollAt = 0;
      private sourceReserveDecorations: DecorationSet = Decoration.none;
      private sourceReserveDoc: Text | null = null;
      private sourceReserveBlocks: readonly LocatedMermaidBlock[] = [];
      private sourceReserveLivePreview = false;
      private forceRender = false;
      private sourceCheckPending = true;
      private destroyed = false;

      constructor(private readonly view: EditorView) {
        this.observer = new MutationObserver(() => this.scheduleImmediate());
        this.observer.observe(view.dom, { childList: true, subtree: true });
        this.unregisterRescan = plugin.registerLivePreviewRescan((force) => {
          this.forceRender = this.forceRender || force;
          if (force) {
            this.contentSizes.clear();
            this.failedPrewarms.clear();
          }
          this.sourceCheckPending = true;
          this.cancelPrewarm();
          this.schedulePrewarmSoon(force ? 200 : 500);
          this.refreshSourceReserveDecorations(this.view.state);
          this.schedule();
        });
        view.scrollDOM.addEventListener("scroll", this.handleScroll, {
          passive: true
        });
        this.scheduleImmediate();
        this.schedulePrewarmSoon(200);
        this.sourceReserveLivePreview = isLivePreviewEditor(view);
        this.refreshSourceReserveDecorations(view.state);
      }

      update(update: ViewUpdate): void {
        if (update.docChanged || update.selectionSet) {
          this.refreshSourceReserveDecorations(update.state);
        }
        if (update.docChanged) {
          this.sourceCheckPending = true;
          this.cancelPrewarm();
          this.schedulePrewarmSoon(400);
          this.schedule();
        }
      }

      destroy(): void {
        this.destroyed = true;
        if (this.animationFrame !== null) {
          window.cancelAnimationFrame(this.animationFrame);
          this.animationFrame = null;
        }
        if (this.restoreScrollFrame !== null) {
          window.cancelAnimationFrame(this.restoreScrollFrame);
          this.restoreScrollFrame = null;
        }
        this.cancelViewerQueue();
        this.view.scrollDOM.removeEventListener("scroll", this.handleScroll);
        this.cancelPrewarm();
        this.unregisterRescan();
        this.observer.disconnect();
        for (const [widget, entry] of Array.from(this.managed)) {
          this.dispose(widget, entry);
        }
        this.managed.clear();
      }

      get decorations(): DecorationSet {
        return this.sourceReserveDecorations;
      }

      private schedule(): void {
        if (this.animationFrame !== null || this.destroyed) {
          return;
        }

        this.animationFrame = window.requestAnimationFrame(() => {
          this.animationFrame = null;
          if (!this.destroyed) {
            this.scan();
          }
        });
      }

      private scheduleImmediate(): void {
        if (this.microtaskQueued || this.destroyed) {
          return;
        }

        this.microtaskQueued = true;
        queueMicrotask(() => {
          this.microtaskQueued = false;
          if (!this.destroyed) {
            this.scan();
          }
        });
      }

      private refreshSourceReserveDecorations(state: EditorState): void {
        if (
          !plugin.isOfficialRendererEnabled() ||
          !isLivePreviewEditor(this.view)
        ) {
          this.sourceReserveDecorations = Decoration.none;
          return;
        }

        if (this.sourceReserveDoc !== state.doc) {
          this.sourceReserveDoc = state.doc;
          this.sourceReserveBlocks = listMermaidBlocks(
            state.doc.toString(),
            this.getSourcePath()
          );
        }

        const builder = new RangeSetBuilder<Decoration>();
        for (const located of this.sourceReserveBlocks) {
          if (
            selectionIntersectsBlock(
              state,
              located.block.blockFrom,
              located.block.blockTo
            )
          ) {
            continue;
          }

          const startLine = state.doc.lineAt(located.block.blockFrom);
          const endLine = state.doc.lineAt(
            Math.max(located.block.blockFrom, located.block.blockTo - 1)
          );
          for (
            let lineNumber = startLine.number;
            lineNumber <= endLine.number;
            lineNumber++
          ) {
            const line = state.doc.line(lineNumber);
            builder.add(line.from, line.from, SOURCE_RESERVE_LINE);
          }
        }
        this.sourceReserveDecorations = builder.finish();
      }

      private scan(): void {
        const livePreview = isLivePreviewEditor(this.view);
        if (livePreview !== this.sourceReserveLivePreview) {
          this.sourceReserveLivePreview = livePreview;
          this.refreshSourceReserveDecorations(this.view.state);
        }
        const checkSources = this.sourceCheckPending;
        this.sourceCheckPending = false;
        if (this.forceRender) {
          this.cancelViewerQueue();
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
        const availableWidth =
          widgets[0]?.clientWidth ||
          this.view.contentDOM.clientWidth ||
          FALLBACK_VIEWER_WIDTH;

        for (const widget of widgets) {
          this.ensureRenderer(widget, checkSources, availableWidth);
        }
      }

      private ensureRenderer(
        widget: HTMLElement,
        checkSources: boolean,
        availableWidth: number
      ): void {
        if (!plugin.isOfficialRendererEnabled()) {
          this.releaseWidget(widget);
          return;
        }

        const current = this.managed.get(widget);
        const host = widget.querySelector<HTMLElement>(`:scope > .${HOST_CLASS}`);
        if (current && host && !checkSources) {
          // Scroll-driven widget mounts do not change the document. Reuse the
          // existing binding instead of re-running posAtDOM and fence scans for
          // every diagram on the page.
          this.hideCoreOutput(widget, host);
          if (!current.surface) {
            this.enqueueViewer(widget);
          }
          return;
        }

        const source = this.findSource(widget);
        if (source === null) {
          return;
        }

        const sourcePath = this.getSourcePath();

        if (current && current.source === source.text && host) {
          current.block = createBlockLocation(sourcePath, source);
          this.hideCoreOutput(widget, host);
          if (!current.surface) {
            this.enqueueViewer(widget);
          }
          return;
        }

        if (current) {
          this.dispose(widget, current);
          this.managed.delete(widget);
        }

        const nextHost = createDiv({ cls: HOST_CLASS });
        const cachedSize = this.contentSizes.get(source.text);
        const nativeSize = cachedSize ?? readNativeMermaidContentSize(widget);
        widget.appendChild(nextHost);

        if (nativeSize) {
          nextHost.classList.add("is-reserving");
          this.setReservedHeight(nextHost, nativeSize, availableWidth);
        } else {
          // The native embed keeps ownership of height until the deferred
          // viewer has produced its final SVG. In the meantime an opaque
          // placeholder covers the fenced source, so fast scrolling cannot
          // reveal a raw code block.
          nextHost.classList.add("is-preparing");
          this.installSourcePlaceholder(widget);
        }

        const entry: ManagedEntry = {
          source: source.text,
          block: createBlockLocation(sourcePath, source),
          host: nextHost,
          surface: null
        };
        this.managed.set(widget, entry);

        if (nativeSize) {
          this.hideCoreOutput(widget, nextHost);
        }
        this.enqueueViewer(widget);
      }

      private enqueueViewer(widget: HTMLElement): void {
        if (this.destroyed || this.viewerQueueSet.has(widget)) {
          return;
        }
        this.viewerQueueSet.add(widget);
        this.viewerQueue.push(widget);
        this.scheduleViewerCreate();
      }

      private scheduleViewerCreate(): void {
        if (
          this.destroyed ||
          this.viewerFrame !== null ||
          this.viewerQueue.length === 0
        ) {
          return;
        }
        this.viewerFrame = window.requestAnimationFrame(() => {
          this.viewerFrame = null;
          if (!this.destroyed) {
            this.createNextViewer();
          }
        });
      }

      private createNextViewer(): void {
        while (this.viewerQueue.length > 0) {
          const widget = this.viewerQueue.shift();
          if (!widget) {
            break;
          }
          this.viewerQueueSet.delete(widget);

          const entry = this.managed.get(widget);
          if (
            !entry ||
            entry.surface ||
            !widget.isConnected ||
            !plugin.isOfficialRendererEnabled()
          ) {
            continue;
          }
          this.mountViewer(widget, entry);
          break;
        }

        if (this.viewerQueue.length > 0) {
          this.scheduleViewerCreate();
        }
      }

      private mountViewer(widget: HTMLElement, entry: ManagedEntry): void {
        const cachedSize =
          this.contentSizes.get(entry.source) ??
          readNativeMermaidContentSize(widget);
        let surface: ObsidianDiagramSurface;
        try {
          surface = new ObsidianDiagramSurface(entry.host, {
            source: entry.source,
            exportBaseName: createDiagramBaseName(entry.block.filePath),
            host: plugin.getHostActions(),
            getLanguage: () => plugin.getMermaidLanguage(),
            getColorTheme: () => plugin.getDiagramColorTheme(),
            getAppearance: () => plugin.getAppearanceBasic(),
            getGridDefault: () => plugin.getAppearanceGridDefault(),
            registerAppearanceViewer: (viewer) =>
              plugin.registerAppearanceViewer(viewer),
            cacheScope: `${this.viewScope}:${entry.block.blockFrom}`,
            getBlockLocation: () => entry.block,
            initialContentSize: cachedSize ?? undefined,
            openSourceInPlace: () => {
              this.selectSource(entry.block);
            }
          });
        } catch (error) {
          console.warn("MermaidBox: deferred Live Preview viewer failed.", error);
          entry.host.classList.remove("is-preparing", "is-reserving");
          this.releaseWidget(widget);
          return;
        }
        entry.surface = surface;

        if (cachedSize) {
          this.setReservedHeight(entry.host, cachedSize);
          this.hideCoreOutput(widget, entry.host);
        }

        void surface.refresh().then(() => {
          if (
            !this.destroyed &&
            widget.isConnected &&
            this.managed.get(widget)?.surface === surface
          ) {
            const renderedSize = surface.getRenderedContentSize();
            if (renderedSize) {
              this.rememberContentSize(entry.source, renderedSize);
            }
            this.removeSourcePlaceholder(widget);
            entry.host.classList.remove("is-preparing", "is-reserving");
            this.hideCoreOutput(widget, entry.host);
            // CodeMirror measures embed blocks lazily. Settle the widget height
            // explicitly so the final Mermaid size does not shift the editor
            // scroll position after the user stops wheeling.
            this.view.requestMeasure();
          }
        });
      }

      private setReservedHeight(
        host: HTMLElement,
        content: ViewerContentSize,
        availableWidth?: number
      ): void {
        const width = Math.max(
          1,
          availableWidth ||
            host.clientWidth ||
            host.parentElement?.clientWidth ||
            this.view.contentDOM.clientWidth ||
            FALLBACK_VIEWER_WIDTH
        );
        const viewportHeight = calculateMermaidDefaultViewport(
          content,
          width
        ).state.viewportHeight;
        host.style.setProperty(
          "--mermaid-box-live-reserve-height",
          `${Math.ceil(viewportHeight + VIEWER_CHROME_RESERVE_HEIGHT)}px`
        );
      }

      private installSourcePlaceholder(widget: HTMLElement): void {
        if (widget.querySelector(`:scope > .${PLACEHOLDER_CLASS}`)) {
          return;
        }
        widget.classList.add(PENDING_CLASS);
        const placeholder = createDiv({ cls: PLACEHOLDER_CLASS });
        placeholder.setAttribute("aria-hidden", "true");
        widget.appendChild(placeholder);
      }

      private removeSourcePlaceholder(widget: HTMLElement): void {
        widget.classList.remove(PENDING_CLASS);
        widget
          .querySelector(`:scope > .${PLACEHOLDER_CLASS}`)
          ?.remove();
      }

      private hideCoreOutput(
        widget: HTMLElement,
        host: HTMLElement
      ): void {
        if (host.classList.contains("is-preparing")) {
          // Until the hidden viewer has a final height, the native output must
          // remain the height owner. Hiding it here would collapse the embed to
          // zero and clamp the note scroll position before the swap.
          return;
        }
        widget.classList.add(GUARD_CLASS);
        let visibilityChanged = false;
        for (const child of Array.from(widget.children)) {
          const shouldHide =
            child !== host && child.matches(CORE_OUTPUT_SELECTOR);
          if (child.classList.contains(HIDDEN_CLASS) !== shouldHide) {
            visibilityChanged = true;
          }
          if (child !== host && child.matches(CORE_OUTPUT_SELECTOR)) {
            child.classList.add(HIDDEN_CLASS);
          } else {
            child.classList.remove(HIDDEN_CLASS);
          }
        }
        if (visibilityChanged) {
          this.view.requestMeasure();
        }
      }

      private rememberContentSize(
        source: string,
        size: ViewerContentSize
      ): void {
        if (size.width <= 0 || size.height <= 0) {
          return;
        }
        this.contentSizes.delete(source);
        this.contentSizes.set(source, size);
        while (this.contentSizes.size > MAX_CACHED_CONTENT_SIZES) {
          const oldest = this.contentSizes.keys().next().value;
          if (oldest === undefined) {
            break;
          }
          this.contentSizes.delete(oldest);
        }
      }

      private readonly handleScroll = (): void => {
        this.lastScrollAt = performance.now();
        this.schedulePrewarmSoon(PREWARM_RETRY_MS);
      };

      private schedulePrewarmSoon(delayMs: number): void {
        if (this.destroyed) {
          return;
        }
        if (this.prewarmTimer !== null) {
          window.clearTimeout(this.prewarmTimer);
        }
        this.prewarmTimer = window.setTimeout(() => {
          this.prewarmTimer = null;
          this.startPrewarm();
        }, delayMs);
      }

      private cancelPrewarm(): void {
        this.prewarmGeneration += 1;
        if (this.prewarmHandle !== null) {
          cancelIdleCallback(this.prewarmHandle);
          this.prewarmHandle = null;
        }
        if (this.prewarmTimer !== null) {
          window.clearTimeout(this.prewarmTimer);
          this.prewarmTimer = null;
        }
        this.prewarmQueue = [];
        this.prewarmIndex = 0;
      }

      private startPrewarm(): void {
        if (this.destroyed || this.prewarmRunning) {
          return;
        }
        if (!plugin.isOfficialRendererEnabled()) {
          return;
        }
        if (performance.now() - this.lastScrollAt < PREWARM_SCROLL_QUIET_MS) {
          this.schedulePrewarmSoon(PREWARM_RETRY_MS);
          return;
        }

        const doc = this.view.state.doc;
        const sourcePath = this.getSourcePath();
        if (doc !== this.prewarmDoc || sourcePath !== this.prewarmDocPath) {
          this.prewarmDoc = doc;
          this.prewarmDocPath = sourcePath;
          this.prewarmBlocks = listMermaidBlocks(doc.toString(), sourcePath);
        }
        const blocks = this.prewarmBlocks;
        const ranges = this.view.visibleRanges;
        const from = ranges[0]?.from ?? 0;
        const to = ranges[ranges.length - 1]?.to ?? doc.length;
        const candidates = blocks
          .filter((candidate) => {
            const blockFrom = candidate.block.blockFrom;
            const blockTo = candidate.block.blockTo;
            // Mounted/visible surfaces own their own first render.
            if (blockTo >= from && blockFrom <= to) {
              return false;
            }
            return !(
              this.contentSizes.has(candidate.source) ||
              this.failedPrewarms.has(candidate.source)
            );
          })
          .sort((first, second) => {
            const firstDistance =
              first.block.blockTo < from
                ? from - first.block.blockTo
                : first.block.blockFrom - to;
            const secondDistance =
              second.block.blockTo < from
                ? from - second.block.blockTo
                : second.block.blockFrom - to;
            if (firstDistance !== secondDistance) {
              return firstDistance - secondDistance;
            }
            return first.block.blockFrom - second.block.blockFrom;
          })
          .slice(0, MAX_PREWARM_BLOCKS);

        this.prewarmGeneration += 1;
        const generation = this.prewarmGeneration;
        this.prewarmQueue = candidates;
        this.prewarmIndex = 0;
        if (this.prewarmQueue.length > 0) {
          this.schedulePrewarmIdle(generation);
        }
      }

      private schedulePrewarmIdle(generation: number): void {
        if (
          this.destroyed ||
          generation !== this.prewarmGeneration ||
          this.prewarmHandle !== null
        ) {
          return;
        }

        this.prewarmHandle = requestIdleCallback((deadline) => {
          this.prewarmHandle = null;
          if (
            this.destroyed ||
            generation !== this.prewarmGeneration ||
            this.prewarmRunning
          ) {
            return;
          }
          if (performance.now() - this.lastScrollAt < PREWARM_SCROLL_QUIET_MS) {
            this.schedulePrewarmSoon(PREWARM_RETRY_MS);
            return;
          }
          if (!deadline.didTimeout && deadline.timeRemaining() < 2) {
            this.schedulePrewarmIdle(generation);
            return;
          }
          void this.runPrewarm(generation);
        });
      }

      private async runPrewarm(generation: number): Promise<void> {
        const candidate = this.prewarmQueue[this.prewarmIndex];
        this.prewarmIndex += 1;
        if (!candidate) {
          return;
        }

        this.prewarmRunning = true;
        try {
          const size = await prewarmObsidianMermaidRender(
            candidate.source,
            `${this.viewScope}:${candidate.block.blockFrom}`,
            plugin.getDiagramColorTheme(),
            plugin.getAppearanceBasic()
          );
          if (!this.destroyed && generation === this.prewarmGeneration) {
            if (size) {
              this.rememberContentSize(candidate.source, size);
            } else {
              this.rememberPrewarmFailure(candidate.source);
            }
          }
        } catch (error) {
          if (!this.destroyed && generation === this.prewarmGeneration) {
            this.rememberPrewarmFailure(candidate.source);
          }
          console.warn("MermaidBox: idle Mermaid prewarm failed.", error);
        } finally {
          this.prewarmRunning = false;
        }

        if (
          this.destroyed ||
          generation !== this.prewarmGeneration ||
          this.prewarmIndex >= this.prewarmQueue.length
        ) {
          return;
        }
        this.schedulePrewarmIdle(generation);
      }

      private rememberPrewarmFailure(source: string): void {
        this.failedPrewarms.delete(source);
        this.failedPrewarms.add(source);
        while (this.failedPrewarms.size > MAX_FAILED_PREWARMS) {
          const oldest = this.failedPrewarms.values().next().value;
          if (oldest === undefined) {
            break;
          }
          this.failedPrewarms.delete(oldest);
        }
      }

      private selectSource(block: MermaidBlockLocation): void {
        const max = this.view.state.doc.length;
        const from = Math.max(0, Math.min(block.sourceFrom, max));
        const scrollTop = this.view.scrollDOM.scrollTop;

        this.view.dispatch({
          selection: { anchor: from }
        });
        this.view.focus();
        if (this.restoreScrollFrame !== null) {
          window.cancelAnimationFrame(this.restoreScrollFrame);
        }
        this.restoreScrollFrame = window.requestAnimationFrame(() => {
          this.restoreScrollFrame = null;
          if (!this.destroyed) {
            this.view.scrollDOM.scrollTop = scrollTop;
          }
        });
      }

      private releaseWidget(widget: HTMLElement): void {
        this.viewerQueueSet.delete(widget);
        const entry = this.managed.get(widget);
        if (entry) {
          this.dispose(widget, entry);
          this.managed.delete(widget);
        }

        widget.querySelector(`:scope > .${HOST_CLASS}`)?.remove();
        this.removeSourcePlaceholder(widget);
        widget.classList.remove(GUARD_CLASS);
        for (const child of Array.from(widget.children)) {
          child.classList.remove(HIDDEN_CLASS);
        }
        this.view.requestMeasure();
      }

      private dispose(widget: HTMLElement, entry: ManagedEntry): void {
        this.viewerQueueSet.delete(widget);
        widget.classList.remove(GUARD_CLASS);
        for (const child of Array.from(widget.children)) {
          child.classList.remove(HIDDEN_CLASS);
        }

        entry.surface?.destroy();
        widget.querySelector(`:scope > .${HOST_CLASS}`)?.remove();
        this.removeSourcePlaceholder(widget);
        this.view.requestMeasure();
      }

      private cancelViewerQueue(): void {
        if (this.viewerFrame !== null) {
          window.cancelAnimationFrame(this.viewerFrame);
          this.viewerFrame = null;
        }
        this.viewerQueue.length = 0;
        this.viewerQueueSet.clear();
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

          const open = doc.line(openLine);
          const close = doc.line(n);
          const contentStart = Math.min(open.to + 1, close.from);
          const contentEnd = close.from;
          const offsetInBlock = offset >= open.from - 1 && offset <= close.to + 1;

          if (!offsetInBlock) {
            return null;
          }

          const sourceSlice = createMermaidSourceSlice(
            doc.sliceString(contentStart, contentEnd),
            contentStart,
            contentEnd
          );
          return {
            text: sourceSlice.text,
            blockFrom: open.from,
            blockTo: close.to,
            sourceFrom: sourceSlice.sourceFrom,
            sourceTo: sourceSlice.sourceTo
          };
        }

        return null;
      }

      private getSourcePath(): string {
        return this.view.state.field(editorInfoField, false)?.file?.path ?? "";
      }
    }
  );
}

function createBlockLocation(
  filePath: string,
  source: MermaidSource
): MermaidBlockLocation {
  return {
    filePath,
    blockFrom: source.blockFrom,
    blockTo: source.blockTo,
    sourceFrom: source.sourceFrom,
    sourceTo: source.sourceTo
  };
}

function readNativeMermaidContentSize(
  widget: HTMLElement
): ViewerContentSize | null {
  const svg = widget.querySelector<SVGSVGElement>(
    ".mermaid svg, .mermaid-wrapper svg"
  );
  if (!svg) {
    return null;
  }

  const intrinsic = readSvgIntrinsicSize(svg);
  if (intrinsic) {
    return intrinsic;
  }

  const rect = svg.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
    ? { width: rect.width, height: rect.height }
    : null;
}

function selectionIntersectsBlock(
  state: EditorState,
  from: number,
  to: number
): boolean {
  return state.selection.ranges.some(
    (range) => range.from <= to && range.to >= from
  );
}

function isLivePreviewEditor(view: EditorView): boolean {
  const info = view.state.field(editorInfoField, false);
  if (info instanceof MarkdownView) {
    return info.getMode() !== "source";
  }
  return (
    view.dom
      .closest(".markdown-source-view")
      ?.classList.contains("is-live-preview") === true
  );
}

function requestIdleCallback(
  callback: (deadline: IdleDeadlineLike) => void
): number {
  const idleWindow = window as unknown as {
    requestIdleCallback?: (
      handler: (deadline: IdleDeadlineLike) => void,
      options?: { timeout: number }
    ) => number;
  };
  if (typeof idleWindow.requestIdleCallback === "function") {
    return idleWindow.requestIdleCallback(callback, { timeout: 1000 });
  }
  return window.setTimeout(
    () => callback({ didTimeout: true, timeRemaining: () => 0 }),
    120
  );
}

function cancelIdleCallback(handle: number): void {
  const idleWindow = window as unknown as {
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof idleWindow.cancelIdleCallback === "function") {
    idleWindow.cancelIdleCallback(handle);
  } else {
    window.clearTimeout(handle);
  }
}

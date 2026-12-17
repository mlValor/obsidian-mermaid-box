import {
  MarkdownPostProcessorContext,
  MarkdownRenderChild,
  MarkdownSectionInformation
} from "obsidian";
import type { LanguageSetting } from "../../core/i18n";
import type { BasicAppearanceOverrides } from "../../core/appearance";
import type { DiagramColorTheme } from "../../core/renderer";
import type { HostActions, MermaidBlockLocation } from "../../types/host";
import { createMermaidSourceSlice } from "../../core/visual-editor/fenced-source";
import { locateMermaidBlockBySource } from "../../core/visual-editor/block-location";
import { createDiagramBaseName } from "./diagram-file-name";
import { ObsidianDiagramSurface } from "./diagram-surface";
import type { AppearanceAwareViewer } from "./appearance/viewer-registry";

export interface ReadingDiagramBlock {
  refresh(): Promise<void>;
  destroy(): void;
}

export interface ReadingViewHost {
  isOfficialRendererEnabled(): boolean;
  getMermaidLanguage(): LanguageSetting;
  getDiagramColorTheme(): DiagramColorTheme;
  getAppearanceBasic(): BasicAppearanceOverrides;
  getAppearanceGridDefault(): boolean;
  registerAppearanceViewer(
    viewer: AppearanceAwareViewer
  ): () => void;
  getHostActions(): HostActions;
  registerReadingBlock(block: ReadingDiagramBlock): void;
  unregisterReadingBlock(block: ReadingDiagramBlock): void;
}

/**
 * Replaces standard fenced Mermaid code blocks with the shared interactive
 * surface. The source remains the only persisted representation of the graph.
 */
export function renderMermaidReadingBlocks(
  root: HTMLElement,
  context: MarkdownPostProcessorContext,
  host: ReadingViewHost
): void {
  if (!host.isOfficialRendererEnabled()) {
    return;
  }

  const codeBlocks = Array.from(
    root.querySelectorAll<HTMLElement>("code.language-mermaid")
  );

  for (const codeBlock of codeBlocks) {
    const parent = codeBlock.parentElement;
    if (!parent) {
      continue;
    }

    const rawSource = codeBlock.textContent ?? "";
    const source = createMermaidSourceSlice(
      rawSource,
      0,
      rawSource.length
    ).text;
    const section = context.getSectionInfo(codeBlock);
    const blockLocation = createReadingBlockLocation(
      context.sourcePath,
      source,
      section
    );
    const container = createDiv({ cls: "mermaid-box-reading-host" });
    parent.replaceWith(container);
    context.addChild(
      new MermaidBoxReadingBlock(
        container,
        source,
        host,
        blockLocation,
        createDiagramBaseName(context.sourcePath)
      )
    );
  }
}

class MermaidBoxReadingBlock
  extends MarkdownRenderChild
  implements ReadingDiagramBlock
{
  private readonly surface: ObsidianDiagramSurface;
  private readonly host: ReadingViewHost;
  private destroyed = false;

  constructor(
    containerEl: HTMLElement,
    source: string,
    host: ReadingViewHost,
    blockLocation: MermaidBlockLocation | null,
    exportBaseName: string
  ) {
    super(containerEl);
    this.host = host;
    this.surface = new ObsidianDiagramSurface(containerEl, {
      source,
      exportBaseName,
      host: host.getHostActions(),
      getLanguage: () => this.host.getMermaidLanguage(),
      getColorTheme: () => this.host.getDiagramColorTheme(),
      getAppearance: () => this.host.getAppearanceBasic(),
      getGridDefault: () => this.host.getAppearanceGridDefault(),
      registerAppearanceViewer: (viewer) =>
        this.host.registerAppearanceViewer(viewer),
      getBlockLocation: () => blockLocation
    });
  }

  onload(): void {
    this.host.registerReadingBlock(this);
    void this.surface.refresh();
  }

  onunload(): void {
    this.destroy();
  }

  refresh(): Promise<void> {
    return this.surface.refresh();
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;
    this.host.unregisterReadingBlock(this);
    this.surface.destroy();
  }
}

function createReadingBlockLocation(
  filePath: string,
  source: string,
  section: MarkdownSectionInformation | null
): MermaidBlockLocation {
  if (!section) {
    // Reading view can omit section metadata. Keep a usable placeholder so the
    // host can still resolve the block from the note text when Visual Mode or
    // the source editor is opened.
    return {
      filePath,
      blockFrom: 0,
      blockTo: 0,
      sourceFrom: 0,
      sourceTo: source.length
    };
  }

  const located = locateMermaidBlockBySource(
    section.text,
    source,
    filePath,
    section.lineStart
  );
  if (located.ok) {
    return {
      filePath,
      blockFrom: 0,
      blockTo: 0,
      sourceFrom: 0,
      sourceTo: source.length,
      lineStart: located.located.block.lineStart,
      lineEnd: located.located.block.lineEnd
    };
  }

  return {
    filePath,
    blockFrom: 0,
    blockTo: 0,
    sourceFrom: 0,
    sourceTo: source.length,
    lineStart: section.lineStart,
    lineEnd: section.lineEnd
  };
}

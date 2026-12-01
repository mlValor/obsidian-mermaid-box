import {
  App,
  Command,
  MarkdownPostProcessorContext,
  MarkdownRenderChild,
  MarkdownView,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting
} from "obsidian";
import { getStrings, type LanguageSetting } from "./i18n";
import { createLivePreviewExtension } from "./live-preview";
import {
  MERMAID_VERSION,
  OfficialMermaidRenderer,
  type DiagramColorTheme
} from "./mermaid-runtime";

interface MermaidBoxSettings {
  useOfficialRenderer: boolean;
  colorTheme: DiagramColorTheme;
  language: LanguageSetting;
  showStartupNotice: boolean;
}

const DEFAULT_SETTINGS: MermaidBoxSettings = {
  useOfficialRenderer: true,
  colorTheme: "official",
  language: "auto",
  showStartupNotice: false
};

const COLOR_THEMES = new Set<DiagramColorTheme>([
  "obsidian",
  "official",
  "default",
  "dark",
  "forest",
  "neutral",
  "base"
]);

export default class MermaidBoxPlugin extends Plugin {
  settings: MermaidBoxSettings = DEFAULT_SETTINGS;

  private statusCommand: Command | null = null;
  private ribbonElement: HTMLElement | null = null;
  private readonly readingBlocks = new Set<MermaidBoxReadingBlock>();
  private readonly livePreviewRescans = new Set<(force: boolean) => void>();

  async onload(): Promise<void> {
    await this.loadSettings();

    this.ribbonElement = this.addRibbonIcon(
      "git-branch",
      getStrings(this.settings.language).ribbonTooltip,
      () => this.showStatusNotice()
    );

    this.statusCommand = this.addCommand({
      id: "show-status",
      name: getStrings(this.settings.language).commandShowStatus,
      callback: () => this.showStatusNotice()
    });

    this.registerMarkdownPostProcessor(
      (element, context) => this.renderMermaidBlocks(element, context),
      -100
    );
    this.registerEditorExtension(createLivePreviewExtension(this));
    this.addSettingTab(new MermaidBoxSettingTab(this.app, this));

    this.app.workspace.onLayoutReady(() => {
      if (this.settings.useOfficialRenderer) {
        this.refreshOpenPreviews();
      }
    });

    this.registerEvent(
      this.app.workspace.on("css-change", () => {
        if (this.settings.useOfficialRenderer) {
          this.refreshAllDiagrams();
        }
      })
    );

    if (this.settings.showStartupNotice) {
      this.showStatusNotice();
    }
  }

  onunload(): void {
    for (const block of Array.from(this.readingBlocks)) {
      block.destroy();
    }
    this.readingBlocks.clear();
    this.livePreviewRescans.clear();
  }

  async loadSettings(): Promise<void> {
    const data = (await this.loadData()) as Record<string, unknown> | null;
    const storedTheme = data?.colorTheme;

    this.settings = Object.assign({}, DEFAULT_SETTINGS, data) as MermaidBoxSettings;

    if (storedTheme === "mermaid") {
      this.settings.colorTheme = "official";
    } else if (
      typeof storedTheme !== "string" ||
      !COLOR_THEMES.has(storedTheme as DiagramColorTheme)
    ) {
      this.settings.colorTheme = DEFAULT_SETTINGS.colorTheme;
    } else {
      this.settings.colorTheme = storedTheme as DiagramColorTheme;
    }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  isOfficialRendererEnabled(): boolean {
    return this.settings.useOfficialRenderer;
  }

  getMermaidLanguage(): LanguageSetting {
    return this.settings.language;
  }

  getDiagramColorTheme(): DiagramColorTheme {
    return this.settings.colorTheme;
  }

  registerLivePreviewRescan(
    callback: (force: boolean) => void
  ): () => void {
    this.livePreviewRescans.add(callback);
    return () => {
      this.livePreviewRescans.delete(callback);
    };
  }

  registerReadingBlock(block: MermaidBoxReadingBlock): void {
    this.readingBlocks.add(block);
  }

  unregisterReadingBlock(block: MermaidBoxReadingBlock): void {
    this.readingBlocks.delete(block);
  }

  applyRendererMode(): void {
    this.rescanLivePreview(false);
    this.refreshOpenPreviews();
  }

  refreshAllDiagrams(): void {
    for (const block of Array.from(this.readingBlocks)) {
      void block.refresh();
    }
    this.rescanLivePreview(true);
  }

  refreshOpenPreviews(): void {
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (!(leaf.view instanceof MarkdownView)) {
        return;
      }

      if (leaf.view.getMode() === "preview") {
        leaf.view.previewMode.rerender(true);
      } else {
        leaf.view.editor.refresh();
      }
    });
    this.rescanLivePreview(true);
  }

  refreshLocalizedUi(): void {
    const text = getStrings(this.settings.language);

    if (this.statusCommand) {
      this.statusCommand.name = text.commandShowStatus;
    }

    if (this.ribbonElement) {
      this.ribbonElement.setAttribute("aria-label", text.ribbonTooltip);
      this.ribbonElement.setAttribute("data-tooltip", text.ribbonTooltip);
    }
  }

  private renderMermaidBlocks(
    root: HTMLElement,
    context: MarkdownPostProcessorContext
  ): void {
    if (!this.settings.useOfficialRenderer) {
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

      const container = createDiv({ cls: "mermaid-box-rendered" });
      parent.replaceWith(container);
      context.addChild(
        new MermaidBoxReadingBlock(
          container,
          codeBlock.textContent ?? "",
          this
        )
      );
    }
  }

  private rescanLivePreview(force: boolean): void {
    for (const rescan of Array.from(this.livePreviewRescans)) {
      rescan(force);
    }
  }

  private showStatusNotice(): void {
    const text = getStrings(this.settings.language);
    new Notice(
      this.settings.useOfficialRenderer
        ? text.activeNotice(MERMAID_VERSION)
        : text.disabledNotice
    );
  }
}

class MermaidBoxReadingBlock extends MarkdownRenderChild {
  private readonly renderer: OfficialMermaidRenderer;
  private readonly plugin: MermaidBoxPlugin;

  constructor(
    containerEl: HTMLElement,
    source: string,
    plugin: MermaidBoxPlugin
  ) {
    super(containerEl);
    this.plugin = plugin;
    this.renderer = new OfficialMermaidRenderer(
      containerEl,
      source,
      () => this.plugin.settings.language,
      () => this.plugin.settings.colorTheme
    );
  }

  onload(): void {
    this.plugin.registerReadingBlock(this);
    void this.renderer.refresh();
  }

  onunload(): void {
    this.plugin.unregisterReadingBlock(this);
    this.renderer.destroy();
  }

  refresh(): Promise<void> {
    return this.renderer.refresh();
  }

  destroy(): void {
    this.renderer.destroy();
  }
}

class MermaidBoxSettingTab extends PluginSettingTab {
  plugin: MermaidBoxPlugin;

  constructor(app: App, plugin: MermaidBoxPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    const text = getStrings(this.plugin.settings.language);
    const enabled = this.plugin.settings.useOfficialRenderer;

    containerEl.empty();
    containerEl.createEl("h2", { text: text.settingsHeading });
    containerEl.createEl("p", {
      cls: `mermaid-box-status ${enabled ? "is-enabled" : "is-disabled"}`,
      text: enabled
        ? text.rendererSummary(MERMAID_VERSION)
        : text.rendererSummaryDisabled
    });
    containerEl.createEl("p", {
      cls: "mermaid-box-setting-version",
      text: text.rendererSwitchHint
    });

    new Setting(containerEl)
      .setName(text.useOfficialRendererName)
      .setDesc(text.useOfficialRendererDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(enabled)
          .onChange(async (value) => {
            this.plugin.settings.useOfficialRenderer = value;
            await this.plugin.saveSettings();
            this.plugin.applyRendererMode();
            this.display();
            new Notice(
              value
                ? text.activeNotice(MERMAID_VERSION)
                : text.disabledNotice
            );
          })
      );

    new Setting(containerEl)
      .setName(text.colorThemeName)
      .setDesc(text.colorThemeDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("obsidian", text.colorThemeObsidian)
          .addOption("official", text.colorThemeOfficial)
          .addOption("default", text.colorThemeLight)
          .addOption("dark", text.colorThemeDark)
          .addOption("forest", text.colorThemeForest)
          .addOption("neutral", text.colorThemeNeutral)
          .addOption("base", text.colorThemeBase)
          .setValue(this.plugin.settings.colorTheme)
          .onChange(async (value) => {
            this.plugin.settings.colorTheme = value as DiagramColorTheme;
            await this.plugin.saveSettings();
            this.plugin.refreshAllDiagrams();
            this.display();
          })
      );

    new Setting(containerEl)
      .setName(text.languageName)
      .setDesc(text.languageDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption("auto", text.languageAuto)
          .addOption("zh", text.languageChinese)
          .addOption("en", text.languageEnglish)
          .setValue(this.plugin.settings.language)
          .onChange(async (value) => {
            this.plugin.settings.language = value as LanguageSetting;
            await this.plugin.saveSettings();
            this.plugin.refreshLocalizedUi();
            this.plugin.refreshAllDiagrams();
            this.display();
          })
      );

    new Setting(containerEl)
      .setName(text.showStartupNoticeName)
      .setDesc(text.showStartupNoticeDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.showStartupNotice)
          .onChange(async (value) => {
            this.plugin.settings.showStartupNotice = value;
            await this.plugin.saveSettings();
          })
      );
  }
}

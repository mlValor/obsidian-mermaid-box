import {
  App,
  Command,
  MarkdownView,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting
} from "obsidian";
import { getStrings, type LanguageSetting } from "./i18n";
import {
  createPeleAdapter,
  MERMAID_VERSION,
  mermaid,
  type PeleApi
} from "./mermaid-runtime";

interface MermaidBoxSettings {
  useOfficialRenderer: boolean;
  language: LanguageSetting;
  showStartupNotice: boolean;
}

const DEFAULT_SETTINGS: MermaidBoxSettings = {
  useOfficialRenderer: true,
  language: "auto",
  showStartupNotice: false
};

type MermaidRuntimeWindow = Window & {
  mermaid?: typeof mermaid;
  pele?: PeleApi;
};

export default class MermaidBoxPlugin extends Plugin {
  settings: MermaidBoxSettings = DEFAULT_SETTINGS;

  private originalWindowMermaid: typeof mermaid | undefined;
  private originalWindowPele: PeleApi | undefined;
  private peleAdapter: PeleApi | undefined;
  private statusCommand: Command | null = null;
  private ribbonElement: HTMLElement | null = null;
  private runtimeWatchId: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.ribbonElement = this.addRibbonIcon(
      "git-branch",
      this.t("ribbonTooltip"),
      () => this.showStatusNotice()
    );

    this.statusCommand = this.addCommand({
      id: "show-status",
      name: this.t("commandShowStatus"),
      callback: () => this.showStatusNotice()
    });

    this.applyRendererMode();
    this.startRuntimeWatch();
    this.registerEvent(
      this.app.workspace.on("css-change", () => {
        if (this.settings.useOfficialRenderer) {
          this.refreshOpenPreviews();
        }
      })
    );
    this.addSettingTab(new MermaidBoxSettingTab(this.app, this));

    if (this.settings.showStartupNotice) {
      this.showStatusNotice();
    }
  }

  onunload(): void {
    this.restoreOfficialRuntime();
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  applyRendererMode(): void {
    if (this.settings.useOfficialRenderer) {
      this.installOfficialRuntime();
    } else {
      this.restoreOfficialRuntime();
    }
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
  }

  refreshLocalizedUi(): void {
    if (this.statusCommand) {
      this.statusCommand.name = this.t("commandShowStatus");
    }

    if (this.ribbonElement) {
      const label = this.t("ribbonTooltip");
      this.ribbonElement.setAttribute("aria-label", label);
      this.ribbonElement.setAttribute("data-tooltip", label);
    }
  }

  private startRuntimeWatch(): void {
    if (this.runtimeWatchId !== null) {
      return;
    }

    this.runtimeWatchId = window.setInterval(() => {
      if (this.settings.useOfficialRenderer) {
        this.installOfficialRuntime();
      }
    }, 1000);
    this.registerInterval(this.runtimeWatchId);
  }

  private installOfficialRuntime(): void {
    const targetWindow = window as MermaidRuntimeWindow;

    try {
      if (targetWindow.mermaid !== mermaid) {
        if (!this.originalWindowMermaid) {
          this.originalWindowMermaid = targetWindow.mermaid;
        }
        targetWindow.mermaid = mermaid;
      }

      if (targetWindow.pele && targetWindow.pele !== this.peleAdapter) {
        if (!this.originalWindowPele) {
          this.originalWindowPele = targetWindow.pele;
        }

        this.peleAdapter = createPeleAdapter(
          this.originalWindowPele,
          () => this.settings.language
        );
        targetWindow.pele = this.peleAdapter;
      }
    } catch (error) {
      console.error("MermaidBox: failed to replace Obsidian's Mermaid runtime", error);
      new Notice(this.t("runtimeReplaceError"));
    }
  }

  private restoreOfficialRuntime(): void {
    const targetWindow = window as MermaidRuntimeWindow;

    if (this.originalWindowPele) {
      targetWindow.pele = this.originalWindowPele;
    } else if (targetWindow.pele === this.peleAdapter) {
      Reflect.deleteProperty(targetWindow, "pele");
    }

    if (this.originalWindowMermaid) {
      targetWindow.mermaid = this.originalWindowMermaid;
    } else if (targetWindow.mermaid === mermaid) {
      Reflect.deleteProperty(targetWindow, "mermaid");
    }

    this.originalWindowPele = undefined;
    this.originalWindowMermaid = undefined;
    this.peleAdapter = undefined;
  }

  private showStatusNotice(): void {
    new Notice(this.t("activeNotice")(MERMAID_VERSION));
  }

  private t(key: keyof ReturnType<typeof getStrings>): any {
    return getStrings(this.settings.language)[key];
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

    containerEl.empty();
    containerEl.createEl("h2", { text: text.settingsHeading });
    containerEl.createEl("p", {
      cls: "mermaid-box-setting-version",
      text: text.rendererSummary(MERMAID_VERSION)
    });

    new Setting(containerEl)
      .setName(text.useOfficialRendererName)
      .setDesc(text.useOfficialRendererDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.useOfficialRenderer)
          .onChange(async (value) => {
            this.plugin.settings.useOfficialRenderer = value;
            await this.plugin.saveSettings();
            this.plugin.applyRendererMode();
            this.plugin.refreshOpenPreviews();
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
            this.plugin.refreshOpenPreviews();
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
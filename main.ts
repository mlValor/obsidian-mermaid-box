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
  pele?: PeleApi;
};

function setWindowPele(
  targetWindow: MermaidRuntimeWindow,
  pele: PeleApi
): void {
  const descriptor = Object.getOwnPropertyDescriptor(targetWindow, "pele");

  if (!descriptor || "value" in descriptor) {
    Object.defineProperty(targetWindow, "pele", {
      configurable: descriptor?.configurable ?? true,
      enumerable: descriptor?.enumerable ?? true,
      writable: true,
      value: pele
    });
    return;
  }

  if (descriptor.configurable) {
    Object.defineProperty(targetWindow, "pele", {
      configurable: true,
      enumerable: descriptor.enumerable,
      writable: true,
      value: pele
    });
    return;
  }

  if (descriptor.set) {
    targetWindow.pele = pele;
    return;
  }

  throw new Error("window.pele is a read-only, non-configurable property.");
}

export default class MermaidBoxPlugin extends Plugin {
  settings: MermaidBoxSettings = DEFAULT_SETTINGS;

  private originalWindowPele: PeleApi | undefined;
  private peleAdapter: PeleApi | undefined;
  private runtimeFailureReported = false;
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
    this.app.workspace.onLayoutReady(() => {
      if (this.settings.useOfficialRenderer) {
        this.installOfficialRuntime();
        this.refreshOpenPreviews();
      }
    });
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
    const changed = this.settings.useOfficialRenderer
      ? this.installOfficialRuntime()
      : this.restoreOfficialRuntime();

    if (changed) {
      this.refreshOpenPreviews();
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
      if (this.settings.useOfficialRenderer && this.installOfficialRuntime()) {
        this.refreshOpenPreviews();
      }
    }, 1000);
    this.registerInterval(this.runtimeWatchId);
  }

  private installOfficialRuntime(): boolean {
    const targetWindow = window as MermaidRuntimeWindow;

    if (!targetWindow.pele || targetWindow.pele === this.peleAdapter) {
      return false;
    }

    try {
      if (!this.originalWindowPele) {
        this.originalWindowPele = targetWindow.pele;
      }

      const adapter = createPeleAdapter(
        this.originalWindowPele,
        () => this.settings.language
      );
      setWindowPele(targetWindow, adapter);

      if (targetWindow.pele !== adapter) {
        throw new Error("window.pele did not accept the MermaidBox adapter.");
      }

      this.peleAdapter = adapter;
      this.runtimeFailureReported = false;
      return true;
    } catch (error) {
      console.error("MermaidBox: failed to replace window.pele", error);

      if (!this.runtimeFailureReported) {
        this.runtimeFailureReported = true;
        new Notice(this.t("runtimeReplaceError"));
      }

      return false;
    }
  }

  private restoreOfficialRuntime(): boolean {
    const targetWindow = window as MermaidRuntimeWindow;
    const changed =
      targetWindow.pele === this.peleAdapter || Boolean(this.originalWindowPele);

    if (this.originalWindowPele) {
      setWindowPele(targetWindow, this.originalWindowPele);
    } else if (targetWindow.pele === this.peleAdapter) {
      Reflect.deleteProperty(targetWindow, "pele");
    }

    this.originalWindowPele = undefined;
    this.peleAdapter = undefined;
    this.runtimeFailureReported = false;
    return changed;
  }

  private showStatusNotice(): void {
    const text = getStrings(this.settings.language);
    new Notice(
      this.settings.useOfficialRenderer
        ? text.activeNotice(MERMAID_VERSION)
        : text.disabledNotice
    );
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
      text: this.plugin.settings.useOfficialRenderer
        ? text.rendererSummary(MERMAID_VERSION)
        : text.rendererSummaryDisabled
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
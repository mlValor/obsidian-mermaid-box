import {
  App,
  MarkdownPostProcessorContext,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting
} from "obsidian";

interface MermaidBoxSettings {
  showStartupNotice: boolean;
}

const DEFAULT_SETTINGS: MermaidBoxSettings = {
  showStartupNotice: false
};

export default class MermaidBoxPlugin extends Plugin {
  settings: MermaidBoxSettings = DEFAULT_SETTINGS;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addRibbonIcon("git-branch", "MermaidBox: show status", () => {
      this.showStatusNotice();
    });

    this.addCommand({
      id: "show-status",
      name: "Show plugin status",
      callback: () => this.showStatusNotice()
    });

    this.registerMarkdownCodeBlockProcessor(
      "mermaid-box",
      (source: string, el: HTMLElement, _ctx: MarkdownPostProcessorContext) => {
        const container = el.createDiv({ cls: "mermaid-box-placeholder" });
        container.createDiv({
          cls: "mermaid-box-placeholder__label",
          text: "MermaidBox placeholder"
        });
        container.createEl("pre").createEl("code", { text: source });
      }
    );

    this.addSettingTab(new MermaidBoxSettingTab(this.app, this));

    if (this.settings.showStartupNotice) {
      this.showStatusNotice();
    }
  }

  onunload(): void {
    // Register listeners with this.registerEvent(), this.registerDomEvent(),
    // and this.registerInterval() so Obsidian can clean them up automatically.
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private showStatusNotice(): void {
    new Notice("MermaidBox is active.");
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
    containerEl.empty();

    containerEl.createEl("h2", { text: "MermaidBox settings" });

    new Setting(containerEl)
      .setName("Show startup notice")
      .setDesc("Display a notice when MermaidBox is loaded.")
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
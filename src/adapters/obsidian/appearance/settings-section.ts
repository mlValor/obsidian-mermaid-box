import {
  type ColorComponent,
  Notice,
  Setting,
  setIcon,
  type App
} from "obsidian";
import type { PluginStrings } from "../../../core/i18n";
import {
  normalizeAppearanceColor,
  type BasicAppearanceOverrides,
  type CustomAppearanceRuntimeSnapshot,
  type CustomAppearanceSettings,
  type EdgeLabelBackgroundMode
} from "../../../core/appearance";
import { CssFileSuggestModal } from "./css-file-suggester";
import {
  type CustomAppearanceController
} from "./custom-appearance-controller";

export interface CustomAppearanceSectionOptions {
  readonly app: App;
  readonly containerEl: HTMLElement;
  readonly strings: PluginStrings;
  readonly controller: CustomAppearanceController;
  readonly getAppearance: () => CustomAppearanceSettings;
}

export class CustomAppearanceSection {
  private readonly fileListElement: HTMLElement;
  private readonly statusElement: HTMLElement;
  private readonly edgeLabelColorSetting: Setting;
  private readonly unsubscribe: () => void;
  private basicPatchTimer: number | null = null;
  private pendingBasicPatch: Partial<BasicAppearanceOverrides> = {};

  constructor(private readonly options: CustomAppearanceSectionOptions) {
    const { containerEl, strings } = options;
    new Setting(containerEl)
      .setName(strings.appearanceHeading)
      .setHeading();
    containerEl.createEl("p", {
      cls: "mermaid-box-setting-hint",
      text: strings.appearanceDescription
    });

    new Setting(containerEl)
      .setName(strings.appearanceBasicHeading)
      .setHeading();
    containerEl.createEl("p", {
      cls: "mermaid-box-setting-hint",
      text: strings.appearanceBasicDescription
    });

    this.renderEdgeLabelBackgroundSetting();
    this.edgeLabelColorSetting = this.renderColorSetting(
      strings.appearanceEdgeLabelBackgroundColorName,
      "edgeLabelBackgroundColor"
    );
    this.syncEdgeLabelColorVisibility();
    this.renderColorSetting(
      strings.appearanceLineColorName,
      "lineColor"
    );
    this.renderColorSetting(
      strings.appearanceNodeBorderColorName,
      "nodeBorderColor"
    );
    this.renderColorSetting(
      strings.appearanceNodeTextColorName,
      "nodeTextColor"
    );
    this.renderTextSetting(
      strings.appearanceFontFamilyName,
      strings.appearanceFontFamilyDesc,
      "fontFamily"
    );
    this.renderTextSetting(
      strings.appearanceFontSizeName,
      strings.appearanceFontSizeDesc,
      "fontSize"
    );

    new Setting(containerEl)
      .setName(strings.appearanceGridDefaultName)
      .setDesc(strings.appearanceGridDefaultDesc)
      .addToggle((toggle) =>
        toggle
          .setValue(options.getAppearance().basic.gridDefault)
          .onChange((value) => {
            void options.controller.setBasic({ gridDefault: value });
          })
      );

    new Setting(containerEl)
      .setName(strings.appearanceCssFilesHeading)
      .setHeading();
    containerEl.createEl("p", {
      cls: "mermaid-box-setting-hint",
      text: strings.appearanceCssFilesDesc
    });

    new Setting(containerEl)
      .setName(strings.appearanceAddCssFile)
      .setDesc(strings.appearanceAddCssFileDesc)
      .addButton((button) =>
        button
          .setButtonText(strings.appearanceAddCssFile)
          .setCta()
          .onClick(() => this.openCssFilePicker())
      );

    this.fileListElement = containerEl.createEl("div", {
      cls: "mermaid-box-appearance-file-list"
    });

    new Setting(containerEl)
      .setName(strings.appearanceAdvancedHeading)
      .setHeading();
    containerEl.createEl("p", {
      cls: "mermaid-box-setting-hint",
      text: strings.appearanceAdvancedDesc
    });

    const advancedSetting = new Setting(containerEl)
      .addTextArea((textArea) => {
        textArea
          .setPlaceholder(strings.appearanceAdvancedPlaceholder)
          .setValue(options.getAppearance().advancedCss)
          .onChange((value) => {
            options.controller.scheduleAdvancedCss(value);
          });
        textArea.inputEl.rows = 12;
        textArea.inputEl.addClass("mermaid-box-appearance-textarea");
        textArea.inputEl.addEventListener("blur", () => {
          void options.controller.flushAdvancedCss();
        });
      })
      .addButton((button) =>
        button
          .setButtonText(strings.appearanceRestoreAdvanced)
          .onClick(() => {
            void options.controller.restoreAdvancedCss();
            const textarea =
              this.options.containerEl.querySelector<HTMLTextAreaElement>(
                ".mermaid-box-appearance-textarea"
              );
            if (textarea) {
              textarea.value = "";
            }
          })
      );
    advancedSetting.settingEl.addClass(
      "mermaid-box-appearance-advanced-setting"
    );

    this.statusElement = containerEl.createEl("div", {
      cls: "mermaid-box-appearance-status",
      attr: {
        role: "status",
        "aria-live": "polite"
      }
    });
    for (const hint of [
      strings.appearanceScopeHint,
      strings.appearanceCascadeHint,
      strings.appearanceForbiddenHint,
      strings.appearanceLayoutHint,
      strings.appearanceExportHint
    ]) {
      containerEl.createEl("p", {
        cls: "mermaid-box-setting-hint",
        text: hint
      });
    }

    this.unsubscribe = options.controller.subscribe((snapshot) => {
      this.renderRuntimeState(snapshot);
    });
  }

  destroy(): void {
    this.unsubscribe();
    this.flushBasicPatch();
  }

  private renderEdgeLabelBackgroundSetting(): void {
    const { strings } = this.options;
    new Setting(this.options.containerEl)
      .setName(strings.appearanceEdgeLabelBackgroundName)
      .setDesc(strings.appearanceEdgeLabelBackgroundDesc)
      .addDropdown((dropdown) =>
        dropdown
          .addOption(
            "follow-theme",
            strings.appearanceEdgeLabelFollowTheme
          )
          .addOption(
            "transparent",
            strings.appearanceEdgeLabelTransparent
          )
          .addOption("custom", strings.appearanceEdgeLabelCustom)
          .setValue(
            this.options.getAppearance().basic.edgeLabelBackground
          )
          .onChange((value) => {
            const mode: EdgeLabelBackgroundMode =
              value === "transparent" || value === "custom"
                ? value
                : "follow-theme";
            void this.options.controller.setBasic({
              edgeLabelBackground: mode
            });
            this.syncEdgeLabelColorVisibility(mode);
          })
      );
  }

  private renderColorSetting(
    name: string,
    key:
      | "edgeLabelBackgroundColor"
      | "lineColor"
      | "nodeBorderColor"
      | "nodeTextColor"
  ): Setting {
    const { strings } = this.options;
    const setting = new Setting(this.options.containerEl).setName(name);
    let pickerControl: ColorComponent | null = null;
    setting.addColorPicker((picker) => {
      pickerControl = picker;
      picker
        .setValue(this.options.getAppearance().basic[key] || "#000000")
        .onChange((value) => {
          const color = normalizeAppearanceColor(value);
          if (color) {
            this.scheduleBasicPatch({ [key]: color });
          }
        });
    });
    setting.addExtraButton((button) =>
      button
        .setIcon("rotate-ccw")
        .setTooltip(`${strings.appearanceClearColor}: ${name}`)
        .onClick(() => {
          pickerControl?.setValue("#000000");
          this.scheduleBasicPatch({ [key]: "" });
        })
    );
    return setting;
  }

  private renderTextSetting(
    name: string,
    description: string,
    key: "fontFamily" | "fontSize"
  ): void {
    new Setting(this.options.containerEl)
      .setName(name)
      .setDesc(description)
      .addText((text) => {
        text
          .setPlaceholder(
            key === "fontSize"
              ? "14px"
              : "var(--font-text), sans-serif"
          )
          .setValue(this.options.getAppearance().basic[key])
          .onChange((value) => {
            this.scheduleBasicPatch({ [key]: value });
          });
      });
  }

  private syncEdgeLabelColorVisibility(
    mode: EdgeLabelBackgroundMode =
      this.options.getAppearance().basic.edgeLabelBackground
  ): void {
    this.edgeLabelColorSetting.settingEl.hidden =
      mode !== "custom";
  }

  private openCssFilePicker(): void {
    new CssFileSuggestModal(
      this.options.app,
      this.options.strings.appearanceAddCssFileDesc,
      (path) => {
        void this.options.controller.addCssFile(path).then((result) => {
          if (result === "duplicate") {
            new Notice(this.options.strings.appearanceDuplicateFile);
          } else if (result === "invalid") {
            new Notice(this.options.strings.appearanceInvalidFile);
          }
        });
      }
    ).open();
  }

  private scheduleBasicPatch(
    patch: Partial<BasicAppearanceOverrides>
  ): void {
    this.pendingBasicPatch = {
      ...this.pendingBasicPatch,
      ...patch
    };
    if (this.basicPatchTimer !== null) {
      window.clearTimeout(this.basicPatchTimer);
    }
    this.basicPatchTimer = window.setTimeout(() => {
      this.basicPatchTimer = null;
      this.flushBasicPatch();
    }, 250);
  }

  private flushBasicPatch(): void {
    if (this.basicPatchTimer !== null) {
      window.clearTimeout(this.basicPatchTimer);
      this.basicPatchTimer = null;
    }
    const patch = this.pendingBasicPatch;
    this.pendingBasicPatch = {};
    if (Object.keys(patch).length > 0) {
      void this.options.controller.setBasic(patch);
    }
  }

  private renderRuntimeState(
    snapshot: CustomAppearanceRuntimeSnapshot
  ): void {
    const { strings, controller } = this.options;
    this.fileListElement.empty();
    if (snapshot.files.length === 0) {
      this.fileListElement.createEl("p", {
        cls: "mermaid-box-setting-hint",
        text: strings.appearanceNoCssFiles
      });
    }

    snapshot.files.forEach((file, index) => {
      const row = this.fileListElement.createEl("div", {
        cls: "mermaid-box-appearance-file"
      });
      const checkbox = row.createEl("input", {
        type: "checkbox",
        attr: {
          "aria-label": file.path
        }
      });
      checkbox.checked = file.enabled;
      checkbox.addEventListener("change", () => {
        void controller.setCssFileEnabled(
          file.path,
          checkbox.checked
        );
      });

      const path = row.createEl("span", {
        cls: "mermaid-box-appearance-file-path",
        text: file.path
      });
      path.setAttribute("aria-label", file.path);

      const status = row.createEl("span", {
        cls: `mermaid-box-appearance-file-status is-${file.status}`,
        text: strings.appearanceCssStatus(file.status)
      });

      const actions = row.createEl("div", {
        cls: "mermaid-box-appearance-file-actions"
      });
      this.appendIconButton(
        actions,
        "arrow-up",
        `${strings.appearanceMoveCssFileUp}: ${file.path}`,
        index === 0,
        () => {
          void controller.moveCssFile(file.path, -1);
        }
      );
      this.appendIconButton(
        actions,
        "arrow-down",
        `${strings.appearanceMoveCssFileDown}: ${file.path}`,
        index === snapshot.files.length - 1,
        () => {
          void controller.moveCssFile(file.path, 1);
        }
      );
      this.appendIconButton(
        actions,
        "trash-2",
        `${strings.appearanceRemoveCssFile}: ${file.path}`,
        false,
        () => {
          void controller.removeCssFile(file.path);
        }
      );
      status.setAttribute("aria-label", status.textContent ?? "");
    });

    const advanced = strings.appearanceAdvancedStatus(
      snapshot.advanced.status
    );
    const budget = strings.appearanceCssBudget(snapshot.cssBytes);
    const parts = [advanced, budget];
    if (!snapshot.active) {
      parts.push(strings.appearanceInactive);
    }
    if (snapshot.saveFailed) {
      parts.push(strings.appearanceSaveFailed);
    }
    this.statusElement.textContent = parts.join(" · ");
    this.statusElement.classList.toggle(
      "is-error",
      snapshot.saveFailed ||
        snapshot.files.some(
          (file) =>
            file.status !== "loaded" && file.status !== "disabled"
        ) ||
        snapshot.advanced.status === "rejected" ||
        snapshot.advanced.status === "too-large" ||
        snapshot.advanced.status === "total-limit"
    );
  }

  private appendIconButton(
    parent: HTMLElement,
    icon: string,
    label: string,
    disabled: boolean,
    action: () => void
  ): void {
    const button = parent.createEl("button", {
      cls: "mermaid-box-appearance-file-action",
      attr: {
        type: "button",
        "aria-label": label,
        "data-tooltip": label
      }
    });
    setIcon(button, icon);
    button.disabled = disabled;
    button.addEventListener("click", action);
  }
}

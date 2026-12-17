import {
  FuzzySuggestModal,
  type App,
  type TFile
} from "obsidian";

export class CssFileSuggestModal extends FuzzySuggestModal<TFile> {
  constructor(
    app: App,
    placeholder: string,
    private readonly onChoose: (path: string) => void
  ) {
    super(app);
    this.setPlaceholder(placeholder);
  }

  getItems(): TFile[] {
    return this.app.vault
      .getFiles()
      .filter((file) => file.extension.toLowerCase() === "css")
      .sort((left, right) => left.path.localeCompare(right.path));
  }

  getItemText(item: TFile): string {
    return item.path;
  }

  onChooseItem(
    item: TFile,
    _event: MouseEvent | KeyboardEvent
  ): void {
    this.onChoose(item.path);
  }
}

import {
  type App,
  type EventRef,
  type TAbstractFile
} from "obsidian";
import {
  compileAppearanceState,
  createMermaidAppearanceConfig,
  normalizeCustomAppearance,
  normalizeVaultCssPath,
  replaceCustomCssFilePath,
  type BasicAppearanceOverrides,
  type CustomAppearanceRuntimeSnapshot,
  type CustomAppearanceSettings,
  type CustomCssAdvancedRuntimeState,
  type CustomCssFileRef,
  type CustomCssFileRuntimeState
} from "../../../core/appearance";
import type { DiagramColorTheme } from "../../../core/renderer";
import { AppearanceStyleElement } from "../../../ui/appearance/appearance-style";
import { CssFileCache } from "./css-file-cache";

const FILE_MODIFY_DEBOUNCE_MS = 200;
const ADVANCED_CSS_DEBOUNCE_MS = 250;

export interface CustomAppearanceControllerOptions {
  readonly app: App;
  readonly registerEvent: (eventRef: EventRef) => void;
  readonly getAppearance: () => CustomAppearanceSettings;
  readonly applyAppearance: (
    appearance: CustomAppearanceSettings
  ) => void;
  readonly saveAppearance: () => Promise<void>;
  readonly getColorTheme: () => DiagramColorTheme;
  readonly onCssApplied: () => void;
  readonly onBasicChanged: (basic: BasicAppearanceOverrides) => void;
  readonly onRenderConfigChanged: () => void;
}

export type AddCssFileResult = "added" | "duplicate" | "invalid";

/**
 * Runtime owner for custom appearance. Settings remain the single persisted
 * authority in the plugin; this controller only caches file text and compiles
 * the scoped stylesheet.
 */
export class CustomAppearanceController {
  private appearance: CustomAppearanceSettings;
  private readonly fileCache: CssFileCache;
  private readonly fileStates = new Map<string, CustomCssFileRuntimeState>();
  private readonly subscribers = new Set<
    (snapshot: CustomAppearanceRuntimeSnapshot) => void
  >();
  private readonly modifyTimers = new Map<string, number>();
  private readonly fileReadGeneration = new Map<string, number>();
  private readonly style = new AppearanceStyleElement();
  private advancedState: CustomCssAdvancedRuntimeState = {
    status: "empty"
  };
  private advancedTimer: number | null = null;
  private pendingAdvancedCss: string | null = null;
  private snapshot: CustomAppearanceRuntimeSnapshot;
  private lastAppliedCss = "";
  private cssBytes = 0;
  private active = false;
  private saveFailed = false;
  private disposed = false;
  private generation = 0;
  private commitQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly options: CustomAppearanceControllerOptions
  ) {
    this.appearance = normalizeCustomAppearance(options.getAppearance());
    this.fileCache = new CssFileCache(options.app);
    this.snapshot = this.createSnapshot();
    this.registerVaultEvents();
  }

  initialize(): void {
    if (this.disposed) {
      return;
    }
    void this.syncAppearance(false);
  }

  setActive(active: boolean): void {
    if (this.disposed) {
      return;
    }
    if (this.active === active) {
      return;
    }

    this.active = active;
    if (active) {
      this.applyCompiledCss(true);
    } else {
      this.style.clear();
      this.lastAppliedCss = "";
    }
    this.publish();
  }

  async setBasic(
    patch: Partial<BasicAppearanceOverrides>
  ): Promise<void> {
    const previous = this.appearance;
    const next = normalizeCustomAppearance({
      ...previous,
      basic: {
        ...previous.basic,
        ...patch
      }
    });
    await this.commit(next, {
      notifyBasic: true,
      notifyRenderConfig: this.renderConfigChanged(previous, next)
    });
  }

  scheduleAdvancedCss(value: string): void {
    if (this.disposed) {
      return;
    }
    this.pendingAdvancedCss = value;
    if (this.advancedTimer !== null) {
      window.clearTimeout(this.advancedTimer);
    }
    this.advancedTimer = window.setTimeout(() => {
      this.advancedTimer = null;
      const pending = this.pendingAdvancedCss;
      this.pendingAdvancedCss = null;
      if (pending !== null) {
        void this.commitAdvancedCss(pending);
      }
    }, ADVANCED_CSS_DEBOUNCE_MS);
  }

  async flushAdvancedCss(): Promise<void> {
    if (this.disposed) {
      return;
    }
    if (this.advancedTimer !== null) {
      window.clearTimeout(this.advancedTimer);
      this.advancedTimer = null;
    }
    const pending = this.pendingAdvancedCss;
    this.pendingAdvancedCss = null;
    if (pending !== null) {
      await this.commitAdvancedCss(pending);
    }
  }

  async restoreAdvancedCss(): Promise<void> {
    if (this.disposed) {
      return;
    }
    if (this.advancedTimer !== null) {
      window.clearTimeout(this.advancedTimer);
      this.advancedTimer = null;
    }
    this.pendingAdvancedCss = null;
    await this.commitAdvancedCss("");
  }

  async addCssFile(path: string): Promise<AddCssFileResult> {
    const normalized = normalizeVaultCssPath(path);
    if (!normalized) {
      return "invalid";
    }
    if (
      this.appearance.cssFiles.some((file) => file.path === normalized)
    ) {
      return "duplicate";
    }

    const next = normalizeCustomAppearance({
      ...this.appearance,
      cssFiles: [
        ...this.appearance.cssFiles,
        { path: normalized, enabled: true }
      ]
    });
    await this.commit(next, {
      notifyBasic: false,
      notifyRenderConfig: false
    });
    return "added";
  }

  async setCssFileEnabled(path: string, enabled: boolean): Promise<void> {
    if (enabled) {
      // Disabled files are not reread on modify events, so clear any old
      // snapshot and let the post-commit sync perform exactly one fresh read.
      this.fileCache.delete(path);
    }
    await this.updateCssFiles((files) =>
      files.map((file) =>
        file.path === path ? { ...file, enabled } : file
      )
    );
  }

  async moveCssFile(path: string, direction: -1 | 1): Promise<void> {
    await this.updateCssFiles((files) => {
      const index = files.findIndex((file) => file.path === path);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= files.length) {
        return files;
      }
      const reordered = files.slice();
      const current = reordered[index];
      reordered[index] = reordered[target];
      reordered[target] = current;
      return reordered;
    });
  }

  async removeCssFile(path: string): Promise<void> {
    await this.updateCssFiles((files) =>
      files.filter((file) => file.path !== path)
    );
  }

  getSnapshot(): CustomAppearanceRuntimeSnapshot {
    return this.snapshot;
  }

  subscribe(
    listener: (snapshot: CustomAppearanceRuntimeSnapshot) => void
  ): () => void {
    this.subscribers.add(listener);
    listener(this.snapshot);
    return () => {
      this.subscribers.delete(listener);
    };
  }

  /**
   * Synchronous unload path: persist a debounced advanced-CSS edit
   * best-effort, then tear down timers, listeners, and the style element.
   * Async writes are never allowed to re-inject CSS after teardown.
   */
  unload(): void {
    if (this.disposed) {
      return;
    }

    if (this.advancedTimer !== null) {
      window.clearTimeout(this.advancedTimer);
      this.advancedTimer = null;
    }
    const pending = this.pendingAdvancedCss;
    this.pendingAdvancedCss = null;
    if (pending !== null && pending !== this.appearance.advancedCss) {
      const next = normalizeCustomAppearance({
        ...this.appearance,
        advancedCss: pending
      });
      this.appearance = next;
      this.options.applyAppearance(next);
      try {
        const save = this.options.saveAppearance();
        void save.catch((error) => {
          console.error(
            "MermaidBox: could not save custom appearance during unload.",
            error
          );
        });
      } catch (error) {
        console.error(
          "MermaidBox: could not save custom appearance during unload.",
          error
        );
      }
    }
    this.dispose();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.generation += 1;
    if (this.advancedTimer !== null) {
      window.clearTimeout(this.advancedTimer);
      this.advancedTimer = null;
    }
    for (const timer of this.modifyTimers.values()) {
      window.clearTimeout(timer);
    }
    this.modifyTimers.clear();
    this.fileReadGeneration.clear();
    this.subscribers.clear();
    this.style.destroy();
  }

  private registerVaultEvents(): void {
    this.options.registerEvent(
      this.options.app.vault.on("modify", (file) => {
        this.handleFileChanged(file, false);
      })
    );
    this.options.registerEvent(
      this.options.app.vault.on("create", (file) => {
        this.handleFileChanged(file, true);
      })
    );
    this.options.registerEvent(
      this.options.app.vault.on("delete", (file) => {
        this.handleFileDeleted(file);
      })
    );
    this.options.registerEvent(
      this.options.app.vault.on("rename", (file, oldPath) => {
        void this.handleFileRenamed(file, oldPath);
      })
    );
  }

  private handleFileChanged(file: TAbstractFile, immediate: boolean): void {
    if (this.disposed) {
      return;
    }
    if (!this.isTrackedEnabledPath(file.path)) {
      return;
    }

    const existing = this.modifyTimers.get(file.path);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    if (immediate) {
      this.modifyTimers.delete(file.path);
      void this.refreshFileAndCompile(file.path);
      return;
    }

    const timer = window.setTimeout(() => {
      this.modifyTimers.delete(file.path);
      void this.refreshFileAndCompile(file.path);
    }, FILE_MODIFY_DEBOUNCE_MS);
    this.modifyTimers.set(file.path, timer);
  }

  private handleFileDeleted(file: TAbstractFile): void {
    if (this.disposed) {
      return;
    }
    if (!this.isTrackedPath(file.path)) {
      return;
    }
    this.generation += 1;
    this.invalidateFileRead(file.path);
    this.fileCache.markMissing(file.path);
    this.compileAndApply();
  }

  private async handleFileRenamed(
    file: TAbstractFile,
    oldPath: string
  ): Promise<void> {
    if (this.disposed || !this.isTrackedPath(oldPath)) {
      return;
    }

    const normalizedNewPath = normalizeVaultCssPath(file.path);
    if (!normalizedNewPath) {
      this.fileCache.markMissing(oldPath);
      this.compileAndApply();
      return;
    }

    const nextFiles = replaceCustomCssFilePath(
      this.appearance.cssFiles,
      oldPath,
      normalizedNewPath
    );
    this.fileCache.delete(oldPath);
    this.fileCache.delete(normalizedNewPath);
    const next = normalizeCustomAppearance({
      ...this.appearance,
      cssFiles: nextFiles
    });
    await this.commit(next, {
      notifyBasic: false,
      notifyRenderConfig: false
    });
  }

  private isTrackedPath(path: string): boolean {
    return this.appearance.cssFiles.some((file) => file.path === path);
  }

  private isTrackedEnabledPath(path: string): boolean {
    return this.appearance.cssFiles.some(
      (file) => file.path === path && file.enabled
    );
  }

  private async updateCssFiles(
    update: (
      files: readonly CustomCssFileRef[]
    ) => readonly CustomCssFileRef[]
  ): Promise<void> {
    const next = normalizeCustomAppearance({
      ...this.appearance,
      cssFiles: update(this.appearance.cssFiles)
    });
    await this.commit(next, {
      notifyBasic: false,
      notifyRenderConfig: false
    });
  }

  private async commitAdvancedCss(value: string): Promise<void> {
    if (value === this.appearance.advancedCss) {
      return;
    }
    const next = normalizeCustomAppearance({
      ...this.appearance,
      advancedCss: value
    });
    await this.commit(next, {
      notifyBasic: false,
      notifyRenderConfig: false
    });
  }

  private commit(
    nextAppearance: CustomAppearanceSettings,
    flags: {
      readonly notifyBasic: boolean;
      readonly notifyRenderConfig: boolean;
    }
  ): Promise<void> {
    if (this.disposed) {
      return Promise.resolve();
    }
    this.appearance = nextAppearance;
    this.options.applyAppearance(nextAppearance);
    this.commitQueue = this.commitQueue.then(
      () => this.runCommit(nextAppearance, flags),
      () => this.runCommit(nextAppearance, flags)
    );
    return this.commitQueue;
  }

  private async runCommit(
    nextAppearance: CustomAppearanceSettings,
    flags: {
      readonly notifyBasic: boolean;
      readonly notifyRenderConfig: boolean;
    }
  ): Promise<void> {
    if (this.disposed) {
      return;
    }
    await this.saveAppearance();
    if (this.disposed) {
      return;
    }
    if (flags.notifyBasic) {
      this.options.onBasicChanged(nextAppearance.basic);
    }
    if (flags.notifyRenderConfig) {
      this.options.onRenderConfigChanged();
    }
    await this.syncAppearance(false);
  }

  private renderConfigChanged(
    previous: CustomAppearanceSettings,
    next: CustomAppearanceSettings
  ): boolean {
    const theme = this.options.getColorTheme();
    const previousConfig = createMermaidAppearanceConfig(
      previous.basic,
      theme
    );
    const nextConfig = createMermaidAppearanceConfig(next.basic, theme);
    // Colors are applied through scoped CSS and still participate in the
    // render signature, but only typography changes require Mermaid relayout.
    return (
      previousConfig.fontFamily !== nextConfig.fontFamily ||
      previousConfig.fontSizePx !== nextConfig.fontSizePx
    );
  }

  private async saveAppearance(): Promise<void> {
    try {
      await this.options.saveAppearance();
      this.saveFailed = false;
    } catch (error) {
      this.saveFailed = true;
      console.error("MermaidBox: could not save custom appearance.", error);
    }
    if (!this.disposed) {
      this.publish();
    }
  }

  private async syncAppearance(rereadFiles: boolean): Promise<void> {
    if (this.disposed) {
      return;
    }

    const generation = ++this.generation;
    const trackedPaths = new Set(
      this.appearance.cssFiles.map((file) => file.path)
    );
    this.fileCache.retain(trackedPaths);
    for (const path of Array.from(this.fileReadGeneration.keys())) {
      if (!trackedPaths.has(path)) {
        this.fileReadGeneration.delete(path);
      }
    }

    const reads: Promise<void>[] = [];
    for (const file of this.appearance.cssFiles) {
      if (!file.enabled) {
        this.fileStates.set(file.path, {
          path: file.path,
          enabled: false,
          status: "disabled"
        });
        continue;
      }

      const cached = this.fileCache.get(file.path);
      if (
        rereadFiles ||
        !cached ||
        cached.status === "missing" ||
        cached.status === "read-error"
      ) {
        reads.push(
          (async () => {
            const fileGeneration = this.invalidateFileRead(file.path);
            const result = await this.fileCache.read(file.path);
            if (
              fileGeneration === this.fileReadGeneration.get(file.path) &&
              !this.disposed
            ) {
              this.fileCache.set(file.path, result);
              if (generation !== this.generation) {
                this.compileAndApply();
              }
            }
          })()
        );
      }
    }
    await Promise.all(reads);
    if (generation !== this.generation || this.disposed) {
      return;
    }

    this.compileAndApply();
  }

  private async refreshFileAndCompile(path: string): Promise<void> {
    if (this.disposed || !this.isTrackedEnabledPath(path)) {
      return;
    }
    this.generation += 1;
    const fileGeneration = this.invalidateFileRead(path);
    const result = await this.fileCache.read(path);
    if (
      fileGeneration !== this.fileReadGeneration.get(path) ||
      this.disposed
    ) {
      return;
    }
    this.fileCache.set(path, result);
    this.compileAndApply();
  }

  private compileAndApply(): void {
    if (this.disposed) {
      return;
    }

    const compiled = this.compileFromCache();
    this.cssBytes = compiled.bytes;
    this.advancedState = compiled.advanced;
    if (this.active && compiled.css !== this.lastAppliedCss) {
      this.style.setCss(compiled.css);
      this.lastAppliedCss = compiled.css;
      this.options.onCssApplied();
    }

    this.fileStates.clear();
    for (const state of compiled.files) {
      this.fileStates.set(state.path, state);
    }
    this.publish();
  }

  private applyCompiledCss(force: boolean): void {
    const compiled = this.compileFromCache();
    this.cssBytes = compiled.bytes;
    this.advancedState = compiled.advanced;
    this.fileStates.clear();
    for (const state of compiled.files) {
      this.fileStates.set(state.path, state);
    }
    if (this.active && (force || compiled.css !== this.lastAppliedCss)) {
      this.style.setCss(compiled.css);
      this.lastAppliedCss = compiled.css;
      this.options.onCssApplied();
    }
  }

  private compileFromCache() {
    return compileAppearanceState({
      basic: this.appearance.basic,
      files: this.appearance.cssFiles.map((file) => {
        const cached = this.fileCache.get(file.path);
        return {
          path: file.path,
          enabled: file.enabled,
          status: !file.enabled
            ? "disabled" as const
            : cached?.status ?? "read-error" as const,
          css: cached?.css ?? "",
          bytes: cached?.bytes ?? 0,
          detail: cached?.detail
        };
      }),
      advancedCss: this.appearance.advancedCss
    });
  }

  private invalidateFileRead(path: string): number {
    const next = (this.fileReadGeneration.get(path) ?? 0) + 1;
    this.fileReadGeneration.set(path, next);
    return next;
  }

  private publish(): void {
    this.snapshot = this.createSnapshot();
    for (const subscriber of Array.from(this.subscribers)) {
      subscriber(this.snapshot);
    }
  }

  private createSnapshot(): CustomAppearanceRuntimeSnapshot {
    return {
      files: this.appearance.cssFiles.map((file) => {
        if (!file.enabled) {
          return {
            path: file.path,
            enabled: false,
            status: "disabled"
          };
        }
        return (
          this.fileStates.get(file.path) ?? {
            path: file.path,
            enabled: true,
            status: "read-error"
          }
        );
      }),
      advanced: this.advancedState,
      cssBytes: this.cssBytes,
      active: this.active,
      saveFailed: this.saveFailed
    };
  }
}

export interface AppearanceAwareViewer {
  requestMeasure(): void;
  setDefaultGridEnabled(enabled: boolean): void;
}

/**
 * Explicit lifecycle registry owned by the plugin. Appearance changes do not
 * scan the Obsidian DOM or retain detached viewers.
 */
export class AppearanceViewerRegistry {
  private readonly viewers = new Set<AppearanceAwareViewer>();

  register(viewer: AppearanceAwareViewer): () => void {
    this.viewers.add(viewer);
    return () => {
      this.viewers.delete(viewer);
    };
  }

  requestMeasureAll(): void {
    for (const viewer of Array.from(this.viewers)) {
      viewer.requestMeasure();
    }
  }

  applyGridDefault(enabled: boolean): void {
    for (const viewer of Array.from(this.viewers)) {
      viewer.setDefaultGridEnabled(enabled);
    }
  }

  clear(): void {
    this.viewers.clear();
  }
}

# MermaidBox 0.4 Custom Appearance Manual Matrix

Use this note after copying the built plugin into the test vault. Custom CSS is
preview-only in 0.4.0; export differences are expected.

## Diagram

```mermaid
flowchart LR
  A[Request] -->|Accepted| B[Render]
  B --> C{Theme}
  C -->|Dark| D[Dark edge]
  C -->|Light| E[Light edge]
```

## Basic Overrides

1. Set edge-label background to `Transparent`; confirm the plate behind
   `Accepted`, `Dark`, and `Light` disappears.
2. Set edge, node-border, and node-text colors; confirm only this viewer
   changes and Obsidian settings, editor text, and other plugins are unaffected.
3. Set font family and size; confirm the diagram re-renders and labels do not
   overlap at the selected size.
4. Toggle the default dot grid, open a new note, and confirm new viewers use the
   default. Manually toggle an existing viewer, change the setting again, and
   confirm the manual choice is retained.

## CSS Files

Create these vault files:

```text
themes/mermaid-box/01-base.css
themes/mermaid-box/02-override.css
```

Suggested contents:

```css
/* 01-base.css */
.edgeLabel rect {
  fill: color-mix(in srgb, var(--background-primary) 88%, transparent);
}
```

```css
/* 02-override.css */
.edgeLabel rect {
  fill: var(--background-primary);
}
```

1. Add both files and confirm `02-override.css` wins because it is later in the
   list.
2. Disable, re-enable, and reorder the files; confirm the preview updates
   without restarting Obsidian.
3. Edit a file externally and confirm it reloads within roughly 250 ms.
4. Rename a file and confirm the saved path follows it.
5. Delete a file and confirm the row remains with a missing-file status; restore
   the file at the same path and confirm it reloads.
6. Add the same file twice and confirm the second addition is rejected.

## Advanced CSS

```css
.node rect,
.node polygon,
.node path {
  stroke-linejoin: round;
}

.theme-dark & .flowchart-link {
  stroke: var(--text-muted);
}
```

1. Confirm the rules affect the viewer but not the settings page or editor.
2. Paste `@import url("https://example.com/theme.css");` and confirm the entire
   advanced source is rejected while basic and file CSS continue to work.
3. Paste `!important` and confirm the same whole-source rejection.
4. Clear advanced CSS and confirm the last advanced layer is removed.

## Host Matrix

- Light theme, dark theme, and follow-system.
- Reading view, Live Preview, and enlarged Visual Mode.
- 0, 1, and 3 CSS files.
- 320 px pane and a mobile-width layout.
- Disable the bundled renderer and confirm custom CSS stops applying.
- Re-enable and confirm it returns without a restart.
- Disable/unload the plugin and confirm no custom `<style>` element or file
  listener remains.
- Export SVG and PNG; confirm they do not require custom CSS to remain readable
  and that the documented preview/export difference is visible.

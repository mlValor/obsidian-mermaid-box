# Visual Editor 0.2 Manual Regression Baseline

This checklist records the expected `0.1.0` behavior that must survive the
`0.2.0` refactor. Run it with a development build loaded in the test vault and
record the Obsidian version, platform, theme, language, and evidence in the
actual-result column.

## Test environment

- Plugin baseline: `0.1.0`, source commit `44073ff`
- Obsidian version:
- Operating system:
- Date:
- Tester:
- Build or commit under test:

## Checklist

| ID | Scenario | Steps | Expected behavior | Actual result / evidence |
| --- | --- | --- | --- | --- |
| B01 | Reading view, simple diagram | Open `visual-editor-0.2-baseline-simple.md` in Reading view with the global renderer enabled. | Bundled Mermaid 12.4 renders the flowchart. The source edit entry is available. | 待执行 |
| B02 | Live Preview, simple diagram | Open the same note in Live Preview. Move the cursor away from the Mermaid widget. | The bundled renderer replaces the widget output and the source edit entry remains reachable. | 待执行 |
| B03 | Global switch off | In plugin settings, turn off the bundled official renderer, then inspect both views. | MermaidBox output and guards disappear; Obsidian's built-in renderer takes over. | 待执行 |
| B04 | Light and dark themes | Toggle Obsidian's light/dark theme with the plugin renderer enabled. | Open diagrams redraw immediately and remain readable in both themes. | 待执行 |
| B05 | Official and Obsidian color modes | Switch between official Mermaid defaults and Follow Obsidian. | The visible palette changes without losing diagram content or source access. | 待执行 |
| B06 | Language modes | Test Auto, English, and Chinese settings. | Ribbon, command, settings, source action, and error text use the selected language. | 待执行 |
| B07 | Comments and blank lines | Open `visual-editor-0.2-baseline-comments.md` in both views. | The diagram renders and source editing preserves comments and blank lines. | 待执行 |
| B08 | Future unsupported editing syntax | Open `visual-editor-0.2-baseline-unsupported.md` in both views. | The valid diagram still renders; structural editing may be disabled after 0.2. | 待执行 |
| B09 | Empty block | Open `visual-editor-0.2-baseline-invalid.md` in both views. | A readable empty-diagram error appears and no user source is lost. | 待执行 |
| B10 | Syntax error and invalid diagram type | Inspect the remaining invalid blocks in the same note. | A readable render error appears; the block can still be selected for source editing. | 待执行 |
| B11 | Reload and disable cycle | Reload Obsidian, disable MermaidBox, re-enable it, and reopen the baseline notes. | There are no uncaught console errors, stale overlays, or swallowed Mermaid blocks. | 待执行 |
| B12 | Viewer toolbar and source entry | Open the Mermaid widget in both Reading view and Live Preview, then tab through the toolbar. | The compact toolbar is docked above the canvas, remains keyboard accessible, and its `</>` action selects the current Mermaid source. No separate native edit button remains in Live Preview. | 待执行 |
| B13 | Reading view enlarged-view entry | Open the simple diagram in Reading view and activate the enlarge toolbar button. | One enlarged MermaidBox modal opens with the shared pan/zoom/copy/export toolbar and no nested enlarge button. The interaction toggle is hidden, while wheel zoom and left-button pan are enabled immediately. | 待执行 |
| B14 | Live Preview enlarged-view entry | Repeat B13 from Live Preview without leaving the note. | The same modal implementation opens for the current widget and source; split-pane focus does not select another file. | 待执行 |
| B15 | Modal controls and close lifecycle | In the modal, pan and zoom without enabling an interaction switch, then use fit, reset, copy source, open source editing, and export SVG/PNG. Close with Escape and reopen. | Pan and zoom work immediately, controls remain usable, source editing targets the original block, exports complete, and reopening creates exactly one live viewer without stale observers or a visible interaction toggle. | 待执行 |
| B16 | Modal theme/language/switch behavior | While the modal is open, switch theme and language, then disable the global bundled renderer. | Title/labels and colors refresh immediately; disabling the renderer closes the modal and restores Obsidian rendering with no leftover overlay. | 待执行 |
| B17 | Reading/Live Preview style parity | Open the simple diagram in Reading view and Live Preview. Compare the outer border, background, radius, docked toolbar, and source action. | Both views use the same viewer shell and docked toolbar. The toolbar's bottom edge meets the canvas top with zero overlap, and Live Preview has no extra title strip, uncovered band, or native edit icon. | 待执行 |
| B18 | Mermaid default layout and fit strategy | Open a wide diagram and `visual-editor-0.2-baseline-tall.md` in both Reading view and Live Preview. Compare the initial view with Obsidian's native Mermaid rendering, then use Width, 1:1, and drag. | Default layout follows Mermaid `width: 100%; max-width: intrinsic-width`: wide diagrams shrink to the editor width, narrow diagrams keep native size, and height follows the rendered aspect ratio. Only Width and 1:1 are exposed; no source or layout state is persisted. | 待执行 |
| B19 | Explicit interaction wheel zoom in Live Preview | Turn on the Viewer's `Pan` interaction toggle. In the CodeMirror Live Preview editor, hover any node, edge, label, or blank Mermaid canvas area and roll the wheel without Ctrl/Cmd. Then repeat over the toolbar and outside the viewer. | The canvas zooms around the pointer and the note does not scroll. The outer CodeMirror `contenteditable` ancestor must not block wheel handling. Toolbar controls and the surrounding note retain normal wheel behavior. | 待执行 |
| B20 | Direct drag and cursor policy | With the interaction toggle enabled, drag with the left button on nodes, edges, labels, and blank canvas space at default size and at a zoomed level. Move the pointer across the toolbar, CodeMirror text, light/dark backgrounds, and outside the viewer. Repeat with the middle button and wheel. | Left-button drag pans after the threshold, but the cursor remains the ordinary arrow before, during, and after dragging. Middle-button input does not pan or start browser auto-scroll; wheel zoom also keeps the arrow; Mermaid links retain their pointer cursor and click behavior. | 待执行 |
| B21 | PNG theme and scale controls | Open the export menu in both light and dark themes. Confirm there is no background/theme selector, move the scale slider through 1x-5x, and export PNG. | The panel shows only a 1x-5x slider and one PNG action; exported PNG size changes with the selected scale and its background matches the current Obsidian theme. | 待执行 |
| B22 | Toolbar tooltip boundaries | Hover every viewer button, then hover the diagram canvas outside the toolbar and the zoom badge. | Only actual buttons show the standard Obsidian tooltip. The canvas and zoom badge do not display large black status tooltips or cover diagram content. | 待执行 |
| B23 | Narrow-window docked toolbar | Narrow the Live Preview pane to roughly 320px and open a diagram. | The toolbar may wrap to two or more rows, but it remains inside its own header area; its bottom edge meets the canvas with zero overlap and no nodes or edges are covered. | 待执行 |
| B24 | Default interaction off, toolbar cursor, and canvas focus | Open a diagram without changing the interaction toggle. Hover blank toolbar space and the canvas, roll the wheel over the canvas, then click the canvas once. Repeat by tabbing to the canvas and back to the toolbar. Turn the interaction toggle on and repeat, then turn it off again. | The toggle starts off. With it off, the note scrolls normally and left-button dragging does not move the canvas. Blank toolbar and canvas areas show the ordinary arrow cursor. A mouse click does not show a purple outline; keyboard Tab focus remains visibly distinguishable. Turning the toggle on enables wheel zoom and panning; turning it off restores page scrolling immediately. | 待执行 |
| B25 | Toolbar icon grouping and inline source expansion | In Live Preview, inspect the toolbar and activate `</>` from a block near the middle of a long note. Then return to the diagram and repeat in Reading view. | Visual Mode uses an expand icon, Width uses a left-right arrow icon, Interaction uses a four-way move icon, and `- 100% +` appears as one grouped zoom control. `</>` expands the Mermaid source at the current block instead of scrolling toward the block bottom; switching from Reading view to source also keeps the target block at the corresponding location. | 待执行 |

## Recording rules
- Attach a screenshot or console excerpt for any failure.
- Record the exact theme, language, view mode, and plugin switch state.
- Do not mark a row passed only because the TypeScript build succeeded.
- Re-run this checklist after each major 0.2 integration gate and before release.

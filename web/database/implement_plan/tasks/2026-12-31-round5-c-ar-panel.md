# Round 5, part C: Starting Function / AR Quiver: Display options, one scroll bar, room for long vectors (I7, I8, I11)

The reasons, the user's words and the measurements stand in `implement_plan/tasks/2026-12-31-feedback-round5.md`, sections I7, I8, I11. Read them and `AGENTS.md` first. The user has approved them as written there.

Rules: smallest solution for the normal case; reuse helpers that exist; delete code that becomes unused; no new visual style; keep the line endings of each file (many are CRLF).
You have no browser. Do NOT run `js/math_workspace/build/build.mjs` (the main session builds). Other parts are being written at the same time in the same folder: change only the files named here, and leave changes in other files alone. Commit nothing.

Files: `js/math_workspace/build/editors/root_system_panels.mjs`, `js/math_workspace/sources/js/dynkin_diagram_calculator.js`, `js/math_workspace/sources/dynkin_diagram_calculator.html`, `css/math_workspace.css`, and the tests named below.
Not: `object_panels.mjs`, `js/math_workspace_objects.js`, `mosaic_*`, any tutorial file, the standalone page.

## 1. `AR quiver` is the first entry of Display options (I7)
The tick box `AR quiver` (`#dynkin-starting-ar-mode`, the id stays) moves into the folded Display options as its first entry, with the look of the tick box below it. The row "Marked Dynkin diagram" (list, +, Edit) and the title of the panel stay as they are. Without a tick the panel shows the starting function as today.

## 2. One scroll bar on the main canvas (I8)
Today `.ar-chart-wrap` is at most `min(70vh, 720px)` high and scrolls inside a canvas that scrolls as well. Wanted, only when the panel stands on the main canvas: the picture takes the height that is left, only the picture scrolls, and the formula above and Display options below stay in view, also when Display options is open (the picture gets smaller then).
- Containers from the inside out: `.ar-chart-wrap` < `.ar-scroll-shell` (grid) < `#dynkin-starting-function.starting-output` (grid) < `.card-body.starting-card-body` (grid) < `#dynkin-starting-card.card` < `aside#cards` < `.layout.workspace-editor-inspector-layout` < `.editor-body` < `.editor-document` < shadow root of `section.workspace-object-native-inspector` < `.workspace-object-render-area` < `.card-body.workspace-card-form` (grid, `overflow: auto`) < `.workspace-object-panel[data-location="main"]` (flex column, height of the canvas).
- Prefer CSS (heights or flex handed down this chain, `min-height: 0`), limited to this panel on the main canvas. If the chain cannot be done in a few rules, one `ResizeObserver` that sets one custom property for the height is allowed. Say which way you took and why.
- The picture never gets lower than 180 px; in a window where that does not fit, the canvas may scroll. A picture that is small enough has its own height and no scroll bar. Dragging the bar below the canvas makes the picture taller.
- At the side and on a phone everything stays as today. The starting function (without `AR quiver`) stays as it is.

## 3. Distance of the columns grows with the vectors (I11)
In the AR picture the distance between two columns is fixed; with E₇ and E₈ the arrow heads lie on the last digit. Free space today in the densest row: E₆ 23 px, E₇ 16, E₈ 9. Wanted: at least the free space of E₆ for every type; types that have it already do not change by a pixel. Use the known width of the vector label (its number of columns), no measuring in the page. Horizontal and Vertical. Exported pictures (SVG, TikZ) keep their own rules unless they use the same number.

## Tests
- Adapt (the main session runs them): `js/math_workspace_root_system_ui_test.js` (AR quiver inside Display options; on the main canvas with E₈ exactly one element between picture and canvas scrolls, horizontal and vertical, Display options closed and open; the same panel at the side as today), `js/math_workspace_lie_display_ui_test.js`, `js/math_workspace_degenerate_lie_ui_test.js`, `js/math_workspace_math_rendering_ui_test.js` where they use the tick box, `js/dynkin_diagram_calculator_test.js` (free space for E₆, E₇, E₈; D₄ unchanged).
- Run: `node --check` on every changed script, `node js/dynkin_diagram_calculator_test.js`, `node js/math_workspace_objects_test.js`.

## Report
Files changed, tests with results, lines added and removed per section, open issues, what the main session must look at in a browser.
If time runs short: finish the sections in the given order and say which one is missing; leave no half-written section.

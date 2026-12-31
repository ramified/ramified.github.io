# Round 4, part B: panel Boundary Divisors and the Surface numbers (H17, H18, H22)

The reasons and the user's words stand in `implement_plan/tasks/2026-12-30-feedback-round4.md`, sections H17, H18, H22. Read them and `AGENTS.md` first.

Rules: smallest solution for the normal case; reuse helpers and classes that exist; delete code that becomes unused; no new visual style; keep the line endings of each file (many are CRLF).
You have no browser. Do NOT run `js/math_workspace/build/build.mjs` (the main session builds; other parts are being written at the same time). Change only the files named here.

Files: `js/math_workspace/sources/js/mosaic_calculator.js` (only `drawMiniDualGraph`, the degeneration tiles, the Surface numbers), `js/math_workspace/build/editors/mosaic_panels.mjs`,
`js/math_workspace_objects.js` / `js/math_workspace_topology_ui.js` / `js/math_workspace.js` only for the hook of H18, `css/math_workspace.css` if a rule is needed, tests `js/math_workspace_boundary_graphs_ui_test.js`, `js/math_workspace_topology_test.js`.

## 1. Small pictures (H17)
- The canvas of a tile has the size at which it is shown times `devicePixelRatio`; drawing coordinates stay CSS pixels. A tile is at most 240 px wide (a single tile must not fill the panel). Redraw when the panel gets another width, if a hook for that exists already; otherwise measure when drawn.
- Line widths on the screen: 2 for the old edges, 2.8 for the new one. Vertices, legs and numbers keep their present look on the screen in a two-column panel.

## 2. Choose first, then create (H18)
- A click (tap, Enter, Space) on a tile only chooses it: `aria-pressed="true"` and the frame used elsewhere for a chosen item. Nothing else changes. A click on another tile moves the choice. A new source graph clears it.
- In the row of the status text (`2 graphs of dimension 2`) stands one button with the class of the other small buttons: `Add as G₂`, with the name the new asset will really get (use the existing name function, do not guess), or `Open G₂` with the name of the existing asset if an isomorphic graph exists already (the test `matches` of today).
  Without a choice the button is shown but disabled, text `Add as G₂` with the next free name, so that nothing jumps. If there is no tile (dimension 0, not stable), no button.
- The button does what a click on a tile does today (`openBoundaryGraph`). A double-click on a tile chooses and does it at once; it must not create two assets.
- `data-degeneration-index` stays on the tiles; the button gets `data-degeneration-add`. The title of a tile is now only the multiplicity explanation or nothing; `Open as a new graph` goes away.

## 3. Numbers on the Surface (H22)
When the number of a marked point would reach the outline of its component, it stands on the inner side of its point. Smallest solution: choose the side of the number by the position of the point relative to the centre of its component.

## Tests
- Extend `js/math_workspace_boundary_graphs_ui_test.js` for 2 (the main session runs it): choose, change the choice, button text, add, `Open` for an existing isomorphic graph, double-click creates one asset only. Adapt its present clicks on tiles.
- Run: `node --check` on every changed `.js` file, `node js/math_workspace_topology_test.js`, `node js/math_workspace_assets_test.js`, `node js/math_workspace_objects_test.js`, `node js/mosaic_calculator_test.js`.

## Report
Files changed, tests with results, lines added and removed, open issues, what the main session must look at in a browser.

# Round 5, part D: AR quiver: arrows keep clear of the digits; two small leftovers (I16, I8, I5)

Reasons and measurements: `implement_plan/tasks/2026-12-31-feedback-round5.md`, sections I16, I11, I8, I5. Read them and `AGENTS.md` first. Parts A, B, C are in the working tree already (`2026-12-31-round5-*.md.report.md`).

Rules: smallest solution; reuse what exists; delete code that becomes unused; no new visual style; keep the line endings of each file. You have no browser; do not run `build.mjs`. Another part is being written at the same time in `js/math_workspace_tutorial*`: do not touch those files. Commit nothing.
Files: `js/math_workspace/sources/js/dynkin_diagram_calculator.js`, `js/dynkin_diagram_calculator_test.js`, `js/math_workspace/sources/mosaic_calculator.html`, `js/math_workspace/build/editors/mosaic_panels.mjs`, `css/math_workspace.css`, `js/math_workspace_panel_catalog.js` and its test, `js/math_workspace_topology_ui_test.js`.

## 1. Every arrow of the AR quiver ends 5 px before the digits (I16)
Now `arArrowPath` cuts both ends by a fixed part of the cell. In type A the dashed arrows touch the last digit; in type D (the last two digits stand above and below the row) the diagonals run through them, horizontally and vertically.
- One rule for all arrows, both directions, solid and dashed, in pixels: from the centre of the vector go along the arrow until every digit box of this vector, enlarged by 5 px on all sides, has been left for good. Start and tip each by the digits of their own vector.
  Digit boxes from `dimensionVectorLayout(type, rank).points`: 7 px wide per column, one line of the label high per row, centred in the cell (a cell is `columnWidth` × 68 px, transposed `68` or its real column width × 68; use the numbers that the grid really has). Types without a layout: one row of `rank` digits, or as their label is drawn.
- The cut is never shorter than today's (0.26 at the start, 0.28 at the tip of 68 px), so that small types keep their picture. `insetX` goes away.
- The head keeps its size in pixels and its angle; with a column wider than 68 px it must not be stretched (today it is given in parts of the cell).
- An arrow that would become shorter than 14 px between its two ends keeps 14 px, centred; say for which types up to rank 8 this happens. If it happens, raise `columnWidth` for that type instead, horizontally; report the numbers.
- Marked coordinates (`Coordinates: One vertex`): the arrows stay where they are with all digits, so that nothing jumps.
- Test in `js/dynkin_diagram_calculator_test.js`: for A₂ to A₈, D₄ to D₈, E₆, E₇, E₈, both directions, every arrow, including the two strokes of its head, keeps at least 4 px from every digit box of all vectors, and every arrow is at least 14 px long.

## 2. Boundary Divisors on the main canvas: one scroll bar (I8)
Same fault as the AR quiver had: `.dual-graph-degeneration-scroll` (420 px, `min(70vh,720px)`) scrolls inside a canvas that scrolls too (𝓜̄₀,₈: 420/2933 inside 574/588). On the main canvas the list takes the height that is left and only the list scrolls; the rows above and Display options stay in view; not lower than 180 px. At the side and on a phone as today. Do it as part C did it for the AR quiver (`css/math_workspace.css`, `:host([data-workspace-main]…)`); share the rules where that saves lines.
Test in `js/math_workspace_topology_ui_test.js` (the main session runs it): with g = 0, n = 8 on the main canvas exactly one element scrolls.

## 3. Add panel does not offer Boundary Divisors for a metric graph (I5)
`js/math_workspace_panel_catalog.js` ignores the `accept` of a slot. Smallest repair that uses `accept` (or `capabilityFor`), if it is a few lines and changes nothing for the other kinds; otherwise leave it and say why.

## Tests to run
`node --check` on every changed script, `node js/dynkin_diagram_calculator_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_panel_catalog_test.js`, `node js/math_workspace_topology_test.js`.

## Report
Files changed, tests with results, lines added and removed per section, open issues, what the main session must look at in a browser.
If time runs short: finish the sections in the given order and say which one is missing.

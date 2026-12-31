# Round 5, part A: Overview of sheaves: dragging, place of a new sheaf, ends of an arrow (I15, I14, I13)

The reasons, the user's words and the measurements stand in `implement_plan/tasks/2026-12-31-feedback-round5.md`, sections I13, I14, I15. Read them and `AGENTS.md` first. The user has approved them as written there.

Rules: smallest solution for the normal case; reuse helpers that exist; delete code that becomes unused; no new visual style; keep the line endings of each file (many are CRLF).
You have no browser. Do NOT run `js/math_workspace/build/build.mjs` (the main session builds). Other parts are being written at the same time in the same folder: change only the files named here, and leave changes in other files alone. Commit nothing.

Files: `js/math_workspace/build/build.mjs`, `js/math_workspace/build/editors/object_panels.mjs`, `js/math_workspace/build/editors/overview_arrows.mjs`, `js/math_workspace/sources/js/sheaf_complex_calculator.js` (only section 1), and the tests named below.
Not: `js/math_workspace_objects.js`, `css/math_workspace.css`, `js/math_workspace/sources/js/sheaf_calculator.js`, any tutorial file, the standalone `sheaf_complex_calculator.html`.

## 1. One way of dragging (I15)
- `updateCanvasLabelDrag` in `build.mjs` (~129): instead of `if(affectedMaps.length)affectedMaps.forEach(updateMapOverlayPositions);else redrawCanvasSurface();` update the maps, then always `redrawCanvasSurface()`. Tried in a browser: works.
- `updateMapOverlayPositions` redraws at its own end; avoid drawing twice or more for one mouse move if that needs no more than a line or two, otherwise leave it.
- In `sheaf_complex_calculator.js` the first `updateCanvasLabelDrag` is replaced by the one above. If nothing calls the original in the workspace build, delete the duplicate so that one function is left. If the source is used elsewhere, or the build needs the name declared, keep it and say so.

## 2. A new sheaf stands above its variety (I14)
`__workspaceArrangeSheafOverview`, the list `candidates`: `distance: i*i + j*j + (j > 0 ? 1.5 : j ? 0 : 1e3)`. Order on equal distance as today (above, right, left, below). Tried: above, upper right, upper left, further along; the same row only when nothing else is free. Adapt the comment. This rule is for sheaves; if the same lines also place a variety or a map with a base, tell whether their place changes.

## 3. The two squares of a selected arrow stand on its ends (I13), `overview_arrows.mjs` ~57–84
- No shift: the centre of each square is exactly the tip and the tail of the drawn path; the same for `base` at the end of the line of a sheaf. Remove `shift` and arguments that only served it. `::before { inset: 8px }` instead of 5 px.
- Where the area of a square (24 px, more by touch) covers a label, the label wins: a press on the label drags the object or selects it, also at its edge. Beside the label the square wins. Decide it in one place, at the press (for example: in the `pointerdown` of a square, look whether a label `[data-object-kind]` lies under the pointer with `elementsFromPoint` of the shadow root and start the drag of that label), and let the cursor fit if this costs nothing. Mouse, pen and touch behave alike. The squares stay reachable by keyboard as today.
- The endpoint drag itself, its candidates and Escape do not change.

## Tests
- Adapt (the main session runs them): `js/math_workspace_overview_add_ui_test.js` (~340: the old rule "takes the adjacent right column when the row above is occupied" becomes: above and upper right taken, so upper left),
  `js/math_workspace_overview_drag_ui_test.js` (during the drag of an ideal sheaf, a tangent sheaf and a pullback the canvas changes with every mouse move and does not change on release; the centres of the squares are the ends of the drawn path; a press 3 px inside the label X₄ next to a square moves X₄, a press on the square outside the label moves the end).
- Run: `node --check` on every changed file, `node js/math_workspace_sheaf_model_test.js`, `node js/math_workspace_assets_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_creation_test.js`, `node js/sheaf_calculator_regression_test.js` (the last one failed before this round; report its message, do not repair it; never use `git stash` or `git checkout`).

## Report
Files changed, tests with results, lines added and removed per section, open issues, what the main session must look at in a browser.
If time runs short: finish the sections in the given order and say which one is missing; leave no half-written section.

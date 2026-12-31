# Round 4, part D: panel Starting Function / AR Quiver and the marked vertices (H12, H14)

The reasons and the user's words stand in `implement_plan/tasks/2026-12-30-feedback-round4.md`, sections H12 and H14. Read them and `AGENTS.md` first.

Rules: smallest solution for the normal case; reuse helpers that exist; delete code that becomes unused; no new visual style; keep the line endings of each file (many are CRLF).
You have no browser. Do NOT run `js/math_workspace/build/build.mjs` (the main session builds; other parts are being written at the same time). Change only the files named here.

Files: `js/math_workspace/build/editors/root_system_panels.mjs`, `js/math_workspace/sources/js/dynkin_diagram_calculator.js`, `js/math_workspace/sources/dynkin_diagram_calculator.html` if the markup must change,
tests `js/math_workspace_root_system_ui_test.js`, `js/math_workspace_dynkin_icons_ui_test.js`, `js/dynkin_diagram_calculator_test.js`. The standalone page `js/dynkin_diagram_calculator.js` (outside `sources`) is not touched.

## 1. Display options (H12)
- Outside stays only the tick box `AR quiver`.
- Everything else goes into the shared folded `Display options` (`__mountDisplayOptions` in `object_panels.mjs`, used like in `mosaic_panels.mjs`; do not change that file):
  - tick box `Dynkin diagram` (ticked) instead of the button Hide header / Show header;
  - `Direction`: `Horizontal` / `Vertical` instead of the button Transpose. A choice by the user keeps the direction when the panel changes its width, as `manualTranspose` does today;
  - `Coordinates`: `All` / `One vertex` / `Several vertices` instead of the two tick boxes, only shown while `AR quiver` is ticked.
- Use the same kind of control for a choice of two or three values that the Display options of the other native panels use.
- Meaning of Coordinates, in the state that exists today: `All` = `arHideUnselected` false; `One vertex` = hide on, multi off, a click on a vertex switches to it; `Several vertices` = hide on, multi on, a click adds or removes a vertex.
  Changing from Several to One keeps the focused vertex. A saved or copied panel keeps its choice.
- Without `AR quiver` a click on a vertex shows the starting function of that vertex, whatever Coordinates says. Check whether today a multi-selection stays active although its box is hidden, and repair it.
- The ids of controls that stay may stay; name the new ones `dynkin-starting-header`, `dynkin-starting-direction`, `dynkin-ar-coordinates`. The lesson "Auslander–Reiten quiver" uses the old ids; the main session adapts it afterwards. List every id that disappears in the report.
- The assets, the export and the pictures do not change.

## 2. Marked vertices (H14)
- A marked vertex: fill `#d3e5df`, outline and number `#2f7d70` (`DYNKIN_COLOR`), outline 1.6 px. All unmarked vertices, also short roots: fill `#fffdf8`.
- `longRoot`, the symmetrizer and whatever else only served the fill of short roots goes away from `drawDynkin`.
- The same fill for `.starting-vertex-label.is-selected`. Look through the other panels that use the marked vertices (vertex data, parabolic) and list them in the report.

## Tests
- Adapt the tests named above; add one check that all three values of Coordinates give the present pictures, and that the fill of an unmarked short root is that of a long root.
- Run: `node --check` on every changed `.js` file, `node js/dynkin_diagram_calculator_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_assets_test.js`.

## Report
Files changed, tests with results, lines added and removed, ids that disappeared, open issues, what the main session must look at in a browser.

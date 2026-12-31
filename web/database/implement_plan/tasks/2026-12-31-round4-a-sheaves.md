# Round 4, part A: Overview of varieties, sheaves and maps; form of a new sheaf (H1, H2, H3, H4)

The reasons and the user's words stand in `implement_plan/tasks/2026-12-30-feedback-round4.md`, sections H1 to H4. Read them, `AGENTS.md` and `implement_plan/input_editing_principles.md` first.

Rules: smallest solution for the normal case; reuse helpers that exist; delete code that becomes unused; no new visual style; keep the line endings of each file (many are CRLF).
You have no browser. Do NOT run `js/math_workspace/build/build.mjs` (the main session builds; other parts are being written at the same time). Change only the files named here.

Files: `js/math_workspace.js`, `js/math_workspace_objects.js`, `js/math_workspace_sheaf_model.js`, `js/math_workspace/build/editors/object_panels.mjs`, `js/math_workspace/build/editors/overview_arrows.mjs`,
`js/math_workspace/build/editors/class_panels.mjs`, `js/math_workspace/sources/js/sheaf_complex_calculator.js`, `css/math_workspace.css`, and the tests named below.
Not: `mosaic_*`, `root_system_panels.mjs`, `dynkin_*`, the tutorial files.

## 1. Cards in Assets take part when a map or a sheaf is created in the Overview (H1)
While the Overview waits for a domain, codomain or base (`pickForCreation`), the cards of the possible varieties in Assets get the same thin frame and can be clicked, exactly as for Source map and Base variety in a form. A click there counts like a click in the picture. Escape ends it. Use the same mechanism as the reference picking, not a second one.

## 2. Place of a new object (H2), `__workspaceArrangeSheafOverview`
Only the part for objects without a position. Use the measured width of the label where it is drawn already, and for a new one a measurement of the same markup (one hidden label is enough); `estimatedLabelBounds` is not used here any more.
Candidates are the places of the present grid step (dx, dy) round the base, inside the canvas, in this order: above the base; then by distance, on equal distance right before left before below. The first free one is taken. If none is free, the last rule of today stays. Without a base: right of the last variety as today. No object that has a position moves.

## 3. Form of a pullback, pushforward and internal Hom (H3)
- `Mode: Derived / Ordinary (assume exactness)` and `Proper map (…)` leave the form. In their place the shared folded `Display options` at the end of the form holds tick boxes:
  `Omit 𝐑` (pushforward, internal Hom) or `Omit 𝐋` (pullback), not ticked at the start; and for a pushforward `Use f_*`, ticked at the start (with the real name of the map, f₂ gives `Use f₂_*`; set the name with the usual maths markup).
- They write the same data fields as today; saved objects need no migration. Only the generated name changes; a name typed by the user stays. For a tensor product nothing is shown.
- Hover text of `Omit 𝐑`: `Write f_* instead of 𝐑f_*. The classes do not change.` and accordingly for 𝐋 and Hom.

## 4. Zoom of the Overview by hand (H4)
- Ctrl + wheel (also the pinch of a touchpad) and two fingers zoom at the pointer, between half and four times the fitted size. Dragging the empty ground moves the picture. The plain wheel scrolls the page as today. A click on the empty ground still clears the selection, a drag does not.
- Labels, arrows, hit tests and picking stay in step with the picture. Use the view transform that exists already; no second one.
- A small button `Fit` with the look of the buttons beside it stands with Clear, Show, Collect, only while a fit would change the picture. Nothing zooms by itself after a drop.
- The view is a matter of the panel, not of the assets: it is not saved in the assets and makes no undo step.
- The same for the Overview in the side area and for the overview of categories only if they share the code anyway.

## Tests
- Extend (the main session runs them): `js/math_workspace_overview_add_ui_test.js` (1 and 2: a pushforward to X₄ beside other sheaves lands next to its base; pick domain and codomain in Assets), `js/math_workspace_sheaf_options_ui_test.js` (3), `js/math_workspace_overview_drag_ui_test.js` (4: ctrl + wheel, drag of the ground, `Fit`, click on a label after zooming).
- Run: `node --check` on every changed `.js` file, `node js/math_workspace_sheaf_model_test.js`, `node js/math_workspace_assets_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_creation_test.js`, `node js/sheaf_calculator_regression_test.js`.

## Report
Files changed, tests with results, lines added and removed per section, open issues, what the main session must look at in a browser.
If time runs short: finish the sections in the order 3, 2, 1, 4 and say which one is missing; leave no half-written section.

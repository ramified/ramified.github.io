# Round 5, lesson part 2: stable curves, tropical Jacobian, AR quiver (I1, I3, I5 lesson, I9)

The reasons, the user's words and the measurements stand in `implement_plan/tasks/2026-12-31-feedback-round5.md`, sections I1, I3, I5, I9. Read them, `AGENTS.md` and `implement_plan/math_workspace_tutorial_principles.md` first. The user has approved them as written there.
The panels have been changed already: see `2026-12-31-round5-b-graph.md.report.md` (form of a graph, Graph Display) and `2026-12-31-round5-c-ar-panel.md.report.md` (Display options of the AR quiver) for the ids. The sheaf lessons have been changed too (`…-l1-sheaf-lessons.md.report.md`): leave them alone.

Rules: smallest solution; reuse helpers of the catalogue; delete code that becomes unused; keep the line endings of each file. You have no browser; do not run `build.mjs`. Commit nothing.
Texts name the result or the mathematics, one short line, never advice. A frame means "click here". Nothing moves when a step completes.
Files: `js/math_workspace_tutorial_catalog.js` (only `arQuiverLesson`, `stableCurveLessons`, the lesson `tropical-jacobian` and helpers used only there), `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_ar_quiver_ui_test.js`, `js/math_workspace_tutorial_stable_curves_ui_test.js`, `js/math_workspace_tutorial_tropical_jacobian_ui_test.js`, `js/math_workspace_tutorials_map_ui_test.js` where it uses these lessons. No product file.

## 1. Stable curves and marked points (I1, I3)
- Result pages of both lessons: Assets left, the last graph (G₃, or G₂ for "Marked points") right on the main canvas with all three pictures (Graph, Surface and Curve pressed), Boundary Divisors at the side as today, `G · Modify` closed. A phone has no split view: the graph alone, as today.
  Stable curves: `resultInstruction` becomes `Double-click G or G₂ to compare.` (by touch the word that the other lessons use). Marked points keeps its line.
- Dragging in the pictures (vertices, and moving the picture) and the buttons Graph, Surface, Curve work in every step of both lessons; today a drag is answered with `Not used in this step.` They never complete a step (except the button Surface in `two`).
- New optional tip (like the other tips: `tip: true`, unnumbered, Done stays active) after the last step of "Degenerations of stable curves":
  `Open Display options.` (only if it is folded) → `Press Compute layout.` → `Drag a vertex.` Done when the reader has dragged a vertex of G₄ after pressing Compute layout; the layout alone does not count, moving the empty picture does not count.
  Done text: `The surface and the curve follow. G₄ is still the same graph.` with the real name. Skip starts the layout, moves one vertex a little and stops the layout again.
  The tip is about the display of the newest graph. Everything the reader needs (Display options, the button, the pictures) is bright and usable.

## 2. Tropical Jacobian (I5)
`Tick Metric graph.` becomes `Set Type to Metric graph.` (list `Type` in the form). `dual:false, metric:true` in `result` as the data are now.

## 3. AR quiver (I9)
- `make`: with a mouse `Choose a type, such as E₆.`; Skip and the result page take E₆. On a phone D₄ as today. Any A, D or E up to rank 8 is accepted as today.
- `open`: AR quiver is now the first entry of Display options: `Open Display options.` → `Tick AR quiver.` The same two texts where later steps bring the reader back to it (`header`, `prepareWalkthrough`). Display options may be folded or open at any time without breaking a step.
- New optional tip after `tip` ("More room"), only with a mouse and when the picture stands on the main canvas: `Set Direction to Vertical.` → `Drag the line below the picture down.` (the bar `#workspace-canvas-resizer`; the engine lights it already whenever the canvas is bright). The frame is on the thing to use. Done when the direction is Vertical and the canvas has become higher; done text `The same quiver, from top to bottom.` Skip sets Vertical and does not need to resize.
  If the canvas cannot become higher (small window), Vertical alone completes it.
  Every later step works in both directions (they speak of rows or columns already).
- `together` ("Several vertices"): done with at least three marked vertices (or all, if the type has fewer than three). Text `Mark two more vertices.`, then `Mark one more vertex.`; frames as today round the unmarked ones. Done text as today, if it is still true with three vertices; otherwise `Each number is one starting function.` Skip and the result page mark three.
- The hint "Scroll down to see P(i)" stays correct with the new single scroll bar of the picture (the picture itself scrolls now).

## Tests
- Adapt the tests named above (the main session runs them): AR lesson with E₆ and E₈ with a mouse, D₄ on a phone, the new tip done and skipped, Display options folded in the middle of a step; stable curves: result pages (panels, all three views, Modify closed), drag a vertex in the middle of a step, the tip done and skipped; tropical Jacobian with the list.
- Run: `node --check` on every changed file, `node js/math_workspace_tutorial_input_test.js`.

## Report
Files changed, tests with results, lines added and removed, all new texts, open issues, what the main session must look at in a browser.
If time runs short: finish the sections in the given order and say which one is missing; leave no half-written section.

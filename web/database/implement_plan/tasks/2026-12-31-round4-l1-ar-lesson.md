# Round 4, lesson part 1: "Auslander–Reiten quiver" (H7, H9, H10, H11, H12, H13)

The reasons and the user's words stand in `implement_plan/tasks/2026-12-30-feedback-round4.md`, sections H7 and H9 to H13. Read them, `AGENTS.md` and `implement_plan/math_workspace_tutorial_principles.md` first.
The panel has been changed already (part D, `2026-12-31-round4-d-ar-panel.md` and its report): folded Display options with `Dynkin diagram`, `Direction`, `Coordinates` (All / One vertex / Several vertices); the old ids are gone.

Rules: smallest solution; reuse helpers of the catalog; delete code that becomes unused; keep the line endings of each file. You have no browser; do not run `build.mjs`.
Texts name the result or the mathematics, one short line, never advice. A frame means "click here"; never a frame on something not to be clicked. Nothing moves when a step completes.
Files: `js/math_workspace_tutorial_catalog.js` (only `arQuiverLesson` and, if needed, one shared helper), `js/math_workspace_tutorial_ar_quiver_ui_test.js`, `js/math_workspace_tutorial_input_test.js`.

## Steps
1. `make`: the small Lie type panel is lit as a whole (its panel node), all its controls can be used.
2. `open`: done text `Each vector is an indecomposable representation. Dashed arrows are the Auslander–Reiten translation τ.` (second sentence only if there are dashed arrows, as today). The frame goes round box and label, during and after the step.
3. `tip` (more room) as today.
4. New `read`: `Press Add panel and choose Marked Dynkin diagram.`; done as soon as the panel `dynkin-view` of Δ is open; done text `Each number stands where its vertex stands in Δ.` It stands here because the vectors show all their numbers now. Use the helper with which other lessons open a property panel, and the way over `Add panel` when Assets is closed. Skipped (`when`) if the panel is open already. From here to the end this panel stays bright and usable, and its diagram may be used for marking vertices as today.
5. `one`: open Display options if folded (`Open Display options.`), `Set Coordinates to One vertex.`, then `Click another vertex.` (frame round the vertices that are not chosen). Done after the choice of another vertex, so that the user sees two starting functions one after the other.
   Done text `Coordinate i is dim Hom(P(i), M), the starting function of P(i), the first vector in row i.` with the real number, and `column` instead of `row` for the vertical direction. The case "scroll down to see P(i)" stays.
6. `together`: `Set Coordinates to Several vertices.`, then the text names the missing vertices, read from the picture: `Click vertices 1 and 4.`, `Click vertices 1, 2 and 4.`, `Click vertex 4.` The frame lies on exactly these, from the first click to the last. A vertex taken out by mistake appears in the text again. Done text as today.
7. `reverse`: frame round the diagram in the header until it is done. After it the frame stays there; no frames on the vectors P(i). Done text as today.
- No step frames a vector any more, neither before nor after it is done. Delete `start` if nothing else uses it.
- `header(s)`: if `Dynkin diagram` is not ticked, `Tick Dynkin diagram.`, with the way into Display options.
- Touch: `Tap` instead of `Click` as elsewhere (`activate()`).

## Result
`showResult` also opens Marked Dynkin diagram in the side area, above Import / Export. `resultInstruction`: `Set Coordinates to One vertex and reverse an arrow again: one pattern, only moved.` The walkthrough starts at `one`.

## Tests
- `js/math_workspace_tutorial_ar_quiver_ui_test.js`: adapt (the main session runs it): every step by real clicks; in `together` click a marked vertex by mistake and then follow the text to the end; no frame on a vector at any time; the panel at the right in result and guide.
- Run: `node --check`, `node js/math_workspace_tutorial_input_test.js`.

## Report
Files changed, tests with results, lines added and removed, all texts of the lesson in order, open issues.

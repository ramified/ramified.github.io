# Terms only change the picture; new name for the Character object (APPROVED 2026-12-26, implement)

User, 2026-12-26: "点击checkbox和改变系数不改变\chi的值，只是改变展示效果。用户可以保存修改或者另存为另外一个character. (另外数学里面有很多不同的character，所以我觉得asset起这个名字不好)"
Picture: `implement_plan/ui_review_screens/2026-12-26-terms-display/sheet.png`.

## One rule
The formula line says what χ is. The Terms list says what the picture shows of it.

## Today
χ is the sum of the ticked terms. Unticking M(1, 2) turns V(1, 2) into a long sum of five M's in the formula line and switches V off.

## Proposal
1. Ticks and coefficients in Terms change the picture only. The formula line stays, V stays available, and everything that computes with χ (V | M, later ⊗, S², Λ²) uses all terms with their own coefficients.
2. When the list differs from χ, two buttons appear at its end: "Save" (χ becomes what the picture shows; Ctrl+Z takes it back) and "Save as new" (a new object with these terms, in the same 𝔤; its Modify opens; χ and the picture stay). Unticked terms are left out.
3. "Write in V | M", a new formula or a click on a weight starts the list afresh: all terms ticked, own coefficients. V | M therefore no longer needs "Tick a term first."
4. The ticks are kept with χ, as now, so every picture with χ shows the same terms, and saved files keep them. In a saved file, unticked terms now belong to χ again.
5. The Verma lesson keeps its steps. The formula line reads V(1, 2) throughout.

Name: "Formal character" instead of "Character" (list, New object, messages). Standard for ch V(λ) and ch M(λ) alike. "Weyl character" would not cover M(λ); "Representation" would not cover differences such as −M(λ). The workspace also has the "Character lattice" of a torus. The kind in saved files stays `character`, the symbol stays χ.

Order: this file with all four parts below in one round. `2026-12-26-tensor-products.md` is NOT approved: build nothing of it except part D.

# Implementation

Everything is in `web/database`. Read `AGENTS.md`, `implement_plan/input_editing_principles.md` and `implement_plan/math_workspace_tutorial_principles.md` first. The working tree holds a lot of finished, uncommitted work: change only what is named here, revert nothing, commit nothing. Never touch `archive`, `assets/`, the standalone calculators, or generated files by hand (`js/math_workspace_editors/*`, `js/math_workspace_native_editors_v8.js`, `js/math_workspace_native_manifest.js` come from `node js/build_math_workspace_native_editors.mjs`).

## A. Terms change the picture only
Data: a term is `{module, weight, coefficient, on, shown?}`. `coefficient` belongs to χ. `on` and `shown` belong to the picture: shown or hidden, and the coefficient the picture uses when it is not χ's own.
- `js/math_workspace_slicing.js`, `normalize('character')`: keep `shown` only when it is a safe integer different from `coefficient`. Duplicate terms merge as now, without `shown`.
- `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`: `characterMath` stops filtering by `on`: it computes with the terms it is given. `characterLayer` gives it the ticked terms with `shown ?? coefficient`. `drawTermMarks` uses `shown ?? coefficient`.
- `js/math_workspace_objects.js`:
  - `writeCharacter` always stores fresh rows: `on:true`, no `shown`.
  - `characterInput`: the formula text and `sum` come from all terms. "Write in M" uses all terms. The reason "Tick a term first." goes.
  - The coefficient input shows `shown ?? coefficient`; a valid entry sets `shown`. 0 is allowed (nothing drawn). The row stays.
  - Below the list (outside `.workspace-card-options`, so it does not scroll away) one `workspace-form-actions` row with the buttons "Save" and "Save as new", hidden while every term is ticked and has no `shown`. "Save": `writeCharacter` with the shown terms, so Ctrl+Z works. "Save as new": `api.create('character', …)` with the same lattice and the shown terms, then open its Modify in the side column. χ and the picture stay.
  - Ticks and coefficients still go through `commit`, as now.
- `js/math_workspace_tutorial_catalog.js`: `completeList` and `termCue` compare `shown ?? coefficient`. The two new buttons are not in `termControls`: a click on them gives the usual hint. No step or text of the Verma lesson changes.

## B. Name
"Formal character" wherever the object's kind is shown to the user: labels in `js/math_workspace_slicing.js`, New object, slots, messages ("… needs a weight lattice."), tutorial text ("… then choose Formal character."). Internal kind `character`, ids, file names, CSS classes and "Character lattice" stay. The search words in `js/math_workspace_creation.js` keep "character".

## C. Click on a weight while χ · Modify is gone
As in `2026-12-26-closed-modify.md`, proposal 1 to 3 (approved).
- The note reads "χ · Modify is closed." (the object's name) followed by a small button "Open it", in the corner of the picture. It exists only for this note. It calls the existing `options.onEditDiagramAsset(id)`. The corner has `pointer-events:none`; only the button takes clicks. Style: an existing text or ghost button style, no new visual style.
- The note belongs to one χ and one Lie type: it is drawn only while the Lie type is the one it was written for, and the "closed" note only while that Modify is closed. One general condition where the note is drawn, no listeners.
- `typeB` in the tutorial catalogue: once B2 is reached, `workArea` also has the picture and the fields of χ · Modify, and `unmasked` the Terms block when χ · Modify is open. The step stays done after "Open it" and after a click on a weight.

## D. Back to numbers (main lesson)
User: "没有教用户如何换成数字", and "How often does each occur?" was unclear, so the text names the dimension.
- `irreducible.walkthroughSteps` gets a second step after `anotherWeight`, made like the Dots step: "To read the dimensions, open Display options." → "Press Numbers." → "Each number is the dimension of that weight space. ✨". If the menu is open already, only "Press Numbers.".
- The first step then ends "Each (a, b) with a, b ≥ 0 has its own V(a, b). Press Next."
- `blurb` of `irreducible`: "See the weights of V(1, 2) in type A2 and the dimension of each weight space."

## Limits
Product code net: A at most 25 lines, C at most 14, D at most 8. Fewer is better: no abstraction for later, no special cases, no comments that repeat the code. If a limit does not hold, say why in the report instead of compressing lines.
Bump `?v=` of every changed script in `math_workspace.html` (and tutorial files also in `math_workspace_tutorials.html`) to `20261226-terms-1`.

## Tests to update and run
Update the tests that state the old rule: `js/math_workspace_slicing_test.js`, `js/math_workspace_objects_test.js`, `js/math_workspace_character_ui_test.js`, `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_verma_ui_test.js`. Add:
- untick M(1, 2) in V(1, 2) written in M: the formula reads V(1, 2), V is available, the picture has the partial sum; both buttons show; tick again: both hidden;
- coefficient 3 in the list: formula unchanged, picture tripled; "Save": formula "3 V(1, 2)" or the M sum; Ctrl+Z gives the old χ back;
- "Save as new": second object with the shown terms, χ unchanged, its Modify open;
- "Write in V | M", a typed formula and a click on a weight start afresh;
- save and reload keeps `on` and `shown`;
- note and "Open it" outside the tutorial, and in the last step of the Weyl chambers lesson; no old orbit note after a change of the Lie type;
- the Numbers step, with the menu closed and open.
Run: `node js/math_workspace_slicing_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_tutorial_input_test.js`, `node js/build_math_workspace_native_editors.mjs` and `--check`, and what your sandbox allows of `node js/math_workspace_character_ui_test.js` and `node js/math_workspace_tutorial_verma_ui_test.js --lesson=irreducible|weyl-chambers|verma --viewport=1280x720|390x740`. Edge does not start in your sandbox; I run the browser tests in Edge afterwards. Known failing before this work, leave alone: `math_workspace_creation_test.js` (line 18).

Report: `implement_plan/tasks/2026-12-26-terms-display.md.report.md` with what changed, net lines per part, what was run, what was not.

# Change after the start (user, 2026-12-26)
"Save" goes, "Save as new" stays: an expression is never overwritten by its sum, with or without ⊗, S, Λ. To be done after the first run of the coder.

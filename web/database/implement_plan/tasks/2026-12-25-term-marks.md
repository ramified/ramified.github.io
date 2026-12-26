# Marks for the terms of a Character, and a Terms list that always works in the tutorial

Status: DONE on 2026-12-25 (uncommitted), approved by the user ("先做列表和标记"). Works on top of the uncommitted `2026-12-25-character.md` and `2026-12-25-verma-tutorial.md`.

## Why
- A user cannot see which dot of the picture belongs to the term "M(5, -4)". Once it is subtracted, its dot even shows no number.
- In the Verma tutorial the whole Terms list is lit, but only the one or two checkboxes of the step accept a click. The user took this for a bug.

## Ground rules
- `AGENTS.md` ("UI minimalism", "Editable input requirements", "Math Workspace tutorials") and `implement_plan/math_workspace_tutorial_principles.md` are binding.
- Commit, stash, reset and clean nothing. Do not touch `archive`, the standalone calculators, `assets/audio`, or generated files by hand (`js/math_workspace_editors/*`, `js/math_workspace_native_editors_v8.js`,
  `js/math_workspace_native_manifest.js`; rebuild them with `node js/build_math_workspace_native_editors.mjs`).
- Smallest solution for the normal case, no code for rare details. Budget: about 35 net lines for the marks, about 20 for the tutorial (tests not counted). If you need more than 80 in all, stop and report.
- No new buttons, checkboxes or settings. The other tutorials and all other objects behave exactly as before.

## Part 1: marks in the picture (product)
Sketch: `implement_plan/ui_review_screens/2026-12-25-term-points/combined_desktop.png`.

1. Every **ticked** term with a coefficient other than 0 marks its highest weight in every picture that shows the character: a **hollow** ring around the dot, a little larger than the filled number circle (which stays
   visible inside it), and the coefficient **with its sign** at the upper right of the ring: `+1`, `−1`, `+2`. Blue for a positive coefficient, red for a negative one, in the two stroke colours of `drawWeightValues`.
   A thin light outline behind the text keeps it readable on top of dots and circles. No names. This applies to M and V terms and to all Lie types.
   A filled circle therefore always means a dimension, and a hollow ring with a signed number at its corner always means a term.
2. A weight that has no dot (outside Point bound, Range or the slice) gets no mark. `characterLayer(object).entries` has exactly the weights with a dot, and the loop after the projection drawing (search
   `Object.assign(entry,projectAmbient(entry.ambient,view))`) already gives them `x` and `y`. Draw the marks after the numbers, so that nothing covers them. The scale of sizes with the pixel ratio is as in
   `drawWeightValues`.
3. **Highlight.** Pointing at a row of the Terms list in Modify highlights its mark: a thicker ring with a pale halo of the same colour. A row that is not ticked gets the same ring in its sign colour, without the coefficient (first black; the user: "红蓝圈就够用了"), so one
   can see where it would start. The row itself gets a pale background from the existing colours.
   - Mouse: the highlight goes when the pointer leaves the row. Touch: it stays until another row is tapped (list and picture do not fit on one phone screen). `pointerenter` for every pointer and `pointerleave` for the
     mouse alone should be enough. Ticking a row by mouse or finger is then covered, too.
   - It is a state of the view only: it changes no asset, no undo history, no saved workspace, and does not recompute the character (`characterLayer` is cached). If the term has left the list, nothing is highlighted.
   - All open pictures of this character show it. A new small action of the scene editor's `io` in `js/math_workspace/build/editors/slicing_panels.mjs` is the natural way in.
4. Clicking, right-clicking, dragging and zooming on the picture work as before, also on a marked weight.

## Part 2: the tutorial (`verma` in `js/math_workspace_tutorial_catalog.js`)
1. **What is lit works.** In the steps that light the Terms list (`pickWeight(true)` and the four `tickStep`s, entry and done, Show me how as well) the whole list accepts input: "Terms", every checkbox, every name, every
   coefficient. The λ field and the two + buttons below stay dimmed and blocked. The hint "Use the highlighted checkbox." is then no longer needed.
2. **The cue leads back.** A step is done exactly when the list is what it needs (as now: the right terms ticked, the right coefficients). Otherwise the cue points at the first thing that is wrong, in this order:
   - a wrong coefficient: the ring is on its field, "Set M(2, 2) back to 1."
   - a term ticked that should not be: "Untick M(5, -4)."; at the entry of the step "Untick Terms, then tick M(2, 2)." several are ticked, and its instruction and its ring on Terms stay as they are;
   - a term missing: as now (the instruction, or "Now tick M(5, -4).").
   Pressing the inactive Next says the same with "first", as now. The same helper serves the V(λ) step once its six terms are there. A done step that the user changes is not done until it is right again; nothing is ever reset
   for the user.
3. **The dot is ringed with its checkbox.** From the start of a step the dot of the term to tick has the same tutorial ring as the checkbox (`outline` of the cue), as in "Click the ringed weight, (2, 2)."; no ring if the
   dot is not in the picture. `weightBox(state, k)` is for the weights (k, k) only: let it take any weight. In A2 the weight (a, b) has the ambient coordinates ((a + b)/√2, (b − a)/√6). When the step gets done, no ring
   and no hole moves or vanishes (the UI test asserts this).
   The ring in the picture must not bring in any new scrolling: a checkbox on the screen is enough for the step.
4. Copy: the done text of the first weight step becomes "Verma module M(2, 2). Circled numbers are dimensions. Press Next.", because "+1" now stands next to it. All other copy stays. One line at 1280×720; the texts of the four tick
   steps stay under 308 px (the bar can be 340 px wide in Show me how).
5. `implement_plan/math_workspace_tutorial_principles.md`, "The spotlight and the clickable set are separate": add that a control that is lit must work, since a lit control that ignores a click looks broken; pictures and
   results may be lit without accepting clicks. Two or three lines.

## Tests
- `js/math_workspace_character_ui_test.js`: marks of ticked terms at the right places with the right colour, none for unticked terms and for weights without a dot; highlight by pointing at a ticked and at an unticked row, gone after
  leaving; by touch it stays until another row is tapped; hovering changes neither the asset nor the undo history; a click on a marked weight still edits the character.
- `js/math_workspace_tutorial_input_test.js` and `js/math_workspace_tutorial_verma_ui_test.js`: in each of the steps, with real clicks, a checkbox that the copy does not name works, a coefficient can be changed, and following the cue
  leads back to a finished step; the rings on the dot and the checkbox; nothing moves on completion; phone sizes.
- Run (independent ones at the same time, at most four browsers at once): `node js/build_math_workspace_native_editors.mjs --check`; `node js/math_workspace_character_ui_test.js`;
  `node js/math_workspace_tutorial_input_test.js`; `node js/math_workspace_tutorial_verma_ui_test.js 1440x1000` and the sizes 1280x720, 1140x480, 768x1024, 390x740, 360x640;
  `node js/math_workspace_tutorial_monkey_ui_test.js --tutorial verma --seed 501` and 502; `node js/math_workspace_objects_test.js`; `node js/math_workspace_slicing_test.js`; `node js/math_workspace_input_panels_ui_test.js`;
  `node js/math_workspace_tropical_ui_test.js`; `node js/math_workspace_slice_drag_ui_test.js`; `git diff --check`.
- Bump the `?v=` of every hand-written script you change in `math_workspace.html` (and of the catalog in `math_workspace_tutorials.html`) to `20261225-marks-1`.

## Report
`implement_plan/tasks/2026-12-25-term-marks.md.report.md`: what was built, net lines per file, test output of failures, every deviation and why, what you were unsure about.

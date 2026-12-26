# Fixes after the review of the character lessons

APPROVED by the user, 2026-12-26 ("一起修了吧"). Reasons and pictures: `2026-12-26-review-issues.md` (numbers #1 to #8 below refer to it).
Read first: `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md`. The working tree holds uncommitted, accepted work: keep it. No commit, no push.

## 0. Already done by me in the working tree (tried in a copy, do not redo; report a defect if you find one)
- #5 `math_workspace_slicing.js` (`editPowers`, `V(1,0)^2` and `V(1,0)²`, no `^⊗2` any more, a second exponent is an error) and `math_workspace_objects.js`
  (`formulaChange`, `formula.onfocus`, blur writes superscripts). While the field has focus powers are written `^2`; after leaving they are superscripts.
  The first click in the field selects the `V( )` under the pointer, elsewhere the whole formula. With a selection the operation buttons act on the selection; `+ − ⊗` go behind it.
- #8 `open(…, {created:true})`: creating an object does not replace an unpinned Modify that is already open (both "+" beside a row and "New object").
  Without an open Modify it opens as before.
- #6 S_λ without any diagram creates an empty λ, not (2, 1).
- #3 `math_workspace_tutorials.js`: a refused start shows the hint and one button "Reset" = `launch(definition.id, 'result')`.

## 1. Catalogue, small fixes (`js/math_workspace_tutorial_catalog.js`)
- #1 `anotherWeight` remembers that another weight has been chosen (`enter(state, restoredDone)`, like the sliders). Clicking back to the first weight keeps Next, and no dashed circle comes back.
- #2 Main lesson, last step only (`vermaSlider(pressDots, …)`): after "Press Dots." comes "Lattice points look like weights. Drag Size left." with the cue on the lattice's Point size slider
  (`verma.control('[aria-label="Point size"]')`). Done when Dots is on and Size has once been ≤ 2 (remembered, also when it is made larger again). `perform` sets 2. The final text stays. `dots()` stays.
- #3 `character.prepareWalkthrough(state, picture = verma.visible(state))` refuses only when the picture or χ · Modify is not shown or 𝔤 is not A2, with "This lesson needs the original example."
  The condition on χ (`ready`) and the overrides that only passed it go: every walkthrough starts from any χ and its first step says what is wrong with it (dashed circle; "Leave only one V( ) …"). Check this for all lessons.
- #4 Wording, everywhere: "Click the highlighted box to edit χ." / "Write V(1, 0) in the highlighted box." / "Finish typing, or write V(1, 0)." / "Leave only one V( ) in the highlighted box." No "formula" and no "χ =" in tutorial copy.

## 2. Engine: an optional Why step (`js/math_workspace_tutorials.js`, about +8 lines)
A step with `why: true` stands directly after the step it explains. It is skipped by default.
- On the step before it there is a small ghost button "Why?" between Back and Next. It is laid out from the start of that step but `visibility: hidden` until the step is done, so nothing moves.
- "Why?" opens the Why step. Next (or Done) on the step before it goes past the Why step; if nothing follows, it finishes, so its label is Done.
- In the Why step the counter says "Why?" instead of "Tip"; Next is available at once (like `tip`). Back returns to the completed step before it. Back from the step after it also goes to the step before it, not into the Why step.
- It is not counted. `when` works as for every step.
- Dev shortcut "skip" behaves like Next: past the Why step.

## 3. Tensor products: teach the clicks (`tensorProducts`)
No Numbers any more: the lesson leaves Dots/Numbers as they are. All five steps and the Why step:

| step | instruction(s) | done text |
|---|---|---|
| 1 | "Click the dashed circle, (0, 0)." | "V(0, 0) has dimension 1. Press Next." |
| 2 | "Click the highlighted box to edit χ." → "Press ⊗." → "Click the dashed circle, (0, 0), again." | "V(0, 0) ⊗ V(0, 0): still dimension 1. Press Next." |
| 3 | "Click the right V(0, 0) in the highlighted box." → "Now click the dashed circle, (1, 0)." | "Only the right side has changed. Press Next." |
| 4 | "Click the left V(0, 0) in the highlighted box." → "Now click the dashed circle, (1, 0)." | "V(2, 0) + V(0, 1), so 9 = 6 + 3. Press Next." |
| Why (after 4) | "Rest the mouse on (-1, 0)." (coarse: "Hold (-1, 0).") | "Two paths: S² keeps b ⊗ c + c ⊗ b, Λ² keeps b ⊗ c − c ⊗ b." |
| 5 | "Click the right V(1, 0) in the highlighted box." → "Press Sⁿ." | "Only the right side became S². Λⁿ and ⊗ⁿ work the same way. ✨" |

- Which side is active: the field has focus and its selection lies in that factor of the parsed product (`start`/`end` of the node). Name the weight that really stands there.
- A user who clicks the picture first changes the left side; the lesson simply goes on from the actual formula and never undoes anything. If χ is not a product of two single V's: "Write V(0, 0) ⊗ V(0, 0) in the highlighted box."
  (step 5: "Write V(1, 0) ⊗ V(1, 0) …"). Step 5 is done when a side is S² of V(1, 0).
- Once a step's goal has been reached it stays done (rule of #1), except that the next step needs a product.
- Result: the state after step 2 (`showResult` = `steps[1].perform`). Title "V(0, 0) ⊗ V(0, 0). Change either side. ✨", line "Click a V(0, 0) in χ · Modify, then a weight in the picture." "Show me how" = steps 3 to 5 with the Why step.

## 4. Plethysm: click the boxes of λ (`plethysm`)
V(2, 0) throughout. No Numbers. Diagram λ = χ's diagram if it has one, else the first partition in the workspace (the rule of the S_λ button).
1. Create (`when` there is no such diagram yet): reuse `createObjectCue('young', 'Young', …)` with `createDetour` as in Young LR; the picture may be the visible tab, so the cue is "+" next to the tabs. Done: "λ is empty. Press Next."
2. "Click the dashed circle, (2, 0)." → "Click the highlighted box to edit χ." → "Press S_λ." Done: "An empty λ gives one dot. Press Next." (λ not empty: "Now χ follows λ. Press Next.")
   Another diagram dragged onto Diagram or chosen there is fine: it is then "λ" (use its name).
3. λ beside χ. Open λ exactly as in Young LR (Assets tab → double-click / right-click → Open / double-tap). Then, where `panelsFit('geometry-view','young-view')`: "Drag the χ tab onto the left pane." with `dropPane`, like `splitTip`.
   Done when both displays are visible, in any arrangement and by any way (Split view, …); where they do not fit, when λ's display is visible. Done: "λ and χ, side by side. Press Next." / phone: "λ is open. Terms below show χ. Press Next."
4. Click boxes; the text follows the rows of λ. ∅: "Click the first box of λ." (1): "(1): V(2, 0) itself. Now the box to its right." or, when (2) was seen, "Now the box below the first."
   (2): "(2): the symmetric square. Click that box again, then the one below the first." (1, 1) before (2): "(1, 1): the exterior square. Click that box again, then the one right of the first." Anything else: "Click the first box to start again."
   (this empties λ.) Done when (2) and (1, 1) were both seen (remembered). Done text on (1, 1): "(1, 1): the exterior square. Press Next."; on (2): "(2): the symmetric square. Press Next."; else "Press Next."
5. On (1, 1): "Now the box right of the first."; else "Make (2, 1): two boxes, then one below." Done (remembered): "(2, 1): three pieces, 35 + 27 + 8. This is plethysm. ✨"; with other rows afterwards "Click any boxes, or press Done."
Why (after 5, `when` both displays fit): "Rest the mouse on (2, 2)." → "Rows in order, columns strictly in order: two fillings."
- In steps 3 to 5 the canvas of λ is the work area; the picture of χ and Terms are lit (`unmasked`), and the bar covers neither λ's canvas nor the picture (`protect`).
- If λ or χ is no longer as step 2 left it, or λ's display was closed, steps 3 to 5 show the cue of the earlier step (one shared chain `needed`, no special cases), so "Show me how" also needs no conditions of its own.
- Result: λ = (1), χ = S_λ(V(2, 0)), χ on the left and λ on the right (`state.api.showSplit`), χ · Modify in the side column; where they do not fit, λ in the main area with Terms below. Nothing asked (no fillings shown).
  Title "λ = (1): χ is V(2, 0) itself. ✨", line "Click boxes of λ and watch χ change." The card must not cover λ's canvas or the picture. "Show me how" = steps 4, 5 and Why.
  `prepareWalkthrough`: on a phone the picture is not visible; accept λ's display instead.
- Drop everything that only served the old steps of both lessons (S³, Λ³, ⊗³, Untick V(2, 0), the Numbers part, `diagramDrop` if unused …). The new block should not be longer than the old one by more than 40 lines.

## 5. Product: the explanation of a weight disappears when χ changes
`js/math_workspace/build/editors/slicing_panels.mjs:333`: `asked` is kept when the expression or its diagram changes, so the corner shows "0 … a < b < c" for a weight that belonged to the old χ.
Clear it whenever the character's value changes (one condition), not on a mere redraw, a new display option or another selected tab. `objectIO('asked', …)` right after an update must survive. Rebuild with
`node js/build_math_workspace_native_editors.mjs`; generated files only through it.

## 6. Principles file
`implement_plan/math_workspace_tutorial_principles.md`, two short rules: (a) the main line teaches what to click; reasons go into an optional Why step; (b) "Show me the result" is a state of the guide from which the user can play (not necessarily its end),
and "Show me how" goes on from there.

## Tests (you cannot start Edge: write them, run the node ones, I run the browser ones)
- `math_workspace_character_test.js`, `math_workspace_character_ui_test.js`: `^⊗2` → `^2`/`²`; new checks for #5: `V(1,0)^2^3` and `V(1,0)^⊗2` are errors; focus → `^`, blur and Enter → superscripts;
  first click on a V( ) selects it, elsewhere all; double-click selects a two-digit exponent; with the whole sum selected Sⁿ, ⊗ⁿ, + ; picking a weight changes the selected side only.
- #8 in the test that already covers creation or Modify (`math_workspace_modify_split_ui_test.js` or `character_ui`): "+" beside Lie type and New object keep χ · Modify; without an open Modify the new one opens; pinned as before.
- #6: S_λ creates an empty diagram; section 5: `asked` is cleared by clicking a box of λ and by another weight, kept by a display option.
- `math_workspace_tutorial_input_test.js`, `math_workspace_tutorial_verma_ui_test.js` (`--lesson=…`), `math_workspace_tutorial_monkey_ui_test.js`: the changed lessons; #1 click away and back; #2; #3 a start from V(0, 4) and from a sum, and Reset
  after closing Modify; Why button hidden/shown, its Back and Next, and that nothing moves when it appears. Replace old checks, do not keep both.
- Cache query `?v=20261226-review-1` for every changed file, in `math_workspace.html` and `math_workspace_tutorials.html`.
- Run: `node js/math_workspace_character_test.js`, `node js/math_workspace_tutorial_input_test.js`, `node js/math_workspace_slicing_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_creation_test.js`,
  `node js/build_math_workspace_native_editors.mjs --check`, `git diff --check`.

## Limits
- Net growth of hand-written product code in this round (sections 1 to 5) at most 70 lines, without squeezing code into longer lines. No code for rare details. One general rule instead of special cases.
- Never touch `archive`, `assets/`, the standalone calculators. Tutorials are English only.
- Copy exactly as above unless it is mathematically wrong or does not fit; report every change. If something cannot work as written, stop and say so; do not design something else.

## 返工

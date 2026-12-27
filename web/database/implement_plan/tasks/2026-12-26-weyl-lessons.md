# Weyl chambers lesson, its postscript KL polynomials, and the tests of round 2

Round 2 = issues 9–16 of `implement_plan/tasks/2026-12-26-review-issues.md` (approved by the user: "这么多问题可以一并处理了").
Read `AGENTS.md` (Math Workspace tutorials, UI minimalism) and `implement_plan/math_workspace_tutorial_principles.md` first.

## 0. Already done in the working tree (do not redo; report a defect if you find one)
- Issues 9–14: catalogue, engine and `slicing_panels.mjs` / `higher_dimensional_slice_explorer.js` (sentences, Tensor products, Plethysm, Count).
- Issue 15, product part: the Chambers row in Display options has `through 0 / −ρ`, a `<select>` "<row name>: Labels"
  (`word`, `permutation`, `length`, `kl`, `kl-v1`) and the segments `[data-choice="weylLabelDensity"][value="active|all"]` "On click / All".
  The segments are hidden while the kind is `kl` or `kl-v1`. "On click" follows the clicked chamber, not the pointer.
- New → Weyl chambers defaults to A2. No basis arrows in a picture that holds only Weyl chambers.
  The helper row "Chambers" is left out when the user has a `weyl` asset of the same 𝔤 (its own row, named "W", is there).
- `editor.objectIO('geometry')` also returns `chambers` (`{objectId, word, length, polygon: [[x, y], …], …}` in canvas pixels, of the last draw)
  and `chamber` (the clicked one, `{objectId, chamberKey, word, length}` or null). A click on empty space or a change of 𝔤 clears it.
- Issue 16: one wrong word in the KL recursion, fixed in the workspace source and in the standalone `js/higher_dimensional_slice_explorer.js`.

## 1. Catalogue (`js/math_workspace_tutorial_catalog.js`)

### 1a. Rename the old postscript
`weyl-chambers` ("Weyl chambers", under Irreducible representations) becomes id `mirrors`, title "Mirror symmetry" (later "Weyl group symmetry", see issue 23). Its steps stay.

### 1b. New card "Weyl chambers", id `weyl-chambers`, last in the list, with the postscript "KL polynomials", id `kl-polynomials`
No χ and no lattice in this lesson. `sceneLesson('weyl', 'weyl', 'W', 'Weyl chambers')` gives the skeleton. "Weyl chambers" is a plural:
no "a Weyl chambers" anywhere ("Create Weyl chambers first.").
Blurb: "Each Weyl chamber of type A2 is an element of the Weyl group. Read the labels as words and as permutations."

| step | instruction | done | done text |
|---|---|---|---|
| 1 | the usual New … cue, "choose Weyl chambers" | the asset exists | W holds the Weyl chambers of type A2. Press Next. |
| 2 | the usual open cue | the picture is visible | Three mirrors cut the plane into six chambers. Press Next. |
| 3 | Click a chamber. (touch: Tap) | a chamber is clicked | This chamber is s₁s₂, an element of the Weyl group. Press Next. (the clicked word; for e: "This chamber is e, the identity of the Weyl group. Press Next.") |
| 4 | Open Display options. → Press All. | All is on | We chose which chamber is e. s₁ and s₂ are the mirrors next to it. Press Next. |
| 5 | Set Labels to permutation. | All is on and the kind is `permutation` | (2 3 1) sends 1 to 2, 2 to 3, 3 to 1. So (1 2 3) is e. ✨ |

Step 3 needs On click: with All on (the result card), the cue is first "Open Display options." → "Press On click.".
Steps 4 and 5 (and the postscript) are "the first control that is not yet right": as `needed()` in `vermaSlider`. If Labels is not `word` in
steps 3 and 4 the cue is "Set Labels to word.".

| step of the postscript | instruction | done | done text |
|---|---|---|---|
| 1 | (Open Display options. →) Set Labels to length. | All, `length` | Length counts the walls between a chamber and e. Press Next. |
| 2 | Set Labels to KL. → Click a chamber. | `kl` and a chamber is clicked in this step | The chamber you clicked is x. Each chamber w shows its coefficient in the KL basis element of x. Press Next. |
| 3 | Click another chamber. | another chamber than at the start of the step | In A2 the power is length of x minus length of w. 0 means w is not below x. Press Next. |
| 4 | Press Edit next to Lie type. → Set Rank to 3. (Choose type A.) → Click the dashed circle. | A3, `kl`, x = s₁s₂s₃s₂s₁ | Two terms: v⁵ + v³. That never happens in A2. Press Next. |
| 5 | Each chamber of A3 is a cone in space. Drag Move slice to see more chambers. | the slice moved by 0.5 | A3 has 24 chambers. Each slice shows only some of them. ✨ |

- Step 4: the dashed circle sits at the centre of the polygon of the chamber with word 1,2,3,2,1. A click elsewhere is allowed; the circle stays
  until the right one is clicked. It is lit and usable: the picture, Move slice, Display options, the editor of 𝔤, W · Modify.
  Reuse or generalise `typeB` / `lieEditor` / `weightRing` rather than copying them.
- Clicks are not in the snapshots, so the click steps go back to their start (`backTo: 'start'`), the option steps to `done`.
- Everything lit is usable. In steps 3–5 and in the postscript the picture and all of Display options are the work area (as in `anotherWeight` / `verma.options`).
  If W is cleared from the picture, the cue is Collect / tick W, as in the other scene lessons.
- `splitTutorialMath`: typeset words such as s₁s₂s₁ and powers such as v⁵ + v³. Check that nothing else in the catalogue changes.

Result cards:
- Main: W open, W · Modify at the side, Labels word, All. Title "Six chambers, six elements of the Weyl group. ✨", instruction "Open Display options to change the labels."
  Show me how = steps 3–5. Finished title: "Now you can name every chamber. ✨".
- Postscript: A2, KL, x = s₁s₂s₁ clicked. Title "x = s₁s₂s₁: every chamber shows a power of v. ✨", instruction "Click another chamber to change x."
  Show me how = steps 3–4. The click is dispatched on the canvas like a user's click (the canvas listens to `click`); there is no second way to choose x.
- `prepareWalkthrough`: picture visible, W · Modify shown, type A2; else "This lesson needs the original example." as in `character`.

## 2. Product: On click and KL after a change of 𝔤
Check by reading: after A2 → A3 with KL on, no stale x is used (`weylKlTargetChamber` holds a word and could survive). The hint "Click a chamber to see its KL polynomials."
must be back. If it survives, clear it where the dimension or type changes.

## 3. Tests (you cannot start Edge: write all, run the node ones; I run the browser ones and report back)
- `js/math_workspace_tutorial_input_test.js`: `optionalWhy()` and what follows it fail since issue 13 (branch button "Count a dimension", Next is gated inside the branch,
  `ready = step.tip && !step.why || done`). Adapt to the new behaviour, do not weaken: keep the checks of stillness, counter, Back, Done, Skip. Then the character part:
  new list of lessons, `mirrors`, the two new lessons (steps, done, cues, On click first when All is on, wrong Labels kind, cleared W).
- `js/math_workspace_tutorial_verma_ui_test.js`: `mirrors` / "Mirror symmetry"; the changed sentences and steps of issues 9–14 (Tensor products has 4 steps and a branch of 2,
  Plethysm 5 and a branch of 4; Count in Display options instead of hover; "Not used in this step."). The scripts that walked these branches are
  `count.js`, `countback.js`, `countfree.js`, `free.js` in the scratch folder of that session (not kept).
- New `js/math_workspace_tutorial_weyl_ui_test.js`, modelled on `math_workspace_tutorial_cube_ui_test.js`: both lessons, guide and result → Show me how → postscript, at 1280x720 and 390x740 (touch),
  Back and Next through each step, the label texts in the picture (words, permutations, length; KL of A2 x = s₁s₂: e v², s₁ v, s₂ v, x 1, else 0; A3 x above: e v⁵ + v³, s₁ v⁴ + v²),
  On click keeps the clicked chamber when the mouse moves on. Screenshots to `implement_plan/ui_review_screens/2026-12-26-review-2/`. Under 60 s per viewport.
- `js/math_workspace_tutorial_monkey_ui_test.js`: the two new lessons and `mirrors`.
- A node test of the KL polynomials in the file that already loads the slice engine (`math_workspace_character_test.js`): with word 2,1,3,2 as x in A3, w = s₂ gives v³ + v, and
  x = 1,2,3,2,1 gives v⁵ + v³ at e. Same check for the standalone file if it loads without extra work.
- Tests that assert A4 for a new `weyl` asset, the basis arrows, or the "Chambers" helper row beside W: adapt (`defaults`, `creation`, `slicing`, `asset_views` …).

## 4. Principles file
Add to `implement_plan/math_workspace_tutorial_principles.md`, one line each: every instruction has a verb; a place that is lit is usable or answers "Not used in this step.";
an explanation that experts do not need goes into a branch whose button says what it explains.

## Limits
- Catalogue: about +110 lines for both lessons. Fewer is better: generalise what exists, no special case for A2/A3 beyond the target of step 4.
- Do not touch `archive`, `assets/`, other calculators. No commit. Rebuild with `node js/build_math_workspace_native_editors.mjs` if engine sources change; never edit generated files.
- Keep line endings. Cache query stays `20261226-review-2`.
- Report to `implement_plan/tasks/2026-12-26-weyl-lessons.md.report.md`: what changed, line counts, node tests run, what you could not check.

## 返工

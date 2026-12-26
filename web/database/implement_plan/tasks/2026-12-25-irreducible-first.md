# Irreducible first: V(λ) as the default, labelled ω₁, ω₂, and the tutorial with V(1, 2)

Status: DONE and accepted on 2026-12-25 (uncommitted), approved by the user (plan in `2026-12-25-verma-tutorial.md`, "Pending requirements, second round", plus the changes of the same day below). Uncommitted work of earlier rounds is in the tree: keep it, never reset or stash.
Pictures: `implement_plan/ui_review_screens/2026-12-25-irreducible-first/lambda_1_2.png` (real pictures of every stage with (1, 2)), `overview.png` (A and B are the sketch for ω₁, ω₂; C and D are for a LATER tutorial, do not build them).

## A. Product (`math_workspace`)
1. **V(λ) first and default.** "Click a weight": V(λ), M(λ) with V(λ) chosen (`slicing_panels.mjs`: the choices list and the fallback `||'M'` in `editWeight`). Modify: "+ V(λ)" before "+ M(λ)" (`math_workspace_objects.js`, `characterInput`).
2. **A click with V(λ) on any dot gives an irreducible.** Replace the clicked weight by the dominant weight of its Weyl orbit (ordinary action; reuse `dominantDynkinRepresentative`). Applies to Replace, +, − and right-click. M(λ) is unchanged.
   Only clicks: "+ V(λ)" in Modify with a typed weight that is not dominant keeps the note "V(λ) needs a dominant weight.", because the user typed that λ.
3. **Labelled basis.** A character, and a lattice whose construction is a root or weight lattice, draw their basis as arrows from 0 with names: ω₁, ω₂, … for characters and weight lattices, α₁, … for root lattices. User: "weight lattice中的basis需要自动标出来，大家才能知道 λ 是啥".
   - Drawn when Projection or 2D slice is on, projected into the picture in every rank, with the same helpers other objects use (`drawArrowHead`, `addCanvasMathLabel`, the existing omega/alpha names). No special case for a rank.
   - Below the numbers and the marks. The arrow ends just before the dot, or before the circle if the dot carries a number. The name sits beyond the tip, away from the other names (for example along ω_i minus the mean of all ω, upwards when that is zero), clear of a circle at the tip.
   - Colour: the orange of the Frame's arrows today. The Frame's own e₁, e₂ arrows would be mistaken for the basis: in a new picture that holds only such objects the Frame's "Basis vectors" starts unticked. The user can tick it.
   - The arrows and names follow the existing "Object labels" checkbox, which is on from the start for these two kinds in a new picture. A stored picture keeps its stored value.
4. **"Object labels" only when useful.** Hide the checkbox while no visible object can draw labels (`objectLabelsEnabled`; after 3 that leaves lattices without a root or weight construction). User: "是不是应该在有用的时候才出现？"
5. **Frame placeholder.** In a slice picture "Choose Frame…" cannot be chosen once a frame is set (disable that option). Today it removes the picture together with the menu.

## B. Tutorial `verma` (10 steps instead of 11; phone keeps its extra steps)
Example (1, 2) everywhere instead of (2, 2). Terms in this order: +M(1, 2), −M(−3, 4), −M(4, −4), +M(−6, 1), +M(2, −6), −M(−4, −3). dim V(1, 2) = 15. Title, blurb, result card and texts follow.
1. create χ, 2. open it ("Each dot is a weight (a, b) = aω₁ + bω₂." now refers to visible arrows), 3. Single view: as now.
4. "Click the ringed weight, (1, 2)." → "A hexagon: V(1, 2), irreducible. Circled numbers are dimensions. Press Next." V(λ) is already the default, nothing to choose. Any other dot gives another irreducible: "That was V(a, b). Click the ringed weight."
   A corner of the same hexagon also gives V(1, 2) and completes the step.
5. "How is it built? Untick Terms, then tick M(1, 2)." → "A Verma module, M(1, 2). Is that all of it? Press Next."
6. Point bound: "Open Display options. Drag Point bound right." → "More weights, but they stop at the frame. Press Next."
7. Range → "Point bound: how far we compute. Range: how much we show. Press Next." Then the Zoom step on a phone.
8, 9, 10. The three steps of inclusion and exclusion with the present sentences.
- **Steps 6, 7 and the phone's Zoom step: everything in Display options works**, by mouse and touch (user: "允许用户同时调display options里的所有东西 … 对这三个滑块有什么作用有更好的理解"). `vermaSlider`'s `restrict` handler goes away. The whole menu is lit.
  - A step is done by its own slider. If Range is already at the right end when step 7 opens, it opens as done.
  - After Clear the cue is "Click Collect to bring χ back." and nothing completes until χ is back; ticking χ under Objects counts too.
  - If the learner zoomed in so far that one of the six starts is outside the picture, step 7 (desktop) is not done yet; the cue moves to the Zoom slider in the same menu: "Now drag Zoom left." No extra step.
  - Unticking Projection and 2D slice is not possible here, they are outside the menu.
- `pickWeight` had two forms (M first, V later). One remains; the step that chose V(λ) again and its texts go away. The fallback after a coefficient 0 ("rebuild the six terms with V(λ)") stays and needs no V/M button any more.
- "Show me how" and "Show me the result" follow. In "Show me how" the bar can be 340 px wide: sentences stay under about 300 px.
- `hiddenWeight`, thresholds and the phone's Zoom step use the real distances of the new weights (largest: (−4, −3), 4.97).

## Constraints
- Smallest solution; net product code at most +40 lines, the tutorial part should shrink. No code for rare details beyond the list above. Report net lines for explorer, panels, objects, catalog.
- Edit `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js` and `js/math_workspace/build/editors/*.mjs`, then `node js/build_math_workspace_native_editors.mjs`. Never edit generated files, `archive`, or the standalone `js/higher_dimensional_slice_explorer.js`.
- Read `implement_plan/math_workspace_tutorial_principles.md`. English texts only. Bump `?v=` of changed files to `20261225-irreducible-1` in `math_workspace.html` and `math_workspace_tutorials.html`.
- No commit, no push. Do not touch `assets/`.

## Acceptance
Extend the existing tests (no new files): `math_workspace_character_ui_test` (default V, clicked non-dominant weight, typed one keeps the note, arrows and names present for character, weight and root lattice, Object labels hidden for a plain lattice, placeholder disabled, Frame arrows start off),
`math_workspace_tutorial_input_test`, `math_workspace_tutorial_verma_ui_test` (every control of the menu used during steps 6 and 7, Clear then Collect, zoom in then the Zoom cue, Range moved early makes step 7 open as done; screenshots to `implement_plan/ui_review_screens/2026-12-25-irreducible-first/after`).
Run, independent ones in parallel but at most four browsers at once:
`node js/build_math_workspace_native_editors.mjs --check`; `node js/math_workspace_character_ui_test.js`; `node js/math_workspace_tutorial_input_test.js`; `node js/math_workspace_tutorial_verma_ui_test.js 1440x1000` and `1280x720`, `1140x480`, `768x1024`, `390x740`, `360x640`;
`node js/math_workspace_tutorial_monkey_ui_test.js --tutorial verma --seed 601` and `602`; `node js/math_workspace_slicing_test.js`; `node js/math_workspace_objects_test.js`; `node js/math_workspace_slice_drag_ui_test.js`; `node js/math_workspace_tropical_ui_test.js`; `node js/math_workspace_input_panels_ui_test.js`;
`node js/math_workspace_tutorial_cube_ui_test.js`; `node js/math_workspace_tutorial_tropical_ui_test.js` (about 3 minutes each); `git diff --check`. Skip `young_lr_ui_test` (it fails in your sandbox because of fonts; it is run outside).

## Later, NOT now (user: "或许之后")
- A weight lattice Λ as an asset of its own that a character refers to: undecided.
- Weyl chambers and the dotted action: the weights of V(λ) are symmetric under reflections in walls through 0, the six starts w(λ+ρ) − ρ under reflections in walls through −ρ (sketches C and D). A Weyl object can already be collected into the picture of χ; it only has walls through 0.

## Pre-flight notes for the approved round

- Outside the guide, a click on (−1, 3) produces V(1, 2). The same corner works with +, − and right-click. M keeps (−1, 3). Modify rejects a typed non-dominant highest weight. A drag leaves the terms alone.
- Display options changes the three sliders and four checkboxes independently. Clear keeps the Frame, removes χ and exposes the Object picker. Collect, the χ checkbox and choosing χ in the picker all restore it. Choosing F in that picker selects the frame. The Frame placeholder is disabled once F is selected.
- At 360 × 640 all six starts can fit at 1×. The Zoom step then opens complete. The touch test also zooms in before entering that step to exercise the slider.
- A screenshot-only first-time playtest completed all ten desktop steps, including early Next, an alternative corner, a wrong term, Clear and early Range. The review found no product decisions to escalate. The long completion lines fit with Source Sans 3. With fallback fonts, “Press Next.” can wrap without moving the bar.

### Removal pass

- The guide retains ×, Back and Next or Done. Its instructions cover creating χ, opening it, choosing Single view, selecting the ringed weight, isolating the first term, increasing Point bound and Range, then subtracting two terms, adding two and subtracting one. The phone cue explains zooming out. The result card keeps ×, Show me how and a prompt to untick a term.
- The picture retains Projection, 2D slice, V(λ), M(λ), Replace, +, −, Display options and Reset view. The menu retains the sliders, axes, Frame, Basis vectors, Frame labels, Object labels, Clear, Collect and the available object choices. Modify retains Terms, the six coefficients and checkboxes, λ and both add buttons.
- Removed the second weight selection, the V/M choice cues and the restriction on the other menu controls. Object labels disappears when no visible object can draw labels.

### Screenshot comparisons

| View | Previous guide | Updated guide |
| --- | --- | --- |
| Open 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-2-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-2-after.png) |
| First click 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-4-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-4-after.png) |
| Point bound 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-5-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-6-after.png) |
| Range 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-6-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-7-after.png) |
| First term 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-9-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-5-after.png) |
| Subtract 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-10-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-8-after.png) |
| Add 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-11-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-9-after.png) |
| Finish 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-12-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-10-after.png) |
| Result 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-result.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-result.png) |
| Walkthrough 1440x1000 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1440x1000-how-1-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-how-1-after.png) |
| Open 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-step-2-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-2-after.png) |
| First click 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-step-4-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-4-after.png) |
| Point bound 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-step-5-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-6-after.png) |
| Range 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-step-6-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-7-after.png) |
| First term 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-step-9-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-5-after.png) |
| Subtract 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-step-10-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-8-after.png) |
| Add 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-step-11-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-9-after.png) |
| Finish 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-step-12-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-step-10-after.png) |
| Result 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-result.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-result.png) |
| Walkthrough 1280x720 | [Before](../ui_review_screens/2026-12-25-term-marks/after/1280x720-how-1-after.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1280x720-how-1-after.png) |
| Scrolled list | [Before](../ui_review_screens/2026-12-25-term-marks/after/1140x480-step-12-list.png) | [After](../ui_review_screens/2026-12-25-irreducible-first/after/1140x480-step-10-list.png) |

# Tutorial: regions of a tropical polynomial

Status: APPROVED by the user on 2026-12-24 ("按 9 步做 / 多项式分两次改，并修好项的顺序和标签遮挡"). This file is the specification.
Fourth workspace tutorial, follows the cube tutorial. English only for now. Read `implement_plan/math_workspace_tutorial_principles.md` and
`implement_plan/input_editing_principles.md` first. The working tree already holds the finished, uncommitted projection and scene-list changes
(`2026-12-24-tropical-projection.md`): build on them, do not undo them, do not commit.

Storyboard (made by hand in the real workspace): `implement_plan/ui_review_screens/2026-12-24-tropical-tutorial/storyboard.png`.

## Part A. Two product fixes (workspace only, never the standalone page or `archive`)
### A1. Keep the typed order of the terms
"apply tropical" sorts the terms, so `max{0, x_1, x_2, x_3, -x_1}` comes back as `max{-x_1, 0, x_1, x_2, x_3}`. In
`js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`, `normalizeTropicalTerms` must keep the order in which the exponents first appear;
duplicates still merge into the first one. All three notations and both conventions print in that order. A polynomial that is not edited keeps its text.
Region colours go by position in the list, so a term added at the end no longer recolours the others: test that. Check every caller that might rely on sorted
terms (projection cells, caches, resizing, `tropicalDefaults`).

### A2. A region label must not sit under the arrows of the Frame
In a scene, the label of a region is drawn at its centroid; for a central region that is where the Frame's point and arrows are (storyboard, steps 6 and 9).
When the label's box would touch a drawn Frame arrow or its point, draw the label at the nearest place inside the same region where its box is clear of them and
inside the region. If there is none, keep the centroid. No arrows (Basis vectors off): centroid as today. Only the label moves: picking, colours and
`district.anchor` stay. Must be cheap: it runs on every redraw while dragging.

## Part B. The tutorial (id `tropical`, createKind `tropical`, listed after the cube)
Title: "Regions of a tropical polynomial". Blurb: "See which term is the largest where, then open a point into a cube."
`resources: ['slice']`. New object is named T, as in the product.

| # | Copy (mouse) | Done when | Done text |
|---|---|---|---|
| 1 | as the other tutorials: Click New object, then choose Tropical polynomial. | T exists | default |
| 2 | Set Dimension to 3. | stored dimension is 3 | Now it has three variables. Press Next. |
| 3 | Click affine to read it as a maximum. | notation is affine | Its value is the largest of 0, x₁, x₂ and x₃. Press Next. |
| 4 | Double-click T to open it. | its view is shown | At x₃ = 0, each colour shows which term is the largest. Press Next. |
| 5 | Four terms, but only three colours. Drag Move slice to find x₃. | depth was > 0 | depth > 0: "There is x₃, in place of 0. Keep sliding, or press Next." Otherwise: "Slide right to see x₃ again, or press Next." |
| 6 | Add -x_1, -x_2, -x_3 to the list, then click apply tropical. | stored polynomial is max of 0, ±x₁, ±x₂, ±x₃ | Seven terms now, but no slice shows them all. |
| 7 | Untick 2D slice, then drag to turn it. | projection on, slice off, turned ≥ 10° since entry | On each line, three terms tie. At the centre, all seven do. |
| 8 | Change 0 to 1, then click apply tropical. | constant term is 1, the six others unchanged | The point opens into a cube. Inside it, 1 is the largest. |
| 9 | Tick 2D slice again, then drag Move slice. | slice moved while both layers are on | The corners of the slice slide along the edges. ✨ |

Touch copy: Tap / Double-tap as in the other tutorials. All copy stays on one line at 1280×720.

### Details
- 1, 2, 4: as in the cube tutorial (same cues, equivalent paths, detour, blocked early drag of the canvas). There is no zoom step and no Single view step.
- 3: work area is the three notation buttons; the ring is on affine. The form is rebuilt on every change, so look the controls up each time.
- 5: work area is Move slice only; spotlight also the picture. If the user drags to negative depth: "Not on this side. Try the other way."
  Once x₃ was seen the step stays done.
- 6 and 8: work area is the text box and "apply tropical" (Ctrl/Cmd+Enter counts too). Spotlight also the picture. Compare polynomials by their terms, not
  by their text (`MathWorkspaceSlicing.math('validate', …)`): any order, spaces, `x1` or `x_1`. Cache the parse; `target` runs often.
  - The box already holds the wanted polynomial but it is not applied: cue the button, "Now click apply tropical."
  - Applied text cannot be read: "That can't be read yet. Check the commas and braces." until the next keystroke. (The product shows nothing in this case;
    that is a separate question for the user, do not change it here.)
  - Step 6, applied and readable but incomplete: "Still missing: -x_3." (list what is missing). When another term
    is there instead, as after a lost comma, add "Check the commas." Step 8 does the same before the cube has appeared. Other wrong polynomials: the instruction again.
  - Step 8 stays done once reached; further changes are allowed ("See it change? Keep trying, or press Next." when the constant is no longer 1).
  - Escape in the box keeps its product meaning (restores the text) and must not close the tutorial.
- 7: order-free (turn first, then untick, works too). After the untick: "Now drag to turn it."
- 9: same rule as the last cube step. Narrow the cue: checkbox first, then the slider.
- **Phones** (390×740, 360×640): Modify lies below the picture; when the button is on screen only about a third of the picture is. Never scroll for the user.
  When the picture is not mostly on screen as step 6 or 8 completes, the done text ends with "Swipe down to the picture." ("Scroll up to the picture." with a mouse).
  The bar must not cover the text box, the button, or the visible part of the picture. A soft keyboard may shrink the viewport.
- **Show me the result**: T with `max{1, x_1, x_2, x_3, -x_1, -x_2, -x_3}` in dimension 3, affine, its view with both layers on and turned, Modify at the side.
  Result title: "Where 1 is the largest: a cube. ✨" Result instruction: "Drag the picture to turn it." **Show me how** = steps 7 and 9, with step 7's done text
  "On each line, three terms tie. At each dot, four do."
- Reuse the scene helpers of the cube tutorial (view, canvas, slider, checkboxes, turn, layers). Do not copy them; make them take the object's key. Do not
  change the cube tutorial's behaviour or copy.
- Change the engine (`js/math_workspace_tutorials.js`) only if a rule above cannot be met from the catalog, and say why in the report.

## Tests
- `js/math_workspace_tropical_test.js`: A1 (order in u/affine/tropical, min and max, duplicates, colours) and A2 (central label clear of the arrows and inside
  its region; unchanged without arrows; no free place).
- `js/math_workspace_tutorial_input_test.js`: the tutorial's steps, copy for mouse and touch, state changes of steps 3, 5, 6, 7, 8, 9 including wrong input,
  incomplete lists and going back to a done step.
- New `js/math_workspace_tutorial_tropical_ui_test.js` modelled on the cube test, with real CDP mouse, keyboard and touch input: guide at 1440×1000, 1280×720,
  1140×480 (mouse) and 768×1024, 390×740, 360×640 (touch); Show me the result → Show me how; Back on every step; stillness of the bar and rings on completion;
  the bar never on a target or the result; wrong paths (Next too early, early canvas drag, unreadable text, two of three terms, negative depth). Share code with the
  cube test where that is simple. Load the slice editor before creating assets directly (`MathWorkspaceLoader.ensure(['slice'])`). Export `run({ seeds })` for the
  monkey test and add `tropical` to `js/math_workspace_tutorial_monkey_ui_test.js`. Keep each viewport under about 30 s; allow choosing viewports on the command line
  so they can run in parallel.
- You cannot run Edge in the sandbox: write the browser tests, run `node --check` on them, and leave running them to the main session.

## Acceptance commands
`node js/build_math_workspace_native_editors.mjs` then `--check`; `node js/math_workspace_tropical_test.js`; `node js/math_workspace_slicing_test.js`;
`node js/math_workspace_tutorial_input_test.js`; `node js/calculator_input_drafts_test.js`; `git diff --check`.
Bump the `?v=` queries by hand for every changed page script (`math_workspace.html`, `math_workspace_tutorials.html`). Add a short DIVERGENCE note for A1 and A2.

## Changes after the first build (main session)
- Two playtests by newcomers, one on a desktop and one on a phone. Both finished all nine steps. Changed after them: the done texts of steps 4, 6 and 7, the
  comma hint, "Just 3. Delete the other digit." in step 2, and scroll cues that name their goal ("Swipe down to the picture."; optional step field `place`).
- Product fix found on the way: after Back or after reopening a workspace, a Frame's arrows were drawn to the edge of the box until the next redraw, because
  `normalizeObjectData` dropped the length of the rays.
- Not done, for the user to decide: labels or colours on the edges while the slice is off; an error line in Modify when a polynomial cannot be read.
- Edge drops a tap that follows a flick within about 0.3 s, also outside the tutorial. The tests rest the finger before lifting it.

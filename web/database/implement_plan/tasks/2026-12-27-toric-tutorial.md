# Toric varieties: four small product changes and the P² lesson

User (2026-12-27): "照方案做 / 七步都做，连同四处产品小改动，做完给你看。" Builds on `2026-12-27-toric-picture.md` (done).
Read `AGENTS.md` and `implement_plan/math_workspace_tutorial_principles.md` first.

## A. Product

1. The line under the picture says when the chosen face is singular: `cone(ρ₁, ρ₃) gives a singular fixed point.` /
   `… gives a singular orbit of dimension 1.` Smooth faces keep their sentence.
2. In `Σ · Modify` a fan preset takes effect when it is chosen; the `apply` button beside it goes away (fans only; a cone's
   preset replaces the user's rays, so it keeps `apply`).
3. In `Σ · Modify` remove the block "X_Sigma = union U_sigma, sigma in Sigma / Selected cones are maximal charts…".
4. A ray's dot sits on its primitive vector u, for example (−1, −1); the line still runs to the edge with its arrowhead and
   the label stays at the end of the line. A dot outside the view box is not drawn. Same rule for single cones. Remove the
   old dot at length 4.
5. Needed by 1: labels are on by default for cones, fans and toric varieties, because the sentence names ρᵢ. A saved choice wins.
6. Messages about fans built from cones use readable names (`σ and σ₃ do not meet in a common face`), never `\sigma_{3}`:
   check `label:cone.name` in `slicing_panels.mjs`.

## B. Lesson `toric`, title "Toric varieties"

In `js/math_workspace_tutorial_catalog.js`, with `sceneLesson('fan','fan','Σ','Fan', …)` and its ready-made steps. Not a
postscript; place it directly after `tropical`. Blurb: "See the projective plane as a fan. Each cone is an orbit of the torus."

**Show me the result**: P² (dimension 2) in the scene; `Fan / Orbits` and nothing else that covers it in the side area.
Title `Three points, three lines and one open orbit make up P². ✨`, instruction `Click a cone, a ray or the origin.`
Its "Show me how" is steps 4–6 only.

**Guide me** (7 steps). `click` becomes `tap` on touch through `activate()`; math is typeset like in other lessons.

| # | cue | when done |
|---|---|---|
| 1 | shared `createStep` | `Σ is a fan: cones that fit together. Press Next.` |
| 2 | `Set Dimension to 2.` (give the shared dimension step its number, do not copy it) | `This is the fan of the projective plane P². Press Next.` |
| 3 | shared `openStep` | `Each cone, each ray and the origin stands for an orbit of the torus. Press Next.` |
| 4 | `Click inside a colored cone.` | `Here x₁ = x₂ = 0: the fixed point [0 : 0 : 1]. Press Next.` |
| 5 | `Click a ray.` | `Here only x₃ = 0: a line without two points. Press Next.` |
| 6 | `Click the origin.` with the dashed circle at the origin | `Here no coordinate is 0: the open orbit. Press Next.` |
| 7 | `Set fan preset to weighted P(1,1,2).` in Σ · Modify, then `One fixed point is now singular. Find its cone.` | `det((1, 0), (−1, −2)) = −2, not ±1, so this point is singular. ✨` |

- The done texts of 4 and 5 follow the face the user clicked: ray ρᵢ means xᵢ = 0. So cone(ρ₂, ρ₃) gives
  `x₂ = x₃ = 0: the fixed point [1 : 0 : 0]`.
- Steps 4–6 are one function with the dimension as parameter. "Done" is a click made in this step, not a selection left
  from before (compare the way `chamberStep` compares with `state.startChamber`).
- A wrong but natural click gets one line, only after it happens: step 4–6 `That is a ray. Click inside a colored cone.`
  and so on for the other combinations, from one rule; step 7 `This point is smooth. Try another cone.`
- Step 7: if Σ · Modify was closed, the cue brings the user back to it with the existing helper. The weighted fan stays as
  the user made it.
- The labels ρᵢ must be visible; if the user has switched Σ, Slice or Labels off, use the existing cues for that.
- `finishedTitle`: `Now you can read a fan. ✨`

## Files

Sources as in the previous spec (`higher_dimensional_slice_explorer.js`, `slicing_panels.mjs`,
`js/math_workspace/sources/higher_dimensional_slice_calculator.html`), `js/math_workspace_tutorial_catalog.js`, tests, the
two html pages for cache queries, generated editors through the build. Never touch the standalone calculators, `archive`
or `assets/`; no other lesson changes its texts or behaviour. The tree has uncommitted work: keep it, commit nothing.

## Size

Lesson about 90 lines, product about 25 net. Reuse helpers; no code for rare cases.

## Tests

- `js/math_workspace_tutorial_input_test.js`: texts of the lesson (done texts for all three cones and rays).
- New `js/math_workspace_tutorial_toric_ui_test.js` on top of `math_workspace_tutorial_scene_ui.js`, options
  `--viewport=1280x720|390x740` (touch at phone width) and `--seed=N` for random clicks: result page, whole guide, Back at
  every step, wrong clicks in 4–7, Modify closed in step 7, the bar never covers the cue or the picture, "Show me how".
  One size must run in under 100 seconds.
- `js/math_workspace_tutorial_monkey_ui_test.js --lesson=toric` hands over to it, like the chamber lessons.
- `js/math_workspace_tutorial_verma_ui_test.js` counts the lessons of the catalogue: one more.
- `js/math_workspace_slicing_ui_test.js --toric`: preset without apply, dots on the primitive vectors, `singular` in the note.
- Your sandbox cannot start a browser: write the browser tests, run node tests and the build with `--check`.

Report: files, net lines (product / lesson / tests), what you left out, test output.

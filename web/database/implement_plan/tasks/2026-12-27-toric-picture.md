# Toric cones and fans: picture and clicks

User (2026-12-27): "先做 Toric / 先补 5 处画面和点击的缺口，再给你 P² 教程的分步方案。" This task is only the five gaps, not the tutorial.
Picture of today: `implement_plan/ui_review_screens/2026-12-27-new-tutorials/toric-now.png`.

## Goal

1. **One selected face, shared by the picture and the panels.** Today every slice editor has its own
   `state.activeToricFace`, so choosing a face in `Cone Faces / Orbits` changes nothing in the scene, and clicking in the
   scene changes nothing at all. Make it one transient value of the workspace: `{key, face}` (asset key, face key).
   - `js/math_workspace_objects.js` holds it (not saved, no undo step) and hands it to every open slice editor. An editor
     reports a choice through one option callback, like `pickWeight` / `onCharacterUndo`.
   - A toric variety made from a fan shares the selection of that fan.
   - Clicks in the scene work for fans as well as single cones: inside a cone → that cone, on a ray (anywhere along the
     drawn ray, in Proj. too) → that ray, at the origin → the 0 cone. With several hits the smallest face wins. A toric
     hit wins over the frame's arrow tips. A click that hits nothing toric clears the selection.
   - Touch works the same way (the scene already turns a tap into `handleCanvasClick`).
   - The overlapping-cones menu stays for different objects under one click.
2. **Highlight.** The selected face is itself a cone: draw it in the existing gold `#bd8518`, in Proj. (its rays; the
   origin for the 0 cone) and in Slice (its own exact slice, from the same functions as every other cone). Nothing is
   selected until the user chooses: today the whole cone is the default, so all rays of a cone are always gold. The face
   list then has no active button and shows no detail block until a face is chosen.
3. **Labels and numbers.** A fan names its rays itself: ρ₁, ρ₂, … with D₁, D₂, … for the divisors, and ρᵢ always
   belongs to Dᵢ. Number them by primitive vector, largest first (lexicographic), so P² gives ρ₁ = (1, 0), ρ₂ = (0, 1),
   ρ₃ = (−1, −1). The rule is the same for presets and for fans built from cones (today those show u_1 twice).
   In the picture the label is ρᵢ alone, typeset as math like other labels. Panels, notes and messages show ρ₁, D₁, σ₁, u₁
   and never `rho\_2 (D\_1)`, `rho_2` or `\sigma_{3}`. Prefer producing readable labels at the source over converting
   them in many places.
4. **Colours.** Every maximal cone of a fan gets its own fill from `WEYL_CHAMBER_COLORS` (index in the fan, so a colour
   does not change when the slice moves), with the present opacity; outlines keep the object's colour. Add `toric-fan` to
   `DEFAULT_SLICE_TYPES`, so that a new fan is filled in rank 2, where the plane is the whole space, and from rank 3 on
   opens with Slice ticked like other solid objects. Saved scenes keep their saved boxes.
5. **One line under the picture** (the existing `#tropical-projection-note`, through `interactionHint`), only after a click:
   - face: `cone(ρ₁, ρ₂) gives a fixed point.` / `ρ₁ gives an orbit of dimension 1.` / `The origin gives the open orbit.`
     (dimension 0 → a fixed point, dimension n → the open orbit, otherwise → an orbit of dimension k)
   - an integral point of a visible lattice, when `toricCharacterInfoForCandidate` finds a fan:
     `m = (2, 1): div(χᵐ) = 2D₁ + D₂ − 3D₃.` With a visible lattice, a lattice point wins over a toric face.
     Its existing error texts go to the same line.
6. **Fan / Orbits** lists all faces of the fan grouped by dimension, through the same list code as `Cone Faces / Orbits`
   (one function, not a copy). A maximal cone reads `σ₁ = cone(ρ₂, ρ₃)`; a singular face adds `singular` beside its orbit
   dimension. The old rows for maximal cones go away.

## Files

`js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`, `js/math_workspace/sources/js/toric_cone_math.js`,
`js/math_workspace/build/editors/slicing_panels.mjs`, `js/math_workspace_objects.js`, tests below, then
`node js/build_math_workspace_native_editors.mjs`. Bump the cache query of every hand-written file you change, in both
`math_workspace.html` and `math_workspace_tutorials.html` where it is loaded.

Do not touch: standalone calculators (`js/higher_dimensional_slice_explorer.js`, `js/toric_cone_math.js`, `*_calculator.html`),
`archive`, `assets/`, tutorials, generated files by hand. The working tree has uncommitted work of other tasks: keep it,
commit nothing. Some files are CRLF: keep the line endings.

## Size

About 90 lines of product code, net. Remove what becomes unused. No code for rare cases (for example, a variety made from a
single affine cone may keep its own selection). If a point needs much more code than expected, leave it out and say so.

## Tests

- `js/math_workspace_slicing_test.js`: ray numbering for P², P³, weighted P² and a fan of two cones; ρᵢ ↔ Dᵢ.
- `js/math_workspace_slicing_ui_test.js --toric` (own option like `--layers`), with real mouse clicks and one touch run:
  rank 2 fan: cone, ray, origin, outside; the note text; the same face active in `Fan / Orbits`; a click in that list
  highlights in the scene; no raw `rho_`/`\_` in labels; distinct fill colours; lattice point (2, 1) gives the divisor;
  rank 3 with the slice at 1; a single cone starts without gold rays; a toric variety shares its fan's selection.
- Your sandbox cannot start a browser: write the UI test, run the node tests and the build with `--check`. The browser
  runs are done afterwards by the main session.

Report: files, net lines, what you left out, test output.

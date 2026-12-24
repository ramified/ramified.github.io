# Projection of a tropical polynomial

Status: APPROVED by the user on 2026-12-24 ("和投影一起做": edges, thin-edge switch, default polynomial, labels, empty-projection hint and negative
exponents, all in one batch). This file is the specification.

Needed for a later workspace tutorial that follows the cube tutorial and teaches tropical polynomials. The tutorial is NOT part of this task.

## Today
- `tropical` objects have a 2D slice only. Ticking Projection springs back without a word (`isProjectionlessSourceType`,
  `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`, below "the explorer").
- Pictures of a throwaway prototype: `implement_plan/ui_review_screens/2026-12-24-tropical-projection/lines.png`. Column 1 is the chosen drawing, column 2
  shows the thin edges. The other columns were rejected.

## 1. Projection: edges and vertices
- `tropical-polynomial` is no longer projectionless. New views show Projection and 2D slice together, as for the cube. Saved views keep the layers they stored.
- **Edges.** A 1-cell is a maximal set of points where the same terms tie for the largest value (smallest for `min`) and the tied exponents span an affine
  space of dimension n - 1. Method: for each choice of n terms with affinely independent exponents, take the line where they tie, cut it by all other terms,
  drop empty and zero-length results, and merge equal ones by their set of tied terms. An end that no term cuts is unbounded; a whole line is possible.
- **Vertices** are the finite ends, without duplicates. No arrowheads, and no dot where an edge merely leaves the view.
- Put the computation in one pure function of the terms, the convention and n (no DOM, no `state`), so that a node test can run it.
- **Extent.** Cut the edges to what the view and Move slice can reach. Let q1, q2, q3, ... be the orthonormal Frame columns, p its position, r the box radius (4):
  |(x-p).qk| <= r for every k except 3, and |x.q3| <= R, where R is the end of the Move slice range (`__sceneDepthRange` in
  `js/math_workspace/build/editors/slicing_panels.mjs`; it is r unless the Frame is outside the box). The depth is measured from the origin, not from p, so that dragging Move
  slice does not change the projection. Draw a vertex only inside this region. The existing canvas clip stays.
- Consequence to test in R^3: every corner of the slice curve inside the view lies on a drawn edge.
- **Dimensions 2-8** with this one definition. In dimension 2 the projection is the tropical curve itself (there is no q3).
- **Speed.** Cache the cells per polynomial (convention, terms, n), with a small bounded cache like the Voronoi one; a rotation or a depth change only cuts them again. Measured in a
  prototype: 20 terms 9 ms (n = 3); 16 terms 48 ms (n = 8, 12870 choices). Refuse above 100000 choices of terms: draw nothing and show the hint of section 5. Never draw a part silently.
- **Style.** The object's colour, line width, point size and opacity, the existing "Depth effect", the same vertex picking and labels as a polytope. Reuse the drawing code of `drawObject`
  as far as possible (for example extra edge segments beside `points`/`edges`) instead of a second renderer. No new visual style.
- Both layers on: the slice keeps its coloured regions and labels, unchanged.

## 2. "Surface outline" (the thin edges), off by default
- A checkbox "Surface outline" in Display options, in the View group after "Depth effect", same markup. Shown only when the view contains a tropical polynomial and its dimension is 3 or more.
- On: for each facet of the cube [-h,h]^n with h = r / sqrt(n) (the largest cube that stays in the view at every angle), draw the 1-cells of the polynomial restricted to that
  facet, cut to the facet. Restricting drops one coordinate, adds its value to the coefficients and merges equal exponents. Reuse the function of section 1 in dimension n - 1.
  Same colour as the object, about half the line width, paler. No vertices, no picking. The main edges do not change.
- The limit on the number of choices applies to all facets together.
- Store it as `viewport.showSurfaceOutline`, in the same places as `showDepthEffect`. Missing in old data means off. Reset view does not change it.

## 3. Default polynomial
- `js/math_workspace_slicing.js`, `normalize`: the default is `max(0,x1,...,xn)` for the object's dimension n (today `max(0,x1,x2)` in every dimension).
- `resize`: while the stored text is still the default of the old dimension, it becomes the default of the new one. "Still the default" also covers the texts the Modify panel writes for it:
  `max{0, x_1, ..., x_n}`, `p^0 + u1 + ... + un`, `0 ⊕ x_1 ⊕ ... ⊕ x_n`, and the `min{...}` form when the convention is `min`. Keep the notation of the text. Any other
  polynomial is left alone, as today. Existing stored objects are not migrated.
- An open Modify panel must show the new text after a change of Dimension.

## 4. Region labels
- The regions of the slice are labelled in the notation chosen in the Modify panel (u / affine / tropical), as in the standalone calculator. Before this task the workspace views
  always used `u`, because each view kept its own notation. The choice is now saved with the polynomial (`tropicalNotationMode`, left out when it is `u`), so every view follows it. An always-affine version was built first and
  withdrawn on 2026-12-24: the user relies on the labels following that switch.
- The Modify panel keeps its three notations and its current default.

## 5. Hint for an empty projection
- When a tropical polynomial with Projection on has no 1-cells at all, for example `max(0,x1)` in R^3, show one line over the canvas: "T has no edges to project." (the object's name).
  If the limit of section 1 is exceeded: "T has too many terms to project." If only the thin edges exceed it, the edges stay and the line reads "T has too many terms for Surface outline." Several such objects: one line for the first.
- Existing muted text style (`.slice-card-note`), positioned at the bottom left of `.slice-stage-wrap`, `pointer-events: none`, `role="status"`. It takes no layout space, so nothing moves.
- No hint when edges exist but lie outside the view.

## 6. Negative exponents (bug)
- `max(0,-x1)`, `max(0,x2-x1)`, `u1^-1` and `x_1^{-1}` are refused today, and so is `max(0,2x1-x1)`, whose slope is +1, because each piece is checked alone.
- Accept any integer exponent in the three places that check it: `readTropicalPowerValue`, `normalizeTropicalTerms`, `parseTropicalAffineExpression`. In an affine term check the total slope, not
  each piece. Fractions stay refused; the messages say "integer(s)" instead of "nonnegative integer(s)".
- The affine printers (`tropicalAffineTermToText`, `tropicalAffineTermToTex`) must write `1 - x_1` and `-x_1 + 2x_2`, not `1 + -1x_1`: the parser refuses the latter, so choosing "affine" would
  break the object. The `u` and `tropical` notations already read back what they print; keep that true.
- No `-0` in stored or printed terms.

## Checked example: a cube as the centre region
`max(1,x1,-x1,x2,-x2,x3,-x3)`, and the same surface as `max(1+x1+x2+x3,2x1+x2+x3,x2+x3,x1+2x2+x3,x1+x3,x1+x2+2x3,x1+x2)`.
The first term wins exactly on [-1,1]^3. Computed: 8 vertices (±1,±1,±1), 12 bounded edges, 8 diagonal rays.

## Constraints
- Workspace only. Do NOT touch `js/higher_dimensional_slice_explorer.js`, `higher_dimensional_slice_calculator.html`, any `archive` folder, the tutorials, or unrelated files.
- Generated files come only from `node js/build_math_workspace_native_editors.mjs`: `js/math_workspace_editors/*.js`, `js/math_workspace_native_editors_v8.js`, `js/math_workspace_native_manifest.js`, `build=` hashes in `math_workspace.html`.
- Bump the `v=` cache query of every changed script in `math_workspace.html` to `20261224-tropical-projection-1`.
- Add a note to `js/math_workspace/DIVERGENCE.md`.
- Follow `AGENTS.md`. Keep the change small: no refactoring of neighbouring code. Match the surrounding code style. No commits.

## Tests to write
`js/math_workspace_tropical_test.js` (node; load the functions from the explorer source, for example with `vm`):
- The checked example in both forms: vertices, bounded edges, rays. `max(0,x1,...,xn)` has 1 vertex and n + 1 rays for n = 2..8. `max(0,x1,x2)` has 1 line in R^3 and none in R^4.
  `max(0,x1)` in R^3 has none. `min` mirrors `max`. Repeated and never-winning terms change nothing. The limit is reported.
- Every notation reads back what it prints, for positive and negative exponents and coefficients. The refused and accepted inputs of section 6.
Extend `js/math_workspace_slicing_test.js`: the default for n = 2..8; 4 to 3 and 3 to 4 while it is the default, in each notation and convention; a changed polynomial is left alone.
`js/math_workspace_tropical_ui_test.js` (Edge, with the helpers of `js/math_workspace_drag_regression_test.js`; model: `js/math_workspace_slice_drag_ui_test.js`):
- A new object in dimension 3: both layers on; Projection can be turned off and on; it survives a backup export and import. An old saved view with Projection off stays off.
- For several Frames and depths, the corners of the slice curve inside the view lie on the drawn edges. Dragging Move slice does not change the drawn edges.
- "Surface outline": off at first, shown only for tropical objects in dimension 3 or more, changes the drawing, stored, missing means off, unchanged by Reset view.
- Labels follow the notation chosen in the Modify panel. The hint appears for `max(0,x1)`, goes when the polynomial gets edges or Projection is turned off, and moves nothing.
- Real typing of `max(1,x1,-x1,x2,-x2,x3,-x3)` and "apply tropical", then the three notation buttons: the object keeps its terms.
- Dimension 4 to 3 on a new object updates the polynomial, also in the open Modify panel.

## Acceptance
```
node js/build_math_workspace_native_editors.mjs
node js/build_math_workspace_native_editors.mjs --check
node js/math_workspace_tropical_test.js
node js/math_workspace_slicing_test.js
node js/math_workspace_creation_test.js
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_tropical_ui_test.js
node js/math_workspace_slice_drag_ui_test.js
node js/math_workspace_presentation_ui_test.js
node js/math_workspace_tutorial_cube_ui_test.js
```
Browser tests cannot run in the GPT sandbox. Try one once, report that it was blocked, and leave them to the main session.

# Orbits, closures and charts of a toric variety; cones with lines; P² lesson with nine steps

User (2026-12-27), after walking through the seven-step lesson:
1. Step 7 finds the singular corner; explain the reason.
2. The line under the picture must say which torus the orbit is, that every cone of the fan gives one orbit, and the user must be able to count them.
3. "可以，去掉这个限制，检查移到 fan 和 toric variety": a cone may contain a line. The check moves to where such a cone is not allowed.
4. Show which orbits make up a chart, and how to read the closure of an orbit from the picture.
5. "提完了，按这个方案开始做；chart是不是也应该放入主教程？我不希望用户看完第一个教程连这个variety局部长啥样都没看明白": closure and chart are both
   steps of the main lesson.

Read `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md` and `2026-12-27-fan-polytope.md` first.

## Mathematics (one rule for every dimension n)

- Each cone τ of Σ (rays and the origin are cones too) gives one orbit (ℂ*)^(n − dim τ).
- Closure of the orbit of τ = the orbits of all cones that contain τ. On P: the face of τ with its boundary.
- Chart of σ = the orbits of all faces of σ (σ, its rays, …, the origin). On P: all faces of P that contain the face of σ.
- If σ is smooth of dimension d, the chart is ℂ^d × (ℂ*)^(n − d).
- A simplicial cone is smooth exactly if the box spanned by its primitive rays has lattice volume 1 (`multiplicity`).

Counts for the tests (points first): P² has 3 + 3 + 1 = 7 orbits, chart of a maximal cone 1 + 2 + 1 = 4, closure of a ray 2 + 1 = 3.
P³: 4 + 6 + 4 + 1 = 15, chart 1 + 3 + 3 + 1 = 8, closure of a ray 3 + 3 + 1 = 7, closure of a 2-dimensional cone 2 + 1 = 3. P⁴: 31 orbits.
P(1,1,2): areas 1, 1, 2. P(1,1,1,2): volumes 1, 1, 1, 2.

## A. What a click shows

1. A setting `Click shows` with the segments `Orbit | Closure | Chart` (existing `__segments`), in the Display options row of a fan, a toric variety,
   the polytope of a fan and a single cone without a line. Default Orbit. It belongs to the shared choice of the face (`toricFace` in
   `math_workspace_objects.js`), so Σ, P and every other view of them always show the same thing. Changing it keeps the chosen face and
   redraws all views. It is a way of looking, not part of an asset: nothing to export or undo.
2. One function returns the set of chosen faces: `{τ}`, the faces ⊇ τ, or the faces ⊆ τ (compare `rayIndices`).
3. Drawing, the same rule in Σ and in P, in Projection and in Slice:
   - a face in the set is gold (`#bd8518`): a point is a filled dot, a line is solid, an area is filled;
   - a line or a point on the border of the gold part that is not in the set is dashed, or hollow (background fill, gold outline): not included;
   - everything else keeps its present look. Fill overlapping gold areas once (in P it is enough to fill the largest faces of the set).
   Examples in P²: Orbit of a ray: its side is gold with two hollow ends. Closure: the same side with two filled ends. Chart of a cone:
   the corner filled, two solid sides, P filled, the third side dashed, the other corners hollow. Orbit of the origin: P filled,
   three dashed sides, three hollow corners. In Σ: Orbit of a cone: the cone filled, its two rays dashed, the origin hollow. Chart of a cone:
   the cone, both rays and the origin. Closure of a ray: the ray and its two neighboring cones, their other rays dashed, the origin hollow.
   In Σ in dimension ≥ 3 only rays are lines of the projection; the same rule applies to them.
   The present special drawing of the chosen cone, ray, origin and face of P goes into this one rule; do not keep both.
4. If the chosen cone (not only its closure) is simplicial and singular, draw the box spanned by its primitive rays in the
   projection of Σ: a thin outline with a light fill for 2 rays, dashed edges for more, and in it the label `area 2` (2 rays) or `volume 2`.
   Nothing for smooth cones. It must not hide the lattice point in its middle or a ρ label. All three settings show it.
5. The line under the picture (`toricInteractionHint`), with one helper that writes `(ℂ*)²`:
   - Orbit: `cone(ρ₁, ρ₂) gives the orbit (ℂ*)⁰: one point.` / `…: a singular point.` / `ρ₃ gives the orbit (ℂ*)¹.` /
     `The origin gives the orbit (ℂ*)², which is dense.` A singular cone of smaller dimension: `cone(ρ₂, ρ₄) gives the orbit (ℂ*)¹ of singular points.`
     A nonsimplicial cone: add `(4 rays in dimension 3)`.
   - Closure: `The closure of the orbit of ρ₂ has 2 + 1 = 3 orbits.`; one orbit: `… is one orbit.`
   - Chart: `The chart of cone(ρ₁, ρ₂) is ℂ²: 1 + 2 + 1 = 4 orbits.` / `The chart of ρ₂ is ℂ × ℂ*: 1 + 1 = 2 orbits.` / `The chart of the origin is (ℂ*)²: one orbit.` /
     `The chart of cone(ρ₁, ρ₃) is singular: 1 + 2 + 1 = 4 orbits.`
   The sums start with the points. The line may wrap when the picture is narrow. On one line it must not cover the box around the picture
   (user's screenshot: its white background hides the lower edge of the box at a pane of 565 × 530).
6. Σ · Modify: replace the row `exact checks` by `orbits`: `3 + 3 + 1 = 7, one for each cone`.
7. One notation: `(ℂ*)¹` instead of `O: 1D` in Fan / Orbits and instead of `(G_m)^1` in the other toric cards.

## B. Cones that contain a line

`analyzeCone` declares every cone with a line invalid. Remove that.
- Find the largest linear subspace L in the cone (repeat `findPositiveDependence` modulo the lines found so far; `quotientVector` exists),
  analyse the pointed cone modulo L with the present code where possible, and lift the result: faces contain L, dimensions include
  dim L, the inequalities and span equations are those of the whole cone, the extremal rays are representatives modulo L.
  Result: `valid: true, pointed: false`, with a basis of L. No multiplicity, class group, orbits or rings for it.
- The cone is drawn like any other: all its generators, Slice through the inequalities, a click on a face works. No red warning.
- `analyzeFan`: a cone with a line is an issue: `σ₁ contains a line. A fan needs cones without lines.` (the cone's own name). A toric variety on
  such a cone gets the same sentence through its fan. The cards Cone Faces / Orbits and Affine Toric Variety say
  `This cone contains a line. A toric variety needs a cone without lines.` and the line under the picture stays empty.
- Examples for the tests: a line, a half plane (generators (0,1), (0,−1), (1,0)), the whole plane ((1,0), (0,1), (−1,−1)), a wedge times a line in
  dimension 3, and a pointed cone, whose result must not change.

## C. Lesson `toric`

Steps 1 to 5 stay. Everything below names the real assets as now.

| # | cue | when done |
|---|---|---|
| 6 | as now: a cone, a ray, the origin in any order | `Each cone, each ray and the origin gives one orbit: 3 + 3 + 1 = 7. Press Next.` |
| 7 | `Open Display options.` → `Set Click shows to Closure.` → `Click a ray.` | `The closure adds both ends: this is a P¹. Press Next.` |
| 8 | (`Open Display options.` →) `Set Click shows to Chart.` → `Click a cone.` | `Near every corner, P² looks like ℂ². Press Next.` |
| 9 | `Set fan preset to weighted P(1,1,2).` → `One chart is not ℂ² now. Find its cone.` | `Its parallelogram has area 2, not 1, so this corner is singular. ✨` |

- Step 7 and 8 accept the setting in Σ or in P, and clicks in Σ or in P. A click made before the setting is right does not count. A wrong
  kind of face gets one triggered line, for example `That is a cone. Click a ray.` If the user changes the setting afterwards, the cue asks for it again.
- Step 9: wrong corner: `This chart is ℂ². Try another cone.` (about 2 seconds, as now). It works in every setting.
- Back to a step restores the setting that was there when the step began. Steps 1 to 6 start with Orbit.
- Both pictures with their Display options are one lit block; the bar covers neither the pictures nor the open options.
- Phone: the setting and the clicks are in the Σ tab; the P tab stays usable.
- Result page: the same screen as now, setting Orbit. Title `P² has 7 orbits, one for each cone. ✨`, instruction as now. "Show me how" is steps 6 to 9.
- Blurb: `Click the cones of a fan and see the orbits and charts of the projective plane.`
- One factory for steps 6 to 9 instead of copies.

## Files, size, tests

Sources: `js/math_workspace/sources/js/toric_cone_math.js`, `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`,
`js/math_workspace/build/editors/slicing_panels.mjs`, `js/math_workspace_objects.js`, `js/math_workspace_tutorial_catalog.js`; `js/math_workspace_slicing.js` only if
needed. Generated files only through `node js/build_math_workspace_native_editors.mjs`. Never touch the standalone calculators, `archive` or `assets/`.
The tree has uncommitted work: keep it, commit nothing. Bump the cache query of every hand-written file you change, in both html pages.
Aim: product about 150 net lines, lesson about 40. General rules instead of special cases; no code for rare cases.

- `js/math_workspace_slicing_test.js`: the counts above, the three sets of faces, the sentences, the box of P(1,1,2) and P(1,1,1,2), the cones with lines.
- `js/math_workspace_slicing_ui_test.js --toric`: the setting in Σ changes P and back; a filled and a hollow end of a side (pixel colors); the same in P³; a half
  plane as a cone; the fan's sentence for it.
- `js/math_workspace_tutorial_toric_ui_test.js` and the toric part of `js/math_workspace_tutorial_input_test.js`: the new steps with the same options as now, both sizes,
  Back at every step. One size under 100 seconds.
- Your sandbox cannot start a browser: write the browser tests, run the node tests and the build with `--check`.

Report: files, net lines (product / lesson / tests), what you left out, test output.

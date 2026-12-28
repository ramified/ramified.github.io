# Toric lessons, second round: one notation, half-planes, gluing in common coordinates

Source of the decisions: `2026-12-28-toric-feedback.md`, items 6–19 (Chinese, discussed with the user). That list
contains superseded versions; **where it differs from this file, this file wins**. Read items 11, 17, 18 and 19 for
the reasons.

The working tree already holds the first round (uncommitted). Build on it. Do not commit.
Never touch: `go.html`, `js/go_test.js`, `implement_plan/tasks/2026-12-27-go-online*`, `archive`, `assets/`,
the standalone calculators. Read `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md` and
`implement_plan/input_editing_principles.md` first.

The user maintains this alone and wants **little code**: general rules, no special cases for rare details, delete
what is no longer used. Expected net size: product at most +40 lines, catalogue at most +20 lines. If you need clearly
more, say why in the report. No new visual styles.

Many files are partly CRLF: keep the line ending of each place. Generated files (`js/math_workspace_editors/*`,
`js/math_workspace_native_editors_v8.js`, `js/math_workspace_native_manifest.js`) only through
`node js/build_math_workspace_native_editors.mjs`.

## A. Notation (product and lessons)

| | N side | dual side N* |
|---|---|---|
| objects | fan Σ, cone σ | polytope P of a fan, dual cone σ∨ |
| basis of the lattice | e₁, …, eₙ | e₁*, …, eₙ* |
| default names of rays | v₁, v₂, … (was u) | u₁, u₂, … (was m) |

- A lattice point is written in the basis: `3e₁* + 2e₂*`, `2e₁* − e₂*`, `e₁*`, `0`.
- xᵢ is the function that eᵢ* represents, the same everywhere. `a₁e₁* + … + aₙeₙ*` represents x₁^a₁…xₙ^aₙ, written as
  a fraction without negative powers: `x₁³x₂²`, `x₂/x₁`, `1/x₁`, `x₁²/x₂`, `1/(x₁x₂)`.
- z₁, z₂, … only appear in relations between minimal generators.
- f, g, h, fᵢ and M disappear from the toric product texts and lessons.
- Stored names stay: old saved cones keep u₁, u₂. Tropical polynomials also use the letter u: do not touch them.
- In σ · Modify the matrix is called V (`ray matrix V`, corner `V`).

## B. Frames (item 19)

Today Σ, σ, P and σ∨ share the default frame F of ℝⁿ, so turning Σ in dimension 3 turns P, and both can be collected
in one picture. The spaces are dual, not the same.

1. A frame may carry `dual: true` (absent otherwise; keep it through normalize / serialize / the scene's frame update).
   There are then two default frames per dimension: F and F* (name `F*`, described as `Point and full basis in (R^2)*`).
2. One function decides the side of an asset: a dual cone is opposite to its cone, a fan polytope opposite to its fan, a
   toric variety and a cone-list fan follow their source, a plain cone or fan is on the N side, everything else has no
   side and fits both.
3. `fitsFrame` checks it. Everything that lists, collects or chooses then follows: opening P or σ∨ uses F*, Σ is not
   offered in P's picture, and the Frame menu offers only fitting frames. If a saved picture of P or σ∨ refers to F,
   opening it uses F* instead of failing.
4. The link between pictures (clicking a cone of Σ marks the face of P) goes by faces and must keep working.
5. `Basis` in a picture with toric objects draws the lattice basis: unit arrows from the origin, labelled eᵢ (F) or eᵢ*
   (F*), whatever the frame's own vectors are (they follow the view in dimension ≥ 3; draw the projections of eᵢ).
   Other pictures keep the frame's v₁, …. Put the label on the side away from the other basis vectors: e₁ below its
   arrow, e₂ to the left, so that it does not cover ρ₁ or x₁.
6. Defaults: Basis and its Labels are on in pictures of σ and σ∨, off for Σ and P (as now).

## C. σ and σ∨: the dual of the clicked face (item 11)

When a face τ of σ is chosen (from either picture):

- σ∨'s picture shows τ∨ = the cone spanned by σ∨ and the negatives of the dual face τ^⊥ ∩ σ∨: a pale area (the
  existing fade level) **under** σ∨. Its whole boundary is drawn as a thick solid line, also outside σ∨. A ray gives a
  half-plane, the origin the whole plane (no boundary), σ itself gives σ∨. General in every dimension wherever areas are
  drawn today (slices); where only rays are drawn, nothing more is needed. Reuse the code that draws cones with lines.
- σ∨ keeps its normal strength; it no longer fades. Its apex is a filled dot.
- σ's picture: the chosen face is closed, so the ray and the origin are solid and filled (no hollow origin, no dashes).
- Fans and polytopes keep Orbit / Closure / Chart as they are.

## D. Lattice points of σ∨ (items 13, 14, 18)

- The option `Functions` is called `Lattice points` and is **off** by default. (One option: points, their labels and the
  ring under the picture.) With it off, the rays of σ∨ show their names u₁, u₂ as other cones do.
- The minimal generators are labelled with their function: x₁, x₂, or x₁²/x₂, x₁, x₂.
- Remove the arrows and lines from the origin to a clicked point and the code that only served them.
- Under the picture, nothing chosen: `ℂ[σ∨ ∩ N*] = ℂ[x₁, x₂]`, and with relations
  `ℂ[σ∨ ∩ N*] = ℂ[x₁²/x₂, x₁, x₂] ≅ ℂ[z₁, z₂, z₃]/(z₁z₃ − z₂²)`. More than 3 relations, or relations unknown: without
  the `≅` part. More than 6 generators: `ℂ[σ∨ ∩ N*] has 8 minimal generators.`
- A clicked point: `3e₁* + 2e₂* represents the basis element x₁³x₂².` The same sentence with Labels on or off.

## E. Coordinates on P (item 17)

- Remove the arrows and letters of `Coordinates` and `Glued where …` with f, g. The option stays, off by default, and
  only controls text under P's picture (not under Σ's):
  - a corner (maximal cone): `cone(ρ₂, ρ₃): ℂ[x₂/x₁, 1/x₁]`, the minimal generators of the dual cone, in dimension 2
    counterclockwise; more than 6: `cone(…): 8 minimal generators`.
  - a face of codimension 1 in Σ (a side of P): one such line for each of the two charts, then `Glued where x₁ ≠ 0.`,
    the function of the primitive vector of τ^⊥ (sign: first nonzero coefficient positive).
  - other faces: nothing.
- This holds for every dimension, smooth or not. Values to test:
  - P²: ℂ[x₁, x₂], ℂ[x₂/x₁, 1/x₁], ℂ[1/x₂, x₁/x₂]; glued along ρ₁: x₂ ≠ 0, ρ₂: x₁ ≠ 0, ρ₃: x₁/x₂ ≠ 0.
  - P(1,1,2): ℂ[x₁, x₂], ℂ[x₂/x₁², 1/x₁], ℂ[1/x₂, x₁/x₂, x₁²/x₂]; along ρ₃: x₁²/x₂ ≠ 0.
- The lines must stay on separate lines and must not cover the picture on 1280x720 or 390x740.

## F. The `x` next to a ray in Modify (item 16)

It deletes the whole cone today. It deletes only that ray (title and aria-label `Delete v₁`), without a confirmation.

## G. Lessons

General: `cone` means every cone of the fan. Every new sentence below is final text; `Click` stands for `activate()`.
Two lines mean two lines in the bar. The formulas must be typeset (`toricMath` in the catalogue).

### G1. Toric varieties

- Result card instruction: `Click any cone: a region, a ray or the origin.`
- Step 3 done: `Seven cones that fit together: 3 regions, 3 rays and the origin. Press Next.`
- Steps 6, 7, 8 (Orbit, Closure, Chart) share one rule: **click any two different cones of Σ** (or the matching faces of
  P). Clicking the same one again changes nothing. After the second, Next is ready and further clicks keep changing
  the first line. No ring around the origin any more, no order of kinds.
  - Prompt: `Click any cone of Σ: a region, a ray or the origin.`; step 6 with both pictures visible adds ` Watch P.`
  - After one: the fact, then ` Now click another cone.` After two: the fact, new line, the summary, ` Press Next.`

| | region | ray | origin | summary |
|---|---|---|---|---|
| Orbit | This corner of P has dimension 0: the orbit is a point. | This side of P has dimension 1: the orbit is ℂ*. | The inside of P has dimension 2: the orbit is (ℂ*)². | Dimension k in P, codimension k in Σ: the orbit is (ℂ*)ᵏ. |
| Closure | A point is already closed. | The closure adds both ends: this is a P¹. | The closure is all of P². | The closure adds the boundary of the face in P. |
| Chart | This corner of P has the chart ℂ². | This side of P has the chart ℂ × ℂ*. | The inside of P has the chart (ℂ*)². | The three corner charts ℂ² cover all of P². |

- Step 9: `One corner chart is not ℂ² now. Find its region in Σ.` A smooth region: `This chart is ℂ². Try another region.`
  A ray: `That is a ray. Click a region of Σ.` The origin: `That is the origin. Click a region of Σ.` Done text as now.

### G2. Dual cones

- u → v, m → u everywhere (`σ now has two rays, v₁ and v₂.`, …).
- The ray step: **both rays**, any order.
  - `Click a ray of σ.` (phone: `Tap a side of σ∨.`)
  - After one: `The dual of v₁ is the half-plane ⟨u, v₁⟩ ≥ 0, edge included. Now click the other ray.`
  - The origin: `The dual of the origin is the whole plane. Now click a ray.` All of σ: `The dual of all of σ is σ∨. Now click a ray.`
    (`the other ray` if one is done). These are facts, not errors: they stay until the next click.
  - Done: `σ∨ = { u ∈ ℝ² | ⟨u, v⟩ ≥ 0 for all v ∈ σ }`, new line, `It is where the two half-planes overlap. Press Next.`
- The last step: see G4.

### G3. Affine charts (6 steps → 5)

The lesson starts with σ = cone(e₁, e₂) and σ∨ side by side as now, without hiding anything behind the user's back.

1. `Tick Lattice points.` → `The dots are σ∨ ∩ N*, where N* = ℤe₁* ⊕ ℤe₂* is the lattice of σ∨. Press Next.`
2. `Click a lattice point of σ∨.` After every point: `The point 3e₁* + 2e₂* represents the basis element x₁³x₂².` After the first
   ` Now click another point.`; from the second different one a new line
   `ℂ[σ∨ ∩ N*] is the ring of all sums of basis elements, like 5 + 2x₁ − x₁³x₂². Here it is ℂ[x₁, x₂], so the chart is ℂ². Press Next.`
   The origin counts: `The point 0 represents the basis element 1.`
3. Preset singular simplicial → `Now three points are needed: x₁²/x₂, x₁ and x₂ are the minimal generators. Press Next.`
4. The dashed circle at (2, 0) → `2e₁* = e₁* + e₁* = (2e₁* − e₂*) + e₂*, so x₁ · x₁ = (x₁²/x₂) · x₂.`, new line,
   `Call the generators z₁, z₂, z₃: z₂² = z₁z₃. Press Next.`
5. The matrix, see G4.

Result card: `Each lattice point of σ∨ represents a basis element. ✨`, `Click a lattice point.`; its picture has Lattice points on.
Show me how: steps 4 and 5.

### G4. The matrix step (last step of Dual cones and of Affine charts)

One rule for both. **Any other cone counts**, not one fixed matrix.

- Prompt: `Set the 2 in v₂ to 1, or try your own numbers.` (Dual cones), `Set the 2 in v₂ to 3, or try your own numbers.` (Affine charts).
  Once a number differs: `Press apply manual.`
- Done as soon as the applied cone differs from the one at the start of the step and σ∨ has a chart (σ pointed and of
  full dimension). The step stays done while the user goes on trying other cones, and the text follows.
- Dual cones: `angleText` as now. Affine charts, by the number of relations: 0 `Now no relation is left: the chart is ℂ². ✨`,
  1 `Now z₁z₃ = z₂³: each cone has its own ring. ✨` (the actual relation), more
  `Now 4 generators and 3 relations: each cone has its own ring. ✨`
- Applied, but the cone is the same (the user typed (2, 0) for (1, 0)), before or after completion:
  `(2, 0) and (1, 0) span the same ray, so σ is the same.` with the actual numbers if that is cheap, otherwise
  `A multiple spans the same ray, so σ is the same.`
- Not a pointed cone of full dimension: `Give σ two rays that are not on one line.`

### G5. What is lit in σ · Modify (item 16)

One white block per step, and everything white is usable:

- steps that choose a preset: only the row `preset` (label, menu, apply) as one block. Dual cones step 2: first the row
  Dimension, then, when it is set, the row preset.
- the matrix step: one block from the row e_1 to the row of buttons (numbers, status, apply manual, add ray column). Not
  the names, the `x`, `manual input / import / targets` or the preset.
- the two pictures stay lit as now.

### G6. Gluing charts (5 steps → 4)

1. `Set Click shows to Chart.`, then `Tick Coordinates.` → `Every chart is written in the same x₁ and x₂, as in Affine charts. Press Next.`
2. Two different corners. `Click a corner of P.` → `The chart of this corner is ℂ² with the coordinates x₂/x₁ and 1/x₁. Now click another corner.`
   → the same sentence for the new corner, new line, `Every chart of P² is ℂ², with its own two coordinates. Press Next.`
3. Two different sides. `Click a side of P.` → `This side is where two charts overlap: x₁ ≠ 0. Now click another side.` → the same for the new
   side, new line, `The same function has the same name in both charts: that is the gluing. Press Next.`
4. `Set fan preset to weighted P(1,1,2).`, `Click a corner or a side of P.` Any one whose text contains a square →
   `Now x₁² appears: a different variety. ✨`; the corner ℂ[x₁, x₂] → `This chart is still ℂ[x₁, x₂]. Try another one.`

A wrong kind of face: `That is a side. Click a corner of P.` and so on, as now. The texts take their formulas from the product
function of E, not from a second table. Show me how: steps 2–4. Result card as now, with a side chosen.
Remove `f`, `g` from the catalogue page texts if they occur there.

## H. Tests

Update the existing tests and remove what tested deleted behaviour. New checks, short:

- math: Laurent monomials as fractions; the charts and gluing functions of E (P², P(1,1,2), P³, one fan where both ends
  of a wall are singular); τ∨ for a ray, the origin and σ; side of cone, dual, dual of dual, polytope, variety.
- `fitsFrame`: P and σ∨ only in F*, Σ and σ only in F, a point in both; turning Σ in dimension 3 leaves P's frame alone.
- pictures: after clicking v₁, σ∨ is not faded, the half-plane outside σ∨ is tinted, the boundary is drawn on both sides
  of the origin, both origins are filled; after clicking the origin everything is tinted.
- lessons: `math_workspace_tutorial_toric_ui_test.js` for all four lessons with other choices than the shown ones: two
  regions in step 6, ray then origin, the same cone twice (not done), (1, 4) and (2, 3) as v₂, (2, 0) as v₁, parallel rays.

Run (each needs a browser; at most 3 at a time):

```
node js/build_math_workspace_native_editors.mjs && node js/build_math_workspace_native_editors.mjs --check
node js/math_workspace_slicing_test.js
node js/math_workspace_objects_test.js
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_tutorial_toric_ui_test.js --lesson=toric|dual-cones|affine-charts|gluing-charts --viewport=1280x720 (and 390x740)
node js/math_workspace_slicing_ui_test.js --toric   (and --layers)
node js/calculator_input_drafts_test.js
```

If your sandbox cannot start a browser, say which tests did not run; do not work around it.

Cache queries: every changed script and stylesheet gets `?v=20261228-toric-notation-1` in `math_workspace.html` and
`math_workspace_tutorials.html`.

## Report

Write the full report to `2026-12-28-toric-notation-and-gluing.md.report.md`: what changed per section A–G, net lines
(product / catalogue / tests), test results, anything done differently and why, anything left out.

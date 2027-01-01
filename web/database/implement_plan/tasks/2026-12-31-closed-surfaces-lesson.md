# Closed surfaces: new geodesic solver and a new lesson

Status (2026-12-31): the user has settled the solver, the dragging and the cusp inset. The split into
lessons is agreed. The user gave the go-ahead to implement on 2026-12-31 ("可以把教程实现了"), together with 2026-12-31-mosaic-slimming.md. Details of
the billiards and the universal cover lesson that were not discussed: take the simplest way and list them for the user. No commit.

## Request (2026-12-31)
A new tutorial for `math_workspace_tutorials.html`: make simple closed surfaces, read their basic data, draw their
homology classes and the shortest geodesics (by gradient descent). The geodesic code misbehaves when a curve passes
a cusp (cone point); that part may be rewritten. GPT Astra does most of the work.

## Finding
Reproduced with `mosaic-homology` → show basis → relax basis cords:
- torus, Klein bottle, projective plane (4 × 4 squares): fine.
- genus 2 (6 × 6 squares, upper right 2 × 2 removed, opposite sides glued; one cone point of angle 6π): the loops get
  jagged at the cone point and are still not settled after about 6 s.

## Part 1. Solver (settled)
Replace the particle / spring / portal solver by a curve-shortening flow:
- The loop is a cyclic list of points (tile, x, y); neighbours are at most 1/8 of a tile side apart.
- One sweep moves every point to the midpoint of the geodesic between its two neighbours. This is gradient descent
  for the energy Σ d².
- Requirement from the user (2026-12-31): a loop passes a cusp smoothly, with no corner. A neighbourhood of a cusp is a
  disc, so the metric is smoothed there.
- Near a cusp of angle Θ = 2πβ use the disc coordinate w = (r^(1/β), θ/β). Inside radius ρ the cone is replaced by a disc of
  constant curvature that joins the flat metric C¹: scale c/(1 − k|w|²) with k s² = (β − 1)/(β + 1), s = ρ^(1/β),
  c = β s^(β−1) (1 − k s²). It is hyperbolic for β > 1, spherical for β < 1 and the flat metric for β = 1.
- Step for a point with neighbours A, B in w: (A + B)/2 + ½ Γ ((B − A)/2)², where Γ = 2k w̄/(1 − k|w|²) inside the disc.
- Boundary corners are real obstacles and keep the plain rule (chord, or through the corner).

Prototype on the failing genus 2 surface, ρ = 0.35 tile sides, 16 points per side: the largest turning angle falls from 90° at the start
to at most 6° for the loop through the cusp and 14° for the other one in the sampled frames (sweeps 240 and 1200); at the end 0° and 2.3°.
Lengths: 4.000, and 2.609 for the loop through the cusp (2 in the unsmoothed metric; the disc adds length).

Second prototype, starting from the product's own H₁ basis: torus, torus with cusps (4π and four 1.5π), Klein bottle, projective plane (two
cusps π), genus 2 (6π), genus 3 (10π), non-orientable with k = 3 (5π, two 1.5π), genus 2 from 9 hexagons (28π/3 and five 4π/3). Every loop
settles, none has a corner at a cusp, and `BackgroundHomology.classifyChain` gives the same class at the start and at the end.
- Choose the lift of a neighbour by the flat cone distance, not by the distance in w: at large angles w picks the wrong corner.
- If the point and both neighbours lie outside the disc, use the exact flat midpoint. In every other case, also when the three points lie on
  both sides of the rim, use the formula with Γ; for a point outside the disc Γ = (β − 1)/w.
- Value and slope of the scale match at the rim (checked for nine angles from π/2 to 10π), and 1 − k|w|² stays above 0.3 in the disc.
- Why the star of the nearest corner is enough: it contains the ball of radius 1/2 around the point, on squares and on hexagons, and
  neighbours are never further apart than 0.11.
- The length can rise a little where points cross the rim of the disc (largest rise seen: 0.0009 tile sides). Do not test for strict descent.
- The product refuses a basis element that is not one simple circuit (Klein bottle t1, k = 3 t1). Euler circuits remove this limit.
- Over-relaxation (factor 1.8, points updated one after the other) in the late phase settles all loops of a surface in at most 2.5 s, checks included.
Not tried: surfaces with boundary, boards larger than 6 × 6.

### Replacing the old code (survey by Astra, 2026-12-31; line numbers of js/math_workspace/sources/js/mosaic_calculator.js)
- The old solver is lines 17183-23044, about 5800 lines, 186 functions. Keep hasVisibleHomologyGenerators, mainCanvasRenderMetrics and
  drawBackgroundHomologyChain.
- The new solver must offer: setBackgroundHomologyCordMode, resetBackgroundHomologyCords, drawBackgroundHomologyCords and
  begin/move/finishBackgroundHomologyCordDrag. Nothing of the solver is saved or exported.
- The other callers belong to the two experimental panels (mosaic-local-geometry, mosaic-homology-cords) and go with them: registration in
  js/math_workspace_mosaic.js, mosaic_panels.mjs, js/math_workspace_objects.js, the cards in the HTML, and their tests.
- The standalone copy js/mosaic_calculator.js (lines 18996-24860) is identical in this range, so it has the same fault. Open: fix it there too?

## Dragging (settled: the user tried the prototype)
- The grabbed point follows the pointer; the rest of the loop keeps shortening like a rubber band. On release the loop slides back.
- When the pointer crosses a glued side, the point goes on at the partner side. An isometry carries the pointer along, so moving back
  brings the point back under the pointer. While the hand is outside the board, the point is therefore not under it.
- A loop can also be dragged in the cusp inset, straight across the cusp. A click on another cusp of the board shows that one.
- Per frame the point moves in steps of 0.03 sides; only 10 neighbours on each side are updated in a step, then 14 full sweeps. Points are
  added at gaps above 1.3/12; a point is removed when its two gaps add up to less than 0.8/12. Mouse test in Edge: 60 frames per second on genus 2, genus 3, torus, Klein bottle.
- About 250 random drags on the eight surfaces (hexagons included) and 100 on a torus with a cusp of angle π/2: the homology class never
  changed, neither while the loop was held nor after the release.
- With cusps below 2π a class can have several closed geodesics, so a loop may settle at another length after a drag (torus with cusps).

## Cusp inset (approved by the user, 2026-12-31)
A small picture beside the board shows the disc around a cusp: the loops, the sectors of the tiles and the smoothed part. In the tile picture
the surroundings of a cusp are split over several corners; the inset shows that the loop is one smooth curve there. No inset without a cusp.

Limits to state correctly in the copy: the result is a shortest loop in its free homotopy class when all cone angles are
at least 2π. It need not be the shortest loop in its homology class.

## Part 2. Lesson (English, no typing) — under discussion
Checked in the product with mouse clicks (5 × 5 squares):
- Gluing left to right takes 8 clicks (5 edges, Begin second, 1 edge, Finish), top to bottom 4 more, because the length is remembered.
- With the action Reverse arrows one click on a side turns the torus into the Klein bottle, a second click turns it back. With both pairs
  reversed the surface is the projective plane with two cusps.
- Genus 2 by hand on 4 × 4 squares is about 20 clicks, and the scripted attempt went wrong when the remembered length met a new side.

Proposed main lesson, "Closed surfaces":
1. New object → Mosaic Space S.
2. Lattice: Square.
3. Open Background Statistics beside S: a disc, Σ₀,₁.
4. Glue the left side to the right side: an annulus, two boundary components.
5. Glue the top to the bottom: the torus, genus 1, χ = 0, no boundary.
6. Reverse arrows: click any side and watch the type. Every surface the user reaches is accepted.
7. Open Cellular Homology, compute H₁ and show the basis.
8. Relax the loops to geodesics.
9. Drag a loop and let go.

Proposed postscript, "A surface of genus 2": starts from the glued surface with one cusp of angle 6π. Read the statistics, relax the basis,
then drag a loop across the cusp in the inset.

### Change of plan by the user (2026-12-31), replaces the split above
- The main lesson teaches gluing only.
- Geodesics are taught in a postscript. There the user may also draw a closed curve, watch it shrink and read which homology class it
  represents. This needs a product change.
- Further postscripts: billiards on a closed surface, and the universal cover. The user expects both to exist in part in the product.

- The universal cover lesson uses the Poincaré Disk panel (user, 2026-12-31). The panel Universal Cover (experimental) is to be removed, see
  2026-12-31-mosaic-slimming.md; no light view in the workspace. The disc needs an orientable surface with χ < 0, so the lesson uses genus 2.

Tried in the workspace so far (square torus, Klein bottle, genus 2):
- Universal Cover, view "Tile exploration": select, click a start tile, then click near an edge of the current tile or use the arrow keys.
  Works on all three. A click on the empty place beside the tile does nothing. Fourteen smoke controls stand above the picture.
- Universal Cover, view "Complete interior": after 9 s the picture still showed the old tiles. Not yet clear whether it needs Play.
- Poincaré Disk: draws the tiling for genus 2; refuses the torus (χ ≥ 0) and the Klein bottle (orientable surfaces only).

### Lessons (split agreed by the user, 2026-12-31; the details are settled one lesson at a time)
Main lesson "Closed surfaces": steps 1-6 of the first proposal (New Mosaic Space, Square, Statistics, glue left to right, glue top to bottom,
Reverse arrows), then two more steps (user, 2026-12-31): 7. back on the torus remove one tile; 8. glue the opposite sides of the hole: genus 2,
χ = −2, one cusp. No homology. The Geodesics lesson goes on with this surface.

Postscript 1 "Geodesics", goes on with the genus 2 surface of the main lesson:
1. Compute H₁ and show the basis. 2. Relax the loops to geodesics. 3. Drag a loop across the cusp in the inset.
4. Draw a closed curve of your own; it shrinks. 5. Read its class in the basis.
Product: new solver, dragging, cusp inset, freehand closed curve (input of the one-stroke knot, then BackgroundHomology.classifyArcLoop).

Postscript 2 "Billiards on a closed surface", starts from the torus:
1. Place the ball, choose a direction, Play: no boundary, so the ball never bounces. 2. Reverse arrows: on the Klein bottle the trail changes
colour each time the ball crosses the reversed side. 3. Pause.
Product: put the ball row back (mosaic_panels.mjs removes background-billiard-row, the Space drops the field billiard). Open: a ball that hits a cusp exactly.

Postscript 3 "The universal cover", starts from genus 2, after postscript 2:
1. Open Poincaré Disk. 2. Choose Complete interior. 3. Play the ball: its path is lifted to the disc. 4. Follow ball, then drag the disc.

### Geodesics lesson in detail (proposal, 2026-12-31)
Genus 2 by hand, checked with mouse clicks: on the 5 × 5 torus of the main lesson remove one tile, glue left to right and top to bottom of the hole.
9 clicks; genus 2, χ = −2, one cusp of angle 6π. The solver was tried on the same surface with a 2 × 2 hole; the 1 × 1 hole is still to be tested.
Product fault on the way: the remembered side length (5) does not fit the hole, and gluing fails without a word. The length should fall back
to 1 when the remembered one does not fit.

Steps (continues in the workspace of the main lesson, surface of genus 2):
1. Open Cellular Homology and compute H₁. Done text: H₁ = ℤ⁴, four loops.
2. Tick Relax: the four loops shrink to closed geodesics.
3. Drag the loop in the cusp inset across the cusp, let go.
4. Press Draw a loop, draw a closed curve. It shrinks; the line below reads its class, for example a₁ + a₂.
5. Draw a loop once around the hole. Its class is 0, but it does not shrink to a point.
Drawing: at a glued side the line goes on at the partner side, as in dragging; the user may lift the pen and go on from its tip; back at the
start point the loop closes. A contractible loop shrinks to a point and disappears, with the text "class 0, contractible".

Panel after the change: Compute H₁, Show basis, Relax, Draw a loop, Reset. Removed: trace a background loop, undo, clear, identify closed circle,
next edge reversed (tracing edge by edge). Status "Computed Z^4." becomes H₁ = ℤ⁴; the fourth colour is no longer orange.

## Tests
Every closed surface above, plus hexagonal tiles and a surface with boundary: final length, no corner at a cusp, energy never rises,
homology class unchanged, no point leaves the surface. Include a cusp of angle π/2, and a cusp next to a boundary corner.

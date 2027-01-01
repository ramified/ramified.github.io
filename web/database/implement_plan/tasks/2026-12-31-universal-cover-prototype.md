# Prototype: the universal cover of a closed surface, 𝔻, ℂ or ℂP¹

The user approved this prototype on 2026-12-31. **Only the prototype. No product file changes, no commits.** The wishes behind it: 2026-12-31-mosaic-one-board.md, Settled 4 and 5, Open 1.
Output: implement_plan/ui_review_screens/closed-surfaces/universal-cover.html (git-ignored), one self-contained file that works from file://. Sources and tests in
implement_plan/ui_review_screens/closed-surfaces/material/cover/: cover-engine.js (no DOM, global + module.exports), cover-page.js, page template, build.js (inlines everything), test.js.
The engine should be written so that it can later move into the product. You may read, and inline at build time, js/math_workspace/sources/js/mosaic_hyperbolic_metric.js and
mosaic_poincare.js. Never read or write web/database/archive. Your sandbox cannot start Edge; the main session looks at the page.

## What is wrong with the present disc
Grey regions near the rim where no copies were computed (development stops at hyperbolic radius 5 round an old centre). Blank canvas while a new neighbourhood is computed. Textures of the board,
warped triangle by triangle, repainted in slices. Non-orientable S is refused, although its universal cover is fine.

## Engine
1. Input: {lattice:'square'|'hexagonal', tiles:[{index, links:[{index,dir,sameDirection}|null]}]}, as in hyperbolicMetricSurfaceSnapshot (workspace mosaic_calculator.js, near line 5408). Only closed
   connected surfaces. K = sign of χ decides: −1 → 𝔻, 0 → ℂ, +1 → ℂP¹.
2. Metric of constant curvature K in the conformal class, cone points smooth (angle 2π at every vertex), on the mesh of buildMesh.
   - K = −1: the existing discrete solver. The metric is intrinsic, so non-orientable S needs no special case.
   - K = 0: discrete conformal equivalence, l = l₀·exp((u_i+u_j)/2), all angle sums 2π, Newton with the cotangent Laplacian, sum u = 0. With no cusps u = 0 is the exact answer.
   - K = +1: conformal map to the round sphere directly. Mesh of S (sphere) or of its orientation double cover (projective plane). Start with an embedding of degree 1, for example Tutte without one
     triangle and inverse stereographic projection; then minimise the harmonic energy with cotangent weights (projected steps, renormalise to the sphere). Remove the Möbius freedom by the conformal
     barycentre: area-weighted, symmetric under the deck map. For the projective plane the deck map σ then is −1; finish by averaging f(x) and −f(σx). You may use a better method if it is as short.
3. Development in 𝔻 and ℂ: place the neighbouring triangle on the other side of the shared edge by its lengths; that gives mirrored copies for non-orientable S by itself.
   Work with **copies of tiles**, not of triangles: for every tile precompute, in its own frame, the outline (geodesic pieces through the mesh vertices of the sides) and the isometry to each
   neighbour (orientation-preserving or not). A copy is a tile index and an isometry.
4. visibleCopies(camera, size in px): breadth first from the tile under the centre of the view, always relative to the current camera, so nothing loses precision when the view travels far. Goes on until a copy
   is smaller than 1.5 px (𝔻) or outside the view (ℂ). Identify copies that are reached twice. On ℂP¹ the list is finite: 1 copy of S for the sphere, 2 for the projective plane.
5. Ball: moves with constant speed along a geodesic of this metric (hyperbolic geodesic, line, great circle). Returns tile, local position on the board and position in the cover. After crossing into another tile,
   change the frame, transform the trail with it, keep at most 1500 trail points. It can run for minutes without drift.

## Page
Left the board (canvas) as in the workspace: tiles, glued sides in the colours of the workspace board with arrows, cusps, ball and trail. Right the cover. One row of controls above: Surface (select),
Play / Pause, Restart, Recenter, Follow ball (checkbox). One status line: "χ = −2. The universal cover is the disc 𝔻." with the right space. English, no other text, workspace look (css values, not new styles).
- Click on the board: place the ball; second click: direction. Play without a ball starts one from the first tile in a direction not parallel to a side.
- Drag the cover: 𝔻 and ℂ pan by an isometry that follows the pointer; ℂP¹ turns like a ball under the finger. Dragging switches Follow ball off. Pointer events, touch-action none.
- Follow ball: the ball stays in the middle, the view does not spin (parallel transport), nothing flickers or jumps.
- Surfaces, 5 × 5 squares unless said otherwise: Sphere (left with top, right with bottom, folded at two corners), Projective plane (opposite sides, both reversed), Torus, Torus with cusps (one tile removed and its hole glued by
  adjacent sides a a⁻¹ b b⁻¹ if that gives χ = 0, otherwise another short example with χ = 0 and at least one cusp), Klein bottle, Genus 2 (5 × 5, tile 12 removed, opposite sides of the hole glued), a non-orientable surface with
  χ = −1 or −2, a hexagonal example. Check χ of each in the test.

## Drawing, by implement_plan/tasks/2026-12-28-picture-style.md
- Vectors only: the outlines of the copies, redrawn completely in every frame, in one or a few Path2D per frame. Never show an unfinished picture. Goal: at most 8 ms per frame for 𝔻 with 2000 copies.
- Paper #fffdf8. The whole disc has the colour of the tiles from rim to rim, so there is no grey region even where copies are too small to draw.
- Two main colours: teal #2f7d70 for the surface, blue #4f73c6 for ball and trail. No orange, no colour per edge in the cover.
- One copy of S (the base copy) filled #d3e5df. Sides between ordinary tiles: thin, light teal. Glued sides, the outline of the copies of S: the stronger teal line. Every line gets thinner and
  lighter with the size of its tile on the screen, so that the rim looks calm, not dark. Cusps: small points, light fill, teal outline, only where their tiles are large enough.
- Rim of the disc and outline of the sphere: teal, 1.4 px. The sphere is a solid ball: only the front half is drawn, a very light shade towards the rim. When ball or trail are behind, draw them thin and dashed.
- No mesh triangles, no debug figures.

## Test material/cover/test.js (under one minute, run it in parts side by side if needed)
χ and type of each surface; angle sums 2π to 1e-8; fan closure round every vertex; flat torus tiles are exact squares; sphere: no folded triangle, areas add up to 4π, projective plane f(σx) = −f(x); largest angle distortion on the
sphere reported; 𝔻: for 5 cameras, one of them after a walk of length 100, 2000 random points of Euclidean radius < 0.97 each lie in exactly one visible copy (tolerance on edges); ℂ the same in the view; ball: the
sequence of tiles on the board equals the sequence of copies in the cover, length 200; time of visibleCopies.

## Report
material/cover/report.md, at most 250 words: files with line counts, test output, deviations, what looks weak.

## Step 2: surfaces with boundary (added 2026-12-31 at the user's wish; start it when step 1 passes its test)
Same metric of constant curvature, boundary geodesic: target angle π at boundary vertices, corners of the board included. χ still decides:
- χ = 1, the disc: a hemisphere. χ = 0, annulus and Möbius band: a strip in ℂ. χ < 0: a convex region in 𝔻 bounded by infinitely many geodesics.
- K = −1: buildMesh already sets the target π. K = 0: the same Newton solve with target π. K = +1: glue the disc to its mirror image along the boundary, map the double to the sphere with the present
  method, symmetric under the reflection; the disc is one half, its boundary a great circle.
- A tile side without link has no neighbour; visibleCopies stops there. What lies beyond is not part of the cover: leave it paper-coloured with no lines, and give the tiles inside the cover a visibly different, very light tint,
  so that nobody takes the gap for missing work. Closed surfaces keep one look with this. Boundary: teal, 2.8 px near the centre, lighter with size like the other lines.
- Ball: reflected at the boundary, on the board and in the cover (equal angles in this metric).
- Surfaces to add: Disc (5 × 5, nothing glued), Annulus, Möbius band, Torus with a hole (one tile removed, hole open). Status line: "χ = 0. The universal cover is a strip in ℂ." and so on.
- Tests: angle π at the boundary to 1e-8; annulus without cusps: a straight strip of the right width; points of the cover lie in exactly one copy, points beyond the boundary in none; after 50 reflections the ball is still in the
  cover, equal angles at each; disc: the boundary lies on a great circle.

## Step 3: a second picture for surfaces with boundary (added 2026-12-31 at the user's wish; start it when step 2 passes its test)
Theorem behind it: a simply connected surface with boundary is 𝔻 ∪ U, U ⊂ S¹ open, unique up to Aut(𝔻). So besides the metric picture of step 2 there is the conformal one: the whole disc, the boundary of the cover on the unit circle.
- Control "Picture" with "Geodesic boundary" (default) and "Conformal". Shown only when S has a boundary; for closed S both pictures are the same.
- χ = 1: stereographic projection of the hemisphere. χ = 0: the strip ℝ × (0, h) goes to 𝔻 by the explicit map (exp, then Cayley). χ < 0: Riemann map of the convex region in 𝔻. The product has one, RiemannMap and InteriorMap in
  js/math_workspace/sources/js/mosaic_poincare_uniformization.js (inline it at build time), or a shorter method of your choice with the same accuracy.
- Do not map every point in every frame. Compute the conformal data once per surface in the form of the engine: for each tile, round its own centre, the outline as a polyline in the new disc, and the isometry of 𝔻 to each neighbour.
  Then visibleCopies, camera, dragging, Follow ball and drawing are those of 𝔻, and a camera that travels far loses no precision. Sides of S on the boundary lie on the unit circle.
- **One motion, two pictures.** The ball always moves in the metric of step 2 and is reflected at the boundary; the conformal picture shows the image of the same path. The map is conformal up to the boundary, so the angles at a reflection stay equal.
  Switching the picture keeps ball, trail, Follow ball and the tile in the middle.
- Boundary arcs on the circle: teal, 2.8 px. The rest of the circle, the limit set, is not part of the cover: 1.4 px and light. Points of the limit set that are isolated (annulus, Möbius band) need no mark.
- Status line for this picture: "χ = −1. The interior of the universal cover is the disc 𝔻, its boundary lies on the circle."
- Tests: the isometries to neighbours close up round every inner vertex (report the largest error, goal 1e-6); boundary sides at distance < 1e-6 from the circle; angles at 200 random inner points kept (report the largest error);
  annulus: the deck group is cyclic with two fixed points on the circle; the path of the ball in both pictures runs through the same sequence of copies; 2000 random points, Euclidean radius < 0.97, lie in exactly one copy.

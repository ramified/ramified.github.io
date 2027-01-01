# Closed surfaces: implementation

Go-ahead by the user on 2026-12-31. No commits. Background and reasons: 2026-12-31-closed-surfaces-lesson.md (solver, dragging, cusp inset are settled) and
2026-12-31-mosaic-slimming.md. Prototype: implement_plan/ui_review_screens/closed-surfaces/draw-a-loop.html, its source in material/pen-*.js (both ignored by git).

Rules for every part
- Read AGENTS.md. Never read or write web/database/archive. Not touched: Ramified Minigames, js/billiards, presets/, the standalone page mosaic_calculator.html
  with js/mosaic_calculator.js. "The workspace source" below means js/math_workspace/sources/js/mosaic_calculator.js and sources/mosaic_calculator.html.
- Smallest solution for the normal case. No new visual styles; reuse the existing buttons, rows and colours. No orange in pictures. Maths notation in the
  interface (ℤ⁴, a₁), never code notation.
- Slow test commands: run independent ones side by side, at most four browsers at once, about a minute each.
- The Codex sandbox cannot start Edge. Write the browser tests, say that they were not run; the main session runs them.
- Report: files with line counts, test output, deviations from this spec, open points. At most 300 words.

## Part A. Module js/math_workspace/sources/js/surface_loops.js (new files only; may run beside part B)
Port material/pen-engine.js to a readable module, browser global `SurfaceLoops` and module.exports, no DOM. `SurfaceLoops.make({lattice, rows, cols, glue})`:
- glue: Map "tile:side" → {t, s, f}. A side without entry is a boundary side; a tile without any side in `tiles` is removed. Add `tiles` to the input.
- `SurfaceLoops.fromComplex(complex)` makes that input from BackgroundHomology's complex: two sides with the same edge in complex.sideToEdge are glued,
  f = 1 when their signs agree. Check it against the board with cut edges, removed tiles and hexagons.
- Keep the behaviour of the prototype: sweep, resample, local, frame, toward, towardW, lift by flat cone distance, the constants RHO 0.35 and H1 1/12.
- New: boundary. The star of a boundary vertex is a sector 0..T that does not close up. There the metric is not smoothed; the midpoint is the flat one, and
  when the angle between the neighbours is at least π it lies on the way through the corner. Clamp over-relaxed points to the sector. `toward` stops at a
  boundary side.
- Drawing: `pen` functions from pen-build.js without DOM: start(point), stroke(pointer), closing(), close(). close() returns the curve and the list of crossed
  sides, cyclically reduced; empty list → contractible or inside one tile.
Test js/surface_loops_test.js, under one minute: the eight surfaces in material/surfaces are not in git, so build the boards in the test: torus, Klein bottle,
projective plane, genus 2 (5 × 5 with one tile removed and the hole glued), a hexagonal surface, a torus with a cusp of angle π/2, an annulus, a torus with an open hole.
Every loop of the H₁ basis settles; no point leaves its tile; class of BackgroundHomology.classifyChain unchanged; 20 seeded drags and 20 seeded pen loops
per surface keep the class; classifyArcLoop on the crossed sides agrees with classifyChain; scale and slope match at the rim. Expected lengths on
the genus 2 board: 5.000, 4.000, 4.731, 5.000; loop once around the open hole on the torus: 4.000.

## Part B. Slimming, gluing, ball, Poincaré Disk (may run beside part A)
1. Remove from the workspace source, mosaic_panels.mjs and math_workspace_mosaic.js: Sokoban, Lianliankan, Hex, billiards racks and pockets, chess and all
   other pieces, minigame preset import and export, and `presets` of the mosaic editor in build.mjs (77 embedded files). "Pieces" leaves the input modes of a
   Mosaic Diagram. Knot and dual graph drawing, vertex decorations and half-edge labels stay. The import/export fields pieces, pieceSets, sokoban, lianliankan, hex and
   billiards leave diagramFields. An old file that has them opens; they are dropped, with one line of notice where the workspace already reports import notes.
2. Remove the panel mosaic-wander and all wander code of the workspace source. A saved layout with that panel opens without it.
3. js/math_workspace_loader.js: load the knot and link data only for objects and panels that identify knots or links (Mosaic Diagram, Knot), not for a Mosaic
   Space and its panels. The knot engine reads the globals when it is asked, so they may come later. Adapt js/math_workspace_lazy_loading_ui_test.js.
4. Gluing: the remembered chain length must fall back to 1 when it does not fit at the clicked side. Test: 5 × 5 torus, remove one tile, glue the hole: 1 click for
   the tile, then side, Begin second, side, Finish, twice → genus 2, χ = −2, one cusp.
5. New property panel {id:'mosaic-billiards', label:'Billiards', owner:'mosaic-space', canvas:true}: the board with the single ball (backgroundBilliard), flat
   metric. Click a tile: the ball. Click again: its direction. Controls: Play/Pause, Restart, Clear, Speed. No rows for trail, arrow and hit markers; no red
   points at glued sides. Status in one short line. When the space changes, keep the ball and its direction if its tile still exists.
   A ball that runs into a cusp stops there with the status "The ball hit a cusp. A straight line ends there."
6. Poincaré Disk: canvas:true, so the board with the ball stands above the disc. The panel always uses "Complete interior" locally and does not change the asset.
   Controls: Play/Pause, Restart, Recenter, Follow ball, Triangle mesh. Remove from this panel: Wide, Close, Shared motion, Use discrete solver, the long
   explanations. Without a ball Play starts one from the middle of the first tile with a fixed direction that is not parallel to a side. A surface that is refused
   says in one line why ("The disc needs an orientable surface with χ < 0."). The same for the disc's ready status: no internal figures.
Build with js/math_workspace/build (npm script), bump the cache queries. Run: js/math_workspace_mosaic_test.js, js/mosaic_calculator_*test.js, js/mosaic_poincare*_test.js,
js/mosaic_complete_interior_test.js, js/background_homology_test.js, js/calculator_input_settings_coverage_test.js. Report the size of js/math_workspace_editors/mosaic.js before and after (raw, gzip).

## Part C. The solver in the Cellular Homology panel (after A and B)
1. Replace lines 17183-23044 of the old workspace source (numbers before part B) by a thin layer on SurfaceLoops with the interface named in the lesson spec under
   "Replacing the old code". Delete the panels mosaic-local-geometry and mosaic-homology-cords, their cards, state fields and tests. js/mosaic_calculator_elastic_band_test.js and
   js/mosaic_calculator_homology_test.js test the standalone page, which keeps the old solver: leave them.
2. Panel: Compute H₁, Show basis, Relax, Draw a loop, Reset, label position. Remove: trace a background loop, undo, clear, identify closed circle, next edge
   reversed, and their code. Status "H₁ = ℤ⁴" (also ℤ ⊕ ℤ/2). Generator labels a₁, a₂, …; one arrowhead on every relaxed loop at its label. The fourth colour is
   #4f73c6 instead of orange.
3. Relax starts from the cellular loops (Euler circuits, so no basis element is refused) and animates until still. A relaxed or drawn loop can be dragged on the board
   and in the cusp inset; the loop under the pointer is drawn thicker.
4. Cusp inset beside the board, below it when the panel is narrow; only when there is a cusp and a relaxed or drawn loop. A click on a cusp dot of the
   board shows that cusp. Caption "Cusp of angle 6π".
5. Draw a loop: as in the prototype. One drawn loop at a time, dark ink, no label. Texts: "Draw a closed curve.", "Go on from the white dot.", "Your loop: a₁ + a₂",
   "Your loop: 0", and when it vanishes "Your loop: 0. It shrinks to a point." Pressing Draw a loop again starts over; Reset removes the drawn loop and starts the basis anew.
   Drawing needs H₁: the button is disabled until it is computed.
6. The loops are not saved and not exported.
UI test js/math_workspace_surface_loops_ui_test.js with real mouse events: relax on genus 2, drag over a glued side and in the inset, draw a row loop, a column loop in two
strokes, a loop around the hole (class 0, stays), a small circle (vanishes); each class checked against classifyChain.

## Part D. Lessons (after C)
Read implement_plan/math_workspace_tutorial_principles.md first and follow an existing root lesson with postscripts. English only, no typing, everything by click, drag or touch.
Copy is one short line; done texts name the result; no advice.
Main lesson `closed-surfaces`, "Closed surfaces":
 1 New Mosaic Space S. 2 Lattice: Square. 3 Open Background Statistics beside S: a disc. 4 Glue the left side to the right side (5 sides, Begin second, 1 side, Finish): an
 annulus, two boundary components. 5 Glue the top to the bottom: the torus, genus 1, χ = 0. 6 Reverse arrows, click one side: the Klein bottle. 7 Click it again: the torus.
 8 Remove one tile. 9 Glue the opposite sides of the hole: genus 2, χ = −2, one cusp of angle 6π. Accept any tile in step 8 and any order in 9.
Postscript `closed-surfaces-geodesics`, "Geodesics": 1 Cellular Homology, compute H₁. 2 Relax. 3 Drag the loop in the cusp inset across the cusp, let go. 4 Draw a loop, any closed
 curve that is not contractible; the done text repeats its class. 5 Draw a loop around the hole: class 0, but it does not shrink to a point.
Postscript `closed-surfaces-billiards`, "Billiards on a closed surface": 1 open Billiards beside S, place the ball, choose a direction. 2 Play: it never bounces. 3 Reverse arrows on
 one side of S: S is no longer orientable. 4 Play: the trail changes colour when the ball crosses that side.
Postscript `closed-surfaces-cover`, "The universal cover": 1 open Poincaré Disk. 2 Play: the ball on S and its lift in the disc. 3 Tick Follow ball. 4 Drag the disc.
All three postscripts have the parent closed-surfaces and start from its genus 2 surface. Place and picture in js/math_workspace_tutorials_map.js (muted teal, no orange).
UI test js/math_workspace_tutorial_closed_surfaces_ui_test.js for all four lessons, with Back at every step. Run js/math_workspace_tutorial_input_test.js.

## 返工 (after accepting part B; do this together with part C)
Part A accepted. Part B accepted except for the two points below. Browser tests run by the main session: lazy loading, mosaic, ownership, motion, tutorials map, stable curves,
knots all pass. Two expectations in tests were wrong and are already corrected (creating an object does not replace an open unpinned Modify; "background" is no longer a mode of a diagram).
R1. At 1410 × 905 the disc lies below the board and is out of sight, so the ball and its lift are never seen together; the buttons of Billiards are cut off too. For the property panels with a board
   that this work touches (Billiards, Poincaré Disk, Cellular Homology): when the panel is at least 700 px wide, two columns, the board on the left and the card (disc or cusp inset, and the
   controls) on the right; board and disc no higher than the visible panel. Below 700 px one column as now. One CSS container rule for the three, no JavaScript.
R2. Billiards and Poincaré Disk show a green frame around the last clicked tile. No tile is selected in these panels: no frame.
Extend js/math_workspace_mosaic_motion_ui_test.js: at 1410 × 905 board, disc and Play are inside the visible panel at the same time without scrolling.

Part C notes
- Part B shifted the lines. The old block is everything from the first HomologyCord function to the last ElasticBand/HomologyLocal function; keep hasVisibleHomologyGenerators, mainCanvasRenderMetrics,
  drawBackgroundHomologyChain.
- Reference prototype for behaviour and drawing: implement_plan/ui_review_screens/closed-surfaces/draw-a-loop.html and drag-a-loop.html; pen-build.js in material/ has the page code.
- Keep the added layer small: aim at under 500 lines including the inset. Report the number of lines removed and added in the workspace source, and the size of mosaic.js again.
- The report of this part goes to implement_plan/tasks/2026-12-31-closed-surfaces-impl.partC.report.md.

## Part D notes: copy and behaviour of the lessons (final wording by the main session)
Follow the lessons `knots`, `knot-pd` and the stable curves lesson: same helpers for "New object", opening a panel from the Assets menu, pictures beside each other (pairCue). One shared
helper for "glue two sides", used by steps 4, 5 and 9 and by Back. S is the product's own name for a new Mosaic Space. Touch says "Tap" through the existing helper. Every step keeps all
of the board usable once done. Steps that ask for a surface look at the computed surface, not at the clicks: any order, any direction of gluing and any equal surface count.

Main lesson, blurb "Glue the sides of a square board and read off which surface you get."
| step | instruction | done text |
|---|---|---|
| 1 | Click New object, then choose Mosaic Space. | (as in the other lessons) |
| 2 | Set Lattice to Square. | S is a square board. |
| 3 | Open Background Statistics of S. | S is a disc: genus 0, one boundary component. |
| 4 | Set the action to Glue boundary, then: Click the five sides on the left. / Press Begin second chain. / Click a side on the right. / Press Finish. | S is an annulus: two boundary components. |
| 5 | Now glue the top to the bottom. | S is a torus: genus 1, χ = 0, no boundary. |
| 6 | Set the action to Reverse arrows and click a glued side. | names the surface reached, e.g. "S is a Klein bottle: χ = 0, not orientable." |
| 7 | Click the same side again. | S is a torus again. |
| 8 | Set the action to Remove / recover tiles and click a tile inside the board. | S is a torus with one boundary component. |
| 9 | Glue the opposite sides of the hole. | S has genus 2: χ = −2, and one cusp of angle 6π. |
finished title "Now you can glue a surface. ✨"; result title "A closed surface of genus 2."; result instruction "Reverse a pair of arrows and watch the statistics change."
Use the exact labels of the product's buttons and options in the copy, also where this table says something else. If the user glues other sides, keep what they made when the step's surface
is reached; otherwise a cue says how to undo it with the product's own control. In step 8 a corner or edge tile gives a surface without a hole to glue: ask for a tile that touches no side.
Is a torus reached in step 5 by gluing with reversed arrows? Then the cue is Reverse arrows. No step may need more than one full round of the same gesture explained twice: step 5 and 9
show one short sentence, and the ring shows the next click.

Geodesics, blurb "Shrink loops to shortest geodesics, across a cusp too."
| 1 | Open Cellular Homology of S, then press Compute H₁. | H₁(S) = ℤ⁴. |
| 2 | Press Relax. | The four loops a₁, …, a₄ are now geodesics. |
| 3 | Drag a loop across the cusp in the small picture, then let go. | It shrinks back. Its class is the same. |
| 4 | Press Draw a loop, then draw a closed curve across the board. | Your loop has the class a₁ + a₂. (the real class) |
| 5 | Press Draw a loop, then draw around the hole. | Its class is 0, but it does not shrink to a point. |
Step 3: any drag of a loop counts whose pointer passes the cusp in the inset; "It shrinks back" is only said when the loop returned to its old length, else "It settles on another geodesic of the same class."
Step 4: a loop of class 0 gets the hint "This loop has class 0. Draw one that leaves the board through a side." A pale wide band shows one possible curve. Step 5: a pale band around the hole;
done when the drawn loop has class 0 and is still there after it settled. If H₁ is another group because S was changed, the texts give the group and the number of loops that are there.

Billiards on a closed surface, blurb "Let a ball run on a surface without boundary."
| 1 | Open Billiards of S and click a tile to place the ball. | The ball waits for a direction. |
| 2 | Click another point to choose the direction, then press Play. | The ball never bounces: S has no boundary. |
| 3 | In S · Modify, set the action to Reverse arrows and click a side on the edge of the board. | S is not orientable now. |
| 4 | Press Play. | done once the ball crossed that side: The trail changes colour where the ball crosses the reversed side. |
Step 4 must be reachable for every direction: if the ball does not cross a reversed side within 10 s, the cue offers Restart with another direction. A ball that stopped at a cusp: "The ball hit a cusp. Choose another direction."

The universal cover, blurb "Lift the path of a ball to the Poincaré disc."
| 1 | Open Poincaré Disk of S. | The disc is the universal cover of S. One tile of S has infinitely many copies. |
| 2 | Press Play. | The disc shows the lift of the path on S. |
| 3 | Tick Follow ball. | The disc now moves with the ball. |
| 4 | Drag the disc. | (nothing more; last step) |
If S is not orientable or χ ≥ 0 at the start (for example after the billiards lesson), step 1 first says how to repair it: "Click the reversed side again."

## State before part D
Part C, R1 and R2 accepted; all their browser tests pass (run by the main session). For the copy: Relax and Follow ball are checkboxes ("Tick Relax."). Property panels opened in the main area at
least 700 px wide show board and card side by side; let the lessons open Cellular Homology, Billiards and Poincaré Disk in the main area. If S · Modify is needed at the same time (billiards step 3),
S · Modify stays in the side column.
One look at 390 px width: there is an empty strip of about 130 px above the board in the Cellular Homology panel. Remove it if the container rule or part B caused it; otherwise leave it.
Drawing and dragging in the lesson use the panel's own state (MosaicCalculator.__test is for tests; add a small read-only objectIO kind such as 'mosaic-loops' and 'mosaic-ball' for the lessons, and
the same for the surface's genus, χ, orientability, boundary count and cusp count if the statistics panel does not offer them yet).
The report of this part goes to implement_plan/tasks/2026-12-31-closed-surfaces-impl.partD.report.md.

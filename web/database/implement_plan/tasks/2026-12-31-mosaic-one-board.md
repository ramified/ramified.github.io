# Mosaic Space: the board only in Open; lessons adapted

> **Scope of a run that is only told to "implement this file": do Part M, the last section, and nothing else.** All earlier parts are finished. No commit, push or stash; never read or write archive/; standalone mosaic_calculator.html stays untouched.

The user chose option A of 2026-12-31-mosaic-space-panels.md on 2026-12-31 ("棋盘只留在 Open 面板吧"). That file holds the user's remarks; read it first. No commits.
**Status: approved on 2026-12-31** ("原型做好后自动加在网页上，写好教程我来验收"): put the universal cover into the product when the prototype is accepted, write the lessons, then the user reviews. No commit, no push.
Order: Part E (one board), Part G (universal cover, after the prototype), Part F (lessons). One task at a time per set of files.

## Settled in the discussion
1. The board appears only in Open (S · Mosaic Canvas). This is one rule for all panels of a space: Modify, Cellular Homology, Billiards and Poincaré Disk have no board. They keep
   buttons, options, results and pictures of their own: the cusp inset, the disc. Loops, the ball and its trail are drawn on the board in Open.

2. Click action below the board always names what a click does. Besides the four present entries it gets "Draw or drag loops" while Cellular Homology is open and "Place the ball" while
   Billiards or Poincaré Disk is open. The buttons Draw a loop (Homology) and Place ball (Billiards, Poincaré Disk) choose that entry. Loops and ball may be
   visible together; only the chosen one can be handled.

3. Opening Cellular Homology, Billiards or Poincaré Disk opens the board in the main area too, the panel in the side column. A board hidden behind another tab is brought to the front.
   A board that the user closes stays closed. No button "Open S" in the panels: it would make them too long.
4. The panel Poincaré Disk is to be called Universal Cover, and is to show ℂ and ℂP¹ too (wish of the user; how, see Open 1).
5. Follow ball must not flicker. Measured on the genus 2 board, 15 s: 20 blank phases of 82 to 212 ms, 99 of 402 frames blank; without Follow ball none. Causes in
   mosaic_poincare_view.js: (a) when the ball is 0.75 away from the centre, startIntrinsicPreview discards the drawn neighbourhood and render() clears the canvas until the new one is ready;
   (b) each camera step repaints the background in slices of 12 ms and shows the unfinished picture. Cure: compute and paint the next neighbourhood in a second buffer and swap it when finished.

## Open
1. ℂ and ℂP¹. Closed surface with χ < 0: disc, as now. χ = 0 (torus, Klein bottle): plane. Without cusps the tiles unfold exactly; with cusps one linear solve (buildFlatStiffness and pcg exist), then
   layout in the plane. χ > 0 (sphere, projective plane): conformal map to the round sphere, drawn as a ball that can be turned; no solver yet.
   The present solver refuses χ ≥ 0, hyperbolicMetricEligibility refuses non-orientable surfaces, and the ball moves by hyperbolic formulas only. Rough estimate 400 to 600 lines without tests.
   The user agreed to a prototype page first, outside the product (2026-12-31): 2026-12-31-universal-cover-prototype.md. It also redraws the disc by the figure style guide,
   without the grey region where nothing was computed, and accepts non-orientable S.
   Surfaces with boundary are included. The user wants both pictures (2026-12-31): Geodesic boundary (hemisphere, strip, convex region in 𝔻) and Conformal (𝔻, boundary on the circle). Today's panel shows the second.
   Wish: the lesson says in one sentence how they differ. Draft: "Geodesic boundary keeps lengths, Conformal puts the boundary on the circle. Angles agree." Open: where, because the genus 2 surface of
   the lesson The universal cover is closed and both pictures are the same there. A surface with boundary is needed for this step.

"The workspace source" is js/math_workspace/sources/js/mosaic_calculator.js and sources/mosaic_calculator.html; the adapter is
js/math_workspace/build/editors/mosaic_panels.mjs.

Rules
- Read AGENTS.md and implement_plan/math_workspace_tutorial_principles.md; for number fields also implement_plan/input_editing_principles.md.
- Never read or write web/database/archive. Do not touch Ramified Minigames, js/billiards, presets/, the standalone mosaic_calculator.html and js/mosaic_calculator.js.
- Smallest solution for the normal case; delete what becomes unused. No new visual styles: reuse field(), workspace-control and the existing rows.
- The working tree has uncommitted work of the same feature. Keep it. git diff shows it.
- Your sandbox cannot start Edge. Update the browser tests, say they were not run; the main session runs them. Run node tests side by side.
- Build: cd js/math_workspace/build && node build.mjs, then node build.mjs --check. Bump the cache queries of changed page scripts.
- Report to the file named in the task, at most 300 words: files with line counts, test output, deviations, open points.

## Part E. One board
1. S · Modify (mosaic-space-input) becomes a plain form without editor and without board, like mosaic-diagram-input (js/math_workspace_objects.js, near line 1047):
   Name, Lattice (Hexagonal / Square), Boundary (Grid / Wrapped / Glued), Size (rows × cols, both 2 to 20, one row). Remove the text "Changes to this background affect …".
   Size fields keep drafts by CalculatorInputSettings.listenEditable / syncEditableValue; an incomplete number does not change the model.
2. Changing lattice or size must do to the asset what the board did (reshapeBoard, near line 2386 of the workspace source): a new lattice drops cuts and gluings; a new size keeps the tiles, removed tiles,
   cuts and gluings that still fit; a pair whose side is no longer a side of the boundary goes. One small function on the asset data in js/math_workspace_mosaic.js, tested in js/math_workspace_mosaic_test.js.
   Diagrams on the space behave as before (issues() reports a changed grid).
3. S · Mosaic Canvas (mosaic-view with a mosaic-space) is the editor of the board: pointer events on, collect() returns the space data, undo and restore work as they did in Modify.
   Below the board, always visible (not folded), the present rows in this order: Click action; Multi-edges with Begin second / Finish; Chain (length, reversed). Rows appear under the present conditions and may stand
   beside each other when the panel is wide. Nothing stands above the board: no badge "background", no lattice, boundary or size. Remove the word "on" after the Multi-edges box.
   The board uses the height that is left; at 1400 × 900 board and rows fit in the main area without scrolling, in Split view too.
4. A new Mosaic Space opens its canvas in the main area and Modify in the side column, as a new Mosaic Diagram does (js/math_workspace.js createAsset, prepareAssetCreation).
5. **One session per space.** Every open panel is an editor instance with a state of its own. Loops and ball must be the same thing in the board and in the side panels, so they move out of the instance into one object
   per space and page (keyed by the asset, for example in js/math_workspace_mosaic.js): loops {basis, drawn, drawing, drag, cusp}, ball {tile, local position, direction, playing, speed, trail, …}, the chosen click action, and one
   animation loop per object. Instances draw from it and are told when it changed. Positions are kept in tile and local coordinates, never in pixels of one canvas. It is not saved in the workspace file beyond what is saved
   now, and must go on when a panel is closed, moved to the other column or restored. Keep it small; delete what the instances no longer need. A change of the surface resets loops and ball as it does now.
6. Cellular Homology and Billiards have no board. Homology keeps its buttons, options, the group, the class of the loop, the lengths and the cusp inset (dragging in the inset stays). Billiards keeps
   its buttons, speed, trail and status. Loops, pen, ball and trail are drawn on S · Mosaic Canvas, and are handled there by mouse and touch as they were on the board of the panel.
7. Click action on S · Mosaic Canvas gets "Draw or drag loops" while Cellular Homology of S is open, "Place the ball" while Billiards or the cover panel is open. Draw a loop and Place ball choose the entry. Opening one of
   these panels chooses its entry too; closing it brings back the entry chosen before. The other entries go on editing the board while loops or ball are visible. Only the chosen one reacts to clicks and drags.
8. Opening Cellular Homology, Billiards or Poincaré Disk (Add panel, right-click menu, drag from the menu, the API used by the lessons) puts S · Mosaic Canvas into the main area if it is not there, or selects its tab,
   and the panel into the side column. A board the user closes stays closed; Draw a loop and Place ball bring it back, since they need it. No button "Open S".
9. Poincaré Disk is replaced in Part G. In Part E it only follows rules 7 and 8 and shares the ball; its own board goes. Seifert Surface, Hyperbolic Metric and the diagram panels stay as they are.
10. Saved workspaces: an old Modify panel of a space opens as the new form; its stored editor state is ignored. An old canvas of a space becomes editable. Old Homology or Billiards panels open without a board.
11. Tests to adapt: js/math_workspace_mosaic_test.js, _mosaic_ui_test.js, _mosaic_ownership_ui_test.js, _mosaic_motion_ui_test.js, _lazy_loading_ui_test.js, _input_panels_ui_test.js if it lists kinds with a picture in Modify.
    Add to the mosaic UI test: no canvas in Modify, Homology, Billiards; gluing by real clicks on the canvas changes the asset; the lattice select in Modify changes the board; opening Homology on S alone opens the board; a loop is drawn and
    dragged on the board while Homology shows its class; the ball placed on the board plays by the button in Billiards; Homology and Billiards open together, only the chosen action reacts.
    The lessons are not part of E: js/math_workspace_tutorial_*  will fail until F and stay untouched.

## Part G. Universal Cover in the product (after Part E)
The prototype is accepted (main session, in a browser: 12 surfaces and both pictures at 60 frames per second, slowest frame 20 ms, dragging, 390 × 740). It is the reference for look and behaviour:
implement_plan/ui_review_screens/closed-surfaces/universal-cover.html, sources in material/cover/ (cover-engine.js, cover-page.js, test.js, build.js).
1. Move the engine to js/math_workspace/sources/js/mosaic_universal_cover.js and the drawing of the cover to the workspace source of the panel; the prototype folder stays as it is. Keep what the prototype can do, drop its board
   drawing and its examples (the examples may live in the test). Its test becomes js/math_workspace_universal_cover_test.js, under 30 s.
2. Panel "Universal Cover", id mosaic-poincare kept so that saved workspaces open. For every connected S: 𝔻, ℂ, ℂP¹ (sphere), with boundary, orientable or not, square and hexagonal, boundary modes Grid, Wrapped and Glued.
   S not connected: one short line "S is not connected." in place of the picture.
3. Controls: Play / Pause, Place ball, Restart, Recenter, Follow ball, Picture (Geodesic boundary, Conformal; only when S has a boundary), the status line. They sit below the picture as in the other panels, with the
   workspace controls. The picture uses the width of the panel and works in a side column 300 px wide. Follow ball is on at the start. No other button, no debug figure.
4. The ball is the one of the session (Part E, item 5). Billiards moves it straight in the flat tiles, Universal Cover along geodesics of the constant curvature metric; the panel whose Play was pressed last decides.
   The cover shows the lift of the path in either case: the lift is found by following the tiles, also for the flat motion. Placing the ball on the board places it in the cover at the base copy.
   At a cusp the flat motion stops as now; the motion of the cover passes it, since the metric is smooth there.
5. The metric is computed outside the frame loop, in the worker that exists for the hyperbolic metric or in one like it, so that typing and dragging never wait. The last picture stays until the next one is ready; at the first
   opening the status line says "Computing …". No blank frames afterwards. A change of the surface keeps the panel and starts again from the base copy.
6. Improve on the prototype: (a) with Geodesic boundary and χ < 0 draw the whole circle of 𝔻 as a light line of 1 px, so that one sees the convex region inside the disc; (b) the path on the board shows small kinks on sphere, disc and near
   cusps, because the metric is linear on coarse triangles: use a finer mesh where the board is small, as far as the solution stays under 1 s for 5 × 5 and under 4 s for 20 × 20; say which times you measured.
7. Delete from the workspace sources and bundles what nothing uses any more: mosaic_poincare_view.js, mosaic_poincare_uniformization.js, mosaic_complete_interior.js, mosaic_intrinsic_metric.js, mosaic_poincare.js, their code in
   mosaic_calculator.js, their styles, markup and tests. The panel Hyperbolic Metric (experimental) stays. Files that the standalone pages use stay for these. Check with grep before each deletion; list what was deleted and the bundle size
   before and after.
8. Labels, menus, search words, help and i18n entries of the workspace say Universal Cover instead of Poincaré Disk; "Poincaré disk" stays a search word if the menu has such words. The lessons are changed in Part F.
9. objectIO for the lessons: mosaic-ball also answers for this panel {placed, aimed, playing, ready, follow, picture, space:'disc'|'plane'|'sphere'|'strip'|'region'|'hemisphere', pan}. mosaic-checkpoint and mosaic-resume keep the camera and the ball.
10. Browser tests: adapt those that open mosaic-poincare. New checks: torus shows the plane, genus 2 the disc, the sphere the ball picture; Picture appears after a tile was removed; dragging turns Follow ball off; 10 s of play with Follow ball
    on have no blank frame (count of transparent or paper-only centres is 0); the ball placed on the board appears in the cover; closing and reopening the panel works.

11. Two leftovers of Part E, seen by the main session: in S · Modify the × between the two size fields stands higher than the numbers; in Billiards the Trail slider is blue, the Speed slider teal (both should have the
    accent colour of the workspace).

## Part F. Lessons (after E and G; surfaceLessons() in js/math_workspace_tutorial_catalog.js)
Panels: board = mosaic-view in the main area; Modify, Background Statistics, Cellular Homology, Billiards and Universal Cover in the side column. No "Press ↗", no Split view, no Single view is needed anywhere.
The board and the panel of the step must be visible together; if the canvas tab is hidden, the cue is that tab; if the board was closed, the cue opens S · Mosaic Canvas.
Main lesson
- Step 1 as now, board lit in the main area. Step 2: Set Lattice to Square, in S · Modify; board and form lit.
- Step 3: open Background Statistics of S. It stays where it opens.
- Steps 4 to 9: light the whole content of the board panel, the board and all rows below it, Chain too, and the statistics rows. Lit controls are usable, Chain length and reversed included.
- Step 4, before the first click: "Click the five sides on the left, or set length to 5 and click the circled side." (left, right … as computed now). Length 5 and one click is a
  full first chain; go on with Begin second. If the start is wrong, so that the chain runs around a corner, the cue names a click that leads back; check all 20 starts with length 5 in the node test.
- Step 6: "Set Click action to Reverse arrows." then "Click a side to reverse its arrows." Step 7: "Click the same side again."
- Step 9: first cue "Turn off Multi-edges: then two clicks glue a pair." on the box; then "Click a side of the hole." and "Click the opposite side.". Whoever leaves the box on and starts a
  chain is led along the present chain path; that also completes the step. mosaic-surface must report the single pending side. Goals other than the hole still need Multi-edges on.
Show me the result
- The torus: 5 × 5, two pairs of opposite sides, no hole. resultTitle "A torus.", resultInstruction "Set Click action to Reverse arrows, then click a side."
- Layout: Assets on the left, S · Mosaic Canvas in the middle, Background Statistics in the side column above Import / Export. S · Modify is not opened. Do not preset Click action.
- Show me how: step 1 as step 6 of the lesson, done text "S is a Klein bottle: χ = 0, not orientable."; step 2 "Click the same side again.", done "S is a torus again."
Postscripts
- They need genus 2. prepare(): when S is missing, not square, or has no hole or no cusp, it gets the genus 2 example (also when the learner comes from the torus of the result page).
  Otherwise they keep the learner's surface. No message "Reset to bring back the example." remains reachable there.
- Start layout from the catalogue: S · Mosaic Canvas in the main area; no Modify, no statistics unless a step uses them.
- Geodesics: loops are drawn and dragged on the board; class, lengths and cusp inset in the panel. Both lit.
- Billiards: step 3 (reverse a side) happens on the same board: set Click action to Reverse arrows, click; step 4 back to the ball. Cues name Click action where it must be changed.
- The universal cover: panel Universal Cover. Texts say "disc 𝔻" only where the disc is meant. The board shows the ball, the panel its lift. Two new steps at the end, since the user wants the two pictures explained:
  (a) "Set Click action to Add / remove tiles" (the real label), "Click a tile to remove it.", done "S has a boundary now, so its universal cover has one too.";
  (b) "Set Picture to Conformal.", done "Geodesic boundary keeps lengths. Conformal puts the boundary on the circle." Skip and Back as everywhere.
- done, Back, Skip and the snapshots work as before.
Tests: js/math_workspace_tutorial_input_test.js (closedSurfaceProgress and the result layout), js/math_workspace_tutorial_closed_surfaces_ui_test.js for the new panels with real clicks: length 5 with one click
in step 4 at one viewport, five clicks at the others; step 9 with Multi-edges off, and once with it on; the result page with Show me how; a postscript started from the result page.
Notes for Part F after E and G were accepted in the browser
- objectIO: mosaic-ball, mosaic-loops, mosaic-surface, mosaic-geometry, mosaic-checkpoint, mosaic-resume, mosaic-example-loop, mosaic-example-ball; the board is the mosaic-view panel (location main). Read partE and partG reports.
- The title of the panel is Universal Cover, so titles[cover] and the search text in Add panel change. Element ids of the panel: cover-canvas, cover-play, cover-place, cover-restart, cover-recenter, cover-follow, and the Picture select.
- The path in the lesson The universal cover: the ball is placed on the board (main area), the cover beside it shows the lift. Step "Drag the disc" stays, it turns Follow ball off.
- Two leftovers of the product, same build: (a) the ball and its trail on the board are black and bright blue, in the cover #4f73c6: use #4f73c6 for both on the board, the arrow of the direction too; (b) in Universal Cover the label
  Picture stands higher than the middle of its select.
- At 390 × 740 and 820 × 1180 the side column stands below the board: use the scroll cues that exist, never scroll automatically.
- Lesson texts name what is there: no "beside", "on the right", since the layout depends on the width.

## After Part F
- Done by the main session on 2027-01-01: in Universal Cover the dark copy of S is the one that holds the ball (visibleCopies takes the ball); test in js/math_workspace_universal_cover_test.js.
- Decided by the user on 2027-01-01: the motion follows Picture, and the lesson introduces the two metrics (Part H).

## Part H. The motion follows Picture; the two metrics in the lesson
S with boundary has two metrics of the same conformal class. **Geodesic boundary**: constant curvature, the boundary is a geodesic at finite distance. **Conformal**: the complete hyperbolic metric of the interior, the standard metric of 𝔻,
the boundary is infinitely far away. Closed S: nothing changes.
Product
1. Picture = Geodesic boundary: the ball moves as now and is reflected. Picture = Conformal: the ball moves with constant speed along geodesics of the complete metric: in the disc an arc orthogonal to the circle. It is never reflected.
   This replaces "one motion, two pictures" of the prototype. On the board the ball is shown at the matching point (inverse of the chart of its tile); ball and trail go to the session as now.
2. Changing Picture while the ball exists: it goes on from its present point in its present direction (the map is conformal, so the direction on the board is the same) with the other motion, playing or paused as before; the trail so far
   stays. A ball exactly on the boundary is moved inside by a hair. Restart starts again from the launch point with the motion of the present Picture.
3. Same apparent speed in both where the ball is far from the boundary: choose one constant factor; no speed control is added.
4. Most geodesics leave through a funnel: the ball comes closer and closer to one point of the boundary. Follow it as long as the arithmetic is sound; on the board it then seems to stand still. When it is nearer than 0.1 px on
   the board and nothing visible changes any more, pause, with the status line "The ball tends to the boundary and never reaches it." instead of a frozen picture that claims to play. No invented motion, no reflection.
5. Billiards (flat motion) is untouched: it reflects, and both pictures show its lift.
6. Checkpoint, resume, closing and reopening, and saved workspaces keep the motion that belongs to Picture. Delete code that only served the old rule.
7. Status lines stay short. Conformal: "χ = −1. The interior of the universal cover is the disc 𝔻." Geodesic boundary as now.
Lesson "The universal cover": steps 5 to 7 (now 7 steps); one or two short sentences each
5. As now: Click action, remove a tile. Done: "S has a boundary now. Picture shows the metric in which it is a geodesic."
6. New. "Press Play.", then while it runs "Wait until the ball reaches the boundary.". Done at the first reflection: "The boundary is at finite distance, so the ball bounces.". Measure how long it takes from the default launch for every tile
   that a learner can remove from the example; where it takes more than 8 s, the cue proposes Place ball and a direction towards the hole. Never place or steer the ball for the learner, never change the speed.
   A learner who chose Conformal already is led back to Geodesic boundary first.
7. "Set Picture to Conformal." Done: "Both metrics have curvature −1 and the same angles. Here the boundary is infinitely far away, so the ball never reaches it.". The ball goes on moving after the step is done. If it was paused, that is fine.
Back, Skip, snapshots and wrong paths as in the other steps.
Tests: js/math_workspace_universal_cover_test.js: geodesic in the disc (distance to the exact arc < 1e-6 over length 10), constant speed, no reflection for 200 random launches on each surface with boundary, direction on the board equal before and after a
change of Picture, board and cover show the same tile, the pause at the boundary. The whole file should take about 12 s on an idle machine; the block "The dark copy of S" may be made cheaper. Adapt the motion UI test (Picture changes while the
ball plays: no reflection in Conformal) and the lesson tests (input test and closed surfaces UI test).
- Part H accepted by the main session on 2027-01-01 (browser: both motions, the lesson in four viewports). Waiting for the user's review; nothing committed.

## Part I. Product: arrow, basis across the sides, homology panel, presets (approved by the user on 2027-01-01)
Sketch: implement_plan/ui_review_screens/closed-surfaces/homology-sketch.png (the order of the panel is changed by point 3).
1. **Arrow.** Universal Cover draws at the lift of the ball the same arrow as the board (same colour, similar size in px), in the direction of motion, in every model and picture, also before Play. Hidden side of the sphere: as the ball there. No arrow while the ball has no direction.
2. **Basis of H₁.** The generators are drawn as smooth closed curves through the tiles and across the glued sides, as strands in a knot mosaic: through a tile from the middle of one side to the middle of another, straight or a smooth arc; never along tile sides.
   - Choice: short loops of the dual graph, greedily, that together are an integral basis of H₁ (free part: coordinates extend to a basis of ℤ^r; torsion: a loop whose class is exactly the torsion generator). Prefer few turns and tiles not used by loops already chosen.
     One tree-cotree pass per tile with the class carried along as a cochain, O(tiles) per root. At most about 0.3 s on 20 × 20, in the worker that computes H₁. Trial code to read, not to copy: C:/Users/bbh8149/AppData/Local/Temp/claude/s/210991982728/scratchpad/dual.js and fast.js.
     If the greedy search finds no complete basis, fall back to a correct one (for example present generators pushed into the tiles); never show a set that is not a basis.
   - Two strands through the same side or tile are drawn apart where possible. Classes of drawn loops are expressed in this basis. Orientation: to the right or downwards where that makes sense.
   - The curves are the same objects that Relax shrinks. Remove the old drawing along edges and cellularLoop if nothing else uses them.
   - **Labels** a₁, a₂, … are placed automatically next to their curve: among samples of the curve take the one farthest from other curves, crossings, cusp dots, glued-side arrows and other labels; the arrow of the curve sits there too. Stable while a curve moves (no jumping from frame to frame).
     Remove Label position, its state, its handlers and its saved field (old saved data still loads).
3. **Cellular Homology panel**, from top to bottom:
   - Row: **Draw a loop** and **Relax**. Both work before Compute H₁ (only the cell complex is needed). Draw a loop pressed again while drawing cancels; a new loop replaces the old one. The button says what it does.
   - **Relax / Reset** is one button. Relax starts the gradient descent of all visible curves and the button becomes Reset; Reset puts every curve back to its shape before Relax (the basis to the chosen curves, the drawn loop as it was drawn) and the button becomes Relax.
     Disabled with no curve. A drawn loop now **keeps its shape** until Relax. Dragging a curve starts Relax, as the curve springs back. A loop drawn while the button says Reset is relaxed at once. Curves that appear later (basis computed after Relax) follow the state of the button.
   - **Compute H₁**, replaced in the same place by "H₁ = ℤ⁴" when computed; it comes back when S changes. Errors where they are now.
   - One row per curve: its name in its colour, for the drawn loop "Your loop" with its class (after Compute H₁), and its length right-aligned. "0. It shrinks to a point." as now when it vanishes.
     Before Compute H₁ there is no class: "Your loop" and its length, or "Your loop shrinks to a point.".
   - Cusp inset as now. Then Display options (the existing component) with **Show basis** only.
   - Exactly one filled button: Draw a loop before there is a loop; otherwise Compute H₁ while it is there. Removal pass afterwards; say in the report what was removed.
   - Sessions, several boards and panels of one space, checkpoint and saved workspaces keep loops, basis, relaxed or not, and drawn shape.
4. **Presets of Mosaic spaces** in Modify, first row "Preset", built like the Preset of Mosaic diagrams ("Choose a preset…", shows the matching name, goes back to it when the learner changes S). Option groups:
   Closed: Sphere, Torus, Klein bottle, Projective plane, Genus 2, Genus 2 (hexagonal), Cube 2 × 2 × 2, Cube 3 × 3 × 3.
   With boundary: Annulus, Möbius strip, Torus with a hole, Ramified cover.
   Data: sphere, torus, Klein bottle, projective plane, genus 2 and torus with a hole on 5 × 5 square boards (genus 2 = the example of the lessons); hexagonal genus 2 = `hex` of js/surface_loops_test.js; cubes, annulus (usual strip), Möbius strip and ramified cover = BACKGROUND_SPACE_PRESETS.
   Generate the data compactly where a few lines do; do not duplicate the big payloads, move them if the workspace copy of the calculator no longer needs them. Choosing a preset replaces S as changing Size does now. The standalone mosaic_calculator.html stays untouched.
5. Tests: js/surface_loops_test.js and js/math_workspace_mosaic_test.js: for every preset χ, orientability, number of boundary components, H₁; the drawn basis is an integral basis (unimodular), classes of random loops are additive; 20 × 20 within the time. Adapt js/math_workspace_surface_loops_ui_test.js,
   js/math_workspace_mosaic_ui_test.js and ownership tests to the panel: draw before compute, Relax then Reset restores the shape exactly, drag, presets. The lessons are adapted in Part J; only keep the catalog from crashing.

## Part J. Lessons and Show me the result (after Part I is accepted)
1. Lesson **Geodesics**, 5 steps, on the genus 2 surface. If the learner's surface has a cusp angle below 2π, use the example (the statement on π₁ needs nonpositive curvature).
   1 "Press Draw a loop, then draw a closed curve across the board." Done: "Your loop stays as you drew it."
   2 "Press Relax." Done when settled: "It stops at a geodesic, so it is not trivial in π₁(S)." A loop that shrinks to a point: "It shrinks to a point. Draw one that leaves the board through a side."
   3 "Press Compute H₁." Done: "H₁(S) = ℤ⁴, and your loop has the class a₁ + a₂." (the real one). The basis appears now and not earlier.
   4 "Press Draw a loop, then draw around the hole." Done when settled: "It is not trivial in π₁(S), but its class is 0."
   5 Drag a loop across the cusp, as now. Done as now.
2. **Show me the result** for the three postscripts, with the layout of the main lesson (Assets, board, one panel on the right). Geodesics: genus 2 after step 4's kind of picture: H₁, basis, one relaxed drawn loop; instruction "Drag a loop.". Billiards: the lesson's surface with a ball and a trail;
   "Press Play.". The universal cover: genus 2, ball and lift with a trail; "Press Play.". Titles name the mathematics in one short line, without advice.
3. Main lesson unchanged. Every step works by touch; Back, Skip, snapshots and wrong paths as in the other lessons. Input test and closed surfaces UI test adapted, including the three results.
- Parts I and J accepted by the main session on 2027-01-01 (browser tests, screenshots). Fixed afterwards: the cue while H₁ is computed, and the coarse trail in the result of The universal cover. Waiting for the user's review; nothing committed.

## Part K. Cusps, colours and lengths (approved by the user on 2027-01-01: "开工")
Sketches: implement_plan/ui_review_screens/closed-surfaces/cusps-sketch.png and glue-basis-sketch.png. Style: implement_plan/tasks/2026-12-28-picture-style.md.
Only the workspace copy; standalone mosaic_calculator.html and archive/ stay untouched. Smallest solution: reuse and delete before adding; report the line balance.
Files of this part: js/math_workspace/sources/js/mosaic_calculator.js, js/math_workspace/sources/mosaic_calculator.html, js/math_workspace/build/editors/mosaic_panels.mjs and viewport_panels.mjs if needed, js/math_workspace_tutorial_catalog.js (Mosaic lessons only), the locale files, the Mosaic tests, generated bundles. NOT js/math_workspace_tutorials.js (Part L, another writer at the same time).
1. Lengths: remove the list of curves and lengths from Cellular Homology. Only one line stays, for the drawn loop after Compute H₁: "Your loop: a₁ + a₂" (and the present text when it vanished). Keep the lengths in objectIO if the lesson needs them.
2. Show cusps: checkbox on the board beside Click action (the old show-cusps row and state; off by default; part of the space session so that every board instance agrees; EN/ZH text). Off: no dots at all, neither the old overlay nor the dots of the loops. Available whenever the board has glued sides. Not in the way on a phone: it may wrap below Click action.
3. Dots: one drawing for both uses, all corners from the present quotient code.
   - cusp (angle not 2π): radius 7 px, fill #d3e5df, line 1.6 px #2f7d70, a 3 px halo #fffdf8 that cuts the glued sides; smaller on small tiles, in proportion;
   - ordinary vertex of glued sides (angle 2π): radius 4.5 px, paper fill, line 1.4 px #2f7d70 at 60 %, same halo;
   - no numbers, no C1/B2 labels, no corner fans, no "Cusp dot" slider; delete what becomes unused in the workspace copy.
   - Cusps in Universal Cover use the same dot and colours.
4. Pointing at a dot, with any Click action: all corners of the same vertex become solid #2f7d70, same size, and its angle (28π/3) is written beside that dot, mathematics font, #2f7d70, off the lines.
5. The small cusp picture in Cellular Homology is hidden by default. Clicking or tapping a cusp keeps it marked with its angle and shows its small picture (when the panel is open and there is a loop; the caption "Cusp of angle 28π/3" stays). Clicking it again, or turning Show cusps off, closes it. Another cusp replaces it. A click on a dot does nothing else. Exceptions: while a loop is being drawn, and with Click action "Place the ball" or while aiming, dots do not take the click. An ordinary vertex is marked but has no small picture. Changing the surface clears the choice.
6. Small picture: paper ground #fffdf8, cap #d3e5df, rim 1.4 px #2f7d70, rays 1 px #2f7d70 at 42 %, clipped to the round picture.
7. Glued sides (variant F): 11 colours in this order, one per group: #b89373 #8aa3da #a08bc2 #cb8c9c #a8b26c #93a1a8 #c3a6d6 #7389b5 #cdb988 #82b9ab #b07f88; 0.75 of the present width; arrows as now. Pointing at a glued side, in any Click action, draws both sides of its group in a darker shade of the same colour at the full present width. This replaces the white glow. The flap drawing keeps its structure and gets the same colours.
8. Basis: 2.8 px, colours #1f6b5f #3557ad #8f3d54 #6b4527 #54367d #5f6b22, with a halo in the paper colour of 2.3 times the width, also in the small picture. The user's own loop stays dark #22302e, same halo.
9. Lesson Geodesics, last step. Now only a path within 7 px of the centre counts, so a drag beside the centre (12 to 60 px) gives no feedback. New course of the step:
   - cues: "Tick Show cusps." → "Click the cusp." → "Drag a loop past the centre of the small picture, then let go.";
   - passed = the held point is on the other side of the cusp than where it was grabbed (dot product with the starting direction < 0), at any distance from the centre;
   - while the button is down and passed: "Now let go."; let go too early: the one-line hint "Not across yet. Drag past the centre.";
   - after that as now (settle, result text). Perform/Skip and Back do all three parts. Split it into two steps if that reads better: first show the cusp, then drag. The cusp steps work by touch.
   - Show me the result of Geodesics: no small picture, Show cusps off; its one-step guide must fit (drag a loop on the board; the basis is not changed).
10. Tests: adapt the present ones; add: 12, 25, 40, 60 px beside the centre pass, a short drag does not and shows the hint; 11 pairs of preset hex have 11 different colours; dots only with Show cusps; the angle and the small picture follow the clicked cusp on preset hex (6 cusps); dots do not take the click with Place the ball.
Run: math_workspace_surface_loops_ui_test, mosaic_ui, mosaic_ownership_ui, mosaic_motion_ui, mosaic_universal_cover*, math_workspace_lazy_loading_ui_test, the node tests of Mosaic, tutorial_closed_surfaces_ui_test for --lesson=closed-surfaces-geodesics, closed-surfaces-billiards, closed-surfaces-cover, closed-surfaces at 1400x900 and 390x740, build.mjs --check. At most 3 browsers at the same time, each command under about a minute where possible. Bump the cache queries of changed files. Do not commit. Report: implement_plan/tasks/2026-12-31-mosaic-one-board-partK.report.md.

## Part L. Display controls in the bright area always work (approved with Part K)
Files: js/math_workspace_tutorials.js, a new small test js/math_workspace_tutorial_display_controls_ui_test.js, implement_plan/math_workspace_tutorial_principles.md, AGENTS.md (one line), cache query of math_workspace_tutorials.js in the two HTML pages. NOT the catalog, the Mosaic sources or the generated bundles (Part K, another writer at the same time; the Mosaic lessons may be broken for moments, so test with the other lessons first).
User: display options in the bright area must be free to use unless they affect the step (screenshot: Speed and Trail of Billiards bright but blocked).
1. One rule in the engine, as one selector constant, no exception per step. A control that lies in the bright area (the holes of the mask, as `highlightedAreas` already knows) and only changes the display is allowed in every step, before and after done: everything inside a Display options menu including its summary (.workspace-young-display-options-controls and the details of the calculators), #background-billiard-speed, #background-billiard-trail, #cover-follow, #cover-recenter, #show-cusps, zoom and #reset-screen. Pointer, touch and keyboard, in shadow roots too. Controls outside the bright area stay blocked.
2. Using it completes nothing, undoes nothing and moves no cue; the product keeps the choice. Check that checkpoints (Back) do not put it back where that is simple; otherwise report it, do not build machinery for it.
3. Exception: when the step's own cue or area already has a rule for that control (targets, clickHint, areaHint, a step that asks for that display option), the rule of the step wins. Look in the catalog for steps whose target a display option could hide (Show basis, Show graph, view switches) and make sure such a step either still shows a cue back or keeps the control blocked; list them in the report.
4. Other lit controls that change the object or the course (Click action, asset select, New ball, Hide card, formula) stay blocked, and a click on one says "Not used in this step." Use the present hint if it already does; do not change the wording elsewhere.
5. Test: implement_plan/ui_review_screens/closed-surfaces/lit-audit.js is a working audit (Skip through every step, list lit and blocked controls, arguments part parts [ids]). Turn it into the test: no lit display control is blocked in any step of any lesson; arguments --part=i/n so that it runs in parallel, each part about a minute. Known blocked before: stable-curves (Display options 3-6), marked-points (3-4), affine-charts (#reset-screen 1), closed-surfaces-geodesics (Display options 2-5), -billiards (Speed, Trail), -cover (Follow ball, Recenter).
6. Principles: one sentence in the spotlight section; AGENTS.md: one short bullet in the tutorial list.
Run the new test, math_workspace_tutorial_input_test.js, tutorial_stable_curves_ui_test and tutorial_toric_ui_test at one viewport, tutorial_monkey_ui_test with seed 7. At most 2 browsers at the same time. Do not commit. Report: implement_plan/tasks/2026-12-31-mosaic-one-board-partL.report.md.

Parts K and L accepted by the main session on 2027-01-01. Main session's own edits: arrow of a glued side moved from 0.62 to 0.72 of the side (the halo of a curve covered it); the arrow of the drawn loop takes a free place once the loop has settled (it was under a cusp dot); Enter in the display controls test sends "\r". Known: Back restores the display choices of the step (Show basis, Follow ball). Waiting for the user's review; K and L are not committed (5a7112d holds Parts E to J).

## Part M. One panel for the ball: Billiards goes into Universal Cover (approved by the user on 2027-01-01: "合并，开工 / 按草图合成一个面板，加 Motion，两节附课也跟着改")
Sketch: implement_plan/ui_review_screens/closed-surfaces/one-ball-panel-sketch.png (both paths are real output of the present code).
Goal: less code than now. One session, one ball, one set of buttons; delete the second set with its handlers, status line and card. Report the line balance.
Product
1. The panel Billiards disappears from the workspace; "Universal Cover" (mosaic-poincare) keeps its name and id. A saved workspace, tab or restored layout that holds mosaic-billiards opens mosaic-poincare instead, once (not two panels of the same space); one small mapping at the place where panel ids are read.
2. Select **Motion**, in the style of the row Picture: "Straight on the board" (flat metric, the present Billiards motion with its cusp stop, reflection and trail colours; the lift is drawn as now) and "Straight in the cover" (the present motion of Universal Cover, which follows Picture). Default: Straight on the board. Always shown, also where both agree. EN and ZH text ("球的走法"; "在棋盘上走直线"; "在复叠里走直线").
   - Changing it, playing or paused, keeps point, direction (the charts are conformal), trail and play state. A ball exactly at the boundary or beside a cusp is treated as when Picture changes now.
   - It belongs to the space session: checkpoint, close and reopen, saved workspace. An old snapshot without it: a ball saved by the Universal Cover panel goes on in the cover, every other on the board.
   - Picture only changes the picture while the motion is on the board.
3. Buttons: Play, Place ball, Restart, Recenter. Clear goes (check that Restart clears the trail; removing the ball's tile still removes the ball). Under the status line a Display options menu in the present style with Follow ball, Speed, Trail. Speed and Trail act on both motions.
4. The board motion does not wait for the cover. Place ball and Play work while the cover is being computed and where there is none (S not connected, error): then the disc area is hidden or empty and the status line gives the reason; Motion offers only the board. With a cover the presently automatic first placement of the ball stays.
5. Status line: at most one line at a time: the hint of the ball while there is something to do (place, aim, cusp hit), else the present line about χ and the cover.
Lessons (English only; rules in implement_plan/math_workspace_tutorial_principles.md)
6. "Billiards on a closed surface" (4 steps) uses this panel with Motion on the board. Same steps and texts where they still fit. If the learner changed Motion, the steps work as well where they can; no step of this lesson needs a certain Motion (see 10). Steps 3 and 4 make S non-orientable: the cover must still work there as now.
7. "The universal cover" (8 steps now): after Play one new step: "Set Motion to Straight in the cover." Done: "Now the lift is a geodesic of 𝔻, and the path on the board bends.". Done text of the step before: "The lift runs too: one path, two pictures.". The step Drag the disc: done "Dragging turns off Follow ball in Display options.". The steps bounce and Conformal need the motion in the cover and lead back to it first.
8. Show me the result: Billiards = a straight path on the board and its lift; Universal cover = Motion in the cover as now. Related tutorials, map and texts that name the panel Billiards: adapt.
9. DISPLAY_CONTROL in js/math_workspace_tutorials.js: follow the ids that remain; nothing in a Display options menu needs its own id there.
Tests: adapt; remove tests that only served the second panel; add: changing Motion keeps point and direction on the board (< 1e-6) and the play state, on one orientable, one non-orientable surface and one with boundary; flat motion while the cover is pending and on a disconnected surface; migration of a saved mosaic-billiards panel; default motion. Run: node tests of Mosaic, universal cover and input test; build.mjs and --check; in a browser if the sandbox allows it: mosaic_ui, ownership, motion, lazy, surface_loops, display_controls for the four closed-surfaces lessons, closed_surfaces for closed-surfaces-billiards and closed-surfaces-cover at 1400x900 and 390x740. At most 3 browsers at the same time. If browsers cannot start, say so; the main session runs them. Bump the cache queries of changed files.
Report: implement_plan/tasks/2026-12-31-mosaic-one-board-partM.report.md.
10. Addition by the user (2027-01-01, while the work was running): **the trail changes colour at a reversed side in both motions.** The colour says that the local orientation has flipped; it has nothing to do with the motion.
   - One flag of the ball in the session (the present trailColorMode, lastReversedGroup); crossing a reversed pair of sides flips it, in the board motion and in the cover motion (now advanceCover writes colorMode:'blue' for every point). Reflection at a boundary does not flip it. Works for every K, also where no visits are recorded (K > 0).
   - Each trail point keeps its colour; the lift has the same colour as the path on the board, point by point. Changing Motion or Picture, checkpoint and resume keep the colours and the flag.
   - Lesson Billiards, last step: done in both motions; no cue that sends the learner back to Straight on the board.
   - Test: a launch through a reversed side flips once per crossing in both motions, on the board and in the lift, on one surface with K < 0 and on the projective plane.

Part M: accepted by the main session on 2027-01-01 (browser tests run with real Edge, all passed); waiting for the user's review, not committed.

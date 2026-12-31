# Round 4, part C: the picture "Curve" of a dual graph, rewritten (H20)

The reasons and the user's words stand in `implement_plan/tasks/2026-12-30-feedback-round4.md`, section H20. Read it and `AGENTS.md` first. The user has decided: the picture of the textbooks, no optimization, no controls.

Rules: about 150 new lines, about 1300 deleted; no new visual style; keep the line endings (CRLF).
You have no browser. Do NOT run `js/math_workspace/build/build.mjs` (the main session builds; other parts are being written at the same time). Change only the files named here.

Files: `js/math_workspace/sources/js/mosaic_calculator.js`, `js/math_workspace/sources/mosaic_calculator.html` (or where the markup of the source page stands), `js/math_workspace/build/editors/mosaic_panels.mjs`, new test `js/math_workspace_curve_picture_test.js`.
Other pages with their own copy of the calculator are not touched.

## The picture
- One component = one smooth open arc. A node = a point where two arcs cross transversally, drawn as a hollow circle (fill `#fffdf8`, outline teal). A loop of the graph = the arc crosses itself there (like the curve (t² − 1, t(t² − 1))). Marked points = solid teal dots on the arc with their number beside it, on the side with more room.
- Genus = a number near one end of the arc, 0 is not written. One colour, `GRAPH_COLOR`, line 2.4, the numbers in the font and size of the picture Graph.
- An arc goes on for about 25 to 40 px beyond its last node or marked point at both ends. An arc without any node or point is a gentle bow.

## Construction (a proposal; a better one is welcome if the tests hold)
- Take the positions of the vertices from the picture Graph, so that dragging a vertex there changes this picture at once. Nodes lie at the middle of the drawn edges (parallel edges have different middles; a loop has its own).
- The arc of a vertex visits its nodes and marked points in their order round the vertex, starting after the largest gap, as one smooth curve (Catmull-Rom or cubic Béziers with chosen tangents). A loop is visited twice, with two different directions.
- At a node the tangents of the two arcs are turned to opposite sides of the common direction, so that they cross at an angle of at least 35° and do not only touch.
- In the end one scaling and shift brings everything, numbers included, into the frame with a margin of 14 px; line widths and font sizes are not scaled.
- One pure function returns sampled arcs, nodes, marked points and numbers with their places; a second one draws. Reuse `drawLayoutEdgePath`, `quadraticPoint`, `projectPointToSegment`, `segmentIntersection` where they fit.

## Deleted
The whole old picture: model, optimization, energy, tangent handles, dragging, `toggles`, `Timed optimization`, the energy line and its boxes, their state fields, listeners, markup and styles, also what `mosaic_panels.mjs` does for them. Helpers used elsewhere stay (check each with a search). Old saved files that contain such fields must still load.

## Tests: `js/math_workspace_curve_picture_test.js` (no browser; load the functions as the other mosaic tests do)
For these graphs, each with at least two different positions of the vertices: the 7 stable graphs of genus 2; one vertex with 5 legs; 2 + 3 legs; the chain 2 | 1 | 2; a cycle of 3 vertices with a leg each; two vertices with 4 parallel edges; K₄; a star with 4 outer vertices with 2 legs each:
- for two different components the arcs cross at the place of every edge between them; for a loop the arc crosses itself there; the angle is at least 25°;
- for all graphs except K₄ and the 4 parallel edges there is no other crossing;
- every marked point lies on the arc of its component, in no node circle, and points on the same arc are at least 16 px apart;
- everything lies in the frame, for 900 × 300, 520 × 240 and 330 × 240;
- numbers do not cover a node or each other.
- `--svg <folder>` writes all pictures as SVG or HTML, so that the main session can look at them.
Run also: `node --check` on the changed files, `node js/math_workspace_topology_test.js`, `node js/mosaic_calculator_test.js`, `node js/math_workspace_mosaic_test.js`.

## Report
Files changed, tests with results, lines added and removed, open issues, which pictures look worst.

# Round 5, part B: graphs: Type, Import / Export, name in Graph Display, no flicker (I2, I4, I5, I6, product part of I3)

The reasons, the user's words and the measurements stand in `implement_plan/tasks/2026-12-31-feedback-round5.md`, sections I2, I3 (computing time), I4, I5, I6. Read them and `AGENTS.md` and `implement_plan/input_editing_principles.md` first. The user has approved them as written there.

Rules: smallest solution for the normal case; reuse helpers that exist; delete code that becomes unused; no new visual style; keep the line endings of each file (many are CRLF).
You have no browser. Do NOT run `js/math_workspace/build/build.mjs` (the main session builds). Other parts are being written at the same time in the same folder: change only the files named here, and leave changes in other files alone. Commit nothing.

Files: `js/math_workspace_objects.js`, `js/math_workspace_topology.js`, `js/math_workspace_topology_ui.js`, `js/math_workspace/sources/js/mosaic_calculator.js`, `js/math_workspace/sources/mosaic_calculator.html`, `js/math_workspace/build/editors/mosaic_panels.mjs`, and the tests named below.
Not: `css/math_workspace.css`, `object_panels.mjs`, `root_system_panels.mjs`, any tutorial file. The pages outside the workspace (`mosaic_calculator.html` in the main folder) are not touched.

## 1. `curvePicture`: no flicker (I2)
In `js/math_workspace/sources/js/mosaic_calculator.js`: subtract `.1 * edge` (number of the edge) from the size of a gap, so that equal gaps are always decided by the number. One line. Tried: 0 jumps.
Test in `js/math_workspace_curve_picture_test.js`: moving the vertices by 1e-9 does not change the picture, for `two-loops`, `loop-bridge`, `dumbbell`.

## 2. Form of a graph: one list `Type` (I5)
- In the order Name, Type, then the rows of the type, then Source, Preset. `Type`: `Dual graph` / `Metric graph`, the same control as the other lists of the form, `aria-label="Type"`. The two tick boxes go away.
- Dual graph: the rows 𝓜̄_{g,n} with g and n as today, the presets as today.
- Metric graph: `Edge lengths`, `Base point`, `Create Jacobian`, in this order; presets `Theta graph`, `Cycle`, `Dumbbell`, `K₄` (genus 0 at every vertex, all lengths 1; Cycle has 3 vertices). A preset keeps the type.
- The field `metric` alone decides. `dual` is redundant (it is `!metric`): remove it from the data and from every place that reads it, or, if that costs more lines than it saves, let `normalize` set it. Old saved graphs and old exported texts: both true → metric, both false → dual, without a message.
- Changing the type keeps vertices, edges, genera, legs, lengths and the base point. A metric graph with a nonzero genus shows the number at the vertex, as a dual graph does; genus 0 shows nothing.
- What was offered for `dual` (views Surface and Curve, Boundary Divisors, …) is offered for the type Dual graph; what was offered for `metric` for Metric graph.
- New graph: Dual graph, as today.

## 3. Definition moves to Import / Export (I6)
- For a graph the folded `Definition` with its explanation, `Apply definition` and `Reset draft` leaves the form. A knot keeps all of it; do not change the knot.
- Export of a graph gives the short readable text that Definition shows today: `genera`, `legs`, `edges`, `decorations`, and for a metric graph also `"metric": true`, `lengths`, `base`. The same readable layout (nested structure indented, plain arrays on one line); use the function that exists for it.
- Import into a chosen graph accepts this short text and the long text of older exports. A text without `metric` keeps the type of the graph, lengths that are missing or do not fit the number of edges become 1. Mistakes in the text are named as Definition names them today, and nothing changes then.
- Code in `topology_ui.js` that only served the graph goes away.

## 4. Graph Display shows the name of the graph (I4)
The name of the graph (rendered as maths like the name in Matrix Display, `matrix-display-name` in `linear_category_panels.mjs`) stands where the word `view` stands today, in front of Graph, Surface, Curve. No additional row. It follows a change of the name. For a metric graph, where the buttons are hidden, the name stays visible. Outside Graph Display (Mosaic Diagram) nothing changes.

## 5. No computing time beside Compute layout (I3)
The text `Force 2.50ms` (`#dual-graph-layout-time`) goes away with everything that only served it. The row does not move when the button changes to Stop.

## Tests
- Adapt or extend: `js/math_workspace_topology_test.js`, `js/math_workspace_tropical_test.js`, `js/math_workspace_io_test.js` (short and long text in, short text out, a round trip for both types, a mistake is named), `js/math_workspace_topology_ui_test.js` (~128–133), `js/math_workspace_tropical_ui_test.js` (~243), `js/math_workspace_io_ui_test.js` if it touches graphs, `js/math_workspace_topology_presets_icons_ui_test.js` if the new presets appear there. The main session runs the `_ui_test` files.
- Run: `node --check` on every changed file and all tests without `_ui_` named here, `node js/math_workspace_curve_picture_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_creation_test.js`.
- List in the report every id, label and data field that disappeared or is new; the lessons are adapted afterwards from this list.

## Report
Files changed, tests with results, lines added and removed per section, open issues, what the main session must look at in a browser.
If time runs short: finish the sections in the given order and say which one is missing; leave no half-written section.

# Feedback round 5 (2026-12-31)

The user tries the lessons after round 4 and lists remarks. Record only; agree on the whole list, then change everything in one round.

## Pending

**I1. Stable curves, result page: Assets on the left, G₃ with all three views on the right, G · Modify closed** (screenshot of the user, 2026-12-31).
Reasons of the user: in the full width every picture is flat and long; Assets lets the reader change the graph.
Found: today the result opens G₃ alone in the full width, with Graph and Surface only. Whoever follows the lesson by hand (double-click on G) already works beside Assets, so the result now looks like the
end of the lesson. In this view a double-click on G or G₂ replaces G₃ on the right; a single click only selects.
Proposed: the result page opens Assets | G₃ and presses Curve; the same in "Marked points" (G₂). A phone has no split view and shows G₃ alone; the three pictures fit there.
Text under the title: `Double-click G or G₂ to compare.` instead of `Edit G to try your own g and n.`, because the form of G is closed.

**I2. Curve flickers while Compute layout runs.** The arc between the two loops jumps between bent up and bent down.
Found (`curvePicture` in `js/math_workspace/sources/js/mosaic_calculator.js`): each component is drawn through its nodes, starting after the widest gap between them. With two loops both gaps are equal,
so rounding errors decide anew in every frame. The force layout runs until Stop is pressed, so this never ends by itself.
Measured over 500 frames, 15 graphs: `two-loops` 77 jumps, `loop-bridge` 182, `dumbbell` 101, all others 0.
Proposed (idea of the user, a fixed offset): subtract `.1 * edge` from the size of a gap, so that equal gaps are always decided by the number of the edge. One line. Not random, so a graph looks the same
each time it is opened. Tried in a copy: 0 jumps in all 15 graphs, all 225 pictures of `math_workspace_curve_picture_test.js` pass. Test to add: moving the vertices by 1e-9 does not change the picture.

**I3. Teach dragging a vertex and Compute layout.** The user: the motion makes it more interesting.
Tried on G₄: with Compute layout running, a dragged vertex pulls the others along, and Surface and Curve follow at once; after letting go the graph settles again.
Proposed: one optional tip after the last step of "Degenerations of stable curves" (not numbered, Done stays active, as for the other tips). G₄ always has two vertices there; before that there may be only one, and
then dragging merely moves the picture.
- `Open Display options.` → `Press Compute layout.` → `Drag a vertex.`
- Done: `The surface and the curve follow. G₄ is still the same graph.`
Found by us, needed for this:
- The pictures are bright in every step, but dragging is refused (`Not used in this step.`). They become usable in all steps of both lessons.
- The computing time beside the button (`Force 2.50ms`) wraps and lets the row jump when the button changes to Stop. It is of no use to the reader: remove it.
- I2 (flicker) comes first.

**I4. Graph Display shows the name of the graph,** so that nobody looks at the wrong one.
Proposed: the name replaces the word `view` in front of the buttons Graph, Surface, Curve, as Matrix Display shows the name of its matrix. No additional line. It follows a change of the name.
(The row with the buttons is hidden for a metric graph today; the name has to stay visible there.)

**I5. G · Modify: nobody sees which rows belong to a dual graph and which to a metric graph.** The user wants a new design; in practice only one of the two is needed.
Found: two tick boxes give four combinations. `Metric graph` adds Base point, Edge lengths and Create Jacobian in the middle of the form, above Source and Preset; both presets (Smooth curve, Random stable
curve) belong to dual graphs, but are offered always. `Dual graph` adds no row: it switches the genus numbers and the views Surface and Curve. With neither ticked the graph has nothing of its own.
Proposed (sketch sent): one list `Type`: `Dual graph` / `Metric graph`, as in the forms of varieties and sheaves; below it only the rows of this type.
- Both: Name, Type, Source, Preset.
- Dual graph: 𝓜̄_{g,n} with g and n (presets as today).
- Metric graph: Edge lengths, Base point, Create Jacobian. Presets of its own: Theta graph, Cycle, Dumbbell, K₄, because the two of today make no sense here and a graph could otherwise only be entered as text or
  through a Mosaic Diagram.
- Changing the Type keeps everything that was entered. A nonzero genus stays visible at its vertex in a metric graph (weights of a tropical curve).
- Saved graphs with both boxes ticked open as Metric graph, with neither ticked as Dual graph.
- Lesson "Tropical Jacobian": `Tick Metric graph.` becomes `Set Type to Metric graph.`

**I6. G · Modify: move Definition to Import / Export.**
Found: Import / Export already has the graph, but as the complete object with one number per line, and Import refuses the short text of Definition (`Imported data has a different object type.`).
Proposed: Export of a graph gives the short text (`genera`, `legs`, `edges`, `decorations`; for a metric graph also `lengths` and `base`), Import reads it into the chosen graph; the long text of older
exports still works. Definition, its explanation, Apply definition and Reset draft leave the form. The exported text serves as the pattern; mistakes are named on import, as today.
The Definition of a knot stays: there the PD code is the main way to enter a knot, and "Enter a knot as text" teaches it.

**I7. Starting Function / AR Quiver: AR quiver belongs to Display options. The row "Marked Dynkin diagram" (list, +, Edit) stays.**
The user first asked whether the row is needed, then withdrew it: the row is one design for all panels. Checked: every panel that computes something from an object (more than forty) always shows it; only the
display panels (Graph Display, Matrix Display, Marked Dynkin diagram, …) have the object in the title and show the row while no object is chosen. No exception for this panel; its title stays as it is.
Proposed: `AR quiver` becomes the first entry of Display options.
Measured at 1400×900 with the row, AR quiver moved and I8: the picture of E₆ fits (352 px), E₇ shows 379 of 420 px, E₈ 379 of 488 px; the rest by scrolling or by dragging the canvas taller (I10).

**I8. Two scroll bars side by side.** Found with E₈, Direction Vertical: the picture is at most 70vh high and scrolls (630/2532) inside a canvas that scrolls as well (574/756).
Proposed: on the main canvas the picture takes the height that is left, and only the picture scrolls. Tried: 448/2532 inside 574/574; formula and Display options stay in view, also when Display options is open.
(The other way, only the canvas scrolls, puts Display options below 2500 px of picture.) When this is built, look at the other panels on the main canvas for the same fault.
Looked (2026-12-31, all 36 kinds with their default object, every panel on the main canvas): no other one. With larger objects Boundary Divisors has it too (𝓜̄₀,₈: list 420/2933 inside 574/588). Same solution there.

**I9. Lesson AR quiver: a larger type, and learn to look around in the picture.**
- Computer: `Choose a type, such as E₆.`, the example of Skip and of the result page is E₆. Phone: D₄ as today. Any A, D or E up to rank 8 is accepted as today.
  Size at 1400×900, horizontal: E₆ 36 vectors, 1156 px of 882; E₇ 63, 1632; E₈ 120, 2516.
- Step 2 becomes `Open Display options.` → `Tick AR quiver.`
- New optional tip after "More room" (computer, main canvas): `Set Direction to Vertical.` → `Drag the line below the picture down.`; done `The same quiver, from top to bottom.` Later steps work in both directions.
- "Several vertices" asks for every vertex today (8 clicks for E₈). New: done with three marked vertices, `Mark two more vertices.`

**I10. A bright main canvas includes the bar below it, and the bar can be dragged.** For all lessons, in the engine.
Found: during a lesson the bar is dark and blocked (height stays 575 after dragging). Tried in the copy, 3 places changed: the bar is lit and works (575 → 695), and the bright area is still one rectangle.
Only the height can be changed this way; the product has no handle for the width.

**I11. E₇ and E₈: arrows run into the numbers.** The distance between two columns is fixed, the vectors have 7 or 8 digits (free space in the densest row: E₆ 23 px, E₇ 16, E₈ 9), and the heads of the dashed arrows lie
on the last digit. Proposed: the distance grows with the width of the vectors for E₇, E₈ and other long vectors; E₆ and smaller stay as they are.

**I12. Three lessons about sheaves: the result page already shows what "Show me how" asks for.** (User: The ideal sheaf of a point; the two others have the same fault. The layout for the point is given by the user.)
Found by starting "Show me how" in every lesson: exactly these three begin with a step that is already done. The point shows the finished Step by Step, the curve the number [C]² = 2 already typed, the new
sheaf the classes already open. All other lessons begin with something to do.
Proposed, tried in the copy:
- Result page of all three: Assets left, Overview right, and only the panel Characteristic Classes of the new sheaf at the side. No Step by Step, no Input, no Variety Homology Classes. In the Overview the same
  sheaf is marked as in Assets (for the curve X₄ is marked today).
- "Show me how" adds Step by Step (`Click Add panel, then tick Step by Step.`, set Class, `Press Next step until it stops.`). The step exists already (`stepsStep`), about 10 lines change.
  - Point: class ch. Done: `ch(I_p) = ch(𝒪_{X₄}) − ch(Rf_*𝒪_p).` (today the result is repeated)
  - Curve: the user of the lesson chooses the class (decided by the user on 2026-12-31). The list Class offers c, ch, td, s, √td, v, κ and starts with ch.
    Text: `Choose c or ch, then press Next step until it stops.` Both count as finished; for another class the text stays `Choose c or ch.` The conclusion belongs to the class that was finished last:
    c: `½[C]² = [p] and ½f_*c₁(C) = −[p] cancel.` (only c uses [C]² = 2[p]); ch: `−½f_*c₁(C) = [p], because C has genus 2.` Going on to the other class does not take Next away. Skip shows c.
    Title of the result page: `With [C]² = 2[p]: c(I_C) = 1 − [C].`, because the number is no longer visible there.
  - New sheaf: class ch. Done as today: `The classes of a pullback are the pullbacks of the classes.`
- The guided lessons keep their steps; the point gets the new done text there too.
- "Characteristic classes of a sheaf" stays: its result page has no Step by Step.
- Test to add: in no lesson is the first step of "Show me how" done when it starts.

**I13. Overview: the two squares of a selected arrow are not at its ends.** (User, The ideal sheaf of a point, step 2, f : p → X₄.)
Found: they are the product's handles for changing Domain and Codomain. `overview_arrows.mjs` moves each one 9 px along the arrow, away from the label, so that dragging a label still works. On a short arrow they
cover the arrowhead and a third of the line.
Proposed, tried in the copy: no shift, the centre of a square is exactly the tip or the tail; the square is smaller (`inset` 8 px instead of 5 px), so that the arrow stays visible. The same for the end of a sheaf's line
(`base`).
Not solved in the trial: the area that reacts is 30 px wide and reaches about 8 px into the label X₄ (a lower z-index alone did not help). Required: on a label the label wins, so dragging X₄ or p by its edge moves the
object; beside the label the square wins, with the mouse and by touch. Tests: centre of the squares = ends of the drawn path; a press 3 px inside the label drags the label.

**I14. Overview: a new sheaf belongs above its variety, not beside it.** (User: above; if that is taken, usually at the upper right; on the same line it looks like a map.)
Found: the rule of round 4 (H2, `__workspaceArrangeSheafOverview`) takes the nearest free place and counts above, right, left and below as equally near. With 𝒯_{X₄} above and f, p on the right, ℰ goes to the left of X₄.
The fourth sheaf even stands to the right of p, and its line runs through p and f.
Proposed, tried in the copy (the distance gets a surcharge, one line): above, upper right, upper left, then further along the row above or below, whichever is nearer; the line of the variety itself only when nothing else
is free. Nothing that is already drawn moves, as before. If a variety stands above (C below X₄), the sheaf goes to the upper right.
Checked: point, curve and "New sheaves" start as they should. `overview_add_ui_test` fails in one place that contains the old rule ("takes the adjacent right column when the row above is occupied"); it has to follow the
new rule.

**I15. Overview: when I_p is dragged, its line does not follow.** (User: keep only the way 𝒯_{X₄} moves; suspects two different pieces of code.)
Found: there are two functions `updateCanvasLabelDrag`, one in `sheaf_complex_calculator.js`, one in `js/math_workspace/build/build.mjs` that replaces it in the workspace. The second is used for every object, but
branches: an object with maps only updates these maps and relies on them to redraw the picture. An ideal sheaf carries the inclusion ι (from I_p to a structure sheaf, `hiddenOnCanvas: true`, read out during the drag); `updateMapOverlayPositions` returns early for it, so
nothing is redrawn until the mouse is released. Measured with 8 mouse moves: 𝒯_{X₄} and 𝐋f^*𝒯 8 redraws, I_p and I_C none.
Proposed, tried in the copy (one line): update the maps, then always redraw; one way for all objects. After that 8 of 8 for all four, and nothing jumps on release. Every sheaf with a map that is not drawn profits.
The first function is dead in the workspace: remove it if the build shows that nothing else uses it.
Test to add: while I_p, I_C, 𝒯_{X₄} and a pullback are dragged, the picture changes with every move and does not change on release.

**I16. AR quiver: arrows cross the digits** (user, screenshot of E₈ in the present page: "这些箭头和数字交叉的比较多"). Same cause as I11, but the wider columns only repair E₇ and E₈.
Measured (arrows whose distance to a digit is under 1 px, horizontal): E₈ 29 of 29 solid and 84 of 84 dashed before, 0 after I11. A₈ 28 of 28 dashed, D₈ 48 of 48 dashed and 78 of 91 diagonal (vertical: 91 of 91), also after I11.
Cause: the ends of an arrow are cut by a fixed part of the cell, not by the digits; in type D the last two digits stand above and below the row, where the diagonals pass.
Done as part of this round: every arrow ends 5 px before the digits of its two vectors.

**Found, decided and done 2026-12-31** (user: "两处都修"): when the Lie type is changed after the directions of the arrows have been stored, the diagram follows the new type: directions that do not fit become the default ones (none for a type that is not simply laced), vertices the type does not have are dropped (vertex 1 if none is left), and the AR quiver is drawn at once. `fitDynkin` in `math_workspace_objects.js`, called where the other dependent objects are adapted. The button "Reset markings and directions" is gone. Strand words keep their old rule.

**Started 2026-12-31** (user: "先把这些都修一下吧，尽量都用gpt astra"). I3 is done as the optional tip. Specs: `2026-12-31-round5-a-overview.md`, `-b-graph.md`, `-c-ar-panel.md`, `-l1-sheaf-lessons.md`, `-l2-graph-ar-lessons.md`.

**Done 2026-12-31 (not committed).** I1 to I16 are built. Changes compared with the plan, and what the check of the lessons added:
- Tutorial engine: an element with `display: contents` has no box and no longer clips the frames (AR quiver on the main canvas had lost the frames on its vertices).
- I10: only the part of the bar below the bright pane is lit and can be dragged; in a split view the bright area stays one rectangle.
- Phone: the result note no longer covers the last controls of the page (`body:has(> .workspace-tutorial-note)` gets room below). Step by Step says its result as soon as the last step is taken, also when the panel is not on the screen.
- The two new tips have no action for Skip: a tip is left, not done, as in all other lessons.
- The tip about the layout says "The other views follow", because the lesson itself has only Graph and Surface open.
- **Found and done** (user: "两处都修"): on a phone or tablet the page moved up while Next step was pressed. MathJax measures with absolutely positioned pieces; `#workspace-steps` now has `position: relative`, so they stay inside it.

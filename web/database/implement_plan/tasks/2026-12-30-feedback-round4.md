# Feedback round 4: second trial of the map and the class lessons (2026-12-30)

The user tries the lessons and lists remarks. Record only; agree on the whole list, then change everything in one round.

## Pending

The user closed the list on 2026-12-31 and asked for the work ("你让gpt修清楚了"). Specs: `2026-12-31-round4-*.md`.

**H1. New map…: cards in Assets cannot be clicked.** Domain and codomain can only be chosen in the Overview (`pickForCreation`). Proposed: the cards take part and get the same frame, as for Source map and Base variety.

**H2. A new sheaf lands far away from its base** (lesson 4, pushforward: ℰ₂ on C at the left edge, its line runs through X₄ and p).
Cause (reproduced, `__workspaceArrangeSheafOverview`): the search only goes to the right and then wraps to the left edge of the next line.
- Above C and the next column are taken by I_C and 𝐑(f₂)_*ℰ₂. The last column (x = 0.909) is free on the screen, but was refused: `estimatedLabelBounds` takes 144 px for 𝐑(f₂)_*ℰ₂, the label is 77 px wide.
- So it wrapped to x = 0.05, one line lower.
Proposed: use the measured width of the labels, and take the free place nearest to the base (above first, then beside, then below) instead of wrapping. Nothing else moves, as agreed in round 2.

**H3. 𝐑(f₂)_*ℰ₂: the short form without 𝐑, together with "Proper map" in Display options.**
Found: the switch the user remembers is in `sheaf_complex_calculator.html`, Input of a pullback / pushforward: `EXACT: ordinary functor` (drops 𝐑 or 𝐋) and `PROPER: use f_*` (otherwise f_!).
In the workspace the first became the list `Mode: Derived / Ordinary (assume exactness)`, where nobody recognises it; the second became `Proper map (use f_*; otherwise f_!)`.
Both only choose what is written. Checked in the browser with a line bundle on p pushed forward to X₄: 𝐑f_*ℰ, f_*ℰ, f_!ℰ, 𝐑f_!ℰ all give c = 1 − [p], ch = [p].
Proposed: both leave the form and become two boxes in a folded `Display options` of the Input, in the words of the old page but naming the effect: `Omit 𝐑` (`Omit 𝐋` for a pullback) and `Use f_*` (ticked).
Only the generated name changes; a name typed by the user stays. For a tensor product Mode changes nothing in the workspace, so it goes away there; for an internal Hom it becomes `Omit 𝐑`.
`Omit 𝐑` is not ticked at the start, as in the old calculator and as today.

**H4. The Overview cannot be zoomed by hand; the labels stay tiny.**
Found: there is no manual zoom at all, neither here nor in the old calculator. The view shrank to hold ℰ₂ at the left edge (H2). After ℰ₂ was dragged back it did not grow again, because round 2 fits again only when something lies outside (the picture must not jump when a label is dropped).
Estimated for the screenshot: a new fit would make the labels about 1.7 times as large.
Proposed: Ctrl + wheel and two fingers zoom at the pointer, dragging the empty ground moves the picture, the plain wheel still scrolls the page. A button `Fit` stands beside Clear, Show, Collect only while a fit would change the picture. No automatic zoom after a drop.

**H5. (found by us) In lesson 4 the arrow f₂ : C → X₄ runs over the point p and hides f.** Started on its own, the lesson places X₄, p, C in one line. Proposed: the prepared start puts C one line lower, as after the drag taught in lesson 3.

**H6. The three postscripts are too long and have no "Show me the result".** User: nobody has the patience to finish them; lesson 3 need not build a curve, a map and an ideal sheaf again;
the lessons are parallel, not one after the other.
Found: `parent` makes a chain (point → curve → new sheaves), and `example` replays all earlier lessons. The content needs no chain: every lesson only needs X₄ and 𝒯_{X₄}, and an example of its own.
Lessons side by side exist already (the three of Matrix, the four of Irreducible representations); the map draws them as branches and the end of the parent offers all of them.
Proposed:
- All three get `parent: 'sheaf-classes'`; no arrows between them in the map.
- Each starts with its own example and asks only for its own new idea:
  - The ideal sheaf of a point: build p, the map and I_p in the Overview, then Step by Step.
  - The ideal sheaf of a curve: C → X₄ and I_C stand ready; the classes contain [C]², the user supplies [C]² = 2.
  - New sheaves from old ones: C → X₄ stands ready; choose pullback, pushforward or a short exact sequence and read the classes.
- `result` performs the example and the steps of the lesson.
- Steps (opinion of GPT, checked and shortened further; numbers of actions are estimates without Next):
  | lesson | now | then |
  |---|---|---|
  | The ideal sheaf of a point | 6 steps, about 26 actions | 4 steps, about 20: point p; map p → X₄; I_p; Step by Step to ch = 1 − [p] |
  | The ideal sheaf of a curve | 5 steps, about 37 actions | 2 steps, about 9: Characteristic Classes of I_C, `c(I_C) still contains [C]²`; type 2 next to [C]² in Variety Homology Classes |
  | New sheaves from old ones | 5 steps, 16 to 23 actions | 2 steps, about 13: Type, Operation, map and sheaf in one form; Characteristic Classes, then change Type or Operation and compare |
  Gone: opening the Overview (it is open at the start), Characteristic Classes in the point lesson (the parent teaches it), Step by Step in the other two.
  The optional tip to drag p stays (wish of the user). The tip ↗ moves to Step by Step in the point lesson. The tip "drag the Overview to Panels" goes away, because form, classes and Overview
  are visible together. (Not confirmed by the user, who had asked for both tips: so both stay, the second one in New sheaves.)
- Start: one function `prepare` per lesson makes only what is missing, through the asset API, without opening panels. It runs when the lesson starts from the map and when it continues from the end
  of the parent lesson (precedent: `prepareWalkthrough` of the affine charts lesson).
- Hidden dependencies to remove: the replay of the exact sequence uses I_p; take 𝒯_{X₄} twice (checked: c = 1 + 48[p], ch = 4 − 48[p]).
  If a curve C exists already, the new one is called C₂, but `product` looks for the name and otherwise takes the first square, so it can point at the wrong [C]². Match the object, no fallback.
- "Show me the result", panels at the end: point: Overview and Step by Step; curve: Characteristic Classes and Variety Homology Classes; new sheaves: Overview, form and classes of a pullback.
  Marked points gets a result, see H21. **Decided by the user (2026-12-31):** the four other lessons without one (Common matrix operations, the lattice of a matrix, matrix export, Enter a knot as text) get a result as well.
Checked in the browser: setting the Type of p to Curve turns p into C (genus 2), I_p into I_C, and keeps the map and the tick; before the number c(I_C) contains ½[C]² − [p], after [C]² = 2
c(I_C) = 1 − [C] and ch(I_C) = 1 − [C] + [p]. Not needed if the lessons are parallel, because this start would depend on the lesson about the point.

**H7. AR quiver lesson, "Click another vertex.": the green frame is a red herring.** It lies on a vector of the picture, not on what the user should click; the user suggests to remove it.
Found: the lesson draws it, the panel has no such mark (`together.target` in `js/math_workspace_tutorial_catalog.js`: `outline: [start(s, i)]`, the P(i) of the vertex just added). The frame looks exactly like the frame "click here".
Proposed: during the step the frame lies on the vertices that are still to be clicked, from the first click to the last; no frame on a vector while something is to be clicked.
After a step is done the lesson also frames P(i) (step 3 `the starting function of P(1)`, last step `Only their starts P(i) move`), so the frame jumps to another place, against the rule that nothing
moves when a step completes. Proposed: these frames go away too; the text says where to look: `… the starting function of P(1), the first vector in row 1.`

**H8. (found by us, same screenshot) The list "Marked Dynkin diagram" shows the internal key: `Δ · lie:L1 · vertices 1, 2, 3 · quiver`.** (`js/math_workspace.js:2271` prints `data.lie`, which is a reference.)
Proposed: the Lie type as in mathematics, `Δ · D₄ · vertices 1, 2, 3 · quiver`.

**H9. AR quiver lesson, `Click another vertex.` can keep the user in a circle.** A click on a green vertex takes it out again, so whoever clicks green vertices never finishes; the text does not say
that the white ones are meant, nor that all of them are needed.
Found: `together.done` needs all vertices marked, the text is the same from the first to the last click.
Proposed: the text names the vertices that are missing, read from the picture: `Click vertices 1 and 4.`, then `Click vertex 4.`; the frame lies on exactly these (H7). A green vertex clicked by
mistake becomes white and appears in the text again, so the way on is always visible. The order stays free. Test: click a green vertex, then follow the text to the end.

**H10. AR quiver lesson, step 1: the bright area is in pieces again (Type and Rank as two boxes).**
User: here the whole panel can be bright. This is no general rule: a panel with much in it may be bright in part. The faults are (1) two bright pieces too close to each other, (2) a bright shape
that is not a plain rectangle.
Found: the step lights the two rows one by one (`unmasked: edit(s).map(labelOf)`, catalogue line 1806), and the frame around the field sticks out of its row, which makes the edge ragged.
Every lesson chooses its own bright area, so a fault repaired in the sheaf lessons (round 2) came back in another one.
Proposed, once in the tutorial engine for all lessons, before `spotlight.update`:
- bright pieces of the same panel that are closer than about one form row become one rectangle around all of them;
- the rectangle also holds the frame with its margin, so nothing sticks out;
- pieces in different panels stay separate; what becomes bright by this is usable as well (bright = clickable).
In this step the small Lie type panel is lit as a whole.
Before the change: go through all lessons and list the steps that become different. A test asserts for every step: no two bright pieces of one panel closer than a row, no frame across the edge of a bright piece.

**H11. AR quiver lesson, step 2: nobody can look up τ.** The user wants its name: Auslander–Reiten translation.
Proposed: `Each vector is an indecomposable representation. Dashed arrows are the Auslander–Reiten translation τ.` It is the only text of the lesson with τ.
(Found by us, same screenshot) After the step the frame lies tightly on the tick box and cuts into it; everywhere else it goes round box and label. Use the label here too (`doneSpotlight: ar`).

**H12. Panel Starting Function / AR Quiver: the controls are a mess; put them into Display options like the other panels.**
Now five controls in two rows, half buttons, half tick boxes: Hide header, Transpose, AR quiver, hide non-selected vertices, select multi-vertices (the last two only while AR quiver is ticked).
The panel is one of the few without the shared folded `Display options` (`__mountDisplayOptions` in `object_panels.mjs`).
Proposed:
- Outside stays only `AR quiver`, because it decides which picture is shown.
- Folded `Display options`, in the words and controls of the other panels:
  | now | then |
  |---|---|
  | Hide header / Show header | tick box `Dynkin diagram` (ticked) |
  | Transpose | `Direction`: Horizontal / Vertical |
  | hide non-selected vertices + select multi-vertices | `Coordinates`: All / One vertex / Several vertices |
- User: select multi-vertices exists so that, while it is off, a click on a vertex at the left shows its starting function at once. So it must not simply go away (first proposal withdrawn).
  - `All`: the whole dimension vectors.
  - `One vertex`: a click on a vertex switches to its starting function (now: hide ticked, multi not ticked).
  - `Several vertices`: a click adds or removes a vertex (now: both ticked).
  The fourth combination of today (multi ticked, hide not ticked) changes only the marks, no number in the picture.
- Without `AR quiver` the list is hidden, as the two boxes are now, and a click shows the starting function of the vertex. To check: today a multi-selection stays active although its box is hidden.
- Lesson: step 3 `Open Display options.`, `Set Coordinates to One vertex.`, then `Click another vertex.`, so that the user sees two starting functions one after the other;
  step 4 `Set Coordinates to Several vertices.`, then `Click vertices 1 and 4.` (H9) until all are marked.

**H13. AR quiver lesson: at the end the panel Marked Dynkin diagram must stand beside the picture** (screenshot of the user: AR quiver in the main area, Δ on the right). Without it nobody can tell which number of a
vector belongs to which vertex; the numbers stand where the vertices stand in Δ, while the small diagram inside the AR picture is drawn in rows.
Found: the lesson never opens it and never says how a vector is read. In the result only `dynkin-starting` is open.
Proposed:
- `Show me the result` opens it on the right, above Import / Export.
- Guided, at the beginning of step 4, where the vectors get more than one number: `Press Add panel and choose Marked Dynkin diagram.` (works while Assets is closed; checked: the menu offers it for Δ).
  Text afterwards: `Each number stands where its vertex stands in Δ.` The panel stays bright until the end of the lesson.

**H14. The filled vertices are too dark, in the marked Dynkin diagram and in the small diagram of the AR picture.**
Now `#2f7d70` with a light number. The picture style asks for a light fill of the main colour with a 1.6 px outline, so the present fill breaks our own rule.
**Decided by the user (2026-12-30): A**, light fill `#d3e5df`, outline and number teal `#2f7d70`. Unmarked short roots must look different from it.
Found: `#d3e5df` is the fill of unmarked short roots today (vertex 4 of B₄). The arrow of the double or triple edge already points to the short root, as in every textbook, and no text mentions the fill.
**Decided by the user:** unmarked short roots are white like all other unmarked vertices; the arrow alone shows the lengths. This removes `longRoot` and the symmetrizer from `drawDynkin`. Then a fill always means "marked".
Places: `drawDynkin` in `dynkin_diagram_calculator.js`, `.starting-vertex-label.is-selected` in `root_system_panels.mjs`; check the other pictures that use the marked vertices (vertex data, parabolic).

**H15. Lesson "Degenerations of stable curves": the last step is a maze, drop it; the step before does not say what the clicks mean.** User: every curve is a degeneration of the one before, and its
moduli space is a divisor in the one before.
Found: `other = again(false)` sends the user back through the Graph box to look for the second end; the step before (`end`) asks for two clicks in a row with `Click on, until no graph is left.`
and only the last text appears.
Proposed:
- Step 6 goes away. What it taught stands in the final note already (`Genus 2 has 7 types: 1, 2, 2, 2 with 0, 1, 2, 3 nodes.`).
- The three clicks become three equal steps, one click each, with one sentence that follows the user's own choice (names from `s.keys.from` and the new graph):
  1. `G₂ is a degeneration of G. Its moduli space is a divisor in that of G: dimension 3 → 2.`
  2. `G₃ is a degeneration of G₂. Its moduli space is a divisor in that of G₂: dimension 2 → 1.`
  3. `G₄ is a degeneration of G₃. Its moduli space is a divisor in that of G₃: dimension 1 → 0.`
  Moduli space of a graph = closure of the locus of the curves with this dual graph. The two texts about the loop and the edge stay in step 3 (`One node can appear in two ways …`).
- Blurb without "find its two ends": `Degenerate a curve of genus 2 one node at a time: each time a divisor in the moduli space before.`
- Six steps as now, but three clicks instead of a search.
**Decided by the user:** "Marked points" ends with the same kind of search (`Find this point again from another divisor.`, `again(true)`); it is dropped as well. The text of its third step then says
`Three spheres in a chain: a point of 𝓜̄₀,₅. It lies on 2 of the 10 divisors.` This removes the whole helper `again`.

**H16. (found by us, same screenshot) In the Modify panel of a graph the tick box "Dual graph" is blue; all other tick boxes are teal.** Proposed: the same accent colour.

**H17. Panel Boundary Divisors: the new edge is far too thick beside the others.**
Found (`drawMiniDualGraph`): 4.5 against 2.1. On top of that every small picture is a fixed bitmap of 150 × 150; a single tile is stretched to about 490 px, so the new edge becomes about 15 px wide and
everything is blurred.
Proposed: the bitmap has the size it is shown at (times the pixel ratio of the screen) and a tile is at most about 240 px wide; line widths are screen widths: 2 for the old edges, 2.8 for the new one
(2.8 is the main line of the picture style).

**H18. Panel Boundary Divisors: one click creates a new graph; users do not know what they have done.** (In the screenshot G₂ was made while the tutorial still spoke about G.)
Found: every tile is a button that creates the asset G₂, opens its picture and moves the panel on to G₂; only the hover title says `Open as a new graph`, on a touch screen nothing does.
Proposed, two stages:
- A click only chooses a tile (frame round it), nothing else changes. A click on another tile changes the choice.
- Beside `2 graphs of dimension 2` stands one button that names the action: `Add as G₂`, or `Open G₂` if an isomorphic graph exists already. It can be pressed once a tile is chosen; before that the
  place is kept, so that nothing jumps. A double-click on a tile does both.
- Lessons: every degeneration step says `Click a graph.` and then `Press Add as G₂.`; after it the sentence of H15. A click made too early only chooses, so the text always fits the picture.

**H19. Stable curve lessons: the buttons Surface and Curve are bright but blocked (`Not used in this step.`).** They help to see what the curve looks like.
Found: `common.workArea` holds only the grid of Boundary Divisors, while the whole picture panel is bright (against "bright = usable").
Proposed: in both lessons the view buttons Graph, Surface, Curve can be pressed in every step in which a picture is bright. It never completes a step. New graphs open with the same buttons pressed (as now).

**H20. The picture "Curve" is far too complicated; the user does not know how to rewrite it.**
Found: about 1300 lines (`renderAlgebraicCurveVisualization` … in `mosaic_calculator.js`), an energy with five terms, `Timed optimization`, `toggles`, tangent handles, and pictures that leave the frame or cannot be read.
Proposed (sketch sent to the user, drawn by hand): the picture of the textbooks.
- One component = one smooth arc, a node = a transversal crossing with a hollow circle, a loop = the arc crosses itself, marked points = solid dots with their number, genus = a number at the end of the arc,
  0 is not written. One colour, teal, as in Graph and Surface. No controls at all; the picture follows the positions of the vertices in Graph, so dragging a vertex there moves it here.
- Construction: the nodes lie at the middle of the edges of the Graph picture; the arc of a vertex runs through its nodes and marked points in their order round the vertex; at a node the two arcs are
  turned to opposite sides, so that they cross. Everything is scaled into the frame.
- The optimization, the energy, the handles and their controls are deleted. Estimate: about 150 new lines instead of about 1300.
- Limit: with many components some arcs must cross where there is no node; the hollow circle tells the nodes from these crossings.
**Decided by the user:** rewrite like the textbook picture; optimization and all controls are deleted.

**H21. "Marked points" has no "Show me the result"; the user asks for a recommendation.**
**Decided by the user (2026-12-31), as in the picture sent** (tried in a copy at 1400x900 and 1024x768): the divisor 12 | 345.
- Main area: G₂ with Graph and Surface: two spheres that meet in a node, with the points 1, 2 and 3, 4, 5. Side: Boundary Divisors of G₂ with its 3 points.
- Title `𝓜̄₀,₅ has 10 boundary divisors and 15 boundary points. ✨`, line below `Each divisor contains 3 of the points, each point lies on 2 divisors.` (10 · 3 = 15 · 2). This keeps what the
  dropped step taught.
- `Show me how` goes on with the last step (`This divisor has 3 boundary points. …`). About 12 lines, same form as the result of the lesson before.
- The end of the lesson itself (a chain of three spheres) is no good picture for the result: Boundary Divisors is empty there.
- Also looked at: the graph of all 10 divisors and 15 points (Petersen graph). The automatic layout of the product makes a tangle of it, and the lesson does not teach how to make it. Left out.

**H22. (found by us, same picture) Surface: the number 4 lies on the outline of the surface and breaks it.** Proposed: the number goes to the inner side of its point when it would reach the outline.

**H23. Map: the lessons below a lesson are drawn in three ways; the user wants one** (the red lines of the user: always the form of "Irreducible representations").
Found (`appendTree` in `math_workspace_tutorials_map.js`): several children = line down and a short line to the right to each circle; one child = circle on the line itself, no line to the right (Marked points,
Enter a knot as text, Kazhdan–Lusztig polynomials); a chain (the three sheaf lessons) = circles on the line with small arrows.
Proposed: always the first form. `childX = x + MAP.branch` and the short line for every child; the case `branching`, the arrows and their two CSS rules are deleted (about 8 lines less).
The three sheaf lessons become branches through H6 (`parent: main.id`).
Tried in a copy at 1400 and 390 px: 30 lessons, no title touches another title or circle, no sideways scrolling; the narrow list looks the same as before because it was uniform already. Picture sent.
Test to add in `math_workspace_tutorials_map_ui_test.js`: every circle below a lesson stands `MAP.branch` to the right of its parent.

**H24. Map, icon of "Hodge numbers of complete intersections": why blue and not the main teal?**
Found: no reason in the mathematics. The spec of the map only said "middle row emphasised"; blue was picked while drawing. Size and full strength already emphasise the row.
Proposed: `var(--map-blue)` → `var(--accent)` for the middle row in `PICTURES['hodge-ci']` (one word); the other dots stay as they are. Picture sent.
The user then asked for the same in all icons, see H25.

**H25. Map: the icon of "Enter a matrix" with a 2 × 2 matrix; all blue in the icons becomes teal** (wish of the user, 2026-12-31).
Proposed (drawn in a copy, picture sent, all icons are harmonious and still readable):
- Matrix: the Jordan block `1 1 / 0 1`, digits 18 instead of 10 and in the serif font of the icon 𝒯_X instead of monospace, brackets moved in by 3.
- `var(--map-blue)` → `var(--accent)` in all six icons (matrix, Hodge numbers, irreducible, AR quiver, cube, zeros and poles); the variable `--map-blue` is deleted.
- Irreducible: the outer weights get opacity .6, otherwise the point in the middle would no longer stand out.
- Unchanged: the brown cross of the pole, the three colours of the Borromean rings (they tell the components apart), the pale fills.

## Accepted (2026-12-31)

H1–H25 are done; the user committed the state as `aff9001`.

Checked: all lessons in at least two window sizes, the bright area of 30 lessons (none in pieces), the formulas on the built page, all tests without a browser.
Seven of these fail as before round 4 and have nothing to do with it: `index_card_animation`, `mosaic_calculator_glue_flap`, `ramified_minigames_import_export`, `ramified_minigames_fullscreen`,
`sheaf_calculator_regression`, `site_import_export_coverage`, `site_resource_paths`.

Differs from the list or stays open:
- Map: Weyl chambers stands 20 further left, so that its branch keeps clear of Auslander–Reiten quiver.
- Curve: K₄ (four components, each pair meeting) is still crowded.
- Matrix lattice: entered from the matrix lesson, the lesson now resets a matrix that does not fit instead of refusing to start.
- Matrix export on a phone: the result page keeps Import / Export open.

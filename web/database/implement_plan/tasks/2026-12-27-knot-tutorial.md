# Tutorial "Knots and links": four parallel ways, one card

Approved by the user on 2026-12-27 ("照方案做 … 再写四种画法，每种占卡片里一行"); earlier: "先做扭结吧，我感觉每种画法是平行的".
Needs `2026-12-27-knot-gaps.md`, which is already in the working tree.

Read `AGENTS.md` (Math Workspace tutorials, Editable input) and `implement_plan/math_workspace_tutorial_principles.md` first. The working tree
contains uncommitted work of today: build on it, do not revert or reformat anything.

## Files

- `js/math_workspace_tutorial_catalog.js` (LF), `js/math_workspace_tutorials.js` (CRLF), `css/math_workspace_tutorials.css` (CRLF, only if needed)
- `js/math_workspace_topology_ui.js` (section C)
- `js/math_workspace/build/editors/mosaic_panels.mjs` (section D), then `node js/build_math_workspace_native_editors.mjs`
- `js/math_workspace_tutorial_input_test.js`, new `js/math_workspace_tutorial_knots_ui_test.js`, `js/math_workspace_tutorial_monkey_ui_test.js` (add the
  new lessons), `js/math_workspace_topology_ui_test.js`
- `math_workspace.html`, `math_workspace_tutorials.html`: cache queries of the changed files → `?v=20261227-knots-2`

Target: about 190 changed lines without tests. Reuse `createObjectCue`, `openDiagramCue`, `addPropertyCue`, `panelCue`, `pictureRing`. Smallest code,
general rules, no code for rare details. All texts below are final; tutorials are English only.

## A. Card and flow

One card "Knots and links", blurb "Four ways to enter a knot. The workspace names it, and you can switch its crossings.", with the single button
"Show me the result". Below it one row per way, each with the single button "Guide me":

    Draw one stroke · Drag tiles · Choose a preset · Type a PD code

- Same look as the postscript rows, without the word "Postscript". The four ways are equals; none needs another.
- A way starts from a **blank** workspace (unlike a postscript, which starts from its parent's result). So do not use `parent`; use one new field.
- Note of the result: "Six tiles make a trefoil. ✨" / "Click a crossing to switch it." / Show me how / "Ways to enter a knot:" and the four buttons.
  A button launches that way from a blank workspace. When a way is finished, the note "Now you can enter a knot. ✨" offers the other three
  ways only (not the one just done).
- The result: D (six tiles, below) and K, generated from D and linked to it. Where two pictures fit, D left and K right, otherwise K. Knot / Link
  Information in the side column. "Show me how" has one step: the last step below.

## B. The steps

`name` is what the engine says without the number in parentheses ("trefoil knot", "unknot", "Hopf link"). If it finds none:
"This one is not in the table. Press Next." In step "Switch": "Switched. This one is not in the table. ✨".

### Shared last steps

| step | instruction | done | done text |
|---|---|---|---|
| Generate (stroke, tiles) | Click Generate Knot / Link. | K exists and follows D | K is the knot in your picture. Press Next. |
| Name | Click Add panel to see its name. → Tick Knot / Link Information. | the panel shows K | This is the {name}. Press Next. |
| Switch | Click a crossing to switch it. | K's PD code differs from the start of the step | name changed: Now it is the {name}. ✨ / otherwise: Still the {name}. Try another crossing. ✨ |

The text of Switch follows further clicks. The outline is the knot picture; the panel with the name stays lit. If the dialog "Cannot sync this edit
to Mosaic" opens (only possible with other tiles than ours), it must be usable.

### Draw one stroke

1. New object → Mosaic Diagram. Done: "D is an empty board. Press Next."
2. Double-click D to open it. Done: the large picture is visible.
3. On the large picture. The highlighted line is one closed polygon through the midpoints between consecutive tiles of this path (rows and
   columns from 1):

       (2,1) (2,2) (3,3) (4,2) (3,2) (2,2) (2,3) (3,3) (3,2)   and back to (2,1)

   | state | instruction |
   |---|---|
   | empty | Follow the highlighted line in one stroke. |
   | open ends | 2 open ends. Connect them, or press clear in D · Modify. |
   | closed, no crossing | This curve never crosses itself. Press clear in D · Modify. |

   Done: any closed curve with at least one crossing, not only ours. "Closed, with 3 crossings. Press Next." (real number; singular for 1)
4. Generate, Name, Switch. Our curve is the unknot; switching the crossing in (3,3) gives the trefoil, the other two do not (checked).

### Drag tiles

1. New object → Mosaic Diagram, as above. Stay with the small board in Modify; do not ask to open D. If the learner has opened the large picture,
   work there counts too.
2. Set Mode to Tiling. Done: "Each tile is a piece of a knot. Press Next."
3. Three crossings: palette tile E-SW / SE-W on the hexagons (2,2), (3,3), (3,2), in this order. They need 0, 2 and 4 clicks.
4. Three bends: palette tile E-SE on (2,1), (2,3), (4,2). They need 0, 2 and 4 clicks.

       (2,2) [[0,2],[1,3]]  (3,3) [[2,4],[3,5]]  (3,2) [[4,0],[5,1]]  (2,1) [[0,1]]  (2,3) [[2,3]]  (4,2) [[4,5]]

   Order inside a pair does not matter; the order of the two pairs is what the tile gives. Check with the identification: this is the trefoil.

   | state of the first hexagon that is not right | instruction | highlighted |
   |---|---|---|
   | another tile or none | Drag the highlighted tile onto the highlighted hexagon. | palette tile, hexagon |
   | right tile, wrong turn | Click the tile until it fits the highlighted line. | hexagon, the closed line of the stroke lesson |
   | all right, but open ends | Drag the other tiles off the board. | board |

   Choosing a tile in the palette and then clicking the hexagon is an equal way. Step 3 done: "Three crossings. Now they need connections. Press
   Next." Step 4 done: "Six tiles, one closed curve. Press Next." Any other closed picture with a crossing also finishes both steps; then the text
   is "Closed, with n crossings. Press Next."
5. Generate, Name, Switch. Every switch gives the unknot.

### Choose a preset

1. New object → Knot / Link. Done: "K is a plain circle. Press Next."
2. Double-click K to open it. Done: the picture is visible.
3. "Choose a knot in Preset." A preset without crossings: "This one has no crossings. Choose another preset." Done: "The picture follows. Press Next."
4. Name, Switch.

### Type a PD code

1. and 2. as for the preset.
3. | state | instruction |
   |---|---|
   | Definition unchanged | Replace the Definition with PD[X[1,5,2,4], X[3,1,4,6], X[5,3,6,2]]. |
   | edited | Press Apply definition. |
   | refused by the product | Check the brackets and commas, then press Apply definition. |
   | accepted, no crossing | as unchanged |

   The learner must be able to select and copy the code in the guide (mouse and touch). Done: any PD code with a crossing.
   "Each X lists the four arcs at one crossing. Press Next."
4. Name, Switch.

### For all steps

Every cue follows the real state; nothing is created, opened, drawn or undone for the learner. Natural wrong actions get the one line above, never a
reset. All of it works by touch. `perform` (Skip) writes the values above. Back, blocked clicks and closed panels behave as in the other lessons
("Select the … tab to continue.", "Expand …"). The bar never covers the target, the hexagon that is needed, or the result.

## C. Definition accepts a PD code

`Apply definition` only reads JSON today; the text `PD[X[1,5,2,4], …]`, which the Information panel itself prints, is refused with a JSON error, and
a bare list `[[1,5,2,4], …]` is silently ignored. For a Knot / Link accept both; crossing-free circles are then 0. One or two lines. JSON objects work
as before.

## D. Where the tiles are

The guide needs the position of the hexagons on both boards. Add one read-only `objectIO` action to the mosaic adapter that returns the centres of all
tiles and the radius, relative to the canvas (0…1), from the geometry the engine already has. No drawing in the engine: line and hexagons are
`pictureRing` outlines with `points`, as in the Weyl lessons.

## Tests

`math_workspace_tutorial_knots_ui_test.js` follows `math_workspace_tutorial_weyl_ui_test.js` (`--lesson=`, `--viewport=`, `--seed=`): every way at 1280x720 and
390x740, mouse and touch, with real pointer events; Back and forward at each step; one wrong turn per row of the tables; the bar never covers
target or result; the result and "Show me how"; the finishing note with the three other ways, one of them started. Input test: the texts, the card
(one button in the head, four rows with one button), a way starts blank. Topology test: the three notations.

You cannot start a browser in your sandbox; I run the UI tests. Run and report:

    node --check js/math_workspace_tutorial_catalog.js
    node --check js/math_workspace_tutorials.js
    node --check js/math_workspace_tutorial_knots_ui_test.js
    node js/build_math_workspace_native_editors.mjs
    node js/build_math_workspace_native_editors.mjs --check
    node js/math_workspace_tutorial_input_test.js
    node js/math_workspace_topology_test.js
    node js/math_workspace_mosaic_test.js
    git diff --check

Report: what changed per section with line counts, every assumption, anything you left out.

## Later change: preview and Tip (2026-12-27, agreed with the user)

The user pressed Try simplifying on the result page and then Show me how: the text said "Click a crossing to switch it.", but the picture was an
unsaved preview without crossings.

- While K shows an unsaved preview, the last step says "Press Discard to leave this preview." and only Discard is live. Never discard it for the
  user, and do not ask for a reset: Discard is enough.
- After the last step comes a Tip, "Press Try simplifying to remove the crossings.", in all four ways and in Show me how. It can be skipped. It
  appears only if K can lose all its crossings and is one circle (`skip` of a step, read when Next is pressed), so not for the trefoil.

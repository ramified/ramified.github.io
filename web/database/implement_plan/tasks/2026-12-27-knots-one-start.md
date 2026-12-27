# Knots and links: one start, three ways to draw

The user (2026-12-27): "我不希望用户在教程界面就开始选画图方式，它们在开始阶段应该都是一样的", "四种画法的开头我建议都从Mosaic Diagram 开始，这样用户有更多的修改空间",
"主教程只有三种画法；PD 码另起一行后记，从新建 K 开始", "一笔画用 B，转 tile 用 C吧".
Read `AGENTS.md` (Math Workspace tutorials) and `implement_plan/math_workspace_tutorial_principles.md` first. The present lessons: `knotLessons()` in the catalogue,
spec `2026-12-27-knot-tutorial.md`.

Another agent changes the product at the same time (`2026-12-27-mosaic-one-board.md`, read it). **Your files:** `js/math_workspace_tutorial_catalog.js`,
`js/math_workspace_tutorials.js`, `css/math_workspace_tutorials.css`, `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_knots_ui_test.js`,
`js/math_workspace_tutorial_monkey_ui_test.js`. Nothing else, not even the html files (I bump the cache queries). Nothing is committed; keep the other work in
the tree. Keep line endings. Smallest code: reuse the steps that exist, delete what is no longer used.

## What the product will look like

- D has one board, `mosaic-view` in the main area. New object → Mosaic Diagram opens it together with D · Modify.
- The board's editor document holds everything: `mosaic-canvas`, `status-line`, `clear-board` (both always visible under the board), and in a closed
  `details.workspace-young-display-options` with the summary "Drawing tools": `input-mode`, `tile-palette`, … as in Display options of a slice.
- D · Modify is a plain form: `[data-mosaic-preset]` in `panel.controls` ('' = "Choose a preset…", then `hopf-link`, `solomon-link`, `whitehead-link`, `trefoil`,
  `figure-eight`), `[data-mosaic-generate="knot"]` as today. No small board.

## The card

"Knots and links" gets the two buttons of every lesson, "Show me the result" and "Guide me", and one row: "Postscript: Type a PD code" with "Guide me". The
four rows go away, and with them `wayOf`. Blurb: "Draw a knot on a board. The workspace names it, and you can switch its crossings."

## Guide me

| # | Step | Text |
|---|---|---|
| 1 | New object → Mosaic Diagram (D · Modify and the board open) | as today; done: "D is an empty board. Press Next." Lit when done: the board |
| 2 | Choose | "How do you want to draw the knot?" Three buttons in place of Next: "Draw one stroke", "Drag tiles", "Choose a preset" |
| 3 … | The chosen way | see below |
| then | Generate, name, switch a crossing, Tip | as today |

- **Draw one stroke:** the stroke step as today, on the one board.
- **Drag tiles:** "Open Drawing tools." → "Set Mode to Tiling." (one step, the text follows the state), then the two tile steps as today. If the tile list is out of sight later
  (tools closed, other mode), these sentences come back.
- **Choose a preset:** highlight Preset in D · Modify: "Choose a knot in Preset."; done as soon as D holds a closed curve with a crossing: "The board shows it.
  Press Next." The user may choose again.
- Texts that say "press clear in D · Modify" become "press Clear.": the button is right under the board.

Step 2 in the engine: a step may have `choices`, a list of `{ title, steps }`. The buttons stand in the bar where Next is, in one row if they fit (440 px wide bar), wrapped on
a phone. Pressing one puts its steps after this step and goes on. Until then the counter shows only the step number ("1", "2"); afterwards "3/6". Back from step 3 comes to
step 2 with the empty board, and another way can be chosen. Skip takes the first way. Nothing is lit in step 2 except the bar; a blocked click pulses the buttons. The
buttons are ordinary ones (`btn btn-ghost`), all three alike.

## After the last step

The note "Now you can enter a knot. ✨" has "Draw another way" (starts the guide again on a blank workspace) and "Postscripts: Type a PD code". The result
page has "Show me how" and the same postscript.

"Type a PD code" (`knot-pd`, `parent: 'knots'`) keeps its steps: new K, open it, the code, name, switch, Tip. It starts on a blank workspace, also from the notes, since it
makes a new K. It has no result page of its own.

## The highlighted line

Today a dark line as thick as the drawing covers the tiles. Instead a pale band, like a marker pen: accent colour, opacity .28, width about .27 of the hexagon's radius, round
ends, no other outline. The curve is the one of today (circular arcs of the board).

- Stroke: the whole curve.
- "Click the tile until it fits the highlighted line.": only the part inside the highlighted hexagon (two arcs for a crossing tile, one for a bend). The hexagon
  keeps its outline.
- The arcs of a crossing tile are separate curves, so a ring needs more than one line. The band may reach beyond its box: do not clip it.
- When a click is blocked, `emphasize` draws a rectangle around such shapes for a moment. A ring with a shape should thicken its own line instead.

Reference: `implement_plan/ui_review_screens/2026-12-27-new-tutorials/line-styles.png`, B for the stroke and C for the tiles.

## Tests

`knots_ui_test`: the lessons are now `knots` (result, Show me how), `knots` with each of the three ways, and `knot-pd`; keep `--lesson=` with the names `knots`, `knot-stroke`, `knot-tiles`,
`knot-preset`, `knot-pd` as names of the test paths. Mouse and touch, 1280x720 and 390x740. Add: Back from the first step of a way to the choice and another way; the choice by keyboard; closing Drawing tools
during a tile step; the bar never covers board, tile list or Preset. Drop the parts about two boards. Monkey test: `knots`, `knot-pd`; it must also press the choice buttons. Input test: card, texts, choice, counter, Back, bands.

You cannot start a browser in your sandbox; I run the UI tests. The product part may not be finished when you test; use the contract above. Run and report:

    node --check js/math_workspace_tutorial_catalog.js
    node --check js/math_workspace_tutorials.js
    node --check js/math_workspace_tutorial_knots_ui_test.js
    node --check js/math_workspace_tutorial_monkey_ui_test.js
    node js/math_workspace_tutorial_input_test.js
    git diff --check

Report: what changed per section with line counts (added, removed), every assumption, anything you left out.

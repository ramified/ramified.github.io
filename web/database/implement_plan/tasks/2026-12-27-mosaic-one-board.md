# One board for a Mosaic Diagram

The user (2026-12-27): "这个modify panel太长了，你有啥建议？或许还是应该把第三个塞主界面？", "画板和工具都放主界面", "或许工具就像2d slice中的display option一样，
可以点开来看更多内容". Pictures: `implement_plan/ui_review_screens/2026-12-27-new-tutorials/board-tools-mockup.png`.

Today a Mosaic Diagram D has two boards: a small one in D · Modify (with all the tools; the panel is 987 px high in Tiling mode) and the large
one, `mosaic-view`. After this change there is only the large one, and its tools are with it.

Another agent changes the tutorials at the same time. **Your files:**

- `js/math_workspace/build/editors/mosaic_panels.mjs`, `js/math_workspace/build/editors/object_panels.mjs`
- `js/math_workspace_objects.js`, `js/math_workspace.js`, `js/math_workspace_topology_ui.js`, `js/math_workspace_mosaic.js`
- `js/build_math_workspace_topology_presets.mjs` and the file it writes
- `css/math_workspace.css`, `math_workspace.html` (only cache queries of your files)
- tests: `js/math_workspace_mosaic_ui_test.js`, `js/math_workspace_mosaic_ownership_ui_test.js`, `js/math_workspace_topology_ui_test.js`,
  `js/math_workspace_mosaic_test.js`, `js/math_workspace_topology_test.js`
- the generated files, only through `node js/build_math_workspace_native_editors.mjs`

Never touch `js/math_workspace_tutorial*`, `css/math_workspace_tutorials.css`, `js/mosaic_calculator.js`, `mosaic_calculator.html`, `assets/`,
`archive`. Keep line endings (some files are CRLF). Nothing is committed; the working tree holds other finished work, keep it.

Smallest code: this change should mostly **move and delete**. The code that kept two boards in step goes away: `syncMosaicTools`, the
`mosaic-tools` and `mosaic-drop` messages, `diagramUnderbar` in the Modify surface.

## 1. The board and its tools (`mosaic-view` of a Mosaic Diagram)

Use the shared part that 2D slices use for "Display options" (`__mountDisplayOptions` in `object_panels.mjs`): same look, same behaviour, the
panel grows downwards and the picture keeps its size. Give the helper a label argument; the default stays "Display options".

Below the board, one row that is always visible:

    ▸ Drawing tools                         10 open ends   [Clear]

- `#status-line` and `#clear-board` are the original controls (today in `.mosaic-underbar` under the small board), at the right end like "Reset view" of
  a slice. No `#info-line`. The row must fit in a pane 340 px wide.
- "Drawing tools" is closed at first. Opened, it shows the original input card: Mode and what belongs to the current mode (Tiling: Click action and
  the tiles; Draw: its three selects; Decoration, Pieces, Pick as today). The Diagram row is not here (see 2).
- The tiles use the available width: one or two rows in a wide pane, more in a narrow one. The caption "Tiling preferences" goes away if the tiles
  need no caption here.
- Everything that works on the small board today works here: draw, tiling with click, drag and right-click, touch, decoration, pieces, pick, Clear
  (only the diagram, never the space), pointer gestures that start in the tile list and end on the board.
- Mode and the other tool values survive another edit of D, a change of D from outside, saving and loading, and `captureWorkspace` /
  `restoreWorkspace`. The tile list is there again after a restore in Tiling mode (`afterRestore`).
- `mosaic-view` of a Mosaic **Space** stays read-only and has no row.

## 2. D · Modify

Only: Name, Mosaic space, Diagram, Preset, Generate Knot / Link, Generate Dual Graph. A plain form like K · Modify, without a native editor and without a
board. Remove the sentence "Decorations belong to this diagram. …".

- **Diagram** (`data-mosaic-diagram-type`): "Knot / link" (`link`), "Dual graph" (`dual`). Same effect as the native `setDiagramType`: going from `dual` to `link`
  removes vertex tiles (after the same question, only if there are any) and the decorations.
- **Preset** (`data-mosaic-preset`): "Choose a preset…" and the five knots and links of the standalone page, which the workspace lost: it kept only their PD
  codes. Let `build_math_workspace_topology_presets.mjs` also write their tiles (row, col, tile; no empty cells) and use them here; values are the ids, labels
  as in K · Modify. All five are drawn on a hexagonal 5 × 5 board.
  - Choosing one replaces the drawing of D (tiles, decorations, pieces …), sets Diagram to `link` and keeps the space.
  - The menu names the preset that D is now, as in K · Modify; after another edit it says "Choose a preset…".
  - If the space is not hexagonal, is smaller than 5 × 5 or lacks one of the tiles, D stays as it is and the panel says "This preset needs a hexagonal space of
    at least 5 × 5."
- The sentences for a missing or changed space (`mosaic.issues`) still appear here.
- Generate works as before, also when D · Modify is the only open panel, and its error stays visible.
- Workspaces saved with the old panel open without errors.

## 3. When the board opens

- New object → Mosaic Diagram opens D · Modify at the side and the board in the main area, as Generate already does for K. The other kinds do not change.
- "Edit source" in K · Modify opens both as well.
- Double-click on D and right-click → Modify stay as they are.

## 4. Dual graph on the large board

An old note says: in Dual graph mode the large board leaves the cell of a straight edge blank, the small one shows it. The small one is gone now, so the
large one must show everything. Check the paths by reading the code; I check in the browser.

## Tests

Real pointer events as in the present tests. `mosaic_ui`: what it tests on the small board today moves to the large one (one stroke, closing in the first tile,
open ends, Clear, tiling by drag and by click); tools closed at first; opening them does not change the size of the picture; Mode survives edit, capture and
restore; each preset gives its knot after Generate, the menu follows, a square space gives the sentence; New object opens both panels; no control of D
overlaps another at 1280 x 720 and 390 x 740. Node: the preset tiles give the same PD as the preset of K; the generated file is up to date.
Repair the other tests that used the small board (`mosaic_ownership`, `topology_ui`); say which assertions you dropped and why.

You cannot start a browser in your sandbox; I run the UI tests. Run and report:

    node --check js/math_workspace_objects.js
    node --check js/math_workspace_topology_ui.js
    node js/build_math_workspace_topology_presets.mjs --check
    node js/build_math_workspace_native_editors.mjs
    node js/build_math_workspace_native_editors.mjs --check
    node js/math_workspace_mosaic_test.js
    node js/math_workspace_topology_test.js
    node js/math_workspace_knot_operations_test.js
    node js/math_workspace_objects_test.js
    node js/calculator_input_drafts_test.js
    git diff --check

`math_workspace_tutorial_input_test.js` belongs to the other agent; it may fail while they work.

Set the cache queries of your changed files in `math_workspace.html` to `20261227-one-board-1`. Report: what changed per section with line counts
(added, removed), every assumption, anything you left out.

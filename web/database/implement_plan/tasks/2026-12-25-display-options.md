# Display options: below the picture, one row per object

APPROVED by the user, 2026-12-25 ("和菜单一起做": this menu, then `2026-12-25-formula-line.md`). Do this file first and alone; the formula line is a second task on the same files.

Why: settings of different objects stood mixed in one popup, the popup covered other panels, and the row above the picture repeated what belongs to single objects.
Reference patterns: layer lists (QGIS, Figma): one row per layer, its own settings in that row.
Sketches in `implement_plan/ui_review_screens/2026-12-25-weyl-chambers/`: `menu_no_toolbar.png`, `menu_no_toolbar_phone.png`, `menu_place_below_phone.png` (place), `menu_proposal.png` (rows for A3, a cube, both; still drawn as a popup). Ignore the formula and λ controls in them.

## Result

### 1. Place
- The row above the picture goes away. Directly under the picture (and under "Move slice" where there is one) stands one line: "Display options" with its disclosure triangle at the left, "Reset view" at the right end.
- "Display options" folds the options out below that line. Closed at first; stays open until the user closes it. No popover any more: nothing is covered, a click in the picture does not close it.
- Opening makes the panel longer by the height of the options; the picture keeps its size. Closing gives the old height back. The height that the user sets by dragging the edge is the height without the options, also when dragged while open. This holds for a picture in the main pane, in both panes of the split view (each pane by its own options) and as a card at the side. The page never scrolls by itself.
- Wide panels: two columns, the whole picture left, the objects right, with a vertical line (`1px solid var(--border)`) between them. Narrow panels: one column with a horizontal line between the two parts. Use the width of the panel (container query), not of the window.
- The same mechanism for every picture that uses `__mountDisplayOptions` (slices and Young diagrams). Delete the positioning code of the popover.

### 2. Left part: the whole picture
Zoom, Range, axes; Point bound (only if an object with points is shown), Depth effect (n ≥ 3); Frame: selection, "Basis", "Labels". Same behaviour as now.

### 3. Right part: rows
Headings as now: "𝔤 · A2" for each Lie type, then "Objects", then "Other frames". "Clear" and "Collect" stand at the right end of the first heading (also when there is no object).
One row per object: box(es), name, settings. The settings appear only while the object is shown.

Boxes:
- Dimension 2: one box. Dimension ≥ 3: two boxes in columns headed "Proj." and "Slice" (aria-label "<name>: Projection", "<name>: 2D slice"). A cell is empty where the kind has no such picture.
- Ticking a box shows exactly that picture of the object and adds the object to the display if needed. Unticking hides that picture; the object stays in the display (so a tutorial or a saved view that refers to it does not lose it). In dimension 2 the box works as today, and ticking always makes the object visible, also in an old saved view where both layers were off.
- There is no switch for all objects at once any more. The state stays per object in `layers`.

Settings by kind, from one table in the engine; the workspace renders them generically (segments, checkbox, slider), no code for single kinds in the workspace:
| kind | settings |
|---|---|
| character | Numbers \| Dots |
| Dynkin lattice | Weights \| Roots (default lattice only, see below), checkbox "ω" or "α" (= labels: the basis arrows), Size |
| other lattice | Size |
| roots | All \| Positive \| Simple (default roots only) |
| weyl | "through" 0 \| −ρ |
| tropical | Labels, Surface outline (n ≥ 3) |
| every other kind with labels | Labels |
Numbers | Dots and "through" are stored per object (in `style`, which is already saved per layer). "Surface outline" keeps its present storage. "through" was never released, so no migration.

Default helpers. Under every Lie type heading the rows "Lattice", "Roots", "Chambers" are offered, as "Chambers" is today for χ (created on first tick by `ensureDefault`). One general table of variants replaces `ensureWeyl`:
- lattice: Weights (`MathWorkspaceDefaults.weightLattice`), Roots (`dynkinLatticeKind:'root'`);
- roots: All, Positive, Simple (`rootSignMode`);
- weyl: one variant.
A row stands for all variants of that helper; the segment swaps the shown default object for the other one and takes over its boxes and Size. An object that the user made (not `isDefault`) has its own row with its own name and no variant segment (its kind is changed in Modify). χ keeps its weight lattice whatever is shown.
Only one variant is shown at a time. A newly attached object with points takes the current Point bound (one rule instead of the present χ/Λ special case).

### 4. New in the engine
- `rootSignMode: 'simple'` (also in the Modify of roots).
- Dots for χ: solid discs, radius `weightInfoDimensionDotRadius`, colour `#1f5f9c`, negative `#b03a2e`, no numbers. The marks of the terms stay.
- 2D slice for objects made of points (lattice, roots, point, vector where it makes sense): only the points on the plane (tolerance as in `dynkinGrid`). One general rule, not one per kind. Off by default, so existing pictures do not change; Projection stays their default.
- A root that coincides with a drawn number or dot of χ stays visible: draw the root with a radius a little larger than that circle, below it, so that it shows as a ring in the root's colour (V(1, 1) in A2).

### 5. Tutorials (must work and pass, no other changes of content)
Cube, tropical, Verma and its postscript refer to the row above the picture or to the popover.
- `sceneLesson`: `projection`/`slice` become the boxes in the row of the lesson's object. A step whose control is folded away first cues "Open Display options." (as `displayStep` does), then the control.
- Copy: "Untick Slice.", "Now tick Slice and untick Proj.", "Tick Slice.", "Now untick Proj.", "Tick Proj. again, then drag Move slice." and so on: the words of the columns. Conclusions may keep "Projection:" and "2D slice:".
- `prepareWalkthrough`: "Turn on Proj. and Slice in Display options first."
- Remove the popover support from `js/math_workspace_tutorials.js` and the hint "Tap the picture to close the menu." with `atPicture`, if nothing else needs them.
- Principles: nothing moves except Next when a step completes; the bar never covers target, work area or result; no automatic scrolling, the existing "Scroll down to continue." is used.
- The buttons "Click a weight …" move for now, unchanged, to the end of the left part of the options (group "Click a weight"); the next task removes them.

## Limits
- Product code: aim at a net growth of at most about 150 lines; the popover code, the toolbar groups, `ensureWeyl` and the popover support in tutorials go away. Report the count. No code for rare details; ask in the report instead.
- Existing look: `slice-segmented`, `btn btn-ghost`, `input-label`, native checkboxes. No new styles beyond the grid and the two lines.
- Generated files only through `node js/build_math_workspace_native_editors.mjs`. Never touch standalone calculators, `archive`, `assets/`. No commit. Do not revert or reformat other uncommitted work in the tree.
- Bump `?v=` of changed files to `20261225-display-1` in `math_workspace.html` and `math_workspace_tutorials.html`.
- Follow `implement_plan/math_workspace_tutorial_principles.md`; correct sentences there that speak of the popover.

## Tests
Extend `js/math_workspace_character_ui_test.js` (or the test that fits) by: options closed at first, open/close keeps the picture's size and gives the panel height back, also after dragging the edge; a click in the picture does not close them; one row per object under each heading; boxes in dimension 2 and 3; settings only while shown; Weights|Roots keeps χ and its numbers; All|Positive|Simple counts for A2 (6, 3, 2); Dots; slice of a lattice in A3 shows fewer points than the projection; two χ with different Numbers|Dots; save and restore; phone 390x740 without horizontal overflow; Young diagram options.
Run (at most 4 browsers at once, each part in parallel, nothing twice):
- `node js/math_workspace_character_ui_test.js`, `node js/math_workspace_tropical_ui_test.js`, `node js/math_workspace_slice_drag_ui_test.js`
- `node js/math_workspace_tutorial_input_test.js`, `node js/math_workspace_slicing_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_defaults_test.js`
- `node js/math_workspace_tutorial_cube_ui_test.js`, `node js/math_workspace_tutorial_verma_ui_test.js` with and without `--postscript`, the tropical tutorial test: one desktop size (1280x720) and one phone size (390x740) each
- `node js/build_math_workspace_native_editors.mjs --check`, `git diff --check`
Known failures that are older than this work: creation (line 18), default_cleanup_ui, defaults_ui, slicing_ui, degenerate_lie_ui, geometry_collection_ui, root_system_ui, strands_sidebar_ui, presentation_ui, asset_views_ui. Leave them, but adapt selectors there if a control moved.

## Report
Write `2026-12-25-display-options.md.report.md` next to this file: what was done, line count, test results with output for failures, decisions and open questions.

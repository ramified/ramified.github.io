# Overview: make objects by clicking, move arrow ends; lesson 2 built in the Overview

Approved by the user on 2026-12-30 ("全部做"). Read `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md` and
the end of `implement_plan/tasks/2026-12-29-characteristic-classes-lessons.md` first.

## Ground rules

- Everything in the working tree is uncommitted work of the user and of other sessions (matrix lessons, tutorial map, characteristic
  classes). Keep all of it. No git command that writes. No commit.
- Never touch `archive/`, `ramified_minigames*`, `sheaf_complex_calculator.html` or `js/sheaf_complex_calculator.js` (the standalone calculator).
- Smallest solution for the normal case. No code for rare details, no new visual style, no new colours, no pills. Aim: about 130 lines of
  product code, about 60 lines in the lesson. Report the real line counts.
- Prefer changes in `js/math_workspace/build/editors/object_panels.mjs` over changes in `js/math_workspace/sources/`. One line in
  `js/math_workspace/DIVERGENCE.md` only if a source copy changes.
- Interface text is English and uses math notation.
- Only the "Variety and Sheaf Overview" (`sheaf-view`) changes. The "Category and Functor Overview" stays as it is.

## Part 1. The row "Add object" (`js/math_workspace_objects.js`)

Now: the row is hidden as soon as `refs.asset` is set (`refreshReferenceSelectors`, the `assetView` rule), so it appears and disappears.

1. In `sheaf-view` the row is always visible. Label "Add object". After each choice the select goes back to its placeholder
   "Choose an object to add…"; it never shows a chosen object.
2. The list starts with `New variety`, `New sheaf…`, `New map…`, then the disabled separator `────────`, then the existing assets as now.
   Follow the `:new` option of the LR operand select (`updateSelector`, `referenceControl`).
   `New sheaf…` and `New map…` are disabled while the picture shows no variety.
3. `New variety` creates at once with `api.create('variety')`.
4. `New sheaf…`: the picture asks for one variety, then `api.create('sheaf',{data:{base:key}})`.
   `New map…`: first the domain, then the codomain, then `api.create('map',{data:{domain,codomain}})`. The same variety twice is allowed.
   Check that the defaults (type, name) are the same as when the New dialog makes the object with this data.
5. The new object is added to `refs.nodes`, is selected (picture and Assets selection), and its Modify opens at the side exactly as after the New dialog.
   The Overview stays the visible tab.

### Picking inside the picture (`object_panels.mjs`, only `sheaf-view`)

- The host starts it through `objectIO('pick', ...)`; the editor reports the picked asset keys through one option callback.
- Reuse the calculator's pick mode: `state.canvasPickEnabled = true` already blocks label dragging; `activePickFlow` returns
  `{allowedObjectKinds, candidate, selectedState, candidateClass, handle}`; styles `is-pick-candidate`, `is-map-codomain-candidate`, `is-map-domain`
  exist. Enter on a focused label works through `handleCanvasPickClick`.
- While picking, the varieties are highlighted and one short line lies over the top left corner of the picture (existing hint style, not a new
  look, `pointer-events:none`, so that nothing moves): "Click a variety." / "Click the domain." / "Click the codomain."
  With a coarse pointer: "Tap …". The chosen domain stays marked while the codomain is chosen.
- Nothing is created before the last click. Cancel: Esc, a click on the blank area, Clear, Collect, another choice in Add object, closing the panel.
  After a cancel the line and the highlight are gone and labels can be dragged again.
- Clicks on sheaves and maps during picking do nothing.

## Part 2. Arrows (`object_panels.mjs`, `overview_arrows.mjs`, host callback in `math_workspace_objects.js`)

Now: the two end squares (`anchor:0`, last anchor) of a selected map lie under the labels of its ends, and `setMapControlPoint` ignores them.

1. For a selected map of type `ordinary` or `sheaf`, the two end squares sit on the visible ends of the painted arrow
   (`mapCurveGeometry` is already clipped by the labels), above the labels, and can be grabbed with mouse, pen and touch.
   Dragging one: the arrow end follows the pointer, possible targets (varieties for `ordinary`, sheaves for `sheaf`) get the pick highlight,
   dropping on a target sets `domain` or `codomain` to it. Dropping anywhere else, or `pointercancel`, puts the arrow back.
   Idea: during the drag let `mapEndpointLabels` return a pseudo label at the pointer for that end.
   The bend handles and inner anchors keep working. Types `composition` and `abel-jacobi` get no draggable ends.
2. The same for a selected sheaf whose own data stores its base and whose Modify shows the field "Base variety": one square at the lower end of
   the line, dropping it on another variety sets `base`. Sheaves whose base follows from other data (ideal sheaf, pullback, sequence term, sum ...) have none.
3. The write goes through `api.update(ref,{data})`, with the same checks as Modify. If it is refused, the picture goes back and the panel shows the
   reason in its message line. An open Modify of that object shows the new value (no "Conflict" when it has no unsaved edits).
4. Two maps with the same two ends (also self-maps, also f: X → Y with g: Y → X) must not be drawn on top of each other when they have
   no stored curve. The calculator has `nextDefaultMapBend` and `nextDefaultSelfMapAngle`; the projection sets `curve:null` and
   `overview_arrows.mjs` sets `defaultBendPx=0`. A curve the user has shaped is kept.
5. A double click (double tap) on a label opens the Modify of that object at the side.
6. Outside picking and outside the end squares nothing changes: dragging a label moves it, dragging it out of the picture removes it.

## Part 3. Lesson 2 "The ideal sheaf of a point" (`js/math_workspace_tutorial_catalog.js`, `classLessons`)

New steps, still six:

1. Open the Overview of X₄ (`openDiagramCue`; done text "A line joins a sheaf to its base."). If it is open already, the step is done.
2. Point: Add object → New variety, then Type = Point in Modify.
3. Map: Add object → New map…, click p, click X₄.
4. Ideal sheaf: Add object → New sheaf…, click X₄, then Type = Ideal sheaf, Source map = f, tick the box.
5. Characteristic Classes. 6. Step by Step. As now.

How:

- One shared rule in `objectStep`: when the object does not exist yet and the Overview is visible, the cue is the Add object row; otherwise the present
  cue (`createObjectCue`) is used. So lessons 1, 3 and 4 get it for free, and Assets → New… stays an accepted way everywhere.
  Do not write a second helper for lessons 3 and 4.
- Cues (one short line each): on the select "Set Add object to New variety." / "… New sheaf…." / "… New map….", then in the picture, on the label:
  "Click p: the domain." / "Click X₄: the codomain." / "Click X₄." (use `activate()` for the touch wording, names through `name(s, role)`).
  The product's own line in the picture says nearly the same; that is fine, keep both short.
- Wrong but natural actions must recover, never dead-end: domain and codomain swapped or another variety picked → the existing Modify cues
  ("Set Domain to …") correct it, and moving the arrow end in the picture counts too; picking cancelled → back to the Add object cue;
  Overview closed or another tab in front → a cue leads back ("Select the … tab"); the object was made through Assets and is missing in the picture →
  the next step that needs it asks for it in Add object.
- Light and usable: the whole Overview (row and picture), Assets and the Modify in use. Nothing the step does not need, never a dimmed target.
- The bar never covers the row, the label to click, or Modify. Every step works by touch at 390 px and on an iPad size.
- Step 5 needs I_p selected. After step 4 it is; if not, clicking its label in the picture must also count, not only the tile in Assets.
- `perform` (Skip, Show result, standalone starts) must give the same objects and the Overview with all of them. No auto layout on behalf of the user in the guided way.
- `overview('new')` in lesson 4 stays.
- Stay open is not mentioned anywhere.

## Part 4. Tests

- New `js/math_workspace_overview_add_ui_test.js` (model: `js/math_workspace_overview_drag_ui_test.js`; harness in
  `js/math_workspace_drag_regression_test.js`), real mouse events and one touch pass at 390 px:
  row visible in every state (opened from an asset, after a choice, Clear, Collect, after dragging the last object out); disabled options in an empty picture;
  new variety / sheaf / map with the right ends; self-map; each way to cancel creates nothing and gives dragging back; end square moves domain,
  codomain and base; drop on blank and `pointercancel` change nothing; ideal sheaf has no square; two maps with the same ends differ on screen;
  double click opens Modify; an open Modify shows the moved end.
- `js/math_workspace_tutorial_classes_ui_test.js`: lesson 2 follows the new steps with real clicks at all three sizes, plus one run that makes
  the point through Assets, one with the picks swapped, one with a cancelled pick. Update `js/math_workspace_tutorial_input_test.js` if step counts or texts are listed.
- Adjust old tests only where they describe the old row. If a browser test fails, decide whether the product or the test is wrong, and say which.
- Keep each test script near one minute; the machine may run at most 4 browser tests at the same time.

If the browser cannot be started inside the sandbox, do not work around it: write the tests, run everything that needs no browser, and say so in the report.
The main session runs the browser tests.

## Commands

    node js/math_workspace/build/build.mjs
    node js/math_workspace/build/build.mjs --check
    node js/math_workspace_objects_test.js
    node js/math_workspace_panel_catalog_test.js
    node js/math_workspace_panel_registry_test.js
    node js/math_workspace_sheaf_model_test.js
    node js/math_workspace_tutorial_input_test.js
    node js/math_workspace_overview_add_ui_test.js
    node js/math_workspace_overview_drag_ui_test.js
    node js/math_workspace_overview_selection_ui_test.js
    node js/math_workspace_self_loop_ui_test.js
    node js/math_workspace_open_display_ui_test.js
    node js/math_workspace_tutorial_classes_ui_test.js

Bump the cache queries of changed files in `math_workspace.html` (objects, catalog, css, and the native manifest entry the way the build expects it), and in
`math_workspace_tutorials.html` where the catalog is loaded. One or two sentences in `implement_plan/math_workspace_object_panels.md` about the Add object row,
picking and arrow ends.

## Report

Files changed with line counts, tests run with results, tests not run and why, open issues, and anything in this spec that turned out to be wrong.

## Acceptance (2026-12-30)

Small fixes made while accepting:
- Lesson 2: the cue reads "Set Add object to New map." After a map is picked in the picture, its arrow is the highlighted result, so phones no longer ask to swipe.
- Scene fit: labels stay clear of the buttons Clear, Show and Collect in low windows.
- `__workspaceSpreadMaps`: an arc kept the control points of an older layout and folded into a corner when the next arrow rearranged the picture. Every arc the user did
  not shape is now drawn again from its bend; arrows already shown keep their bend and only a new arrow looks for a free one. `overview_add_ui_test.js` checks both.

Open: at 820x1180 in lesson 3, step 1, there is no free place for the bar until the box is ticked, so the bar jumps from the top to the bottom on completion.
It does not happen at 820x1106, 1180x746 or the three usual sizes. The older test page was never run at this size. Not fixed: the rule sits in the shared engine
(`updatePlacement` moves the bar as soon as it can uncover a protected area).

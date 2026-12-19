# Part A: drag to rotate, Move slice, Reset view (Projection / 2D Slice views)

Design approved by the user on 2026-12-19 after trying a prototype. Part B
(`2026-12-19-slice-view-layout.md`) regroups the toolbar afterwards; do not do Part B here.

## Goal
In `math_workspace.html`, dragging the canvas of a `geometry-view` or `slicing-scene` panel rotates the picture like any
3D viewer, with mouse, pen or one finger. The user does not need to create or open a Frame.
No tutorial work. No control for v4 and above (undecided).

## Facts found
- `js/math_workspace/sources/js/higher_dimensional_slice_touch.js` ignores `pointerType === 'mouse'`.
- `bindTouchControls()` in `sources/js/higher_dimensional_slice_explorer.js` (~9390) reads the editor's own
  `#slice-touch-mode`. The view and the Frame Modify panel are separate editor instances, so "Rotate slice" chosen in
  the Frame panel never reaches the view; a touch drag there always translates.
- A view edit of the frame is already written to the bound frame asset (`collect` in
  `js/math_workspace/build/editors/slicing_panels.mjs`, then `api.update`, `js/math_workspace_objects.js` ~580).
- A view opened without a user frame is bound to a hidden default frame (`isDefault`, `js/math_workspace_defaults.js`).
- Drawing uses an orthonormal basis q1, q2, ... obtained from the stored basis v1, v2, ... (`__withOrthonormalFrame`).

## Behaviour (workspace scene views only)
### Rotation
1. q1 points right, q2 up, q3 at the viewer. For a drag (dx, dy) in CSS px, dy positive downwards, angle =
   180° × distance / min(canvas width, height):
   - a from dx: R q1 = cos a·q1 + sin a·q3, R q3 = −sin a·q1 + cos a·q3 (drag right: the front moves right);
   - b from dy: R q2 = cos b·q2 − sin b·q3, R q3 = sin b·q2 + cos b·q3 (drag down: the front moves down).
   Apply the rotation R to **every** stored basis vector, so a user's non-orthonormal basis keeps its lengths and
   angles. Directions orthogonal to q1, q2, q3 stay fixed. No pole clamping, no inertia.
2. Pivot: let t = p·q3 and c = p − t·q3 at the start of the drag. c and t stay fixed during the drag and
   p = c + t·(R q3). With the default frame this means the slice keeps its depth while the object turns about its centre.
3. Dimension 2: dragging does nothing, cursor stays `default`.
4. The rotation is saved in the bound frame asset (default or user frame) and survives refresh, tab switching and
   split/single view. A hidden default frame stays hidden and bound; dragging never creates an asset. Views that share
   a frame turn together (intended).
5. An open Frame Modify panel of the same frame follows. A focused uncommitted draft in it is kept
   (`implement_plan/input_editing_principles.md`).
6. A press that moves less than 4 px (mouse) or 8 px (touch, pen) is a click/tap and picks exactly as today, once.
   After a drag the browser click must not pick. Only the primary button drags. While `activeVectorTarget` is set,
   dragging does nothing and picking works as today.
7. Releasing outside the canvas, `pointercancel`, lost capture and blur all end the drag.
8. Two-finger pinch still zooms and never rotates. The wheel still scrolls the page.
9. Cursor: `grab` on empty canvas, `grabbing` while dragging, `pointer` over pickable things as today.
10. Accumulate movement and apply at most once per animation frame; always apply the rest on release.

### Depth cue
In dimension ≥ 3, projected **edges** are drawn fainter and thinner the further back they are (by the q3 coordinate of
the edge midpoint, normalised over the displayed object): from about 30% opacity / 40% width at the back to full style
at the front, back edges drawn first. Always on, no setting. The 2D slice outline and fill, points, labels and axes keep
their style. When all edges have the same depth, use the full style. The standalone calculator is unchanged.

### Move slice
A range slider labelled "Move slice" in one row directly under the canvas, existing range style.
- Value t = p·q3. Changing it sets p += (t_new − p·q3)·q3 and nothing else. Live while dragging, coalesced per frame.
- Range ±r, r = the largest distance from c to a vertex of the displayed finite objects, capped by the viewport box
  radius; use the box radius when nothing finite is displayed. If the current t is outside the range, widen the range
  to include it; never change p by rendering. Use about 200 steps, and make 0 reachable.
- Hidden in dimension 2. Disabled while "2D slice" is off. The slider must not be rebuilt while it is being dragged.

### Reset view
Rename the workspace view's "reset screen" button to "Reset view". It resets zoom to 1 and restores basis and position:
- hidden default frame: identity basis and p = 0;
- user frame: the values it had before view drags or Move slice changed it. Keep that baseline per frame asset (shared by
  all views of the frame); an edit of the frame from anywhere else (Modify panel, import) becomes the new baseline. A
  user's own frame is never replaced by the identity.

### Frame Modify panel
Hide the "Touch drag" row (`#slice-touch-mode` and its help line) in the workspace: it has no effect there. Keep the
element because code reads it. Adjust the one layout assertion in `js/math_workspace_slicing_ui_test.js`.

The standalone `higher_dimensional_slice_calculator.html` and live `js/higher_dimensional_slice_*.js` must not change.
Never read or write `web/database/archive`.

## Files
- Workspace copies under `js/math_workspace/sources/` and/or `js/math_workspace/build/editors/slicing_panels.mjs`; prefer
  the adapter where it stays simple. `js/math_workspace_objects.js` for the baseline if needed. Record source-copy
  changes in `js/math_workspace/DIVERGENCE.md` in the existing style.
- Rebuild with `node js/build_math_workspace_native_editors.mjs`; do not hand-edit generated files. Bump the cache
  queries by the existing convention.
- New `js/math_workspace_slice_drag_ui_test.js` with the helpers of `js/math_workspace_drag_regression_test.js` and real
  CDP mouse and touch input, no synthetic events:
  - 3D cube, default frame: drag right then down gives the predicted basis (1e-6), p = 0, asset count unchanged;
    same by touch; same with a user frame selected, including a non-orthonormal one;
  - after Move slice to t ≠ 0, a drag keeps t and c;
  - cube turned corner-on (basis set through the asset API) with t = 0: the slice has 6 vertices;
  - dimension 4: q4 unchanged. Dimension 2: nothing changes and no slider;
  - click on a vertex picks once; a drag starting on a vertex rotates and does not pick;
  - release outside, then move: no rotation; pinch zooms only;
  - Reset view for the default frame, a user frame, and a user frame edited in Modify after a drag;
  - an uncommitted draft in an open Frame Modify panel survives a drag;
  - 120-cell: a 20-step drag ends with the correct basis; print the elapsed time.

## Constraints
- The working tree has uncommitted work from earlier tasks in several of these files. Keep it; do not revert, reformat
  or commit. Keep the diff focused. No new visual styles.
- Do not weaken other assertions. List every change to an existing test.

## Acceptance
```
node js/math_workspace/build/build.mjs --check
node js/math_workspace_slicing_test.js
node js/higher_dimensional_slice_touch_test.js
node js/math_workspace_slice_drag_ui_test.js
node js/math_workspace_slicing_ui_test.js
node js/math_workspace_viewport_ui_test.js
node js/math_workspace_root_system_ui_test.js
node js/math_workspace_asset_views_ui_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_drag_regression_test.js
node js/math_workspace_tutorial_input_test.js
```
Known before this task: `math_workspace_slicing_ui_test.js` (line 338, width 0) and `math_workspace_viewport_ui_test.js`
(line 30, "moving never remounts the renderer") already fail. Also failing before this task: the root_system, asset_views, linear_category, layout and polish UI tests. Do not edit them to hide that; report whether they change.
If the sandbox cannot launch Edge, say so and leave the browser tests to the main session.

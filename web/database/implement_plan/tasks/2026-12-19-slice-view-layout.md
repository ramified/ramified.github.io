# Part B: simpler controls around the Projection / 2D Slice canvas

Design approved by the user on 2026-12-19. Requires Part A (`2026-12-19-slice-view-drag-rotate.md`).

## Goal
In split view the canvas of `geometry-view` and `slicing-scene` is squeezed by 3–4 toolbar rows above and two rows below.
Keep only what is used while looking at the picture; move the rest into one "Display options" menu.

## Layout
- **Toolbar, one row:** checkboxes "Projection" and "2D slice"; "Display options"; "Reset view" at the right end.
- **Under the canvas, one row:** "Move slice" (from Part A).
- **Display options**, in this order: zoom, axes; Frame select, Basis vectors, frame Labels; object Labels, the
  geometric-object checkboxes, Clear, Collect. Reuse the Young diagram's existing Display options popover
  (`.workspace-young-display-options`, `js/math_workspace/build/editors/object_panels.mjs` ~274): same markup pattern,
  styling, Escape and outside-click behaviour. Share the code if that is simple. It must not change the canvas size
  when it opens and must stay inside the viewport on a phone.
- If the view has no usable frame (missing, or wrong dimension), show the Frame select outside the menu with the existing
  message, so that the user can recover. Otherwise it is inside.
- **Remove** in workspace views the badges drawn over the canvas (n = 4, k = 2, active v3, "projection / exact+numeric
  2D slice"), the "1 displayed" count and the group headings that are no longer needed.
- The canvas takes the space that becomes free.

Every moved control keeps its behaviour, accessible name and data attributes. Controls keep working by touch and
keyboard. The `slicing-display` and `slicing-debug` panels stay as they are. The standalone calculator, its live JS files
and `web/database/archive` are not touched. No new visual styles.

## Tests
- Update existing tests only where they assumed a control was directly visible: open Display options first. List each change.
- Extend `js/math_workspace_slice_drag_ui_test.js`: at 1440×900 split view the toolbar is one row and the canvas is taller
  than before (it was about 340 CSS px); opening the menu changes neither the canvas rect nor the basis; every moved
  control works from the menu; Escape and outside click close it without side effects; at 390×740 the menu, toolbar and
  slider are inside the viewport and usable by touch; missing-frame recovery.

## Constraints and acceptance
Same constraints, build steps and commands as Part A, plus:
```
node js/math_workspace_narrow_layout_ui_test.js
node js/math_workspace_layout_ui_test.js
node js/math_workspace_polish_ui_test.js
node js/math_workspace_math_rendering_ui_test.js
node js/math_workspace_linear_category_ui_test.js
```

## Notes from accepting Part A
- Part A is accepted and verified in a real browser. Keep its behaviour and `js/math_workspace_slice_drag_ui_test.js` passing.
- `$('id')` finds only nodes mounted in the editor's surfaces. A control already moved into a detached toolbar group must be
  looked up in that group (`view.querySelector(...)`); the Part A draft crashed every slice view this way. Check the
  mount order for each control that you move.
- Pressing the canvas blurs an input in another panel (existing behaviour); that commits it before a drag starts.
- Part A's baseline failures outside this work: slicing_ui (line 338), viewport_ui (line 30), root_system_ui,
  asset_views_ui (line 18), linear_category_ui, layout_ui, polish_ui (line 23). Do not touch them for that.
- Use cache query suffix `20261219-slice-layout-1` for files changed here.

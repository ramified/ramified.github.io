Implemented H1–H4, including Assets picking, measured label placement, folded notation options, and manual zoom, pan, and Fit.

### Files changed

- `js/math_workspace.js`, `js/math_workspace_objects.js`
- `js/math_workspace/build/editors/{object_panels,overview_arrows}.mjs`
- `css/math_workspace.css`
- `js/math_workspace_{sheaf_model_test,overview_add_ui_test,sheaf_options_ui_test,overview_drag_ui_test}.js`

| Section | Added | Removed |
|---|---:|---:|
| H1 — Assets picking | 31 | 5 |
| H2 — Placement | 89 | 15 |
| H3 — Display options | 88 | 28 |
| H4 — Zoom and pan | 150 | 14 |

Removed Mode and the standalone Proper map row. Fit appears only when needed.

### Tests

**Passed:** All changed-file syntax checks, sheaf model, Assets, objects, creation, and input draft tests. Simulated gesture and generated-name checks also passed.

**Failed:** `sheaf_calculator_regression_test.js:337` expects a link missing from the unchanged `index.html`. The remaining regression assertions passed when the two index-link checks were excluded in memory.

### Open issues

The main session must rebuild and run the three extended browser tests, checking card picking, crowded X₄ placement, notation toggles, and zoom/pan/fit behavior. I left the build and browser runs to that session as specified.
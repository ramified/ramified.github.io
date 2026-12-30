**Part A (A1–A7) implemented.** Rebuilt the workspace bundles, updated cache queries and divergence records. Part B was untouched. No commit was made.

### Files changed

| File | +Lines | −Lines |
|---|---:|---:|
| `css/math_workspace.css` | 1 | 0 |
| `math_workspace.html` | 6 | 5 |
| `js/math_workspace.js` | 26 | 12 |
| `js/math_workspace_io.js` | 5 | 4 |
| `js/math_workspace/DIVERGENCE.md` | 7 | 0 |
| `js/math_workspace/build/editors/linear_category_panels.mjs` | 52 | 1 |
| `js/math_workspace/build/editors/slicing_panels.mjs` | 2 | 1 |
| `js/math_workspace/sources/js/matrix_calculator.js` | 43 | 41 |
| `js/math_workspace/sources/matrix_calculator.html` | 2 | 2 |
| `js/math_workspace_io_test.js` | 9 | 0 |
| `js/math_workspace_io_ui_test.js` | 35 | 0 |
| `js/math_workspace_linear_category_ui_test.js` | 65 | 3 |
| `js/math_workspace_editors/matrix.js` | 68 | 68 |
| `js/math_workspace_editors/slice.js` | 1 | 1 |
| `js/math_workspace_native_editors_v8.js` | 633 | 633 |
| `js/math_workspace_native_manifest.js` | 1 | 1 |
| **Total** | **956** | **772** |

### Tests run

- PASS `node js/math_workspace_io_test.js`
- PASS `node js/math_workspace_slicing_test.js`
- PASS `node js/calculator_input_drafts_test.js`
- PASS `node js/math_workspace/build/build.mjs --check`
- PASS additional Node smoke tests, syntax checks and `git diff --check`.

### Browser tests extended, not run

- `js/math_workspace_linear_category_ui_test.js`
- `js/math_workspace_io_ui_test.js`

Both passed syntax checks. Browser execution remains with the main session, as requested.

### Open issues

No known failing checks. Real clipboard behavior, keyboard navigation, undo and visual alignment still require browser verification. Whole-matrix paste supports one-step Ctrl/Cmd+Z undo.

The UI removal pass retained Refresh, Copy, Download and the conditional SageMathCell link. No controls or instructions were removed.
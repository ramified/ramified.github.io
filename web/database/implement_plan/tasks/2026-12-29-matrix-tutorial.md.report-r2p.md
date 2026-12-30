Implemented **R2-P only**. Matrix prompts and errors now replace previous results, singular matrix lattices draw their integer span, and export labels use the requested capitalization. No commit was made. R2-L files were untouched.

### Files changed

Line counts are relative to the working tree at the start of this task.

| File | + / − |
|---|---:|
| `js/math_workspace/build/editors/linear_category_panels.mjs` | 15 / 3 |
| `js/math_workspace/build/editors/slicing_panels.mjs` | 2 / 1 |
| `js/math_workspace/sources/js/matrix_calculator.js` | 6 / 11 |
| `js/math_workspace/sources/matrix_calculator.html` | 2 / 3 |
| `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js` | 58 / 8 |
| `js/math_workspace_objects.js` | 2 / 2 |
| `js/math_workspace_slicing.js` | 7 / 3 |
| `js/math_workspace_slicing_test.js` | 51 / 1 |
| `js/math_workspace_linear_category_ui_test.js` | 81 / 13 |
| `js/math_workspace/DIVERGENCE.md` | 10 / 2 |
| `math_workspace.html` | 4 / 4 |
| `js/math_workspace_editors/matrix.js` | 22 / 23 |
| `js/math_workspace_editors/slice.js` | 23 / 23 |
| `js/math_workspace_native_manifest.js` | 1 / 1 |
| `js/math_workspace_native_editors_v8.js` | 309 / 310 |

### Verification

**Passed** — build and `--check`, slicing, I/O, input drafts, objects, character tests, UI-test syntax check, and `git diff --check`. Additional Node checks passed for matrix error transitions and 320 generated singular matrices.

**Not run** — browser tests, as requested. The linear-category browser regression tests are written.

**UI removal pass** — removed both obsolete placeholder sentences, the duplicate prompt above Operation, and the 120px minimum height. No new controls or styles.

**Deviations** — none. `math_workspace_io_test.js` checks format IDs only, so label assertions went into the UI test.

**Open issues** — browser verification of button stillness and rendered output remains pending.
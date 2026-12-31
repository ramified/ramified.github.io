Implemented H5 and H6. The three sheaf lessons are independent branches with result previews and **4, 2, and 2 numbered steps**.

### Files changed

| File under `js/` | Added | Removed |
|---|---:|---:|
| `math_workspace_tutorial_catalog.js` | 141 | 171 |
| `math_workspace_tutorials.js` | 9 | 3 |
| `math_workspace_tutorial_classes_ui_test.js` | 211 | 176 |
| `math_workspace_tutorials_map_ui_test.js` | 2 | 0 |
| `math_workspace_tutorial_input_test.js` | 148 | 110 |

Removed redundant construction steps, Overview steps, derivations and the restart prompt. Original line endings are preserved.

### Tests

- `node --check` — all five files passed.
- Tutorial input suite — **41 checks passed**.
- Assets suite and whitespace checks — passed.
- Additional mathematical checks — passed, including both curve squares and the exact sequence.

Estimated clicks excluding Next are **22 for point, 7–8 for curve, and 11–14 for new sheaves**.

[Full ordered lesson texts and click breakdown](C:/Users/bbh8149/AppData/Local/Temp/l3-00f15afc-bee2-4016-b61b-2f909af9ccad/sheaf-lesson-review.md)

### Open issues

Browser tests and screenshots remain for the main session, as specified. No bundle build was run.

The supplemental sheaf-model test has an existing fixture error involving `__workspaceAutoPlaced`. It passed with the missing declaration supplied in memory. The out-of-scope test file remains unchanged.
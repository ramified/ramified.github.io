Implemented **R2-L, L0–L4**, including the branching engine and tests. No product files edited, build run, or commit made.

### Files changed

Line counts relative to the starting working tree.

| File under `js/` | Added | Removed |
|---|---:|---:|
| `math_workspace_tutorial_catalog.js` | 338 | 197 |
| `math_workspace_tutorials.js` | 18 | 10 |
| `math_workspace_tutorial_input_test.js` | 302 | 61 |
| `math_workspace_tutorial_matrix_ui_test.js` | 276 | 71 |
| `math_workspace_tutorial_monkey_ui_test.js` | 1 | 1 |
| `math_workspace_tutorial_verma_ui_test.js` | 1 | 1 |

### Verification

- `node js/math_workspace_tutorial_input_test.js` — **35 checks passed**.
- Syntax checks on all six files passed.
- `git diff --check` passed.

**Browser tests not run**, as requested. Matrix UI coverage was updated for all five sizes, preserving viewport and lesson selection. Browser timing, screenshots and visual placement remain unverified.

**Deviations and open issues:** Added recovery guidance for unsupported coefficient rings and invalid entries that hide the grid. Removed the obsolete Jordan/Bruhat lesson, helpers and fixed-path prompts. No new controls or styles. No known non-browser failures.
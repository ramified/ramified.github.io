Implemented B1–B4 and their tests. **Part A is untouched. No commit was made.**

| File | Lines added / removed |
|---|---:|
| `js/math_workspace_tutorial_catalog.js` | +384 / −8 |
| `js/math_workspace_tutorial_input_test.js` | +166 / −3 |
| `js/math_workspace_tutorial_matrix_ui_test.js` | +486 / −0 |
| `js/math_workspace_tutorial_monkey_ui_test.js` | +3 / −1 |
| `js/math_workspace_tutorial_verma_ui_test.js` | +4 / −3 |

**Tests passed** — tutorial input, workspace IO, slicing, objects, diagnostics, and calculator input drafts. JavaScript syntax and whitespace checks passed.

**Tests not run** — all browser tests, including the new five-viewport matrix suite, monkey tests, and screenshot review, as requested.

**Deviation** — updated the Verma browser test because it independently asserts the complete catalog order.

**UI review** — retained the existing tutorial controls and styling. No redundant buttons or instructions were added.

**Open issues** — browser interactions, overlay placement, and visual stillness remain unverified.
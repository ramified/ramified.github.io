Implemented **Part B only**. Dual cones and Affine charts now have six steps each, followed by unchanged Gluing charts.

| File | Added | Removed |
|---|---:|---:|
| `js/math_workspace_tutorial_catalog.js` | 195 | 72 |
| `js/math_workspace_tutorials.js` | 1 | 0 |
| `js/math_workspace_tutorial_input_test.js` | 144 | 36 |
| `js/math_workspace_tutorial_toric_ui_test.js` | 190 | 82 |
| `js/math_workspace_tutorial_verma_ui_test.js` | 4 | 4 |
| [Part B report](implement_plan/tasks/2026-12-28-toric-own-colours-rings.md.report-b.md) | 19 | 0 |

Counts exclude pre-existing edits.

**Tests passed.** All 30 input-test groups, syntax and whitespace checks, and math-formatting comparisons across 840 unchanged strings.

**Deviations.** Production code grew by 124 lines against the approximate 110-line target. Added two recovery cues for unexpected clicks and edits. Removed redundant setup and product instructions.

**Open issues.** Browser tests were adapted but remain unrun. Touch, layout and screenshot verification await the main session.

No Part A files changed, builds run, or commits made.
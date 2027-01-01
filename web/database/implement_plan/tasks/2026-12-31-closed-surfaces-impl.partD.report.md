Implemented **Part D only**, including all four lessons, their map entry, Back handling, and the browser test. Preserved Parts A–C. No commits or stash.

### Files changed

Line counts relative to the accepted Part C workspace.

| File | Added / removed |
|---|---:|
| `js/math_workspace_tutorial_catalog.js` | +477 / −1 |
| `js/math_workspace_tutorials.js` | +5 / −3 |
| `js/math_workspace_tutorials_map.js` | +8 / −2 |
| `js/math_workspace/build/editors/mosaic_panels.mjs` | +73 / −0 |
| `js/math_workspace/sources/js/mosaic_calculator.js` | +12 / −9 |
| `js/math_workspace_tutorial_input_test.js` | +159 / −1 |
| `js/math_workspace_tutorial_closed_surfaces_ui_test.js` | +321 / −0 |
| Both workspace HTML pages | +6 / −6 |
| Three generated bundle files | +412 / −412 |
| Part D report | +33 / −0 |

### Verification

- Tutorial input tests passed all 43 checks.
- Mosaic tests passed.
- Bundle rebuild and `--check` passed.
- Syntax and whitespace checks passed.
- Cache queries bumped.

**Browser tests were not run.** Edge cannot start in this sandbox. The new test supports both requested flags, all four default viewports, and the requested screenshot directory.

### Deviations and open issues

The final notes take precedence for interior tiles and checkbox wording. The existing phone gap predates Part B and remains unchanged. Repeated gluing instructions and the final drag success sentence were removed during the UI review.

Browser verification and screenshots remain pending.

[Full Part D report](implement_plan/tasks/2026-12-31-closed-surfaces-impl.partD.report.md)
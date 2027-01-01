Implemented Part M. Universal Cover now has one ball, one set of controls, and both Motion choices. Updated both tutorials and saved-workspace migration.

- **Files changed:** 21 code, test, and generated files. Net reduction of 18 lines, including 89 fewer lines of handwritten product code.
- **Tests:** All seven Node suites passed, including 43 tutorial input groups. Build and `--check` passed.
- **Open issues:** Edge stalled, and automatic approval review rejected both outside-sandbox retries. Browser tests and screenshots remain unverified.

Follow ball is inside Display options, following the written spec where it differs from the sketch.

[Full report with per-file line counts and test results](implement_plan/tasks/2026-12-31-mosaic-one-board-partM.report.md)

## Follow-up run: points 6 and 10

Implemented points 6 and 10 only. Reversed crossings now flip trail colour once in both motions, with matching colours on the board and lift. Reflections preserve colour. Motion changes, Picture changes and checkpoint restoration preserve orientation.

The four-step Billiards lesson accepts either Motion. Removed the forced board-motion cue and switch.

### Files changed

| File | Added / removed |
|---|---:|
| Workspace source `mosaic_calculator.js` | +32 / −18 |
| Workspace source `mosaic_universal_cover.js` | +7 / −7 |
| Workspace source `mosaic_hyperbolic_metric_worker.js` | +1 / −1 |
| Workspace source `mosaic_calculator.html` | +2 / −2 |
| `math_workspace_tutorial_catalog.js` | +4 / −5 |
| `math_workspace_tutorial_input_test.js` | +21 / −16 |
| `math_workspace_tutorial_closed_surfaces_ui_test.js` | +4 / −6 |
| `math_workspace_universal_cover_test.js` | +72 / −3 |
| Generated `math_workspace_editors/mosaic.js` | +26 / −26 |
| Generated native manifest | +1 / −1 |
| Generated native editors bundle | +594 / −594 |
| `math_workspace.html` | +3 / −3 |
| `math_workspace_tutorials.html` | +1 / −1 |

**Line balance:** 13 files, +768 / −683, net **+85**, measured against the starting working tree.

### Tests

- **Passed:** All seven workspace Node suites, including all 43 tutorial input groups. New crossing tests cover K < 0, K = 0 and the projective plane.
- **Passed:** `build.mjs`, `build.mjs --check`, syntax and whitespace checks.
- **Additional Mosaic suites:** 13 passed, 1 failed.

### Open issues

- `mosaic_calculator_glue_flap_test.js:446` expects an outdated standalone cache query. The standalone files remain untouched.
- Edge stalled before browser interaction. Outside-sandbox approval requests were rejected. The remaining browser repetitions, monkey tests and screenshots are unverified.

No commit, push or stash.
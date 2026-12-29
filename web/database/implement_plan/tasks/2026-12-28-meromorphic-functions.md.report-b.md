Implemented A6 and B on `2f7a807`. No commit, stash, branch switch, tutorial changes or protected-file edits.

### Files changed

| File | Lines added / removed |
|---|---:|
| `js/meromorphic_functions.js` | +53 / −23 |
| `js/meromorphic_functions_test.js` | +16 / −3 |
| `js/math_workspace_meromorphic.js` | +318 |
| `js/math_workspace_meromorphic_test.js` | +75 |
| `js/math_workspace_meromorphic_ui_test.js` | +202 |
| `js/math_workspace.js` | +26 |
| `js/math_workspace_objects.js` | +20 |
| `js/math_workspace_creation.js` | +6 |
| `js/math_workspace_creation_test.js` | +1 |
| `js/math_workspace_asset_icons.js` | +2 |
| `js/math_workspace_diagnostics.js` | +3 |
| `js/math_workspace_io.js` | +7 |
| `math_workspace.html` | +8 / −6 |

Shared JavaScript changes are additive. HTML replacements are limited to required cache queries. Original line endings are preserved.

**Registrations** cover object kinds, subtypes, labels, naming, normalization, definitions, capabilities, references, validation, dependency tracking, diagnostics, import/export, icons, Number theory and Functions.

### Tests

**All six B6 tests passed**, including both browser tests. The engine passed 136 expansion checks and 1,638 numerical substitutions.

Six additional Node regressions passed. Browser tests used isolated Chromium Headless Shell after Edge startup failures.

### Screenshots

| Panel | 320 px | 1280 px |
|---|---|---|
| f Modify | [PNG](ui_review_screens/2026-12-28-meromorphic/f-input-320.png) | [PNG](ui_review_screens/2026-12-28-meromorphic/f-input-1280.png) |
| f Zeros and poles | [PNG](ui_review_screens/2026-12-28-meromorphic/f-view-320.png) | [PNG](ui_review_screens/2026-12-28-meromorphic/f-view-1280.png) |
| g Zeros and poles | [PNG](ui_review_screens/2026-12-28-meromorphic/g-view-320.png) | [PNG](ui_review_screens/2026-12-28-meromorphic/g-view-1280.png) |

**Removed UI** includes redundant reference-creation buttons, explicit save actions, permanent instructions and the legend.

**Stable tutorial selectors**

- `[data-create-kind="meromorphic"]`
- `[data-panel-type="meromorphic-input"]`
- `[data-function-input="formula"]`, `[data-function-input="label"]`
- `[data-insert="ζ(s)"]`, `[data-insert="′"]`
- `[data-object-reference="ref0"]`
- `[data-panel-type="meromorphic-view"]`
- `[data-point="1"]`, `[data-point="rho1"]`
- `[data-function-details]`

**Open issues** — The additional creation-grid browser test timed out at line 51 on both the implementation and original commit. Screenshots use the readable mathematical fallback because external MathJax loading was blocked during browser testing.
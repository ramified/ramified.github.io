Implemented all three sections. Preserved line endings and made no commits.

### Files changed

| Section | Files | Lines added/removed |
|---|---|---:|
| I15 — live dragging | `build.mjs`, workspace `sheaf_complex_calculator.js`, `math_workspace_overview_drag_ui_test.js` | +41 / −31 |
| I14 — sheaf placement | `object_panels.mjs`, `math_workspace_overview_add_ui_test.js`, `math_workspace_sheaf_model_test.js` | +9 / −9 |
| I13 — arrow endpoints | `overview_arrows.mjs`, `math_workspace_overview_drag_ui_test.js` | +64 / −10 |

Removed the duplicate drag handler and endpoint shifts. Variety and map placement remain unchanged. No new UI controls or instructions were added.

### Tests

- **Passed** — `node --check` on all seven files, sheaf model, objects, creation, and supplemental Node drag/endpoint checks.
- **Failed** — `math_workspace_assets_test.js:562`, `undefined == true` on dual-graph normalization. Confirmed it passes with the original topology module loaded in memory.
- **Pre-existing failure** — `sheaf_calculator_regression_test.js:337`, `assert(index.includes('Sheaf Complex Calculator'))`. Left unchanged as requested.

### Open issues

The main session must build and run both updated overview browser tests. Verify continuous dragging, upper-left placement, endpoint alignment, and label-edge priority with mouse and touch. The concurrent graph failure remains unresolved here.
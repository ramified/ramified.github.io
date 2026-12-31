Implemented the three lesson sections within the specified file list. One Skip integration issue remains.

### Files changed

| File under `js/` | Added | Removed |
|---|---:|---:|
| `math_workspace_tutorial_catalog.js` | 150 | 43 |
| `math_workspace_tutorial_input_test.js` | 174 | 24 |
| `math_workspace_tutorial_ar_quiver_ui_test.js` | 111 | 32 |
| `math_workspace_tutorial_stable_curves_ui_test.js` | 80 | 13 |
| `math_workspace_tutorial_tropical_jacobian_ui_test.js` | 9 | 5 |
| `math_workspace_tutorials_map_ui_test.js` | 2 | 1 |

Preserved existing sheaf changes and original line endings. Removed obsolete editing, checkbox and vertex-list instructions. No new buttons.

### Tests

- **PASS** — `node --check` on all six files.
- **PASS** — `node js/math_workspace_tutorial_input_test.js`, including all 30 walkthrough starting states.
- **PASS** — Supplemental native graph drag checks with mouse and touch.
- **PASS** — `git diff --check`.

### New lesson text

- Stable curves — “Double-click G or G₂ to compare.” Touch uses “Double-tap”. “Press Graph.” “Open Display options.” “Press Compute layout.” “Drag a vertex.” “The surface and the curve follow. G₄ is still the same graph.”
- Tropical Jacobian — “Set Type to Metric graph.”
- AR quiver — “Choose a type, such as E₆.” “Open Display options.” “Tick AR quiver.” “Set Direction to Vertical.” “Drag the line below the picture down.” “The same quiver, from top to bottom.” “Mark two more vertices.” “Mark one more vertex.”

### Open issues

**Skip bypasses optional tip actions** in `math_workspace_tutorials.js:570`. Both new actions pass direct tests, but the engine skips calling them. I confirmed this with its Node fixture. The engine is outside the authorized file list, and approval to change it remains pending.

The main session should run the updated browser tests and verify graph layouts, dragging, E₆/E₈ scrolling, D₄ touch behavior, resizing, spotlight placement and Skip.

No build or commit performed.
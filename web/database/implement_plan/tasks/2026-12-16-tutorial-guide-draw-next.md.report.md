Implemented Part 3 only. Double-clicking an asset opens its Young diagram. Any non-empty partition enables Next, and the drawing stays editable until Next is activated. The guide’s final equation comes from the LR output. Result mode keeps its fixed example. The LR engine’s existing computation limits still apply.

**Files changed**

- `js/math_workspace_tutorial_catalog.js` and `js/math_workspace_tutorials.js` implement drawing, explicit Next, and the computed equation.
- `math_workspace.html` and `math_workspace_tutorials.html` bump script cache queries.
- `implement_plan/math_workspace_tutorial_friction.md` records the changes.
- `js/math_workspace_tutorial_young_lr_ui_test.js` replaces row typing with real double-clicks and canvas clicks, checks disabled Next and Enter activation, verifies that each completed step waits for Next, and compares the alternate `(2,2)` equation with the LR output. Existing guard, Back, Skip, and workspace-restoration checks were adapted to the new flow.

**Verification**

| Command | Result |
|---|---|
| `node js/math_workspace_tutorial_young_lr_ui_test.js` | Could not start in sandbox |
| `node js/math_workspace_objects_ui_test.js` | Could not start in sandbox |
| `node js/math_workspace_reference_rows_ui_test.js` | Could not start in sandbox |
| `node --check` on each changed JS file | Passed |
| `git diff --check` on the changed files | Passed |
| `node -` with a mocked guide smoke test | Passed |

The browser runs stalled before connecting to Edge DevTools. The outside-sandbox approval request was rejected. No commit was made.
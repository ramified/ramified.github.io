Implemented R3-L in the three requested files.

- `js/math_workspace_tutorial_catalog.js` — aligned highlighted and clickable areas, removed unnecessary preset access, updated ring guidance and finite-field labels.
- `js/math_workspace_tutorial_input_test.js` — added coverage for visibility, recovery cues and ring changes.
- `js/math_workspace_tutorial_matrix_ui_test.js` — updated browser flows and real-click checks.

**Tests:** `node js/math_workspace_tutorial_input_test.js` passed all 35 checks. The browser test source parses successfully.

**Open issues:** Browser tests and screenshot verification remain unrun, as specified for R3-L. No commit was made.
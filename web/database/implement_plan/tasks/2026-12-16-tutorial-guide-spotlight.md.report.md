Implemented the spotlight, adjacent guide bar, and clearer Next button. **Show me the result** opens a free-play note. **Show me how** starts the three-step walkthrough on the current workspace.

**Files changed** — `math_workspace.html`, `math_workspace_tutorials.html`, `css/math_workspace_tutorials.css`, `js/math_workspace.js`, `js/math_workspace_tutorials.js`, `js/math_workspace_tutorial_catalog.js`, and `js/math_workspace_tutorial_young_lr_ui_test.js`. [Implementation report](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.md.report.md)

**Tests passed** — `math_workspace_objects_test.js`, focused placement and focus checks, JavaScript syntax checks, and `git diff --check`.

**Open issue** — The three requested UI tests ran but timed out before reaching assertions. Isolated Edge exited with `0x80000003`, and the request to run outside the sandbox was rejected. Real-input verification remains open.
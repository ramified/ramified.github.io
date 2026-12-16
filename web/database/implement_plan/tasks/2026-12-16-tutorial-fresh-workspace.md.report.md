Implemented fresh tutorial sessions and guide input restrictions. Tutorials start from the initial workspace, saved work returns on exit or through the catalog, and closing a result started from a blank workspace keeps the result.

**Files changed** — `js/math_workspace.js`, `js/math_workspace_tutorials.js`, `math_workspace.html`, `js/math_workspace_tutorial_young_lr_ui_test.js`, and the [implementation report](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-16-tutorial-fresh-workspace.md.report.md).

**Tests** — Syntax checks, `git diff --check`, the workspace objects unit test, and mocked session and guide checks passed. The two supplemental VM tests failed in setup, and both failures reproduced against `HEAD`.

**Open issue** — All three requested browser tests were attempted. Edge exited before assertions after GPU process failures, and the approval service rejected the requests to rerun outside the sandbox. Real-input browser coverage remains unverified.
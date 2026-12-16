Implemented **返工 1** only. No commit was made. [Rework report](implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.rework1.report.md)

**Files changed** — `js/math_workspace.js`, `js/math_workspace_tutorials.js`, `css/math_workspace_tutorials.css`, `js/math_workspace_tutorial_young_lr_ui_test.js`, `math_workspace.html`, and `math_workspace_tutorials.html`.

**Failure paths addressed**

1. **New object** could be replaced during an Assets rerender, and guide placement could shift during the press. The opener now stays mounted and placement waits for release.
2. **Exit** could miss a moving button. The test now hit-tests the settled control. An accepted Exit removes the guide and ring synchronously and invalidates pending work.
3. **Skip** had the same moving-button race, and the test could read the asset key before creation. Pending Skip now advances once, and the test waits for the asset before building its selector.

**Tests** — The objects unit test, focused guide checks, syntax checks, and `git diff --check` passed. All three required UI tests were attempted. Isolated Edge crashed before assertions, and the request to run outside the sandbox was rejected.

**Open issue** — The three intermittent failures still need confirmation across five consecutive real-input Edge runs.
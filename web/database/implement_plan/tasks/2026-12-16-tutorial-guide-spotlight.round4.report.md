Implemented Round 4. After Compute, the guide moves clear of the LR result and lets users keep editing the diagrams. An edit makes the result stale, disables Next, and returns the spotlight to Compute. Recomputing enables Next again.

**Files changed** — the tutorial controller and catalog, both tutorial tests, and the script cache queries in `math_workspace.html` and `math_workspace_tutorials.html`.

**Tests** — `math_workspace_tutorial_input_test.js`, JavaScript syntax checks, and `git diff --check` passed. The tutorial, objects, and reference rows browser UI tests were invoked but stalled without reporting assertion results. The approval request for an unrestricted Edge retry failed, so real browser verification remains open.

The requested report path already existed, so I wrote a [separate Round 4 report](<C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round4.codex.report.md>). No commit was made.
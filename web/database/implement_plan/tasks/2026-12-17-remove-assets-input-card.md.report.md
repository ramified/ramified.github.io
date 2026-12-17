Removed the workspace-owned Assets Input card. New and Modify now open `variety-input`, `sheaf-object-input`, or `map-input` for the bound object. Saved workspaces ignore the retired card layout and retain object drafts. Import / Export, `sheaf-input`, and `toric-variety-input` remain available.

**Files changed.** `math_workspace.js`, `math_workspace_objects.js`, `math_workspace_io.js`, `math_workspace.css`, `math_workspace.html`, and the affected regression tests. The full file list and test results are in the [implementation report](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-17-remove-assets-input-card.codex.report.md).

**Tests.** Six unit suites passed, along with the native bundle rebuild and check. The creation test still fails its pre-existing display-route assertion.

**Open issues.** The 18 browser runs timed out. Edge DevTools reported a renderer crash, and the request to rerun outside the sandbox was rejected. Browser verification remains open.
Round 9 rework 1 is implemented. Step 7 now uses **Next** after Compute, followed by the unnumbered split tip. **Done** is available immediately and leaves the LR result and workspace layout in place. Step 5’s split-restoration prompt was removed.

**Files changed** include the tutorial catalog, all three tutorial tests, the tutorial principles, and the catalog cache queries in `math_workspace.html` and `math_workspace_tutorials.html`. The full file list is in the [rework report](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round9.rework1.report.md).

**Verification** passed all nine input checks, `node --check` on all four changed JavaScript files, and `git diff --check`.

**Open verification** remains for mouse and touch behavior. Browser tests cannot run in the sandbox, so the six local Young LR runs, the monkey browser runs, and before/after screenshots are pending.
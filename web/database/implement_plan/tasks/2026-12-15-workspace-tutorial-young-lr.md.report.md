Restored the original **Add panel** behavior and updated the Young LR tutorial test. It now checks that a hidden Statistics panel reopens through **Existing panels** and that λ’s input panel reopens through **right-click → Modify**. Both tutorial modes still use stable type A with the workspace’s A₃ context.

**Files changed** `js/math_workspace.js`, `math_workspace.html`, `js/math_workspace_tutorial_young_lr_ui_test.js`, the [friction log](/C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/math_workspace_tutorial_friction.md), and the [implementation report](/C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-15-workspace-tutorial-young-lr.md.report.md).

**Passed** Objects, panel registry, defaults, and panel catalog unit suites, JavaScript syntax checks, and `git diff --check`.

**Open** The tutorial, objects, panel picker, lazy loading, and layout browser tests all stalled during Edge startup. Diagnostics showed GPU access denied, and the request to run outside the sandbox was rejected. The shared launcher and existing tests were unchanged.
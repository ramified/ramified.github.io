Implemented Round 6. The Compute step now stays usable through edit → compute → edit, and it cues **Stable (GL)** if Fixed rank hides Compute.

- `js/math_workspace_tutorials.js` enforces I1–I4 through one permission rule for trusted clicks and Skip, a one-time error for an unreachable cue, and bar placement anchored independently of completion.
- `js/math_workspace_tutorial_catalog.js` limits the work areas to the relevant Young diagram controls and adds only Compute during the walkthrough’s Compute step.
- `js/math_workspace_tutorial_monkey_ui_test.js` adds the state matrix and three seeded runs with 60 random clicks per walkthrough step, plus Next and Back clicks.
- `js/math_workspace_tutorial_input_test.js` covers shared permissions, repeat edits, placement, and dead-end reporting. The existing Young/LR UI assertions needed no changes.
- `math_workspace.html` and `math_workspace_tutorials.html` have updated cache queries. `implement_plan/math_workspace_tutorial_principles.md` uses the new hook names.

The Node input test, syntax checks, and `git diff --check` passed. Edge/CDP cannot run in the sandbox, so the state matrix, seeded runs, six consecutive Young/LR UI runs, and before/after screenshots still need local verification.

The requested report filename already existed, so I wrote a [new Round 6 report](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round6.codex.report.md).
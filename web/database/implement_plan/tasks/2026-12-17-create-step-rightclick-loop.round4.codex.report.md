Implemented round 4 only. Menus and the Add panel picker now render above the tutorial spotlight, and disabled submenu arrows inherit the disabled label colour. Completing step 3 removes the `+` highlight while preserving the Assets spotlight and bar position. Back restores the highlight.

**Files changed**  
`css/math_workspace.css`, `css/math_workspace_tutorials.css`, `js/math_workspace_tutorial_catalog.js`, `js/math_workspace_tutorials.js`, `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_young_lr_ui_test.js`, `math_workspace.html`, and `math_workspace_tutorials.html`. Changed assets use `?v=20261217-rcloop-4`.

**Verification**  
The tutorial input, assets, objects, and panel catalog tests passed. `node --check` passed on all four changed JavaScript files, and `git diff --check` passed.

**Open issues**  
`math_workspace_creation_test.js` still fails the pre-existing display-route assertion for `place`. Browser tests and screenshots remain unverified.

The existing report was preserved. [Round 4 implementation report](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-17-create-step-rightclick-loop.round4.codex.implementation.report.md)
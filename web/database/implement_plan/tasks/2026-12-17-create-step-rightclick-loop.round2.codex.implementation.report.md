# Young LR create steps, round 2

- `js/math_workspace_tutorial_catalog.js` and `js/math_workspace_tutorials.js` give steps 1 and 3 a persistent workspace outline and placement anchor. When the creation dialog closes, the guide returns to that workspace cue. Completion enables Next, and right-clicking empty Assets shows “Press Next to continue.” Back restores the create paths.
- `js/math_workspace_tutorial_input_test.js` and `js/math_workspace_tutorial_young_lr_ui_test.js` check the mask holes, ring rectangles, and bar position across completion and after a blocked right-click. The browser test compares the workspace cue before opening the create dialog with the workspace cue after it closes.
- `math_workspace.html` loads the updated catalog and engine with `v=20261217-rcloop-2`.

## Guide review

The Driver.js and Apple TipKit patterns still fit the guide. It shows the step count, ×, Next, and Back from step 2 onward. One instruction becomes one completion line. “Press Next to continue” appears on a blocked gesture. The Assets outline replaces the ring around the disappearing empty-state button on step 1. The guide adds no controls or copy.

## Verification

- `node js/math_workspace_tutorial_input_test.js` passed all 14 checks.
- `node js/math_workspace_assets_test.js`, `node --check` on the changed scripts, and `git diff --check` passed.
- The first Young LR UI run and the three monkey invocations (default, `777`, and `31337`) stalled during browser startup. The local Edge DevTools connection failed, and the request to run the browser suite outside the sandbox returned `approval request failed`. The six consecutive Young LR runs, monkey results, and before/after screenshots remain open.

The spec’s round 2 report path already held a report about round 1. This file preserves that report and records the round 2 implementation separately.

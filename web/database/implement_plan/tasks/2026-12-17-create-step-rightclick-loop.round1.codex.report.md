# Young LR tutorial right-click loop

## Changes

- `js/math_workspace_tutorial_catalog.js` removes the create cue when λ or μ exists. The created tile stays visible, Next keeps its ring, and a blocked right-click shows “Press Next to continue.” Back restores the create cue from the entry checkpoint.
- `js/math_workspace_tutorials.js` consumes outside presses and their follow-up events while dismissing the menu. Escape closes the context menu, then the create dialog, then the tutorial on successive presses.
- `js/math_workspace.js` exposes the workspace’s context-menu close routine to the tutorial and shares the existing Escape focus behavior.
- `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_young_lr_ui_test.js`, and `js/math_workspace_tutorial_monkey_ui_test.js` cover completed create steps, dismissal, and recovery. The scripted browser test also checks the menu and dialog gestures outside a tutorial.
- `math_workspace.html` uses `v=20261217-rcloop-1` for the three changed runtime scripts.

## Guide surface review

The bar keeps the step count, ×, Back from step 2 onward, Next, and one instruction or completion line. The waiting hint appears only on a blocked action. The completed create steps drop the Assets outline and the instruction to choose New again. The create cue and its menu action still appear while the step is incomplete.

## Verification

- `node js/math_workspace_tutorial_input_test.js` passed all 14 checks.
- `node js/math_workspace_assets_test.js` passed.
- `node --check` passed for all six changed JavaScript files. `git diff --check` passed for the changed tracked files.

## Open verification

The sandboxed Young LR browser test stalled during DevTools startup. The local DevTools port refused the connection, and the request to run the test outside the sandbox failed with `approval request failed`. The six consecutive Young LR UI runs, the monkey UI runs with default seeds and `--seed 777` and `--seed 31337`, and the visual pre-flight and before/after screenshots remain pending in the main session.

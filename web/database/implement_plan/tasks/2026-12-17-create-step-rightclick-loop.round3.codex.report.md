# Young LR create steps, round 3

After λ or μ exists, right-clicking empty Assets opens the regular background menu with every item disabled. Pressing a menu item pulses Next. The guide shows the specified Sneaky line in the existing instruction slot. An outside click, tap, or Escape restores the completion line. Next closes the menu and advances. The detour preserves asset selection, and + and New object stay blocked after completion.

## Files changed

- `js/math_workspace.js` opens the disabled background menu without resetting Assets selection.
- `js/math_workspace_tutorial_catalog.js`, `js/math_workspace_tutorials.js`, and `css/math_workspace_tutorials.css` configure the detour for steps 1 and 3, keep its visuals on the completed step, and handle dismissal and Next.
- `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_young_lr_ui_test.js`, and `js/math_workspace_tutorial_monkey_ui_test.js` cover the lock, completion and detour copy, dismissal, and progression. The Young LR browser test also compares the bar, mask holes, and ring rectangles and verifies asset state across the detour.
- `math_workspace.html` loads the changed assets with `v=20261217-rcloop-3`.

## Guide review

The Driver.js and Apple TipKit patterns informed the guide. It retains the step count, ×, Back when available, and Next. The existing instruction slot shows one message at a time, and blocked-click feedback appears on demand. The product menu retains its disabled View, Sort by, New…, and Show default assets items. The removal pass kept these existing controls and added no visible controls.

## Test results

- `node js/math_workspace_tutorial_input_test.js` passed all 14 checks.
- `node js/math_workspace_assets_test.js`, `node --check` on all six changed JavaScript files, and `git diff --check` passed.
- The first Young LR browser run and the monkey runs with default seeds and seeds `777` and `31337` stalled during Edge startup and were stopped. Automatic approval review rejected the request to run the suite outside the sandbox with `approval request failed`.

The six consecutive Young LR browser runs, monkey results, browser pre-flight, and before/after screenshots remain open for local verification.

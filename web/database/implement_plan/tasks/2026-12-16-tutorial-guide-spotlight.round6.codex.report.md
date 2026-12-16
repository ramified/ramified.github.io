# Tutorial guide Round 6

## Changes

- `js/math_workspace_tutorials.js` uses one permission rule for trusted input and synthetic Skip clicks. The guide reports an unreachable cue once per unfinished step and keeps bar placement independent of the completion spotlight.
- `js/math_workspace_tutorial_catalog.js` uses the Young rendering areas for diagram edits. The walkthrough Compute step also permits the Compute button. Both Compute cues offer “Switch back to Stable (GL) to compute.” when Fixed rank hides Compute.
- `js/math_workspace_tutorial_monkey_ui_test.js` adds a real-CDP state matrix and three seeded runs. Each run uses 60 random viewport clicks per walkthrough step plus periodic Next or Back clicks. The test samples again when a point would close or finish the tour before its click budget. `--seed` selects the first of three consecutive seeds.
- `js/math_workspace_tutorial_input_test.js` updates its fixtures and checks trusted and synthetic permissions, stale results, Back placement, and one-time dead-end reporting.
- `math_workspace.html` bumps the catalog and engine queries. `math_workspace_tutorials.html` bumps the catalog query.
- `implement_plan/math_workspace_tutorial_principles.md` replaces the retired hooks where they were named.
- `js/math_workspace_tutorial_young_lr_ui_test.js` already used the Round 5 behavior and contained no retired hook names. Its existing assertions carry forward.

## Invariants

- **I1.** Both input paths accept the bar, the cue, and the step’s work area regardless of completion. Trusted input holds the displayed set through a press. Synthetic clicks resolve the same rule against the controls currently in the workspace.
- **I2.** An unfinished step must have a visible, enabled cue outside inert content and inside the active modal when present. The engine logs `tutorial dead end` once for a failing step in a run. The browser test checks that an unfinished cue can receive a click and that the tour survives each randomized click.
- **I3.** The diagram work areas cover the native rendering controls, including the canvas and grid dimensions. The Compute work area adds only Compute to those areas. Rank mode switching, operand selection, and other workspace actions are outside that work area. Stable (GL) is the recovery cue when Fixed rank hides Compute.
- **I4.** Step entry sets the bar anchor. Completion changes Next, the instruction, and the spotlight without relocating the bar while the anchor remains visible and its geometry is stable. A new anchor, scroll, or resize can reposition it.

The guide keeps the Driver.js and Apple TipKit density. The removal pass kept the progress counter, one instruction, ×, ‹ Back where applicable, Next, and the triggered hint. Round 6 adds only the conditional recovery instruction. No controls or sentences needed removal.

## Verification

- PASS `node js/math_workspace_tutorial_input_test.js`
- PASS `node --check js/math_workspace_tutorial_monkey_ui_test.js`
- PASS syntax checks for the engine, catalog and existing Young/LR UI test
- PASS `git diff --check`
- Edge/CDP cannot run in this sandbox. The new state matrix and seeded runs, six consecutive Young/LR UI runs, and before/after screenshots still need local verification. Download has no undo action, so the matrix checks download completion, Back to Compute, and re-entry to the completed Download step.
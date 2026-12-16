# Round 9 rework 1 — split tip after Compute

The Young diagram guide runs through 7/7 Compute before showing the unnumbered Tip. Compute explains the LR coefficients and advances with Next. The Tip offers Done immediately. Dragging λ into the left pane shows λ and μ beside the result, and Done leaves the diagrams, LR result, and panel layout as the user left them.

## Files changed

- `js/math_workspace_tutorial_catalog.js` moves the Tip after Compute and removes the selection step's split-restoration state, spotlight logic, and copy. The Assets cue still handles a genuinely hidden Assets view. The Tip allows the cued tab and pane interaction and uses a short result-ready message when debug Skip leaves the diagram displays unopened.
- `js/math_workspace_tutorial_young_lr_ui_test.js` covers the new order, real mouse and touch drags, and Done without dragging. It checks that dragging keeps the LR result current and preserves its equation. It also checks that Done removes the guide, ring, and any note while preserving the workspace.
- `js/math_workspace_tutorial_monkey_ui_test.js` checks that the Tip follows Compute, rejects diagram edits and Compute clicks, and lets the user finish without dragging.
- `js/math_workspace_tutorial_input_test.js` covers numbered progress, ungated final Done with or without a drag, quiet dismissal, the catalog's drop destination, and hidden Assets recovery.
- `implement_plan/math_workspace_tutorial_principles.md` places layout tips after computation and describes the final Tip's primary action.
- `math_workspace.html` and `math_workspace_tutorials.html` load the updated catalog with a bumped cache query.

## Visible controls and copy

- Step 5 retains ×, Back, Next, and one selection cue or completion sentence at a time. Removed the instruction to restore the split.
- Step 7 retains ×, Back, and Next. Its completion line reads “These are the LR coefficients — how often each shape appears. Press Next.”
- The Tip shows ×, Back, and Done. Its cue reads “Drag the λ tab onto the left pane to see both shapes beside the result.” After the drag, “Nice — both at once!” replaces that cue. The existing recovery cue follows the μ tab if an interaction hides it. Blocked-input hints appear on demand.

## Verification

- `node js/math_workspace_tutorial_input_test.js` passed all nine checks.
- `node --check` passed for all four changed JavaScript files.
- `git diff --check` passed.

## Open verification

Browser tests cannot run in the sandbox. The six local Young LR browser runs, the monkey browser runs, and before/after screenshots remain pending. Mouse and touch behavior awaits browser verification.

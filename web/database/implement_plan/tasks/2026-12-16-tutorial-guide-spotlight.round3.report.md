# Tutorial guide Round 3

The eight-step guide explains each New object → Young sequence in one instruction at a time. Both restricted modes hide the shortcut rows. The create cue targets the Young tile in the grid and uses the existing adjacent placement. The guide and walkthrough clear the shortcut-hiding attribute on completion, ×, and Escape.

Next uses a muted, focusable `aria-disabled` state until the step is complete. Clicking it or activating it by keyboard shows the step's waiting hint for two seconds and pulses the ring. Repeated activation restarts the hint timer. Reduced-motion mode skips the pulse.

## Files changed

- `js/math_workspace_tutorials.js`, `js/math_workspace_tutorial_catalog.js`, and `css/math_workspace_tutorials.css` implement the guide behavior and copy.
- `js/math_workspace_creation.js` captures the tutorial flag when the pick starts. This hook is needed because successful picks normally save Recent, including picks that finish after an editor download. Tutorial picks bypass that update.
- `math_workspace.html` and `math_workspace_tutorials.html` bump the changed asset queries.
- `js/math_workspace_tutorial_young_lr_ui_test.js` adds seeded-preference, grid placement, early Next, hint expiry, and cleanup assertions.

## UI removal pass

- Kept ×, ‹ Back from step 2 onward, and Next. Kept the compact progress count and one instruction line.
- Replaced the creation instructions with “Click New object, then choose Young for λ.” and “Now choose Young for λ.”, with corresponding μ instructions. Kept the search and filter fallback cues.
- Removed the Next tooltip and reused the transient hint line for the same waiting message. Kept “Try the highlighted spot.” for disallowed clicks and the existing completion instruction.
- Hid Favorites and Recent, including their headings and shortcut controls, during the restricted tutorial.

## Tests and open issues

- Passed `node js/math_workspace_tutorial_input_test.js`, JavaScript syntax checks, and `git diff --check`. A focused Node check also verified that early Next leaves the step in place, restarts and clears the hint timer, and advances after completion.
- Attempted `node js/math_workspace_tutorial_young_lr_ui_test.js`, `node js/math_workspace_objects_ui_test.js`, and `node js/math_workspace_reference_rows_ui_test.js`. All three isolated Edge DevTools endpoints returned `ECONNREFUSED`. The stalled runs were stopped, and automatic approval for an outside-sandbox rerun failed.
- Real-input and layout verification in Edge remains open.

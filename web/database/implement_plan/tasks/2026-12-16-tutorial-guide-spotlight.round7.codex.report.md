# Round 7 implementation report

Show me how now runs from reshape (1/2) to Compute (2/2). Done removes the bar and spotlight and leaves the diagrams, LR result, panel layout, and saved workspace backup in place. The full guide still uses Next to reach its step 8 result note.

## Files changed

- `js/math_workspace_tutorials.js` and `js/math_workspace_tutorial_catalog.js` implement the two-step walkthrough and quiet ending.
- `js/math_workspace_tutorial_young_lr_ui_test.js` and `js/math_workspace_tutorial_monkey_ui_test.js` cover progress, Done, and the workspace after finishing.
- `implement_plan/math_workspace_tutorial_principles.md` records when to add a step. `math_workspace.html` and `math_workspace_tutorials.html` carry the updated cache queries.

## Removal pass

- Step 1 keeps the reshape instruction, its completed prompt, Next, and ×. Step 2 keeps the Compute instruction, recovery cues, ‹ Back, and ×. Its completed prompt now says Done. Hints still appear on demand.
- Removed the Download step with its prompt and waiting hint. Removed the final note's repeated equation, interpretation, and Guide me, All tutorials, and Close controls from the walkthrough ending.
- Removed the walkthrough's call to `preparePropertyExport`, its click listener, `exportedRows`, `exportControl`, and the engine's cleanup hook for that listener. The monkey test still uses the export helper to expose controls for blocked-click checks.

## Verification

- `node js/math_workspace_tutorial_input_test.js` passed all six checks.
- `node --check` passed for both changed UI tests, the input test, the tutorial engine, and the catalog.
- A Node smoke check using the input-test fixture passed for the two progress labels, Done emphasis and waiting feedback, and quiet cleanup.
- Edge cannot run in the sandbox. The six UI runs, seeded monkey runs, and before-and-after screenshots remain unverified.

The requested report filename already existed, so this report uses a new filename.
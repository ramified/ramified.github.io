# Round 1 Codex report

The Codex sandbox could not write this file (Windows error 1909), so the main session saved the relayed text here.

Implemented the five UI changes:
- Joint properties appear first.
- The Young LR tip allows ordinary tab clicks.
- The three requested Input buttons are gone.
- New side panels replace unpinned panels of the same kind in place. Older backups can still restore multiple side panels until a new panel of that kind opens.

Files changed:
- js/math_workspace.js
- js/math_workspace_objects.js
- js/math_workspace_tutorial_catalog.js
- js/math_workspace_tutorials.js
- both HTML entry points (cache queries)
- tests: Numbers, Objects, Panel Picker, Touch, tutorial input, Young LR

Tests run in the sandbox:
- Passed: calculator drafts, card identity, tutorial input and workspace objects unit tests, plus the syntax and diff checks.
- Edge crashed in all browser suites.
- The supplemental Assets unit test fails a source-string assertion that still expects the original picker expression.

Open issues:
- Codex did not verify in a browser that a tab button rebuilt by the tutorial no longer blocks its click. Its tutorial unit test only covers that case.
- No screenshots were taken.
- Nothing was committed.

Implemented the five-step **Auslander–Reiten quiver** lesson, its optional layout tip, panel improvements and tutorial map entry. Preserved all existing uncommitted work. No commit made.

### Files changed

Net lines relative to the starting workspace.

| File | Net lines |
|---|---:|
| `js/math_workspace/build/editors/root_system_panels.mjs` | +52 |
| `js/math_workspace_objects.js` | +1 |
| `js/math_workspace_tutorial_catalog.js` | +172 |
| `js/math_workspace_tutorials_map.js` | +9 |
| `js/math_workspace_tutorial_input_test.js` | +62 |
| `js/math_workspace_tutorials_map_ui_test.js` | +2 |
| `js/math_workspace_tutorial_ar_quiver_ui_test.js` | +386 |
| Generated Dynkin editor, native bundle and manifest | 0 each |
| `math_workspace.html`, `math_workspace_tutorials.html` | 0 each |

The removal pass replaced the simulation sentence with the dimension formula and reused the existing checkbox. No additional toolbar buttons were introduced.

### Tests

- **Passed** — native build and `--check`.
- **Passed** — all 25 non-browser workspace test files.
- **Passed** — 364 ADE coordinate, projective-start and muted-zero checks, plus targeted panel and lesson checks.
- **Passed** — syntax and whitespace checks.

### Open issues

- Browser tests, screenshots and viewport verification remain pending for the main session, as specified. This includes the drag regression test, which launches Edge despite lacking `_ui_test` in its filename.
- D₂ has no arrows to reverse. The final step explains this and allows completion. All other supported types require an actual reversal.
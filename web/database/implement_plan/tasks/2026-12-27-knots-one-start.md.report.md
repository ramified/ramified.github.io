Implemented the one-start knot tutorial. All three drawing methods now begin with an empty Mosaic Diagram, and PD entry is a separate postscript.

### Files changed

| File | Added / removed |
|---|---:|
| `js/math_workspace_tutorial_catalog.js` | +97 / −80 |
| `js/math_workspace_tutorials.js` | +51 / −29 |
| `css/math_workspace_tutorials.css` | +19 / −2 |
| `js/math_workspace_tutorial_input_test.js` | +150 / −45 |
| `js/math_workspace_tutorial_knots_ui_test.js` | +196 / −94 |
| `js/math_workspace_tutorial_monkey_ui_test.js` | +2 / −2 |

### Changes by section

- **Card** (+4/−5) — Removed the four method rows and `wayOf`.
- **Guide** (+121/−84) — Added branching, counters, Back, Skip, and Drawing tools recovery.
- **Finishing notes** (+8/−7) — Added restart and blank-start PD links.
- **Highlights** (+34/−15) — Implemented pale bands B and C with shape-aware pulses.
- **Tests** (+348/−141) — Updated input, browser, and monkey coverage.

Counts exclude pre-existing work. Original line endings were preserved.

### Tests

All six requested commands passed, including all four syntax checks, 28 input-test groups, and `git diff --check` (line-ending warnings only).

### Open issues

Browser tests and screenshots remain unverified, as assigned to you in the spec. I assumed the PD postscript finishes quietly like other postscripts. HTML cache queries remain untouched. Nothing was committed.
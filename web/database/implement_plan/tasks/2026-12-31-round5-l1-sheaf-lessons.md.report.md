Implemented I12 and I10. The three sheaf result pages now show Characteristic Classes, and “Show me how” starts with an unfinished Step by Step action. The canvas resize handle works while the canvas is highlighted.

### Files changed

| File | Added | Removed |
|---|---:|---:|
| `js/math_workspace_tutorial_catalog.js` | 44 | 20 |
| `js/math_workspace_tutorials.js` | 16 | 1 |
| `js/math_workspace_tutorial_input_test.js` | 145 | 15 |
| `js/math_workspace_tutorial_classes_ui_test.js` | 80 | 27 |

Removed unnecessary result-page panels and the repeated point conclusion. No new buttons or visual styles.

### Tests

- `node --check` passed for all four files.
- `node js/math_workspace_tutorial_input_test.js` passed, including all 30 walkthrough starting states and resize-handle guards.
- `git diff --check` passed. Original LF endings preserved.

### New texts

- `ch(I_p) = ch(𝒪_{X₄}) − ch(Rf_*𝒪_p).`
- `With [C]² = 2[p]: c(I_C) = 1 − [C].`
- `Choose c or ch, then press Next step until it stops.`
- `Choose c or ch.`
- `½[C]² = [p] and ½f_*c₁(C) = −[p] cancel.`
- `−½f_*c₁(C) = [p], because C has genus 2.`

### Open issues

Browser verification remains with the main session, as specified. Check the three layouts, matching selections, curve class transitions, formula rendering, spotlight stillness and resize dragging. The browser test is updated but unrun.

No bundle build or commit performed.
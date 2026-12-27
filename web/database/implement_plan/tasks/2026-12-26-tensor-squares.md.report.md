Implemented the remaining tensor-squares requirements. Plethysm and Young now allow normal tab switching, with a reminder after two clicks and playful wording after four. Removed the blocking hint. No new controls.

The five-step tensor guide, operator fix, and cache versions were already present and verified.

**Files changed** relative to the starting workspace

| File | Lines |
|---|---:|
| `js/math_workspace_tutorial_catalog.js` | +30 / −17 |
| `js/math_workspace_tutorial_input_test.js` | +51 / −15 |
| `js/math_workspace_tutorial_verma_ui_test.js` | +20 / −13 |
| `js/math_workspace_tutorial_young_lr_ui_test.js` | +20 / −4 |

**Tests passed** — tutorial input, calculator drafts, character, slicing, objects, syntax checks, and `git diff --check`. Additional checks passed for all five Terms lists and operator placement.

**Open issues** — Edge browser tests and screenshots remain unverified, as directed by the spec. I included the explicitly requested Young LR test despite its omission from the file list.
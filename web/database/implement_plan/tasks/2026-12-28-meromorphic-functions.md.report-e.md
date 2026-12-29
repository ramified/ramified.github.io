Implemented section E only. Formula-based names, Rename behavior, and the six-step single-function tutorial are in place. Removed the function Name row, second-function workflow, split-view instructions, and wrong-box hints. Existing uncommitted changes are preserved.

### Net line counts

| File | Net |
|---|---:|
| `js/math_workspace.js` | +11 |
| `js/math_workspace_objects.js` | +3 |
| `js/math_workspace_meromorphic.js` | +5 |
| `js/math_workspace_asset_icons.js` | 0 |
| `js/math_workspace_tutorial_catalog.js` | −49 |
| `css/math_workspace.css` | +1 |
| `math_workspace.html` | 0 |
| `math_workspace_tutorials.html` | 0 |
| `js/math_workspace_meromorphic_test.js` | +36 |
| `js/math_workspace_meromorphic_ui_test.js` | +38 |
| `js/math_workspace_tutorial_meromorphic_ui_test.js` | −20 |
| `js/math_workspace_tutorial_input_test.js` | 0 |
| **Total** | **+25** |

### Verification

**Passed** — all eight Node suites covering meromorphic functions, workspace integration, objects, creation, card identity, autosave, tutorial input, and input drafts. Additional Node simulations passed for formula variants, postscript transitions, scrolling cues, imports, and dependency renames.

**Browser tests pending** — Edge failed to establish a usable sandbox session. The E3 browser suites, Young LR repetitions, monkey tests, and screenshot verification remain for the main session.

**Deviations** — no intentional functional deviations. Browser layout, real touch interaction, and visual rendering remain unverified.

No commit, stash, or branch switch.
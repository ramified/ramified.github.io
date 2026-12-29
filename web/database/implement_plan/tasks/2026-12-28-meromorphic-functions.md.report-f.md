# Meromorphic functions, section F

The analyzer counts distinct L-functions after resolving references and canceling factors. Old mixed formulas remain editable. The f′/f button now applies the logarithmic derivative in one click. The guide keeps the same selected point and shows residues m₁ and −1.

## Changes

Net line counts compare with the files on disk at the start of this task, including untracked files. They exclude this report and screenshots.

| File | Net lines |
|---|---:|
| `js/meromorphic_functions.js` | 0 |
| `js/math_workspace_meromorphic.js` | +13 |
| `js/math_workspace_tutorial_catalog.js` | -17 |
| `math_workspace.html` | 0 |
| `math_workspace_tutorials.html` | 0 |
| `js/meromorphic_functions_test.js` | -5 |
| `js/math_workspace_meromorphic_test.js` | 0 |
| `js/math_workspace_meromorphic_ui_test.js` | +38 |
| `js/math_workspace_tutorial_meromorphic_ui_test.js` | -28 |
| `js/math_workspace_tutorial_input_test.js` | -6 |
| `js/math_workspace_tutorial_verma_ui_test.js` | 0 |
| **Total** | **-5** |

## Verification

| Test in `js/` | Result |
|---|---|
| `meromorphic_functions_test.js` | Passed 127 expansions, 1,530 substitutions and 2,658 primitive characters, including the new restriction and cancellation cases. |
| `math_workspace_meromorphic_test.js` | Passed, including a three-reference copy/import with two canceled factors. |
| `math_workspace_meromorphic_ui_test.js` | Passed button grouping, focus, undo, malformed draft, unknown zeros, saved formula repair and linked changes. No uncaught browser errors. |
| `math_workspace_tutorial_meromorphic_ui_test.js` | Passed guide and walkthrough at 1440×1000, 1400×900, 1280×800, 1280×720, 1140×900, 1140×480, 1024×768, 820×1180, 390×844, 390×740 and 360×640. Covered Back, detours, panning, touch, keyboard entry and Done. |
| `math_workspace_tutorial_input_test.js` | Passed. The catalog count fell from 21 to 19. |
| `math_workspace_tutorial_verma_ui_test.js` | Catalog checks passed. Two previously documented layout checks failed. See below. |
| `math_workspace_objects_test.js` and `math_workspace_objects_ui_test.js` | Passed. |
| `math_workspace_autosave_regression_test.js` | Passed. |
| `calculator_input_drafts_test.js` and `calculator_input_drafts_ui_test.js` | Passed, including 41 editable-field probes on 13 interfaces and native editor checks. |
| `math_workspace_tutorial_young_lr_ui_test.js` | Passed six consecutive runs. |
| `math_workspace_tutorial_monkey_ui_test.js` | Passed default seeds 20261216–18 and extra runs with `--seed 20261229` and `--seed 8149`, nine seeds in all. |

Additional checks passed for all 60 marked orders in 12 sample formulas, typed equivalents, notation splitting, and `git diff --check` on tracked targets.

## UI review

- Outside the guide, focusing Formula reveals the row. A press replaces the whole formula, keeps focus and commits immediately. Ctrl+Z restores the preceding committed value. A malformed draft stays intact. A point or its label selects it, and horizontal dragging pans the plot.
- A screenshot-only first-time playtest completed all six steps. The tester clicked the expansion in step 5. I added “Click the Formula field in Modify.” for that detour and checked it with a real click. On 360×640 the longer result moved the guide by 11 px. Reserving the entire plot panel fixed it. The shared touch press animation temporarily scales the button to 97%, so the test measures its settled position.
- Kept the six inserts ζ(s), L(s,χ), L(E,s), ζ_K(s), Γ(s) and xˢ. Replaced the standalone prime with f′/f, titled “Logarithmic derivative”. Kept ×, Back and Next or Done in the guide, with Show me how in result mode. Removed both postscript entries and their completion prompt, the typing instruction, the standalone prime button and the negative-residue explanation.
- The catalog says “See how the orders of ζ(s) become residues of ζ′(s)/ζ(s).” The actions remain Show me the result and Guide me. Early Next on step 5 gives “Click f′/f first.” Touch uses Tap.

| Step | Main mouse cue | Completion |
|---|---|---|
| 1 | Click New object, then choose Meromorphic function. | It starts as ζ(s). |
| 2 | Double-click ζ(s), or right-click it and choose Open. | ○ marks a zero and × marks a pole. |
| 3 | Click s = 1. | ζ(s) has one pole. Its residue is 1. |
| 4 | Click ρ₁ in the shaded critical strip, 0 < Re s < 1. | ρ₁ has order m₁. Its position is schematic. |
| 5 | Click the formula. → Click f′/f. | At ρ₁, the order m₁ became the residue. |
| 6 | Click s = 1. | The simple pole of ζ(s) gives residue −1. |

| Viewport | Before | After | Prior lesson | Revised lesson | Final workspace |
|---|---|---|---|---|---|
| 1440×1000 | [Old instruction](../ui_review_screens/2026-12-28-meromorphic/tutorial/before-f-1440x1000-zeros-and-poles-5-before.png) | [Button](../ui_review_screens/2026-12-28-meromorphic/tutorial/1440x1000-zeros-and-poles-5-button.png) | [Old residue](../ui_review_screens/2026-12-28-meromorphic/tutorial/before-f-1440x1000-zeros-and-poles-5-after.png) | [New residue](../ui_review_screens/2026-12-28-meromorphic/tutorial/1440x1000-zeros-and-poles-5-after.png) | [Done](../ui_review_screens/2026-12-28-meromorphic/tutorial/1440x1000-zeros-and-poles-done.png) |
| 1280×720 | [Old instruction](../ui_review_screens/2026-12-28-meromorphic/tutorial/before-f-1280x720-zeros-and-poles-5-before.png) | [Button](../ui_review_screens/2026-12-28-meromorphic/tutorial/1280x720-zeros-and-poles-5-button.png) | [Old residue](../ui_review_screens/2026-12-28-meromorphic/tutorial/before-f-1280x720-zeros-and-poles-5-after.png) | [New residue](../ui_review_screens/2026-12-28-meromorphic/tutorial/1280x720-zeros-and-poles-5-after.png) | [Done](../ui_review_screens/2026-12-28-meromorphic/tutorial/1280x720-zeros-and-poles-done.png) |

[Scrolled phone](../ui_review_screens/2026-12-28-meromorphic/tutorial/390x844-zeros-and-poles-5-scroll.png) · [360×640 before tapping](../ui_review_screens/2026-12-28-meromorphic/tutorial/360x640-zeros-and-poles-5-button.png) · [After tapping](../ui_review_screens/2026-12-28-meromorphic/tutorial/360x640-zeros-and-poles-5-after.png) · [4× button](../ui_review_screens/2026-12-28-meromorphic/tutorial/logarithmic-4x.png) · [4× expansion](../ui_review_screens/2026-12-28-meromorphic/tutorial/label-4x.png)

## Open issues

Two unrelated checks match the earlier notes in the task spec. The catalog passed at all three widths. The lessons skipped after those failures also passed when run separately. F7 excludes changes to the failing lessons and assertions.

- At 768×1024, the [Verma step 7 control](../ui_review_screens/2026-12-26-review-2/768x1024-verma-failure.png) moved down 28 px when the last term was checked. Outside the guide, the same action shortened the document. At the bottom of the page the browser adjusted the scroll position and moved the control. Away from the bottom its position stayed fixed.
- At 360×640, the [irreducible-representation result note](../ui_review_screens/2026-12-26-review-2/360x640-irreducible-failure.png) covered about 38 px of the plot. Closing the note left the plot bounds unchanged.

## Limits and deviations

No intentional deviation from F1–F7. Edge stalled in the sandbox and the approval request for a local run failed. Tests used Playwright’s headless Chromium in temporary profiles with local-only pages. Chromium’s internal sandbox was disabled inside the workspace sandbox.

The workspace blocked CDN downloads. Before screenshots use fallback text. After screenshots and font-sensitive reruns use local MathJax 3.2.2, Source Sans 3 and STIX Two Text supplied at runtime. The first offline Young LR and Verma runs wrapped a line of text. Both checks passed with local fonts. No shared runner or dependency files were edited. Touch was emulated. Physical iPad, normal Edge and live CDN delivery remain unverified.

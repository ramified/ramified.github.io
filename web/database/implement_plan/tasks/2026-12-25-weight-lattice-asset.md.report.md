Implemented χ → Λ → g, independent layer visibility, shared Point bound, persistent Point size, and the tutorial and phone-label fixes.

### Files changed

| Product source | Net lines |
|---|---:|
| `math_workspace.js` | +2 |
| `math_workspace_defaults.js` | +2 |
| `math_workspace_slicing.js` | +14 |
| `math_workspace_objects.js` | +30 |
| `slicing_panels.mjs` | +17 |
| `higher_dimensional_slice_explorer.js` | −39 |
| `math_workspace_tutorial_catalog.js` | +3 |
| **Total** | **+29 / 40** |

Also updated both workspace HTML pages, rebuilt the native editor assets, extended four existing test files, and recorded the UI review in the task spec.

### Tests

**Passed:** build verification, character UI, slicing, objects, defaults, input drafts, input panels, slice drag, import/export, narrow layout, tropical UI, cube and tropical tutorials, tutorial input, all six Verma viewports, randomized tests including seeds 601 and 602, and `git diff --check`.

Browser tests used locally installed fonts and MathJax. Young LR was skipped as instructed by the referenced spec.

**E8 performance:** median opening time improved from 385 to 151 ms. Median zoom redraw improved from 1.5 to 1.1 ms.

### Screenshots

[Λ shown](implement_plan/ui_review_screens/2026-12-25-weight-lattice-asset/A2-V12.png) · [Small dots](implement_plan/ui_review_screens/2026-12-25-weight-lattice-asset/small-dots.png) · [Λ hidden](implement_plan/ui_review_screens/2026-12-25-weight-lattice-asset/hidden.png) · [Menu](implement_plan/ui_review_screens/2026-12-25-weight-lattice-asset/menu.png)

Phone labels [before](implement_plan/ui_review_screens/2026-12-25-irreducible-first/after/390x740-step-10-scrolled.png) and [after](implement_plan/ui_review_screens/2026-12-25-weight-lattice-asset/390x740-step-10-scrolled.png).

### Open issues

`math_workspace_creation_test.js` still fails at line 18 on the pre-existing `place` display classification. Confirmed before and after the change. No new test failures remain.
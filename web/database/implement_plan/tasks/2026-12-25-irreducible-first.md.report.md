Implemented **V(λ) as the default**, dominant-weight selection on clicks, labelled basis arrows, and the ten-step V(1, 2) tutorial. Removed the redundant V/M selection step and menu restrictions.

### Files changed

| Source | Net lines |
|---|---:|
| Slice explorer | +32 |
| Slicing panels | +7 |
| Workspace objects | +1 |
| Tutorial catalog | −5 |

The product meets the **+40-line limit**. Also updated three tests, both HTML cache versions, generated bundles, and the task’s review notes.

### Tests

**All specified tests passed**, including all six Verma viewports, monkey seeds 601 and 602, character, slicing, objects, drag, input panels, tropical, cube, build verification, and `git diff --check`. Both draft-input tests also passed.

Young–LR was skipped as instructed. Browser tests used isolated Edge profiles with local fonts and MathJax.

### Open issues

No functional blockers. Fallback fonts can wrap two completion messages without moving the guide.

[Before](implement_plan/ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-4-after.png) · [After](implement_plan/ui_review_screens/2026-12-25-irreducible-first/after/1440x1000-step-4-after.png) · [All comparisons](implement_plan/tasks/2026-12-25-irreducible-first.md#screenshot-comparisons)

Earlier uncommitted work was preserved. No commit or push.
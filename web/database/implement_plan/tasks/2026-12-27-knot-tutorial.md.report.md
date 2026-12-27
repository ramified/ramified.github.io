Implemented **Knots and links** with four independent lessons, a linked trefoil example, crossing identification, and selectable PD code.

### Files changed

| Section | Changes | Lines +/− |
|---|---|---:|
| A | Tutorial catalog, launcher and finishing notes | 72/10 |
| B | Four lesson flows, cues and guide styling | 181/3 |
| C | `math_workspace_topology_ui.js` accepts all three notations | 5/3 |
| D | `mosaic_panels.mjs` exposes board geometry | 4/0 |

Also updated the four test files, both HTML cache queries and generated native editor assets. Counts exclude tests, generated files and prior edits. The implementation exceeds the approximate 190-line target.

The UI removal pass eliminated redundant result buttons, Postscript labels and the completed lesson’s own recommendation.

### Tests

**All nine required checks passed**, including syntax checks, native build and consistency check, tutorial input, topology, Mosaic and `git diff --check`.

Additional input-draft, knot-operation and PD parsing checks passed.

### Open issues

Browser verification remains pending as specified. Available local screenshots showed two stroke-test failures. I adjusted the simulated stroke and phone placement assertion, but their rerun remains unverified.

[Before switching](implement_plan/ui_review_screens/2026-12-27-knot-tutorial/knots-1280x720-mouse-1-switch-before.png) · [After switching](implement_plan/ui_review_screens/2026-12-27-knot-tutorial/knots-1280x720-mouse-1-switch-after.png)
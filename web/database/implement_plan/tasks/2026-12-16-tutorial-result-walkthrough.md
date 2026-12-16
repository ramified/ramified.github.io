# "Show me the result" becomes a short highlighted walkthrough

Builds on the uncommitted work in `implement_plan/tasks/2026-12-16-tutorial-fresh-workspace.md`, Parts 1–3: fresh
workspace, click guard, explicit Next, and the guide bar and ring. Reuse that machinery; do not build a second one.

## User decision (2026-12-16)
"Show me the result" should not just show the answer and stop. After the automatic setup it walks the user through
playing with it. **Every step highlights** (with the existing ring) what to look at or click.

1. **See the result.** Setup runs as now: λ = (3,1), μ = (2), split view, LR computed. Highlight the LR result.
   Text: "Here is the result: s₍₃,₁₎ · s₍₂₎ = … Press Next." Next is enabled at once.
2. **Change a diagram.** Highlight the λ and μ displays in the main canvas (ring around the split pane, or λ's
   display). Text: "Click cells in λ or μ to change a diagram." Next turns enabled once either diagram differs from
   its starting rows (the LR status becomes stale). Any non-empty partition is fine.
3. **Compute.** Highlight the LR panel's Compute. Text: "Press Compute to see the new result." Done when the LR
   status is current again; then Next is enabled. The bar text shows the user's new equation, read from the LR
   output.
4. **Save it.** Highlight the LR panel's export control. This is the native `#export-schur` button if visible in the
   workspace panel; otherwise the Import/Export card's Export tab with the LR property chosen. Read the code and pick
   the control that actually exports the LR result. Text: "Press Export to save the result." Done when that export
   action has been triggered. Next / Finish then ends the walkthrough with the final note: the equation they
   computed, the interpretation, "Guide me", "All tutorials", Close.

Rules shared with the guide:
- The same click guard: only the highlighted target, the bar (Back / Next / Skip step / Exit), Tab, Esc, and plain
  scrolling.
- No auto-advance. Skip still works, and moves on when an async step finishes; see `skipPending` in
  `js/math_workspace_tutorials.js`. Exit / Esc / Close follow the Part 1 session rules.
- The step counter reads "Step n of 4" for the result walkthrough.
- Remove the old one-off result note and its "Try it" line. The walkthrough replaces them. `tryIt` copy can go.
- The catalog card is unchanged: "Show me the result" stays the primary button.
- English only. No new styles. Never read or write `archive/`. Don't touch `../main/recommend.html` or
  `js/math_workspace_drag_regression_test.js`. Don't commit.

## Acceptance (extend `js/math_workspace_tutorial_young_lr_ui_test.js`, real input)
- Result mode: after setup, step 1 rings the LR output, and Next is enabled.
- Step 2: Next is disabled until a real cell click changes λ; the ring is on the diagram display; a click on the
  Import/Export card is blocked.
- Step 3: a real Compute click makes the status current; the bar shows the new equation, which matches the LR
  output; Next is enabled.
- Step 4: the ring is on the export control; a real click triggers export; Next finishes and shows the final note.
- Skip through all four steps works. Exit restores the user's workspace as in Part 1.
- The existing guide-mode checks still pass.

Commands:
```
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_reference_rows_ui_test.js
```

## Report
Write a NEW file, `implement_plan/tasks/2026-12-16-tutorial-result-walkthrough.md.report.md`. Do not overwrite the
other reports.

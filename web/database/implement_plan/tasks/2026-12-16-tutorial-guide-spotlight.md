# Tutorial guide: spotlight, bar beside the target, clear Next, free "Show me the result"

Builds on the committed tutorial work (`dd83ccf` and earlier). The user approved options A and B, plus every other
suggestion below (2026-12-16).

## 1. Spotlight (A)
- While a guide or walkthrough step is shown, dim the rest of the page and leave only the current target and the
  guide bar bright.
  - Preferred implementation: the existing ring gets
    `box-shadow: 0 0 0 100vmax rgba(0,0,0,.45)`, so the ring is the hole. Keep `pointer-events: none`.
  - The guide bar sits above the dim layer (z-index).
- When a step has no target (for example "Done — press Next" with nothing to ring), the ring moves to the Next
  button (see §3), so there is always exactly one bright target.
- Respect `prefers-reduced-motion`: no animated transitions of the shadow.

## 2. Bar beside the target (B)
- Place the bar next to the ring: below it if there is room, else above, else right, else left. Keep the existing
  narrow / compact fallback when nothing fits.
- Add a small arrow (CSS triangle in the bar's own border and background colours) pointing at the target.
- The bar keeps its size and existing styles. Only its position and the arrow change.
- Update `placeGuide` in `js/math_workspace_tutorials.js`. Repositioning on scroll and resize keeps working.

## 3. Clear Next
- While the step is not done: Next is disabled and uses the existing ghost style. Its title explains why, for
  example "Change a diagram first", using a per-step `waitingHint` in the catalog.
- When the step is done: Next switches to the existing primary `btn` style (dark), the ring and spotlight move to
  Next, and the bar text becomes "Nice — that's done! Press **Next** to continue."
  - Bold through an element, not innerHTML from strings.
- Focus moves to Next when it becomes enabled, but only if focus was not inside a text field.

## 4. "Show me the result" is free; "Show me how" starts the guided part
- Result mode sets everything up as before (λ = (3,1), μ = (2), split view, LR computed), then shows a **note**, not
  a guide:
  - no guard, no spotlight, no Next; the user can click anything;
  - the note shows the equation and the interpretation, then "Want to try your own? **Show me how**" (primary
    button), plus "Guide me" (the full guide from scratch), "All tutorials" and Close.
- "Show me how" starts a 3-step restricted walkthrough on the current workspace, which is not reset:
  1. change a diagram;
  2. Compute;
  3. Download in Import/Export.

  It has spotlight, guard and explicit Next as in the guide. Reuse the existing walkthrough step definitions;
  the counter reads "Step n of 3". Finishing or Exit returns to free play (the session rules from Part 1 stay
  unchanged).
- "Guide me" (catalog or note) is unchanged: the full guide from a fresh workspace.

## 5. Livelier copy (English; keep it short, at most one emoji per run)
- Result note: "Here's your answer! λ ⊗ μ splits into five pieces. ✨" followed by the equation.
- Change: "Your turn — click some boxes to reshape λ or μ."
- Compute: "Now hit **Compute** and watch the result change."
- Export: "Love it? Save it with **Download**."
- Done: "Nice — that's done! Press **Next** to continue."
- Blocked click: "Try the highlighted spot — or use Skip step."
- Adjust the guide-mode step texts in the same tone where it reads naturally. Don't change their meaning.

## Constraints
- Reuse existing button and colour variables. The only new visual pieces are the dim shadow and the arrow.
- Never read or write `archive/`. Don't touch `../main/recommend.html` or `js/math_workspace_drag_regression_test.js`.
- Bump cache queries. Don't commit.

## Acceptance (`js/math_workspace_tutorial_young_lr_ui_test.js`, real input)
- Result mode: no `#workspace-tutorial-guide`; a real click on the Import tab works (no guard); the note has
  "Show me how".
- "Show me how": step 1 of 3, Next disabled with a title, the ring has the spotlight shadow, and the bar's rect is
  adjacent to the ring (no overlap; gap of 24px or less on one side).
- After a cell change: Next is enabled with the primary class; the ring encloses Next; the text matches "Nice".
- Steps 2 and 3 work with real clicks; the final note shows the user's equation.
- Guide mode still passes all existing checks; spotlight and adjacency hold on at least two steps.

Commands:
```
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_reference_rows_ui_test.js
```

## Report
Write a NEW file, `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.md.report.md`. Pass it as Codex's `-o`.
Do not overwrite other reports.

## 返工 1 (rework): the tutorial UI test is flaky after this change
Run locally in real Edge: it passed 2 of 2 right after delivery, then failed 5 of 5 later, at different points.
The cleanup commit (12 dead CSS lines and `positiveInt`) was ruled out: reverting it still failed.
Observed failures:
1. `create(1)`: after a real click on `[data-assets-create]` (New object), the guide stays on step 1 for 10 s.
   Observed frame: step 1, ring around New object, bar below (`side` "below"), spotlight shadow present. Either the
   click never reaches the button, or the create dialog opens but the guide does not move on to "Choose Young".
   Check:
   - whether the bar or any guide element (`::before`/`::after` arrow, ring) overlaps the button at click time,
     given that the bar is now placed adjacent (gap ≤ 24px);
   - whether the click guard blocks the first click, for example when the target is resolved before the dialog
     exists;
   - whether the guide's repositioning (scroll/resize handler, rAF) moves the button under the pointer between
     the settle check and the click.
2. Line 663: after `navigate(path('guide'))` then `guideAction('Exit')`, the guide or ring element still exists.
   Exit must remove both synchronously, including any placement scheduled later (rAF or timeout) that might
   re-create or re-show them.
3. `Timed out waiting for skip to step 5`, and once `guide step 2, /Double-click/, ring at [data-asset-key="undefined"]`
   (the asset key was undefined, so the diagram was not created by then).

Fix the root causes in the product code. Make test changes only if they reflect a real waiting condition, not
longer timeouts. Do not loosen assertions. Edge cannot run in the GPT sandbox, so explain each fix's reasoning in
the report. I will run the test locally five times in a row.
Write the report to a NEW file, `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.rework1.report.md`.

## 返工 2 (rework): still flaky after rework 1; local measurements
Local real-Edge results after rework 1:
- `math_workspace_tutorial_young_lr_ui_test.js` passes about 3 of 6 runs; the committed HEAD (dd83ccf/1ed68c0)
  passes 4 of 5. HEAD's single failure was the catalog round trip ("Timed out waiting for catalog in the workspace
  tab"), which was flaky before this work. The new failures below never occur on HEAD.

New failures, with the exact element under the pointer recorded through `elementFromPoint` just before each
press:
1. Most frequent: in `create(1)` of the full guide, the press lands exactly on `BUTTON.workspace-assets-create`
   ("New object"). The create dialog never opens, and the guide stays on step 1 with no blocked message.
   The previous presses in that run were "Add panel", an LR summand span, the native inspector and Next.
2. Line 663: after `navigate(guide)` and a press on Exit, `#workspace-tutorial-guide`/`#workspace-tutorial-ring`
   still exist.
3. Once: "Timed out waiting for λ created by Skip step"; the press landed on the Skip step button.

Observations that rule things out:
- A human-like press works 20 of 20 times: a fresh load of `?tutorial=young-lr&mode=guide`, a wait of 1.5 s, then
  New object with a 50 ms move, an 80 ms press and a release. So a single page load is fine; the failure depends
  on what happened earlier in the same browser session.
- Waiting two animation frames before every press did NOT help (still 4 of 6 failed).
- Strange but repeatable: adding passive, record-only listeners on `window` for pointerdown, mousedown, mouseup
  and click, both capture and bubble (installed through `Page.addScriptToEvaluateOnNewDocument`), made the test
  pass 6 of 6. Something therefore depends on listener presence or order. Suspects:
  - The guard's `pressedPointer` and `releasePointer` logic. `pointerup` arrives via `window` capture; if it is
    missed, frozen placement and focus may persist. Check what "steady placement" or "focus held" does to the
    *next* press or the native click. Could it refocus or re-render the opener between mousedown and click so that
    the click target differs (mousedown on the old node, mouseup on a new node, so no click)? Rework 1 kept the
    opener mounted, but check every re-render path (`renderAssets`, empty-state refresh, focus restore) for
    nodes that are replaced.
  - State that survives between launches in the same document: `launchNumber`, `skipPending`, `nextCheck`,
    `announced`, a stale `frame` or `draw` loop from the previous walkthrough, `stopWalkthrough`, `leaveStep`.
  - The sessionStorage own-work restore and the fresh-workspace capture racing with the first guide frame.
- The cleanup of global listeners in `stop()` looks correct (`wheel`, `pointerup`, `pointercancel`, `blur`
  removed; `guardInput` set to null).

Ask: find the root cause in the product code so that a real press that lands on the highlighted target always
activates it, whatever ran before in the same document. Add a small deterministic Node or unit check for the root
cause if possible. Do not change the test's waits or timeouts. Edge cannot run in your sandbox: explain the
causal chain in the report so I can verify it. I will run the UI test 6 times locally.
Write the report to a NEW file, `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.rework2.report.md`.

## Next round (after rework 2 passes): simplify the guide bar
Not started; do it only after rework 2 is accepted. The user approved it on 2026-12-16 and asked for a compact
bar like Driver.js, Shepherd.js or Apple TipKit.
- Layout: the top row holds the progress `1/8` (small, muted) on the left and a close × on the right (an icon
  button, `aria-label="Close tutorial"`, styled like the workspace's existing card ×). Below it goes one line of
  instruction. The bottom row has a `‹ Back` ghost or link-style button on the left and the primary `Next` on the
  right.
- Remove the "Exit" button: × and Escape close the guide. Behaviour is the same as the current Exit.
- Remove the visible "Skip step" button. Keep skipping for tests and debugging through a keyboard shortcut (for
  example Alt+Shift+→) and the existing API, not as a visible control.
- Show the blocked message only after a disallowed click, and hide it after about 2 s. The pulse remains.
- Next behaviour does not change: disabled until the step is done, then primary and spotlighted.
- Apply the same compaction to the "Show me how" walkthrough bar.
- Tests: update `math_workspace_tutorial_young_lr_ui_test.js` (Exit → ×, Skip via the shortcut). Keep every
  other assertion. Bump the cache queries. English only.

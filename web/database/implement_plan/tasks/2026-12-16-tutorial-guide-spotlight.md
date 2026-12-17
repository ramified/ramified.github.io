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

### Next round: implementation notes (started 2026-12-16 after rework 2 was accepted: 6 of 6 runs pass at 48d74e8)
The user's request confirms the section above and adds the following:
- Follow AGENTS.md "UI minimalism". The reference pattern is the Driver.js / Apple TipKit popover.
- Current bar (before): heading "Step 1 of 8", an instruction line, a permanent blocked line after a misclick
  ("Try the highlighted spot — or use Skip step."), and four text buttons: Back, Next, Skip step, Exit.
- Target bar (after):
  - top row: muted `1/8` on the left, an icon × on the right (`aria-label="Close tutorial"`, reusing the existing
    card × style);
  - one instruction line;
  - bottom row: `‹ Back` as a ghost or link button on the left, primary `Next` on the right.
  - Back is hidden (not just disabled) on step 1.
- The blocked hint becomes "Try the highlighted spot." Skip is no longer visible, so the hint no longer mentions
  it. The hint shows only after a disallowed click and is removed about 2 s later; another misclick restarts
  the 2 s. It must not change the bar's height permanently.
- Skip: remove the visible button. Keep a keyboard shortcut, Alt+Shift+ArrowRight, while the bar is shown, and
  keep the API. The shortcut is not displayed in the UI.
- × and Escape behave exactly like the current Exit, including restoring the user's own work.
- The "Show me how" walkthrough (`1/3`) and the full guide (`1/8`) share the same bar.
- Keep the spotlight, the adjacent placement with arrow, the press-hold logic, `layoutSettled()` and every
  existing guard and placement behaviour.
- Tests:
  - `js/math_workspace_tutorial_young_lr_ui_test.js`: Exit becomes ×, Skip step becomes the shortcut (real key
    events through CDP `Input.dispatchKeyEvent` with `modifiers: 9`, Alt+Shift).
  - Add assertions: the bar has exactly 2 or 3 buttons (×, Next, and Back when not on step 1); the progress text
    matches `/^\d+\/\d+$/`; the instruction is one line (its height is at most 1.6 × line-height); the blocked
    hint appears after a disallowed real click and is gone within 3 s.
  - Keep every other assertion.
  - `js/math_workspace_tutorial_input_test.js` must still pass; adapt only its label lookups.
- Bump cache queries. English only. Don't commit. Never touch archive/, ../main/recommend.html,
  js/math_workspace_drag_regression_test.js or AGENTS.md.
- Report (NEW file): `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.simplify.report.md`. Include the
  UI-minimalism removal pass: every button and sentence that was removed, merged or kept.

## Round 3 (2026-12-16): first-run fixes for the guide
The simplify round above is accepted but not yet committed. Build on the current working tree.

Problems the user reported, with screenshots:
1. The create dialog shows a "Recent" row that contains Young. The row comes from the user's own
   `localStorage['math-workspace-create-preferences-v1']`. A first-time user has no such row. The guide then
   highlights the Recent chip, and the bar covers the first grid row.
2. Users who click around click Next before the step is done, and nothing happens. Next is a real `disabled`
   button, so the click never reaches any handler. It also looks clickable (`btn btn-ghost`, white with a
   border).
3. "Click New object" and "Choose Young" both show `1/8`. After clicking New object the progress does not
   move, so the user thinks nothing happened.

Changes:
1. Hide the Favorites and Recent shortcut rows while a restricted tutorial runs (the guide and the
   "Show me how" walkthrough; not the free "Show me the result" mode).
   - Use a CSS rule keyed on an attribute that the tutorial sets while the bar is shown and removes on
     stop, × or Escape. For example, `html[data-tutorial-guide] #workspace-create-dialog [data-create-shortcuts]
     { display: none }`.
   - Do not read or write the saved preferences. Do not change `math_workspace_creation.js`, unless a hook
     is truly needed; explain it in the report if so.
   - The cue then targets the Young tile in the grid. Make sure the bar does not cover the highlighted tile.
     Check the existing placement logic. If it already avoids the target, just verify it in the test.
2. Next before the step is done:
   - Replace the `disabled` attribute with `aria-disabled="true"`, so that clicks reach the tutorial.
   - Style it with the existing muted disabled look: `color: var(--muted); cursor: not-allowed`, the same as
     `.workspace-control:disabled` in `css/math_workspace.css`. No new visual style.
   - Clicking it, or pressing Enter or Space on it, while it is aria-disabled must not advance. Instead:
     - show the step's existing `waitingHint` (for example "Create the λ diagram first.") in the same hint
       line as the misclick hint, with the same 2 s auto-hide; another click restarts the timer;
     - pulse the spotlight ring around the target once (a short scale or outline animation on the existing
       ring; respect `prefers-reduced-motion`).
   - Remove the now redundant `title` tooltip on Next.
   - When the step is done, behaviour is unchanged (primary, spotlighted, focusable, advances).
   - The guard must keep treating the bar as allowed, so this click is not counted as a misclick.
3. Keep 8 steps (do not split, because that would add a Next click inside the modal dialog). Make the one
   step read as two parts:
   - The cue on the New object button or menu item: "Click New object, then choose Young for λ." (and the same
     for μ).
   - The cue inside the dialog: "Now choose Young for λ."
   - The filter or search fallbacks are unchanged.
   - Update the input test only if it asserts on these strings.

Tests:
- `js/math_workspace_tutorial_young_lr_ui_test.js`:
  - Before starting the guide, seed `localStorage['math-workspace-create-preferences-v1']` with
    `{"favorites":["young"],"recent":["young"],"hiddenRows":[]}`.
  - Assert that during the guide no `[data-create-shortcuts]` section is visible in the open create dialog,
    and that the highlighted target is the grid tile.
  - Assert that the bar's rect does not intersect the highlighted tile.
  - After the tutorial ends, assert that the stored preferences are byte-identical to what was seeded.
  - With a real CDP mouse click on Next while the step is not done: the step does not change; the hint text
    equals the step's `waitingHint`; the hint is gone within 3 s.
  - Keep every other assertion.
- `node js/math_workspace_tutorial_input_test.js` must pass.
- Bump cache queries. English only. Don't commit. Never touch archive/, ../main/recommend.html,
  js/math_workspace_drag_regression_test.js or AGENTS.md.
- Report (NEW file): `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round3.report.md`.

## Round 4 (2026-12-16): "Show me how" step 2 after Compute
Round 3 is accepted (not committed). After Round 3 I (Claude) made a small change:
- Steps may define `doneText`. The bar then shows it instead of `copy.done`.
- Walkthrough step 1 has `keepTargetWhenDone: true` and the done text "Nice! Keep reshaping, or press Next.".
- Guide draw step: "Nice! Keep drawing, or press Next.".
- The UI test clicks a cell again after step 1 is done.

The user's screenshot shows walkthrough step 2/3 after Compute, with three problems.

1. **The bar covers the computed result.** When a step is done, the cue target becomes Next, which is inside
   the bar. `placeGuide()` then gets no rect and keeps the bar's previous spot, below Compute and on top of the
   result output.
   - Add an optional step hook `doneAvoid(state)` that returns elements the bar must not cover once the step is
     done. For walkthrough step 2: the LR panel's result output and the visible Young diagram canvases.
   - When done and the hook exists, `placeGuide` moves the bar to a viewport spot that does not intersect those
     rects. Try the corners or edges of the viewport, and the gaps beside the anchors.
   - If no spot avoids all of them, avoid the result output first. The adjacent arrow is hidden in that state
     (`data-side=""`).
   - Steps without the hook keep today's behaviour.
2. **Diagrams are locked after Compute.** The user wants to keep trying shapes and recomputing.
   - Add an optional `doneTarget(state)`. While the step is done, `allowedTarget` comes from it, instead of
     `step.keepTargetWhenDone ? target : null`.
   - For walkthrough step 2, `doneTarget` returns the canvas panes, i.e. the diagrams.
   - When the user edits a diagram, the result becomes stale. Then `computed` is false, Next goes back to
     aria-disabled, and the cue returns to Compute. That is the existing logic. Verify that it works end to end.
   - Keep the guard's untrusted-click branch (`allowed = (!step.done(state) || step.keepTargetWhenDone) && ...`)
     consistent: a done step with `doneTarget` allows clicks inside that element.
3. **Done text.** Walkthrough step 2 `doneText`: "See how it changed? Try another shape, or press Next.". It has
   one line and emphasises Next.

Tests (`js/math_workspace_tutorial_young_lr_ui_test.js`, real CDP input):
- After Compute on walkthrough step 2:
  - the bar rect does not intersect the LR result output rect;
  - the instruction is the new done text.
- Then click a λ cell (real click):
  - the rows change;
  - the computation status becomes `stale`;
  - Next becomes aria-disabled;
  - the cue returns to Compute.
- Click Compute again: Next becomes enabled again. Continue to step 3 as before.
- Keep every other assertion. `node js/math_workspace_tutorial_input_test.js` must pass.

Rules:
- Bump the cache queries.
- English only.
- Don't commit.
- Never touch archive/, ../main/recommend.html, js/math_workspace_drag_regression_test.js or AGENTS.md.
- Never overwrite an existing report.
- Report (NEW file): `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round4.report.md`.

## Round 5 (2026-12-16): keep the page still when a step completes, and fix Back placement
Round 4 is accepted (not committed). The user's feedback:
- When one click completes a step, the spotlight jumps from the diagrams to Next, the diagrams go dark, and
  sometimes the bar moves. The eye leaves the diagram the user is editing.
- After ‹ Back, the bar stays wherever it was. Reproduced: at walkthrough step 2 (done, bar in the top-left
  corner because of `doneAvoid`), press Back. Step 1 is already done, so the cue target is Next, inside the bar.
  `placeGuide` gets no rect: the bar stays in the corner and nothing is lit.

Principle: **when a step becomes done, nothing moves except Next itself.**

Changes:
1. **The spotlight stays on the work area.** When a step is done and it has `doneTarget` or
   `keepTargetWhenDone`:
   - the ring stays on that element (walkthrough step 1: the canvas panes; guide draw step: the diagram canvas);
   - the ring does not move to Next;
   - Next turns primary in place (class change only), and the done text replaces the instruction.

   Steps without these hooks keep today's behaviour (ring on Next).
   - Keep `data-tutorial-target` semantics consistent: Next is the target only when the ring is on it.
   - Keyboard focus may still move to Next as today, but without scrolling.
2. **Place the bar once per step entry.**
   - When a step is entered (by Next, by Back, or at launch), compute the bar position from the step's anchor:
     the cue target, or `doneTarget` / the kept target if the step is entered already done.
   - Rename `doneAvoid` to `avoid` and apply it from step entry. The bar avoids those rects for the whole step,
     so it never jumps when the step completes.
   - After entry, the bar may move only when the anchor element changes (for example, the create dialog opens
     and the target becomes the Young tile) or when its rect changes (scroll or resize). It must not move
     merely because the step became done.
3. **Walkthrough step 2 (Compute).**
   - `avoid` = the LR result output and the visible diagram canvases, from step entry. In practice the bar
     starts in the free corner and stays there when Compute finishes.
   - The ring stays on Compute while the step is not done.
   - When done, the ring stays on the LR panel's Compute/result area, not on Next.
   - `doneTarget` (allowed clicks) remains the canvas panes, as in Round 4, plus the LR panel, so Compute can be
     pressed again. Choose the smallest common element, or allow both explicitly. Clicks in
     Import/Export and other panels stay blocked.
4. **Back.** After Back, the bar and ring use rule 2 for the entered step. Going back to a done step 1 shows the
   ring on the diagrams and the bar adjacent to them (`data-side` non-empty when there is room), with Next
   primary.

Tests (`js/math_workspace_tutorial_young_lr_ui_test.js`, real CDP input):
- Walkthrough step 1: record the bar rect and the ring rect, make one real cell click that completes the step,
  then assert that both rects are unchanged (within 1 px) and that Next is primary.
- Walkthrough step 2:
  - record the bar rect at entry;
  - click Compute;
  - assert that the bar rect is unchanged and does not intersect the result output.
- From step 2, press ‹ Back with a real click:
  - the ring is around the canvas panes;
  - the bar does not intersect them;
  - the bar is not at the step-2 position (unless both positions are legitimately equal; then assert
    `data-side` instead).
- Guide draw step: after the diagram becomes non-empty, the ring stays on the canvas.
- Keep every other assertion. `node js/math_workspace_tutorial_input_test.js` must pass.

Rules:
- Bump the cache queries.
- English only.
- Don't commit.
- Never touch archive/, ../main/recommend.html, js/math_workspace_drag_regression_test.js or AGENTS.md.
- Never overwrite or edit an existing report.
- Report (NEW file): `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round5.report.md`.

### Round 5 local check (Claude), no rework needed
The tutorial UI test failed 6 of 6 at `completing reshape leaves the bar in place`. Measurements:
- Before the click: bar top 590, ring top −2.8, `scrollY` 182.
- After the click: bar top 772, ring top 179, `scrollY` 0.
- The page scrolled; the tutorial did not move the bar.

Cause: in the LR panel adapter (`js/math_workspace/build/editors/object_panels.mjs:400`), an input change
replaces every output with "Inputs changed — press Compute.". The document gets shorter, and the browser clamps
`scrollY`. The plain page shows the same jump in a probe (182 → 65). This is outside the tutorial. It is left
for the user to decide.

Test fix (Claude, a few lines): the stillness checks compare rects relative to `#workspace-canvas-panes`.
Back was verified by a screenshot: the bar is below the panes and the ring is on the panes.

## Round 6 (2026-12-16): work-area refactor and a "monkey" test
The user asked to understand the essential problem first, then fix it.

### Root cause (Claude's audit and probe)
The engine has no notion of "where the user works". It derives the clickable set from the cue and the done
state, plus four per-step patches:

| State | Clickable today |
|---|---|
| not done | cue element + `alsoAllow` (only walkthrough step 2) |
| done | `doneTarget`, else `keepTargetWhenDone ? cue : nothing` |
| synthetic click (skip) | a third rule that ignores `alsoAllow` |

The same concept therefore lives in `keepTargetWhenDone`, `doneTarget`, `alsoAllow` and `doneSpotlight`, with a
different extent in each state. The user's real behaviour is a loop: edit → compute → edit, or toggle → toggle
back. That loop moves a step done → not done → done. Every reported bug was one state of that loop missing a
permission, and each round patched one state. Tests followed the spec's happy path, so the next state went
untested.

Real-click probe (scratchpad `matrix.js` / `matrix2.js`, 1440×1000) on the current tree:
- **Dead end, walkthrough step 2.**
  - After Compute (done), the clickable set includes the whole LR panel.
  - Clicking "Fixed rank" makes the panel ask for a Lie type. Compute disappears and the status becomes
    `missing`, so the step is not done.
  - The clickable set shrinks to the Compute button (gone) plus the diagrams. "Stable (GL)" is blocked, Next is
    disabled, and the text still says "Now hit Compute". The ring has nothing to show.
  - The user can only close the tutorial.
- Guide draw step: the canvas is clickable in every state (entry, done, cleared, redrawn). The rows/cols inputs
  in the same card are blocked.
- Walkthrough step 1: diagrams OK in every state. Compute is blocked (intended).
- Walkthrough step 2: diagrams OK in every state after the last patch (`alsoAllow`).

### Invariants the engine must guarantee
- **I1, clickable set:** bar ∪ `workArea(state)` ∪ current cue element. It must not depend on `done`. The
  trusted and synthetic (skip) paths use the same set.
- **I2, no dead end:** at every moment, either the step is done and Next is enabled, or the cue element is
  visible and clickable. A step's `target()` must return a reachable element for every state that clicks
  inside the bar, work area or cue can produce. If the engine finds the cue element missing, it logs one
  `console.error('tutorial dead end', step)`, so that tests catch it.
- **I3, closed work area:** a work area contains only controls the lesson needs. Any change made inside it can
  be undone inside it. Prefer a smaller work area over a recovery path.
- **I4, stillness:** as in Round 5. When a step completes, only Next changes. The bar is placed on step entry.

### Changes
1. Engine (`js/math_workspace_tutorials.js`):
   - Replace `keepTargetWhenDone`, `doneTarget` and `alsoAllow` with one optional `workArea(state)` (an array of
     elements; default `[]`).
   - The clickable set follows I1.
   - Ring: the cue element when not done; `doneSpotlight?.(state) || workArea[0]` when done, or Next if neither
     is visible.
   - Keep `doneText`, `avoid` and the Round 5 placement logic.
   - Implement the I2 console error.
2. Catalog (`js/math_workspace_tutorial_catalog.js`):
   - Guide draw steps (λ, μ): `workArea` = that diagram's young-view card (canvas + rows/cols), not only the
     canvas.
   - Walkthrough step 1: `workArea` = the two diagram cards (as today).
   - Walkthrough step 2: `workArea` = the two diagram cards + the Compute button only. Not the whole LR panel:
     the Stable/Fixed switch, operand selects and "+v" are not part of this lesson (I3).
     `doneSpotlight` = the result area, as today.
   - Steps with no exploration (create, select, add panel, compute in guide, download): no `workArea`.
   - Defence for I2: if Compute is hidden because Fixed rank is on (reachable only through stored state), the
     Compute steps cue the "Stable (GL)" switch with "Switch back to Stable (GL) to compute.", and allow it as
     the cue.
3. Remove every use of the old hook names. Update `implement_plan/math_workspace_tutorial_principles.md` only
   where it names the old hooks.

### Tests
- `js/math_workspace_tutorial_young_lr_ui_test.js`: keep every existing assertion. Adapt only the hook names.
- **New** `js/math_workspace_tutorial_monkey_ui_test.js` (real CDP input, isolated Edge, reusing the helpers in
  `js/math_workspace_drag_regression_test.js`; do not edit that file). It has two parts.
  1. **State matrix.** For Show me how steps 1–3 and guide draw step λ, in each state (entry; done; done then
     undone by the user; entered by ‹ Back):
     - every work-area control reacts to a real click: a cell toggles, rows/cols input focuses, Compute
       computes;
     - a fixed list of outside controls is blocked, shows "Try the highlighted spot.", and leaves the workspace
       unchanged. The list: the LR "Fixed rank" switch, the λ/μ select, the Import/Export tabs, Add panel,
       Settings, the Assets tab.
  2. **Monkey.**
     - Use a seeded PRNG (log the seed; accept `--seed`).
     - Per Show me how step: 60 real clicks at random viewport points, with occasional clicks on Next or Back.
     - After every click, assert I2 (no dead end), that the tutorial is still running, and that no
       `tutorial dead end` console error appeared.
     - Then finish the step with its intended action and continue.
     - Run 3 seeds per invocation.
- Run `node js/math_workspace_tutorial_input_test.js`. The browser tests cannot run in your sandbox; Claude
  runs them locally.

Rules:
- Bump the cache queries.
- English only.
- Don't commit.
- Never touch archive/, ../main/recommend.html, js/math_workspace_drag_regression_test.js or AGENTS.md.
- Never overwrite or edit an existing report.
- Report (NEW file): `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round6.report.md`.

### Round 6 返工 (rework 1), from Claude's local run
- `node js/math_workspace_tutorial_input_test.js`: pass.
- Monkey test, state matrix: pass, including the Stable (GL) recovery.
- Monkey test, seed 20261216: **real product dead end**.
  - Random clicks grew the diagrams to λ = (5,5,5,5) and μ = (5,3,3,1,1), 33 boxes.
  - `finishAction(2)` clicked Compute. Status became `current`, but `#schur-out` says "Stable type A
    decomposition capped at 15 total boxes." There is no equation, so `computed` is false.
  - The step can never complete, yet the cue keeps saying "Now hit Compute and watch the result change." and
    Compute is visible and clickable. The current I2 holds, so I2 is too weak.

**Strengthen I2, progress, not only reachability:** the cued action must be able to complete the step. If it
cannot, the cue must point at a recovery action that is inside the clickable set.
1. Size limit. The LR computation caps |λ| + |μ| at 15. Read the limit from the panel or the engine if it is
   exposed; otherwise use a named constant next to `computed` in the catalog.
   - Walkthrough step 1 (`changedDiagrams`): done only when both diagrams are non-empty, changed, and
     |λ| + |μ| ≤ 15.
     - When the total is too large, the cue stays on the diagrams. The text is "That's too big to compute —
       keep λ and μ to 15 boxes in total.".
     - The waiting hint is the same sentence.
   - Guide draw steps: done also requires the running total ≤ 15. For λ, |λ| ≤ 15; for μ, |λ| + |μ| ≤ 15. Use
     the same too-big text, adapted ("…keep λ and μ to 15 boxes in total.").
2. Recovery cue on the Compute steps (walkthrough step 2 and guide compute step). If the computation is
   `current` but the output has no equation, the cue changes to:
   - walkthrough: the diagrams (in the work area), with the same too-big text;
   - guide: the ‹ Back button, with "That's too big — go back and make λ or μ smaller.".

   Keep the Stable (GL) recovery.
3. Engine: extend the dead-end check. In the not-done state, if the cue element is reachable but the step has
   stayed not done for 3 consecutive cued activations with no workspace change, log `tutorial dead end` once.
   If that is too invasive, skip this item and say why in the report; items 1–2 plus the test are required.
4. Monkey test:
   - `finishAction(1)` must leave the diagrams valid: if the total is > 15, clear cells until it is ≤ 15 and
     both diagrams are non-empty.
   - `finishAction(2)` must shrink the diagrams first if Compute shows the cap message.
   - Add an explicit matrix case. Draw λ to 4 rows × 5 and μ to 3 rows × 5 (> 15 boxes). Assert that the
     step-1 cue text is the too-big sentence and that Next stays disabled. Shrink the diagrams and assert that
     Next is enabled.
   - The monkey assertion after every click also checks that the cue text is never "Now hit Compute…" while
     the output shows the cap message.

Rules:
- Bump the cache queries.
- Don't commit.
- Never touch archive/, ../main/recommend.html, js/math_workspace_drag_regression_test.js or AGENTS.md.
- Never edit an existing report.
- Report (NEW file): `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round6.rework1.report.md`.

### Round 6 local acceptance (Claude)
After rework 1, an extra seed (777) failed at click 39:
- A real click on the Display options summary opened its `popover="auto"` (top layer) over the bar, covering
  Next.
- Cause: the step-1 cue element is the whole canvas panes (for the spotlight). The engine also treated the cue
  element as clickable, so everything inside the panes was allowed, despite the narrow `workArea`.

Fix (Claude, small):
- cues may carry `allow` (default `[cue.element]`); `inputTargets` uses it for both the trusted and synthetic
  paths;
- the step-1 reshape cue and the step-2 too-big cue pass `allow: []`;
- `workArea` is now `yd-canvas`, `grid-rows` and `grid-cols` per diagram, not the whole render area;
- the monkey test adds I5 to `alive()` (Next is never covered) and a check that Display options stays closed.

Lesson: the spotlight and the clickable set are different concepts.

## Round 7 (2026-12-16): "Show me how" ends at Compute; the last button is Done
User feedback: after step 2 (Compute) the user has seen what they wanted. Step 3 (Download) has no motivation;
it is an extra, not a next step. Keep the tutorial simple.

Rule (add it to `implement_plan/math_workspace_tutorial_principles.md` under "Steps and copy"): a step belongs
in the flow only if the previous step leaves a question that only this step answers. Extras such as export do
not belong in the flow.

Changes:
1. Catalog: remove the Download step from `walkthroughSteps`. "Show me how" has 2 steps (`1/2`, `2/2`).
   - Remove the code that only that step used (`preparePropertyExport` use, `exportedRows`, the export
     listener), unless something else still uses it. Check with grep and report what was removed.
2. Last step of a run: when the current step is the last one of the walkthrough, the primary button reads
   **Done** instead of Next.
   - Add `copy.finish = 'Done'`.
   - Its done text says Done: walkthrough step 2 becomes "See how it changed? Try another shape, or press
     Done.", with Done emphasised.
   - The aria-disabled behaviour, the waiting hint and the pulse are unchanged.
   - The full guide is unchanged: its last step still leads to the final result note (`8/8`), so Next stays
     correct there.
3. Pressing Done ends the walkthrough quietly:
   - remove the bar and the ring;
   - keep the workspace exactly as it is (diagrams, LR result, panel layout);
   - show no extra note, because the result is already on screen. This is the UI-minimalism removal pass:
     the end note repeated the equation shown in the panel.

   × and Escape behave as before.
4. Keep everything from Round 6: the `workArea` / `cue.allow` model, I1–I5, the size-limit recovery, the
   Stable (GL) recovery, and the stillness and placement logic.

Tests:
- `js/math_workspace_tutorial_young_lr_ui_test.js`:
  - remove the Download step assertions;
  - assert the progress `1/2` and `2/2`, the primary label `Done` on step 2 (Next on step 1), and the new
    done text;
  - assert that after a real click on Done there is no bar, no ring and no `#workspace-tutorial-note`, the LR
    result is still current, and the diagrams are unchanged;
  - keep every other assertion.
- `js/math_workspace_tutorial_monkey_ui_test.js`:
  - the walkthrough has 2 steps;
  - on step 2, random "Next" clicks become Done clicks, and only when done; an accidental Done ends the run
    early, so exclude Done from random points as it already excludes × (`randomPoint` avoid list);
  - the matrix covers steps 1–2;
  - the end of a seed run clicks Done and asserts the quiet ending.
- `node js/math_workspace_tutorial_input_test.js` must pass. Adapt only what the removed step breaks.

Rules:
- Bump the cache queries.
- English only.
- Don't commit.
- Never touch archive/, ../main/recommend.html, js/math_workspace_drag_regression_test.js or AGENTS.md.
- Never edit or overwrite an existing report.
- Report (NEW file): `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round7.report.md`.

## Round 8 (2026-12-16): the guide never does the user's work; context-correct copy
User feedback (screenshots):
1. Guide step 2/8, drawing λ (μ does not exist yet), too big: the bar says "…keep λ and μ to 15 boxes in
   total." Mentioning μ before it exists is confusing.
2. Guide step 7 → 8: after Next, `finish()` calls `definition.showResult(state)`. That opens both diagram views,
   switches to split view and promotes the LR panel, without any user action. The user never learns how to
   build that layout and cannot reproduce it. "I don't want the tutorial to do what the user should do."

Rule (add it to `implement_plan/math_workspace_tutorial_principles.md` under "Modes"):
- In the restricted modes (Guide me, Show me how) the tutorial only points; it never performs the user's work.
  It must not open panels, change layout, switch views or promote panels. At the end, the workspace looks
  exactly as the user built it. Only the free "Show me the result" mode may arrange the result for the user.
- Copy may only mention objects that exist at that point. Check every cue and hint in each step.

Changes:
1. Guide ends at Compute, like Show me how (Round 7):
   - The guide has 7 steps, `1/7` … `7/7`. Remove the `+ 1` in the guide progress and the `8/8` result note.
   - On the last step the primary button reads **Done** (the same rule as Round 7, now for both restricted
     modes).
   - Done ends quietly: the bar and ring go, there is no note, and there is no `showResult()` and no layout
     change.
   - The payoff sentence moves into the last step's done text, on one line, with Done emphasised: "These are
     the LR coefficients — how often each shape appears. Press Done."
   - `definition.interpretation` stays for the free result mode.
   - `finish()` calls `showResult()` only in `result` mode. Remove the dead branches that only the guide's end
     note used, if any.
2. λ-only size copy while μ does not exist:
   - λ draw step: done requires |λ| ≤ 14, leaving room for μ to have at least one box. The too-big cue and hint
     read "That's too big — keep λ to 14 boxes or fewer." They must not mention μ.
   - μ draw step: keep "That's too big to compute — keep λ and μ to 15 boxes in total." Keep the "go back and
     make λ smaller" recovery for |λ| = 15 reached in other ways.
   - Audit every cue, hint and done text in the guide steps for objects that may not exist yet. List them in
     the report.
3. Keep everything from Rounds 6–7: `workArea` / `cue.allow`, I1–I5, the Stable (GL) recovery, stillness,
   placement, and the quiet Done for Show me how.

Tests:
- `js/math_workspace_tutorial_young_lr_ui_test.js`:
  - guide progress `/7`; Done on step 7;
  - after Done, no bar, ring or note;
  - the panel layout (`MathWorkspaceTutorialAPI.panels()` open/closed and split state) is identical just
    before and just after Done;
  - the λ too-big text in the guide (draw λ to 15 boxes, assert the λ-only text, shrink it, and assert that Next
    is enabled);
  - keep every other assertion.
- `js/math_workspace_tutorial_monkey_ui_test.js`: if the matrix covers the guide draw-λ step, update it for the
  14-box rule. The guide's last step uses Done.
- `node js/math_workspace_tutorial_input_test.js` must pass.

Rules:
- Bump the cache queries.
- English only.
- Don't commit.
- Never touch archive/, ../main/recommend.html, js/math_workspace_drag_regression_test.js or AGENTS.md.
- Never edit or overwrite an existing report.
- Report (NEW file): `implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round8.report.md`.

### Round 8 addition (user decision, 2026-12-16): tutorials live in their own tab; no save/restore
Fact: the workspace lives only in the tab's memory (no localStorage). A fresh page load is a blank workspace.
User decision: open tutorials in a new tab. If a tutorial starts in a tab that already has work, that work is
simply discarded. There is no backup and no restore.

Changes:
1. The workspace's `#workspace-tutorials-link` opens the catalog in a new tab (`target="_blank"
   rel="noopener"`). The workspace tab is never touched.
2. Catalog tutorial links and the note's "Guide me" / "All tutorials" links stay in the same tab. That tab is
   a tutorial tab.
3. Starting any tutorial resets the tab to the blank workspace, with no capture and no sessionStorage.
   Remove the save/restore machinery:
   - the `ownKey` backup;
   - the `beginSession` capture and the `endSession` restore;
   - the catalog-return backup (`math-workspace-tutorial-return`, the `pageshow` restore,
     `restoreCatalogReturn`, the catalog-link click listener);
   - their copy strings (`navigationFailed`, `restoreFailed`) if unused.

   `beginSession` becomes "reset to blank". The guide's Done, ×, Esc and the result note's Close only remove
   the tutorial UI, and the workspace stays exactly as the user left it. This also supersedes the Round 7
   finding that Done did not restore the user's work.
4. Principles doc, under "Modes": tutorials run in their own tab and start blank. Ending a tutorial never
   changes the workspace.

Tests:
- Replace the backup, restore and catalog-return assertions (`keep=1`, `beforeTutorial`, `ownKey`,
  `unrelated` restore) with these:
  - the Tutorials link has `target="_blank"`;
  - starting a tutorial in a tab with seeded work leaves only the tutorial's objects, and no
    `math-workspace-tutorial*` sessionStorage key exists;
  - after Done or × the tutorial's diagrams and LR result are still there.
- Keep the narrow-layout, query/hash, invalid-link and Esc checks.

## Pending requirements (collecting; do NOT implement until the user approves the batch)
1. The guide must teach how to get λ and μ side by side (the "Show me the result" display). Today the user
   ends at Assets | μ with λ hidden behind a tab, and cannot reproduce the result layout.
   - Current app mechanics: opening an asset from Assets puts it in the pane beside Assets.
   - To get λ | μ the user must either focus the Assets pane and then click the λ tab, or drag the λ tab into
     a pane. Neither is discoverable.
   - Proposed (under discussion): a guide step right after μ is drawn, "Drag the λ tab onto the left side to
     see both." Spotlight the λ tab; the left pane is the drop target. The step is done when the panes show
     λ and μ.
   - User direction: this is an extra action, so it should not count as a numbered step.
   - Proposed form: an unnumbered tip shown after μ is drawn.
     - The progress label reads "Tip" instead of n/7; the total stays 7.
     - Next is enabled at once, with no gating.
     - If the user does the drag, the text becomes "Nice — both at once!".
     - The spotlight is on the λ tab, with the left pane as the drop target.
2. The "Show me the result" note never got the UI-minimalism pass. Today it has 3 sentences, a prompt and
   4 buttons, including a text "Close".

   Proposal (under discussion):
   ```
   λ ⊗ μ splits into five pieces. ✨                ×
   s(3,1) ⊗ s(2) = V(5,1) ⊕ … ⊕ V(3,2,1)
   [Show me how]        Guide me · All tutorials
   ```
   - The text Close becomes an icon ×.
   - Drop "Here's your answer!", the interpretation sentence (the guide's last step now carries it) and "Want
     to try your own?".
   - Show me how is the only primary button.
   - Guide me and All tutorials become plain text links. Reuse existing styles.
   - Revised: delete both links. The note is then title, equation, [Show me how] and ×.
     - All tutorials: the catalog is one browser Back away (same tab) and is still open in the original flow.
     - Guide me: the catalog offers both modes side by side, and the user chose this one on purpose.
3. `index.html` hero: replace `<span class="pending" data-i18n="index.tutorial">Tutorial: in preparation</span>`
   with a plain text link to `math_workspace_tutorials.html`.
   - Use the page's default `a` style, next to the primary "Open the workspace" button. Add no new style.
   - Replace the i18n key `index.tutorial` in `js/i18n/index_locales.js` with `index.tutorials`:
     "Tutorials" / "教程".
   - Bump the locales cache query.
   - Remove `.pending` if nothing else uses it.
   - Open the link in the same tab.
4. Hidden renaming. The guide secretly names the second Young diagram μ:
   - `math_workspace.js:2787` reads `MathWorkspaceTutorials.youngCreationName()`;
   - outside the tutorial the same action gives λ₂ (`uniqueDefaultAssetName`, base `\lambda`, then `_{2}`).

   The user's reproduction therefore does not match the tutorial. This violates "the tutorial never does the
   user's work".

   Options (under discussion):
   - (a, recommended) Change the product default for Young diagrams to the Greek sequence λ, μ, ν, then λ₂,
     μ₂, …. This is the standard LR notation. Remove the `youngCreationName` hook.
   - (b) Keep λ₂ and add a rename step to the guide.
   - (c) Use λ and λ₂ throughout the tutorial copy and result.
   - Decided (user, 2026-12-16): option (a). Young diagrams default to λ, μ, ν, then λ₂, μ₂, ν₂, ….
     - Implement it in `uniqueDefaultAssetName`.
     - Remove the `youngCreationName` hook and `creationName`.
     - Update the creation tests that expect λ₂.
5. Equivalent user paths must work. Screenshot, guide 2/7 "Double-click λ in Assets": the user right-clicks λ.
   The Assets context menu opens but sits under the dim layer and is clipped by the spotlight, so "Open"
   cannot be used.

   Proposal (under discussion):
   - While the step's own context menu is open, raise it above the dim layer.
     - Add its "Open" item to `cue.allow`.
     - The other items stay blocked and show the usual hint.
   - The copy stays the same: one line, double-click is the primary path.
   - General rule for the principles doc: every step accepts the product's equivalent paths (double-click,
     right-click → Open, Enter on a focused tile).
     - Audit each step and list the paths it accepts in the report.
   - Add a test that opens λ via right-click → Open.
   - Also from the screenshot of step 3/7 ("Open + above Assets to create the second diagram"):
     - right-click on blank Assets space → New is an equivalent path;
     - the copy is wrong: + is next to the tabs, not above Assets. Suggested copy: "Click + next to the tabs
       to create μ."
6. Touch devices (iPad) have no right-click, no hover and no keyboard. Make sure every step can be done by
   tapping.

   Proposal (under discussion):
   - Audit each step's primary path on touch: tap, double-tap, long-press, and dragging a tab (pending item 1).
   - Where a path needs a mouse or keyboard, give the step a tap path, or make the product offer one.
   - Copy adapts to `(pointer: coarse)`: "Double-click" → "Double-tap", "right-click" → "long-press" (only if
     the product supports it).
   - Skip stays a debug shortcut only. The tutorial needs no keyboard: Next, Back and × are tappable.
   - Add a touch run of the guide to the UI test: CDP touch emulation and `Input.dispatchTouchEvent`, tapping
     only, at an iPad viewport of 1024×768.

## Round 9 (2026-12-16): implement the approved batch (pending items 1–6 above)
The user approved the batch. Implement items 1–6 as their latest text describes them:
- item 1: an unnumbered "Tip" after μ is drawn: drag the λ tab so λ and μ are side by side;
- item 2: the result note is just the title, the equation, [Show me how] and ×; Guide me and All tutorials are
  deleted;
- item 3: the index.html Tutorials link, "Tutorials" / "教程";
- item 4: Young diagrams default to λ, μ, ν, then λ₂, …; remove the `youngCreationName` hook;
- item 5: equivalent paths and the step 3 copy;
- item 6: touch audit, pointer-aware copy and a touch test run.

Order of work: 4 → 5 → 6 → 1 → 2 → 3. Each item must keep Rounds 6–8 intact: I1–I5, the quiet Done, the
own-tab model and the λ-only size copy.

Limits:
- Item 6 product changes, for example long-press opening the Assets context menu, only if small (≤ ~30 lines)
  and covered by a test. Otherwise list the gap in the report and use a tap path that already exists.
- The item 1 tip must also work by touch drag. If the tab drag cannot work by touch, the tip still shows, but
  report it.
- Item 3: the AGENTS.md i18n rules for index.html. Bump the `index_locales.js` cache query.

Principles doc (`implement_plan/math_workspace_tutorial_principles.md`): add these rules.
- Never do the user's work, including naming.
- Accept equivalent paths.
- Every step must work by touch.
- Optional tips are unnumbered and not gated.

Tests:
- Update or add:
  - `js/math_workspace_tutorial_young_lr_ui_test.js`: the tip, right-click Open, right-click New, the new note
    and the touch run;
  - the monkey test, if the tip changes the step set;
  - the input test;
  - the creation tests that expect λ₂: grep for `lambda_{2}` and `λ₂`.
- Run `node js/math_workspace_tutorial_input_test.js` and `node --check`. Browser tests cannot run in the
  sandbox; say so.

Rules:
- Bump the cache queries.
- English only for the tutorial copy.
- Don't commit.
- Never touch archive/, ../main/recommend.html, js/math_workspace_drag_regression_test.js or AGENTS.md.
- Never edit or overwrite an existing report.
- Write the report to `.round9.report.md`, a NEW file.

### Round 9 返工 1 (2026-12-17): move the split tip after Compute
Local acceptance: the young_lr UI test fails 6/6 at line 473. After the tip (λ | μ), step 5 cues "Open the
Assets tab", and the expected "first diagram" cue never arrives. The design is also wrong: step 5 makes the
user undo the layout they just built and then "restore the split".

User decision: put the tip after Compute. The new order:
draw λ (1–2) → create/draw μ (3–4) → select both (5) → add LR (6) → Compute (7) → Tip → Done.

Changes:
- Move `splitTip` after the Compute step in the guide.
- Step 7 is no longer last, so its primary button is Next and its done text is "These are the LR coefficients
  — how often each shape appears. Press Next."
- The tip is now last. Its primary button reads Done, is never gated (as before), and pressing it ends the run
  quietly (the Round 8 rules).
- The tip copy stays one line: "Drag the λ tab onto the left pane to see both shapes beside the result." The
  done text stays "Nice — both at once!".
- The tip's work area is the tabs/panes only. Dragging must not invalidate the LR result, so assert that the
  computation stays `current`.
- Remove what only the old position needed: `restoreTab`, `sawSideBySide`, the "restore the split" done text
  and the `workArea` / `doneSpotlight` restore logic in the select step. Keep the normal `assetsCue` for a
  genuinely hidden Assets view.
- Progress: steps stay `1/7` … `7/7`, and the tip shows "Tip".
- Update the young_lr UI test (mouse and touch runs) and the monkey test for the new order. The tip appears
  after step 7, with a drag by mouse and by touch, then Done. Also test the skip path: Done straight from the
  tip without dragging.
- Update the principles doc wording if it says where the tip goes.
- Bump the cache queries. Don't commit. Never overwrite an existing report.
- Report: `.round9.rework1.report.md` (new).

## Pending requirements, batch 2 (collecting; do NOT implement until the user approves the batch)
1. Show me how 1/2, "reshape λ or μ". Done is computed by comparing the current shapes with the example shapes
   (`changedDiagrams`). If the user edits and then returns to the original shape, for example λ back to
   (3,1), the step counts as not done, although the user clearly did the step.

   Proposal: done = the user made at least one real edit to λ or μ during this step, tracked by edit events or
   by an asset revision change, not by "the shape differs from the start".
   - Step 2 (Compute) is unaffected: any edit already marks the LR result stale, so Compute is still needed.
2. Guide 1/7 done: the bar covers the λ tile that was just created. The bar is placed once at step entry
   ("nothing moves except Next"), next to the create cue. The new tile then appears under it.

   Proposal:
   - At step entry, place the bar so that it also avoids where the step's result will appear. For each create
     step, add the Assets tile area (the first free tile slot, or simply the Assets content's top-left region)
     to the step's `avoid` list.
   - The bar still does not move when the step completes.
   - Generalise I5 ("nothing covers the bar") with a new invariant, I6: the bar never covers the step's
     result. Test: after each step completes, the new tile, view or result does not intersect the bar.
3. Back does not undo anything. The user is on step 4 (μ already exists), presses Back to 2/7 and then Next.
   Step 3 ("create μ") is already satisfied (`done: !!asset(μ)`), so it shows done at once, and the user
   experiences it as "step 3 was skipped".

   Options (under discussion):
   - (A) Back undoes the later step's effect, for example deleting μ. This is destructive, it is hard for the
     draw and open steps, and it touches the user's work.
   - (B, recommended) Back is review only. Moving forward into a step that is already satisfied says so
     explicitly, with a step-specific line such as "μ already exists — press Next." Never show the generic
     "Nice — that's done!" for a step the user did not just do.
   - (C) Remove Back. Not possible as is: the λ-too-big recovery ("go back and make λ smaller") uses Back.
   - Also seen in this screenshot: the 2/7 bar covers the draw view's size label and the rows/cols inputs,
     which are part of the work area. Cover this with batch-2 item 2 (the bar never covers the work area or
     the result).
   - User leans to (A), with snapshots: record the state at each step and have Back restore it. Refined
     proposal:
     - At the entry of each step k, take a snapshot S_k with the existing `captureWorkspace()`. It covers
       assets, panels, panes, split and tabs; add the selection if it is not covered.
     - Back from step k restores S_k (the state when step k−1 had just been completed) and moves to step k−1.
       The user sees their step k−1 result intact, shown as done, and step k's effect (for example μ) is gone.
     - Next never meets an already-satisfied step, so "Already done" copy is not needed.
     - Restore uses the existing `restoreWorkspace()`. Wait for the restore, then refresh. Keep the stillness
       rule: the bar is re-placed for step k−1 as on entry.
     - LR computation: restore it as stale or current, as captured. If capture cannot hold the result, the step
       shows stale and asks for Compute.
     - λ-too-big recovery from the μ steps takes several Backs, and each one removes later work. Check that the
       recovery copy still makes sense, or make its cue jump straight to step 2 with a single confirmation-free
       restore of S_3.
     - Tests:
       - Back from every step restores exactly S_k: assets, rows, panes and selection;
       - Back → Next → Back → Next round trips;
       - the monkey test includes random Back presses.
   - User concern: restoring "just done" means that Back to a one-click step (create, open, select, add
     panel, Compute) only shows "that's done!", so the user cannot click it again. Restoring "the start" makes
     draw steps lose the drawing.
   - Proposal (hybrid, by step type):
     - Action steps (one click; nothing to edit once done): Back restores the START of that step (S_{k−1}).
       The action is undone, and the user does it again.
     - Editing steps (draw λ, draw μ, reshape; they stay editable after done): Back restores the state
       when that step was completed (S_k). The drawing is kept, and the step shows its normal "Keep drawing, or
       press Next" state, so the user can still edit.
     - Declare it per step, for example `backTo: 'start' | 'done'`, with default 'start'. Draw and reshape steps
       set 'done'.
     - λ-too-big recovery: Back to "draw λ" keeps λ, so the user just shrinks it. Going from the μ steps
       still takes several Backs, and each one removes μ's later work.
4. Guide 6/7 "Tick Littlewood–Richardson Decomposition". When the user scrolls the Add panel list to the
   bottom:
   - The LR option scrolls out of the list, so the spotlight has no visible target (`visibleRect` returns
     null). The dim layer then shows a huge curved hole over the right side, which looks broken.
   - The bar sits on top of the picker list and covers its options.
   - The list's first visible row is clipped under the sticky "Selected: λ, μ" header. This is a product
     issue, not a tutorial one.

   Proposals:
   - (a) No broken spotlight. When the cue target is scrolled out of its scroll container, keep the dim
     layer, put the ring on the visible part of the container (the picker list), and show a one-line hint:
     "Scroll up to find Littlewood–Richardson." When the target is visible again, return to the normal cue.
     Never draw a hole from a null or partial rect. Add a test that scrolls the list away and back.
   - (b) At step entry, scroll the option into view once. This is allowed: it is entry, not completion.
   - (c) The bar avoids the whole picker (the step's work area). Place it to the left of the picker; this is
     the same as batch-2 item 2's "never cover the work area".
   - (d) Product: rows scrolled under the sticky "Selected:" header must not show through. Give the header an
     opaque background and use `scroll-padding-top` on the list.
   - Revised (user, 2026-12-17):
     - Drop (b): auto-scrolling breaks "don't move things"; the tutorial teaches scrolling instead.
     - Drop (d): a row half-hidden at the edge of a scrolled list is normal.
     - Update (a): whenever the target option is outside the list's visible area, at entry or after the user
       scrolls, ring the list and show "Scroll the list to find Littlewood–Richardson." (pointer-aware:
       "Swipe the list" on touch).
       - The list must scroll by mouse wheel, by dragging the scrollbar and by touch swipe while the guide is
         active. Check the wheel/pointer guard.
       - When the option becomes visible, switch to the normal cue.
5. Guide 3/7 "Click + next to the tabs to create μ.": the step accepts right-click on empty Assets space → New
   (batch-1 item 5), but neither the copy nor the highlight mentions it. The bar also sits over the Assets
   empty space, which is exactly where that path happens.

   Proposal:
   - When a step accepts several paths, show the primary one and at most one alternative, both in copy and in
     highlight.
     - Copy, one line: "Click + next to the tabs, or right-click empty space in Assets, to create μ." On touch:
       "Tap +, or long-press empty space in Assets, …".
     - Highlight: the spotlight gets several holes, one per target (+ and the Assets content area), so that
       neither looks disabled. Today it has a single box-shadow hole; switch to an SVG-mask dim layer or
       similar with N rects. Each hole gets the same ring outline.
     - The bar avoids all highlighted targets.
   - Audit the other multi-path steps (open λ/μ: double-click or right-click → Open) and apply the same rule:
     "Double-click λ, or right-click it and choose Open."
   - Tests:
     - both holes are visible and hit-testable;
     - the bar does not intersect either;
     - each path completes the step.
6. Guide 4/7 with μ's context menu open: the bar still says "Double-click μ in Assets to open its display." and
   also shows the blocked hint "Try the highlighted spot.". Both are wrong: the user is on a valid path
   (right-click → Open).

   Proposal:
   - While the step's own context menu is open, the cue follows the path: the text becomes "Choose Open." and
     the ring moves to the Open item (the existing `menuCue` pattern). Moving the ring here follows the user's
     own action; it is not a completion move.
   - When the menu closes, return to the step's normal cue.
   - The right-click that opens the menu must never trigger the blocked hint. Show the hint only for genuinely
     blocked clicks, such as Modify, Rename or Delete in that menu.
   - Same screenshot: the sidebar shows "μ · Modify" and "λ · Modify" panels. If they came from clicking Modify
     in the tutorial menu, that click should have been blocked (batch-1 item 5). Check it, and add a test that
     Modify, Rename and Delete in a tutorial context menu do nothing apart from the hint.
7. Product, not tutorial: in an empty workspace (after deleting an asset), the sidebar shows an "Assets · Input"
   panel (the legacy asset create/edit form: Object, Name, Type, …). User: it should not exist at all.
   - Creating already goes through the New object dialog, and editing through the per-object "· Modify"
     panels.
   - The panel is still wired in `math_workspace.js`: `ensureAssetsEditor()` at 831, the `prepare-create` and
     `select-for-modify` actions at 2100–2101, the reveal at 2621, the autosave status, the conflict
     resolution and the slot visibility at 198.
   - Tests referencing it: `math_workspace_card_identity_test.js`, the young_lr UI test, and
     `math_workspace_drag_regression_test.js` (protected; not editable).

   Proposal:
   - Step 1, audit: list every flow that creates, shows or relies on the Assets · Input card. For each, name
     its replacement (New object dialog or Modify panel), or report it as having none.
   - Step 2, remove: delete the card and its show paths. Keep the shared input-instance machinery only if
     Modify panels use it.
   - Tests: update card_identity and young_lr. drag_regression must be checked; it is protected, so if it
     depends on the card, stop and report instead of editing it.
   - It is large. It may be better as its own round or session after the tutorial batch. The user decides.

## Round 10 (2026-12-17): implement batch 2, items 1–6 (item 7 is a separate later round)
The user approved batch 2. Implement items 1–6 under "Pending requirements, batch 2", using each item's latest
text and decisions:
- item 1: done = a real edit;
- item 2 + the item-3 note: the bar never covers the step's result or its work area (I6);
- item 3: hybrid Back with snapshots, `backTo: 'start' | 'done'`;
- item 4 (revised): the scroll-the-list cue, with no auto-scroll;
- item 5: multi-path copy and multi-hole spotlight;
- item 6: the menu-following cue, and blocked menu items.

Do NOT touch the Assets · Input card (item 7).

Order of work: 3 (Back snapshots) → 1 → 6 → 5 → 2 → 4. Keep Rounds 6–9 intact: I1–I5, the quiet Done, own
tab, λ/μ/ν names, equivalent and touch paths, the tip after Compute.

Principles doc: add these rules.
- Back = undo to the step's start (action steps) or its completed state (editing steps).
- Done = the user acted, not "the state differs".
- The bar never covers the work area or the result (I6).
- Show at most primary + 1 alternative path.
- The cue follows the user's own valid path.
- Never auto-scroll; teach scrolling.

Tests:
- Update the young_lr UI test (mouse and touch), the monkey test (random Back included; check I6) and the
  input test.
- Run `node js/math_workspace_tutorial_input_test.js` and `node --check`. Browser tests cannot run in the
  sandbox; say so.

Rules:
- Bump the cache queries.
- English only.
- Don't commit.
- Never touch archive/, ../main/recommend.html, js/math_workspace_drag_regression_test.js or AGENTS.md.
- Never edit or overwrite an existing report.
- Report: `.round10.report.md` (new).

### Round 10 local acceptance (2026-12-17, main session)
First local run: monkey failed on all seeds; young_lr failed 6/6. Fixes made in the main session (each small):
- Engine (`updatePlacement`): when only the anchor moved (page scroll or reflow), the bar keeps its side and
  offset if the shifted bar still fits and covers nothing reserved; otherwise it is placed again. Before this,
  the reshape-done scroll (the LR panel clearing its output) flipped the bar from below the panes to above them.
- Catalog (`addLRCue`): the LR row counts as in view when its centre is inside the list's visible part.
  Before, a row that was 80% visible and clickable still asked the user to scroll.
- Monkey test: after `diagrams()` (which edits and reverts each diagram) the reshape step is done (batch-2
  item 1), so the expectation becomes `expect(1, true)`.
- young_lr test:
  - a reopened picker can start with LR out of view, so scroll it like a user before expecting "Tick";
  - drag the native scrollbar with a hover and intermediate moves; the bare press/move/release did not scroll,
    even without the tutorial.

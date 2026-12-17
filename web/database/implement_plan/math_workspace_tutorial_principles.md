# Math Workspace tutorial principles

These lessons come from polishing the Young diagram Littlewood–Richardson tutorial (2026-12, rounds 1–5 in
`implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.md`). Read this before creating or changing a
tutorial (`js/math_workspace_tutorial_catalog.js`) or the tutorial engine (`js/math_workspace_tutorials.js`).

## Modes
- **Show me the result** runs the example, arranges its panels and shows a short note with a "Show me how"
  button. The workspace stays open for exploration.
- **Guide me** and **Show me how** are restricted. Only the highlighted target and the guide bar accept input.
  The primary button is the only way forward. Steps never auto-advance. The tutorial points to actions the
  user takes to build the result. Opening, hiding or promoting panels, switching views and arranging the
  layout are the user's actions in these modes. Use the same names the product gives new objects outside the
  tutorial. Any renaming belongs to the user.
- Tutorials open in their own tab. Guide me and Show me the result start from a blank workspace in that tab.
  Show me how continues from the displayed example. Ending a tutorial leaves the workspace as the user left it.
- Cue, hint and completion copy only refer to objects the user has reached in the flow.

## The bar (Driver.js / Apple TipKit density)
- Top row: muted `1/N` and an icon × (`aria-label="Close tutorial"`). Escape does the same as ×.
- One instruction line.
- Bottom row: `‹ Back` (hidden on step 1) and one primary `Next`. On the final step of either restricted mode,
  `Done` removes the bar and spotlight and leaves the result in the workspace.
- No visible Skip. Skip is the Alt+Shift+→ shortcut and the API, for tests and debugging.
- Hints appear only when triggered and disappear after about 2 s. Examples: "Try the highlighted spot." after
  a blocked click; the step's `waitingHint` after an early Next.

## Keep the page still
The user's eye must stay on what they are changing. **When a step becomes done, nothing moves except Next.**
- The spotlight stays on the work area (`workArea`, `doneSpotlight`), and does not jump
  to Next. Next turns primary in place.
- The bar is placed once, on step entry (Next, Back or launch). It moves only when the anchor element changes
  (for example, a dialog opens) or the anchor scrolls. It never moves just because the step completed.
- **I6. The bar clears the work area and the result.** Reserve space at entry for inputs, every highlighted
  target, and the result the user will create. Use `avoid` for space that is needed before the tile, view or
  result appears.
- Never scroll to reveal a cue in a restricted tutorial. If a picker option is out of view, ring the list and
  say how to scroll or swipe to it. Return to the option once it is fully visible.
- Watch for layout shifts caused by the page itself, not by the tutorial. Examples:
  - MathJax typesetting after load: the guide waits in `layoutSettled()`.
  - A panel that collapses its output when inputs change: prefer keeping stale output, dimmed.

  A shift moves the target under the user's click or scrolls the page.

## Don't lock the user out
- **What is clickable must depend only on the step's work area, never on whether the step is done.**
  Users loop (edit → compute → edit → compute). A step can go done → not done again, for example when an edit
  makes a result stale. The guide bar, the cue and `workArea` stay clickable across these states. Done only decides
  whether Next is primary and what the text says.
- Test a state matrix, not the happy path from the spec. For each step: on entry, after done, after done then
  edited (not done again), and after ‹ Back. Click inside the work area with real input and check that it
  responds.
- If a step invites exploration (draw, reshape, try another shape), keep the work area clickable after the step
  is done. The done text says so: "Nice! Keep reshaping, or press Next."
- A step that depends on a result (Compute) must survive the loop "edit → stale → compute again". An edit
  makes the step not-done again: Next goes back to disabled and the cue returns to Compute.
- ‹ Back restores the destination step's entry snapshot for an action step so the user can repeat it.
  For editing steps (`backTo: 'done'`), restore the snapshot taken when the user pressed Next so their drawing
  stays editable. Await restoration before re-entering the step. Include selection, tabs, panes and computation
  state in checkpoints.
- **The spotlight and the clickable set are separate.** The spotlight says where to look; `workArea` and
  `cue.allow` say what may be clicked. A wide spotlight (the whole canvas) must not open everything inside it.
  Pass `allow: []` when the work area already covers the action.
- Accept equivalent product paths. For an Assets tile, support double-click, right-click then Open, and
  Enter on the focused tile. Raise the relevant menu above the dim layer and allow only the lesson's action.
- Show the primary path and at most one alternative in the instruction and spotlight. When the user opens a
  menu on a valid path, cue its relevant action, for example "Choose Open." Show blocked feedback only for
  blocked gestures. Return to the original cue when the menu closes.
- Every step must work by touch. Use pointer-aware copy and let users finish with taps and the product's
  touch gestures. Verify touch input without a mouse or keyboard.
- **Keep the work area small and closed.** Include only what the lesson needs, and make sure every change inside
  it can be undone inside it. Not included in the LR walkthrough:
  - the Stable/Fixed switch: Fixed rank hid Compute, and the switch back was blocked;
  - Display options: it opens a top-layer popover that covered Next.
- **Progress, not just reachability.** The cued action must be able to complete the step. If it cannot (for
  example, the LR result is capped at 15 boxes), the cue changes to the recovery action ("That's too big to
  compute — keep λ and μ to 15 boxes in total.").
- **Nothing may cover the bar.** Popovers and dialogs from the page can sit above it. The monkey test asserts
  that Next is always hit-testable.

## Next before the step is done
- Use `aria-disabled="true"`, not `disabled`. A disabled button swallows clicks, so the user gets no feedback.
- Make it look muted (existing muted disabled style). A click or a key press on it shows the step's
  `waitingHint` and pulses the ring.

## First-time-user view
- The user's environment must not leak into the tutorial. Hide personal UI (Favorites and Recent rows in the
  create dialog) while a restricted tutorial runs, so everyone sees the same thing and the cue targets the
  same element.
- Do not write tutorial actions into the user's saved preferences (for example, Recent).

## Steps and copy
- A step belongs in the flow only if the previous step leaves a question that only this step answers. Leave
  extras such as export out of the flow.
- Optional tips say Tip in place of the step number and leave the numbered total unchanged. The primary
  action is available immediately, with Done on a final tip. Put a layout tip after the result is computed
  so the user can keep the layout they create and finish with the result intact.
- Progress must visibly move when the user acts. If one step needs two actions inside a modal (open a dialog,
  then pick), keep it one step. Say both actions: "Click New object, then choose Young for λ.". Then narrow
  the cue: "Now choose Young for λ.".
- For an edit step, record that a real edit occurred. Returning to the starting shape still counts. Keep
  validity checks for the next operation, such as the LR box limit.
- Each step has: `done`, `target` (cue + one-line instruction), `waitingHint`, `perform` (for Skip), and when
  needed `doneText`, `workArea`, `doneSpotlight`, `avoid`.
- Copy: one short line, friendly, at most one emoji per run. English first. Each done text tells the user what
  they can do next.

## Verification
- UI tests use real CDP input, not synthetic `.click()`. GPT's sandbox cannot run Edge, so run browser tests
  locally.
- Assert stillness: bar and ring rects are unchanged across step completion. Measure them relative to the work
  area, so page scrolls caused by panels are diagnosed separately.
- Assert placement: the bar does not intersect any highlighted target, work area or result, including after
  Back and after an action creates a new tile or panel.
- Seed `localStorage` with Favorites and Recent to prove that they are hidden and left unchanged.
- Run the tutorial test 6 times in a row. All 6 must pass, since flakes usually mean layout shifts.
- Run `node js/math_workspace_tutorial_monkey_ui_test.js` (state matrix + 3 seeds), plus at least two extra
  `--seed` values. In this tutorial, random clicks found three bugs that the scripted tests missed.
- Show before/after screenshots at 1440×1000 and 1280×720 for every visible change. Include a scrolled state
  when the page is taller than the viewport.

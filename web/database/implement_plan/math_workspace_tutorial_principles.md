# Math Workspace tutorial principles

These lessons come from polishing the Young diagram Littlewood–Richardson tutorial (2026-12, rounds 1–5 in
`implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.md`). Read this before creating or changing a
tutorial (`js/math_workspace_tutorial_catalog.js`) or the tutorial engine (`js/math_workspace_tutorials.js`).

## Modes
- **Show me the result** runs the example, arranges its panels and shows a short note with a "Show me how"
  button. Choose a state along the guide where the user can play. "Show me how" continues from that state.
- **Guide me** and **Show me how** are restricted. Only the highlighted target and the guide bar accept input.
  The primary button is the only way forward. Steps never auto-advance. The tutorial points to actions the
  user takes to build the result. Opening, hiding or promoting panels, switching views and arranging the
  layout are the user's actions in these modes. Use the same names the product gives new objects outside the
  tutorial. Any renaming belongs to the user.
- Tutorials open in their own tab. Guide me and Show me the result start from a blank workspace in that tab.
  Show me how continues from the displayed example. Ending a tutorial leaves the workspace as the user left it.
  A postscript is an ordinary tutorial with a `parent`. It continues in that workspace, or starts from the parent's result when opened from the catalogue.
- A new root tutorial needs a place and picture in `js/math_workspace_tutorials_map.js`. Postscripts are placed automatically. Dashed links show related topics without implying an order.
- Cue, hint and completion copy only refer to objects the user has reached in the flow.

## The bar (Driver.js / Apple TipKit density)
- Top row: muted `1/N` and an icon × (`aria-label="Close tutorial"`). Escape does the same as ×.
- One instruction line.
- Bottom row: `‹ Back` (hidden on step 1) and one primary `Next`. On the final step of either restricted mode,
  `Done` removes the bar and spotlight, leaves the result in place and offers a postscript if the tutorial has one.
- No visible Skip. Skip is the Alt+Shift+→ shortcut and the API, for tests and debugging.
- Hints appear only when triggered and disappear after about 2 s. Examples: "Try the highlighted spot." after
  a blocked click outside every highlight (a wrong click inside a highlight gets a cue-specific hint, see
  "Same gesture, same effect"); the step's `waitingHint` after an early Next.

## Keep the page still
The user's eye must stay on what they are changing. **When a step becomes done, nothing moves except Next.**
- Within one visible panel, join bright pieces less than 44 px apart into a rectangle that includes the ring and its margin.
  Controls in the newly lit space work without advancing the step. Keep the rectangle still on completion.
- The spotlight stays on the work area (`workArea`, `doneSpotlight`), and does not jump
  to Next. Next turns primary in place.
- The bar is placed once, on step entry (Next, Back or launch). It moves only when the anchor element changes
  (for example, a dialog opens) or the anchor scrolls. It never moves just because the step completed.
- **I6. The bar clears the work area and the result.** Reserve space at entry for inputs, every highlighted
  target, and the result the user will create. Use `avoid` for space that is needed before the tile, view or
  result appears.
- Never scroll to reveal a cue in a restricted tutorial. If a picker option is out of view, ring the list and
  say how to scroll or swipe to it. Return to the option once it is fully visible.
  Elsewhere a target counts as out of view when less than half of it shows.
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
  Every lit control must work. A lit control that ignores a click looks broken.
  Lit display controls stay usable before and after completion without changing progress or the cue, unless the step has its own rule for them.
  A step that uses Display options lights one block, from the picture to the end of the menu, with no grey gap.
  The outline marks the one control to use. Clearing the picture must have a cue back.
  Pictures and results may be lit without accepting clicks. A field that is lit only to be read answers a click with a hint.
  What the user changes too early is brought back by the later step; a later step that is already right opens as done.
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
  - Display options, which are unrelated to the LR steps. In picture lessons, cue the disclosure first if the control is folded away. Let users scroll to the inline controls and leave them open until the user folds them.
- **Progress, not just reachability.** The cued action must be able to complete the step. If it cannot (for
  example, the LR result is capped at 15 boxes), the cue changes to the recovery action ("That's too big to
  compute — keep λ and μ to 15 boxes in total.").
- **Nothing may cover the bar.** Menus and dialogs from the page can sit above it. The monkey test asserts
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
- Introduce one new idea per step. Show the user an object before asking them to create another one from it.
- Give every instruction a verb.
- Every lit area must be usable or answer a click with “Not used in this step.”
- Put explanations that experts can skip in a branch whose button names what it explains.
- Teach what to click in the main steps. Put the reason in an optional Why step immediately afterwards.
- Mark a point in a picture with a dashed circle and call it “the dashed circle”. Outline a region along its
  own border with the solid line of the other highlights, and call it “the highlighted …”.
- Show a line to trace or to match as a pale wide band, never as a line as strong as the drawing itself. When one
  piece is being worked on, show only its part of the band.
  Draw a line to trace with the curves of the result, not with straight pieces, and remove it when it is done.
- Equal ways to do the same thing are one lesson with one start. Ask for the way in the bar, at the step where the
  ways part, not in the catalogue. A different start is a postscript.
- Ask for the goal, not for one click of one path: “Click boxes until λ looks like …” with the shape drawn in
  the sentence. The same sentence must be right from every state the user can reach.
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
- If the page shows an unsaved preview, a click changes the preview and not the object. Then the step first says how to leave
  the preview.

## Same gesture, same effect (2026-12-17)
- **A gesture inside the tutorial does exactly what it does outside.** Before writing a cue or a test for a
  gesture, reproduce it outside the tutorial and write down the product rule. Example: a canvas tab click shows
  the tab in the *focused* pane, and swaps panes if the tab is already shown in the other one. It does not
  always replace the right pane. Cues and tests must follow the rule, not one observed outcome.
- Use `pairCue` whenever two pictures go side by side. Accept either order. Only cue a drag for a hidden tab,
  to the pane that leaves the other picture visible.
- **Do not assume hidden state.** Which pane is focused, what is selected, and which panel is open depend on
  what the user did before. Test every state the user can reach at that step, for example click vs drag and
  left vs right focus.
- **Match targets by stable identity, not by element.** The product rebuilds buttons such as tabs when the
  canvas changes. A guard that keeps the old element blocks the new one, so a click is silently eaten and only
  a focus ring appears. Match by a stable key (`data-canvas-tab`, `data-asset-key`).
- **A natural wrong action gets an answer, never a silent reset.** If most people will do X first (plain-click
  μ instead of Ctrl-click, click instead of drag), handle X: either accept it as an equivalent path, or keep
  the step and show a one-line triggered hint ("Hold Ctrl/Cmd or Shift while clicking μ."). The step must not
  quietly go back, and the bar must not move between sub-states.
- **A done create step stops offering create paths, without moving the eye.** Once the object exists, no
  create path may succeed again. Otherwise the user can loop and create extra objects, and the copy falls back
  to "Click New…". Keep the spotlight on the work area (removing it was a regression). Remove only the
  highlight on the used-up invitation (the `+` tab at step 3). That is the one allowed visual change at
  completion. Back restores it.
- **Anticipated detours: let them happen, tease, and bring the user back.** Do not silently block a natural
  exploratory gesture inside the work area, such as right-clicking empty Assets after a create step. Let the
  product's menu open with every item disabled. The bar says, playfully, that we saw it coming, that the menu
  is locked, and how to back out: "Sneaky! 🕵️ We locked this menu before you got here — tap outside to back
  out." Outside click, tap or Escape restores the exact done state, and Next closes the menu and advances.
  Keep detours to a minimum ("no jailbreaks"): only gestures inside the work area. Blocked controls outside
  it, such as `+` after done, stay blocked.
- **Product menus render above the tutorial's rings and mask,** and disabled items look disabled
  everywhere, submenu arrows included.
- **Every menu or dialog the tutorial lets open can be closed with no side effect.** An outside click closes
  it without activating what lies under it. Escape closes the innermost layer first, and exits the tutorial
  only when nothing is open.
- **The blocked-click hint must match where the user clicked.** "Try the highlighted spot." is only for clicks
  outside every highlight. A wrong click *inside* a highlighted area (for example a non-Young tile in a ringed
  list) gets the hint for what to do there ("Scroll to find Young first.").

## The tutorial never changes the page (2026-12-17)
- **The bar is always an overlay.** Never put it in the page flow (`position: static`, margins in a dialog).
  Doing so pushed the type grid down by 150 px. Avoid targets by choosing a placement only. Test that target
  rects are identical with and without the guide, at the same viewport.
- No partial overlaps: the bar must not sit half on a tab bar or a toolbar, even when that is not the target.
  Half-covered labels look broken.
- **Spotlight everything the step talks about, not only the click target:**
  - the item the user just selected (spotlight the whole Assets view, not only the next tile; a dimmed
    selected tile looks disabled);
  - the drop pane of a drag;
  - **the result.** The computed result is the reward. It is never dimmed.

## Product surfaces the tutorial passes through (2026-12-17)
A first-time user reads every visible state as part of the lesson. Review each screen of the flow as a
newcomer would, and fix product confusion in the product, outside the tutorial:
- **Status text must be true for a newcomer.** A panel that has never been computed says "Press Compute.",
  not "stale / Inputs changed". Use three states: uncomputed, current, stale (stale only after inputs change
  following a result).
- **Pickers close after a choice,** so that the result of the choice is visible.
- **Placeholders must not look like values.** Write "e.g. 4, 2, 1".
- **Views name their object.** In split view, the user must be able to tell which view is λ and which is μ:
  show `μ = (2)` in the view toolbar. Render a math label as one unit, all in LaTeX or all in text. Mixing an
  italic MathJax glyph with text spacing gave "μ= (2)".
- **Deep links work.** `math_workspace.html?tutorial=<id>` starts the tutorial, with guide mode as the default.
- Leave product behaviour that is merely unfamiliar (auto split on Open, a shared tab bar) unchanged. Teach it
  in the copy if it matters.

## Copy (2026-12-17 additions)
- Name only things that exist on screen. "the first factor" failed because no product was visible yet.
- Do not assume product concepts that have not been taught yet. "Click Add panel to add the LR decomposition."
  beats "…to find the decomposition".

## Pre-flight before showing the user a tutorial (2026-12-17)
These steps would have avoided most of the rework in the 2026-12-16/17 rounds. Do them in order:
1. **Product-parity pass.** For every gesture the flow uses or that a user might try instead, reproduce it
   outside the tutorial and record the rule in the spec.
2. **Simulated first-time-user playtest.** A subagent goes through the tutorial using only screenshots and
   mouse/keyboard: it reads no DOM or source, waits 1–3 s between actions, and tries the natural wrong thing
   first (click instead of drag, Next too early, plain click instead of Ctrl-click). It reports a step log and
   complaints ranked by severity. The first run found 18 issues before the user saw them.
3. **Triage.** Split findings into three groups: (A) clear fixes, (B) product decisions for the user, each with
   a screenshot and 2–3 options, (C) no change, with the reason. Ask all B questions in one round, then
   implement A+B in one round.
4. **Viewport sweep.** Run 1400×900, ~1140×900 (the user's window) and a short one (1140×480), so that scroll
   cues appear. Check that the bar is an overlay, targets are uncovered and rects are unchanged.
5. **Stillness across the done transition.** Screenshots must compare spotlight holes, rings and the bar
   *before vs after* the step completes, and during any detour. A fix once dropped the Assets spotlight at
   done, and a "no menu opened" check did not catch it.
6. **Zoom crops for typography.** Correct DOM spacing can still render wrong (italic glyphs, mixed fonts).
   Check labels at 4× crops.
7. **When an implementer says "the test was wrong",** read the test diff and check it against the written
   product rule (for example the stale/current/uncomputed semantics) before you accept it.

## Phones
- At 620 CSS px or less, dock the overlay 8 px from the viewport edges. It uses its full content height, has no arrow, and starts each step at the bottom unless the top covers less. After that it changes edge only when it covers the current target or an open menu.
- Filter optional `when(state)` steps at launch, before numbering. Use `api.panelsFit(typeA, typeB)` for optional split actions. Preserve the user's split preference when a pair cannot fit; show the focused pane until both minimum widths fit again.
- Test real touch at 390×740 and 360×640, including swipes to off-screen targets and the bar's stillness on completion.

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
- Save all verification screenshots in `implement_plan/ui_review_screens/<task>/`. Git ignores that folder; do not create another one.
- Show before/after screenshots at 1440×1000 and 1280×720 for every visible change. Include a scrolled state
  when the page is taller than the viewport.

## Copyable text, links and buttons that are off (2026-12-27)

- The user can select and copy every sentence of the bar. If a step asks for typed input, keep that input in
  the sentence until it has been entered.
- Name an outside source as a link that opens a new tab. Do not print its address.
- A button that cannot be used has a grey fill and no outline (`--ws-btn-off-*` in
  `css/math_workspace_palette.css`). Do not add a separate style for one place.

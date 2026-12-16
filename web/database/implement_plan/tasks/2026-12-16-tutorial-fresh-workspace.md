# Tutorials start from a fresh workspace; the user's own work comes back afterwards

## Problem
A tutorial runs inside whatever is already in the workspace. Clicking "Guide me" in the result note after
"Show me the result" starts the guide with the result's λ and μ diagrams and LR panel already there. Opening a
tutorial from the catalog does the same thing, because the catalog round trip restores the user's workspace first.
The user wants every tutorial run to start from what a new user sees.

## Behaviour (user decision: "Fresh workspace")
- **Blank state.** On page load, before any restore, capture the workspace as the "new-user" state. There is no
  cross-reload persistence, so the initial page state is the new-user state. Use the existing `captureWorkspace()` /
  `restoreWorkspace()` in `js/math_workspace.js` (see `initialiseTutorialNavigation`). Expose what the tutorial
  runner needs through `MathWorkspaceTutorialAPI`.
- **Starting a tutorial** means `start(id, mode)` in `js/math_workspace_tutorials.js`, in either mode. That covers
  the URL launch, the in-note "Guide me" button, and any later in-page launch.
  1. If no tutorial session is active in this tab, save the current workspace as the user's own work in
     sessionStorage (key e.g. `math-workspace-tutorial-own`) and mark a session active. If a session is already
     active (for example "Guide me" after "Show me the result"), do **not** overwrite the saved own work.
  2. Restore the blank state, then run the tutorial exactly as now (`focusPanels`, then result or guide).
- **Ending the session.** The note's Close, the guide's Exit, Esc, and the final guide note's Close:
  - If the saved own work is non-empty (it differs from the blank state: any asset, or any panel beyond the
    defaults), restore it and clear the session.
  - If it was the blank state, keep the tutorial workspace (a new user keeps playing with the result) and clear
    the session.
- **"All tutorials" while a session is active.** The catalog round trip (`initialiseTutorialNavigation`) must
  carry the saved own work, not the tutorial workspace, so the user's work comes back when they return
  without starting a tutorial. Clear the session.
- **Reload or a fresh visit without tutorial params.** Clear any stale session flag or own-work key; don't restore.
- The "Try it" line and the result note stay as they are. Don't change the guide steps.

## Files
`js/math_workspace_tutorials.js` and `js/math_workspace.js` (API and round trip), plus cache-query bumps in
`math_workspace.html`, and tests. English only; there are no i18n entries for this page. Never read or write
`archive/`. Don't touch `../main/recommend.html` or `js/math_workspace_drag_regression_test.js`. Don't commit.

## Acceptance (extend `js/math_workspace_tutorial_young_lr_ui_test.js` or add `js/math_workspace_tutorial_fresh_ui_test.js`)
1. Create a user asset (for example a Young diagram named "Mine"), then launch result mode in-page or through the
   URL with a backup. The workspace has only the tutorial's assets ("Mine" is absent), and the LR result is
   computed.
2. Click "Guide me" in the result note. Before step 1 is done there are **no** Young diagrams. The guide completes
   as before.
3. Exit the guide. "Mine" is back, and the tutorial's diagrams are gone.
4. Starting from a blank workspace, run result mode and click Close. The result stays.
5. Catalog round trip during a session: the user's "Mine" comes back.
6. The existing tutorial test still passes.

Commands (browser tests may not start in your sandbox; run what you can and say so):
```
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_reference_rows_ui_test.js
```

## Report
Write `implement_plan/tasks/2026-12-16-tutorial-fresh-workspace.md.report.md`: files changed, how the blank state
and the "non-empty" check are defined, every test edit, and test results.

## Part 2 — Guide mode allows only the highlighted action (user request, 2026-12-16)
While a guide is running, the user can act only on the current step's target, so they can't wander into states
the guide doesn't expect.
- Intercept in the capture phase on `document`: `pointerdown`, `mousedown`, `mouseup`, `click`, `dblclick`,
  `contextmenu`, `dragstart`, `drop`, `wheel` with ctrl (zoom), `keydown`, `beforeinput`.
  - Allow an event when its composed path contains the current step's cue element. This includes targets inside an
    open shadow root, and right-click on an asset tile when the step asks for the context menu.
  - Also allow the guide's own bar (Back / Skip step / Exit) and the ring.
  - Block everything else with `preventDefault()` and `stopPropagation()`.
- Keyboard: allow typing only when focus is inside the cue element. Allow Tab / Shift+Tab, and Esc (exits as now).
  Block other keys outside the target, including workspace shortcuts.
- Plain scrolling (wheel without ctrl, scrollbars) stays allowed, so the user can reach the target.
- When an action is blocked, briefly pulse the existing ring or bar using its existing style; no new styles.
  Accessibility: announce once through the bar's existing status line: "Follow the highlighted step, or use Skip step."
- The guard turns on when the guide starts and off on Exit, Esc, the final step, or when the guide stops for any
  reason. Result mode has no guard: there the user is meant to play freely (the "Try it" line).
- Steps whose cue changes between frames (menus, dialogs) must keep working. The guard reads the current cue on
  every event; it does not cache it.

Acceptance (extend the tutorial test):
- During guide step 1, a real click on the Import/Export card's Export tab, and one on the canvas, change nothing:
  no tab switch, the step counter is unchanged, and no dialog opens.
- During a typing step, keys typed while focus is outside the target don't change any field.
- The full guide still completes with real input. Skip, Back, Exit and Esc work. After Exit, a click on the Export tab
  works again.
- In result mode, clicking a Young diagram cell and then Compute works (the "Try it" path): the LR status goes
  stale, then current.

## Part 3 — Draw the diagrams by clicking cells; explicit Next (user request, 2026-12-16)
1. **Draw, don't type.** In the guide, replace "right-click the diagram → Modify → type its rows" with:
   - double-click the diagram's tile in Assets to open its interactive display;
   - click cells in that display to draw the shape.

   Suggest the shapes in the text ("Click cells to draw λ, e.g. (3,1)"), but accept **any non-empty partition**.
   The user is free to draw what they like. Then:
   - the final note's equation shows the result actually computed (read it from the LR output) instead of the fixed
     `resultLine`;
   - `computed` / done checks accept any current LR result for the two bound diagrams.

   Result mode keeps (3,1) and (2) and its fixed `resultLine`.
2. **No auto-advance.** A step whose `done` becomes true does not move on by itself. Use the guide bar's existing
   Next button (`copy.next`; existing button style).
   - Next is disabled until the current step's `done(state)` is true, and enabled as soon as it is.
   - When the step is done, the bar text changes to a short confirmation, e.g. "Done — press Next.", so the user
     knows the step is finished.
   - The Part 2 click guard allows the Next button. Enter on the focused Next button works.
   - The ring may move to the Next button once the step is done.
   - Back and Skip step still work as now.
3. Update `implement_plan/math_workspace_tutorial_friction.md` with one line per change.

Acceptance (extend the tutorial test, real input):
- The draw step: double-click the λ tile, click cells until the shape is (3,1); Next turns enabled only then.
  With an empty diagram, Next is disabled (`disabled` attribute), and a real click on it does nothing.
- Drawing a different λ (e.g. (2,2)) still completes the guide, and the final equation matches the LR output.
- No step advances without a Next click: after `done` becomes true, the step counter is unchanged until Next.

# Math Workspace tutorials: page, runner, and the Young diagram LR tutorial

## Goal
Add tutorials to the Math Workspace. They should be easy to find and impossible to close by accident. This task
builds the infrastructure and the **first tutorial only**: the Littlewood–Richardson (LR) product of two Young
diagrams, λ = (3,1) and μ = (2).

Expected mathematics: s₍₃,₁₎ · s₍₂₎ = s₍₅,₁₎ + s₍₄,₂₎ + s₍₄,₁,₁₎ + s₍₃,₃₎ + s₍₃,₂,₁₎ (five terms, each with
coefficient 1).

**English only.** Do not add Chinese or the i18n machinery yet. Keep every user-visible tutorial string in the
tutorial definition (one place per tutorial), so it can be translated later.

## Design (decided with the user)
1. **A separate catalog page** `math_workspace_tutorials.html` lists the tutorials. Each card has a title, two or
   three sentences of mathematical context, and two buttons:
   - **Show me the result** → `math_workspace.html?tutorial=young-lr&mode=result`
   - **Guide me** → `math_workspace.html?tutorial=young-lr&mode=guide`
   Use the site's existing look (`css/site.css`, `css/ramified_theme.css`, the same header pattern as
   `math_workspace.html`, with a link back to the workspace). The page is static, and new tutorials are added by
   appending to the catalog.
2. **A fixed header link** "Tutorials" in `math_workspace.html`, next to the existing `Settings` button, pointing to
   the catalog page. It is not a panel, so the user cannot close it.
3. **A tutorial runner in the workspace** reads `?tutorial=&mode=` once the workspace is ready (wait for
   `MathWorkspaceObjectPanels`/`MathWorkspacePanelRegistry` and `MathWorkspaceLoader.ensure(['double-young', ...])`
   as needed). It then removes those two params with `history.replaceState`, so a reload does not rerun it.
   - It **appends** objects to the user's existing workspace and never clears or replaces it. If the names `λ`/`μ`
     are taken, it uses unique names, for example by appending a suffix. Do not touch any other asset.
   - Unknown tutorial id or mode → show a short status message and do nothing else.

### Mode `result`
Create Young diagram λ = (3,1) and μ = (2), plus any other required input (see "Lie type" below). Select both, open
the LR panel bound to them, trigger compute, and show the decomposition. Finish with a small dismissible note that
says what the result means and offers **Guide me** (the same tutorial in guide mode) and **All tutorials**.

### Mode `guide`
A small floating guide bar, plus a highlight ring around the element the user must use next.
- The user performs every step with the real UI. The runner never clicks for them. Each step advances
  automatically when the page state shows it is done. Use state checks, not click listeners on the highlighted
  element: assets exist with the right rows, selection, the picker is open, the LR panel is bound, the output is
  present.
- Each step shows **one short line**: what to do and, briefly, why. At most about 90 characters. Example:
  "Ctrl-click both diagrams. Add panel then shows what you can compute with them."
- The guide bar shows "Step k of n", plus **Back** and **Exit** (Esc also exits) and **Skip step**. Skip step
  performs that one step programmatically, the way result mode does, then continues.
- If a later step's precondition breaks (for example the user deletes λ), go back to the first unmet step.
- The highlight must not block interaction: draw a ring/outline overlay with `pointer-events:none`, repositioned
  on scroll, resize and layout changes. Targets inside native editors live in an open Shadow DOM
  (`editor.shadow` / `inspectorShadow`): resolve them there. If a target is not currently visible (for example a
  collapsed panel or a closed menu), highlight its nearest visible opener and say so in the step line.
- The guide bar is not a workspace panel. It does not appear in Add panel lists and is not saved in the workspace
  or the backup JSON. It disappears when the tutorial ends or exits.
- The last step shows the result line, a one-sentence interpretation (LR coefficients = how the tensor product of
  the two representations splits), and the links **All tutorials** / **Close**.

Suggested step list. Adjust it to the real UI and keep it to roughly 6–9 steps:
1. Create a Young diagram: right-click empty Assets space → New… → Young diagram (or the New object button).
2. Type rows `3,1` in its Modify panel.
3. Create a second Young diagram with rows `2`.
4. Select both (click one, Ctrl/Cmd-click the other).
5. Click **Add panel**.
6. Tick **Littlewood–Richardson Decomposition**.
7. Provide any input that is still missing (see "Lie type" below).
8. Click **compute**.
9. Read the result (the finish step).

### Lie type and fixed vs. stable mode (verify; do not guess)
The LR panel definition (`js/math_workspace_objects.js` ~line 276) has a `lie` slot. The panel picker test shows it
as "Needs: … Lie type" when it is missing. The native panel also has `#fixed-rank-mode` (stable vs. fixed rank).
Find the shortest path that shows the classical decomposition as the five partitions above:
- If a Lie type is required, decide whether the tutorial creates one (for example type A, rank ≥ 3, so that all
  five terms survive) or uses the defaults mechanism. Make that an explicit guide step with a "why" line.
- Use the mode that displays partitions. If both work, prefer stable mode.
Record the choice and the reason in the report. Record the fact that a Lie type is needed at all as a friction item
(below). Do not change the LR panel's behaviour in this task.

## Friction log (required deliverable)
While building and testing the guide, list every place where the UI makes the flow longer or harder than needed.
Examples: extra required inputs, hidden entry points, a control that is hard to reach, an unclear label, a step
that could auto-advance. Write them to `implement_plan/math_workspace_tutorial_friction.md`: one item per line or
short paragraph, with the step, the problem, the suggested simplification, and file:line. **Do not fix them in this
task.**

## Files
- New: `math_workspace_tutorials.html` (catalog page).
- New: `js/math_workspace_tutorial_catalog.js`. Tutorial definitions: id, title, blurb, steps (target resolver,
  text, completion predicate, programmatic perform), plus result-mode setup. Both pages load it.
- New: `js/math_workspace_tutorials.js`. The runner, guide bar, and highlight overlay, loaded by
  `math_workspace.html`.
- New: `css/math_workspace_tutorials.css`. Styles for the guide bar, the highlight, and the catalog page.
- Modify: `math_workspace.html`. Add the header link and the script/style tags (with `?v=` cache queries).
- Optional, small: expose a narrow stable facade for the runner, for example `window.MathWorkspaceTutorialAPI` in
  `js/math_workspace.js`, wrapping `createObjectAsset`, `updateObjectAsset`, `selectAssetKey`,
  `localAssetSnapshot`, and `MathWorkspaceObjectPanels.open`. Do this instead of depending on
  `MathWorkspaceAssetsTest` directly. If you touch `js/math_workspace.js`, bump its `?v=` in
  `math_workspace.html`.
- New: `js/math_workspace_tutorial_young_lr_ui_test.js`. Model it on `js/math_workspace_panel_picker_ui_test.js`
  (it uses `startServer`/`launchBrowser` from `math_workspace_drag_regression_test.js`).
- New: `implement_plan/math_workspace_tutorial_friction.md`.

## Constraints
- Never read or write anything under `archive/`. Do not edit `ramified_minigames_classic.html`.
- No new dependencies and no build step. Plain scripts, like the rest of the page.
- Do not change the existing behaviour of panels, assets, autosave, or import/export. The tutorial may only add
  assets through the same APIs the UI uses, so autosave, undo, and backup treat them as ordinary user assets.
- Do not modify editable input controls. If you do, follow `implement_plan/input_editing_principles.md`.
- Guide bar: keyboard accessible (focusable buttons, Esc to exit) and `aria-live="polite"` for the step text. It
  must not cover the highlighted target: place it away from the target, and let it move or collapse if needed.
- Works on a narrow (mobile-width) viewport at least in result mode. Guide mode may say "works best on desktop" on
  narrow screens.

## Acceptance tests
The UI test (real browser, real mouse/keyboard events via CDP for the guide steps, not `.value=` shortcuts) must
cover:
1. The catalog page loads with no console errors, lists the LR tutorial, and both buttons have the right hrefs.
2. The workspace header has the Tutorials link pointing to the catalog.
3. `?tutorial=young-lr&mode=result` on a workspace that already holds a user asset: that asset is untouched, two
   Young assets (3,1) and (2) are added, the LR panel is open and bound to them, and the output lists exactly the
   five partitions above with coefficient 1. The URL params are removed afterwards.
4. `mode=guide`: drive every step with real events and check that the highlight target and the step text change at
   each step, and that the final result matches item 3.
5. Guide regression: deleting λ mid-tutorial goes back to step 1 or 2, Exit/Esc removes the bar and overlay, and
   Skip step works.
6. Unknown tutorial id: a status message appears, nothing is created, and there are no errors.

Commands (all must pass):
```
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_panel_picker_ui_test.js
node js/math_workspace_computations_creation_ui_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_assets_test.js
```

## Report
Write `implement_plan/tasks/2026-12-15-workspace-tutorial-young-lr.md.report.md`. It should cover: files changed,
the final step list with each step's text, the Lie type/mode decision, test output, and a pointer to the friction
log. Include anything in this spec that you could not do and why.

## 返工 (rework, round 1)
1. **Regression:** `node js/math_workspace_objects_ui_test.js` now fails reproducibly. It times out at
   `math_workspace_objects_ui_test.js:190` (`waitFor(() => !!lrPanel.propertyRenderer)` after binding the LR panel's
   Lie slot). The same test passes on unmodified HEAD, which was checked in a clean worktree. The tutorial scripts
   must be inert when there is no `?tutorial=` param. Find what interferes, for example a global listener, an
   observer, a picker hook, or the facade, and fix it. Do not change the test.
2. The Tutorials header link is an empty `<a>` in the HTML, and JS fills in its text. Put the text `Tutorials`
   statically in `math_workspace.html`, so it shows even if the script fails. Drop `target="_blank" rel="opener"`
   and use a normal same-tab link, unless you have a concrete reason; if so, state it in the report.
3. Spec correction: `math_workspace_computations_creation_ui_test.js` and `math_workspace_assets_test.js` read
   `archive/`. Leave them out; they are not acceptance commands. Instead, also run
   `node js/math_workspace_layout_ui_test.js` and `node js/math_workspace_lazy_loading_ui_test.js`. They must pass,
   or fail identically on HEAD; state which.
4. Report: state the Lie type / stable-mode decision explicitly. The friction log says the panel opens in fixed mode
   and needs a checkbox. Say which mode each tutorial mode ends in and why. Also state what the "temporary Edge
   launch flags" were, and confirm that no test helper file was left modified.
Append the results to the existing report file under a "Rework round 1" heading.

## 返工 (rework, round 2) — from the user's review in the browser
1. **No unrelated panels.** In the user's run, a "New Variety · Input" creation panel (Object / Name / Type / Dimension
   / Add) stayed visible. It has nothing to do with the tutorial. When a tutorial starts (in both modes), and again
   at the end, hide (do not delete) every panel the tutorial did not open: empty "New …" creation/input panels and
   any other side or main panels. A hidden panel must stay recoverable through Add panel → Existing / Closed
   panels, and user assets must not be touched. Guide mode must not leave such panels behind either. For example,
   if a step uses the creation flow and it leaves a "New …" input panel open after the asset is created, hide it
   once that step completes.
2. **Target final layout** (matches the user's screenshot), for result mode and for the end of guide mode:
   - Main area in **split view**: tabs `Assets`, `λ · Young diagram`, `μ · Young diagram`, with λ (3,1) shown in the
     left pane and μ (2) in the right pane.
   - Side Panels area: the **Littlewood–Richardson Decomposition** panel at the top, with λ, μ, Target ν = None, and
     Lie type g·A3 bound, and **"Lie algebra rank fixed" unchecked** (stable mode). In result mode it is already
     computed and the five-term output is visible: scroll it into view, below the Compute button. It must be the
     only visible side panel apart from the permanent Import / Export card. Collapse that card if it would push the
     LR output off screen.
3. **Tutorials link opens in the same tab.** Remove `target="_blank"` / `rel="opener"`. Assets are autosaved, so
   returning to the workspace restores them. Check this in the test: create an asset, follow the link, come back,
   and confirm the asset is still there. The new-tab version fails in a normal headless run: the test times out at
   `math_workspace_tutorial_young_lr_ui_test.js:283` "catalog tab opened from the workspace" without your temporary
   Edge flags. The acceptance tests must pass with the shared helper's default launch. No extra flags.
4. Tests: extend the tutorial UI test to assert items 1–3. That means no visible panel whose definition is an
   input/creation panel without an asset, the split view with the λ/μ tabs, the LR panel being the visible side
   panel, stable mode, and the same-tab round trip. Run: `node js/math_workspace_tutorial_young_lr_ui_test.js`,
   `node js/math_workspace_objects_ui_test.js`, `node js/math_workspace_panel_picker_ui_test.js`,
   `node js/math_workspace_lazy_loading_ui_test.js`. All must pass with the default launch.
5. Report: state the root cause of the round-1 `objects_ui_test` regression and why the
   `refreshReferenceSelectors` change in `js/math_workspace_objects.js` is the right fix and not a workaround.
   Append the results under a "Rework round 2" heading in the report.

## 返工 (rework, round 3) — results of the reviewer's local run (default launch works on the reviewer's machine)
Reviewer results on the round-2 tree: panel_picker PASS, lazy_loading PASS, **objects_ui_test FAIL**,
**tutorial test FAIL**.
1. **objects_ui_test regression** at `math_workspace_objects_ui_test.js:56`. A hidden *input* panel now appears in
   Add panel (`{} !== null`). That comes from the round-2 picker changes in `js/math_workspace.js`
   (`existing` filter `(!panel.definition.input || panel.closed)`, the input-panel label branch, and the new
   `closedInput` "Closed panels" entry, plus the `workspaceOwnedCardSlot('input').visible` line ~2613). Excluding
   input panels from the picker is intended existing behaviour. **Revert those picker changes to HEAD behaviour.**
   This corrects spec round 2 item 1: hidden *input/creation* panels do not need to be listed in Add panel. They
   are recovered the existing ways (right-click asset → Modify, or New object). Only non-input panels the tutorial
   hides must stay recoverable through Add panel → Existing panels. Do not change existing tests.
2. **Tutorial test failure:** `AssertionError: Missing click target [data-card-key="object-panel-5"]` at
   `math_workspace_tutorial_young_lr_ui_test.js:287` (the `latePanel` recovery check). Fix the test or the code so
   that it checks recovery of a hidden *non-input* panel through Add panel → Existing panels, and recovery of a
   hidden input panel through right-click → Modify.
3. The same-tab catalog round trip through sessionStorage is accepted. The workspace has no cross-reload
   persistence, so that is the right approach. Keep it.
4. Browser tests cannot launch in your sandbox (Edge GPU access denied). Still run them. If they cannot start, say
   so; the reviewer will run them locally. Make sure non-browser suites pass. Append the results under "Rework
   round 3" in the report.

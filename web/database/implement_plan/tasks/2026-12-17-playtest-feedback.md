# Young LR tutorial — simulated-user playtest feedback (2026-12-17)

Source: a subagent played the Young LR tutorial as a first-time human (screenshots only, mouse/keyboard,
human delays). 18 complaints. This spec triages them. Status: **pending — approach not yet agreed with user.**

Rules that apply: AGENTS.md "Math Workspace tutorials" (read `implement_plan/math_workspace_tutorial_principles.md`),
"UI minimalism", "Editable input requirements" if inputs are touched; tutorials are English-only; reuse
existing styles (structure, not style); never read/write `web/database/archive`.

## A. Clear fixes (proposed approach)

| # | Complaint | Proposed fix |
|---|-----------|--------------|
| 1 | `math_workspace.html?tutorial=young-lr` shows "This tutorial or mode is unavailable." | Find root cause in `start()`; make the URL start the tutorial the same way the Tutorials page does. Root cause: `run()` passes `mode = null` when the link has no `mode`; `start()` rejects anything but `result`/`guide`. Fix: default a missing mode to `guide` (an unknown non-empty mode still shows the note). |
| 2 | Step 5: plain-clicking μ silently resets the step; bar jumps | When the user plain-clicks μ (selecting it alone), keep the step on "select μ too" and show a one-line triggered hint, e.g. "Hold Ctrl/Cmd or Shift while clicking μ." Keep the bar position stable between the two sub-states. Touch multiselect path unchanged. |
| 4 | Step 7 / tip: LR result is dimmed by the mask | The result (LR output) of the current step is never dimmed: include it in the unmasked area after Compute and in the tip. |
| 5 | Step 5 copy "select λ as the first factor" — no product exists yet | Copy: "Click λ to select it." (touch variant with Tap). |
| 6 | Step 6 copy assumes the user knows about panels | Copy: "Click Add panel to add the LR decomposition." (keep ≤1 alternative). |
| 13 | Step 1/3 type picker: guide bar covers type tiles | Bar placement must avoid the open type picker (principle: bar never covers the target/work area). |
| 17 | Layout jumps on load ("Formula formatting is loading." disappears, buttons move) | Loading notice must not take layout space (overlay/reserved space using existing styles). |

## B. Needs a user decision (screenshots)

| # | Complaint | Options |
|---|-----------|---------|
| 3 | Selected asset tile is grey, looks disabled; the tutorial's green highlight is on the unselected one | a) keep; b) reuse an existing "selected" style from elsewhere in the product |
| 7 | A brand-new LR panel says "stale / Inputs changed — press Compute." | a) new never-computed panel shows only "Press Compute."; b) keep |
| 8 | Add panel picker stays open after ticking, covering the new panel | a) close after ticking in general; b) close only during the tutorial step; c) keep |
| 10 | After selecting λ, the side Modify panel still shows μ | a) keep (panel = last opened, not selection); b) follow selection |
| 12 | Split view: one shared tab bar, unclear which tab is in which pane | a) keep; b) mark the tab shown in each pane (reusing existing style) |
| 14 | Rows placeholder "4, 2, 1" reads as a filled value | a) "e.g. 4, 2, 1"; b) keep |
| 15 | Hook-length numbers in cells are unlabeled | a) tooltip/title "hook length"; b) hide by default; c) keep |

### User decisions (2026-12-17)

- 3 → Tutorial only: at step 5 the whole Assets panel is unmasked (spotlit), so the selected tile is not dimmed. No product style change.
- 7 → A panel that has never been computed shows only "Press Compute." (no stale badge, no "Inputs changed"). Apply to every panel that shares this stale mechanism, not just LR. Stale appears only after a computed result's inputs change.
- 8 → Product: the Add panel picker closes after a property is ticked.
- 10 → Keep.
- 12 → Keep the tab bar. In the Young diagram view toolbar, show the name before the shape: `μ = (2)`, `λ = ()` / `λ = (3,1)` — reuse the existing toolbar text style, no new row. Name rendered the same way the asset tiles render it (KaTeX/label as elsewhere).
- 14 → Placeholder becomes `e.g. 4, 2, 1` (Young Rows input).
- Section A items (1, 2, 4, 5, 6, 13, 17) are agreed as proposed. Section C: no change.

## Implementation round 1 (for gpt-coder)

Implement every agreed item above (A: 1, 2, 4, 5, 6, 13, 17; B: 3, 7, 8, 12, 14) in one round.

Files likely touched (verify by reading): `js/math_workspace_tutorials.js`, `js/math_workspace_tutorial_catalog.js`,
`js/math_workspace.js`, `js/math_workspace_objects.js` (or wherever the Add panel picker, panel stale state and
Young view toolbar live), `math_workspace.html` (cache queries; loading notice if it lives there), CSS only if
needed for item 17 and only reusing existing rules/values.

Constraints:
- Follow `implement_plan/math_workspace_tutorial_principles.md`; tutorial copy one line, English only.
- Item 2: the hint appears only after the user plain-clicks μ; the step stays at "select μ too" with λ's
  selection logic unchanged; Ctrl/Cmd/Shift-click and the touch multiselect path keep working; bar does not move.
- Item 4: during step 7 after Compute and during the tip, the LR result is not dimmed by the mask.
- Item 7: find the shared stale/compute-state mechanism and apply "never computed → only 'Press Compute.'" to
  every panel using it; computed-then-inputs-changed keeps the existing stale badge and text.
- Item 8: the picker closes after a tick in the product (both inside and outside the tutorial). Update the
  tutorial step 6 / step 7 flow if it had a "Close Add panel" cue that is now unreachable.
- Item 1: missing `mode` defaults to `guide`; unknown non-empty mode still shows the note.
- Do not change product styles; reuse existing ones. Do not touch `web/database/archive`, `ramified_minigames*`,
  or `../main/recommend.html`.
- Bump cache queries in `math_workspace.html` for every changed script/CSS (new value `?v=20261217-playtest-1`).
- Add/adjust tests: tutorial_input_test for items 1, 2, 5, 6; young_lr UI test for item 2 (plain-click μ then
  Ctrl-click) and item 4; product tests for items 7, 8, 12, 14 in the existing relevant UI test files.
- Your sandbox cannot run browser tests (Edge crashes). Run the node non-browser tests (`node js/math_workspace_tutorial_input_test.js`, `node js/math_workspace_assets_test.js`) and syntax-check changed browser tests with `node --check`. The main session runs browser tests locally.
- Write your report to a NEW file `implement_plan/tasks/2026-12-17-playtest-feedback.round1.codex.report.md`
  (files changed, what each item did, tests run and results, anything not done).
- 15 → Keep.

## 返工 (round 2)

- R1 (user screenshot, item 13): round 1 made the guide bar `position: static` inside `#workspace-create-dialog`
  (css/math_workspace_tutorials.css), so the bar takes layout space and pushes the type grid down ~150px. The
  tutorial must never change the page's layout. Revert that: the bar stays an overlay (fixed/absolute, no layout
  space) in the create dialog as everywhere else. Satisfy item 13 by placement only: put the bar where it covers
  no type tile and not the scroll area of the grid — e.g. over the dialog header/Filters row, the footer, or
  outside the dialog — choosing the first that fits; at small viewports pick the spot that covers the least of the
  grid and never the Young tile. Add a test that the grid's bounding rect is identical with and without the
  guide (same dialog, same viewport), at 1400×900 and at a small viewport (~1140×900 like the user's).
- R2 (after-screenshot, item 12): the toolbar label renders as "μ= (2)" / "λ= ()" — uneven spacing, and the name
  looks heavier than the toolbar text. Render it as "μ = (2)" with symmetric spaces and the same size/weight as
  the surrounding toolbar text (existing style).
- R3 (after-screenshot, tip): the tip asks to drag λ onto the left pane, but the left pane (the drop target,
  `dropPane`) is dimmed. The tip's drop pane must be unmasked, same as other targets.
- R4 (after-screenshot, steps 2–7 and tip): the guide bar's bottom edge sits on the canvas tab bar and half-covers
  the tab labels. The bar must not overlap the tab bar at all (it is the tip's target area and partial overlap
  looks broken); place it fully clear, consistent with R1's "overlay, no layout change" rule.
- R5 (user screenshot, step 1 "Scroll the list to find Young."): the whole type grid is highlighted as the scroll
  area; the user clicked a tile inside it (Point) and the blocked-click hint said "Try the highlighted spot." —
  wrong, they did click the highlighted spot. Rule: the generic hint is only for clicks outside every highlighted
  area. A blocked click inside a highlighted area that is not the target gets a hint that says what to do there,
  derived from the cue (e.g. for a scroll cue: "Scroll to find Young first."; for a multi-target cue, name the
  target). Keep it one line, shown only when triggered. Check every step's cue for the same mismatch, and add
  tutorial_input_test cases for an inside-area wrong click vs an outside click.
- R6 (local browser run of round 1): the stale/uncomputed change (item 7) is inconsistent.
  - `js/math_workspace_tutorial_young_lr_ui_test.js:1041` fails 6/6: expected `['uncomputed', false]`, actual
    `['stale', false]`.
  - `js/math_workspace_tutorial_monkey_ui_test.js:389` (matrix) fails for default seed, 777, 31337: `'stale' !== 'current'`.
  Find which path still produces `stale` for a never-computed panel (or makes a computed result stale without an
  input change — e.g. a re-render, restore, Back/undo or reload marking it stale). Decide product vs test per
  AGENTS.md tutorial rule 3 and explain it in the report. Item 7's rule: never computed → uncomputed ("Press
  Compute."); computed and inputs unchanged → current; computed then inputs changed → stale.
- Pre-existing failures, identical on clean HEAD (not caused by this batch; do not chase): linear_category_ui,
  principal_assets_ui, root_system_ui.
- Passed locally after round 1: assets_test, tutorial_input, objects_ui, panel_picker_ui, touch_ui, numbers_ui,
  autosave_ui, io_ui, creation_groups_ui, sheaf_options_ui, tensor_editor_ui, variety_subtype_ui,
  drag_regression, calculator_input_drafts_ui.

### Round 2 local acceptance (main session)

- All 23 local runs pass: assets_test, tutorial_input, young_lr ×6, monkey (default, 777, 31337), objects_ui,
  panel_picker_ui, touch_ui, numbers_ui, autosave_ui, io_ui, creation_groups_ui, sheaf_options_ui,
  tensor_editor_ui, variety_subtype_ui, drag_regression, calculator_input_drafts_ui.
- R6 test changes reviewed and accepted (mode switch after a result → stale; rejected oversized Compute → stale).
- Screenshots (`scratchpad/ptshots_after2/`): R1 grid rect identical with/without guide at 1400×900, 1140×900,
  1140×640, 1140×480; R3, R4, R5 visible.
- Still open: R2 visually — italic MathJax μ/λ eats the space before "=", looks heavier, label smaller than
  "rows / cols". Minor, not targets: hint wraps to 2 lines in the 180px strip at small viewports; bar covers the
  dialog's Dependencies select at 1400 wide; at step 5 the bar covers part of the empty μ canvas.

## 返工 (round 3) — user chose: only the toolbar label

- R7 (= R2 still open): in the Young (and double-Young, if it shares the code) view toolbar the label renders as
  "μ= (2)": the italic MathJax glyph eats the space before "=", the name looks heavier, and the whole label is
  smaller than the neighbouring "rows / cols" text. Make it read visually as "μ = (2)" with even spacing on both
  sides of "=", and the same font size as "rows / cols". Edit the editor *sources* and rebuild the bundles
  (`js/math_workspace/build/...`), do not hand-edit bundles. Reuse existing toolbar styles; no new visual style.
  The other three minor items stay as they are.
- Round 3 local acceptance: objects_ui, young_lr ×6, monkey, touch_ui, drag_regression all pass. Crops
  (`scratchpad/r3/`) read "μ = (2)" / "λ = ()"; name, separator, shape and "rows" all 13px/400, upright.
  Batch accepted.
- Bump cache queries to `?v=20261217-playtest-3` for changed files. Report → NEW file
  `implement_plan/tasks/2026-12-17-playtest-feedback.round3.codex.report.md`.

Round 2 report → NEW file `implement_plan/tasks/2026-12-17-playtest-feedback.round2.codex.report.md`. Bump cache
queries to `?v=20261217-playtest-2` for changed files.

## C. Proposed: no change

| # | Complaint | Reason |
|---|-----------|--------|
| 9 | "+" next to tabs looks like "new tab"; menu mixed | Product toolbar; the copy already names it. Revisit only if user wants. |
| 11 | Back in tip undoes the computed result | Agreed Back semantics (real undo, option A). |
| 16 | λ and μ share a generic icon before being drawn | An empty diagram has no shape to show. |
| 18 | Double-click Open switches to split view silently | Product placement rule (Open goes beside Assets). |

## Acceptance tests (after implementation)

- `node js/math_workspace_tutorial_input_test.js`
- `node js/math_workspace_tutorial_young_lr_ui_test.js` ×6 locally
- `node js/math_workspace_tutorial_monkey_ui_test.js` (+ `--seed 777`, `--seed 31337`)
- Relevant product UI tests for anything in B that changes product behaviour (objects_ui, panel_picker_ui, touch_ui, drag_regression).
- Before/after screenshots.
- Bump cache queries of changed scripts in `math_workspace.html`.

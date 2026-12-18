# Tutorial: Hodge numbers of complete intersections (2026-12-18)

## Goal
Add a second Math Workspace tutorial, `hodge-ci`, next to `young-lr`. The user builds a complete
intersection in ℙⁿ, adds the Hodge Numbers panel, arranges the layout so the degree sliders and the Hodge
diamond are visible together, then drags the sliders and watches the diamond change. The flow ends on the
bicubic threefold X₃,₃ ⊂ ℙ⁵ (h¹¹ = 1, h²¹ = 73).

Read first, and follow exactly: `implement_plan/math_workspace_tutorial_principles.md`, the "Math Workspace
tutorials" and "UI minimalism" sections of `AGENTS.md`. The young-lr tutorial in
`js/math_workspace_tutorial_catalog.js` is the reference implementation. Reuse its patterns (createCue,
menuCue, assetsCue, panelCue, addLRCue-style picker cue, splitTip-style drag cue, detours, coarse-pointer
copy). Factor shared helpers out of the young-lr code only where the second tutorial needs them; do not
change young-lr behaviour.

Copy: English only for now (tutorials are English-first). One short line per instruction.

## Agreed decisions (user, 2026-12-17/18)
- Example: two equations, degrees (3,3), dimension 3. In Guide me, Dimension is not in any work
  area. In Show me how the user may also change Dimension and Equations (user, 2026-12-18).
- Layout: the tutorial **teaches** ↗ ("Move to main area"); no product change to panel ordering.
- Final layout (user's reference screenshot, revised 2026-12-18): main area in split view, **left pane =
  Assets, right pane = X₃,₃ · Input**, side column = Hodge Numbers on top. No Overview / Open step: the
  user does not need the Overview in this tutorial. See
  `implement_plan/ui_review_screens/hodge-tutorial/13-M-swap-final.png`.
- **Product change (user: "改产品吧，用户交互还是人性化些比较好"): ↗ "Move to main area" behaves like Open.**
  Today, from single view, ↗ puts the panel into the only pane and hides Assets (the selection is lost), and
  reaching Assets | Input needs ↗ → Split view → click the Assets tab. New rule: ↗ places the moved panel
  exactly where Open would place a new canvas: from single view it switches to split view, keeps the current
  canvas in its pane and shows the moved panel in the other pane, focused. In split view it follows Open's
  existing rule too. Find Open's placement code and reuse it (one code path), do not write a second rule.
  Applies to object panels (`objectWorkspace.move(panel,'main')`, `js/math_workspace.js` ~line 2937) and
  docked workspace-owned cards (`placeDockedPanel(record,'main')`, ~lines 228 and 3430). The reverse
  (↗ back to side) is unchanged. One ↗ from the tutorial state must give Assets left, Input right.
- Hodge Numbers panel content (polyvector parallelogram, notes) stays as it is. The tutorial spotlights the
  diamond as the result.
- Product fix: canvas **tab labels** render object names as typeset math, like the side-card head
  ("X₃,₃ · Input", not "X 3,3 · Input"). Tab label only; the Name field stays raw LaTeX, the add-panel
  picker "Selected:" line is out of scope.

## Product rules recorded (parity pass, 2026-12-18, headless Edge 1440×1000, real CDP mouse input)
- New object → Variety creates `X` (Abstract variety) and opens its Input card in the side column.
- Input card Type select → `complete-intersection`: name becomes ℙ³, fields Dimension 3, Ambient dimension 3,
  Equations slider (0–8) = 0, Degrees text, no degree sliders.
- Equations slider → 2: Degrees becomes "2, 2", sliders "Degree 1"/"Degree 2" (1–12) appear, ambient 5,
  auto-name X_{2,2}. Hodge diamond updates live on every slider input (no Compute button).
- Add panel (with the variety selected) lists "Hodge Numbers" first under Properties; ticking it puts the
  Hodge card **above** the Input card in the side column. At 1440×1000 the Input sliders are then below the
  fold (`3-after-hodge-panel.png`).
- Open (double-click the tile) from single view: split view, Assets left (primary), new canvas right
  (secondary), right pane focused. This is the placement ↗ must copy.
- Today's ↗ from single view (Assets only): Input replaces Assets in the single pane; Assets tab hidden,
  selection lost; "Split view" is disabled while only one canvas exists. ↗ → Split view gives Input left,
  Assets right; then a click on the Assets tab swaps to Assets | Input (`13-M-swap-final.png`).
- Today's ↗ in split view puts the panel into the **focused** pane, replacing what is there.
- A plain click on a tab shows it in the focused pane, or swaps if it is shown in the other pane
  (see principles "Same gesture, same effect").
- Tab label today is `entry.definition.label` as plain text (`renderCanvasTabs`, `js/math_workspace.js` ~line 322).

The implementer must re-verify each rule above outside the tutorial before relying on it, and add any new
rule found (for example touch drag of a tab, keyboard on range inputs, native `<select>` by touch).

## Guide me steps (numbered; 6)
Names in copy must match what exists at that moment (the tile is ℙ³ until step 5).

1. **Create a Variety.** "Click New object, then choose Variety." (narrow cue in the dialog: "Now choose
   Variety."; scroll/filters/search branches like young-lr). Done: a new variety asset exists. Create paths
   stop after done (young-lr rule), detour on empty-Assets right-click as in young-lr.
2. **Type → Complete intersection.** Cue the Type select in the Input card. "Set Type to Complete
   intersection." Done: the tutorial variety's type is `complete-intersection`. Work area: the Type select only.
3. **Add the Hodge Numbers panel.** "Click Add panel, then tick Hodge Numbers." Picker cue like `addLRCue`
   (scroll branch if not in view). Done: a Hodge Numbers panel bound to the variety exists. Done text:
   "That's the Hodge diamond of ℙ³. Press Next." Diamond unmasked.
4. **Bring the sliders next to the diamond.** "Click ↗ on the Input card to move it beside Assets."
   (pointer-aware; Tap on touch). If the Input card head is out of view, ring the side column and say how to
   scroll (never auto-scroll). Done: Input is shown in the main area (with the product change: right pane,
   Assets left). If the user later rearranges panes, do not reset; the slider steps only need the sliders
   and the diamond visible — if the Input tab is not shown, cue "Select the Input tab to continue." (panelCue
   pattern).
5. **Two equations.** "Drag Equations to 2." Work area: Equations slider (Degrees text field NOT in it).
   Done: equations = 2. Done text: "Two quadrics: h²¹ = 2. Press Next." Diamond unmasked/spotlit as result.
   Overshoot (≠ 2) → waiting hint "Set Equations to 2.".
6. **Both degrees to 3.** "Drag Degree 1 and Degree 2 to 3." Narrow cue after the first: "Now Degree 2."
   Done: degrees are [3,3]. Done text: "Two cubics: h²¹ = 73 ✨ Keep dragging, or press Done."
   Work area stays live after done (loop rule).

Each step: `done`, `target`, `waitingHint`, `perform` (for Skip), and `workArea`/`doneSpotlight`/`avoid` as
needed. The bar never covers the Input sliders, the Assets tile or the Hodge diamond.
Back is real undo (action steps restore entry snapshot; slider steps `backTo: 'done'`).

## Show me the result
Blank workspace → create X₃,₃ (dimension 3, degrees 3,3), Hodge Numbers panel in side column (top),
Assets in left pane, Input in right pane. Note: "Two cubics meet in X₃,₃, with h²¹ = 73. ✨" + "Show me
how". `readResult` returns the diamond element.

## Show me how (walkthrough from the result)
Exactly one step: "Your turn — change the degrees, equations or dimension and watch the diamond."
Work area: the Dimension field, the Equations slider and every Degree slider. Degree sliders are rebuilt when
Equations changes, so resolve them live. Name, Type, Ambient dimension and the Degrees text field are not in it.
Done: the user really changed dimension, equations or a degree (returning to the start still counts; focusing
a field or leaving an unfinished draft does not). Done text: "See the diamond change? Keep exploring, or press
Done." Everything stays live after done.
- Dimension is a text field: follow `implement_plan/input_editing_principles.md`. An empty or invalid draft
  keeps the last valid diamond and never blocks the bar or Done once the step is done.
- Check outside the tutorial what Dimension accepts (0, 1, 2, large values), that Ambient dimension follows,
  and how large dimensions behave (time, diamond width and height). Equations = 0 (projective space) must work
  too. Record the rules. If some input freezes the page or shows a wrong or empty result, report it; do not
  invent a cap silently.
- The diamond grows with the dimension: it must stay unmasked, and the bar must not cover it.
- Tests: change each of the three controls by mouse, by touch and (Dimension) by real keystrokes, including
  clearing the field and retyping.

## Catalog card
Title: "Hodge numbers of complete intersections". Blurb: "Build two cubic equations in ℙ⁵ and watch the
Hodge diamond change as you drag the degrees." `resources`: whatever the loader needs for the variety
editor and the Hodge panel.

## Changes after the first implementation (2026-12-18)
- User: the Degrees text field is editable in Show me how, and Ambient dimension must not take its own row.
  It is now a suffix of the Dimension row ("3 in ℙ⁵"). The controls are spotlit as one frame, not one ring per row.
  Guide me step 6 also accepts typing the Degrees list.
- Product fixes found while testing: a touch drag after typing in Degrees was dropped (the draft guard kept the
  text); the plain name of \mathbb{P}^{3} read "mathbbP³".
- Product rules: Dimension accepts 0–15. Above 12 the Hodge panel shows a single-entry query instead of the
  diamond. From about dimension 8 the diamond is wider than the side column and is clipped (existing behaviour).

## Files (expected)
- `js/math_workspace_tutorial_catalog.js`: new tutorial entry (+ shared helpers).
- `js/math_workspace_tutorials.js`: only if the engine needs generic support (range inputs, native select,
  tab-drag cue reused). Keep young-lr behaviour unchanged.
- `js/math_workspace.js`: ↗ placement = Open placement (product change above); tab label as typeset math (renderCanvasTabs); keep the tab's accessible name and
  `textContent`-based lookups working (plain-text aria-label; existing tests match tabs by text). Any new
  tutorial API helpers (e.g. move a panel to a given pane for the result mode).
- `js/math_workspace_tutorial_hodge_ci_ui_test.js` (new), modeled on the young-lr UI test: real CDP input,
  mouse and touch, state matrix per step (entry / done / done-then-edited / Back), stillness across done,
  bar placement vs targets, Favorites/Recent hidden and unchanged, result and walkthrough modes, deep link
  `math_workspace.html?tutorial=hodge-ci`.
- `js/math_workspace_tutorial_monkey_ui_test.js`: support the new tutorial (e.g. `--tutorial hodge-ci`).
- Bump cache queries of changed scripts/CSS in `math_workspace.html` and `math_workspace_tutorials.html`.

## Acceptance
```
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_tutorial_hodge_ci_ui_test.js            # 6 times in a row
node js/math_workspace_tutorial_young_lr_ui_test.js            # 6 times in a row (no regression)
node js/math_workspace_tutorial_monkey_ui_test.js              # young-lr, default seeds + 2 extra
node js/math_workspace_tutorial_monkey_ui_test.js --tutorial hodge-ci   # default seeds + 2 extra --seed
node js/math_workspace_ci_naming_ui_test.js
node js/math_workspace_drag_regression_test.js
node js/math_workspace_asset_views_ui_test.js
```
Plus every existing test that exercises ↗ / "Move to main area" / `move-area` (grep the tests) — update
expectations only where they encoded the old single-view replace behaviour, and say which in the report.
Add a UI test for the new ↗ rule: single view (Assets) → ↗ on an Input card → split, Assets left, Input
right, right focused, selection kept; split view → ↗ follows Open's rule.
Browser tests need local Edge; if the implementer's sandbox cannot launch Edge, say so in the report and
the main session runs them. Then the main session does the pre-flight (first-time-user playtest, viewport
sweep 1400×900 / 1140×900 / 1140×480, zoom crops) and before/after screenshots.

## Report
Write `implement_plan/tasks/2026-12-18-hodge-ci-tutorial.md.report.md`: files changed, product rules
re-verified or newly found, tests run with results, anything not done.

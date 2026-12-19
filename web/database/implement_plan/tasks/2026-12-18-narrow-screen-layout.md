# Narrow screens: panel minimum widths and a docked tutorial bar

Approved by the user on 2026-12-18. Source: three phone screenshots (about 390 CSS px wide):
1. Split view gives an Input form 179 px: labels take 96 px, controls keep 43 px.
2. In split view the Young diagram is centred in a tall pane, with a large blank above it. Its toolbar needs
   166 px but has 147 px, so "cols" is cut off.
3. The tutorial bar shrinks until only its header and buttons fit, and the sticky buttons cover the instruction.

Read first: `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md`,
`implement_plan/input_editing_principles.md`. Never read or write `archive/`.

## A. Minimum width per panel (`js/math_workspace.js`, panel definitions)

- Each main-area panel has a minimum pane width. Initial values: Assets 160, `young-view` 160, every input form
  (role `input`) 280, anything else 240. Keep them in one place, next to the panel definitions if practical.
  They are fixed: they do not depend on the content (for example the number of columns).
- `splitView` stays the user's preference and is what gets saved. Add one derived value, "split is shown":
  `splitView`, both panes are filled, and half of `#workspace-canvas-panes`' width is at least the minimum width
  of *both* panels. Do not write the derived value back to `splitView`, `paneCanvases` or saved data.
- When split is wanted but does not fit, show only the focused pane, at full width. The other pane is hidden,
  its panel keeps its tab, and its state is kept.
  - Clicking the tab of the hidden pane's panel focuses that pane. It does not swap the two panes.
  - Clicking any other tab follows the existing rule (it replaces the focused pane's panel). If the new pair
    fits, split appears.
  - Tabs get `data-shown-in`, `aria-selected` and the "other pane" title only for panes that are really visible.
- Re-evaluate on width changes (rotation, window resize), so split returns by itself when there is room. React
  to width only and avoid ResizeObserver loops. Do not lose focus in an input when nothing changes.
- `#workspace-split-view`: when the panes it would show (or already wants to show) do not fit, it reads
  `split view`, is disabled, `aria-pressed=false`, title `Not enough width to show these panels side by side`.
  Clear the title otherwise. Check whether strings on this page go through i18n; if they do, add English and
  Chinese together.
- Use "split is shown" wherever the code asks about what is visible (pane height, resizer, `split:` callback for
  compact layout, empty-pane handling). Keep `splitView` wherever it asks about the user's choice (save,
  restore, Open beside Assets, ↗). Review every use of `splitView` / `paneCanvases` and list the decisions in
  the report. Check tab dragging onto the single visible pane.
- Expected at 390 px: Young+Young and Young+Assets split; an Input form with anything takes the whole width. At
  1024 px and wider nothing may change. At 768 px, Assets + Input still splits.

## B. Young view (`js/math_workspace/build/editors/object_panels.mjs`, then rebuild)

- Align the diagram to the top of its area, directly under the toolbar, centred horizontally.
- In a narrow pane (use a container query, not the viewport), tighten the inputs and gaps so that the name,
  `rows [5] × cols [5]` are fully visible without a scrollbar down to a 160 px pane. Two-digit values must stay
  readable. Same visual style, no new look. Do not change the appearance in wide panes except the alignment.
- Do not change the input handlers.
- Never edit generated bundles by hand. Run `node js/math_workspace/build/build.mjs`, then
  `node js/math_workspace/build/build.mjs --check`.

## C. Tutorial bar (`js/math_workspace_tutorials.js`, `css/math_workspace_tutorials.css`)

- At viewport width <= 620 px the bar is docked: 8 px from the left, right and bottom edges, height set by its
  content, no arrow, no compact mode. It stays an overlay and never changes the page layout.
- It moves to the top edge (same insets) only if at the bottom it would cover the current target, the open menu,
  or a protected area, and the top covers less of them. Once placed it stays on that side until it covers one of
  those; it must not flip back and forth. Completing a step does not move it. Same rule inside the create dialog.
- All widths: the bar is never shorter than header + full instruction text + buttons, so text is never hidden
  behind the sticky buttons. If no free place fits, use the existing fallback that avoids the protected areas
  and the target. Fix this in `placeGuide` for both compact paths. First reproduce the bug in a test.

## D. Tutorial steps (`js/math_workspace_tutorial_catalog.js` + engine)

- Add an optional `when(state)` to steps. Evaluate it once at launch and leave out steps that return false, before
  numbering, so `1/N`, Next and Done stay right. Walkthrough steps may use it too.
- Expose a helper in the tutorial API: do two given panel types fit side by side at the current width?
- hodge-ci: the "↗ Move the Input card beside Assets" step is used only if Assets + `variety-input` fit. If they
  do not, leave the Input card in the side column, where it sits with the Hodge Numbers card. `showResult` does
  the same (no `moveInput`). All later steps must work with the Input card in the side column. Check the real
  order of the two cards and report if they are not adjacent.
- young-lr: keep the split tip, only with `when`: two `young-view` fit. Left/right copy stays, because split is
  still side by side.
- Never auto-scroll in guided steps, never act for the user. If a target is off-screen, the existing scroll
  instruction applies. Check that it is correct with the docked bar: a target hidden *under* the bar must be
  handled by moving the bar.
- Both tutorials must be finishable at 390×740 and 360×640 by touch alone.

## E. Docs and cache

- Add a short "Phones" section to `implement_plan/math_workspace_tutorial_principles.md` (docked bar, `when`,
  minimum widths).
- Bump the cache queries of every changed script and CSS in `math_workspace.html` and
  `math_workspace_tutorials.html`.

## Tests

New `js/math_workspace_narrow_layout_ui_test.js` (real CDP input, touch emulation):
- 390 and 360 px: the pairs above split or not as expected; tab click on the hidden pane does not swap;
  390 → 1024 → 390 restores split and keeps both panels; saved data keeps the split preference.
- Input form at 390 px: every visible control is at least 120 px wide.
- Young split at 390 and 360 px: toolbar `scrollWidth <= clientWidth`; the canvas starts within 16 px of the
  toolbar's bottom.
- Both tutorials by touch at 390×740 and 360×640, from start to Done. On every step: the bar is inside the
  viewport, the full instruction is visible (not overlapped by the buttons), and the bar does not cover the target.
- The bar does not move when a step completes.

Also extend `js/math_workspace_tutorial_input_test.js` for `when` and numbering.

Acceptance:
```
node js/math_workspace/build/build.mjs --check
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_narrow_layout_ui_test.js
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_tutorial_hodge_ci_ui_test.js
node js/math_workspace_tutorial_monkey_ui_test.js
node js/math_workspace_tutorial_monkey_ui_test.js --tutorial hodge-ci
node js/math_workspace_drag_regression_test.js
node js/math_workspace_asset_views_ui_test.js
node js/math_workspace_layout_ui_test.js
node js/math_workspace_input_panels_ui_test.js
node js/math_workspace_polish_ui_test.js
```
If the sandbox cannot launch Edge, say so and leave the browser tests to the main session. Do not weaken an
existing assertion unless it encodes behaviour this spec changes; list every such change.

## Constraints

- Do not commit. No new visual styles. Keep the diff focused.
- Write the report to `implement_plan/tasks/2026-12-18-narrow-screen-layout.md.report.md`: files changed,
  decisions per `splitView` use, tests run with results, anything not done.

# Workspace reference rows: collapse optional inputs; put LR's λ ⊗ μ on one row

The user asked for **layout and information-structure changes only, no style changes**. Reuse the existing select,
small/ghost button, and inline-label form styles exactly. Do not add new visual styles: no new colours, radii,
pills, chips, shadows, or font sizes. Do not change result rendering, the "Lie algebra rank fixed" checkbox, Compute,
or anything below the reference rows.

Background: reference rows are built by `referenceControl()` in `js/math_workspace_objects.js` (~line 681),
using `updateSelector()` (~line 656). Commit `2294fea` already lays each row out as label-left
(`css/math_workspace.css`, rule "Reference rows: label on the left").

## Part 1: optional inputs collapsed by default (information structure; all computation panels)
- In **computation (Properties) panels**, an *optional* reference slot that is unbound is not shown as a row.
  Instead, show one small existing-style ghost button per such slot, e.g. `+ Target ν`, after the other rows.
  Put several such buttons on one line.
  - Do **not** apply this to a panel's primary `asset` slot or to view/input/display panels (`assetView`,
    `objectView`, `geometryView`, `input`, `display`, `scene` definitions). Those keep their current rows.
- Clicking `+ Target ν` shows the normal row with its select focused. Choosing an asset binds it as today.
- If the slot is bound (for example after restore/import), show the row. If the user sets it back to the empty
  option, collapse it back to the button once the select loses focus or the change commits. Do not collapse while
  the select is focused.
- Rows that existing code already hides (plethysm λ outside advanced mode, branching μ, LR Lie type in stable mode)
  keep that behaviour, and they get no `+` button while hidden.
- Keyboard: the `+ …` button is a real `<button>` with an accessible name like "Add Target ν".

## Part 2: LR operands on one row (layout and interaction; LR only)
- In the **LR panel only**, λ and μ share one line: `[λ select] ⊗ [μ select]`. The `⊗` is plain text. Shorten the
  visible labels to `λ` and `μ`, but keep the accessible names "Young diagram λ" / "Young diagram μ".
- The per-row `+` and `edit` buttons for λ and μ don't fit, so move their functions into each select's options, after
  the asset list, separated by a disabled separator option:
  - `New Young diagram…`: same action as today's `+` (creates and binds a new Young asset, opens its Modify panel).
  - `Edit λ…` / `Edit μ…`: same action as today's `edit`. Present only when that slot is bound.
  - After an action option runs, the select shows the bound asset again. The action option never stays selected,
    and it never becomes a stored reference value.
- Other rows of the LR panel (Target ν, Lie type when shown) keep the current row form with `+` / `edit`.
- Drag-and-drop of an asset onto a select keeps working.
- Must fit the side panel at its default width (about 360px) without horizontal overflow. Also check that it doesn't
  overflow when the panel is moved to the main canvas.

## Tutorial
Update the Young LR tutorial only where its targets or texts reference the changed rows. Its steps don't use
`Target ν` or the `+`/`edit` buttons, so likely little or nothing changes. Keep the final result identical.

## Files (expected)
`js/math_workspace_objects.js`, `css/math_workspace.css` (layout rules only, reusing existing variables), the
`?v=` cache queries in `math_workspace.html`, and tests. Never read or write `archive/`. Do not touch
`../main/recommend.html` or `js/math_workspace_drag_regression_test.js`. Do not commit.

## Acceptance
Add focused UI assertions (new test file `js/math_workspace_reference_rows_ui_test.js`, modelled on
`js/math_workspace_panel_picker_ui_test.js`):
1. LR with λ, μ bound and ν unbound: no Target ν row, a `+ Target ν` button; λ and μ selects are on the same line
   (same `top` within 2px), with `⊗` between them; the panel has no horizontal overflow at the default side width.
2. Click `+ Target ν` → the row appears and its select is focused; bind ν → stays; set it back to None and blur →
   collapses to the button.
3. In the λ select, choosing `New Young diagram…` creates a Young asset bound to λ and the select shows it;
   choosing `Edit λ…` opens λ's Modify panel and the λ binding is unchanged.
4. Another computation panel with an optional slot (choose one, e.g. Branching Rules or Kostka if applicable)
   shows the collapsed button. A view panel (`geometry-view`) still shows its optional `asset` row.
5. Backup export/import with ν bound restores the expanded ν row.

Commands (browser tests may not start in your sandbox; still run the non-browser ones and say so):
```
node js/math_workspace_reference_rows_ui_test.js
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_panel_picker_ui_test.js
node js/math_workspace_input_panels_ui_test.js
node js/math_workspace_objects_test.js
node js/math_workspace_panel_catalog_test.js
```
Note: `math_workspace_reference_layout_ui_test.js` and `math_workspace_polish_ui_test.js` already failed before
this work (sphere-input button alignment, and one polish assertion). Don't try to fix them, but don't make them fail
in new places.

## Report
Write `implement_plan/tasks/2026-12-15-reference-rows-collapse-and-pair.md.report.md`. Include files changed, which
panels Part 1 affects (list them), every existing-test edit with its reason, and test results.

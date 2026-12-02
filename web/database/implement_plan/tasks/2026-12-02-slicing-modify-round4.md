# Slicing Modify panels, round 4 (user-marked screenshots)

Panels `[data-form-grammar='slicing']`, 360px side panel. Keep all uncommitted work from the earlier 2026-12-02 tasks.

1. **Cone ray matrix header.** `x` of column 1 touches `u_2`; the label+x group is wider than its column. Make each header
   group (label input + x) exactly as wide as the number boxes in its column (±1px), with the same gap between columns as
   the number rows. Also check 1, 3 and 4 rays: no overlap; if too wide, the whole matrix scrolls together. Do not change what
   `x` does.
2. **Tuple brackets.** `(` and `)` are as small as text. Make them tall delimiters around the boxes: height slightly more than
   the input (about 34-38px for a 29px box), vertically centred on it (±1px), with about 3px clear space from the boxes, never
   overlapping them. Multi-row tuples (5D-8D): tall `(` spans all rows at the left and tall `)` spans all rows at the right
   (like the mathematical notation); commas stay after each box, on its baseline. Draw them robustly (stretchy MathJax, SVG
   or CSS), aria-hidden, not focusable, colour as `position =`. 4D still fits on one row at 360px with boxes >=40px.
   Point, Vector, Sphere, Frame direct input.
3. **Subscripts in names.** `V_{2}` shows as `V 2`, `p_{2}` as `p 2`. Show V₂, p₂, Σ₂ wherever plain names are shown (panel
   titles, selects, hints, menus). In `plainAssetName`, next to the Fraktur conversion: digits (multi-digit too), + - = ( ) and
   letters having a Unicode subscript; braces and bare forms; digits in superscripts likewise (x^{2} -> x²). If any character
   in a group has no Unicode form, keep today's output for that whole group. Display only: stored names, TeX Name field, name
   uniqueness, IDs, lookups, sorting, drag text, saved files and exports stay byte-identical (reuse/extend the existing
   `{ fraktur:false }` route; a clearer option name is fine). Check every consumer and list where visible text changes. Add
   assertions; update only tests that assert the old display text and list them.
4. **Frame direction buttons.** e₁…e_n on the first row, v₁…v_n on the second, column-aligned with equal widths. If n columns do
   not fit (5D-8D), shrink to >=28px, else wrap each family separately, so e and v never share a row. Tab/DOM order unchanged.
5. **Frame direct-input matrix.** All columns visible without horizontal scrolling at 360px for 2D-4D, boxes >=40px, equal, inside
   the control column, header/row labels aligned with them. 5D-8D: let the matrix use the full panel content width; scroll only if
   boxes would be <32px. Note: the 4D matrix has a fourth column v₄ that is off-screen today; it must be visible and editable.

## Constraints
Never read/write/open archive/. Standalone calculator page unchanged (scope to `.workspace-slicing-modify` or variables with
fallbacks; DIVERGENCE.md entry). Rebuild with the live builder, never hand-edit generated files; bump `?v=`. Follow AGENTS.md
(editable inputs: focus, draft, IME). Nothing beyond these items. No commit, no temp files.

## Acceptance
node js/: math_workspace_slicing_test, math_workspace_slicing_ui_test, math_workspace_input_panels_ui_test, math_workspace_modify_split_ui_test,
math_workspace_assets_test, math_workspace_card_identity_test, math_workspace_asset_icons_test, math_workspace_io_test, math_workspace_io_ui_test,
calculator_input_drafts_test, calculator_input_drafts_ui_test, builder `--check`. (math_workspace_assets_test already reads archive
files: that pre-existing read is allowed, do not edit it for that.) Add 360px geometry assertions for items 1, 2, 4, 5 and name
assertions for 3. `git status --short archive/` empty. Report `<this file>.report.md`: changed files with reasons, raw output.

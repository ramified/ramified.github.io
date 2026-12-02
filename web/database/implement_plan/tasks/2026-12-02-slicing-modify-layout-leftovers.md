# Slicing Modify panels: leftover layout issues

Panels: `[data-form-grammar='slicing']`, 360px side panel. Builds on 2026-12-02-slicing-modify-polish.md, whose changes may
still be uncommitted in the working tree: keep them, do not revert or restructure them.

## Changes (layout only)
1. **Slider + number on one line** (Sphere `size`, Polytope `size`, any other `.slice-param-pack` with a range and a number):
   label, slider, number box share one line at 360px; the slider shrinks, the number box ends at the control column's
   right edge. The `size`/`label` captions use the UI font, not monospace. Caption text itself stays unchanged.
2. **Row labels align with the first control line** whenever the control cell spans several lines (Polytope and Sphere
   `params`, Frame `Touch drag`, `direction`, `speed`, ...). Single-line rows stay vertically centred. One general rule;
   the label text should be centred on the first control (±3px), including Point/Vector/Sphere `params`.
   Frame `trans`/`rot` sliders: same left and right edges, value next to the slider.
3. **Reference selects are not cut off** (Voronoi Cell center shows `p 2 · Coordinate po`). Inside slicing panels, where the
   row label already states the kind, use a short option text (asset name, plus the useful detail such as `A4` or
   dimension, e.g. `p 2 · ℝ⁴`) if that is local to these panels; keep options distinguishable, and keep the full text
   in `title`. Do not change the option text of other panels. If the text still overflows, show an ellipsis before the arrow.
4. **Cone/Fan result rows** (`validation`, `canonical rays`, `exact checks`, `fan`, `support`, `sources`): labels match the other
   labels (size, weight, colour) and values start at the shared control column's left edge (±2px).

## Constraints
- Never read from, write to or open `archive/`. The existing calculator_input_drafts_ui_test.js opens an archived page:
  run only its non-archive part, do not edit that file; the lead runs the full test.
- The standalone calculator page must look unchanged: scope to `.workspace-slicing-modify` or workspace variables with
  fallbacks; log source-copy edits in js/math_workspace/DIVERGENCE.md. No behaviour changes; no edits beyond these items.
- Rebuild with `node js/build_math_workspace_native_editors.mjs`; never hand-edit generated files; bump `?v=` queries.
- Follow AGENTS.md and implement_plan/input_editing_principles.md. No commit, no leftover temp files.

## Acceptance
math_workspace_slicing_test, math_workspace_slicing_ui_test, math_workspace_input_panels_ui_test, math_workspace_modify_split_ui_test,
calculator_input_drafts_test (`node js/<name>.js`), builder `--check`. Add 360px UI assertions for items 1-4 to
math_workspace_slicing_ui_test.js. `git status --short archive/` empty.
Report `<this file>.report.md`: every changed file and why, raw pass/fail output.
Known failures at baseline, ignore: math_workspace_layout_ui_test, math_workspace_lie_display_ui_test.

## Item 5 (user request, added later): keep commas and brackets in coordinate tuples
Replaces "drop punctuation" from the polish task, for Point/Vector/Sphere and Frame direct input position.
- `position =` stays on its own line; below it `( a , b , c , d )`, all on one line for 4D at 360px. Shrink the boxes to fit
  (about 45px; equal widths ±1px) instead of hiding punctuation. Nothing overflows the control column.
- 5D-8D: 4 per row; `(` before the first box, `)` right after the last, a comma after every box but the last, including at the
  end of row one. Boxes in both rows share column positions: reserve a fixed left bracket gutter and comma gutters.
  Narrower than usable (<40px boxes): 2 per row, same rules. Never `)`, `(` or `,` alone on a line.
- The math font and colour of brackets match `position =`; brackets/commas are not focusable and are hidden from the
  accessibility tree. Keep aria-labels, datasets, draft, focus and commit behaviour.
- A long value must remain editable in a narrow box (native horizontal scrolling inside the input is fine).
- Standalone page unchanged. Update the existing 4D/6D UI assertions and add ones for punctuation placement (2D, 4D, 6D, 8D).

## Item 6 (user request): Frame buttons sometimes show "e1" instead of e₁
Likely cause (verify): `queueMathTypeset()` in the slice explorer writes `data-math-plain` when MathJax is not ready. When it becomes
ready, `mathReady` in `js/math_workspace/build/editors/runtime.mjs` typesets the host, but the nodes now hold plain text, so they
stay plain. Make a late MathJax restore the math in all `.slice-math` nodes (body and inspector), once, without a render
loop, duplicate math, lost focus/drafts, or changes to other editors. Regression test, deterministic: hold back MathJax, open a
Frame panel, assert plain fallback, release MathJax, assert the direction buttons become math. Standalone page unchanged.

## Item 7 (user request): calculator_input_drafts_ui_test.js must not open archive/
This replaces the earlier "do not edit that file". Remove both archive uses (the gomoku/go section and the `pages` entry).
Keep the gomoku/go draft coverage by running it on the live `ramified_minigames.html` if the equivalent controls exist there;
otherwise drop only the part that has no live equivalent and say so. Do not weaken other assertions. Then run the full test.
Other files that reference archive/ are out of scope; do not change them.

# Slicing Modify panels: read-only dimension, coordinate grid, bottom space

Panels: those with `[data-form-grammar='slicing']` (see 2026-12-01 task). Baseline: commit c2543aa.

## Changes
1. **Derived Dimension is plain text.** When `slicing.derivedDimension` is non-null, show a text value (e.g. `4`) plus the
   existing hint, e.g. `4 · from g (rank 4)`, aligned to the control column. No box, border, background or tab stop;
   hide the number input and Apply. When not derived, the input and Apply stay exactly as today, including the draft
   handling. Switching between both states must work without rebuilding the panel.
2. **Coordinates use a grid.** In `buildVectorInputEditor` tuples (Point, Vector, Sphere center; also Frame direct input
   position if it shares the code), `position = (` goes on its own line, then equal-width columns:
   n=2,3,4 -> n columns on one row at the 360px side panel; n=5..8 -> 4 columns on two rows. Never 3+1. If the container is
   too narrow for usable boxes (<44px each), 4 columns become 2. No commas or brackets stranded at a line end or on a
   line of their own: either drop them in grid mode or place them cleanly. Keep every input's aria-label, dataset,
   commit and draft behaviour. The label `params` aligns with the first line, not the vertical middle.
   Standalone calculator page must look as it does now: use a workspace-only CSS variable/class with fallback,
   and log source-copy edits in js/math_workspace/DIVERGENCE.md.
3. **Extra bottom space.** The Weyl panel has empty space under its last row (also Roots/Lattice/Voronoi, where the embedded
   area is empty). Measure which element causes it. Collapse it when there is no visible inspector content; bottom
   padding must equal the panel's top padding. Also remove the oversized gap between the Dimension row and the first
   inspector row (frame, point, sphere): row spacing should match the other rows. Fix generally, not per kind.

4. **Show 𝔤, not g (user decision).** A name written with `\mathfrak{...}` must show as Unicode Fraktur in plain text
   (𝔤 for `\mathfrak{g}`; cover A-Z/a-z, with the exceptions ℭ ℌ ℑ ℜ ℨ), so the reference select reads `𝔤 · A4`, the
   hint reads `from 𝔤 (rank 4)`, and other plain-text asset names agree. Prefer the shared `plainAssetName` helper in
   `js/math_workspace.js`. First check every consumer: display only may change; stored names, the editable TeX Name
   field, IDs, lookups, file names and exports must not break. Add a small unit/UI assertion. Update an existing test only
   where it asserts the old plain `g`, and list each one. List any other place whose visible text changes.

## Constraints
- Never read from or write to `archive/`. No edits outside what the four items need; if a test must change, say why.
- Rebuild with `node js/build_math_workspace_native_editors.mjs`; do not hand-edit generated files. Bump `?v=` queries.
- Read AGENTS.md and implement_plan/input_editing_principles.md. Do not commit. No temporary files left behind.

## Acceptance
Run and paste real output: math_workspace_slicing_test.js, math_workspace_slicing_ui_test.js,
math_workspace_input_panels_ui_test.js, math_workspace_modify_split_ui_test.js, calculator_input_drafts_test.js,
calculator_input_drafts_ui_test.js (all `node js/...`), and the builder with `--check`.
New UI assertions at 360px: derived dimension has no visible/focusable input; 4D point inputs share one top and equal
widths (±1px), inside the panel; 6D is 4+2; typing sequentially in a coordinate keeps focus and draft; Weyl bottom
whitespace equals top padding (±2px); editable <-> derived switch works (Lattice Construction).
`git status --short archive/` empty. (`math_workspace_layout_ui_test.js` already fails at baseline; ignore.)
Report: `2026-12-02-slicing-modify-polish.md.report.md`: files changed, cause of the empty space, test output.

# Slicing Modify panels: one form grammar + derived dimension

## Goal
The frame-related ("slicing") Modify panels in `math_workspace.html` (Frame, Sphere, Polytope, Coordinate point,
Vector, Roots, Lattice, Voronoi cell, Weyl chambers, Rational cone, Fan; panel ids `<kind>-input`, created by
`slicingInputFields` in `js/math_workspace_objects.js` ~line 799) must:

1. Use **one** form layout: every row (outer workspace fields *and* the embedded Shadow-DOM inspector rows below them)
   uses the same label column, label typography and control left edge. Today the outer part mixes label-left (Name,
   Construction) and label-above (`.workspace-object-reference` rows: Lie type, Lattice, Dimension), and the inner
   inspector (`.slice-row` / `.slice-row-label` in the native editor) uses its own column width and a small,
   letter-spaced, possibly uppercased muted label ("params", "input mode", "speed"...). Result: controls do not line up
   and label sizes differ (see `implement_plan/ui_review_screens/*.png`).
2. Not ask for a Dimension that is already determined by a referenced object.

Out of scope (later tasks): coordinate tuple wrapping, cone `x` delete behaviour, button wording, section grouping,
per-panel Frame tweaks. Do not change non-slicing panels.

## Part A — unified form grammar (scope: slicing input panels only)
Chosen grammar: **label-left, shared label column** (compact, matches the long inspector rows).
- Scope selector: add a marker on slicing input panels, e.g. `panel.node.dataset.formGrammar = 'slicing'` (or reuse
  `[data-panel-type$='-input']` restricted to slicing kinds) and scope all new CSS to it.
- Outer fields: Name, Construction/Type selects, reference rows (Lie type, Lattice, Cell center, Character lattice,
  Fan, Affine cone, Basis matrix) and the Dimension row all render label-left with `grid-template-columns:
  var(--ws-label-col) minmax(0,1fr)`; reference rows keep their `+`/`Edit` buttons on the same line after the select
  (`var(--ws-label-col) minmax(0,1fr) auto auto`). Override the current `.workspace-object-reference:has(>.btn)`
  label-above grid only inside this scope (`css/math_workspace.css` ~lines 96–105).
- Name input in this scope uses the UI font (not monospace).
- Label typography in this scope: one style for all labels — `var(--ws-text-sm)`, weight 600, `var(--muted)` or text
  color (pick one, apply to both layers), no uppercase, no letter-spacing.
- Embedded inspector: custom properties inherit into the Shadow DOM, so prefer driving it from the workspace side.
  The source copy `js/math_workspace/sources/higher_dimensional_slice_calculator.html` (~line 522) hard-codes
  `.slice-row { grid-template-columns: minmax(74px, max-content) minmax(0,1fr) }`. Change it to
  `var(--ws-slice-label-col, minmax(74px, max-content)) minmax(0,1fr)` (fallback preserves the standalone page
  exactly), and make `.slice-row-label` use `var(--ws-label-weight, …)`/existing `--ws-label-transform`/
  `--ws-label-tracking`/`--ws-text-xs` variables with unchanged fallbacks. Then set in workspace CSS, scoped to the
  slicing panel inspector host: `--ws-slice-label-col: var(--ws-label-col)` plus the label variables so inner labels
  match outer labels, and remove any horizontal padding mismatch so the inner control column starts at the same x as
  the outer one (measure it).
  - Record the source-copy change in `js/math_workspace/DIVERGENCE.md` in the existing style.
  - Rebuild the native bundle with `node js/build_math_workspace_native_editors.mjs` (check its usage/`--check`), and
    update the `math_workspace_native_editors_v8.js?v=` query in `math_workspace.html` to whatever the builder/hash
    convention is. Do not hand-edit generated `math_workspace_native_editors_v*.js`.
- Keep the `@media (max-width:560px)` single-column fallback working.

## Part B — derived dimension
Code facts: `slicing.issues()` (`js/math_workspace_slicing.js` ~152) already requires Lie rank == ambientDimension
and referenced assets to share ambientDimension (matrix: rows). `slicing.resize(asset,n)` resizes data safely
(throws if nonzero coordinates would be discarded).

Derivation source per kind (only when the reference is set and resolves):
| kind | source | derived n |
|---|---|---|
| roots, weyl | `data.lie` | lie `data.rank` |
| lattice, basisMode `dynkin` | `data.lie` | lie rank |
| lattice, basisMode `matrix-object` | `data.matrix` | materialized matrix `rows` (if square) |
| voronoi | `data.lattice` | lattice `ambientDimension` |
| fan, constructionMode `cone-list`, ≥1 cone | cones | common cone `ambientDimension` (if all agree) |
| fan/cone with `characterLattice` set | that lattice | its `ambientDimension` |
| everything else (frame, point, vector, sphere, polytope, formula, tropical, lattice stored basis / number field, fan preset w/o lattice, cone w/o lattice) | — | editable as today |

Behaviour:
- Put the derivation in one pure function in `math_workspace_slicing.js`, e.g. `derivedDimension(asset, assets)` →
  `{n, source:'lie'|'lattice'|'matrix'|'cones'|..., sourceKey}` or `null`; export it and unit-test it in
  `js/math_workspace_slicing_test.js`.
- In `slicingInputFields`/`refreshSlicingInput`: when derived, the Dimension row shows the value read-only (no Apply
  button, or hidden/disabled) with a short muted hint such as "from 𝔤 (rank 4)" / "from L". When not derived, keep the
  current editable input + Apply exactly.
- When the user changes the source reference (or the Lie asset's rank changes), the asset's `ambientDimension` must
  follow: in the reference commit, if the new derived n differs, apply `slicing.resize(asset, n)` together with the
  reference patch. If resize throws (would discard nonzero coordinates), keep the reference, keep old data, and let
  the existing issues/feedback show the mismatch — never silently truncate.
- If the derived n is outside 2–8 or sources disagree, show it read-only anyway; the existing issues text explains.
- Weyl: hide the empty "params" inspector row when it has no content; Voronoi: hide the "params / no parameters" row.
  (These are tiny and belong to the same visual cleanup.)
- Editable-input rules (AGENTS.md "Editable input requirements") still apply to the remaining editable Dimension
  input; do not rebuild a focused control.

## i18n
`math_workspace.html` currently has no `data-i18n` system; do not introduce one here. Keep new strings short English,
built in one place so they can be keyed later.

## Cache queries
Bump `?v=` for every changed CSS/JS referenced by `math_workspace.html` (`css/math_workspace.css`,
`js/math_workspace_slicing.js`, `js/math_workspace_objects.js`, native bundle).

## Acceptance
- `node js/math_workspace_slicing_test.js`
- `node js/math_workspace_slicing_ui_test.js`
- `node js/math_workspace_input_panels_ui_test.js`
- `node js/math_workspace_modify_split_ui_test.js`
- `node js/calculator_input_drafts_test.js` and `node js/calculator_input_drafts_ui_test.js`
- `node js/build_math_workspace_native_editors.mjs --check` (if supported)
- New UI assertions (add to `math_workspace_slicing_ui_test.js` or a new `math_workspace_slicing_form_ui_test.js`):
  1. In weyl/roots/voronoi input panels the Dimension control is read-only/has no Apply button and shows the derived
     value; in point/sphere/frame it is editable with Apply.
  2. Changing a Roots asset's Lie reference to a rank-3 Lie asset sets its `ambientDimension` to 3.
  3. In a 360px side panel, the left edge of the Name input, the Dimension control, a reference select, and the first
     inspector control (e.g. point "manual input" button / frame "move" button) are equal within 2px; the computed
     font-size/weight of an outer label and an inner `.slice-row-label` are equal.
- Report: files changed, how inner/outer alignment is achieved, test output.

## 返工 1 — archive must stay independent (user requirement)
`archive/` is independent: the live workspace must not read from it, must not write to it, and archive changes must
not affect live files. Currently `js/build_math_workspace_native_editors.mjs` imports
`archive/math_workspace_version1/js/math_workspace/build.mjs`, which reads `editors/slicing_panels.mjs` (and possibly
other inputs) from the archive and writes `archive/.../dist/workspace.js`, `dist/build.json`, archive HTML queries.
- Revert every change under `archive/` (`git checkout -- archive/`), including the esbuild import edit in the archived
  `build.mjs`.
- Move what the live build needs into the live tree (e.g. `js/math_workspace/build/`: a copy of the builder, the
  `slicing_panels.mjs` adapter and any other archive inputs it reads), point
  `js/build_math_workspace_native_editors.mjs` at that copy, and make it write only live outputs
  (`js/math_workspace_native_editors_v8.js`, `js/math_workspace_native_manifest.js`, `math_workspace.html` query).
  Grep the live builder for any remaining `archive` path; there must be none. Apply your adapter changes
  (Weyl/Voronoi hidden params, characterLattice) to the live copy only.
- Explain `.slicing-browser-local.cjs` and `.slicing-build-resolver.cjs` in the report. Temporary helpers must be
  deleted; if esbuild resolution is a real need, put the resolution logic inside the live builder, not in a root
  dotfile.
- Acceptance additions: `git status --short archive/` is empty; rebuilding twice produces identical live output;
  all earlier acceptance commands pass.

## Screenshots (lead will re-run)
Before images: `implement_plan/ui_review_screens/`. Lead re-captures after.

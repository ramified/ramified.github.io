# Lattice "Number field" construction from a Ring asset

## Goal
In `math_workspace.html`, a Lattice asset with Construction = **Number field** must reference a workspace
**Ring** asset (asset kind `field`) whose type is Number field, the same way Construction = "Lie root / weight
lattice" references a Lie type. The lattice is the image of the ring of integers O_K under the coordinate
embedding.

Today, choosing Number field shows nothing below Dimension. The embedded inspector builds an LMFDB search row
inside `#object-params`, but the Modify-only rule in `js/math_workspace/build/editors/slicing_panels.mjs` (~line 276)
`.slice-row:has([aria-label="Lattice point bound shape"]){display:none!important}` also matches the outer
`params` row, because the nested bound-shape row is a descendant. That hides the whole row. Searching works once
the row is visible: a forced search for `Qi` stored `lmfdbField.label = 2.0.4.1` on the workspace asset.

## Required behaviour (Lattice Modify panel, `slicingInputFields` / `refreshSlicingInput` in `js/math_workspace_objects.js`)
1. **Reference row.** When `basisMode === 'lmfdb-field'`, show an outer reference row labelled **Number field**
   (same label-left grammar, `+` and `Edit` buttons, as the Lie type row). It lists only Ring assets with
   `data.dataType === 'number-field'`. Store the key in a new lattice field, `data.numberField`. Hide this row in
   other modes, and hide the Lie/Basis matrix rows in this mode (existing logic around line 896).
   - `+` creates a Ring asset with `{dataType:'number-field'}` (the default symbol `a` and polynomial `a^2 - 2`
     come from normalize; keep them), references it, and opens its `field-input` panel like the Lie `+` does.
   - `Edit` opens the referenced Ring's `field-input` panel.
2. **Derived dimension.** `derivedDimension` in `js/math_workspace_slicing.js` gains a case: lattice +
   `lmfdb-field` + resolving `numberField` → `{n: degree of the Ring's polynomial in its symbol, source:'field',
   sourceKey}`. The Dimension row then becomes read-only like the other derived cases. Its hint reads
   `from K (degree 2)`, with K being the Ring's display name. Add `'field'` handling to `dimensionHint`. When the
   reference or the Ring's polynomial changes the degree, resize the lattice through the existing derived-dimension
   commit path (`slicing.resize`). Do not truncate silently.
3. **Embedding row.** Keep the existing `raw Re/Im` / `sqrt(2) scaled` choice (`embeddingCoordinateMode`) visible
   as one row in the Modify panel, aligned with the other rows.
4. **Integral basis (how the lattice is computed).**
   - Primary: query the existing LMFDB proxy (`window.SLICE_LMFDB_PROXY_URL`, `buildLmfdbProxyFieldUrl`, endpoint
     `/field?q=`) with the Ring's defining polynomial rewritten in `x`, e.g. `a^2 - 2` → `x^2-2`. Normalize the
     reply with the existing `normalizeLmfdbPayloadForLattice`. Cache the result on the lattice as today
     (`lmfdbField`, plus `lmfdbQuery` = the polynomial used), so reloading does not query again. Query again only
     when the Ring's polynomial no longer matches `lmfdbQuery`. Reuse the existing embedded-editor search and commit
     code (`searchLmfdbFieldForLattice` / `applyLmfdbFieldToLattice` / `commitLatticeParamChange`). Driving it from
     the adapter is fine. The workspace asset must end up with the cached field.
   - Fallback when the proxy is unavailable, errors, or finds no field: use the power basis 1, a, …, a^(n-1) (the
     order ℤ[a]) with embeddings computed from the polynomial's roots (`fallbackLmfdbEmbeddingsFromPolynomial` /
     `canonicalNumberFieldEmbeddings` already exist). Show a short muted note in the panel:
     `Using ℤ[a]; it may be smaller than O_K (LMFDB unavailable).` Never fall back silently.
   - A status row shows the loaded state, e.g. `LMFDB 2.0.4.1, degree 2, signature (0, 1)`, `Searching LMFDB…`,
     or the fallback note.
   - Issues: replace `'Choose number-field data for this lattice.'` with `'Choose a number field.'` when
     `numberField` is empty or does not resolve to a number-field Ring. Report a degree outside 2–8, or a
     polynomial that cannot be parsed, as an issue. Keep `inputIssues` behaviour, so the panel can still show the
     reference row while the field is missing.
5. **Hide the old free-text LMFDB search row** (label `LMFDB`, `aria-label="LMFDB number field query"`) in the
   workspace Modify panel. The Ring reference replaces it. The standalone calculator keeps it unchanged.
6. **Fix the over-broad hiding rule.** Narrow it to the bound-shape row itself, e.g.
   `#object-params .slice-row:has(> .slice-control-line > [aria-label="Lattice point bound shape"])` or whatever
   matches only that nested row. Hide the other view-only lattice rows the old rule hid by accident in all modes
   ("point" / "Lattice points" checkbox and the "bound … drawn / visible / ambient" row), because they belong to
   Display. Re-check that the Stored basis, Matrix asset and Lie modes look exactly as before (compare screenshots
   or DOM).
7. **Layout.** Do not render a nested `params` label column with inner `LMFDB` / `field` / `complex` labels. The
   visible rows (status, embedding) must follow the outer label column like other slicing rows (see round-4 rules
   in `higher_dimensional_slice_calculator.html` under `.workspace-slicing-modify`).

## Migration
Existing lattices in `lmfdb-field` mode have `lmfdbField` but no `numberField`. Keep rendering them from the
cached `lmfdbField`, with no network call. Do not invent a Ring automatically. The Number field row shows
"Choose …", and the issue appears only when neither `numberField` nor a cached `lmfdbField` exists. Backups and
imports with the old fields must still load.

## Constraints
- Never read, write or import anything under `archive/`. `git status --short archive/` must stay empty.
- Do not hand-edit generated files (`js/math_workspace_native_editors_v8.js`, `js/math_workspace_editors/*.js`,
  `js/math_workspace_native_manifest.js`). Edit the sources (`js/math_workspace/sources/...`,
  `js/math_workspace/build/editors/*.mjs`), then run `node js/build_math_workspace_native_editors.mjs`. Log
  source-copy changes in `js/math_workspace/DIVERGENCE.md` in the existing style.
- Bump the `?v=` query in `math_workspace.html` for every changed CSS/JS file it references.
- `math_workspace.html` has no i18n system. Keep new strings short English, built in one place.
- Editable input rules (AGENTS.md "Editable input requirements") apply if you touch any textbox.
- Tests must not use the real network. Stub the proxy (local test server, or override `fetch` /
  `window.SLICE_LMFDB_PROXY_URL` in the page) with a canned LMFDB reply for `x^2+1` (2.0.4.1) and `x^2-x-1`
  (2.2.5.1, zk `[1, 1/2*a + 1/2]`-style basis as the proxy returns it; copy the shape from existing fixtures or
  tests if present).

## Acceptance
- `node js/math_workspace_slicing_test.js` with new unit tests: derivedDimension for a number-field Ring of
  degree 2 and 3; the issue text when `numberField` is missing; migration of an old `lmfdbField`-only lattice.
- `node js/math_workspace_slicing_ui_test.js` with new UI assertions (360px side panel):
  1. Lattice → Construction Number field shows a visible `Number field` reference row whose options list only
     number-field Rings (a rational Ring is not listed). The Lie and Basis matrix rows are hidden.
  2. Selecting a Ring `ℚ(a)/(a^2+1)` makes Dimension read-only `2 · from K (degree 2)`, triggers the stubbed
     LMFDB query with `x^2+1`, and stores `lmfdbField.label === '2.0.4.1'` on the workspace asset. The status row
     shows it.
  3. With the stub returning an error, the lattice still gets basis rows from ℤ[a], and the fallback note is
     visible.
  4. Changing the Ring polynomial to degree 3 resizes the lattice to 3.
  5. The embedding row is visible, and its control left edge matches the Name input within 2px. No visible
     `LMFDB` free-text row.
  6. Stored basis, Matrix asset and Lie modes: the inspector shows the same visible rows as before (assert the
     view-only bound/points rows stay hidden).
- `node js/math_workspace_input_panels_ui_test.js`, `node js/math_workspace_modify_split_ui_test.js`,
  `node js/calculator_input_drafts_test.js`, `node js/calculator_input_drafts_ui_test.js`,
  `node js/math_workspace_assets_ui_test.js` (if it exists), `node js/build_math_workspace_native_editors.mjs --check`.
- Report: files changed, how the query/fallback flows, test output, anything not done.

## 返工 1 — row order (found by lead after verification)
In the Lattice Modify panel with Construction = Number field, the inspector rows **Embedding** and **Status** render
*above* Name / Construction / Number field / Dimension (see a 360px side panel with a number-field Ring referenced).
Every other slicing panel puts the outer fields first and the inspector rows after them. Fix the order so that Name,
Construction, Number field and Dimension come first, then Embedding and Status. Add a UI assertion that the Name
input's top is above the Embedding control's top. Also write `O_K` as `𝒪_K` (Unicode subscript is fine: `𝒪_K` or
`O_K` → `𝒪ₖ` is not available, so use `𝒪_K`) only if the panel has a math-text helper; otherwise leave the text.

Note: the live LMFDB proxy currently answers "LMFDB returned a browser-check page instead of API JSON" for
polynomial queries, so the ℤ[a] fallback is what users see right now. That is expected behaviour, not a bug here.

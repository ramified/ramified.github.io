# Place asset + S-unit lattice

Prerequisite: `2026-12-04-lattice-number-field-ring.md` is done. A Lattice with Construction = Number field references a
number-field **Ring** asset (kind `field`, `dataType:'number-field'`) through `data.numberField`, derives its
dimension from the degree, and gets the O_K basis from the LMFDB proxy or the ℤ[a] fallback. Build on that code and
do not duplicate it.

## Goal
1. A new workspace asset kind **Place** (`place`): one place of a number field K given by a Ring asset.
2. A new Lattice construction **S-unit lattice**: the image of O_{K,S}^* / torsion under the logarithmic embedding,
   where S = all infinite places of K plus the finite places chosen as Place assets.

## Part A — Place asset
- Kind `place`, label `Place`. Put it in the creation catalog (`js/math_workspace_creation.js`) under Linear algebra,
  next to Ring and Field extension, with search aliases `place prime ideal valuation finite infinite`. Give it an
  input panel `place-input` and a short display text such as `𝔭 = (3, a + 1) ⊂ K` or `∞₁ (real)`.
- Data: `{field: <Ring key>, placeType: 'finite'|'real'|'complex', p, factor, e, f, embeddingIndex}`.
  - finite: rational prime `p`, a monic irreducible factor `factor` of the Ring's defining polynomial mod p (in the
    Ring's symbol), so that 𝔭 = (p, factor(a)) by Kummer–Dedekind, plus `e`, `f`.
  - real / complex: `embeddingIndex` in the canonical embedding order already used for number-field lattices
    (`canonicalNumberFieldEmbeddings`). Complex places are conjugate pairs.
- Validation (issues, normalized in one place like other assets): the Ring must resolve and be a number field; p must
  be prime; the factor must be an irreducible factor of the polynomial mod p. If p divides the index [O_K : ℤ[a]]
  and Kummer–Dedekind cannot describe 𝔭, report `This prime divides the index of ℤ[a]; not supported yet.` Never
  produce a wrong ideal. Reuse the factorization code in `js/place_ramification_engine.js` (the live copy and the
  `js/math_workspace/sources/js/` copy) where it fits.
- Place input panel: Ring reference row (only number-field Rings, `+`/`Edit`), Type (finite / real / complex), then
  p and a factor select (computed factors of f mod p) for finite places, or an embedding select for infinite places.
  Use the slicing label-left form grammar. Editable fields follow AGENTS.md "Editable input requirements".
- **Make place asset from Place Ramification.** In the field-extension views (`field-extension-view`,
  `field-extension-decomposition`, `field-extension-selected`), when the extension is K/ℚ with K a number-field Ring,
  each place of K above a base place gets an action **Make place asset**. It creates (or reuses an identical) Place
  asset referencing K with the right p, factor, e and f, and opens its input panel. Show the action only where the
  component's factor is known (resolved, certified places). Add the factor to the engine's component records if it
  is not already there. Keep the standalone `place_ramification_calculator.html` behaviour unchanged, and record any
  source-copy change in `js/math_workspace/DIVERGENCE.md`.
- References from Place to Ring must take part in the existing reference graph (cycle checks, rename, delete
  confirmation, backup/export, autosave).

## Part B — S-unit lattice
- Lattice `basisMode` gains `'s-units'` (Construction label **S-unit lattice**). Data: `numberField` (Ring key, same
  row as the Number field construction), `places: [Place keys]` (finite places only; infinite places are always
  included and not listed), plus cached results (see below).
- Modify panel: Number field reference row, then a **Places** multi-select list like Fan's "Cone assets" list
  (`panel.coneChoices`), listing only finite Place assets whose `field` is the chosen Ring, plus a `+` to create a
  Place for that Ring. Dimension is derived and read-only: n = r₁ + r₂ − 1 + |S_f|, hint
  `from K and S (rank n)`. If n is outside 2–8, show the issue `S-unit rank n is outside 2–8.` (for example an
  imaginary quadratic field with S = {∞} has rank 0).
- Embedding: for each v ∈ S, take l_v(u) = log‖u‖_v. For real places use log|σ(u)|, for complex places
  2·log|σ(u)|, for finite places −v_𝔭(u)·log N𝔭. The vector lies in the sum-zero hyperplane H ⊂ ℝ^{|S|}. Express it
  in a fixed orthonormal basis of H (for example a Helmert basis), giving full-rank rows in ℝ^n. Document the basis
  choice in a one-line note in the panel (`log embedding, orthonormal coordinates on Σ = 0`). The covolume then
  equals the S-regulator up to the usual √|S| factor; state which in a code comment and test it.
- Generators:
  - Unit part: fundamental units. Extend `cloudflare/lmfdb-proxy.worker.js` to also return LMFDB `nf_fields` columns
    for fundamental units, regulator, torsion order and torsion generator (check the real column names, e.g. `units`,
    `regulator`, `torsion_order`, `torsion_gen`, against the LMFDB API). Update
    `cloudflare/lmfdb-proxy.worker_test.js`. **Do not deploy**; the user deploys. The client must work with the old
    deployment. If units are missing from the reply, search units in O_K (elements of norm ±1, enumerated with the
    O_K lattice) and take a reduced basis of their log vectors. Certify the unit part only when its covolume matches
    the LMFDB regulator (when known) within a stated tolerance.
  - Finite part: search O_K for elements whose norm is ± a product of the primes under S and whose valuations are
    supported on S (compute v_𝔭 through the Kummer–Dedekind description). Collect valuation vectors in ℤ^{S_f}.
    Let d be the index of their span in ℤ^{S_f}. Search with increasing bounds up to a time/size budget.
  - Status: **certified** only when the unit part is certified and d = 1. Otherwise show
    `Found a sublattice of index ≥ … ; not certified complete.`, and keep the lattice usable. Never present an
    uncertified lattice as O_{K,S}^*.
  - Cache the generators (as exact algebraic numbers in the O_K basis), the status, and the inputs they were computed
    from, on the lattice asset. Recompute only when the Ring polynomial, the place list, or the O_K data change.
    Long searches must not freeze the page: use a worker or chunked async work. Show `Searching S-units…` and let a
    new edit cancel an old search.
- Display: the existing lattice rendering works on the basis rows. The status row shows
  `rank n, S = {∞₁, ∞₂, 𝔭₁}, certified` / `not certified`, and the generators can be listed (folded).

## Constraints
- Never read, write or import anything under `archive/`. `git status --short archive/` must stay empty.
- Do not hand-edit generated files. Change the sources and builders, then run
  `node js/build_math_workspace_native_editors.mjs`. Log source-copy changes in `js/math_workspace/DIVERGENCE.md`.
- Bump the `?v=` queries in `math_workspace.html` for changed files.
- No i18n system in `math_workspace.html`. Keep strings short English, built in one place.
- Tests must not use the real network. Stub the proxy with canned replies, including one old-style reply without
  units.

## Acceptance
- Unit tests (`js/math_workspace_slicing_test.js`, plus a new `js/math_workspace_place_test.js` if useful):
  - Place normalization: K = ℚ(a)/(a²+1). p = 5 gives two factors a±2 (mod 5), each e=f=1. p = 3 gives one factor,
    f = 2. p = 2 is ramified, e = 2. A non-factor is rejected.
  - Log embedding sum is 0. Orthonormal coordinates preserve lengths.
  - ℚ(√2) (a²−2), S = {∞₁, ∞₂, 𝔭 | 7}: rank 2; the generators' log matrix covolume matches the expected regulator
    times log N𝔭 (state the formula used); status certified.
  - ℚ(i), S = {∞, 𝔭 | 5 (one of them), 𝔭' | 5 (the other)}: rank 2, certified.
  - A class-number-2 field, e.g. ℚ(√−5) with S containing a non-principal prime above 2: the lattice is still found
    (generator of 𝔭²), and the status is correct.
  - ℚ(i) with S = {∞}: rank 0 issue.
- UI tests (`js/math_workspace_slicing_ui_test.js` or a new file), 360px side panel:
  1. Place input panel creates a valid finite Place for ℚ(i) and p = 5. The factor select lists both factors.
  2. In Place Ramification for ℚ(i)/ℚ, "Make place asset" on a place above 5 creates the same Place.
  3. A Lattice in S-unit mode lists only that Ring's finite Places, derives the read-only dimension, and shows the
     certified status, using stubbed LMFDB data.
  4. Old-style proxy reply without units still produces the lattice through the local unit search.
- `node js/math_workspace_input_panels_ui_test.js`, `node js/math_workspace_modify_split_ui_test.js`,
  `node js/calculator_input_drafts_test.js`, `node js/calculator_input_drafts_ui_test.js`, the place ramification
  tests that exist (`node js/place_ramification_calculator_test.js` and any workspace ramification UI test),
  `node cloudflare/lmfdb-proxy.worker_test.js`, `node js/build_math_workspace_native_editors.mjs --check`.
- Report: files changed, the generator search and certification logic, what the proxy change needs for deployment,
  test output, anything not done.

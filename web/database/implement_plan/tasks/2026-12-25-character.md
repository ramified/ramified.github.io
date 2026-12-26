# Character object, display range, and the Verma module tutorial

Status: Parts A and B APPROVED by the user on 2026-12-25 ("开始做character(支持所有的Lie type),然后做教程"). Part A is done. Part B is the task below.
Part C (the tutorial) gets its own specification after Part B is accepted; do not start it.
Mock pictures (drawn by hand over the real page): `implement_plan/ui_review_screens/2026-12-25-verma-tutorial/`.

## What the user asked for
1. Click a weight (its dot) to add or subtract a Verma module; the user can choose to replace instead.
2. Coefficients, not only plus and minus, because multiplicities can occur.
3. The linear combination is an asset.
4. A shortcut for irreducible representations: it generates the linear combination of Verma modules.
5. A checkbox per term, with select all / select none.
6. The tutorial teaches how to enlarge the display range, and does so early.
7. The tutorial first shows what a single Verma module looks like. Then the user unticks everything and adds the Verma modules back one at a time.
8. The example is a hexagon that uses all six terms: V(2,2).
9. No extra complexity in the interface. No "Dynkin labels" input and no complement in the Young panel.

## Part A. Display range
Today two settings apply together, and a lattice point is drawn only if it passes both:
- `latticeBoundRadius` ("point bound", default 2, 0.1 to 12): distance from the origin in the ambient space, before projecting. Shape "D^n" is a ball, "box" a cube.
- `viewport.boxRadius` ("box radius", default 4): the frame of the picture, after projecting. It also sets the scale of the picture.

The point bound is needed when the ambient dimension is larger than 2: infinitely many points can project into the frame. In dimension 2 it can only remove
points. Measured for the A2 weight lattice, box 4: bound 2 gives 19 points, 4 gives 85, 5 gives 101, 5.7 and 12 give 105 (all). Box 6.5 needs a bound of 9.2 (295 points).

Decided and done on 2026-12-25 (not committed):
- "box radius" is now the slider "Range", next to Zoom in "Display options". Its row in "Slice Viewport / Layers" is gone.
- Range only says how far to draw and no longer scales the picture; Zoom does that. The default stays 4. The right end of the slider (12) fills the canvas.
- Unbounded objects are cut at the edge of the canvas at the latest, so the labels of their regions stay in view.
- No special case for dimension 1 or 2. The tutorial explains the two limits: the point bound is a real distance, Range is what the picture shows.
- A view saved with another box radius opens with the same frame but at the default scale.
- The "Display options" menu has a fixed width now. On a phone it used to move while opening, so a tap could miss.

For V(2,2): point bound 6 (the farthest weight is at 5.66) and Range at the right end; on a narrow screen also Zoom.

## Part B. The Character object, for every Lie type

A Character is a finite integer combination of Verma modules M(λ) and irreducible representations V(λ) of one Lie type. Its picture shows the dimension of each weight space.

### B0. Ground rules
- Workspace only. Never touch the standalone calculators, `archive`, `assets/audio`, or generated files by hand. The working tree holds finished, uncommitted work: build on it,
  undo nothing, commit nothing.
- Slice engine source: `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js` and `js/math_workspace/build/editors/slicing_panels.mjs`; rebuild with
  `node js/build_math_workspace_native_editors.mjs` (`--check` verifies). Files under `js/math_workspace_*.js` are edited directly; bump their `?v=` in `math_workspace.html`.
- The user maintains this alone and worries about code size. Take the smallest solution for the normal case, reuse helpers, messages and styles, no new visual styles, no code for rare
  cases. Budget: about 220 net lines of product code. If you need more than 280, stop and report why.
- Read `implement_plan/input_editing_principles.md` before writing the coefficient and weight fields. `AGENTS.md` applies (UI minimalism; every step must work by touch).

### B1. The asset
- Kind `character`, label "Character", default name χ, wired like `weyl` and `tropical` are: `js/math_workspace_slicing.js` (labels, nativeTypes, normalize, references, derived dimension
  from the Lie rank, import), `_objects.js`, `_creation.js` (groups "Representation theory" and "Geometry and coordinates", description, search words: verma, irreducible,
  representation, weight, multiplicity, weyl character), `_panel_catalog.js`, `_asset_icons.js` (generic text icon χ), `_io.js` if needed, `math_workspace.js`.
- Data: `{ambientDimension, lie, terms:[{module:'M'|'V', weight:[integers], coefficient:integer, on:boolean}]}`. Weights are in fundamental-weight coordinates (Dynkin labels, the numbering the
  engine already uses). New object: `terms: []`; the Lie type is chosen the way Roots and Weyl chambers do it.
- normalize: at most one term per module and weight (coefficients add up; a sum of 0 removes the term); a term whose weight does not have `rank` entries is dropped (this clears the list when the
  rank changes). Export and import keep the object, including unticked terms.

### B2. The mathematics (in the slice engine source, reusing its Cartan, root, Freudenthal and weight-coordinate helpers)
- All types A–G that a Lie asset can have, including A1, D2, D3, E6–E8, F4, G2. Coordinates in the picture: exactly those of the weight lattice of the same Lie asset.
- dim M(μ)_ν = P(μ − ν), where P(β) is the number of ways to write β as a sum of positive roots (Kostant); 0 if β is not a non-negative integer combination of simple roots. Compute P once per
  redraw signature, as one table over the box of simple-root coordinates 0 ≤ β ≤ max(μ − ν): start with P(0)=1 and, for each positive root, add the entry shifted by that root. Only the weights
  that get a number are needed.
- dim V(λ)_ν: the existing Freudenthal code.
- The value at ν is the sum over the ticked terms. Everything is an exact integer; stay below 2^53.
- Limits: if the table would need more than about 2·10^8 additions, or an existing cap is hit, or a value would exceed 2^53, draw no numbers and say in the existing note line of the canvas
  what to do: "Too many weights. Lower the point bound." Never freeze: every type must answer within about 2 s on this computer.
- `expand(λ)` for a dominant λ: in rank ≤ 3 the terms sgn(w)·M(w·λ), w·λ = w(λ+ρ) − ρ, in order of length (6 for A2, 8 for B2, 12 for G2, 48 for B3). In rank ≥ 4 one term V(λ): the Weyl group is
  too large to list (E8 has 696,729,600 elements).
- `decompose(terms)`: V-terms count as they are. The ticked M-terms are a combination of V(λ) exactly when c(w·λ) = sgn(w)·c(λ): bring each μ+ρ into the dominant chamber by simple reflections and
  keep the sign; a singular μ+ρ fails; every orbit must have all |W| elements with the same value sgn·c. No list of W is needed; |W| comes from the existing helper.
- Offer these through the kernel the panels already use (`slicing.math(...)`, as 'lie-matrix' and 'validate' do), so that the Modify panel needs no second copy of the mathematics. One request
  `slicing.math('character', {lie, terms, …})` is enough. It must also be able to return the values at given weights: the tests use it.

### B3. The picture
- "Projection" draws the dots of the weight lattice, as a weight lattice object does, limited by the point bound and by Range.
- "2D slice" draws the numbers: a circle with the value on every weight with value ≠ 0 whose distance to the slice plane is at most 0.05 (that is every weight in rank 1 and 2; in higher rank one
  layer at a time, moved with "Move slice"; measured layers are at least 0.28 apart). Use the drawing of `drawWeightInfoDimensionOverlay` ("numbers"): blue as there; negative values with
  fill #fbe3df, stroke #b03a2e and the sign −.
- Both are on for a new view. No 2D/3D special cases beyond the plane rule.
- Point bound: the same per-view setting as a lattice (shape and radius), default radius 4 for a Character.
- In "Display options", after Zoom and Range, add the slider "Point bound" (0.5 to 12, step 0.25), shown only while the view contains a lattice or a Character; it sets `latticeBoundRadius` of all of
  them. Its row in "Slice Viewport / Layers" stays, because that is per object. Title: "Real distance from the origin, in every dimension."

### B4. Clicking a weight
- Only while the view shows a Character, the toolbar has "Click a weight:" with `M(λ) | V(λ)` and `Replace | + | −` (existing button and pressed styles, `aria-pressed`). Start: M(λ) and Replace.
  This choice belongs to the view, not to the asset.
- A click or tap on a weight that lies in the slice plane (also one without a dot because Projection is off) changes the terms of that Character: Replace sets them; + and − add
  ±1 times M(λ) or `expand(λ)` and tick the affected rows. A mouse right-click on a weight always subtracts and shows no browser menu; elsewhere the browser menu stays. A long press by touch
  must not subtract. Dragging still rotates and never counts as a click.
- V(λ) with a λ that is not dominant changes nothing and shows in the note line: "V(λ) needs a dominant weight." The next successful click removes it.
- The change goes through the normal asset update, so that undo, other views and the Modify panel follow. Clicking must not change the Frame, the camera, the zoom or the selection of panels.

### B5. The Modify panel
- Lie type (existing reference control), then "Terms": one checkbox for all / none with the half state; per term a checkbox, a coefficient field and M(a, b) or V(a, b). Unticked rows are dimmed
  with the existing opacity and keep their coefficient. A coefficient is committed on change/blur/Enter; 0 removes the row; an incomplete or non-integer entry keeps the last valid value.
- Below: one line for adding by keyboard: a field "λ" (placeholder "2, 2", as many entries as the rank) and the buttons "+ M(λ)" and "+ V(λ)". In high rank most weights cannot be clicked.
- Last line, only if there is a ticked M-term and `decompose` succeeds: "= V(2, 2)", in general "= V(2, 2) − 2 V(1, 1)"; "= 0" if all cancels. Otherwise nothing.
- No other text, buttons or help. The list scrolls inside the panel as other long lists do.

### B6. Tests
- `js/math_workspace_character_ui_test.js` (headless browser, real mouse, touch and keyboard events, about a minute), at least:
  1. Mathematics through `slicing.math`: A2 P(aα1+bα2) = min(a,b)+1; B2 and G2 P against a brute-force count written in the test; for A1–A4, B2–B4, C3, C4, D4, D5, G2, F4, E6 a small dominant λ:
     the values of V(λ) add up to Weyl's dimension; in rank ≤ 3 `expand(λ)` gives the same values as Freudenthal at every weight in a ball that contains all weights; E7 and E8:
     the adjoint representation has 7 and 8 at the weight 0 and 1 at every root; M(0) in E8 answers within 2 s, with values or with the note.
  2. V(2,2) of A2: values 1 ×12, 2 ×6, 3 ×1; the terms (2,2) +1, (−4,5) −1, (5,−4) −1, (−7,2) +1, (2,−7) +1, (−4,−4) −1; "= V(2, 2)"; after three ticked terms no such line and negative values.
  3. Clicking: M with Replace, +, −; right-click; V; not dominant; a drag is no click; touch tap; long press; undo.
  4. Panel: all / none / half; a coefficient typed key by key including "-" and an empty field; 0 removes; adding (2,2) by keyboard; export and import.
  5. A3: numbers only in the layer of the slice plane; Move slice reaches the next layer; the other layer's numbers disappear.
- Update tests that list all kinds. Run: the new test, `math_workspace_creation_test` (fails on the last commit at line 18 for another reason: it must not get worse), `math_workspace_objects_test`,
  `_slicing_test`, `_io_test`, `_input_panels_ui_test`, `_objects_ui_test`, `_slice_drag_ui_test`, `_tropical_ui_test`, `_panel_picker_ui_test`, `_narrow_layout_ui_test`, `calculator_input_drafts_test`,
  build `--check`, `git diff --check`. Known to fail before this work, leave them alone: `default_cleanup_ui`, `defaults_ui`, `degenerate_lie_ui`, `geometry_collection_ui`, `root_system_ui`, `strands_sidebar_ui`,
  `slicing_ui` (line 338), `presentation_ui`, `asset_views_ui`. Independent tests may run two or three at a time, not more.
- Pictures into `implement_plan/ui_review_screens/2026-12-25-character/` (gitignored): A2 with M(2,2), with V(2,2), with three ticked terms; G2 V(1,1); A3 V(1,1,1) in two layers; E8 adjoint; the panel; the toolbar
  at 390 px width.

### B7. Report
`implement_plan/tasks/2026-12-25-character.md.report.md`: what was built, net product lines per file, test results with the real output of failures, every deviation from this specification and why,
and what you were unsure about.

## Part C. The tutorial (after A and B)
| # | The user does | What it shows |
|---|---|---|
| 1 | New object, Character | an empty character of type A2 |
| 2 | Opens it | the weight lattice |
| 3 | M(λ), clicks the weight (2,2) | one Verma module: 1 at the top, growing to the left |
| 4 | Drags Range to the right end, then raises the point bound to 6 | the frame is gone; the points end at a circle, the point bound; the module itself has no end on the left |
| 5 | V(λ), clicks (2,2) | a hexagon 1, 2, 3 and six terms in the panel |
| 6 | Unticks "Terms" | nothing is left |
| 7 | Ticks M(2,2) | the Verma module from step 3 |
| 8 | Ticks the two terms with −1 | the hexagon is right; negative numbers on the left |
| 9 | Ticks the two terms with +1 | the negative numbers are gone, three numbers are left over |
| 10 | Ticks M(−4,−4) | only the hexagon stays: `= V(2, 2)` |

Optional, not numbered: with M(λ) and Replace, click another weight; the same shape moves there.

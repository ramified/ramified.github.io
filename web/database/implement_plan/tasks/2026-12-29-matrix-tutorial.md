# Matrix tutorials

Status: approved by the user on 2026-12-29 ("开始做，加打开按钮"). Do not commit, do not switch branches.

Working directory: `web/database`. Read `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md` and
`implement_plan/input_editing_principles.md` first. Never read or write `archive/` or the classic pages.
Keep the code small: the smallest solution for the normal case, no code for rare details. Reuse the existing
helpers in `js/math_workspace_tutorial_catalog.js`; do not add a new visual style.

The work is done in two rounds. Do only the part you are asked for.

---

## Part A: product changes

### A1. Paste a whole matrix into any cell (~10 lines)
Where: the matrix adapter `js/math_workspace/build/editors/linear_category_panels.mjs` (event delegation on
`refs.grid`), so that the copied kernel stays unchanged.
- If the pasted text (trimmed) has a row separator (newline, `;`, `\\` or `\begin{…matrix}`), parse it with
  `parseImportedMatrix`. If the result is rectangular and between 1×1 and 8×8, `preventDefault()`, replace the
  whole matrix (size included), publish the change like a typed edit, and focus the first cell.
- Otherwise do nothing and let the browser paste into the cell. So one value, one row, or text that cannot be
  parsed never replaces the matrix.
- Constructed matrices have disabled cells and stay unchanged.
- One undoable edit, not one per cell.

### A2. Arrow keys and Enter move between cells (~10 lines)
Same place, `keydown` on the grid.
- Up/Down: same column, previous/next row. Enter: next row. Tab stays as it is.
- Left/Right: move only when the whole entry is selected or the caret is at that edge. Otherwise the caret moves
  inside the entry as usual.
- No wrapping at the border. Ignore `isComposing` and any modifier key. Moving selects the entry (the focus
  handler does that already).

### A3. Lattices in the plane fill the view (~1 line)
`js/math_workspace/build/editors/slicing_panels.mjs`, near the comment "In the plane, the copies fill the view".
A lattice of ambient dimension 2 starts with `latticeBoundRadius: 8`, not only the Jacobian. Exception:
`basisMode === 'dynkin'` keeps its present value. A bound that the user has changed or saved must not change.

### A4. Tooltip for the Cyc preset
`js/math_workspace/sources/matrix_calculator.html`: `title="Repeat the first row and column along the diagonals"`,
written like the titles of the neighbouring buttons.

### A5. Matrix export (~11 lines)
Workspace copy of the kernel and `js/math_workspace_io.js` only, not the standalone calculator.
- Use the asset's name in the code instead of always `A`, through the existing `casName`. A name with a simple
  index becomes a plain identifier: `A_{2}` → `A2` (all kinds). Other names that are not identifiers still fall
  back to the default; add `matrix: 'A'` to the defaults. This holds for SageMath, Macaulay2, Python, Mathematica
  and MATLAB.
- State the ring:
  - ℤ: Sage `Matrix(ZZ, [...])`, Macaulay2 `matrix(ZZ, {...})`; ℚ: the same with `QQ`.
  - ℝ and ℂ: unchanged, without a ring. `CC` would turn exact entries into floating point numbers.
  - 𝔽ₚ, ℚ(t) and number fields already state their field.
- Python gives a sympy matrix that can be used at once:
  - `from sympy import Matrix`, plus `Rational` and `I` only when they are needed.
  - `A = Matrix([...])`, fractions as `Rational(1, 2)`, i as `I`.
  - Over 𝔽ₚ keep `p = 7` and add the comment line `# Reduce a result M with M.applyfunc(lambda x: x % p)`.
  - The ℚ(t) and number field exports no longer import the unused `Fraction`.
  - Do not change how computed results (`exportOperationPayload`) are exported, except where they share this code
    and would otherwise break.
- Importing exported text is not affected (JSON and Rows stay the same).

### A6. "Open in SageMathCell"
Import/Export panel in `math_workspace.html` + `updateImportExport()` in `js/math_workspace.js`.
- An `<a id="workspace-io-sagecell" class="btn btn-ghost" target="_blank" rel="noopener">Open in SageMathCell</a>`
  after Download. It is shown only when the format is `sage`, `macaulay2` or `python`, for every object that
  offers one of these formats, and hidden while there is no valid export text.
- `href`: `https://sagecell.sagemath.org/?lang=<sage|macaulay2|python>&c=<encodeURIComponent(export text)>`.
  Nothing is sent before the user clicks. It must always match the text shown in the output box.
- Same height, font and capitalisation as the other buttons of that row. The row may wrap.

### A7. Read the computed blocks
The lesson must know ω. Give the matrix adapter's `io` one small action that returns the current operation and the
entries of its blocks as text (or nothing when there is no current result). Only this; no new public API.

### Build and records
- `node js/math_workspace/build/build.mjs`, then the same with `--check`.
- Bump the cache queries of every changed file (page scripts and the editor bundles).
- Add one entry to `js/math_workspace/DIVERGENCE.md` for the changed source copies.

### Tests for part A
Extend existing files instead of adding new ones: `js/math_workspace_io_test.js` (names, `A_{2}` → `A2`),
`js/math_workspace_linear_category_ui_test.js` (paste, one-row paste, arrows, Enter, export text over ℤ, ℚ, ℂ and 𝔽₇
in the three formats, tooltip), `js/math_workspace_io_ui_test.js` (link shown/hidden and its `href`).
Run:
- `node js/math_workspace_io_test.js`
- `node js/math_workspace_slicing_test.js`
- `node js/calculator_input_drafts_test.js`
- `node js/math_workspace/build/build.mjs --check`

Browser tests cannot run in your sandbox. Write them, say that they were not run, and leave them to the main session.

---

## Part B: the tutorials

All in `js/math_workspace_tutorial_catalog.js`, as one function like `meromorphicLessons()`. English only.
One main lesson and three postscripts with `parent: 'matrix'`. Place them after `young-lr` in the list.
Resources: `matrix`, and `slice` where a lattice is used.

Shared rules
- `state.keys.A` is the matrix. "Done" looks at the matrix or the result, never at which button was used.
- A·Modify may be closed or replaced (only one unpinned Modify exists). Every step that needs it recovers with the
  existing pattern: right-click / long-press the tile → Modify (`modifyGraph`, `editorCue`). Use one helper.
- The matrix display may be hidden behind another tab. Recover with `panelCue` / `openDiagramCue`.
- Steps with Compute follow the loop edit → stale → compute again, like the LR lesson.
- The bar must not cover the entries, the used controls or the result.
- Nothing scrolls by itself. Compute or the result can be out of view when two panels are open on the right: use the
  existing scroll cues.
- In step texts, `code` text that the user copies uses the existing copyable `<code>` rendering (now only for `PD[`).
  Generalise it with a flag instead of a second special prefix.

### B1. Main lesson `matrix`: "Enter a matrix"
Blurb: "Fill a matrix with a few clicks: symmetric, antisymmetric, a Jordan block, or pasted text."

| # | Instruction | Done | Done text |
|---|---|---|---|
| 1 | create a Matrix (`createObjectCue`) | A exists | "A starts as the 5 × 5 identity." |
| 2 | "Double-click A to open it." | display shown | – |
| 3 | "Copy `16 3 2 13; 5 10 11 8; 9 6 7 12; 4 15 14 1`, click an entry of A and paste." | A equals this matrix | "A takes the size of what you paste." |
| 4 | "Press ⚂ for random entries, then Sym." | A = Aᵀ and A has a nonzero entry off the diagonal | "Sym copies the upper half to the lower half." |
| 5 | "Press Asym." | A = −Aᵀ, A ≠ 0 | "Asym changes the signs below the diagonal and puts 0 on it." |
| 6 | "Press 0, then type 1 in row 1, column 2." | only that entry is nonzero, and it is 1 | "Cyc will repeat it." |
| 7 | "Press Cyc." | 4 × 4 Jordan block with eigenvalue 0 | "Cyc repeats the first row and column along the diagonals: a Jordan block." |

- Step 6 narrows its cue: first the 0 button, then the entry. If other entries are nonzero, it returns to 0.
- Step 3: typing the matrix by hand also counts.
- Result mode: the 4 × 4 Jordan block, display in the main area, A·Modify on the right.
  Result title: "A Jordan block in three clicks. ✨"  Instruction: "Change the top-left entry and press Cyc again."
  "Show me how" continues with steps 3–7.

### B2. Postscript `jordan-bruhat`: "Jordan form and Bruhat decomposition"
Starts from the Jordan block over ℂ. If the open workspace does not show it, use the usual "Reset to bring back the
example." hint.

| # | Instruction | Done | Done text |
|---|---|---|---|
| 1 | "Change the 0 in the bottom-left corner to 1." | that matrix | "Only one entry changed. What happens to the Jordan form?" |
| 2 | add Matrix Computation, choose Jordan decomposition, Compute (one step, the cue narrows) | current Jordan result | "One block became four different eigenvalues: −1, −i, i and 1." |
| 3 | "Choose Bruhat decomposition and press Compute." | current Bruhat result | "A = B₁ωB₂. A is a permutation matrix, so ω = A." |
| 4 | "Press ⚂, then Compute." | current Bruhat result, ω anti-diagonal | "Over ℂ, a random matrix almost always gives this anti-diagonal ω." |
| 5 | "Change the bottom-left entry to 0, then press Compute." | entry is 0, current Bruhat result | "With 0 in that corner, ω can no longer be anti-diagonal." |
| 6 | "Edit the ring R: choose Prime field and set Prime to 2." | R = 𝔽₂ | "⚠ These complex entries make no sense in 𝔽₂. New random entries will fix that." |
| 7 | "Press ⚂, then Compute." | A valid over 𝔽₂, current Bruhat result | see below |

- Step 4: if ω is not anti-diagonal (rare), the step is not done; say "A rare one! Press ⚂ and Compute again."
- Step 5: if the user presses ⚂ there and the corner is not 0, the cue returns to the corner.
- Step 7 is the point of the lesson: the panel gives both upper triangular matrices. Spotlight B₁, ω and B₂.
  Done text: "Here you see B₁ and B₂ too: both are upper triangular. Press ⚂ and Compute again: ω varies."
  If A is singular: "Here you see B₁ and B₂ too, both upper triangular. A is singular, so ω has a row of 0s. Try ⚂ again."
- In steps 4 and 5 (over ℂ) B₁ and B₂ are long decimals: mention only ω there.
- Do not explain minors.

### B3. Postscript `matrix-lattice`: "Invertible matrices as lattices"
| # | Instruction | Done |
|---|---|---|
| 0 | only if R has positive characteristic (`when`): "Edit R and set Type to Complex numbers." | R is ℂ, ℝ, ℚ or ℤ |
| 1 | "Copy `2 1; 1 4`, click an entry of A and paste." | A equals it |
| 2 | create a Lattice, then "Set Basis matrix to A." (this alone also sets Construction and Dimension; checked in the product) | lattice with that basis |
| 3 | open L beside A (`openPair` / `pairCue`) | both shown (or L shown when both do not fit) |
| 4 | "Tick A in Display options to see its columns." | A is drawn |
| 5 | "Change 4 to 1." | entries are integers and det A = ±1 |

- Done texts: 2 "The columns of A span L.", 3 "det A = 7: L contains 1 in 7 integer points.",
  4 "The two arrows are the columns of A.", 5 "det A = 1: now L is all of ℤ², and A⁻¹ has integer entries too."
  Compute the determinant from A; write −1 when it is −1.
- Step 5: for another determinant, say "det A = d. Try to reach 1 or −1."
- No new figure style.

### B4. Postscript `matrix-export`: "Compute with A in other software"
| # | Instruction | Done |
|---|---|---|
| 1 | "In Import / Export, set Export content to A." (expand the panel / choose the Export tab if needed) | exporter value is A |
| 2 | "Set Format to SageMath, Macaulay2 or Python." | one of the three |
| 3 | "Press Open in SageMathCell. It opens in a new tab." | the link was used (click, middle click or Enter) |
| 4 | tip (`tip: true`), after the user returns: see below | – |

- The lesson works for whatever matrix A is.
- Step 1 done text: "Any object can be exported here."; step 2: "This code defines A."
- Tip text by format, with the code copyable: "In SageMathCell, add the line `A*A` and press Evaluate." For Python
  `print(A*A)`; for Python over 𝔽ₚ `print((A*A).applyfunc(lambda x: x % p))`. Use the exported name, not always A.
- In tests, do not contact sagecell.sagemath.org: check the `href` and block the navigation.

### Tests for part B
- New `js/math_workspace_tutorial_matrix_ui_test.js`, modelled on `js/math_workspace_tutorial_meromorphic_ui_test.js`
  (real input; 1400x900, 1140x900, 1140x480, 820x1180, 390x740). For each step: entry, done, done → edited, Back.
  Paste with a real clipboard event. Screenshots to `implement_plan/ui_review_screens/2026-12-29-matrix-tutorial/`.
- Register the four lessons in `js/math_workspace_tutorial_input_test.js` and
  `js/math_workspace_tutorial_monkey_ui_test.js` where the other lessons are listed.
- Run `node js/math_workspace_tutorial_input_test.js` and every non-browser test affected. Browser tests are left to
  the main session.

---

## 返工

### Part A, main session (2026-12-29)
- Fixed: every matrix export threw, because the editor could not see `MathWorkspaceIO`. Added it to the shared modules in `build.mjs`.
- To fix after part B: Macaulay2 rejects `matrix kk {...}` (checked in SageMathCell). Write `matrix(kk, {...})` in the three places of the kernel copy and in the test. The live calculator has the same old bug and stays unchanged.
- Browser tests: `io_ui` and the matrix part of `linear_category_ui` pass. `linear_category_ui` (category drafts), `slicing_ui`, `root_system_ui` and `tooltips_ui` fail in the same way on the unchanged commit.

### Part B, main session (2026-12-29)
- Done: the Macaulay2 form above.
- Fixed: pasting over a matrix of the same size kept the old value of an edited, focused cell. The grid now commits the draft before it is replaced; `linear_category_ui` covers it.
- Fixed: Skip in the lattice lesson created a 4-dimensional lattice. It now sets dimension 2.
- Test only: the note selector matched the heading, a collapsed Import / Export card counted as open, and the ring step waited for the hidden Prime field. The matrix test accepts a lesson name after the viewport.
- Wording: "ω varies" instead of "ω changes", because two random matrices can give the same ω.
- Final checks: matrix lessons 6 × 4 lessons × 5 viewports, 120 of 120 passed; random-click runs passed with seeds 11, 23 and 37 (11 passed for the lattice after the Skip fix). `verma` fails at 360x640 ("result note clears picture") and 768x1024 ("step-7 control frames stay still") in the same way on the unchanged commit.

## Pending requirements (user feedback, collect first, do not implement yet)

1. Jordan/Bruhat lesson, all Matrix Computation steps (seen at step 2/7): do not dim parts of the panel. The whole block from Operation down to the end of the result (Operation, Result, Compute, Clear output, formula and all matrices) should be one bright area, instead of separate holes for Operation, Compute and J.
   - To agree: Result and Clear output then look usable, so they should also be clickable.

2. Postscript "Jordan form and Bruhat decomposition": rename it to common matrix operations and let the user pick the operation that interests them. Branching lesson: a simple operation gets few steps, a complex one more.
   - Decided by the user: the branch follows the user's own choice in the Operation select box, not buttons in the guide bar.
   - Facts: the select box offers A^T, A^{-1}, A^n, exp(A), rational canonical form, Jordan, Bruhat, QR, SVD, polar. The engine branches today only through buttons (`choices`, Knots lesson), but `advance()` already inserts the chosen steps and Back restores the list, so a step that returns its branch from the state is a small addition (a few lines, plus hiding the total in the "2/7" counter until the choice is made).
   - Idea: "Choose an operation and press Compute." Any operation counts. Every operation gets one line about its result; Jordan and Bruhat continue with more steps.
   - Decided by the user: start from a random matrix. When an operation has no result (for example no inverse), say why in one line and let the user press the dice again.
   - Ring, proposed by the user: the lesson's example starts over F_7; the user may change the ring at any time. My addition, to confirm: opened from "Enter a matrix", it keeps the ring the user chose there.
   - Facts for a random 4 x 4 matrix over F_7 (computed and sampled): invertible 84%, anti-diagonal omega 54%. Results are single digits 0 to 6.
   - To agree: the exact title; which operations get more than one line; what the lesson says when the chosen operation is not available over the ring (Jordan, QR, SVD, polar, exp over F_7); how the user picks another operation at the end.

3. Product, Matrix Computation panel (outside the tutorial too):
   - Empty space below "No computation yet.": `.matrix-result-scroll` has `min-height: 120px`. Remove it in the workspace. Action on Polynomial uses the same class.
   - The line above Operation ("Use compute to update the result.", also "Press Compute.") disappears on Compute, so everything below jumps up. Remove it there. `math_workspace_objects.js` already lets an editor show this prompt itself (`objectIO('compute-prompt', ...)`), so it can replace "No computation yet." in the output area, where nothing moves.

4. All matrix lessons, the matrix pane (seen at the lattice lesson, step 4/5):
   - Bright but blocked: the matrix is bright although a click answers "Not used in this step." Make it editable wherever it is bright. Affected steps: "Open A" in the main lesson, the ring steps, and lattice steps 2 (basis), 3 (open side by side) and 4 (columns).
   - Bright area too small: brighten the whole content of the Matrix Display pane (name, size and ring line, empty space), not just the grid. A ring around one entry or the grid stays where it marks what to click.
   - Consequence: lattice step 3 says "1 in 7 integer points" as fixed text. It must follow |det A|, with a plain line when A is not an invertible 2 x 2 integer matrix.

5. Main lesson "Enter a matrix": add two last steps about the base field. The ring is part of the matrix. The user chooses any ring; no type is prescribed.
   - Step 8: Edit the ring R and choose another Type. Step 9 (user's request): press the dice, so that the entries show the new ring; the Jordan block alone looks the same in every ring. Invite the user to press the dice again or change R again.
   - Random entries by type (from `randomEntryForType`): prime field 0 to p-1, integers -5 to 5, rationals like -3/7, rational functions like 2+3*t, number field like 1+2*a.
   - Editing R replaces A's Modify panel, and the dice is in A's panel. Step 9 therefore first shows how to open it again (right-click or long-press A, Modify), which the lesson has not needed before.
   - To agree: "done" for step 8 is any ring other than the one at the start of the step; the done text of step 9 names the ring.

6. Degenerate lattice, det A = 0 (seen at the lattice lesson, step 5/5, columns (2,1) and (2,1)):
   - Product: draw it in Projection / 2D Slice. L is the Z-span of the columns, here the points Z(2,1) on one line; for A = 0 only the origin. The arrows for the columns are drawn too.
   - Cause today: `math_workspace_slicing.js` rejects a singular basis ("Lattice basis must be invertible"), so the view counts as missing an input and draws nothing, not even the arrows. The message "F · incompatible" is a side effect; the frame is fine. The point search bounds the coefficients with the inverse of the basis.
   - Approach: for a singular basis, reduce the columns by integer column operations to r < n independent ones (all entries are fractions or decimals, so L is discrete) and search with those. Toric varieties, dual lattices and Voronoi cells still need an invertible basis and keep the check.
   - Lesson: at det A = 0 say that the columns are parallel, so L lies on one line, and then keep the goal 1 or -1. For A = 0: L is just the origin.
   - Related: item 4 (matrix stays editable in lattice steps 2 to 4) can also reach det A = 0.

7. Export lesson, format step (seen at step 2/3):
   - Bright area: one block from the Format select box to the end of the output, with Refresh, Copy, Download and Open in SageMathCell, all clickable (same rule as items 1 and 4).
   - The user chooses any format; SageMath, Macaulay2 and Python were only examples. Branch by the chosen format, like item 2.
   - Facts: a matrix offers Default (= JSON), JSON, LaTeX, python, mathematica, matlab, rows, SageMath, Macaulay2. Open in SageMathCell appears only for SageMath, Macaulay2 and python.
   - Branches, to agree: SageMath / Macaulay2 / Python: open in SageMathCell and compute (today's steps). LaTeX, Mathematica, MATLAB: Copy, one line where to paste it. Rows: Copy, and paste it into a cell of another matrix, as in the main lesson. JSON: Download or Copy; Import brings the matrix back.
   - "Default format" is already selected, so for JSON the step is done when the user presses Copy or Download.
   - Small product fix: the select box shows the raw ids python, mathematica, matlab; write Python, Mathematica, MATLAB.

## Plan v2 (written 2026-12-29 from items 1 to 7, waiting for the user's yes)

Checked in the product with a 4 x 4 matrix: over C all ten operations work. Over F_7 transpose, inverse, powers, rational canonical form and Bruhat work; exp, Jordan, QR, SVD and polar answer "not available over F_7. Try ...". Inverse of a singular matrix answers "The matrix is singular." After a failed Compute the previous operation's result stays on screen below the error.

### P. Product
- P1 Matrix Computation (item 3): no `min-height` on the output; the prompt line moves into the output area through `compute-prompt`; a failed Compute replaces the old result by the error message.
- P2 Projection / 2D Slice (item 6): draw a lattice whose basis is singular, from r < n reduced generators, with the column arrows. Toric varieties, dual lattices and Voronoi cells keep the invertibility check.
- P3 Export format names Python, Mathematica, MATLAB (item 7).

### T. Rule for all matrix lessons (items 1, 4, 7)
- The bright area is one whole block, and everything in it can be used: the content of the Matrix Display pane; the Matrix Computation block from Operation to the end of the result; the export block from Format to the end of the output.
- The green ring still marks only the one thing to click.

### L1. "Enter a matrix", 9 steps (item 5)
- Steps 1 to 7 as they are. Step 8: edit R and choose another Type (any). Step 9: open A's Modify again and press the dice; the done text names the ring and invites the user to try more.
- If entries become invalid after another ring change: "These entries make no sense in the new ring. Press the dice."

### L2. "Common matrix operations" (item 2), replaces "Jordan form and Bruhat decomposition"
- Start: a random 4 x 4 matrix over F_7. Opened from L1 it keeps the user's matrix and ring.
- Step 1: add Matrix Computation, choose any operation, press Compute. One line per operation. The user can go on choosing other operations in this same step.
- No result: singular, say so and ask for the dice; not available over the ring, "This needs C. Edit R, or choose another operation."
- Simple operations end here (Done). Jordan and Bruhat continue (Next):
  - Jordan: the random matrix gives four different eigenvalues; then build the Jordan block (0, one 1, Cyc) and compute again: one block.
  - Bruhat: read B1, omega, B2; then set the bottom-left entry to 0 and compute again: omega cannot be anti-diagonal; closing line: over C a random matrix almost always gives the anti-diagonal omega, over F_7 about half of them do.
- The closing note offers "Try another operation". The counter shows no total until the branch is known.
- Dropped: the separate C, then corner 0, then F_2 route with its warning step.

### L3. "Invertible matrices as lattices" (items 4, 6)
- The matrix can be edited in every step. Step 3 says "1 in |det A|"; det 0: the columns are parallel, so L lies on one line; A = 0: L is only the origin. The goal stays 1 or -1.
- The optional first step (ring) also appears for number fields and rational functions, because L1 lets the user choose them.

### L4. "Compute with A in other software" (item 7)
- Format step: any format. SageMath, Macaulay2, Python: SageMathCell steps as today. LaTeX, Mathematica, MATLAB: Copy and one line where to paste. Rows: Copy and paste into another matrix. JSON (default): Copy or Download; Import brings it back.

### Estimate
Product about 60 lines, guide engine about 5, lessons about 150 changed, plus tests. No new controls or styles.

---

# Round 2, implementation (approved by the user on 2026-12-29: do all of Plan v2, do not commit)

General: keep the code small, smallest change for the normal case, no new controls or styles, English copy only in lessons, reuse the existing helpers. Do not touch `web/database/archive`, classic pages, or the live calculators outside `js/math_workspace/`. Two coders work at the same time: Part R2-P owns the product files, Part R2-L owns `js/math_workspace_tutorial_catalog.js`, `js/math_workspace_tutorials.js` and the tutorial tests. Neither edits the other's files. The main session bumps the two tutorial script queries in the HTML files.

## Interface between the parts
`editor.objectIO('blocks')` of the Matrix Computation panel returns
- `{ operation, blocks: [{ title, entries }] }` for a result that belongs to the selected operation (as today),
- `{ operation, error }` with the displayed error text after a failed Compute, until an input or option changes,
- `null` otherwise.
Error texts stay as they are: "The matrix is singular." and "This operation is numerical/analytic and is not available over F_7. Try ...".

## Part R2-P: product
P1. Matrix Computation and Action on Polynomial (`linear_category_panels.mjs`, source copy of the matrix calculator)
- No empty space: drop the 120px `min-height` of `.matrix-result-scroll` in the workspace copy.
- Handle `objectIO('compute-prompt', { status, prompt })` as `object_panels.mjs` does: show the prompt in the output area instead of "No computation yet.". Uncomputed: "Press Compute."; stale: "Inputs changed — press Compute." (also for a changed option). An old result does not stay visible in these states. The line above Operation is then always empty, so nothing below it moves when the user presses Compute.
- A failed Compute shows only the error, not the previous result. Changing an input or option clears the error and shows the prompt.
- Return the `error` form of `blocks` described above.
P2. Degenerate lattice in Projection / 2D Slice (`math_workspace_slicing.js`, the slice adapter and its source copy)
- Only for lattices with construction Matrix asset (`matrix-object`): a singular n x n basis is allowed for the lattice itself and for the views that draw its points. L is the Z-span of the columns.
- Before the point search, reduce a singular basis by integer column operations (entries are decimals or fractions, so use a common denominator or a tolerance-safe Euclid) to r < n independent columns, and enumerate only integer combinations of those, with correct bounds for r columns. Examples: columns (2,1),(2,1) give Z(2,1); (4,2),(6,3) give Z(2,1) as well; the zero matrix gives only the origin. Each point is listed once.
- The other layers of the scene (the columns of A as arrows, the frame) are drawn as for an invertible basis, and the Frame box no longer says "incompatible".
- Everything that needs an invertible basis (characters and character lattices, toric varieties, fans, cones, dual lattices, Voronoi cells, any derived quantity that inverts the basis) keeps refusing a singular one with a clear message. Check the places that read a lattice parent, because the check at `math_workspace_slicing.js` line 580 is on the lattice itself.
- Invertible lattices keep their current points and speed.
P3. `math_workspace_objects.js`: format labels Python, Mathematica, MATLAB.
Build, records, tests: run `node js/math_workspace/build/build.mjs` and `--check`; bump the cache queries of the changed product scripts in `math_workspace.html`; extend the DIVERGENCE entry of 2026-12-29. Extend `math_workspace_slicing_test.js` (reduction, points once, zero matrix, refusal by Voronoi and characters), `math_workspace_linear_category_ui_test.js` (prompt place, no movement of the Compute button, error replaces result, `blocks` error form), `math_workspace_io_test.js` if it checks labels. Run the non-browser tests; browser tests cannot run in your sandbox.

## Part R2-L: lessons
L0. Bright area rule, all four lessons
- The matrix pane: the whole content of the Matrix Display pane is bright in every step in which it is visible, and the matrix can be edited in every such step (`workArea`, `unmasked` and `protect` agree). The green ring still marks the grid or one entry.
- Matrix Computation: one block, from Operation to the end of the output (the card body that holds them), all usable.
- A's Modify: the preset buttons are one block, all usable. R's Modify: Type and its fields are one block.
- Export lesson: the whole `#workspace-io-export-panel` is one block in every step, all usable.
- The bar must not cover these blocks' target or result; when a block is taller than the window, the target and the result count.
L1. `matrix`, now 9 steps. Steps 1 to 7 unchanged.
- Step 8: "Edit R and choose any other Type." Done: the ring differs from the one at the start of the step and is valid. Done text: "A is now over <ring>." with the same ring label as the Matrix Display header.
- Step 9: "Press ⚂." preceded by the existing cue to open A · Modify (it was replaced by R · Modify). Done: the entries changed since the start of the step and are valid. Done text: "Random entries of <ring>. Change R and press ⚂ again."
- If the entries are invalid in the current ring (⚠): "These entries make no sense in this ring. Press ⚂."
- Both steps are also in `walkthroughSteps`. Result mode stays the Jordan block. Blurb: "Fill a matrix with a few clicks: symmetric, antisymmetric, a Jordan block, or pasted text, over any ring."
L2. New `matrix-operations` "Common matrix operations", replaces `jordan-bruhat`. Remove the old lesson and its helpers that are no longer used.
- Example (its own `example`, not the parent's result): a random 4 x 4 matrix over F_7, Matrix Display and A · Modify open. Opened from the note of `matrix`, it keeps the user's matrix and ring; reset hint only when there is no square matrix.
- Engine: a step may have `branch(state)` returning the steps that follow it, evaluated when the user presses Next, inserted like a `choices` branch. The button says Next when the branch is not empty and Done otherwise; the counter shows no total while a `branch` step is still ahead or current; Back to that step allows another choice.
- Step 1: add Matrix Computation (existing cue), then "Choose any operation and press Compute." Every operation counts, and the user may go on with other operations in the same step. Done text by operation:
  - transpose "Row 1 of A is column 1 of Aᵀ."; inverse "Multiply it by A and you get the identity."; power "Change n and press Compute again."; exp "exp(A) is always invertible: its inverse is exp(−A)."; rcf "R needs no eigenvalues, so it exists over every field."
  - jordan, J diagonal: "J is diagonal, as for almost every complex matrix."; otherwise "J is not diagonal: an eigenvalue repeats."
  - bruhat "A = B₁ωB₂: B₁ and B₂ are upper triangular, and ω has at most one 1 in each row and column."
  - qr "Q is unitary and R is upper triangular."; svd "Σ holds the singular values of A."; polar "U is unitary and P is positive semidefinite."
- No result: singular: "A is singular, so it has no inverse. Press ⚂ and Compute again." (cue: ⚂ in A · Modify); not available over the ring: "This operation needs ℂ. Edit R, or choose another operation." (cue: the ring's Edit, then Type); ⚠ entries: the L1 line. The Computation block stays usable in all these cases. Any other error: "Read the message in the panel and try again."
- Branch after jordan: (a) "Press 0, type 1 in row 1, column 2, then press Cyc." Done: A is the n x n block with 1s just above the diagonal and 0s elsewhere. Done text "Now A is a single Jordan block." Reuse the preset step of L1. (b) "Press Compute." Done: a current Jordan result for that matrix, or for the same matrix with 1 in the bottom-left corner. Done text "One block: the only eigenvalue is 0. Change the bottom-left entry to 1 and press Compute again."; for the matrix with the corner 1: "Now all eigenvalues differ: they are the n-th roots of unity." with the actual n ("4th").
- Branch after bruhat: (a) "Change the bottom-left entry to 0, then press Compute." Done: that entry is 0 and the Bruhat result is current. Done text "With 0 in that corner, ω cannot be anti-diagonal." (b) "Press ⚂, then Compute." Done: new entries and a current Bruhat result. Done text over F_p: "Over 𝔽ₚ about N% of random matrices give the anti-diagonal ω. Over ℂ almost all do." with N = round(100 (1 − 1/p)^n) and the actual p; otherwise "Over an infinite field, almost every matrix gives the anti-diagonal ω."
- `finishedTitle` in the style of Knots, `restartTitle` "Try another operation".
L3. `matrix-lattice`
- The matrix is editable in every step. The optional ring step appears for every ring other than ℂ, ℝ, ℚ, ℤ.
- Step 3 done text by det A for an integer 2 x 2 matrix: |det| > 1 "det A = d: L contains 1 in |d| integer points."; |det| = 1 "det A = d: L is all of ℤ²."; det 0 "det A = 0: the columns are parallel, so L lies on one line."; A = 0 "A = 0: L is only the origin."; otherwise "Use a 2 × 2 matrix of integers."
- Step 5 while not done: the det 0 or A = 0 line followed by "Try to reach 1 or −1."; other values as today.
L4. `matrix-export`
- Step 2: "Choose any format." Done: a format other than Default is chosen, or the user pressed Copy or Download. Done text: code formats "This code defines A." (with the exported name); LaTeX "This is A in LaTeX."; Rows "One line for each row of A."; JSON "This text holds all of A. Import brings it back." JSON has no further steps.
- Branch: SageMath, Macaulay2, Python: today's SageMathCell step and tip. LaTeX, Mathematica, MATLAB, Rows: one step "Press Copy." Done: Copy was pressed. Done text "Paste it into your LaTeX document." / "Paste it into Mathematica." / "Paste it into MATLAB." / "Click an entry of another matrix and paste it there."
Tests: update `math_workspace_tutorial_input_test.js`, `math_workspace_tutorial_matrix_ui_test.js` (new flows in all five sizes: simple operation, singular inverse, unavailable operation with ring change, Jordan and Bruhat branches, Back into another branch, det 0, every export branch, editing the matrix in lattice steps 2 to 4, the bright blocks), the monkey list and the catalogue order in the Verma test. Keep the matrix UI test splittable by viewport and lesson, and each job under about 60 seconds. Run the non-browser tests; browser tests cannot run in your sandbox.

## 返工, round 2 (main session, 2026-12-29)
Fixed by the main session after reading both parts and running the browser tests:
- Product: the Action on Polynomial panel was always empty, also before this task: its card is marked `data-card-advanced`, which the calculator page hides by default. `__showCard` drops the mark.
- Product: the Add panel list was placed as if it were 120px high. With the button near the bottom of a phone screen its lower half was outside the screen and could not be scrolled into view. `openCardPicker` uses the real height.
- Engine: creating an object while R · Modify was open ended the guide ("This step could not be completed"): a bright area given only by coordinates was passed to `modal.contains`.
- Lessons: step 1 of `matrix` keeps its old bar position on a phone. The Display options step lights R's fields as one block. In the lattice and export lessons A's and R's Modify controls work but stay dim, and so does R's Edit button in the operations lesson until it is needed.
- Tests: Enter needs `text: '\r'` to press a button; click the entry before writing to the clipboard; a failure prints the page's console errors.

Checks at the end of round 2 (nothing committed):
- PASS: the four lessons 6 rounds x 5 window sizes (120 of 120); random clicks with seeds 11, 23, 37 for each lesson; all other tutorial UI tests; objects, io, slicing, input drafts, character, panel picker, narrow layout, drag, empty main; build check.
- FAIL, the same on the unchanged HEAD: `linear_category_ui` (category draft part), `slicing_ui` line 876, `root_system_ui`, `tooltips_ui`, `principal_assets_ui` line 98.

---

# Round 3, pending requirements (user feedback, collect first, do not implement yet)

1. **Paste step (`matrix` step 3, walkthrough 1/7; also `matrix-lattice` step 1): the presets and Rows x Cols are bright, but this step is not about them.** "让用户改 preset 不是这一步的目标".
   - Light only the Matrix Display pane in this step. The paste sets the size by itself.
   - Same rule for the other matrix steps: the preset block is bright only when the step's text names a preset. Today it is also bright in `matrix` steps 2 and 8 and in the operations steps that only choose and compute.
   - Decided by the user: "暗的地方就不能点". Bright means usable, dim means blocked with the usual hint, in all four lessons. This takes back the round 2 exception: the dim presets, ring fields and Edit button in the lattice, export and operations lessons are blocked too, so `workArea` and `unmasked` are the same areas. A control that a step's text or cue asks for (for example Edit after "This operation needs ℂ", or "Change R and press ⚂ again") is bright and usable in that state.
2. **Product: move rows x cols from A · Modify to Matrix Display, like the Young diagram panel** (user asks whether this is better; my view: yes).
   - Facts: the Young view shows `λ = (3,1) | rows 5 × cols 5` at the top right of the picture; its Modify has Name, Type, Rows, Clear, Transpose. Matrix Display already has a header line with the name on the left and `4 × 4 · Complex numbers ℂ` as text on the right, and the entries are already edited there.
   - Proposal: header `A | rows [4] × cols [4] · Complex numbers ℂ`, same controls and style as Young. The plain text `4 × 4` disappears, because the two fields show it. For a constructed matrix (not editable) it stays text.
   - Difference to know: in the Young view the size is only the board; for a matrix it is part of the object, so a smaller size cuts entries.
   - A · Modify then has Name, Construction, Coefficient ring, Preset. `Clear` fills the matrix with 0, the same as preset `0`. Decided by the user: remove `Clear`.
   - Where it is used: `mountObjectSurfaces({modify:[...]})` and the `matrix-view` branch in `build/editors/linear_category_panels.mjs`; tests that read the size fields in Modify; the paste step's `workArea`.
3. **Product: a Modify panel opened from inside another Modify panel must not replace it** (seen in `matrix`, walkthrough 6/7: Edit R replaces A · Modify).
   - History: on 2026-12-26 the user decided this for creating ("新建不顶掉 Modify吧"). It is implemented for `+` and New (`options.created` in `open()`, `js/math_workspace_objects.js`): the new object is created and its Modify does not open. The `Edit` buttons of the reference rows were not part of that change and still replace the panel (`unpinnedSidePeers` in `move()`).
   - Proposal: `Edit` in a Modify panel opens the other object's Modify directly below it, and the first one stays. A Modify opened from anywhere else (Assets, context menu) replaces the unpinned ones as today, so the side column stays short. Decided by the user: at most these two, i.e. Edit in L · Modify, then Edit in A · Modify shows A and R, and L goes.
   - Lessons get shorter: `matrix` step 9 no longer has to teach how to reopen A · Modify; the Jordan branch of `matrix-operations` no longer needs "Open the Assets tab to find A". Check the other lessons that explain a replaced Modify (Verma, tensor products).
   - The presets are also bright in this step; covered by item 1.
4. **Product: remove the line "Field" in R · Modify** ("没必要，让UI冗余了").
   - It comes from `MathWorkspaceRings.classification` and has only two real values: "Field" for every type except the integers, and "Integral domain · not a field" for the integers. It looks like a label whose value is missing.
   - Remove the line for all types. Operations that need a field already say so themselves ("This operation requires a field.").
5. **Product: write finite fields as 𝔽, not GF** (user: "用数学系的符号而不是编程语言符号", asked for `\mathbb{F}_{p^n}`; my suggestion GF(pⁿ) is dropped).
   - `fieldLabel` in `js/math_workspace_objects.js` is the one source: GF(7) becomes 𝔽₇, GF(7^2) becomes 𝔽₄₉ (q = pⁿ worked out, `MathWorkspacePlaces.subscript`). This covers Matrix Display, the menus "R = …", Assets and the lesson texts. Type option: "Prime field 𝔽ₚ".
   - Exported code keeps `GF(7)`: that is SageMath syntax.
   - Limit, checked in Chrome 156: a native select option drops markup, `𝔽<sub>p<sup>n</sup></sub>` shows as "𝔽pn", and Unicode has no superscript inside a subscript, so the generic Type option cannot show 𝔽_{p^n}. Decided by the user: "Finite extension of 𝔽ₚ" (not "Finite field 𝔽ₚⁿ", which reads as (𝔽ₚ)ⁿ).
   - Tests with GF: `tutorial_input_test` (doneText "A is now over GF(7)."), `tutorial_matrix_ui_test` (ringName GF(2), GF(7)). Check that no saved data or comparison uses the label.
6. **Product: R · Modify offers Types that no matrix can use** (user, with R = Function field: "这个 type 既然没用为啥还出现？").
   - Facts: two of the nine Types are refused by every matrix (`js/math_workspace_slicing.js`, "This coefficient ring is preserved, but the matrix engine does not yet support its arithmetic."): `function-field` and `finite-extension`, the one whose option text was settled in item 5. They are not useless elsewhere: a Field extension over 𝔽_q(t) uses a function field as base for the ramification computation, and q = pⁿ comes from a finite extension as its constant field. The list is long because one Ring asset serves every use.
   - Direction given by the user: "或许当用户使用这些域时推荐它们用 sagemath？没有必要对已经完备的理论加代码". So: no 𝔽_{p^n} or function field arithmetic in the matrix engine. The two Types stay in the list, and a matrix over such a ring recommends SageMath instead of the warning. (This replaces my proposal to hide them.)
   - Facts, tried in the browser with A over GF(7^2): Matrix Display loses the entries and shows only the warning; Export of A writes the same warning into the output for every format except JSON, SageMath included (`exportText`, "Needs repair"). So today a recommendation alone sends the user away without A.
   - Proposal: Matrix Display says in one line "Matrices over 𝔽₄₉ are not computed here. Use SageMath." with the existing link "Open in SageMathCell" next to it, holding the ring and the entries: `F.<a> = GF(49)` / `A = matrix(F, [[1, 2], [3, 4]])`; function field over 𝔽₇: `K.<t> = FunctionField(GF(7))`. About 15 lines, no arithmetic. No ⚠ and no "Needs repair", because nothing is broken. Decided by the user: with this link ("带上 A").
   - `matrix` step 8 ("choose any other Type"): if the user picks one of the two, the step shows this sentence and asks for another Type, because step 9 (⚂) needs entries. It already does so with "Choose a Type supported by Matrix Display."; only the wording changes.
   - Leave the function field's own fields alone: "Algebraic generator" and "Algebraic relation" are used by Ring Display, button "Ramification of the defining extension".
   - Postponed by the user until a ramification lesson exists ("分歧（ramification）计算之后做相关教程再处理"), do not touch now: a new function field gets the constant field ℚ, but the ramification computation needs a finite one (`structures.extensionInput`), so the default could be 𝔽ₚ. Also, the warning says the same sentence twice ("…; A: …").
7. **Export lesson, format Rows: "Click an entry of another matrix and paste it there." is not understandable** ("不知道是在干啥"; given while the implementation was running).
   - Why: it is the last text of the lesson, it asks for an action, but no other matrix exists, the rest of the page is dim, and it does not say what the action is good for. It also breaks our rule that a text names only objects that exist.
   - Decided by the user: "another matrix" stays unclear in any wording, so after Copy the text is `You can paste it anywhere now.` The Copy step stays.
8. **Lattice lesson step 2, "Open the Assets tab to find L.": dragging the Assets tab into the canvas (split view) gives the same result, but the lesson blocks it.** Our rule: accept every equivalent product path.
   - Cause (not the lit area: the tab is bright): `js/math_workspace_tutorials.js` accepted `workspace-tab-drop` only in steps whose cue names a pane (`dropPane`).
   - Done: a drop of the highlighted tab on any pane is accepted when the cue names none. This holds for every lesson that asks to open a tab. A drop into the sidebar is still refused.

**Note for round 3: keep the edits another session made on top of this work (2026-12-29, uncommitted).** Mosaic Diagram default name M instead of D (`js/math_workspace.js`; lesson texts and `s.keys.M` in the catalog); the divisor on a Graph is shown as D instead of E (`build/editors/mosaic_panels.mjs`, `sources/js/higher_dimensional_slice_explorer.js`); new Meromorphic function icon (`js/math_workspace_asset_icons.js`); expected texts in the tutorial_input, knots, tropical, tropical_ui, tropical_jacobian and meromorphic_ui tests. Cache queries are now `20261229-names-1` for math_workspace.js, tutorial_catalog, asset_icons and native_editors: bump from there.

---

# Round 3, implementation (user: "现在先修代码"; items 1 to 6 above, no commit)

Two parts with separate files, done at the same time. Common rules: read CLAUDE.md/AGENTS.md of `web/database`; smallest
solution for the normal case, no code for rare details; no new visual styles; do not commit, do not switch branches; never touch
`archive/` or `*_classic.html`; keep all uncommitted edits, also those of the other session (note above); write no file of the other part.

## R3-P: product (all files except the lesson files of R3-L)

**P1. Size fields in Matrix Display (item 2).** `build/editors/linear_category_panels.mjs`.
- `matrix-view`: header like the Young view, right-aligned on one line that may wrap: `A | rows [4] × cols [4] · Complex numbers ℂ`.
  Move the original `.canvas-size-inline` node (it keeps its listeners and its own divider line, as in Young) and use the Young look and font for it.
- Build the header once and update its text in `apply`. Today `apply` replaces the header, which would destroy a focused size field.
- For a constructed matrix hide the fields and show the text `4 × 4 · …` as today.
- A size change must be saved, redraw the grid, and survive undo exactly as it did from Modify. Smaller sizes still cut entries.
- `matrix-input` shows neither the size fields nor Clear: Name, Construction, Coefficient ring, Preset. Leave the standalone calculator source alone.

**P2. Edit inside a Modify panel keeps that panel (item 3).** `js/math_workspace_objects.js` (`referenceControl`, `open`, `reveal`, `move`), `modifyAsset` in `js/math_workspace.js` if needed.
- `Edit` in the reference rows of a Modify panel that is unpinned in the side column: the other Modify opens directly below it and the first stays. This holds for every kind, not only rings.
- At most two: L, then Edit A, then Edit R leaves A and R.
- A Modify opened from anywhere else replaces all unpinned ones as today. Pinned panels, main-canvas panels and restored workspaces behave as today.
- The matrix's own `+` for the ring (`actions.create`) opens the new Modify without `created: true`; it must follow the rule of the other `+` buttons (new ring created and bound, no Modify opened, A stays).
- Suggested: an `owner` panel in the options of `open`/`reveal`, which `move` leaves out of the peers and uses as position.

**P3. No line "Field" in R · Modify (item 4).** Remove `panel.ringClassification`. Ring Display keeps its "Structure" row.

**P4. 𝔽 instead of GF (item 5).** `fieldLabel`: `𝔽₇`; `𝔽₄₉` for 7², with pⁿ worked out as a BigInt. Type options `Prime field 𝔽ₚ` and `Finite extension of 𝔽ₚ`. Exported code keeps `GF(7)`.
  `fieldLabel` and `coefficientTypes` may move to `js/math_workspace_rings.js` (loaded before slicing) if P5 needs them there; `MathWorkspaceObjects.fieldLabel` must stay available.

**P5. A matrix over 𝔽_{pⁿ} or a function field recommends SageMath (item 6).** No arithmetic for these rings.
- One predicate in `rings.js` for the two Types (`function-field`, `finite-extension`) instead of the list in `slicing.js`; export it for the lessons as `MathWorkspaceRings.matrixUnsupported(data)`.
- Matrix Display, Matrix Computation and Action on Polynomial show the sentence `Matrices over 𝔽₄₉ are not computed here. Use SageMath.` in normal text colour, and Matrix Display has the link `Open in SageMathCell` after it (class and target as in Import / Export, same URL form).
- No ⚠ and no "Needs repair" for A itself: not in the panel text, the panel title badge, or its tile in Assets. A stays not computable (`valid: false`), so nothing tries to compute with it, and an object that depends on A (a lattice) still reports the problem.
  Suggested: `diagnostics.analyze` marks a result whose only issue is this one on the asset itself, and `messages()` returns nothing for it.
- Export of A to SageMath gives the same code; the other text formats show the sentence instead of "Needs repair". JSON as today.
- Code (names through `casName`, entries only if every entry matches `/^[\w\s+\-*\/^().]+$/`, blank = 0; otherwise the sentence without a link):
  - 𝔽_{pⁿ}: `F.<a> = GF(49)` / `A = matrix(F, [[1, 2], [3, 4]])`
  - function field, constant field k = `QQ`, `RR`, `CC`, `GF(7)` or `GF(49, 'a')`; any other constant field: no link.
    One variable: `K.<t> = FunctionField(k)`. Several: `S.<t1, t2> = k[]` / `K = S.fraction_field()`.
    With a relation (one variable only): then `T.<u> = K[]` / `L.<u> = K.extension(u^2 - 3)`. Several variables and a relation: no link.
- The warning no longer repeats its sentence.

**Build and tests.** `node js/math_workspace/build/build.mjs`, then `--check`; DIVERGENCE only if a source copy changed; bump the cache queries of every changed file in `math_workspace.html` (for example `20261229-matrix-3`).
Update the tests whose expectations change (`linear_category_ui` lines 174-176, `rings_ui` line 20) and add short tests: size fields in Matrix Display (type, tab away, focus kept, constructed matrix), Edit chain L, A, R and a Modify opened from Assets afterwards, `+` for the ring, labels 𝔽₇ and 𝔽₄₉, sentence + link + export code for one 𝔽_{pⁿ} and one function field.
Run: `rings_test`, `rings_ui`, `objects_test`, `objects_ui`, `io_test`, `io_ui`, `slicing_test`, `diagnostics_ui`, `repair_inputs_ui`, `panel_picker_ui`, `linear_category_ui`, `character_ui`, `calculator_input_drafts_test`, `calculator_input_drafts_ui`. Known failures on unchanged HEAD: category draft part of `linear_category_ui` (`'' !== 'daily '`), `slicing_ui` line 876, `root_system_ui`, `tooltips_ui`, `principal_assets_ui` line 98. Do not run the tutorial UI tests.
Report to `implement_plan/tasks/2026-12-29-matrix-tutorial.md.report-r3p.md`.

## R3-L: lessons (only `js/math_workspace_tutorial_catalog.js`, `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_matrix_ui_test.js`)

**L1. Bright = usable, dim = blocked, and only what the step is about (item 1).** In `matrixLessons()` `workArea` and `unmasked` are the same areas in every step (`ringArea` keeps its mask form, which lights the space between its rows). Remove `mayUseRing`, the `blocks(s)`-but-dim cases in the lattice and export lessons, and the size fields in `paste`.

| Step | Bright and usable |
|---|---|
| Open A, paste | Matrix Display |
| preset steps, `buildBlock` | Matrix Display, presets |
| `ringStep`, `latticeRing` | Matrix Display, R's fields, Edit while R is closed |
| `randomStep` | Matrix Display, presets, R's fields, Edit while R is closed (its done text says "Change R and press ⚂ again") |
| calculation steps | Matrix Display, Matrix Computation, R's fields if R · Modify is open |
| last Bruhat step | as calculation, plus presets (pressing ⚂ again is the point) |
| Set Basis matrix to A | Matrix Display, Assets as today, the Basis matrix select |
| lattice picture, columns, goal ±1 | Matrix Display, the lattice picture and its Display options row, the two tabs when they do not fit side by side |
| export steps | Matrix Display, the Export panel |

In every step also the block that the current text asks for: the whole preset block when the cue is ⚂ or a preset, Edit when the cue is Edit. One shared helper that looks at the step's own cue element, not a list per step.
A click on a dim place gives the usual hint. The bar still covers no bright block (`protect`, `priority` as today).

**L2. Rings.** `unsupported(s)` uses `MathWorkspaceRings.matrixUnsupported(field(s))`. Its cue: `SageMath handles this ring. Here, choose another Type.` (on R's Type).

**L3. A · Modify stays when Edit opens R (P2).** `editorCue` keeps its fallback for a panel the user closed. Remove code that existed only because R · Modify replaced A · Modify, if any.

**L4. Labels.** Expected texts `GF(7)` become `𝔽₇` (`A is now over 𝔽₇.`).

**Tests.** `tutorial_input_test`; adapt `tutorial_matrix_ui_test` (it types into `#matrix-rows` and `#matrix-cols` in Modify, reopens A · Modify after Edit, compares ring names, checks lit areas). Add: in the paste step the presets are dim and a click on one changes nothing and shows the hint; in each step every lit block takes clicks and A's dim presets do not. The UI test needs R3-P, so write it against this spec, run only `node js/math_workspace_tutorial_input_test.js`, and say what is not run.
Report to `implement_plan/tasks/2026-12-29-matrix-tutorial.md.report-r3l.md`.

# Round 3, acceptance (2026-12-29)

Fixed by the main session after the hand-back, all small:
- A · Modify: no empty band around Preset. The SageMathCell link in a panel message looks like the one in Import / Export.
- Tab in `cols` commits the size, then moves to the first entry (the grid is rebuilt when the field is left).
- A dropped tab counts as opening it (item 8). `math_workspace_tutorials.js`, one rule for all lessons.
- Lattice lesson, step 2: only the Basis matrix row is lit once L · Modify is open. Assets is dimmed there and the bar no longer covers the row.
- Lattice lesson, step 3: the text says "the Matrix Display tab", which is what the tab is called.
- Result notes and errors write 𝔽₇, B₁, ω (workspace copy only).

Checked: offline tests pass (`rings`, `objects`, `io`, `slicing`, `diagnostics`, `structures`, `tutorial_input`, `calculator_input_drafts`),
`build.mjs --check` passes. In the built-in browser: the lattice lesson with real clicks and keys; the main, operations (Bruhat) and
export (Rows) lessons with some steps skipped or set by script.
NOT run: every Edge-based UI test, product and tutorial. Edge does not start in Codex's sandbox and its request to leave the sandbox
was refused. Not run in SageMath: the generated code.

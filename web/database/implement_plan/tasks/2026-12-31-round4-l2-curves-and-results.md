# Round 4, lesson part 2: stable curves, and a result for every lesson (H15, H18, H19, H21, end of H6)

The reasons and the user's words stand in `implement_plan/tasks/2026-12-30-feedback-round4.md`, sections H15, H18, H19, H21 and the lines about results in H6. Read them, `AGENTS.md` and `implement_plan/math_workspace_tutorial_principles.md` first.
The panel Boundary Divisors has been changed already (part B, `2026-12-31-round4-b-divisors.md` and its report): a click only chooses a tile; the button `[data-degeneration-add]` (`Add as G₂` / `Open G₂`) creates.

Rules: smallest solution; reuse helpers of the catalog; delete code that becomes unused; keep the line endings of each file. You have no browser; do not run `build.mjs`.
Texts name the result or the mathematics, one short line, never advice. A frame means "click here". Nothing moves when a step completes.
Files: `js/math_workspace_tutorial_catalog.js` (only `stableCurveLessons` and the four lessons of section 3), `js/math_workspace_tutorial_stable_curves_ui_test.js`, `js/math_workspace_tutorial_matrix_ui_test.js`, `js/math_workspace_tutorial_knots_ui_test.js`, `js/math_workspace_tutorial_verma_ui_test.js` (list of lessons), `js/math_workspace_tutorial_input_test.js`.

## 1. "Degenerations of stable curves"
Steps: `make`, `two`, `add`, then three equal steps. Each: `Click a graph.` (frame round the grid), then `Press Add as G₂.` (frame round the button, its real text). Done when the panel stands on a graph with one edge more than at the start of the step.
Done texts, with the real names of the graph before and the new one, and the real dimensions:
`G₂ is a degeneration of G. Its moduli space is a divisor in that of G: dimension 3 → 2.` and so on to `… dimension 1 → 0.`
The step `end` and `other` go away, `again` with everything that only served it too (`inFamily`, `ends`, `pairs` if unused). The done text of `add` stays. Blurb: `Degenerate a curve of genus 2 one node at a time: each time a divisor in the moduli space before.`
The result stays; its walkthrough is the last step.

## 2. "Marked points"
Steps: g = 0 and n = 5; Boundary Divisors; one step for a divisor (`Click a graph.` / button; done text `G₂ is a divisor: the points split into 2 + 3.` with the real name); one step `This divisor has 3 boundary points. Click one.` / button, done text `Three spheres in a chain: a point of 𝓜̄₀,₅. It lies on 2 of the 10 divisors.` The step `again(true)` goes away.
Result as agreed with the user: the divisor 12 | 345. Main area G₂ with the views Graph and Surface, side Boundary Divisors of G₂. `resultTitle: '𝓜̄₀,₅ has 10 boundary divisors and 15 boundary points. ✨'`, `resultInstruction: 'Each divisor contains 3 of the points, each point lies on 2 divisors.'`, `keepInstruction`; the walkthrough is the last step. The form is that of the result of "Degenerations of stable curves".

In both lessons the view buttons Graph, Surface, Curve of every bright picture can be used in every step and never complete a step (except `two`, which asks for Surface).

## 3. A result for the four lessons without one
Every lesson of the map gets `Show me the result`. Same form as in the lessons beside them; the result is what the lesson reaches, prepared through the API, without typing; the walkthrough goes on with one natural last step.
- `matrix-operations`: a random invertible 4 × 4 matrix over 𝔽₇ with its Bruhat decomposition computed, both upper triangular matrices visible. The lesson's choice of the operation stays for the guide.
- `matrix-lattice`: A = (2 1; 0 2) over ℤ or as the lesson has it, picture of A and of L side by side; the title uses the text for the determinant that exists (`det A = 4: L contains 1 in 4 integer points.`).
- `matrix-export`: A and Import / Export with the text for the software that the lesson takes first.
- `knot-pd`: the knot that the lesson enters, K beside its PD code.
Titles: one line that names the mathematics; list them in the report.
Add to `js/math_workspace_tutorial_input_test.js`: every entry of the catalogue has a result (`result` or `example.result`), so that no new lesson forgets it.

## Tests
- Adapt the UI tests named above (the main session runs them): walk both lessons with real clicks; choose a tile too early and check that the text still fits; press Surface and Curve in the middle of a step; open the result of each of the lessons.
- Run: `node --check`, `node js/math_workspace_tutorial_input_test.js`.

## Report
Files changed, tests with results, lines added and removed, all new texts, open issues.

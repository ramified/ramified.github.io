# Postscripts "Tensor products" and "Plethysm" (APPROVED 2026-12-26, implement)

Pictures in `implement_plan/ui_review_screens/2026-12-26-tensor-products/`: `fillings.png` (current: one weight, where its number comes from; `ways.png` with the parallelogram was refused), `buttons.png` (current: buttons and diagram row), `square.png` (taking V(2, 0) away). Earlier ideas, dropped: `plethysm.png` (small clickable diagram), `steps.png`, `why.png`.

## Decided by the user, 2026-12-26
1. χ remembers its expression: "表达式本身比算出来啥更重要".
2. "Why these pieces" is worth showing in the picture, but it must be clear.
3. The small example is linked with S² and Λ²: the user can compare and discover V ⊗ V = S²V ⊕ Λ²V, and see how "why these pieces" gives it.
4. Terms show the dimension of each V(a, b), faintly, in every decomposition, not only in the lessons.
5. The end is plethysm: what it is, when it is a symmetric or exterior power, and the input.
6. No small Young diagram in Modify (takes too much room): "杨图应该来自assets的拖动或者标准添加". Buttons for S² and Λ², which are used most, and for V^{⊗n}, which is also used often.
7. χ always keeps the product or S_λ(…) that was written: "用户记下公式很麻烦，不会想再输一遍的". The same for every expression: "不含的也不应该丢".
8. The lesson explains how to compute each character by hand: "说不定你可以固定一个weight然后解释这个weight的dimension从哪里来". The arrows are clear; "order does not count" and the parallelogram were not, "而且这个不能解释之后的S_{\lambta}是怎么算的". So one picture for all: each way is a path, and for S, Λ and S_λ a filled diagram (user: "这确实清楚不少").
10. The order a < b < c is a free choice, and the user must be told so before the first filling: "这个不讲清楚之后就无法搞懂Young diagram的填充规则". The first examples show the vectors b ⊗ c + c ⊗ b and b ⊗ c − c ⊗ b.
9. A click on a weight changes χ directly, and this fits rule 7: "事实上这是在换表达式里第一个含formal weight的term".

## Product
- **Expression.** χ stores the text of the formula line and the Young diagrams it uses. Terms, picture and dimensions are computed from it, again after a change of the Lie type or of a diagram. "Write in V | M" changes the list only. A weight that does not fit the new rank gives a message and the expression stays, so a detour through a higher rank no longer loses χ.
- **The structure of the expression changes in the formula line only.** Terms has "Save as new" only; "Save" goes.
- **A click on a weight changes one weight in the expression**: the V(…) or M(…) at the cursor while the formula is edited, otherwise the first one. V(1, 2) → V(2, 0); V(1, 0)^⊗2 → V(2, 0)^⊗2; S_λ(V(1, 0)) → S_λ(V(2, 0)); V(1, 2) ⊗ V(1, 0) → V(2, 0) ⊗ V(1, 0). An empty χ becomes V(…). Everything else stays. Right click still appends "− V(…)" at the end.
- Approved with it ("Modify 关着也能点权"): this needs no open panel, so it also works while χ · Modify is closed; the corner note then reads "χ = V(2, 0)". The note "χ · Modify is closed. Open it" goes. If several characters are in the picture and none is open, the first one with a weight there changes, as now.
- **One weight, where its number comes from.** Rest the mouse on a weight, or hold it on a touch screen (about 0.4 s). For ⊗, ⊗ⁿ, Sⁿ, Λⁿ and S_λ (the outermost operation) the picture draws each way to reach the weight as a path of arrows with letters a, b, c, … for the weight vectors used. ⊗ writes the way as b ⊗ c; Sⁿ, Λⁿ and S_λ write it as the diagram filled with the letters, rows in order, columns strictly in order. The number of ways is the dimension. S² and Λ² also write the vector: b ⊗ c + c ⊗ b, b ⊗ c − c ⊗ b. Beside every filled diagram stands the chosen order, small and muted: a < b < c. The weight stays chosen, also when the operation changes, until another one is chosen or χ gets another weight. Passing over weights does nothing, and a hold is not a click. At most 12 ways are drawn, the count is always complete. No drawing for a plain V or M.
- **Grammar.** V(…), M(…), whole numbers, + −, ⊗ (typed `*`), brackets, Sⁿ( ), Λⁿ( ), …^⊗n, S_λ( ). At least one factor of a product finite; the powers and S_λ of a finite sum of irreducibles. Every Lie type. Time limit and message as now.
- **Buttons.** First row V( ) M( ) + − ⊗, second row Sⁿ Λⁿ ⊗ⁿ S_λ. The four of the second row act on the term at the cursor, start with n = 2 and replace each other: V(1, 0)^⊗2 → S²(V(1, 0)) → Λ²(V(1, 0)). n stays when the operation changes, and it is selected, so typing 3 gives the cube.
- **S_λ.** λ is a Young diagram from Assets. Drag it onto the formula line, or press S_λ and use the usual reference row "Diagram [λ · Partition (2, 1)] + Edit", which looks and works like "Lie type" and is there only while the formula has an S_λ. One row for each diagram used. When λ changes, χ follows.
- **Dimensions.** "dim 6" after V(2, 0), small and muted; none for M. By Weyl's formula, which the slice engine has.
- Estimate: 165 lines of product code: expression, grammar and buttons 45, diagram reference 10, mathematics 30, dimensions 5, ways 30, lessons 45.

## Effect on the finished lessons
None: "Click the dashed circle" still changes V(1, 2) with one click.

## Lesson "Tensor products" (parent `irreducible`, in Numbers), 6 steps
1. Click (1, 0). "Three weights, once each."
2. Click the formula, press ⊗ⁿ. "Add two of them: nine sums, on six weights."
3. "Call the weights a, b, c in any order. Rest on (-1, 0)." (touch: "Hold (-1, 0).") "Two paths: b ⊗ c and c ⊗ b."
4. Press Sⁿ. "Swap the factors: only b ⊗ c + c ⊗ b stays the same."
5. Press Λⁿ. "Only b ⊗ c − c ⊗ b changes sign. b ⊗ b − b ⊗ b = 0."
6. Press ⊗ⁿ, untick V(2, 0). "2 = 1 + 1, 1 = 1 + 0: V ⊗ V is S²V plus Λ²V. ✨" (what is left is V(0, 1), the picture of step 5)

## Lesson "Plethysm" (parent `irreducible`), 5 steps
1. Click (1, 0), click the formula, press ⊗ⁿ, type 3. "27 = 10 + 2·8 + 1. Where do these come from?"
2. Press Sⁿ, then Λⁿ. "The 10 is symmetric, the 1 is exterior. What is the 8?"
3. Press S_λ. "Sⁿ is a row, Λⁿ a column. λ = (2, 1) gives the 8."
4. "Fix any order, here a < b < c. Rest the mouse on (0, 0)." "Rows in order, columns strictly in order: two fillings."
5. Click (2, 0). "Three pieces, 70 = 35 + 27 + 8: this is plethysm. ✨"

Changed by the main session after stage 1 (the user is asleep, to be reported): the button S_λ now makes λ = (2, 1) by itself and the Diagram row appears, so the step "make a Young diagram and drag it onto the formula" is no longer needed. Going through Assets would close χ · Modify (one Modify at a time) and take six actions. Dragging is named on the result card instead.

The panels "Plethysm Decomposition" and "Schur Functor" of the Young diagrams stay as they are.

## Checked (independent script, A2)
Ways: (-1, 0): 2, 1, 1 for ⊗², S², Λ²; (-2, 2): 1, 1, 0; for V(1,0), V(2,0) and V(1,1) at every weight ⊗² = S² + Λ² and ⊗³ = S³ + 2·S[2,1] + Λ³.
V(1,0)⊗V(1,0) = V(2,0)+V(0,1); V(1,0)^⊗3 = V(3,0)+2V(1,1)+V(0,0); S[2], S[1,1], S[3], S[2,1], S[1,1,1] of V(1,0) = V(2,0), V(0,1), V(3,0), V(1,1), V(0,0); S[2,1]V(2,0) = V(4,1)+V(2,2)+V(1,1); S[2]V(2,0) = V(4,0)+V(0,2); S[2]V(1,1) = V(2,2)+V(1,1)+V(0,0); S[2,1]V(1,1) = V(4,1)+V(1,4)+2V(2,2)+V(3,0)+V(0,3)+3V(1,1); V(1,2)⊗V(1,0) = V(2,2)+V(0,3)+V(1,1); V(1,2)⊗V(1,1) = V(2,3)+V(0,4)+V(3,1)+2V(1,2)+V(2,0)+V(0,1).

The border strip rule of section 3 was checked against direct counting of semistandard fillings for [2], [1,1], [3], [2,1], [1,1,1], [2,2], [3,1] in A2 (V(1,0), V(2,0)), A3 (V(1,0,0)), B2 (V(0,1)) and G2 (dimension 7). For the tests: A3 S²V(1,0,0) = V(2,0,0), Λ² = V(0,1,0); B2 S²V(0,1) = V(0,2), Λ² = V(1,0)+V(0,0); G2, the V of dimension 7: S² = 27 + 1, Λ² = 14 + 7.

The number of fillings at each weight is the same for every order of the basis vectors (checked for all 6 orders of V(1, 0) with the seven shapes above, and 30 orders of V(2, 0) with [2,1]).

# Implementation

**Two stages.**
- Stage 1, sections 1–4: DONE and accepted (Edge, 1280x720 and 390x740; 196 expressions in 9 Lie types agree with an independent program). After it the main session changed: Terms sorted by dimension, the button label S with a real subscript, `chi()` and `oneTermCue()` in the catalogue ("Leave only one V( ) in the formula.").
- **Stage 2 (now):** section 5 (ways, letters, filled diagrams) and section 6 (the two lessons).

Everything is in `web/database`. Read `AGENTS.md`, `implement_plan/input_editing_principles.md` and `implement_plan/math_workspace_tutorial_principles.md` first. The working tree holds much finished, uncommitted work: change only what is named here, revert nothing, commit nothing, delete no file. Never touch `archive`, `assets/`, the standalone calculators, or generated files by hand (`js/math_workspace_editors/*`, `js/math_workspace_native_editors_v8.js`, `js/math_workspace_native_manifest.js` come from `node js/build_math_workspace_native_editors.mjs`).

The Character object has never been committed or published, so there are no old files: change the data model, keep no compatibility code.

## 1. Data
`character.data = {ambientDimension, lattice, expression, diagrams, basis, shown}`; the stored `terms` go.
- `expression`: the text of the formula line, as typed, with only the symbols made uniform (`*` → ⊗, `-` → −, `S3(` and `S^3(` → S³(, single spaces). `''` is the empty character (shown as 0).
- `diagrams`: keys of the Young diagrams used; in the stored text `S_{i}(` means `diagrams[i]`. The formula line shows and accepts the present name, `S_λ(`, so a renamed λ stays right. Declare it in `references()` of `js/math_workspace_slicing.js` (`many`), so that dependencies, deletion, import, export and new ids follow the usual path.
- `basis`: 'V' or 'M', what "Write in" shows.
- `shown`: what the picture shows differently from χ: `{'V2,0': {on, coefficient}}`. It becomes `{}` whenever `expression` or `basis` changes.

## 2. Parser (`js/math_workspace_slicing.js`, replaces `parseCharacter` in objects)
Recursive descent, gives a small tree or an error text as now. Sum with whole-number factors; product ⊗; postfix `^⊗n`; atoms V(…), M(…), ( … ), Sⁿ( ), Λⁿ( ), S_name( ). `Sⁿ` is the partition [n], `Λⁿ` is [1,…,1]. n from 1 to 12. Keep start and end of each node: the buttons and the click on a weight need them. Error texts as now ("Write it like …", "A2 needs 2 numbers in V( ).", "V(λ) needs a dominant weight."); unknown name: "No Young diagram ν."; an unfinished text is a legitimate draft (see the editing principles).

## 3. Mathematics (`higher_dimensional_slice_explorer.js`, next to `characterMath`)
One value: a sum of V's and M's (map weight → coefficient).
- One operation is enough: for a finite f with weights ν of multiplicity f(ν), `act(k, f, x)` = Σ f(ν) · (x moved by kν). V(μ + kν) is reflected at the walls through −ρ (0 on a wall, a sign for each reflection), M(μ + kν) is taken as it is. The weights of f come from Freudenthal and the Weyl orbits, which exist.
- f ⊗ x = act(1, f, x). At least one factor finite, else "A product of two Verma modules has infinitely many terms.".
- S_λ(f) by n · s_λ(f) = Σ_k Σ_μ (−1)^height · act(k, f, s_μ(f)), over all border strips λ/μ of length k (with beta numbers: one of them goes down by k to a free place; the sign counts the ones it passes), s_∅ = V(0). One row and one column are Sⁿ and Λⁿ: no separate code. Memo by μ within one evaluation. f must be finite: "S and Λ need a finite sum of irreducibles.". Partitions with at most 12 boxes.
- Time limit 1.2 s and safe integers as now, message "This expression is too large.".
- Result: terms in V (or in M if they are no finite sum of V's), each V with its dimension (`weylDimensionDynkin`).
`slicing.characterTerms(asset, assets)` gives `{tree, terms, note}` with `basis` and `shown` applied, with a small memo; `materialize` gives this to the picture. The Terms list, the picture, "Save as new" and the lessons all use it. So χ follows a change of the Lie type and of a diagram by itself; a weight that does not fit the rank gives the note and no terms, and the expression stays.

## 4. Formula line and Terms (`js/math_workspace_objects.js`)
- Buttons, first row V( ) M( ) + − ⊗, second row Sⁿ Λⁿ ⊗ⁿ S_λ. A second-row button acts on the smallest node at the cursor: if that is already the inside of, or itself, one of these four operations, it replaces the operation and keeps n (S_λ has no n; back from S_λ gives 2); otherwise it wraps the node, n = 2. Then the exponent is selected. In an empty place it inserts the operation with V( ) and the cursor inside.
- S_λ button: takes the first diagram of χ, else the first Young diagram in Assets, else a new one with rows 2, 1. The usual reference row ("Diagram", like "Lie type", with + and Edit) appears for each diagram in use, by `referenceControl`; a drop on the formula line does the same as the button with that diagram. Edit and + open its Modify in the side column, as for the Lie type.
- A click on a weight (`pickWeight`) works without an open panel. While the formula is edited: as now where the text wants a term (empty V( ), after an operator); inside a V( ) or M( ): that one; else the first V( ) or M( ) of the expression. Not edited: the first; an empty χ becomes V(…). Note in the corner: "χ = V(2, 0)" when no Modify of χ is open, else the orbit note as now. Remove "… · Modify is closed." and "Open it" with their code and tests. Right click appends "− V(…)" as now.
- The button "Save" goes. "Save as new" writes the shown terms as the expression of the new object.
- "Write in V | M" sets `basis` only. The formula line does not change.
- Terms: "dim 6" after each V(…), small and muted (`--muted`), no new colour. Not for M.
- Ctrl+Z takes back the last change of the expression, as now.

## 5. One weight, where its number comes from (slice engine)
Mouse at rest on a weight for 0.4 s, or a finger held 0.4 s without moving (the release is then no click). Stored as the asked weight of that χ in the view state, not in the asset. It stays until another weight is asked, χ gets another weight by a click, or the operation at the top is no longer ⊗, ⊗ⁿ, Sⁿ, Λⁿ, S_λ.
- Ways: one search for all. The weight vectors of the inside (each weight as often as its multiplicity) in a fixed order, highest first, are put into boxes, depth first. ⊗ and ⊗ⁿ: no condition. Sⁿ, Λⁿ, S_λ: along a row not smaller, down a column larger. For A ⊗ B the first box takes a vector of A, the second one of B. At most 12 ways found, bounded number of steps.
- Drawing: each way a path of arrows from 0, the boxes read row by row, a letter at each arrow; colours alternate between two existing ones, not the red-brown of ω. While ways are drawn the arrows ω₁, ω₂ are not. End the last arrow at the circle; numbers and letters stay readable, also when a path runs straight on.
- In the lower left corner, in the colour of its path: "b ⊗ c" or the small filled diagram for each way, then the dimension, as in `fillings.png`; what does not fit in the row becomes "…". For exactly two boxes in one row or one column the vector follows the diagram: "b ⊗ c + c ⊗ b", "b ⊗ c − c ⊗ b", "b ⊗ b". At the right end "a < b < c" (the letters shown) in `--muted`, only with diagrams. The letters belong to the vectors of the ways shown, from a on. No way: "0"; for Λ² at a weight 2x the diagram with x twice, crossed out, and "b ⊗ b − b ⊗ b = 0", as in the picture.

## 6. Lessons (`js/math_workspace_tutorial_catalog.js`)
The two lessons above, ordinary tutorials with `parent: irreducible.id`, after `vermaTutorial` in the list, ids `tensor-products` and `plethysm`. Reuse what is there (`weightCue`, `oneV`, `chi`, `oneTermCue`, `vermaSlider`, `pressNumbers`, `pictureConclusion`, `withTerms`, …); keep every step and text of the finished lessons.
- They need Numbers. From the card the picture may still show Dots: then the first cue is the existing one that leads to Numbers. The start from the catalogue is the parent's result with Numbers already on.
- A step with several actions shows one cue after the other, chosen from the state (formula not being edited → "Click the formula."; the button not visible → the formula again; …). Any equal way counts: typed text, buttons, a dragged diagram, another name than λ. `done` looks at χ (its tree and weight), not at the way there. If the user has made something else, the cue leads back in one line ("Leave only one V( ) in the formula." is an example); no silent reset, no dead end.
- The lit area always contains the picture and the formula block (formula line, buttons, Terms, Diagram row). What the step needs must work: the formula, the buttons, the ticks, resting and holding.
- "Rest the mouse on" with a mouse, "Hold" with touch. The dashed circle marks the weight, as in the finished steps, and goes when the step is done. The same for "Click (1, 0)".
- `perform` and Back as in the finished lessons, including the asked weight.
- Blurbs: "Multiply V(1, 0) by itself and split the result into S² and Λ²." and "Apply S_λ to V(2, 0) and split the result into irreducibles."
- "Show me the result": Tensor products: V(1, 0)^⊗2 with the ways to (-1, 0), title "Two paths, so dimension 2. ✨", line "Rest the mouse on another weight to see its paths." (touch: "Hold another weight …"). Plethysm: S_λ(V(2, 0)) with λ = (2, 1), title "S_λ(V(2, 0)) has three pieces. ✨", line "Drag any Young diagram onto the formula to try it." (touch: "Choose another diagram in χ · Modify to try it.").
- "Show me how": Tensor products: steps 4–6. Plethysm: "Click (1, 0)." with the text of step 3, then steps 4 and 5.
- One line per text, at most about 56 characters.
- The card of the main lesson now has four postscripts. If they do not fit in one row they may wrap; no new style.

## Limits
Stage 1 took 236 lines. Stage 2 net at most 140 lines of product code: ways 60, lessons 80. Fewer is better. No abstraction for later, no compatibility code, no special case where a rule above covers it. If a limit does not hold, say why in the report; never compress lines to fit.
Bump `?v=` of every script changed in stage 2 to `20261226-tensor-2` in `math_workspace.html` (tutorial files also in `math_workspace_tutorials.html`).

## Tests
Node: every sum under "Checked" above, both by terms and by dimension; the ways (a, b, c the weights of V(1, 0) from the highest on): (-1, 0) has bc, cb | bc | bc for ⊗², S², Λ²; (-2, 2) has bb | bb | none; (0, 0) has 6 | 1 | 1 | 2 (ab/c, ac/b) for ⊗³, S³, Λ³, S[2,1]; the number of ways equals the dimension at every weight for V(1, 1), where (0, 0) has two vectors; V(1, 0) ⊗ M(0, 0) in A2; S² and Λ² of V(1, 0, 0) in A3, of V(0, 1) in B2 and G2 (dimension and S² + Λ² = ⊗²); parser: precedence, brackets, `*`, S3, names, errors, drafts; `shown` and `basis`; import and export with new ids; rename and change of λ; A2 → A3 → A2 keeps the expression.
Browser: `js/math_workspace_character_ui_test.js` and `js/math_workspace_tutorial_verma_ui_test.js` (`--lesson=tensor-products|plethysm` too), monkey accepts the new ids. Update the tests that state the old rules.
Run in your sandbox what works there; Edge does not start, I run the browser tests in Edge.
Report: `implement_plan/tasks/2026-12-26-tensor-products.md.report.md`: what changed, net lines per part, what was run, what was not, open points.

# Two postscripts to the Verma tutorial

Status: part A (Weyl chambers) APPROVED, specification `2026-12-25-weyl-chambers.md`; part B (tensor products) comes later. Names: the Verma card is called "Verma modules", its postscripts "Weyl chambers" and "Tensor products", as lines inside that card. User: "接下来我想做这个教程的2个后记教程": (1) the object: tensor products, symmetric powers, exterior powers and what Young diagrams give in general ("你可以总结一下给我"); (2) Weyl chambers.
Picture: `implement_plan/ui_review_screens/2026-12-25-postscripts/chambers.png` (left real, the other two are sketches).

## What exists
- `weyl` (Weyl chambers) is a kind; it can be shown in one picture with χ. Its colours lie over the numbers; its walls go through 0 only. It is not offered in the Objects row of χ (planned for "later" in `2026-12-25-verma-tutorial.md`).
- The Young panel "Schur Functor" already decomposes S_μ(V(λ)) for every finite Lie type (`decomposeSchurFunctorFiniteType`, Adams operations and highest-weight peeling, in `double_young_diagram.js`). Not connected to χ. A tensor product V(λ) ⊗ V(μ) exists only for GL_n (Littlewood–Richardson).

## A. Weyl chambers: why these six?
Continues from the finished Verma tutorial (or from its result card).
1. Tick W in Objects: three walls through 0, six chambers; the numbers of V(1, 2) are symmetric.
2. Click a weight in another chamber: the same V, one highest weight for each orbit (exists: a click uses the dominant weight).
3. Press M: the six starts are not symmetric in these walls.
4. "Walls through 0 | −ρ": choose −ρ. One start in each chamber; the sign changes with every wall crossed.
5. Why −ρ: tick only M(1, 2) and −M(−3, 4). Along α₁ the weights of V(1, 2) from (1, 2) stop at the mirror image in the wall through 0; the next one is the first to remove, the mirror image in the wall through −ρ.
Product work: W of the same g in the Objects row (hidden default asset), the choice 0 | −ρ, colours under the numbers.

## B. New representations from old
Idea of the user, 2026-12-25 (not approved): write the product in the formula line of χ, "χ = V(1, 0) ⊗ V(1, 0)", see `2026-12-25-display-options.md`. Then no separate object and no references to χ₁ and χ₂ are needed.
Two operations cover everything: the product χ₁ ⊗ χ₂ and the Schur functor S_μ(χ) with a Young diagram μ (one row = symmetric power, one column = exterior power). In the asset model χ₃ refers to its ingredients (χ₁ and χ₂, or χ and μ); its terms are computed, not editable; "Write in V | M" works as for every χ.
Limits: S_μ needs a finite sum of irreducibles; a product needs at least one finite factor (M ⊗ M is an infinite sum of Verma modules).
Checked examples in A2 (independent script; dimensions in brackets):
- V(1,0) ⊗ V(1,0) = V(2,0) + V(0,1) (9 = 6 + 3); S² = V(2,0), Λ² = V(0,1); S_(2,1) = V(1,1); V(1,0)^⊗3 = S³ + 2 S_(2,1) + Λ³ (27 = 10 + 2·8 + 1).
- V(1,1): S² = V(2,2) + V(1,1) + V(0,0) (36), Λ² = V(3,0) + V(0,3) + V(1,1) (28), S_(2,1) = V(4,1) + V(1,4) + 2V(2,2) + V(3,0) + V(0,3) + 3V(1,1) (168).
- V(2,0): S² = V(4,0) + V(0,2) (21).
- V(0,1) ⊗ V(1,1) = V(1,2) + V(2,0) + V(0,1) (24 = 15 + 6 + 3): shift (0,1) by the eight weights of V(1,1); four stay dominant, three lie on a wall through −ρ, one is reflected to −V(0,1). Links B to A.
Steps: χ₁ = V(1,0); product with itself; S² and Λ² as one row and one column; the diagram (2,1); then χ₁ = V(1,1), where each diagram splits further; write the result in M.

## Open
- Order: A first is suggested (less product work, answers the question the Verma tutorial leaves open, and B's last example needs it).
- Dual V* = V(−w₀λ) as a third small operation: only if wanted.

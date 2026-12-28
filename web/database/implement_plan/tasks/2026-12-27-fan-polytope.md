# The polytope of a fan, and a P² lesson that uses it

User (2026-12-27): "多面体作为对象 / 从 Σ 建多面体 P，用现有视图显示，各维通用", then "先试试看吧" and "教程的新步骤也做，我对着教程验收".
Reason: the lesson explained orbits with x₁, [0 : 0 : 1] and a determinant. Users do not know what xᵢ is, and the knowledge
was only in the lesson's text, so another toric variety stayed unreadable. The product must show it; the lesson only
teaches what to click. Read `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md` and
`implement_plan/input_editing_principles.md` first. Earlier specs: `2026-12-27-toric-picture.md`, `2026-12-27-toric-tutorial.md`.

## Mathematics (one rule for every dimension)

Σ is complete with primitive rays uᵢ, and P has an integer aᵢ for each ray (default 1).
P = { m : ⟨m, uᵢ⟩ ≥ −aᵢ for all i }.
- The corner of a maximal cone σ is the m with ⟨m, uᵢ⟩ = −aᵢ for every ρᵢ in σ. If σ has more than n rays, all must agree.
- P matches Σ exactly if ⟨m_σ, uᵢ⟩ > −aᵢ for every maximal σ and every ρᵢ not in σ. Otherwise there is an issue, see below.
- The face of a cone τ is the convex hull of the corners m_σ with σ ⊇ τ. So a maximal cone is a corner, a cone of
  dimension n − 1 an edge, a ray a facet, the origin all of P.
The fan analysis already lists the maximal cones that contain each face; no vertex enumeration is needed.
Checked by hand with all aᵢ = 1: P², P(1,1,2), P³, P(1,1,1,2), P⁴, (P¹)³ work. Hirzebruch F₃ (rays (1,0), (0,1), (−1,3), (0,−1))
fails with 1, 1, 1, 1 and works with 2, 1, 2, 1.

## A. Product

1. **Type**: a third polytope type `fan-polytope`, label `Polytope of a fan`, data `{ambientDimension, fan, coefficients}`.
   `fan` is a reference like the fan of a toric variety; the dimension comes from the fan ("from Σ"). `coefficients` is a list of
   integers; if its length is not the number of rays, all are 1. Export and import must keep both.
2. **Create**: a button `Create polytope` next to `Create toric variety` in Σ · Modify (fans only; both buttons in one row if an
   existing row class does it). It creates P and nothing else: Σ · Modify stays open and in place (user: "新建不顶掉 Modify").
3. **P · Modify**: Type, Fan, Dimension (derived) and one text field `Coefficients` that shows `1, 1, 1`. It is a draft-aware
   field; it commits when it holds one integer per ray; otherwise, on commit, one line: `Enter 3 whole numbers, one for each ray.`
4. **Picture**: P is an ordinary object of Projection / 2D Slice with the usual rows and options. Projection draws corners and
   edges; Slice cuts P with the halfspaces (`exactPolytopeSlice`). Each corner has the color of its cone in Σ
   (`WEYL_CHAMBER_COLORS`, same index as the fan) with a thin outline. Labels are on by default: each facet carries its ρᵢ just outside its middle, no
   other labels (not `s0`, `v_1`).
5. **Linked selection**: P shares the chosen face with its fan and with every other view of either (`toricKey` in
   `math_workspace_objects.js` already maps an object with `data.fan` to the fan). The chosen face of P is drawn gold like in the
   fan: corner, edge, or the filled hull of its projected corners; in Slice, the slice of that face.
   Clicking works in P too: a corner or an edge in the projection; in Slice the point decides: the rays whose inequality is an
   equality there (within the click tolerance) give the cone, none gives the origin. The smallest face of P wins. A click
   outside P clears the choice, like in the fan. The line under the picture is the same sentence as in the fan.
6. **Issues**, in the place where the scene reports its other issues, and P is not drawn:
   - fan not complete: `This polytope needs a complete fan.`
   - no match: `These coefficients do not fit the fan. Change them in P · Modify.` (with the object's name)

## B. Lesson `toric` (replaces the present steps)

No xᵢ, no homogeneous coordinates, no determinant. Delete the code, texts, math patterns and tests that only served them.

**Show me the result**: Σ on the left, P on the right (`showSplit`, like plethysm), Σ · Modify in the side area. All of P².
Title `A cone gives a corner of P, a ray a side. ✨`, instruction `Click a cone, a ray or the origin.`
"Show me how" is steps 6 and 7. Blurb on the card: `Click a cone of a fan and see which part of the polytope it gives.`

**Guide me**:

| # | cue | when done |
|---|---|---|
| 1 | shared `createStep` | `Σ is a fan: cones that fit together. Press Next.` |
| 2 | `Set Dimension to 2.` | `This is the fan of the projective plane P². Press Next.` |
| 3 | `Press Create polytope.` | `P is the polytope of Σ. Press Next.` |
| 4 | shared `openStep` for Σ | `Σ is open. Press Next.` |
| 5 | `Double-click P to open it.` then `dragTab`: Σ onto the left pane | `Σ and P, side by side. Press Next.` |
| 6 | `Click a cone of Σ and watch P.`, then `Now click a ray.`, then `Now click the origin.` | `A cone gives a corner of P, a ray a side, the origin all of P. Press Next.` |
| 7 | `Set fan preset to weighted P(1,1,2).`, then `One corner is now singular. Find its cone.` | `This is the singular corner. ✨` |

- Step 6: any order is right; the cue names the first kind that is still missing (cone, ray, origin). Clicks in P count as well.
  Only clicks made in this step count. The dashed circle appears only for the origin and leaves when it is clicked.
- Step 7, wrong corner: `This corner is smooth. Try another cone.`
- Both pictures are lit and usable in steps 6 and 7 and the bar covers neither.
- `P` and `Σ` are typeset where the other lessons typeset them. If the user has another object named P, use the real names.
- If two views do not fit (phone), step 5 ends when P is open with `P is open in its own tab. Press Next.`; steps 6 and 7 work on
  Σ with the existing "Select the Σ tab" cue, and the P tab stays usable so that the user can look at it.
- `finishedTitle`: `Now you can read a fan. ✨`
- Reuse `openStep`, `dragTab`, `panelCue`, `sceneLesson`. If P needs its own scene parts, call `sceneLesson` for it.

## Files, size, tests

Sources as in the previous specs, plus `js/math_workspace_slicing.js` and `js/math_workspace_objects.js`; generated files only
through the build. Never touch the standalone calculators, `archive` or `assets/`. The tree has uncommitted work: keep it,
commit nothing. Bump the cache query of every hand-written file you change, in both html pages.
Aim: product about 120 lines, lesson about the same length as now. General rule instead of special cases; no code for rare cases.

- `js/math_workspace_slicing_test.js`: corners, edges and faces for the examples above, both F₃ cases, an incomplete fan, coefficient lists of
  the wrong length, export and import.
- `js/math_workspace_slicing_ui_test.js --toric`: click a cone, ray and origin in Σ and see the gold part of P; click corner, side and inside of P and see Σ;
  the same for P³ (projection corner and edge, slice side); issues; the coefficients field with real keystrokes.
- `js/math_workspace_tutorial_toric_ui_test.js` and the toric part of `js/math_workspace_tutorial_input_test.js`: rewrite for the new steps, same
  options as now, both sizes, Back at every step, step 6 in a random order and with clicks in P. One size under 100 seconds.
- Your sandbox cannot start a browser: write the browser tests, run the node tests and the build with `--check`.

Report: files, net lines (product / lesson / tests), what you left out, test output.

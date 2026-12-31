Implemented the six-step **Auslander–Reiten quiver** lesson and optional layout tip. The marked diagram stays usable, missing vertices are named dynamically, and vectors no longer receive tutorial frames.

### Files changed

| File | Added / removed |
|---|---:|
| `js/math_workspace_tutorial_catalog.js` | +69 / −47 |
| `js/math_workspace_tutorial_ar_quiver_ui_test.js` | +221 / −89 |
| `js/math_workspace_tutorial_input_test.js` | +120 / −20 |
| **Total** | **+410 / −156** |

Existing edits and line endings were preserved.

### Tests

- `node --check` passed for all three files.
- `node js/math_workspace_tutorial_input_test.js` passed all 41 checks.
- Whitespace checks passed.

<details>
<summary>Lesson text in order</summary>

1. **Create** — Click New object, then choose Dynkin. → Press Edit in the Lie type row. → Choose a type, such as D₄. → Δ has type D₄.
2. **Open** — Click Add panel, then tick Starting Function / AR Quiver. → Tick AR quiver. → Each vector is an indecomposable representation. Dashed arrows are the Auslander–Reiten translation τ.
3. **Optional tip** — Press ↗ to give the picture more room. → Click Single view, or close Assets. → More room for the quiver.
4. **Read** — Press Add panel and choose Marked Dynkin diagram. → Each number stands where its vertex stands in Δ.
5. **One** — Open Display options. → Set Coordinates to One vertex. → Click another vertex. → Coordinate 2 is dim Hom(P(2), M), the starting function of P(2), the first vector in row 2.
6. **Together** — Set Coordinates to Several vertices. → Click vertices 1, 2 and 4. → Click vertices 1 and 4. → Click vertex 4. → Every coordinate is one starting function.
7. **Reverse** — Click an arrow between two vertices. → The starting functions keep their shape. Only their starts P(i) move.

**Result** — Every coordinate is one starting function. → Set Coordinates to One vertex and reverse an arrow again: one pattern, only moved.

Conditional text includes “Choose A, D or E.”, “Choose a larger rank, up to 8.”, “Tick Dynkin diagram.” and “Scroll down to see P(2).” Vertex numbers, direction, dashed-arrow explanations and touch instructions adapt to the current picture.

</details>

**Removal pass** — Removed obsolete checkbox instructions and vector frames. No new tutorial buttons were added.

**Open issues** — Browser verification and screenshots remain pending for the main session, as specified. The browser test was updated but not executed. No bundle build was run.
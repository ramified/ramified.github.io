Implemented the six-lesson update. Removed both curve-search steps, added one degeneration per step, enabled the picture controls, and added five result previews with one-step walkthroughs.

### Files changed

| File under `js/` | Added | Removed |
|---|---:|---:|
| `math_workspace_tutorial_catalog.js` | 109 | 131 |
| `math_workspace_tutorial_stable_curves_ui_test.js` | 96 | 73 |
| `math_workspace_tutorial_matrix_ui_test.js` | 55 | 1 |
| `math_workspace_tutorial_knots_ui_test.js` | 21 | 0 |
| `math_workspace_tutorial_verma_ui_test.js` | 5 | 4 |
| `math_workspace_tutorial_input_test.js` | 139 | 61 |
| **Total** | **425** | **270** |

Original line endings preserved.

### New result titles

- **Marked points** — 𝓜̄₀,₅ has 10 boundary divisors and 15 boundary points. ✨
- **Matrix operations** — A = B₁ωB₂ is a Bruhat decomposition over 𝔽₇.
- **Matrix lattice** — det A = 4: L contains 1 in 4 integer points.
- **Matrix export** — The Jordan block A in SageMath.
- **Knot PD** — The trefoil knot in PD code.

The curve instructions, completion sentences, blurb and marked-point result explanation use the specified wording, with live graph names, dimensions and Add/Open labels. The knot walkthrough ends with “This is the trefoil knot.”

### Tests

- `node --check` — **passed all six files**.
- `node js/math_workspace_tutorial_input_test.js` — **41 checks passed**, including all 30 marked-divisor paths and rejection of a singular matrix over 𝔽₇.
- Whitespace checks — **passed**.

### Open issues

Browser tests and screenshots remain for the main session, as specified. No bundle rebuild was run. The three sheaf postscripts still have example-only results pending the separate L3 task.
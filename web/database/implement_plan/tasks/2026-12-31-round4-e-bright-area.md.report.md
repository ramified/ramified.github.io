Implemented H10 in the shared tutorial engine. Nearby bright areas now merge within each panel, include the ring margin, and allow interaction in newly lit gaps.

### Files changed

| File | Added | Removed |
|---|---:|---:|
| `js/math_workspace_tutorials.js` | 71 | 7 |
| `js/math_workspace_tutorial_input_test.js` | 67 | 1 |
| `implement_plan/math_workspace_tutorial_principles.md` | 2 | 0 |
| **Total** | **140** | **8** |

Counts exclude pre-existing edits. Original line endings are preserved.

### Tests

- `node --check js/math_workspace_tutorials.js` — **PASS**
- `node js/math_workspace_tutorial_input_test.js` — **PASS**, all 41 checks
- Additional 2,000 randomized geometry cases — **PASS**
- `git diff --check` — **PASS**

### Affected lessons

Catalog review identified these main candidates for same-panel joins, depending on layout and visibility.

| Lesson | Steps |
|---|---|
| AR quiver | 1 |
| Weyl group symmetry | 3 |
| Tropical polynomial | 3, 6, 8 |
| Tropical Jacobian | 6–9 |
| Dual cones | 6–7 |
| Affine charts | 2–5 |
| Tensor products | 3–4 |
| Plethysm | 6–9 |
| Zeros and poles | 5 |

Other lessons can gain ring clearance or lose redundant nested mask rectangles. No buttons or instructional copy were added or removed.

**Open issues:** Browser verification and before/after screenshots remain outstanding because the task specifies a browser-free environment. The affected-step list is based on catalog inspection.
Implemented H12 and H14. Only **AR quiver** remains outside folded Display options. Starting-function clicks now select one vertex, and marked vertices use the requested light teal fill.

### Files changed

| File | Added / removed |
|---|---:|
| `js/math_workspace/build/editors/root_system_panels.mjs` | +8 / −11 |
| `js/math_workspace/sources/js/dynkin_diagram_calculator.js` | +29 / −58 |
| `js/math_workspace/sources/dynkin_diagram_calculator.html` | +21 / −10 |
| `js/math_workspace_root_system_ui_test.js` | +69 / −2 |
| `js/math_workspace_dynkin_icons_ui_test.js` | +8 / −0 |
| `js/dynkin_diagram_calculator_test.js` | +38 / −1 |
| **Total** | **+173 / −82** |

Counts exclude pre-existing edits. Original line endings were preserved.

### Tests

All passed.

- `node --check` on all five changed JS/MJS files
- `node js/dynkin_diagram_calculator_test.js`
- `node js/math_workspace_objects_test.js`
- `node js/math_workspace_assets_test.js`
- Additional source integration check and `git diff --check`

### Removal pass and open issues

Removed the header and transpose buttons and merged the coordinate checkboxes. Retired IDs are `dynkin-starting-toggle-header`, `dynkin-starting-transpose`, and `dynkin-ar-hide-unselected`. `dynkin-multi-select` remains in the Marked Dynkin diagram only.

Reviewed Vertex Data and Parabolic Subalgebra. Both retain their existing selection behavior.

**Main session:** Rebuild the bundle, update the AR lesson and math-rendering test selectors, and run both updated browser tests. Verify folded options, resizing, saved/copied choices, and vertex colors. The build and browser checks were intentionally left to the main session as specified.
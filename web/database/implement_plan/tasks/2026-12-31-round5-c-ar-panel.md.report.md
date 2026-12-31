Implemented all three sections. No commits or workspace build.

| Section | Changes | Lines +/− |
|---|---|---:|
| I7 | Moved AR quiver into Display options and removed the separate row and divider. | +11/−6 |
| I8 | Used CSS Grid to fit the picture to the available canvas height, with a 180px minimum. | +84/−0 |
| I11 | Increased column spacing for long vectors and corrected arrow clearance and hit detection. | +38/−17 |

**Files changed**

- `css/math_workspace.css`
- `js/math_workspace/build/editors/root_system_panels.mjs`
- `js/math_workspace/sources/dynkin_diagram_calculator.html`
- `js/math_workspace/sources/js/dynkin_diagram_calculator.js`
- `js/dynkin_diagram_calculator_test.js`
- The four specified workspace UI tests for root systems, Lie display, degenerate Lie types, and math rendering.

**Tests passed**

- `node --check` on all seven changed scripts.
- `node js/dynkin_diagram_calculator_test.js`
- `node js/math_workspace_objects_test.js`
- Additional geometry comparisons and header hit-detection checks.
- `git diff --check`. Original line endings preserved.

**Open issues**

Browser verification remains with the main session, as specified. After rebuilding, run the four updated UI tests and visually check E₈ scrolling in both directions, expanded options, canvas resizing, arrow clearance, and unchanged side and phone layouts.
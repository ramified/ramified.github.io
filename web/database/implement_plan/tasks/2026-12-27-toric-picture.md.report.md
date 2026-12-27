Implemented all six toric requirements, including shared face selection, exact gold highlights, consistent ray numbering, distinct fan colours, click feedback, and grouped orbit lists. Removed the old maximal-cone rows and redundant orbit explanation.

**Files changed** — four workspace source files, both slicing tests, `math_workspace.html`, and three regenerated editor files. Net change is **−28 product lines**, +212 test lines, and +34 generated lines.

**Tests passed**
- `math_workspace_slicing_test.js`
- `math_workspace_objects_test.js`
- `math_workspace_character_test.js`
- `calculator_input_drafts_test.js`
- Native editor build and `--check` — 12 factories, 6.8 MB bundle.
- Additional drawing and mock-DOM selection checks.

**Open issues** — `math_workspace_slicing_ui_test.js --toric` is written and syntax-checked. Browser execution remains pending, as specified. No requested feature was omitted.

Existing uncommitted changes and line endings were preserved. Nothing was committed.
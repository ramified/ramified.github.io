Implemented **返工 1**. Number field now shows Name → Construction → Number field → Dimension → Embedding → Status. S-unit lattice follows the same order, with Places before Dimension and Status after it. `O_K` stays as plain text because the panel has no math-text helper.

**Files changed** — [math_workspace_objects.js](js/math_workspace_objects.js), [math_workspace.html](math_workspace.html), [math_workspace_slicing_ui_test.js](js/math_workspace_slicing_ui_test.js), and [math_workspace_place_ui_test.js](js/math_workspace_place_ui_test.js).

**Tests** — Both 360 px UI suites passed in offline Edge. Their new row-order assertions also failed against the previous layout, as expected. Slicing and Place unit tests, input panels, Modify split, draft unit and UI tests, ramification calculator, engine and Structures UI tests, the proxy test, and the native build check passed.

**Open issues** — The Filtration Fields UI test failed at the same assertion before and after the change. The optional Assets UI test file was absent. An extra legacy Assets unit test failed during setup and indirectly read an archived builder. `archive/` had no changes. Nothing was committed or deployed.
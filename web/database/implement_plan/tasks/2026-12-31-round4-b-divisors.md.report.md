Implemented H17, H18 and H22. Boundary Divisors now has sharper, size-capped tiles, explicit selection and Add/Open actions, and double-click support. Surface numbers face inward. Removed the obsolete “Open as a new graph” tooltip.

**Files changed** — 129 lines added, 72 removed. Original line endings preserved.

- `js/math_workspace/sources/js/mosaic_calculator.js`
- `js/math_workspace/build/editors/mosaic_panels.mjs`
- `js/math_workspace_objects.js`
- `js/math_workspace.js`
- `js/math_workspace_boundary_graphs_ui_test.js`

**Tests** — All passed.

- `node --check` on all five files
- `math_workspace_topology_test.js`
- `math_workspace_assets_test.js`
- `math_workspace_objects_test.js`
- `mosaic_calculator_test.js` — 37 tests
- Additional simulated rendering and interaction checks

**Open issues** — Per the spec, the main session must rebuild and run the extended browser test. Verify tile sharpness during resizing, selection frames, touch interactions and Surface label placement. The stable-curve tutorials still assume single-click creation and need their separate update.
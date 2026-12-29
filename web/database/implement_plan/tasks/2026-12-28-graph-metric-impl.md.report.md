Implemented the graph-metric specification. Graph now owns edge lengths, base point, and divisor points. Jacobian references Graph directly, and the nine-step tutorial follows the new workflow.

**Files changed**
- Both workspace HTML pages, workspace CSS, and the graph, topology, slicing, asset, migration, and tutorial modules.
- Mosaic and slice editor sources, generated bundles, and all eight specified test files.
- Deleted `math_workspace_tropical_ui.js`. Removed redundant curve/divisor panels, point-position inputs, and the point-add toolbar. Layout controls now sit under Display options.

**Line count** — 449 added, 664 deleted, **net −215**, excluding tests and generated files. Gross additions exceeded the 200-line target.

**Tests**
- All 11 commands in the specification passed.
- Calculator input-draft unit test passed.
- All three modified browser test scripts passed syntax checks.

**Open issues** — Browser tests timed out in the sandbox. Automatic approval rejected the unsandboxed Edge runs with `approval request failed`. Browser interaction, mobile layout, repeated tutorial runs, and before/after screenshots remain unverified.

No commits were made. Standalone calculators, `archive/`, and `assets/` were untouched.
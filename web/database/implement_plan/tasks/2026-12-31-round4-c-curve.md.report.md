Implemented H20. Curve now draws smooth arcs, hollow nodes, numbered marks and genus labels, following Graph vertex positions. Removed optimization, dragging, tangent handles, energy controls and readouts.

**Files changed** — approximately 308 lines added, 1,408 removed, including tests.

- `js/math_workspace/sources/js/mosaic_calculator.js`
- `js/math_workspace/sources/mosaic_calculator.html`
- `js/math_workspace/build/editors/mosaic_panels.mjs`
- `js/math_workspace_curve_picture_test.js` (new)

**Tests** — all passed.

- Curve picture tests — 225 pictures across five layouts and three frame sizes.
- Topology, mosaic calculator, workspace mosaic and tropical tests.
- Syntax checks, legacy view restoration and CRLF checks.

[SVG previews](C:/Users/bbh8149/AppData/Local/Temp/round4-c-curve-preview)

**Open issues** — K₄ remains the most crowded picture, followed by the spectral star. No outstanding test failures. Browser verification and the workspace build were intentionally left to the main session, as specified.
Implemented **Part G — Universal Cover**. The existing `mosaic-poincare` panel ID is preserved for saved workspaces.

**Changes**
- Integrated the accepted prototype’s geometry and rendering, both boundary pictures, shared ball motion, camera controls and checkpoint restoration.
- Updated workspace labels, controls, browser tests and generated bundles.
- Removed the five obsolete workspace geometry modules and the mesh debug control.
- Fixed the Modify × alignment and Billiards slider colors.

**Verification**
- All 27 browserless workspace tests passed.
- New Universal Cover test passed in 11.87 seconds.
- Input draft test, packaged worker smoke check, build and `build.mjs --check` passed.
- Four updated browser tests passed syntax checks. No browser tests were run.

The slowest measured geometry setup was 0.54 seconds for 5 × 5 and 3.55 seconds for 20 × 20.

**Open issues**

Browser verification remains for gestures, narrow layouts and flicker-free playback. Two unchanged lesson tests still reference the old controls:
- `math_workspace_tutorial_input_test.js` — passed with fixtures.
- `math_workspace_tutorial_closed_surfaces_ui_test.js` — not run.

Lessons, prototype and standalone calculators remain unchanged. No commits were made.

[Full Part G report with file counts, bundle sizes and timings](implement_plan/tasks/2026-12-31-mosaic-one-board.partG.report.md)
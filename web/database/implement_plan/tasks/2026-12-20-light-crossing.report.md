# Light crossing implementation report — 2026-12-20

## Files changed

- `js/ramified_minigames_light_view.js` — portal walking, cached branch vertices, placement clearance, chart selection and return interpolation.
- `js/ramified_minigames_setup.js` — relative pointer movement, tap placement, F/G transport, camera limits, 600 ms return, 150 ms fading, controlled-player triangle and screen-relative moves.
- `js/i18n/ramified_minigames_locales.js` — updated English and Simplified Chinese hint.
- `js/ramified_minigames_study_build.js` — cache version. Generated `js/ramified_minigames_study_engine.js` and `ramified_minigames.html`.
- `js/ramified_minigames_light_view_test.js`, `js/ramified_minigames_light_view_ui_test.js`, `js/ramified_minigames_touch_test.js` — crossing coverage and gesture fixture updates.

## Acceptance

All commands use the `js/ramified_minigames_` prefix.

| Command suffix | Result |
| --- | --- |
| `study_build.js` and `study_build.js --check` | PASS |
| `light_view_test.js` | PASS, 8 boards, 7,200 region/ray matches, maximum 4,558 regions, crossing/selection/reduced-motion integration |
| `setup_test.js` | PASS |
| `sokoban_test.js` | PASS, 324 seam crossings and 19 starts |
| `touch_test.js` | PASS |
| `i18n_test.js` | PASS, 641 keys and 1,197 entries |
| `light_view_ui_test.js` | BLOCKED, native browser connection unavailable |
| `sokoban_ui_test.js --study` | BLOCKED, same |
| `study_ui_test.js` | BLOCKED, same |
| `study_startup_ui_test.js` | BLOCKED, same |

Browser commands were attempted twice and stopped after stalling without output. The isolated HTTP server starts successfully. A separate launch diagnostic timed out after 30 seconds without connecting to Edge. The screenshot environment variable was set to the specified directory. Native-browser screenshots, pixel comparisons, real-input checks and render median/baseline comparison remain pending. The optional **geometry-only** benchmark on the cube measured 4.89 ms median and 7.52 ms maximum. This measures geometry/boundaries only.

## Updated existing assertions

- Clearance is now measured against cached branch vertices instead of every glued edge. Exact ordinary seam midpoints are permitted.
- Circle continuity samples subdivide arcs that cross several ordinary seams, and corner/radial probes use multiple angular offsets so very narrow sectors beside portals remain testable.
- Pointer-down leaves the lamp in place. The former immediate-position and circle-radius assertions now verify the release boundary. The browser drag uses a known relative displacement and checks that displacement.
- Reset assertions wait for the 600 ms return. The round-light drag performance loop returns to its starting pointer, so the existing radius-change assertion now uses a separate tap.
- The extracted touch harness supplies the new return and light-view dependencies.

## UI review and open issues

Existing light toggle, Move light, Reset view, direction controls and the single hint are retained. The reset control follows the map-recenter pattern. The old placement hint was replaced with the specified short bilingual instruction. The triangle is the only new on-canvas indicator. Native visual review remains open for both fan triangles, overlap with the lamp, rotated board, circle return, and 390 px viewport. No known failing non-browser tests. The classic page, archive, presets and prototype files are untouched. No commit or push was made.

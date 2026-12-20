Implemented the standalone light-crossing prototype. No existing files were modified, committed or pushed.

**Files added**

- [light_crossing.html](implement_plan/prototypes/light_crossing.html)
- [light_crossing_core.js](implement_plan/prototypes/light_crossing_core.js)
- [light_crossing_core_test.js](implement_plan/prototypes/light_crossing_core_test.js)
- [Implementation report](implement_plan/tasks/2026-12-20-light-crossing-prototype.report.md)

**Tests passed**

- `light_crossing_core_test.js` — 247 crossings and 7,868 continuity comparisons.
- `ramified_minigames_light_view_test.js`
- `ramified_minigames_i18n_test.js`
- Simulated DOM/canvas interaction checks.

**Open issue**

Real-browser acceptance remains pending because browser access was denied. Visual continuity, responsive layout and drag feel require verification.
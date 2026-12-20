Implemented the Sokoban light view for all eight applicable levels, including both display modes, lamp placement, camera controls, bilingual UI and persistent view preferences.

**Files changed**

- Geometry module, minigame engine and player controls
- Page builder, styles, locales and generated assets
- Geometry and browser tests
- Setup and touch test harnesses

**Tests:** Seven acceptance commands passed, including 7,200 geometry comparisons. Four browser tests were attempted but stalled during browser startup.

**Performance:** Geometry-only benchmark measured 2.20 ms median and 4.67 ms maximum.

**Open issues:** Browser interaction verification, screenshot capture and full render-performance measurements remain blocked by browser access permissions.

The UI removal pass reused the existing dropdown and instruction line, adding only one lamp button.

[Full implementation report](implement_plan/tasks/2026-12-20-sokoban-light-view.md.report.md)
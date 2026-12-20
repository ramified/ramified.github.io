Implemented the round light mode (`圆形灯`) and rebuilt the maintained minigames page.

**Files changed**

- Light-view geometry and rendering
- English and Chinese translations
- Page builder and generated assets
- Geometry and browser test suites

**Tests**

- Passed all seven build, geometry, setup, Sokoban, touch and i18n commands.
- All four browser test commands were attempted but blocked by Edge crashes or stalls.

**Open issues**

Browser pixel checks, screenshots and render performance remain unverified. Geometry-only median timing was 2.15 ms at default zoom and 1.57 ms at minimum zoom.

[Full implementation report](implement_plan/tasks/2026-12-20-sokoban-circle-light.report.md)

No commit or push was made.
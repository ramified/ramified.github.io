Implemented the two outstanding fixes from the specification.

- Gomoku and Go now initialize the lamp between intersections, avoiding glued edges and missing cells.
- Restored board focus after settings close so `L` works. Canvas size restoration passes headless tests for all five games.

**Files changed:** engine source, both light-view test suites, build script, generated engine and HTML, and the [implementation report](implement_plan/tasks/2026-12-20-light-other-games.report.md).

**Tests:** Build, i18n, geometry, and headless game tests passed. Geometry covered 26 boards with 4,987 ray comparisons.

**Open issues:** The existing import/export test failure persists. Browser tests stalled in the sandbox, and external execution approval was rejected. Pixel equality and mobile screenshots remain unverified.

No commits or pushes were made.
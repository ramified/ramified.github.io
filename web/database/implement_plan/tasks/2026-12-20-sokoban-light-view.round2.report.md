Implemented round 2 on top of the existing uncommitted changes.

| Items | Status |
|---|---|
| R1–R6, R8 | Implemented |
| R7 | Fix implemented, visual verification pending |
| R9 | Non-browser tests passed, browser tests written |

**Acceptance results**

- Build, build check, geometry, setup, Sokoban, touch and i18n tests passed.
- Maximum geometry region count was 4,592.
- All 3,800 movement comparisons against the baseline matched.

The native-browser run stalled in the sandbox. Visual verification, screenshots and render-time measurements remain open.

The [round 2 report](implement_plan/tasks/2026-12-20-sokoban-light-view.round2.report.md) lists all changed files, modified assertions, test results and outstanding checks.

Round 1 changes are retained. Nothing was committed or pushed.
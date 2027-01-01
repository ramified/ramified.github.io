Implemented **Part H only**. Motion now follows Picture, and the seven-step lesson explains both metrics. No new controls were added.

**Files changed** — Cover engine, calculator, panel adapter, tutorial catalog, four test files, generated bundles and cache queries.

**Verification**
- All 27 browserless workspace suites passed.
- Universal Cover passed in 13.09 seconds, including 800 random launches.
- Build and `--check` passed.
- Both updated browser tests passed syntax checks.

Step 6 timings ranged from 0.86 to 41.05 seconds. All 24 measurements are in the [Part H report](implement_plan/tasks/2026-12-31-mosaic-one-board.partH.report.md).

**Open issues** — Browser execution, touch verification and screenshots remain pending, as requested.

The existing uncommitted work was preserved. No commits or pushes.
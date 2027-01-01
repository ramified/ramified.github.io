Implemented **Part J only**. Geodesics now follows the requested five-step sequence, and all three postscripts have interactive results. The main lesson remains unchanged.

**Files changed**
- Tutorial catalog, input tests and closed-surfaces UI tests.
- Mosaic workspace calculator and panel adapter.
- Generated bundles, manifest and both workspace HTML cache queries.

**Verification**
- All 29 browser-free test suites passed in 41.60 seconds.
- Build and `--check` passed.
- All 34 result walkthrough fixtures passed.
- Additional checks passed for 27 loop paths, checkpoint restoration and both paused trails.

Removed obsolete checkbox instructions and basis-first explanations. No new buttons were added.

**Open issues**  
Edge stalled in the sandbox. Automatic approval rejected the external browser run with “approval request failed.” Browser regression tests, touch playtesting and screenshot comparisons remain unverified.

[Part J report with file line counts](implement_plan/tasks/2026-12-31-mosaic-one-board.partJ.report.md)

No commit or push.
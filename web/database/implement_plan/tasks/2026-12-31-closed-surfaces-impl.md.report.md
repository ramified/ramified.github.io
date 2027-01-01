Implemented **Part C, R1 and R2 only**. Preserved the accepted uncommitted changes from Parts A and B. No commits or stashes.

- **Files changed:** Workspace Mosaic source, panel registration, layout CSS, migration, tests, generated bundles and cache queries.
- **Solver:** Replaced the old implementation with a 445-line SurfaceLoops integration, including drawing, dragging and the cusp inset. Workspace source changed by +571/−7,326 lines.
- **Bundle:** 1,114,469 → 968,791 bytes raw, 322,019 → 282,122 bytes gzip.
- **Tests:** 13/14 Node suites passed. Build, `--check`, syntax and diff checks passed. All eight surfaces preserved their basis classes.

**Open issues:** The pre-existing standalone cache assertion at `mosaic_calculator_glue_flap_test.js:446` still fails. Browser tests were written and syntax-checked but not run, as instructed.

[Full report with per-file line counts](implement_plan/tasks/2026-12-31-closed-surfaces-impl.partC.report.md)
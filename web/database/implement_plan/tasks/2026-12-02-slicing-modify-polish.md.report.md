Implemented the slicing Modify polish. Derived dimensions now appear as plain text, coordinates use equal-width columns, empty inspectors collapse, and plain-text `\mathfrak{g}` labels display as 𝔤. At 360 px, a 4D point fits on one row, a 6D point wraps 4+2, and Weyl has 14 px of padding at both ends.

- **Files changed** — Workspace JS and CSS, slicing editor sources, generated bundles, cache queries, and the slicing UI test. The [full report](/C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-02-slicing-modify-polish.md.report.md) lists every file and includes the raw test output.
- **Tests** — All six required tests, the builder’s `--check`, and both supplemental import/export tests passed.
- **Open issues** — The supplemental Lie display test timed out after the MathJax CDN load was aborted. The draft suite’s first run loaded its built-in archive probe. Its active-only rerun passed, and `archive/` has no changes.

No commit was made.
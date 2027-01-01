Implemented Step 3 only in [universal-cover.html](implement_plan/ui_review_screens/closed-surfaces/universal-cover.html). The Picture selector is available on all four boundary surfaces.

**Files changed** — `universal-cover.html`, `cover-engine.js`, `cover-page.js`, `page.html`, `test.js` and [report.md](implement_plan/ui_review_screens/closed-surfaces/material/cover/report.md).

**Tests passed**
- `node test.js` in 4.98 seconds, including Steps 1 and 2.
- All 40,000 conformal coverage samples passed. Maximum vertex closure error was 1.96 × 10⁻⁹.
- Build verification and Node canvas smoke checks passed.

**Open issues** — Browser rendering and touch remain unverified. Follow ball eases near the boundary to keep reflections visible.

No product files or Git changes.
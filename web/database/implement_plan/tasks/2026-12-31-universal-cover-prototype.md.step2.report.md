Implemented Step 2 in the [universal cover prototype](implement_plan/ui_review_screens/closed-surfaces/universal-cover.html), adding all four boundary surfaces, geodesic boundaries and reflected ball motion.

**Files changed:** `cover-engine.js`, `cover-page.js`, `test.js`, `report.md` and `universal-cover.html`. No product files or Git changes.

**Tests passed**
- `node test.js` — 3.77 s, all 12 surfaces, including Step 1.
- All 100,000 coverage samples and 50+ reflections per boundary surface passed.
- `node build.js --check` and Node canvas smoke checks passed.

**Open issues:** Edge and touch interaction remain unverified. Hemisphere triangle-angle distortion reaches 45° near corners.

The [detailed report](implement_plan/ui_review_screens/closed-surfaces/material/cover/report.md) includes measurements and the UI removal pass.
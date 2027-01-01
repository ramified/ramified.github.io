Implemented the [universal cover prototype](./implement_plan/ui_review_screens/closed-surfaces/universal-cover.html) with all eight surfaces. It opens directly from `file://`.

**Files changed** — Added the standalone HTML and [source files](./implement_plan/ui_review_screens/closed-surfaces/material/cover), including the engine, page, template, builder, tests and [report](./implement_plan/ui_review_screens/closed-surfaces/material/cover/report.md). No product changes or commits.

**Tests passed**
- `node test.js` — 2.04 seconds. All geometry, coverage and motion checks passed, including 60,000 random coverage samples.
- `node build.js --check` — passed.
- Local canvas rendering — averaged 5.7 ms per frame at approximately 2,080 copies.

**Open issues** — Maximum spherical angle distortion is 68.29°. Edge and physical touch interactions remain unverified. The prototype starts on Genus 2 with Follow ball off.
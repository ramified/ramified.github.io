Implemented section D2. The plot now has a centered imaginary axis, horizontal mouse and touch panning, cached integer-point calculations, and offscreen tutorial guidance. Removed the ellipsis and horizontal plot scrollbar.

**Files changed** — Nine files: the calculation engine, workspace renderer, tutorial catalog, four corresponding tests, and both workspace HTML pages.

**Tests** — All passed.
- Meromorphic calculation, workspace and UI tests.
- All three tutorials across 11 viewport sizes, including six consecutive successful runs.
- Young tutorial six consecutive times and randomized tests across nine seeds.
- Tutorial input, workspace objects, creation, and both input-draft tests.

**Screenshots** — [Before](implement_plan/ui_review_screens/2026-12-28-meromorphic/before-pan/1280x720-selected.png) · [After](implement_plan/ui_review_screens/2026-12-28-meromorphic/after-pan/1280x720-selected.png) · [Panning](implement_plan/ui_review_screens/2026-12-28-meromorphic/tutorial/1280x800-zeros-and-poles-3-offscreen.png)

**Open issues** — None known. Browser verification used headless Chromium with local MathJax and fonts because Edge failed to launch in the sandbox. Touch was emulated.

No commit was made.
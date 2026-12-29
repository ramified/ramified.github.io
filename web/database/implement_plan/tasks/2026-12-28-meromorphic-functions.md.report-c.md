Implemented the remaining specification, including the main **Zeros and poles of ζ(s)** tutorial and both follow-up lessons. The existing calculation engine and workspace integration were retained and verified.

### Files changed
- `js/math_workspace_tutorial_catalog.js` — three lessons and walkthrough.
- `js/math_workspace_meromorphic.js`, `js/math_workspace_objects.js` — interaction, selection and undo fixes.
- `math_workspace.html`, `math_workspace_tutorials.html` — cache updates.
- Three tutorial test files, the task specification and verification screenshots.

Removed redundant creation instructions and shortened the existing Young diagram split tip.

### Tests

| Test suite | Result |
|---|---|
| Meromorphic engine, workspace and browser tests | Passed |
| Workspace objects and creation | Passed |
| Input drafts and real-keystroke UI | Passed |
| Meromorphic tutorials | Passed at 11 viewport sizes |
| Tutorial input | Passed |
| Young diagram tutorial | 6 consecutive passes |
| Randomized tutorial tests | All 9 seeds passed |

**Screenshots** — [1280×720 before](ui_review_screens/2026-12-28-meromorphic/tutorial/1280x720-zeros-and-poles-9-before.png) · [after](ui_review_screens/2026-12-28-meromorphic/tutorial/1280x720-zeros-and-poles-9-after.png) · [1440×1000 before](ui_review_screens/2026-12-28-meromorphic/tutorial/1440x1000-zeros-and-poles-9-before.png) · [after](ui_review_screens/2026-12-28-meromorphic/tutorial/1440x1000-zeros-and-poles-9-after.png)

### Open issues

No known functional blockers. Browser verification used Chromium and local MathJax 3.2.2 because Edge and the CDN were unavailable. Touch was tested through browser emulation.

No commit was made.
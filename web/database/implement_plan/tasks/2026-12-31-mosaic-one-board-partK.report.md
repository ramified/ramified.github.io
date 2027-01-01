Implemented **Part K only**. Cusps, glued-side colours, loop styling and the Geodesics guide are updated. The standalone calculator and Part L files remain untouched. Nothing was committed.

**Line balance:** 15 implementation, test and generated files changed. Product code −297 lines, tests +158, bundles −14. **Net −153 lines.**

Removed the length list, duplicate cusp dots, numbered labels, corner fans, marker slider, white hover glow and 7 px crossing rule.

| Verification | Result | Seconds |
|---|---|---:|
| Mosaic, loops, homology, universal cover | Pass | 33.60 |
| Geodesics, desktop / phone | Pass | 52.16 / 44.17 |
| Billiards, desktop / phone | Pass | 34.94 / 35.95 |
| Cover, desktop / phone | Pass with longer waits | 99.90 / 73.51 |
| Closed surfaces, desktop / phone | Pass | 72.12 / 65.45 |
| Surface loops UI, motion, lazy loading | Pass | 25.92 / 49.69 / 7.23 |
| Bundle check | Pass | 2.02 |

Geodesics passed all eight viewport sizes. All nine monkey-test seeds passed.

**Open issues:** Mosaic UI required a taller browser window, and ownership required longer polling. Both failures reproduced on the starting tree. Six Young LR runs and one legacy standalone glue-flap test failed. Browser checks used offline Chromium because Edge could not start in the sandbox and automatic approval review rejected escalation.

[Before](implement_plan/ui_review_screens/closed-surfaces/partK/before-closed-surfaces-geodesics-1280x720-5-before.png) · [After](implement_plan/ui_review_screens/closed-surfaces/lessons-one-board/closed-surfaces-geodesics-1280x720-5-done.png) · [Hex preset](implement_plan/ui_review_screens/closed-surfaces/partK/hex-selected.png)

[Part K report](implement_plan/tasks/2026-12-31-mosaic-one-board-partK.report.md) · [Complete timings, failures and screenshots](implement_plan/ui_review_screens/closed-surfaces/partK/verification.md)
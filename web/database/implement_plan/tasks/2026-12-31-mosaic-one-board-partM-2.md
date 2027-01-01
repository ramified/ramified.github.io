# Spec: Mosaic, Part M follow-up (points 6 and 10 only)

Scope: a first Codex run has already implemented Part M (see implement_plan/tasks/2026-12-31-mosaic-one-board-partM.report.md). It did NOT do the two points below. Implement ONLY these two points, on top of the current working tree; do not revert anything; do not redo the rest of Part M. No commit, push, or stash. Never read or write web/database/archive. Do not touch the standalone mosaic_calculator.html or js/mosaic_calculator.js.

Current state found by the coordinator: js/math_workspace/sources/js/mosaic_calculator.js flips trailColorMode at the reversed pair only in the board motion (around line 5951); the cover motion still writes colorMode 'blue' for every point (advanceCover, around line 499). Tutorial step about the reversed side in js/math_workspace_tutorial_catalog.js (around line 3071) still requires the board motion and cues "Set Motion to Straight on the board.".

Points to implement (verbatim from the master file, implement_plan/tasks/2026-12-31-mosaic-one-board.md, Part M):

6. "Billiards on a closed surface" (4 steps) uses this panel with Motion on the board. Same steps and texts where they still fit. If the learner changed Motion, the steps work as well where they can; no step of this lesson needs a certain Motion (see 10). Steps 3 and 4 make S non-orientable: the cover must still work there as now.
10. Addition by the user (2027-01-01, while the work was running): **the trail changes colour at a reversed side in both motions.** The colour says that the local orientation has flipped; it has nothing to do with the motion.
   - One flag of the ball in the session (the present trailColorMode, lastReversedGroup); crossing a reversed pair of sides flips it, in the board motion and in the cover motion (now advanceCover writes colorMode:'blue' for every point). Reflection at a boundary does not flip it. Works for every K, also where no visits are recorded (K > 0).
   - Each trail point keeps its colour; the lift has the same colour as the path on the board, point by point. Changing Motion or Picture, checkpoint and resume keep the colours and the flag.
   - Lesson Billiards, last step: done in both motions; no cue that sends the learner back to Straight on the board.
   - Test: a launch through a reversed side flips once per crossing in both motions, on the board and in the lift, on one surface with K < 0 and on the projective plane.

Tests: add a launch through a reversed side, flipping once per crossing in both motions; run the node tests of Mosaic, universal cover and the tutorial input test; build with build.mjs and --check. Browser tests: if Edge cannot start, say so. Bump cache queries of changed page scripts.

Report: final message with files changed (line counts), tests run with exact results (failed or skipped included), line balance, open issues. Keep it short.

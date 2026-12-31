# Round 4, part E: the bright area of a lesson is made of plain rectangles (H10)

The reasons and the user's words stand in `implement_plan/tasks/2026-12-30-feedback-round4.md`, section H10. Read it, `AGENTS.md` and `implement_plan/math_workspace_tutorial_principles.md` first.

Rules: smallest solution, one place for all lessons, no exception list; keep the line endings of each file.
You have no browser. Change only the files named here; other parts are being written at the same time.

Files: `js/math_workspace_tutorials.js`, `js/math_workspace_tutorial_input_test.js`, `implement_plan/math_workspace_tutorial_principles.md` (two lines for the rule).

## Behaviour, before `spotlight.update(...)`
1. Bright pieces (`unmasked`) of the same panel (same `.workspace-card` in the side area or same main pane) with less than 44 px between them, vertically or horizontally, become one rectangle around both. Repeat until nothing changes. If one piece lies inside another, only the larger one stays.
2. The rectangle also holds a frame (ring) with its margin when that frame lies in or across it, so that nothing sticks out of the bright area. It never becomes larger than the visible part of its panel.
3. Pieces in different panels stay separate, even when they are close.
4. What is bright is usable: controls that become bright because of the joined rectangle can be used in this step like the other bright ones. A click there never completes a step by itself. Find how the engine decides about blocked clicks today and use the same areas for both decisions, instead of a second list.
5. When a step completes, the rectangles must not change if the lesson gives the same pieces (rule "nothing moves except Next").

One small pure function for the joining (rectangles in, rectangles out), so that it can be tested without a browser; about 40 lines in all.

## Tests
- In `js/math_workspace_tutorial_input_test.js`: two rows 10 px apart become one rectangle; three in a chain; two pieces 60 px apart stay; two panels stay separate; a frame across the edge is held; a piece inside another one; empty input.
- Run: `node --check js/math_workspace_tutorials.js`, `node js/math_workspace_tutorial_input_test.js`.

## Report
Files changed, tests with results, lines added and removed, the lessons and steps (from reading `js/math_workspace_tutorial_catalog.js`) whose bright area becomes different, open issues.

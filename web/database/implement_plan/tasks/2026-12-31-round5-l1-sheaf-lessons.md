# Round 5, lesson part 1: result pages of the three sheaf lessons; the bar below a bright canvas (I12, I10)

The reasons, the user's words and the measurements stand in `implement_plan/tasks/2026-12-31-feedback-round5.md`, sections I12, I10. Read them and `AGENTS.md` and `implement_plan/math_workspace_tutorial_principles.md` first. The user has approved them as written there.

Rules: smallest solution for the normal case; reuse helpers that exist; delete code that becomes unused; no new visual style; keep the line endings of each file (many are CRLF).
You have no browser. Do NOT run `js/math_workspace/build/build.mjs` (the main session builds). Other parts are being written at the same time in the same folder: change only the files named here, and leave changes in other files alone. Commit nothing.
Texts name the result or the mathematics, one short line, never advice. Nothing moves when a step completes.

Files: `js/math_workspace_tutorial_catalog.js` (only the lessons `ideal-sheaf-classes`, `class-extra-information`, `new-sheaves` and `stepsStep`, ~3545–3800), `js/math_workspace_tutorials.js` (section 2), `js/math_workspace_tutorial_classes_ui_test.js`, `js/math_workspace_tutorial_input_test.js`.
Not: any other lesson (stable curves, tropical Jacobian and AR quiver are changed afterwards), any product file.

## 1. The three result pages (I12)
All three were tried in a browser in this form.
- Page: Assets left, Overview right (`diagram(s)`), at the side only Characteristic Classes of the new sheaf (I_p, I_C, the pullback). No Step by Step, no Input, no Variety Homology Classes. In the Overview the same sheaf is selected as in Assets (for the curve X₄ is selected today).
  Point: `readResult: output('pointIdeal', classes)`, `showResult(s){ s.api.focusPanels([diagram(s)]); showClasses('pointIdeal','').perform(s); }`. Curve: `result(s){ this.prepare(s); number.perform(s); }`, `showResult(s){ s.api.focusPanels([diagram(s)]); curveClasses.perform(s); }`. New sheaf in the same way.
- "Show me how" (`walkthroughSteps`) is the step Step by Step (`stepsStep`), which is not done when it starts: `Click Add panel, then tick Step by Step.`, the class, `Press Next step until it stops.` as this step words it today.
  - Point: class ch, done text `ch(I_p) = ch(𝒪_{X₄}) − ch(Rf_*𝒪_p).` (rendered as the other formulas of these lessons), also in the guided lesson.
  - New sheaf: class ch, done text as today.
  - Curve: the reader chooses the class; decided by the user. The list starts with ch and also has c, td, s, √td, v, κ. Text `Choose c or ch, then press Next step until it stops.`; for another class only `Choose c or ch.` The step is done when the steps of c or of ch have been shown to the end. The done text belongs to the class that was finished last:
    c: `½[C]² = [p] and ½f_*c₁(C) = −[p] cancel.`; ch: `−½f_*c₁(C) = [p], because C has genus 2.`
    After that, changing to the other class does not take Next away. Skip shows c.
    Title of the result page: `With [C]² = 2[p]: c(I_C) = 1 − [C].`
- The guided lessons keep their steps. `Characteristic classes of a sheaf` does not change.
- If one step of the guided curve lesson is the same as the new one, use one definition for both and let the guided lesson offer c and ch too.

## 2. A bright main canvas includes the bar below it (I10), `js/math_workspace_tutorials.js`
Tried in a browser, 3 places:
- `const canvasBar = () => document.querySelector('#workspace-canvas-resizer')`;
- where the bright areas of a step are collected (`unmasked`, ~968): when one of them lies in the main canvas, the bar is added;
- `targetAllowed` (~803): a press on the bar is allowed when the bar is among the highlighted areas.
The bright area stays one rectangle. When no part of the canvas is bright, the bar stays dim and blocked. Phones have no bar.

## Tests
- `js/math_workspace_tutorial_input_test.js`: in no lesson is the first step of "Show me how" done when it starts (as far as this file can prepare a lesson without a browser; otherwise put the check into `js/math_workspace_tutorial_classes_ui_test.js` for the three lessons and say so). The bar: allowed with a bright canvas, blocked without.
- `js/math_workspace_tutorial_classes_ui_test.js` (the main session runs it): the three result pages show exactly the panels named above; "Show me how" with real clicks; in the curve lesson once with c, once with ch, once ch and then c, and with td the text stays `Choose c or ch.`
- Run: `node --check` on every changed file, `node js/math_workspace_tutorial_input_test.js`.

## Report
Files changed, tests with results, lines added and removed per section, open issues, what the main session must look at in a browser.
If time runs short: finish the sections in the given order and say which one is missing; leave no half-written section.
List all new texts.

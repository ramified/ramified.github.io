# Part L · Highlighted display controls

## Changes

- `js/math_workspace_tutorials.js` (+24/−9) lets lit display controls and their labels receive pointer, touch and keyboard input across shadow roots, including after completion. Step targets and specific hints take priority.
- `js/math_workspace_tutorial_display_controls_ui_test.js` (+116) audits guide steps with Skip, accepts lesson IDs or one-based `--part=i/n`, and exercises a disclosure and a completed step with real input.
- `AGENTS.md` and `implement_plan/math_workspace_tutorial_principles.md` (+1 each) document the rule.
- `math_workspace.html` (+1/−1) updates the engine cache query. The tutorial index loads only the catalog and map.

## Guard review

Stable curves and Marked points retain their view buttons. Surface and the layout tip cue Surface or Graph again when hidden. Geodesics keeps the drawn loop when Show basis is off. Universal Cover checks for a drag independently of Follow ball. Affine charts protects scene membership and layer visibility so the Lattice points target cannot disappear. Scene lessons that allow these changes retain their Collect or layer cues. Drawing tools remain step-controlled.

The counter, ×, instruction, Back, Next/Done, optional choices and triggered hint all remain necessary. No visible additions or removals.

## Verification

`node js/math_workspace_tutorial_input_test.js` passed all 43 groups. Syntax and whitespace checks passed.

`node js/math_workspace_tutorial_display_controls_ui_test.js stable-curves,marked-points,affine-charts` stalled in sandboxed Edge before any lesson results. Outside-sandbox approval failed. No screenshots or browser verdict. The main session owns remaining runs.

Back rebuilds the workspace and can restore saved choices including Show basis and Follow ball. Preserving these across restoration would require separate state tracking.

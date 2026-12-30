Promoted the approved tutorial map to `math_workspace_tutorials.html`. The map now fits to the viewport height and uses the catalogue’s shared tutorial URLs. Removed the old list and its repeated blurbs and action links.

**Files changed**

- Pages and styles: `math_workspace_tutorials.html`, `math_workspace.html`, `css/math_workspace_tutorials.css`, and the new `css/math_workspace_tutorials_map.css`.
- Scripts and guidance: `js/math_workspace_tutorial_catalog.js`, the new `js/math_workspace_tutorials_map.js`, and `implement_plan/math_workspace_tutorial_principles.md`.
- Tests: updated the tutorial input, Young LR, and Verma tests. Renamed the prototype test to `js/math_workspace_tutorials_map_ui_test.js` and deleted the prototype HTML.

**Tests and open issues**

- `node js/math_workspace_tutorial_input_test.js` passed all 36 checks. JavaScript syntax checks and `git diff --check` passed.
- The map, Young LR, Verma (`--catalogue-only`), index i18n, and monkey tests stalled during Edge DevTools attachment and were stopped before assertions ran. Monkey was attempted with its defaults and seeds `37` and `271`.
- Browser behavior, the six-run Young LR check, and before/after screenshots remain unverified.
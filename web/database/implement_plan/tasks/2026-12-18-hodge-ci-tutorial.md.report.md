Implemented the `hodge-ci` tutorial, including Guide me, Show me the result, Show me how, ↗ placement and typeset canvas tabs.

**Files changed**

- `js/math_workspace.js`
- `js/math_workspace_tutorial_catalog.js`
- `js/math_workspace_tutorials.js`
- `js/math_workspace_tutorial_hodge_ci_ui_test.js`
- `js/math_workspace_tutorial_monkey_ui_test.js`
- Both workspace HTML pages

**Tests**

- Tutorial input unit suite — **passed twice**.
- Implementation script syntax checks — **passed** before final edits.
- All prescribed browser test suites were attempted. They stalled without results.

**Open issues**

Windows process creation subsequently failed with error `1909`. Browser acceptance, repeated runs, additional seeds, screenshots and final static checks remain unverified. The same failure prevented saving the requested `.report.md` file.

The implementation is in the workspace, pending local browser validation.
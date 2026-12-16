Implemented the Round 6 rework on top of the uncommitted changes. Next stays disabled when the diagrams exceed the 15-box limit. If Compute produces no equation, the walkthrough highlights the diagrams and the full guide highlights ‹ Back. Stable (GL) recovery still works.

**Files changed**

- `js/math_workspace_tutorial_catalog.js` and `js/math_workspace_tutorials.js`
- `js/math_workspace_tutorial_monkey_ui_test.js` and `js/math_workspace_tutorial_input_test.js`
- Cache queries in `math_workspace.html` and `math_workspace_tutorials.html`

**Verification**  
The Node input test passed all six checks. `node --check` passed for both changed tests and both tutorial scripts. `git diff --check` passed.

**Open issues**  
Edge cannot run in the sandbox, so the browser runs and before-and-after screenshots remain pending. I skipped the optional three-activation detector because valid clicks on a diagram can leave workspace state unchanged.

The recovery sentence replaces the regular instruction in place. The bar still uses ×, ‹ Back, and Next. The requested report file already existed, so this summary serves as the report. No commit was made.
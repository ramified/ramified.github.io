# LR panel: Lie type appears only when "Lie algebra rank fixed" is checked

The user asked for small, separately reviewable UI changes. This task changes **only the Littlewood–Richardson
Decomposition panel** (`lr`) in the Math Workspace. Everything else stays as it is: the result display (formula,
term list, explanatory text), the Compute button, the other panels that use a Lie type (Lie Algebra Weight, Pair
Statistics, Invariants, Schur Functor, 2D Weight Slice, …), the look of the reference rows, and the standalone
double Young diagram calculator page.

## Behaviour
1. **Unchecked "Lie algebra rank fixed" (stable mode):**
   - The `Lie type` reference row is hidden.
   - Lie type is not a required input. The panel computes with λ and μ alone, and the stable decomposition uses
     type A, which gives the ordinary LR coefficients.
   - The panel picker (Add panel) does not list "Lie type" under "Needs: …" for LR. Selecting two Young diagrams
     makes LR ready under **Properties**, not "More inputs needed".
   - Opening LR with both diagrams does not create or bind a default Lie asset.
2. **Checked (fixed rank):**
   - The `Lie type` row appears and is required. If it is unbound, the panel is missing it and shows the existing
     missing-input behaviour.
   - If a Lie type was bound before, keep that binding while unchecked (hidden, not cleared), so checking again
     restores it.
3. **Default for a newly opened LR panel: unchecked (stable).** At present `object_panels.mjs` ~line 358 forces
   `fixed-rank-mode` checked when an LR panel opens. Change only that default. A saved or restored panel (backup
   import, autosave, close/reopen) keeps its saved mode.
4. The mode must be part of the panel's computation state that the workspace shell knows about, for example
   `computation.settings.fixedRank`. Then the picker, the missing-input check, the reference rows, backup/export
   and restore all agree. Exceptional types (which force fixed rank in the native code) still force it on when a
   Lie type is bound.
5. Changing the checkbox marks the result stale in the same way other input changes do. Do not auto-compute.

## Tutorial follow-up (same task, small)
The Young LR tutorial (`js/math_workspace_tutorial_catalog.js`, `js/math_workspace_tutorials.js`) currently relies
on the A3 default and asks the user to uncheck fixed rank. Update it:
- No Lie asset is created in result mode.
- Remove the guide's "uncheck fixed rank" instruction. Compute is still the user's step.
- Step count and texts adjust accordingly. Keep each step line short.
- The final result is unchanged: the five partitions (5,1), (4,2), (4,1,1), (3,3), (3,2,1), each ×1.

## Files (expected)
- `js/math_workspace_objects.js`: the LR definition (~line 276), with a conditional requirement for the `lie` slot
  and the hidden row.
- `js/math_workspace_panel_catalog.js`: the `missing` computation (~line 80) honours the conditional requirement.
- `js/math_workspace/build/editors/object_panels.mjs`: the default mode and reporting checkbox changes to the
  shell. If this is a build input, rebuild the generated workspace bundle with the project's existing build command
  and bump the affected `?v=` cache queries in `math_workspace.html`. Never write under `archive/`.
- The tutorial files listed above and `js/math_workspace_tutorial_young_lr_ui_test.js`.
- Prefer a small, general mechanism, for example a slot option like `requiredWhen: settings => settings.fixedRank`,
  over LR special cases spread across files. Only LR uses it in this task.

## Constraints
- No changes to result rendering, to other panels' behaviour, or to the reference-row appearance.
- Never read or write `archive/`. Do not touch `../main/recommend.html` or
  `js/math_workspace_drag_regression_test.js`. Edit existing tests only where the old default is asserted
  (fixed-rank checked on open, or Lie required for LR), and list every such edit with the reason in the report.
- Do not commit.

## Acceptance
Add assertions, in the tutorial UI test or a new focused UI test, for:
1. Two Young diagrams selected → Add panel lists LR under Properties, without "Needs: Lie type".
2. A new LR panel: checkbox unchecked, Lie row hidden, Compute gives the five terms with no Lie asset in the
   workspace.
3. Check the box → the Lie row appears, the panel reports Lie type missing; bind a Lie → computes. Uncheck → the
   row is hidden again and the binding is kept. Check again → the same Lie is still bound.
4. Backup export/import round trip preserves the mode.

Commands (the reviewer runs browser tests locally if your sandbox cannot start Edge; still run the non-browser ones):
```
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_panel_picker_ui_test.js
node js/math_workspace_lazy_loading_ui_test.js
node js/math_workspace_objects_test.js
node js/math_workspace_panel_registry_test.js
node js/math_workspace_panel_catalog_test.js
```

## Report
Write `implement_plan/tasks/2026-12-15-lr-lie-type-only-when-fixed.md.report.md`. Include files changed, the
mechanism chosen, every existing-test edit with its reason, test results, and anything you could not do.

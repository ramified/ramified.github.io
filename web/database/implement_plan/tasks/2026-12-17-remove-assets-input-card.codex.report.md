# Workspace object Input panels

Variety, sheaf, and map use `variety-input`, `sheaf-object-input`, and `map-input`. New opens the bound object’s panel in the side area. Modify reveals the same panel and respects its current placement. The separate sheaf ID keeps the calculator’s `sheaf-input` and its Modify object slot available. Toric varieties use `toric-variety-input`.

The workspace-owned card, its slot, editor state, routing actions, and card-specific test hooks were removed. The object panels reuse the form, subtype loading, draft validation, autosave, conflict resolution, and delete handling. Backups ignore the retired slot and dock placement while retaining saved drafts. Import / Export stays available.

The form keeps Name, Type, the subtype fields, save now, and delete. The conditional controls cover point names, references, reusable Number assets, tensor factors, and conflict resolution. The header uses standard panel chrome with ×. The form keeps autosave feedback and subtype guidance. The removal pass eliminated the Object selector, the blank Add form, and the workspace messages that directed users to the shared editor.

## Files changed

- `js/math_workspace.js`, `js/math_workspace_objects.js`, `js/math_workspace_io.js`, `css/math_workspace.css`, and `math_workspace.html`.
- `js/math_workspace_assets_test.js`, `js/math_workspace_autosave_regression_test.js`, and `js/math_workspace_card_identity_test.js`.
- Workspace UI tests for asset views, autosave, complete-intersection naming and editing, drag regression, backup, numbers, objects, input repair, sheaf options, tensors, the Young/LR tutorial, and variety naming and subtypes.

`math_workspace.html` has updated cache queries for each changed live asset. The tutorial catalog page loads its own script and stylesheet, so it needed no cache change.

## Test results

| Test | Before | After |
| --- | --- | --- |
| `math_workspace_creation_test.js` | Failed the display-route classification assertion | Same failure |
| `math_workspace_assets_test.js` | Failed during VM startup because `MathWorkspaceSlicing` was missing | Passed with the dependency supplied, Input assertions migrated, and two stale static checks corrected |
| `math_workspace_asset_views_ui_test.js` | Stalled before returning a result | Timed out |
| `calculator_input_drafts_test.js` | — | Passed |
| `math_workspace_card_identity_test.js` | — | Passed, including legacy layout migration and panel IDs |
| `math_workspace_tutorial_input_test.js` | — | Passed |
| `math_workspace_autosave_regression_test.js` | — | Passed |
| `math_workspace_io_test.js` | — | Passed |

The native editor rebuild and `--check` passed. The rebuild produced no tracked bundle changes. JavaScript syntax checks and `git diff --check` passed.

The remaining browser runs were started and timed out before producing a result. A separate Edge diagnostic connected to DevTools and received `Inspector.targetCrashed` from the workspace renderer. The automatic approval request to rerun outside the sandbox was rejected.

- `calculator_input_drafts_ui_test.js`
- `math_workspace_drag_regression_test.js`
- `math_workspace_objects_ui_test.js`
- `math_workspace_variety_naming_ui_test.js`
- `math_workspace_variety_subtype_ui_test.js`
- `math_workspace_sheaf_options_ui_test.js`
- `math_workspace_ci_naming_ui_test.js`
- `math_workspace_complete_intersection_ui_test.js`
- `math_workspace_repair_inputs_ui_test.js`
- `math_workspace_tensor_editor_ui_test.js`
- `math_workspace_tensor_geometry_ui_test.js`
- `math_workspace_autosave_ui_test.js`
- `math_workspace_creation_groups_ui_test.js`
- `math_workspace_tutorial_monkey_ui_test.js`
- `math_workspace_tutorial_young_lr_ui_test.js`
- `math_workspace_io_ui_test.js`
- `math_workspace_numbers_ui_test.js`

Browser verification remains open, including the blank workspace and picker assertion, the live title and invalid-draft assertions, and the pre-change asset-views failure. The known creation classification failure remains open.

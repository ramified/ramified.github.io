Implemented F3–F14, preserving the existing F12 arrow styling. Removed the duplicate export and copy buttons and replaced the two display checkboxes with one Terms menu.

### Files changed

Net line counts exclude pre-existing edits.

| Files | Net lines |
|---|---:|
| `js/math_workspace.js` | +60 |
| `js/math_workspace_objects.js` | +9 |
| `js/math_workspace_sheaf_model.js` | +4 |
| `js/math_workspace/build/editors/class_panels.mjs` | +39 |
| `js/math_workspace/build/editors/object_panels.mjs` | +51 |
| `js/math_workspace/build/editors/overview_arrows.mjs` | +4 |
| `js/math_workspace/build/editors/root_system_panels.mjs` | 0 |
| `js/math_workspace_tutorials.js` | +1 |
| `js/math_workspace_tutorial_catalog.js` | +60 |
| `css/math_workspace.css` | +1 |
| `math_workspace.html`, `math_workspace_tutorials.html` | 0 each |
| `implement_plan/math_workspace_object_panels.md` | +4 |
| `js/math_workspace_assets_test.js` | +11 |
| `js/math_workspace_sheaf_model_test.js` | +28 |
| `js/math_workspace_tutorial_input_test.js` | +31 |
| `js/math_workspace_overview_add_ui_test.js` | +65 |
| `js/math_workspace_reference_pick_ui_test.js` (new) | +95 |
| `js/math_workspace_sheaf_options_ui_test.js` | +68 |
| `js/math_workspace_tutorial_classes_ui_test.js` | +74 |
| `js/math_workspace_tutorials_map_ui_test.js` | +5 |
| `js/math_workspace_editors/complex.js`, `strand.js` | +2, 0 |
| `js/math_workspace_native_editors_v8.js`, `math_workspace_native_manifest.js` | +6, 0 |

**Product code +169 lines. Lessons +60 lines.**

### Tests

- Build and `build.mjs --check` passed.
- All 25 browser-free workspace tests passed, including every explicitly listed test.
- `calculator_input_drafts_test.js` passed.
- All five changed browser tests passed syntax checks.
- `git diff --check` passed.

### Open issues

Browser execution, screenshots and visual verification remain pending for the main session, as required by the spec.

One discrepancy in the spec is that `math_workspace_drag_regression_test.js` launches a browser despite lacking the `_ui_test` suffix. I syntax-checked it and left execution to the main session.

No known failures in the executed tests. No commit made.
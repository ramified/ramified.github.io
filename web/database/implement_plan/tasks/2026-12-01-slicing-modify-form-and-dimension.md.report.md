Implemented the slicing Modify form and derived dimensions. The workspace shares label width, gap, and typography with the Shadow DOM inspector. At 360 px, all four measured controls aligned exactly, with 13 px labels at weight 600. Reference changes resize assets when safe and preserve coordinates when resizing fails.

**Files changed**

- `css/math_workspace.css`, `math_workspace.html`, and the slicing calculator source and divergence notes
- `js/math_workspace.js`, `js/math_workspace_objects.js`, and `js/math_workspace_slicing.js`
- The live builder, its pinned toolchain and adapters under `js/math_workspace/build/`, and the regenerated bundle, manifest, and slice editor
- Slicing unit and UI tests and the Modify split UI test. The shared pane routing now keeps Assets visible when reopening Modify.

**Tests passed**

- `math_workspace_slicing_test.js` and `math_workspace_slicing_ui_test.js`
- `math_workspace_input_panels_ui_test.js` and `math_workspace_modify_split_ui_test.js`
- `calculator_input_drafts_test.js` and `calculator_input_drafts_ui_test.js`
- `node js/build_math_workspace_native_editors.mjs --check`

Two rebuilds produced byte-identical live outputs, and `git status --short archive/` was empty. The temporary Edge preloader served the role of `.slicing-browser-local.cjs` and was removed. Module resolution now lives in the builder itself. No `.slicing-build-resolver.cjs` remains.

**Open issues**  
No repository issues remain. The sandbox blocked cleanup of three temporary Edge diagnostic profiles.
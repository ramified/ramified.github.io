# Playtest feedback, implementation round 1

## Changes

- **A1** The Young LR URL starts Guide me when `mode` is missing. An unrecognized mode still shows the unavailable notice.
- **A2, A5, B3** Step 5 says “Click λ to select it” or “Tap λ to select it” and unmasks the Assets panel. A plain click on μ while adding the second diagram triggers a modifier hint and preserves λ's selection and the guide position. The touch path still uses Select multiple.
- **A4** The computed LR output is unmasked after Compute and throughout the final tip.
- **A6, B8** Step 6 says “Click Add panel to add the LR decomposition,” with a touch variant. Checking a panel closes Add panel and returns focus to its opener. The next step goes directly to Compute.
- **A13** The guide occupies a row above the open type grid in steps 1 and 3. The list still scrolls when the Young tile is below the visible area.
- **A17** The formula-loading notice is a fixed overlay while formatting loads.
- **B7** Manual computation panels distinguish ready-for-first-compute from stale. Ready panels show “Press Compute.” and the workspace saves successful computation history for later invalidation and restore.
- **B12, B14** The native Young toolbar prints the math asset name before the shape in the existing indicator. The Rows placeholder reads `e.g. 4, 2, 1`.

The guide keeps ×, Back, and Next or Done, with a single instruction and a triggered hint. The removal pass eliminated the Close Add panel instruction, shortened the λ selection and opening instructions, and removed the premature stale badge and input-change message from first-compute panels.

## Files changed

- Tutorial and loading UI — `js/math_workspace_tutorials.js`, `js/math_workspace_tutorial_catalog.js`, `css/math_workspace_tutorials.css`, `js/math_workspace_loader.js`, and `math_workspace.html`.
- Product and native build — `js/math_workspace.js`, `js/math_workspace_objects.js`, `js/math_workspace/build/build.mjs`, and `js/math_workspace/build/editors/object_panels.mjs`. Rebuilt `js/math_workspace_editors/young.js`, `js/math_workspace_editors/double-young.js`, `js/math_workspace_native_editors_v8.js`, and `js/math_workspace_native_manifest.js`.
- Tests — `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_assets_test.js`, `js/math_workspace_tutorial_young_lr_ui_test.js`, `js/math_workspace_objects_ui_test.js`, `js/math_workspace_panel_picker_ui_test.js`, `js/math_workspace_linear_category_ui_test.js`, `js/math_workspace_principal_assets_ui_test.js`, and `js/math_workspace_root_system_ui_test.js`.

The HTML uses `v=20261217-playtest-1` for the affected assets. The two generated entry scripts also retain content hashes in a `build` query parameter. This report uses a new filename because the requested report path already existed.

## Verification

- **Passed** `node js/math_workspace_tutorial_input_test.js`, `node js/math_workspace_assets_test.js`, and `node js/calculator_input_drafts_test.js`.
- **Passed** `node js/build_math_workspace_native_editors.mjs` and the same command with `--check`.
- **Passed** `node --check` on the changed scripts and browser test scripts, including the Young LR, monkey, object, panel-picker, touch, drag regression, and input-draft tests. `git diff --check` also passed.
- The first asset test run followed existing archive references in the test. The test now checks the live native builder and dock sources, and the final run passed.

## Open verification

- The spec assigns Edge runs to the local session. The six Young LR runs, the monkey run and seeds `777` and `31337`, product and draft browser tests, and before/after screenshots at both viewport sizes remain pending.
- Older backups used the same `stale` status for both first-compute and previously computed panels. Restore treats that ambiguous status as first-compute unless the saved renderer contains a result. New backups record the distinction explicitly.

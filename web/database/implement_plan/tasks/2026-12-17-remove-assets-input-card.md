# Remove the "Assets · Input" card

## Goal

The workspace-owned **Assets · Input** card (`ensureAssetsEditor` in `js/math_workspace.js`) must no longer exist.

Today the card has two problems:
- It is visible by default, so a blank workspace shows it. This is caused by `assetState.cards.input: true`.
- It is still the only create/modify form for **variety (non-toric), sheaf and map**. Every other kind already has its own object panel: `young-input`, `matrix-input`, `toric-variety-input`, and so on.

Move variety, sheaf and map to the same model as the other kinds: a per-object **Input panel** opened through `objectWorkspace`, the same way `createAsset` already handles `OBJECT_INPUT_KINDS`. Then delete the card.

## Required behaviour

1. **Blank workspace.** A blank workspace shows no Input card.
   - The card picker (`#workspace-add-card` / `#workspace-card-picker`) no longer offers the workspace-owned "Input" card.
   - Import/Export stays.
2. **Create.** All existing create paths open a new object's Input panel in the side area, exactly like the existing object-panel kinds:
   - Assets "+";
   - right-click Assets blank space → New;
   - any other path that today calls `createAsset('variety'|'sheaf'|'map')` or `prepare-create`.
   The new object gets the same default name it gets today.
3. **Modify.** Right-click → Modify, and `modifyAsset`, open or reveal that object's Input panel. The `capabilityFor(asset).modify` value is non-null for variety, sheaf and map. Toric varieties keep `toric-variety-input`.
4. **Same fields and behaviour.** The new Input panels have:
   - the same fields: name, subtype (Type), the subtype fields, and delete;
   - the same subtype resource loading through `MathWorkspaceLoader`;
   - the same draft, autosave and conflict-resolution behaviour as the card had.

   Reuse the card's existing form renderer and input-instance logic. Do not rewrite the math. If needed, move it into a panel host.

   Follow `implement_plan/input_editing_principles.md`:
   - keep raw drafts;
   - use `listenEditable` / `syncEditableValue`;
   - commit at boundaries.
5. **Object picker.** The card's "Object" kind `<select>` (variety, sheaf, map, young, lie) is not carried over. The panel is already bound to one object.
6. **Delete the card and its dead code.** Remove the card and every remnant:
   - `ensureAssetsEditor`, `revealAssetsEditor` and `editorForm`;
   - the `'input'` workspace-owned slot (`workspaceOwnedCardSlot('input')`, `assetsCardState.slots.get('input')`);
   - `assetState.cards.input`, `assetState.editorCard` and `editorRecord`;
   - the `prepare-create` / `select-for-modify` actions, if nothing needs them any more;
   - the card's CSS (`.workspace-assets-input-card`) and test hooks in `MathWorkspaceAssetsTest`.

   Keep anything that still has a real caller. `grep` must find no `Assets · Input` and no `workspace-assets-input-card` in live code.
7. **Saved workspaces.** Saved workspace or layout state that mentions the old input card must still load without errors. Ignore the old entry.
8. **The `sheaf-input` legacy panel.** This is the "Input" panel with a "Modify object" slot and `sheafInput: true` in `js/math_workspace_objects.js`. It belongs to the sheaf calculator. Keep it working.
   - If it is the natural home for the new variety, sheaf and map Input panels, you may reuse it.
   - Otherwise add new ids. `variety-input`, `sheaf-object-input` and `map-input` are suggestions; pick ids that do not collide.
   - Say in the report which you chose and why.

## Files (expected)

- `js/math_workspace.js`
- `js/math_workspace_objects.js`
- possibly `js/math_workspace_slicing.js` (`inputType`)
- `css/math_workspace.css`
- `math_workspace.html` and `math_workspace_tutorials.html`: cache-query bumps for every changed script or stylesheet
- the tests listed below

Do **not** touch:
- `web/database/archive/`;
- `../main/recommend.html`.

## Tests

The user has explicitly allowed editing `js/math_workspace_drag_regression_test.js`.

Rewrite the assertions that check the card so they check the new Input panel. Do not delete them. The intent must be kept:
- **Title follows the bound object:** "X · Input", plus rename.
- **A → B → A restores an invalid draft** with its owner.
- **New-object titles.**
- **Selection does not retarget.**

Tests that reference the card today:
- `js/math_workspace_asset_views_ui_test.js`
- `js/math_workspace_card_identity_test.js`
- `js/math_workspace_ci_naming_ui_test.js`
- `js/math_workspace_complete_intersection_ui_test.js`
- `js/math_workspace_drag_regression_test.js`
- `js/math_workspace_objects_ui_test.js`
- `js/math_workspace_repair_inputs_ui_test.js`
- `js/math_workspace_sheaf_options_ui_test.js`
- `js/math_workspace_tensor_editor_ui_test.js`
- `js/math_workspace_tensor_geometry_ui_test.js`
- `js/math_workspace_tutorial_young_lr_ui_test.js`
- `js/math_workspace_variety_naming_ui_test.js`
- `js/math_workspace_variety_subtype_ui_test.js`
- `js/math_workspace_assets_test.js`
- `js/math_workspace_autosave_ui_test.js`

Add one assertion: on a blank workspace there is no Input card and the card picker does not offer it.

Known failures on HEAD before this change. Record the baseline yourself first; do not count these as regressions:
- `math_workspace_creation_test.js`
- `math_workspace_assets_test.js` (the VM lacks `MathWorkspaceSlicing`)
- `math_workspace_asset_views_ui_test.js`

## Acceptance commands

Run from `web/database`:

```
node js/calculator_input_drafts_test.js
node js/calculator_input_drafts_ui_test.js
node js/math_workspace_card_identity_test.js
node js/math_workspace_drag_regression_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_variety_naming_ui_test.js
node js/math_workspace_variety_subtype_ui_test.js
node js/math_workspace_sheaf_options_ui_test.js
node js/math_workspace_ci_naming_ui_test.js
node js/math_workspace_complete_intersection_ui_test.js
node js/math_workspace_repair_inputs_ui_test.js
node js/math_workspace_tensor_editor_ui_test.js
node js/math_workspace_tensor_geometry_ui_test.js
node js/math_workspace_autosave_ui_test.js
node js/math_workspace_creation_groups_ui_test.js
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_tutorial_monkey_ui_test.js
```

Browser (`*_ui_test`) tests may not run in the Codex sandbox. If so, say which ones you could not run; the main session will run them.

## Report

Write the report to a **new** file: `implement_plan/tasks/2026-12-17-remove-assets-input-card.codex.report.md`. Include:
- the chosen panel ids;
- what was deleted;
- the test results, before and after;
- anything left undone.

## Local acceptance (main session)

### Test results (run locally, outside the Codex sandbox)

Pass: `calculator_input_drafts_test`, `calculator_input_drafts_ui_test`, `math_workspace_card_identity_test`, `math_workspace_drag_regression_test`, `math_workspace_objects_ui_test`, `math_workspace_variety_naming_ui_test`, `math_workspace_variety_subtype_ui_test`, `math_workspace_sheaf_options_ui_test`, `math_workspace_ci_naming_ui_test`, `math_workspace_complete_intersection_ui_test`, `math_workspace_tensor_editor_ui_test`, `math_workspace_autosave_ui_test`, `math_workspace_io_ui_test`, `math_workspace_numbers_ui_test`, `math_workspace_creation_groups_ui_test`, `math_workspace_tutorial_input_test`, `math_workspace_tutorial_monkey_ui_test`, `math_workspace_tutorial_young_lr_ui_test`.

Pre-existing failures (fail the same way on HEAD, not regressions):
- `math_workspace_repair_inputs_ui_test` — "reading 'mount'";
- `math_workspace_tensor_geometry_ui_test` — "reading 'editor'";
- `math_workspace_asset_views_ui_test` — "Settings is centered on desktop".

### Test fixes made by the main session

- `math_workspace_drag_regression_test.js`: `evaluate()` installs the input helpers in the current document.
- `math_workspace_sheaf_options_ui_test.js`: the create-title expectation is E₂ (the fixture already has E).
- `math_workspace_variety_subtype_ui_test.js`: uses `api.renderAssetInput(inputInstance())`; `renderAssetInput` is exported on `MathWorkspaceAssetsTest`.
- `math_workspace_tensor_editor_ui_test.js`: waits for rows, awaits `importText`, reopens the panel after reload.
- `math_workspace.html`: `math_workspace.js` cache query bumped to `20261217-object-input-2`.

### Screenshots (1440×1000, CDP, fresh profile)

Before = clean HEAD checkout; after = working tree. Files in the session scratchpad `rmshots/`:
- `before-a-blank.png` / `after-a-blank.png` — blank workspace. Before: a "New Variety · Input" card (Object select, Name, Type, Dimension, Add) sits under Import / Export. After: only Import / Export. No `.workspace-assets-input-card` and no "Assets · Input" text in the DOM.
- `before-a2-picker.png` / `after-a2-picker.png` — Add panel picker on a blank workspace. After: "Workspace | Import / Export" only. After creating X the picker lists Properties / Open / display / Workspace (Import / Export); no Input entry.
- `before-b-new-variety.png` / `after-b-new-variety.png` — Assets "New object" → Variety (real clicks). Both open "X · Input" at the top of the side area with Name focused. After adds the standard ↗ "Move to main area" button; the stale status line "Created X. Edit it in the Input card." under Import / Export is gone.
- `after-c-variety.png`, `after-c-sheaf.png`, `after-c-map.png` — X, then E, then f created in one session; each gets its own Input panel, newest on top.

### Removal pass (new variety / sheaf / map Input panel)

Visible elements:
- Header: drag handle, "<name> · Input" title, autosave status ("Saved"), pin, ▾ collapse, ↗ move to main area, ↑, ↓, ×.
- Variety: Name, Type, subtype fields (e.g. Dimension), Save now, Delete.
- Sheaf: Name, Type, Base variety (asset picker), Rank (source select Value/Expression/Asset + value), Save as Number, Save now, Delete.
- Map: Name, Type, Domain, Codomain, Save now, Delete.
- No permanent instructional sentences.

Removed compared with the old card: the "Object" kind select; the blank "New Variety · Input" Add form and its Add button; the "Editing" state label; the Import / Export status sentence "Created X. Edit it in the Input card."; the always-visible card on a blank workspace.

Added: ↗ "Move to main area" (standard object-panel chrome, same as other kinds).

Remaining candidates (not changed): "Save now" is the primary filled button although autosave is on, so the surface's one primary action is a redundant save; "Save as Number" on the sheaf panel is always shown.

### Observations

- Behaviour change: the old card retargeted one card per new object; now each New opens its own Input panel, so creating X, E, f stacks three Input panels in the side area. This matches the other object-panel kinds (spec requirement 2) but makes the side column grow quickly.
- No product bug found in the create path.

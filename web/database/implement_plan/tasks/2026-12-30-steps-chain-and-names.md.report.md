Implemented the equality chain, selectable reasons, automatic sheaf and map names, and updated lessons. Removed inline reasons and the special-case ℰ conversion.

### Files changed

| File | Added / removed |
|---|---:|
| `class_panels.mjs` | +55 / −11 |
| `math_workspace_native_editors_v8.js` | +189 / −183 |
| `math_workspace_native_manifest.js` | +1 / −1 |
| `math_workspace_homology_panels_ui_test.js` | +2 / −2 |
| `math_workspace.js` | +89 / −36 |
| `math_workspace_assets_test.js` | +70 / −0 |
| `math_workspace_tutorial_catalog.js` | +35 / −21 |
| `math_workspace_tutorial_input_test.js` | +40 / −16 |
| `math_workspace_tutorial_classes_ui_test.js` | +1 / −1 |

### Tests

- **16/17 specified Node tests passed** in the workspace.
- `assets` passed against staged HTML with the updated cache hash.
- `calculator_input_drafts_test.js` passed.
- Staged build and `--check` passed.

### Open issues

- Bundle ID `6af3c2beeb1aecf2`, manifest ID `094d0e32ba48ac3c`.
- The live build also requires generated `js/math_workspace_editors/complex.js`, outside the specified file list. I left it and both HTML pages untouched. The workspace build check therefore reports stale output.
- Browser tests and visual verification were excluded by the spec. The lesson 3 UI test still needs the additional equals-sign click before its completion assertion.

No commits or resets were made.
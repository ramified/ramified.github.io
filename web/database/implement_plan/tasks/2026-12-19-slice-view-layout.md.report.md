Implemented Part B. The slice views now have a compact toolbar, shared Display options popover, larger canvas, and visible Frame recovery controls when needed.

### Files changed

- Workspace slicing and Young diagram adapters, object controls, and CSS.
- Workspace slicing source and `DIVERGENCE.md`.
- Generated editor bundles, manifest, and page cache queries.
- Extended `math_workspace_slice_drag_ui_test.js`.
- Updated `asset_views_ui_test` and `geometry_collection_ui_test` to open Display options before checking moved controls.

Removed the four general canvas badges, displayed-object count, duplicate frame name, and group headings.

### Tests

**Passed:** Native build and build check, slicing tests, touch tests, tutorial input tests, and modified test syntax checks.

**Blocked:** All 12 prescribed browser tests were attempted. The sandbox could not connect to Edge’s DevTools endpoint.

### Open issues

Desktop and phone layout verification, browser regression results, and comparison against known baseline failures remain pending in the main session.
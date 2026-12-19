Implemented Part A of the slice-view specification, including drag rotation, depth shading, Move slice, shared frame persistence, and Reset view.

### Files changed

- Slicing and viewport adapters, workspace slicing source copies, and frame asset handling.
- `DIVERGENCE.md`, generated editor bundles, manifest, and page cache queries.
- Added `math_workspace_slice_drag_ui_test.js`.
- Removed the obsolete Touch drag row and its corresponding layout assertion.

### Tests

**Passed**

- Native editor rebuild and build check
- Slicing, touch, tutorial input, and calculator input-draft tests
- Rotation mathematics check
- New regression test syntax check

**Blocked**

All seven prescribed browser UI tests and the input-draft UI test were attempted. The sandbox could not connect to Edge’s DevTools endpoint.

### Open issues

Browser verification, the 120-cell drag timing, and comparison against the previously known UI failures remain pending in the main session.


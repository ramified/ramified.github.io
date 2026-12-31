Implemented Round 5B within the specified file list. No commits or bundle build.

### Changes

| Section | Added | Removed |
|---|---:|---:|
| Curve flicker | 8 | 1 |
| Graph types and presets | 107 | 45 |
| Import / Export | 79 | 28 |
| Graph Display name | 13 | 1 |
| Layout timing | 19 | 68 |
| **Total** | **226** | **143** |

**Files changed** — `math_workspace_objects.js`, `math_workspace_topology.js`, `math_workspace_topology_ui.js`, `mosaic_calculator.js`, `mosaic_calculator.html`, `mosaic_panels.mjs`, and seven associated test files.

### Tests

All six required Node tests passed, including all 225 curve pictures. Input drafts, knot operations and panel catalog tests also passed.

All 12 changed JavaScript files passed `node --check`. HTML passed a separate parser comparison. Original line endings were preserved.

### Lesson changes

- Added `select[aria-label="Type"]` with values `dual` and `metric`.
- Added presets Theta graph, Cycle, Dumbbell and K₄.
- Added `.graph-display-name`, replacing `view`.
- Removed both graph checkboxes and the redundant `dual` data field.
- Removed graph Definition, its explanation, Apply definition, Reset draft, and their `data-topology-definition`, `data-topology-apply`, `data-topology-reset` selectors. Knot controls remain.
- Removed `#dual-graph-layout-time` and its timing state.

### Open issues

**Add panel still suggests Boundary Divisors for metric graphs.** The panel rejects them correctly, but `math_workspace_panel_catalog.js` ignores the compatibility filter and is outside the authorized file list.

The main session should rebuild and run the updated browser tests, checking form order, graph renaming, metric visibility, curve stability and Compute/Stop row alignment.
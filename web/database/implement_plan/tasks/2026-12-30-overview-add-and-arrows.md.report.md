Implemented the Overview object creation, draggable arrow ends, map spacing, and revised six-step lesson. Rebuilt the workspace bundles and bumped cache queries. Removed the old “Add / select” wording and merged the separate Overview explanation into the opening step.

### Files changed

Line counts are relative to the workspace at the start of this task.

| File | Added / removed |
|---|---:|
| `js/math_workspace_objects.js` | +50 / −6 |
| `js/math_workspace/build/editors/overview_arrows.mjs` | +103 / −0 |
| `js/math_workspace/build/editors/object_panels.mjs` | +65 / −7 |
| `css/math_workspace.css` | +1 / −0 |
| `js/math_workspace_tutorial_catalog.js` | +58 / −9 |
| `js/math_workspace_overview_add_ui_test.js` (new) | +189 / −0 |
| `js/math_workspace_tutorial_classes_ui_test.js` | +69 / −13 |
| `js/math_workspace_tutorial_input_test.js` | +43 / −5 |
| `math_workspace.html` | +5 / −5 |
| `math_workspace_tutorials.html` | +1 / −1 |
| `implement_plan/math_workspace_object_panels.md` | +6 / −3 |
| `js/math_workspace_editors/complex.js` | +209 / −209 |
| `js/math_workspace_native_editors_v8.js` | +483 / −483 |
| `js/math_workspace_native_manifest.js` | +1 / −1 |

### Tests

**Passed** — build, bundle freshness check, objects, panel catalog, panel registry, sheaf model, and tutorial input tests. Additional Node smoke tests passed for arrow geometry, picking, cancellation, and endpoint changes.

**Browser tests blocked** — Edge failed to start successfully in the sandbox. The Overview drag and new Add tests stalled during startup. The remaining selection, self-loop, open-display, classes, Young/LR, and monkey browser tests were not run. All eight browser scripts passed syntax checks. I followed the spec’s instruction against browser workarounds.

### Open issues

- Browser interactions, touch behavior, viewport checks, and before/after screenshots remain unverified.
- Product JavaScript grew by 205 net lines, above the approximate 130-line target. Straight arrows required separate endpoint handling because they lack native end controls and bypass curved-arrow clipping. Lesson code grew by 49 net lines.
- Preserved the existing guide-only lesson configuration while updating its replay behavior.

All pre-existing workspace changes were preserved. No commit was made.
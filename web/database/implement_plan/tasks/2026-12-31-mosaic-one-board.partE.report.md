# Mosaic Space · Part E

Open owns the editable board. Modify is a draft-safe form. Homology, Billiards and Poincaré Disk share the board through a page-local session per space. The session keeps curves, tile-local motion samples, click actions and a single animation clock. Surface changes reset curves and motion. Changing only the display metric preserves them.

## Files and final line counts

```text
  171  math_workspace.html
  659  css/math_workspace.css
 4027  js/math_workspace.js
 2952  js/math_workspace_objects.js
  210  js/math_workspace_mosaic.js
  487  js/math_workspace/build/editors/mosaic_panels.mjs
 1551  js/math_workspace/sources/mosaic_calculator.html
19299  js/math_workspace/sources/js/mosaic_calculator.js
    1  js/math_workspace_native_manifest.js
39977  js/math_workspace_native_editors_v8.js
 4968  js/math_workspace_editors/mosaic.js
  792  js/math_workspace_assets_test.js
  286  js/math_workspace_mosaic_test.js
  478  js/math_workspace_mosaic_ui_test.js
  180  js/math_workspace_mosaic_ownership_ui_test.js
  152  js/math_workspace_mosaic_motion_ui_test.js
  149  js/math_workspace_lazy_loading_ui_test.js
  218  js/math_workspace_surface_loops_ui_test.js
  306  js/math_workspace/sources/js/mosaic_poincare_view.js
```

## Checks

- All 26 browserless workspace tests and calculator_input_drafts_test.js passed in parallel. No tutorial failures. The tutorial input test passed all 31 fixtures.
- Both node build.mjs and node build.mjs --check passed with 12 native editor factories and a 6.3 MB classic bundle.
- Five updated browser tests passed node --check. Browser tests were not run. The input panels test contained no affected list.

## Removal pass and open points

Removed duplicate boards, the background badge, repeated grid controls, the Modify warning and “on” after Multi-edges. Modify has no buttons. The board keeps Begin second / Finish. Homology keeps Compute H₁, Draw a loop and Reset. Both motion panels keep Play/Pause, Place ball and Restart, plus Clear in Billiards or Recenter in the disc. Instructions appear with the relevant action.

Browser verification remains for gestures, split layout, transitions and playback restore. Lessons remain unchanged. Per E9, Universal Cover and Follow ball buffering remain for Part G.

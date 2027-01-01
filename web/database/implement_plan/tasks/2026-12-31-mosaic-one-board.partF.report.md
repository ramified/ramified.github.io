# Mosaic Space · One board

Parts E and G were already in the working tree. Part F now uses Mosaic Canvas throughout. Show me the result opens a torus. Postscripts supply the genus-two example when needed and preserve a learner’s reversed seam. Follow ball starts checked, so placement replaces the old checkbox step.

## Files changed in this pass

Final line counts follow.

```text
  505 js/math_workspace/build/editors/mosaic_panels.mjs
19616 js/math_workspace/sources/js/mosaic_calculator.js
 1544 js/math_workspace/sources/mosaic_calculator.html
 5139 js/math_workspace_tutorial_catalog.js
 5659 js/math_workspace_tutorial_input_test.js
  439 js/math_workspace_tutorial_closed_surfaces_ui_test.js
 6321 js/math_workspace_editors/mosaic.js
41330 js/math_workspace_native_editors_v8.js
    1 js/math_workspace_native_manifest.js
  171 math_workspace.html
   41 math_workspace_tutorials.html
```

The classic bundle went from 6,642,647 to 6,642,789 bytes in this pass. The repository version was 7,151,947 bytes. No workspace references remain to the five modules removed in G.

## Verification

All 27 workspace Node suites passed, including Mosaic, Universal Cover (12.39 s) and the tutorial fixtures. Input drafts and surface loops passed. The adapter smoke test, build and `--check` passed. Tests covered all 20 chain starts in both directions and nine holes in both modes. A corner-crossing chain can restart on the opposite edge. One click with Multi-edges off leaves a pending side until the next click.

Cover setup on square genus-two boards took 113 ms and 1,018 ms at 5 × 5 and 20 × 20. Removing one more tile and computing both pictures took 320 ms and 3,202 ms respectively.

## Removal pass and open checks

Removed move, split, orientation-repair and Follow ball setup instructions. Kept the standard Back, Next/Done and × controls. No extra buttons. Ten browser scripts passed syntax checks. Per spec, browser runs, touch playtesting, screenshot comparisons and flicker checks remain for the main session.

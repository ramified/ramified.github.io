# Closed surfaces · Part C and R1/R2

The 445-line SurfaceLoops integration includes the cusp inset. Loops stay out of saves and exports. Three panels share one 700 px container rule. Motion panels no longer highlight tiles.

The removal pass kept Compute H₁, Show basis, Relax, Draw a loop, Reset and Label position. It removed both experimental panels, manual tracing, per-generator editing and permanent instructions.

## Files

Changes since Part B.

| File | Added | Removed |
|---|---:|---:|
| js/math_workspace/sources/js/mosaic_calculator.js | 571 | 7,326 |
| js/math_workspace/sources/mosaic_calculator.html | 29 | 257 |
| js/math_workspace/build/editors/mosaic_panels.mjs | 3 | 9 |
| js/math_workspace_mosaic.js | 0 | 2 |
| js/math_workspace_topology.js | 1 | 1 |
| css/math_workspace.css | 25 | 0 |
| math_workspace.html | 5 | 5 |
| js/math_workspace_mosaic_test.js | 39 | 4 |
| js/math_workspace_mosaic_ui_test.js | 1 | 1 |
| js/math_workspace_mosaic_motion_ui_test.js | 37 | 2 |
| js/math_workspace_surface_loops_ui_test.js | 208 | 0 |
| js/math_workspace_editors/mosaic.js | 49 | 277 |
| js/math_workspace_native_editors_v8.js | 743 | 971 |
| js/math_workspace_native_manifest.js | 1 | 1 |

Mosaic fell from 1,114,469 to 968,791 bytes raw and 322,019 to 282,122 bytes gzip.

## Verification

- Build, `--check`, syntax and `git diff --check` passed. I used the Node builder because no npm script exists.
- 13/14 Node suites passed across Mosaic, homology, Poincaré, complete interior, input settings, drafts and tutorials. All eight surfaces preserved basis classes. Genus-2 lengths were 5.000, 4.000, 4.731 and 5.000.
- The pre-existing standalone cache assertion failed at `mosaic_calculator_glue_flap_test.js:446` (`shared-interior-4`). Left untouched.
- Edge was unavailable in the sandbox. Browser tests were written and syntax-checked only. Real pointer behavior and panel visibility still need browser verification.

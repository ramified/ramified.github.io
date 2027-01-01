**File changed**  
[《绳圈为什么在锥点打折？》](implement_plan/ui_review_screens/closed-surfaces/cusp-explained.html) — four self-contained Chinese pages with MathML, embedded figures, code references and experimental evidence. No other files changed.

**Confirmed causes**
- The old solver optimized a different path from the one it drew. Removing a stale vertex bridge reduced endpoint bends from 91° and 108° to 22° and 26° without moving any particles.
- Delayed tile updates caused alternating substeps to nearly cancel.
- Restoring an obsolete vertex event caused 319 later movement rejections.

**Tests passed**
- `node js/mosaic_calculator_elastic_band_test.js`
- Node reproduction and controlled experiments.
- New-engine checks covering eight surfaces, 25 loops and 162 vertices.
- Browser checks for four-page A4 printing, mobile layouts and offline rendering.

**Open issues**  
Boundary surfaces remain untested. The suspected apex cutoff did not explain the reproduced early zigzags.
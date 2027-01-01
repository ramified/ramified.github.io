# Document: how the cusp problem was solved, and what the old solver missed

Reader: the owner of this site, a mathematician who wrote the old solver with AI help and is curious why it never worked. Language: Chinese, with the
English term in brackets at the first use of a mathematical term, for example 锥点（cone point）.

Output: one self-contained file, `implement_plan/ui_review_screens/closed-surfaces/cusp-explained.html` (this folder is ignored by git). Formulas in MathML, no
external scripts or fonts, pictures embedded as data URIs. Change no other file.

Questions to answer, in this order:
1. What went wrong on the screen (picture old-genus2.png; old-torus.png shows that surfaces without cusps were fine).
2. What the old solver does near a cone point. Read js/math_workspace/sources/js/mosaic_calculator.js, lines 17183-23022, above all
   homologyCordConstructionRoute, the vertexEvent and vertex bridge code, mapHomologyLocalPhysicsPolar, invertHomologyLocalPhysicsVector,
   traceHomologyLocalCarrierMotion, resolveQuotientElasticBandMotion and stepQuotientElasticBandMacro.
3. What it missed. Find this in the code; do not guess. Test every suspected cause by an experiment in node (js/mosaic_calculator_elastic_band_test.js
   shows how to build a board and a band without a browser) and say which causes are confirmed, which are only plausible, and which you ruled out.
4. The new method: disc coordinate w = z^(1/β), the disc of constant curvature, the midpoint step with its Christoffel term, the choice of the
   lift. Source: material/new-engine.js and the sections "Solver" and "Dragging" of 2026-12-31-closed-surfaces-lesson.md. Derive the constants
   k and c briefly.
5. Why one formula covers every corner, and which limits remain (length changes inside the disc, several geodesics in one class for angles below
   2π, boundary not tried).

Style: 2-4 pages, short paragraphs, plain words, no praise. Claims about the old code carry file:line. Figures: old-genus2.png, new-genus2.png,
new-many.png and one simple own SVG of the disc chart. Muted teal lines, no orange.

Report: the confirmed causes with their evidence in at most 200 words.

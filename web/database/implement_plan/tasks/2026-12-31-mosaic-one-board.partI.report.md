Implemented **Part I only**. Part J and the lesson catalog remain untouched.

### Changes

1. **Arrow** — Universal Cover now shows the ball’s direction before and during playback, across every model and picture, with the board’s colour and arrow size. An unaimed ball has no arrow.

2. **H₁ basis** — The worker selects short integral generators crossing tile interiors and glued sides. It handles torsion and includes a verified fallback. Labels and arrows are positioned automatically. The genus-2 example produces the sketch’s lengths of 5, 5, 4 and 4.

3. **Homology panel** — Drawing and Relax work before computation. Reset restores the original samples exactly. Dragging starts relaxation. Curve names, classes and right-aligned lengths share individual rows. Sessions, checkpoints and saved workspaces preserve curve state.

4. **Presets** — Added all 12 requested presets in two groups, with automatic matching and English and Chinese labels. Fixed the Möbius strip’s boundary count.

### Removal pass

Removed manual label positioning and its saved state, edge-following generators, `cellularLoop`, the separate Reset button, Relax checkbox, duplicate result line and unused workspace preset payloads. Reused existing controls and styles.

### Verification

| Check | Result |
|---|---|
| 27 browser-free workspace tests | Passed |
| Surface loops and editable-input drafts | Passed |
| Combined test run | 29/29 in 44.43 s |
| Build / `--check` | Passed in 2.02 / 2.06 s |
| 20 × 20 torus / genus 2 | Median 63 / 28 ms |

All 12 presets passed independent integral-basis checks and native JSON round trips. An additional 600 randomly glued boards passed. Tutorial input passed, including Geodesics.

Cache queries were bumped.

**Open verification:** Four browser tests were updated and syntax-checked, but browser execution and visual acceptance remain pending as requested. No git changes were issued, and the standalone calculator and archive were untouched.
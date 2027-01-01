# Slimming the Mosaic part of the Math Workspace

Status (2026-12-31): the user wants this done together with the lessons (2026-12-31-closed-surfaces-lesson.md), as one batch. The user gave the go-ahead on 2026-12-31 ("可以把教程实现了"). No commit.
Scope: the workspace only (js/math_workspace/**, js/math_workspace_mosaic.js, math_workspace.html). Not touched: Ramified Minigames, js/billiards,
presets/ramified_minigames, the standalone page mosaic_calculator.html with js/mosaic_calculator.js, web/database/archive.

Measured: the first Mosaic panel downloads 651 KB (gzip): editor bundle 415, knot data 169, link data 67. The build packs 77 preset files of the games
(presets/ramified_minigames, 192 KB raw, about 22 KB gzip) into the editor bundle: editorResources.mosaic.presets in js/math_workspace/build/build.mjs.
They go too (an earlier version of this file said they were not downloaded; that was wrong). Sizes below are gzip sizes of the unminified source, so they are rough.

| Item | Size | Note |
|---|---|---|
| Game parts: Sokoban, Lianliankan, billiards rack and pockets, Hex, chess and other pieces | about 20 KB, 2000 lines | "Pieces" in the input mode of a Mosaic Diagram goes away |
| The whole panel "Universal Cover (experimental)", mosaic-wander: Tile exploration, smoke controls, its Complete interior view | about 11 KB, 1300 lines | no replacement; the Poincaré Disk panel shows the universal cover |
| Old geodesic code and its two experimental panels | about 46 KB, 5000 lines | only together with the new solver |
| Load knot and link data only when a knot needs them | 236 KB less for a Mosaic Space | js/math_workspace_loader.js, editorResources |

Keep: the single ball (backgroundBilliard), needed for the billiards lesson and for Play in the Poincaré Disk.

Decision by the user (2026-12-31): "universal cover" means the Poincaré Disk panel. The fan light and the round light are not the universal
cover in the mathematical sense; they stay in the games and do not come into the workspace.

Open: old workspace files that contain pieces. Proposal: they open, the pieces are dropped with one line of notice. The same for a saved
layout with an open Universal Cover panel: the panel is left out.

Implemented A–G from the spec. No commit was made. Existing workspace changes and file line endings were preserved.

### Changes

| Item | Implementation |
|---|---|
| A | New side panels replace off-screen panels near the top, below pinned panels. |
| B | Enabled ↑ and ↓ for docked property cards using the workspace’s existing ordering controls. |
| C | Added contextual close, move, and scroll guidance. Scrolling dismisses panel suggestions for that step. |
| D | Highlighted matching objects in all three visible locations and suppressed the previous selection’s fill while picking. |
| E | Lessons 3 and 4 now guide creation, selection, and editing through the Overview while retaining Assets alternatives. |
| F | Split the curve and ideal-sheaf steps. Added an optional drag tip using the editor’s existing arrow geometry. |
| G | Added graph-specific SVG thumbnails with genus labels, loops, parallel edges, legs, and size-limit fallbacks. |

### Files changed

18 files, **+771 / −402 lines**, measured against the starting workspace.

| Files | Added / removed |
|---|---:|
| `math_workspace.js`, `math_workspace_objects.js` | +8 / −3 |
| `math_workspace_tutorials.js`, `math_workspace_tutorial_catalog.js` | +102 / −53 |
| `math_workspace_asset_icons.js`, `math_workspace.css` | +42 / −4 |
| `overview_arrows.mjs`, `object_panels.mjs` | +24 / −3 |
| Five requested test files | +290 / −34 |
| Generated complex editor, native bundle and manifest | +290 / −290 |
| Both workspace HTML pages | +15 / −15 |

### Copy and removal pass

- “Choose f₂, or click it in Assets.” → “Click f₂ in the picture.” or “Choose f₂.”
- “Click ℐ_C to select it.” → “Click ℐ_C in the picture to select it.”
- “Right-click ℐ_C and choose Modify.” → “Double-click ℐ_C in the picture to modify it.”
- Removed the redundant curve introduction and extra Assets directions.
- Added the contextual panel hints and “Drag C until its arrow is clear of f.” No new buttons were introduced.

### Tests

| Check | Result |
|---|---|
| Native editor build and `--check` | Passed |
| Tutorial input tests, including new coverage | Passed |
| All eligible non-browser workspace test files | **25/25 passed** |
| `node --check` on changed and new UI tests | **12/12 passed** |
| Additional panel-placement and graph-rendering checks | Passed |
| Cache versions and `git diff --check` | Passed |

**Open issues:** Browser execution and screenshot verification remain with the main session, as explicitly required by the spec. No failures remain in the checks run here.
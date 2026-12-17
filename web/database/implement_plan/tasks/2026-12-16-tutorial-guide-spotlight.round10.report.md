# Tutorial spotlight Round 10

Implemented batch 2 items 1–6 on top of the existing Young diagram walkthrough and guide.

- Back restores an in-memory workspace checkpoint. An action step is available to repeat. A drawing or reshape step keeps the edits made before Next. The checkpoint restores assets, diagram rows, panels, selection, touch multiselect, tabs, panes and split state. It uses the workspace's saved computation state and requests Compute if a current LR equation cannot be restored.
- Reshape tracks committed changes to the rows of either operand. Reversing a real edit still counts, and the diagrams must meet the input limits before Next is enabled.
- The spotlight uses an SVG mask so it can highlight + and the Assets background together. Opening the diagram's context menu highlights Open and changes the instruction to “Choose Open.” Modify, Rename and Delete remain blocked by the tutorial guard. Creating a Young diagram through the product's New object dialog opens its ordinary Modify panel, which accounts for those panels appearing during the guide.
- Placement reserves the highlighted targets, controls and room for the action's result. The picker has a stable placement anchor while its spotlight switches between the LR row and the list. Wheel, scrollbar and touch swipe input can scroll the list.

## Paths checked in the lesson definitions

| Step | Paths |
| --- | --- |
| Create λ and μ | New object, + → New object, or right-click or long-press empty Assets space → New |
| Open and draw λ and μ | Double-click or double-tap the tile, right-click or long-press → Open, or Enter on the selected tile. Draw using cells or adjust rows and columns. |
| Select λ and μ | Click λ and Ctrl/Cmd-click or Shift-click μ. On touch, tap λ, long-press it → Select multiple, then tap μ. |
| Add LR | Add panel or + → Add panel, then tick LR. Use the wheel, scrollbar or swipe to find the row. |
| Compute | Click or tap Compute. The result remains available during the optional tab-drag tip. |
| Reshape | Click or tap cells, or edit the grid controls, then Compute on the next step. |

## UI removal pass

The guide still has ×, Back when available, and one Next or Done action. The instruction shows one cue at a time and the hint appears on demand. The Open menu cue replaces the double-click instruction while that menu is visible. The floating picker cue replaces the empty spotlight when the option is out of view. The result note still contains its title, equation, Show me how and ×.

## Files and verification

- Tutorial engine, catalog and stylesheet, workspace checkpoint and Young edit integration, the input and two UI test files, the tutorial principles, and cache queries in both tutorial entry pages.
- Passed `node js/math_workspace_tutorial_input_test.js`, `node js/math_workspace_io_test.js`, `node --check` for all six modified JavaScript files, and `git diff --check`.
- `node js/math_workspace_creation_test.js` failed at line 18 on the asset display-route assertion. The test and both modules it imports are unchanged by this round.
- Browser tests cannot run in the sandbox. The six-run browser acceptance, monkey seeds and before/after screenshots remain pending. The added UI coverage includes mouse and touch paths, repeated Back, picker scroll and menu blocking.
- When a viewport offers less room than even the compact bar needs, the fallback prioritizes reaching the guide controls. Collision-free placement in that case remains open.

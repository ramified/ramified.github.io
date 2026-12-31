# Feedback round 3: panels, Overview guidance, graph icons (2026-12-30)

The reasons and the user's words stand in `2026-12-30-stable-curves-feedback.md`. G1, G2, G3, G4, G8, G9 and the thinner focus frame are done by the main session; do not touch them. This spec covers G5, G6, G7, G10 and the graph icons.

Read first: `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md`. Rules for this work: smallest solution for the normal case, one shared helper instead of two similar ones, delete code that becomes unused, no new visual style. Do not commit. Do not start a browser; the main session runs the UI tests. Keep the line endings of every file (several are CRLF). Never touch `archive/` or the classic pages.

## A. New side panel opens where it can be seen (G5, product fault)

`placeSide` in `js/math_workspace_objects.js`: a new Input or picture takes the place of the old unpinned one. If the head (`.card-head`) of that old panel is completely outside the window (`bottom <= 0` or `top >= innerHeight`), the new panel goes where a first panel goes: below the pinned panels, else to the top. If the head is visible, nothing changes. An editor opened from another editor (`owner`) stays below it. No scrolling. About 3 lines.

## B. ↑ and ↓ of Characteristic Classes, Step by Step and the other docked property cards (G5)

They are always disabled: the card stands alone in its own dock, and `js/math_workspace.js` mounts it (`onCardAction` near line 107) without `getCardActionState`. `dock.mjs` already supports both. Pass `getCardActionState: () => workspaceOwnedCardActionState(inspectorHost)` and answer the action `move` with `moveWorkspaceOwnedCard(inspectorHost, delta)` (returns true when it moved). Check that the factory of the complex editor hands the option on to `createCardDock`, and that the buttons are refreshed when a panel opens, closes or moves.

## C. Lesson engine: make room for a target below the screen (G5)

`js/math_workspace_tutorials.js`, where `pageScrollInstruction` is used. Only for a step that is not done, only when the target lies in `#workspace-cards` below the screen:

1. There is a side panel above the panel of the target that this step does not need (its node neither contains nor is contained in one of the step's `workArea`/`unmasked` nodes, and it is not pinned), and its × is in view: ring on that ×, × is clickable, text `Close this panel to make room, or scroll down.` (touch: `… or swipe up.`). One panel at a time.
2. Otherwise, if the head of the target's own panel is in view and its ↑ is enabled: rings on its ⋮⋮ and its ↑, both usable, text `Drag this panel to the top, or press ↑.`
3. Otherwise the present scroll text.

Once the user has scrolled the page during the step, only the scroll text is used for the rest of that step. Nothing is closed, moved or scrolled for the user. One function, about 30 lines. Works for every lesson; steps with `cue.scrollArea`, open menus and dialogs keep their present behaviour. Property cards have their head in a shadow root.

## D. Picking an object: one look in all places (G7)

1. `pickCue` in `js/math_workspace_tutorial_catalog.js`: ring the object in the picker, in the Overview and in Assets, wherever it is visible in the window (now only one of the two others). All ringed places are clickable, as today. Text: `Click f₂ in the picture.` if it is visible in the Overview (`Tap` on touch, use `activate()`), otherwise `Choose f₂.` Assets is never named, and nothing asks to open it.
2. Product: while objects are being picked (candidates are marked), the last selection loses its fill and coloured border in Assets and in the Overview; candidates keep their thin border. It comes back afterwards. CSS only, with `:has(.is-pick-candidate)`; in the Overview also for `.is-map-codomain-candidate`.

## E. From the curve lesson on, guide in the Overview (G10)

Lessons `class-extra-information` and `new-sheaves` (every role except `variety` and `tangent`):

- Create objects with the row Add object of the Overview (`addCue`); drop the exception for a closed Overview: then the cue first asks to open it, as in lesson 2. The special text `Now the same for a curve: create a Variety.` goes away if it can no longer appear.
- Select an object (`propertyStep`): click it in the Overview, text `Click ℐ_C in the picture to select it.` The ring stands on the Overview, and also on the Assets tile if that is visible. This replaces the special case in `showClasses` for `pointIdeal`: one rule in `propertyStep` for all roles that are drawn.
- Open an object again for editing (`editorCue` in `objectStep`): double-click it in the Overview when it is drawn there. Look at how `editorCue` words this for a tile and use the same words with `in the picture`.
- Every way through Assets still counts and stays clickable where it is bright today. Texts never name Assets while the Overview shows the object.
- Started on its own (not as a continuation), lessons 3 and 4 show the Overview next to Assets, as the lesson before leaves it, instead of Assets alone.
- Lesson 1 stays as it is: it has no Overview.

## F. Teach dragging C away from the label f (G6)

- `dragPoint` becomes one helper for both tips.
- Split `curveStep`: first step = curve and its map (`parts` = curve, map; doneText of the map), second step = `ideal('curveIdeal', …)` on its own, as in lesson 2. After the first step the optional tip (`branch`, like `pointMap` in lesson 2).
- The tip appears only if an arrow of the Overview runs through the label of another map. Text `Drag C until its arrow is clear of f.` (names of the actual objects: the domain whose arrow crosses, the crossed map). Done as soon as no arrow crosses the label of another map, whatever the user dragged. After it `The arrow moves along.` `Next` skips it.
- Geometry: use the arrow path the editor already has for hit testing (`js/math_workspace/build/editors/overview_arrows.mjs`), through one small `objectIO` action. No second computation of arrows in the catalog. The product does not move anything by itself.

## G. Icons of graphs in Assets

All graphs have the same icon, so G₂ to G₅ cannot be told apart. A `dual-graph` asset with at least one vertex gets a small SVG of the graph itself in `js/math_workspace_asset_icons.js`: one vertex in the middle, two side by side, more on a circle; parallel edges bulge apart, loops point outward (for one vertex spread around it), legs are short lines without labels; the genus stands in a vertex if it is > 0. Same stroke width and colours as the present topology icons, fitted into the same box. More than 8 vertices or 12 edges plus legs: the present symbol. The type icon in the create dialog and the icon choices of the settings page stay as they are. The icon follows changes of the graph (check the cache key). About 30 lines.

## Tests

- Update `js/math_workspace_tutorial_input_test.js` for D, E, F, C; add checks for the arrow crossing test and for the text of each of the three cases in C.
- Update `js/math_workspace_tutorial_classes_ui_test.js` (walk of lessons 3 and 4 through the Overview, one branch still through Assets, the drag tip, the extra step), `js/math_workspace_reference_pick_ui_test.js` (no fill while picking) and `js/math_workspace_topology_presets_icons_ui_test.js` (four different graphs give four different icons, type icon unchanged). New small UI checks for A and B go into `js/math_workspace_overview_add_ui_test.js` or another fitting existing file. Write them so that the main session can run them; do not run them yourself.
- Run: `node js/math_workspace/build/build.mjs`, then `node js/math_workspace/build/build.mjs --check`; `node js/math_workspace_tutorial_input_test.js`; all `js/math_workspace_*_test.js` that are not `*_ui_test.js` and not the drag regression test; `node --check` for changed UI tests.
- Set the cache query of every changed CSS and JS file (compare with `git diff --stat`, including the files of the main session: `css/math_workspace.css`, `css/math_workspace_tutorials_map.css`, `js/math_workspace_tutorials_map.js`, the native manifest) to `20261230-feedback-1` in `math_workspace.html` and `math_workspace_tutorials.html`.

## Report

Files changed with line counts, how each of A–G was solved in one or two sentences, tests run with results, open issues, texts that changed (old → new).

## Acceptance (2026-12-30)

Accepted, not committed. All tests without a browser (26), build `--check`, and these UI tests pass: the four class lessons (1400x900; lessons 2–4 also 390x740, lesson 3 also 1140x480), stable curves (390x740, marked points), AR quiver, Young LR, Hodge numbers, cube, tropical, tropical Jacobian, toric, zeros and poles, knots, matrix (all four), irreducible representations, Weyl chambers, the map and the lesson list; Overview, picking, objects, sheaf input and options, topology, boundary graphs, slices, linear category, card dragging. The hint "Close this panel to make room" was also walked through in a browser at 1140x480; "Drag this panel to the top, or press ↑." has only its unit test. Not run: every lesson at every size, the random click test.

Changed by the main session after the hand-over:

- `css/ramified_ui_refine.css`: the theme's border of a selected tile also goes away while objects are being picked.
- `js/math_workspace_asset_icons.js`: a drawn graph counts as `diagram`, so its icon has the colour of the other drawn icons.
- `js/math_workspace_tutorial_verma_ui_test.js`: the list of lessons now contains the AR quiver and the two stable curve lessons.
- Focus frame: one rule for the whole Math Workspace, no exception for lessons (user's decision).

Open, not decided: with `Add object → New map…` the domain and codomain can only be clicked in the Overview, not in Assets.

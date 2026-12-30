# Tutorial map: move the approved prototype to the real page

The user approved `math_workspace_tutorials_map_prototype.html` (spec: `2026-12-30-tutorial-map-prototype.md`). Make it
the real `math_workspace_tutorials.html`. The look and behaviour of the prototype are the reference: do not redesign.

The working tree has uncommitted work of other sessions in several of these files. Edit them surgically, keep line
endings, no reformatting, and no git commands that write.

## Changes
1. `math_workspace_tutorials.html`: use the prototype's `<main>` and card markup. Keep the page title, header and back link.
   Load two new files with cache queries: `css/math_workspace_tutorials_map.css` and `js/math_workspace_tutorials_map.js` (defer,
   after the catalogue). No noindex.
2. Move the prototype's CSS and JS into those two files. `REGIONS`, `PLACES`, `RELATED` and `PICTURES` stay at the top of the
   script with a two-line comment on how to add a tutorial. Keep the trace (hover highlight) exactly as it is.
3. `js/math_workspace_tutorial_catalog.js`: remove the old list renderer (the `#workspace-tutorial-catalog` block at the end) and
   helpers only it used; export `tutorialURL` and use it in the map instead of building URLs twice. Nothing else there changes.
4. `css/math_workspace_tutorials.css`: remove the `#workspace-tutorial-catalog` rules only.
5. Bump the cache queries of the changed catalogue JS and CSS in both `math_workspace.html` and `math_workspace_tutorials.html`.
6. **Fit the height.** Stage scale = min(width / 1280, available height / 760, 1.15), but never below 0.85 while the map is
   shown, centred horizontally. Available height is the viewport below the header minus the page padding. At 1495×746 and
   1400×900 the page must not scroll in either direction. Below the floor the page may scroll vertically, never horizontally.
   Recompute on resize.
7. Tests:
   - Rename the prototype test to `js/math_workspace_tutorials_map_ui_test.js`. Use the repo's own launcher
     (`startServer`, `launchBrowser`, ... from `math_workspace_drag_regression_test.js`, as the other tutorial UI tests do), not the
     `playwright` package, so that it runs with plain `node`. Keep every existing assertion. Add: 1495×746 without scroll; every
     root tutorial has an entry in `PLACES` and `PICTURES` (so a new tutorial cannot land in "More" unnoticed); the trace: hovering
     `tropical` keeps cube, tropical-jacobian and toric near, hovering `new-sheaves` keeps its whole family, leaving clears it,
     an open card keeps its own trace while another node is hovered, and a tap works with touch emulation at 1180×820.
   - `js/math_workspace_tutorial_input_test.js` (knot section), `js/math_workspace_tutorial_young_lr_ui_test.js` (catalogue visits) and
     `js/math_workspace_tutorial_verma_ui_test.js` (`catalogue()`): adapt only what depends on the old list. Preserve the intent: labels, exact
     hrefs, same-tab navigation, browser Back, header link, no console errors, no horizontal overflow at 390 and 360, every
     lesson present in catalogue order with the right modes. Do not weaken other assertions. Search `js/` for any other use of
     the old list.
8. Delete the two prototype files (`math_workspace_tutorials_map_prototype.html`, `js/math_workspace_tutorials_map_prototype_test.js`).
9. `implement_plan/math_workspace_tutorial_principles.md`: add one short bullet: a new root tutorial needs a place and a picture in
   `js/math_workspace_tutorials_map.js`; postscripts are placed automatically; dashed links mean related topics, never an order.

## Tests to run
- `node js/math_workspace_tutorials_map_ui_test.js`
- `node js/math_workspace_tutorial_input_test.js`
- `node js/math_workspace_tutorial_young_lr_ui_test.js`
- the catalogue part of `node js/math_workspace_tutorial_verma_ui_test.js` (and say how it was selected)
- `node js/index_i18n_ui_test.js`

If the sandbox blocks a browser or a server, report which test did not run. Do not work around it.

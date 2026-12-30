# Tutorial map: static prototype

## Goal
A standalone prototype page that shows the Math Workspace tutorials as a map (reference: the SineRider level
map; density: Apple-like, quiet). The user will look at it and then decide whether the real page changes.

## Files
- Create `math_workspace_tutorials_map_prototype.html` (one file, inline CSS and JS).
- Create `js/math_workspace_tutorials_map_prototype_test.js`.
- Do NOT change any other file. Other sessions have uncommitted work in this repo. No git commands that write.
  Do not link to the prototype from any page. Add `<meta name="robots" content="noindex">`.

## Data
- Load `css/site.css`, `css/ramified_theme.css`, `css/math_workspace_tutorials.css`, MathJax and
  `js/math_workspace_tutorial_catalog.js` as `math_workspace_tutorials.html` does (same header and fonts).
  Do not include an element with id `workspace-tutorial-catalog`. Use `window.MathWorkspaceTutorialCatalog`
  (`tutorials`, `copy`, `writeTutorialText`). Titles, blurbs, parents and available modes come from there;
  never copy them. Re-render text on `workspace-mathjax-ready`.
- URLs: `math_workspace.html?tutorial=<id>&mode=result|guide`. Show the result button only if `tutorial.result`,
  the guide button only if `tutorial.steps`. Labels `copy.result`, `copy.guide`.
- All layout lives in one small config block at the top of the script, so moving a node, changing its region or
  changing a link is a one-line edit:

  ```js
  const REGIONS = { rep: {title:'Representation theory', x:60, y:52}, poly: {title:'Polyhedra and tropical geometry', x:760, y:52},
    ag: {title:'Algebraic geometry', x:420, y:412}, isles: ... };
  const PLACES = { 'young-lr': {region:'rep', x:110, y:150}, ... };
  const RELATED = [['young-lr','irreducible'], ...];
  ```

- Postscripts are never listed in the config. They are placed automatically from `parent` (see below).
- A root tutorial missing from `PLACES` must not vanish: show it in a plain row below the map titled "More".

## Stage
Design size 1280 × 760, positions are circle centres. Scale the whole stage down uniformly to fit the width
(never up beyond 1.15), centred. At 1400 × 900 the whole map must fit with no scrolling in either direction.
Starting coordinates (adjust slightly if anything collides):

| id | region | x | y |
|---|---|---|---|
| young-lr | rep | 110 | 150 |
| irreducible | rep | 400 | 120 |
| weyl-chambers | rep | 180 | 290 |
| cube | poly | 800 | 130 |
| tropical | poly | 1030 | 180 |
| tropical-jacobian | poly | 830 | 285 |
| hodge-ci | ag | 460 | 480 |
| sheaf-classes | ag | 480 | 605 |
| toric | ag | 750 | 470 |
| matrix | isle | 110 | 490 |
| zeros-and-poles | isle | 1030 | 450 |
| knots | isle | 1030 | 600 |

The three isles have no region title; each is its own small island.

## Main node
- A real `<button>` holding a 76 px circle with a picture, and the title to its right (max 170 px wide, at most
  2–3 lines, about 15 px, same serif as the headings). Every title is always visible.
- Pictures: small hand-written inline SVGs, viewBox 0 0 76 76, clipped to the circle, using the product's colours
  (accent `--accent`, pale fills like #DCE9E3, #E3DEEB, #F6E3E1, #F6E9D2, blue #2F67A8, brown #8B4A2B):
  - young-lr: Young diagram (3,1), pale green boxes with green outline.
  - matrix: 3×3 Jordan block of 0/1 with square brackets.
  - hodge-ci: a small Hodge diamond of dots, middle row emphasised.
  - sheaf-classes: calligraphic T with subscript X.
  - cube: tilted wireframe cube with one filled face.
  - tropical: the plane cut into coloured regions by line segments around a central square.
  - tropical-jacobian: theta graph (two vertices, three edges).
  - toric: fan of P²: rays (1,0), (0,1), (-1,-1) with three pale coloured cones.
  - irreducible: hexagonal A2 weight dots, larger inside.
  - weyl-chambers: six chambers from three lines, alternate pale fills.
  - zeros-and-poles: axis with a dashed vertical line, circles as zeros, one brown × as the pole.
  - knots: Borromean rings in red, teal, purple with correct over/under crossings (each ring lies wholly over
    one other and wholly under the third, cyclically).

## Postscripts (automatic)
A stem goes down from the parent circle. Each postscript is a real `<button>`: 10 px dot plus its title to the
right (about 13 px), 26 px apart.
- Several children of one parent: elbow branches from the stem to each dot.
- A chain (child of a child, as below Chern classes): dots on one line, with a small arrowhead between them.
- The row's hit area is at least 26 px high and spans the title.

## Lines and background
- Solid thin lines: only `parent` relations. Pale dashed lines, no arrowheads: `RELATED` =
  young-lr–irreducible, irreducible–weyl-chambers, cube–tropical, tropical–tropical-jacobian, tropical–toric,
  hodge-ci–sheaf-classes. No line may run through a title or another circle; curve it if needed.
- Map feeling, very quiet, purely decorative (`aria-hidden`, no pointer events), behind everything:
  each region is a soft irregular land shape slightly lighter or tinted against the page; behind Representation
  theory faint mountain outlines; behind Algebraic geometry a faint smooth cubic curve; behind Polyhedra a few
  faint polygon-shaped hills; small contour ripples around the isles. Grey-green strokes, low contrast. Region titles
  italic serif, about 20 px, muted.
- No legend, no "click a node" sentence, no progress, no locks. Nothing implies an order between roots.

## Card
Clicking a node (mouse, touch, Enter, Space) opens one small card beside it: title, blurb if any, the available
buttons and an icon × (`aria-label="Close"`). The card stays inside the viewport and does not cover the node's
circle. Outside click, Escape and × close it; Escape and × return focus to the node. Opening another node
replaces it. The selected circle has an accent ring; hover and focus-visible have a visible state. The layout never
moves when the card opens. `aria-expanded` on the button.

## Narrow screens
Below 1100 px show no map. Show the same nodes as a plain list grouped by region (isles under "More topics"), with the
picture, title and postscripts indented; the same card opens (as a bottom sheet below 600 px). No horizontal
scrolling at 390 px. Do not duplicate ids; switching the width live must work.

## Test
`node js/math_workspace_tutorials_map_prototype_test.js`, following the existing Playwright-based UI tests in `js/` for how
to launch the browser. Assert: every catalogue tutorial has exactly one visible node at 1400×900 and at 390×844; no two node
title/circle rectangles overlap at 1400×900; no page scroll at 1400×900 and no horizontal scroll at 390; every
node opens a card whose hrefs match the catalogue modes; the card is within the viewport; Escape restores focus.
Keep it under a minute.
If the sandbox cannot launch a browser, say so in the report and do not work around it.

# Lesson "Auslander–Reiten quiver" (approved 2026-12-30; start after F3–F14 are accepted)

The user's request: teach how to use the Auslander–Reiten quiver, how reversing arrows changes it, and why its dimension vectors are put together from starting functions.

## The mathematics the picture shows

- dim M = (dim Hom(P(i), M))_i, so coordinate i of all vectors together is the starting function of P(i).
- The starting functions do not depend on the orientation (the program computes them from the Cartan matrix alone). The orientation only decides where P(i) stands.
  Reversing one arrow moves the starting functions on one side of it by one τ-step against the others.
- Checked in the program for A₃ and D₄ (1→2→3, 2→4 and 1←2).

## Steps (example D₄, every type A, D, E counts)

1. New → Dynkin, choose the type.
2. Open Starting Function / AR Quiver, tick AR quiver, move it to the main area (the side panel cuts off D₄ at a window height of 900).
3. Show only vertex 1: what is left is the starting function of P(1).
4. Mark the other vertices one by one until the dimension vectors are complete.
5. Click an arrow of the quiver: the picture changes. Every starting function keeps its shape, only its start P(i) moves.

## Changes in the panel

- b. "select multi-vertices" exists only in the panel Marked Dynkin diagram; the AR panel needs it too.
- c. The arrows of the small quiver do not look clickable (no pointer, no hover).
- d. The line "Γ_Q simulated from the starting-function charts …" becomes the formula for dim M.
- e. In the main area left to right by default, in the side panel top to bottom; Transpose still switches.
- f. Coordinates 0 in pale grey while some vertices are hidden.

Decided by the user on 2026-12-30:

- Order: first put the starting functions together, then reverse an arrow.
- P(i) is marked by the lesson (its ring), not by the panel. The panel gets no new colour.
- The missing dashed τ arrows in a column with two vertices (E₆, E₇, E₈, `crowdedColumns`) are left out on purpose, for a clean picture. Do not add them.

## Left out

The mesh rule s(M) = Σ s(predecessors) − s(τM), which explains the numbers of one starting function. Possible postscript later.

---

# Implementation

Read first: `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md`, the decisions above.

## Ground rules

- The working tree holds uncommitted, accepted work (round 2 of the characteristic classes). Keep all of it. No git command that writes. No commit.
- Never touch `archive/`, `ramified_minigames*`, or the standalone calculators outside `js/math_workspace/`.
- Smallest solution for the normal case, reuse the existing helpers, no new visual style or colour. Aim: about 50 lines for the panel, about 110 for the lesson. Report the real numbers.
- Prefer overrides in `js/math_workspace/build/editors/root_system_panels.mjs` (`dynkinObjectPanel`) over changes in `js/math_workspace/sources/`; if a source copy must change, add one line to `DIVERGENCE.md`.
- Interface text is English, mathematics in math notation. You cannot start a browser: write the browser test, the main session runs it.

## Part 1. The panel "Starting Function / AR Quiver" (operation `dynkin-starting`)

1. Next to "hide non-selected vertices" stands the box "select multi-vertices" of the panel Marked Dynkin diagram (same words, same state: `selection-mode`, both panels follow each other).
   It shows only together with "hide non-selected vertices", that is while AR quiver is ticked.
2. The arrows of the small quiver look clickable: pointer cursor and a thicker line for the arrow that a click would reverse (`nearestStartingHeaderEdge` decides, for hover and for the click). Tooltip "Reverse this arrow".
   No hover effect without a mouse. While AR quiver is off, nothing changes.
3. The line "Γ_Q simulated from …" becomes `\underline{\dim}\,M=(\dim\operatorname{Hom}(P(i),M))_i`. While "hide non-selected vertices" is ticked and exactly one vertex i is marked: `\dim\operatorname{Hom}(P(i),M)` with the number.
4. Direction: until the user presses Transpose, the chart runs from left to right if the panel is at least 600 px wide, otherwise from top to bottom; it follows when the panel moves. After Transpose the user's choice stays, also in backups.
5. While coordinates are hidden, a vector whose visible coordinates are all 0 is pale (opacity of the existing muted text). Nothing else changes in the numbers.
6. Every vector cell carries `data-ar-vertex` (its vertex, starting with 1). The lesson finds P(i) as the first cell of vertex i. No visible mark in the panel.

## Part 2. The lesson `ar-quiver` (`js/math_workspace_tutorial_catalog.js`)

Title `Auslander–Reiten quiver`, blurb `Build the Auslander–Reiten quiver of a Dynkin quiver and see where its dimension vectors come from.` Root lesson in the region Representation theory
(`js/math_workspace_tutorials_map.js`: place, picture = a small piece of an AR quiver in the style of the others, related to `irreducible`). Five counted steps and one tip.

1. **Create and choose the type.** New → Dynkin (`createObjectCue`). Then the type, with the existing `lieCue`/`lieEditor`: `Press Edit in the Lie type row.`, then `Choose a type: D₄ is a good example.`
   Any type A, D or E of rank 2 to 8 counts, also A₃ once the user has opened Edit and chosen something. For B, C, F, G the hint `Choose A, D or E.` doneText names the type: `Δ has type D₄.`
2. **Open the AR quiver.** Property `Starting Function / AR Quiver` (`addPropertyCue`, right-click → Properties counts as well), then `Tick AR quiver.`
   doneText `Each vector is an indecomposable representation. Dashed arrows are τ.` (`Dashed arrows are τ.` only if the picture shows some.)
   - **Tip** after it (`tip: true`, like `layoutTip`): `Press ↗ to give the picture more room.` Only where Panels stands beside the main area. Not counted, Next ready at once.
3. **One coordinate.** `Tick hide non-selected vertices.` doneText for the marked vertex i: `Coordinate 1 is dim Hom(P(1), M), the starting function of P(1).` The ring lies on P(i). If several vertices are marked at the start, first
   `Untick select multi-vertices.`
4. **Put them together.** `Tick select multi-vertices.`, then `Click another vertex.` until all are marked; the order is free, also in the panel Marked Dynkin diagram if it is open. After each click the ring lies on the P(i) just added.
   doneText `Every coordinate is one starting function.`
5. **Reverse an arrow.** `Click an arrow between two vertices.` The ring lies on the small quiver. Any arrow counts; done = the orientation differs from the one at the start of the step, and it stays done when the user reverses it back.
   doneText `The starting functions keep their shape. Only their starts P(i) move.` Rings on all P(i).
   resultInstruction `Untick select multi-vertices and reverse an arrow again: one pattern, only moved.`

- The whole panel is bright from step 2 on, also after completion; Assets are bright only while the step needs them. The bar never covers the small quiver, the picture or the boxes; nothing moves on completion except Next.
- Texts and rings follow the user's own type, vertex and orientation. D₄ is only an example.
- Back is a real undo, `perform` (Skip) does the example. Every step works by touch and at 390x740 (panel below the main area, no tip).
- No new product state behind the user's back.

## Tests

- New `js/math_workspace_tutorial_ar_quiver_ui_test.js`, built like `js/math_workspace_tutorial_classes_ui_test.js` (`sceneBrowser`; sizes 1400x900, 1140x480, 820x1180, 390x740 as arguments; pictures into `implement_plan/ui_review_screens/2026-12-30-ar-quiver/`).
  Runs: D₄; A₅ with other vertices and another arrow; E₆; Back and Next at every step; Skip; a wrong type first. Under 60 s for each size.
- The same file or `js/math_workspace_root_system_ui_test.js` for Part 1: the box in both panels, reversing by a click in both directions of the chart, the direction when the panel moves, Transpose kept, the pale zeros,
  coordinate i with only vertex i marked = the starting function chart of vertex i (compare the numbers for A₃, D₄, E₆ and two orientations each).
- Update `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorials_map_ui_test.js` and other tests only where this spec changes something.

Commands: `node js/math_workspace/build/build.mjs`, then `--check`; `node js/math_workspace_tutorial_input_test.js`, `node js/math_workspace_objects_test.js`, and every other `js/math_workspace_*_test.js` without `_ui_test`.
Bump the cache queries of changed files in `math_workspace.html` and `math_workspace_tutorials.html` (`20261230-ar-1`).

## Report

Files changed with net line counts, tests run with results, tests not run and why, open issues, and anything in this spec that turned out to be wrong.

## Acceptance (2026-12-30)

Changed by the main session after GPT's report:

- Tip: after ↗ also `Click Single view, or close Assets.`; in split view the picture is too small and P(i) is cut off.
- D₂ does not count (`Choose a larger rank, up to 8.`); no special text for it.
- Step 3, when P(i) is below the screen: `Swipe up to see P(1).` (or `Scroll down …`) until it is visible.
- The browser test runs in parts: `node js/math_workspace_tutorial_ar_quiver_ui_test.js 1400x900 D4` (parts: panel, D4, A5, E6, skip).

The AR quiver, the small quiver and the starting function chart now follow the figure style guide (approved sketch, `__startingPanel` in `root_system_panels.mjs`).

# Round 4, lesson part 3: the three lessons under "Characteristic classes of a sheaf" stand side by side (H5, H6)

The reasons and the user's words stand in `implement_plan/tasks/2026-12-30-feedback-round4.md`, sections H5 and H6 (with the table of the steps). Read them, `AGENTS.md` and `implement_plan/math_workspace_tutorial_principles.md` first.
The product has been changed already (part A, `2026-12-31-round4-a-sheaves.md` and its report): Display options in the form of a new sheaf, places of new objects, zoom, cards in Assets can be clicked for the ends of a map.

Rules: smallest solution, the lessons become much shorter and so does the code; reuse helpers of the catalog; delete code that becomes unused; keep the line endings of each file. You have no browser; do not run `build.mjs`.
Texts name the result or the mathematics, one short line, never advice, no background maths. A frame means "click here". Nothing moves when a step completes. Guide in the Overview, as now.
Files: `js/math_workspace_tutorial_catalog.js` (only the lessons `sheaf-classes`, `ideal-sheaf-classes`, `class-extra-information`, `new-sheaves` and their helpers), `js/math_workspace_tutorials.js` only if `prepare` needs a hook, `js/math_workspace_tutorial_classes_ui_test.js`, `js/math_workspace_tutorials_map_ui_test.js` (families), `js/math_workspace_tutorial_input_test.js`.

## Shape
- All three have `parent: main.id`. The end of the parent offers all three; none is a condition for another.
- `prepare`: one function per lesson makes only what is missing, through the asset API, without opening a panel except the Overview. It runs when the lesson starts from the map and when it goes on from the end of the parent lesson or after another of the three (precedent `prepareWalkthrough` of the affine charts lesson). It uses X₄ and 𝒯_{X₄} of the user if they are there.
  A curve goes one line lower than X₄ and any point, so that no arrow runs through another object (H5).

| lesson | ready at the start | steps | result |
|---|---|---|---|
| The ideal sheaf of a point | X₄, 𝒯_{X₄} | 1 point p; 2 map p → X₄ (closed embedding, as now); 3 ideal sheaf ℐ_p; 4 Step by Step down to ch = 1 − [p] | Overview, Step by Step of ℐ_p |
| The ideal sheaf of a curve | also C → X₄ and ℐ_C | 1 Characteristic Classes of ℐ_C, done text `c(ℐ_C) still contains [C]².`; 2 type 2 next to [C]² in Variety Homology Classes, done text with the numbers | Characteristic Classes of ℐ_C, Variety Homology Classes |
| New sheaves from old ones | also C → X₄ | 1 create a sheaf: Type, Operation, map and sheaf in one form (pullback, pushforward or short exact sequence, the choice is the user's); 2 its Characteristic Classes, done text about the formula as now | Overview, the form and the classes of a pullback |

- Steps 1 and 2 of the point lesson may stay one step with two parts if that is how the helper works, but no step may ask for more than one object.
- Tips (they are not counted, can be skipped): `Drag p …` after the map in the point lesson as now, only when a label is hidden; ↗ for more room now in the point lesson at Step by Step; "drag the Overview to Panels" in New sheaves, only when Overview and classes are not visible together.
- The exact sequence used by the replay takes 𝒯_{X₄} twice (c = 1 + 48[p], ch = 4 − 48[p]), not ℐ_p.
- `product` finds [C]² by the asset of the curve that the lesson uses, not by its name, and has no fallback to another square: with a second curve C₂ in the workspace it must point at the right one.
- `result`, `showResult`, `walkthroughSteps` (the last step) for all three, titles that name the mathematics, for example `ch(ℐ_p) = 1 − [p]`.
- Fine print to keep: with [C]² = 2: c(ℐ_C) = 1 − [C], ch(ℐ_C) = 1 − [C] + [p].

## Tests
- `js/math_workspace_tutorial_classes_ui_test.js`: adapt (the main session runs it): each of the three from the map, each from the end of the parent, one after another in another order (new sheaves, then curve, then point), the result of each, a second curve in the workspace, each of the three ways of New sheaves. Delete walks that no longer exist.
- `js/math_workspace_tutorials_map_ui_test.js`: the three are children of `sheaf-classes`.
- Run: `node --check`, `node js/math_workspace_tutorial_input_test.js`.

## Report
Files changed, tests with results, lines added and removed, all texts of the three lessons in order, number of clicks per lesson (without Next), open issues.

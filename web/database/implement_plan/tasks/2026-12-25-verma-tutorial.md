# Tutorial: from Verma modules to an irreducible representation

Status: DONE on 2026-12-25 (uncommitted); the follow-up on marks and the Terms list is `2026-12-25-term-marks.md`. Approved by the user ("开始做character(支持所有的Lie type),然后做教程"). It uses the Character object (`2026-12-25-character.md`, done and accepted,
uncommitted in the working tree).

## What the user asked for
- Show first what a single Verma module looks like. Enlarge the display range early. Then V(λ) writes the terms; the learner chooses "none" and adds the Verma modules back
  one at a time to see what each one changes.
- Example: the hexagon V(2, 2) of A2, which takes six terms.
- Explain the difference between Point bound (a real distance) and Range (only the screen), by doing.
- English only. No new controls in the product for the sake of the tutorial.

## Ground rules
- `AGENTS.md` ("Math Workspace tutorials", "UI minimalism") and `implement_plan/math_workspace_tutorial_principles.md` are binding. Read both first.
- Work on top of the uncommitted working tree. Commit, stash and reset nothing. Do not touch `archive`, the standalone calculators, `assets/audio`, or generated files by hand.
- Smallest solution: reuse `sceneLesson`, the cube steps and the tropical steps by making them take the lesson, never by copying them. The behaviour and copy of the other tutorials must not
  change. Budget: about 170 net lines in `js/math_workspace_tutorial_catalog.js`; `js/math_workspace_tutorials.js` only if a rule below cannot be met from the catalog, with the reason in
  the report. If you need more than 220 lines, stop and report.

## The tutorial
id `verma`, `createKind: 'character'`, placed last in the list.
Title: "An irreducible from Verma modules". Blurb: "Build the irreducible representation V(2, 2) of type A2 from six Verma modules, one at a time."

| # | Copy (mouse) | Done when | Done text |
|---|---|---|---|
| 1 | as the other tutorials: Click New object, then choose Character. | χ exists | default |
| 2 | Double-click χ to open it. | its view is shown | Each dot is a weight. Press Next. |
| 3 | the Single view step of the cube (same condition, same copy with "the picture") | as there | default |
| 4 | Click the ringed weight, (2, 2). | the ticked terms are exactly M(2, 2) with coefficient 1 | The Verma module M(2, 2). Each number is a dimension. Press Next. |
| 5 | Is that all of it? Open Display options and drag Point bound to the right. | bound ≥ 10 | More weights, but they stop at the frame. Press Next. |
| 6 | Now drag Range to the right, too. | Range at its right end | Point bound is a real distance. Range is only what you see. Press Next. |
| 7 | phones only (width ≤ 620): Pinch in to see more on the left. | the weight (-5, -5) is on the canvas | The numbers keep growing: a Verma module has no end. Press Next. |
| 8 | Choose V(λ), then click (2, 2) again. | the terms are exactly the six of V(2, 2), all ticked | A hexagon: V(2, 2), made of six Verma modules. Press Next. |
| 9 | Untick Terms, then tick M(2, 2). | only M(2, 2) is ticked | The Verma module again: too big outside the hexagon. Press Next. |
| 10 | Tick M(-4, 5) and M(5, -4) to subtract them. | (2,2), (-4,5), (5,-4) are ticked | The hexagon is right, but now too much is gone on the left. Press Next. |
| 11 | Tick M(-7, 2) and M(2, -7) to add them back. | five are ticked | Almost. What is left over is one more Verma module. Press Next. |
| 12 | Its top is (-4, -4). Tick M(-4, -4) to subtract it. | all six are ticked | Only the hexagon is left: V(2, 2). ✨ |

Touch copy: Tap / Double-tap as in the other tutorials. All copy stays on one line at 1280×720; shorten if it does not, and say so in the report.

### Details
- The ringed weight in 4 and 8: the ring is around the dot of (2, 2) on the canvas, about 34 px wide. The engine only needs `checkVisibility`, `getBoundingClientRect` and a parent from a target, so
  a small object that computes the place of the weight from the view (frame, zoom, canvas size) is enough; the clickable area is the canvas. The place must follow resizing, zooming and panning.
- 4: M(λ) and Replace are the start values; the mode buttons are not in the work area. Another weight clicked: "That was (1, 1). Click the ringed weight." A right-click has subtracted something: the
  instruction again. The next click on the ring completes the step in every case, because the mode is Replace.
- 5: cue Display options first, then the slider; the copy narrows to "Drag Point bound to the right." Leave the menu open for step 6. If the user closed it, step 6 cues Display options again.
  Work area: Display options, the two sliders' own label (5: Point bound; 6: Range). The other controls of the menu stay blocked.
  Stay done once reached. Before that, `waitingHint`: "Drag Point bound to the right first." / "Drag Range to the right first."
- 7: a phone shows only ±4.6 units; the pinch is the cube's zoom step for touch, with Display options → Zoom as the equivalent path. The numbers of the whole tutorial must then be visible.
- 8: cue the V(λ) button first, then the ringed weight ("Now click (2, 2)."). Work area: M(λ), V(λ), the canvas. Not dominant: the product's own note answers; keep the instruction. V of another weight:
  as in 4. A click with M(λ) still chosen: "Choose V(λ) first." as the instruction again.
- 9–12: work area is only the checkboxes named in the step (9: Terms and M(2, 2)), found by weight, not by position; the coefficient fields stay blocked. Spotlight also the picture. Ticks can be undone inside
  the step: the step is then not done and the cue returns to what is missing ("Now tick M(5, -4)."). A row outside the visible part of the list or page gets the usual scroll cue, never an automatic scroll.
- The picture is the reward: from 4 on it is never dimmed or covered by the bar, and neither are the Terms list and the last line "= V(2, 2)" in 8–12.
- Phones (390×740, 360×640): Modify lies below the picture. Never scroll for the user. As in the tropical tutorial, the done text of 9–12 ends with "Swipe down to the picture." when it is
  not mostly on screen, and the next step's cue says how to get back to the list.
- Short windows (1140×480): the list of terms scrolls inside the panel.
- **Show me the result**: χ with the six terms of V(2, 2) ticked, its view in Single view with both sliders at the right end (phone: zoomed out as in 7), Modify at the side. Result title: "Six Verma modules make a
  hexagon. ✨" Instruction: "Untick a term to see what it does." **Show me how** = steps 9–12; it needs the six terms, otherwise "Click (2, 2) with V(λ) first."
- Formulas in copy (χ, M(…), V(…), M(λ), V(λ)) are typeset like the other formulas; minus signs in weights look like minus signs. Button names must stay recognisable.

## Tests
- `js/math_workspace_tutorial_input_test.js`: the steps, copy for mouse and touch, state changes and recovery texts of 4–12.
- New `js/math_workspace_tutorial_verma_ui_test.js`, modelled on the tropical one, sharing `math_workspace_tutorial_scene_ui.js`: real mouse, keyboard and touch input; 1440×1000, 1280×720, 1140×480 (mouse), 768×1024,
  390×740, 360×640 (touch); viewports selectable on the command line; each under about 30 s. Guide; Show me the result → Show me how; Back on every step; stillness on completion; the bar never on a
  target, the picture or the result; wrong paths (Next too early, another weight, right-click, a dragged canvas, V(λ) not chosen, closed menu, undone tick). Export `run({ seeds })` and add `verma` to
  `js/math_workspace_tutorial_monkey_ui_test.js`.
- Run: both of these, the monkey test for `verma` with three seeds, the cube, tropical, hodge_ci and young_lr tutorial tests once (they share code), `math_workspace_character_ui_test`, `calculator_input_drafts_test`,
  build `--check`, `git diff --check`. At most two or three at a time. If the default browser cannot start in the sandbox, use the same local launcher as for the Character task; do not change the
  checked-in helper.
- Bump `?v=` for changed page scripts in `math_workspace.html` and `math_workspace_tutorials.html`.
- Pictures of every step at 1440×1000 and 390×740 into `implement_plan/ui_review_screens/2026-12-25-verma-tutorial/steps/` (gitignored).

## Report
`implement_plan/tasks/2026-12-25-verma-tutorial.md.report.md`: what was built, net lines per file, test output of failures, every deviation and why, and what you were unsure about.

## Changes after the first build (main session)
- Two playtests by newcomers, one on a desktop and one on a phone. Both finished all eleven steps and could say what the tutorial teaches. Changed after them: slider copy ("all the way"), the sentence on Point bound and
  Range, the coordinates (a, b) = aω₁ + bω₂, the done texts of 7 to 11, "Pinch in a bit more.", the hint for an early click on the picture.
- The bar of steps 9–12 stays under the picture when there is room (it had jumped to the top left corner).
- Product changes found on the way: the name of a term ticks its box; one finger scrolls the page over a flat picture (two fingers still zoom, 3D pictures still turn).
- In "Show me how" the bar can be 340 px wide: texts of steps 9–12 must stay under about 300 px with "Press Next.".
- Why these six weights and signs: approved by the user ("可以"). Steps 9 to 11 now tell it as inclusion and exclusion (subtract two, add their overlap back, subtract the overlap of those), and the result card adds
  "Weights: w(λ+ρ) − ρ. Signs: det w." No new step. In higher rank the general statement is the BGG resolution, so the copy stays specific to this example.

## Requirements after the user tried it (2026-12-25; all approved and DONE, uncommitted; 1 and 3 in `2026-12-25-term-marks.md`)
1. "在教程中白色的部分很多教程没提到的checkbox都不能点，以为是坏了": in steps 7 (once done) to 11 the whole Terms list is lit, but only the one or two checkboxes of the step accept a click.
   - Proposal: the whole list is usable (every tick, "Terms", the coefficients). The cue leads back when the list differs from what the step needs ("Untick M(5, -4).", "Set M(2, 2) back to 1."). Next stays disabled until the list is right.
     Nothing in the list can remove a row, so every change can be undone inside it.
   - Cost: about 10 lines in `tickStep`/`pickWeight`; `math_workspace_tutorial_principles.md` line "The spotlight and the clickable set are separate" becomes "a control that is lit must work, pictures excepted".
2. The same kind of place elsewhere, found by a script that walked all five tutorials (pictures and asset tiles left out):
   - Hodge tutorial, after the Input card has moved beside Assets: its five controls are lit but blocked until Next.
   - Tropical tutorial, "Click affine to read it as a maximum.": the polynomial box is lit but blocked.
   - In both places a click shows no hint at all: the engine's hint would repeat the sentence already on the bar, so it is left out.
   - Decided by the user (pictures of the present state: `implement_plan/ui_review_screens/2026-12-25-lit-but-blocked/two_places.png`):
     Tropical: the box stays lit, because it must be read, and answers a click with "Just read it. You will change it soon."
     Hodge: dimming the card would hide what ↗ did. The whole card is usable as soon as it has moved. The next step leads back what the user changed (Type, Dimension, an unfinished Degrees list) and counts as done at once
     when it is already right; it then shows its result with Next ready, which is the skip the user asked for. No change of the engine.
3. "使用者其实看不出来M(5, −4)对应的是哪个点": sketches in `implement_plan/ui_review_screens/2026-12-25-term-points/ideas_desktop.png`.
   - The user's idea, which replaces the two sketches A and B: every ticked term marks its highest weight with its coefficient, never its name; pointing at a row or ticking it highlights its mark. Sketch: `combined_desktop.png` there.
   - A filled circle stays a dimension. A mark is a hollow ring around the dot, blue for a positive and red for a negative coefficient, with the signed coefficient at its upper right ("+1", "−1", "+2"),
     so a coefficient −1 cannot be read as a dimension −1. Always on, no new control. Highlight: a thicker ring with a pale halo; a term that is not ticked gets the same ring in its sign colour without a coefficient.
   - Pointer: the highlight goes when the pointer leaves the list. Touch: it stays until another row is tapped. A weight outside the picture or the slice gets no mark.
   - Tutorial: the dot of the term to tick is highlighted from the start of the step, together with its checkbox. Check that "+1" next to M(2, 2) in step 3 does not confuse ("Numbers are dimensions.").
   - About 30 lines in all.

## Pending requirements, second round (user feedback on 2026-12-25; APPROVED, 4a chosen, example changed to (1, 2); the specification to implement is `2026-12-25-irreducible-first.md`)
Pictures: `implement_plan/ui_review_screens/2026-12-25-irreducible-first/new_order.png` (made in the real workspace, V still not the default there).
1. "这一步应该允许用户同时调display options里的所有东西": in the Point bound and Range steps (and Zoom on a phone) the whole Display options menu works, not only the slider of the step.
   - The step is still done by its own slider. If Range was already moved to the right during the Point bound step, the Range step opens as done (this is how `enlarge` already works).
   - Tried in the workspace: Zoom, Range, Point bound, axes, Basis vectors, Frame labels change the picture and can be moved back exactly.
   - Clear removes χ from the picture and the "Click a weight" group with it. Cue: "Click Collect to bring χ back." (ticking χ under Objects counts too).
   - Frame: choosing the placeholder "Choose Frame…" removes the picture and the menu itself. Product fix: the placeholder cannot be chosen once a frame is set.
   - If the learner has zoomed in, the later steps would talk about weights outside the picture: the existing phone step "Drag Zoom left" then appears on a desktop too.
   - `vermaSlider`'s `restrict` handler goes away.
2. "Object labels是不是应该在有用的时候才出现？" Yes: hidden while the picture holds only lattices and characters (`objectLabelsEnabled` never draws labels for these two).
   Compared pictures with the default objects: labels appear for point, vector, polytope, sphere, roots, Voronoi, fan, tropical; no change for lattice and character (by design) and for formula, weyl, cone (not looked into, leave visible).
3. "一般默认的是点击irreducible representations … 这里教程反了，character的默认行为也反了":
   - Product: V(λ) comes first and is the default in "Click a weight"; "+ V(λ)" comes before "+ M(λ)" in Modify.
   - Tutorial, 10 steps instead of 11:
     1 create χ · 2 open it · 3 Single view (as now)
     4 "Click the ringed weight, (2, 2)." → "A hexagon: V(2, 2), irreducible. Circled numbers are dimensions."
     5 "How is it built? Untick Terms, then tick M(2, 2)." → "A Verma module, M(2, 2). Is that all of it?"
     6 Point bound → "More weights, but they stop at the frame."
     7 Range → "Point bound: how far we compute. Range: how much we show." (phone: Zoom as now)
     8 to 10 the three steps of inclusion and exclusion, as now
   - The step that picked M(2, 2) by a click and the second click with V(λ) both go away. The button M(λ) above the picture is no longer taught.
   - V(2, 2) fits into the default picture completely; M(2, 2) is visibly cut off, which is what the two sliders answer.
   - The first picture of V(2, 2) already shows the red rings "−1" at (−4, 5) and (5, −4). Step 8 speaks of them.
4. OPEN, for the user: with V(λ) as the default a click on a weight that is not dominant only gives the note "V(λ) needs a dominant weight." In the default A2 picture that is 66 of 85 dots.
   a) use the dominant weight of its Weyl orbit, so that every dot gives an irreducible (the clicked weight is then one of its corners); b) keep the note.
   Rank 4 and higher: V(λ) stays one term V (no list of Verma modules), as now.

## Pending requirements, third round (user question on 2026-12-25; points 1 to 4 APPROVED "做，带点大小滑块", specification: `2026-12-25-weight-lattice-asset.md`; point 5 is for later)
User: "许多objects实际上只会用到Lie type,而我需要的东西事实上是慢慢组合成的 … 有时候我也想调weight lattice显示或者隐藏，或者点调小一点".
Pictures: `implement_plan/ui_review_screens/2026-12-25-irreducible-first/lattice_asset.png` (A to C are mock-ups on the real page, D is today's menu with a weight lattice added by hand).
1. An object refers to its direct ingredient: χ → weight lattice Λ → Lie type g. Roots Φ and Weyl chambers W keep referring to g. The Lie type is stored once (in Λ); Modify of χ still shows only "Lie type", and changing it changes Λ.
2. Λ is made automatically like the lattice of a Voronoi diagram: a default asset, hidden in Assets, shared by all characters of the same g, removed when unused (all of this exists: `ensureDefaultDependency`, `isDefault`, `unusedDefaultKeys`).
3. Opening χ puts χ and Λ into the picture. Λ draws the dots and ω₁, ω₂; χ draws only numbers and marks, so its own dots and arrows go away. The row "Objects: χ, Λ" of Display options shows or hides them (exists). With Λ hidden only weights that carry a number can be clicked.
4. "Point size" next to "Point bound", for the lattices in the picture; it belongs to the picture, not to the asset (`style.pointSize` exists in the engine, the workspace has no control for it today).
5. Later, with the Weyl chambers tutorial: the Objects row also offers Φ and W of the same g, unticked; ticking one makes the default asset.
- Now is the cheapest moment: Character is not committed yet, so no saved file has to be converted.
- To check: high rank (E8) must stay as fast as the character's own enumeration of the dots; tutorial steps 6 and 7 need a cue when the learner hides Λ.

## Fourth round: points 1 to 4 APPROVED ("开始做"), specification `2026-12-25-write-in.md`

The user reported the problems first; all of them are solved in one round.

1. Step 4: the rounded square around the weight does not fit the round marks. Options in
   `ui_review_screens/2026-12-25-fourth-round/ring_options.png`. The user prefers B, the dashed circle.
   Steps 8–10 use the same frame.
   - User: "当使用者找不到时你可以有闪烁动画". Suggested: fade the circle out and in three times after a click on
     another weight, a blocked click, an early Next, or about 8 s without an action. Only its opacity changes, so it
     also plays with reduced motion (the user's Windows has that on; today's pulse is then a steady outline).
   - User: do not say "ring"; "circle". Suggested: "Click the dashed circle, (1, 2)." and
     "That was V(4, 1). Click the dashed circle, (1, 2)." ("dashed", because the numbers are circled too.)
   - Suggested for steps 8–10: drop the dashed circle once the red or blue one is there.
2. Seen in the user's screenshot, not reported by the user: ω₁ and ω₂ lie over the numbers on a low window.
   Suggested: names to the right of the arrow tips.
3. User: the two bright areas on the right (Terms row and list) look scattered; make them one. Picture:
   `ui_review_screens/2026-12-25-fourth-round/one_area.png`. One padded area, so that the frame around a box is no
   longer cut off on the left. Nothing new becomes clickable; the λ row stays dim.
   - User on the line "= V(1, 2)": nobody can tell what is on the left of "=". Replaced by point 4.
4. User: show "χ = V(1, 2)" first, then let the user choose to write it as a combination of Verma modules. Later a tensor
   product of two irreducibles is written in irreducibles and then in Verma modules. "我希望能更普世一些".
   Picture: `write_in.png` in the same folder (mock-up on the real panel).
   - An element and the way it is written are two things. The headline "name = …" replaces the line "= V(1, 2)" and stands
     directly above Terms; "Write in V | M" on the Terms row chooses the basis of the list.
   - Changing the basis never changes χ: the numbers in the picture stay, only the marks follow the list.
   - V is unavailable while the ticked terms are not a finite sum of irreducibles; a click says why in one line.
   - The headline shows the shortest form: in V if possible, otherwise the ticked terms. Its height is reserved.
   - General: the kind supplies its list of bases (characters: V, M; later weights e^μ; symmetric functions: s, e, h, p, m).
     How an element was made (a click, a sum, χ₁ ⊗ χ₂) is a third, independent thing; χ₁ and χ₂ are its ingredients in the
     asset model. No code for later kinds in this round.
   - Clicking a weight with V(λ) then adds the single term V(λ); the silent expansion into Verma modules goes away, and
     rank 4 and higher are no longer a special case in the list.
   - Tutorial: one new step after the click, "How is it built? Press M." (11 steps). Then the headline is the running sum.
   - DECIDED by the user: "先只做 character". The tensor product comes in a later round.

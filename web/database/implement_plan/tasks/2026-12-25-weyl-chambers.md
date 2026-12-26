# Weyl chambers with a character, and the postscript "Weyl chambers"

Status: APPROVED by the user on 2026-12-25 ("先做 Weyl chamber，按五步方案开始做，张量积那篇之后再动"). Proposal and mathematics: `2026-12-25-postscripts.md`, part A. Picture: `implement_plan/ui_review_screens/2026-12-25-postscripts/chambers.png` (left: today; middle and right: sketches of the aim).
Uncommitted work of earlier rounds is in the tree: keep it, never reset, stash or commit.
Read first: `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md`, `2026-12-25-write-in.md`.

User decisions about the postscript:
- It is part of the Verma card in the catalogue, not a card of its own.
- Short names. The Verma card is called **Verma modules**; the postscript is called **Weyl chambers**. (**Tensor products** comes later: do not mention it anywhere yet.)
- It starts from the finished χ = V(1, 2) and does not teach again how to create χ.

## A. Product

1. **W in the Objects row.** Where the row lists a character χ, it also offers W, the Weyl chambers of the same g, unticked. Ticking it makes the default asset (`ensureDefault('weyl', …)`, hidden in Assets, removed when unused) and puts it into the picture; unticking takes it out, and the offer stays.
   - Opening χ still puts only χ and Λ into the picture, and creates no W.
   - One checkbox per W: if a W of the same g exists already (made by the user or by default), that one is the offer.
   - Ticking and unticking keeps the keyboard focus on the checkbox, like the others.
   - The offer depends on χ being in the row, not on χ being ticked. Without a character nothing changes in the row.
   - Changing the Lie type of χ, or g itself, replaces a ticked W the way it replaces Λ (`refresh()` in `math_workspace_objects.js`).
   - χ does not refer to W: no new field in the data of χ, and an export of χ does not contain W.
   - Where the picture cannot show Weyl chambers (rank 1) there is no offer.
2. **Walls through 0 | −ρ.** In Display options, after Point size, visible while Weyl chambers are shown: "Walls through" with the two choices `0` and `−ρ`, in the segmented style of "V(λ) M(λ)". It belongs to the picture and is stored with it, exactly like `characterModule` (`state.viewport`, `data-choice`; the loop in `renderAll` that presses the buttons can serve both).
   - −ρ: every wall goes through −ρ (ρ = sum of the fundamental weights; `fundamentalWeightMatrixRows` uses the same coordinates as `weylRootSystem`). In the code this is the point −ρ in place of 0 in `restrictWeylRootsToSlice` and in the sample point of `computeWeylChambers`, so that words, lengths and labels belong to the shifted chambers.
   - Walls through −ρ are dashed, same colour. No further marks or labels.
   - Works for every type and rank, and for frames that do not pass through 0.
3. **Chambers lie under everything else.** Their colours and walls are drawn before projections, dots, numbers and marks. (Today they cover the numbers.)
4. **A click with V(λ) on a weight that is not dominant** uses the dominant weight of its orbit (exists) and now says so in the corner note of the picture: `(-2, -1) lies in the orbit of (1, 2).` A note that reports a problem goes first. The next click on a weight replaces or clears it, as now.

## B. The postscript

**Where it can be started**
- Catalogue: the Verma card has a line below its two buttons: "Postscript:" (muted) and the link "Weyl chambers" to its guide. Plain link in the existing style; easy to tap. The card's title becomes "Verma modules".
- At the end: after Done on the last step of Guide me or Show me how, the existing note card appears with the tutorial's `resultTitle`, one button "Postscript: Weyl chambers" and the ×. On the card of Show me the result the same button stands after "Show me how", as a ghost button. Only tutorials with a postscript get any of this; the others end as now.
- From these cards it continues in the same workspace with the same `state`, as Show me how does today: no reset. If the learner has changed too much in between, the button answers with one line, as `prepareWalkthrough` does: χ is not V(1, 2), its view or its Modify panel is closed: "Click (1, 2) with V(λ) first."; the choice above the picture is not V(λ) and Replace: "Choose V(λ) and Replace first."
- From the catalogue it starts in its own tab, with what Show me the result of the Verma tutorial builds (`result` and `showResult`), then the guide. This is the one exception from "start from a blank workspace": a postscript starts from the result of its tutorial. Add one sentence to the principles file, and adapt the sentence there about Done.
- Suggested form: `postscript: { id: 'weyl-chambers', title: 'Weyl chambers', steps, … }` inside the Verma definition; `start()` finds it by its id.

**Steps** (5). Copy is final except where the picture proves it wrong; then say so in the report.

| | instruction | done | done text |
|---|---|---|---|
| 1 | Why these six? Open Display options and tick W. → menu open: Tick W, the Weyl chambers. | W is in the picture | Three mirrors through 0. The numbers are symmetric in each. Press Next. |
| 2 | Click the dashed circle, (-2, -1). | clicked with V(λ), χ = V(1, 2) as one term | Still V(1, 2): each orbit has one highest weight. Press Next. |
| 3 | Press M to see the six starts again. | six terms, all ticked | The starts are not symmetric. One even lies on a wall. Press Next. |
| 4 | Open Display options. → menu open: Put the walls through −ρ = (-1, -1). | walls through −ρ | One start in each chamber. Each wall you cross changes the sign. Press Next. |
| 5 | Untick Terms, then tick M(1, 2) and M(-3, 4). | exactly these two ticked | Mirror (1, 2) through 0: (-1, 3), the last weight. Through −ρ: (-3, 4), the first to remove. ✨ |

- Steps 1 and 4: everything in Display options may be used, as in the slider steps (`vermaSlider`): hiding χ, Clear, a smaller Point bound or Range lead back with the existing cues; hiding W in step 4 leads to "Tick W to bring it back." Reuse that code (generalise it), do not write a second version.
- Step 2: any of the five weights of the orbit other than (1, 2) counts, the circle is around (-2, -1). Another weight: "That was V(…). Click the dashed circle, (-2, -1)." χ often does not change in this step, so `done` needs the click itself; the corner note of A4 is the visible answer and may serve as the evidence. Clicking (1, 2) itself is not wrong, but leaves the cue.
- Steps 3 and 5 are `tickStep(6, …, true)` and `tickStep(2, …)`. With n = 2 and everything ticked, the cue is the Terms box, as for n = 1.
- Step 5: Display options may be used as well, so that the learner can switch 0 and −ρ and compare. The walls chosen do not decide about done.
- The dashed circles, the flashing, the single bright area on the right, the phone behaviour: all as in the Verma steps.
- After Done of the postscript nothing more appears.

## C. Constraints
- Smallest solution; count net product lines per file and stay within +110 in total. Remove what becomes unused.
- Sources, build and versions as in `2026-12-25-irreducible-first.md` ("Constraints"); version string `20261225-chambers-1` for every changed file (`math_workspace.html`, `math_workspace_tutorials.html`). Generated files only through the build. Do not touch `assets/`, `archive`, or the standalone pages.
- No new visual style. No Φ in the Objects row, nothing about tensor products.
- English only.

## D. Tests (short list, at the user's request)
Extend existing files; no new test files.
- `math_workspace_character_ui_test`: W offered, not created on opening; tick, untick, focus; no second W when the user has one; Lie type A2 → B2 and g A2 → A3 with W ticked; rank 1; export of χ without W; "Walls through" hidden without W, kept after reload; the number under a chamber's colour keeps its own pixels; the corner note.
- Walls through −ρ for A2, B3, C3, D4, G2, F4, E6 and a frame off 0: each wall contains −ρ, i.e. the root is zero on x + ρ for every end point; for A2 the six starts of V(1, 2) lie in six different chambers, with sign (−1)^length, and with walls through 0 the start (4, −4) lies on a wall.
- `math_workspace_tutorial_input_test`: the catalogue has five cards; the postscript is found by its id and has no card of its own; titles.
- `math_workspace_tutorial_verma_ui_test`: add the postscript: from the catalogue link and from the card after Done and after Show me the result; Back on each step; the recoveries named above; touch on the phone size. Add an argument `--postscript` that runs only this part, so that both parts can run at the same time.

Run only this, in parallel where possible (at most four browsers at once), none longer than about two minutes:
`node js/build_math_workspace_native_editors.mjs --check`, `node js/math_workspace_slicing_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_defaults_test.js`, `node js/math_workspace_tutorial_input_test.js`, `node js/math_workspace_character_ui_test.js`, `node js/math_workspace_tutorial_verma_ui_test.js` for 1280x720 and 390x740 with and without `--postscript`, `node js/math_workspace_tutorial_hodge_ci_ui_test.js` (the end of a tutorial without a postscript), `git diff --check`.
The other sizes, seeds and tutorials run once before the commit. Known failures that are not yours: creation (line 18), default_cleanup_ui, defaults_ui, slicing_ui, degenerate_lie_ui, geometry_collection_ui, root_system_ui, strands_sidebar_ui, presentation_ui, asset_views_ui.

## E. Screenshots and report
To `implement_plan/ui_review_screens/2026-12-25-weyl-chambers/`: each step before and after completion at 1280x720 and 390x740, the catalogue, the card after Done, the picture of χ with W at 0 and −ρ, the open menu.
Look at each of them as a first-time user: is the changed thing visible next to the open menu; is any text cut; does the bar cover the picture. Fix what is confusing, within the budget.
Report to `implement_plan/tasks/2026-12-25-weyl-chambers.md.report.md`: what was done, net lines per file, removal pass, test results, open points.

## Acceptance (main session)
- Codex could not run one browser test itself ("approval request failed") and went on; the whole short list was run again by the main session on the final code.
- The menu "Display options" of every picture that lies under its button opens beside the picture and is at most 420 px wide (`beside` in `__mountDisplayOptions`, one width for the sliders). This replaced a placement for characters only with several fixed numbers. On touch sizes it covers part of the picture; steps 1 and 4 then say "Tap the picture to close the menu." first.
- "Projection" and "Object labels" no longer count W, which has neither.
- Step 2 has a second action, "Press V in Terms to write it as one term.", because the tutorial starts with six terms in M and a click keeps the basis.
- Step 5 marks (-1, 3) with the dashed circle when it is done.
- Not run yet (once, before the commit): the other four sizes, seeds, cube and Young LR on the final code, objects_ui, io_ui, narrow_layout, input_panels, defaults, input drafts.

## Round 2 (main session)
- Done: "Display options" has one row for each Lie type, with everything that depends on it (χ, Λ, chambers, found through the asset references); other objects stay in "Objects". The default Weyl chambers are called "Chambers" there; an asset the user made keeps its own name. Stored data is unchanged.
- To agree with the user: drop step 2 (click (-2, -1)). The user: it is not clear why to click another weight, and nothing seems to happen; show the symmetry of the weight dimensions of the irreducible instead. Proposal B: start with χ written in V, tick Chambers, mark the six mirror images of (1, 2) with dashed circles; then M, walls through −ρ, two terms. Four steps. The event `workspace-orbit` is then no longer needed.
- To agree with the user: a checkbox "Numbers" right of "axes" (only with a character in the picture; the menu stays as high as now). Off: solid dots, the size shows the dimension, as in `double_young_diagram.html` ("dimensions: dots | numbers"). `drawWeightValues` already has the mode "dots"; characters always pass "numbers" today. The hollow pale dots are too weak next to Λ, so fill them. Λ itself needs no change (Point size).

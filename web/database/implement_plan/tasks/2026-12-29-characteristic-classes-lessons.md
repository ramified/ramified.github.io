# Characteristic classes: the four lessons (batch 2 of 2)

Approved plan: `2026-12-29-characteristic-classes-tutorial.md`. The product part (`2026-12-29-characteristic-classes-product.md`) comes first.

## Rules

- Read `AGENTS.md` (Math Workspace tutorials) and `implement_plan/math_workspace_tutorial_principles.md` first.
- Lessons live in `js/math_workspace_tutorial_catalog.js`. Write one function `classLessons()` next to `matrixLessons()` that returns the four
  lessons. Change the engine `js/math_workspace_tutorials.js` only if there is no other way, and say so.
- Do not commit; keep all other uncommitted work; English only; small code; do not start a browser.
- Reuse: `createObjectCue`, `createDetour`, `addPropertyCue`, `openDiagramCue`, `menuCue`, `panelCue`, `editorCue` (matrix lessons; lift it out if two
  groups need it), the complete-intersection helpers (`ciType`, `ciEditCue`, `dimension`, `equations`, `degrees`, `setCI`, `ciInput`,
  `editControls`). They use `state.keys.variety`, so the surface has the role `variety`.
- **Copy**: one short line. It says what to do, or what was computed. No background on K3 surfaces and no claim that something "is a K3":
  the reader knows it (user, 2026-12-29). Names come from the assets (`plainName`), because the user can rename an object. The names in this file
  are the defaults: X₄ (the quartic), p, C, f, f₂, ℰ, ℰ₂, ℰ₃, ℰ₄.
- Everything is chosen on the product's own select boxes and pickers. The only typed thing is one number in lesson 3.

## Shared building blocks

**`objectStep`** creates one object and fills in its form, in one step. Parameters: role, kind, label, and a list of fields
`{ control(state), ready(state), text, set(state) }`. The cue is, in this order:
1. the object does not exist: `createObjectCue`;
2. its Input is closed: open it (`editorCue`, right-click or long-press → Modify);
3. the first field that is not ready, with its text;
4. all ready: done.
The whole form is the work area, so the user can correct every field. A field that was right and is changed again becomes the cue again. The
Input panels are `variety-input`, `map-input`, `sheaf-object-input`.

**`pickCue(control, key, text)`** for a reference field: picker closed → cue on the field with `text`; picker open → cue on the option of `key`,
`Choose <name>.` Dropping the tile from Assets on the field is an equal path and must work, so Assets stays bright and usable.

**`propertyStep(role, cardType, label, …)`**: the object is not selected → cue on its tile, `Click ℰ₂ to select it.`; then `addPropertyCue`. It is done
when the panel for this object is visible. If the panel is open but was replaced by another object, the cue leads back to it.

**`stepsStep(role, …)`**: adds Step by Step if it is missing, then `Press Next step until it stops.` It is done when `Next step` is disabled and at least
one step was made. The card is the work area. Back and another class are allowed and do not undo "done".

## How the product behaves (checked in the browser on 2026-12-29)

- Create dialog: `Dependencies: Prefer existing`. A new object uses the first object that fits. After creation the Input opens in the side column.
- Defaults in this order of creation: Variety X (abstract); Type Complete intersection → ℙ³ with dimension 3 and no equation; Equations 1 → one equation
  of degree 2; Degree 4 → the name becomes X₄. Sheaf ℰ on X₄. Point → p. Map f: Domain X₄, Codomain X₄, so only Domain has to change. Ideal sheaf: the
  Source map is empty, the box is not ticked, the base follows from the map. Curve → C, genus 2 already. The next map is f₂, the next sheaf ℰ₃.
- The Input of an object closes when the Input of the next one opens, unless it is pinned.
- Double-click (or context menu → Open) on X₄ opens Variety and Sheaf Overview in the main area next to Assets. It shows every sheaf on X₄ and every map
  from or to X₄. Objects created later are added when X₄ is opened again. The same tab is used.
- `+ New sheaf` in the Source sheaf field of a pushforward along f₂ makes a sheaf on C. The field lists only sheaves on the correct side.
- Reference picker: `.workspace-reference-picker` in `document.body`, options `.workspace-reference-option[data-asset-key]`, last option `+ New map` and so on.
- Step by Step: native card `#class-step-card`; `#workspace-step-family` (values such as `character`, `chern`), `#workspace-step-next`, `#workspace-step-back`,
  `#workspace-steps section`. Asset card type `characteristic-steps`. Variety Homology Classes: `#workspace-products input[data-top-product]`.
- With X₄, p, C, f, f₂ as above: c(ℰ₃) = 1 − [C] + ½[C]² − [p] before and 1 − [C] after the number 2. The abstract sheaf ℰ₅ on C gives
  ch(f₂∗ℰ₅) = f₂∗(1) − [p] + f₂∗(c₁(ℰ₅)).

## 1. `sheaf-classes`: Chern classes of a tangent sheaf (main lesson)

Blurb: "Build a sheaf on a quartic surface and read off its Chern classes."

| | Step | Cue text (in order) | When done |
|---|---|---|---|
| 1 | surface | create a Variety; `Set Type to Complete intersection.`; `Set Dimension to 2.`; `Set Equations to 1.`; `Set Degree 1 to 4.` | `X₄ is a quartic surface in ℙ³.` |
| 2 | sheaf | create a Sheaf; `Set Type to Tangent sheaf.`; if the base is not X₄: `Set Base variety to X₄.` | `ℰ is the tangent sheaf of X₄.` |
| 3 | classes | `propertyStep` Characteristic Classes | `c₁ = 0 and c₂ = 24[p], where [p] is the class of a point.` |

Result title: `c(ℰ) = 1 + 24[p]. ✨`

## 2. `ideal-sheaf-classes`: The ideal sheaf of a point

Example (opened on its own): X₄ and ℰ as at the end of lesson 1.

| | Step | Cue text | When done |
|---|---|---|---|
| 1 | point | create a Variety; `Set Type to Point.` | `p is a point.` |
| 2 | map | create a Map; `Set Domain to p.`; if needed `Set Codomain to X₄.` | `f maps p into X₄.` |
| 3 | sheaf | create a Sheaf; `Set Type to Ideal sheaf.`; `Set Source map to f.`; `Tick the box: f is an embedding.` | `ℰ₂ is the ideal sheaf of p.` |
| 4 | overview | open X₄ (`openDiagramCue`) | `Lines join a sheaf to its base. Arrows are maps.` |
| 5 | classes | `propertyStep` for ℰ₂ | `c(ℰ₂) = 1 + [p] and ch(ℰ₂) = 1 − [p].` |
| 6 | step by step | `stepsStep` for ℰ₂, class ch | `An exact sequence and GRR give 1 − [p].` |

## 3. `class-extra-information`: Tell it what you know

Example: the end of lesson 2.

| | Step | Cue text | When done |
|---|---|---|---|
| 1 | curve | One step with three objects: `Now the same for a curve: create a Variety.`; `Set Type to Curve.`; `Set Genus to 2.` (only if the user changed it); the map (`Set Domain to C.`); the sheaf as in lesson 2 with f₂ | `ℰ₃ is the ideal sheaf of C.` |
| 2 | classes | `propertyStep` Characteristic Classes for ℰ₃ | `c(ℰ₃) still contains [C]²: its value is not known yet.` |
| 3 | number | select X₄, add Variety Homology Classes, then `Here C² = 2g − 2 = 2: type 2 next to [C]².` | `Now c(ℰ₃) = 1 − [C].` |
| 4 | step by step | `stepsStep` for ℰ₃; first `Set Class to c.` | `The line marked “you” is your [C]² = 2[p].` |

- Step 3: any other number gets the triggered hint `C² = 2g − 2, and C has genus 2.` The panel with the classes of ℰ₃ stays bright, so the user sees the change.
- ch(ℰ₃) = 1 − [C] + [p] does not use [C]², therefore step 4 asks for c.

## 4. `new-sheaves`: New sheaves from old ones (branches)

Example: the end of lesson 3.

1. Create a Sheaf ℰ₄. `Set Type to Pullback / pushforward or Short exact sequence.` Either type counts; the lesson branches on it, and on
   Operation. If the user changes the type or the operation later, the branch follows.
2. The fields. The user chooses freely; the step is done when the product accepts the sheaf (no issue on ℰ₄). Texts, first unmet one:
   - pullback: `Choose the map f₂.`; `Choose a sheaf on X₄.`
   - pushforward: `Choose the map f₂.`; `Choose a sheaf on C, or press + New sheaf.`
   - sequence: `Choose two sheaves on X₄.`
   Any map and any fitting sheaf count, not only the named ones.
   Done: `ℰ₄ is on X₄.` with the real base.
3. Overview: open the base of ℰ₄ (`openDiagramCue`; for a pullback along f₂ that is C, otherwise X₄). Done when ℰ₄ is in the picture:
   `ℰ₄ and the objects it is made from.` An overview that is open already but does not contain ℰ₄ does not count.
4. `propertyStep` Characteristic Classes for ℰ₄. Done text by branch: pullback `The classes of a pullback are the pullbacks of the classes.`;
   pushforward `GRR computes the classes of a pushforward.`; sequence `In an exact sequence ch adds up and c multiplies.`
5. `stepsStep` for ℰ₄. Done: `Change Type or Operation and compare.`

Finished title `Now you can compute with your own sheaves. ✨`, restart title `Try another construction`.

## Catalogue, formulas, tests

- Put the group after `hodge-ci` in `tutorials`.
- `splitTutorialMath` has to typeset the formulas used above: X₄, ℰ, ℰ₂, f₂, [p], [C]², c(ℰ₂), ch(ℰ₂), c₁, c₂, 24[p], ℙ³, C² = 2g − 2. Extend the existing pattern as
  little as possible and check that the copy of the other lessons is split as before.
- `math_workspace_tutorial_input_test.js`: ids, titles, parents, step counts; no copy is longer than one line of the bar (use the existing check).
- New `js/math_workspace_tutorial_classes_ui_test.js`, modelled on the matrix UI test: walk all four lessons with real input, every branch of lesson 4,
  at 1400x900, 1140x480 and 390x740. Add the four ids to the monkey test. Do not run them (no browser in the sandbox); say so.
- Bump the cache queries of the changed files to `20261229-classes-5`.
- Run the Node tests listed in the product spec, `build.mjs --check` and `git diff --check`.

## Report

`implement_plan/tasks/2026-12-29-characteristic-classes-lessons.md.report.md`: per lesson done or not, lines added, engine changes with the reason, product
problems met on the way, what was not checked.

## 返工 (round 2; start only after round 1 has been reported)

### T1 Two tips about the layout (approved by the user, 2026-12-29)

Both are `tip: true` steps, as `splitTip` in the Young LR lesson: not counted, Next is ready at once. One shared builder.
The product already has everything: `↗` (`[data-workspace-card-action="move-area"]`) in the head of a property card opens the card as a whole tab in the
main area; a tab can be dragged to Panels.

1. `class-extra-information`, after step 4: `Press ↗ to give long formulas more room.` Cue on the ↗ of the Step by Step card.
   Done when that card is in the main area: `More room for long formulas.`
2. `new-sheaves`, after step 5: first the same ↗ line if Step by Step is still in the side column, then
   `Drag the Overview tab to Panels to see both.` Cue on the tab, the side column is bright as the drop target.
   Done when Step by Step is in front in the main area and the Overview is in the side column: `Nice — both at once!`

- `when`: only if Panels is beside the main area. In the one-column layout neither tip appears. No tip either if its state is there already.
- Changing the object, Type or Operation stays possible during the second tip, as in step 5.
- A user may press ↗ in any earlier step or lesson. The cues, the bright area and Back must work with Step by Step in the main area too. ↗ is live only where its card is bright: a lonely bright ↗ on a dim card is not allowed.

### Fixed by the main session after the walkthrough (2026-12-30)

Lessons:
- `tangent`: Exterior power comes before Base variety, so that the finished step rings the field that finished it.
- Step by Step: a finished step rings the card (lesson 3: the line marked "you"), not the disabled Next step button.
- The whole bright property card is usable. ↗ is no longer bright on a dim card.
- `new`: the finished first step rings Operation, and its text names that field.

Product:
- The inferred Base variety follows the chosen map and sheaf at once. Before, it kept the old base until the panel was opened again.
- ↗ on a property card leaves Split view, so that the card gets the whole main area.
- The name buttons of a Point are typeset.

Second walkthrough (pushforward with + New sheaf, exact sequence, drag tip; 1280×860, 1024×768, 768×1024, 390×844):
- A postscript opened from its own URL starts at the top, with Assets alone. Before, it opened scrolled down, with every card of the example.
- `new`, last step: the bar keeps "Change Type or Operation and compare." while the user scrolls to the Input. Before, it said "Scroll up to continue.". The classes card stays bright and usable during the comparison.
- Short exact sequence: the fields are "Subsheaf", "Middle term", "Quotient". The letters A, B, C are gone, because C is the curve in the lesson. An empty term is `{?}`, so that the arrow keeps its space.
- `math_workspace_drag_regression_test.js` opens the new `characteristic-steps` card before it reads all property cards. Not rerun: the test starts Edge.

## Feedback from the user's trial (since 2026-12-30)

The user, 2026-12-30: fix F1 and F2 now. Implementation spec: `2026-12-30-steps-chain-and-names.md`. **Both done on 2026-12-30, not committed.**

F1. **Step by Step does not read as a chain of equalities.** The user: the reasons between the lines break the flow; `= 1 + 6H²` should
appear before `= 1 + 24[p]`; the layout should be good mathematical typesetting; if the left side takes too much room, put it alone on
the first line and start every other line with `=`.
- Cause: `workspaceNextStep` (`class_panels.mjs`) applies all substitutions AND the simplification in one step. Tried in a scratch copy: leaving out the
  simplify candidate while a substitution is available (2 lines) gives `1 + c₁ + c₂ → 1 + 6H² → 1 + 24[p]`; c(I_C) takes 7 steps.
- Layout (the user, 2026-12-30: no numbers above `=`; click an `=` to see what that step used). Two columns: `=` and the formula, the left side alone
  on the first line. One scroll bar for the whole chain. The sketch in `ui_review_screens/2026-12-29-characteristic-classes/sketch/` still has numbers.
- Click (agreed by the user, 2026-12-30): every `=` that has a reason is a teal button with a large touch area (works on iPad, no hover needed). The reason appears in ONE
  place below the chain, never between the lines. After Next step it shows the newest step, so the user sees that reasons exist. The chosen `=` is marked.
- "Chern class" as a reason for c₂(T) = 6H² says nothing. Use `c(T) = (1+H)⁴/(1+4H)` instead (agreed by the user, 2026-12-30).
- The lessons read `#workspace-steps section` and ring the line marked "you" (lesson 3): adapt both. In lesson 3 that line is not the reason of the
  last step, so the lesson asks the user to click the `=` that used their number.

F2. **A sheaf gets its default name from its type**, as in `sheaf_complex_calculator.html` (the user: the name changes when the type changes).
- State: `math_workspace.js` has automatic names (`autoName`) for varieties and meromorphic functions only. A sheaf is always `\mathcal{E}_{n}`, a map always
  `f_{n}`. The naming code of the calculator was never moved: git has no trace of it in the workspace files.
- Names of the calculator (`defaultSheafNameLatex`, `defaultSheafNameFor`, `default…NameFromObjects`):
  structure `\mathcal{O}_X`, tangent `\mathcal{T}_X`, cotangent `\Omega^1_X`, canonical `K_X`, twist `\mathcal{O}_X(n)`, divisor line bundle `\mathcal{O}_X(D)`,
  ideal sheaf `I_C`, normal `\mathcal{N}_{C/X}`, conormal `I_C/I_C^2`, relative `\mathcal{T}_{X/Y}`, `\Omega^1_{X/Y}`, dual `E^\vee`,
  `E\otimes F`, `E\oplus F`, `E^{\oplus n}`, `\mathbb{S}_\lambda E`, exterior power `\bigwedge^k\mathcal{T}_X`, pullback `f^*E`, pushforward `\mathbf{R}f_*E`,
  abstract `\mathcal{E}`. Maps: composition `g\circ f`, projection `\pi_X`, Abel–Jacobi.
- Plan: reuse `autoName`: one table next to `defaultVarietyName`, and sheaves join `synchronizeVarietyAssets`, so that I_C follows a renamed C.
  A name typed by the user is never changed. Saved workspaces keep their names.
- Exception, proposed: a term of a short exact sequence keeps `\mathcal{E}`. The calculator writes `A\oplus C` for the middle term, which is wrong
  for an extension that does not split.
- Lessons: the bar recognises names by the letter ℰ (`splitTutorialMath`, `plain` in `classLessons`). It must typeset the TeX name of the asset instead.

### Second round of the user's trial (since 2026-12-30; collected only, nothing built until the user says so)

F3. **The bright area of an Input form is ragged** (lesson 1, step 1, "Set Dimension to 2."). The user: enlarge the white part.
- Cause: the step lights only the `<form>` (`form(s, role)` in `classLessons`), which has no margin of its own. The labels touch the left edge, and the rings around
  Type and Dimension stick out on both sides, the Dimension ring as a second white box.
- Idea: light the whole body of the panel below its title bar, from border to border, so that every ring lies inside. The title bar stays dim.
  Same helper, so all steps with an Input form in the four lessons change together. Check the bar's place again (820x1180, 1140x480, 390x740).

F4. **Export in Characteristic Classes does nothing** (lesson 1, step 3). The user: should all exports not live in the Import / Export panel?
- Cause (checked in the browser): the button is left over from the calculator. It writes the text into the calculator's own Export card, which the workspace never shows.
  Same dead button: `Hodge Numbers`. The panels of the other engines hide these buttons by CSS (`[data-import-export-trigger]`), the variety and sheaf cards do not.
- Worse: the eight variety and sheaf property cards (Hodge, Betti, three homology cards, Characteristic Classes, Step by Step, Sheaf Cohomology) are missing from the list
  "Choose an asset or property..." of Import / Export, because `ioEntries` only lists `panels`. So these results cannot be exported at all.
- Checked: 36 of the 69 other panel types, one object each. None shows a dead export button.
- Idea: hide the two buttons, as in all other panels, and list the open property cards in Import / Export. The calculator already writes LaTeX and plain text for
  Characteristic Classes, Step by Step and Hodge (`exportResult`); Betti, homology and cohomology have no writer, so they stay off the list for now.

- The user, 2026-12-30: a property is on the list only while its panel is open, and Strands calculation joins too.
  - `ioEntries` also lists closed panels today (`panel.closed`); leave them out for all properties, not only for the sheaf cards.
  - Strands Calculation is already on the list and exports the same LaTeX and plain text (`root_system_panels.mjs`), so its two copy buttons only have to go.

F5. **Title of lesson 1**: "Characteristic classes of a sheaf" instead of "Chern classes of a tangent sheaf" (the user). Blurb to match:
  "Build a sheaf on a quartic surface and read off its characteristic classes." The id stays `sheaf-classes`.

F6. **Display options of Characteristic Classes are untidy** (the user). Sketch: `ui_review_screens/2026-12-30-class-display-options/sketch.png`, accepted by the user with Terms above Classes.
- Classes: the seven boxes stand in four equal columns, typeset as mathematics (`\sqrt{td}`, not "sqrt td").
- Terms: "th term only" and "bracket display" already exclude each other. One select replaces both: Sum / One degree / List by degree. The degree field shows only for One degree.
- Order: Terms, then basis and root form (abstract sheaves only), then Classes: the select boxes together, the check boxes last. One label column for all. No Export button (F4).

F7. **Lesson 1 teaches the display options** (the user). Approved and done on 2026-12-30: a fourth step after the classes appear.
- `Open Display options.` Then `Change Terms.`: any other entry counts. Then `Tick another class.`: any change of the seven boxes counts, the user chooses.
  The order follows the panel from top to bottom.
- Everything in the panel stays bright; Back returns to the state before the step. The result line names the class only if the user ticked one that needs a name
  (s Segre class, v Mukai vector).

F8. **A new object in the Overview moves the others** (lesson 2, step 2). The user: they should stay where they are.
- Cause, measured: `__workspaceArrangeSheafOverview` arranges every object again that was never dragged, each time one is added. With X_4 and T: a new X goes to the left of
  X_4 and X_4 moves right by 54 px; with a second new variety the first one jumps from the left of X_4 to its right. Only dragged objects stay.
  On top of that the scene fit centres the whole picture again (`__workspaceUpdateSceneTransform`).
- Idea: arrange everything once, when the Overview opens. From then on an object that has a place keeps it, also when maps, bases or types change.
  - New varieties stand from left to right in the order they are made (the user): each goes to the right of the last one. A new sheaf goes above its base, beside the
    sheaves already there. Never on top of another label.
  - The view stays still while everything fits. It zooms out only when the new object would lie outside.
  - Clear, then Collect gives a freshly arranged picture (check that Clear forgets the old places).
- Lesson 2: p stands on the right of X_4, so f points to the left until the user drags p. The program does not correct it; the lesson teaches dragging (F11).

F9. **The tabs are bright although most steps do not need them** (lesson 2, step 3; the user: this misleads people into clicking them).
- Cause: `pictureArea` in `classLessons` lights the Assets tab, the Overview tab and its × in every step that uses the Overview, so that a phone user could go back and forth.
  Lessons 1, 3 and 4 use the same helper while an Overview is open.
- Idea: light no tab and no ×. Only if the Overview is out of view (another tab in front, as on a phone), the cue points at its tab, and only that tab is bright.

F10. **Arrows go from left to right or from top to bottom** (the user). Downwards is usual for coverings and projections.
- Today `__workspaceArrangeSheafOverview` puts the codomain in the upper row, so every arrow points up. That is wrong for both kinds.
- Idea, for the arrangement made when the Overview opens: the workspace has no type "projection" or "covering", but it knows the dimensions.
  - dim domain < dim codomain (point or curve in X_4): domain on the left, codomain on the right.
  - dim domain >= dim codomain (projection, covering, blow-down): domain on top, codomain below. Its sheaves stand below the codomain, so that they do not lie on the arrow.
  - Dimension unknown: left to right.
- Only when the Overview opens. A map drawn later never moves its ends (the user: people can drag, the program need not bother).

F11. **Lesson 2 teaches dragging** (the user). After step 3, when f is drawn and points to the left: `Drag p to the left of X_4.`
- Idea: a `tip: true` step like the two layout tips (T1): not counted, Next is ready at once. Lesson 2 keeps its six steps.
- Done when p stands on the left of X_4, also if the user drags X_4 to the right instead. Result line: `Arrows usually go from left to right.`
- `when`: only if p is not on the left already. Bright: the picture. Cue on p. Works by touch; Back puts the labels back where they were.
- Check that dragging p does not start a map-end drag: f is selected at that moment, and its end square lies next to p.

F12. **Two kinds of dropdown arrow in one form** (lesson 2, step 4). Type is a native select. Source map is a button (`.workspace-reference-control`) whose arrow is the
  letter-like character "⌄": smaller, lower and further left.
- Idea: draw the arrow of the button in CSS with the shape, size and place of the native one. One rule, so every such field in the workspace changes.

F13. **Choosing an object should work the same everywhere** (the user: highlight the choices in the Overview, then click or drag; the lesson never says that assets can be dragged).
- Today: New map... lets the user click in the picture. A field such as Source map, Domain or Base variety takes the list or a drag from Assets, but not a click in the picture.
- Idea, one rule: **while a field is choosing, everything that fits is highlighted, and a click chooses it.** Opening the list of a field highlights the matching objects in the
  visible Overview, in the style of New map...; a click there equals the entry in the list. Esc, a click elsewhere or a second click on the field ends it.
  - Reuse `setPick`: it takes the allowed keys and a callback instead of only "varieties". The list stays, for phones and the keyboard.
  - The cards in Assets work the same way (the user agreed): highlighted while a list is open, a click chooses. Today a click there closes the list and selects the card.
    A card that does not fit is not highlighted; a click on it ends the choosing, as a click elsewhere.
  - No drag from the picture into a field: a drag there already moves a label or an arrow end. The drag from Assets stays as it is.
- Lessons: with the list open the bar says `Choose f, or click it in the picture.` (`in Assets` when no Overview is visible) Drag from Assets still counts but is not mentioned (one alternative at most).

F14. **An unfinished form looks like an error** (seen by the main session in the same picture; approved and done on 2026-12-30). Right after Type is set to Ideal sheaf there is a red border,
  "Source map must reference an allowed map.", "Invalid draft" and a warning sign on the asset, before the user could choose anything.
- Idea: an empty required field shows only "Choose map…". Red and the message only for a wrong value.

### Functions of the calculator that did not move to the workspace (survey 2026-12-30, unfinished, nothing decided)

Starting point: items 28-33 of `2026-12-24-standalone-feature-gap.report.md`. Since then Step by Step and the terms of a short exact sequence were added.
- Maps have no known geometry. The engine knows `projection`, `complete-intersection-embedding`, `grassmannian-map`, `blow-down`, `ramified-cover-map`;
  the workspace creates only ordinary maps, compositions and Abel–Jacobi maps. Checked in the browser: for X_4 → P^3 the field f^*(H) is empty.
- "Abel–Jacobi map" is offered as a map type but cannot be created: it needs the Jacobian of the curve, and no variety type gives one.
- Not available: Product + projections, Blow-up of a point, Ramified cover, Tautological sequence, Map to a Grassmannian, Pic^d(C), Identify,
  Recommended constructions, own formulas and saved rules in Step by Step, reports (LaTeX, SageMath note).
- The old Input (`sheaf-input`, `legacy:true` in `math_workspace_objects.js`) is still in the bundle and lists all of these. It opens from code only. It picks objects
  on its own canvas, which the panel does not show; picking did not work in a short trial.

## Overview, arrows and Stay open (2026-12-30, approved and built, not committed; see `2026-12-30-overview-add-and-arrows.md`)

Observed in the page:
- The "Add / select object" row of the Overview is hidden as soon as `refs.asset` is set (`refreshReferenceSelectors`, the `assetView` rule). It shows only after Clear, or after the object last chosen is dragged out. Choosing one object in the row hides the row.
- The two end squares of a selected map lie under the labels of its ends and do nothing (`setMapControlPoint` returns for end anchors). Dragging from a variety only moves its label (`startMapCanvasDrag` is switched off). A double click on a label does not open Modify.
- Two maps with the same ends are drawn exactly on top of each other.
- Stay open works (5 objects in 5 clicks), but every new sheaf and map is attached to the first variety, also X → X. Only the Modify of the first new object opens. No lesson mentions Stay open.

Proposal (second version, after the user's remark that a new map should be made by clicking in Add object; approved in full by the user):
1. The row "Add object" stays visible in the Overview and returns to its placeholder. Its list starts with New variety, New sheaf..., New map..., then the existing assets.
   - New variety: created at once.
   - New sheaf: "Click a variety." Then the sheaf is created on it.
   - New map: "Click the domain.", then "Click the codomain." The same variety twice gives a self-map.
   - Varieties are highlighted while picking. Nothing is created before the last click. Esc or a click on the blank area cancels. New sheaf and New map are disabled while the picture has no variety.
   - The Modify of the new object opens at the side. Outside picking, dragging a label still moves it.
   - Reuse: pick state and `is-pick-candidate` / `is-map-codomain-candidate` styles of the bundled editor, `api.create(kind,{data})`, the ':new' option of the LR select.
2. Later changes: drag an end of a selected map onto another variety; the same for the line from a sheaf to its base, where the sheaf stores its base. Same checks as Modify; an invalid drop goes back and says why. Maps with equal ends are spread. A double click on a label opens Modify.
3. Lesson 2 is built in the Overview: open it, New variety -> Point, New map -> click p, then X_4, New sheaf -> click X_4 and set Type to Ideal sheaf, classes, Step by Step. Creating the objects through Assets counts too.
4. Stay open is not taught in these lessons: it attaches everything to the first variety, and with point 1 it saves nothing here.

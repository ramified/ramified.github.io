# Characteristic classes: second round of the user's feedback (F3–F14)

Approved by the user on 2026-12-30 ("先解决吧", F14 confirmed separately). Read first: `AGENTS.md`,
`implement_plan/math_workspace_tutorial_principles.md`, and in `implement_plan/tasks/2026-12-29-characteristic-classes-lessons.md`
the section "Second round of the user's trial" (F3–F14: the user's words, the causes, the decisions).

## Ground rules

- HEAD (1b50009) is the state before this task. No git command that writes. No commit.
- Never touch `archive/`, `ramified_minigames*`, `sheaf_complex_calculator.html`, `js/sheaf_complex_calculator.js` (the standalone calculator).
- Smallest solution for the normal case. No code for rare details. No new visual style or colour. Reuse existing helpers.
  Aim: about 170 lines of product code net, about 70 lines in the lessons. Report the real numbers per file.
- Prefer `js/math_workspace/build/editors/*.mjs` over `js/math_workspace/sources/`. If a source copy must change, add one line to `DIVERGENCE.md`.
- Interface text is English, mathematics in math notation.
- Only the "Variety and Sheaf Overview" changes, not the "Category and Functor Overview".
- You cannot start a browser. Write the browser tests; the main session runs them.

## A. Overview: objects stay where they are (F8, F10)

`__workspaceArrangeSheafOverview`, `__workspaceUpdateSceneTransform` in `object_panels.mjs`.

1. An object that has a position (`asset.viewPosition` with finite x and y) keeps it, whether the user dragged it or the program placed it. The mark `auto` is
   no longer needed; read old backups that contain it as an ordinary position.
2. If no visible variety or sheaf has a position (Overview just opened, or Clear and then Collect), arrange all of them (point 4).
   Otherwise place only the new ones and move nothing else:
   - a new variety to the right of the rightmost variety, on the same height (step 90/880), so varieties stand from left to right in the order they are made;
   - a new sheaf above its base (80/280 higher), beside the sheaves that are already there;
   - never on top of another label: go on to the right, and at the right edge to the next line below.
   Changing a type, a base, a domain or a codomain, or adding a map, moves nothing. Nothing corrects the direction of an arrow afterwards.
3. The view stands still too. Keep scale and offset while the stage has the same size and every label and curve lies inside it. Fit again only if something lies
   outside, the stage changes its size, or the picture was empty. This also ends the jump after dropping a label.
4. The arrangement when everything is new. Arrows go from left to right or from top to bottom, never up, never from right to left (cycles excepted):
   - `dim domain < dim codomain`: the domain on the left of the codomain, on the same height if that place is free, otherwise in the next line below;
   - `dim domain >= dim codomain`: the domain above the codomain, in the same column if free;
   - a dimension unknown: left to right. Read dimensions from the calculator's geometry or from `MathWorkspaceSheafModel.dimension`.
   - No variety stands on a straight arrow between two others in the normal case p → X, C → X (two sources of one target: one column, two lines).
   - Varieties that no map connects stand side by side from left to right.
   - Sheaves stand in a row above their base in the top line of varieties, below their base in lower lines (so that they do not lie on a vertical arrow).
     Neighbouring columns keep enough distance for the sheaf rows.
   - Keep the present spacing (90 px, 80 px) and the present shrinking when the picture gets too large. A cycle must not loop forever.

## B. Choosing an object works the same everywhere (F13), one kind of arrow (F12)

`openReferencePicker`, `closeReferencePicker`, `chooseAssetReference` in `js/math_workspace.js`; `setPick`, `activePickFlow` in `object_panels.mjs`.

1. While the list of a reference field (`.workspace-reference-control`: Source map, Domain, Base variety, ...) is open, every asset in that list is highlighted
   - in Assets (the cards), and
   - in every visible Variety and Sheaf Overview (labels of varieties, sheaves and maps), with the pick highlight of New map…
     and its hint line in the corner: "Click a variety." / "Click a sheaf." / "Click a map." ("Tap" with a coarse pointer).
   A click on a highlighted card or label does the same as the entry in the list: `chooseAssetReference`. It does not select the asset or open another panel.
2. Generalise `setPick` instead of a second mechanism: it takes the kind, the allowed keys and a callback; New sheaf… and New map… use the same path.
3. The list stays for the keyboard and for phones. Choosing ends with Esc, a pointerdown anywhere that is not highlighted, a second click on the field, or a choice.
   The document listener that closes the list on pointerdown must let highlighted cards and labels through (the Overview lies in a shadow root: `composedPath`).
   After the end nothing stays highlighted and labels can be dragged again. A render of Assets or of the picture while the list is open keeps the highlight.
4. Dragging a card from Assets onto the field works as before. No drag from the picture into a field.
5. The card highlight uses the existing accent border of the pick candidates. No new colour.
6. F12 (the arrow "⌄" of `.workspace-reference-control`) is done by the main session in CSS. Leave `.workspace-reference-arrow` alone.

## C. An unfinished form is not an error (F14)

`validateAssetInputDraft`, `renderAssetInputStatus`, `syncAssetWarning`, `queueAssetInputAutosave` in `js/math_workspace.js`.

- A draft is **unfinished** if a required reference is empty, or the confirmation box ("The map is an embedding …") is not ticked, and nothing else is wrong: no filled
  reference is refused, no other field is invalid.
- Unfinished: no red border, no message line, no ⚠ on the asset, and the word in the title is `Unfinished` instead of `Invalid draft`. It is still not saved.
- A wrong value looks as today (red, message, `Invalid draft`, ⚠). The repair messages of saved assets whose ingredient was deleted stay as they are.

## D. Export lives in Import / Export (F4)

1. The Export buttons of Characteristic Classes and Hodge Numbers disappear, without an empty row in their place, as `[data-import-export-trigger]` already
   does in the other engines. The two copy buttons of Strands Calculation (`#strand-copy-calculation-latex`, `#strand-copy-calculation-result`) disappear too:
   Import / Export already writes the same LaTeX and plain text.
2. `ioEntries` lists a property only while its panel is open: no closed panel (`panel.closed`), and in addition the open property cards of varieties and sheaves
   that can be exported: `characteristic-classes`, `characteristic-steps`, `hodge` (slots in `assetsCardState`, visible, with an active instance).
   The label has the same form as the others. Betti, homology and cohomology have no writer and are not listed.
3. Formats of these three: LaTeX and Plain text, LaTeX first and as the default (file ending `.tex`). The text comes from the calculator's `exportResult` with the
   scopes `classes`, `step-classes`, `hodge`, through `objectIO('export', format)` of the card's editor. It follows the display options.
4. The list and the preview refresh when such a card opens, closes, changes its object, or gets a new result, including a changed display option or a step.
   If the chosen property closes, the select goes back to its placeholder.

## E. Display options of Characteristic Classes (F6)

`reveal` in `class_panels.mjs`. The accepted sketch: `implement_plan/ui_review_screens/2026-12-30-class-display-options/sketch.png`.

1. Order: Terms, basis, root form (the last two only when they are shown today), Classes. One label column, labels with a capital: Terms, Basis, Root form, Classes.
2. Terms is one select, `aria-label` "Terms": `Sum`, `One degree`, `List by degree`. It replaces the boxes "th term only" and "bracket display", which stay in the
   DOM as hidden state (`#class-term-only`, `#class-bracket-display`), so saving and undo do not change. The degree field (`#class-term-index`) stands beside
   the select only for One degree. After restore, undo or another sheaf the select shows the true state.
3. Classes: the seven boxes in four equal columns, typeset as in the sketch: c, ch, td, s, √td (a real root), v, κ. No text "sqrt td".

## F. Lessons (`classLessons` in `js/math_workspace_tutorial_catalog.js`)

1. **Bright area of an Input form (F3).** Where `form(s, role)` is lit (`area`, `workArea`, `curveStep`, `fields`, `compare`), light the whole body of the panel under its
   title bar, from border to border. All rings (Type, Dimension, the box) lie inside it. The title bar stays dim.
2. **Tabs (F9).** `pictureArea` lights no tab and no ×. If the Overview exists but is hidden behind another tab, the cue points at its tab and only that tab is bright.
3. **Lesson 1.** Title `Characteristic classes of a sheaf`; blurb `Build a sheaf on a quartic surface and read off its characteristic classes.` The id stays.
   Check that the title fits on the tutorial map and in the list.
4. **Lesson 1, new step 4: display options (F7).** After the classes step:
   - cue on the summary: `Looking for another class? Open Display options.` (skipped if they are open);
   - cue on the Terms select: `Change Terms.` Any other entry counts;
   - cue on the class boxes: `Tick another class.` Any change of the seven boxes counts, the user chooses.
   - Both orders count. Done is sticky: going back to Sum afterwards does not undo it. The whole card stays bright and usable, also after completion.
   - doneText: `v is the Mukai vector.` if v is ticked by the user, otherwise `s is the Segre class.` if s is, otherwise `The results follow your choice.`
   - Next stays disabled until both are done. Back follows the rules for editing steps. `perform` (Skip) sets List by degree and ticks v.
   - `main.result` (the start state of the other lessons and the finished example) must not perform this step: there the card keeps its default display.
5. **Lesson 2, tip after step 3 (F11).** `tip: true` like `layoutTip`: not counted, Next ready at once. The lesson keeps its six steps.
   - `Drag p to the left of X₄.`, cue on the label p, the picture is bright.
   - Done when p stands on the left of X₄, also when the user drags X₄ instead. doneText `Arrows usually go from left to right.`
   - `when`: both labels are visible and p is not on the left already. Skip performs nothing.
   - At that moment f is selected and its end square lies next to p: a press on the label p must drag p, not the end of f. If the square covers the label, solve it in the
     product (the square lies outside the label).
6. **Choosing (F13).** In `pickCue`, when the wanted entry is visible in the list: `Choose f, or click it in the picture.` if its label is visible in the Overview, else
   `Choose f, or click it in Assets.` if its card is visible, else `Choose f.` as today. The label or the card gets the second highlight. The click guard of the
   tutorial must let this click through while the list is open.
7. The texts of `curveStep`, `fields` and `compare` keep working with all this. Every other lesson that opens a reference list (search for `workspace-reference-picker`)
   must still work, with its text unchanged.

## G. Tests

- `js/math_workspace_overview_add_ui_test.js`: adding a variety, a sheaf, a map, changing a type and an end keeps every other label at the same screen position (1 px) and the
  scale unchanged; the new variety is on the right; a picture that overflows is fitted; Clear and Collect gives the arrangement of A4 with p → X₄, C → X₄ (left to right) and
  a product X×Y → X or another map with `dim domain >= dim codomain` (top to bottom); two varieties without maps side by side; no two labels overlap.
- New `js/math_workspace_reference_pick_ui_test.js` (under 60 s): the list of Source map, Domain and Base variety; the highlight in Assets and Overview equals the entries of the list;
  a click on a card and on a label chooses; Esc, a click elsewhere and a second click on the field end it; dragging a card onto the field still works;
  F14: unfinished has no red, no message, no ⚠, a wrong value has all of them.
- Export: extend an existing test (for example `js/math_workspace_sheaf_options_ui_test.js`): the three cards appear when open and vanish when closed, LaTeX and plain text are not empty
  and follow Terms; a closed object panel is not listed; no visible export or copy button in Characteristic Classes, Hodge Numbers, Strands Calculation.
- `js/math_workspace_tutorial_classes_ui_test.js`: the new step in both orders, the tip (both ways of dragging, and Next without dragging), choosing by the list, the label and the card,
  no bright tab while the Overview is visible, the bright form block contains all rings. Write the pictures to
  `implement_plan/ui_review_screens/2026-12-30-classes-round2/`. The test takes a size and a lesson as arguments (`1400x900 sheaf-classes`); keep that.
- `js/math_workspace_tutorial_input_test.js` and the other tests that mention the old title, the copy buttons, the checkboxes or `Invalid draft`: change only what this spec changes.

## Commands

    node js/math_workspace/build/build.mjs
    node js/math_workspace/build/build.mjs --check
    node js/math_workspace_tutorial_input_test.js
    node js/math_workspace_objects_test.js
    node js/math_workspace_assets_test.js
    node js/math_workspace_autosave_regression_test.js
    node js/math_workspace_panel_catalog_test.js
    node js/math_workspace_panel_registry_test.js

Then every other `js/math_workspace_*_test.js` without `_ui_test`. Bump the cache queries of changed files in `math_workspace.html` and `math_workspace_tutorials.html`
(`20261230-classes-2`). Two or three sentences in `implement_plan/math_workspace_object_panels.md`: positions stay, choosing by click, open properties only.

## Report

Files changed with net line counts, tests run with results, tests not run and why, open issues, and anything in this spec that turned out to be wrong.

## Acceptance (2026-12-30)

Changed by the main session after GPT's report:

- Lesson 1, step 4: `growingOutput: classCard`, so that the bar stays beside the panel when a class adds a row.
- While an object is being chosen, the selected label loses its frame in the picture: only what can be chosen has one.
- The export list shows `Characteristic Classes · 𝒯_{X₄}` without the internal id.
- Tests: `sheaf_input` expected a red empty field (now: an unfinished form is no error); the ring of a box at the lower edge of the phone screen may leave the screen.

The four lessons pass at 1400x900, 1140x480, 820x1180 and 390x740 (the bar no longer jumps at 820x1180). Pictures: `implement_plan/ui_review_screens/2026-12-30-classes-round2/`.

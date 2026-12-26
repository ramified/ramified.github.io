# Formula line in χ · Modify (first version)

APPROVED by the user, 2026-12-25: first version with V, M, + and −, coefficients. `⊗`, brackets, S², Λ² come with the postscript "Tensor products". `2026-12-25-display-options.md` is accepted; its changes are in the working tree, uncommitted. Keep them.

User's idea: a calculator like "Step-by-Step Formula" in `sheaf_calculator.html`. A plain text field is enough here: the sheaf editor (82 functions) works with typeset pieces and is tied to its page.
Reference pattern: a cell in a spreadsheet: while the formula is edited, a click elsewhere fills in what was clicked.
Sketch: `implement_plan/ui_review_screens/2026-12-25-weyl-chambers/formula_line.png`.

## Result
- `χ = [ V(1, 2) ]`: one text field in the place of the read-only line "χ = …". It replaces also the line "λ, + V(λ), + M(λ)" and the buttons "Click a weight …" (in Display options since the last task).
- Grammar: terms joined by + or −, each an optional whole coefficient and V(…) or M(…) with as many whole numbers as the rank; `0` for zero. Accept -, −, lower case, `2*V(1,2)`, any spaces. Shown with "−" and spaces: `2 V(1, 2) − M(−3, 4)`.
- A complete formula takes effect while typing; an incomplete one keeps the last picture. A short message only on Enter or on leaving the field, for example "Write χ like V(1, 2) − M(0, 1).", "A2 needs two numbers in V( )."; the existing "V(λ) needs a dominant weight.". Follow `implement_plan/input_editing_principles.md` (raw draft, IME, no rebuilding of the focused field).
- One undo step (Ctrl+Z in Terms and in the picture) for each editing of the field, not for each key.
- Terms stay the result: ticks, coefficients, "Write in V | M". If the formula contains an M, Terms are written in M as today.
- The field shows the text as typed as long as χ has not changed since; otherwise the sum, as the read-only line does today. Compare the present sum text with the one at the time of typing; nothing new is stored in the asset.

### Clicking a weight
- Only while Modify of that χ is open (any pane). Otherwise the click changes nothing and the corner note says "Open Modify of χ to change it.".
- Not editing: χ = V(λ).
- Editing (from entering the field until Enter, Escape or a press outside this Modify and the picture): the click fills the bracket at the cursor, or the last one before it; the next click replaces it again. After an operator it adds V(λ). The field keeps its outline while this lasts, although the focus is in the picture; a click in the picture must not open or keep open an on-screen keyboard.
- V always takes the dominant weight of the orbit, with the present note and the present `workspace-orbit` event.
- Right click subtracts, as today, a term with the letter of the last term of the formula.

### Buttons
Below the field, only while editing: `V( )`, `M( )`, `+`, `−`. With the cursor inside a term, `V( )`/`M( )` change its letter; otherwise they add a term with the cursor in the empty bracket, with " + " before it if an operator is missing. They do not take the focus from the field, nor give it to it.

## Tutorials
Remove the reading of the old buttons in `prepareWalkthrough` of the postscript. Check that Modify is open in every step that clicks a weight.

## Limits
Net growth of product code at most 60 lines, without squeezing code into longer lines (report the net number of characters too). The removed λ line and the "Click a weight" buttons count as savings. The rest as in `2026-12-25-display-options.md` ("Limits"); `?v=20261225-formula-1`.

## Tests
Extend `js/math_workspace_character_ui_test.js`: typing with real keys, letter by letter; incomplete drafts; messages; coefficients; clicks while editing and not; the buttons by touch; Modify closed; two χ; undo; Write in V | M keeps the text; ticks change it to the sum; rank 1 and 3. A unit test for the grammar if the parser is reachable without a browser.
Run: character_ui, tutorial_input, objects, Verma with and without `--postscript` at 1280x720 and 390x740, `node js/calculator_input_drafts_test.js`, `node js/math_workspace_input_panels_ui_test.js`, build `--check`, `git diff --check`.

Notes from the acceptance of the last task: in Edge three things failed that passed in your Chromium, because the page was scrolled differently there. In tests take the coordinates of a weight or a button right before each click (`await point([a,b])`), never from before a scroll or an opened menu. State in the report which browser each test ran in.

## Report
`2026-12-25-formula-line.md.report.md` next to this file.

## Accepted (2026-12-25)
Changed by the main session after the report: after a mouse click on a weight the cursor returns to the formula, since "+" and "−" are zoom shortcuts of the picture (a tap does not, so no keyboard opens); the message stands directly under the field; the texts name the object instead of "χ". Net growth 65 lines (60 + 5).
Rerun in Edge: character_ui, tutorial_input, objects, input drafts, input_panels, build check, Verma with and without `--postscript` at 1280x720 and 390x740.

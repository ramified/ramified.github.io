# Tensor products: any weight, then ⊗ⁿ, Sⁿ, Λⁿ. Tabs that must be dragged

Requests of the user (2026-12-26):

1. "Tensor products的guide me没必要教学点击V(0,0),任意即可；另外Sym^2和反对称积的教学漏了"
2. "S²、Λ² 按钮之前可以给一个^\otimes 2的教学"
3. Plethysm 3/5, two screenshots: "这里λ的建议其实应该是拖动到左边而不是点击；不会拖动的用户可能会不断地点这两个标签而循环往复"

Read `AGENTS.md` (Math Workspace tutorials, Editable input) and `implement_plan/math_workspace_tutorial_principles.md` first.
The working tree already contains uncommitted work of today. Build on it; do not revert or reformat anything.

## Files

- `js/math_workspace_tutorial_catalog.js` (LF)
- `js/math_workspace_objects.js` (CRLF, only `formulaChange`)
- `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_verma_ui_test.js`, `js/math_workspace_character_ui_test.js`
- `math_workspace.html`, `math_workspace_tutorials.html`: cache queries of the changed scripts → `?v=20261226-review-6`

Nothing else. Keep line endings. No new files. Target: about 40 changed lines in the catalog, 3 in `objects.js`. Smallest code; extend
`productStep`, do not write a second step factory.

## A. Tensor products

"Show me how" and "Show me the result" stay exactly as they are (V(0, 0) ⊗ V(0, 0); "either V(0, 0)", "the other V(0, 0)", Count).

"Guide me" gets its own five steps. It starts from the χ that is there (normally V(1, 2)). Never ask for a particular weight.

| step | instructions, by state | done | done text |
|---|---|---|---|
| 1 | χ is one V: existing cues of `press('⊗')` ("Click the highlighted box to edit χ." → "Press ⊗.") → formula empty or ends in ⊗: "Now click any weight." (cue on the picture, no dashed circle). Anything else: "Write V(1, 0) ⊗ V(0, 1) in the highlighted box." | χ is a product of two or more V( ) | Terms lists the irreducible pieces of the product. Press Next. |
| 2 | "Click either side of ⊗ in the highlighted box." → selection inside a V( ) of the focused formula: "Now click any other weight." Not a product: the "Write …" sentence of step 1 | a side differs from the start of the step | Change either side, and χ follows. Press Next. |
| branch "Count a dimension" | as now, after step 2 | | the last sentence is "Clicks change χ again. Press Next." here, and stays "Clicks change χ again. ✨" at the end of Show me how |
| 3 | "Empty the highlighted box to start again." → empty (or "0"): "Now click any weight." → one V: `press('⊗ⁿ')` | χ is ⊗ⁿ of one V | V(1, 0)² means V(1, 0) ⊗ V(1, 0). Press Next. |
| 4 | χ is one V, or ⊗ⁿ / Sⁿ / Λⁿ of one V: `press('Sⁿ')`. Empty: as in step 3. Anything else, also a formula that cannot be read: "Empty the highlighted box to start again." | χ is Sⁿ of one V | χ is the symmetric square of V(1, 0). Press Next. |
| 5 | the same with `press('Λⁿ')` | χ is Λⁿ of one V | χ is the exterior square of V(1, 0). Together, S² and Λ² make V ⊗ V. ✨ |

- The weights in the done texts are the user's own. If the user has typed another power: step 3 "V(1, 0)ⁿ" with the real exponent and
  "means … ⊗ … " written out only for 2 (otherwise "V(1, 0)³ is a tensor power of V(1, 0). Press Next."); steps 4 and 5 "a symmetric power" /
  "an exterior power" (without the sentence about V ⊗ V). Keep this short: one helper for the three texts.
- Step 3 to 5 share one branch of `needed`. The three buttons replace each other, so from step 3 on it is one press per step.
- `state.reached` keeps a finished step finished, as now. The Count branch still needs a product on the screen.
- Every cue follows the actual formula; nothing is written or undone for the user. All of it must work by touch.
- `perform` (Skip) writes: 1 `V(1, 2) ⊗ V(1, 0)`, 2 `V(1, 1) ⊗ V(1, 0)`, 3 `V(1, 0)²`, 4 `S²(V(1, 0))`, 5 `Λ²(V(1, 0))`.
- `showResult` still shows V(0, 0) ⊗ V(0, 0).

## B. A tab that must be dragged (Plethysm, steps that show λ and χ side by side; Young tip)

Approved by the user on 2026-12-26: "第 2 次先正经提醒，第 4 次起才调侃，点击照常切换". (An earlier version of this part was paused; this text replaces it.)

State of the first screenshot: split view, Assets left, χ right, λ hidden. Today: "Select the λ tab" → a click puts λ in place of χ → "Drag the χ
tab" → a click puts χ in place of λ → and so on for ever.

1. In `productStep`, when both panels fit (`fits(state)`): if λ or χ is not on the screen, first "Press Split view." if needed, then
   "Drag the λ tab onto the left pane." with the name of the hidden one, and the pane that does not show the other one (none shown: λ, left).
   One drag then finishes. "Select the … tab to continue." remains only where one panel fits. A collapsed λ panel keeps its "Expand" cue.
2. A click on the tab that the cue asks to drag is not blocked: the tab switches as it does outside the tutorial. Count these clicks, from 0 at
   the start of the step. The sentence of the cue follows the count, always with the tab and the pane of the present state:

   | clicks | sentence |
   |---|---|
   | 0, 1 | Drag the λ tab onto the left pane. |
   | 2, 3 | Don't click it: drag the λ tab onto the left pane. (touch: "Don't tap it: …") |
   | 4 or more | Click, click, click… 🙃 Drag the λ tab onto the left pane. (touch: "Tap, tap, tap… 🙃 …") |

   The sentence stays until the tab is dragged. The existing `clickHint` of a cue is called for every real click: count there and return nothing,
   so the click goes through. No change in `math_workspace_tutorials.js`. Recognise the tab by its `data-canvas-tab`, because the product rebuilds
   the buttons. A click on another tab does not count.
3. `splitTip` at the end of the Young tutorial has the same loop (λ ↔ μ) and gets the same behaviour (user, 2026-12-26: "Young 教程末尾的 Tip 也一起改").
   One small helper builds the cue for both places. For 0 and 1 clicks the tip keeps its present sentences, with "to see both shapes beside the
   result" and "to bring it back"; from the 2nd click on it uses the sentences of the table without that ending. The count runs over both tabs
   (λ, then μ, then λ …), because each click changes which one the cue asks for, and starts from 0 whenever the tip is entered.
   Everything else about the tip stays: when it appears, when it is done, Skip and Back.

## C. Product bug found on the way

After Sⁿ, Λⁿ or ⊗ⁿ the exponent is selected. Pressing ⊗, + or − then gives `S^2 ⊗ (V(4, 1))`. It must go behind the whole term:
`S^2(V(4, 1)) ⊗ `. In `formulaChange`, branch `token.length===1`: when the innermost node at the cursor is Sⁿ, Λⁿ, S_λ or ⊗ⁿ, insert at its end.
A cursor inside V( ) keeps its present behaviour.

## Tests

- `input_test`: the new steps by state (empty, one V, product, trailing ⊗, sum, unreadable, another power), the weights in the done texts, both step
  lists and where the branch sits; the tab cue in all four states (λ hidden, χ hidden, both hidden, single view), its three sentences by number of clicks
  for mouse and touch, a click on another tab does not count, a new start of the step counts from 0. The same for `splitTip`.
- `verma_ui_test`: `productFlow` for the new guide at every size, by mouse and by touch, with real clicks and keys; clear the formula with
  select-all and Backspace; check formula and Terms after each step, for example V(1, 0)² → V(2, 0), V(0, 1); S² → V(2, 0); Λ² → V(0, 1).
  The Count branch in the middle of the guide (Next after it leads to step 3, label 3/5) and at the end of Show me how.
  Plethysm at a size where both fit: open λ, then click the highlighted tab four times (wait 550 ms between clicks): the tabs switch each time and
  the sentence goes through its three forms; then drag once and the step is done.
- `young_lr_ui_test` (`splitTip`), at one mouse size: click the highlighted tab four times (550 ms apart), check the three sentences and that the
  tabs switch, then drag as now. `monkey_ui_test` line ~491 expects the first sentence; keep it valid.
- `character_ui_test`: one check for C with ⊗ and with +.

Run `node js/math_workspace_tutorial_input_test.js` and `node --check` on every changed file. The browser tests need Edge, which your sandbox
cannot start: write them carefully, do not run them; the main session runs them.

## Report

Changed lines per file, the final wording where you had to choose, anything in this spec that turned out not to fit the code.

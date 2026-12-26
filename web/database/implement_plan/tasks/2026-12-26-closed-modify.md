# Clicking a weight while χ · Modify is gone (APPROVED 2026-12-26: proposal 1 to 3; see part C of `2026-12-26-terms-display.md`)

User, 2026-12-26, last step of "Show me how" in the Weyl chambers postscript: "这里当用户点击weight改变不了的时候需要合适的解释". Keeping both Modify panels open was refused ("我之前为了界面的简洁换掉的，这个不太想改"): the replacement rule stays.
Picture: `implement_plan/ui_review_screens/2026-12-26-closed-modify/sheet.png`.

## What happens today (Edge, 1495 wide)
- In the tutorial the picture is lit in this step, but it is not in `typeB.workArea`, so the click never reaches the picture: no change, no words.
- Outside the tutorial the same click writes "Open Modify of χ to change it." in the corner of the picture: neither the reason nor the way.
- The corner note stays when the Lie type changes: "(-2, 5) lies in the orbit of (2, 3)." is true in A2 and false in B2.

## Proposal
1. Product: the note reads "χ · Modify is closed. Open it", with "Open it" as a button. It opens χ · Modify in the side column, which replaces 𝔤 · Modify as always. (`onEditDiagramAsset` already opens an asset's Modify.) The click itself does not change χ.
2. Product: the note goes when the Lie type changes or χ · Modify opens.
3. Tutorial: once B2 is reached, the picture and χ · Modify can be used, so the same note appears there.
About 12 lines. Tests: character_ui, lesson weyl-chambers at 1280x720 and 390x740.

Other way: a click on a weight opens χ · Modify at once and changes χ. No words needed, but a stray click replaces 𝔤 · Modify and changes χ.

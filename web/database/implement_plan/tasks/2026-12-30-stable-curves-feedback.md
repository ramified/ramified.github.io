# Feedback round: panels of the stable curves order and the tutorial map (2026-12-30)

The user tries the panels and lists remarks. Record only; agree on the whole list, then change everything in one round. Do not touch the map files while the lessons (Part 2) are being written.

## Done 2026-12-30, see `2026-12-30-feedback-round3.md`

**G1. Tutorial map: no fading.** User: "这个按钮变淡的效果太容易花眼了，改成只加重点不淡化".
Now: pointing at a lesson (or an open card) sets `is-tracing` on the stage; everything that is not `is-near` goes to opacity .32 (`css/math_workspace_tutorials_map.css`, the rules after "Pointing at a node keeps …"). Moving the mouse across the map makes the whole page flicker.
Proposal: delete the fading rules and the opacity transitions. Pointing only adds: the related dashed lines and the lines to the postscripts turn green and a little thicker, the circles of the related lessons get a green border, the title and circle of the pointed lesson stay green as today. All other parts never change. The same for an open card. The JavaScript (`trace`) and its test keep working.

**G2. Lesson "The ideal sheaf of a point", tip after the map f.** User: "“Arrows usually go from left to right.”这个是人类的习惯，你这个太有说教味了".
Now: `dragPoint` in `js/math_workspace_tutorial_catalog.js` asks `Drag p to the left of X₄.` and then says `Arrows usually go from left to right.`
Proposal: say what happened, not how people draw: `The arrow moves along.` (true for dragging p and for dragging X₄). Update the text in `js/math_workspace_tutorial_classes_ui_test.js`.
Rule for all lessons: the line after a step names the result on the screen or the mathematics, never a habit or advice.

**G3. Overview: a small green dot at the tip of the arrow p → X₄.** User: "我总感觉这个箭头上有一个额外的小绿点".
Cause (seen in an enlarged picture): `drawArrow` and `drawBezierPathArrow` in `js/math_workspace/sources/js/sheaf_complex_calculator.js` draw the line up to the very tip. Near the tip the head is thinner than the line (3.8 px when the map is selected, 2.8 px otherwise), so the square end of the line sticks out as a small block of about 4 px.
Proposal: end the line inside the head, about 8 px before the tip (straight: along the angle; curved: move the last end and its control point back along the tangent). Two places, a few lines, plus one line in `DIVERGENCE.md`. The dragging, the hit areas and the length of the arrow stay the same.
Then check the other pictures with their own arrow code for the same fault and fix it the same way.

**G4. Step by Step: right-align the names of the rules (rank, GRR, …).** User: "rank GRR这样的提示是不是可以右对齐？"
Now: `choose` in `js/math_workspace/build/editors/class_panels.mjs` writes formula and name into one text line, so every name starts where its formula ends; a long formula scrolls together with its name.
Proposal: two columns, like `\tag` in a paper: the formula on the left, the name flush right, both on one baseline. A long formula scrolls in its own cell, the name stays visible. In the main area (↗) the block is at most about 480 px wide, so a name never stands far away from its formula. Only this list changes, about 5 lines; colours and sizes stay.

**G5. When the panel in use lies below the screen, teach how to make room.** User: "像这种用户需要向下拖动才能改动的可以根据需要教会用户删掉右边额外的side panel或者拖动panel到最上方".
Example: lesson "Tell it what you know", step 1/4. `I_p · Step by Step` and `I_p · Characteristic Classes` of the lesson before stand above `ℰ · Input`; the bar only says `Scroll down to continue.`
Cause (checked in the browser): result panels open at the top, a new Input takes the place of the old Input, which has moved down by then.
Proposal, once in the tutorial engine where `pageScrollInstruction` is used, so that every lesson has it:
- A panel above the target is not needed in this step → ring on its ×, text `Close this panel to make room, or scroll down.` One panel at a time, until the target is in view. Both ways count.
- The panels above are needed in this step (comparing in "New sheaves from old ones") and the head of the target panel is in view → ring on its ⋮⋮ and ↑, text `Drag this panel to the top, or press ↑.`
- Otherwise the present scroll text. Nothing is closed or moved for the user. Each hint disappears for good when the user scrolls on instead.
Needed for it: `Characteristic Classes` and `Step by Step` have ↑ and ↓ that are always disabled (checked); other panels can be moved. Make them work, or the hint cannot be followed on a touch screen.

**Product fault behind it, to be fixed first.** User: "为啥旧位置在屏幕外时还没有任何操作来调整？我觉得这个可能是之前的旧问题没解决". Right. The rule "the new panel takes the old one's place" is from 2026-12-17 (`2026-12-17-ui-feedback-batch.md`) and never considered an old place outside the window. Found on 2026-12-29 while testing the lessons, put to the user once, never answered and not asked again.
Fix in `placeSide`: if the head of the old Input or Open panel is outside the window, the new panel goes where a first panel goes: to the top, below pinned panels. If the head is visible, the place stays as it is. An editor opened from another editor stays below that editor. The page does not scroll. For Inputs and for pictures (Open) alike.

**G6. Label f on the arrow f₂: teach dragging, no automatic placement.** User: "这里可以继续教学拖动variety，我猜机器调位置没有人工好".
Reuse the tip `dragPoint` (optional, unnumbered): after the map of C is drawn, only if an arrow runs through the label of another map. Text `Drag C until its arrow is clear of f.` Done when no arrow crosses a label of another map, also when the user drags p, X₄ or the label. After it `The arrow moves along.` (G2). One helper for both tips. The product does not move labels by itself.

**G7. Choosing f₂: Assets and Overview must look the same.** User: "这里右边和左边的panel教学不统一，右边有教学加粗而左边没有;另外蓝色圈更像red herring".
Now: the ring of the lesson stands on f₂ in the picker and in the Overview; in Assets f₂ has only the thin candidate border, the same as f. The strongest mark in Assets is C, filled because it was selected last, although it cannot be chosen here.
Proposal:
- The lesson rings f₂ in all three places: picker, Overview, Assets. One place in `pickCue`, so p, X₄ and every other choice in all lessons get it too.
- Product: while an object is being picked, Assets does not show the fill of the last selection; it comes back afterwards. The same in the Overview.
- Candidates keep their thin border in both views.
- Text: `Choose f₂, or click it in the picture.` → `Click f₂.`, because all three places are marked.

**G8. Check box of the ideal sheaf: shorter text.** User: "“and is not an isomorphism” 是不是有点画蛇添足？"
Yes: for an isomorphism the ideal sheaf is 0 and ch(ℐ) = ch(𝒪) − ch(Rf_*𝒪) gives 0 as well.
Proposal (`GEOMETRIC_HYPOTHESES` in `js/math_workspace.js`; the other texts carry the same ballast):
- ideal sheaf: `The map is a closed embedding.`
- normal and conormal bundle: `The map is a closed embedding of smooth varieties.` (such an embedding is always regular, so "regular/lci" says nothing new)
- relative tangent and cotangent sheaf: `The map and its target are smooth.` (then the source is smooth too)
Only texts change, no condition and no stored value.

**G9. Title "Tell it what you know".** User: "“Tell it what you know”不是数学教程风格，标题没有信息量，用户不知道在说啥".
Proposal: `The ideal sheaf of a curve` (lesson `class-extra-information`): it follows "The ideal sheaf of a point", the lesson computes the classes of I_C, and the user supplies the self-intersection number [C]² on the way. Change the title wherever it is written (catalog, map, buttons, tests), keep the id.
Rule for all titles: name the mathematical object or the computation, never the gesture or a figure of speech.

**G10. From the curve lesson on, guide in the Overview, not in Assets.** User: "既然The ideal sheaf of a point已经教过用户用overview panel那就应该用这个而不是assets，这样用户可以一边看一边对照，overview上有这些对象之间清晰的关系".
Now: `The ideal sheaf of a point` teaches the row Add object, and only the step for the classes of I_p points at the Overview. `class-extra-information` and `new-sheaves` go back to Assets for selecting an object before Add panel.
Proposal for lessons 3 and 4 while the Overview is open:
- new objects: Add object → New variety / New map… / New sheaf…;
- select, open for editing: click or double-click the object in the Overview;
- properties: click the object in the Overview, then Add panel (the way of I_p in `showClasses`, now for every role).
Every way through Assets still counts. If the Overview is closed, the cue first asks to open it, as in lesson 2. One rule in `propertyStep` and in the start of an object step, no second solution.
Decided by the user for G7 and G10 ("如果asset还在自然可以加粗框，是推荐用户用overview panel，教程不应该主动引导复杂的操作流程"):
- Assets is open and shows the target → it gets the ring there as well. Assets is closed → nothing asks the user to open it.
- Texts and steps name only the Overview, for example `Click f₂ in the picture.` No extra detour is taught for Assets, and never the longer of two ways.

## Noticed by the main session, both decided 2026-12-30

- G8 screenshot: two fields are ringed. The check box has the ring of the lesson; `Source map` has the ordinary focus ring, which looks the same. Proposal: during a lesson the focused field shows only a coloured border when the lesson points elsewhere. Decided by the user ("会不会非教程的交点框都改成这么细会更统一些？就不用考虑特殊情况了"): one rule for the whole Math Workspace, no exception for lessons. Focused text fields, selects and number fields show the coloured border only, also inside the calculator panels. The other calculator pages (site.css) stay as they are.
- Lesson "Degenerations of stable curves": all graphs have the same icon in Assets, G₂ to G₅ cannot be told apart there. Proposal: a small picture of the graph itself as icon. Accepted.

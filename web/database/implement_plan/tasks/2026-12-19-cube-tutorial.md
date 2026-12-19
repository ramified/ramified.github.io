# Tutorial: two ways to see a cube

Approved by the user on 2026-12-19 ("开工").

Third workspace tutorial. Starts with a 3D model, not 4D. English first. Follow
`implement_plan/math_workspace_tutorial_principles.md`. Depends on the 2026-12-19 drag and layout tasks.

## Decided by the user
- 3D model first. The user sets Dimension to 3; the product default stays 4.
- Main lesson: most geometric objects have two displays, Projection and 2D slice, and they show different things.
- Teach zooming. Do not zoom automatically; the product's initial size stays.

## Flow (id `cube`, createKind `polytope`)
Title: "Two ways to see a cube". Blurb: "Turn a cube, then compare its projection with a flat slice through it."

| # | Copy | Done when | Done text |
|---|---|---|---|
| 1 | Click New object, then choose Polytope. | a Polytope exists | default |
| 2 | Set Dimension to 3, then press Apply. | stored dimension is 3 | That makes it a cube. Press Next. |
| 3 | Double-click P to open it. | its `geometry-view` is open and shown | default |
| 4 | Too small? Open Display options and drag Zoom. | zoom differs from step entry | Zoom in or out any time. Press Next. |
| 5 | A square? Drag it to turn it. | turned at least 10 degrees since step entry | It was a cube all along. Keep turning, or press Next. |
| 6 | Untick 2D slice. | Projection on, 2D slice off | Projection: the whole cube, flattened onto the screen. Press Next. |
| 7 | Now tick 2D slice and untick Projection. | 2D slice on, Projection off | 2D slice: only what a flat cut goes through. Press Next. |
| 8 | Tick Projection again, then drag Move slice. | slice was moved while both were on | The slice changes; the projection doesn't. Most geometric objects have both. |

Touch copy uses Tap / Double-tap as in the existing tutorials. Step 4 on touch: "Too small? Pinch to zoom in."

### Details per step
1. Reuse `createObjectCue` and the create detour.
2. Work area: the Dimension field and Apply only. When the draft is 3 but not applied, narrow the cue to Apply: "Now press Apply."
   Another applied value (say 5) keeps the instruction. Waiting hint: "Set Dimension to 3 first."
3. Reuse the equivalent open paths of the LR tutorial (double-click, context menu Open, Enter, long-press, double-tap).
4. Work area: the Display options summary and the Zoom slider (plus the canvas on touch, for the pinch). When the menu is open the
   cue is the slider: "Drag Zoom." Everything else in the menu stays blocked. The slider and a pinch are both accepted on touch.
5. Work area: the canvas. On touch a one-finger drag in step 4 may already have turned the cube; then the copy is
   "Drag the cube to turn it."
6. Work area: 2D slice checkbox and canvas. Waiting hint: "Untick 2D slice."
7. Work area: both checkboxes and canvas. Accept either order; narrow the cue to the checkbox that is still wrong
   ("Now untick Projection." / "Tick 2D slice.").
8. Work area: Projection checkbox, Move slice and canvas. While Projection is off, cue it; then cue the slider ("Now drag Move slice.").
   Moving the slice before Projection is back on does not count. Once done, stay done while the user explores.
- Steps 4-8: `keepFocus`, `backTo: 'done'`. Coming back to one shows it completed, with the user's result intact. The whole view (toolbar,
  canvas, slider) and the open menu are in `avoid`; the canvas is in `unmasked`, so the cube is never dimmed. The bar must not move at completion.
- Baselines (zoom, basis, slice position) are taken on step entry. Add a small generic step hook for this if the engine has none.

### Engine points found by reading and trying
- Display options is a native `popover="auto"` in the editor's shadow root. It is in the top layer, above the bar and the mask.
  - The bar must never be covered by it: reserve its rect when it opens, also on phones.
  - Escape must close the menu first and must not exit the tutorial. Pressing Next with the menu open must work with one click.
  - Document CSS does not reach into the shadow root, so `data-tutorial-target` needs a matching rule in the menu's own
    styles (same look as the existing cue inside a raised surface). No new visual style.
- `composedPath`, not `contains`, for anything inside the shadow root.
- With a mouse, pressing the canvas closes the menu; with touch the menu stays open. Both are fine.
- Measured in the product: mouse at 1280x800 and touch at 390x740 can do the entire flow outside the tutorial. The menu's Zoom
  slider goes to 1.7 at mid-track; a pinch works; dragging works in all display states; Move slice is disabled while 2D slice is off.

### Result mode
"Show me the result" creates the 3D cube, opens its view, zooms to about 1.7 and turns it so that a corner comes forward (about 30 degrees
sideways and 25 down). Title: "One cube, two ways to see it. ✨" No equation. "Show me how" runs steps 6-8.

## Product fix in the same batch
- Pressing Enter in the Dimension field does nothing today. Make Enter do exactly what Apply does, for every object that has this
  field (`slicingInputFields`, `js/math_workspace_objects.js` ~985). Ignore it during IME composition. Follow
  `implement_plan/input_editing_principles.md`. Blur still keeps the draft.

## Constraints
- Read `implement_plan/math_workspace_tutorial_principles.md` first and follow it. English only. The object's name `P` in copy is rendered like
  other math in the tutorials (`splitTutorialMath`), without touching words such as "Press" or the text of the other tutorials.
- The young-lr and hodge-ci tutorials keep their behaviour and tests. Keep engine changes generic and small.
- Never use the word "diamond" in user-visible text. No new visual styles. Do not touch `archive`, the standalone calculator or its live JS.
- Generated files come only from the build. Bump cache queries of changed files to `20261219-cube-tutorial-1` in `math_workspace.html` and
  `math_workspace_tutorials.html`. No commits. The working tree has earlier uncommitted work: keep it.

## Tests
Add `js/math_workspace_tutorial_cube_ui_test.js`, modelled on the hodge-ci test (real CDP input):
- Whole guide with the mouse at 1440x1000 and 1280x720, and with touch at 390x740 and 360x640, plus a short desktop window (1140x480).
- Step 2: typing without Apply, Enter, Apply, a wrong dimension. Step 3: double-click and context menu. Step 4: menu, slider, Escape
  closes only the menu, Next with the menu open, pinch on touch. Step 7: both orders. Step 8: moving before Projection is on.
- Back from every step; Next too early shows the hint; blocked controls stay blocked (Clear, Collect, Frame, Reset view).
- The bar does not move at completion and never overlaps the toolbar, cube, slider or open menu. `aria-disabled` Next.
- Result mode and "Show me how". After Done, the workspace is exactly what the user built.
- Enter in the Dimension field outside the tutorial.
Extend `js/math_workspace_tutorial_input_test.js` for the new copy, and the monkey test for this tutorial if it is simple to parametrise.

## Acceptance
```
node js/build_math_workspace_native_editors.mjs
node js/math_workspace/build/build.mjs --check
node js/math_workspace_tutorial_input_test.js
node js/calculator_input_drafts_test.js
node js/math_workspace_tutorial_cube_ui_test.js
node js/math_workspace_tutorial_young_lr_ui_test.js
node js/math_workspace_tutorial_hodge_ci_ui_test.js
node js/math_workspace_tutorial_monkey_ui_test.js
node js/math_workspace_slice_drag_ui_test.js
node js/math_workspace_narrow_layout_ui_test.js
node js/math_workspace_objects_ui_test.js
```
Browser tests cannot run in the GPT sandbox. Try them once, report that they were blocked, and leave them to the main session.

## Pending requirements (user feedback after trying it; collect first, implement in one batch)
1. People who choose "Show me the result" never learn that dragging changes the viewpoint.
   - Cause: the result note does not say it, and "Show me how" starts at "Untick 2D slice." and skips the turning step.
   - Proposed, not yet agreed: (a) one line in the result note, "Drag the cube to turn it."; (b) "Show me how" starts with the
     turning step, with that same copy (not "A square?", since the cube is already turned), so it has 4 steps.
2. "Guide me" ends with the cube in half of the canvas (beside Assets); "Show me the result" gives it the whole canvas. The user asks which is better.
   - Proposed, not yet agreed: the whole canvas is better. Keep the result mode. In "Guide me", let the user do it: after opening P,
     a step "Click Single view to give the cube more room." Skip the step where the view is not split (phones).
   - Checked in the product (1280x800): Single view keeps the LEFT pane, so Assets stays and the cube disappears, although the cube is the pane
     in use. Proposed product fix, not yet agreed: Single view keeps the pane in use. Otherwise the step needs a second click on P's tab.
   - Canvas: 375x474 in the split, 785x468 alone. The cube can be about 25% larger at the same zoom.
   - AGREED by the user: Single view keeps the pane in use (product fix in `setSplitView`). Closing Assets is an equally valid way.
   - Checked: closing Assets with its × already works today. The cube takes the whole canvas, P is kept, and + > Assets reopens it.
   - So the new step accepts both. Copy: "Click Single view, or close Assets, to give the cube more room." Done when P's view is the only
     pane shown. Back restores the split, including a closed Assets tab.
3. The user asks whether Apply beside Dimension is needed, since almost everything else saves by itself.
   - Checked: `slicing.resize` never drops data. It refuses to shrink when a coordinate or basis entry outside the new space matters, and shows why.
     So Apply protects nothing.
   - Proposed, not yet agreed: remove Apply. A valid whole number from 2 to 8 is saved as soon as it is typed, like the other fields. An empty or
     invalid draft changes nothing and returns to the stored value on blur. A refused change keeps the old dimension and shows the existing
     message. This replaces the Enter fix. It applies to every object with this field. Update the tests that click Apply.
   - Step 2 becomes "Set Dimension to 3." with only the field highlighted; the "Now press Apply." cue goes.
   - "Apply definition" of Knot / Link (multi-line definition text) is a different case and stays.
4. Dragging the cube before its step is blocked (fine for the user), but the hint repeats the bar's own sentence: "Nice — that's done! Press Next to
   continue." appears twice.
   - Cause: in `guard()` a blocked click inside a highlight shows the step's current copy, which is already the line above it. The cube is
     highlighted before it may be dragged: step 3 when done, the new Single view step, and step 4 (zoom) with the mouse.
   - Proposed, not yet agreed: (a) in those steps a blocked press on the cube says "Hold on — you'll turn it in a moment."; use
     `areaHint`, which must also win once the step is done. (b) In every tutorial, never show a hint equal to the line above; pulse the
     highlighted control (Next when done) instead.
5. The user likes the depth effect on edges (front thick and dark, back thin and pale) but worries that some users want it off, e.g. for cost with
   many edges, especially in high dimensions.
   - Measured (headless Edge, this PC, 200 drag frames per run, 4 runs each way): script time per frame, with vs without the effect:
     120-cell (1200 edges) 7.9-9.7 vs 6.9-8.1 ms; 8-cube (1024 edges) 7.5-9.2 vs 6.8-8.0 ms. Run-to-run noise is of the same size.
     Separate canvas test incl. drawing, 1024-1200 lines: no consistent difference. The number of edges is the cost, not the effect.
     Not measured: a phone or iPad.
   - Proposed, not yet agreed: no switch for performance. If wanted as a matter of taste: one checkbox in Display options, on by default.
   - AGREED by the user: add the checkbox. In Display options, same style as its neighbours, on by default; off draws every edge with the
     same width and colour. Shown only where the effect exists (ambient dimension 3 or more). Saved and restored like the other display options;
     older saved work without the value opens with it on. Proposed label: "Depth effect". The tutorial does not mention it.

## Batch 2 (approved 2026-12-19: "改吧，五条一起改完"). This section is the specification and wins over anything above.
All five pending items are approved as proposed. The text above them gives the reasons and the measurements.

### 2.1 Result mode teaches dragging
- Note: one extra line under the title, "Drag the cube to turn it." Use a small generic optional catalog field; the other tutorials show nothing new.
- "Show me how" gets 4 steps: turning first, then the existing three. The turning step reuses the guide's step (same baseline and 10 degrees), but its
  copy is always "Drag the cube to turn it." and its done text is "Keep turning, or press Next."
- The note must still leave the cube and Move slice usable, also at 390x740 and 1280x800.

### 2.2 The cube gets the whole canvas
- Product (`setSplitView(false)`, `js/math_workspace.js`): Single view keeps the focused pane's canvas (today: always the left one). The other canvas stays
  open as a tab. Pressing Split view again shows both; the kept one is then on the left. Check that internal callers of `setSplitView(false)`
  (`showTutorialSplit`, restore) still give what they give today.
- Guide: a new step after "open P", so the guide has 9 steps where both panes fit. Skip it with the existing `when` hook and
  `panelsFit('assets', 'geometry-view')`, so narrow screens keep 8 steps.
  - Copy: "Click Single view, or close Assets, to give the cube more room." Touch: "Tap ...".
  - Done: P's view is shown and is the only pane shown. Cue: the Single view button. The × of the Assets tab is allowed and outlined too.
    The P tab's × and Split view after completion stay blocked.
  - Done text: the default one. Waiting hint: "Click Single view first." (touch: Tap).
  - It is an action step: Back to it restores the split, including a closed Assets tab. The bar avoids the canvas toolbar, the tabs and the cube, and
    does not move at completion even though the canvas grows.

### 2.3 Dimension saves by itself
- Remove Apply beside Dimension and its Enter handler, for every object with this field. `dimensionApply` goes away.
- Use `CalculatorInputSettings.listenEditable()` / `syncEditableValue()` and follow `implement_plan/input_editing_principles.md`.
  A whole number from 2 to 8 is saved as soon as it is typed, or chosen with the arrows of the field. Anything else (empty, 1, 12, 3.5, during IME
  composition) changes nothing and shows no error while typing; on blur the field returns to the stored value. Typing the stored value again saves nothing.
- A change that `slicing.resize` refuses keeps the object unchanged and shows the existing message by the existing route. The message must still be
  readable after blur, and must go once a valid change succeeds. It must not throw an uncaught error.
- The focused field is never rebuilt and keeps its caret. A derived dimension still shows as text. Switching the panel to another object drops the draft.
- "Apply definition" of Knot / Link stays as it is. Remove CSS that only served the old button.
- Guide step 2: "Set Dimension to 3." Cue, outline and work area: the field only. No "Now press Apply." A different value such as 5 keeps the instruction.

### 2.4 Hints that do not repeat the bar
- In the guide steps where the cube is visible but may not be dragged yet (open P once done, Single view, zoom with the mouse), a blocked press
  on the cube shows "Hold on — you'll turn it in a moment." before and after the step is done. Only for the cube: other blocked
  places keep their hints. Give it a generic form, e.g. `areaHint` as a function of the event path, and keep the string form for the other tutorials.
  A press and drag that ends outside the cube must also show it (today the hint only comes with `click`).
- All tutorials: never show a hint whose text equals the line above it. Show no text then, and pulse the cued control; when the step is done, pulse Next
  (the engine has `ringPulses` and `nextPulse`; respect reduced motion). Update tests that expect the repeated sentence.

### 2.5 "Depth effect"
- A checkbox "Depth effect" in Display options, in the View group beside "axes", same markup and style. On by default. Off: every edge has the same width
  and colour. Only shown when the view's ambient dimension is 3 or more.
- Store it with the other view settings (like `showAxes` in `viewport`), so it survives reload, backup export and import, and copying a view. Missing in old
  data means on. Reset view does not change it.
- Workspace only: change `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js` (the `depthRange` drawing) and `slicing_panels.mjs`, and note it
  in `DIVERGENCE.md`. The tutorial does not mention it; it stays blocked during the guide.
- The menu gets no extra row on desktop if it can be avoided, and still fits at 360x640.

### Tests
- Cube UI test: the new step (Single view, closing Assets, Back restoring both cases, narrow screens without it), step 2 without Apply (5 then 3, empty,
  blur), the early-drag hint in all three steps, no repeated hint, the result line, and the 4-step "Show me how". Keep its current structure: each touch flow
  runs in its own browser (`runAll`), on purpose.
- Input test: copy, `when`, hint rule. Slice drag test: Depth effect on/off changes the drawing, persists, hidden in 2D.
  Objects or slicing test: Single view keeps the focused pane for either side; Dimension auto-save, refusal, blur. Replace uses of `dimensionApply`.
- Constraints above still apply (no commits, generated files only by the build, no new styles, forbidden files). Bump the cache queries of changed files to
  `20261219-cube-tutorial-2`.
- Acceptance: the same commands as above, plus `node js/calculator_input_drafts_ui_test.js`. Browser tests are run by the main session.

### 返工 (batch 2, done by the main session)
- Early Next on a step whose waiting hint equalled the instruction gave no feedback at all with reduced motion. The waiting hints now differ
  ("Untick 2D slice first.", "Turn the cube first."), and with reduced motion the outline stays thicker for 0.6 s instead of pulsing.
- At 1280x800 the result note covered Move slice because the page cannot scroll there. The note then moves to the top.
- The refusal message of Dimension also goes when the stored value is typed again.

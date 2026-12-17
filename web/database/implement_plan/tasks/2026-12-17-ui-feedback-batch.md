# UI feedback batch (2026-12-17)

Collect the user's remarks here first and agree the approach. Then implement them all in one round.

## Pending requirements

1. **Add-panel list: when several objects are selected, show the joint panels first.**
   - User: "如果选择了两个Young diagram，那么最自然的做法是首先展示需要两个Young diagram的选项，而不是直接堆所有的可能".
   - Where: `renderCardPicker` in `js/math_workspace.js`, at about line 519. Today the "Properties" section lists every ready suggestion in catalog order, so each one-object panel (Statistics λ, Statistics μ, …) comes before the joint ones (Branching Rules λ, μ).
   - Proposed:
     - When ≥2 objects are selected, the Properties section first lists the suggestions whose bindings use **all** selected objects (e.g. Littlewood–Richardson, Branching Rules).
     - Then the one-object panels, grouped by object under a small heading per object, collapsed in a `<details>` like "Existing panels". Use the existing heading/`<details>` styles; no new styles.
     - With one object selected, nothing changes.
   - Status: agreed.

2. **Young LR tutorial, "Tip" after Compute: a plain click on the λ tab does nothing.**
   - User: "这里我没有拖动，只有点击，实际测试时会覆盖右边的部分，但是教程的结果不太一致".
   - Observed: in the tip ("Drag the λ tab onto the left pane…"), clicking the λ tab only gives it the focus ring. The right pane keeps showing μ. Outside the tutorial, the same click shows λ in the right pane, replacing μ.
   - Likely cause, to be confirmed: the tip step's guard lets the tab be dragged but swallows the click. That is an I1 allow-list issue in `splitTip` / the engine guard.
   - Proposed: let the click behave as in the product. λ replaces μ on the right, and the existing branch of `splitTip` then says "Drag the μ tab onto the right pane to bring it back." The tutorial must never make a normal product action behave differently. Add this case to the young_lr UI test.
   - Status: agreed.

3. **Input panels: remove "Save now" and "Delete".**
   - User: ""Save now"直接去掉，你觉得"delete"直接去掉是不是也不错？"
   - Save now: autosave is on and the header shows "Saved". Remove it, but keep explicit commit-at-boundary behaviour (blur, Enter) per `input_editing_principles.md`.
   - Delete: the Assets right-click / long-press menu ("Delete") and the Delete key on a selection already cover it. The other Input panels (Young diagram, matrix, …) have no Delete button either. Remove it from the variety/sheaf/map Input panels (`data-assets-delete`). When the panel's object is deleted, the panel closes as it does today.
   - Check that touch can still delete: long-press a tile → Delete.
   - Status: agreed — remove both. User: "Delete 也去掉".

4. **Sheaf Input: remove "Save as Number".**
   - User: "\"Save as Number\"直接去掉吧".
   - The button sits under Rank whenever Rank is a literal Value (`data-scalar-promote`, `js/math_workspace.js` ~line 1320). Remove the button and its handler/dead code. Users who want a shared number create a Number in Assets and switch Rank to Asset.
   - Update the tests that use it; keep any test of the Asset-reference path.
   - Status: agreed.

5. **Side area: at most one unpinned Open panel and at most one unpinned Input panel. A new one replaces the old one of the same kind.**
   - User: "我希望的是每次最多出现一个input panel，如果有新的input panel就顶掉旧的". Clarified: "我需要的其实是side panel中的open/input最多只保留一个（不锁定的情况），因为side panel的空间太小了".
   - Scope:
     - Covered: panels in the **side area** that come from **Open** (display panels such as `young-view` and `sheaf-view`, when they land in the side area) or from **New/Modify** (Input panels: `<kind>-input`, `toric-variety-input` and the legacy `sheaf-input`). This holds for every object kind.
     - Not covered: property panels (e.g. LR decomposition, Statistics), Import/Export, and anything in the **main area** (tabs). The main area keeps its current behaviour, so λ | μ side by side in the main area and the Young LR tutorial are unaffected.
   - User: "没钉住的 Open 面板和 Input 面板各自最多一个". The two groups are counted separately, so the side area can hold one unpinned Open panel and one unpinned Input panel together.
   - Rule:
     - When an Open (display) panel would appear in the side area, the previous unpinned Open panel there closes.
     - When an Input panel would appear there, the previous unpinned Input panel closes.
     - The new panel takes the old one's place, at the same spot. It is not appended at the end.
   - Pinned panels are never replaced (agreed). With no unpinned panel to replace, the new one goes below the pinned ones.
   - Moving a panel to the main area (↗) takes it out of the rule.
   - Before closing an Input panel, flush its draft as at any commit boundary. An invalid draft stays stored with its object and comes back when that object's Input reopens.
   - Modify opens the same Input panel as New, so Modify follows the rule automatically.
   - Tutorial: must not change behaviour. Re-check that young-lr still passes. In it, μ's Input replacing λ's Input in the side area is expected; adjust copy only if a step names a panel that no longer exists.
   - Status: agreed.

## Implementation round 1 (all 5 items)

**Baseline.** The working tree already contains the uncommitted removal of the Assets · Input card (spec `2026-12-17-remove-assets-input-card.md`). Build on it; do not revert it.

**Files (expected):**
- `js/math_workspace.js`: card picker ordering (item 1); input form buttons (items 3 and 4); side-area replacement (item 5).
- `js/math_workspace_objects.js`: panel open/placement (item 5).
- `js/math_workspace_tutorials.js` and/or `js/math_workspace_tutorial_catalog.js`: item 2 only. Also item 1, if the LR picker step's "Scroll the list" branch becomes unreachable. Keep the branch if it can still happen on small screens.
- `css/math_workspace.css`: only for removing dead rules.
- Tests:
  - `js/math_workspace_numbers_ui_test.js` (Save as Number);
  - `js/math_workspace_tutorial_young_lr_ui_test.js` (add the "click the λ tab in the tip" case);
  - a new or extended UI test for items 1 and 5.
- `math_workspace.html` and `math_workspace_tutorials.html`: bump the cache query of every changed script or stylesheet.

**Constraints:**
- Read AGENTS.md (UI minimalism, Editable input requirements, Math Workspace tutorials). For item 2, also read `implement_plan/math_workspace_tutorial_principles.md`.
- No new visual styles; reuse the existing heading and `<details>` styles.
- Item 2: first reproduce outside the tutorial what a plain click on a tab does in split view. Then make the tutorial let the same click through unchanged. Do not change the product's tab-click behaviour.
- Item 5: the main area is untouched. The Young LR tutorial flow must not change.
- Do not touch `web/database/archive/` or `../main/recommend.html`.
- Do not commit.

**Acceptance commands** (run from `web/database`):
```
node js/calculator_input_drafts_test.js
node js/calculator_input_drafts_ui_test.js
node js/math_workspace_card_identity_test.js
node js/math_workspace_drag_regression_test.js
node js/math_workspace_objects_ui_test.js
node js/math_workspace_numbers_ui_test.js
node js/math_workspace_sheaf_options_ui_test.js
node js/math_workspace_variety_naming_ui_test.js
node js/math_workspace_variety_subtype_ui_test.js
node js/math_workspace_ci_naming_ui_test.js
node js/math_workspace_complete_intersection_ui_test.js
node js/math_workspace_tensor_editor_ui_test.js
node js/math_workspace_autosave_ui_test.js
node js/math_workspace_io_ui_test.js
node js/math_workspace_creation_groups_ui_test.js
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_tutorial_young_lr_ui_test.js   (6 times in a row)
node js/math_workspace_tutorial_monkey_ui_test.js     (also --seed 777, 31337)
```

Known failures on HEAD: repair_inputs_ui, tensor_geometry_ui and asset_views_ui. Browser tests may not run in the Codex sandbox. List the ones you could not run; the main session will run them.

**Report:** write it to the new file `implement_plan/tasks/2026-12-17-ui-feedback-batch.round1.codex.report.md`. Include:
- per item: what changed, and a removal-pass list;
- for item 2: the root cause you confirmed;
- test results.

## Round 1 local acceptance (main session)

The Codex sandbox could not run the browser tests, so the main session ran them locally. All browser suites pass:
- drag_regression, objects, numbers, sheaf_options, variety naming/subtype, ci_naming, complete_intersection, tensor_editor, autosave, io, creation_groups, panel_picker, touch;
- calculator drafts (+ui);
- tutorial input;
- monkey test with the default seed, 777 and 31337;
- young_lr, 6 out of 6.

Fixes made by the main session (tests only):
- `math_workspace_assets_test.js`: the source-string assertion now matches the new `selectedKeys` expression.
- `math_workspace_tutorial_young_lr_ui_test.js`: Codex's new item-2 case assumed the right pane had focus.
  - Reproduced outside the tutorial: a tab click shows the tab in the *focused* pane, and swaps panes if the tab is already shown in the other pane.
  - In the tip the left pane has focus, because the user last worked in Assets. A plain λ click therefore produces λ | μ and completes the tip.
  - The mouse flow now tests that plain-click path; the touch flow keeps testing the drag.

Codex's product fix for item 2: the tutorial guard compared against a stale tab button after the product rebuilt the tab bar, and swallowed the click. It now matches by `data-canvas-tab` id.

Screenshots: scratchpad `fbshots/` (before/after for items 1, 3+4 and 5).

Open for the user: "Individual properties" is collapsed by default; a new panel goes below pinned panels; a pinned panel has no visual mark other than its pin icon.

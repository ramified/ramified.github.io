# Drag tiles：一整块白、点空格子放 tile、放错时教删除

用户 2026-12-27 已同意（见 `2026-12-27-new-tutorials.md`「Drag tiles 那几步」）。先读 `AGENTS.md` 的「Math Workspace tutorials」。

另一个人正在同一个工作区里改切片（`higher_dimensional_slice_explorer.js`、`slicing_panels.mjs`、切片的测试和生成的编辑器包）。不要碰那些文件，也**不要重新构建**编辑器包，主会话会做。

## 1. 白色区域合成一块（`js/math_workspace_tutorial_catalog.js`，knots 部分）

- 现在画板、Clear、状态、Mode、tile 盒各是一块白。改成画板和工具一整块：`dView(s)?.renderArea`。
- 所有用到画板的步骤都这样：新建 D 完成以后、画线、Set Mode to Tiling、放 tile、Choose a preset、Generate、点交点、Reconnect，以及 Show me how。K · Information 是第二块，不变。
- 白的地方都要能用（`workArea` 也用这一块）。所以要处理用户在这些步骤里动了别的控件，一律用现有的一行提示写法，合并成一条共用规则，不要逐步重复：
  - Mode 不对：画线和 Reorder / Reconnect 步骤 "Set Mode to Draw."（Reorder / Reconnect 步骤原来就接受 Tiling，保留）；放 tile 的步骤沿用 `tilingStep.target`。
  - 需要转 tile 而 Click action 不是 Rotate tile："Set Click action to Rotate tile."。
  - Generate 那一步画板被弄断或清空了：和点交点那几步一样 "… Press Back to undo."，Back 恢复到这一步开始时的画板。
  - 用户提前点了 Generate：不算错，后面的 Generate 步骤直接算完成。
- 白色区域变大后，提示条仍然不能盖住要点的格子、要拖的 tile 和 Generate 按钮；`protect` 不要改成整块。

## 2. 点空格子放 tile

产品已有的功能：盒子里选中（或刚拖过）一个 tile 后，点空格子会放下同一种。

- 放 tile 的两步（三个交点、三段弧）：当需要的那种 tile 已经是选中状态（swatch 有 `active`）时，提示改成 "Click the highlighted hexagon to place the same tile."，只圈目标格子；否则仍是 "Drag the highlighted tile onto the highlighted hexagon."。
- 于是第一个交点拖，后两个点；第一段弧拖，后两个点。拖仍然算对；先点盒子里的 tile 再点格子也算对。转 tile 的提示不变。

## 3. 放错时教删除

- 放错：某个 tile 所在的格子不是六个目标格子之一，或者种类和那一格需要的不同（转任何角度都对不上）。只是方向不对不算放错。提前放好的正确 tile 不算放错。
- 一出现就圈出它的格子，提示 "Drag this tile off the board to delete it."；有几个就先圈一个。它消失（或被正确的 tile 盖住）以后回到原来的提示。
- 这样 "Drag the other tiles off the board." 就用不到了，删掉。
- 任意自己拼出来的闭合曲线（有交点）仍然直接算完成，不变。六个放好后的文字不变。

## 4. 产品：落在六边形外的米色边上也算拖出去

`js/math_workspace/sources/js/mosaic_calculator.js` 的 `handlePointerUp`：拖动板上的 tile，松手时在画布里但不在任何六边形上，现在会弹回去，改成删除。两个六边形之间的细缝算最近的那个六边形（用 `hitTest` 的 `radiusScale` 放宽），不能误删。只对板上的 tile；从盒子里拖出来落在外面仍然什么也不做。纽结和对偶图一样。

## 约束

- 代码尽量少，用一般规则；界面文字英文，每条有动词、一行。每一步都能用触屏完成。
- 只改：`js/math_workspace_tutorial_catalog.js`、`js/math_workspace/sources/js/mosaic_calculator.js`、`js/math_workspace_tutorial_input_test.js`、`js/math_workspace_tutorial_knots_ui_test.js`、`js/math_workspace_mosaic_ownership_ui_test.js`。引擎 `js/math_workspace_tutorials.js` 只在确实需要时改。不改 html、不改 cache query。
- 工作区里有很多没提交的改动，全部保留；不提交、不切分支。保持原来的换行。

## 测试

- `math_workspace_tutorial_input_test.js`：选中后的提示切换；放错格子、放错种类时的提示和恢复；提前放好的弧不算放错；Click action 不对、Mode 不对、Generate 步骤弄断后 Back。
- `math_workspace_tutorial_knots_ui_test.js` 的 `knot-tiles`：奇数 seed 全部用拖，偶数 seed 用点；中间故意点错一个空格子，再按提示拖出去（一次拖到画板外，一次落在米色边上）；检查画板和工具是一整块白。触屏和鼠标都走。单个用例一分钟左右。
- `math_workspace_mosaic_ownership_ui_test.js`：板上的 tile 落在米色边上会删除，落在细缝里不会。

验收命令（沙箱里不能开浏览器，浏览器测试由主会话来跑）：

```
node js/math_workspace_tutorial_input_test.js
node --check js/math_workspace_tutorial_catalog.js
node --check js/math_workspace_tutorial_knots_ui_test.js
node --check js/math_workspace_mosaic_ownership_ui_test.js
node --check js/math_workspace/sources/js/mosaic_calculator.js
```

报告写到 `implement_plan/tasks/2026-12-27-drag-tiles.md.report.md`：改了什么、行数、哪些没做或没验证。

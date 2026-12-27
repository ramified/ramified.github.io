# 画板单击、Generate 按钮和扭结名字（产品部分）

用户已逐条同意，见 `2026-12-27-new-tutorials.md` 的「Knots and links 的 Show me the result」一节。
教程部分由另一个人同时做（`2026-12-27-knots-play.md`），两边只靠下面的「约定」配合。

## 目标

1. **单击**：扭结类型（Diagram = Knot / link）在 Draw 模式下，拖动总是画线；没有移动的左键单击执行 Click action，右键单击执行它的反方向（和现在其他 action 一样）。触屏点一下等于左键单击。
   - 单击 = 指针移动不超过 10 px 且这次手势没有画出、擦掉任何线。单击不能留下半截线，也不能算两次编辑。
   - Draw 默认 Reorder strands，Tiling 默认 Rotate tile。
2. **Click action 菜单**（`#draw-action` 和 `#edit-mode`）：同样三项、同样顺序：`reorder` "Reorder strands"、`rotate` "Rotate tile"、`randomize` "Reconnect strands"。value 不变。
   - 扭结类型没有 "Draw edge"。
   - **对偶图这次不动**：仍有 "Draw edge"（默认）和 "Add junctions"，右键仍是加、减顶点，行为和现在完全一样。对偶图里另外三项用新名字。
   - 切换 Diagram 类型时，action 落到新类型的默认值，不能留下一个该类型没有的值。
3. **Reconnect strands**：仍是随机，但结果的连法一定和当前不同；只换先后或只交换一对里的两个端点不算不同。只有一条线的格子没有别的连法，点了什么也不变。去掉现在"最多试 8 次"的写法。
4. **去掉** "New pair layer" 和 "Draw preview" 两行控件，以及工作区画板源码里只为它们存在的代码（`drawLayer`、`drawStyle`、debug 文字）。新画的线总在上面，预览固定为现在的 Shade。旧数据里带有这些字段时忽略即可。
5. **Generate 按钮**：从 D · Modify 挪到画板下面那一行，紧跟在 Clear 后面，样式和 Clear 一样。D · Modify 里两个都去掉。
   - 只显示当前 Diagram 类型的那一个："Generate Knot / Link" 或 "Generate Dual Graph"。画板显示的是 Mosaic Space 时没有这个按钮。
   - 能不能生成，用现成的 `topology.fromMosaic(kind, diagram, assets)` 试一次来判断，不另写规则（对偶图允许 open ends）。画板每次改动后都要更新。
   - 不能生成时变灰（`aria-disabled="true"`，仍可点），不隐藏。点灰按钮：在这一行下面显示一行现成的错误文字，下一次改动画板时消失。能生成时不显示任何文字。
   - 宽屏一行放下。390 px 宽时，按钮换到下一行，右对齐，不能被切掉，也不能盖住画板；用画板下面本来就空着的地方。
6. **点 Generate Knot / Link 之后**：在右边打开 K · Knot / Link Information；主区留在画板，不打开 K 的图，也不打开 K · Modify，D · Modify 留着。K 已经存在时也一样（用原来那个 K）。**Generate Dual Graph 之后打开什么，保持现状。**
7. **名字**（`js/math_workspace_topology_ui.js` 的 `identify`）：没有认出名字时（`name` 为空，或只是 "N component link"），用现成的 `MathWorkspaceKnotOperations.simplify` 化简后再认一次；认出来了就用新的名字、状态和候选链接，其余（交点数、PD、DT、braid）仍是原图的。还认不出就照旧显示。
   - 没有交点的单个圈现在显示 "0_1"，改成 "unknot (0_1)"。
   - "link L6a4" 改成 "Borromean rings (L6a4)"，和 "Hopf link (L2a1)" 写在同一处。

## 约定（教程会用到，不要改名）

- 画板里的 id 不变：`mosaic-canvas`、`clear-board`、`status-line`、`input-mode`、`draw-action`、`edit-mode`、`tile-palette`。
- Generate 按钮带 `data-mosaic-generate="knot"` 或 `"dual-graph"`，在画板编辑器的 document 里（和 `#clear-board` 同一处）。
- `#draw-action` / `#edit-mode` 的 value：`reorder`、`rotate`、`randomize`；改值后派发 `change` 事件要生效。

## 要改的文件

- `js/math_workspace/sources/js/mosaic_calculator.js`、`js/math_workspace/sources/mosaic_calculator.html`、`js/math_workspace/sources/js/mosaic_knot_engine.js`（这三个是工作区自己的副本）
- `js/math_workspace/build/editors/mosaic_panels.mjs`（需要的话 `object_panels.mjs`）
- `js/math_workspace_objects.js`、`js/math_workspace_topology_ui.js`、`css/math_workspace.css`（需要时）
- 生成：`node js/build_math_workspace_native_editors.mjs`；`node js/build_math_workspace_topology_presets.mjs`（如果它的输入变了）。生成的文件不要手改。
- 测试：`js/math_workspace_mosaic_ui_test.js`、`js/math_workspace_mosaic_ownership_ui_test.js`、`js/math_workspace_topology_ui_test.js`、`js/mosaic_rack_direction_ui_test.js`、相关 node 测试。
- `math_workspace.html`：改过的产品脚本和 css 的 cache query 统一换成 `20261227-board-clicks-1`。

## 不要碰

- 独立页面：`mosaic_calculator.html`、`js/mosaic_calculator.js`、`js/mosaic_knot_engine.js`、`js/mosaic_knot_data.js`，以及 `archive`、`assets`。
- `js/math_workspace_tutorial*.js`、`css/math_workspace_tutorials.css`、`math_workspace_tutorials.html`、`js/math_workspace_knot_drawing.js`、`js/math_workspace_knot_operations_test.js`（别人在改或已改好）。
- 不提交、不切分支、不改 git 状态。工作区里有很多未提交的改动，都要保留。

## 约束

- 代码尽量少，用一般规则，不为特例加分支；能删就删。沿用现有样式。界面文字只用英文。
- 有些文件是 CRLF，保持原来的换行。
- 可编辑输入框的规则见 `AGENTS.md`；这次没有新输入框。

## 测试

加进现有的测试文件，不新建大文件：
- 扭结 Draw 模式：左键单击 trefoil 的一个交点，只换这一格的上下；再点一下回到原样；拖动仍然画线；在两条线的格子上按下、不动、松开，线数不变；右键同样有效；触屏点一下有效。
- 对偶图：Draw 模式左键单击不加顶点，右键单击加、减顶点（和现在一样）。
- Reconnect：对两条线和三条线的格子各点 40 次，每次连法都和上一次不同，用到的边不变，没有 open ends。
- Generate：空画板、open ends 时变灰，点了出现原因；画完变亮；点了以后右边是 K · Information，主区仍是画板，D · Modify 还在；再点一次不会多出一个 K。
- 名字：trefoil 的 64 种连法（三个交点格各 4 种）都有名字，没有 "Not identified"；Borromean rings 的名字；单个圈是 "unknot (0_1)"。能放 node 测试就放 node 测试。

验收命令（沙箱里不能开浏览器；浏览器测试写好，由主会话来跑，跑 `node --check` 即可）：

```
node js/build_math_workspace_native_editors.mjs --check
node js/build_math_workspace_topology_presets.mjs --check
node js/math_workspace_mosaic_test.js
node js/math_workspace_topology_test.js
node js/math_workspace_objects_test.js
node js/math_workspace_knot_operations_test.js
```

报告写到 `implement_plan/tasks/2026-12-27-board-clicks.md.report.md`：改了什么、各文件行数、哪些没做或没验证。

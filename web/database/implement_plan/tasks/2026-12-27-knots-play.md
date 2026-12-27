# Knots and links：新的结果页和六步 Guide me（教程部分）

用户已逐条同意，见 `2026-12-27-new-tutorials.md` 的「Knots and links 的 Show me the result」一节。
产品部分由另一个人同时做（`2026-12-27-board-clicks.md`，先读它的「目标」和「约定」）。开始时产品可能还没改好；按约定写，不要自己去改产品文件。

先读 `AGENTS.md` 的「Math Workspace tutorials」和 `implement_plan/math_workspace_tutorial_principles.md`。

## Show me the result

- 画板上是 Borromean rings（下面的格子），主区只放 D 的画板：不分屏，不打开 K 的图。右边是 K · Knot / Link Information。打开时 `#draw-action` 设为 `randomize`（Reconnect strands）。
- 格子：`(2,3)[[2,4],[1,3]] (3,3)[[4,0],[3,5]] (3,2)[[4,0],[5,1]] (2,1)[[5,1]] (1,2)[[0,2]] (1,3)[[0,2],[1,3]] (2,4)[[2,4]] (3,4)[[2,4],[3,5]] (2,2)[[0,2],[5,1]] (1,4)[[1,3]] (4,3)[[3,5]] (4,2)[[4,0]]`（顺序就是从下到上的次序，不能打乱每格里的先后）。
- 标题 "Borromean rings: no two of them are linked. ✨"；下面一行 "Click a crossing and watch the properties change."。
- Show me how 只有一步：在画板上点一个交点。做完以后写 "Now it is the Whitehead link. Keep clicking. ✨"，名字取自 Information，之后每点一下都跟着更新。如果用户改过 Click action，先提示改回 Reconnect strands。
- 例子被用户改得没法继续时（画板或 Information 关掉了、画板清空了），用现有的重置办法，不逐种修复。

## Guide me（主教程）

步骤：新建 D → 选画法和画 → Generate → 点一个交点 → Reconnect → Tip。

1. 新建 D：不变。
2. 选画法：三种不变。一笔画的提示改成 "Follow the line, or draw any closed curve that crosses itself."，浅色线保留。判断本来就接受任何自己相交的闭合曲线，不改。open ends 和"没有自交"的提示不变。
3. Generate：按钮现在在画板下面（见约定）。提示 "Click Generate Knot / Link."。点了以后右边出现 Information，画板不动。完成 = K 存在、来自 D、它的 Information 显示着并且算好了。完成文字 "This is the unknot. Press Next."（名字取自 Information；没有名字时 "This one is not in the table. Press Next."），聚光灯打在 Identification 那一行，画板也不变暗。原来单独"勾选 Information"的一步从主教程里去掉。
4. 点一个交点（Reorder strands）："Click a crossing on the board."，用现有的六边形描边标出一个交点格。
   - 标哪一格：照浅色线画出来时要标 (3,3)，因为换它会得到 trefoil。用一条一般规则选，比如"画板上最后一个交点格"，不为 trefoil 写特例。
   - Click action 不是 Reorder strands 时（Drag tiles 走来的默认是 Rotate tile），先提示 "Set Click action to Reorder strands."；工具收着时先提示 "Open Drawing tools."。Mode 不是 Draw 或 Tiling 时提示 "Set Mode to Draw."。和拖 tile 那几步用同样的写法。
   - 点错格子（只有一条线）什么也不会变，给一行触发式提示 "Click a crossing."。
   - 完成 = K 的交点上下变了。文字沿用现在的 "Still the unknot. Try another crossing. ✨" / "Now it is the trefoil knot. Press Next."。
   - 用户把线弄断了（open ends）：提示 "2 open ends. Press Back to undo."，Back 要真的回到这一步开始时的画板。
5. Reconnect："Set Click action to Reconnect strands."（工具收着时先 "Open Drawing tools."），然后 "Click a crossing."。
   - 完成 = 至少一格的连法变了（不计先后），而且没有 open ends。完成后可以一直点，文字每次更新："Now it is the Hopf link. Keep clicking, or press Next. ✨"；没有名字时 "Not in the table. Keep clicking, or press Next."。
   - 不能要求得到某个特定的扭结。
6. Tip（可跳过，不计步数）：打开 K 的图，按 Try simplifying。
   - 只有 `MathWorkspaceKnotOperations.simplify` 真能去掉交点时才出现，不再限于 unknot。
   - K 的图没有打开时，先用现有的打开方法提示（Assets 里双击 K 等，和 PD 那篇的 `openK` 一样）；打开后 "Press Try simplifying to remove crossings."。
   - 完成文字写出前后的交点数，例如 "3 → 0 crossings, the same knot. ✨"。
- 结尾和 Draw another way 不变。

## Type a PD code（后记）

这篇没有画板：保留原来的"勾选 Information"、在 K 的图上点交点；Tip 用同一个新的 `simplifyTip`。

## 触屏和手机

- 每一步都能用触屏完成。390 px 宽时 Information 在画板下方，按现有办法提示用户自己滚动，不自动滚动。提示条不能盖住 Generate 按钮、要点的格子和 Click action。

## 要改的文件

- `js/math_workspace_tutorial_catalog.js`；引擎 `js/math_workspace_tutorials.js` 和 `css/math_workspace_tutorials.css` 只在确实需要时改。
- 测试：`js/math_workspace_tutorial_input_test.js`、`js/math_workspace_tutorial_knots_ui_test.js`、`js/math_workspace_tutorial_monkey_ui_test.js`。

## 不要碰

- 产品文件（`js/math_workspace.js`、`js/math_workspace_objects.js`、`js/math_workspace_mosaic.js`、`js/math_workspace_topology_ui.js`、`js/math_workspace/`、`js/math_workspace_editors/`、`css/math_workspace.css`、`js/math_workspace_knot_drawing.js`、`js/math_workspace_knot_operations*.js`）和两个 html 页面。cache query 由主会话来改。
- 不提交、不切分支、不改 git 状态。工作区里有很多未提交的改动，都要保留。

## 约束

- 代码尽量少，用一般规则；第 4、5 步和 Show me how 共用一个"点画板"的步骤生成函数。删掉不再用到的代码。界面文字只用英文，每条提示都有动词，一行放下。
- 有些文件是 CRLF，保持原来的换行。

## 测试

更新 `math_workspace_tutorial_knots_ui_test.js` 的各个 `--lesson`（knots、knot-stroke、knot-tiles、knot-preset、knot-pd），让它们走新的步骤：真实鼠标和触屏点击，Reconnect 点多次，名字跟着变；乱画一条自交闭合曲线也能通过第 2 步；第 4 步弄断后 Back 能恢复；Show me how 一步。单个用例控制在一分钟左右。

验收命令（沙箱里不能开浏览器；浏览器测试写好，由主会话来跑）：

```
node --check js/math_workspace_tutorial_catalog.js
node --check js/math_workspace_tutorial_knots_ui_test.js
node --check js/math_workspace_tutorial_monkey_ui_test.js
node js/math_workspace_tutorial_input_test.js
```

报告写到 `implement_plan/tasks/2026-12-27-knots-play.md.report.md`：改了什么、行数、哪些没做或没验证。

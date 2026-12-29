# Γ 和 E 并进 Graph：实现规格（第二批）

方案和理由见 `2026-12-28-tropical-jacobian.md` 的「第三批方案」（用户 2026-12-28 已确认）；画法见 `2026-12-28-picture-style-impl.md`（第一批，已做完，先看它现在的代码）。草图：`implement_plan/ui_review_screens/2026-12-28-picture-style/graph.png`。

目标：去掉 `tropical-curve` 和 `divisor` 两类 asset。边长、base point 和点都放在 Graph 自己身上，J 直接引用 Graph：D → G → J。总代码量应当**减少**（删 `math_workspace_tropical_ui.js` 272 行和两类 asset 的登记，新增控制在 200 行以内，不算测试）。

工作约定同第一批：不提交、不回退已有改动、不碰独立计算器 / `archive` / `assets/`；生成文件用构建脚本重建；保持 CRLF；用户可见文字只有英文，按 AGENTS.md 的 i18n 和可编辑输入规则。

## 1. 数据（`js/math_workspace_topology.js`）

`dual-graph` 的 data 增加：
- `dual`：布尔。缺省为 `true`（旧文件不丢 genus）；**从 Mosaic 生成**的图写 `false`（`mosaic-generate` 那条路径）。
- `metric`：布尔，缺省 `false`。
- `lengths`：每条边一个正数，缺省 1；多余的截掉，不够的补 1。
- `base`：顶点编号，越界就回到 0。
- `points`：`[{edge, at, coefficient}]`，`at` 在 [0,1]，`coefficient` 是非零整数；`edge` 已经不存在的点直接去掉。

`lengths/base/points` 的规范化沿用 `math_workspace_tropical.js` 的 `normalize`（合成一个函数，按 graph 的边数、顶点数处理）。`resolve`、`detach`、`synchronize` 都要保留这五项（例如 `normalize(kind,{...asset.data,...fromMosaic(...)的定义部分})`），`definition()` 仍只给 genera / legs / edges / decorations。
- Modify 里 `Apply definition` 保留这五项；载入预设：`dual:true`，`lengths/base/points` 回到缺省，`metric` 保留当前值。

`math_workspace_tropical.js`：`kinds`、`labels`、`color`、`source`、`issues` 里和两类 asset 有关的部分删掉；`metric(graph)`、`jacobian(graph)` 直接吃 Graph 的 data；`degree`、`image` 吃带 `points` 的 data；其余数学不动。图不连通时的错误文字改成 `The graph must be connected.`；J 的错误文字 `J needs 2 to 8 independent loops; G has 1.`。

`lattice` 的 `graph-cycles`：字段 `curve` 改名 `graph`，引用 `dual-graph`（`_objects.js` 1416、`_slicing.js` 297–299/489/552/605/679/706、`_defaults.js` 15–16、`slicing_panels.mjs` 576/626、`higher_dimensional_slice_explorer.js` 的 `drawJacobian`）。E 是 J 里的一个标记，名字固定写 `E`；**只有 `metric` 为 true 且有点时才画**。

这些格式还没有提交过，不做迁移；但本地自动保存里可能已经有 `tropical-curve` / `divisor`。在 `migrateWorkspace` 里用两三行把这两类 asset 和它们的面板滤掉，保证工作区其余部分照常打开（J 会提示选一个 graph）。

## 2. 去掉登记

`math_workspace.js`（1012–1013、1124、1137、1329、1772、2093–2098、2737）、`_objects.js`（16–17、41、246–247、310、440–451、921–931、1764、2068–2075、2295）、`_creation.js`（4、16、38–40）、`_asset_icons.js`、`_diagnostics.js`、`_io.js`、两个 html 里的 script 标签。行号是第一批之前的，按内容找。
`_creation.js`：`dual-graph` 的 aliases 加上 `metric graph tropical curve Jacobian divisor`，搜索 “tropical curve” 能找到 Graph。

## 3. `G · Modify`

Name 之后依次：
1. `Dual graph` 勾选框。
2. `Metric graph` 勾选框。勾上时下面出现：`Base point` 下拉框（v₁、v₂…）、`Edge lengths` 一组数字框（标签 e₁、e₂…，`aria-label="Length of e₁"`，每次输入到合法的正数就更新图，规则同现在的 Γ · Modify）、`Create Jacobian` 按钮。去掉勾只是藏起来，数据不清。
3. 原来的 Source / Preset / Definition / 按钮，不变。

没有颜色小方块。点进某条边长的输入框（focus）时，图上这条边加粗（主线 2.8 → 5），离开时恢复；做法照 `_objects.js` 里 `term-focus` 的先例（`editor.objectIO('edge-focus', i)`）。
原来 Divisor · Modify 里每个点的 edge / distance 输入不再保留（图上拖就行）。

## 4. Graph 的画面（`dual-graph-view`）

**顶上的控件**
- `view` 一行（graph / RS / alg curve）只在 `dual` 为 true 时出现；为 false 时只画 graph。
- `layout` 一行（方法、Compute layout、Reset、时间）收进画面下方折叠的 `Display options`（现成的 `__mountDisplayOptions`）。
- 画布占满其余高度，不出现滚动条（`__mosaicGraphViewport` 里写死的 170 要去掉，按实际高度算）。

**布局**
- `calculateGraphLayout` 的 force 方法：建好节点后先同步跑到稳定（用现有的 `applyForces` 和 `animateDualGraphLayout` 里同样的积分，约 300 步，每步不画），再**等比**缩放、居中到画布里，四周留 44px，放大不超过 2.5 倍。现在图打开时顶点排成一条直线，原因是 `initialDualGraphVertexPositions` 在没有 `sourceIndex` 时拿 `vertex.index` 当棋盘格子的编号，取到第一行的前几格；没有 `sourceIndex` 时应返回空表，让 `calculateGraphLayout` 用它原有的圆周初始位置，再跑 force。
- 为了让之后的拖动和 Compute layout 不把图缩回去：`layout.scale = k`，弹簧长度乘 `k`，斥力常数乘 `k³`，leg 长度乘 `k`。
- 画布大小改变时也用同一个「等比缩放、居中」，替换现在分别按 x、y 拉伸的代码。
- `metric` 为 true 时，边的弹簧长度再乘 `clamp(sqrt(length / 平均 length), 0.6, 1.8)`；为 false 时不乘。边长改变后从**当前位置**接着跑到稳定，不重新初始化（不然图会突然翻转）。
- 重新投影用的 signature 只看 definition 部分；拖点、改系数、改名都不能重置布局。

**画法**（颜色、线宽、字体按第一批）
- `dual` 为 false：顶点里不写 genus。
- `metric` 为 true 时：
  - 每条边的中点旁写长度（青绿，数学字体正体约 16px，带米白光晕）。
  - base vertex 画成空心圆（填米白），旁边写 p₀（青绿斜体）。
  - 每个点：半径 5.5 的实心蓝点 `#4f73c6`，旁边写 p₁、p₂…（蓝色斜体约 18px，米白光晕），**不写系数**。
  - 标签不压线：写一个共用的小函数，给定锚点和几个候选方向，取第一个离所有边（取样点）、leg、顶点和已放标签都至少 12px 的位置，都不满足就取最远的。长度标签的候选是边的两侧，其余是 8 个方向。
- 点在边上的位置按弧长的比例 `at` 算（边和 loop 都取样成折线，从 `from` 到 `to`；方向要和 `metric()` 里 `edges[e]=[u,v]` 一致）。同一份取样用来画点、找最近的边、放标签。

- 第一批已经有 `GRAPH_COLOR`、`GRAPH_FONT`、`drawLayoutEdgePath`、`drawDualGraphLeg`、`drawDualGraphVertex`，布局坐标是 CSS 像素；在它们上面加，不要另写一套。顺手把 `overColor` 的后备颜色 `#2563eb` 换成 `GRAPH_COLOR`。
- Boundary Divisors 的小图、RS、alg curve 不受 `metric` 影响；它们共用 `calculateGraphLayout` / `applyForces` 的地方，结果不能变坏（小图有自己的 force 流程，先看清楚再改）。

**操作**（只在 `metric` 为 true 且显示 graph 时）
- 按下的优先级：已有的点（17px）→ 顶点 / leg（现有的拖动）→ 边（16px）。
- 按在边上：在那里加一个系数为 1 的点，并可以直接接着拖。拖点：移到最近的边上的位置，可以跨过顶点到另一条边。每一帧最多写一次。
- 单击已有的点不改变系数。没有 `Click adds + −` 开关。
- 鼠标移到边上时光标是 pointer，移到点上是 grab。
- 写回：用 `__editor.notifyChange({interaction:'graph-points',points})` 一类的消息，照 `mosaic-generate` 的先例由 `_objects.js` 更新 asset。

**图下方一行**（`metric` 为 true 且显示 graph 时）
`E = [1] p₁ + [2] p₂ + [−1] p₃`：
- 系数是窄的数字输入框（`aria-label="Coefficient of p₁"`），加号是固定的文字；没有点时是 `E = 0`。
- 用 `CalculatorInputSettings.listenEditable/syncEditableValue`：输入到合法的非零整数就更新；提交（change/blur）时是 0 就去掉这个点；空的或不合法就恢复。
- 点多时自动换行，不挤压到画面外。

**测试用**：`editor.objectIO('graph-geometry')` 返回各边取样点、各点、各顶点在画布里的比例坐标（照 `mosaic-geometry`），供教程和浏览器测试点击。

## 5. J

- 拖动点时 J 的场景不重建（`slicing_panels.mjs` 里 `sourceSignature` 现在排除 `divisor`，改成对 `dual-graph` 去掉 `points`、`dual`、`metric` 再比较），视角和显示选项不动。
- 其余画法不变。提示文字里的 `Γ`、`Tropical curve` 都改成 Graph 的名字。
- J 的 Modify 里引用的标签是 `Graph`。

## 6. 教程 `tropical-jacobian`（仍是九步）

- 前五步不变。
- 第 6 步：`Tick Metric graph.`（目标是 `G · Modify` 里的勾选框），完成后 `Every edge has a length now: a metric graph, also called a tropical curve. Press Next.`；完成后亮着边长那一组和图。
- 第 7 步：`Set a length to 2, or try your own.`（在 `G · Modify` 里，同一个面板，不再需要打开 Γ；面板被关掉时沿用现有的「Assets → 长按或右键 → Modify」提示，名字换成 G）。完成后 `A longer edge is drawn longer. Press Next.`
- 第 8 步：`Press Create Jacobian.`，其余同现在，`… modulo this lattice, so G repeats. Press Next.`
- 第 9 步：没有点时 `Click an edge of G to add a point.`（触屏 `Tap`，用现有的 `activate()`）；点在别处时提示 `Click directly on an edge.`；之后 `Drag a point to another edge. Watch J.`。完成：只有一个系数为 1 的点时 `E follows p₁ along G in J: this is the Abel–Jacobi map p ↦ p − p₀. ✨`；否则仍是 `Points of J are divisor classes of degree 0. E marks ….`。
- 结果页：`G in its Jacobian J: every point of G has a place in J. ✨`，`Drag p₁ along G.` / `Drag p₁ along G, then open J.`；例子的 G 带 `dual:false, metric:true, points:[{edge:1,at:.5,coefficient:1}]`。
- 步骤完成以后，图、边长和系数输入框仍然可以用。
- 手机上（390×740）每一步的目标都要能看到；沿用现有的 tab 提示函数，不另写。
- 教程目录页的文字检查一遍有没有 Γ。

## 7. 测试

改这几个文件以适应新的结构：`math_workspace_tropical_test.js`、`_tropical_ui_test.js`、`_assets_test.js`、`_creation_test.js`、`_topology_test.js`、`_topology_ui_test.js`、`_tutorial_input_test.js`、`_tutorial_tropical_jacobian_ui_test.js`。
要覆盖：旧的 Graph（没有新字段）打开后 `dual` 为 true；Mosaic 生成的为 false；改 board 后边数变少时长度和点被截掉而 `metric/dual/base` 保留；`detach` 和改名保留点；含 `tropical-curve` / `divisor` 的旧工作区能打开；force 布局的结果没有 NaN、在画布内、两个顶点三条平行边时不共线；边长 2 的边比边长 1 的画得长；拖点不重置布局、不重建 J。

node 命令：
```
node js/build_math_workspace_native_editors.mjs
node js/build_math_workspace_native_editors.mjs --check
node js/build_math_workspace_topology_presets.mjs --check
node js/math_workspace_tropical_test.js
node js/math_workspace_topology_test.js
node js/math_workspace_assets_test.js
node js/math_workspace_creation_test.js
node js/math_workspace_slicing_test.js
node js/math_workspace_mosaic_test.js
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_meromorphic_test.js
```
浏览器测试由主会话跑（沙箱里开不了 Edge），请先把它们改好。

缓存号：改过的脚本换成 `?v=20261228-graph-metric-1`。

## 报告

最后的回复就是报告：改了哪些文件、增删行数（不算生成文件和测试）、跳过了什么、测试结果、不确定的地方。

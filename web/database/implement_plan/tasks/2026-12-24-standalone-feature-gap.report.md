# 1. 摘要

- **按用户实际能完成的操作统计，共确认 40 组功能缺失或功能缩水，其中高维切片计算器占 12 组。** 同一组里的多个按钮合并计数，两个 Sheaf 页面共有的缺失只计算一次。
- 另外有不少功能还在，但入口很深。最典型的是切片对象的颜色、透明度、点大小、线宽、逐对象显示开关，以及任意方向的平移和旋转。
- 高维切片原来的 **16 种对象来源，工作区都有对应的数学对象**。损失主要发生在对象的创建方式、交互方式和文件交换上。
- 最重要的实际损失是切片画布与参数输入之间的拾取联动、指定方向的触屏操作、Sheaf 的逐步公式与组合构造，以及多个计算器的专用导入导出。
- Dynkin、Strands、Matrix、Young 和 Double Young 的主要数学计算大多保留了。
- 有些变化是明确的设计决定，例如取消 Double Young 专用视图、将对象样式归属于各自的视图、取消自动随机生成 quiver 方向。
- 本报告依据源代码、实际菜单筛选规则、界面适配器和已有测试代码判断。没有运行浏览器。尚不能确认的行为列在第 5 节，不计入上述 40 组。
- 全程只读，没有修改文件或提交 Git，没有访问禁止读取的目录和生成文件，也没有检查或评价另一个会话的未提交改动。

# 2. 各计算器逐项对照

## 先说明工作区的几个入口

这是理解整个对照结果的关键。工作区把原来同一页面上的功能分到了不同地方。

| 想做的事 | 工作区中的实际入口 |
|---|---|
| 新建数学对象 | `New object`，或在 `Assets` 空白处右键 → `New…` |
| 打开图形或表格 | 在 `Assets` 中双击对象，或右键 → `Open` |
| 修改对象的数学定义 | 对象右键 → `Modify` |
| 查看数学性质、进行计算 | 对象右键 → `Properties`，或选中对象 → `Add panel` → `Properties` |
| 进行涉及多个对象的计算 | 多选对象 → `Add panel`，必要时展开 `Individual properties` 或 `More inputs needed` |
| 修改当前图形的常用显示设置 | 图形上的 `Display options` |
| 修改某个视图的详细显示设置 | 先打开相应视图，再用 `Add panel` → `View settings` |
| 找到自动创建但平时隐藏的对象 | 在 `Assets` 空白处右键 → `Show default assets` |
| 导入、导出 | `Add panel` → `Workspace` → `Import / Export` |

证据见 `math_workspace.js:471,506–513,537–638,2636–2689,3199–3219`，`math_workspace_panel_catalog.js:29–42,75–108`，`math_workspace_panel_registry.js:44–53`，`math_workspace_objects.js:1815–1825`。

有三个特别容易引起误会的地方。

1. **`Add panel` 并不列出全部功能。** 它根据当前选中的对象、已经打开的视图以及所需的其他数学对象筛选菜单。
2. **右键的 `Properties` 不包括 `View settings`。** 因此在对象右键菜单里找不到颜色设置，并不能说明颜色功能已经删除。
3. **原计算器的卡片即使还存在，也可能完全不可见。** 工作区先隐藏原卡片，再由适配器选择性地取出画布、工具栏和输入区域。

项目设计文档 `implement_plan/math_workspace_object_panels.md:443–444` 明确写道：

> Input definitions and instances are excluded from Add panel. Open them from Assets or the main-area menu.

也就是说，输入面板不出现在 `Add panel` 是有意安排的。

### 证据缩写

为避免表格被重复的长文件名占满，以下使用这些缩写。所有行号均指本次读取的源码。

| 缩写 | 文件 |
|---|---|
| H | 当前小节标题中的独立 HTML 页面 |
| J | 当前独立页面对应的 `js/` 下同名 JS 文件。高维切片除外，使用 X |
| M | `js/math_workspace.js` |
| O | `js/math_workspace_objects.js` |
| W | `js/math_workspace_slicing.js` |
| K | `js/math_workspace_panel_catalog.js` |
| C | `js/math_workspace_creation.js` |
| I | `js/math_workspace_io.js` |
| X | `js/higher_dimensional_slice_explorer.js` |
| S | `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js` |
| A | `js/math_workspace/build/editors/slicing_panels.mjs` |
| R | `js/math_workspace/build/editors/root_system_panels.mjs` |
| L | `js/math_workspace/build/editors/linear_category_panels.mjs` |
| Y | `js/math_workspace/build/editors/object_panels.mjs` |
| P | `implement_plan/math_workspace_object_panels.md` |
| D | `js/math_workspace/DIVERGENCE.md` |

其他以 `.mjs` 结尾的适配器文件均位于 `js/math_workspace/build/editors/`。

表中 **没有（01）至没有（40）** 对应摘要的统计。计数包括原有操作方式确实消失、仍有其他办法完成部分目的的情况，并不表示失去了 40 种数学算法。

---

## 2.1 `higher_dimensional_slice_calculator.html`

### 最值得先知道的两条操作路径

**修改单个对象的显示效果**

`Assets` → 打开几何对象 → `Projection / 2D Slice` → `Add panel` → `View settings` → `Slice Viewport / Layers` → 选择对应的 View → 选择对象。

**移动和旋转切片**

`Assets` → 找到相应的 `Frame` → 右键 → `Modify` → `move`。

如果找不到 Frame，先在 `Assets` 空白处右键，开启 `Show default assets`。

这两条路径可以找回相当大一部分看似已经消失的功能。它们没有集中在切片画布旁边，确实很难凭直觉发现。

设计文档对此有明确说明。`P:5–11` 写道：

> Geometric Modify panels hide the old source-management, style, visibility and projection-status rows  
> …  
> Slice Viewport / Layers edits the selected actual display

`P:564–567` 又明确将视口、对象可见性、标签、颜色和枚举范围归属于各自的视图。

### 逐项对照

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| **画布与对象管理** | | | |
| 同时观察多个对象的投影和二维切片 | 换了位置。打开几何对象，或选中 Frame 和多个对象 → `Add panel` → `Open / display` → `Projection / 2D Slice` | 确定 | H:1058–1076，W:557，O:244，K:25 |
| `Source Data` 中选择对象类型、变体，添加前先看预览 | **没有（01）**。新建对象改为 `New object`，原来的画布内添加预览和直接添加流程没有保留 | 确定 | H:1083–1100，X:3883–3914，A:489–503，C:4–9 |
| 在画布上直接修改整个实验的维度 n | **没有（02）**。现在逐对象修改 `Dimension`，有些对象的维度由所引用的对象决定。不能一次调整整个实验 | 确定 | H:1061，X:7611–7629，A:490，O:1000–1017，W:401–416 |
| 支持维度 2 至 8 | 有。切片绘图仍支持这个范围 | 确定 | H:1061，W:405，P:569–570 |
| 将已有对象加入当前图形 | 换了位置。`Display options` → `Objects`、`Other frames`，或 `Collect` 收集符合维度的对象 | 确定 | O:1191–1228,1845–1853，A:539–550 |
| 改名、删除单个对象 | 换了位置。`Assets` 中右键 → `Rename`、`Delete`。原来的 `del` 按钮被隐藏 | 确定 | H:1104–1117，A:509，M:3199–3206 |
| `clear` 清空图形 | 换了位置。`Display options` → `Clear`。现在只从此视图移除对象，仍保留 Assets 中的数据 | 确定 | X:8669–8683，A:550,579，O:1845–1853 |
| **颜色、线型与可见性** | | | |
| 单个对象的颜色 | 找不到或很难找。进入 `Slice Viewport / Layers`，选择对象后在 `style` 中修改 | 确定 | H:1125–1132，A:500–509，S:4377–4393 |
| 单个对象的透明度，原范围 0.1–1 | 找不到或很难找。同上，保留 `Object opacity` | 确定 | H:1129，A:287–293,507–509，S:4385–4388 |
| 单个对象的点大小，原范围 1–12 | 找不到或很难找。同上，保留 `Point size` | 确定 | H:1130，S:4385–4388，A:440–459 |
| 单个对象的线宽，原范围 1–8 | 找不到或很难找。同上，保留 `Line width` | 确定 | H:1131，S:4385–4388，A:440–459 |
| 单个对象的 `proj`、`slice` 开关 | 找不到或很难找。详细面板中仍有逐对象开关。画布上方的 `Projection`、`2D slice` 是批量开关 | 确定 | H:1135–1143，S:4421–4437，A:507–509,545–546 |
| 单个对象的 `labels` | 找不到或很难找。同一详细面板中。画布的 `Object labels` 和视口的全局 `labels` 也会影响结果 | 确定 | X:4368–4374，S:4380–4393，A:546 |
| 哪些对象允许二维切片 | 有。正多胞体、单纯形、球、公式集合、热带多项式、Weyl chambers、Voronoi cell、rational cone 原本就支持。普通点、向量、矩阵、格等并没有统一的二维切片开关 | 确定 | X:76,4376–4391，S:76,4401–4402 |
| 格点的普通名称标签 | 有原来的限制。独立页面也专门禁止给每个 lattice point 打普通对象标签 | 确定 | X:4368–4374，S:4413–4419 |
| 当前切片 Frame 的颜色、线宽、独立显示长度 | **没有（03）**。当前 Frame 被排除在逐对象样式选择器之外，只另外提供 `Basis vectors` 和 `Frame labels`。显示长度取自实际基向量 | 确定 | X:6044–6075，A:244–245,374–379,541–544 |
| 不同视图分别设置同一对象的样式 | 有。每个视图保存自己的设置 | 确定 | A:287–293,440–459，O:564–568，P:5–11 |
| **添加对象的全部 16 种来源及主要变体** | | | |
| 1. `regular polytope` | 换了位置。`New object` → `Polytope` → `Regular polytope`。regular simplex、hypercube、cross-polytope、三维十二面体和二十面体、四维 24-cell、120-cell、600-cell 均保留 | 确定 | X:114–123,4404–4410，W:8–11,72–77，O:1019–1022 |
| 2. `simplex` | 换了位置。`Polytope` → `Simplex`，可以修改尺度 | 确定 | X:34，W:8,72–77 |
| 3. `sphere S^{n-1}` | 换了位置。`Sphere` → `Modify`，保留球心和半径 | 确定 | X:35,6116–6147，W:79，A:497–503 |
| 4. `Cartesian frame` 的 `ambient e_i`、`moving v_i` | 换了位置。标准基可用单位基底的 Frame 表示。运动基使用当前 Frame，其他基底可加入 `Other frames`。原收放长度的能力见第 03 项 | 确定 | X:6044–6075，W:528，A:244–245,539–544，O:1201 |
| 5. `point` | 换了位置。`New object` → `Point` → `Modify`，保留坐标手填、文本导入 | 确定 | X:37,5652–5735，C:37，W:80 |
| 6. `vector` | 换了位置。`Vector` → `Modify`，保留坐标、向量标签、文本导入和现有向量填入 | 确定 | X:38,5556–5585,6149–6183，W:81，A:406,497 |
| 7. `matrix` 的手工矩阵、simple roots、fundamental weights | 换了位置。创建 `Matrix` → `Modify` → `Construction`，选择 `Manual matrix`、`Simple roots from Lie type`、`Fundamental weights from Lie type` | 确定 | X:3172–3180，O:866–888，A:250–252 |
| 把 Matrix 放入切片图，而非只打开矩阵表格 | 找不到或很难找。选中 Matrix 与相应 Frame → `Add panel` → `Open / display` → `Projection / 2D Slice`。要求可用的实数坐标方阵 | 确定 | O:289，K:25，W:406–410,557 |
| 用 `targets` 逐列填入矩阵或格基，包括已有向量和 `apply targets` | **没有（04）**。工作区矩阵改用了通用矩阵编辑器，原切片矩阵的逐列目标编辑器没有挂载 | 确定 | X:5944–6012,6362–6373，L:60–71，O:455–471 |
| 8. `Dynkin type` | 换了位置。创建 `Lie type`，选择 A、B、C、D 及符合秩要求的 G₂、F₄、E₆、E₇、E₈ | 确定 | X:3131–3141，O:905–910，W:413–415 |
| 9. `roots`，全部根或正根 | 换了位置。`Roots` → `Modify` → 选择 Lie type，保留 `all`、`positive` | 确定 | X:6269–6310，W:82，O:1027 |
| 10. `lattice` 的手工矩阵和已有矩阵 | 换了位置。`Lattice` → `Modify` → `Stored basis` 或 `Matrix asset`。编辑 `Basis matrix` 时可以转成独立 Matrix | 确定 | X:3183–3192,6848–7004，O:461–471,1023–1031,1156–1161 |
| `root lattice` 与 `weight lattice` 的直接选择 | **没有（05）**。菜单虽然叫 `Lie root / weight lattice`，但没有找到选择 root 或 weight 的控件，默认是 root。可绕行创建 fundamental weights 矩阵，再用它生成格 | 确定 | X:3189–3190,6713–6735，W:87，O:1023–1027，A:209–213 |
| 在 lattice 里直接输入 LMFDB 编号、`Qi`、`Qsqrt5` 等搜索数域 | **没有（06）**。工作区改用 `Number field` 引用。仍可根据 Ring 中的定义多项式查询，但原直接搜索栏消失 | 确定 | X:6593–6619，O:1032–1053,1913–1931，A:209–212，D:197–202 |
| 数域格的两种坐标嵌入方式 | 换了位置。`Lattice` → `Modify` → `Embedding` → `raw Re/Im` 或 `sqrt(2) scaled` | 确定 | O:1049–1054，W:93，A:263–267 |
| 11. `Voronoi diagram`，指定格和中心 | 换了位置。创建 `Voronoi cell`，引用 `Lattice` 和 `Cell center` 对应的 Point | 确定 | X:3208–3215,3729–3738，O:1027，W:95，A:274 |
| 12. `formula set`，方程和不等式 | 换了位置。`New object` → `Equations` → `Modify`。保留公式输入和 Q 矩阵输入界面，包括等号、不等号和右端值 | 确定 | X:7098–7224，W:96，A:257,293，P:209–210 |
| 13. `tropical polynomial` | 换了位置。`Tropical polynomial` → `Modify`，仍有表达式、`max` / `min` 以及记号选择 | 确定 | X:7291–7357，W:97–104，A:258 |
| 14. `Weyl chambers` | 换了位置。创建 `Weyl chambers`，引用相应 `Lie type` | 确定 | X:7410–7422，W:82，O:1027 |
| 15. `rational cone` 的 presets | 换了位置。`Rational cone` → `Modify`，保留 `zero cone`、`positive orthant`、`singular simplicial`、`square cone`，仍受维度限制 | 确定 | H:1175–1183，X:4246–4262，A:494–496 |
| rational cone 手填射线、增加射线、按行或按列导入、用已有向量填入 | 换了位置。仍在 `Rational cone` → `Modify` 的构造区域 | 确定 | H:1201–1229，A:494–496,504 |
| 16. `toric variety (fan)` 的 presets | 换了位置。`Fan` → `Modify` → `Preset`，保留 projective space、affine space、weighted P(1,…,1,2) | 确定 | H:1275–1280，W:12，O:1064–1068，A:275–278 |
| 用已有 cones 构造 Fan，指定 character lattice | 换了位置。`Fan` → `Modify` → `Cone assets`，选择已有 Rational cone 及 character lattice | 确定 | H:1289–1296，O:1027,1064–1068,1163–1165，A:275–278 |
| **移动、旋转与直接输入** | | | |
| 选择沿固定坐标方向 e₁,…,eₙ 或运动基方向 v₁,…,vₙ 平移 | 找不到或很难找。打开对应 `Frame` → `Modify` → `move`，保留方向按钮及 `-`、`+` | 确定 | H:1317–1350，X:7575–7594，A:494,517–522，S:2958–2963 |
| `continuous` 连续移动 | 换了位置。Frame 的 `move` 中仍有连续模式，平移速度范围 0.05–4，旋转速度范围 1–180 | 确定 | H:1357–1371，X:9187–9197，S:2999–3072 |
| `discrete` 离散移动 | 换了位置。同一面板，平移步长 0.01–2，旋转角度 0.5–45 度 | 确定 | H:1358–1385，X:9192–9197，S:2985–2992 |
| 在指定平面 (i,j) 内旋转 | 找不到或很难找。Frame → `Modify` → `move` → `rot pair`，选择两个 vᵢ、vⱼ。旋转操作使用 A/D 或左右方向键 | 确定 | H:1391–1397，X:7596–7608,9417–9421，S:2965–2983 |
| 四维及以上沿第四、第五等方向移出当前切片 | 找不到或很难找。Frame → `Modify` 仍能选 e₄、v₄ 等方向。画布下方的滑块不能替代这些方向 | 确定 | X:7592–7593，A:517–520，S:2958–2963 |
| `Move slice` 滑块 | 有。它沿正交化后的第三个基向量移动，维度至少为 3 且有可见切片时可用 | 确定 | A:128–153,559–563 |
| 直接输入 p 和全部基向量 | 换了位置。Frame → `Modify` → `direct input` → `manual input`，矩阵的列表示各基向量 | 确定 | H:1398–1417，X:7787–7795，A:234–238,517–522 |
| 粘贴基底矩阵 | 换了位置。Frame → `Modify` → `direct input` → `import`，只改变基底，保留 p | 确定 | H:1424，X:7798–7805，A:234–238 |
| `Schmidt` 与 `auto-Schmidt` | 有，但默认行为变了。工作区初始关闭自动正交化，允许保存非正交基；绘图时临时正交化。显式 `Schmidt` 仍会修改 Frame | 确定 | H:1433–1434，X:7777–7784,9211–9219，A:200–206,234–238,488，P:549–555 |
| 查看 p、完整基底、当前二维基、Gram matrix、仿射公式 | 换了位置。Frame → `Properties` → `Frame / Slice Details` | 确定 | H:1559–1582，W:558，A:229–233 |
| **Reset 到底重置什么** | | | |
| `reset p` | 换了位置。Frame → `Modify`，把位置向量变为零，不改变方向 | 确定 | X:9198–9201，A:494 |
| `reset frame` 中独立选择 `position`、`direction` | 换了位置。Frame → `Modify`。前者归零，后者将基底改成单位矩阵，可以分别使用 | 确定 | H:1439–1443，X:9220–9235 |
| `reset screen` | 换了位置。详细的 `Slice Viewport / Layers` 中仍有原来的缩放重置，只恢复 zoom = 1 | 确定 | H:1459–1460，X:9249–9253，A:506–513 |
| 画布上现在的 `Reset view` | 有，但作用明显不同。恢复缩放，并恢复 Frame。默认 Frame 回到零位置和单位基，普通 Frame 回到这轮画布操作之前的基准状态。通过 `Modify` 编辑会建立新基准 | 确定 | A:564–573，M:2810–2815，O:580–583 |
| `reset orbit` | 换了位置。在详细视口设置中。独立页面原本也只把 camera distance 设回 3，并没有完整的三维轨道重置 | 确定 | H:1493–1494，X:9254–9259，A:506–513 |
| **视口、格点和诊断** | | | |
| 缩放、坐标轴 | 换了位置。画布 → `Display options` → `Zoom`、`axes` | 确定 | H:1459–1467，A:527–538 |
| `grid`、`bound`、全局 `labels` | 找不到或很难找。进入 `Slice Viewport / Layers`，原来的视口卡片仍在 | 确定 | H:1467–1470，X:9271–9278，A:506–513 |
| 边界形状 `box`、`D^2`，边界半径 | 找不到或很难找。同一详细视口面板，保留半径输入框和滑块 | 确定 | H:1475–1502，X:9264–9270，W:564 |
| 标签大小、camera distance | 找不到或很难找。同一详细视口面板 | 确定 | H:1485–1494，A:506–513 |
| 格点显示范围和数量控制 | 找不到或很难找。`Slice Viewport / Layers` → 选中 Lattice → `Lattice points`、`point bound` → `D^n` 或 `box` 及半径。与二维画布的 `D^2` 是不同设置 | 确定 | X:6750–6818，A:225 |
| 统计、警告、容差、`exact S^n guide` | 找不到或很难找。打开切片图后，`Add panel` → `View settings` → `Slice Diagnostics` | 确定 | H:1515–1534，W:565，A:444–447,506 |
| **拾取与信息卡片** | | | |
| 点选顶点，获得选中点的反馈 | 有。画布仍然将点击交给原来的顶点拾取程序，并保留选中点提示 | 确定 | H:1067–1075，A:95–104，S:10724–10743,15215–15263 |
| 点选重叠的 toric cones，在候选项中选择 | 有。画布保留重叠选择菜单和候选处理 | 确定 | H:1070，S:15229–15232,15265–15274，A:576 |
| 在参数编辑器中指定目标，再点击画布顶点填入坐标 | **没有（07）**。点、向量、球心、射线等的输入和主画布分别运行，未发现把此次拾取传送给另一个输入面板的通路。已有向量填入仍是另一种可用办法 | 确定 | X:5556–5643，S:15215–15225，O:473–480,612–618，A:297–311,432–459 |
| 点选格点、根或权，自动打开具体的权、character、principal divisor 信息卡片 | **没有（08）**。主画布内部仍会处理选中点，但没有把该点自动交给工作区的信息面板。必须另外建立输入引用 | 确定 | X:10484–10498,14862–14879，S:15253–15261，A:353–373,432–438，W:563 |
| 手工查询格点、权和等变线丛的信息 | 找不到或很难找。默认先选 `Toric variety` → `Properties` → `Lattice / Equivariant Bundles`，再指定 `Lattice` 和 `Point / weight`。面板允许没有环面簇，但菜单默认把它当主要对象 | 确定 | W:563，K:7,54–60,86–90，A:353–373 |
| **Tropical 与 Weyl 的专用功能** | | | |
| Tropical 显示或隐藏区域 | 找不到或很难找。`Slice Viewport / Layers` → 选择 Tropical polynomial → `Tropical districts` | 确定 | X:7357–7374，A:226 |
| Tropical 标签密度 | 找不到或很难找。同处 `District label density` → `all` 或 `active` | 确定 | X:7375–7396，A:226 |
| Tropical 点选区域 | 有。保留选择区域及其坐标的处理 | 确定 | S:15275–15290，A:103 |
| Weyl chambers 填色和显隐 | 找不到或很难找。`Slice Viewport / Layers` → 选中 Weyl chambers → `Weyl chambers` | 确定 | X:7422–7438，A:227,501–503 |
| Weyl 标签的 permutation、word、length、KL、KL(v=1) | 找不到或很难找。同处 `Weyl labels`，下拉选项为 `permutation`、`word`、`length`、`kl`、`kl-v1` | 确定 | X:7442–7466，A:227 |
| Weyl 标签密度与 Kazhdan–Lusztig 目标室 | 换了位置。密度在 `Weyl label density`，点选 chamber 仍会设定 KL target | 确定 | X:7475–7480，S:15292–15319，A:227 |
| **锥、扇和环面簇** | | | |
| Cone faces、face poset、orbit | 换了位置。Rational cone → `Properties` → `Cone Faces / Orbits` | 确定 | X:4882–4913，W:559，A:318–322 |
| Affine variety | 换了位置。Rational cone → `Properties` → `Affine Toric Variety` | 确定 | X:4925–4932，W:560，A:322 |
| Fan 的锥、轨道及整体分析 | 换了位置。Fan → `Properties` → `Fan / Orbits` | 确定 | X:5108–5133，W:561，A:324 |
| Divisors、bundles、character lattice | 找不到或很难找。先在 Cone 或 Fan 的 `Modify` 中点 `Create toric variety`，再选新生成的 Toric variety → `Properties` → `Toric Divisors / Bundles` | 确定 | X:5148–5170，O:1068，W:562，A:246–249,325 |
| **触屏、快捷键和状态信息** | | | |
| `Touch drag` → `Move slice` 或 `Rotate slice`，按所选方向、所选平面拖动 | **没有（09）**。工作区明确隐藏了模式选择。单指拖动采用新的前三个正交方向的旋转规则，不能指定任意 (i,j) 平面 | 确定 | H:1330–1336，X:9305–9329，A:12–38,56–94,500–503，D:216–224 |
| 双指缩放、单击选择 | 有。双指缩放保留，点击与拖动分开识别 | 确定 | A:56–104 |
| W/S、上下方向键、加减号平移，A/D、左右方向键旋转，数字键选旋转轴，Ctrl/Cmd+Enter 应用 | 换了位置。快捷键的定义保留。工作区统一在 `Settings` 中管理当前可见的编辑器。实际焦点问题见第 5 节 | 需在浏览器里确认 | X:9362–9428，S:9429–9495，`runtime.mjs:147–162`，`math_workspace_settings.js:34–50` |
| 画布常驻显示 n、k、当前方向、模式，以及底部的位置、对象数、缩放等摘要 | **没有（10）**。原来的四个常驻提示明确被省略，底部状态栏也没有随画布一起移入。拾取提示仍保留 | 确定 | H:1074–1076，S:10724–10743，A:576，D:226–230 |
| **Presets 和导入导出** | | | |
| 正多胞体、Lie 类型、根系、锥、扇等数学预设 | 换了位置。分散到各对象的 `Modify` 和 `Construction` 里，具体选项见前面 16 种来源 | 确定 | X:3883–3894，W:8–12，O:866–888,1019–1068 |
| 导入独立页面的完整实验 JSON | 换了位置。`Import / Export` → `Import` → `Slicing experiment (new assets)`。将旧对象、完整基底、相互引用、原视图样式转入工作区 | 确定 | X:15131–15155，W:484–551，O:1188,1302–1305，M:2914–2917 |
| 将旧独立页面的单对象 JSON 作为新对象导入，或替换当前对象 | **没有（11）**。旧格式为 `slice-explorer-object`，工作区接受的是完整实验或工作区对象格式。这两者格式不同 | 确定 | X:15199–15204,15445–15449，W:484–503，O:1317 |
| 导出单个对象 | 换了位置。`Import / Export` → `Export content` → 对象名称，使用工作区 JSON 或可用文本格式。JSON 可包含所依赖的对象 | 确定 | O:1177–1188,1251–1277,1287–1297，A:597–600 |
| 原格式的完整实验导出、單独导出 p、纯矩阵文本、二维 `activeFrame` JSON，以及原运动设置的完整往返 | **没有（12）**。工作区提供自身备份和 Frame 的 JSON、LaTeX、文本输出，无法原样恢复上述独立页面交换流程。由旧实验导入时也没有恢复原速度、步长、rot pair 等操作设置 | 确定 | X:15121–15150,15451–15472，W:501–551，O:1251–1256，A:597–600，P:572–578 |

### 切片部分的判断

业主对这个计算器的感觉有充分理由。尤其是下面三个情形。

**第一，常用功能需要找另一个对象。** 用户看着切片画布，想沿第四个方向移动，却必须先知道工作区有一个叫 Frame 的对象，还可能需要开启 `Show default assets`。

**第二，同一类设置有三个入口。** 全部对象的显示开关在画布上，常用设置在 `Display options`，单个对象的详细设置又在 `Slice Viewport / Layers`。这个分布很容易让人以为逐对象设置已经取消。

**第三，有些原来的操作确实无法重复。** 例如在编辑球心时点击另一个多胞体的顶点、直接创建指定类型的 weight lattice、用触屏沿第四方向连续拖动、交换旧单对象文件。

此外，有两处数学语义上的变化尤其重要。

- **非正交基底。** 工作区别开保存的基底和实际绘图使用的正交基底。`P:549–555` 明确规定了这一点。用户输入的非正交基底可以被保留。
- **共享 Frame。** `Reset view` 会改变被其他图形引用的 Frame。若多个图形正在共用它，重置一个图形可能也会改变其他图形的切片。

---

## 2.2 `dynkin_diagram_calculator.html`

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 选择 A、B、C、D、E₆、E₇、E₈、F₄、G₂ 及秩 | 换了位置。`Lie type` → `Modify` | 确定 | H:658–674，O:905–910 |
| 绘制普通 Dynkin diagram | 换了位置。打开 Lie type | 确定 | O:241,289，R:82–92 |
| 单选、多选标记顶点 | 找不到或很难找。必须创建并打开 `Dynkin` 对象，即 `Marked Dynkin diagram`。只打开 Lie type 时这两个编辑功能会隐藏 | 确定 | H:678–683，O:240–241，R:23–28,82–92 |
| Quiver arrows、点击边反转方向 | 换了位置。打开 Marked Dynkin diagram，在支持的类型上使用 `quiver arrows` | 确定 | H:682–689，R:31–49,78–92 |
| Basic Invariants、Cartan Matrix | 换了位置。Lie type → `Properties` → `Dynkin Basic Invariants`、`Cartan Matrix` | 确定 | H:700,736，O:259–260，K:8 |
| Vertex Data | 换了位置。Dynkin → `Properties` → `Vertex Data`。简单根、长度、最高根、基本权等保留 | 确定 | J:578–603，O:261，R:18–19 |
| Vertex Data 中直接列出 crossed nodes、neighbors、Cartan row、Cartan column | **没有（13）**。工作区强制使用精简版。完整 Cartan matrix 可以另开，但当前顶点的这些信息不再集中显示 | 确定 | J:593–599，R:18–19 |
| Parabolic Subalgebra | 换了位置。Dynkin → `Properties` → `Parabolic Subalgebra` | 确定 | H:710，O:262 |
| Starting Function、AR Quiver、隐藏列头、转置、隐藏未选顶点 | 换了位置。Dynkin → `Properties` → `Starting Function / AR Quiver`。原 `wide` 可通过 `Move to main area` 代替 | 确定 | H:715–729，O:263,540–555，R:84–88，M:3031–3038 |
| 开启 AR 时自动随机生成箭头方向 | **没有（14）**。这是有意取消的行为。工作区允许建立方向并手动反转 | 确定 | J:1652–1660，R:31–36,50–58，P:474–478 |
| 导入旧 Dynkin JSON、导出数据 | 换了位置。统一的 `Import / Export` 接受旧版数学数据，可导出对象 JSON、LaTeX、文本 | 确定 | O:181–185,1255,1319，R:142–144，P:495–501 |

设计文档 `P:474–476` 明确说明，AR 模式不再随机产生数学数据。这个决定本身合理，建议保留。若有教学需要，可以另外提供用户主动选择的随机方向功能。

---

## 2.3 `strand_diagram_calculator.html`

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 选择 Sₙ、Bₙ、Cₙ、Dₙ 和股数 | 换了位置。`Strands` → `Modify` → 引用 Lie type。Aᵣ 对应 Sᵣ₊₁，其他三类由秩确定股数 | 确定 | H:1163–1173，O:911–914，P:480–484 |
| Coxeter / Weyl、Braid、KL、Temperley-Lieb 四类生成元 | 换了位置。Strands → `Modify`，点击生成元添加 | 确定 | J:68–73,335–343，R:166–170 |
| 拖动已有生成元改变顺序、拖到画布外删除 | 有。画布和原拖动处理仍保留 | 需在浏览器里确认 | J:367–391,527–552，R:172 |
| 从生成元面板拖到画布中间指定位置插入 | **没有（15）**。生成元面板和显示画布分别属于 Modify 和 Open，原本依赖同一画布的拖放流程没有连接起来 | 确定 | J:345–364，R:168–172，O:606–618 |
| 普通情况下的一键 `clear` | **没有（16）**。原按钮位于未移入工作区的区域。`Clear generator word` 只在数据需要修复时出现 | 确定 | H:1177–1188，R:172，O:916,1593 |
| 四种方向，Straight / Soft，间距，Fit canvas、Fixed generator size | 换了位置。打开 Strands 后 → `Add panel` → `View settings` → `Strands Display`，部分设置也在画布工具栏 | 确定 | H:1203–1245，R:154–172，O:268 |
| Basic Info | 换了位置。Strands → `Properties` → `Strands Basic Info` | 确定 | H:1254，O:264 |
| Current strand 的各类计算 | 换了位置。`Strands Calculation`，保留 Symmetric group、Braid group、Hecke algebra、Temperley-Lieb algebra 和 Burau representation | 确定 | H:1268–1290，O:265，R:173–178 |
| Relations 和 Check basis | 找不到或很难找。`Strands Relations` 从 Strands 找，`Strands Basis` 从对应的 Lie type 找 | 确定 | H:1268–1270，K:9,22，O:266–267，P:483–485 |
| Symbolic、Diagrammatic、计算范围、分页、copy LaTeX、copy result | 有。保留在相应计算卡片中 | 确定 | H:1295–1322，R:173–178 |
| 将原文件中的生成元、显示方向、间距、计算选项一起恢复 | **没有（17）**。可以导入旧版 1–4 的生成元和群类型，但原文件的显示及计算设置没有一并转入 | 确定 | J:3024–3048，O:172–180，R:154–160 |

这里最容易误判的是 `Check basis`。它依赖 Lie type，因此在 Strands 对象下面找可能找不到。

---

## 2.4 `matrix_calculator.html`

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 矩阵格子输入，最大 8×8 | 换了位置。Matrix → `Open`，在格子中直接编辑 | 确定 | J:4，L:67–72,84–100,145–147 |
| 行列数、清空 | 换了位置。Matrix → `Modify` | 确定 | H:464–465，L:61–65 |
| Complex、Real、Rational、Integer、Finite field、Rational function、Number field | 换了位置。使用 `Coefficient ring` 选择或创建 Ring，具体参数由 Ring 保存 | 确定 | H:417–424，O:16,41–91,883–888 |
| 0、Id、Diag、随机、Cyc、Up、Sym、Asym | 换了位置。Matrix → `Modify` → `Preset` | 确定 | H:473–488，L:61–65，P:448–450 |
| 批量粘贴矩阵 | 换了位置。统一的 `Import / Export` → 选择目标 Matrix，粘贴矩阵文本 | 确定 | L:60,144–148，O:1309–1312 |
| Size、Rank、Trace、Determinant、特征多项式和因式分解 | 换了位置。Matrix → `Properties` → `Matrix Basic Invariants` | 确定 | H:497–505，O:269，L:73–77 |
| 转置、逆、乘方、矩阵指数、Rational canonical form、Jordan、Bruhat、QR、SVD、Polar | 换了位置。`Matrix Computation`，十项计算以及数值、符号选择仍在 | 确定 | H:508–530，O:270，L:73–77 |
| 直接点击计算结果中的矩阵名称，将结果放回编辑画布继续计算 | **没有（18）**。原操作只改变计算卡片内部的矩阵。工作区没有把它送到正在编辑的 Matrix，也没有自动生成新的 Matrix 对象 | 确定 | J:5761–5791，O:570–602，P:448–452 |
| 多项式作用 f(Ax)、f(A⁻¹x) | 换了位置。Matrix → `Properties` → `Action on Polynomial` | 确定 | H:550–566，O:271 |
| LaTeX、Python、SageMath、Macaulay2、Mathematica、MATLAB、Rows | 换了位置。统一导出面板，选择 Matrix 或对应计算结果。可用格式随所选内容变化 | 确定 | H:578–585，O:1251–1256,1278–1285，L:149–153 |

矩阵计算器的数学功能保留得相当完整。最值得恢复的是将计算结果作为新矩阵继续计算的能力，尤其是分解得到多个矩阵的时候。

---

## 2.5 `young_diagrams.html`

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 点击格子绘制普通 Young diagram | 有。打开 Young 对象即可直接编辑 | 确定 | H:27–47，O:239,291，Y:282–307 |
| 广义行、paper、shifted、边界编辑 | 换了位置。`Modify` → `Type` → `Generalized rows`，再打开图形。原先自动识别广义行的步骤现在需要主动选择 | 确定 | H:27–29,300–305，J:989–1004，O:890–898 |
| 自定义网格大小 | 有。新图形从 5×5 开始，较大对象自动展开 | 确定 | Y:282–285，P:400–405 |
| Hook lengths、hook 着色、坐标 | 换了位置。画布 → `Display options` | 确定 | H:274–278，Y:304–307 |
| Partition rows 输入 | 换了位置。Young → `Modify` → `Rows` | 确定 | H:300–305，O:890–898 |
| `Dynkin labels` 输入后直接 `Draw` | **没有（19）**。工作区的 Young 输入表单只有行长和类型，没有相应的 Dynkin labels 转换入口 | 确定 | H:308–313，J:1007–1035，O:890–904 |
| Conjugate λ′、Clear | 换了位置。`Modify` → `transpose`、`clear` | 确定 | H:287–289，O:899–904 |
| `Complement (in box)` | **没有（20）**。修改面板只保留转置和清空 | 确定 | H:288，J:1065，O:899–904 |
| Statistics | 换了位置。Young → `Properties` → `Statistics` | 确定 | H:56–90，O:273 |
| Lie Algebra Weight、dominant representative、Weyl orbit、dot action、weight spaces、Borel–Weil–Bott | 换了位置。`Lie Algebra Weight`，选择对应 Lie type。原计算区域仍保留 | 确定 | H:91–172，O:274，Y:257–264 |
| dominant representative 的 `Show on canvas` | **没有（21）**。适配器明确隐藏该按钮，无法一键将计算出的 dominant representative 放回画布 | 确定 | H:136，J:5437–5457，Y:175 |
| Branching Rules | 换了位置。选中合适的 Young 对象 → `Add panel` → `Branching Rules`。12 条分支规则仍有定义和选择入口 | 确定 | H:179–230，O:28–34,275,1800–1806，Y:263–268 |
| Symmetric Functions | 换了位置。Young → `Properties` → `Symmetric Functions` | 确定 | H:232–265，O:276 |
| ytableau 导入，Young 图直接导出 LaTeX、SVG、Copy shape，以及 Weyl orbit、weight spaces 等专用导出 | **没有（22）**。工作区保留对象 JSON、普通行长输入和部分 SageMath 输出。原专用导出按钮被隐藏 | 确定 | H:149,157,168,230,265,324–326，J:1099–1134,6940–6953，Y:175，O:1255,1313，I:168 |

单 Young 页面有三个很具体、恢复规模也比较小的操作缺口，即 `Dynkin labels`、`Complement (in box)` 和 `Show on canvas`。

---

## 2.6 `double_young_diagram.html`

这是最典型的“原页面不见了，但计算还在”的例子。

`P:403–405` 明确写道：

> There is no Double Young workspace view.

工作区需要先创建两个 Young 对象，然后针对它们打开相应的计算面板。

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| λ、μ 两张图放在同一专用画布内编辑，一键 `swap λ μ` | **没有（23）**。可以分别打开两个 Young 视图、分屏比较、重新选择计算输入，但没有专门的双图编辑器和交换按钮 | 确定 | H:468–542，O:239,277–286，P:400–405 |
| 分别输入、清空 λ 和 μ | 换了位置。分别对两个 Young 对象使用 `Modify` | 确定 | H:532–542，O:890–904 |
| Basic statistics、Lie algebra invariants | 换了位置。多选两个 Young → `Add panel` → `Pair Statistics`、`Lie Algebra Invariants` | 确定 | H:551,572，O:277,279 |
| Littlewood–Richardson decomposition | 换了位置。多选两个 Young → `Add panel` → `Littlewood–Richardson Decomposition` | 确定 | H:556–564，O:278 |
| Stable GL、固定秩计算 | 有。计算面板内提供 `Stable (GL)`、`Fixed rank`，固定秩使用 Lie type | 确定 | O:1770–1781，Y:427–429 |
| Kostka tableaux | 换了位置。`Kostka Tableaux`，分别指定 Shape λ 和 Weight μ | 确定 | H:605–609，O:280 |
| Kronecker decomposition | 换了位置。`Kronecker Decomposition` | 确定 | H:617–621，O:281 |
| Plethysm decomposition | 换了位置。`Plethysm Decomposition`，进一步的输入设置在计算面板内 | 确定 | H:629–633，O:282,1447–1453 |
| Schur functor | 换了位置。`Schur Functor`，需要相应的 Lie type | 确定 | H:641–645，O:283 |
| Grassmannian cup product | 找不到或很难找。除两个 Young 对象外，还需要一个 Grassmannian 对象。可在 `More inputs needed` 中补齐 | 确定 | H:653–663，O:284，M:616–618 |
| Symmetric polynomials | 换了位置。`Symmetric Polynomials` | 确定 | H:672–719，O:285 |
| 2D Weight Slice 画布 | 换了位置。两个 Young 和 Lie type → `Add panel` → `2D Weight Slice` | 确定 | H:580–585，O:286，Y:430–434 |
| 2D Weight Slice 中的 lattice、Weyl chambers、fundamental weights、simple roots、roots、点击权查看信息 | 找不到或很难找。适配器尝试显示两个原卡片，但工作区对该面板关闭了侧面检查区域。实际可见性列入第 5 节 | 需在浏览器里确认 | H:591–598，J:5054–5069，Y:430–434，O:609–618 |
| 旧双图整体文件和各个分解结果的一键专用导出 | **没有（24）**。现在可以分别导出对象或结果 JSON，没有原双图整套交换和专用文本输出入口 | 确定 | H:564,609,621,633,645,663,719,727–732，J:7061，Y:175，O:1255–1285 |

这里有一项额外限制。工作区明确排除了把 `Generalized rows` 用作这些 Double Young 计算的输入，见 `K:33`。是否符合数学定义，需要针对具体计算分别判断，不能仅凭原页面支持广义图形绘制，就认为所有双图计算也支持它。

---

## 2.7 `double_young_diagram_production_process.html`

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 项目制作过程、讨论记录、算法说明、界面设计、修正记录、引用和致谢 | 找不到或很难找。该页面仍登记在计算器副本目录中，但工作区的新建菜单和对象面板没有提供阅读入口 | 确定 | H:280–465，`catalog.mjs:5`，M:506–513，O:217–286 |

这是静态说明文档。未计入 40 组计算器功能缺失。

---

## 2.8 `category_calculator.html`

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 新建 Category、Functor，修改名称、删除 | 换了位置。使用 `New object` 和 Assets 的右键菜单 | 确定 | H:516–529，M:3199–3219，O:255–256 |
| Category presets、对象条件、态射条件、公式编辑、opposite category | 换了位置。Category → `Modify`，原来的公式编辑和预设仍被使用 | 确定 | H:534–580，L:161–176,190–198，P:455–458 |
| 设置 Functor 的 domain、codomain、variance，允许 endofunctor | 换了位置。Functor → `Modify` → `Domain`、`Codomain` 和原 variance 控件 | 确定 | H:590–613，O:919–923，L:177–179 |
| 在画布上先点 domain 再点 codomain 来建立 Functor | **没有（25）**。原点选按钮和状态提示被明确隐藏，工作区采用对象下拉框 | 确定 | H:597–613，J:1066–1141，L:183,193，O:919–923 |
| 查看范畴与函子的关系图、移动对象、调整布局 | 换了位置。打开 Category 或 Functor，进入 `Category and Functor Overview`，可集合或清除视图中的对象 | 确定 | O:272,289，Y:16–40,61–92 |
| 用虚线直观区别 contravariant functor | **没有（26）**。Functor 的 variance 仍保存在对象中，但负责画工作区总览的转换没有使用它 | 确定 | J:908–915，L:163，`category_overview.mjs:33–40` |
| 导入独立页面的完整 Category JSON preset | 换了位置。`Import / Export` → `Category / Functor graph (new assets)`，可以重建端点和图中位置 | 确定 | O:190–216,1187，M:2848–2867 |
| 按当前整张关系图导出 LaTeX、Plain text、JSON preset | **没有（27）**。单个 Category 或 Functor 有这些格式，整张 Overview 在统一面板中只列出普通 JSON。源码虽有整图导出函数，菜单没有提供相应格式选择 | 确定 | H:624–627，Y:148，O:272,1243–1256，M:3440–3449 |

这里文档与当前实现有一处值得注意的差异。`P:646–647` 仍描述使用原 Category canvas，但当前 `O:272` 和 `category_overview.mjs:28–40` 显示总览已经通过另一套关系图绘制程序展示。判断虚线和拾取功能时，应以当前实现为准。

---

## 2.9 `sheaf_calculator.html`

这部分的实际功能损失比较集中。尤其是原页面支持的连续构造、逐步公式以及跨对象操作。

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| Abstract variety、Curve、Symᵐ(C)、Abelian variety、Moduli of ppav、Point、Projective space、Grassmannian、Complete intersection、Product | 换了位置。`New object` → `Variety` → 选择类型 | 确定 | H:2984–2994，M:1017 |
| Abstract sheaf、Locally free、Structure、Tangent、Cotangent、Canonical、Twist、Divisor line bundle、Universal bundle | 换了位置。`New object` → `Sheaf` → 选择类型 | 确定 | H:3077–3085，M:1018 |
| Direct sum、Self direct sum、Self tensor product、Dual、Internal Hom、Ideal sheaf、Normal / Conormal、Relative tangent / cotangent、Tensor、Schur、Pullback / pushforward | 换了位置。作为各自的 Sheaf 类型创建，再引用参与运算的对象 | 确定 | H:3086–3098，M:1018 |
| Map of varieties、Map of sheaves、Abel–Jacobi map、Composition of maps | 换了位置。`New object` → `Map` | 确定 | H:3327–3330，M:1019 |
| Rational number 和参数输入 | 换了位置。使用独立的 `Number` 对象 | 确定 | H:2673，O:812–835 |
| 查看对象关系图、移动标签、调整图形布局 | 换了位置。打开相应对象 → `Variety and Sheaf Overview` | 确定 | H:2516–2526，O:243,289，Y:41–92 |
| Hodge Numbers、Betti Table | 换了位置。Variety → `Properties` | 确定 | H:3565–3600，M:39–42 |
| Characteristics Classes、Sheaf Cohomology | 换了位置。Sheaf → `Properties` → `Characteristic Classes` 或 `Sheaf Cohomology` | 确定 | H:3426–3489，M:45–46 |
| Homology Classes | 换了位置。按对象拆成 `Variety Homology Classes`、`Sheaf Class Relations`、`Map Pullback / Pushforward` | 确定 | H:3489–3564，M:42–44 |
| `Step-by-Step Formula`，建立公式、逐步推导、保存规则、导入规则、引用缓存规则 | **没有（28）**。原合并输入面板已标为 legacy，七个可用性质面板中没有这一项 | 确定 | H:2546–2648，J:6572–6662，O:218，K:30–42，M:39–46 |
| `Combined` 中的九种联合构造 | **没有（29）**。没有一键建立 Product + projections、Abel-Jacobi + Jacobian、Short exact sequence / triangle、Tautological SES、Blow-up of a point、Ramified cover、Map to Grassmannian、Canonical line bundle of Pic^d(C)、Identify 的完整入口。部分组成对象可手工建立 | 确定 | H:2748–2756，O:216–219，K:30，`sheaf_input_panel.mjs:168–177` |
| `Recommended constructions`，根据选定对象推荐构造并批量生成 | **没有（30）**。原推荐程序仍存在于独立页面的计算逻辑中，工作区没有展示这个创建模式 | 确定 | H:2672,2953–2972，J:14019–14078,14326，O:218，K:30 |
| 在图上连续选取对象作为输入、用原有手势建立映射 | **没有（31）**。Overview 可以选择和布置现有对象，但原建立映射的拖动和逐步拾取流程没有保留 | 确定 | J:11977–12143,15110,16390–16465，Y:40–59，O:243 |
| `cache calculations` 和新建对象时的 `repetition` 命名方式选择 | **没有（32）**。这两个原页面的用户控制项没有进入现有对象编辑器。工作区自身的计算记录和命名规则仍然存在 | 确定 | H:2519–2522,2680–2690，Y:92，O:216–219 |
| 完整 Preset JSON、保存的公式库、LaTeX、Plain text、SageMath note 等原报告交换 | **没有（33）**。统一导出可以取得工作区对象和当前计算结果，缺少独立页面的整套报告及公式库交换流程 | 确定 | H:2549–2559,3608–3616，J:40324，O:1177–1189,1251–1256 |

还有一项范围限制。Toric variety 不会出现在普通 Sheaf 性质计算的候选列表中。`K:40–42` 和 `P:602–603` 明确说明，原来的 Sheaf 计算器没有对应的环面几何转换，工作区因此把它们交给切片计算器的专门面板。

### 为什么 Sheet/Sheaf 页面给人的损失感特别强

以 `Product + projections` 为例，工作区确实可以创建乘积簇，也可以创建映射。但用户需要自行建立相关对象和引用关系。独立页面的一次操作能够完成整个构造。

对于进行一连串代数几何计算的用户，这种差别相当实际。

---

## 2.10 `sheaf_complex_calculator.html`

复形计算器与上一页共享的普通簇、层、映射、公式和组合构造功能，按上节结论处理，不重复计数。

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 新建 Complex，指定起始次数、方向、各项和微分 | 换了位置。`New object` → `Complex` → `Modify` | 确定 | H:3165–3185，O:1340–1366，`math_workspace_structures.js:5–16` |
| 新建 Filtration，指定起始指标、递增或递减、各项和子商 | 换了位置。`New object` → `Filtration` → `Modify` | 确定 | H:3165–3204，O:1340–1366，`math_workspace_structures.js:16–20` |
| 同时显示多个复形和滤过 | 换了位置。打开任一 Complex 或 Filtration → `Complexes & Filtrations`，使用 `collect` | 确定 | O:220,299–300，`diagram_display_panel.mjs:76–85` |
| 原 `add` 的 manual input、presets、import | 换了位置。进入 `Complexes & Filtrations` → `New preview`，可先建立预览 | 确定 | H:3147–3163，`diagram_display_panel.mjs:9–10,25–28,82–85` |
| `operations` 中的 truncate、extend by ker/coker、LES from SES、flatten | 有。计算集中在 `Complexes & Filtrations` 的 `operations` 中 | 确定 | J:31846–31858，`diagram_display_panel.mjs:38–44,82–85` |
| 编辑、删除、将操作结果进一步使用 | 换了位置。编辑实际对象会进入相应编辑器。`remove` 移出显示，`Save selected previews to Assets` 将结果保存成独立对象 | 确定 | `diagram_display_panel.mjs:20–44,70–75` |
| 旧的独立 `Complex Operations`、`Filtration Operations` 面板 | 换了位置。这两个定义明确已标为 legacy，功能并入 `Complexes & Filtrations` | 确定 | O:220–226,299–300 |
| `Step-by-Step Formula`、`Combined`、`Recommended constructions` | 没有。与上一页第 28–30 项为同一组缺失，不重复计数 | 确定 | H:3034–3144,3212，O:218，K:30–42 |
| 复形图的 LaTeX、TikZ-cd、Plain text、Preset JSON 导出 | 找不到或很难找。原按钮仍在图表工具栏中，但处理程序会尝试打开旧 Export 卡片。是否能实际取得内容见第 5 节 | 需在浏览器里确认 | H:3151,4165–4170，J:6771,43237–43253，`diagram_display_panel.mjs:82–85` |

复形部分可以修正一个常见误判。虽然旧的两个 Operations 面板都退出了菜单，四种主要操作仍有入口。

---

## 2.11 `mosaic_calculator.html`

Mosaic 的迁移幅度很大。原先一个页面同时管理背景空间、图案、结、对偶图，现在这些内容分属不同对象。

`P:170–175` 明确规定，Mosaic Space 保存背景和粘合，Mosaic Diagram 保存图案与装饰。`P:180–189` 进一步列出了各个数学面板应该属于哪类对象。

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 设置棋盘、格子、背景空间、边界、移除和恢复格子 | 换了位置。`Mosaic Space` → `Modify` | 确定 | H:1290–1324,1459–1475，`math_workspace_mosaic.js:19–21`，`mosaic_panels.mjs:94–109` |
| 边界切割、边界粘合、反向粘合 | 换了位置。Mosaic Space 的背景工具中 | 确定 | H:1649–1657，`math_workspace_mosaic.js:20`，P:170–172 |
| Knot / link 与 Dual graph 模式、Draw、Tiling、Pick、Decoration | 换了位置。`Mosaic Diagram` → `Modify` | 确定 | H:1459–1475，`math_workspace_mosaic.js:21` |
| 棋子、顶点和半边装饰 | 换了位置。Mosaic Diagram 的 `Pieces` 等编辑模式 | 确定 | H:1679–1686，`mosaic_panels.mjs:100–110`，P:173–177 |
| Show open ends、Show coordinates、Glue flaps、On hover、Color components、Pick、cusps 等统一显示设置 | **没有（34）**。原 Display 卡片没有作为现有视图设置或独立性质面板提供 | 确定 | H:2096–2110，`math_workspace_mosaic.js:8–21`，`mosaic_panels.mjs:94–130` |
| Background Statistics、Diagram Statistics | 换了位置。分别从 Mosaic Space、Mosaic Diagram 的 `Properties` 进入 | 确定 | `math_workspace_mosaic.js:8–11`，`mosaic_panels.mjs:52–62` |
| 计算整数 H₁、显示基、手工追踪闭路、识别闭路 | 换了位置。Mosaic Space → `Properties` → `Cellular Homology` | 确定 | H:1758–1768，J:1778，`mosaic_panels.mjs:122,163` |
| `pick knot`，直接从结图拾取并计算同调信息 | **没有（35）**。适配器明确移除了这个控件，并隐藏对应结果 | 确定 | H:1766，J:1791，`mosaic_panels.mjs:131–134` |
| Poincaré Disk、Hyperbolic Metric、Homology Cords、Local Geometry、Universal Cover | 换了位置。Mosaic Space → `Properties`，各有独立面板，部分标注为 experimental | 确定 | `math_workspace_mosaic.js:11–16`，`mosaic_panels.mjs:118–124,163–165` |
| 背景画布上的 billiard 启动、加点、重新开始、清除及完整轨迹控制 | **没有（36）**。原背景 billiard 的主要操作行被移除。Universal Cover 与 Poincaré Disk 的独立实验仍保留部分球运动控制 | 确定 | H:1611–1635,1812–1820，`mosaic_panels.mjs:111–112,164` |
| Knot / Link 信息、结图、PD、DT、Braid 等表示 | 找不到或很难找。先在 Mosaic Diagram → `Modify` 中使用 `Generate Knot / Link`，然后打开新对象及 `Knot / Link Information` | 确定 | O:232–233,800–808，`math_workspace_topology_ui.js:67–77` |
| Dual Graph、RS、alg curve、布局和优化 | 找不到或很难找。Mosaic Diagram → `Modify` → `Generate Dual Graph` → 打开新对象 | 确定 | H:1934–2004，O:234–235,800–808，`mosaic_panels.mjs:78–90,144–150` |
| Boundary Divisors、退化和交叉相关结果 | 换了位置。Dual Graph → `Properties` → `Boundary Divisors` | 确定 | H:2058–2078，O:236，`mosaic_panels.mjs:78–90` |
| Seifert Surface | 找不到或很难找。选择 Mosaic Diagram → `Add panel` → `Open / display` → `Seifert Surface`。它被归为显示视图 | 确定 | H:2015–2044，O:230，K:32，`mosaic_panels.mjs:162` |
| 结、链环和稳定曲线的预设 | 换了位置。独立的 Knot / Link、Dual Graph → `Modify` → `Preset` → `Load preset`。已链接图案需先变成独立对象才能自行修改 | 确定 | `math_workspace_topology_ui.js:26–58` |
| 原 Mosaic 的 Import catalog、minigames 关卡预设、整盘生成、DSL-style、Verbose JSON、For minigames、Background only 导出 | **没有（37）**。原 Import 输入模式不在允许的模式列表中，原专用导出卡也没有工作区入口 | 确定 | H:1474,1693–1734,2154–2229，J:1999,3693,3739，`math_workspace_mosaic.js:19–21`，`mosaic_panels.mjs:107–112` |

Mosaic 的主要问题是，背景、图案、结、对偶图的归属拆分虽然有数学上的合理性，用户却很难知道接下来应该切换到哪个对象。

---

## 2.12 `place_ramification_calculator.html`

| 独立页面的功能 | 工作区中的状态 | 把握程度 | 文件:行号证据 |
|---|---|---|---|
| 选择基域 ℚ、数域、有限域上的有理函数域 | 换了位置。先建立相应 `Ring`，再创建 `Field extension`，在 `Base field` 中选择 | 确定 | H:510–526，O:1335–1338，`math_workspace_structures.js:71–83` |
| 输入不可约多项式、生成元，计算分歧 | 换了位置。Field extension → `Modify` 输入定义，再 `Open` → `Compute ramification` | 确定 | H:550–591，O:223,1335–1338，`structure_panels.mjs:118–126,158–163` |
| 通过多项式查找对应的 LMFDB 基域 | 有。工作区根据保存的数域多项式调用查询 | 确定 | `math_workspace_structures.js:82–83`，`structure_panels.mjs:95–103,159` |
| 直接选择 LMFDB extension、用编号搜索，平方根、n 次根、ζ 快捷输入及三个快速例子 | **没有（38）**。工作区固定使用多项式定义扩张，并明确关闭独立页面的 extension 查询。原快速输入和样例按钮也没有移入 | 确定 | H:526–594，`structure_panels.mjs:54–55,142`，O:1335–1338 |
| 改变素数范围、函数域次数范围、显示无穷处 | 换了位置。打开 `Place Ramification`，在图形工具栏中调整 | 确定 | H:596–615，`structure_panels.mjs:121–135,165` |
| 手工加入额外素数或函数域的点 | 换了位置。展开 `Places` | 确定 | H:609，`structure_panels.mjs:125–126` |
| Field Invariants、Decomposition Chart、Selected Place | 换了位置。Field extension → `Properties` → `Field Invariants`、`Place Decomposition`、`Selected Place` | 确定 | H:620–632，O:227，`structure_panels.mjs:127–136` |
| 在一张分歧图中点击某个 place，旁边所有相关卡片随之更新 | **没有（39）**。这些面板各自保存当前选中的 place，没有发现共享选中状态的机制。单独的 `Base place` 选择器还受到数域匹配条件限制 | 确定 | J:1466–1478，`structure_panels.mjs:57,83–93,129–136,145–157,165` |
| 保存和恢复原 `place-ramification-state.json`，包括 LMFDB 现场数据 | **没有（40）**。工作区采用 Field extension 对象及工作区备份，原文件没有对应的专用导入导出入口 | 确定 | H:635–643，J:1799–1815，O:1251–1256,1299–1324 |

另有两项使用范围需要注意。

- 工作区可以保存显式的基域嵌入，但目前计算程序不支持使用这一输入计算分歧。
- 函数域计算要求有限常数域和单一变量 `t`。

见 `math_workspace_structures.js:71–83`。这些限制没有另算为缺失，因为独立页面是否完整支持相同的更一般情形，需要分别核对。

---

## 2.13 `theorem_graph_calculator.html`

**工作区没有对应物。**

现有计算器目录及工作区对象和面板定义均没有 Theorem Graph 的对应入口。见 `catalog.mjs:1–14`、`O:217–286`、`C:4–28`。

---

# 3. 工作区能做而独立页面不能做的事

以下几项值得保留，即使将来恢复独立页面的操作习惯，也不应丢掉这些能力。

- **跨计算器共用数学对象。** 一个 Lie type 可以同时用于 Dynkin、Strands、矩阵、根系、格、Weyl chambers 和 Young 相关计算。见 `O:259–286,866–888,1027`。
- **同一个数学对象可以有多个独立视图。** 可以同时比较不同切片、不同颜色、不同缩放和不同显示范围。见 `P:5–11`、`O:1422–1435`。
- **计算结果可以成为其他计算的输入对象。** 例如将 Cartan Matrix 加入 Assets，将复形操作结果保存成新复形，将分歧计算得到的 place 保存成对象。见 `O:1654–1660,1791–1798`、`diagram_display_panel.mjs:70–75`、`structure_panels.mjs:58–69`。
- **高维切片可以保存完整非正交基底**，并让多个视图引用同一 Frame。见 `P:549–555`。
- **切片增加了部分绘图能力。** 包括 `Depth effect`、热带多项式的高维投影、`Surface outline`，以及基于数域和 Places 构造 `S-unit lattice`。见 `D:216–242`、`A:268–272,527–538`、`W:83–93`。
- **Littlewood–Richardson 计算可以另指定目标 ν**，不必每次都列出完整分解。见 `O:278`、`Y:437–440`。
- **多个 Mosaic Diagram 可以共用同一个背景空间。** 结或对偶图可以继续跟随来源，也可以独立编辑。见 `P:170–189`、`math_workspace_topology_ui.js:20–58`。
- **可以保存整个工作区及对象之间的依赖关系**，并对部分对象直接提供 SageMath、Macaulay2 输出。见 `O:1177–1189,1251–1297`、`I:165–195`。

# 4. 建议的恢复顺序

我建议优先解决用户在日常数学操作中频繁遇到的问题。规模是根据目前已有的界面和计算代码估算的相对工作量。

| 优先级 | 建议 | 规模 | 理由 |
|---|---|---|---|
| 1 | 在切片画布上直接提供进入 `Slice Viewport / Layers` 和编辑当前 Frame 的入口 | 小 | 一次解决颜色、透明度、点大小、线宽、逐对象开关、网格、边界、格点范围、移动和旋转难找的问题。相关功能已经存在 |
| 2 | 在切片画布旁提供方向选择、步长、指定旋转平面及触屏操作 | 中 | 直接影响四维以上实验和 iPad 使用。可以复用原有运动程序 |
| 3 | 恢复切片的画布拾取联动，包括填入坐标、选格点查看权、character、divisor、选面联动 | 中至大 | 这是几何计算器中需要反复使用的核心交互。手工抄坐标既慢又容易出错 |
| 4 | 恢复切片旧单对象 JSON、完整实验导出、p 和基底的单独导出 | 中 | 保护已有实验数据，方便在工作区和独立页面之间来回使用 |
| 5 | 补齐 root / weight lattice 的选择器，纠正 `Lattice / Equivariant Bundles` 的菜单归属 | 小 | 计算和保存能力已经存在，主要缺少选择控件和正确的菜单入口 |
| 6 | 恢复 Young 的 `Dynkin labels`、`Complement (in box)`、dominant representative 回画布，以及双图的 `swap λ μ` | 小至中 | 是高频数学操作，大部分原算法已经存在 |
| 7 | 为 Matrix 和其他计算结果提供直接生成新数学对象的功能 | 中 | 可以连续使用分解得到的矩阵，充分利用工作区的对象体系 |
| 8 | 恢复 Sheaf 的 `Step-by-Step Formula` 和保存的公式库 | 大 | 这是完整的数学推导方式，普通的 Characteristic Classes 结果表无法替代 |
| 9 | 恢复 Sheaf 的 `Combined`、`Recommended constructions` 和画布点选输入 | 大 | 原来的一次联合构造，迁移后往往要用多次手工创建才能完成，部分构造甚至无法完整重现 |
| 10 | 恢复 Place Ramification 的 LMFDB extension 搜索、快速输入、选中 place 的联动 | 中至大 | 直接影响数域实验的便利性和结果检查 |
| 11 | 恢复 Mosaic 的显示选项、`pick knot`、专用预设和文件交换 | 中至大 | 关系到已有图案、同调实验以及 Minigames 内容的继续使用 |
| 12 | 修复 Dynkin 顶点详细数据、Strands 一键清空和拖放、Category 反变函子虚线及整图导出 | 小至中 | 这些是范围清晰的局部缺口，可分别处理 |
| 13 | 为各计算器补齐独立页面专用的 LaTeX、SVG、文本和旧格式输出 | 中至大 | 对需要写论文、做讲义、保存计算记录的使用者非常重要 |

**如果近期只能安排一轮工作，我建议先完成第 1、2、3、5 项。**

这四项都集中在高维切片计算器，既可以找回已经存在但入口隐蔽的功能，也能解决实际丢失的交互能力。

另外，恢复时不必让用户重新面对所有独立页面的卡片。可以继续保留工作区的数学对象结构，同时让当前画布直接提供与它有关的常用操作。

# 5. 只有浏览器检查才能确定的事项

以下项目能够从源码中看到相应的控件或程序，但需要实际打开页面、点击、拖动、切换面板，才能判断用户最终能否顺利使用。

| 优先级 | 浏览器检查项目 | 需要确认的具体结果 |
|---|---|---|
| 高 | 切片逐对象样式 | 同时创建两个颜色不同的对象，分别修改颜色、透明度、点大小和线宽。切换对象后检查输入值是否正确，修改一个是否意外改变另一个 |
| 高 | 切片逐对象 `proj`、`slice`、`labels` | 分别关掉两个对象的不同图层，然后操作画布上的批量开关。确认各自的选择、全局标签和恢复行为 |
| 高 | 切片详细面板的首次打开 | 首次打开 `Slice Viewport / Layers` 时，检查控件显示的值是否与画布已经保存的样式一致。源码中有先更新控件、后恢复图层数据的顺序，见 `A:425–429,440–455` |
| 高 | Frame 的键盘控制 | 分别让焦点停在切片画布、Frame Modify、输入框和其他计算器里，测试 W/S、A/D、方向键、数字键、加减号是否操作正确的 Frame |
| 高 | 四维以上的实际操作 | 用四维超立方体测试沿 v₄ 平移、在 (1,4) 与 (2,4) 平面旋转、连续和离散运动。检查画面与坐标变化是否一致 |
| 高 | 非正交基底与 Schmidt | 输入一个非正交可逆基底，分别执行拖动、指定平面旋转、`Schmidt`、`auto-Schmidt`，核对保存矩阵与实际绘图使用的基底 |
| 高 | 不同 Reset 的联动 | 两张切片图共用一个 Frame，分别测试 `reset p`、`reset frame`、`reset screen`、`Reset view`，确认另一张图的变化和重置基准 |
| 高 | 触屏操作 | 在实际触屏设备测试单指旋转、轻触拾取、双指缩放、移出画布后的手势结束，以及 Frame 面板中连续按住 `+`、`-` |
| 高 | 顶点与 toric face 拾取 | 检查重叠锥候选菜单能否正常显示，以及点击 `Cone Faces / Orbits` 中某个面，另一个投影视图是否产生相应高亮 |
| 高 | Tropical | 分别切换 max / min、显示区域、标签密度和记号，确认切换对象、关闭并重开面板后显示仍一致 |
| 高 | Weyl 与 KL | 先选不同的 KL target，再切换 `word`、`permutation`、`kl`、`kl-v1`，检查实际的标签内容是否随之改变。原程序维护了两个相关的记号设置，工作区的选择器只直接修改其中一个，见 `X:7455–7464`、`A:222–227` |
| 高 | `Slice Diagnostics` | 检查它显示的可见对象数、警告、容差效果和 `exact S^n guide` 是否真正对应所选的那一张图 |
| 中 | Q 矩阵输入 | 在 Equations 中导入二次型矩阵，修改关系和右端值，关闭后重新打开，检查能否继续按 Q 矩阵方式编辑 |
| 中 | 原切片 `reset demo` | 独立 HTML 有该按钮，但公共导入导出程序会重新安排旧卡片。需先确认独立页面上现在是否仍有可用入口。见 `H:1618`、`X:15352–15406`、`js/import_export_page_adapters.js:18–30,397–399` |
| 中 | Double Young 的二维权切片 | 检查 `slice weights and roots`、`weight info in 2d slice` 两个卡片是否真正出现在工作区，以及点击权后能否看到完整信息 |
| 中 | Strands | 检查画布内拖动已有生成元、拖出删除、生成元间距和固定大小的实际效果，以及自定义快捷键能否调用清空 |
| 中 | Matrix 计算结果 | 点击 QR、Jordan 等结果中的矩阵名称，观察是否出现误导性的“已经载入”提示，而实际 Assets 中的矩阵未改变 |
| 中 | Sheaf Complex 的专用导出 | 点击复形工具栏中的 `export`，检查是否实际打开了可用的导出窗口，尤其是 TikZ-cd |
| 中 | Mosaic 实验面板 | 实测 Poincaré Disk、Universal Cover、Hyperbolic Metric、Local Geometry 的进入条件、播放按钮和画布交互，核对哪些实验动作仍能独立完成 |
| 中 | Place Ramification | 在相同扩张的多个面板中计算一次，检查是否重复计算、是否共享选中的 place，以及哪些基域条件下可以使用 `Base place` |
| 中 | 面板在小屏幕上的可发现性 | 在较窄侧栏、分屏和平板布局下，检查设置是否被裁切，`View settings` 是否容易发现，隐藏的默认 Frame 是否有足够明确的到达路径 |

---

**总体结论**

业主担心的现象确实存在。高维切片、Sheaf 和 Mosaic 的交互流程尤其值得优先处理。

同时，这次对照也表明，工作区已经保存了相当多的数学能力。最有效的改进，是先让用户从正在操作的数学图形直接找到已有功能，再逐步恢复那些确实消失的拾取、联合构造、连续计算和文件交换操作。

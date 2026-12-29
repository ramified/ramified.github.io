# 小问题和别的教程（2026-12-28 起，只记录，谈完再改）

toric 第二轮（`2026-12-28-toric-notation-and-gluing.md`）由 Astra 并行实现，不要混在一起改。

1. **Place 的图标是菱形**（用户："place用菱形不太合适"）
   - 原因：`js/math_workspace_asset_icons.js` 的 `generic` 表里没有 `place`，落到了默认符号 `◇`。
   - 候选：A `𝔭`（新建时的默认名字就是 𝔭，和 Ring 𝑅、Lie type 𝔤 一样）；B `v`；C `|·|ᵥ`。**已定：A `𝔭`**（用户 2026-12-28），等 toric 做完一起改。
   - 改动：表里加一项，一行。
   - **已做**（2026-12-28）：`generic` 表加 `place: '𝔭'`，New object 列表里不再是菱形。未提交。

2. **教程想法：mosaic diagram → metric graph → tropical curve → tropical Jacobian，标出 divisor**（用户 2026-12-28，讨论中，未定）
   - 用户原话："用mosaic diagram生成metric graph,将它看成tropical curve，把它嵌入tropical Jacobian，在higher dimensional frame里面展示；在tropical curve上瞄清楚divisor,然后在tropical Jacobian里面把divisor对应的点标出来。"
   - 数学：J = H₁(Γ,ℝ)/H₁(Γ,ℤ)，内积由边长给出；p ↦ 从 p₀ 到 p 的路在 H₁(Γ,ℝ) 上的正交投影；D = Σ aᵢpᵢ ↦ Σ aᵢ·AJ(pᵢ)。
     亏格 2 时把曲线平移到 cell 的一个角，它正好是 Voronoi cell 的边界（theta 图，边长 (1,1,1)、(1,2,3)、(2,1,5) 数值验证，误差 1e-16）。
   - 已有：mosaic → Dual Graph；Lattice、Voronoi cell、点在同一张图里（2–8 维）。手工输入 theta 图的格可以画出来（`ui_review_screens/2026-12-28-tropical-jacobian/today.png`）。
   - 缺口：
     a. Dual Graph 没有边长。
     b. 图上不能点边（只能拖顶点），多重边几乎叠在一起。
     c. 没有 divisor 这种对象（现有 `Boundary Divisors` 是 M̄_{g,n} 的边界，另一回事）。
     d. Lattice 不能从图生成；只收满秩方阵，所以用 ℝ^g，不用 ℝ^E。
     e. 图里没有"曲线"这种对象，也没有"模格折回 cell"。
     f. 两张图不联动。
   - 限制：frame 是 2–8 维，所以 b₁ 要在 2–8；顶点的权不贡献维数；腿整条映到一个点；次数不为 0 时结果依赖 p₀。
   - 待定：边长从哪来（推荐默认 1、可改）。
   - 用户 2026-12-28 补充："教程只需落在"metric graph"是tropical curve, 它以什么样的方式嵌入tropical Jacobian即可(show me the result可以展示拖动divisor改变点的位置)；用户可以画任意多个独立的圈;不过标准教程以2维为例方便讲解；我觉得Dual Graph是一种特殊的graph，而我们目前画的不算Dual Graph？"
     → 已定：结论落在"metric graph = tropical curve，以及它怎样嵌入 J"，不讲"曲线 = cell 边界"；结果页拖动 divisor，J 里的点跟着动；产品支持任意多个圈，教程用两个圈。
     → 待定：对象怎么命名和分层（推荐 G 改叫 Graph；新对象 Tropical curve Γ = G + 边长），边长默认值。
     → 核实过：`dual-graph` 只存顶点的权、每个顶点的 half-edge 和边，不要求连通或稳定，也没有记是哪条 nodal curve。所以用户说得对，它是带权的 graph；给定 nodal curve 时才叫它的 dual graph。
     → 推荐 A：对象和 Mosaic 的 Type 选项改叫 Graph；新对象 Γ（Tropical curve）引用 G，再加每条边的长度（默认 1，可改）；M̄_{g,n} 的面板仍说 dual graph。B：不加新对象，边长直接写在 G 上。待用户选。
     → **已定 A**（用户 2026-12-28："新对象 Γ / Dual Graph 改叫 Graph；Γ 引用它，再加每条边的长度，默认 1。"）。只是定了设计，还没有说开始做。
     → ~~默认只画一个 cell，可以勾选铺满~~ → **改定：默认周期性铺满，可以改成只画一个 cell**（用户 2026-12-28："所以默认可以是周期性画图"，因为 J 是一种格）。一份深色，其余平移浅色。
       做法：同一组平移的线段，铺满时不裁剪，只画一个 cell 时按 cell 的半空间裁剪，各维通用（三个圈以上是投影，铺满会乱，用户可以关掉）；点也一样，落在 cell 边界上时，等价的位置都亮。
     → 桥在 J 里缩成一点，产品要说明；点 p 对应 p − p₀。
     → **已定：+ / − 开关**（用户 2026-12-28："图上放开关，点一下加 1 或减 1，减到 0 就消失；拖动移动点。"）。
       D 是引用 Γ 的新对象；开关复用 `Click shows` 的样式（`Click adds: + | −`）；拖动可以经过顶点；D · Modify 列出每个点的系数和位置。
     → **已定：统一布局，按长度画**（用户 2026-12-28："统一布局，按照长度来画，长的长些短的短些，允许线条弯曲"）。
       做法：顶点距离比两点间最短的边略短，其余的边画成弧，弧长与边长成比例；圈画成圆，周长与边长成比例；等长的重边会重叠，里面那条稍微让开（画得略短）；边上标长度。
       每条边一种颜色，J 里对应的线段同色；mosaic、手输、preset 都用这一种画法。
       注意：J 里线段的长度不等于边长（theta 图边长都是 1 时，每段长 √(2/3)），教程里不要说 J 保持长度。
     → **已定：p₀ 放在 Γ 上**（用户 2026-12-28："默认是第一个顶点，画成空心点，可以换成别的顶点；D 不限次数。"）。
       曲线和所有 divisor 共用 p₀；次数 d ≠ 0 时，图下写出标的是 D − d·p₀。
     → **J 是一种特殊的 Lattice**（用户 2026-12-28："我觉得它是一个特殊的格对象，你觉得呢？"；我同意）。
       理由：带内积的格 H₁(Γ,ℤ) 就决定了 J；Lattice 已经有"从别的对象得到基"的几种来源（Lie type、矩阵、数域、S-units），加一种"来自 Γ"即可，不加新的对象种类。
       cell 用隐藏的默认 Voronoi cell。教程里要说清 J 是空间除以这个格。
     → **已定：默认名字 J**（用户 2026-12-28："短，和 Create Jacobian 按钮对得上；教程里说清 J 是空间除以这个格。"）。
     → 试过现在的产品（2026-12-28）：mosaic 上能画出 theta 图。先画一个圈，Click action 选 `Add junctions` 点两个格子变成顶点，换回 `Draw edge` 在两个顶点间连一条线，状态显示 "1 component, 2 cycles"，`Generate Dual Graph` 可以按。
     → 教程步骤草案（待用户同意）：
       Show me the result：Γ | J 并排，Γ 上一个点 p，"Drag p along Γ."
       Guide me 九步：1 新建 Mosaic Diagram，Type 选 Graph；2 画一个圈；3 Add junctions 点两格；4 连线；5 Generate Graph 得 G；
       6 Create tropical curve 得 Γ；7 打开 Γ，把一条边长改成 2；8 Create Jacobian 得 J，并排打开；9 在 Γ 上点一个点并拖动。
     → 小项（待用户同意）：第一次点 Γ 时自动建 divisor；divisor 默认名字 E；正负系数和多个点不进教程，留给结果页自由试。
     → **已同意开始做**（用户 2026-12-28："照九步写规格"，随后"我打算出门了，问清楚重要部分就可以开始做了""直接在上面接着做"）：三个小决定照上次写的；不提交，在 toric 改动上接着做。
       规格：`2026-12-28-tropical-jacobian.md`。

3. **亚纯函数的零点、极点、留数和展开的教程**（用户 2026-12-28，要求单独开窗口）
   - 在另一个会话里讨论，记录写在 `2026-12-28-meromorphic-functions.md`。

# Tropical curve、Jacobian、divisor：产品和教程

用户 2026-12-28 定的方案（讨论记录在 `2026-12-28-small-issues.md` 第 2 条），并说"问清楚重要部分就可以开始做了""直接在上面接着做"。
基于 `2f7a807`（用户已提交 toric 那批）。**不提交，不还原任何现有改动**。

分两批交给实现者：**第一批 = 第 1–6 节（产品）**，验收后再做 **第二批 = 第 7 节（教程）**。

> **第一批（第 1–6 节）已完成并验收。现在只做第二批（第 7 节，包括 7b）。**
> 验收时主会话改过几处，请保留：J 在平面里默认 Point bound 8，平移铺满画面；基向量箭头默认不显示；只有深色那份标 E；一对顶点间只有一条边时尽量画直；`js/math_workspace/build/build.mjs` 里登记了 `MathWorkspaceTropical`。

## 目标

mosaic 上画一个图 D → 图 G → 加边长得到 tropical curve Γ → Jacobian J（一种格）→ 在 Γ 上放 divisor E，J 里对应的点同时动。
用户从图上看出：带边长的图就是 tropical curve，以及它怎样嵌入 J。

## 0. 约束（先读）

- `AGENTS.md`、`implement_plan/input_editing_principles.md`（边长、系数、位置都是可编辑数字）、第二批再读 `implement_plan/math_workspace_tutorial_principles.md`。
- 这是单独的工作副本（git worktree）。另一个会话同时在主文件夹里给同样的注册表加别的种类，之后要合并：尽量只加行，不重排、不改格式。
- 不要碰 `go.html`、`js/go_test.js`，也不要碰别的会话正在写的 `implement_plan/tasks/2026-12-28-meromorphic-functions.md`。
- 生成文件不手改：`js/math_workspace_editors/*`、`js/math_workspace_native_editors_v8.js`、`js/math_workspace_native_manifest.js`。改 `js/math_workspace/build/**` 或 `js/math_workspace/sources/**` 后运行 `node js/build_math_workspace_native_editors.mjs`。
- 不碰独立计算器（`js/mosaic_calculator.js`、`js/higher_dimensional_slice_explorer.js` 等 `sources/` 之外的同名文件）和 `archive`。
- 很多文件是 CRLF 或混合换行：保留每处原来的换行。
- 代码尽量少：通用规则代替特例，复用现有的控件和样式，不加新的视觉样式。只处理正常情况，罕见细节不写代码。
- 界面和教程文字只用英文；一行一句；每条指令有动词；提示用 circle，不用 ring。
- 数学记号的显示沿用现有 MathJax / 下标写法。

## 1. 改名：Dual Graph → Graph

- 只改**显示的文字**，内部种类 id `dual-graph`、文件格式、`diagramType:'dual'` 都不变，旧的导出文件照样能读。
- 种类名 `Graph`；Mosaic Diagram 的 Diagram 选项 `Graph`；按钮 `Generate Graph`；面板 `Graph Display`、`Graph Invariants`；New object 分组 `Graphs`；Assets 副标题 `Graph on …`；相应的错误提示。
- `Boundary Divisors` 面板不改名；它和 M̄_{g,n} 有关的文字仍可说 dual graph。
- 搜索别名保留 `dual graph`。
- 受影响的现有测试改成新文字。

## 2. 新模型文件 `js/math_workspace_tropical.js`

纯函数，浏览器和 node 都能用，写法参照 `js/math_workspace_topology.js`。种类 `tropical-curve` 和 `divisor`。

**数据**

- `tropical-curve`：`{graph:'dual-graph:…', lengths:[…], base:0}`。`lengths[i]` 对应 G 的第 i 条边，缺的按 1，多的忽略；必须是正数。`base` 是顶点编号，默认 0，超出范围时按 0。
- `divisor`：`{curve:'tropical-curve:…', points:[{coefficient, edge, at}]}`。`coefficient` 是非零整数；`at` 是 0 到 1 的比例（从这条边的第一个端点算起），所以改边长时点不会跑出边外。
- 引用 `graph`、`curve` 走现有的引用机制（改名、删除、导出、导入、`Edit` 都和别的引用一样）。
- 默认名字：Γ（`\Gamma`）、`E`；重名时用现有的自动编号。
- 从 New object 新建 `tropical-curve` 时，默认带一个 G：两个顶点、三条边 `{genera:[0,0],legs:[[1,3,5],[2,4,6]],edges:[[1,2],[3,4],[5,6]]}`；新建 `divisor` 时默认带一个 Γ。都用现有的默认对象机制（`math_workspace_defaults.js`）。
- 亏格 = b₁ + 顶点权之和。

**要报的问题**（一句话，用现有的提示位置）

- Γ 不连通：`A tropical curve must be connected.`
- E 的点所在的边已经不存在：`A point of E is on an edge that is gone.`（名字用实际名字）
- J 的 b₁ 不在 2–8：`J needs 2 to 8 independent loops; Γ has 1.`（名字和数字用实际的）

**`jacobian(curve, graph)`**

1. 从 `base` 做广度优先生成树。每条非树边给一个圈 C_j ∈ ℤ^边（按边的方向记 ±1）。
2. Gram 矩阵 M_ij = Σ_e length_e · C_i[e] · C_j[e]；Cholesky M = A·Aᵀ（A 下三角）。A 的第 j 行是第 j 个基向量的坐标。
   **注意** Lattice 的 `basisRows` 是"列为基向量"，所以 `basisRows = Aᵀ`。
3. 每条边的位移 `step[e]`：解 A·x = length_e · (C_1[e], …, C_g[e])（前代）。
4. 顶点位置 `pos[v]`：`pos[base]=0`，沿生成树加减 `step`。边 e 画成从 `pos[u]` 到 `pos[u]+step[e]` 的线段。
5. 点 p =（e, at）的像是 `pos[u] + at·step[e]`；E 的像是 Σ coefficient · 像。
6. `step[e]` 为零的边就是桥，返回它们的编号。

核对过的数（node 测试直接用）：

| 图 | 边长 | M 的行列式 | 备注 |
|---|---|---|---|
| 两顶点三条边 | 1,1,1 | 3 | 每条 `step` 长 √(2/3) |
| 同上 | 1,2,3 | 11 | |
| 同上 | 2,1,1 | 5 | |
| 一个顶点两个圈 | 1,1 | 1 | 两条 `step` 垂直 |
| 圈–桥–圈 | 1,5,2 | 2 | 中间那条是桥，`step`=0 |
| K₄ | 全 1 | 16 | g = 3 |
| 顶点 0,1,2；边 (1,0),(1,2),(2,0),(0,2),(1,1) | 1,½,2,3,1¼ | 16.875 | g = 3 |

不变量（对每个图、每个 base）：每条边的终点减去 `pos[终点]` 是格向量；行列式 = Σ_生成树 Π_{不在树里的边} length。

## 3. Γ 的画面 `tropical-curve-view`

轻量面板（和 `knot-view` 一样走 `topologyView` 那条路，不加载大引擎），SVG。Γ 双击打开它；E 双击也打开它（引用里带上 E）。文件 `js/math_workspace_tropical_ui.js`。

**布局：统一一种画法，按长度画**

- 顶点位置：从圆周开始做一次确定性的弹簧布局，相邻顶点的目标距离取两点间最短边长的 0.8 倍。
- 比例 s：取使所有相邻顶点满足"距离 ≤ 0.8·s·最短边长"的最小值。这样每条边都能画成弧长 = s·边长 的圆弧（直线放不下就弯）。
  弦 c、弧长 L：解 sin(x)/x = c/L（二分），拱高 h = (c/2)·tan(x/2)，半径 c/(2 sin x)。
- 同一对顶点间的多条边：按长度从大到小，依次放在上侧、下侧、上侧……；同侧里面的一条，拱高取 min(自己的拱高, 外面那条 − 22px)，不够位置时就拉直。所以三条等长的边画成上弧、直线、下弧。
- 单条边的弧朝图的外侧弯。圈画成圆，周长 = s·边长，放在顶点空着的一侧，多个圈均匀分开。
- 腿画成短的灰线，不能放点。顶点的权大于 0 时标数字。
- 整体（包括弧和圈）缩放到面板大小。

**样子**

- 每条边一种颜色，按边的编号取现有的扇的调色板，循环使用。颜色由边的编号决定，J 里用同一个函数。
- 边的中间标长度。
- 基点画成空心点，标 `p₀`；其他顶点实心，标 `v₂`、`v₃`……（编号从 1 开始）。
- E 的点是比顶点大的实心蓝点，标签是 E 的那一项：`p₁`、`−p₂`、`2p₃`。

**操作**（鼠标和触摸一样，命中范围够手指用）

- 图下一行：左边 `Click adds` 和现有样式的两段开关 `+ | −`，右边写 `E = p₁ − p₂`。
- 按在边或顶点上：在那里放一个系数 ±1 的点，不松手就可以接着拖。**没有 divisor 时自动新建一个 E**。
- 点已有的点：系数再加 1 或减 1；到 0 就删掉这个点。不移动才算点。
- 拖一个点：它沿 Γ 走，取离指针最近的位置，可以经过顶点走到别的边。J 的画面同时跟着动，拖动要流畅。
- 拖顶点：改布局（只存在这个画面里，不写进 Γ）。顶点拉不到比边更远的地方，像拉一根线。但顶点上有 E 的点时，拖的是点。
- 有多个 divisor 时，画面显示面板引用的那一个，没有指定就用第一个。

## 4. Modify 面板

- **G · Modify**：加按钮 `Create tropical curve`（写法同 `Create polytope`）。
- **Γ · Modify**：Graph（引用）；Base point（顶点下拉）；Edge lengths：每条边一行，色块 + `e₁` + 数字框；按钮 `Create Jacobian`。
- **E · Modify**：Tropical curve（引用）；每个点一行：系数、`p₁`、所在的边 `e₁`、到边起点的距离（= at·边长）、× 删除。
- 数字框遵守 `input_editing_principles.md`：输入中途的空、`0.`、`-` 都不能被改掉，也不能覆盖上一个有效值。

## 5. J：一种特殊的 Lattice

- Lattice 加一种来源 `basisMode:'graph-cycles'`，引用字段 `curve`。Lattice 的来源下拉里叫 `Tropical curve`。默认名字 `J`。
- 维数 = b₁，自动得到，维数栏写 `2 · from Γ`（写法同 `from Σ`）。`basisRows` 由 `jacobian()` 算，不存进资产；改 Γ 的边长、基点或 G，J 马上跟着变。
- `Create Jacobian` 新建这个 Lattice 并沿用现有"新建后"的行为。
- 换成 `Stored basis` 时，保留当前算出的基，不再引用 Γ（和现有来源之间的切换一致）。

**画面**（`geometry-view`，现有的 Lattice 图上加）

- 格点照旧画（它们就是 p₀ 的像）。
- 每条边画成同色的线段。J 的 Display options 那一行加两段开关：`All copies | One cell`，**默认 All copies**。
  - All copies：从原点出发的那一份画深、画粗，其余平移画淡、画细。平移用现有格点列表（沿用它的上限）。
  - One cell：画出原点的 Voronoi cell 轮廓，只画 cell 里的部分。做法：线段起点先移进 cell，沿线段走，碰到某个相关向量 w 的面（⟨x,w⟩ = |w|²/2）就切断，减去 w 继续走。各维通用。相关向量用现有的 `voronoiRelevantVectorsForBasis`。
- 引用同一个 Γ 的每个 divisor 都画出来，蓝点加名字标签（`E`）。All copies：算出的那个点画深，平移画淡。One cell：移进 cell；落在边界上时，等价的位置都画。
- 三维及以上只在 Proj. 层画，Slice 层不画。
- 图下的说明文字（现有的 caption）：
  - E 的次数 d ≠ 0：`E has degree 2: drawn as E − 2p₀.`（d = 1 写 `E − p₀`，d = −1 写 `E + p₀`）
  - 有桥：`e₂ is a bridge: in J it is one point.`
  - 两样都有时各占一行；都没有就不显示。
- divisor 不是 J 的依赖，但它变了 J 的画面也要刷新。

## 6. 第一批的测试

- node：新文件 `js/math_workspace_tropical_test.js`：第 2 节的表和不变量（对每个 base）、数据规范化、E 的像和次数、弧长（弧长/边长 对所有边相等，等长重边中间那条除外）、cell 裁剪（各段总长等于整条边在 J 里的长度，端点都在 cell 里）。
- 浏览器：新文件 `js/math_workspace_tropical_ui_test.js`（写法和参数同 `math_workspace_tutorial_toric_ui_test.js` 的 `--viewport`，1280x720 和 390x740）：新建 G → Γ → J → 点一下出现 E → 拖过顶点 → 开关 −、系数到 0 消失 → 改边长 J 跟着变 → All copies / One cell → 导出再导入后引用还在 → 真实按键输入边长草稿。
- 你的沙箱启动不了 Edge，浏览器测试只写不跑，由主会话来跑；写清楚哪些没跑。
- 必须通过：`node js/math_workspace_tropical_test.js`、`math_workspace_slicing_test.js`、`math_workspace_objects_test.js`、`math_workspace_defaults_test.js`、`math_workspace_asset_icons_test.js`、`math_workspace_tutorial_input_test.js`、`calculator_input_drafts_test.js`、`node js/build_math_workspace_native_editors.mjs --check`、`node js/build_math_workspace_topology_presets.mjs --check`。
- `math_workspace.html` 里新增脚本和改动过的脚本用 `?v=20261228-tropical-jacobian-1`。

## 7. 教程（第二批）

新课 id `tropical-jacobian`，标题 `Tropical Jacobian`，独立一张卡片，放在 Tropical 那一课后面。复用现有的帮手：新建对象、画板的带状提示（Knots and links）、打开 Drawing tools、`pairCue` 并排、数字输入。

**Show me the result**

- G（两顶点三条边）、Γ（边长全 1）、J、E = p₁；Γ 在左，J 在右。
- 一句提示：`Drag p₁ along Γ.`
- 窄屏一次只看得到一个画面：显示 Γ，提示 `Drag p₁ along Γ, then open J.`

**Guide me（九步）**

| 步 | 指令 | 完成后 |
|---|---|---|
| 1 | `Click New object, then choose Mosaic Diagram.` → `Set Diagram to Graph.` | `D is a board for a graph. Press Next.` |
| 2 | （打开画板）→ `Draw the highlighted loop in one stroke.` | `One loop. Press Next.` |
| 3 | （打开 Drawing tools）→ `Set Click action to Add junctions.` → `Click both dashed circles.` | `Two vertices on the loop. Press Next.` |
| 4 | `Set Click action to Draw edge.` → `Draw the highlighted edge between them.` | `Now there are 2 independent loops. Press Next.` |
| 5 | `Press Generate Graph.` | `G is the graph you drew. Press Next.` |
| 6 | `Press Create tropical curve.` | `Γ is G with a length on every edge: a metric graph, also called a tropical curve. Press Next.` |
| 7 | `Double-click Γ to open it.` → `Set a length to 2, or try your own.` | `A longer edge is drawn longer. Press Next.` |
| 8 | `Press Create Jacobian.` →（打开 J，和 Γ 并排，用 `pairCue`） | `J is the plane modulo this lattice, so Γ repeats. Press Next.` |
| 9 | `Click Γ to add a point.` → `Drag it to another edge. Watch J.` | `Each edge keeps its colour in J: this is how Γ embeds. ✨` |

- 画的图：默认 5×5 六边形画板上，绕中心格的六格圈；两个顶点是圈上相对的两格；边穿过中心格。已在现有产品上试过可行，状态显示 `1 component, 2 cycles`。
- 第 7 步接受任何一条边、任何不等于 1 的正数。
- 第 9 步：按住新点直接拖过去也算；"another edge" 指走到另一条边上才完成。
- 窄屏第 8、9 步一次只看一个画面：第 9 步拖完后提示 `Open J to see it.`，打开后完成。
- 不讲：− 开关、多个点、次数、cell、基点、桥、"保持长度"（J 里线段的长度不等于边长，不要说 isometric）。
- 所有白色区域都能用；用户走别的正确路径也接受；自然的错误操作给一句提示。遵守教程原则文件。

**测试**：新文件 `js/math_workspace_tutorial_tropical_jacobian_ui_test.js`（参数同 toric 那个：`--viewport`、`--seed`），`math_workspace_tutorial_input_test.js` 加相应的断言。

### 7b. 实现说明（第二批）

**放在哪里**：`knotLessons()` 里面，复用它的画板帮手（`toolCue`、`boardCue`、`boardRing`、`canvas`、`modeControl`、`clickAction`、`clear`、`undoBoard`、`onBoard`、`knotStart`），返回 `[knots, pd, jacobian]`。教程数组里用解构，把 `jacobian` 排在 `tropicalTutorial` 后面。不要复制一份画板代码。

**小的推广**（旧课行为不变）

- `boardRing(…, trace)` 现在写死了 `strokePath`。改成接受一条路径（格子列表）和是否闭合；旧课传 `strokePath`、闭合。
- `toolCue` 的标签表加 `vertex: 'Add junctions'`、`edge: 'Draw edge'`。
- `knotStart` 能带一个后续要求（这里是 `Set Diagram to Graph.`）；不要另写一个新建步骤。
- `refresh` 另外记 G、Γ、J、E 的 key。

**格子**（默认 5×5 板，行列从 1 开始）

- 圈：(3,4) → (4,3) → (4,2) → (3,2) → (2,2) → (2,3) → 回到 (3,4)。
- 两个顶点：(3,2) 和 (3,4)。
- 中间的边：(3,2) → (3,3) → (3,4)。

**每步什么算完成**（用户照自己的意思画也接受）

| 步 | 完成条件 |
|---|---|
| 1 | D 存在，Diagram 是 Graph |
| 2 | 没有 open ends，恰好一个闭合的圈，还没有顶点 |
| 3 | 圈上至少两个顶点 |
| 4 | 连通、没有 open ends、独立的圈在 2 到 8 之间。文字用实际的数：`Now there are N independent loops. Press Next.` |
| 5 | G 引用 D |
| 6 | Γ 引用 G |
| 7 | Γ 的画面看得见，至少一条边长不等于 1，输入框不是半截的草稿 |
| 8 | J 引用 Γ；宽屏 Γ 和 J 并排，窄屏 J 看得见 |
| 9 | E 里有点，并且其中一个点从一条边拖到了另一条边；窄屏拖完再打开 J |

- 第 3、4 步画错：沿用 `openEnds` 和 `Press Clear` / `Press Back to undo.` 的写法。
- 第 4 步在 Add junctions 模式下点错格子：给 `Set Click action to Draw edge.`。
- 第 8 步 N > 2 时把 `the plane` 换成 `N-dimensional space`。
- 第 8 步的顺序：按 `Create Jacobian` → J 没打开就 `openDiagramCue` → `pairCue`。`openPair` 能直接用就用，不能用就把它推广到非 `geometry-view` 的面板，不另写拖标签的提示。
- 第 9 步按下的点是新点时自动出现 E；提示 `Click Γ to add a point.` 只圈 Γ 的图。拖到同一条边上只提示 `Drag it past a vertex, onto another edge.`。

**结果页**：两个面板并排，左 Γ 右 J；E = 第 2 条边中点上的一个点。`Show me how` 只有一步，就是第 9 步的拖动（已经有点，直接 `Drag p₁ to another edge. Watch J.`）。

**文字**：标题 `Tropical Jacobian`；blurb `Draw a graph, give its edges lengths, and see how it sits in its Jacobian.`；resultTitle `Γ in its Jacobian J: every point of Γ has a place in J. ✨`；finishedTitle 沿用默认。

## 8. 验收（主会话）

- 跑第 6、7 节的测试，两个尺寸和几个 seed；共用部分受影响的旧测试（knots、toric 切片、Mosaic ownership）。
- 像新用户一样走一遍，看截图。
- 前后对比图发给用户。不提交。

## 规模估计

产品约 400 行，教程约 120 行，测试另计。明显超出时先想有没有更简单的做法，并在报告里写明。

## 第二批产品操作核对（在教程外实测）

- Draw edge 模式下，单击顶点不会连边。从一个顶点拖到另一个顶点才会连边，状态从 1 个圈变为 2 个圈。
- Generate Graph 打开 G 的画面和修改面板。Create tropical curve 新建 Γ，并在右侧打开它的 Modify。Create Jacobian 只新建资产，需用户自己打开。
- 打开 Γ 只显示画面；边长在右侧的 Γ · Modify 里改，画面同时更新。
- 宽屏把标签拖到另一个窗格可并排查看。按住边上刚放的点直接拖到另一条边，E 也会随之更新。

## 第二批验收时的改动（保留）

- 原来第 7 步要绕七次操作（打开 Assets、右键 Γ、选 Modify、来回切标签）。改产品而不是加提示：Create tropical curve 直接在右侧打开 Γ · Modify，第 7 步剩三次操作。
- 第 6 步完成时圈出三行边长，不再圈按钮；第 5 步只圈图本身，不圈整块工具栏。
- 第 7 步整行边长都亮，颜色方块和 e₁ 等名字看得清。

## 试用意见（只记录，待用户决定，未改代码）

1. 用户先多点了几个点再拖：E 是所有点之和，在 J 里离开 Γ，完成文字 `Each edge keeps its colour in J: this is how Γ embeds. ✨` 对不上画面。同一个点点两次（`2p₁`）也一样。截图：`implement_plan/ui_review_screens/2026-12-28-tropical-jacobian/many-points.png`。
   - 方案 A：E 不是单独一个系数为 1 的点时（−p₁ 也不在 Γ 上），把它的每个点也画到 J 的中央那份 Γ 上（小空心点，不加标签）；完成文字此时换成 `Each point of E lies on Γ in J, and E is their sum. ✨`。
   - 方案 B：只换文字：`With several points, E is their sum in J, so it can leave Γ. ✨`。
   - 方案 C（用户提出，2026-12-28；倾向它，等确认）：不改产品，点明这是 Abel–Jacobi，多出来的点是平移，建议回到一个点。
     - 一个点：`Each edge keeps its colour in J: this is the Abel–Jacobi map of Γ. ✨`（用 map 不用 embedding：桥会缩成一点）。
     - 多个点（含 `2p₁`）：`Extra points translate E off Γ. Press Back to use just one.`；`Back` 用现成的 `retry`，回到这一步开头；`Done` / `Next` 照样能按。
     - 结果页上先多点了再按 Show me how：用现成的 `Reset to bring back the example.` 和 `Reset` 按钮。
     - 不写「E 沿 Γ 的平移走」：拖系数 2 的点时 E 走两倍远，不是平移。
   - 方案 D（用户提出，2026-12-28；2026-12-28 已确认并改好）：多个点时说明 J 的点对应什么 divisor、这里是哪一个。草图：同目录 `divisor-text.png`。
     - 一个系数为 1 的点：`Each edge keeps its colour in J: this is the Abel–Jacobi map p ↦ p − p₀. ✨`
     - 其余情况：`Points of J are divisor classes of degree 0. E marks p₁ + p₂ + 2p₃ + p₄ − 5p₀.`，公式按用户的 E 写；次数 0 时没有 p₀ 项。
     - 不再要平移的说法，也不提示 Back / Reset。公式整条排版（`splitTutorialMath` 现在只认 `p₁`）。已在临时副本里试过 1280x720 和 390x740。
   - 四种方案都把多个点时的指令换成 `Drag a point to another edge.`（现在是 `it` 或 `p₁`）。
2. 顺带看到：点靠近边的末端时，`p₁` 的标签会压在边上。

3. 用户（2026-12-28，附 Γ 的截图）：Tropical curve 的图太丑，按 Graph 的画法改；Tropical curve 不应该是单独一类 asset；Graph 只有是 dual graph 时才能用 view，否则只展示图本身；允许在图上加数字点，就是带额外信息的 graph。Graph 的画法可以按边长适当放长或缩短，不用大幅改动。
   - 这推翻了第一批的「新对象 Γ」和「按长度来画」。
   - 截图里还有一处错误：拖动顶点以后，长边会弯出画面，边上的点看不到（`drawing()` 不重新缩放）；另外 `side` 的判断和缩放有关，600 个随机图里有 4 个一打开就超出画面。改用 Graph 的画法以后这段代码整个删掉，不单独修。

### 第三批方案：Γ 和 E 并进 Graph（第三稿，用户 2026-12-28 已确认；实现规格见 `2026-12-28-graph-metric-impl.md`）

草图：`implement_plan/ui_review_screens/2026-12-28-picture-style/graph.png`。
第二稿按用户 2026-12-28 的意见改：边长数字只在勾上 `Metric graph` 时出现，默认 1；边不上彩色（「太花里胡哨」）。第三稿：不用橙色，配色参照 Σ | P。

**对象**：去掉 `tropical-curve` 和 `divisor` 两类。Graph 的数据加 `dual`、`metric`、`lengths`（默认 1）、`base`、`points`。J 直接引用 Graph，依赖变成 D → G → J。每个 Graph 只有一组点，仍叫 E。

**`G · Modify` 两个勾选框**，互不影响：
- `Dual graph`：勾上才有顶点的 genus 数字和 view（graph / RS / alg curve）。Mosaic 生成的图不勾；M_g,n 等预设勾上；旧文件里没有这一项的按勾上处理，内容不丢。
- `Metric graph`：默认不勾。勾上才出现图上的边长数字、数字点、p₀ 和下方的 `E = …`，以及 Modify 里的边长、Base point 和 `Create Jacobian`。去掉勾只是藏起来，数据留着。
- 都不勾：只有图。

**图**（`dual-graph-view`，不再有 `tropical-curve-view`）
- 用现有的 Force 布局，打开时先算好再显示（现在独立的图打开时所有顶点排成一条直线，要按 Compute layout 才散开）。
- 弹簧长度乘以 `clamp(sqrt(边长 / 平均边长), 0.6, 1.8)`，其余常数不动。
- 颜色、线宽和字体按 `2026-12-28-picture-style.md`：图和 J 里的曲线用青绿 `#2f7d70`，数字点和 E 用蓝 `#4f73c6`，不用橙色；open ends 是同色细线，不再是红线粉点。
- 点是蓝色小圆点，旁边只写 p₁、p₂，不写系数（用户：「数字点为啥要把数字放里面？」）。图下方一行 `E = [1] p₁ + [2] p₂ + [−1] p₃`，系数是输入框，可以直接改；改成 0 就去掉这个点。点边加点（系数 1），沿边拖动。
- 去掉 `Click adds + −` 开关（用户 2026-12-28 已确认）：改系数以后用不着它。单击已有的点不再改系数。
- 在 Modify 里点进某条边长的输入框时，图上那条边加粗（颜色去掉以后靠它认出是哪条边）。
- layout 那一排收进 Display options。

**教程**：仍是九步。
- 第 6 步 `Press Create tropical curve.` 换成 `Tick Metric graph.`，完成后 `Every edge has a length now: a metric graph, also called a tropical curve. Press Next.`
- 其余文字里 Γ 换成 G。
- 第 9 步一个点时的文字不能再说颜色，改成 `E follows p₁ along G in J: this is the Abel–Jacobi map p ↦ p − p₀. ✨`；多个点时的文字不变。

**代码**：删 `math_workspace_tropical_ui.js` 的画图部分和两类 asset 的登记；在 Graph 的画布里加边长和点。`math_workspace_tropical.js` 的计算不动，只去掉调色板。

## 第四批意见（只记录，谈完再改）

1. 用户：divisor 一般叫 D，E 是椭圆曲线（elliptic curve）。原来用 E 只是因为 Mosaic Diagram 的默认名字已经是 D。
   已同意（等用户提完一起改）：divisor 改叫 D（图下的 `D = …`、J 里的标签和说明、教程文字）；Mosaic Diagram 的默认名字改成 M，
   扭结、PD 码、Tropical Jacobian 三篇教程里的 D 跟着改；已有对象的名字不动。
2. Meromorphic function 的图标（现在是 ○×，`js/math_workspace_asset_icons.js` 的 `generic.meromorphic`）改成 |Γ(z)| 的简笔画。
   用户觉得第一张草图的 B（平面上两个平顶尖峰）最像。沿 B 改的两版（viewBox 48，线宽 1.8 / 1.7，尖峰内部填背景色）：
   平面 `M1.5 43 L12 26.5 H46.5 L36 43 Z`；
   G（推荐）`M10.5 36 C14.5 36 15.5 27 16.2 11 H18.2 C18.9 27 20 35 23.5 35 C27 35 27.8 24 28.6 5 H32.4 C33.2 24 34 34 38.5 34`；
   H `M9 36 C12.5 36 13.5 28 14.1 12 H15.9 C16.5 28 17.5 35 20.8 35 C24 35 24.8 25 25.5 6 H28.7 C29.4 25 30.3 34 33.8 34 C37.5 34 39.5 27 41 16`。
   用户：一粗一细、两个峰脚叠在一起更有立体感；也不一定要用图，可以用符号；让 GPT 也给推荐。
   J（选定，线宽 1.8）平面同上，先画后峰 `M18.5 34 C24 33.2 25.5 23 26.4 4.5 H30.6 C31.5 23 33 33.2 38.5 34`，
   再画前峰 `M9 38 C14 37.4 15.3 29 16 13.5 H18 C18.7 29 20 37.4 25 38`，两峰都填背景色。符号候选：1/z、g/h、ℳ。
   已定：用 J（等用户提完一起改）。只换图标，和零点极点那个会话的教程改动错开做。
3. `−L′(E,s)/L(E,s)` 在图标下面会被截掉一截（零点极点会话报告的）。它建议放不下时自动缩小字号；待用户决定。

第 1、2 条已在 2026-12-29 改好（主会话直接改）：默认名 M、divisor 显示为 D、图标 J 画在 `objectTypeIcon`（40 格坐标，被挡住的线直接断开，不靠背景色）。教程内部的键 `keys.D` 同时改成 `keys.M`。

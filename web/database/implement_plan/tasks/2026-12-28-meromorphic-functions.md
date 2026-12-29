# 亚纯函数：零点、极点、留数、展开（讨论记录）

状态：用户已同意开始做（2026-12-28 下午）。规格见文件末尾「实现规格」。不提交。

## 用户原话（2026-12-28）

> 另外一个教程我希望能独立地做：标出每个meromorphic function的零点极点，极点的留数，以及这些特殊点附近的meromorphic expansion. 这是为了辅助理解https://grh-notes.ramified.workers.dev/中的zeta function, L function以及它们诱导的一些辅助函数，比如-\frac{L'(E,s)}{L(E,s)}；你觉得产品可以做到多么general?之前整理的部分材料在这：https://github.com/ramified/personal_handwritten_collection/blob/main/sketch_of_lectures/number_theory/partial%20conclusion%20on%20L-functions.pdf

第二条（同日）：

> 我在想可能zeta函数的零点位置可以记为\rho_i?用户不太需要太多的数值计算，主要是形式计算

## 已定

- 以形式计算为主。非平凡零点记成 ρ_i，重数记成 m_i；γ、ln 2π、c_E 这类常数保留符号。
- 第一版不做数值计算，ρ_i 画示意位置（用户：“可以，第一版不做数值计算，ρ_i 画示意位置”）。
- 第一版的基本函数取七种：有理函数、x^s、Γ、ζ、L(s,χ)、L(E,s)、ζ_K（用户：“可以”）。有限域上的 ζ(X,s) 不做：读过的笔记章节没有用到它的零极点（只在 PDF 第 1 页列出），而且它的零极点按 2πi/ln q 成族重复，要另写一种表。
- 原料 E、K、χ 都用 asset，公式按名字引用；没有就自动建一个隐藏的默认对象（用户：“可以”）。
  - E：现有的 Curve，亏格 1 时默认名字已经是 E（`js/math_workspace.js:1274`）。不新建类型。s=1 处的阶 r 是 L(E,s) 的符号，不存进 E。Curve 没有记录基域，这里默认 E/ℚ。
  - K：现有的数域 asset。二次域的 (r1, r2) 在本地算出，其他数域从 LMFDB 查；查不到时保留符号 r1, r2。
  - χ：新建。用户：“χ是不是可以取LMFDB中的Dirichlet characters啊？可以直接查，不过我猜小的character都可以本地算的”。做法：用 LMFDB 的编号（Conrey 编号，如 4.3）指定，取值、导子、阶、奇偶全部在本地算，不查网络。这取代了先前"只选偶或奇"的做法。
  - χ 只收原特征（primitive character；用户：“麻烦的话可以 只收原特征”）。非原特征的 L 函数多出因子 1 − χ*(p)p^{−s}，它的零点在 Re s = 0 上按 2πi/ln p 成族重复，和不做的 ζ(X,s) 是同一种情况。输入非原特征时给一句提示，指出对应的原特征（例：12.5 来自 3.2，L(s,12.5) = L(s,3.2)·(1 + 2^{−s})）。模 1 的特征就是 ζ。
  - 用户熟悉 primitive character，只是不熟悉中文说法"原特征"。产品和教程是英文，直接写 primitive；和用户讨论时附英文。
- 公式里可以引用另一个函数：先写 f = L(E,s)，再写 g = −f′/f；改 f 时 g 跟着变。直接写 −L′(E,s)/L(E,s) 也可以（用户：“可以”）。
- ρ_i 画在 critical line 上（ζ、ζ_K、L(s,χ) 是 Re s = 1/2，L(E,s) 是 Re s = 1；用户：“可以”）。留数公式不用到它。以后可以考虑让用户把 ρ_i 拖离这条线，functional equation 的配对点 1−ρ̄ 跟着出现；第一版不做。
- 教程独立，不接在别的教程后面。
- 要显示：零点、极点、极点的留数、这些点附近的展开。

## 2026-12-28 出门前的决定（“问清楚重要部分就可以开始做了”）

- **可以开始做。** 用户选“直接接着改”：现在就在共用文件里往下加，不等 toric 提交。之前“先确认 toric 已提交”的限制由此取消。仍然不提交、不切分支。
  动手前的未提交改动备份在共享笔记文件夹的 `before-meromorphic/`（patch 和整份文件），以后要分开提交时用。
- 新建一个小视图画 s 平面，下方显示选中点的阶、留数和展开（用户：“可以”）。
- 教程主线先 ζ(s)：建 f = ζ(s)，看 s = 1 的极点和 ρ₁；再建 g = −f′/f，f 的零点和极点都变成 g 的一阶极点，留数是阶的相反数。附加两小课：L(E,s) 在 s = 1 的阶 r；乘上 x^s/s 后留数变成 −m₁x^ρ₁/ρ₁。
- 零点可能重合时用 m_χ(ρ) 这样的符号，可以是 0（用户勾选）。
- 不单独做 Ψ(x) 表：乘上 x^s/s 后，每个极点的留数就是那一项（用户勾选）。
- **“运算 + − · / ′ 平移”没有勾选**，所以第一版只做已经同意的公式用得到的运算：负号、·、/、′、整数次幂，以及有理函数里的 + −。两个非有理函数相加（例如 H_1）和平移（ζ(1+z)）先不做。

## 材料里实际出现的函数

两份材料都读到了。PDF 是手写稿，没有文字层，按页面图片读。网站只读了和 L 函数有关的章节。

| 函数 | 位置（笔记 tag 或 PDF 页） | 需要看什么 |
|---|---|---|
| ζ(s) | JA25, PDF 1 | s=1 单极点；零点 −2n 与 ρ |
| −ζ′/ζ | JA28, 8JV3 | s=1 处 1/(s−1) − γ + …；m 阶零点处 −m/(s−ρ) |
| −(ζ′/ζ)·x^s/s，−(ζ′/ζ)·x^s/(s(s−1)) | JA2D 的表 | 每个极点的留数就是 Ψ(x)、R(x) 里的一项；后者在 s=1 是二阶极点 |
| H_1(s) = −(ζ′/ζ)/(s(s−1)) − 1/(s−1)² + (1+γ)/(s−1) | 8JS6, 8JN4, 8JTA | s=1 处极点抵消；ρ 处留数 −m/(ρ(ρ−1))；A_k(z) 是普通点 z 处的 Taylor 系数，由最近的极点控制 |
| −ζ′(1+z)/ζ(1+z)·Ŵ(z)e^{zt} | RH34 | 平移后的极点 |
| L(s,χ)，−L′/L(s,χ)，H_χ，加权和 𝓗_ψ | 8JUS, 8JS6, 8JN4 | 零点；b_χ = L′(1,χ)/L(1,χ)；非原特征多出 Re s = 0 上的零点 |
| Λ(s,χ) = (f/π)^{(s+a)/2} Γ((s+a)/2) L(s,χ) | 8JR6, PDF 3 | Γ 的极点抵消平凡零点 |
| ζ_K(s) | RH2K, RH2M, RH2N, BD4W, PDF 1, 3 | s=1 留数 κ；s=0 处的阶 r1+r2−1 与首项；ζ_{Q(i)} = ζ·L(χ_4) |
| L(E,s)，Λ(E,s) | BD4T, BD4U, BD4V, BD4Z, BD52 | s=1 处的阶 r 与首项；平凡零点 0, −1, −2, … |
| −L′(E,s)/L(E,s)，再乘 x^s/s 或 x^s/(s−1)² | HW37, HW3B, HW3C 的表, BD59 | r/(s−1) + c_E + c_1(s−1) + …；二者相乘后 s=1 是三阶极点 |
| L(E/K,s) = L(E,s)·L(E^χ,s) | GQ2C | s=1 处的导数 |
| Hasse–Weil ζ(X,s)，X/F_q | PDF 1 | q^{−s} 的有理函数，零极点有周期 2πi/ln q |
| 一般的 Σ a_n/n^s | PDF 1 | 只在半平面内有定义 |
| Hecke, Artin, 自守, Langlands L(s,π,r) | PDF 1, 2 | 只列了名字 |

最集中的两处是 JA2D 和 HW3C 的表："极点 → 展开式里的一项"。

PDF 第 3 页贴入的文字有两处笔误：odd 应为 χ(−1) = −1（现在 odd、even 都写成 1）；函数方程里的 k^{1/2} 应为 m^{1/2}。

## 产品现状（只读代码核实）

- 没有亚纯函数、Dirichlet 特征、带方程的椭圆曲线、Γ 或 ζ 的数值计算。搜到的 "zeta"、"residue" 都是别的意思（希腊字母、分圆域、模 p 剩余）。
- 公式输入：`js/math_workspace_slicing.js` 的 `parseCharacter` 和 `js/math_workspace_objects.js` 的 character 面板最接近（文字公式、保留草稿、引用别的 asset）。它只认 V、M、S、Λ，解析器要新写，输入框的做法可以照用。
- 有理函数：Number 已经能精确存 ℚ(t) 里的元素并化简（`js/math_workspace_numbers_ui_test.js:53`），但没有零极点或展开。
- `formula` 对象是实方程和不等式，不是复函数。
- 复数加减乘除和多项式求根：`js/higher_dimensional_slice_explorer.js:2461` 起，是内部函数，没有导出。
- 平面图：现有几何视图能画点和平面对象，但每张图都绑定坐标系和投影/切片。小的独立视图有先例：`knot-view`（`js/math_workspace_objects.js:233`，由 `js/math_workspace_topology_ui.js` 画）。
- 数域已有 asset，`place_ramification_engine.js` 能分解素数。
- LMFDB 代理（`cloudflare/lmfdb-proxy.worker.js`）只支持数域查询，不支持椭圆曲线或 L 函数。

## 能做到多 general

### 两个问题要分开

1. **某一点附近的展开。** 每个函数在该点存成截断的 Laurent 级数。加、减、乘、除、求导、平移都直接在级数上算，所以由基本函数组合出来的 f 在任何一点都有展开，阶和留数从展开里读出。
2. **零点和极点在哪里。**
   - 乘、除、平移：由原料的零极点直接得到，ord 相加减。
   - f′/f：极点就是 f 的零点和极点，全是单极点，留数等于 ord f（精确的整数）。
   - 加法：极点在各项极点的并集里，是否抵消由展开判断（例：H_1 在 s=1）。
   - 加法和求导以后的**零点**：不能从原料的表得到。有理函数可以直接解方程；其他函数只能数值搜索，第一版不做。

### 三层（按形式计算）

每个基本函数带一张"特殊点表"：点、阶、展开的前几项，系数是符号。组合出来的函数由表算出。

| 层 | 函数 | 说明 |
|---|---|---|
| 完全形式计算 | 有理函数；e^{as+b}、x^s；Γ(as+b)；ζ；L(s,χ)；L(E,s)；**任意**数域的 ζ_K；有限域上的 ζ(X,s) | 用 +、−、·、/、′、平移组合；阶、留数、展开都是符号式 |
| 先写明数据才能算 | 一般 Hecke、Artin、自守 L | 需要写明极点、Γ 因子（决定平凡零点）；高维 Artin 没有极点是猜想 |
| 不做 | 任意 Σ a_n/n^s | 没有延拓，谈不上零极点 |

特殊点表的内容：

- ζ：s=1 单极点，1/(s−1) + γ + …；−2n 单零点；ρ_i 阶 m_i；ζ′/ζ(0) = ln 2π。
- L(s,χ)，χ 原特征且 χ ≠ 1：没有极点；平凡零点由 χ(−1) 决定；ρ_i 阶 m_i。
- ζ_K：s=1 单极点，留数 κ；0 处阶 r1+r2−1，−2n 处阶 r1+r2，−(2n−1) 处阶 r2；ρ_i 阶 m_i。
- L(E,s)：s=1 处阶 r，L′/L = r/(s−1) + c_E + c_1(s−1) + …；0, −1, −2, … 单零点；ρ_i 阶 m_i。
- Γ(s)：−n 处单极点，留数 (−1)^n/n!。

形式计算给不出的：和或导数的**零点**。例如 f′/f 的极点由 f 的表得到，但它的零点是 f′ = 0 而 f ≠ 0 的点，不在 f 的表里。有理函数除外。界面上只标极点，并写明零点未确定。

### 形式计算实测（草稿，不在项目里）

用 `js/matrix_calculator.js` 的 `RationalFunctionScalar`（多变量有理函数，精确判零）做系数。JA2D 和 HW3C 两张表共 8 行、16 个留数，全部一致。例子（省去因子 x^{s0}，X = ln x）：

| 函数 | 点 | 算出的留数 |
|---|---|---|
| −(ζ′/ζ)·x^s/(s(s−1)) | 1（二阶极点） | X − 1 − γ |
| 同上 | ρ_i | −m_i/(ρ_i² − ρ_i) |
| 同上 | −2n | −1/(2n(2n+1)) |
| H_1 | 1 | 没有极点，精确抵消 |
| −(L′/L)(E,s)·x^s/(s−1)² | 1（三阶极点） | −(r/2)X² − c_E X − c_1 |
| 同上 | ρ_i | −m_i/(ρ_i − 1)² |

现成的类结果正确但太慢：4 个符号的一个点要 7.5 秒，8 个符号超过 60 秒没有算完。正式版要写一个小的多项式系数类（分母只会是已知的几个因子，不需要一般的 gcd）。

脚本：共享笔记夹 `meromorphic-prototype/formal.js`。

### Dirichlet 特征实测（草稿，不在项目里）

- 5.2、7.3、12.11、16.3 的导子、阶、奇偶和取值与 LMFDB 页面一致。
- 模 N ≤ 120 的原特征共 2658 个，每个 N 的个数都与公式一致，全部算完约 20 毫秒。
- PDF 第 3 页 Q(ζ₁₂) 的三个非平凡特征：χ₂ = 3.2，χ₃ = 4.3，χ₄ = 12.11。
- 核心代码约 20 行。脚本：共享笔记夹 `meromorphic-prototype/dirichlet.js`。

### 数值计算实测（备用；第一版不做）

ζ、L(s,χ)、L(E,s) 可以共用一个引擎：Λ(s) = 沿一条旋转射线的积分，积分点上的 theta 函数或模形式只算一次，之后任何 s 的值和 Taylor 系数都是一个有限和。

| 检查 | 算出 | 对照 |
|---|---|---|
| ζ 在 1 | 1/(s−1) + 0.577216 + 0.072816(s−1) | 标准值 |
| −ζ′/ζ 在 0 | −1.837877 | −ln 2π |
| H_1 | s=1 处无极点；第一个 ρ 处留数的绝对值 0.00499898883 | 1/\|ρ\|²，差约 4·10⁻¹³ |
| L(E,1)，y²=x³−x | 0.655514 | 笔记 0.65551 |
| L′/L 在 1，y²+y=x³−x | 1/(s−1) + 0.609634 − 1.265716(s−1) | 笔记 0.6096, −1.2657 |
| s=1 处的阶，N = 32, 37, 389, 5077 | 0, 1, 2, 3 | 笔记 0, 1, 2, 3 |
| κ(Q(ζ₁₂)) = ∏ L(1,χ) | 0.36105148 | PDF 0.3610515 |
| ζ，0 < Im < 50 | 10 个零点，辐角原理 10 | 一致 |
| L(χ_4)，0 < Im < 50 | 20 个，辐角原理 20 | 一致 |
| L(E37,s)，0 < Im < 30 | 23 个，辐角原理 23（s=1 处的不计） | 一致 |

- 零点离临界线的数值误差：上面三种情形不超过约 10⁻⁸。
- 找零点加核对个数：每个函数约 0.2–0.3 秒。准备数据：ζ 和 χ 几毫秒，四条曲线合计 0.4 秒。
- 每点约 0.09 毫秒（含 8 个系数）。40 万像素的底色图要半分钟以上，要底色就得降低分辨率或另外优化；只画标记没有问题。
- 已知弱点：重零点附近 Newton 会散成几个假零点（N=5077 在 s=1）。做法是先在中心用展开读阶，再在别处搜索。辐角原理的步长对 ζ 太粗（一步 3.09，接近 π），正式版要加密。
- 高度越大误差越大，窗口要有上限。

原型：共享笔记夹 `meromorphic-prototype/`（`p.js` 引擎，`run.js` 检查）。

### 外部数据

形式计算不需要零点表、LMFDB、导子或 a_p。

## 推荐

- 一种对象：用公式写的 f(s)，和 character 一样，公式就是对象本身。
- 基本函数取已定的七种；运算为 +、−、·、/、′ 和平移。形式计算下，多一个基本函数只是多一张特殊点表，不必先只做 ζ。
- 图上画标记：零点、极点、ρ_i；点一个标记看阶、留数、展开。
- 代码量粗估 550 行左右（符号系数和级数约 150，特殊点表约 50，公式解析约 150，界面约 200），不含测试和教程。

---

# 实现规格

共用约束（A、B、C 都适用）：

- 只在这个文件夹里改。不提交、不 stash、不切分支。`go.html`、`js/go_test.js`、`2026-12-27-go-online.md*` 是用户自己的改动，不碰。
- 全部在这个文件夹里做，起点是 `2f7a807`（toric 已由用户提交）。另一个会话在自己的副本里做 tropical Jacobian，也从 `2f7a807` 开始，之后由那边合并。两边都会在同样的表里加新种类：**只加行，不重排、不格式化旧代码**，改动集中，方便合并。
- 不碰 `implement_plan/tasks/2026-12-28-tropical-jacobian.md`、`2026-12-28-small-issues.md`。
- 不碰 `higher_dimensional_slice_explorer.js`、`js/math_workspace/build`、native bundle；不需要重新构建。不碰 `archive/`。
- 代码尽量小，用一般规则，不为个别情形写代码。界面文字只用英文，用现有的 CSS 类和变量，不加新的视觉样式。
- 数学判断必须准确；不能确定的就说不能确定，不猜。

## A. 计算（纯函数，不碰 DOM，只加新文件）

新文件 `js/meromorphic_functions.js`（UMD，全局名 `MeromorphicFunctions`，Node 可以 require）和 `js/meromorphic_functions_test.js`。
目标约 300 行以内（不含测试）。

### A1. 语法

`parse(text)` 返回语法树和其中用到的名字（种类、名字、在原文中的位置）；出错时抛出一句英文。

- 变量 `s`；整数和分数；`+ − · * / ^整数 ′ ( )`；`x^s`。
- `ζ(s)`、`ζ_K(s)`、`Γ(s)`、`L(E,s)`（名字在前 = 椭圆曲线）、`L(s,χ)`（名字在后 = Dirichlet character）。
- 其他名字是另一个函数的引用：`f`、`f(s)`、`f′`、`f′(s)`、`f″`。名字可以带下标（`f₂`、`χ₂`、`f_2`）。
- 撇号：`'`、`’`、`′` 都收，`″` 是两次；减号 `-`、`−`、`–` 都收；`zeta`、`Gamma`、`chi` 等同 ζ、Γ、χ。
- 相邻表示乘。`/` 后面紧跟没有括号的相邻乘法（如 `x^s/s(s−1)`）有歧义，报错并说明要加括号。
- 自变量只能是 `s`：`ζ(s+1)`、`ζ(2s)` 报错 "Only the variable s is supported here."。
- `+ −` 只在两边都是有理函数时可以用（前面的负号总可以）；否则 "Sums are available only for rational functions."。
- 有理函数的零点和极点必须是有理数，否则一句话说明。

### A2. 局部展开

核心数据：函数在一点 s₀ 附近写成 `lead · t^order · (w₀ + w₁t + …)`，t = s − s₀。
- `order` 是整数加上非负符号的整系数组合；`lead` 是符号的单项式（指数可负）；`w_k` 是符号的多项式，系数是有理数，单项式的指数可负。
- 乘：order 相加，lead 相乘，w 卷积。除以 g：只允许 g 的零点已知（见下），这时 w₀ = 1，用递推求倒数，不需要多项式除法。
- 求导：`w_k ↦ (order+k)·w_k`，order 减 1。
- 两边都是有理函数时直接用有理函数精确计算。
- 只算需要的项数。每个公式的全部点一共应在 50 ms 左右。

基本函数在每个有理点和每个 ρ_i 都要有展开。**每个数都要核对；下面是要用的事实：**

| 函数 | 点 | 阶与系数 |
|---|---|---|
| ζ | 1 | −1；`1/t + γ − γ₁t + γ₂t²/2 − …`（Stieltjes） |
| ζ | −2n | 1；系数 `ζ^{(k)}(−2n)/k!` |
| ζ | 0 | 值 −1/2，`ζ′(0) = −½ ln 2π`，更高阶用符号 |
| L(s,χ)，χ primitive、模 > 1 | 偶：0, −2, −4, …；奇：−1, −3, … | 1；没有极点；1 处的值 L(1,χ) ≠ 0 |
| L(E,s)，E/ℚ | 1 | 阶是符号 r ≥ 0；`L′/L = r/t + c_E + c_{E,1}t + …` |
| L(E,s) | 0, −1, −2, … | 1；没有极点 |
| ζ_K，signature (r₁, r₂) | 1 | −1；留数 κ_K，`ζ_K′/ζ_K = −1/t + γ_K + …` |
| ζ_K | 0 | r₁+r₂−1；首项系数 −h_K R_K / w_K |
| ζ_K | −2n | r₁+r₂ |
| ζ_K | −(2n−1) | r₂ |
| Γ | −n (n ≥ 0) | −1；`Γ(1+t) = exp(−γt + Σ_{k≥2} ζ(k)(−t)^k/k)` 和 Γ(s+1) = sΓ(s) |
| x^s | 任意 | `x^{s₀} · Σ (ln x)^k t^k / k!` |

- 其他有理点：阶为 0，系数用 `F(s₀)`、`F′(s₀)`、… 这样的符号，除非那一点在 L 函数的临界带内而该函数在那里是否为 0 不知道：这时阶是符号 `m_F(s₀) ≥ 0`。带内已知：ζ 在 (0,1) 的实点不为 0。临界带：ζ、L(s,χ)、ζ_K 是 0 < Re s < 1；L(E,s) 是 1/2 < Re s < 3/2。
- 在数字点上，阶是已知整数 o 时，系数用导数符号 `F^{(o+k)}(s₀)/(o+k)!`；阶是符号时，用对数导数的系数作符号（和 c_E 同一个递推 `k·u_k = Σ_{j=1..k} c_{j−1}u_{k−j}`）。
- **非平凡零点 ρ_i**：公式里只有一个带非平凡零点的函数时，它在 ρ_i 的阶是 m_i ≥ 1。有几个时，ρ_i 取遍它们全部非平凡零点的并集，F 在 ρ_i 的阶写成 `m_F(ρ_i)`，可以是 0，总和 ≥ 1（例：ζ(s)·L(s,χ) 在 ρ_i 的阶是 m_ζ(ρ_i) + m_χ(ρ_i)）。不假设两个函数的零点不同。这和笔记的写法一致。
  F 在 ρ_i 的首项系数用符号 a_i（多个函数时 a_F(ρ_i)），对数导数的系数用 b_i 一类的符号。s = ρ_i 处的有理函数用 ρ_i − c 的幂，不展开。
  每条临界线取 i 的三个值；不同临界线（1/2 和 1）混用时编号接着排（ρ₁–ρ₃ 在 1/2，ρ₄–ρ₆ 在 1）。
- 函数引用 f：把 f 的语法树代入，和直接写出来的结果一样。

### A3. 结果

`analyze(tree, environment)`，environment 给出每个名字对应的东西：椭圆曲线 `{tex}`；数域 `{tex, r1, r2}`；character `{tex, even, real}`；函数 `{tex, tree, environment}`。返回：

- `points`：标出的点。有理点取公式里基本函数的特殊点和有理函数的零极点；平凡零点和 Γ 的极点向左画到 −4，若有更靠左的有理零极点就画到那里，并给一个标志说明左边还有。每个点有：
  - 稳定的 `key`（如 `1`、`-2`、`rho1`），位置的 TeX 和可读文字；
  - `kind`：`zero` / `pole` / `mixed`（阶如 r − 2，符号不定）；阶为 0 且可去的点不列出；
  - 阶、留数（阶是整数的极点才有；阶是符号时说明取决于哪个符号）、展开式的 TeX；
  - 首项系数可能为 0 时的条件，例如 −L′/L(E,s) 在 s = 1：留数 −r，条件 `r ≠ 0`。
- 展开式：主要部分全部写出，再写到常数项（零点写首项和下一项），然后 `O(…)`。碰到 a_i、b_i 这类没有名字的常数，在主要部分之后就停，写 O(…)。例：−ζ′/ζ 在 ρ₁ 是 `−m₁/(s−ρ₁) + O(1)`；ζ 在 ρ₁ 是 `a₁(s−ρ₁)^{m₁} + O(…)`。主要部分里必须出现 b_i 或 c_E 时照写，并在 `where` 里给出定义式。
- `zerosComplete`：全部零点是否已知。基本函数、它们的积、商、整数次幂以及有理函数是；求导以后不是。f′/f 的极点全部已知，零点不全已知。
- 除以零点不全已知的函数（如 1/ζ′）：极点没法确定，报错一句，例如 "The poles are not determined, because the zeros of ζ′ are not known."。
- `lines`：要画的临界带和临界线；`symmetric`：非平凡零点是否关于实轴对称（ζ、ζ_K、L(E,s)、实的 χ 是；复的 χ 不是；有任何一个不对称就算不对称）。

TeX 要自然：`\frac{m_1x^{\rho_1}}{\rho_1}`，不要 `1\cdot`、`+-`、`^1`；另外给一个不用 TeX 的可读文字，供 aria-label 和没有 MathJax 时用。

### A4. Dirichlet character 和数域

- `character(q, n)`（Conrey/LMFDB 编号）：导子、阶、奇偶、是否实、是否 primitive，以及它由哪个 primitive character 诱导（编号）。参考算法：`C:\Users\bbh8149\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\side-session-notes\local_98f501b0-04a7-490b-aa6a-346154e695f7\meromorphic-prototype\dirichlet.js`（已对过 LMFDB），改写时用整数运算代替浮点角度。模数上限 1000。
- `signature(coefficients)`：整系数多项式（2–8 次，无重根）的 (r₁, r₂)，用 Sturm 序列和 BigInt 精确计算，不查网络。

### A5. 测试（`node js/meromorphic_functions_test.js`）

至少核对下面这些（ℓ = ln x）。除了 TeX，也把符号代入数值，和直接对展开式做的数值计算比较，防止格式对而数学错。

| 公式 | 点 → 结果 |
|---|---|
| ζ(s) | 1: `1/(s−1)+γ+O(s−1)`；−2, −4: 一阶零点；ρ_i: m_i 阶零点 |
| −ζ′(s)/ζ(s) | 1: 留数 1，常数项 −γ；−2: 留数 −1；ρ_i: 留数 −m_i；`zerosComplete` 为假 |
| −ζ′/ζ·x^s/s | 1: x；0: −ln 2π；ρ_i: −m_i x^{ρ_i}/ρ_i；−2: x^{−2}/2；−4: x^{−4}/4 |
| −ζ′/ζ·x^s/(s(s−1)) | 1: 二阶，留数 x(ℓ−1−γ)；0: ln 2π；ρ_i: −m_i x^{ρ_i}/(ρ_i(ρ_i−1))；−2: −x^{−2}/6 |
| −L′(E,s)/L(E,s) | 1: 留数 −r，常数项 −c_E，条件 r ≠ 0；0, −1, −2: 留数 −1 |
| L′(E,s)/L(E,s)·x^s/(s−1)² | 1: 三阶，留数 x(rℓ²/2 + c_E ℓ + c_{E,1})；0: 1；−1: x^{−1}/4；−2: x^{−2}/9；ρ_i: m_i x^{ρ_i}/(ρ_i−1)² |
| L′(E,s)/L(E,s)·x^s/s | 1: r x；0: 二阶，留数 ℓ + L″(E,0)/(2L′(E,0)) |
| Γ(s) | −n: 留数 (−1)^n/n!；−1 处常数项 γ−1 |
| ζ(s)·Γ(s) | 0: 留数 −1/2；−2: 不列出（抵消）；−1: 留数 −ζ(−1) |
| L(s,χ) | 4.3 奇；12.11 偶；5.2 奇且不实，非平凡零点不关于实轴对称 |
| ζ(s)·L(s,χ) 和它的 −g′/g | ρ_i: 阶 m_ζ(ρ_i)+m_χ(ρ_i)，留数是它的相反数 |
| ζ_K，K=ℚ(i)、ℚ(√2) | (0,1)：0 处不为 0，−1、−2 一阶；(2,0)：0 处一阶，−1 处不为 0，−2 处二阶 |
| 1/ζ | 1: 一阶零点；−2: 留数 1/ζ′(−2)；ρ_i: m_i 阶极点，留数取决于 m_i |
| ζ′ | 1: 二阶极点，留数 0；`zerosComplete` 为假 |
| ζ/ζ、(s−1)ζ(s) | 前者没有点；后者在 1 处不列出 |
| f=L(E,s)，g=−f′/f | 和直接写的结果相同 |
| character | 5.2、7.3、12.11、16.3；12.5 来自 3.2；N ≤ 120 的 primitive character 共 2658 个 |

### A6. 返工（和 B 一起做）

验收：测试通过，26 个公式的零极点、留数、展开逐条看过，数学都对。488 行（目标 300），可以接受，返工时不要再变长很多。要改：

1. `condition` 里不要出现已知非零的符号：(ζ′/ζ)² 在 ρ₁ 现在给出 `m₁² ≠ 0`，而 m₁ ≥ 1，应当没有条件。首项系数是单项式时，只列出其中可能为 0 的符号，指数去掉（`r² → r ≠ 0`）。
2. `where` 不用 `[t^0]…` 这种取系数的写法，改成通常的展开式，同一个函数只写一行：
   `ζ(s) = a₁(s−ρ₁)^{m₁} + ⋯`；`L′(E,s)/L(E,s) = r/(s−1) + c_E + c_{E,1}(s−1) + ⋯`（写到用到的最后一个系数）。
   要显示的函数本身就是这个基本函数时（f = ζ(s)），不重复写。
3. 报错：空公式 → `Enter a formula.`；`L(E`、`L(` 这类没写完的 → `Write L(E,s) or L(s,χ).`；`1/ζ′(s)` → 指出是哪个函数，例如 `The poles are not determined, because the zeros of ζ′(s) are not known.`（指不出时用现在的句子）。
4. 名字现在只能是一个字母加下标。`parse` 加一个可选参数：已有对象的名字表，先匹配最长的已有名字，再按单个字母读。这样把 f 改名为 `zeta2` 或 `E37` 后，显示出来的公式还能再编辑。
5. 补上这几条的测试。

## B. 接入产品（对象、Modify、小视图）

先读：`implement_plan/input_editing_principles.md`、`AGENTS.md` 的 UI minimalism 一节、A 的报告。A 的计算文件不重写，只调用；发现 A 有错就改 A 并补测试。

新文件 `js/math_workspace_meromorphic.js`（UMD，全局名 `MathWorkspaceMeromorphic`），放对象的规则和界面；共用文件里只加登记和一行转发。写法照 `knot`（`math_workspace_topology.js`、`math_workspace_topology_ui.js`、`topologyView`）和 `field-extension` 的先例。目标：新文件约 250 行，共用文件合计约 60 行。

### B1. 两种新对象

| kind | 名称 | 数据 | 默认名字 | 图标 | 双击打开 |
|---|---|---|---|---|---|
| `meromorphic` | Meromorphic function | `{expression, refs}` | f，然后 g、h，再 f₂…（和 Young 图 λ、μ、ν 的规则共用一段代码） | 𝑓 | 小视图 |
| `dirichlet` | Dirichlet character | `{modulus, number}` | χ | χ | 它的 Modify |

- 新建菜单加一类 `Number theory`，只放这两种；`displays` 加一类 `Functions`。`descriptions`、`aliases`（zeta、L-function、pole、residue、LMFDB、Conrey…）、排序和其他按 kind 列的表都补上：以 `knot`、`place`、`field-extension` 为线索把所有表找全（`math_workspace.js` 里的 `OBJECT_INPUT_KINDS`、`ASSET_SUBTYPES`、`assetDefinitionFor`、`NAMED_REFERENCE_DEFINITION_KINDS`、`referenceKeys`、`referenceFieldSpecs`、`validateAssetData`、默认名字、导入时的 `references`；`math_workspace_objects.js` 的 `inputKinds`、`kindLabels`、`normalize`、`definitions`、`capabilities`、`contextFor`；`math_workspace_creation.js`；`math_workspace_asset_icons.js`；`math_workspace_diagnostics.js`；`math_workspace_io.js` 的引用重写）。
- 新建 f 的默认公式是 `ζ(s)`。新建 χ 的默认是 4.3。
- `expression` 里用编号代替名字：`-@{0}′/@{0}`，`refs` 是对应的 asset key（和 character 的 `S_{0}` + `diagrams` 同一种做法）。显示时换成对象现在的名字，所以改名后公式自动跟着变。
- `refs` 是直接依赖（f → E，g → f）。删除、撤销、复制、保存、打开、导入导出都要保持这些引用正确。
- 引用成环（g 引用 f，f 又引用 g）不接受，一句提示。引用的对象被删时，公式和名字的位置要能修复，视图显示一句缺少什么。

### B2. 名字怎样对应到对象

提交公式时，每个名字按它的位置决定种类：`L(E,s)` → Curve（亏格必须是 1）；`ζ_K(s)` → 数域（或 ℚ）；`L(s,χ)` → `dirichlet`；其他 → `meromorphic`。

- 先沿用原来 `refs` 里同名同种类的对象，再按名字找同种类的对象。
- 没有找到，而且名字是标准的 `E`、`K`、`χ`：用 `api.ensureDefault` 建隐藏的默认对象（E：亏格 1 的曲线；K：ℚ(i)；χ：4.3）。K 要能叫 K：`ensureDefault` / `ensureDefaultDependency` 需要支持传名字，改动控制在一两行。如果这个名字已被别的种类占用，就用自动编号的名字，公式随之显示新名字。
- 其他名字找不到：一句提示，例如 `No function named h.`，`No curve named E₂.`
- 只试着解析、还没提交时，不许建对象。用户打到一半（如 `L(E`）不能留下任何东西。

### B3. f 的 Modify

- 一行公式输入框，左边是 `f =`。照 character 的公式输入（`characterInput`）的做法：`listenEditable`、草稿和提交值分开、错误只在离开输入框或按 Enter 后显示、公式有错时保留最后一个有效的公式。
- 获得焦点时显示一行小按钮，点一下插入到光标处（iPad 上打不出 ζ）：`ζ(s)`、`L(s,χ)`、`L(E,s)`、`ζ_K(s)`、`Γ(s)`、`xˢ`、`′`。按钮的样式和 character 的那一行相同。
- 每个引用的对象一行选择器，用 `referenceControl`（和 character 的 Diagram 行一样）：标签 `Curve`、`Number field`、`Character`、`Function`。从这里可以换对象，也能打开隐藏的默认对象的 Modify（例如把 χ 从 4.3 改成 12.11）。

### B4. χ 的 Modify

- 一个输入框，标签 `LMFDB label`，内容如 `4.3`。下面一行小字：`Odd, order 2, real`。
- 非 primitive 时一句提示并保留旧值：`12.5 comes from 3.2. Use 3.2.`；模 1：`1.1 gives ζ(s).`；格式不对或编号和模不互素各一句。

### B5. 小视图 `meromorphic-view`，名称 `Zeros and poles`

上面 s 平面，下面选中点的内容。已和用户确认过草图：灰色竖带是 critical strip，虚线是 critical line，○ 零点，× 极点。

- SVG 自己画，宽度跟着面板变，面板缩到 320 px 也能看清，文字不重叠。颜色只用现有的 CSS 变量；零点和极点除了颜色还靠形状区分。不画图例，除非空间足够且不挡点。
- 有实轴和 0、1（L(E,s) 是 0、1、2）的刻度；标出每个有理点的数值；ρ₁、ρ₂、ρ₃ 有标签，共轭点不标。左边还有点时画 `⋯`。
- ρ_i 画在临界线上，高度是示意的。`symmetric` 为真时上下对称各三个；为假时三个点画在不对称的高度上（有上有下），没有共轭点。
- 没有临界带的函数（Γ、有理函数）不画带。没有零点和极点（如 xˢ）时图下写 `No zeros or poles.`
- 每个标记是按钮：点击区域在触摸屏上不小于 40 px（相邻的点太近时取最近的那个），Tab 可以到，Enter 可以选，`aria-label` 如 `s = 1, pole of order 1`。选中的点外面画一圈虚线。
- 图下（没选时一行 `Click a zero or pole.`）：
  - 第一行：`s = 1` 和 `Pole of order 1, residue 1`；条件写在阶的后面（留数在条件不成立时仍然对）：`Pole of order 1 (if r ≠ 0), residue −r`；`Zero of order m₁`；阶是符号的极点：`Pole of order m₁. The residue depends on m₁.`
  - 第二行：`f(s) = …` 的展开式；有 `where` 时再一行小字。
  - 公式用 MathJax（照现有的同步排版做法，没有 MathJax 时显示可读文字）；太长时这一行可以横向滚动，不撑宽面板。
- `zerosComplete` 为假时，图下一行小字 `There may be other zeros.`，不标出没有把握的零点。
- 选中的点属于这个面板，不写进对象；公式改变后这个点还在就保持选中，否则取消。两个面板（f 和 g）互不影响。
- 改 f 时，已经打开的 f 和 g 的视图都立刻更新。

### B6. 测试

- `js/math_workspace_meromorphic_test.js`（Node）：规范化、名字和 `refs`、改名后的公式文字、成环、缺对象、默认对象、导入导出后引用正确。
- `js/math_workspace_meromorphic_ui_test.js`（浏览器，照 `math_workspace_slicing_ui_test.js` 或 `math_workspace_tutorial_young_lr_ui_test.js` 的启动方式，真实按键）：新建 f → 打开视图 → 点 s = 1 看到留数 1；逐字输入 `-f'/f` 得到 g，g 的视图在 ρ₁ 的留数是 −m₁；把 f 改成 `L(E,s)` 后 g 的视图跟着变；`L(s,χ)` 建出隐藏的 χ，把它改成 12.5 得到提示、改成 12.11 后极零点变化；用按钮插入 ζ；中间状态不建对象；撤销；保存再打开。面板宽 320 px 和 1280 px 各截图，放进 `implement_plan/ui_review_screens/2026-12-28-meromorphic/`。
- 跑：上面两个、`node js/meromorphic_functions_test.js`、`node js/math_workspace_objects_test.js`、`node js/calculator_input_drafts_test.js`、`node js/calculator_input_drafts_ui_test.js`。互不依赖的可以同时跑，但浏览器测试同时不超过三个。
- `math_workspace.html` 里加两个新脚本，并给改过的脚本换缓存查询。

### B7. 验收（真实页面，有 MathJax）

主会话直接改了四处，都已测过，不要改回去：

- `inlineAssetMath`：每次排版后更新 MathJax 的字符样式。原来 s = −2 里的 2 不显示。
- 点的鼠标焦点不再画浏览器自带的橙框；键盘焦点照旧。
- 共轭零点处的未知系数写成 a̅₁、b̅₁（原来误写成 a₁）。
- 中心线经过刻度数字时断开。

已知、保持不变：已经有一个没钉住的 Modify 时，新建对象不会换掉它。所以新建 g 之后右边仍是 `f · Modify`。教程要让用户自己打开 g 的 Modify（右键或长按 g → Modify），见 C 第 6 步。

## C. 教程（英文）

先读 `implement_plan/math_workspace_tutorial_principles.md` 全文，以及 B 的报告。在 `js/math_workspace_tutorial_catalog.js` 里加一个主教程和两个附加小课（`parent` 指向主教程），尽量用已有的公共步骤（新建对象、打开、`pairCue`、改公式的步骤可参考 character 教程里改 χ 的公式），不为这几课另写引擎。目标约 200 行。

**主教程** `zeros-and-poles`，标题 `Zeros and poles of ζ(s)`，独立，从空白工作区开始。

- Show me the result：f = ζ(s) 和 g = −f′/f 的 `Zeros and poles` 左右并排。一行说明，例如 `Every zero and pole of f is a pole of g. Click one in both.`
- Guide me：

| 步 | 用户做什么 | 完成后的一行（意思，可以改得更顺） |
|---|---|---|
| 1 | 新建 Meromorphic function | `f starts as ζ(s).` |
| 2 | 打开 f | `○ is a zero, × is a pole.` |
| 3 | 点 s = 1 | `ζ(s) has one pole. Its residue is 1.` |
| 4 | 点 ρ₁ | `ρ₁ is a zero of order m₁. Its height here is only schematic.` |
| 5 | 再新建一个，得到 g | |
| 6 | 打开 g 的 Modify（右键或长按 g → Modify） | `Modify now shows g instead of f.` |
| 7 | 把 g 的公式改成 −f′/f | |
| 8 | 打开 g，和 f 并排 | `Every zero and pole of f is now a pole of g.` |
| 9 | 在 g 里点 ρ₁ | `The order m₁ became the residue −m₁.` |
| 10 | 在 g 里点 s = 1 | `A pole of order 1 in f gives residue 1 in g.` |

- 用户可能已经自己打开了 g 的 Modify（例如先关掉 f 的 Modify 再新建 g）；这时第 6 步算已完成，按现有教程对“已经满足的步骤”的做法处理。
- 用户在第 6、7 步把公式打进 f 的框里：给一行提示，说明这是 f 的框；不要自动改回。

- 第 7 步：直接打字和用小按钮都要能完成；`-f'/f`、`−f′/f`、`-f'(s)/f(s)` 都算对。iPad 上 `'` 和 `′` 按钮都可以。打错时用产品自己的提示，不清掉用户的草稿。
- ρ_i 画在临界线上，文字不要说“零点都在这条线上”。

**附加小课 1** `order-at-one`，标题 `The order of L(E,s) at s = 1`：从主教程的结果开始。把 f 改成 L(E,s) → 在 f 里点 s = 1（零点，阶 r）→ 在 g 里点 s = 1（留数 −r）。g 自己跟着变，这一点要让用户看到。

**附加小课 2** `residues-with-x`，标题 `Residues of −ζ′/ζ · xˢ/s`：从主教程的结果开始。把 g 改成 −f′/f·x^s/s → 点 ρ₁（−m₁x^{ρ₁}/ρ₁）→ 点 s = 1（x）→ 点 s = 0（−ln 2π，这个极点来自 1/s）。最后一行说这些留数就是 ψ(x) 的 explicit formula 里的各项。x^s 用按钮插入也要能完成。

- 教程页 `math_workspace_tutorials.html` 自动或手动列出它们；`math_workspace.html` 和教程页换缓存查询。
- 测试：新文件 `js/math_workspace_tutorial_meromorphic_ui_test.js`，照 `js/math_workspace_tutorial_toric_ui_test.js`。包括：三课走完；Back；Next 提前按；错误点击；触摸（iPad 尺寸，无鼠标键盘）；1280×800、1024×768、820×1180、390×844 下提示框不挡目标和结果；从主教程接着做附加课和从目录单独打开附加课；结束后工作区和用户自己做出来的一样。
- 跑：新测试、`node js/math_workspace_tutorial_input_test.js`、`node js/math_workspace_tutorial_young_lr_ui_test.js` 一次、`node js/math_workspace_tutorial_monkey_ui_test.js`。验收时主会话再按规则重复跑。
- 每一步截图放进 `implement_plan/ui_review_screens/2026-12-28-meromorphic/tutorial/`。

### C 验收记录（2026-12-28）

- 在普通工作区复现。双击、双击触屏、选中后按 Enter、菜单 Open 都打开图。右键或长按后选 Modify 打开公式。f 的 Modify 已在侧栏时，g 的 Modify 可出现在画布标签里，f 的框仍在。先关掉 f 的 Modify 再新建 g，直接得到 g 的框。
- 打开 g 后，单击隐藏的图标签替换焦点窗格。拖动隐藏标签到另一窗格可并排，左右都接受。窄屏按标签切换。输入时保留草稿，按 Enter 或离开输入框才提交，插入按钮替换光标处的选区。
- 初次使用测试走完 10 步。A 类已处理：数字和 ρ 的标签也可点，点错图提示应选的函数，缩短第二次新建的提示，拖放时避开目标窗格。B 类无待决定项。C 类保留普通工作区的自动分栏规则。
- 删减检查。引导条只保留 ×、Back 和 Next（末步 Done），每步一条操作或结论。结果页保留 Show me how 和两课入口。删掉重复的新建路径说明和分栏提示中的多余短语，错误、滚动提示按需出现。

### C2. 主会话在真实页面走完三课后的改动（2026-12-28）

- 提示条里的 −f′/f·x^s/s 原来显示成红色的 `\cdotx`：`·` 转成 `\cdot ` 时补空格，并在 `math_workspace_tutorial_input_test.js` 加一行检查。
- 整个 `Zeros and poles` 区域都亮，不再切成两块；第 1 步同时亮出 `f = ζ(s)`。
- 文案里单独的 f、g、r 按数学字体显示；结果页的说明在 MathJax 加载完以后也会补上。
- 小课 2 单独打开时直接带着 g 的 Modify（`example`），不用再去 Assets 里找。
- 结果页的提示框不再盖住标签栏。
- 公式没写完时提示 `The formula is incomplete.`（原来是 `Enter a name here.`）。
- 小课 1 第 2 步：`L(E,s) has order r at s = 1. The order may be 0.`；小课 2 第 1 步：`The factor 1/s adds a pole at s = 0.`；最后一步：`The residue is −ln 2π. By the explicit formula, all residues add up to ψ(x).`
- Astra 缩短的 Young 教程旧文案已恢复。
- 三个旧的 Node 测试（autosave_regression、card_identity、character）补上新模块。`math_workspace_assets_test.js` 在 `2f7a807` 上就失败（"New opens a side Input panel unless another one is open"），与这次无关，没有动。

### 最终测试（2026-12-28，主会话跑）

- 通过：三课和视图自己的测试，`tutorial_input_test`，monkey（默认种子、2812、90417），toric、weyl、knots、tropical、hodge_ci、cube 教程，全部 Node 工作区测试（除下面一个），objects、io、character、input_panels、math_rendering、modify_split、creation_dependencies、creation_groups、object_type_icons、panel_picker。
- Young 教程：第一轮六次里第 5 次失败（触屏，按 Done 后提示条还在，"Done removes all guide UI"）。之后同一段重复 182 次都正常，原样再连跑六次全部通过。原因不明，没有改产品或测试。
- 在 `2f7a807` 上以同样方式失败的旧问题，没有动：`math_workspace_assets_test`、`slicing_ui_test`、`default_cleanup_ui_test`、`creation_defaults_ui_test`、`subject_assignments_ui_test`；特征标教程 verma 在 768×1024 第 7 步完成时控件下移 26 px，irreducible 在 360×640 结果提示框盖住图。
- `math_workspace_tutorial_verma_ui_test.js` 的目录检查写死 17 篇，由 Tropical Jacobian 会话合并时改。

## D. 用户试用后的修改：图标、y 轴、左右拖动（2026-12-28，用户已同意）

### D1. 图标（主会话已改，不用再动）

函数和 χ 的 Assets 图标用自己的名字（通用规则）：删掉 `js/math_workspace_asset_icons.js` 里 `describeValue` 的特判那一行。New object 对话框仍是灰色的 𝑓。

### D2. 要做的事（Astra）

目标：`Zeros and poles` 图里画出虚轴（Re s = 0），打开时它在正中；按住图可以左右拖动，向左会继续出现零点和极点。

只改这些文件：`js/meromorphic_functions.js`、`js/math_workspace_meromorphic.js` 的 `render`、`js/math_workspace_tutorial_catalog.js` 里 `meromorphicLessons()` 的 `inspect`、对应的四个测试文件、两个 HTML 的缓存号。其他文件不动。产品代码净增目标约 30 行；用通用规则，不写特例。只加或只改必要的行，不重排旧代码。

1. **计算**（`meromorphic_functions.js`）
   - 去掉 `moreLeft`，返回值里加 `at(n)`：整数 n 处的描述，等于 `describe(...point(String(n),fraction(BigInt(n)),0,n))`，没有零极点时为 null。实测 s = −200 也只要约 2 ms，不设上限；同一次分析里重复取同一个 n 时用缓存。
   - `points` 仍是一开始就要显示的那些点（−4…1、公式里的有理点、ρ_i），不变。
2. **取景**（`render`）
   - 横坐标：`x(v) = 宽度/2 + (v − center)·scale`，`center` 存在 panel 上（单位是 s，不是像素），初值 0；不写进资产，也不写进存档。公式改动后重画保持 `center`；关掉再打开回到 0。
   - 默认 scale 让 `[−R, R]` 正好放下，R = max(4, 公式里有理点的 |s|)。保留现在“刻度标签不能重叠”的最小 scale 规则（只在公式里的有理点、0、1、中心为 1 时的 2 之间比较）；放不下的部分靠拖动看，svg 宽度始终等于容器宽度，不再有横向滚动条。
   - 当前窗口里的整数：0 右侧和左侧都用 `at(n)` 补上不在 `points` 里的点。窗口外的点不画。去掉左边的 `⋯`。
   - 刻度标签：偶数、1，以及有点的位置；和有理点的标签会重叠的整数标签不画。没有点的整数只有带标签的才画小刻度线。
   - 虚轴：实线，和实轴同一颜色和粗细，上下几乎到边。0 的标签左移约 10 px，避开虚轴。实轴横贯整个宽度。
   - `lines.length>1` 时 Re s = 1/2 那条线上的 ρ 标签现在放在左侧 24 px 处，会压在虚轴上：改到虚轴左边。
   - 高度、临界带、虚线、ρ_i 的示意高度都不变。
3. **拖动**
   - 主指针在图上任意处（包括点上）按下，横向移动超过 4 px 开始拖动，这时才 `setPointerCapture`；`pointerup`/`pointercancel` 结束。没超过 4 px 就是单击，照旧选点。拖动结束时不能选中点，也不能取消选中。
   - `touch-action: pan-y`、`user-select: none`，光标 grab / grabbing。只做左右，不做上下，不做缩放。
   - 拖动时只重画 svg，不重建下方的文字和公式（不要每次移动都跑 MathJax）。选中的点拖出画面后，下方内容保留；拖回来时虚线圈还在。
   - 重画、恢复选中时，选中的可以是 `at(n)` 才有的点，例如 −8。
4. **教程**（`inspect`）
   - 教程里图也能拖（手势和教程外一样）：把 svg 放进 `allow`，点错点的提示从 `areaHint` 改用引擎现成的 `clickHint`，文字不变（`Find s = 1 in f.`），错误的点仍不会被选中；点空白处不提示。
   - 目标点被拖出画面时，不自动拖回。提示 `Drag the picture to find s = 1.`（ρ₁ 同理），亮框是整张图；点回到画面后提示恢复原样。这一条写在 `inspect` 里一处，三课共用。
   - 步骤、文案、完成条件都不变。
5. **测试**
   - `meromorphic_functions_test.js`：`moreLeft` 的断言换成 `at(n)`：ζ 在 −6、−8 是一阶零点，在 −7、2、3 没有；Γ 在 −7 是极点；L(E,s) 在 −6 是零点；`1/(s-7)` 在 −6 没有。
   - `math_workspace_meromorphic_ui_test.js`：虚轴在正中（误差 ≤ 1 px）；向右拖后出现 −6 且能点中，下方显示正确的展开；拖动不改变选中的点；选中点拖出再拖回仍有虚线圈；移动 3 px 仍算单击；没有横向滚动条；`1/(s-7)` 一开始就能看到 7；1/2 和 1/3 的标签不重叠；触屏横拖能拖，竖拖不改变 `center`；改窗口宽度后虚轴位置正确。视口 1280 和 320。
   - `math_workspace_tutorial_meromorphic_ui_test.js`：在一课里把目标点拖出画面，看到上面的提示，拖回，点中，完成。鼠标和触屏各一次。
   - 图标：在 `math_workspace_meromorphic_ui_test.js` 里检查 g 的图标是 g、新建对话框里仍是 𝑓。
   - 先只跑这四个测试和 `node js/math_workspace_tutorial_input_test.js`。同时最多开两个浏览器测试。
6. 改过的脚本换缓存号（两个 HTML）。
7. 不提交、不切换分支、不 stash。不要碰 `go.html`、`js/go_test.js`、`implement_plan/tasks/2026-12-27-go-online.md`、`2026-12-28-tropical-jacobian.md`、`2026-12-28-small-issues.md`、`archive/`、`js/math_workspace/build`、`js/math_workspace/sources`。用户看到的文字只用英文，不要改与此无关的旧文案。不要用真实鼠标，测试都用无头浏览器。

### D3. 验收（2026-12-28，主会话）

- 真实页面（1280×800 鼠标、390×844 看初始画面）：y 轴居中，拖动、选点、从点上起拖、教程里拖出目标点的提示都对。触屏只有自动测试，没有真机。
- 主会话直接改的：公式为 Γ(s)/(s−7) 时，7 一开始不在画面里，因为 −4…1 的整数标签也参与了最小比例的计算。现在只有公式里的有理点（非整数，或 |s| > 4）和 0、1、2 决定比例，最小 16 px 一个单位；挤不下的整数标签不画。测试里加了这个公式，以及“3 处的极点只画一次”。
- 已知限制：很远的点（例如 1/(s+100)）打开时不在画面里，要拖过去。
- 通过：meromorphic_functions、meromorphic、meromorphic_ui、tutorial_meromorphic_ui、tutorial_input、young_lr（1 次）、monkey（默认种子）、objects、objects_ui、object_type_icons_ui、creation、input_drafts。提交前还要按规则把 Young 连跑 6 次。

## E. 教程只用一个函数；函数用公式当名字（2026-12-28，用户已同意）

用户的话：“用户一次只需要看一个函数的零点和极点，这里的比较不太有意义；zeta function 的名字叫 f 又让用户需要新记一个符号，也不合适”；“教程里你也没有解释绿色阴影啥意思”。

只改这些文件：`js/math_workspace.js`、`js/math_workspace_objects.js`、`js/math_workspace_meromorphic.js`、`js/math_workspace_asset_icons.js`、`js/math_workspace_tutorial_catalog.js`（只在 `meromorphicLessons()` 里）、需要时 `css/math_workspace.css`、两个 HTML 的缓存号、相关测试。共用文件里尽量只加行，不重排旧代码。命名部分产品代码净增目标约 20 行；教程部分净减。不为少见情况写代码。

### E0. 开工前的状态（2026-12-28 晚，主会话核对）

- 图形规范和 “Γ 并进 Graph” 已经合进工作目录（未提交）。以现在的文件为准，保留这些改动，不要按旧版本改回去。
- `js/math_workspace_meromorphic.js` 的 `draw()` 已换成规范的底色、颜色、线宽和字体（见 `2026-12-28-picture-style.md`）。本节不改画法。
- `meromorphicLessons()` 现在从 `math_workspace_tutorial_catalog.js` 第 2747 行左右开始。改过的文件用新的缓存号 `?v=20261228-formula-names-2`。

### E1. 命名

1. 沿用簇（variety）已有的 `autoName` 机制：`autoName === name` 表示名字是自动的，用户改名后不再自动。
   - `createDefaultAsset`：meromorphic 也记 `autoName`。
   - `uniqueDefaultAssetName`：meromorphic 的默认名从 `['f','g','h']` 改成由公式得到的标题，重名时用现成的 `sequenceName`（得到 `ζ(s)_{2}`）。
   - `synchronizeVarietyAssets` 末尾加一小段：对自动命名的函数重算名字，变了就更新 `name`、`autoName`、`plainName`、`fingerprint` 并设 `changed`。名字恰好等于自己标题的函数（例如导入的）也算自动命名。公式改了、引用的曲线 / 数域 / 特征改名了，名字都跟着变。
2. 标题：在 `math_workspace_meromorphic.js` 里由公式文本（`definition` 的结果）替换得到，不写新的公式打印器：`zeta`→`ζ`，`Gamma`→`Γ`，`*`→`·`，多位指数加花括号。它同时是 MathJax 源码和纯文本名字的来源。
   - 纯文本名字现在会把 `x^s` 显示成 `x s`；在 `displayAssetNameScripts` 的上标里补上 `s`→`ˢ`、`-`→`⁻`。
3. 自动命名的函数不能被别的公式引用（起了名才可以）：`resolve` 的候选和 `specs` 的 `accept` 都排除它们。否则公式 `ζ(s)` 会被当成对名为 `ζ(s)` 的函数的引用。`f′/f` 这类引用在 Rename 成 f 之后照旧能用。
4. 函数的 Modify 面板去掉 Name 一行（Dirichlet 特征的 Name 保留），面板顶部不要多出一条分隔线。公式行的标签：自动命名时是 `Formula`，起过名时仍是 `f =`。新建后焦点原来在 Name，现在放到面板里第一个输入框。改名用现有的 Rename（右键 / 长按菜单）。
5. 展开的左边：自动命名时是标题本身（`ζ(s) = …`、`−ζ′/ζ = …`），起过名时仍是 `f(s) = …`。
6. 图标：`generic.meromorphic` 从 `𝑓` 改成 `○×`。起名为 f 的函数仍显示 f。

### E2. 教程（`meromorphicLessons()`）

去掉第二个函数 g、左右分屏、`modifyG`、“另一个框”的提示，以及只为它们写的代码。提示里不再写 “in f / in g”。

**主篇** `zeros-and-poles`，6 步：

| 步 | 动作 | 提示 | 完成后 |
|---|---|---|---|
| 1 | 新建 Meromorphic function | 照旧 | It starts as ζ(s). |
| 2 | 打开图 | 照旧（名字是 ζ(s)） | ○ marks a zero and × marks a pole. |
| 3 | 点 s = 1 | Click s = 1. | ζ(s) has one pole. Its residue is 1. |
| 4 | 点 ρ₁ | Click ρ₁ in the shaded critical strip, 0 < Re s < 1. | ρ₁ has order m₁. Its position is schematic. |
| 5 | 改公式 | Set the formula to −ζ′/ζ and press Enter. | At ρ₁, the order m₁ became the residue −m₁. |
| 6 | 点 s = 1 | Click s = 1. | The simple pole of ζ(s) gives residue 1. |

- 改公式时选中的点会保留（现在就是这样），所以第 5 步完成时下方文字直接从零点变成极点。第 5 步完成时，图和下方文字都要亮着；手机上如果图不在视野里，先提示怎么滚过去，说法和 `inspect` 里现有的滚动提示一致。
- 第 5 步接受所有等价写法（现有的 `factors` 比较），包括 `-ζ(s)'/ζ(s)`、`-zeta'/zeta`。
- **Show me the result**：只有一个函数 ζ(s) 和它的一张图，右侧是它的 Modify；画面布局和用户按 Guide me 做到第 4 步时一样。`resultTitle`：`Zeros and poles of ζ(s)`；`resultInstruction`：`○ marks a zero and × marks a pole.`（图下面已经有 “Click a zero or pole.”，不要重复）。
- **Show me how**：第 3–6 步。公式已经不是 ζ(s) 或图已关掉时，提示 `This lesson needs ζ(s) and its picture.`

**附篇** `order-at-one`，3 步：
1. 公式改成 L(E,s) → `The critical strip is now centered at s = 1.`
2. 点 s = 1 → `L(E,s) has order r at s = 1. The order may be 0.`
3. 公式改成 −L′(E,s)/L(E,s) → `At s = 1, the residue is −r. The pole disappears if r = 0.`

**附篇** `residues-with-x`，4 步，内容和现在相同，只是在同一个函数里改公式。

两篇附篇从结果页、主篇做完后、另一篇附篇做完后都能开始：只要求函数的图还在，不要求公式是 ζ(s)。

### E3. 测试

- `math_workspace_meromorphic_test.js`、`math_workspace_meromorphic_ui_test.js`：新函数叫 ζ(s)；改公式后标签页、图标下的名字、展开左边一起变；`−ζ′/ζ·x^s/s` 的标签页和 Modify 标题正确；第二个 ζ(s) 不冲突，改公式后名字正常；Rename 成 f 后不再自动变，且 `-f'/f` 能引用它；没起名时 `-f'/f` 报 `No function named f.`；曲线 E 改名后 `L(E,s)` 的名字跟着变；保存并重新打开后仍会自动变；复制和导入导出一个函数正常。
- `math_workspace_tutorial_meromorphic_ui_test.js`：按新步骤改写；保留原有的尺寸、触屏、Back、错误动作、拖出画面的检查；加上“附篇可以在主篇和另一附篇之后开始”。
- 另外跑：`math_workspace_objects_test`、`_objects_ui_test`、`_object_type_icons_ui_test`、`_creation_test`、`_card_identity_test`、`_autosave_regression_test`、`_tutorial_input_test`、`calculator_input_drafts_test`、`calculator_input_drafts_ui_test`。
- 最多同时两个浏览器测试。产品不对就改产品，测试不对才改测试；先在教程外复现。
- 截图写到原来的目录，不要动 `before-pan/`、`before-single/`。

不提交、不切换分支、不 stash。不要碰 `go.html`、`js/go_test.js`、`implement_plan/tasks/2026-12-27-go-online.md`、`2026-12-28-tropical-jacobian.md`、`2026-12-28-small-issues.md`、`archive/`、`js/math_workspace/build`、`js/math_workspace/sources`。用户看到的文字只用英文。报告里写：各文件净增减行数、跑过的测试和结果、和规格不一致的地方、没能验证的地方。

### E4. 验收（2026-12-28，主会话）

- 真实页面（1280×800 鼠标，MathJax 已加载）走完主篇的 Show me how 和两篇附篇；Rename 成 f 后图标、标签页、Modify 的 `f =`、展开的 `f(s) =` 都跟着变。390×844 看了初始画面和测试截图。没有在真的 iPad 上试。
- 主会话直接改的：
  - 名字里的撇号统一成 `'`、减号统一成 `−`。MathJax 把 `′` 排得又低又大；而且 `-ζ'/ζ` 和 `−ζ′/ζ` 应该是同一个名字。
  - 手机上改完公式，图不在画面里时提示 `Swipe down to see the picture.`（原来写的是 expansion，而展开已经看得见）。
  - 教程文字里排成公式的规则从 `−f′/f` 换成 `−ζ′/ζ`、`−L′(E,s)/L(E,s)`。这一行在 `splitTutorialMath`，不在 `meromorphicLessons()` 里。
  - ρ 的标签右移 4 px：新字体变大后会碰到教程的高亮框。
- 已知、没有改：
  - 图标下面的名字最长约 105 px，`−L′(E,s)/L(E,s)` 会被截掉一截；标签页、Modify 和悬停提示里是完整的。
  - 手机宽度下，长名字会把标签栏的 + 挤到第二行，画布矮了 37 px，公式框上移 37 px，图不动（390 px：`−L′(E,s)/L(E,s)`；360 px 还有 `−ζ′/ζ·xˢ/s`）。
- 图标 `○×` 由原会话另外换成 |Γ(z)| 的简笔画（见 `2026-12-28-tropical-jacobian.md` 第四批意见）。
- 对比图：`implement_plan/ui_review_screens/2026-12-28-meromorphic/before-after-single.png`。
- 通过：E3 列出的全部测试；教程测试另加 360×640 和 1140×480；young_lr（1 次）、monkey（默认种子）。提交前还要按规则把 Young 连跑 6 次，并跑全套。
- 预览窗格在后台时会停画几秒，这时 Next 要多点一次；这是窗格节流，不是产品问题。

## F. 一个公式一个 L 函数；教程不再要求打公式（2026-12-29，用户已同意：“可以，开始改”）

用户的话：“建议公式里不应该有几个不同的L 函数”；“感觉下面两个postscripts都没必要做，都是让用户输入一些东西，这里的输入太乱了用户体验不佳，输入这些信息很累”。

### F1. 一个公式只允许一个 L 函数（用户提出）

- 约掉之后还剩两个或更多不同的 L 函数（ζ、ζ_K、L(s,χ)、L(E,s)，χ 不同也算不同）时，报 `Use only one L-function in a formula.`。同一个函数的导数、幂，以及 x^s、Γ(s)、有理因子照旧。通过引用带进来的也算。
- 规则写在 `analyze()` 里一处，输入、编辑、引用和存档检查都经过它。
- ρ_i 从此只属于一个函数，阶就是 m_i。`m_ζ(ρ_i)`、`m_χ(ρ_i)` 这类符号不再出现；A2 里“几个函数取零点并集”的规则和前面“零点可能重合时用 m_χ(ρ)”作废。
- 随之删掉：`multi`、`curves`、多条临界线（`lines` 最多一条）、小视图里两条线时把标签放左边的分支，以及对应的测试。
- 已存的双函数公式不改写：图的位置显示同一句提示，公式仍可编辑。
- 副本试验（没有动产品）：九个单函数公式结果不变；去掉双函数用例后，计算测试通过。

### F2. 删掉附篇 `order-at-one`、`residues-with-x`

- 目录只剩主篇。一起删：`extra`、`active`、`finishedTitle`、`splitTutorialMath` 里只有附篇用到的式子、三个测试里的对应部分。
- 产品功能不变，L(E,s) 和 −ζ′/ζ·x^s/s 照样能输入。

### F3. `f′/f` 按钮；主篇第 5 步改成点按钮（用户先提 `(log ...)'`，后说“换成 f′/f或许更好？”）

- 公式框下面的 `′` 按钮换成 `f′/f`（不带负号，悬停提示 `Logarithmic derivative`）：点一下，把框里的公式 F 换成 F′/F 并立即生效。F 是单个函数时写成 ζ(s)′/ζ(s)，否则两边加括号。按钮总数不变，撇号仍可用键盘输入。解析器不加 log。
- F 的零点不知道时（例如 F = ζ′/ζ），显示现有的错误提示。
- 主篇从 −ζ′/ζ 改成 ζ′/ζ：留数就是阶（零点 m₁，极点 −1），不用再解释负号。
  - 第 5 步：先 `Click the formula.`，再 `Click f′/f.`；完成后 `At ρ₁, the order m₁ became the residue.`
  - 第 6 步：完成后 `The simple pole of ζ(s) gives residue −1.`
  - 目录里的一句话：`See how the orders of ζ(s) become residues of ζ′(s)/ζ(s).`
- 直接打字输入等价公式也算完成。
- 已在副本上试算：ζ、L(s,χ)、L(E,s)、ζ_K、Γ、ζ·x^s/s、(s−1)ζ、ζ² 的留数都等于阶。

### F4. 不做

- 不同函数的零点分开标成 ρ_ζ、ρ_K：有了 F1 就用不到。
- 输错公式时提示 `You entered …`：有了 F3 就用不到。

### F5. 实现要点

- **单个函数怎么判断**：用解析结果，不用正则。树的根是 ζ、Γ、dirichlet、curve、field 或 function 时不加括号，其余（包括 x^s、数字、s）加括号。`5s`、`sζ(s)`、`x^s` 不能写成 `5s′/5s`。
- 草稿本身解析不了时（例如 `ζ′/`），显示解析器的错误，草稿原样留着。
- 生效走现有的路径（`input` 和 `change` 事件），所以 Ctrl+Z 能退回上一个公式。按钮照旧用 `data-insert`，点它时公式框不失去焦点。
- 主篇第 5 步的提示分两段：按钮行没显示时指向公式框（`Click the formula.`），显示后指向按钮（`Click f′/f.`）；触屏用现有的 `activate()` 写成 Tap。Modify 关掉或被挡住时沿用现有的 `editorCue`。等待提示：`Click f′/f first.`
- `edit()` 只剩一个用处，可以并进这一步，不留通用参数。`splitTutorialMath` 里只删附篇独有的式子（先确认别的教程没有用到），加上 `ζ′/ζ`、`ζ′(s)/ζ(s)`、`f′/f`。
- 以删为主，不加新文件、新样式、新的帮助函数，除非两处以上要用。
- 缓存号：改过的脚本在 `math_workspace.html`、`math_workspace_tutorials.html` 里用 `20261229-one-function-1`。只改这几行。

### F6. 测试

- `meromorphic_functions_test.js`：删双函数用例；加上被拒绝的（`ζ′(s)/ζ_K(s)`、`ζ(s)·L(s,χ)`、两个不同的 χ、`ζ(s)·L(E,s)`、通过引用带进来的）和仍然允许的（`ζ(s)·L(s,χ)/L(s,χ)`、`ζ^2`、`ζ″/ζ`、`Γ·ζ`）。
- `math_workspace_meromorphic_test.js`：第 103 行一带要测三个引用的复制导入，改用约掉后只剩一个 L 函数的公式，引用仍是三个。
- `math_workspace_meromorphic_ui_test.js`：按钮对 ζ(s)、ζ(s)·x^s/s、`5s` 的结果；点一次后 Ctrl+Z 退回；坏草稿不变；存档里的双函数公式打开后显示提示、公式可编辑、改好后图回来；把被引用的函数改成另一个 L 函数后，引用它的那个显示提示，不报脚本错误。
- `math_workspace_tutorial_meromorphic_ui_test.js`：去掉附篇；主篇第 5 步用按钮走，1024×768 改用键盘输入 `zeta'/zeta`；保留原有的 Back、错误动作、拖出画面、触屏检查。没有附篇以后，主篇 Done 后不再出现小窗，确认画面和用户做完时一样。
- `math_workspace_tutorial_input_test.js`、`math_workspace_tutorial_verma_ui_test.js`：只删这两课的条目。
- 另外跑 `math_workspace_objects_test`、`_objects_ui_test`、`_autosave_regression_test`、`calculator_input_drafts_test`、`calculator_input_drafts_ui_test`。互不依赖的测试并行跑，浏览器测试最多同时两个，长的放后台。产品不对就改产品，测试不对才改测试。
- 截图写到原目录；`before-single/`、`before-pan/`、`before-after-single.png` 不动。

### F7. 边界

只改这些文件：`js/meromorphic_functions.js`、`js/math_workspace_meromorphic.js`、`js/math_workspace_tutorial_catalog.js`（只限 `meromorphicLessons()` 和 `splitTutorialMath` 的 `analytic` 一行）、`math_workspace.html`、`math_workspace_tutorials.html`、上面点名的六个测试文件。工作区里有大量别人未提交的改动，都要保留。

不提交、不切换分支、不 stash、不 reset。不要碰 `go.html`、`js/go_test.js`、`implement_plan/tasks/2026-12-27-go-online.md`、`2026-12-28-tropical-jacobian.md`、`2026-12-28-small-issues.md`、`archive/`、`js/math_workspace/build`、`js/math_workspace/sources`。用户看到的文字只用英文。报告写到 `implement_plan/tasks/2026-12-28-meromorphic-functions.md.report-f.md`：各文件净增减行数、跑过的测试和结果、和规格不一致的地方、没能验证的地方。

### F8. 验收（2026-12-29，主会话）

- 真实页面（窗格宽约 1024 px，鼠标，MathJax 已加载）走完 Show me how 四步：`f′/f` 一点，ζ(s) 变成 ζ(s)′/ζ(s)，ρ₁ 的留数是 m₁，s = 1 是 −1；Done 后没有小窗。教程外输入 ζ′(s)/ζ_K(s) 显示 `Use only one L-function in a formula.`，原来的图不动。目录里只剩主篇。没有在真的 iPad 上试。
- 主会话直接改的（以删为主）：
  - 去掉 Astra 为 `(L′)^0` 改写的导数处理（`meromorphic_functions.js`）和对应的一条测试；恢复成改前的写法。
  - 去掉教程比较公式时对幂和约分的处理（`factors`），恢复成改前的写法；教程测试里改用键盘输入 `ζ′/ζ`。常见写法（`ζ'/ζ`、`zeta'/zeta`、`ζ(s)′/ζ(s)`）照样通过，`ζ′·ζ^-1` 不算完成。
- Astra 另外加的：点错地方时的提示 `Click the Formula field in Modify.`；小视图的错误信息去掉重复的对象名。
- 对比图：`implement_plan/ui_review_screens/2026-12-28-meromorphic/before-after-one-function.png`；改前的图在 `before-one-function/`。
- Astra 的浏览器测试在它的沙箱里用的是无头 Chromium，这里用 Edge 重跑。
- 主会话跑过并通过：meromorphic_functions、math_workspace_meromorphic、_meromorphic_ui、_tutorial_meromorphic_ui（1280×800、1024×768、820×1180、390×844、360×640、1140×480）、_objects、_objects_ui、_creation、_card_identity、_autosave_regression、_tutorial_input、calculator_input_drafts、目录页（verma 测试的 irreducible 1280×720）、young_lr（1 次）、monkey（默认种子）。都是在最后一次改产品代码之后跑的。
- `calculator_input_drafts_ui_test`：三个浏览器测试同时跑时失败过一次（定理图计算器的标题框，本次没有改那个页面），之后重跑两次都通过。
- 十一个文件合计 +200 −212。提交前还要跑全套，并把 Young 连跑 6 次。

### F9. 第 4 步讲清临界带（2026-12-29，用户同意）

- 用户问：临界带的阴影是黎曼猜想未定之前非平凡零点可能存在的位置，这点讲清楚了吗？原来没有。
- 完成提示从 `ρ₁ has order m₁. Its position is schematic.` 换成 `All nontrivial zeros lie in this strip. The Riemann hypothesis puts them on the dashed line.` 阶 m₁ 在图下方和第 5 步仍然看得到。
- 只改这一句和教程目录脚本的缓存号（`20261229-critical-strip-1`）。主课测试六种尺寸和 `tutorial_input_test` 通过。对比图 `before-after-strip.png`。

# 检查后的问题清单（2026-12-26）

用户 2026-12-26："一起修了吧"。8 条都已改进产品（规格 `2026-12-26-review-fixes.md`），未提交。
英文文案是我拟的，等用户过目。实际做法和下文不同的地方，写在每条末尾的「实际」里。
前后对比图：`implement_plan/ui_review_screens/2026-12-26-review-fixes/compare/`（1 结果，2 Tensor 各步，3 Plethysm 各步，4 新建 / Reset / Size，5 上标）。

## 1. 点过别的权再点回来，程序又要求点别的权

- **位置**：`anotherWeight`（`js/math_workspace_tutorial_catalog.js:1242`），用在三处：
  Weyl chambers 正篇第 2 步、Weyl chambers 的 Guide me 1/2（截图）、Irreducible representations 的 Guide me 1/2。
- **问题**：点了别的权，Next 已经亮了；再点回 (1, 2)，Next 又变灰，提示重新变成
  "Now another weight: click the dashed circle."
- **原因**（读代码确认，未在浏览器里重现）：完成条件是"现在的权 ≠ 这一步开始时的权"，每次刷新重新判断，
  不记得用户已经点过。这违反 AGENTS.md 的 "Done means the user acted. It does not mean the state differs from
  the start"。其他和起点比较的步骤（旋转、Zoom、Range 等）都会记住，只漏了这一处。
- **方案 A（推荐）**：照其他步骤的写法，在这一步里记住"已经换过权"。之后随便点哪个权，Next 都保持可用，
  虚线圈不再出现。改 2 行，净增 0–1 行；教程测试加"点走再点回"约 2 行。完成后的两句文案在 (1, 2) 上仍然成立，不用改。
- **方案 B（不推荐）**：在教程引擎里统一规定"完成过就一直算完成"。这样用户在 B2 那类步骤可以改回去再按 Next，
  后面的步骤会缺少需要的状态。
- **状态**：已改（方案 A）。

## 2. 换成 Dots 后，格点和权的点混在一起，而且和 Show me the result 不一样

- **位置**：Irreducible representations 第 5 步（按 Dots）。
- **问题**：跟着引导走，绿色格点很大，和蓝色的权混在一起；引导没有说可以调小。Show me the result 里的格点却是小的。
- **原因**（已在浏览器里核对）：格点大小默认是 4（`higher_dimensional_slice_explorer.js:42`），维数为 1 的权的点是 5.8，
  两者太接近。Show me the result 用的 `dots()`（`math_workspace_tutorial_catalog.js:1279`）会悄悄把 Point size 调成 2，
  引导里没有这个动作。Weyl chambers 和 Verma modules 的结果图也用 `dots()`，差别相同；
  Tensor products 和 Plethysm 用 Numbers，格点两边都是 4，没有这个差别。
- **决定（用户，2026-12-26）：方案 B**。默认大小仍是 4；在第 5 步里解释"会混，所以要调 Size"，并让用户自己拖。
  - 仍是同一步（5/5），提示依次为：
    1. "Now see it without numbers. Open Display options."（不变）
    2. "Press Dots."（不变）
    3. 新增："Lattice points look like weights. Drag Size left."，高亮 Lattice 那一行的 Size 滑块。
    4. 完成："Bigger dots, larger dimensions. ✨"（不变）
  - 完成条件：选了 Dots，并且 Size 曾经拖到 2 或更小。2 就是 Show me the result 用的值，所以两边看起来一样。
    达到过一次就记住，之后再调大也不会取消完成（和问题 1 是同一条规则）。
  - `dots()` 里把大小调成 2 的那一行保留。
  - 估计：教程目录 +5 行左右，测试 +8 行左右；不动产品代码，不用重建编辑器。
- **没有采用**：把产品默认大小改成 2 或 3。
- **对比图**：`implement_plan/ui_review_screens/2026-12-26-review/issue-2-point-size.png`
- **状态**：已改（方案 B）。

## 3. "Click (1, 2) first." 没有指出是哪个点

- **位置**：Verma modules 的结果卡片。先点别的权（截图里是 V(0, 4)），再按 Show me how。
  主教程和 Weyl chambers 的 Show me how、主教程卡片上的 Postscripts 按钮用同一个函数，公式里是和或乘积时也会出现这句话。
- **问题**：用户不知道 (1, 2) 是哪个点；应该用虚线圈指引。
- **原因**：`prepareWalkthrough`（`js/math_workspace_tutorial_catalog.js:1295`、`:1347`）要求 χ 已经是 V(1, 2) 才肯开始引导，
  否则只在卡片里写一句话。虚线圈只有引导开始之后才能画。
  而引导的步骤本来就会处理"χ 不对"的情况：画虚线圈，并提示 "That was V(0, 4). Click the dashed circle, (1, 2)."
- **方案 A（推荐，已在副本里试过）**：去掉这个开始条件，从任何 χ 都能开始。
  - V(0, 4) → 引导第 1 步直接出现虚线圈和上面那句提示，点了以后接着 "Untick Terms, then tick M(1, 2)."
  - 公式是和 → 第 1 步提示 "Leave only one V( ) in the formula."，并高亮公式框。
  - 手机上先提示 "Scroll up to the picture."，再出现虚线圈（虚线圈那一屏没有单独截图）。
  - 代码：目录净减 1 行左右；两处测试里的 "Click (1, 2) first." 改成检查虚线圈。
- **决定（用户，2026-12-26）**：分两种情况。
  - **离起点近（只是 χ 不同）**：方案 A。直接进入第 1 步，用虚线圈指引 (1, 2)；公式是和或乘积时提示只留一个 V( )。
  - **离起点太远**（图或 χ · Modify 不在、Lie type 不是 A2、χ 被删掉）：不逐项教用户修复。
    卡片上写一句 "This lesson needs the original example."，下面出现 **Reset** 按钮。
  - Reset 重建最初的例子，回到同一张卡片，用户再按一次 Show me how。它会清掉用户在这个教程标签页里改过或新建的东西。
  - 用的是教程已有的启动函数（约 0.1 秒），所以是一条通用规则：卡片拒绝开始时都会出现 Reset。
    Hodge、Tropical、Young 三篇原来的提示不变，只是多了 Reset 按钮。
  - 已在副本里试过：Verma modules（B2，并关掉图和 Modify）、Weyl chambers（关掉 Modify）、手机尺寸的 Verma modules（关掉 Modify）。
    都能重置并正常开始，没有控制台错误。没试：另外三篇教程、删掉 χ。
  - Reset 按钮在拒绝开始时才加到卡片上，而且只加一次；不要预先放一个隐藏的，否则 Young LR 的测试会数到它。
  - 代码量：引擎 +2 行左右，教程目录 −1 行；测试约 +8 行。
- **不采用**：逐项修复的提示（试过，约 +24 行）；在结果卡片上画虚线圈（方案 B，约 +15 行）。
- **图**：`implement_plan/ui_review_screens/2026-12-26-review/issue-3-start-from-any-character.png`、`issue-3-reset.png`
- **状态**：已改。

## 4. "Click the formula." 看不懂指的是什么

- **位置**：Tensor products 第 2 步（截图）。Tensor products 和 Plethysm 其他要先点公式框的步骤是同一句
  （`productStep`，`js/math_workspace_tutorial_catalog.js:1379`）。
- **问题**：框里只有一项 V(1, 0)，看上去不像"公式"。
- **原因**（读代码确认）：界面上没有 "formula" 这个词，它只是输入框给读屏软件用的名字；用户看到的只有 "χ ="。
  另外这句话没有说为什么要点：这一步的目标（V(1, 0) ⊗ V(1, 0)）要到完成以后才看得出来。
- **用户，2026-12-26**：不要写 "χ ="，它会让句子和公式混在一起。原来的方案 A、B（"the box after χ ="）都不采用。
- **方案 C（推荐）**：指"高亮的框"（框外面本来就有绿色高亮），并说明点它是为了改 χ。教程里已经有 "Fix the highlighted field first." 这种说法。
  | 现在 | 改成 |
  |---|---|
  | Click the formula. | Click the highlighted box to edit χ. |
  | Write V(1, 0) in the formula. | Write V(1, 0) in the highlighted box. |
  | Finish the formula, or write V(1, 0). | Finish typing, or write V(1, 0). |
  | Leave only one V( ) in the formula. | Leave only one V( ) in the highlighted box. |
  | Drag any Young diagram onto the formula to try it. | Drag any Young diagram onto Diagram in χ · Modify to try it. |
  最后一句在结果卡片上，那里没有高亮，所以用面板里那一行的名字 Diagram。拖放只在公式框和 Diagram 这一行有效，
  不能只写"拖进 χ · Modify"。手机上的那句不变（Choose another diagram in χ · Modify to try it.）。
  只改文字，净增 0 行；两处测试里的文字跟着改。
- **状态**：已改（方案 C）。最后一句（Drag any Young diagram …）随第 6 条去掉了。

## 5. 张量幂和对称幂的写法不统一

- **位置**：χ · Modify 的公式框。按 ⊗ⁿ 得到 V(0, 1)^⊗2，按 Sⁿ 得到 S²(V(0, 1))。
- **用户**：能不能统一成 V(0,1)^2 和 S^2(V(0,1))，输入方便；真正的上标看着更舒服；可以在点击别处时换成更舒服的符号。
- **原因**（读代码、在副本里核对）：S 和 Λ 的指数存成上标，张量幂存成普通文字 "^⊗2"。S^2 已经能认，V^2 不认，会报错。
  另外，现在按 Enter、点图或点页面别处会换成上标，点 χ · Modify 面板里的其他地方却不会。
- **决定（用户，2026-12-26）：方案 A**，一条规则：**编辑时用 ^，离开后显示上标**。已在副本里试过。
  - 编辑时打 V(0,1)^2、S^2(V(0,1))；离开公式框就换成 V(0,1)² 和 S²(V(0,1))。点哪里都换，包括面板里面；按 Enter 也换。
  - 按钮在编辑时插入 ^2 并选中 2：S^2(V(0,1)) → 直接打 3 → S^3(V(0,1)) → 离开 → S³(V(0,1))；⊗ⁿ 同理。
    （第一次试的是按钮直接插入上标 ²，但选中它打 3 会先显示成 S3(V(0,1))，离开后才变成 S³，所以改成插入 ^2。）
  - 点进公式框时，所有上标换回 ^，并且**全选**（用户，2026-12-26）。要改一个指数，就再选一次：双击 3 就选中 3，十位数也一样。
    已试：双击、点一下再拖选都准。限制：全选状态下直接拖选不行，浏览器会当成拖动文字，要先点一下取消全选。
  - 全选时按按钮，作用在整个式子上：Sⁿ → S^2(V(1,0) + V(0,1))；+ → V(1,0) + V(0,1) + …。
    这是必须一起改的：不改的话，全选后按 + 会把整个公式删掉。全选时点图上的权，仍然只换第一项。
  - 试过但不采用：替换上标时才补 ^（双击选不准）；点进来就换成 ^ 并保持光标位置（多约 10 行）。
  - 旧写法 "^⊗2" 不再认，按错误处理（用户："如果让代码冗余就别认了"；这种写法从未发布过）。
  - 连写两个幂（V(1,0)^2^3）报错，要写成 (V(1,0)²)³；否则会显示成 V(1,0)²³，看着像 23 次幂。
  - **补充（待用户确认）**：第一次点在某个 V( ) 上时，只选中这个 V( )；点在别处才全选。只有一个 V( ) 时两者一样。
    原因：第 7 条要教"点一边，再点图上的权"。如果总是全选，点右边的 V 再点图，换掉的会是左边的 V，要点两次才能选到右边。
  - 代码（试验版实数，含上面的补充）：产品净增 13 行，即 `math_workspace_slicing.js` +4、`math_workspace_objects.js` +9。
    教程里写死的 'V(1, 0)^⊗2' 换成上标；测试改 21 行文字（三个测试文件里所有 "^⊗"）。
- **没有采用**：两边都一直显示 ^2；离开后用 MathJax 排版（估计 +15 到 20 行，切换时文字会跳动）。
- **注意**：V(0, 1)² 也可能被读成 V ⊕ V。这里是特征标的式子，平方就是乘积，也就是 V ⊗ V；按钮仍然叫 ⊗ⁿ，直和写成 2 V(0, 1)。
- **图**：`implement_plan/ui_review_screens/2026-12-26-review/issue-5-powers.png`
- **状态**：已改，包括"点在 V( ) 上只选中它"（用户，2026-12-26 同意）。

## 6. Plethysm 改成"点杨图，看 χ 怎么变"

- **用户（2026-12-26）**：Show me the result 应该是点 Young diagram 看变化，一开始就是半屏杨图、半屏图；
  **初始 λ = (1)**，这样用户才知道 V(2, 0) 是什么。
  Guide me 要教怎么创建和修改杨图，杨图一开始是空的；点出 (1)、(2)、(1, 1) 对应原来的表示、对称积、反对称积，其他形状对应别的。
  主线只教怎么点、怎么操作，"为什么"放进可选的 Why 分支（见第 7 条）。
- **已核对**：λ 为空时，S_λ(V(1, 0)) 和 S_λ(V(2, 0)) 都只有原点一个点，Terms 里是 V(0, 0)，维数 1。
- **Show me the result**：左半屏是图，右半屏是 λ = (1)，χ = S_λ(V(2, 0))；说明 "Click boxes of λ and watch χ change."。
- **Guide me（5 步）**，全程用 V(2, 0)，在桌面和手机尺寸的副本里都手动走通了：
  1. + → New object → Young。完成："λ is empty. Press Next."（χ · Modify 不会被顶掉，见第 8 条）
  2. 点虚线圈 (2, 0) → 点高亮的框 → 按 S_λ。完成："An empty λ gives one dot. Press Next."
  3. 打开 Assets → 双击 λ → 把 χ 标签拖到左半边。手机放不下半屏：到双击 λ 为止，变化看 χ · Modify 里的 Terms。
  4. 点格子，提示跟着形状变：
     "Click the first box of λ." → "(1): V(2, 0) itself. Now the box to its right." →
     "(2): the symmetric square. Click that box again, then the one below the first." → "(1, 1): the exterior square. Press Next."
  5. "Now add the box to the right." 完成："(2, 1): three pieces, 35 + 27 + 8. This is plethysm. ✨"
- **和 Show me the result 的关系**：结果就是第 4 步点了第一个格子时的状态，所以 Show me how 从第 4 步接着教。
- **比上一版少了 V(1, 0)**：上一版先用 V(1, 0)，最后才换成 V(2, 0)，结尾和结果对不上。V(1, 0) 每个形状只得到一块，留给用户自己试。
- **产品改动**：没有杨图时，按 S_λ 新建的是空的 λ，不再是 (2, 1)。改 1 处，0 行。
- **顺带修正**（截图左下角的 "0" 和 "a < b < …"）：上一个形状留下的悬停说明没有清掉。规则改成：χ 一变，悬停说明就消失，约 +1 行。
- **代码量**：教程约 +30 行（同时删掉现有的 Λ³、S³ 步骤），测试约 60 行改写。这是估计，步骤本身还没有写成教程试过。
- **图**：`implement_plan/ui_review_screens/2026-12-26-review/issue-6-plethysm-flow.png`
- **实际**：Why 放在第 5 步之后：悬停 (2, 2)，看 λ = (2, 1) 的两种填法；手机放不下半屏，没有这个 Why。
  第 1 步写 "create a Young diagram"、"λ is an empty Young diagram."，因为这时用户还不知道 λ 是什么。
- **状态**：已改。

## 7. Tensor products 先教 ⊗ 按钮，"为什么"放进 Why 分支

- **用户（2026-12-26）**：主要教怎么点、怎么操作，不讲为什么结果是这样；可以加 "Why" 分支教悬停看维数来源，专家可以不点。
  **先教 ⊗ 按钮，再教别的**；Show me the result 只教怎么改 ⊗ 两边的表示，从 1 ⊗ 1 开始。
- **Show me the result**：χ = V(0, 0) ⊗ V(0, 0)。说明："Click either V(0, 0) in the highlighted box, then a weight in the picture."
- **Guide me（5 步，原来 6 步）**，每一步的点击都在副本里试过：
  | 步 | 操作 | 完成时 | Why? |
  |---|---|---|---|
  | 1 | 点虚线圈 (0, 0) | V(0, 0) has dimension 1. | 无 |
  | 2 | 点高亮的框，按 ⊗，再点 (0, 0) | V(0, 0) ⊗ V(0, 0): still dimension 1. | 无 |
  | 3 | 点右边的 V(0, 0)，再点 (1, 0) | The right side is now V(1, 0). | 无 |
  | 4 | 点左边的 V(0, 0)，再点 (1, 0) | V(2, 0) + V(0, 1), so 9 = 6 + 3. | 悬停 (-1, 0)：b ⊗ c 和 c ⊗ b 两条路径 |
  | 5 | 点右边的 V(1, 0)，再按 Sⁿ | S² of the right side. Λⁿ and ⊗ⁿ work the same way. ✨ | 无 |
- **Guide me 怎么接到 Show me the result**（用户的问题）：不用让 Guide me 的结尾变回 1 ⊗ 1。
  Show me the result 就是**第 2 步完成时的状态**：第 1、2 步是搭建，第 3 步以后是玩。卡片上的 Show me how 从第 3 步接着教。
  现有代码已经可以指定"结果是第几步"（`productLesson` 的 `result` 参数），不用新写。Plethysm 同理。
- **两边先都用 V(1, 0)**，因为 b ⊗ c、c ⊗ b 两条路径最清楚。V(0, 1) ⊗ V(1, 0) = V(1, 1) + V(0, 0) 也试过，用户可以在结果里自己点。
- **Why 分支（两篇通用）**：这一步完成以后，提示栏里 Back 和 Next 之间出现 "Why?"。点了进入一个不编号的小步骤，做完按 Next 回到主线；
  不点就直接按 Next 跳过，总步数不变。引擎约 +10 行，还没有试过。
- **不再讲的**：S² 只留 b ⊗ c + c ⊗ b、Λ² 只留 b ⊗ c − c ⊗ b。可以在第 4 步的 Why 里留一句：
  "S² keeps b ⊗ c + c ⊗ b, Λ² keeps b ⊗ c − c ⊗ b."
- **依赖**：第 5 条的"点在 V( ) 上只选中它"。
- **代码量**：教程部分大约不增不减；测试约 40 行改写。还没有写成教程试过。
- **图**：`implement_plan/ui_review_screens/2026-12-26-review/issue-7-tensor.png`
- **状态**：已改。

## 8. 新建对象会顶掉正在用的 Modify

- **用户（2026-12-26）**："+ 新建" 应该不能打开新的 Modify；另一个可能是在 Modify 里用 + 新建时不顶开原来的 Modify。不知道哪个更好。
- **现状**（已核对）：两种 + 都会顶掉。标签栏的 + → New object → Young 顶掉 χ · Modify；χ · Modify 里 Lie type 旁边的 + 也会，换成 𝔤₂ · Modify。
- **方案 A（推荐，已在副本里试过）**：右边已经开着一个 Modify 时，新建不打开新的 Modify；右边一个都没有时，照旧打开。
  一条规则管两种 +。想改新对象：Modify 里的那一行旁边就有 Edit；在 Assets 里新建的，双击或右键打开。
  - 代价：连着新建两个对象时，第二个的 Modify 不会自动打开。
- **方案 B（也试过）**：新的 Modify 打开，原来的也留着。问题：会叠起来，新建两次就有三个 Modify，χ · Modify 被挤到第三个；
  也和"同时只开一个 Modify"的规则冲突。
- **固定（图钉）的 Modify** 不受影响，和现在一样。
- **代码量**：A 净 +2 行，B 也是净 +2 行；测试约 +6 行。
- **现有教程**：在 A 的副本里跑了 Young LR 和 Hodge 的测试，全部通过；Cube 和 Tropical 到时间限制为止没有失败，但没有跑完。
- **图**：`implement_plan/ui_review_screens/2026-12-26-review/issue-8-new-object.png`
- **状态**：已改（方案 A，用户 2026-12-26 同意）。

---

# 第二轮（2026-12-26，已改进产品）

先逐条记录并在副本里试，列完后用户说"这么多问题可以一并处理了"，一起改进了产品。

## 9. 文案里的 V(a, b) 没有解释过

- **用户（2026-12-26，在推箱子会话里说的，由那个会话转来）**："简介里V(a,b)是不是可以换成最高权表示？大家可能不知道V(a,b)是啥;我先把问题一个个列出来"
- **截图**：Irreducible representations 走完后的卡片，标题 "Now you can read any V(a, b). ✨"。
- **位置**（已核对，`js/math_workspace_tutorial_catalog.js`）：1316 简介，1317 结果标题和完成标题，1124 Guide me 里点出 V(1, 2) 时，1326 Show me how 第 1 步。
  教程文案里没有出现过 "highest weight"。
- **另一处会话的建议**（英文是拟的，用户还没有表态）：
  | 处 | 现在 | 建议 |
  |---|---|---|
  | 简介 | See the weights of V(1, 2) in type A2 and the dimension of each weight space. | The irreducible representation of type A2 with highest weight (1, 2): its weights and their dimensions. |
  | 1124 | A hexagon: V(1, 2), irreducible. Circled numbers are dimensions. Press Next. | V(1, 2): the irreducible representation with highest weight (1, 2). Circled numbers are dimensions. Press Next. |
  | 结果标题 | V(1, 2) has 12 weights and dimension 15. ✨ | Highest weight (1, 2): 12 weights, dimension 15. ✨ |
  | 1326 | Each (a, b) with a, b ≥ 0 has its own V(a, b). Press Next. | Each (a, b) with a, b ≥ 0 is the highest weight of one irreducible representation, V(a, b). Press Next. |
  | 完成标题 | Now you can read any V(a, b). ✨ | Now you can read any irreducible representation of A2. ✨ |
- **考虑**：符号不能全删，公式框和 Terms 里写的就是 V(1, 2)，所以在第一次出现时解释。要写明 irreducible，因为 highest weight representation 也包括 Verma 模。
- **还要看**：1124 和 1326 的建议句变长了，在提示条里会不会折行（手机上尤其）；和"一行短句"的规则冲突时要再缩短。
- **测试里写死的旧句子**（已核对）：`math_workspace_tutorial_input_test.js` 1341、1449；`math_workspace_tutorial_verma_ui_test.js` 358、624（/12 weights/ 和 /Now you can read/，建议句仍能匹配）、688。改文案时一起改。
- **状态**：**已改**（2026-12-26，用户："这么多问题可以一并处理了"）。英文句子仍可以随时改。 当时的决定：已定，用第 10 条的方案 A（用户，2026-12-26）；上表的建议句作废。

## 10. "highest weight (1, 2)" 里的 (1, 2) 也没有解释

- **用户（2026-12-26）**："highest weight (1, 2)用户可能不知道是\omega_1+2\omega_2"。这是对第 9 条建议句的补充，两条一起定。
- **现状**（已核对）：只有 Guide me 第 2 步完成时说过一次 "Each dot is a weight (a, b) = aω₁ + bω₂."。
  用户最先看到的简介和结果卡片、以及 Show me how 都没有说。图上默认画着 ω₁、ω₂ 两个箭头，所以写成 ω₁ + 2ω₂ 可以直接在图上对出来。
- **方案 A（已定）**：说最高权时写 ω₁ + 2ω₂，并且和 V(1, 2) 写在同一句里，一句话同时解释 V( ) 和 (1, 2)。主要改文案。代替第 9 条表里的建议：
  | 处 | 候选句（英文是拟的） | 行数：桌面 / 手机 |
  |---|---|---|
  | 简介 | The irreducible representation V(1, 2) of type A2, with highest weight ω₁ + 2ω₂: its weights and their dimensions. | 见图 |
  | 结果标题 | V(1, 2): highest weight ω₁ + 2ω₂, dimension 15. ✨ | 见图 |
  | Guide me 第 4 步，点之前 | Click the dashed circle, (1, 2) = ω₁ + 2ω₂. | 1 / 1 |
  | 1124，点之后 | V(1, 2) has highest weight ω₁ + 2ω₂. Numbers are dimensions. Press Next. | 1 / 2 |
  | 1326 | V(a, b) has highest weight aω₁ + bω₂, for any a, b ≥ 0. Press Next. | 1 / 2 |
  | 完成标题 | Now you can read any irreducible representation of A2. ✨ | 同第 9 条 |
  - 第 9 条里 1124、1326 的建议句在桌面上也要 2 行；上面的只要 1 行。现在的 1124 在手机上本来就是 2 行。
  - 试的时候看到：目录页的字体里 ω₁ + 2ω₂ 的下标几乎和正文一样大，像 "2ω2"；手机上结果标题会在 ω₁ 后面断行。
    办法：让 ω₁ + 2ω₂ 和 V(1, 2) 一样按数学公式排版（`splitTutorialMath`，改 2 行、净增 0 行）。用户 2026-12-26 同意。
    aω₁ + bω₂、V(a, b)、a, b ≥ 0 也按同一条规则排版，否则同一句里会一半是公式、一半是正文。
  - 代价：1124 不再说 irreducible 和 hexagon；irreducible 由课名和简介交代。
- **方案 B**：保留 (1, 2)，点到权时在图上画出 ω₁、ω₂、ω₂ 首尾相接的箭头。更直观，但要写新的画图代码，图也更满。没有试过。
- **已在临时副本里完整做过**：产品代码改 7 行、净增 0 行。主教程的浏览器测试（桌面、手机）、Verma 的桌面测试、教程的逻辑测试都通过；
  手机标题不再从 ω₁ 后面断开。改动脚本：`implement_plan/ui_review_screens/2026-12-26-review-2/issue-9-10-plan-a.py`（连同要改的测试句子）。
- **图**：同一文件夹的 `issue-9-10-plan-a-desktop.png`、`issue-9-10-plan-a-phone.png`（`issue-9-10-highest-weight.png` 是没有按公式排版的旧版）
- **状态**：**已改**（2026-12-26，用户："这么多问题可以一并处理了"）。英文句子仍可以随时改。 当时的决定：已定方案 A，ω₁ + 2ω₂ 按数学公式排版（用户，2026-12-26）。

## 11. Tensor products：不限定改哪边、改成什么；去掉 Sⁿ 那步；Why 讲图是怎么算出来的

- **用户（2026-12-26）**："第一步其实左右改变都不影响，我觉得没必要要求用户改右边；第三步感觉没有意义可以去掉。前两步用户只要点击修改就可以了
  (没有必要限制哪一种不可约表示，自由程度更高一些)"Why"解释的不是9=6+3,而是这个乘积为啥算出来是这个图，每个weight上的维数是怎么算出来的"
- **新的步骤**（截图里的 1/3、2/3、3/3 变成 1/2、2/2；Guide me 从 5 步变成 4 步，前两步"搭出 1 ⊗ 1"不变）：
  | 步 | 提示 | 完成时（按用户选的表示现算） |
  |---|---|---|
  | 1/2 | Click either V(0, 0) in the highlighted box. → Now click any other weight. | V(1, 0) ⊗ V(0, 0) is V(1, 0). |
  | 2/2 | Click the other V(0, 0) in the highlighted box. → Now click any other weight. | V(1, 0) ⊗ V(1, 0) splits into 2 pieces. ✨ |
  | Why this picture? | Each dot is a weight of the left plus one of the right. Rest the mouse on a dot. | Each path is one way to reach it. The number of paths is its dimension. |
- **Why**：第一句回答"为什么是这个图"，第二句回答"维数怎么算"。停在任意一个权上都行，图上本来就会画出所有路径和总数，不用新的画图代码。
  按钮从 "Why?" 改叫 "Why this picture?"，免得看成在解释分成几块。S²、Λ² 的那句去掉。
- **试的时候发现**：停在维数为 0 的格点上，图上只显示一个 "0"。改成只有真正的权才显示路径（`slicing_panels.mjs` 改 1 行）。
- **自由选择的代价**：选很大的表示时图会很满。V(2, 2) ⊗ V(3, 2) 有 22 块，一部分权在图外；某个权有 54 种走法时只画前 12 条，写 "… → 54"。小的表示都清楚。
- **已在临时副本里试过**：四种选法（先左、先右、不点方框直接点图、大表示）都走得通，没有报错。测试还没有改写，全套没有跑。
- **脚本和图**：`implement_plan/ui_review_screens/2026-12-26-review-2/issue-11-tensor.py`（在第 10 条的脚本之后用）、`issue-11-tensor.png`
- **被第 13、14 条改掉的部分**：1/2 的完成句改成 "Multiplying by V(0, 0) changes nothing."；结尾改成 "Change either side, and χ follows. ✨"；
  按钮改叫 "Count a dimension"；停鼠标改成勾选 Count。上面的表以第 13、14 条为准。
- **状态**：**已改**（2026-12-26，用户："这么多问题可以一并处理了"）。英文句子仍可以随时改。 当时的决定：去掉第 3 步、不限定选择、Why 的内容已定（用户）；英文句子和按钮名字是拟的，等用户过目。

## 12. 亮着的地方点了没反应

- **用户（2026-12-26，截图是 Plethysm 的 Show me how 1/2）**："这里左边的weight要能点，右边的方框如果不能点要有合适的提示，不然用户会一直尝试点"
- **现状**（在浏览器里点过）：左图的权、公式框、Terms、V / M、系数，点了**都没有反应，也没有任何提示**。Verma 的 Show me how 第 1 步里，公式框和 M 按钮也一样。
- **原因**（所有教程共用的规则）：点在亮的区域里时，引擎只会重复当前那句指示；那句已经在屏幕上，所以看起来什么都没发生。
- **做法**：
  1. Plethysm 的这两步里，亮着的都能用：左边点权就把 V(2, 0) 换掉，右边的方框和 Terms 也能改。提示和结尾跟着用户选的表示变，
     例如 "(1): V(1, 1) itself." 和 "(2, 1): S_λ(V(1, 0)) is V(1, 1). ✨"。
  2. 通用规则：亮着、但这一步用不上的地方，点了提示 "Not used in this step."。所有教程一起生效，净增 0 行。
- **连带**：表示不固定以后，Plethysm 的 Why 也不能只认 (2, 2)，改成停在任意一个权上（和第 11 条同一条规则）：
  "Each box of λ holds a weight; a dot is their sum. Rest the mouse on a dot." → "Rows in order, columns strictly in order. The number of fillings is the dimension."
- **这一段文案已被第 13、14 条换掉。**
- **已在临时副本里试过**：同样的点击再点一遍，左图、公式框、Terms 都能用，点格子的教学照常走完；手机宽度也走得通。测试还没有改写，全套没有跑。
- **代码量**：第 11、12 条合起来，教程文件净增约 4 行，引擎 0 行。
- **脚本和图**：同一文件夹的 `issue-12-lit.py`（在第 11 条的脚本之后用）、`issue-12-lit.png`
- **状态**：**已改**（2026-12-26，用户："这么多问题可以一并处理了"）。英文句子仍可以随时改。 当时的决定：左边能点、右边要有反应已定（用户）；英文句子是拟的，等用户过目。

## 13. Plethysm：句子没有动词；结尾强调错了东西；没讲清怎么用杨图数维数

- **用户（2026-12-26，三张截图）**："这句话没有动词，用户可能看不懂；第二个部分在那里强调的公式不是我们想强调/解释的，why看起来就不知道在why什么；
  解释里面也没有讲清楚如何用young diagram来数清楚维数"
- **做法**：
  1. 每句指示都有动词，一句只点一下，并且先说现在的 χ 是什么：
     | 图上的 λ | 提示 |
     |---|---|
     | (1) | λ = (1): χ is V(2, 0) itself. Click the box to its right. |
     | (2) | λ = (2): χ is the symmetric square. Click the right box again to remove it. |
     | 回到 (1) | Now click the box below the first. |
     | (1, 1) | λ = (1, 1): χ is the exterior square. Press Next. |
     | 2/2 | Now add one more box to λ. （加哪一格都行） |
  2. 结尾只强调操作：Plethysm "Every shape of λ gives its own χ. ✨"，Tensor "Change either side, and χ follows. ✨"。不再报分成几块、维数怎么加。
  3. 分支按钮直接写问题：两篇都叫 "Count a dimension"。
  4. Plethysm 的分支分成几小句，每句只讲一件事：
     - Each filling of λ at the bottom adds up to this dot. Count them for the dimension.
     - The letters are the weights of V(2, 0), in an order we chose.
     - Rows may repeat a letter but never go back. Columns must go up.
  5. Tensor 的分支一句：Each path adds a weight of the left and one of the right. Count the paths for the dimension.
- **图上的改动**：字母不超过 6 个时，a、b、c… 标在各自的权旁边，这样看得出字母是什么。图例里的顺序只写前三个，手机上才放得下全部填法。
- **引擎**：分支可以有好几步；分支里也要做完才能按 Next（以前没做也能一路按过去）。
- **不足**：V(1, 0) 配 λ = (1, 1, 1) 时三个权都挤在原点旁边，半屏里字母和箭头会重叠；下方的图例仍然清楚。
- **脚本和图**：`issue-13-sentences.py`（在第 12 条的脚本之后用）、`issue-13-plethysm.png`、`issue-13-14-phone.png`
- **状态**：**已改**（2026-12-26，用户："这么多问题可以一并处理了"）。英文句子仍可以随时改。 当时的决定：三个问题是用户提的；英文句子和按钮名字是拟的，等用户过目。

## 14. 看维数来源不用悬停，改成 Display options 里的勾选项 Count

- **用户（2026-12-26）**："悬停键有可能造成误触，另外ipad也用不了……我想加一个按钮，点击即可切换lattice上点击的效果(why里面的效果大部分时候其实用不到，
  用户理解了之后就不会再想看这个效果了)"；看到方案后又说："\"Reset view\" 旁边会不会还是太显眼了？或许加到display options里会隐蔽一些？"
- **做法**：Display options 里 χ 那一行，在 Numbers / Dots 后面加勾选项 Count，只在 χ 是乘积或 S_λ 时出现。
  - 不勾：点权换 χ，和现在一样。鼠标悬停、触屏长按都不再有作用。
  - 勾上：点权只显示这个维数怎么数出来，不改 χ。还没点权时，图的下方写 "Click a dot to count its dimension."；点了以后下方是图例。
    所以面板收起来也看得出它开着。
- **教程**：分支先教 "Open Display options." → "Tick Count." → "Now click a dot."，最后一步 "Untick Count. Then clicks change χ again."。
  屏幕小时会提示滚动；手机上先提示选 χ 的标签页，所以 Plethysm 的分支手机上也能用了（以前只在并排显示时才有）。
- **已在临时副本里试过**：教程外用鼠标、手机宽度的触屏各走一遍（勾上、点三个地方、取消、换成单个 V）；两篇教程的分支在桌面和手机宽度走到底，
  Plethysm 还一路按 Back 回到主线。都没有报错。iPad 宽度（820）走过教程外的触屏和 Plethysm 的分支。
- **代码量**：第 13、14 条合起来，教程文件净增 0 行，引擎 +5，画图 +8，手势代码 −9（悬停和长按的计时都去掉了）。
- **进产品时要做**：`math_workspace_tutorial_input_test.js` 里按旧按钮名 "Why?" 和"分支不拦 Next"写的检查要改；其他教程测试还没有跑。
  第 9–16 条的七个脚本依次用在产品文件上，结果和试过的副本完全一样；之后重新生成编辑器。
- **脚本和图**：`issue-14-count.py`（在第 13 条的脚本之后用）、`issue-14-count.png`、`issue-13-14-phone.png`
- **状态**：**已改**（2026-12-26，用户："这么多问题可以一并处理了"）。英文句子仍可以随时改。 当时的决定：改成勾选项、放进 Display options 已定（用户）；名字 "Count" 和英文句子是拟的，等用户过目。

## 15. Weyl chambers：没教怎么看 chamber 的标签；标签的选项很难找到

- **用户（2026-12-26，截图是 higher_dimensional_slice_calculator.html）**："Weyl group 里面没有教如何看每个chamber的label以及如何显示所有labels,
  这是不是最好单独再出一个教程？右边红框出来的功能似乎之前gpt又漏了"
- **用户（看过第一版以后）**："“选了种类就全部显示，选 on click 就只显示点中的那个”你不觉得怪怪的吗？我可能想选种类但是只想看点中的那个。
  教程可能可以单独搞Weyl chamber，目标是介绍每个chamber对应于一个element in the Weyl group;更进一步的目标是介绍每个chamber的KL polynomial."；
  "单独搞Weyl chamber的意义是减少root lattice的影响，不过这个可以直接去掉；主要是减少formal character的影响"
- **现状**（在浏览器里点过）：功能都在，但只放在 Add panel → Slice Viewport / Layers 里，还要先在那里选中 W。
  2026-12-24 的缺失报告把这几项记成"找不到或很难找"，后来一直没有处理。χ 也在图上时，点偏一点碰到格点就会换掉 χ。
- **选项（已定：种类和显示范围分开）**：放进 Display options 的 Chambers 那一行，两个控件互不影响：
  - Labels：word / permutation / length / KL / KL(v=1)。
  - On click / All：只标点中的那个，或者全部。
  - 选 KL 时收起 On click / All：这时点击用来选 x，其余 chamber 都要显示。还没选 x 时图的下方写 "Click a chamber x to see its KL polynomials."。
  - 红框最上面的 chambers 勾选（关掉填色，只留墙）仍然只在 Layers 面板里。
- **教程（目标已定，步骤等用户看）**：自成一张卡片 "Weyl chambers"，从空白工作区新建 Weyl chambers 开始，图里没有 χ，也没有格点。
  新建时默认的 Lie type 从 A4 改成 A2，和 χ 一样。原来挂在 Irreducible representations 下面的后记 "Weyl chambers" 讲的是维数对称，改名 "Mirror symmetry"。
  | 主教程 | 操作 | 完成时 |
  |---|---|---|
  | 1/5 | Press New and choose Weyl chambers. | W holds the Weyl chambers of type A2. |
  | 2/5 | Open W. | Three mirrors cut the plane into six chambers. |
  | 3/5 | Click a chamber. | This chamber is s₁s₂, an element of the Weyl group.（按点中的写） |
  | 4/5 | Open Display options. → Press All. | We chose which chamber is e. s₁ and s₂ are the mirrors next to it. |
  | 5/5 | Set Labels to permutation. | (2 3 1) sends 1 to 2, 2 to 3, 3 to 1. So (1 2 3) is e. ✨ |

  | 后记 KL polynomials | 操作 | 完成时 |
  |---|---|---|
  | 1/4 | Set Labels to length. | Length counts the walls between a chamber and e. |
  | 2/4 | Set Labels to KL. → Click a chamber x. | Each chamber w shows its coefficient in the KL basis element of x. |
  | 3/4 | Click another chamber. | In A2 the power is length of x minus length of w. 0 means w is not below x. |
  | 4/4 | Change the Lie type to A3. → Click the dashed circle. | Two terms: v⁵ + v³. That never happens in A2. ✨ |
  - 4/4 圈出的是 x = s₁s₂s₃s₂s₁。A3 的图是 x₃ = 0 的切片，24 个 chamber 里看得到 12 个，e 和 s₁ 两处有两项。
- **已在临时副本里试过（选项和默认 A2，教程还没有写）**：五种标签各配 On click / All，桌面和手机宽度、有没有 χ 都对；不带 χ 的 A2、A3 在桌面上走过。
- **顺带**：
  - Weights / Roots、0 / −ρ 这类成对的按钮，鼠标停在第二个上时第一个也会变绿，看起来像两个都选了。一行修掉。
  - 直接新建 W 以后，Display options 里除了 W 还有一行没勾的 Chambers，两行画的是同一样东西。实现时已去掉。
- **脚本和图**：`issue-15-labels.py`（在第 14 条的脚本之后用）、`issue-15-labels.png`、`issue-15-labels-phone.png`、`issue-15-tutorial.png`
- **状态**：**已改**（2026-12-26，用户："这么多问题可以一并处理了"）。英文句子仍可以随时改。 当时的决定：种类和范围分开、教程单独一篇、去掉 χ 和格点、先讲群元素再讲 KL 已定（用户）；步骤和英文句子等用户看。

## 16. KL 多项式有一部分算错了

- **发现（2026-12-26，为第 15 条的教程找例子时）**：A3 里 x = s₁s₂s₃s₂s₁、w = s₁ 时，图上是 v⁴，应该是 v⁴ + v²。
- **原因**：递推里 s 同时是 w 和 x 的左下降时，应当用 P(w, x) = P(sw, x)，代码写成了 P(sw, sx)，漏掉了其余的项。
- **范围**：用另外写的 Hecke 代数程序核对了全部元素对。A2、B2、G2 没有错；A3 576 对里错 5 对，B3 2304 对里错 115 对，A4 14400 对里错 348 对。
  秩更高的没有核对，也会有错。`higher_dimensional_slice_calculator.html` 用的是同一行代码，同样有错。
- **做法**：一行里改一个词。改后 A3、B3、A4 全部一致；同一处改动用在单独计算器的代码上，A3、B3 也全部一致。
- **不受影响**：strands 那边的 KL 是另一份代码（`js/strand_math/kl.js`），四股（A3）的 576 对全部核对过，没有错。
- **脚本**：`issue-16-kl.py`（加参数 `standalone` 就改单独计算器的那份）、`issue-16-klcheck.js`（核对用）
- **状态**：**已改**（2026-12-26，用户："这么多问题可以一并处理了"）。英文句子仍可以随时改。 两处一起修。

## 第二轮实现时多改的地方（2026-12-26）

- **On click 跟着鼠标跑**：点了 s₁s₂，鼠标移到旁边标签就变成 s₂。现在只跟着点击走。
- **W 单独的图**：默认不画坐标箭头（Basis）和坐标轴（axes）。轴横穿 e 和 s₁s₂s₁ 的标签，还像第四面镜子。两样都能在 Display options 里勾回来，勾选会随工作区保存。
- **重复的 Chambers 行**：同一个 𝔤 已经有用户自己的 W 时，不再多列一行 Chambers。（第 15 条"顺带"里的问题）
- **改秩以后图消失**：W 的 Lie type 从 A2 换到 A3，图变成 "Frame and source objects must have the same ambient dimension."。
  原来只有 χ 会自动换标架，现在所有对象的图都会（只在用的是默认标架时）。
- **旧的 x**：换 Lie type 以后清掉点中的 chamber，KL 不会拿旧的 x 去算。
- **Count 点在维数为 0 的格点上**：显示 0；Λ² 里会显示"两格同一个字母"被划掉的那张图。第 11 条里"只有真正的权才显示"的做法取消，否则 Λ² 的这个解释看不到。
- **KL（第 16 条）**：工作区和 `higher_dimensional_slice_calculator.html` 两处都改了，两边都加了测试（A3 的两个例子）。
- **后记改名**：Irreducible representations 下面的 "Weyl chambers" 现在叫 "Mirror symmetry"（id `mirrors`）；新卡片用 id `weyl-chambers`，后记 `kl-polynomials`。
- **规格和报告**：`implement_plan/tasks/2026-12-26-weyl-lessons.md`、`…weyl-lessons.md.report.md`

## 17. KL polynomials 最后一步：虚线圆圈圈的是区域

- **用户（2026-12-26）**："dashed circle是提示点状物而不是区域的"，要换成 chamber 的边界。
- **做法**：区域沿自己的边界画实线（和其他高亮方框同一种线），文案 "Click the highlighted chamber."。虚线圆圈只留给点。规则写进了教程原则。
- **状态**：已改。图：`implement_plan/ui_review_screens/2026-12-26-review-2/chamber-outline.png`

## 18. "the power is length of x minus length of w" 不像人话

- **用户（2026-12-26）**：或许可以写 v^{l(x)-l(w)}。
- **做法**：第 3 步 "In A2, chamber w shows v^{ℓ(x)−ℓ(w)}, or 0 if w is not below x."，第 1 步先引入 ℓ(w)："The length ℓ(w) counts the walls between chamber w and e."。
  公式和单独的 e、v、w、x 都按数学公式排版。
- **length 那一步**（用户）：Guide me 里要有（切到 length 再切回 KL），因为用户可能想知道怎么切到 length；Show me how 略过它，只走后 2 步。
- **状态**：已改。图：同一文件夹的 `kl-formula.png`

## 19. Plethysm 的提示只说下一格点哪里，偏离一步就说不清

- **用户（2026-12-26，三张截图）**："用户可能不知道什么叫"first box of λ"，而且这也不是达到(2)最快的做法。或许提示文字得建议用户做成某种shape?"
- **原因**：λ = (3) 时提示 "Click the first box of λ."，照做会把整个图清空。
- **做法**：提示直接说目标形状，并在句子里画出小 Young diagram（格子和图上同色）："Click boxes until λ looks like ▭▭."。
  前半句仍说现在的 χ 是什么。先做 (2)，再做 (1, 1)；从任何形状出发这句话都对。
  Guide me 最后一步同样改成目标："Now give λ three or more boxes, in any shape."
- **状态**：已改（取代第 13 条表格里的文案）。

## 20. KL polynomials 第 2 步："Click a chamber x." 里的 x 没交代

- **用户（2026-12-26）**："这里用户不知道啥叫x,应该"a chamber"就足够了？"
- **做法**："Click a chamber."，点完以后再起名："The chamber you clicked is x. Each chamber w shows …"。图下方的同一句提示也去掉 x。
- **状态**：已改。

## 21. Lie type 选回空项以后，Edit 没反应，提示却叫人点它

- **用户（2026-12-26，两张截图）**："这里用户故意输错的时候点edit没反应，而且还符合提示(边界情况没有考虑到)"
- **做法**（改产品，教程不加特例）：Modify 里必需的一项（Lie type、Coefficient ring 等）选定以后可以换，不能选回 "Choose …"。
  可选的项不受影响。还没选任何东西时，旁边的 Edit 变灰。
- **状态**：已改。

## 22. KL polynomials 停在一个截面上，用户会以为 A₃ 的 chamber 是二维的

- **用户（2026-12-26）**："这里可以加一步move slice查看更多的Weyl group元素的系数，避免用户以为A_3的chamber长成二维"
- **做法**：末尾加一步 "Each chamber of A3 is a cone in space. Drag Move slice to see more chambers."，
  做完显示 "A3 has 24 chambers. Each slice shows only some of them. ✨"。
  离开起点 0.5 才算完成（太近时新出现的 chamber 小得看不清），之后拖回去也行。
- **数过**：正中的截面有 12 个 chamber，往一边拖多出 6 个，往另一边拖多出另外 6 个，合起来 24 个。
- **步数**：Guide me 5 步，Show me how 3 步。
- **状态**：已改。图：同一文件夹的 `kl-move-slice.png`

## 23. 后记名 "Mirror symmetry" 是数学物理的专有名词

- **用户（2026-12-26，目录截图）**："Mirror symmetry是数学物理专有名词，放这里容易引起误会"
- **做法**：标题改成 "Weyl group symmetry"。网址里的 id `mirrors` 不变；教程里把墙叫 mirror 的句子也不变，那里说的就是反射。
- **状态**：已改。

## 24. Tensor products 的 Guide me：任意权都行；补上 ⊗ⁿ、Sⁿ、Λⁿ

- **用户（2026-12-26）**："Tensor products的guide me没必要教学点击V(0,0),任意即可；另外Sym^2和反对称积的教学漏了"；
  "S²、Λ² 按钮之前可以给一个^\otimes 2的教学"
- **做法**：Guide me 五步：⊗ 加任意一个权 → 改任意一边（Count 分支在这里）→ 清空后任选一个权，按 ⊗ⁿ → Sⁿ → Λⁿ。
  后三个按钮会直接互相替换，每步只按一下。Show me how 仍是两步，从 V(0, 0) ⊗ V(0, 0) 开始。
- **为什么要清空**：S² 作用在乘积的一边没有意义（第 11 条因此去掉过一步），所以要先回到一个 V( )。
- **规格**：`implement_plan/tasks/2026-12-26-tensor-squares.md`

## 25. Plethysm 第 3 步：不会拖标签的人会在 λ 和 χ 之间来回点

- **用户（2026-12-26，两张截图）**："这里λ的建议其实应该是拖动到左边而不是点击；不会拖动的用户可能会不断地点这两个标签而循环往复"
- **原因**：两个标签在同一个窗格里，点哪个就顶掉另一个，提示也跟着换。
- **方案（用户已定：第 2 次先正经提醒，第 4 次起才调侃，点击照常切换）**：
  1. 缺哪个就直接说把哪个拖到另一个窗格，拖一次就完成，不再先让人点。
  2. 点击不拦。第 2 次起 "Don't click it: drag the λ tab onto the left pane."；第 4 次起 "Click, click, click… 🙃 Drag the λ tab onto the left pane."。
     提示一直留到拖对为止。
  3. Young 教程末尾的 Tip 有同样的循环（λ 和 μ），用同一套提示（用户："Young 教程末尾的 Tip 也一起改"）。
- **顺带修的产品问题**：按完 Sⁿ 再按 ⊗，会写成 S^2 ⊗ (V(4, 1))。现在接在整项后面。

## 26. KL 是什么的缩写，教程和工作区里都没写

- **用户（2026-12-26，KL 2/5 截图）**："这里可以解释一下KL是什么的缩写(简写只是为了展示简洁，当时用户未必知道名称，知道了他就可以google了)"
- **现状**：全名在教程目录、每一步的提示和工作区里都没有出现过。
- **方案（用户已定："三处都写"，下拉菜单不动）**：
  1. 第 2 步的提示改成 "Set Labels to KL (Kazhdan–Lusztig)."
  2. 目录里的标题改成 "Kazhdan–Lusztig polynomials"：Show me how 和 Show me the result 都跳过第 2 步，只能从标题看到全名。
  3. 图上的提示改成 "Click a chamber to see its Kazhdan–Lusztig polynomials."，教程外也看得到。
  下拉菜单里仍是 KL。

## 24–26 的状态（2026-12-27）

已改，未提交。Tensor products、Plethysm、KL 三篇在 1280x720 和 390x740 通过，Young 教程和 character 的浏览器测试通过，输入测试通过。
自己用别的权走过一遍 Tensor products，按错按钮也能被带回来。全套测试留到提交前。

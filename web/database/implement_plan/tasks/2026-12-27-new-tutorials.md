# 新教程：推荐顺序和工作区缺口（讨论稿，未定）

用户（2026-12-27）："1.高维的assets如何处理，选择slice/proj,如何调整2d slice,如何选择整的2d slice; 2.如何画出一个扭结并查看它的性质(介绍扭结的多种画法，多分支)
3.如何画出一个dual graph(介绍dual graph的多种画法，多分支)并查看它"；"做不出来的步骤说明之前的工作有问题，刚好查漏补缺"

以下都在 1500×950 的窗口里用真实鼠标试过；标"未试"的除外。补哪些、先做哪篇，等用户定。

## 扭结（先做；用户："先做扭结吧，我感觉每种画法是平行的，按照mosaic_calculator.html里面的规则我还可以拖动tiles来得到扭结，但是我猜新的页面又漏了"）
步骤是草案，等用户点头。四种画法平行，放在同一张卡片里，一种一行；最后两步相同。

| 画法 | 前几步 |
|---|---|
| One stroke | New object → Mosaic Diagram；沿淡线一笔画完；Generate Knot / Link |
| Tiles | New object → Mosaic Diagram；Mode 选 Tiling；中间放三线交叉的一块，周围放六块小弯（点击旋转）；Generate Knot / Link |
| Preset | New object → Knot / Link；Preset 选 Figure-eight knot |
| PD code | New object → Knot / Link；填 PD 码；Apply definition |

相同的结尾：打开 Knot / Link Information 读名字 → 点一个交点，看名字变不变。

用户 2026-12-27："照方案做，先补 6 处缺口（含大图能画），再写四种画法，每种占卡片里一行"。
规格：`2026-12-27-knot-gaps.md`（缺口）、`2026-12-27-knot-tutorial.md`（教程）。

动手前的试验改了两处：
- 7 块 tile 的拼法不用了：三个交点在同一块里，换出 trefoil 时必然弹 "Cannot sync"。改用 6 块（三块交叉、三块弯），直接就是 trefoil，换任何一个交点都变 unknot。一笔画走同样的 6 格。
- Definition 只认 JSON，Information 自己显示的 PD[X[…]] 贴进去会报错。填 PD 码这一篇需要它，一并改。

缺口已补并在浏览器里验收（2026-12-27）。教程 "Knots and links" 已写好并验收：四种画法加结果页，1280×720 和 390×740，鼠标和触屏。
用户 2026-12-27 看到一笔画的提示线："提示的know太丑了，没有好的弯曲弧度"。原来是把边的中点用直线连起来，外面还多一个虚线圆。现在用棋盘自己的圆弧画，和画出来的线重合；画完后提示线消失。

验收时另外修的：
- Mode 选 Tiling 后保存再打开（或教程里按 Back），面板显示 Tiling，却是 Draw 的控件，tile 列表不见了。旧版本就有。`mosaic_panels.mjs` 的 `afterRestore`，一行。
- 点交点后，扭结图下面的提示从两行变一行，图会跟着变大下移。现在那一行固定两行高。

用户 2026-12-27："修两处小问题"。两处都已修：
- 缺口 11：`.workspace-object-native-inspector` 的高度是 100%，而它上面还有一块小图，所以多出一段空白。放在主区域时滚到底能看到约 500 px；放在旁边时按 Tab 走过 tile 会把上面的控件顶走。改成 `height: auto`，21 种 Modify 面板的控件位置都没变。
- Preset 现在按对象的数据显示是哪个预设；换过交点或改过定义就回到 "Choose a preset…"，Undo 后又显示出来。新建的 K 显示 "Unknot"。

用户 2026-12-27："提示加化简 Tip"（在预览里点了 Show me how，提示和页面不符）。已做：有没保存的预览时提示按 Discard；K 变成 unknot 后多一条可跳过的 Tip，教 Try simplifying。细节在 `2026-12-27-knot-tutorial.md` 末尾。

## 待改清单，三条都已做（用户 2026-12-27："在我建议结束之前先不改，因为它们可能相互影响"）
用户说建议提完之后，再一起商定、一起动手。2026-12-27 用户："提完了，按这个方案开始做"。规格：`2026-12-27-mosaic-one-board.md`（产品）、`2026-12-27-knots-one-start.md`（教程）。对比图：`one-board-before-after.png`、`line-band-before-after.png`、`one-start-before-after.png`。
1. "这里的highlighted line很影响观感，看不清，或许可以改成半透明的虚线？我不知道虚线会不会更看不清"（Drag tiles 3/7，也影响 4/7 和一笔画）。对比图 `line-styles.png`。**已定**（用户："一笔画用 B，转 tile 用 C吧"）：一笔画用整条浅色宽带；转 tile 时宽带只画在当前这一格里。
2. "这个modify panel太长了，你有啥建议？或许还是应该把第三个塞主界面？"（D · Modify，Tiling 时 987 px，其中小图连 Clear 约 360 px）。**已定**（用户："画板和工具都放主界面（推荐，示意图 2）"）：只留主界面一张画板，工具跟着它；Modify 只剩 Name、Mosaic space、Diagram、Preset、Generate；新建 Mosaic Diagram 时同时打开画板；去掉 "Decorations belong to this diagram…"。用户："或许工具就像2d slice中的display option一样，可以点开来看更多内容"。方案（示意图 `board-tools-mockup.png`）：用现成的 `__mountDisplayOptions`，叫 Drawing tools，默认收起，展开时向下延长；open ends 和 Clear 一直显示在同一行。里面是 Mode，以及当前 Mode 的选项（Tiling 时是 Click action 和 tile 列表）。
3. "我不希望用户在教程界面就开始选画图方式，它们在开始阶段应该都是一样的"；"四种画法的开头我建议都从Mosaic Diagram 开始，这样用户有更多的修改空间"。**开头已定**：都从新建 Mosaic Diagram 开始。方案：卡片只留 Show me the result 和 Guide me；第 1 步新建 D（画板同时打开），然后在提示框里选 Draw one stroke、Drag tiles 或 Choose a preset；之后共同的结尾是 Generate、Information、换交点、Tip。先前说的 K 的 Source "+" 不做了。需要补：D · Modify 的 Preset。独立页面有五个画板预设（Hopf、Solomon、Whitehead、trefoil、figure-eight，都是 5×5 六边形，和新建的 S 一样），工作区只留下了它们的 PD 码。PD 码画不到板上（独立页面也没有这个功能），**已定**（用户："单独一篇后记"）：主教程只有三种画法；PD 码在卡片下另起一行后记，从新建 K 开始。

## Knots and links 的 Show me the result（已做完，待用户看；用户："一个一个问题讨论清楚再开始"）

实现见 `2026-12-27-board-clicks.md` 和 `2026-12-27-knots-play.md`；前后对比图 `ui_review_screens/2026-12-27-new-tutorials/knots-before-after.png`、`knots-steps.png`。
- **已定**：目标是看扭结的性质，并且"点交点，看性质跟着变"。
- 用户提议：点左边画板上的交点；一开始不放右边的抽象扭结，简化时再引入。
- 已试（trefoil，点第 3 行第 3 格）：Draw 模式下右键单击会换上下，Information 立刻从 trefoil 变成 unknot，交点数仍是 3；左键单击没有反应；Click action 选 Reorder pairs 后左键单击也可以。右键在 iPad 上用不了。**已定**：Draw 模式下左键单击也换上下。
- KnotInfo：**已定**，链接保持原样。用户："KnotInfo不链到指定图页就没有太大链接的意义了"，"不会自动去抓他们的内容"就够了。
- Click action（用户："这样click action就可以简化了；我其实希望画扭结的过程能顺便教学click action中的各类效果"）。同一个交点试过三种效果，图 `click-effects.png`：Rotate 转 60°，断开（2 open ends）；Reorder pairs 换上下，得 unknot；Randomize 保留用到的边、随机重新连接，一种结果是 Hopf link（Components 2），另一种是 unknot。**已定**：Draw 模式下拖动总是画线，去掉 Draw edge；两种模式用同样三项，Draw 默认换层次那一项，Tiling 默认 Rotate；去掉 New pair layer（新画的线总在上面）和 Draw preview（固定为 Shade）。名字**已定**：Reorder strands、Rotate tile、Reconnect strands（用户指出三条线叠在一起时 Switch crossing 不对）。已试，图 `reorder-three.png`：每点一下，最下面那条换到最上面，三下回到原样。保持这个固定轮换，不加处理（用户："在画的时候注意下"）：新画的线在最上面，按从下到上的顺序画就能得到想要的叠法。Reconnect strands **已定**：保持随机，但一定避开当前连法（只换先后不算换）。用户："随机会有更多趣味性，你也可以让玩家乱画(只要没有open ends)然后随便乱点得到任意扭结，这种教程会更有趣"。教法：一笔画完点一个交点，unknot 变 trefoil；拖 tile 时教 Rotate；结尾教 Reconnect，得到链环。**已定**，见下面的六步流程。
- 乱点时名字常常认不出（Not identified 或 2 component link）：四个预设各随机点 400 次，trefoil 74 次，figure-eight 201 次，Whitehead 130 次，Solomon 139 次。先用现成的 `simplify` 化简再认，剩 0、13、8、0 次；剩下的是扭结或 Hopf link 旁边另有一个圈，或表里没有的三分支链环。建议：认不出时先在后台化简再认，图和编码不变；没有交点的单个圈现在显示 "0_1"，改成一样的 "unknot (0_1)"。**已定**。
- Show me the result 放乱点（用户："随便搞个没有open ends的link(至少4个交点)然后让用户随便乱点"）。模拟（各玩 60 局，每局点 8 下 Reconnect）：平均看到的不同名字，Solomon 3.4 种，figure-eight 4.1，Whitehead 4.4，Borromean rings 5.1；后者 70% 的时候不是 unknot 或 unlink。建议用 Borromean rings：6 个交点，12 格，第一下总得到 Whitehead link（6 个交点各 2 种连法，12 种全试过）。结果页打开时 Click action 设为 Reconnect strands。图 `random-play.png`。格子：
  `(2,3)[[2,4],[1,3]] (3,3)[[4,0],[3,5]] (3,2)[[4,0],[5,1]] (2,1)[[5,1]] (1,2)[[0,2]] (1,3)[[0,2],[1,3]] (2,4)[[2,4]] (3,4)[[2,4],[3,5]] (2,2)[[0,2],[5,1]] (1,4)[[1,3]] (4,3)[[3,5]] (4,2)[[4,0]]`。表里叫 link L6a4，要像 Hopf link 那样加上俗名。**已定**（用户："可以"）。
- Bug（用户："点一个会导致其他交点的上下改变"），已重现：在 K 的图上点一个交点，有时整张图翻面，看起来别的交点也变了；数据只改了被点的那个，名字也对。原因：`js/math_workspace_knot_drawing.js` 的 `layout` 取最长的面当外圈，并列时看端口编号，而换上下会改端口编号。改法：并列和起点都按（交点，边的标号）决定，换上下不影响它；改 1 行、加 1 行，已在草稿里验证：六个图逐一换交点，跳动从 54/374 变成 0/374，浏览器里重走 36 次点击从 6 次变成 0 次。要配一条测试。**和这批一起改，等用户确认**。
- 结果页版式和文字，示意图 `result-page-mock.png`：主区只放 D 的画板（不分屏，不放 K 的图），右边放 K · Information；标题 "How many knots and links can you find?" 被否（用户："太刻意了，用户不会想数可能的扭结种类数的"）；改为 "Borromean rings: no two of them are linked. ✨"，下面一行 "Click a crossing and watch the properties change."（和其他结果页一样，标题说打开时图上是什么）。版式和文字**已定**。
- Guide me 的流程，**已定**（用户："可以 六步照做，一笔画保留浅色线，也允许自由乱画。"）：
  1. 新建 D。2. 选画法（三种不变）；一笔画保留浅色线，文字改成 "Follow the line, or draw any closed curve that crosses itself."（现在的判断本来就接受任何自交的闭合曲线，只是没有告诉用户）。
  3. Generate Knot / Link：产品改为右边打开 K · Information，不再切到 K 的图，画板留在主区；原来的 "勾选 Information" 一步省掉。
  4. 点画板上的交点：Reorder strands（Tiling 模式默认是 Rotate tile，先提示改 Click action）。
  5. 把 Click action 改成 Reconnect strands，随便点，名字跟着变。
  6. Tip（可跳过）：打开 K 的图，按 Try simplifying。抽象扭结到这时才出现。
- Generate 按钮的位置（用户："你觉得Generate knot/link的位置合适吗？"）：现在在 D · Modify 最下面；390x740 时画板底边在 y=570，按钮在 y=1068，要往下滚。建议挪到画板下面 Clear 的旁边，只显示当前 Diagram 类型对应的那一个（扭结时没有 Generate Dual Graph），D · Modify 里去掉这两个；窄屏换行。示意图 `generate-position.png`、`generate-position-narrow.png`。**已定**：只显示当前类型的那一个，而且真的能生成时才能点（用户："这个可以有，并且需要真的能生成(比如说没有open ends)才生成"）。判断不能只看 open ends：对偶图可以有 open ends（就是 legs），但至少要有一个顶点；所以直接用现成的 `fromMosaic` 试一次，成功才亮，实测不到 4 毫秒。建议：不能生成时变灰、不隐藏；点灰按钮时在画板下面显示一行原因（用现成的错误文字）。**已定**：变灰，不隐藏。
- Weyl chambers / KL polynomials 的提示 "Press Edit next to Lie type."（用户："Lie type表示这一行，next to 就感觉不在这一行"，建议 "Press the edit button in the Lie type row"）。建议短一点："Press Edit in the Lie type row."。只有一处文字（`js/math_workspace_tutorial_catalog.js` 的 1292 行，几篇教程共用），另改三处测试。**已定**，用 "Press Edit in the Lie type row."。

## Knots and links：Drag tiles 那几步（已做完，待用户看；规格 `2026-12-27-drag-tiles.md`）

- 用户（2026-12-27）："感觉这里白的部分有点多而不整洁，另外其实可以教学点击空白时会自动填tile的功能和拖出canvas会删除的功能。"
- 实测：选中（或刚拖过）一个 tile 后，点空格子会放下同一种；拖出画板会删除；落在六边形外的米色边上不删，会弹回去。
- 建议 1：画板和工具合成一整块白，里面都能用；示意图 `tiles-white-area.png`。所有用到画板的步骤都这样。用户改了 Click action 时提示改回 Rotate tile。
- 建议 2：第一个交点照旧拖，后两个改成 "Click the highlighted hexagon to place the same tile."；三段弧也一样（拖第一个，点后两个）。拖仍然算数。
- 建议 3（用户已改定："教'拖出画板删除'可以在用户点错tile的时候教学，六个 tile 放好后就没必要画蛇添足了"）：六个放好后的文字不变。一出现放错的 tile（格子不对，或者种类不对），马上圈出它，提示 "Drag this tile off the board to delete it."，删掉后回到原来的提示；不再等到最后才说 "Drag the other tiles off the board."。
- 建议 4（产品）：落在六边形外的米色边上也算拖出去，直接删除。

## Knots and links："Enter a knot as text"（原 Type a PD code；已做完，待用户看）

- 用户（2026-12-27，截图 3/5）："这里直接暗了，另外也没有解释PD是啥缩写，教程标题可能大家就已经看不懂了"
- 原因：打进第一个字，教程就只亮 Apply definition；Definition 变暗，要照着打的代码也从提示里消失。
- 建议 1：整个 K · Modify 一直是白的、能用；Definition 里的代码和提示里的一致之前，一直圈 Definition、一直显示要打的代码；一致以后才圈 Apply definition。用 Load preset 载入也算完成。示意图 `pd-step-proposal.png`。
- 建议 2：这一步写成 "Replace the Definition with this planar diagram (PD) code: PD[…]"；K · Modify 的说明和图下面的 "PD code" 也写全名 "planar diagram (PD) code"。
- 建议 3：标题 "Type a PD code" 改成 "Enter a knot as text"（目录和结果卡片两处）。
- 建议 4（产品）：代码没打完时的红字 "Unexpected end of JSON input" 改成 "This code is incomplete. Check the brackets and commas."。
- 用户："用第一个吧，反正我也不知道是啥，在用户输入[这串代码]的时候可以解释一下能在https://knotinfo.org/ 中找到" → 提示写成 "… planar diagram (PD) code from knotinfo.org: PD[…]"。已核对：KnotInfo 的三叶结是同一串 `[[1,5,2,4],[3,1,4,6],[5,3,6,2]]`，直接粘贴这种写法也算对。
- 实际的红字是 "Could not read this code. Check the brackets and commas."（不只是没打完时会出现）。

## 不能点的按钮（已做完，待用户看）

- 用户（2026-12-27，截图 2/5 的 Back 和 Next）："我一直觉得不能点的按钮和次要按钮一直分不清楚，你有啥建议吗？"
- 查到：整个 workspace 没有统一的"不能点"样式。提示条的 Next 只把字调浅一点；Split view、Copy、Download 不能点时和能点时完全一样；Refresh 不能点时还是实心绿色。
- 示意图 `disabled-buttons-proposal.png`：A 灰底、无边框、灰字（推荐）；B 整个变淡；C 只把 Back 的边框去掉。
- 建议：一条共用规则，workspace 里所有按钮（包括画板里的 Generate Knot / Link、χ 的 Terms）都用 A，原来零散的几条删掉。独立计算器不动。
- 用户："写成一条共用规则，零散的几条就可以删掉，使用A; knotinfo.org希望能是链接，不需要把整个网址作为放在上面…另外教程文字我好奇为啥不能复制粘贴，我平时得重新自己输一遍也不方便"
- 做法：颜色只在 `css/math_workspace_palette.css`（`--ws-btn-off-*`）定义，画板里的按钮（`dock.mjs`）引用它。没有边框的小图标、菜单项和输入框不变。
- 教程文字原来选不中是因为提示条写了 `pointer-events: none`，现在文字部分可以选；提示里的 "KnotInfo" 是新标签页打开的链接。

## 高维切片（推荐第二篇，立方体那张卡片的后记）
- 用户（2026-12-27）："高维切片我想先补上slice和proj，有很多对象只实现了一个。高维的我之前用到是键盘快捷键来调整"。
- 3 维和 4 维实测（逐个勾选，看画布有没有变）：两样都有的是 Polytope、Sphere、Point、Vector、Roots、Lattice、Voronoi cell、Tropical polynomial、Rational cone；只有 Slice 的是 Weyl chambers、Formal character、Equations；只有 Proj. 的是 Fan、矩阵。
- 键盘实测：工作区里点一下图以后，W/S 或 ↑/↓ 移动，A/D 或 ←/→ 转动，数字键选转动平面（1、2 换前一个方向，3 到 9 换后一个），和独立页面一样；例如按 1、4 再按住 D，就在 v₁v₄ 平面里转。没有提示，触屏也没有对应的办法。下面缺口 8 的"看起来就是三维立方体"只对鼠标拖动和 Move slice 成立。
- 用户同意先补 Fan 的 Slice、Formal character 和 Weyl chambers 的 Proj.；"Vector和矩阵严格来说一般不会有codim 1 的东西，所以一般维数>3就不应该有普通的slice. 有理系数的slice另说"。规格 `2026-12-27-slice-layers.md`。Equations 的 Proj. 不做。
- 用户："'Proj. 上的数字只能看，不能点'这是有理系数的slice才会出现的问题，正常来说(generically)不会重叠在一起，我们之后得单独处理有理系数的slice" → Proj. 上没有重叠的数字和 Slice 一样能点；重叠的留到有理切面一起定。
- 已做（待用户看）：规格 `2026-12-27-slice-layers.md`。Fan、矩阵有 Slice，Weyl chambers、Formal character 有 Proj.；Proj. 上只对应一个权的数字能点，重叠的不能；V(λ) 的投影只列举长度不超过 |λ| 的权，所以四维、五维也能画。
- **待定**：整数（有理）切面上，Vector、矩阵、Point、Lattice、Roots 怎么显示；键盘快捷键的提示和触屏的代替办法。
- Proj. / Slice、转动在 "Two ways to see a cube" 里教过，Move slice 在 tropical 里教过，不重复。
- 后记一：输入整数基底 v₁ = (1, −1, 0)、v₂ = (1, 1, −2)，立方体的切片是正六边形；拖 Move slice 变成三角形。已试，图 `slice-hexagon.png`；表格里每一列是一个 v，按行填会切出矩形。
- 后记二：四维立方体。要先补缺口 8。

## 对偶图（推荐第三篇）
- 主教程：一条稳定曲线的三种画法 graph / RS / alg curve，Invariants 里读亏格。三种视图试过。
- 后记：手画；Boundary Divisors 看退化。Boundary Divisors 未试。

## 缺口
| # | 哪里 | 现象 | 建议 |
|---|---|---|---|
| 1（已补）| Generate Knot / Link、Generate Dual Graph | 曲线没合上时点了没有任何反应，也没有报错（代码里有报错文字，页面上看不到） | 显示原因 |
| 2（已补）| 画曲线 | 一笔回到起点格子仍不闭合，要再多划一格 | 回到起点格子就自动接上 |
| 3（已补）| 大图 D · Mosaic Canvas | 点击和拖动都没有反应，只能在 Modify 的小图里画 | 大图也能画 |
| 4（已补）| K · Knot / Link Diagram | 图的下端被切掉，要滚动才看得到 | 按窗格大小缩放 |
| 5（已补）| 大图，Dual graph 模式 | 直边那一格是空白，小图里有 | 修 |
| 6 | 对偶图，画边 | 起点会多出一条半边，结果里变成标记腿 | 和 2 一起改 |
| 7（已补）| K / G · Modify，跟随 Mosaic 时 | Load preset 和 Apply definition 两个按钮叠在一起 | 跟随时不用的按钮不显示 |
| 8 | 四维以上的切片图 | 拖动只转前三个方向，Move slice 只沿第三个方向，四维立方体看起来就是三维立方体 | 让拖动能选用第四个方向，做法待谈 |
| 9 | 整数切片 | 方程写成 −0.71x₂ + 0.71x₃ = 0.00，而不是 x₂ = x₃ | 整数基底时约成整数 |
| 10（已补）| 画扭结时 | 独立页面在图下写着 "2 open ends"，旁边有 clear；工作区两样都没有，不知道哪里没接上，也不能一次清空 | 补上这两样，和 1 一起解决 |
| 11（已补）| D · Modify，Tiling | tile 列表在小图下面，再往下是大片空白 | 去掉空白 |

## Toric variety（2026-12-27；5 处画面和点击的缺口已补，教程方案待用户定）

用户："现在是不是可以做一个高维的教程了？或者做一个Toric variety的教程，我自己当初提了不少需求但是自己还没学，不知道哪些需求实现了哪些没实现"

八月的原始聊天已找不到，清单按 `analysis/toric_cone_realization.md` 和独立页面整理。

- 能用（浏览器实测）：由射线造锥；锥的面与轨道；光滑、单纯、重数、类群、K、奇点；P^n 和加权 P 的扇；用自己的锥拼扇，拼不上会说明原因；不变除子、Cl、K；选定格点 m 后算 div(χ^m)。
- 画面和点击的缺口：点扇里的锥或射线没反应；在 Cone Faces / Orbits 里选面，图上不变；标签露出 `rho\_2 (D\_1)`，而且 ρ 和 D 编号对不上；P² 的锥不填色，P³ 的锥全是同一种颜色；点格点不会带出 div(χ^m)（来自 12-24 的报告，编号 08）。
- 一直没做（设计文档列为以后）：一般线丛和支撑函数、除子的多面体与截面、Hilbert 基和方程、粘合映射、X(C) 的图。blow-up 在代码里也没有。

用户："先做 Toric / 先补 5 处画面和点击的缺口，再给你 P² 教程的分步方案。" 规格：`2026-12-27-toric-picture.md`。

### P² 教程方案（用户 2026-12-27 同意，已实现；规格和报告见 2026-12-27-toric-tutorial.md）

验收时另外改了：框架线画在对象下面；ρ 标签放在射线旁边；P³ 里正对视线的射线画成点并带标签；第 6 步完成后虚线圈消失；标签默认打开。截图：toric-lesson.png、toric-product-before-after.png、toric-card-result.png。

- 卡片：Toric varieties。Show me the result：左边 P² 的扇，右边 Fan / Orbits，"Click a cone, a ray or the origin."
- Guide me：1 New → Fan；2 Dimension 改成 2；3 打开 Σ；4 点一个锥（固定点）；5 点一条射线（1 维轨道）；6 点原点（开轨道）；7 fan preset 换成加权 P(1,1,2)，点出哪个固定点是奇点。
- 要先改的产品小处：图下的说明写出 singular；fan preset 选了就生效，去掉 apply；Modify 里代码样子的公式去掉；射线上的圆点画在本原向量 u 上（现在画在长度 4 处，没有含义）。
- 以后的后记：用自己的锥拼扇；点格点看除子；P³ 拖切片，接高维教程。

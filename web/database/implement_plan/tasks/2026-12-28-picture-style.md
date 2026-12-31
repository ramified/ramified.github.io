# 图形规范（figure style guide）——用户 2026-12-28 已验收草图

实现规格：`2026-12-28-picture-style-impl.md`（第一批，所有图的画法），`2026-12-28-graph-metric-impl.md`（第二批，Γ 并进 Graph）。最后一条意见：Dynkin 图里被选中的 2「已经深色了，又比较大，整体很不协调；其他没啥问题」→ 所有顶点一样大，选中只靠实心。

用户 2026-12-28：橙色不好看，和其他元素不统一；参考 Σ | P 那张图；觉得各个图没有统一的规格。

现状并排图：`implement_plan/ui_review_screens/2026-12-28-picture-style/now.png`。

## 现状

| 图 | 底色 | 颜色 | 字体 |
|---|---|---|---|
| Slice / Projection（toric、cube、tropical、character、Weyl） | 米白 `#fffdf8` + 浅网格 | 低饱和，每类对象一种 | 数学字体，和对象同色 |
| Knots | 米白 | 低饱和，每个分支一种 | — |
| Graph | 米白 | 亮蓝 `#2563eb`、深蓝 `#1e40af`、亮红 `#dc2626` | 等宽 |
| Γ（Tropical curve） | 白 | 每条边一种颜色，点亮蓝 | 界面字体 |
| 零点/极点 | 白 | 绿、红褐 | 界面字体 |
| Young | 灰白 | 格子的色相表示 hook length，黑线 | 等宽 |

## 规范（以 Σ | P 为准）

1. **底**：米白 `#fffdf8`。坐标有意义才画网格和轴。
2. **颜色**：每个对象一个主色，从现有的低饱和色里选；一张图最多两个主色。多种颜色只用来区分区域或分支（锥、chamber、tropical 的区域、link 的分支）。
3. **面**：同一主色的浅色。
4. **线**：主线 2.8px，辅助线 1.4px，同色。
5. **点**：主色浅填充 + 1.6px 主色描边。
6. **文字**：图里的数学文字用数学字体，和所属对象同色，不压线。
7. **强调**：只靠粗细、实线虚线和大小，不加新颜色。
8. **关系图**（Variety and Sheaf Overview、Category and Functor Overview）：所有线和名字用青绿 `#2f7d70`。映射是带箭头的主线；层到底空间是不带箭头的细线。选中只用外框或加粗，不换颜色。

## 用在 Graph 和 J 上

- 图：青绿 `#2f7d70`（和多面体 P 同色）；open ends 画成同色细线，去掉红线和粉点。
- 数字点和 E：蓝（用户 2026-12-28：「我怀疑蓝色更合适」）。用户选了蓝 2 `#4f73c6`，草图 `point-colour.png`。不用棕的理由：J 的网格是米色，浅棕的重复点容易和网格混；红绿色弱时棕和青绿的差别只有蓝的一半左右。极点的 × 仍用棕。
- 草图：`implement_plan/ui_review_screens/2026-12-28-picture-style/graph.png`。
- half edge（leg）：同色细线，末端不画点。leg 只有一个顶点，另一端是开的；画点会像一个 valence 1 的顶点。那个点现在还是拖动的把手和标签的位置：拖动改成抓线的末端（命中范围不变），标签写在末端外侧。用户说「其余照草图改」。

## 用在零点/极点和 Young 上

草图：`implement_plan/ui_review_screens/2026-12-28-picture-style/zeros-young.png`。

- 零点/极点：米白底；零点是浅青绿圆加细描边，极点是棕色 ×；临界带是浅青绿；数字和 ρ₁ 用数学字体。不画网格，因为 ρ 的高度只是示意。
- Young（第二版草图 `graph-young-2.png`）：去掉黑框；所有格子同一种浅青绿 `#d3e5df`（用户：看不出为什么要填不同的绿色）；数字用数学字体，字号从格子的 0.38 倍放大到约 0.52 倍；外轮廓 2.8px，格线 1.4px。Display options 里的 `Shade by hook length` 保留、默认不勾，勾上才按 hook length 变深浅。

## 漏掉的图（2026-12-28 补，草图 `missing.png`，待用户验收）

用户：「另外你看看还有没有别的图没有记入修改？比如 dual graph 中的另外两种 view」「我想着所有图一口气统一了」。

| 图 | 改法 |
|---|---|
| Graph · RS | 所有曲面同一种浅青绿 `#d3e5df`、青绿描边；node 是空心圆，marked point 是实心点，标签用数学字体 |
| Graph · alg curve | 每个分支一种低饱和颜色（分支会相交，颜色用来认是哪一支）；marked point 和标签跟所在分支同色；node 是深灰空心圆 |
| Boundary Divisors 的小图 | 和 Graph 同一套；`emph` 的橙色改成加粗，去掉颜色下拉框（只有 none / 橙 / 黑） |
| 棋盘上的 Graph | 红线改青绿；棋盘外框的黑粗线改灰；open end 的标记不变 |
| Dynkin、marked Dynkin | 黑线改青绿，底改米白，数字用数学字体；marked 实心；短根仍用浅底区分 |
| Strands | 去掉网格（没有坐标含义），标签用数学字体；颜色不变；左上角 `4 strands` 字号不变，避免压标签 |
| 2D Weight Slice | 底改米白，λ 青绿、μ 棕 |
| Kostka tableaux、Weyl orbit、LR 等结果里的小杨图 | 青绿细线、浅青绿底、数学字体（没有单独画草图，和 Young 一致） |
| 坐标系的箭头（u₁、ω₁ 等） | 现在是橙红 `#b05835`，建议改成棕 `#7f5b3b`，和 Σ 的射线一致（没有画草图） |

已经符合、不改：toric、cube、tropical、Weyl chambers、KL、knots（分支颜色）、Place Ramification。
2026-12-30 补：AR quiver、小箭图和 starting function 图原先漏掉，用户指出后按 Dynkin 图的画法改：米白底，青绿线 1.4px，τ 是同色虚线（更淡），维数向量用青绿数学字体，顶点青绿描边、选中为实心，隐藏坐标时的 0 用同色浅字。
2026-12-29 更正：Category / Sheaf overview 原先算作符合，用户指出红褐色的线不对，按规则 8 改。
不在这批：标着 experimental 的 Homology、Poincaré disk、Universal cover、Hyperbolic metric 等。

## 范围

所有图合成一批改，改完再把 Γ 并进 Graph。零点/极点的文件由另一个会话等着，做完后通知它。

## 做完以后

零点极点教程的改动（`2026-12-28-meromorphic-functions.md` E 节）排在本规范之后。用户确认规范、共用文件的改动告一段落后，发消息通知会话 `local_1ff403b5-f53e-4484-8e91-5e17f4aec6fe`，并写明零点/极点那张图改了什么。

# 图形规范：实现规格（第一批，只改画法）

规范和理由见 `2026-12-28-picture-style.md`。用户 2026-12-28 已验收草图（`implement_plan/ui_review_screens/2026-12-28-picture-style/` 里的 `graph.png`、`graph-young-2.png`、`zeros-young.png`、`point-colour.png`、`missing.png`）。
这一批**只改颜色、线宽、字体、点的画法**，不改数据、布局算法、交互、命中范围。Γ 并进 Graph 是下一批，不在这里做。

## 工作约定

- 只改 `js/math_workspace/sources/**`、`js/math_workspace/build/**`、`js/math_workspace_*.js`、`css/math_workspace.css`、`math_workspace.html`、`math_workspace_tutorials.html`。生成文件用 `node js/build_math_workspace_native_editors.mjs` 重建，不手改。不碰独立的计算器页面、`archive`、`assets/`、`go.html`。
- 不提交，不切换分支，不回退工作区里已有的改动（现在有很多未提交的改动，都是有意的）。
- 很多文件是 CRLF，保持原来的换行。
- 代码尽量少：每个编辑器文件里需要的颜色写成一两个局部常量即可，不建公用的「主题」模块。被替换掉而不再使用的函数、常量、DOM、CSS 一并删掉。
- 教程文案只有英文；新的用户可见文字只有第 2 节那一句。

## 颜色和字体

- 青绿主色 `#2f7d70`；浅青绿（面）`#d3e5df`；浅青绿（点的填充）`#b5d3cb`；青绿上的小字 `#1d5249`。
- 蓝（数字点和 E）`#4f73c6`；棕 `#7f5b3b`；辅助灰 `#7c8a88`；数字刻度灰 `#55606b`；米白底 `#fffdf8`；网格 `#e6dfd0`。
- 数学字体：`"Cambria Math","STIX Two Math","Times New Roman",serif`。变量（p₁、ρ₁、E、λ）用斜体，数字用正体。
- 主线 2.8px，辅助线 1.4px，点的描边 1.6px。

## 1. Graph（`sources/js/mosaic_calculator.js` 的 `renderDualGraphVisualization`、`drawDualGraphVertex`）

- 边：青绿 2.8。
- half edge（leg）：青绿 1.4 的细线，画到 `legNode`，**末端不画点**。标签写在末端外侧（沿 leg 方向再往外约 13px），青绿，数学字体 17px。`legNode` 仍然可以拖动，命中范围不变。
- 顶点：半径 7，填 `#b5d3cb`，青绿描边 1.6；有 genus 时数字用 `#1d5249` 数学字体约 14px，半径按文字放大的逻辑保留。
- 清晰度：画布现在按 CSS 像素建，在高分屏上发虚。按 `devicePixelRatio` 建画布，布局坐标仍用 CSS 像素（指针换算也要跟着改对：`handleDualGraphPointerDown/Move` 现在用 `canvas.width/rect.width`）。这一项应当在 15 行以内；做不到就跳过，并在报告里写明。

## 2. J 和现在的 Γ

- `sources/js/higher_dimensional_slice_explorer.js` 的 `drawJacobian`：曲线全部用青绿；主拷贝线宽 2.8，其余 1.4；E 用蓝 `#4f73c6`，名字用斜体数学字体约 18px，描边（光晕）用 `#fffdf8`。
- `js/math_workspace_tropical.js`：去掉 12 色的 `palette`，`color` 只返回青绿（下一批会整个删掉，这里不用多做）。
- `js/math_workspace_tropical_ui.js`：`blue` 改成 `#4f73c6`。这个文件下一批要删，不做别的。
- 教程 `js/math_workspace_tutorial_catalog.js` 的 `Each edge keeps its colour in J: this is the Abel–Jacobi map p ↦ p − p₀. ✨` 不再成立，改成 `E follows p₁ along Γ in J: this is the Abel–Jacobi map p ↦ p − p₀. ✨`；同步改 `math_workspace_tutorial_input_test.js` 和 `math_workspace_tutorial_tropical_jacobian_ui_test.js` 里的断言。教程里说 “coloured edge” 的提示改成 “edge”。数学排版的正则（`splitTutorialMath`）要能认出这句里的 p₁ 和公式。

## 3. Graph 的另外两种 view（同一文件）

- **RS**：`riemannSurfaceColor` 的 8 种颜色删掉，所有曲面填 `#d3e5df`；轮廓和 genus 的洞从 `#111111` 改成青绿（宽度不变）；`drawRiemannSurfaceNodes`：node 画成空心圆（填 `#fffdf8`，青绿描边 1.8，半径 5；self node 的两个端点半径 4.4）；marked point 是实心青绿点，标签青绿、数学字体。
- **alg curve**：`algebraicCurveColor` 换成 `#2f7d70, #a0673b, #7b5cb8, #c95f93, #6f7f3d, #4f73c6, #b8862b, #5f6b76`；线宽 2.8；node 用 `#55606b` 的空心圆；marked point 的点和标签用它所在分支（`curve.color`）的颜色；genus 数字和标签用数学字体约 17px。
- `drawPlainTextLabel` 只被 Graph 一族用到的地方改成数学字体；其他调用（wander 等）保持不变。
- 这两种 view 的 debug 画法不动。

## 4. Boundary Divisors 的小图（`drawMiniDualGraph`、`drawMiniDualGraphVertex`）

- 和第 1 节同一套画法，尺寸按小图保留（边约 2.1，leg 约 1.2，顶点半径 8 可以改 7）。leg 末端不画点。
- `emph`：强调改成**加粗**，不用新颜色：被强调的边线宽 4.5，被强调的顶点描边 3。删掉 `style` 下拉框（none / orange / black）以及 `dualGraphDegenerationEmphasisStyle`、`normalizeDualGraphDegenerationEmphasisStyle`、`dualGraphEmphasisStrokeColor`、`dualGraphEmphasisVertexColors` 等相关状态、DOM 和 CSS；旧文件里带着这个字段也要能正常打开（忽略即可）。

## 5. 棋盘（`mosaic_calculator.js`）

- `drawGraphTile`：图的边用青绿（不再按分支取 `COMPONENT_COLOR_PALETTE`）；宽度、顶点的点、open end 的标记不变。
- `drawBackgroundBoundaries` 的 `#111111` 改成 `#7c8a88`，宽度不变。knot 的分支颜色不变。
- 先 grep 教程文案和测试里有没有依赖黑色外框或红色图的地方。

## 6. 零点/极点（`js/math_workspace_meromorphic.js` 的 `draw()`）

- 图的底：`#fffdf8`；不加网格。
- 横轴、竖轴、刻度线：`#7c8a88`，1.2；刻度数字 `#55606b`，数学字体 16px。
- 临界带：青绿，透明度 .1；临界线：青绿虚线 1.4。
- 零点：半径 6.5，填 `#b5d3cb`，青绿描边 1.6。极点：棕色 ×，2.8，圆头。kind 不确定、现在两个记号叠画的，照旧叠画。
- ρ₁ 等标签：青绿斜体数学字体 19px，带 `#fffdf8` 光晕（`paint-order: stroke`，3px）。
- 选中的虚线圆：颜色跟着点。
- 只改画法：点的位置、标签避让、拖动都不动。这个文件另一个会话之后还要改，改动要小。

## 7. Young（`sources/js/young_diagrams.js`）

- `redraw()`：底米白；格线 `#e6dfd0`、1px；去掉外框那条黑线；格子填 `#d3e5df`，格子之间青绿 1.4，整个图形的外轮廓青绿 2.8（圆角连接）；hook 数字青绿、数学字体、字号 `0.52 * bsize`；coords 的小字也用数学字体。
- `Shade by hook length`：默认**不勾**（`sources/young_diagrams.html` 去掉 `checked`；读旧数据时 `=== true` 才勾）。勾上时格子的底色按 hook length 变深：青绿，透明度从 .12（最短）到 .45（图里最长的 hook），不再用色相。`hslHook` 换掉。
- `drawGeneralizedCanvas()`（有负行的情形）：正的格子同上；负的格子填 `#eadfd2`、棕色描边；其余灰色的 shift 不变；去掉外框黑线；竖虚线用 `#7c8a88`。
- 结果里的小杨图：同一套颜色（正：`#d3e5df` + 青绿 0.7 左右的细线；负：`#eadfd2` + 棕）。位置：`young_diagrams.js` 约 1126、1348、1383 行，`sources/js/double_young_diagram.js` 约 1826 行，`sources/double_young_diagram.html` 的 `.ssyt-table td`（边框青绿 1px、底 `#d3e5df`、数字数学字体）。如果 `hue` 有别的含义（例如区分不同的项），保留区分，并在报告里写明。
- 杨图的 asset 图标不动。

## 8. Dynkin 和 marked Dynkin（`sources/js/dynkin_diagram_calculator.js`）

- 边、箭头、圆的描边：青绿（宽度 2 / 1.6）；数字：数学字体约 19px，青绿。
- **所有顶点一样大（半径 17），描边一样粗（1.6）**。被选中的顶点只靠实心青绿 + 米白数字区分，不再放大。（用户：2 已经是深色了，又比较大，整体不协调。）
- 长根填 `#fffdf8`，短根填 `#d3e5df`。
- 在 Dynkin diagram / Marked Dynkin diagram 面板里，图的底是米白 `#fffdf8`（现在是白的）。图标和缩略图的底保持透明。
- `rank` 那行小字不动。

## 9. Strands（`sources/js/strand_diagram_calculator.js`、`strand_drawing.js`）

- `drawCanvasBackground` 去掉网格，只留米白底。
- 端点标签：数学字体约 17px。左上角 `4 strands` 那行字体字号不变，确认不碰到标签 1。
- 线的颜色不变。

## 10. 2D Weight Slice（`sources/js/double_young_diagram.js` 的 `drawSliceCanvas` 及旁边的两张小画布）

- 底 `#fbfaf7` 改 `#fffdf8`；λ `#3d6b4f` 改青绿；μ `#a34020` 改棕（箭头、点、图例、HTML 里的同名颜色一起改）；画布上的数学标签用数学字体。

## 11. 坐标系的箭头（`higher_dimensional_slice_explorer.js`）

- `cartesian-frame` 的默认颜色 `#b05835` 改成 `#7f5b3b`；教程和测试里写死 `#b05835` 表示箭头的地方跟着改（例如 `math_workspace_character_ui_test.js:230`）。12028、12082 等处用 `#b05835` 表示「无效」的，不动。
- 旧文件里存着的颜色照旧显示，不迁移。

## 缓存号

改过的 `js/math_workspace_*.js` 和 css，在 `math_workspace.html`、`math_workspace_tutorials.html` 里换新的 `?v=`：`20261228-picture-style-1`。

## 验收命令（node，不开浏览器）

```
node js/build_math_workspace_native_editors.mjs
node js/build_math_workspace_native_editors.mjs --check
node js/build_math_workspace_topology_presets.mjs --check
node js/math_workspace_tutorial_input_test.js
node js/math_workspace_tropical_test.js
node js/math_workspace_meromorphic_test.js
node js/math_workspace_slicing_test.js
node js/math_workspace_mosaic_test.js
node js/math_workspace_topology_test.js
node js/math_workspace_assets_test.js
```

浏览器测试（`*_ui_test.js`）由主会话跑；断言里写死旧颜色、旧字号、`style` 下拉框的，请一并改好（先 grep）。

## 报告

最后的回复就是报告，不用另外写文件：每节改了哪些函数、增删行数（不算生成文件）、跳过了什么、测试结果。

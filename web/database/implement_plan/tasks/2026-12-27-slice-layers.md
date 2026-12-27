# 补上缺的 Slice 和 Proj.

用户 2026-12-27 已同意。先读 `AGENTS.md`。只改工作区自己的代码。

## 背景

工作区切片面板的 Display options 里，每个对象有两个勾选框：Proj.（投影到 v₁v₂ 平面）和 Slice（和这个二维切面的交）。
只在维数 n ≥ 3 时才有两个框；n = 2 时只有一个框，行为不变。

关键代码（`js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`，下称 engine；`js/math_workspace/build/editors/slicing_panels.mjs`）：
`POINT_SLICE_TYPES`、`EXACT_SLICE_TYPES`、`supportsExact2DSliceType`、`isProjectionlessSourceType`、`drawableData`、`exactSliceData`、`drawExactSliceObject`、`drawObject`、`dynkinGrid`、`characterLayer`、`drawWeightValues`、`draw()` 里的 `circles`；面板里的 `__sceneChoices`。

## 要做的

1. **Fan 的 Slice**：每个最大锥各切一刀，全部画出来。用 `toricFanAnalysis(object).cones[i].analysis`（已经算好、有缓存），把 `exactToricConeSlice` 里"由 analysis 求交"的部分拆出来共用；画法和单个锥的 Slice 一样（填充加边线）。不加逐顶点的标签，不登记点击。分析无效时什么都不画。

2. **Weyl chambers 的 Proj.**：只画每个 chamber 的棱，即从中心出发、沿 W·ωᵢ 的射线，不涂色、不加标签和箭头、不能点。
   - 中心与 Slice 用的一致：墙过 0 时是原点，墙过 −ρ 时是 −ρ（`exactWeylSlice` 里的 `rho`）。
   - 用 `drawableData` 返回 `segments`（`drawObject` 已经支持，带远近深浅），长度 `frameRadius()`。
   - 射线按根系缓存，转动视角时不重算。射线太多时（E₇、E₈ 之类，上限 2000 条）不画，用现有的一行提示位置写 "Too many chamber rays to draw."。

3. **Formal character 的 Proj.**：范围内的所有权投影下来，落在同一点的维数相加，用同一个 `drawWeightValues`（Numbers / Dots 照旧）。相加为 0 的不画。
   - Proj. 上的数字只显示，不能点；Slice 的点击不变。
   - Proj. 和 Slice 同时开：Proj. 的画淡一些；某处已经有 Slice 的数字时，那里不再画 Proj. 的。
   - `circles`（根的圆圈避让）要同时算上 Proj. 的数字。
   - 相加可能不完整时（有 Verma module 的项，或者有权落在范围之外），提示一行 "Only weights within the Range are added."。先核对界面上这个滑块确实叫 Range；不是的话用界面上的名字。
   - 点数超过 `LATTICE_PROJECTION_POINT_CAP` 时 Proj. 不画，沿用现有提示。
   - 维数与视角无关：同一组 terms 的维数要按权缓存，拖动转动时不重算。

4. **Vector 和矩阵**（用户："一般不会有 codim 1 的东西，所以一般维数 > 3 就不应该有普通的 slice"）：
   - n = 3：有 Slice，画的是箭头（从原点到终点的线段）和切面的交点；箭头整个落在切面里时画出箭头本身。Proj. 也开着时交点照样要画。矩阵的每一列当作一个向量。
   - n > 3：没有 Slice 框；旧存档里开着的也不画。
   - Point、Lattice、Roots 的 Slice 不变。整数／有理切面的情况另行讨论，这次不做。

5. **默认值不变**：新加的框默认都不勾（Formal character、Weyl chambers 默认只有 Slice；Fan、矩阵默认只有 Proj.）。把 Weyl chambers 或 Formal character 从 n = 2 换成 n ≥ 3 或反过来时，不能出现两层都画的情况；n = 2 时它们仍然只画 Slice。Frame 默认是否显示的判断（面板里那行 `['character','weyl-chambers'].includes`）不变。

不做：Equations 的 Proj.；键盘提示；触屏操作；整数切面。

## 约束

- 代码尽量少，用一般规则，复用现有函数；不为单个类型写重复的画法。删掉因此不再用到的代码。
- 界面文字英文，不加新按钮、新样式。
- 不要改独立计算器（`higher_dimensional_slice_calculator.html`、`js/higher_dimensional_slice_explorer.js` 等）、`archive`、`assets/`、教程文件。
- 工作区里有很多没提交的改动，全部保留；不提交、不切分支。有些文件是 CRLF，保持原来的换行。
- 生成文件（`js/math_workspace_native_editors_v8.js`、`js/math_workspace_editors/*`、`js/math_workspace_native_manifest.js`）只用 `node js/build_math_workspace_native_editors.mjs` 重新生成。
- 如果手写的产品 js 文件（由 `math_workspace.html` 直接加载的）有改动，把它的 `?v=` 改成 `20261227-slice-layers-1`。

## 测试

- 在 `js/math_workspace_slicing_test.js`（或已有的更合适的 node 测试）里加：n = 3 时向量与切面的交点（相交、不相交、落在切面里）；n = 4 时 Vector 和矩阵没有 Slice；A₃ 的射线是 14 条、B₃ 是 26 条；A₃ 的 V(1,0,1) 沿 v₃ 投影时，同一点的维数相加，总和 15；含 Verma 的项会给出提示；`projective-space` 的扇在 3 维切出的多边形总面积等于切面方框。
- 在 `js/math_workspace_slicing_ui_test.js` 里加一小段：3 维时 Fan、矩阵、Formal character、Weyl chambers 两个框都在，勾上缺的那个以后画布有变化，且默认没有勾；4 维时 Vector、矩阵只有 Proj.。写好即可，沙箱里不能开浏览器，由主会话来跑。

验收命令：

```
node js/build_math_workspace_native_editors.mjs --check
node js/math_workspace_slicing_test.js
node js/math_workspace_character_test.js
node js/math_workspace_objects_test.js
node js/math_workspace_tutorial_input_test.js
node --check js/math_workspace_slicing_ui_test.js
```

报告写到 `implement_plan/tasks/2026-12-27-slice-layers.md.report.md`：改了什么、行数、哪些没做或没验证。

## 验收后主会话的修改

- Formal character 的 Proj.：只对应一个权的数字和 Slice 一样能点，圆圈标记和提示也一样；几个权重叠的位置不能点（用户：有理切面之后单独处理）。
- 四维起原来因为画面里格点超过 1800 个，投影整个不画。现在 V(λ) 只列举长度不超过 |λ| 的权；M(λ) 仍然受 Point bound 和 1800 的限制。
- 测试：`math_workspace_slicing_ui_test.js --layers` 单独跑两层的用例（完整的那个测试在它之前就停在一个旧失败上）。

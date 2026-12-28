# Toric 四篇教程：用户走查的问题清单

状态：用户已说"提完了，按这个方案开始做"（2026-12-28）。上面五条是讨论记录，以文末的「实现规格」为准。基于提交 `b9c562c`。

## 1. Dual cones：σ∨ 的定义改用集合写法

- 位置：Show me the result 1/2，以及分步引导的第 5 步（同一条文字，`dualCones.steps` 里的 `chartStep('ray', …)`）。
- 问题：现在是 "σ∨ is all m with ⟨m, u⟩ ≥ 0 for every u in σ."，用集合表示可能更容易懂。
- 方案（待定）：σ∨ = { m ∈ ℝ² | ⟨m, u⟩ ≥ 0 for all u ∈ σ }，公式单独占一行，下一行 "Press Next."。
  - 写 ℝ² 而不写 M_ℝ：这一篇还没有介绍 M。
  - 要动的地方：这条文字，以及 `toricMath` 的公式匹配规则（约 2581 行）。
  - 图下的说明 "Here ⟨m, u⟩ ≥ 0 for every u in σ." 按第 2 条的规则一起去掉。

## 2. 图下说明：轨道的维数不写进产品，改在主教程里讲

- 位置：点中 Σ、P 或单独的锥以后，图下的 "u₂ gives the orbit (ℂ*)¹."（`toricInteractionHint`）。
- 用户的意见：这应该在 Toric varieties 教程里讲清楚，不该做到产品里。有多面体就看面的维数，没有多面体就看锥的余维数。
- 产品方案（规则已定）：图下只留从图上看不出来的东西。
  - 去掉：轨道句、闭包句（"The closure of the orbit of … has … orbits."）、光滑坐标卡句、对偶锥的 "Here ⟨m, u₂⟩ = 0."。
  - 保留内容，位置待定（用户："说不定要移到别的地方"）：环 ℂ[σ∨ ∩ M] 和生成元、关系，粘合公式，div(χᵐ)，奇点，各种报错。
  - 右侧面板里的轨道信息是否也去掉：还没有问。
- 教程方案（待定）：主教程第 6 步（Show me how 的第 1 步）补上读法：P 上 k 维的面对应轨道 (ℂ*)ᵏ；在 Σ 上，k 是锥的余维数。轨道总数 3 + 3 + 1 = 7 保留。
- 取代我之前的建议（单独的锥上才不显示这句）。

## 3. Dual cones 4/6：点了 σ 标签以后，提示应该改成拖 σ∨

- 位置：分步引导第 4 步（`openPair(cone, dual)`）；主教程第 5 步用的是同一个函数（Σ 和 P），同样受影响。
- 重现：左边 Assets、右边 σ∨ 时，点一下 σ 标签，σ 替换掉右边的 σ∨。这时缺的是 σ∨，提示却还是 "Drag the σ tab onto the left pane."。
- 照提示拖 σ 到左边，会变成 σ | Assets，还要再拖一次 σ∨（用户的第二张截图）；这时直接拖 σ∨ 到左边则没有反应。
- 原因：`openPair` 只认 "σ 在左、σ∨ 在右" 这一种摆法，σ 不在左边就一直叫人拖 σ。
- 用户："这种拖动两张图的问题教程里面应该已经出现了很多次？应该有一个统一的解法，下次不要错了"。
- 现状：四篇教程各写了一遍，只共用 `dragTab`（画提示和高亮），"该拖哪个、什么时候算完成" 各写各的。
  | 教程 | 规则 | 问题 |
  |---|---|---|
  | Young LR 的 Tip（`splitTip`） | λ 必须在左、μ 必须在右 | 不会指错，但会多拖一次 |
  | Toric varieties 第 5 步（`openPair`） | Σ 必须在左、P 必须在右 | 指错标签 |
  | Dual cones 第 4 步（`openPair`） | σ 必须在左、σ∨ 必须在右 | 指错标签 |
  | Plethysm（`needed`） | 哪个没显示拖哪个，左右不限 | 没有 |
- 统一方案（待定）：一个共用函数，四处都调用它，删掉各自的判断。
  1. 不是并排显示时：提示 "Press Split view."。
  2. 有一个没显示：拖它，拖到另一个不在的那一边；两个都没显示时先拖第一个到左边。
  3. 两个都显示：完成，左右不限。
- 测试：在 `…input_test.js` 里对这个函数把所有摆法过一遍（两个标签各自在左、在右、没显示，加上单图显示），断言提示绝不叫人拖已经显示的标签，并且照提示最多拖两次就完成；浏览器测试里四篇教程各加一次 "先点错标签再照提示拖"。
- 写进 `math_workspace_tutorial_principles.md`：并排两张图一律用这个函数。原则里本来就有 "点和拖、左右焦点都要测"，toric 的测试没有照做。
- 不受影响：Hodge 教程用 ↗ 按钮移动面板，不是拖标签。

## 4. Σ 的射线上的点是什么意思

- 用户："这边射线上的点有啥数学意义吗？"（主教程，点了 ρ₁，Click shows = Chart）
- 事实：点是射线的本原生成元 u_ρ，即射线上第一个格点，P² 里是 (1, 0)、(0, 1)、(−1, −1)。它不是轨道；轨道对应整条射线。
- 问题：
  - 教程没有解释过。第 9 步 "Its parallelogram has area 2, not 1" 用的正是这两个点，但没有说。
  - 选中时它和原点一样变亮变大。原点那个点代表零锥，也就是一条轨道，两种点意思不同，样子却一样；截图里两个亮点配 "1 + 1 = 2 orbits"，容易数错。
- 用户决定：默认不出现。它的作用到后面才体现；以后的锥未必有平行四边形，高维时作用更小。（取代我 "画小并解释" 的建议。）
- 方案（是否加勾选框待定，我建议不加）：射线上不再画点，Σ、σ、σ∨ 都一样，只删代码（`drawToricConeProjection` 里约 3 行，外加 `…slicing_ui_test.js` 一处断言）。
  - 需要它的时候图上已经有：点中单纯的奇异锥时，`drawToricBox` 会画平行四边形（高维是虚线的平行多面体）并标 "area 2" / "volume …"。非单纯锥不画。
  - 数值在右侧 Modify 的射线矩阵里一直看得到。
  - σ∨ 上 f、g、h 的点是另一回事（环的生成元），不受影响。
- 第 9 步文案（待定）："The first lattice points on its two rays span a parallelogram of area 2, not 1: a singular corner. ✨"

## 5. 先看到扇的形状，再生成多面体

- 用户（主教程 3/9）：还没有给用户看 fan 的形状就开始 polytope；"每步理解最好不要超过一个信息"；应该看完形状再生成 polytope。
- 同类问题：Dual cones 也是先按 Create dual cone，之后才第一次打开 σ。Verma、Weyl、立方体、Tropical 都是新建后先打开，没有这个问题。
- 方案（待定）：
  - 主教程仍是 9 步，把第 3、4 步对调：
    1. 新建 Σ："Σ is a fan."（"cones that fit together" 挪到看见图的那一步）
    2. Dimension 设为 2："This is the fan of the projective plane P²."
    3. 打开 Σ："Three cones that fit together."
    4. Create polytope："P is the polytope of Σ."
    5. 并排
    6. 点锥、射线、原点（第 2 条要补的维数读法，拆到三次点击里，每次一个事实）：
       点锥 → "A corner of P: the orbit is a point."；点射线 → "A side of P: the orbit is ℂ*."；
       点原点 → "The inside of P: (ℂ*)². In all 3 + 3 + 1 = 7 orbits."
    7–9. 闭包、坐标卡、奇点，不变
  - Dual cones 6 步变 7 步：新建 σ → 选 preset → **打开 σ**（"σ is everything between u₁ and u₂."）→ Create dual cone → 并排 → 点边 → 改射线。
  - 写进 `math_workspace_tutorial_principles.md`：每步只给一个新信息；先看到一个对象，再用它生成下一个。

## 没有定、这次不做的

- 手机上 Dual cones 和 Affine charts 的最后一步在图的下方操作，做完要往上滚才能看到结果。
- 图下留下来的说明（环、粘合公式、奇点等）要不要移到别处：位置不动。
- 右侧面板里的轨道信息：不动。

---

# 实现规格（给 Astra）

目标：把上面五条一次做完。选最小的写法；产品代码净减少，教程目录净增不超过约 10 行。不要加新的开关、样式或特例。

## 约束

- 只改 `web/database` 里下面列出的文件。不要碰 `archive`、`assets/`、独立计算器页面，以及用户未提交的 `go.html`、`js/go_test.js`、`implement_plan/tasks/2026-12-27-go-online*`。不要提交。
- 很多文件是 CRLF 或混合换行：保持原样，不要整文件改换行。
- 生成文件（`js/math_workspace_editors/*`、`…native_editors_v8.js`、`…native_manifest.js`）只能用构建脚本生成。
- 教程文字只有英文，一行一件事。对用户的文字不说 "ring" 指圆圈。

## A. 并排两张图：一个共用函数（`js/math_workspace_tutorial_catalog.js`）

放在 `dragTab` 旁边，替换现有的 `sideBySide`：

```js
// Two pictures side by side, in either order. No cue means that both are shown.
function pairCue(state, pair, purpose) {            // pair: [[tab, name], [tab, name]]
  const missing = pair.find(([tab]) => !tab.dataset.shownIn);
  if (!missing) return;
  if (singleView().getAttribute('aria-pressed') !== 'true') return cue(singleView(), 'Press Split view.');
  const [other] = pair.find(entry => entry !== missing);
  return dragTab(state, ...missing, other.dataset.shownIn !== 'primary', purpose);
}
```

名字可以调整，规则不能变：没显示的那个才拖；拖到另一个不在的一边；两个都没显示时先拖第一个到左边；两个都显示就完成，左右不限；没有并排显示时先按 Split view。

四处都改成调用它，删掉各自的判断：
1. `splitTip`（Young LR）：`done` 是 "没有提示了"。提示后缀统一用 " to see both shapes beside the result"，删掉 " to bring it back" 和 `restoreMu`。原来的 `avoid` 保留。
2. `openPair`（Σ | P、σ | σ∨）：`done` 和 `target` 都用它；窄屏（`!bothFit`）的分支不变。
3. Plethysm 的 `needed`：用它代替 `singleView` 判断和两个 `dragTab`；"图没有滚进视野" 的 `panelCue` 分支保留。

## B. 图下说明（`js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`）

规则：图下只留从图上看不出来的东西。
- `toricInteractionHint`：删掉轨道句、闭包句、光滑坐标卡句。选中的面奇异时，不分 Click shows 的模式，只说一句
  `The chart of cone(ρ₁, ρ₃) is singular.`；非单纯锥保留原因：`The chart of cone(…) is singular (4 rays in dimension 3).`。光滑的面没有说明。
- `dualHint`：删掉 "Here ⟨m, …⟩ = 0." 和 "Here ⟨m, u⟩ ≥ 0 …" 两句；选中面以后照常显示环（有 Functions 时），没有就为空。
- 其余（div(χᵐ)、格点说明、粘合公式、环、各种报错）一字不改。
- 只为这些句子服务的代码一起删，例如 `sourceName`（`js/math_workspace_slicing.js`、`normalizeToricConeData`）和不再使用的变量。右侧面板里的轨道信息不动。

## C. 射线上不画点（同一个文件，`drawToricConeProjection`）

- 删掉射线上本原生成元的点（普通的和选中的），Σ、σ、σ∨ 都一样；原点的点、箭头、`drawToricBox` 不变。
- 点射线仍然能选中射线（`recordToricConeCandidate`）。`toric-generator:` 的拾取点如果没有别的用处就一起删；有用处就保留拾取，只不画。
- σ∨ 上的格点和 f、g、h 不变。

## D. 主教程（`toric`，仍是 9 步）

| 步 | 动作 | 完成文字 |
|---|---|---|
| 1 | 新建 | `Σ is a fan. Press Next.` |
| 2 | Dimension 2 | 不变 |
| 3 | 打开 Σ | `Three cones that fit together. Press Next.` |
| 4 | Create polytope | 不变 |
| 5 | 并排（openPair） | 不变 |
| 6 | 点锥、射线、原点 | 见下 |
| 7–8 | 闭包、坐标卡 | 不变 |
| 9 | 奇点 | `The first lattice points on its two rays span a parallelogram of area 2, not 1: a singular corner. ✨` |

- 第 4 步现在 Σ 已经打开：Σ 的图在这一步也保持可见、不变暗；手机上按钮在图的下方，用 `panelCue`（和第 9 步找 preset 一样）让人滚到它。
- 第 6 步：每次点击之后先说一个事实，再说下一个动作。事实按最后点中的面：
  - 锥：`A corner of P: the orbit is a point.`
  - 射线：`A side of P: the orbit is ℂ*.`
  - 原点：`The inside of P: the orbit is (ℂ*)².`
  - 例：`A corner of P: the orbit is a point. Now click a ray.`；三种都点过以后：`The inside of P: the orbit is (ℂ*)². In all, 3 + 3 + 1 = 7 orbits. Press Next.`
  - 点击顺序仍然任意；完成后继续点，事实跟着最后一次点击变，其余不动。多面体的名字用 `poly.displayName(s)`。
- `walkthroughSteps` 仍从第 6 步开始。

## E. Dual cones（6 步变 7 步）

1. 新建 σ（不变） 2. 选 preset（不变）
3. **打开 σ**：和主教程第 3 步同样的写法；完成文字 `σ is everything between u₁ and u₂. Press Next.`
4. Create dual cone（注意它是从 `toric.steps[2]` 展开的，下标要跟着变） 5. 并排
6. 点射线或边：完成文字两行：
   ```
   σ∨ = { m ∈ ℝ² | ⟨m, u⟩ ≥ 0 for all u ∈ σ }
   On the thick side, ⟨m, u₂⟩ = 0. Press Next.
   ```
   第二行里的 u₁ / u₂ 按实际点中的那条。换行用 `\n` 加提示框文字的 `white-space: pre-line`（`css/math_workspace_tutorials.css`）。
7. 改射线（不变）
- `walkthroughSteps` 从第 6 步开始。
- 公式排版（`toricMath` 和后面的替换）：`σ∨ = { m ∈ ℝ² |`、`u ∈ σ }`、`⟨m, u₁⟩ = 0`、`ℂ*`、`(ℂ*)²` 都要按公式显示；"for all" 是普通文字，窄屏可以在公式之间换行。

## F. 其他文件

- `implement_plan/math_workspace_tutorial_principles.md`：加两条。(1) 每步只给一个新信息；先让用户看到一个对象，再用它生成下一个。(2) 并排两张图一律用共用函数，左右不限，绝不叫人拖已经显示的标签。
- `math_workspace.html`、`math_workspace_tutorials.html`：改过的脚本和样式的查询串改成 `?v=20261228-toric-feedback-1`。
- 重新构建：`node js/build_math_workspace_native_editors.mjs`。

## 测试

- `js/math_workspace_tutorial_input_test.js`：更新文字；加一个对并排规则的全状态测试。两个标签各自在 primary、secondary、没显示的所有组合，加上单图显示；按产品规则模拟（点标签＝显示在有焦点的一边；拖到一边时如果它已在另一边就交换），断言提示绝不指向已显示的标签，照提示最多拖两次就完成。用 `openPair` 的步骤驱动即可，不要为测试导出内部函数。
- `js/math_workspace_slicing_test.js`、`js/math_workspace_slicing_ui_test.js`：更新说明文字和画点、拾取的断言。
- `js/math_workspace_tutorial_toric_ui_test.js`：新的步骤顺序和文字；桌面上 `pair()` 先点一次错的标签（照截图：点第一个的标签），断言提示变成拖缺的那个，再照提示拖完。
- `js/math_workspace_tutorial_young_lr_ui_test.js`、`js/math_workspace_tutorial_verma_ui_test.js`：只改受影响的提示文字和左右断言。
- `js/math_workspace_objects_test.js`：如果 `sourceName` 删掉了就更新。

验收命令（浏览器测试由主会话跑，沙箱里开不了浏览器）：

```
node js/build_math_workspace_native_editors.mjs --check
node js/math_workspace_slicing_test.js
node js/math_workspace_objects_test.js
node js/math_workspace_tutorial_input_test.js
```

报告写到 `implement_plan/tasks/2026-12-28-toric-feedback.md.report.md`：改了哪些文件、净增减行数、测试结果、没做的和疑问。

## 验收（2026-12-28）

- 五条都已实现，还没提交。产品代码净减 18 行，教程目录净增 6 行，测试净增约 100 行。
- 主会话重跑：四条验收命令通过；15 项浏览器测试全部通过（toric 四篇 × 1280x720 和 390x740，主教程 seed 3，Dual cones seed 4，Plethysm 两种尺寸，Young LR 一次，slicing `--toric`、`--layers`）。全套测试留到提交前。
- 新手走查：主教程（桌面）、Dual cones（桌面、手机）按提示走完；先点 σ 标签时，提示变成拖 σ∨，拖一次完成。
- 规格以外的两行：Back 之后对象保留 `plainName`，否则环的说明会显示出 "\sigma"。
- 截图：`implement_plan/ui_review_screens/2026-12-28-toric-feedback/before-after-main.png`、`before-after-dual-cones.png`。
- 待用户看：第 6 步 "Click a cone" 可能被理解成射线（射线也是锥）；Dual cones 的 σ∨ 图下现在一直显示环，这一篇还没讲过环（属于"留下的说明放哪里"）。

---

# 第二轮走查（收集中，谈完再改代码）

## 6. 主教程 6/9：没有说出维数从哪里来

- 用户："这里有没有点出维数来自哪里？或许应该在三个 case 之后给一句总结性发言？"
- 事实：没有。三次点击只列出了角是点、边是 ℂ*、内部是 (ℂ*)²，没有说规律。第一轮说好的 "k 维的面对应 (ℂ*)ᵏ，在 Σ 上 k 是余维数" 在拆成三次点击时漏掉了。
- 方案（待定）：
  - 每次点击说出维数：`This corner has dimension 0: the orbit is a point.`、`This side has dimension 1: the orbit is ℂ*.`、`The inside of P has dimension 2: the orbit is (ℂ*)².`
  - 三种都点过以后，第二行给总结：`Dimension k in P, codimension k in Σ: the orbit is (ℂ*)ᵏ. Press Next.`
  - "In all, 3 + 3 + 1 = 7 orbits" 去掉（用户已定）。Σ · Modify 的 orbits 一行和 Show me the result 的标题里仍然有。

## 7. 主教程 6/9：点两个就够，"click a cone" 会被点错

- 用户："click a cone." 用户可能点原来的 cone，换成 "click another cone."；而且不必点完所有轨道，点两个之后就允许下一步，感兴趣自然会多点多看。
- 事实：现在必须点到三种（锥、射线、原点）才算完成。先点射线时提示 "Now click a cone."，而射线本身也是锥，所以会误解。
- 方案（待定，和第 6 条合并）：
  - 开头：`Click any cone of Σ: a region, a ray or the origin.`（见第 9 条；三步同样写法）
  - 点一个以后：`This side has dimension 1: the orbit is ℂ*. Now click another cone.`
  - 点到第二个不同的面就完成，种类不限；第二行给总结 `Dimension k in P, codimension k in Σ: the orbit is (ℂ*)ᵏ. Press Next.`；之后继续点，第一行跟着变。
  - 重复点同一个面不算，提示不变。
  - 代码会变少：不再记三种类型、不再逐种提示、原点的虚线圈也不需要了。

## 8. 主教程 7/9 Closure：不必只点射线

- 用户："closure 这步为什么要限制 rays？我觉得同样可以让用户试两个。"
- 事实：没有数学上的理由。完成文字 "The closure adds both ends: this is a P¹." 只对射线成立，所以当时把点击限制成射线。
- 方案（待定）：和第 6 步同一个模式，任意点两个不同的面。
  - 开头和 "再点一个" 与第 6 步相同。
  - 事实：锥 `A point is already closed.`；射线 `The closure adds both ends: this is a P¹.`；原点 `The closure is all of P².`
  - 总结：`The closure adds the boundary of the face in P. Press Next.`
- 第 8 步 Chart 也照这个模式（用户已定："也改"）。第 6、7、8 步共用一段代码，每步只给三句事实和一句总结。
  - 事实：锥 `This corner has the chart ℂ².`；射线 `This side has the chart ℂ × ℂ*.`；原点 `The inside has the chart (ℂ*)².`
  - 总结：`The three corner charts ℂ² cover all of P². Press Next.`

## 9. "cone" 不能只指 2 维的

- 用户："Click a cone, a ray or the origin of Σ" 会让人误以为 cone 都是 2 维的，实际的 assets 里有低维的。
- 方案：先说明三种都是锥，`Click any cone of Σ: a region, a ray or the origin.`，之后用 `Now click another cone.`。第 6、7、8 步统一。
- 其他有同样歧义的文字：
  - Show me the result 的说明 "Click a cone, a ray or the origin."：改成和第 6 步同一句开头。
  - 主教程 3/9 "Three cones that fit together."：扇其实有 7 个锥，这句把 cone 只当成 2 维的。待用户定，建议 `Seven cones that fit together: 3 regions, 3 rays and the origin. Press Next.`，正好为第 6 步铺垫。
  - Dual cones 点错时的 "That is the cone."：改成 `That is all of σ.`

## 10. 主教程 9/9：提示词让射线和原点也算对

- 用户：按提示 "One chart is not ℂ² now. Find its cone." 去点射线或原点也是对的，或许要改提示词。
- 事实：射线的坐标卡是 ℂ × ℂ*，原点的是 (ℂ*)²，确实都不是 ℂ²。程序只认奇异的那个 2 维锥，而且点射线或原点时没有任何回应（`wrongFace` 只在点 2 维锥时显示）。
- 方案（待定）：
  - 提示：`One corner chart is not ℂ² now. Find its region in Σ.`，接第 8 步的总结 "The three corner charts ℂ² cover all of P²."。点 P 的角同样算对。
  - 点到光滑的区域：`This chart is ℂ². Try another region.`
  - 点到射线或原点：`That is a ray. Click a region of Σ.` / `That is the origin. Click a region of Σ.`

## 11. Dual cones 点射线：右图应该是射线的对偶锥，即半平面

- 用户（Show me how 1/2，点了 u₁）："这里我觉得对应的图不对，rays 的 dual cone 是右半平面。"
- 事实：现在右图标出的是 σ∨ ∩ u₁^⊥，即 σ∨ 上和 u₁ 对应的那条边。这个面的对应本身没错，但它不是 u₁ 的对偶锥；这一篇讲的就是对偶锥，读者会把右图读成 "我点的东西的对偶"，也就是 u₁∨ = { m | ⟨m, u₁⟩ ≥ 0 }，右半平面。
- 方案 A（建议，待定）：点中 σ 的面 τ 时，σ∨ 的图上把 τ∨ 整块淡淡铺出来，σ∨ 照旧画在上面，粗线仍是 ⟨m, u₁⟩ = 0。
  - 通用公式：τ∨ = σ∨ 的射线，加上对应面的射线取反，它们张成的锥。点原点得到整个平面，点整个 σ 得到 σ∨ 自己，各维通用。
  - 教程这一步照 "任意点两个" 的节奏：
    - 点 u₁：`The dual of u₁ is the half-plane ⟨m, u₁⟩ ≥ 0. Now click the other ray.`
    - 点 u₂ 以后，第一行是集合定义，第二行 `σ∨ is where the two half-planes overlap. Press Next.`
  - 两个半平面都点过以后同时显示在图上还是只显示最后点的：实现时先只显示最后点的那个，和其他点选一致。
  - 代码量估计 20 行以内（没有试过，是估计）。
- 方案 B：图不变，只改文字，说明粗线是 σ∨ 上和 u₁ 对应的边。
- 用户追问："点原点会出现啥？这应该是要改产品的步骤。" 对，方案 A 是产品改动（σ∨ 的图），不是教程里的特例：
  - 规则只有一条：在 σ 上点中面 τ，σ∨ 的图上淡淡铺出 τ∨。射线 → 半平面；原点 → 整个平面（⟨m, 0⟩ = 0 总成立）；整个 σ → σ∨ 自己。
  - 现在点原点（按代码）：标出的是整个 σ∨，因为 σ∨ ∩ 0^⊥ = σ∨；看不出它的对偶是整个平面。
  - 含整条直线的锥上一批已经能画，铺区域时重用，不另写。
  - 更正：粗线只是半平面边界落在 σ∨ 里的那一半，不是整条边界。
  - 教程这一步仍要求点两条射线（总结要用到两个半平面）；点原点时不报错，给一句 `The dual of the origin is the whole plane. Now click a ray.`
- 用户追问：新区域会不会盖住 σ∨、分不清；半平面的边界算不算在内也看不出。方案：
  - 深浅：σ∨ 不再变淡（现在选中后整体降到 toricFade = 0.4），保持平时的深色；τ∨ 用很淡的同色铺在 σ∨ 下面。
  - 边界：τ∨ 的整条边界画成粗实线，不只画落在 σ∨ 里的那一半。沿用已有约定：实线、实心 = 算在内；虚线、空心 = 不算在内。
  - σ 和 σ∨ 都是闭的，所以点射线时原点也应该是实心。现在左右两张图里原点都是空心，是因为锥默认用了 Orbit 模式的画法（`toricChoice` 的 mode 默认 "orbit"），和 "对偶锥" 不符。
  - 教程文字补一句：`The dual of u₁ is the half-plane ⟨m, u₁⟩ ≥ 0, edge included. Now click the other ray.`
  - 实现时检查 Affine charts 有没有依赖锥上现在的空心画法。

## 12. Affine charts 最后一步：不让用户换别的矩阵

- 用户："这里不让用户换矩阵，限制太大了。"（截图：完成后把 u₁ 的 1 改成 2）
- 实测（1280x900，真实点击和键盘）：
  - 产品本身什么矩阵都能算：u₂ = (1, 4) 得 fh = g⁴，u₂ = (2, 3) 得 4 个生成元、3 条关系。
  - 教程只认 u₂ = (1, 3)：换成 (1, 4) 提示 "Set the last entry in u₂ to 3."，换成 (2, 3) 提示 "Set preset to singular simplicial."；已经完成的步骤也会退回未完成。
  - u₁ 改成 (2, 0) 并应用：输入框自动跳回 1，没有任何解释（(2, 0) 和 (1, 0) 是同一条射线），看上去像不让改。
- 方案（待定）：
  - 提示：`Set the 2 in u₂ to 3, or try your own numbers.`；改了数字后 `Press apply manual.`
  - 换成任何别的锥都算完成，文字按结果写：一条关系 `Now fh = g⁴: each cone has its own ring. ✨`；没有关系 `Now no relation is left: the chart is ℂ². ✨`；多条 `Now 4 generators and 3 relations: each cone has its own ring. ✨`
  - 完成后可以继续换，文字跟着变，不退回。
  - 应用后锥没变时给一句：`(2, 0) and (1, 0) span the same ray, so σ is the same.`
  - 两条射线在同一条直线上或少于两条时：`Give σ two rays that are not on one line.`
  - Dual cones 最后一步（改角度）本来就接受任意矩阵；两步合用同一套判断，应能减少代码。

## 13. σ∨ 上点格点时的箭头：产品里去掉

- 用户："这里箭头太影响观感了，建议在产品里去掉。"（Affine charts 1/6，点了 (3, 2)）
- 事实：点一个格点，会从原点一格一格画箭头走到它（`drawFunctions` 末尾那段）；三角形和格点、生成元的大圆点叠在一起。图下的 "(3, 2) = 3(1, 0) + 2(0, 1)." 已经说了同一件事。
- 方案：箭头和连线一起去掉（用户已定）：只留选中的大圆点和图下的算式，删掉约 14 行画图代码和 `products` 里只为画图留的参数。
- 影响：讲关系的那一步（g² = fh）现在画出两条路线，去掉后靠算式 "This point is the function g² = fh." 和教程文字 "Two sums for one point give a relation"。

## 14. Affine charts：先出标签，再点格点；f、g、h 改叫 z₁、z₂、z₃

- 用户："你可以先让用户点出标签，然后再点 lattice 上的点，告诉读者这个点对应着什么 basis；f, g 这种看着像函数的，我觉得换成 z_1, z_2 可能更好？"
- 改名（产品和教程一起，用户的建议，我同意）：
  - f、g 是当初为了避开坐标 x、y 取的。它们看着像任意函数，其实是坐标卡的坐标，z₁、z₂ 更准确，也不和齐次坐标 x_i 混。
  - 现在 3 个以内用 f、g、h，更多用 f₁、f₂…；统一成 z₁、z₂…，少一条特例。
  - 影响：σ∨ 的点、环、关系；P 上的坐标箭头和粘合公式，例如 `Glued where z₁ ≠ 0: (z₁, z₂) ↦ (z₁⁻¹, z₁⁻¹z₂).`；Affine charts、Gluing charts 的文字；公式排版的识别规则；相关测试。`toric_cone_math.js:920` 也用同一个函数，一起变，实现时看一眼显示。
- Affine charts 新步骤（待定，6 步变 5 步）：
  1. `Tick Labels.` → `z₁ and z₂ name two lattice points of σ∨. Press Next.`
  2. 点两个不同的格点（同主教程的节奏）。每点一个：`This point is the basis element z₁³z₂² of the ring ℂ[σ∨ ∩ M]. Now click another point.`；第二个以后加总结 `Every point is a product of z₁ and z₂: they generate the ring, and the chart is ℂ². Press Next.`；点原点是 `the basis element 1`。
  3. 换成 singular simplicial → `Now we need three: z₁, z₂ and z₃, numbered counterclockwise. They are the minimal generators. Press Next.`
  4. 点虚线圈 (2, 0) → `Two products give the same point: z₂² = z₁z₃. Press Next.`
  5. 换矩阵（第 12 条）→ `Now z₁z₃ = z₂³: each cone has its own ring. ✨`
- 去掉的一步：原第 2 步 "点一个不是和的点"。标签先出来以后，答案就写在图上了。
- 图下的说明跟着改：`This point is the basis element z₁³z₂².`；点生成元时 `z₁ is a minimal generator.`
- 编号按逆时针，是我们的约定。换锥以后同一个点的名字会变，例如 (1, 0) 从 z₁ 变成 z₂，所以第 3 步写明 "numbered counterclockwise"。
- 用户追问："你的文字没有点出 ℂ[σ∨ ∩ M] 是啥。" 对：M 从来没有解释过，环也只有名字。改第 1、2 步的文字，一步只讲一个记号：
  1. 完成后（讲 σ∨ ∩ M）：`The dots are σ∨ ∩ M: the points of σ∨ in the lattice M = ℤ². We call two of them z₁ and z₂. Press Next.`
  2. 点第一个：`This point is the basis element z₁³z₂². Now click another point.`
     点第二个（讲环，具体点哪个已写在图下）：
     `ℂ[σ∨ ∩ M] is the ring of all sums of such elements, like 5 + 2z₁ − z₁³z₂². Here it is the polynomial ring ℂ[z₁, z₂], so the chart is ℂ². Press Next.`
  - 第 3 步以后图下的 `ℂ[σ∨ ∩ M] = ℂ[z₁, z₂, z₃]/(z₁z₃ − z₂²)` 就读得懂了。
- 同一个问题也在 Dual cones：建好 σ∨ 后图上就有格点、名字和图下的环，而那一篇完全没讲。原因是 σ∨ 的 `Functions` 选项默认打开（`slicing_panels.mjs:334`）。
  - 方案（待定）：产品里默认关掉，选项改名 `Lattice points`。Dual cones 只剩两个锥；Affine charts 第 1 步改成 `Tick Lattice points.`，格点和 z₁、z₂ 一起出现（Labels 本来就开着），也不用再在背后先关掉 Labels。

## 15. 记号跟用户的笔记（2025.08.10 toric variety，第 1–5 页）

- 用户："点第二个点也得说 This point is the basis element…"；"basis 建议用这里的 notation：e_1, …, e_n 是 cone 的 lattice 上的 basis，e_1^*, …, e_n^* 是（对偶）cone 的 lattice 上的 basis。"
- 笔记的记号：N ≅ ℤⁿ，σ ⊂ N_ℝ，基 e₁, e₂；对偶格 N*，σ∨ ⊂ N*_ℝ，基 e₁*, e₂*；S_σ = σ∨ ∩ N*；A_σ = ℂ[S_σ] = ⊕ ℂ·χᵘ；σ^⊥ 用蓝色整条线画出。
- 改动（e、e*、N* 用户已定，其余待定）：
  - M 换成 N*：图下和教程都写 ℂ[σ∨ ∩ N*]。
  - 格点写成 e₁*, e₂* 的组合。图下：`3e₁* + 2e₂* represents the basis element z₁³z₂².`，不再分 Labels 开关两种说法，也不再写坐标 (3, 2)。
  - 按用户发来的图（笔记第 7 页的模板）：σ 的图在单位长度处画小箭头，标 e₁、e₂；σ∨ 的图标 e₁*、e₂*。图下不写空间的名字（用户已定）。Modify 里矩阵的行本来就叫 e_1、e_2，正好对上。
    - 尽量重用 Display options 里 Frame 的 Basis、Labels 选项，不另加开关；它现在的箭头长度和名字要改，实现时看。
    - e₁*、e₂* 的标签要避开 z₁、z₂（同一个点）和 σ∨ 的边：e 放在轴的另一侧。
    - Σ 和 P 也用（用户已定），见第 18 条。
  - 不引入 χᵘ：直接说格点对应哪个基元素，少一个记号。
- Affine charts 的文字（替换第 14 条里的）：
  1. `The dots are σ∨ ∩ N*, where N* = ℤe₁* ⊕ ℤe₂* is the lattice of σ∨. Press Next.`
  2. 点第一个：`The point 3e₁* + 2e₂* represents the basis element z₁³z₂². Now click another point.`
     点第二个，以及之后每一个：第一行同样的句子，换成新点；第二行 `ℂ[σ∨ ∩ N*] is the ring of all sums of basis elements, like 5 + 2z₁ − z₁³z₂². Here it is ℂ[z₁, z₂], so the chart is ℂ². Press Next.`
  3. `Now 2e₁* − e₂*, e₁* and e₂* are the minimal generators: we call them z₁, z₂ and z₃. Press Next.`
  4. `2e₁* = e₁* + e₁* = (2e₁* − e₂*) + e₂*, so z₂² = z₁z₃. Press Next.`
  5. 不变（第 12 条）。
- 和第 11 条一致：笔记第 3 页，射线 e₁ 的对偶是右半平面，整条边界（σ^⊥）画成蓝线；第 4 页，{0} 的对偶是整个平面。
- 射线的字母也跟笔记换（用户已定）：σ 的射线 v₁、v₂（原 u₁、u₂），σ∨ 的射线 u₁、u₂（原 m₁、m₂）；Modify 的矩阵 U 改叫 V。前面各条里的 u₁、u₂、m 都按这个读，最终文字：
  - 定义：`σ∨ = { u ∈ ℝ² | ⟨u, v⟩ ≥ 0 for all v ∈ σ }`（图上不写空间名字，所以保留 ℝ²）。
  - 第 11 条：`The dual of v₁ is the half-plane ⟨u, v₁⟩ ≥ 0, edge included. Now click the other ray.`
  - 第 12 条：`Set the 2 in v₂ to 3, or try your own numbers.`；射线相同时 `(2, 0) and (1, 0) span the same ray, so σ is the same.`
  - 代码：默认名字 "u" 写在约 9 处（`toric_cone_math.js`、`higher_dimensional_slice_explorer.js`、`math_workspace_slicing.js:235`），对偶锥一处（`toric_cone_math.js:1409`）；tropical 的 u₁、u₂ 是另一回事，不动。
  - Frame 的基现在也叫 v₁、v₂（勾 Basis 时），会和射线重名。锥的图上改标 e₁、e₂（对偶锥 e₁*、e₂*）后就没有冲突。
  - 名字存在对象里：以前保存的工作区仍显示 u₁、u₂，只有新建的锥用新字母。
- 笔记第 1 页的定义写的是 "∀ v ∈ N"，应为 "∀ v ∈ σ"（告诉用户）。

## 16. σ · Modify 里亮的白块太杂

- 用户（截图：preset 这一步）："这里右边白色部分太杂了。"
- 事实：`rayStep` 不管哪一步都同时亮 preset 框、apply、整个矩阵、apply manual，共四块。矩阵那块里的射线名字和 x 是白的，却不在可点范围里，违反 "白的都能用"。
- 方案（待定）：每步在 Modify 里只亮一块，只含当前要用的：
  - 选 preset 的步骤（Affine charts 换奇异锥、Dual cones 第 1 步）：只亮 preset 这一整行（标签、下拉框、apply）。Dual cones 第 1 步先亮 Dimension 一行，设好以后换成 preset 行。
  - 改矩阵的步骤（两篇的最后一步）：只亮从 e_1 行到按钮行的一整块，里面都能用：四个数字、apply manual、add ray column；状态行也在里面，正好显示 (2, 0) 被化成 (1, 0)。上面的射线名字、x、manual input / import / targets 和 preset 都不亮。
  - 左边两张图照旧亮着。
- 另外发现（按代码，未实测）：射线名字旁的 x 不是删这条射线，而是确认后删掉整个锥（`higher_dimensional_slice_explorer.js:4726` 附近）。改成只删这条射线（用户已定）。

## 17. Gluing charts：去掉箭头，每个坐标卡用自己的坐标 z_j^{(i)}

- 用户（4/4，点了奇异的角）："这里的 f 不统一，看上去非常乱；右边的箭头总体都很乱我觉得可以删去；我在想 local chart 可以取 z_1^{(i)}, …, z_n^{(i)}，把两个 local chart 写清楚，然后再写清楚环之间的映射才比较好。"
- 事实：f、g 不是固定的坐标，每点一个角或一条边就按 "f 沿着这条边" 重新命名，所以同一个字母到处换位置。
- 产品（P 的图，勾选 Coordinates 时）：
  - 箭头和箭头上的字母全部去掉（用户已定）。
  - 三个角标 U₁、U₂、U₃，颜色和 Σ 里对应的锥一致。编号：2 维按逆时针，从 cone(ρ₁, ρ₂) 开始；高维按锥的顺序。
  - 每个坐标卡的坐标固定为 z₁⁽ⁱ⁾, …, zₙ⁽ⁱ⁾，就是 σᵢ∨ 的最小生成元，2 维按逆时针排，不随点哪条边而变。
  - 点一个角：图下写 `U₁: ℂ[z₁⁽¹⁾, z₂⁽¹⁾]，z₁⁽¹⁾ : e₁*, z₂⁽¹⁾ : e₂*`；奇异的角写出关系。
  - 点一条边：图下三行：两端各自的环，再写环之间的映射。方向：2 维按逆时针 Uᵢ → Uᵢ₊₁；出发的一端必须光滑，否则反过来。两端都奇异时只写两个环。
  - 只写在 P 的图下，Σ 的图下不再重复同一句。
- 已验算（z₁⁽¹⁾ : e₁*, z₂⁽¹⁾ : e₂*）：
  - P²：U₂ 是 −e₁* + e₂*, −e₁*；U₃ 是 −e₂*, e₁* − e₂*。三条边按逆时针方向都是 z₁′ ↦ z₂/z₁, z₂′ ↦ 1/z₁。
  - P(1,1,2)：U₂ 是 −2e₁* + e₂*, −e₁*；U₃ 奇异，−e₂*, e₁* − e₂*, 2e₁* − e₂*。三条边的公式里都出现平方，所以点哪条都算完成。
- 教程（5 步变 4 步，待定）：
  1. `Tick Coordinates.` → `Each corner of P has its own chart: U₁, U₂ and U₃. Press Next.`
  2. 任意点两个角：`U₁ has the coordinates z₁⁽¹⁾ and z₂⁽¹⁾. Now click another corner.` → `Every chart of P² is ℂ², with its own coordinates. Press Next.`
  3. 任意点两条边：`This side glues U₁ and U₂: z₁⁽²⁾ ↦ z₂⁽¹⁾/z₁⁽¹⁾ and z₂⁽²⁾ ↦ 1/z₁⁽¹⁾. Now click another side.` → 第一行跟着变，加 `Going around P², every side has the same formula. Press Next.`
  4. `Set fan preset to weighted P(1,1,2).`，然后任意点一条边 → `Now a square appears in the formula: a different variety. ✨`
- Affine charts 只有一个坐标卡，继续用 z₁、z₂，不加上标。
- 用户追问："这部分我担心不够 general，产品实现 general 的 case 有困难，所以只做在教程文本里？" 同意，以下替换本条里 "产品" 和 "教程" 两段：
  - 不一般的情形：两端都奇异（没有一端的坐标能写出另一端）；生成元很多时环和映射写不下；高维一个面连着两个以上的坐标卡。
  - 产品只留对任何扇都成立的：P 的角标 U₁、U₂、U₃…，一个极大锥一个，各维通用。选项 `Coordinates` 改名 `Charts`，只控制这些标签，默认关。
  - 产品删掉：箭头、字母、`Glued where…` 说明。`ToricConeMath.coordinates`（21 行）、`drawCoordinates`（17 行）、`coordinateChart`（5 行）连同调用处整个去掉。
  - 环和映射只写在教程文字里，用数学公式排版。P² 三条边共用一个模板（逆时针 i → j），P(1,1,2) 三条边写三句，都已验算。
  1. `Tick Charts.` → `Each corner of P has its own chart: U₁, U₂ and U₃. Press Next.`
  2. 点一个角：`U₂ has the ring ℂ[z₁⁽²⁾, z₂⁽²⁾]: −e₁* + e₂* represents z₁⁽²⁾, and −e₁* represents z₂⁽²⁾. Now click another corner.` → 第二个以后加 `Every chart of P² is ℂ², with its own coordinates. Press Next.`
  3. 点一条边：`This side glues U₁ and U₂:` 换行 `z₁⁽²⁾ ↦ z₂⁽¹⁾/z₁⁽¹⁾, z₂⁽²⁾ ↦ 1/z₁⁽¹⁾`。→ 第二条以后加 `Going around P², every side has the same formula. Press Next.`
  4. P(1,1,2)，点任意一条边，写出这条边的公式，加 `Now a square appears: a different variety. ✨`
     - U₁–U₂：z₁⁽²⁾ ↦ z₂⁽¹⁾/(z₁⁽¹⁾)², z₂⁽²⁾ ↦ 1/z₁⁽¹⁾
     - U₁–U₃：z₁⁽³⁾ ↦ 1/z₂⁽¹⁾, z₂⁽³⁾ ↦ z₁⁽¹⁾/z₂⁽¹⁾, z₃⁽³⁾ ↦ (z₁⁽¹⁾)²/z₂⁽¹⁾
     - U₂–U₃：z₁⁽³⁾ ↦ (z₂⁽²⁾)²/z₁⁽²⁾, z₂⁽³⁾ ↦ z₂⁽²⁾/z₁⁽²⁾, z₃⁽³⁾ ↦ 1/z₁⁽²⁾
  - 代价：换成别的 toric variety，产品不再写粘合公式；用户要自己对每个锥做对偶锥，用 e₁*, e₂* 读出来（Affine charts 教过）。教程最后给一句怎么自己读，待用户定。
- 用户："你能写得出一般的粘合公式，还能保持页面整洁，那就按你的来"；"角上标 U₁、U₂、U₃ 会让人误以为一个点是一个开集"。以下是本条的最终方案，前面的 U₁、z_j^{(i)}、`Charts` 标签作废：
  - 写法：所有坐标卡用同一组 x₁, …, xₙ（xᵢ 由 eᵢ* 代表，和笔记一致）。每个环都是 ℂ[x₁^{±1}, …, xₙ^{±1}] 的子环，环之间的映射就是 "同名的是同一个函数"，不用逐对写公式。
  - 点一个角（极大锥 σ）：一行 `cone(ρ₂, ρ₃): ℂ[x₂/x₁, 1/x₁]`，方括号里是 σ∨ 的最小生成元。
  - 点一条边（余维 1 的锥 τ）：两端各一行，加 `Glued where x₁ ≠ 0.`；条件里的函数是 τ^⊥ 的本原生成元。
  - 一般性：任意维数、光滑或奇异、两端都奇异都成立；写成子环，不需要列关系。生成元多于 6 个时写个数，不列出。点其他面时不写。
  - 验算：P² 三个环 ℂ[x₁, x₂]、ℂ[x₂/x₁, 1/x₁]、ℂ[1/x₂, x₁/x₂]，三条边 x₂ ≠ 0（ρ₁）、x₁ ≠ 0（ρ₂）、x₁/x₂ ≠ 0（ρ₃）。P(1,1,2)：ℂ[x₁, x₂]、ℂ[x₂/x₁², 1/x₁]、ℂ[1/x₂, x₁/x₂, x₁²/x₂]。
  - 角上不标名字。坐标卡用锥的名字 cone(ρ₁, ρ₂) 称呼；开集由已有的 Click shows: Chart 画出来（点角：角、相邻两边和内部是实的，其余虚线、空心）。
  - 选项 `Coordinates` 保留，默认关，只控制图下这几行；箭头和字母删掉。只写在 P 的图下。
- 教程（4 步）：
  1. `Set Click shows to Chart.`，`Tick Coordinates.` → `Every chart is written in the same x₁ and x₂, as in Affine charts. Press Next.`
  2. 点两个角：`The chart of this corner is ℂ² with the coordinates x₂/x₁ and 1/x₁. Now click another corner.` → `Every chart of P² is ℂ², with its own two coordinates. Press Next.`
  3. 点两条边：`This side is where two charts overlap: x₁ ≠ 0. Now click another side.` → `The same function has the same name in both charts: that is the gluing. Press Next.`
  4. P(1,1,2)，点任意一个角或一条边 → `Now x₁² appears: a different variety. ✨`（cone(ρ₁, ρ₂) 的角没有平方，点到它时提示再点一个）
- Affine charts 也统一用 x₁、x₂（用户已定），见第 18 条。

## 18. 统一的记号（用户已定，和前面不一致时以这里为准）

- 用户："这里的 label v_1, v_2 可以换 base label 了；粘合公式按照你的来，不要 z_1^{(i)}, …, z_n^{(i)} 了；Affine charts 也统一。"
- Basis 的标签（Display options 里 Frame 的 Basis、Labels，不加新选项，箭头照旧）：
  - Σ、σ 的图标 e₁、e₂；P、σ∨ 的图标 e₁*、e₂*。高维同理。
  - 画的是格的基，不是标架向量，见第 19 条。
  - 其他对象（多面体、根系等）的图不变。
  - 位置照笔记：e₁ 在轴下方，e₂ 在轴左边，避开 ρ₁ 和 x₁ 的标签。
  - 默认：σ、σ∨ 的图打开；Σ、P 的图照旧关，用户自己勾。
- x 和 z 的分工：
  - xᵢ 由 eᵢ* 代表，处处相同。
  - σ∨ 上最小生成元的点直接标 x 的单项式：x₁、x₂；奇异锥是 x₁²/x₂、x₁、x₂。不再在点上标 z。
  - z₁, z₂, z₃ 只在写关系时用，按列出的顺序：`ℂ[σ∨ ∩ N*] = ℂ[x₁²/x₂, x₁, x₂] ≅ ℂ[z₁, z₂, z₃]/(z₁z₃ − z₂²)`。没有关系时只写 `ℂ[σ∨ ∩ N*] = ℂ[x₁, x₂]`。这是笔记第 5 页的写法。
- Affine charts 最终文字：
  1. `Tick Lattice points.` → `The dots are σ∨ ∩ N*, where N* = ℤe₁* ⊕ ℤe₂* is the lattice of σ∨. Press Next.`
  2. 点两个格点，每点一个：`The point 3e₁* + 2e₂* represents the basis element x₁³x₂². Now click another point.` 第二个以后，第二行 `ℂ[σ∨ ∩ N*] is the ring of all sums of basis elements, like 5 + 2x₁ − x₁³x₂². Here it is ℂ[x₁, x₂], so the chart is ℂ². Press Next.`
  3. 奇异锥 → `Now three points are needed: x₁²/x₂, x₁ and x₂ are the minimal generators. Press Next.`
  4. 点虚线圈 → `2e₁* = e₁* + e₁* = (2e₁* − e₂*) + e₂*, so x₁ · x₁ = (x₁²/x₂) · x₂. Call the generators z₁, z₂, z₃: z₂² = z₁z₃. Press Next.`
  5. 换矩阵（第 12 条）→ `Now z₁z₃ = z₂³: each cone has its own ring. ✨`

## 19. eᵢ 是格的基；N 和 N* 各用自己的 Frame

- 用户："你可以检查一下这里的 e_i 是格/frame 的 basis 而不是 slice 的 basis；另外 Σ、σ 和 σ∨ 应该落在不同的 frame 上，它们的线性空间虽然同构但是并不典范。"
- 查到的事实（读代码）：
  - Frame F 存一个点 p 和 ℝⁿ 的一组完整的基 v₁…vₙ；图平面由前两个张成。Basis 画的就是这组 vᵢ（`slicing_panels.mjs:285`）。
  - 2 维时 F 是标准基，v 和 e 相同。3 维以上转动视图会改写 F 的基（`__publishSceneFrame`），所以 v 是视图／切片的基，不是格的基。用户说得对，我在第 18 条原来写的规则（斜的时候标 v）只是绕开了问题。
  - Σ、P、σ、σ∨ 现在都用按维数取的同一个默认 F。后果：3 维里转 Σ 的图，P 也跟着转；P 的图的对象列表里有 Σ，两者能叠在一张图上，数学上没有意义。
- 方案：
  1. toric 的图里，Basis 从原点画格的基 e₁…eₙ（对偶一侧 e₁*…eₙ*），坐标取单位向量，和 F 怎么转无关；投影里画它们的投影。其他对象的图照旧画 F 的 v₁…vₙ。
  2. 默认 Frame 分两个：F（N 一侧）和 F*（N* 一侧）。frame 数据加一个可选标记 `dual`，默认没有。
  3. 哪一侧由构造决定：fan、cone 在 N；cone 的对偶锥、fan 的多面体在另一侧；对偶的对偶回到原来一侧。其他对象（点、多面体、格等）两侧都能放。
  4. 判断集中在 `fitsFrame` 一处：一侧的锥、扇不能进另一侧的 Frame。于是 Collect 和对象列表自动分开，转 Σ 不再带动 P。
  5. 点选的对应（点 Σ 的锥，P 的面跟着亮）不变，它本来就按面传递，不靠坐标。
- P 和对偶锥只在本地提交 b9c562c 里，`origin/main` 没有，所以不需要迁移已发布的数据；本地以前保存的工作区里 P 若挂在 F 上，打开时换成 F*。
- 估计 30 行左右加测试（没有试过）。
- 暂不动：Σ 的 Character lattice 按定义也属于 N*，现在可以和 Σ 叠在一张图上点格点看 div(χᵐ)。

## 第二轮：开工（2026-12-28）

用户："提完了，按这个方案开始做。" 开工前补定两处：σ∨ 的格点和环默认不显示（`Functions` 改名 `Lattice points`，默认关）；主教程第 3 步写 `Seven cones that fit together: 3 regions, 3 rays and the origin.`。
实现规格：`2026-12-28-toric-notation-and-gluing.md`。

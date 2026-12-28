# Toric: own colours, the ring of a chart, lessons "Dual cones" and "Affine charts"

Agreed with the user on 2026-12-28 (notes: `2026-12-27-new-tutorials.md`, section "三篇 toric 教程的验收意见").
Earlier specs: `2026-12-27-toric-orbits.md`, `2026-12-27-dual-cone-charts.md`.

Two parts by two people at the same time. **Part A and Part B own different files. Do not touch the files of the
other part.** Commit nothing. No browser is available in the sandbox; the main session runs the browser tests.

General rules: smallest code for the normal case, general rules instead of special cases, delete what becomes unused,
no new visual styles, English only. Never edit generated files by hand. Never touch the standalone calculators
(`js/higher_dimensional_slice_explorer.js`, `js/toric_cone_math.js`, `*_calculator.html`), `archive`, `assets`.
Keep the line endings of every file (many are CRLF).

---

## Part A: product

Files: `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`, `js/math_workspace/sources/js/toric_cone_math.js`,
`js/math_workspace/build/editors/slicing_panels.mjs`, `js/math_workspace_objects.js`, `js/math_workspace_slicing.js`,
`js/math_workspace_slicing_test.js`, `js/math_workspace_slicing_ui_test.js`, `js/math_workspace_objects_test.js`, the generated files
(through `node js/build_math_workspace_native_editors.mjs`), and the cache queries in `math_workspace.html` and
`math_workspace_tutorials.html`: set the query of **every** file that Part A or Part B changes
(also `js/math_workspace_tutorial_catalog.js`, `js/math_workspace_tutorials.js`) to `20261228-toric-own-colours-1`.

Aim: about +90 / −60 lines without tests. Say so in the report if it is clearly more.

### A1. No emphasis colour

`toricGold` disappears. When a face is chosen in a cone, a fan or a polytope of a fan:

| | area | line | point |
|---|---|---|---|
| chosen (mark 1) | its own colour, clearly deeper | own colour, thick and solid | filled |
| edge of the choice, not in it (mark −1) | – | own colour, dashed on paper | hollow |
| everything else of that object | faded | faded, normal width | faded |

- One mechanism: while the object has a chosen face, draw the whole object as before but faded (one factor, about
  0.4, on its `globalAlpha`; labels stay as they are), then draw the marked pieces over it at full strength.
  Without a chosen face nothing changes.
- "Own colour": areas of a fan use the fill of their maximal cone (`part.fill`); a cone, a polytope: the colour of the
  object. Lines: the colour of the object. A filled corner of a polytope: the colour of its maximal cone; a hollow one:
  ring in the colour of the object.
- Area strength: about 0.45 for the chosen area of a fan or a cone, about 0.35 for the inside of a polytope.
  Keep "one nonzero-winding fill" for pieces of the **same** colour (the projection of a polytope in dimension 3), so that
  overlapping facets do not get darker.
- `drawToricBox`: the colour of the object instead of `#845915`.
- Fans: no yellow for the third cone. Use `#c95f93` at that place (swap it with the yellow entry in a list used by
  fans and polytopes only; Weyl chambers keep `WEYL_CHAMBER_COLORS`).
- Function points (`drawFunctions`): always `#174e83`. While a face of σ^∨ is chosen, points on chosen faces are at full
  strength and the others faded. A clicked function point gets a bigger dot in the same blue (radius about 7) instead of the
  golden circle of `drawSelectedVertex`; the circle stays for everything else.

### A2. No basis arrows by default

`slicing_panels.mjs:606`: `toric-cone`, `toric-fan` and `fan-polytope` join `character` and `weyl-chambers` in the list of
types that do not switch the frame on by default. The user can still tick Basis.

### A3. The ring of the chart

`chartFunctions` in `toric_cone_math.js` (its `vectors` are the minimal generators, sorted by angle in the plane):

- Replace `summary` by `relations`, a list of strings, and `ring`.
  - dimension 2: for every pair i < j that is not adjacent, `fᵢfⱼ = ` the product of two adjacent generators that gives the same
    point (adjacent generators are a basis of the lattice, so it is unique; these (e−1)(e−2)/2 relations generate all
    relations). Examples: (1,0),(1,2): `fh = g²`; (1,0),(1,3): `fh = g³`; (1,0),(2,3): `f₁f₃ = f₂²`, `f₁f₄ = f₂f₃`, `f₂f₄ = f₃²`.
  - dimension > 2: n generators: no relation; n + 1 generators: the one relation as now; more: `relations` is `null`.
  - `ring`: `ℂ[f, g]`, `ℂ[f, g, h]/(fh − g²)`, `ℂ[f₁, f₂, f₃, f₄]/(f₁f₃ − f₂², f₁f₄ − f₂f₃, f₂f₄ − f₃²)` (minus sign U+2212).
- Ray labels of a dual cone: `m₁, m₂, …` (it lives in the dual lattice), and `u₁, …` for the dual of a dual.

The line under the picture (`toricInteractionHint`) for a cone with `data.dual`; `S` is the name of the cone
with `^\vee` written `∨`:

- nothing chosen, Labels on: `ℂ[σ∨ ∩ M] = ℂ[f, g, h]/(fh − g²)`. More than 3 relations:
  `ℂ[σ∨ ∩ M] has 5 minimal generators and 6 relations.`; `relations` null: `ℂ[σ∨ ∩ M] has 6 minimal generators.`
- nothing chosen, Labels off: `The lattice points of σ∨ are a basis of the ring ℂ[σ∨ ∩ M].`
- a face chosen (from σ or from σ^∨, every value of Click shows): the origin of σ: `Here ⟨m, u⟩ ≥ 0 for every u in σ.` (the name of the
  source cone if it is at hand, otherwise `the cone`); a face with rays: `Here ⟨m, u₁⟩ = 0.`, `Here ⟨m, u₁⟩ = ⟨m, u₂⟩ = 0.`
  This replaces the orbit sentences for dual cones; delete the code that is no longer needed.
- a function point clicked, Labels on: `This point is the function f²g.` / `… g² = fh.` as now; a minimal generator:
  `f is not a sum of other points: a minimal generator.`; the origin: `This point is the function 1.` as now.
- a function point clicked, Labels off (then no letters, neither in the picture nor in the line):
  `(2, 1) = 2(1, 0) + (0, 1).`, `(2, 0) = 2(1, 0) = (2, −1) + (0, 1).`, a minimal generator: `(1, 0) is not a sum of other points.`,
  the origin: `(0, 0) is the function 1.` Reuse `products`.

The letters f, g, h in the picture follow the option Labels of the cone.

When the cone changes, a clicked function point that is still there may stay; one that is gone must not leave an old
sentence. Applying a preset or new rays to σ clears a clicked function point, so that the line shows the new ring.

`∨` in the line is written as a superscript: build the line from text nodes and `<sup>` (no `innerHTML`; names come from the user).

σ^∨ · Modify: a read-only row `Ring` below `Dimension`, in the style of the derived dimension, with the complete `ring` text
(also with more than 3 relations; it may wrap). Hidden when there is no chart. No other new control.

### A4. Tests of Part A

Adapt `slicing_test.js` and `slicing_ui_test.js` (the `gold` helpers now look for the own colour of the pieces at full strength;
keep what they check: which faces are filled, solid, dashed, hollow). Add short checks for the relations of the four cones above,
the ring text, the lines with Labels on and off, the default of Basis.

Run: `node js/math_workspace_slicing_test.js`, `node js/math_workspace_objects_test.js`, `node js/math_workspace_character_test.js`,
`node js/build_math_workspace_native_editors.mjs --check`, `node js/build_math_workspace_topology_presets.mjs --check`.

---

## Part B: lessons

Files: `js/math_workspace_tutorial_catalog.js`, `js/math_workspace_tutorials.js` (only if the math in the copy needs it),
`js/math_workspace_tutorial_toric_ui_test.js`, `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_verma_ui_test.js` (it counts
the lessons of the catalogue).

Read `implement_plan/math_workspace_tutorial_principles.md` and the tutorial section of `AGENTS.md` first.

The present lesson `affine-charts` (seven steps) becomes two postscripts of the card Toric varieties, six steps each, in this order:
**Dual cones** (`dual-cones`), **Affine charts** (`affine-charts`), then the unchanged **Gluing charts**. Reuse `cone`, `dual`, `chartStep`,
`openPair` (make it take its two scenes), `canvasTab`, `dragTab` and so on. Aim: about +110 lines net.

Every done text below ends with "Press Next." except the last step of a lesson, which ends with ✨ as usual.

### B1. Dual cones (starts blank, `createKind: 'cone'`)

1. Create a rational cone. Done: "σ is a cone."
2. Its rays, one step with cues that move on: "Set Dimension to 2.", "Set preset to singular simplicial.", "Press apply."
   Done: "σ now has two rays, u₁ and u₂."
3. "Press Create dual cone." Done: "σ∨ is the dual cone of σ."
4. Both pictures side by side, σ left and σ∨ right, as `openPair` does for Σ and P; it also opens σ if it is not open yet.
   On a phone: both open, σ∨ in front. Done: "σ and σ∨, side by side." / "σ∨ is open in its own tab."
5. "Click a ray of σ." The side of σ∨ that is perpendicular to it is chosen with it (the product does this).
   Accept it from either picture (a side of σ∨ is the same choice). On a phone: "Tap a side of σ∨."
   Another face: "That is the cone. Click a ray." / "That is the origin. Click a ray." for 2 seconds, as in `fanStep`.
   Done: "σ∨ is all m with ⟨m, u⟩ ≥ 0 for every u in σ."
6. Change u₂: "Set the 2 in u₂ to 1.", then "Press apply manual." Accept **every** change after which σ is valid, pointed, two-dimensional
   and different. Done, by comparing the angles of σ before and after:
   "A narrower σ gives a wider σ∨. ✨" or "A wider σ gives a narrower σ∨. ✨" (same angle: "σ∨ changes with σ. ✨").

Result page: σ and σ∨ of the singular simplicial cone side by side, σ · Modify at the side.
`resultTitle: 'A cone and its dual cone. ✨'`, instruction "Click a ray of σ." (phone: "Tap a side of σ∨.").
"Show me how" = steps 5 and 6.

### B2. Affine charts (starts from a prepared workspace, as Gluing charts does)

Start: σ = positive orthant and σ∨ side by side, σ · Modify at the side, **Labels off** for σ∨ (no letters).
On a phone: σ∨ in front.

1. "Click a lattice point of σ∨." Any point except the origin. Done: "Lattice points are a basis of the ring ℂ[σ∨ ∩ M]; adding them
   multiplies."
2. "Generators give every point by adding. Click a point that is not a sum." Done at a minimal generator:
   "Every set of generators must contain this point." A sum: "That is a sum. Try another point."; the origin: "That is the
   function 1. Try another point." (2 seconds). A generator already clicked in step 1 must be clicked again or the other one taken
   (done means the user acted).
3. "Tick Labels." (in the row of σ∨ in Display options; "Open Display options." and "Scroll down to Labels." as usual.)
   Done: "f and g reach every point: they are the minimal generators. The chart is ℂ²."
4. "Set preset to singular simplicial.", "Press apply." Done: "Now three points are not sums: f, g and h."
5. "Click the dashed circle." (the point (2, 0), as in the present last step). Done: "Two sums for one point give a relation: g² = fh."
6. "Set the 2 in u₂ to 3.", "Press apply manual." Done exactly when the rays are (1,0),(1,3). Done:
   "Now fh = g³: each cone has its own ring. ✨"

Work area of 4 and 6: preset, apply, the matrix, apply manual and the picture of σ∨; the line under the picture shows the new ring and is not
dimmed when the step is done.

Result page: singular simplicial cone, σ and σ∨ side by side, Labels on. `resultTitle: 'Lattice points are functions on the chart. ✨'`,
instruction "Click a lattice point.". "Show me how" = steps 5 and 6.

`splitTutorialMath` must typeset σ∨, ⟨m, u⟩ ≥ 0, ℂ[σ∨ ∩ M], u₁, u₂, g² = fh, fh = g³ and the single letters f, g, h, m, u where they are
symbols; it must not change any other lesson (`u` and `m` only inside these formulas or as `u in σ`, `all m`).

The strings of the product that the lessons and their tests rely on are in A3; they are being built at the same time.

### B3. Tests of Part B

`math_workspace_tutorial_toric_ui_test.js --lesson=dual-cones|affine-charts|gluing-charts|toric`, for desktop and phone, with result page, Back/Next,
wrong clicks, `--seed`. The captions follow A3. Run `node js/math_workspace_tutorial_input_test.js`.

---

## Report

Each part writes its own short report (what changed, lines, tests run, anything that differs from this file):
Part A `2026-12-28-toric-own-colours-rings.md.report-a.md`, Part B `….report-b.md`, in this folder.

## 验收（2026-12-28）

走查时由主会话修掉的问题：
- 射线和某个 preset 一样时，按 apply 不再弹 "Replace all generators…?"；手填过的射线照旧询问。
- 平面上的 σ^∨ 显示函数名时不再画 m₁、m₂（和 f、h 重复，会叠字）；关掉 Functions 时照旧显示。
- 按 Back 恢复后，σ^∨ 保留 `cone` 和 `sourceName`（之前说明变成 "the cone"，改射线后旧的点不取消）。
- 原点的双圈；关系未知时写 "N minimal generators"。
- 手机上的提示写明 "between two dots"。

通过：toric（1280x720、390x740），dual-cones（1280x720、390x740、1024x768），affine-charts（1280x720、390x740、820x1180），gluing-charts（1280x720、390x740），
verma irreducible、tropical、weyl、cube（1280x720），slicing_ui --toric/--layers，slicing、objects、character、asset_icons、input_drafts、tutorial_input，两个构建 --check。
没跑：提交前的全套测试（young_lr 6 次、monkey、其它教程和尺寸）；手机和平板只是模拟。
截图：`implement_plan/ui_review_screens/2026-12-28-toric-own-colours/`。

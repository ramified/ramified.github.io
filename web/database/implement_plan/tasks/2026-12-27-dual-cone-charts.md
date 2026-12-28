# The dual cone, functions on a chart, gluing along a side of P; two postscripts

User (2026-12-27): "对偶锥也是重要的锥asset", "“粘合可以直接读出来”这个我不确定，看你的教程能不能说服我了", "我怀疑你的坐标卡是不是已经选取好了，我看看实际的教程再说吧",
"提完了，按这个方案开始做".
The user doubts a gluing formula in x and y, because x and y were chosen beforehand. So no x and y anywhere: a chart names its own
functions f, g, h, and everything else is written in them. A lattice point is a function, adding vectors multiplies functions;
the user must be able to see each formula as arrows.

Read `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md`, `implement_plan/input_editing_principles.md`, `2026-12-27-fan-polytope.md` and
`2026-12-27-toric-orbits.md` first. This task builds on the finished second one.

## Mathematics (one rule for every dimension n)

- σ^∨ = { m : ⟨m, u⟩ ≥ 0 for all u in σ }. Its generators are the primitive normals of the facets of σ and ± a basis of σ^⊥. So σ^∨ contains a
  line exactly if σ is not of full dimension; that is allowed since `2026-12-27-toric-orbits.md`.
- The face of σ^∨ for a face τ of σ is σ^∨ ∩ τ^⊥. Its dimension is n − dim τ, like the orbit, and its generators are the normals of the facets that contain τ.
- For σ of full dimension without a line, the lattice points of σ^∨ have a unique smallest set of generators: the nonzero points that are not a sum of two others.
  They lie in { Σ tⱼ mⱼ : 0 ≤ tⱼ ≤ 1 } (mⱼ the generators of the cone). Enumerate the integer points of the bounding box of this set, keep those in σ^∨, drop the
  decomposable ones; above 20 000 candidates report nothing.
- n generators: the chart is ℂⁿ. n + 1 generators: one equation, from the primitive kernel vector, for example fh = g². More: only the number.
- Checked: σ = cone((1,0), (0,1)) → 2 generators. cone((1,0), (1,2)) → (0,1), (1,0), (2,−1), fh = g². The corner of P(1,1,2) → 3, fh = g². The singular
  corner of P(1,1,1,2) → 6 generators.
- P near the corner m_σ is m_σ + σ^∨. An edge of P joins the corners of two maximal cones; its primitive direction f at one end is −f at the other. If the first end is
  smooth with functions f (along the edge), g, …, every function of the other end is a product of powers of f, g, …. P²: every edge gives (f, g) ↦ (f⁻¹, f⁻¹g).
  P(1,1,2), the edge between the smooth corners: (f⁻¹, f⁻²g). F₃: (f⁻¹, g), (f⁻¹, f³g), (f⁻¹, f⁻³g).

## A. Dual cone asset

1. A cone has a second construction: `dual`, data `{constructionMode: 'dual', cone: <key>}`. Its rays are never stored; `materialize` computes them from the source through the
   kernel (like `fanPolytope`), so every user of a cone (fan, toric variety, dual of the dual, pictures) gets them. Dimension from the source. Export, import and undo keep it.
2. Button `Create dual cone` beside `Create toric variety` in σ · Modify. It creates the asset and nothing else. Name: the source's name with `^\vee`; the dual of a dual
   gets a second `^\vee`.
3. σ^∨ · Modify: Name, `Dual of` (reference control), Dimension (derived). No ray matrix, no preset, no import of rays.
4. The faces of σ^∨ carry the keys of the faces of σ, so a choice in one lights up the other, with the rules of `Click shows`: the picture of σ^∨
   behaves like P near a corner (orbit = the face without its border, closure = with it, chart of σ = all of σ^∨). The line under the picture uses σ's names, as in P.
5. Cone · Modify, small cleaning like the fan got: remove the code-like block and `exact checks`; `ray matrix U` keeps its place.

## B. Functions

1. In the picture of σ^∨ (σ of full dimension without a line): the lattice points of σ^∨ in the box and in the slice plane are small dots (n ≤ 4); the generators are larger
   dots with their names f, g, h (more than three: f₁, f₂, …), ordered counterclockwise in dimension 2, otherwise by coordinates. Row option `Functions` (checkbox, default on).
2. Clicking such a point shows it as a product under the picture: `This point is the function f²g.` If there are several products, all up to three: `g² = fh`. The origin is `1`.
   Pointing at a lattice point goes before choosing a face; elsewhere a click chooses the face as before.
3. With nothing chosen, the line under the picture says `f and g are free: the chart is ℂ².` / `f, g, h satisfy fh = g².` / `6 functions generate the others.`
4. The card Affine Toric Variety shows the same in a row `functions`.

## C. Gluing on P

1. Row option `Coordinates` for the polytope of a fan (checkbox, default off). With it, the chosen face decides:
   - a corner: arrows from the corner along its generators, labeled f, g, h;
   - an edge: the arrows of both corners. The first corner is a smooth one (if both are, the one whose cone comes first), its arrows are f, g, …, f along the edge. The arrows of the other corner are
     labeled in the same letters: f⁻¹, f⁻¹g. The line under the picture: `Glued where f ≠ 0: (f, g) ↦ (f⁻¹, f⁻¹g).` If both ends are singular: arrows without a line;
   - anything else: no arrows.
   An arrow has the length of its lattice vector. Labels stand beside the arrow heads and do not cover each other or a ρ label; f⁻¹ and f stand on the outer side of the edge.
2. It works in Projection; in dimension 2 also with Slice only.

## D. Postscripts of `toric` (`parent: toric.id`)

### `affine-charts`, title `Affine charts`, starts from a blank workspace

| # | cue | when done |
|---|---|---|
| 1 | shared `createStep` for a cone | `σ is a cone. Its chart is one piece of a toric variety. Press Next.` |
| 2 | `Set Dimension to 2.` | `Press Next to choose its rays.` |
| 3 | `Set preset to positive orthant.` → `Press apply.` | `σ now has two rays. Press Next.` |
| 4 | `Press Create dual cone.` | `σ^∨ holds the functions on the chart. Press Next.` |
| 5 | shared `openStep` for σ^∨ | `f and g are the smallest functions. Press Next.` |
| 6 | `Click another lattice point.` | `Adding arrows multiplies functions. Press Next.` |
| 7 | `Set preset to singular simplicial.` → `Press apply.` → `Click the dashed circle.` (the point g², (2, 0)) | `fh = g²: this chart is a surface with a singular point. ✨` |

Result page: σ^∨ of the singular cone with its line. Title `Lattice points are functions on the chart. ✨`, instruction `Click a lattice point.`; "Show me how" is steps 6 and 7.
Step 6 counts any lattice point that is not f, g or the origin. If the user has other rays (free play), step 7 still asks for the preset.

### `gluing-charts`, title `Gluing charts`, starts from the pictures of the main lesson (Σ and P)

| # | cue | when done |
|---|---|---|
| 1 | (`Set fan preset to projective space P^n.` if needed) `Open Display options.` of P → `Tick Coordinates.` | `Press Next to choose a corner.` |
| 2 | `Click a corner of P.` | `f and g are our names for the two functions here. Press Next.` |
| 3 | `Click a side of P.` | `From one end to the other, f turns into f⁻¹. Press Next.` |
| 4 | `Click another side.` | `The same formula: all three sides of P² glue alike. Press Next.` |
| 5 | `Set fan preset to weighted P(1,1,2).` → `Click the side with two smooth corners.` | `Here g turns into f⁻²g: a different variety. ✨` |

Clicks in Σ count too (a cone for a corner, a ray for a side). Step 5, another side: `One end is singular. Try another side.` Started from the catalogue it begins with the result of the main lesson,
as the other postscripts do. Result page: P² with Coordinates ticked and a side chosen, title `A side of P glues two charts. ✨`, instruction `Click another side.`

Both lessons: catalogue entries under Toric varieties like the other postscripts, touch and phone as usual, one lit block, the bar covers nothing that is needed.

## Files, size, tests

Sources as in `2026-12-27-toric-orbits.md` plus `js/math_workspace_slicing.js` and, if the kernel needs it, the other editor sources. Generated files only through the build. Never touch the
standalone calculators, `archive` or `assets/`. Keep the uncommitted work, commit nothing. Bump the cache queries in both html pages. Aim: product about 220 net lines, lessons about 110.

- `js/math_workspace_slicing_test.js`: dual cones (orthant, singular, dimension 3, a single ray, a cone with a line, the dual of the dual gives the same rays), face keys, generators and equations above, products of
  a point, gluing for P², P(1,1,2), F₃ and P³, export and import.
- `js/math_workspace_slicing_ui_test.js --toric`: Create dual cone, linked choice, a click on a lattice point, Coordinates on a corner and an edge.
- `js/math_workspace_tutorial_toric_ui_test.js --lesson=toric|affine-charts|gluing-charts` (default toric) and the lesson part of `js/math_workspace_tutorial_input_test.js`: both sizes, Back at every
  step, the wrong clicks. The catalogue test counts the new lessons.
- Your sandbox cannot start a browser: write the browser tests, run the node tests and both builds with `--check`.

Report: files, net lines (product / lessons / tests), what you left out, test output.

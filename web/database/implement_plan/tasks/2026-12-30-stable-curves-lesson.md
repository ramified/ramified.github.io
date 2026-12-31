# Lesson "Degenerations of stable curves"

Status: **approved 2026-12-30: ×m under the picture, only when m > 1; panels a–h and both lessons; no commit.**

## Goal

The reader degenerates a curve of genus 2 one node at a time, by clicking, until nothing is left to
degenerate, and sees that there are exactly two ends. Readers know stable curves: no definitions.

## Checked facts

Strata by number of nodes, counted by an independent script: M̄₂ 1, 2, 2, 2 (7 in all); M̄₀,₅ 1, 10, 15;
M̄₁,₂ 1, 2, 2; M̄₀,₆ 1, 25, 105, 105; M̄₃ 42 in all.

For `mult` see "What one picture stands for".

## Main lesson (6 steps)

| | The user does | Done text (draft) |
|---|---|---|
| 1 | New → Graph | G is a smooth curve of genus 2: one vertex, no edges. |
| 2 | Opens G, presses Surface | A vertex is a component, an edge is a node. |
| 3 | Adds the panel Boundary Divisors | One node can appear in two ways: a loop, or an edge between two parts. |
| 4 | Clicks one of the two (free choice) | Loop: The curve meets itself. One hole is now a node. / Edge: The curve breaks into two curves of genus 1. |
| 5 | Clicks on until no graph is left (2 clicks) | Three nodes, dimension 0. Every component is a sphere with 3 special points. |
| 6 | Goes back in the Graph box and finds the other end | There are exactly two ends. Genus 2 has 7 types: 1, 2, 2, 2 with 0, 1, 2, 3 nodes. |

Result, unnumbered: Edit G to try your own g and n.

## Postscript "Marked points" (M̄₀,₅, 4 steps)

1. New → Graph, g = 0, n = 5.
2. Add Boundary Divisors: 10 graphs, one for each way to split 5 points into 2 + 3.
3. Click one, for example 12 | 345: its boundary has 3 points. Click one of them.
4. Find the same curve again from another divisor. It lies on exactly 2, so there are 10 · 3 / 2 = 15 points.

## Product changes

Needed by the lesson:

- **a.** A click on a boundary graph opens it as a new graph G₂ next to G. Its picture opens with the same view
  buttons pressed, and Boundary Divisors goes on with G₂. If an isomorphic graph is already there, open that one.
  Today a click only shakes the small picture.
- **b.** List boundary graphs up to isomorphism. Today 1–1 lists two isomorphic graphs.
- **c.** The M̄_{g,n} preset numbers its marked points 1, …, n. Today the 10 graphs of M̄₀,₅ look alike.
- **d.** A new graph starts as the smooth curve of genus 2, not as the unstable point of genus 0.
- **e.** Surface picture: a loop must not run into another edge (dumbbell: the upper loop has no hole); marked
  points and their numbers must not cover each other or a node.

Clearer panels:

- **f.** Boundary Divisors: compute at once instead of after Compute divisors (measure g = 12, n = 6 first, about
  400 graphs; keep the button if it is slow). Header "2 graphs of dimension 2"; at the end "Dimension 0: no
  further degeneration". The new edge is always drawn thick. `init`, `force` go into Display options, Export goes
  into Import / Export.
- **g.** Form: 𝓜̄_{g,n} instead of M_g,n; a new g or n applies at once, no Load preset; Definition with its help
  text and two buttons is folded.
- **h.** Buttons: Graph, Surface, Curve instead of graph, RS, alg curve.

Not part of this: the `alg curve` picture leaves its frame. The lesson does not use it.

## Decisions of the user (2026-12-30)

1. A click on a boundary graph makes a new graph G₂.
2. Boundary graphs are merged up to isomorphism; the exact meaning stands in the next section.
3. The number under a picture is ×m, only when m > 1; `mult` goes.

## What one picture stands for

Γ is the current graph, S̄_Γ the closure of its stratum in the stack M̄_{g,n}, M̄_Γ = ∏ M̄_{g(v), n(v)}, and
ξ_Γ: M̄_Γ → S̄_Γ the gluing map, of degree |Aut Γ|. Γ′ has one more edge.

- **m = #{edges e of Γ′ : Γ′/e ≅ Γ}**. In the deformation space of a curve of type Γ′ there is one coordinate t_e
  per node; S̄_Γ is the union of the m smooth branches "all t = 0 except t_e". So m is the multiplicity of S̄_Γ
  along S_Γ′.
- **mult = m · |Aut Γ|** is what the product shows today: the coefficient in ξ_Γ*[∂M̄_Γ] = Σ mult · [S̄_Γ′].
- **N**, the number of divisors of type Γ′ on the product M̄_Γ, is mult · s / |Aut Γ′|, when the m edges are
  equivalent under Aut Γ′. Here s = 2 if the new edge is a loop, or if Γ is one vertex without legs or edges and
  splits into two equal halves; otherwise s = 1.
- On the normalisation of S̄_Γ, the divisors over S_Γ′ are the Aut(Γ′)-orbits of these m edges. In all cases
  checked there is exactly one, so one picture is one irreducible divisor of the normalisation. This is not a
  theorem: a larger example with two orbits may exist.

Checked by an independent script for (0,4) (0,5) (0,6) (1,1)–(1,4) (2,0)–(2,2) (3,0) (3,1) (4,0), 3384 pairs:
N adds up to the boundary divisors of M̄_Γ counted factor by factor, and for one-dimensional strata the degrees of
both sides of the push-forward agree.

| Γ → Γ′ (genus 2) | m | mult | N |
|---|---|---|---|
| smooth → loop; smooth → 1–1 | 1; 1 | 1; 1 | 1; 1 |
| loop → two loops; loop → 1–0 with loop | 2; 1 | 4; 2 | 1; 1 |
| 1–1 → 1–0 with loop | 1 | 2 | 2 |
| two loops → theta; two loops → dumbbell | 3; 1 | 24; 8 | 2; 1 |
| 1–0 with loop → dumbbell | 2 | 4 | 1 |

---

# Implementation

Read first: `AGENTS.md`, `implement_plan/math_workspace_tutorial_principles.md`, everything above.

## Ground rules

- The working tree holds uncommitted, accepted work (characteristic classes round 2, AR quiver lesson). Keep all of it. No git command that writes. No commit.
- Never touch `archive/`, `ramified_minigames*`, or the standalone calculators outside `js/math_workspace/`.
- Smallest solution for the normal case, reuse the existing helpers, no new visual style or colour (figure rules: `implement_plan/tasks/2026-12-28-picture-style.md`). Aim: about 130 net lines for Part 1, about 200 for Part 2. Report the real numbers.
- Prefer `js/math_workspace/build/editors/mosaic_panels.mjs` and the shared files (`js/math_workspace_objects.js`, `js/math_workspace_topology.js`, `js/math_workspace_topology_ui.js`) over `js/math_workspace/sources/`. Where a source copy must change (isomorphism, multiplicity, layout, surface picture), add one line to `js/math_workspace/DIVERGENCE.md`.
- Interface text is English, mathematics in math notation. You cannot start a browser: write the browser tests, the main session runs them.
- **Part 1 is done and accepted (see the end). The present order is Part 2 only**; do not repeat or change Part 1.

## Part 1. Panels

**1. Boundary graphs** (`dual-graph-divisors`, `js/math_workspace/sources/js/mosaic_calculator.js` 13695–13910, 13926–14026, 14577–14610)

- Two boundary graphs with `stableGraphIsomorphismCount > 0` are one entry (marked points are distinguished, as that function already does). A quick reject before the search, g = 12, n = 6 has about 410 graphs.
- The number is m = the edges of Γ′ whose contraction is isomorphic to Γ (count each edge once, not its isomorphisms). Caption `×m` only when m > 1, no caption otherwise. Its tooltip: `3 edges contract to G: its closure has 3 branches here.` with the name of the current graph. The JSON export writes `multiplicity: m`.
- Expected for genus 2 (Γ → Γ′: m): smooth → loop 1, → 1–1 1; loop → two loops 2, → 1–0 with loop 1; 1–1 → 1–0 with loop 1 (one entry, not two); two loops → theta 3, → dumbbell 1; 1–0 with loop → dumbbell 2; theta and dumbbell → nothing. M̄₀,₅: 10, then 3, then 0, no caption.
- The panel computes by itself when it opens and whenever its graph changes. The button `Compute divisors` goes.
- Status line: `2 graphs of dimension 2`, `1 graph of dimension 0`; when nothing is left `Dimension 0: no further degeneration.`; for an unstable graph `This graph is not stable.` (dimension as in `graphInfo`, minus 1 for the entries).
- The new edge is always thick (the present `emph` drawing, edges only); the box `emph` goes. `init` and `force` move into a folded `Display options` (`__mountDisplayOptions`). The button `Export` goes; the open panel is offered in Import / Export with the same JSON (rule of the other panels: only while it is open).

**2. A click on a boundary graph** opens it as a graph of its own.

- The present click (new layout of the small picture) goes. Hover keeps its animation. Tooltip and accessible name: `Open as a new graph`.
- The new graph is an independent asset (no source, no metric): vertices with genera, all old half-edge numbers kept, the new edge gets the next two numbers, decorations kept. The next free name (`G_{2}`).
- If an independent dual graph isomorphic to it is already in Assets (same marked points), use that one and create nothing.
- The Graph Display of the new graph opens where the display of the current graph is (as the next tab, in front), or in the main area if there is none, with the same view buttons pressed and the same display options. It gets a layout of its own.
- Boundary Divisors itself goes on with the new graph; its Graph box shows it. Choosing G in that box goes back. Graph Invariants and other panels stay where they are.
- Follow the way `mosaic-generate` and `graph-points` already use in `nativeChange` (`js/math_workspace_objects.js` 622–634).

**3. New graph and form** (`js/math_workspace_topology.js`, `js/math_workspace_topology_ui.js`, `js/math_workspace_objects.js` 959 ff.)

- A new graph (New → Graph, `create('dual-graph')` without data) is the smooth curve of genus 2 without marked points. Stored graphs, imports and graphs from a Mosaic Diagram do not change.
- `moduliPreset(g, n)` numbers its marked points: decorations 1 → `1`, …, n → `n`.
- The preset is called `Smooth curve`; under it one row with the label 𝓜̄ with index g, n (the panel's math rendering), then `g` and `n`. While the graph is one vertex without edges and its marked points carry the numbers 1, …, n (or n = 0), the form shows this preset with its g and n; for any other graph `Choose a preset…` without the row.
- A new g or n applies at once. No `Load preset` for this preset (it stays for Random stable curve). If 2g − 2 + n ≤ 0, the graph stays as it is, both boxes keep what the user chose, and a hint (not an error) says `Choose more marked points: 2g − 2 + n must be positive.` The other box can then be changed.
- For graphs only (not for knots): `Definition`, its help text and the buttons Apply definition and Reset draft are folded under `Definition`, closed at first; it stays open as the user left it, and an unsaved draft is never hidden silently. For a linked graph the line `Follows the Mosaic Diagram…` stays outside.
- Rows Dual graph, Metric graph, Source stay.

**4. View buttons and pictures** (`dual-graph-view`)

- The buttons are called `Graph`, `Surface`, `Curve`.
- Loops go to the free side: the opening layout and the force layout put a loop away from the other edges at its vertex, so that no edge crosses another one in the 7 graphs of genus 2 and in all graphs of (1,2), (2,1), (1,3). In the dumbbell both loops point away from the bridge. The small pictures use the same rule. Dragging by the user stays free.
- Surface: the points where the nodes sit follow that layout, so every loop shows its hole. Marked points keep a distance from each other, from the holes and from the nodes, and a number covers no point, no node and no other number (up to 6 marked points on one component).
- One component alone: draw it about twice as large as now, and its holes side by side without touching (g ≤ 3).
- `Curve` is not part of this order.

**Tests for Part 1**

- `js/math_workspace_topology_test.js`: the preset's numbers, the default graph.
- New `js/math_workspace_boundary_graphs_ui_test.js` (`sceneBrowser` of the other UI tests, sizes as arguments, under 60 s for each size): the table above by clicking through the panel; the chain G → two loops → theta and back over the Graph box; the dumbbell reached in two ways is one asset; M̄₀,₅ and the same curve reached from two divisors; view buttons carried over; marked points keep their numbers; form: g and n at once, the unstable case in both orders, the folded Definition, Random stable curve; the panel in Import / Export; no crossing edges for the graphs above (the `graph-geometry` IO gives the paths); time for g = 12, n = 6 (print it).
  Pictures into `implement_plan/ui_review_screens/2026-12-30-stable-curves/`.
- Update tests that name `RS`, `alg curve`, `Compute divisors`, `Load preset` or `mult`, only where this spec changes something.

Commands: `node js/math_workspace/build/build.mjs`, then `--check`; every `js/math_workspace_*_test.js` without `_ui_test`.
Bump the cache queries of changed files in `math_workspace.html` and `math_workspace_tutorials.html` (`20261230-curves-1`).

## Part 2. The lessons (only after Part 1 is accepted)

Root lesson `stable-curves`, title `Degenerations of stable curves`, blurb `Degenerate a curve of genus 2 one node at a time and find its two ends.`, and its postscript `marked-points`, title `Marked points`, blurb `The boundary of 𝓜̄₀,₅: ten divisors and fifteen points.` Write them next to `arQuiverLesson` in `js/math_workspace_tutorial_catalog.js` with the shared helpers (`createObjectCue`, `openDiagramCue`, `addPropertyCue`, …); shared parts of the two lessons once.
Map (`js/math_workspace_tutorials_map.js`): region Algebraic geometry, about x 790, y 610, related to `tropical-jacobian`; picture: theta graph above its surface, in the style of the others.

Main lesson, six steps:

1. **Create.** New → Graph. doneText `G is a smooth curve of genus 2: one vertex, no edges.` If the user changes g or n, ask back: `Choose g = 2 and n = 0.`
2. **Two pictures.** Open G, then `Press Surface to see the curve too.` doneText `A vertex is a component, an edge is a node.`
3. **Boundary.** Add panel → Boundary Divisors (right-click → Properties counts as well). doneText `One node can appear in two ways: a loop, or an edge between two parts.`
4. **Degenerate.** `Click one of the two graphs.` The choice is free. doneText for the loop `The curve meets itself: one hole became a node.`, for the edge `The curve breaks into two curves of genus 1.` Rings on the new picture.
5. **To the end.** `Click on, until no graph is left.` Done when the current graph has dimension 0. After each click the text follows: `Two nodes, dimension 1. Click again.` doneText `Three nodes, dimension 0. Every component is a sphere with 3 special points.`
6. **The other end.** `Go back in the Graph box and find the other end.` Any way back counts, also a tab or the list of Assets, as long as a boundary graph is clicked. If the user reaches the same end again: `The same end again. Go one step further back.` Done when theta and dumbbell are both in Assets. doneText `There are exactly two ends.`

resultTitle `Genus 2 has 7 types: 1, 2, 2, 2 with 0, 1, 2, 3 nodes. ✨`, resultInstruction `Edit G to try your own g and n.`

Postscript, four steps:

1. **Five points.** New → Graph, then `Choose g = 0 and n = 5.`, either order (the hint of the form stays visible in between). doneText `A sphere with five marked points.`
2. **Ten divisors.** Open G and add Boundary Divisors. doneText `Ten graphs: one for each way to split 5 points into 2 + 3.`
3. **One divisor.** `Click one graph.`, then `This divisor has 3 boundary points. Click one.` doneText `Three spheres in a chain: a point of 𝓜̄₀,₅.`
4. **The second way.** `Find this point again from another divisor.`: back to G in the Graph box, another divisor, the same graph. Hint after a wrong choice names the split to look for, for example `Look for 45 | 123.` doneText `Each point lies on 2 divisors: 10 · 3 / 2 = 15 points.`

- Texts and rings follow the user's own choices; every graph of the right type counts, also one made before the step.
- Boundary Divisors and the picture are bright from step 3 on, also after completion. The bar never covers the small graphs, the Graph box or the picture. Nothing moves on completion except Next.
- Back is a real undo, `perform` (Skip) does the example (loop, two loops, theta; then dumbbell). Every step works by touch and at 390x740.

- Read `arQuiverLesson` and the Tropical Jacobian lesson first and reuse the shared helpers; the same gesture must not get a second solution.
- Leave the panels of Part 1 alone. If a lesson cannot work without a panel change, keep it to a few lines and say why in the report.

Tests: new `js/math_workspace_tutorial_stable_curves_ui_test.js`, in parts like the AR test (`main-loop`, `main-edge`, `marked`, `skip`; sizes 1400x900, 1140x480, 820x1180, 390x740); update `js/math_workspace_tutorial_input_test.js` and `js/math_workspace_tutorials_map_ui_test.js`.

## Report

For each part: files changed with net line counts, tests run with results, tests not run and why, open issues, and anything in this spec that turned out to be wrong.

## Acceptance of Part 1 (2026-12-30)

Accepted. All numbers of the table, M̄₀,₅ and the reuse of isomorphic graphs were checked in the browser at four sizes. Changed by the main session:

- Surface: neighbouring components stand at most 160 px apart; before, 1–1 filled the whole canvas width.
- The style of `__mountDisplayOptions` goes into the panel itself, so the folded options look the same in the side panel; no empty strip above the status line.
- `Definition` shows that it unfolds. The Graph box says `G₂ · 1 edge · genus 2`.

Report of Part 1, in short (the next run overwrites the report file): −47 net lines, of these −309 in `mosaic_calculator.js` and +159 for the new `js/math_workspace_boundary_graphs_ui_test.js`; 410 graphs for g = 12, n = 6 take about 6 ms; `js/math_workspace_drag_regression_test.js` starts a browser although its name lacks `_ui_test`; `math_workspace_tutorials.html` loads none of the scripts changed in Part 1, so Part 2 has to raise its cache queries for the catalog and the map.

Part 2 may start.

## Acceptance of Part 2 (2026-12-30)

Accepted, not committed. `js/math_workspace_tutorial_stable_curves_ui_test.js` passes in all four parts at 1400x900, 1140x480, 820x1180 and 390x740; the AR quiver lesson (shares `assetPropertyCue`), the map test, all 25 tests without a browser and build `--check` pass. The full UI test set has not been run. Changed by the main session:

- Boundary step: if the small graphs are below the screen, the bar says `Scroll down to see the graphs.` first.
- The whole picture panel is bright, not only its canvases.
- Map: the lesson stands at x 755, the region reaches around its title, the decorative curve moved away from it, the dashed line keeps clear of the neighbouring title.
- The test lets the bar touch the empty 20 px border of the canvas on a full phone screen.

# Characteristic classes: product changes (batch 1 of 2)

The user approved everything on 2026-12-29 ("按方案全部做"). Background, findings and the reasons are in
`2026-12-29-characteristic-classes-tutorial.md`. The lessons are batch 2 and are **not** part of this spec.

## Rules for this batch

- Read `AGENTS.md` first (UI minimalism, editable inputs, Math Workspace).
- Do not commit. The working tree has many uncommitted changes from other work; keep all of them.
- Keep the code small: the smallest solution for the normal case, no code for rare details. Reuse the existing
  classes, buttons, selects and helpers. No new visual style.
- Change the workspace only: `js/math_workspace/**`, `js/math_workspace*.js`, `css/math_workspace*.css`,
  `math_workspace.html`. Never touch `archive/`, `sheaf_complex_calculator.html`, `js/sheaf_complex_calculator.js` or
  the classic pages. When a file below `js/math_workspace/sources` changes, add one line to
  `js/math_workspace/DIVERGENCE.md`. Prefer the adapters in `js/math_workspace/build/editors/*.mjs` to the source copy.
- Mathematics is written as mathematics (𝒪, ℙ, subscripts). Interface text in English, as the neighbours do.
- After source changes: `node js/math_workspace/build/build.mjs`, then `--check`. Bump the cache queries that changed
  files need in `math_workspace.html` and `math_workspace_tutorials.html` to `20261229-classes-1`.

## The changes

### P1 A class card must show the object in its title (bug)

Reproduce: blank workspace, S (complete intersection), Y (abstract variety); open Variety Homology Classes for S, then
for Y. The title says Y, the content says "classes on S", and a rule typed there is read on S. The same for two sheaves
in Sheaf Class Relations and for two maps in Map Pullback / Pushforward.
Cause: `state.activeHomologyTarget` keeps the first object, because `normalizeActiveHomologyTarget()` returns it while it
still exists. The asset adapter (`build/build.mjs`, about line 185) must set it together with `activeVarietyId`,
`activeSheafId` and `activeMapId`.

### P2 New property card "Step by Step" for a sheaf

Register `characteristic-steps` in `ASSET_CARD_REGISTRY` (`js/math_workspace.js:41`), label `Step by Step`, native card
`class-step-card`, sheaf only, directly after Characteristic Classes. It appears in Properties and in Add panel like
the others, and it survives a workspace backup and restore (an old backup without this slot must still load).

In the workspace the card shows its own small body. The old controls of the card (saved formulas, formula builder,
rule checkboxes, options, export) stay hidden. Use the existing session engine: `createClassStepSession`,
`collectClassStepRuleCandidates`, `applySelectedClassStepRules`, `undoLastClassStep`, `session.stepHistory`,
`classStepRuleDisplayLatex`, `sourceLabel`. Do not write a second engine.

Layout, top to bottom, for the side panel (about 330 px wide):

    Class  [ ch ▾ ]                      c, ch, td, s, √td, v, κ — the families the card already has; default ch
    ch(I_x)
      = ch₀(I_x) + ch₁(I_x) + ch₂(I_x)
      0 → I_x → 𝒪_S → i_*𝒪_x → 0          ← muted, small: the rules this step used
      = r(𝒪_S) − ch₀(i_*𝒪_x) − …
      ch(i_*𝒪_x) td(S) = i_*(ch(𝒪_x) td(x))   GRR
      = 1 − [p]
    [Next step]  [Back]

- Each step is a block: first the rules it used (muted, small; formula and, if it says more than the formula, the
  source label such as `GRR`, `rank`), then `= value`. A long value scrolls sideways inside its own block. It never
  widens the panel and it is never cut off.
- List only the rules that changed the expression. Leave out `simplify` and rules that were available but unused.
  A rule the user gave is marked `you` instead of `user`.
- `Next step` is the one primary button. `Back` (ghost) undoes one step and is disabled at the start. When no rule changes
  the expression any more, `Next step` is disabled and the last value stays. No other buttons, no message line,
  except for an error.
- A press that changes nothing must not count as a step: the end is known when the last step is shown, so the user never
  presses `Next step` for nothing.
- Cached rules ("computed chart") are off. They jump to the answer. The session stays in the side layout; the card must
  not move itself to the wide host.
- The calculation restarts when another class, another sheaf or changed rules make it stale.
- `simplify` keeps the default number of passes here, so that a rule the user gave shows up as its own line.

Expected chains (S a quartic in ℙ³ as `complete-intersection`, dimension 2):
- ch(I_x), x a point: expand; short exact sequence; GRR and rank; end 1 − [p].
- c(I_C), C a curve of genus 2, with the rule [C]² = 2[p] on S: ends in 1 − [C] and has a line with `[C]² = 2[p]` marked `you`.

### P3 Characteristic Classes always uses all rules

In the Characteristic Classes card use `MAX_HOMOLOGY_RULE_PASSES` passes from the start (the loop already stops when nothing
changes) and hide `Further simplify` and `Reset simplify`. A rule added in another card shows here without a click.
Other cards keep the default.

### P4 New sheaf type "Short exact sequence"

Type id `ses-term`, label `Short exact sequence`, placed after `Pullback / pushforward`. Form:

    Type            Short exact sequence
    This sheaf is   [ the subsheaf A ▾ ]     A | the middle term B | the quotient C
    Middle term B   [ choose ]               the two other terms, in the order of the sequence
    Quotient C      [ choose ]
    Base variety    S (derived, as in the other constructions)

and under the fields one typeset line with the real names, for example `0 → E → 𝒪 → 𝒪(1) → 0`, this sheaf in place.
- Data `{ role: 'sub' | 'middle' | 'quotient', first, second }`, default `middle`. `first` and `second` follow the order of the
  sequence. Changing the role keeps the two choices.
- `js/math_workspace_sheaf_model.js`: base, references, issues, `editedData` fields. Both terms must have the same base.
- The adapter `sheaf_input_panel.mjs` builds it with the native `buildShortExactSequence` / `createMissingSesSheaf` and the right
  `computedIndex`. Do not leave the helper maps or a second copy of the sheaf in Assets.
- The Overview shows the two other terms and the arrows A → B → C. If the arrows need more than about 25 lines, leave them
  out and say so in the report.
- Class check: with A = I_C and C = I_x on S, the middle term has ch = 2 − [C] + (½[C]² − …) as computed by
  ch(I_C) + ch(I_x), and c = c(I_C)·c(I_x). Kernel and quotient: differences and quotients in the same way.
- Step by Step shows the sequence as a rule.

### P5 The Overview opened from a variety shows what lives on it

Opening Variety and Sheaf Overview for a variety also shows the sheaves whose base is that variety and the maps that start or
end there (their other ends follow as now). Opening it for a sheaf or a map stays as it is. Clear, Show and Collect stay.

### P6 Colours of the relation diagrams

Rule 8 of the figure guide (below). In Variety and Sheaf Overview: all lines and all names `#2f7d70`, no red-brown. A map is
the main line with an arrow head (2.8 px). A sheaf and its base are joined by a thin line (1.4 px) without a head. The
selected object is shown by its frame or by a thicker line, not by a colour. In Category and Functor Overview the selected arrow
gets thicker instead of red-brown. Dragging previews and guides follow. Places: `sheaf_complex_calculator.js` about lines
41435, 41461, 41465, 41483, 41820, 43199, `--accent2` on the canvas labels, `category_calculator.js:910`. One constant, no
literal repeated.

Edit `implement_plan/tasks/2026-12-28-picture-style.md`:
- after rule 7 add: `8. **关系图**（Variety and Sheaf Overview、Category and Functor Overview）：所有线和名字用青绿 `#2f7d70`。映射是带箭头的主线；层到底空间是不带箭头的细线。选中只用外框或加粗，不换颜色。`
- in the line that starts with "已经符合、不改" remove "Category / Sheaf overview" and add one line below it:
  "2026-12-29 更正：Category / Sheaf overview 原先算作符合，用户指出红褐色的线不对，按规则 8 改。"

### P7 The image of a point is the point class

For a map from a variety of type `point`, `ensureIdealSheafHomologyRules` makes a custom class such as [x] next to the point
class [p] of the target, so ch(I_x ⊗ 𝒪(1)) = 1 + H − [x] + 2[p]. For such a map use the target's point class directly
and make no custom class. Expected: c(I_x) = 1 + [p] and ch(I_x ⊗ 𝒪(1)) = 1 + H + [p]. Other sources stay as they are.

### P8 Extra information is a number, not a formula

Variety Homology Classes, top to bottom:
1. the list of classes, as now;
2. **products in top degree**: one row for every class and product of classes in H^{2d}, `[C]² = [ ▢ ] [p]`, `H·[C] = [ ▢ ] [p]`,
   `[Z] = [ ▢ ] [p]`. A known value (H² = 4[p]) is shown in the same row form without a field. The user types an integer or a
   fraction. Enter or leaving the field stores it as an ordinary rule, the same as the typed rule `[C]^2=2[p]`; emptying the field
   removes that rule. Reopening shows the stored number. A rule shown here is not listed a second time below;
3. a closed `<details>` `More classes and rules` with everything else the card has now: input mode, available class expressions,
   hyperplane and point names, the other rules, Add class, Add rule.
- Only for a variety that has a point class. If there are more than 8 rows, show the first 8 and leave the rest to Add rule.
- Follow the editable input rules in `implement_plan/input_editing_principles.md` (draft, commit on Enter or blur).
- Adding `c_1(Y)=…` as a rule on an abstract variety is refused as "Unknown class". Add to that message, for c_i of the variety
  only: `Set it in Sheaf Class Relations of the tangent sheaf.` Check that relations set there reach the classes of an ideal
  sheaf on Y; report the result, do not build anything new for it.

### P9 Characteristic Classes: result first

Order: the table of classes, then a closed `<details>` `Display options` with classes, basis, root form, terms and bracket display.
Export stays where it is. Nothing is cut off at the panel edge at 330 px; fix the row with `th term only` and `bracket display`.

### P10 No dead end when nothing can be chosen

In the form of a variety, sheaf or map, the reference picker with no eligible object shows `No compatible map is available.`
at best; in the browser a click on `Choose map…` showed nothing at all. Find out why nothing appeared and fix it. In every such
picker add a last row `+ New map` (variety, sheaf, map as the field expects), which creates the object with the product's defaults,
puts it into the field and opens its Input **without closing the form the user came from**.

## Tests

Extend the Node tests next to the code: `math_workspace_sheaf_model_test.js` (P4), `math_workspace_objects_test.js`,
`math_workspace_assets_test.js` (P2 registry, P1 if it can be tested there), `math_workspace_io_test.js` (backup with the new slot
and an old backup without it). Update the browser tests that name changed controls (`math_workspace_sheaf_options_ui_test.js`,
`math_workspace_homology_panels_ui_test.js`, `math_workspace_sheaf_input_ui_test.js`) but **do not start a browser**: Edge does not
run in your sandbox. Say in the report which browser tests you changed and did not run.

Run at the end:

    node js/math_workspace_sheaf_model_test.js
    node js/math_workspace_objects_test.js
    node js/math_workspace_assets_test.js
    node js/math_workspace_io_test.js
    node js/math_workspace_diagnostics_test.js
    node js/math_workspace_tutorial_input_test.js
    node js/calculator_input_drafts_test.js
    node js/math_workspace/build/build.mjs --check
    git diff --check

## Report

For each of P1–P10: done or not, files, lines added and removed, and what was decided on the way. List what you did not do and
what you could not check.

## 返工 (round 2, after the check in the browser on 2026-12-29)

Good, keep as it is: P1, P3, P4 form and results, P5 contents, P6 colours, P7, P8 fields, P9 order, P10. All class values were checked.
The page was 1024 px wide, so the side column was 360 px.

R1. **Step by Step grows wider than the column.** With `r(𝒪_S) − ch₀(Ri_*𝒪_x) − …` the card is 394 px in a 360 px column; Back and the right
   edge are cut off. The grid item `#class-step-card` has `min-width:auto`. Set `min-width:0` on the card. The long value then scrolls in
   its own block. Check the same for `#class-card` and `#homology-card`.

R2. **The buttons must not move.** Every step pushes `Next step` down, so the user has to chase it. Put the two buttons directly under the
   Class row, above the steps. The steps grow below them.

R3. **The first presses are lost.** For about 1–2 s after the card opens (or shows another sheaf) a delayed recompute restarts the session.
   Reproduce: open the card for a sheaf made from an exact sequence, press `Next step` after 0.3 s and 0.8 s: the steps go 1 → 2 → 1.
   A recompute that gives the same start expression and the same rules must keep the steps. If that is not simple, keep `Next step` disabled
   until the recompute has finished. Changed rules still restart the calculation.

R4. **A rule line must say what was put in.** Now the reader sees `c₁(C) = c₁(T_C)` and then a number, `td(S)  Todd` without a formula, and
   `ch₀(𝒪_x) = 1` for the symbol that is written `r(𝒪_x)` in the value.
   - For the labels `Todd`, `Tangent class` and `rank` show the substitution itself, left side = right side of the rule that was used, for example
     `td₁(S) = ½c₁(S)`, `c₁(C) = −2[p]`, `c₁(S) = 0`, `r(𝒪_x) = 1`. `classStepRuleDisplayLatex` without `classStepDisplayLatex` does this.
     A group (Todd) has one line for each used rule.
   - List the relations that the simplification used as well, for example `H² = 4[p]` in c(T_S) = 1 + 24[p]. `applyOneHomologyRule` can add the
     rule id to `options.usedRules` where it substitutes. No label for these; a rule the user gave keeps `you`.
   - No rule twice in one step, and none that was not used.

R5. **Variety and Sheaf Overview: nothing may lie on top of something else.** Example: S with x → S (i), C → S (j), I_x, I_C, T_S and the
   exact sequence M. Now x and C are in one column, so the arrow C → S runs through the name x.
   - Place objects that the user has never moved like this: a row of sheaves on S at the top, S below it, the varieties with a map to S in a row
     below S, and their own sheaves below them. Longer chains of maps continue downwards. Each row is spread evenly over the width. The three
     terms of an exact sequence stand next to each other in their order.
   - Recompute these places when objects are added, but never move an object that the user has dragged. Positions in saved workspaces stay.
   - The arrows of an exact sequence have no names (now `ι^{(3)}`, `π^{(3)}`).
   - About 35 lines. If it needs many more, stop and say why.

R6. **Only the wrong field is red.** New sheaf, Type Ideal sheaf, no map: Name, Source map and the tick box are all red, and Name stays red after the
   map was chosen. Name errors always carry `field: 'name'`, so an error without a field must not mark Name. A reference field that has a value and a
   ticked box are not marked either. Two or three lines in `renderAssetInputStatus` / `validateAssetInputDraft`.

Bump the cache queries to `20261229-classes-2`. Same rules, tests and report as above; add Node checks for R3, R4 and R5 where possible.
Append the results to the report file under `Round 2`.

## Accepted (2026-12-29)

Rounds 1 and 2 were accepted after a check in the browser. Small changes made during the check: a gap above the step buttons; fixed spacing in the
Overview (90 × 80 px), so that names stay readable; the source sheaf of a map operation lists and creates sheaves only on the correct side;
`f_*` and `f_!` are typeset.

## Step by Step can move to the main area (decided by the user, 2026-12-29)

The side column is at most 360 px wide (327 px for formulas). The derivation of c(I_C) needs 614 px. Step by Step still opens in the side column.
Every property card now has the ↗ button of the other panels. Here ↗ opens a whole tab, not half of a split view, because half is only about 400 px.

- `dock.mjs`: `move-area` button when the host passes `onCardAction`. `math_workspace.js`: `moveSideCardToMain`, `dockedCard`.
- The tab name follows the object that the card shows. Opening the card again after its tab was closed puts it back in the side column (it stayed hidden before).
- Checked in the browser at 1280 px: move, change the object, close the tab, open again, hide, open again; and drag the Overview tab to the side column.
- Two tips in the lessons show this layout (approved by the user; see the lessons spec, T1).

# Tutorial: characteristic classes of a sheaf (example: ideal sheaves on a K3 surface)

Status: approved 2026-12-29 ("按方案全部做"): P1–P10, the figure guide and four lessons, no commit.
D1 four small lessons; D2 teal names; D3 number fields; D4 short exact sequence as a sheaf type.
Product part: `2026-12-29-characteristic-classes-product.md`. Lessons: `2026-12-29-characteristic-classes-lessons.md`.

## What the user asked for (2026-12-29)

Teach how to compute the characteristic classes of a sheaf, for example an ideal sheaf on a K3 surface.

1. Build sheaves on varieties and maps between varieties freely, and see their relations clearly in the open panel.
2. Compute the characteristic classes of simple sheaves.
3. Build new sheaves by pushforward, pullback and short exact sequences.
4. Give extra information about classes on a variety or sheaf to help the computation.
5. Understand how the result is reached through step-by-step formulas.

"不要假设产品做的完善": missing functions may come from `sheaf_complex_calculator.html`; better plans are welcome.
Also: the figure style guide has to change for the Variety and Sheaf Overview (screenshot with red-brown lines).

## What was tried in the browser

All with S = quartic in ℙ³ (`complete-intersection`, dimension 2, degree 4).

| Sheaf | Result | Right? |
|---|---|---|
| T_S | c = 1 + 24[p], td = 1 + 2[p] | yes |
| I_x, x a point | c = 1 + [x], ch = 1 − [x] | yes |
| I_Z, Z abstract of dimension 0, rule [Z] = 3[p] | c = 1 + 3[p] after Further simplify | yes |
| I_C, C a curve of genus 2, no rule | c = 1 − [C] + ½[C]² − [p] | yes, not finished |
| I_C, rule [C]² = 2[p] | c = 1 − [C], ch = 1 − [C] + [p] after Further simplify | yes |
| j_*𝒪_C (derived) | ch = [C] − [p] | yes |

Step-by-Step Formula (hidden in the workspace, shown by script), cached rules off:
- ch(I_x): expand → `0→I_x→𝒪_S→Ri_*𝒪_x→0` SES → GRR and rank → 1 − [x].
- c(I_C): expand → SES → GRR → `[C]²=2[p]` (labelled "user"), Todd, rank → 1 − [C].
With "include cached rules" on (the default) it takes the finished answer ("computed chart") and explains nothing.

## Problems found

| | Problem | Where | Size of the fix |
|---|---|---|---|
| P1 | **Bug.** Variety Homology Classes and Sheaf Class Relations keep showing the first object when opened for another one. The title changes, the content does not. Rules typed for Y are read on S. Reproduced on a blank page. | `state.activeHomologyTarget` is not set by the asset adapter, `build/build.mjs:185` | 1 line + test |
| P2 | Step-by-Step Formula has no entry in the workspace, although its engine is in the bundle. Its own UI has about 25 controls and its two columns collapse in the side panel. | `ASSET_CARD_REGISTRY`, `js/math_workspace.js:41` | about 100 lines |
| P3 | A rule the user adds has no effect until "Further simplify (1/8)" is pressed. The number is an internal pass count. | `homologyRulePasses` | about 5 lines |
| P4 | No way to build a sheaf from a short exact sequence. The old Input panel that could is `legacy` and has no entry. Complex is only a symbolic diagram and does not feed the classes. | sheaf types, adapter | about 70 lines |
| P5 | The Overview opened from S shows only S, not the sheaves on S or the maps into S. | `sheaf-view` | about 15 lines |
| P6 | The Overview draws lines, arrows, sheaf names and map names in red-brown. | `sheaf_complex_calculator.js` 41435, 41461, 41465, 41483, 41820, 43199; `--accent2` on the labels | about 10 lines |
| P7 | [x], the class of a point, and [p], the point class of S, are treated as two unrelated classes: ch(I_x ⊗ 𝒪(1)) = 1 + H − [x] + 2[p]. The list on S can show [p] twice. | `ideal_…_image` custom class | about 10 lines |
| P8 | Extra information has to be typed as a formula such as `[C]^2=2[p]`. `c_1(Y)=0` is refused with "Unknown class"; the place for it is another card (Sheaf Class Relations of T_Y). | Variety Homology Classes | about 40 lines |
| P9 | Characteristic Classes: "bracket display" is cut off at the panel edge; basis, terms and seven checkboxes come before the result. | class card | about 20 lines |
| P10 | Ideal sheaf with no map yet: "Source map · Choose map…" is empty, a dead end. | sheaf input form | about 15 lines, if the existing + is reused |

## Figure style

`2026-12-28-picture-style.md` lists "Category / Sheaf overview" under "已经符合、不改". The user's remark overrules that,
so the guide changes too, not only the picture. Proposed text for the guide:

> 8. **关系图**（Variety and Sheaf Overview、Category Overview）：所有线和名字用青绿 `#2f7d70`。映射是带箭头的主线；层到底空间是不带箭头的细线。选中只用外框或加粗，不换颜色。

and "Category / Sheaf overview" leaves the "不改" list. In Category Overview only the selected arrow is red-brown now
(`category_calculator.js:910`).

## Plan: one lesson and three postscripts

The user's five points in one lesson would be more than ten steps. Each postscript continues in the same workspace.

1. **Chern classes of a tangent sheaf** (point 2, about 4 steps). New Variety → Complete intersection, one equation of
   degree 4, dimension 2 → New Sheaf, type Tangent → Characteristic Classes: c = 1 + 24[p]. The quartic is one example of a
   K3 surface. The lesson does not explain or characterise K3 surfaces.
2. **The ideal sheaf of a point** (points 1 and 5, about 6 steps). Point x → map i : x → S → Ideal sheaf from i →
   Overview shows x, i, S, I_x → classes → Step by Step: Next, Next, Next through SES and GRR.
3. **Tell it what you know** (point 4, about 4 steps). Curve C of genus 2 and I_C: the answer still contains [C]². The user
   gives [C]² = 2[p] and it becomes 1 − [C], the class of 𝒪(−C). Step by Step shows the user's line.
4. **New sheaves from old ones** (point 3, branches). The user picks in the product's own Type box: pushforward, pullback or
   short exact sequence. Each branch ends with the same two panels, Overview and Step by Step.

## Better than the original list

- Order: step-by-step comes right after the first result (lesson 2), not last. The question "why 1 − [x]?" arises there.
- Point 4 without typing: the variety card lists the products that are still unknown, `[C]² = ▢ [p]`, and the user fills in a number.
- No K3 type is needed: c(T_S) = 1 + 24[p] and ch(I_x) = 1 − [p] are the same for every K3 surface. Only H² = 4[p] belongs to the quartic.

## Decisions (settled 2026-12-29: the proposed option each time)

- D1 Four small lessons as above, or one long lesson?
- D2 Sheaf names in the Overview: teal like everything else (proposed), or blue `#4f73c6` to tell them from varieties?
- D3 Extra information as number fields (proposed), or keep typed formulas?
- D4 Short exact sequence as a sheaf type (proposed), or make the Complex object feed the classes (much larger)?

## Not checked

- Everything was created by script or by a few real clicks; the full walk with a mouse or by touch has not been done.
- The line counts are estimates.
- The pullback branch was not computed by hand against a known value.

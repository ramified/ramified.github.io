# Step by Step as a chain of equalities; default names of sheaves and maps

Approved by the user on 2026-12-30. Work in `web/database`. **One run does both parts, in this order: finish Part A (with its build) completely, then Part B points 1-3 with
their tests, then point 4 (lessons).** Work directly and without long exploration: the run may be stopped after about 10 minutes, and every finished step must leave a working state.
Touch only the files named in the two parts. The working tree has many uncommitted changes of earlier work: keep them all. Do not commit, do not reset or check out files.
Do not start a browser. Do not run any `*_ui_test.js` or `math_workspace_drag_regression_test.js`: they start Edge.
Keep the code small (budgets below), no code for rare details, no new visual styles. Do not edit `math_workspace.html` or `math_workspace_tutorials.html`.

## Part A. Step by Step (F1)

Files: `js/math_workspace/build/editors/class_panels.mjs`, the generated bundle (`js/math_workspace_native_editors_v8.js`, manifest),
`js/math_workspace_homology_panels_ui_test.js` (selectors only, do not run). Budget: about 40 added lines.

1. **Substitute first, simplify later.** In `workspaceNextStep`, after `if(history.length===1 && expand.length)candidates=expand;`: if a candidate is not a
   simplification (`classStepCandidateIsSimplify`), drop the simplifications from `candidates`. Result for the tangent sheaf of a quartic:
   `c(T) → 1+c₁+c₂ → 1+6H² → 1+24[p]`.
2. **Layout.** `#workspace-steps` is a grid with two columns, `auto minmax(0,max-content)` or similar: the sign `=` and the formula, aligned at `=`. Keep one `section` per
   history item (`display:contents`), because tests and lessons count them. The first section is the left side alone, over both columns. The whole
   chain has ONE horizontal scroll bar (`#workspace-steps{overflow-x:auto;overflow-y:hidden}`), never one per line. `=` and the formula are separate MathJax
   nodes on a common baseline. No text between the lines.
3. **Reasons on click.** The `=` of a step with reasons is a `<button type="button" data-step="<index>" aria-pressed>`; without reasons it is plain text. Style: teal
   (`var(--accent)` or the variable the card already uses), no border or background, large touch area (at least 32 px high and wide by padding, without making the lines
   far apart). The pressed one gets the existing tint. `title` and `aria-label`: "What this step used".
   Below the chain, `<div id="workspace-step-reason" aria-live="polite">` shows the reasons of the chosen step, one `div.hint` per rule: `\(formula\) label`, as today. It is a sibling
   of `#workspace-steps`, not inside it, and has its own horizontal scroll. After Next step, Back, or a change of class the newest step that has reasons is
   chosen, if it is the last one; otherwise nothing is chosen and the area is empty.
   A step that used a rule of the user (label `you`) has the attribute `data-user-rule` on its button. A lesson uses it.
   Typeset the reasons again when the choice changes. Do not rebuild the chain on a click.
4. **A better reason for the classes of a tangent sheaf.** Today the step `c₂(T)=6H²` shows `c₂(T)=6H²  Chern class` (rules from `stepSourceLabel: 'Tangent class'` or `'Chern class'`). For the
   tangent sheaf of a projective space or a complete intersection with known degrees show one line instead, for all these rules together:
   `c(T)=\frac{(1+H)^{n+1}}{(1+d_1H)\cdots(1+d_kH)}` with the real name of the sheaf, n, dᵢ and hyperplane class, equal degrees as a power, `(1+H)^{n+1}` without degrees, no label.
   All other rules stay as they are.
5. Escape every name that goes into HTML; use `textContent` as today.
6. `math_workspace_homology_panels_ui_test.js`: "you" is now looked for in `[data-user-rule]`; the check of local scrolling uses `#workspace-steps` and `#workspace-step-reason`. Step counts: read the
   code and adapt the number of clicks only where the new order (point 1) changes it.
7. Build: `node js/math_workspace/build/build.mjs`, then `--check`. Report the new build id, the coordinator updates the cache queries.

## Part B. Default names (F2)

Files: `js/math_workspace.js`, `js/math_workspace_tutorial_catalog.js`, `js/math_workspace_tutorial_input_test.js`, `js/math_workspace_tutorial_classes_ui_test.js` (do not run), other Node tests with
expected names, and one new small Node test if no existing test can hold the name table. Budget: about 70 added lines in `math_workspace.js`, 40 in the catalog.

1. **Table `defaultSheafName(type, data)`** next to `defaultVarietyName`, with the rules of the calculator
   (`js/math_workspace/sources/js/sheaf_complex_calculator.js`, `defaultSheafNameFor` line 17359, `default…NameFromObjects` lines 11831-12034, `defaultDifferentialWedgeName` 15669). X = name of the base, C → X the map:

   | type | name |
   |---|---|
   | structure, tangent, cotangent, canonical | `\mathcal{O}_{X}`, `\mathcal{T}_{X}`, `\Omega^{1}_{X}`, `K_{X}` |
   | tangent / cotangent with `differentialWedge`, degree k | `\bigwedge^{k}\mathcal{T}_{X}`, `\Omega^{k}_{X}` |
   | twist, divisor-line | `\mathcal{O}_{X}(r)`, `\mathcal{O}_{X}(D)` |
   | universal-bundle | `S` on a Grassmannian, else `\mathcal{O}_{X}(-1)` |
   | locally-free | `\mathcal{L}` for rank 1, else `\mathcal{E}` |
   | ideal-sheaf, normal-bundle, conormal-bundle | `I_{C}`, `\mathcal{N}_{C/X}`, `I_{C}/I_{C}^{2}` |
   | relative-tangent, relative-cotangent | `\mathcal{T}_{C/X}`, `\Omega^{1}_{C/X}` |
   | dual | `A^\vee` |
   | direct-sum, tensor (all factors, exponents) | `A\oplus B`, `A\otimes B` |
   | self-direct-sum, self-tensor-product | `A^{\oplus n}`, `A^{\otimes n}` |
   | internal-hom | `\mathcal{H}om(A,B)`; derived mode `\mathbf{R}\mathcal{H}om(A,B)` |
   | schur | `\mathbb{S}_{(2,1)}A` |
   | map-operation | `f^{*}A`, `f_{*}A` (`f_{!}A` when not proper); derived mode with `\mathbf{L}` / `\mathbf{R}` in front |
   | abstract, **ses-term** | `\mathcal{E}` (never `A\oplus C` for an exact sequence: it need not split) |

   Put a compound operand (it contains `\oplus`, `\otimes`, `/` or a script at the end where another script follows) in parentheses. A missing or broken reference gives
   `\mathcal{E}`. `data.rank` and `data.twist` can be scalars like `{kind:'literal',value:'1'}`. Maps: composition `g\circ f` (second map first), else `f`.
2. **`autoName` for sheaves and maps**, the existing mechanism of varieties, not a second one:
   - `createDefaultAsset` sets it unless a name was given. `uniqueDefaultAssetName` uses the table. Copies: `\mathcal{E}_{2}`, `\mathcal{L}_{2}`, `f_{2}`; every other base in parentheses, as varieties do: `(\mathcal{T}_{X_{4}})_{2}`.
   - The Input draft renames when type or data change (the branch around line 1994 for varieties) and the name field shows it (`syncAssetInputDerivedFields`).
   - `synchronizeVarietyAssets` follows renamed references: visit the dependencies first, then the record, for varieties, sheaves and maps. I_C becomes I_D when C is renamed D; `f^{*}I_C` follows too.
   - A name typed by the user is never changed. A record without `autoName` (saved workspaces, imports) is never renamed. No migration.
   - A draft that is not valid yet keeps its last name.
3. **Plain names** for menus, titles and select boxes (`plainAssetName` only; `texPlainName`/`canonicalAssetName` decide uniqueness and must not change).
   Today `\mathcal{T}_{X_{4}}` gives "T X 4", `\mathcal{E}\otimes\mathcal{T}_{X_{4}}` gives "Eotimes T X 4". Wanted: `T_X₄`, `Ω¹_X₄`, `K_X₄`, `O_ℙ³(1)`, `I_C`, `N_C/X₄`, `T_X₄∨`, `E⊗T_X₄`, `E⊕F`, `E^⊕2`, `⋀²T_X₄`,
   `f^*O_ℙ³(1)`, `Rf_*T_C`, `f₂∘f`, `(T_X₄)₂`. Rule: a script that has no Unicode form keeps its `_` or `^`, without spaces; inner scripts are converted first; `\otimes \oplus \circ \bigwedge` become signs.
   Names that already look right today must not change (`I_{p}` = "Iₚ", `E₂`, `X₂,₃`…): the existing tests decide; if one expects the old form with a space, report it, do not change the test silently.
4. **Lessons** (`classLessons()` in the catalog). The bar must show the real TeX name of the asset. Today it shows `plainName` and guesses the TeX from the letter ℰ.
   - `name(s, role)` returns a marked formula that `splitTutorialMath` turns into `{text: plainName, tex: name}`, e.g. `\(tex\|plain\)`; a helper gives `c(…)` and `ch(…)` around it as ONE formula. Remove the special case for `\mathcal{E}`
     (`plain`) and the ℰ alternatives in the regular expression if nothing else uses them. Check all uses of `name(…)`: text that goes to `title`, `aria-label` or a select box must be plain.
   - The type step of lesson 1 may keep its text: the user sees ℰ turn into 𝒯_{X₄}.
   - Lesson 3 (`class-extra-information`): the reason of the user's number is no longer the visible one at the end. Contract of part A: the chain `#workspace-steps`; a step whose reason is the user's rule has
     `button[data-user-rule]` with `aria-pressed`; the reasons are `#workspace-step-reason .hint`. New end of that step: Press Next step until it stops; then, if the button is not pressed, cue it with
     "Click this = to see where your number was used."; done when it is pressed (it may already be). `doneSpotlight` is the `.hint` with "you" in `#workspace-step-reason`. Done text as today. Back and "Show me the result" work as before.
   - `math_workspace_tutorial_input_test.js`: adapt expected names and add this path. `math_workspace_tutorial_classes_ui_test.js`: adapt the text only, do not run.
5. Tests to run (Node, in parallel): `math_workspace_{assets,objects,io,creation,asset_icons,autosave_regression,card_identity,defaults,meromorphic,tutorial_input,diagnostics,sheaf_model,structures,panel_catalog,panel_registry,presentation,character}_test.js`.
   All pass before the change. Cover in a test: every row of the table; rename on type change; I_C follows C; a typed name stays; a record without `autoName` stays; the copy suffix.

## Report

Files changed with line counts, tests run with results, anything not done or not verified, doubts.

## Status (2026-12-30): done, not committed

Fixed by the main session after the run:
- `js/math_workspace_editors/*.js` belong to the build. The live page loads them, so always run `build.mjs` and `--check` in the real tree.
- `inputDraftFromRecord` keeps the old fallback for saved varieties named X, X_{2}, ….
- `workspaceTangentReason` also works for ℙⁿ entered as a complete intersection without degrees, and for a pullback (`sourceId` leads to the sheaf; the base comes from the sheaf, not from the step).
- The `=` column has a fixed width; a long left side no longer widens it.
- Bar title: typeset again when MathJax becomes ready.
- `math_workspace_tutorial_classes_ui_test.js`: lesson 3 clicks the `=` of the user's rule.

Checked in the browser at 1280×860: all four lessons (lesson 4: pullback and exact sequence), renaming C to D, a typed name, Back; at 390 wide only the panel. Before/after: `ui_review_screens/2026-12-29-characteristic-classes/steps-and-names/`.
Decided later (user): the `=` signs keep their own column on the outside; the left side of the chain starts in the formula column, aligned with the right sides.

UI tests in Edge (2026-12-30). Four lessons at 1400x900, 1140x480 and 390x740: pass. Fixed because of them:
- `commitSheafGraph`: the hidden dual that internal Hom adds gets a number when the user already has a dual with the same default name.
- `object_panels.mjs`, action `layout`: a restored overview keeps `auto`, so new objects are still arranged automatically.
- Tests only: the shared mouse drag makes short last moves over the target; sliders are dragged instead of using keys; the title of `X_{renamed}` is now `X_renamed`.

## Old failing UI tests (2026-12-30)

The 18 tests that already failed before F1/F2 now pass: homology_panels, input_panels, open_display, repair_inputs, computations_creation, asset_views, defaults, diagnostics, diagram_display, filtration_fields, creation_grid, icon_visibility, self_loop, presentation, tensor_geometry, viewport, tutorial_matrix, tutorial_verma. The same cause was fixed in rings, geometry_collection, panel_reuse, strands_sidebar, tooltips, degenerate_lie, lie_display, root_system and knot_editing.

Product faults found and fixed:

- Import of an exported matrix JSON with a linked ring always threw (`js/math_workspace_slicing.js`, `tropical.kinds` does not exist; since 69c416d).
- χ · Modify: "Save as new" disappeared when the last term was ticked, and the list jumped. The button now keeps its place once it was shown (`js/math_workspace_objects.js`).
- Result page on a phone: the note measured the picture before the picture had its final height, and then covered its lower edge. The page now waits for the layout (`js/math_workspace_tutorials.js`).

Test faults: editors are loaded on demand, so a test must first call `MathWorkspaceLoader.ensure([...])`; creating an object or Edit no longer closes the Modify in use; the scroll bar gutter counts when centring is measured; a target under the result note must be scrolled free; Reset view stops its own click; the stored ring of A is only a copy of R.

Tests of removed Design Lab experiments (2026-12-30): `subject_assignments` is deleted. It tested nothing else. The other six also test features that are still in use, so only their experiment parts are cut: cartan, creation_defaults, icon_geometry_lab, knot_smoothing, polish, topology_presets_icons. All six pass. The seven experiment scripts that no page loads are deleted too (design_lab_theme, favorite_stars_lab, knot_hover_lab, knot_smoothing_lab, topology_icons_lab, principal_assets, subject_assignments); their CSS rules in `css/math_workspace.css` are still there. In polish, the expected results of the search for "braid" (now also Knot) and of the LR panel (rank is no longer fixed by default) are updated.

Causes of the last six failures. All are outdated tests, there is no product fault. The tests are corrected and pass.

- reference_layout, slicing, linear_category: they expect several Modify panels side by side, but only one unpinned Modify stays open. The condition field of a category object is not lost; its Modify was put away.
- slicing also: "exact checks" was removed from the cone results (b9c562c); plain names now show `E_2b` (F2); the lattice type "Dynkin" is now Root lattice or Weight lattice (69c416d).
- linear_category also: a deleted category now makes the diagram "invalid" (Needs repair), not "missing".
- layout, default_cleanup: opening a panel with the same inputs returns the existing panel. layout then gets the height dragged before; default_cleanup needs `newInstance`.
- principal_assets: the homology panels are now in the group Individual properties of the panel list.

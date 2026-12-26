# Stage 1

Implemented Stage 1 only. No Stage 2 code or hooks were added.

**Files changed:** Character data, parser, mathematics, formula controls, Terms, weight picking, existing lesson integration, tests, cache versions, and generated workspace bundles.

**Tests:** Six Node suites passed, along with the native build, `--check`, syntax checks, and whitespace checks.

**Open issues:**
- Browser tests timed out connecting to Edge, so visual and interaction verification remains pending.
- An additional creation-catalogue test failed on the unrelated `place-view` mapping.
- Product code totals +236 lines, exceeding the specified limit by 36.

No files were deleted, reverted, or committed. The branch is unchanged.

[Full implementation report](implement_plan/tasks/2026-12-26-tensor-products.md.report.md)
## Stage 2

Implemented sections 5 and 6. The Node tests pass. **The product code exceeds the requested limit by 56 lines, and Edge verification remains pending.**

### Changes and line count

| Part | Net product lines | Budget |
|---|---:|---:|
| §5 Weight paths, fillings and gestures | +101 | 60 |
| §6 Tensor products and Plethysm lessons | +95 | 80 |
| **Total** | **+196** | **140** |

Measured against the initial working tree, excluding tests and generated files. The extra lines cover bounded enumeration, repeated weights, canvas rendering, gesture cancellation, and tutorial recovery. I retained these checks instead of compressing the implementation to meet the limit.

### Files changed

- `js/math_workspace/sources/js/higher_dimensional_slice_explorer.js`
- `js/math_workspace/build/editors/slicing_panels.mjs`
- `js/math_workspace_slicing.js`
- `js/math_workspace_tutorial_catalog.js`
- `js/math_workspace_tutorials.js`
- `math_workspace.html` and `math_workspace_tutorials.html`
- Character Node and UI tests, tutorial input, Verma UI and monkey tests.
- Generated `slice.js`, native editor bundle and manifest, exclusively through the prescribed builder.

All affected script cache queries use `20261226-tensor-2`.

### Decisions

- Store the requested weight in the character’s view-layer style. Preserve it across operation changes and hide its explanation while Terms displays a modified decomposition.
- Use the existing teal and purple palette. Assign distinct letters to repeated weight vectors, ordered by root height.
- Bound enumeration at 50,000 search iterations, 64 factors and 12 displayed paths. Obtain the full dimension independently. For a Verma factor, compute the multiplicity at the complementary weight.
- Show the full alphabet for small representations. For larger ones, use participating vectors and abbreviate the ordering after six letters.
- Accept explicit repeated tensor factors and equivalent diagram shapes. Require the symmetric cube to be observed before completing the exterior-cube comparison.
- Restore completed exponent and checkbox edits on Back. Restore action steps to their entry state.
- Keep the existing tutorial controls. The removal pass eliminated duplicate completion instructions and added no permanent toolbar buttons or explanatory panels.

### Tests

**Passed**

- `node js/math_workspace_character_test.js`
- `node js/math_workspace_slicing_test.js`
- `node js/math_workspace_tutorial_input_test.js`
- Native editor build and `--check`
- JavaScript syntax checks and `git diff --check`

The additional Node coverage includes path counts, repeated weights, filled diagrams, arrow endpoints, overflow, mouse and touch timing, lesson recovery, Skip, and result cards.

**Attempted but blocked by Edge startup**

- `node js/math_workspace_character_ui_test.js`
- `node js/math_workspace_tutorial_verma_ui_test.js`
- The same tutorial test with `--lesson=tensor-products` and `--lesson=plethysm`.
- Monkey tests for both new IDs, with default seeds and additional seeds `23` and `97`.

Edge timed out inside `launchBrowser` before opening the workspace. Browser assertions, repeated runs, first-time-user playtesting, viewport sweeps, touch verification, and before/after screenshots could not be completed. Unrelated calculator and Young LR browser suites were excluded under the requested scope.

### Open issues

- Product code is 56 lines over budget.
- Visual placement, real browser interaction and Back restoration still need Edge verification.

Stage 1 behavior was preserved. No files were reverted, deleted or committed. The branch is unchanged. Archive, assets and standalone calculators were untouched.
# Corrections during acceptance

- Letters of a path stand on its outer side, so the letters of two paths to one weight no longer overlap.
- "…" also stands before the dimension when more than 12 ways exist.
- The lesson's diagram gets the product's own next name (λ), instead of always the tutorial name λ₂.
- Tensor products, step 1: "Three weights: call them a, b, c, in any order." Step 3 only asks to rest on (-1, 0).
- Plethysm, steps 1–3: the conclusion is about the dimensions in Terms, so a phone no longer asks to swipe to the picture.
- Display options is no longer highlighted in the two lessons; on a phone the bar covered it.
- The result card writes "Postscripts:" once, and the buttons only the names; with four postscripts it covered the picture.
- The catalogue gives no description under postscripts, as for the first two.

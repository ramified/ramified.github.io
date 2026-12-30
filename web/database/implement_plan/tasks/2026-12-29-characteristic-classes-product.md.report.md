## Round 1

Implemented **P1–P10**. All requested checks passed. No commit was made, and pre-existing changes were preserved.

### Changes

Line counts are relative to the starting workspace, with shared changes counted once.

| Item | Status | Files and decisions | + / − |
|---|---|---|---:|
| P1 | Done | `build.mjs`, `class_panels.mjs` — synchronize card targets, including restored sessions | 18 / 1 |
| P2 | Done | Workspace registry, class panels, sheaf engine and model — reuse the native step engine with previews and undo | 130 / 6 |
| P3 | Done | Builder and class panels — maximum simplification passes for Characteristic Classes | 6 / 1 |
| P4 | Done | Workspace, defaults, sheaf model, input adapter and CSS — all three sequence roles, including arrows | 67 / 9 |
| P5 | Done | `math_workspace_objects.js` — include resident sheaves and incident maps | 22 / 4 |
| P6 | Done | Builder, both calculator sources, figure guide and `DIVERGENCE.md` — shared teal styling | 19 / 13 |
| P7 | Done | Sheaf engine — point images use `[p]` directly | 3 / 2 |
| P8 | Done | Class panels and sheaf engine — editable top-degree coefficients, ordinary rules and tangent hint | 104 / 1 |
| P9 | Done | Class panels — results first, collapsible display options | 9 / 0 |
| P10 | Done | `math_workspace.js` — enable empty pickers and create references without closing the originating form | 17 / 4 |

Also updated eight test files, rebuilt the native editor bundles and manifest, and bumped both HTML cache queries.

**Total — 26 files, +1,319 / −691 lines**, including generated files.

The UI removal pass eliminated legacy step controls, manual simplification buttons, duplicate rule listings and redundant empty-picker messages.

### Tests

**Passed all seven required Node suites**

- `math_workspace_sheaf_model_test.js`
- `math_workspace_objects_test.js`
- `math_workspace_assets_test.js`
- `math_workspace_io_test.js`
- `math_workspace_diagnostics_test.js`
- `math_workspace_tutorial_input_test.js`
- `calculator_input_drafts_test.js`

Also passed the defaults and panel catalog tests, workspace build, `build.mjs --check`, and `git diff --check`.

Verified the expected point, curve, tensor and exact-sequence calculations in Node, including serialized step-history restoration.

### Open issues (round 1)

- **Tangent relations do not propagate.** Setting c₁(T_Y)=0 still leaves c₁(Y) in ideal-sheaf calculations. Left unchanged as requested.
- **Browser verification remains outstanding.** Updated and syntax-checked the sheaf options, homology panels, sheaf input and open display UI tests. No browser was started, per the spec. The 330 px layout and interactive editing remain visually unverified.
- Tutorial lessons remain outside this batch.

## Round 2

Codex reports: implemented **R1–R6** and kept the P1–P10 changes. No commit was made.

Summary as reported by Codex:

- **Files changed:** 15 files, +543 / −395 lines in total (workspace adapters, sheaf engine, validation, tests, generated bundles and HTML cache versions).
- **Tests:** all seven required Node suites passed. Workspace build, `build.mjs --check` and `git diff --check` passed.
- **Browser tests:** the homology panels, sheaf input and sheaf options UI tests were updated and syntax-checked. No browser was started. Not run.
- **Open issues:**
  - Visual verification remains outstanding.
  - Tangent relations still do not propagate to ideal-sheaf calculations.
  - The κ calculation can retain a symbolic inverse rank.

Per-requirement status, as far as the Codex run reported it. Codex gave no per-item line counts or detail, and the cross-reference it wrote to a "Round 2" section in this file did not exist, so these entries are not yet verified against the diff:

- **R1** (Step by Step width, `min-width:0` on `#class-step-card`; check `#class-card` and `#homology-card`): reported done as part of the round. Not checked in a browser.
- **R2** (buttons above the steps): reported done. Not checked in a browser.
- **R3** (lost first presses; recompute keeps steps or keeps Next disabled until settled): reported done. Node check status not separately listed. Not checked in a browser.
- **R4** (rule lines show the substitution; `usedRules` from `applyOneHomologyRule`; no duplicate or unused rules): reported done. Node check status not separately listed.
- **R5** (Overview placement by rows, arrows of exact sequences unnamed; about 35 lines): reported done. Node check status not separately listed. Not checked in a browser.
- **R6** (only the wrong field marked red; name errors carry `field: 'name'`): reported done. Not checked in a browser.
- Cache queries bumped to `20261229-classes-2`: not explicitly confirmed in the Codex output.

Not done or not verified by me in this round:
- Per-R line counts and the exact Node checks added for R3, R4 and R5 were not listed by Codex.
- The browser checks for R1, R2, R5 and R6 were not run.
- The round 1 report was overwritten by the round 2 run; the round 1 text above was restored from the earlier report.

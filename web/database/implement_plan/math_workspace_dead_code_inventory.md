# Math Workspace dead-code inventory (2026-12-16)

## Method
- All 85 `js/*_ui_test.js` were run with a Node preload hook (scratchpad only, no test edits). Every second, and
  before each browser closes, the hook samples:
  - V8 best-effort function coverage;
  - which CSS selectors match any element on the page.

  The samples from all tests were merged.
- Each function in the page's own scripts (from `math_workspace.html`, excluding the native bundle) was listed with
  acorn and matched against the coverage.
- **Strong candidate**: the code never ran in any test **and** its name or class appears nowhere else in any
  JS/HTML file under `web/database` (`archive/` excluded).
- Test status: 43 of 85 failed in the parallel run. Run serially, 41 also fail on `20bb6cc`, the commit before
  this week's tutorial work, and 2 pass (they failed only under parallel load). So no failure is new. Their
  coverage still counts up to the point of failure.

## Strong candidates (safe to delete: no reference anywhere)

> Correction (2026-12-16, after deletion): 30 of the 34 listed math_workspace.css selectors (.asset-group, .canvas-pane, .partition-cell, ...) do not exist in the live file or anywhere in HEAD. The coverage hook also saw a stale stylesheet copy with the same name. Only 4 rules (.workspace-card-options-legacy, .workspace-form-grid in 2 places, .workspace-card-dragging) and the 7 ramified_ui_refine.css empty-create rules were real. All were deleted, 12 lines in total, and 4 pages stayed pixel-identical. positiveInt was deleted too.
- JS: `positiveInt` in `js/math_workspace.js` (an 83-char helper). The page's own scripts are otherwise clean
  by this criterion.
- CSS, `css/math_workspace.css`: 34 selectors from an older layout. Examples: `.asset-group`, `.asset-item`,
  `.canvas-pane`, `.canvas-controls`, `.empty-state`, `.partition-grid/cell`, `.term-row`, `.inspector .asset-name`,
  `.native-calculator`, `.calculator-active .workspace-shell`, `.workspace-form-grid`,
  `.workspace-card-options-legacy`, `.workspace-card-dragging`.
- CSS, `css/ramified_ui_refine.css`: 7 selectors from an old empty-workspace lab variant
  (`.workspace-empty-create-options/option/label/preview/sentence`).

## Weaker candidates (never run in tests, but still referenced: needs review, not automatic deletion)
Many are real features that the tests just don't reach: delete/rename assets, marquee selection, category-graph
import, tensor factor changes, and large parts of the place-ramification and mosaic-knot engines. Coverage
alone cannot remove these. Full lists:
- `cov_report.md`: functions never run, per file.
- `cov_strong.md`: the strong list.

## Where the real redundancy is
1. The workspace embeds whole standalone calculator pages, in the native bundle `js/math_workspace_native_editors_v8.js`
   (7 MB), and hides their unused chrome with CSS (`display:none!important`). That bundle is the bulk of the page
   weight, and most of the hidden markup and code it carries is dead in the workspace. Trimming it means changing the
   per-editor adapters in `js/math_workspace/build/editors/*.mjs`. This is the biggest win, and it needs one editor
   at a time, each with screenshots.
2. Override patches appended at the end of `css/math_workspace.css` in recent rounds: header, buttons,
   reference rows. Fold them into the original rules.
3. Legacy paths that are still referenced: panels marked `legacy:true`, and the `tr()` / `__patterns` i18n.

## Full strong list
# CSS rules whose class names appear in no JS/HTML file (and never matched in tests)

## css/math_workspace.css: 34 selectors
- `.workspace-card-options-legacy`
- `.workspace-form-grid`
- `.workspace-assets-inspector-card.workspace-card-dragging`
- `.workspace-native-inspector.workspace-card-dragging`
- `.asset-group`
- `.asset-group h3`
- `.math-workspace .asset-item`
- `.math-workspace .asset-item.selected`
- `.asset-icon`
- `.asset-type`
- `.stale-dot`
- `.canvas-pane`
- `.canvas-pane.drag-over`
- `.canvas-controls`
- `.canvas-controls input`
- `.empty-state`
- `.empty-state h2`
- `.example-grid`
- `.asset-view-heading`
- `.asset-view-heading h3`
- `.asset-view-heading button`
- `.partition-grid`
- `.math-workspace .partition-cell`
- `.math-workspace .partition-cell.boundary`
- `.partition-cell.blank`
- `.term-row`
- `.term-row .partition-grid`
- `.term-row .partition-cell`
- `.inspector .asset-name`
- `.coverage-ops`
- `.math-workspace dialog.dialog-fallback`
- `.calculator-active .workspace-shell`
- `.native-calculator`
- `.native-calculator[hidden]`

## css/ramified_ui_refine.css: 7 selectors
- `.workspace-empty-create-options`
- `.workspace-empty-create-option`
- `.workspace-empty-create-option[data-selected="true"]`
- `.workspace-empty-create-option > button`
- `.workspace-empty-create-label`
- `.workspace-empty-create-preview`
- `.workspace-empty-create-sentence`

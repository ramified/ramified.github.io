# Report

GPT (Codex) hit its usage limit partway through; its partial edits were reviewed and finished in the main session.

Shipped beyond the spec, at the user's request (matching their mockup):
- LR operands without labels; options read `name (rows)`; `+ ν` on the λ ⊗ μ line.
- "Lie algebra rank fixed" checkbox and its hint replaced by a `Stable (GL) | Fixed rank` switch (existing import-export-tabs look); the native checkbox stays as hidden state.
- Method note only in fixed rank, one line, full text on hover; LR output has no reserved min-height.
- "Inputs changed" said once (stale badge + output line).
- Panel title `LR decomposition` (full name on hover); titles stay on one line.
- Header buttons: spacer for cards without "move to main" so buttons align on all panels; compact 24px buttons.

Tests passing: reference_rows_ui (new), tutorial_young_lr_ui (one timeout at "Choose Young", then 2 passes), objects_ui, panel_picker_ui, input_panels_ui, lazy_loading_ui, objects_test, panel_catalog_test.
Already failing before this work: lie_display_ui, degenerate_lie_ui, reference_layout_ui, polish_ui.

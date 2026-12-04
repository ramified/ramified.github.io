Implemented Ring-backed Number field lattices. The Modify panel now derives Dimension from the Ring’s polynomial and shows the embedding choice and lookup status. It caches the LMFDB integral basis by polynomial, reports when it uses the ℤ[a] fallback, and preserves legacy cached lattices.

**Files changed**

- Workspace and UI: `math_workspace.html`, `js/math_workspace.js`, `js/math_workspace_objects.js`, `js/math_workspace_slicing.js`
- Editor sources and notes: `slicing_panels.mjs`, `higher_dimensional_slice_explorer.js`, `DIVERGENCE.md`
- Generated assets: `slice.js`, `math_workspace_native_editors_v8.js`, `math_workspace_native_manifest.js`
- Tests: `math_workspace_slicing_test.js`, `math_workspace_slicing_ui_test.js`

**Tests passed** — slicing unit and UI, input panels UI, Modify split UI, input drafts unit and UI, assets unit, principal assets UI, and the native editor build check. Browser tests ran in isolated Edge with external network blocked and a stubbed LMFDB proxy. Archive status was clean.

**Open issues** — None for the feature. The optional `math_workspace_assets_ui_test.js` was absent. The principal assets suite skipped its rendered MathJax right-click check in the offline run.
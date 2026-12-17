Implemented R7 only. The Young toolbar uses the same typography as `rows` and `cols` for labels such as `μ = (2)`, with equal spacing around `=`. Double Young uses a separate toolbar.

Updated the editor source and UI regression test, regenerated the Young chunk, native bundle, and manifest, and bumped the cache versions in `math_workspace.html`. No commit was made.

The native build and its `--check`, both requested Node tests, and all syntax checks passed. Browser verification and screenshots remain pending outside the sandbox.

[Round 3 report](implement_plan/tasks/2026-12-17-playtest-feedback.round3.codex.report.md)
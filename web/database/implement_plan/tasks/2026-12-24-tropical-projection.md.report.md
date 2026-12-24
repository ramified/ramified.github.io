Implemented the tropical projection spec, including edges and vertices in dimensions 2–8, Surface outline, dimension-aware defaults, affine labels, projection hints, and negative exponents.

**Files changed** — 11 files covering the workspace explorer, slicing adapter and model, three test files, `DIVERGENCE.md`, `math_workspace.html`, and three generated editor assets. No standalone calculator or tutorial files changed.

**Tests**

- Passed — native editor build and `--check`, tropical geometry, slicing, tutorial input, calculator input drafts, and `git diff --check`.
- Failed — `math_workspace_creation_test.js` on the existing `place-view` classification mismatch. Confirmed against the original slicing model.
- Blocked — the Edge tropical UI test stalled in the sandbox. Per the spec, the remaining browser suites were left for the main session.

**UI review** — retained one new checkbox and two mutually exclusive status messages. No unnecessary controls needed removal.

**Open issues** — browser verification remains pending, alongside the unrelated creation-test failure. No commits made.
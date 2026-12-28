Implemented the fan polytope and replaced the toric lesson with the seven-step guide.

**Files changed** — 16 files covering workspace objects, slicing, toric mathematics, rendering, tutorial catalog, four test files, generated bundles and both HTML cache queries.

| Hand-written changes | Net lines |
|---|---:|
| Product | +177 |
| Lesson | +50 |
| Tests | +313 |

Removed the old coordinate and determinant explanations and redundant picture labels. The product exceeded the approximate 120-line target.

**Tests** — All eight Node test suites passed, including slicing, input drafts and all 29 tutorial checks. The native bundle build, `--check`, syntax checks and `git diff --check` passed.

**Open issues**
- Browser tests were written but remain unexecuted under the sandbox restriction. Visual verification, screenshots and timing remain pending.
- F₃’s working coefficients are `2, 1, 1, 2` in the editor’s existing ray order, equivalent to `2, 1, 2, 1` in the specification’s cyclic order.

Existing uncommitted work was preserved. No commits made.
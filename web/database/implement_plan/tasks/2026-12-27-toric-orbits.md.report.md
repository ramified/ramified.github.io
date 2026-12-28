Implemented shared Orbit, Closure and Chart views, singularity boxes, cones containing lines, and the nine-step P² tutorial.

**Files changed** — 14 files, including toric math and rendering, workspace controls, tutorial catalog, four test files, generated bundles, and both HTML pages.

| Hand-written changes | Net lines |
|---|---:|
| Product | +164 |
| Lesson | +25 |
| Tests | +358 |

Removed the duplicate highlighting logic, old orbit notation, and fan’s exact-checks row.

**Tests passed** — Slicing, all 29 tutorial input checks, objects, panel catalog, character, input drafts, native build, `--check`, syntax and diff checks.

**Open issues**
- Browser tests were updated but remain unexecuted under the sandbox restriction. Screenshots, pixel verification and timing remain pending.
- An additional assets test failed at line 558 against a pre-existing, outdated assertion.

Existing uncommitted work was preserved. No commits made.
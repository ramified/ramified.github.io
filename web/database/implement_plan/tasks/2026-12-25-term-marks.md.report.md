Implemented signed term marks, mouse and touch highlighting, and full Terms-list interaction with recovery cues in the Verma tutorial. Removed the obsolete checkbox hint. Net implementation change is **+60 lines**, within budget.

**Files changed** — Character renderer, Modify panel, tutorial catalog and engine, generated bundles, HTML cache versions, three test files, and tutorial principles.

**Tests** — All spec-listed tests passed, including eight viewport sizes, both Verma monkey commands, build verification, and `git diff --check`. Browser tests used local copies of the website’s fonts and MathJax.

**Open issue** — Young–LR failed its placement assertion in six consecutive runs. The same failure reproduced with the original files. No unrelated fixes or commits were made.

[Full report](implement_plan/tasks/2026-12-25-term-marks.md.report.md) · [Before](implement_plan/ui_review_screens/2026-12-25-term-marks/before/1440x1000-step-10-after.png) · [After](implement_plan/ui_review_screens/2026-12-25-term-marks/after/1440x1000-step-10-after.png)
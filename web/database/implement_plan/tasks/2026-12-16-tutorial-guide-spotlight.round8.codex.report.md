Implemented both Round 8 sections on top of the uncommitted Rounds 6–7 work. The guide now ends at `7/7` with **Done**, preserving the diagrams, LR result and panel layout. The λ drawing step reserves one box for μ and uses λ-only copy.

Tutorials open in a separate tab. **Guide me** and **Show me the result** start with a blank workspace there. **Show me how** continues from the displayed example. The tutorial save and restore machinery was removed.

**Files changed** · Three workspace and tutorial scripts, both HTML entry points, three tutorial tests, and the tutorial principles. [Round 8 report](C:/Users/bbh8149/xiaoxiang_zhou/structured/github/ramified.github.io/web/database/implement_plan/tasks/2026-12-16-tutorial-guide-spotlight.round8.report.md)

**Verification** · The tutorial input test passed all six checks. `node --check` passed for all six changed JavaScript files, and `git diff --check` passed.

**Open verification** · Browser tests and before/after screenshots remain pending because Edge cannot run in the sandbox. No commit was created.
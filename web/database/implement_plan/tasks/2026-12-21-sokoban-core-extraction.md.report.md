Implemented round 1 of the Sokoban core extraction rework.

### Files changed

- `ramified_minigames_classic.html` — added the approved core script.
- `js/ramified_minigames_study_build.js` — prevents duplicate core loading.
- Restored both browser tests to their original loading behavior.
- Rebuilt the maintained page and updated the [implementation report](implement_plan/tasks/2026-12-21-sokoban-core-extraction.report.md).

### Tests

**All eight non-browser acceptance commands passed.** All 30,000 golden steps matched.

Build `--check`, standalone Node smoke test, glue-flap test, and script count/version checks also passed.

### Open issues

- Both browser tests await the main session, as specified.
- The duplicate report remains locked by Windows. Escalated deletion was rejected by the approval service.

No commits made.
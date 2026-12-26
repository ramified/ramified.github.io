Implemented the review fixes and preserved the existing uncommitted work. No commit or push.

**Files changed**
- Tutorial catalog, engine, CSS, and principles document.
- Slicing editor source and regenerated native editor files.
- Character and tutorial tests, including browser regression coverage.
- Both workspace HTML pages with updated cache queries.

Removed the obsolete Numbers, cube, and untick exercises. Added optional Why steps and retained touch-specific wording and recovery cues. Both code-growth limits are met.

**Test results**

| Check | Result |
|---|---|
| Character | Passed |
| Tutorial input | Passed |
| Slicing | Passed |
| Objects | Passed |
| Creation | Failed |
| Native editor build check | Passed |
| `git diff --check` | Passed |
| Three updated browser test syntax checks | Passed |

**Open issues**
- The creation test still fails at line 18 on the pre-existing `place-view` classification mismatch. Left unchanged.
- Edge interaction tests and before/after screenshots remain unverified, as assigned to you in the spec.
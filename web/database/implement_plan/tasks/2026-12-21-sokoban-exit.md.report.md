Implemented Sokoban exits, including completion rules, setup validation, save/restore, D2 rendering, and bilingual goal and progress text.

### Files changed

- Core rules and game renderer
- Study HUD, builder, generated engine and maintained HTML
- English and Chinese locales
- Sokoban unit and browser tests

10 files changed. No commit was made.

### Test results

- **PASS** Golden regression — 20 levels, 30,000 moves matched in both engines using the original fixture.
- **PASS** Sokoban exit, save/restore and setup tests.
- **PASS** i18n — 652 referenced keys and 1,207 catalog entries.
- **PASS** Study build check.
- **PASS** Five Mosaic test suites.

### Open issues

- Browser tests and the required screenshot remain blocked by Edge startup errors and unavailable execution approval. The `--exits` screenshot test is ready.
- Mosaic glue-flap test fails on a pre-existing script cache-version assertion, confirmed against `HEAD`.
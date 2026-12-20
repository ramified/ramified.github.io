Implemented **返工 2** and **第二批** in the requested order. All eleven games now support the three light views on glued boards, including hexagonal boards.

- Hover previews are suppressed during light movement.
- The move-light tool stays active until explicitly exited.
- Chess promotion, Connect Four drops, Hex placement and billiards shots support transformed copies.

**Root causes**

- Item 5: The hint was positioned beneath the toolbar, overlapping the status row and board. It now occupies the reserved bottom gutter.
- Item 6: Dragging accumulated pointer deltas even when the lamp was blocked. It now uses the absolute pointer position and initial grab offset.

**Files changed**

- Engine and geometry — `ramified_minigames_setup.js`, `ramified_minigames_light_view.js`, `topological_billiards_native.js`
- UI and build — `ramified_minigames_study.css`, builder, generated engine and HTML
- Light-view headless and browser tests, billiards integration test

**Verification**

All required headless gates passed, including build check, setup, i18n, Sokoban, AI, touch, Hex and billiards tests.

Hexagonal geometry passed 2,617 ray comparisons and 778 door crossings across 16 boards. Median geometry processing was 7.49 ms for the large hexagonal board and 2.72 ms for the square reference.

**Open issues**

Browser tests stalled in the sandbox. Pixel equality, screenshots, mobile layout and actual browser frame timings remain unverified. Tests accessing `archive/` were excluded as instructed.

No commits or pushes were made.
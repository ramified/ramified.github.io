# Round light implementation report — 2026-12-20

## Changes

- `js/ramified_minigames_light_view.js` adds the expanding-square radius search, divergence points and glue-only boundary calculation. The search validates candidate grid vertices with two nearby traced rays, resolving false divergences on `cross` at nearly aligned lamp positions.
- `js/ramified_minigames_setup.js` adds the cached round light, dimmed ordinary board, reusable offscreen cover, warm light, seam colors, circumference, divergence markers and ordinary-board hit testing outside the circle.
- `js/i18n/ramified_minigames_locales.js`, `js/ramified_minigames_study_build.js`, generated `js/ramified_minigames_study_engine.js` and `ramified_minigames.html` add the bilingual fourth option and refresh the asset cache versions.
- `js/ramified_minigames_light_view_test.js` and `js/ramified_minigames_light_view_ui_test.js` extend geometry, interaction, pixel, persistence, performance and screenshot coverage. Existing fan assertions are retained, with the option list and labels updated to match the spec.

UI removal pass. The existing native single-select follows the usual system settings pattern. It gains one option and updates two labels. The existing power, move-light and reset controls serve all three light modes. No additional buttons, settings rows or instructional sentences were needed, so no existing controls were removed.

## Acceptance commands

Each command below was run using `node js/` followed by the listed filename and arguments.

| Command | Result |
|---|---|
| `ramified_minigames_study_build.js` | Passed |
| `ramified_minigames_study_build.js --check` | Passed |
| `ramified_minigames_light_view_test.js` | Passed, eight reference-radius sets, independent ray checks, 7,200 region/ray matches, headless interactions |
| `ramified_minigames_light_view_ui_test.js` | Blocked, stalled in browser startup, including an isolated retry |
| `ramified_minigames_setup_test.js` | Passed |
| `ramified_minigames_sokoban_test.js` | Passed, including orientation and rule checks |
| `ramified_minigames_touch_test.js` | Passed |
| `ramified_minigames_i18n_test.js` | Passed, 641 referenced keys, 1,197 catalog entries |
| `ramified_minigames_sokoban_ui_test.js --study` | Blocked, browser run stalled |
| `ramified_minigames_study_ui_test.js` | Blocked, Edge DevTools reported `Target crashed` |
| `ramified_minigames_study_startup_ui_test.js` | Blocked, browser run stalled |

The stalled browser runs were interrupted after waiting. The updated UI test passes `node --check`. An additional geometry check passed for 60 `cross` lamp placements at reach 32. `git diff --check` passed.

## Performance and open verification

The geometry-only cube benchmark (120 positions per zoom, including radius search, regions and glue boundaries) measured median 2.15 ms at scale 1 and 1.57 ms at scale 0.35. Maxima were 11.25 ms and 3.44 ms. Browser `render()` timing at both zooms, the <16 ms acceptance target, pixel and mobile checks, and the 12 requested `circle-*.png` screenshots remain unverified because Edge could not complete its browser runs in the sandbox. The UI test contains these checks and captures for an unrestricted run with `RAMIFIED_UI_SCREENSHOTS` set to the specified directory.

The corner search snaps near-integral boundary starts to their actual grid vertex and checks ray continuity to handle numerical slivers. This is the only geometry refinement beyond the specified search. No commit or push was made. The classic page, archive, Sokoban rules and preset data were preserved.

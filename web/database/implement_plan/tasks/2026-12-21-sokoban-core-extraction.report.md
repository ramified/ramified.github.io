# Sokoban core extraction report

## Implementation

- Extracted shared rules to `js/ramified_sokoban_core.js` (3128 lines), exposed as a UMD module for Node, browsers and Workers.
- `js/ramified_minigames_setup.js` went from 36570 lines to 33724 lines, a net reduction of **2846 lines**. Existing public engine exports and `__test` remain usable. The engine resolves/materializes catalog presets and adds legacy animation plans to a move result. The core returns the original step events and handles their application.
- Shared topology parsing, removed tiles, cuts, glue transport, square and hexagonal directions, occupancy, ice, water, energy bridges, beam movement, z levels, orientation and victory checks use the extracted code. The maintained page and AI Worker load the versioned core before the engine. The study engine and HTML were regenerated with the builder.
- The golden fixture was recorded with the original engine before editing its rules. It contains each of 30,000 step summaries and full event arrays across 20 levels (19 catalog entries plus `sokoban_square`), 5 fixed seeds and 300 attempts per seed. The test compares each game's trace and the independent core's trace against that fixture; it is also runnable with the original engine before the core exists.
- The VM and browser regression harnesses load the core in the same JavaScript context as the engine. The classic comparison tests supply the dependency for their frozen markup; the maintained page loads it through its generated script tag. No preset or archived file was edited, and no new UI text was added.

## Functions moved

The following 203 original function declarations now live solely in the core. The setup adapter still exposes the appropriate shared functions under their existing names.

**Sokoban (133)**

`sokobanAnimationHasVisibleItems`, `cloneSokobanTransitions`, `cloneSokobanBeam`, `normalizeStatusSokobanEnergyBridges`, `normalizeStatusSokobanZ`, `firstSokobanItemTransition`, `addSokobanDebugMove`, `createSokobanMoveSession`, `normalizeSokobanMoveDirection`, `initializeSokobanMoveCounters`, `finishSokobanMovedState`, `nextSokobanSessionStep`, `syncSokobanSessionActor`, `sokobanMatchingSessionBeam`, `sokobanActiveOccupancyInfo`, `sokobanActorMoveKey`, `sokobanBridgeOccupantKey`, `sokobanStepProposalForActor`, `sokobanPlayerStepProposal`, `sokobanPlayerPushBoxProposal`, `sokobanPlayerPushBridgeProposal`, `sokobanPlayerPushBeamProposal`, `sokobanTileActorStepProposal`, `sokobanBeamActorStepProposal`, `sokobanTileNeedsContinuation`, `sokobanPlayerTransition`, `sokobanStepPiece`, `sokobanStepBeam`, `sokobanStepProposal`, `sokobanBlockedStepProposal`, `sokobanBeamOccupantKey`, `sokobanSelfBeamKeysForBridge`, `sokobanSelfBeamKeysForBridgeSet`, `uniqueSokobanKeys`, `cloneSokobanBlockers`, `sokobanUniqueBlockers`, `sokobanProposalMovingKeys`, `sokobanProposalFromIndices`, `sokobanProposalToIndices`, `sokobanAcceptedStepProposals`, `sokobanVacatingKeys`, `sokobanProposalIgnoresOccupantAtTarget`, `sokobanDuplicateMovingKeys`, `sokobanCollidingTargetKeys`, `sokobanProposalToOccupancyKeys`, `sokobanStepEventFromProposals`, `applySokobanSessionStep`, `sokobanBlockedMessageForActor`, `createEmptySokobanDecorations`, `sokobanFieldKeys`, `firstSokobanFieldValue`, `normalizeSokobanTileSet`, `normalizeSokobanDecorations`, `normalizeSokobanDecorationCoexistence`, `normalizeSokobanSetup`, `actorsFromSokobanSet`, `sokobanTileSetEntries`, `sokobanDecorationsToTileRefs`, `sokobanBridgeEntriesForDecorationExport`, `sokobanDecorationHasEntries`, `sokobanActorAt`, `sokobanBoxAt`, `sokobanTileBlocked`, `sokobanTileIsSea`, `sokobanCargoZ`, `normalizeSokobanStoredZ`, `sokobanExplicitBridgeZ`, `sokobanBridgeZ`, `sokobanBridgeTargetZ`, `sokobanBoxZ`, `sokobanBoxTargetZ`, `sokobanBeamZ`, `sokobanLevelKey`, `parseSokobanLevelKey`, `sokobanLegacyBridgeZ`, `sokobanBridgeLevelKeys`, `sokobanBridgeEntries`, `sokobanBridgeIndexSetFromLevelKeys`, `sokobanBridgeZLevelsAt`, `sokobanHasBridgeAtLevel`, `sokobanBridgeZMapFromLevelKeys`, `syncSokobanBridgeState`, `cloneSokobanBridgeZMap`, `setSokobanBridgeZ`, `addSokobanBridgeLevel`, `removeSokobanBridgeLevel`, `sokobanSeaSurfaceSupported`, `sokobanSeaTileSupported`, `sokobanPlayerTileBlocked`, `sokobanBoxAtLevel`, `sokobanActorAtLevel`, `sokobanEnergyBeamObjects`, `sokobanEnergyBridgeDirectionKey`, `sokobanMarkEnergyBeamRouteDirections`, `sokobanEnergyBridgeRoute`, `sokobanEnergyBridgeEndpointOpen`, `sokobanEnergyBridgeEndpointBlockers`, `sokobanEnergyBridgeGapBlocked`, `sokobanEnergyBridgeGapBlockers`, `sokobanEnergyBeamKey`, `sokobanNumberListKey`, `uniqueSokobanIndices`, `sokobanMovementContext`, `sokobanBeamFootprintAt`, `sokobanInteriorBeamsAt`, `sokobanLevelBeamsAt`, `sokobanMovementObjectAt`, `sokobanIndexBlockedForMover`, `sokobanTileBlocker`, `sokobanEdgeBlocker`, `sokobanTileBlockers`, `sokobanDiagnosticSuccessor`, `sokobanIndexBlockersForMover`, `sokobanBeamRoutePath`, `sokobanBeamRouteTransitions`, `sokobanAssignBeamMoveDir`, `sokobanTransitionRouteDir`, `sokobanTransportBeamMoveDir`, `sokobanBeamMovementDirections`, `sokobanTransitionEdgeKey`, `sameSokobanPlacementTransition`, `sokobanTranslateBeamGroupStep`, `sokobanTranslatedBeamParallelogramBlockers`, `sokobanTranslateBeamStep`, `sokobanMatchingBeam`, `sokobanBeamObjectOnIce`, `sokobanSolved`, `sokobanCargoIndices`, `sokobanSurfaceCargoIndices`, `sokobanSetupIssue`, `applySokobanStepEvent`, `emptySokobanIndices`, `isSokobanGame`.

**Shared topology, orientation, preset parsing and utility functions (70)**

`connectFourTopRowHoles`, `bombAtIndex`, `isBombBlockedIndex`, `is2048BlockedIndex`, `clonePlain`, `normalizeBoxOrientation`, `cloneBoxOrientation`, `boxOrientationIsIdentity`, `multiplyBoxOrientations`, `boxOrientationAcrossTransition`, `boxSeamEdgeTangent`, `placementTransitionRecord`, `clonePlacementTransition`, `normalizeTileSet`, `validBoardIndex`, `surfaceSuccessor`, `directNeighborIndex`, `gluedPartner`, `is2048Game`, `parseCompactSize`, `importedPresetValues`, `parseCompactPresetList`, `parseCompactTileList`, `parseCompactCutList`, `parseCompactGlueList`, `parseCompactBoundaryList`, `splitCompactList`, `parseCompactRange`, `expandTileCoordinates`, `expandBoundaryCoordinates`, `assertCompactTileInBounds`, `normalizeImportedLattice`, `normalizeImportedBoardSize`, `normalizeImportedRemovedTiles`, `normalizeImportedCutEdges`, `normalizeImportedCutEdge`, `normalizeImportedGluedEdges`, `normalizeImportedGluePair`, `normalizeImportedBoundaryEdge`, `normalizeImportedTileRef`, `tileRefFromIndex`, `normalizeImportedDir`, `normalizeImportedGroup`, `areDirectNeighborTiles`, `firstPresentValue`, `latticeForPreset`, `directionsForPreset`, `oppositeDir`, `clonePreset`, `cloneGluePair`, `initialRemovedSet`, `squarePoints`, `hexPoints`, `tilePoints`, `neighbor`, `hexNeighbor`, `offsetToAxial`, `normalizeBoundaryEdge`, `gluedEdgeKeySet`, `cutEdgeKeySet`, `boundaryEdgeKey`, `cutKey`, `glueFirstArrowReversed`, `glueSecondArrowReversed`, `glueColor`, `indexOf`, `rowCol`, `dirVector`, `modulo`, `toRadians`.

The body of `createSokobanState` moved to the core while the setup wrapper resolves and materializes the preset. The body of `moveSokobanPlayers` moved while the setup wrapper builds its existing animation plans. The Sokoban branch of `cloneGameState` became `cloneSokobanState`. Common topology and decoration blocks from `normalizePresetPayload` became `normalizeSurfacePreset` and `normalizeSokobanPresetDecorations`. `normalizeSokobanPreset` is the standalone raw level entry point.

## Core API

Standalone entry points (12)

`normalizeSokobanPreset`, `normalizeSokobanSetup`, `normalizeSokobanDecorations`, `createSokobanState`, `beginSokobanGame`, `cloneSokobanState`, `moveSokobanPlayers`, `sokobanSolved`, `sokobanSetupIssue`, `surfaceSuccessor`, `directionsForPreset`, `latticeForPreset`.

Shared adapter and topology exports (90)

`normalizeSurfacePreset`, `normalizeSokobanPresetDecorations`, `DIRS`, `EVENT_GUARD`, `GAME_MODES`, `HEX_DIRS`, `LATTICES`, `SOKOBAN_DECORATION_FIELDS`, `SOKOBAN_SURFACE_Z`, `SOKOBAN_UNDERWATER_Z`, `addSokobanDebugMove`, `applySokobanSessionStep`, `applySokobanStepEvent`, `bombAtIndex`, `boundaryEdgeKey`, `boxOrientationAcrossTransition`, `boxOrientationIsIdentity`, `cloneBoxOrientation`, `cloneGluePair`, `clonePlacementTransition`, `clonePlain`, `clonePreset`, `cloneSokobanBeam`, `cloneSokobanBlockers`, `cloneSokobanTransitions`, `createSokobanMoveSession`, `cutEdgeKeySet`, `cutKey`, `dirVector`, `directNeighborIndex`, `emptySokobanIndices`, `firstPresentValue`, `firstSokobanFieldValue`, `firstSokobanItemTransition`, `glueColor`, `glueFirstArrowReversed`, `glueSecondArrowReversed`, `gluedEdgeKeySet`, `gluedPartner`, `hexPoints`, `importedPresetValues`, `indexOf`, `initialRemovedSet`, `initializeSokobanMoveCounters`, `is2048BlockedIndex`, `is2048Game`, `isSokobanGame`, `modulo`, `neighbor`, `nextSokobanSessionStep`, `normalizeBoxOrientation`, `normalizeImportedBoardSize`, `normalizeImportedCutEdges`, `normalizeImportedDir`, `normalizeImportedGluedEdges`, `normalizeImportedLattice`, `normalizeImportedRemovedTiles`, `normalizeImportedTileRef`, `normalizeSokobanTileSet`, `normalizeStatusSokobanEnergyBridges`, `normalizeStatusSokobanZ`, `normalizeTileSet`, `offsetToAxial`, `oppositeDir`, `parseCompactTileList`, `parseSokobanLevelKey`, `placementTransitionRecord`, `rowCol`, `sokobanAnimationHasVisibleItems`, `sokobanBeamZ`, `sokobanBoxZ`, `sokobanBridgeEntries`, `sokobanBridgeLevelKeys`, `sokobanBridgeZ`, `sokobanCargoIndices`, `sokobanDecorationHasEntries`, `sokobanDecorationsToTileRefs`, `sokobanEnergyBeamObjects`, `sokobanLevelKey`, `sokobanMovementContext`, `sokobanMovementObjectAt`, `sokobanNumberListKey`, `sokobanPlayerTileBlocked`, `sokobanPlayerTransition`, `sokobanTileSetEntries`, `sokobanTransitionEdgeKey`, `syncSokobanBridgeState`, `tilePoints`, `uniqueSokobanIndices`, `validBoardIndex`.

A standalone caller can load a raw preset with `normalizeSokobanPreset(raw)`, start it with `beginSokobanGame(preset)`, use numeric directions returned by `directionsForPreset(preset)`, call `moveSokobanPlayers(state, dir)` and inspect `sokobanSolved(result.state)`. `createSokobanState` accepts a normalized/materialized preset and creates a setup-phase state. The core's incremental session functions support the engine's existing step-by-step animation orchestration.

## Acceptance results

| Command (from web/database) | Original engine | Extracted engine |
| --- | --- | --- |
| `node js/ramified_sokoban_core_golden_test.js` | PASS, 30,000 recorded steps matched | PASS, all states and event JSON matched in both implementations |
| `node js/ramified_minigames_sokoban_test.js` | PASS | PASS (19 starts, orientation, seam crossings, actual solve, persistence) |
| `node js/ramified_minigames_setup_test.js` | PASS | PASS |
| `node js/ramified_minigames_light_view_test.js` | PASS | PASS |
| `node js/ramified_minigames_ai_test.js` | PASS | PASS |
| `node js/hex_minigame_test.js` | PASS | PASS |
| `node js/ramified_minigames_study_build.js` | ? | PASS, generated assets rebuilt |
| `node js/ramified_minigames_sokoban_ui_test.js` | BLOCKED, browser launch stalled | BLOCKED, browser launch stalled |
| `node js/ramified_minigames_study_ui_test.js` | BLOCKED, browser launch stalled | BLOCKED, browser launch stalled |
| `node js/ramified_minigames_i18n_test.js` | PASS (641 keys, 1197 entries) | PASS (641 keys, 1197 entries) |

Additional verification

- `node js/ramified_minigames_study_build.js --check` ? PASS.
- `node js/ramified_minigames_glue_flap_test.js` ? PASS.
- Standalone Node smoke using only the core and `classic_fans_glue.preset.js` ? PASS. Four glue pairs loaded, six direction attempts completed, three accepted moves, empty setup issue, `sokobanSolved` returned false.
- Worker-like VM smoke loading the actual AI Worker and its `importScripts` dependencies ? PASS, the core, engine and AI exports were available.
- `git diff --check` ? PASS. Verified no diff for the classic template, archive or presets.

## Open issues

- Both browser tests stalled without output before and after the extraction. A separate bounded startup probe confirmed the local HTTP server bound successfully but the browser connection failed to complete within 25 seconds. The browser test processes were interrupted. Escalated runs were rejected by the approval service (`approval request failed`), so UI behavior remains unverified in a real browser. All completed pre-extraction tests passed.
- The two requested commits could not be created. The first golden-only staging/commit request was rejected by the approval service (`approval request failed`). The baseline fixture was generated and verified before extraction, and the golden-only files can be committed separately before committing the extraction.
- The frozen classic entry point references the shared setup script and requires the core to be loaded first. The historical-comparison browser tests preload the dependency for classic only. The maintained page loads it normally.

## Rework round 1 (2026-12-21)

- Added the approved single script tag to `ramified_minigames_classic.html`, immediately before the existing setup engine. The builder now updates the version of the core script inherited from classic and the generated study engine. Both pages contain exactly one core script with `v=20261221-sokoban-core-1`, loaded before their respective engines.
- Restored `ramified_minigames_sokoban_ui_test.js` and `ramified_minigames_study_ui_test.js` to their HEAD contents, removing the temporary browser injections. The VM harnesses retain explicit core loading because they execute the engine directly without page markup.
- Rebuilt the maintained page and assets. The classic diff contains one added line. There are no changes to presets or `archive/`.

| Acceptance command | Round 1 result |
| --- | --- |
| `node js/ramified_sokoban_core_golden_test.js` | PASS, 30,000 steps matched in game and standalone core |
| `node js/ramified_minigames_sokoban_test.js` | PASS |
| `node js/ramified_minigames_setup_test.js` | PASS |
| `node js/ramified_minigames_light_view_test.js` | PASS |
| `node js/ramified_minigames_ai_test.js` | PASS |
| `node js/hex_minigame_test.js` | PASS |
| `node js/ramified_minigames_study_build.js` | PASS |
| `node js/ramified_minigames_sokoban_ui_test.js` | Pending main-session browser run, per rework spec |
| `node js/ramified_minigames_study_ui_test.js` | Pending main-session browser run, per rework spec |
| `node js/ramified_minigames_i18n_test.js` | PASS, 641 referenced keys and 1197 catalog entries |
| `node js/ramified_minigames_study_build.js --check` | PASS |

Additional checks passed: glue-flap tests, script count/version/order on both pages, `git diff --check`, and a standalone Node smoke test on `classic_fans_glue` (4 glue pairs, 8 attempts, 4 accepted moves, valid setup, unsolved). The main session previously verified the golden fixture independently on HEAD and reported that the study UI test passed on HEAD. No completed Node acceptance test has a known baseline failure.

The classic dependency issue and browser-test workarounds are resolved in source. Browser acceptance remains with the main session. The duplicate report `2026-12-21-sokoban-core-extraction.md.report.md` could not be removed because Windows reported that another process was using it. The escalated deletion request was also rejected (`approval request failed`). This report is the canonical report. No commits were made, per the rework spec.

## Main-session acceptance (2026-12-21)

- Golden fixture independently reproduced against untouched HEAD (30,000 steps).
- `ramified_minigames_study_ui_test.js` found `ReferenceError: sokobanSurfaceCargoIndices is not defined` in the builder-injected `sokobanPresentation` (`js/ramified_minigames_study_render_build.js:23`). Fixed in the main session by exporting it from the core and binding it in setup.js; rebuilt. After the fix: study UI test PASS (11 games, three widths), golden/sokoban/setup/AI/glue-flap PASS, build `--check` PASS.
- `ramified_minigames_sokoban_ui_test.js` still fails at line 228 ("Timed out waiting for load error"), identical to untouched HEAD — pre-existing, not caused by this change.

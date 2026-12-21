/* Shared DOM-independent Sokoban rules and surface topology. */
(function (root, factory) {
  const core = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof window !== 'undefined' || typeof module === 'undefined') root.RamifiedSokobanCore = core;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const DIRS = { E: 0, S: 1, W: 2, N: 3 };

  const HEX_DIRS = { E: 0, SE: 1, SW: 2, W: 3, NW: 4, NE: 5 };

  const LATTICES = {
    square: {
      id: 'square',
      label: 'square',
      shape: 'square',
      dirNames: ['E', 'S', 'W', 'N'],
      dirLabels: ['right', 'down', 'left', 'up'],
      opposite: [DIRS.W, DIRS.N, DIRS.E, DIRS.S],
      angles: [0, 90, 180, 270].map(toRadians),
      sides: 4
    },
    hexagonal: {
      id: 'hexagonal',
      label: 'hexagonal',
      shape: 'hex',
      dirNames: ['E', 'SE', 'SW', 'W', 'NW', 'NE'],
      dirLabels: ['east', 'southeast', 'southwest', 'west', 'northwest', 'northeast'],
      opposite: [HEX_DIRS.W, HEX_DIRS.NW, HEX_DIRS.NE, HEX_DIRS.E, HEX_DIRS.SE, HEX_DIRS.SW],
      angles: [0, 60, 120, 180, 240, 300].map(toRadians),
      vertexAngles: [30, 90, 150, 210, 270, 330].map(toRadians),
      sides: 6
    }
  };

  const OFFSETS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

  const HEX_AXIAL_DELTAS = [
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1]
    ];

  const GLUE_COLORS = ['#1f7a8c', '#b23a48', '#6a4c93', '#c47f17', '#2f855a', '#8a4f7d'];

  const EVENT_GUARD = 900;

  const GAME_MODES = {
    NUMBER_2048: '2048',
    HEX: 'hex',
    GOMOKU: 'gomoku',
    CONNECT_FOUR: 'connect-four',
    GO: 'go',
    REVERSI: 'reversi',
    CHINESE_CHECKERS: 'chinese-checkers',
    LIANLIANKAN: 'lianliankan',
    SOKOBAN: 'sokoban',
    FIDE_CHESS: 'fide-chess',
    BILLIARDS: 'billiards'
  };

  const SOKOBAN_DECORATION_FIELDS = ['players', 'boxes', 'targets', 'exits', 'sea', 'walls', 'ice', 'energyBridges'];

  const SOKOBAN_SURFACE_Z = 0;

  const SOKOBAN_UNDERWATER_Z = -1;

  function connectFourTopRowHoles(cols) {
    return Array.from({ length: cols }, (_, index) => ({ row: 1, col: index + 1 }));
  }

  const MIN_IMPORTED_BOARD = 1;

  const MAX_IMPORTED_BOARD = 25;

  function sokobanAnimationHasVisibleItems(event) {
    return !!(event
      && ((event.players || []).length
        || (event.boxes || []).length
        || (event.bridges || []).length
        || (event.beams || []).length
        || (event.blockers || []).length));
  }

  function cloneSokobanTransitions(steps) {
    return Array.isArray(steps) ? steps.map(clonePlacementTransition) : [];
  }

  function cloneSokobanBeam(beam) {
    if (!beam) return null;
    return {
      ...beam,
      endpoints: Array.isArray(beam.endpoints) ? beam.endpoints.slice() : [],
      interior: Array.isArray(beam.interior) ? beam.interior.slice() : [],
      path: Array.isArray(beam.path) ? beam.path.slice() : [],
      footprint: Array.isArray(beam.footprint) ? beam.footprint.slice() : [],
      route: beam.route ? {
        ...beam.route,
        directions: Array.isArray(beam.route.directions) ? beam.route.directions.slice() : [],
        transitions: cloneSokobanTransitions(beam.route.transitions)
      } : null
    };
  }

  function bombAtIndex(state, index) {
    if (!state || !Array.isArray(state.bombs)) return null;
    return state.bombs.find((bomb) => bomb.index === index) || null;
  }

  function isBombBlockedIndex(state, index) {
    return !!(is2048Game(state) && bombAtIndex(state, index));
  }

  function is2048BlockedIndex(state, index) {
    return !!(
      state
      && (
        (state.removed instanceof Set && state.removed.has(index))
        || isBombBlockedIndex(state, index)
        )
      );
  }

  function clonePlain(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Number boxes and Sokoban players carry their local frame across glued seams.
  // The compact 2×2 form is serializable for records, undo and imports.
  function normalizeBoxOrientation(value) {
    const identity = { a: 1, b: 0, c: 0, d: 1 };
    if (!value || typeof value !== 'object') return identity;
    const snap = (number) => {
      if (Math.abs(number) < 1e-10) return 0;
      if (Math.abs(number - 1) < 1e-10) return 1;
      if (Math.abs(number + 1) < 1e-10) return -1;
      return number;
    };
    const matrix = { a: snap(Number(value.a)), b: snap(Number(value.b)), c: snap(Number(value.c)), d: snap(Number(value.d)) };
    if (![matrix.a, matrix.b, matrix.c, matrix.d].every(Number.isFinite)) return identity;
    const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
    if (Math.abs(Math.abs(determinant) - 1) > 0.02) return identity;
    return matrix;
  }

  function cloneBoxOrientation(value) {
    return { ...normalizeBoxOrientation(value) };
  }

  function boxOrientationIsIdentity(value) {
    const matrix = normalizeBoxOrientation(value);
    return Math.abs(matrix.a - 1) < 0.0001 && Math.abs(matrix.b) < 0.0001
    && Math.abs(matrix.c) < 0.0001 && Math.abs(matrix.d - 1) < 0.0001;
  }

  function multiplyBoxOrientations(left, right) {
    return {
      a: left.a * right.a + left.c * right.b,
      b: left.b * right.a + left.d * right.b,
      c: left.a * right.c + left.c * right.d,
      d: left.b * right.c + left.d * right.d
    };
  }

  function boxOrientationAcrossTransition(orientation, transition, preset) {
    const before = normalizeBoxOrientation(orientation);
    if (!transition || transition.kind !== 'glued' || !transition.edge) return before;
    const lattice = latticeForPreset(preset);
    if (transition.transport && Number.isInteger(transition.transport.sourceDir)
      && Number.isInteger(transition.transport.destinationDir)) {
      // Match the billiards atlas exactly: orient each edge by its displayed
      // arrow, map its tangent to the partner tangent, and map the outward
      // normal to the partner's inward normal.  This matters on shifted seams
      // such as Half-glued, where a direction-only shortcut invents a mirror.
      const sourceTangent = boxSeamEdgeTangent(
        transition.transport.sourceDir,
        lattice,
        !!transition.transport.sourceArrowReversed
        );
    const destinationTangent = boxSeamEdgeTangent(
      transition.transport.destinationDir,
      lattice,
      !!transition.transport.destinationArrowReversed
      );
    const sourceNormal = dirVector(transition.transport.sourceDir, 1, lattice);
    const destinationOutward = dirVector(transition.transport.destinationDir, 1, lattice);
    const destinationNormal = { x: -destinationOutward.x, y: -destinationOutward.y };
    const transport = {
      a: destinationTangent.x * sourceTangent.x + destinationNormal.x * sourceNormal.x,
      b: destinationTangent.y * sourceTangent.x + destinationNormal.y * sourceNormal.x,
      c: destinationTangent.x * sourceTangent.y + destinationNormal.x * sourceNormal.y,
      d: destinationTangent.y * sourceTangent.y + destinationNormal.y * sourceNormal.y
    };
    return normalizeBoxOrientation(multiplyBoxOrientations(transport, before));
  }
  const sourceNormal = dirVector(transition.edge.dir, 1, lattice);
  const targetNormal = dirVector(transition.dir, 1, lattice);
  const sourceTangent = { x: -sourceNormal.y, y: sourceNormal.x };
  const targetTangent = { x: -targetNormal.y, y: targetNormal.x };
    // Glue arrows describe the parametrisation of both edge segments.  Their
    // relative direction is the seam's actual tangent transport; `reversed`
    // alone is insufficient for imported asymmetric arrow metadata.
  const tangentSign = transition.transport && Number.isFinite(transition.transport.tangentSign)
  ? transition.transport.tangentSign
  : (transition.edge.reversed ? -1 : 1);
  const transport = {
    a: targetNormal.x * sourceNormal.x + tangentSign * targetTangent.x * sourceTangent.x,
    b: targetNormal.y * sourceNormal.x + tangentSign * targetTangent.y * sourceTangent.x,
    c: targetNormal.x * sourceNormal.y + tangentSign * targetTangent.x * sourceTangent.y,
    d: targetNormal.y * sourceNormal.y + tangentSign * targetTangent.y * sourceTangent.y
  };
  return normalizeBoxOrientation(multiplyBoxOrientations(transport, before));
}

  function boxSeamEdgeTangent(dir, lattice, reversed) {
    const points = tilePoints(0, 0, 1, lattice);
    const sides = lattice.sides;
    const startIndex = lattice.shape === 'hex' ? modulo(dir - 1, sides) : modulo(dir + 1, sides);
    const endIndex = lattice.shape === 'hex' ? modulo(dir, sides) : modulo(dir + 2, sides);
    const start = points[startIndex];
    const end = points[endIndex];
    const length = Math.hypot(end.x - start.x, end.y - start.y) || 1;
    const sign = reversed ? -1 : 1;
    return { x: ((end.x - start.x) / length) * sign, y: ((end.y - start.y) / length) * sign };
  }

  function normalizeStatusSokobanEnergyBridges(entries, preset, removed, sea = new Set()) {
    const source = typeof entries === 'string'
    ? parseCompactTileList(entries, preset.rows, preset.cols)
    : (Array.isArray(entries) ? entries : []);
    const energyBridges = new Set();
    const energyBridgeZ = new Map();
    const energyBridgeLevelKeys = new Set();
    source.forEach((entry, index) => {
      const tile = normalizeImportedTileRef(entry, preset.rows, preset.cols);
      if (!tile) return;
      const tileIndex = indexOf(tile.row, tile.col, preset.cols);
      if (removed.has(tileIndex)) return;
      energyBridges.add(tileIndex);
      const explicitZ = normalizeStatusSokobanZ(entry && entry.z, 'energy bridge', index);
      const z = Number.isInteger(explicitZ)
      ? explicitZ
      : (sea instanceof Set && sea.has(tileIndex)
        ? SOKOBAN_UNDERWATER_Z
        : SOKOBAN_SURFACE_Z);
      energyBridgeLevelKeys.add(sokobanLevelKey(tileIndex, z));
      if (Number.isInteger(explicitZ)) energyBridgeZ.set(tileIndex, explicitZ);
    });
    return { energyBridges, energyBridgeZ, energyBridgeLevelKeys };
  }

  function normalizeStatusSokobanZ(value, label, index) {
    if (value == null || value === '') return null;
    const z = Number(value);
    if (z === SOKOBAN_SURFACE_Z || z === SOKOBAN_UNDERWATER_Z) return z;
    throw new Error(`status Sokoban ${label} ${index + 1} z must be 0 or -1`);
  }

  function placementTransitionRecord(fromIndex, outDir, transition) {
    return {
      from: fromIndex,
      to: transition.index,
      dir: transition.dir,
      outDir,
      kind: transition.kind,
      glued: transition.kind === 'glued',
      edge: transition.edge ? { ...transition.edge } : null
    };
  }

  function clonePlacementTransition(transition) {
    return {
      ...transition,
      edge: transition && transition.edge ? { ...transition.edge } : null
    };
  }

  function firstSokobanItemTransition(item) {
    return Array.isArray(item && item.steps) ? item.steps[0] : null;
  }

  function addSokobanDebugMove(moves, transition, extra = {}) {
    if (!transition || !Number.isInteger(transition.from) || !Number.isInteger(transition.to)) return;
    moves.push({
      ...extra,
      from: transition.from,
      to: transition.to,
      dir: transition.dir,
      glued: !!transition.glued,
      edge: transition.edge || null
    });
  }

  function moveSokobanPlayers(sourceState, dir) {
    const start = createSokobanMoveSession(sourceState, dir);
    if (!start.ok) return { changed: false, state: sourceState, message: start.message };
    const state = cloneSokobanState(sourceState);
    const session = start.session;
    const events = [];
    let changed = false;
    let message = '';
    let blockers = [];
    for (let guard = 0; guard < EVENT_GUARD; guard += 1) {
      const step = nextSokobanSessionStep(state, session);
      if (!step.event) {
        message = step.message || message;
        blockers = cloneSokobanBlockers(step.blockers);
        break;
      }
      if (!changed) initializeSokobanMoveCounters(state, sourceState);
      events.push(step.event);
      applySokobanStepEvent(state, step.event);
      applySokobanSessionStep(session, step.event);
      changed = true;
      if (!session.active.length) break;
    }
    if (!changed) return { changed: false, state: sourceState, message: message || 'no move', blockers };
    const unfinished = session.active.length > 0;
    finishSokobanMovedState(state, unfinished);
    const result = {
      changed: true,
      state,
      events,
      pushes: events.reduce((sum, event) => sum + Math.max(0, Number(event.pushes) || 0), 0)
    };
    if (unfinished) result.unfinished = true;
    return result;
  }

  function createSokobanMoveSession(sourceState, dir) {
    if (!isSokobanGame(sourceState)) return { ok: false, message: 'not a Sokoban game' };
    if (sourceState.phase === 'setup') return { ok: false, message: 'begin the game first' };
    if (sourceState.phase === 'gameover') return { ok: false, message: 'game is already over' };
    const direction = normalizeSokobanMoveDirection(sourceState, dir);
    if (!Number.isInteger(direction)) return { ok: false, message: 'invalid direction' };
    const setupIssue = sokobanSetupIssue(sourceState);
    if (setupIssue) return { ok: false, message: setupIssue };
    const context = sokobanMovementContext(sourceState);
    if (context.boxesOverlap) return { ok: false, message: 'boxes overlap' };
    if (context.playersOverlap) return { ok: false, message: 'players overlap' };
    return {
      ok: true,
      session: {
        dir: direction,
        stepIndex: 0,
        lastBlockedMessage: '',
        active: (sourceState.players || []).map((player) => ({
          kind: 'player',
          id: player.id,
          index: player.index,
          dir: direction,
          canPush: true
        }))
      }
    };
  }

  function normalizeSokobanMoveDirection(state, dir) {
    const rawDirection = Number(dir);
    const direction = Number.isInteger(rawDirection) ? modulo(rawDirection, latticeForPreset(state.preset).sides) : rawDirection;
    return Number.isInteger(direction) && directionsForPreset(state.preset).includes(direction) ? direction : null;
  }

  function initializeSokobanMoveCounters(targetState, sourceState) {
    targetState.moves = Math.max(0, Number(sourceState.moves) || Number(sourceState.round) || 0) + 1;
    targetState.round = targetState.moves;
    targetState.resultDismissed = false;
    targetState.debugMessage = '';
    targetState.winner = '';
    targetState.ending = '';
  }

  function finishSokobanMovedState(targetState, unfinished = false) {
    if (unfinished) {
      targetState.phase = 'animating';
      targetState.winner = '';
      targetState.ending = '';
      return;
    }
    if (sokobanSolved(targetState)) {
      targetState.phase = 'gameover';
      targetState.winner = 'solved';
      targetState.ending = 'sokoban-win';
    } else {
      targetState.phase = 'ready';
      targetState.winner = '';
      targetState.ending = '';
    }
  }

  function nextSokobanSessionStep(state, session) {
    if (!session || !Array.isArray(session.active) || !session.active.length) {
      return { event: null, message: session && session.lastBlockedMessage || 'no move' };
    }
    const context = sokobanMovementContext(state);
    if (context.boxesOverlap) return { event: null, message: 'boxes overlap' };
    if (context.playersOverlap) return { event: null, message: 'players overlap' };
    const active = session.active
    .map((actor) => syncSokobanSessionActor(state, context, actor))
    .filter(Boolean);
    session.active = active;
    if (!active.length) return { event: null, message: session.lastBlockedMessage || 'no move' };
    const activeInfo = sokobanActiveOccupancyInfo(state, context, active);
    const proposals = [];
    const messages = [];
    const blockedReports = [];
    active.forEach((actor) => {
      const proposal = sokobanStepProposalForActor(state, context, actor, activeInfo);
      if (proposal && proposal.blocked) {
        messages.push(proposal.message || sokobanBlockedMessageForActor(actor));
        if (proposal.blockers && proposal.blockers.length) blockedReports.push(proposal.blockers);
      } else if (proposal) {
        proposals.push(proposal);
      } else {
        messages.push(sokobanBlockedMessageForActor(actor));
      }
    });
    if (!proposals.length) {
      session.active = [];
      session.lastBlockedMessage = messages[0] || 'no move';
      return { event: null, message: session.lastBlockedMessage, blockers: blockedReports[0] || [] };
    }
    const accepted = sokobanAcceptedStepProposals(state, context, proposals, activeInfo);
    if (!accepted.length) {
      session.active = [];
      session.lastBlockedMessage = proposals[0].blockedMessage || messages[0] || 'move blocked';
      return { event: null, message: session.lastBlockedMessage };
    }
    const event = sokobanStepEventFromProposals(session, accepted);
    if (!sokobanAnimationHasVisibleItems(event)) {
      session.active = [];
      return { event: null, message: 'no move' };
    }
    return { event };
  }

  function syncSokobanSessionActor(state, context, actor) {
    if (!actor || !Number.isInteger(actor.dir)) return null;
    if (actor.kind === 'player') {
      const player = (state.players || []).find((entry) => entry.id === actor.id);
      return player ? { ...actor, index: player.index } : null;
    }
    if (actor.kind === 'box') {
      const box = (state.boxes || []).find((entry) => entry.id === actor.id);
      return box ? { ...actor, index: box.index } : null;
    }
    if (actor.kind === 'energyBridge') {
      const z = Number.isInteger(actor.fromZ) ? actor.fromZ : (Number.isInteger(actor.z) ? actor.z : sokobanBridgeZ(state, actor.index));
      return sokobanHasBridgeAtLevel(state, actor.index, z) ? { ...actor, z, fromZ: z } : null;
    }
    if (actor.kind === 'beam') {
      const beam = sokobanMatchingSessionBeam(context, actor);
      return beam ? { ...actor, beam: cloneSokobanBeam(beam) } : null;
    }
    return null;
  }

  function sokobanMatchingSessionBeam(context, actor) {
    const beam = actor && actor.beam;
    const actorFootprint = sokobanNumberListKey(beam && beam.footprint);
    const actorEndpoints = sokobanNumberListKey(beam && beam.endpoints);
    return (context.beams || []).find((candidate) => (
      sokobanNumberListKey(candidate.footprint) === actorFootprint
      || sokobanNumberListKey(candidate.endpoints) === actorEndpoints
      )) || null;
  }

  function sokobanActiveOccupancyInfo(state, context, active) {
    const bridgeByLevelKey = new Map();
    const beamByFootprint = new Map();
    active.forEach((actor) => {
      if (actor.kind === 'energyBridge') {
        const z = Number.isInteger(actor.fromZ) ? actor.fromZ : (Number.isInteger(actor.z) ? actor.z : sokobanBridgeZ(state, actor.index));
        bridgeByLevelKey.set(sokobanLevelKey(actor.index, z), sokobanActorMoveKey({ ...actor, z }));
      }
      if (actor.kind === 'beam' && actor.beam) {
        beamByFootprint.set(sokobanNumberListKey(actor.beam.footprint), sokobanActorMoveKey(actor));
      }
    });
    const occupants = new Map();
    const add = (index, z, key) => {
      if (!Number.isInteger(index) || !key) return;
      const levelKey = sokobanLevelKey(index, z);
      const list = occupants.get(levelKey) || [];
      if (!list.includes(key)) list.push(key);
      occupants.set(levelKey, list);
    };
    (state.players || []).forEach((player) => add(player.index, SOKOBAN_SURFACE_Z, `player:${player.id}`));
    (state.boxes || []).forEach((box) => add(box.index, sokobanBoxZ(state, box), `box:${box.id}`));
    sokobanBridgeEntries(state).forEach((entry) => {
      add(entry.index, entry.z, bridgeByLevelKey.get(sokobanLevelKey(entry.index, entry.z)) || sokobanBridgeOccupantKey(entry.index, entry.z));
    });
    (context.beams || []).forEach((beam) => {
      const key = beamByFootprint.get(sokobanNumberListKey(beam.footprint)) || sokobanBeamOccupantKey(beam);
      const z = sokobanBeamZ(state, beam);
      (beam.footprint || []).forEach((index) => add(index, z, key));
    });
    return { occupants };
  }

  function sokobanActorMoveKey(actor) {
    if (!actor) return '';
    if (actor.kind === 'energyBridge') {
      const index = Number.isInteger(actor.id) ? actor.id : actor.index;
      const z = Number.isInteger(actor.fromZ) ? actor.fromZ : actor.z;
      return sokobanBridgeOccupantKey(index, z);
    }
    return `${actor.kind}:${actor.id}`;
  }

  function sokobanBridgeOccupantKey(index, z) {
    return `energyBridge:${index}:${Number.isInteger(z) ? z : SOKOBAN_SURFACE_Z}`;
  }

  function sokobanStepProposalForActor(state, context, actor, activeInfo) {
    if (actor.kind === 'player') return sokobanPlayerStepProposal(state, context, actor, activeInfo);
    if (actor.kind === 'box') return sokobanTileActorStepProposal(state, context, actor, 'box');
    if (actor.kind === 'energyBridge') return sokobanTileActorStepProposal(state, context, actor, 'energyBridge');
    if (actor.kind === 'beam') return sokobanBeamActorStepProposal(state, context, actor);
    return null;
  }

  function sokobanPlayerStepProposal(state, context, actor, activeInfo) {
    const player = (state.players || []).find((entry) => entry.id === actor.id);
    if (!player) return null;
    const next = surfaceSuccessor(state, player.index, actor.dir);
    if (!next || sokobanPlayerTileBlocked(state, next.index)) return null;
    const object = actor.canPush ? sokobanMovementObjectAt(context, next.index, SOKOBAN_SURFACE_Z) : null;
    if (!object) {
      const transition = sokobanPlayerTransition(player.index, actor.dir, next);
      return sokobanStepProposal({
        actor,
        blockedMessage: 'player blocked',
        players: [sokobanStepPiece('player', player.id, transition)],
        nextActive: sokobanTileNeedsContinuation(state, next.index)
        ? [{ kind: 'player', id: player.id, index: next.index, dir: transition.dir, canPush: false }]
        : []
      });
    }
    if (object.kind === 'box') return sokobanPlayerPushBoxProposal(state, context, actor, player, next, object.box);
    if (object.kind === 'energyBridge') return sokobanPlayerPushBridgeProposal(state, context, actor, player, next, object.index, object.z);
    if (object.kind === 'beam') return sokobanPlayerPushBeamProposal(state, context, actor, player, next, object.beam);
    return sokobanBlockedStepProposal(object.kind === 'beamOverlap' ? 'energy beams overlap there' : 'player blocked');
  }

  function sokobanPlayerPushBoxProposal(state, context, actor, player, playerNext, box) {
    const boxNext = surfaceSuccessor(state, box.index, playerNext.dir);
    if (!boxNext || sokobanTileBlocked(state, boxNext.index)) return sokobanBlockedStepProposal('box blocked');
    const boxTargetZ = sokobanBoxTargetZ(state, box, boxNext.index);
    if (sokobanIndexBlockedForMover(state, context, boxNext.index, {
      ignoreBoxId: box.id,
      ignorePlayerId: player.id,
      z: boxTargetZ
    })) {
      return sokobanBlockedStepProposal('box blocked');
    }
    const boxTransition = placementTransitionRecord(box.index, playerNext.dir, boxNext);
    const playerTransition = sokobanPlayerTransition(player.index, actor.dir, playerNext);
    const playerStays = sokobanTileNeedsContinuation(state, player.index) || sokobanTileNeedsContinuation(state, box.index);
    return sokobanStepProposal({
      actor,
      blockedMessage: 'box blocked',
      pushes: 1,
      players: playerStays ? [] : [sokobanStepPiece('player', player.id, playerTransition)],
      boxes: [sokobanStepPiece('box', box.id, boxTransition, { z: boxTargetZ })],
      nextActive: sokobanTileNeedsContinuation(state, boxNext.index)
      ? [{ kind: 'box', id: box.id, index: boxNext.index, dir: boxTransition.dir, canPush: false }]
      : []
    });
  }

  function sokobanPlayerPushBridgeProposal(state, context, actor, player, playerNext, bridgeIndex, bridgeZ = sokobanBridgeZ(state, bridgeIndex)) {
    const bridgeNext = surfaceSuccessor(state, bridgeIndex, playerNext.dir);
    if (!bridgeNext || sokobanTileBlocked(state, bridgeNext.index)) return sokobanBlockedStepProposal('energy bridge blocked');
    const ignoredBeamKeys = sokobanSelfBeamKeysForBridge(context, bridgeIndex);
    const bridgeTargetZ = sokobanBridgeTargetZ(state, bridgeNext.index, { ignoreBridgeIndex: bridgeIndex, ignoreBridgeZ: bridgeZ });
    if (sokobanIndexBlockedForMover(state, context, bridgeNext.index, {
      ignoreBridgeIndex: bridgeIndex,
      ignorePlayerId: player.id,
      ignoredBeamKeys,
      z: bridgeTargetZ
    })) {
      return sokobanBlockedStepProposal('energy bridge blocked');
    }
    const bridgeTransition = placementTransitionRecord(bridgeIndex, playerNext.dir, bridgeNext);
    const playerTransition = sokobanPlayerTransition(player.index, actor.dir, playerNext);
    const playerStays = sokobanTileNeedsContinuation(state, player.index) || sokobanTileNeedsContinuation(state, bridgeIndex);
    return sokobanStepProposal({
      actor,
      blockedMessage: 'energy bridge blocked',
      pushes: 1,
      players: playerStays ? [] : [sokobanStepPiece('player', player.id, playerTransition)],
      bridges: [sokobanStepPiece('energyBridge', bridgeIndex, bridgeTransition, { fromZ: bridgeZ, z: bridgeTargetZ })],
      ignoredOccupantKeys: ignoredBeamKeys,
      nextActive: sokobanTileNeedsContinuation(state, bridgeNext.index)
      ? [{ kind: 'energyBridge', id: bridgeIndex, index: bridgeNext.index, dir: bridgeTransition.dir, canPush: false, z: bridgeTargetZ, fromZ: bridgeTargetZ }]
      : []
    });
  }

  function sokobanPlayerPushBeamProposal(state, context, actor, player, playerNext, beam) {
    const translation = sokobanTranslateBeamGroupStep(state, context, beam, playerNext.dir, {
      seedIndex: playerNext.index,
      ignorePlayerId: player.id
    });
    if (!translation.ok) return sokobanBlockedStepProposal('energy beam blocked', translation.blockers);
    const playerTransition = sokobanPlayerTransition(player.index, actor.dir, playerNext);
    const playerStays = sokobanTileNeedsContinuation(state, player.index)
    || translation.group.some((item) => sokobanBeamObjectOnIce(state, item));
    const beamItems = translation.steps.map((step) => sokobanStepBeam(step.sourceBeam.id, step.sourceBeam, step));
    const nextIceStep = translation.steps.find((step) => sokobanBeamObjectOnIce(state, step.beam));
    return sokobanStepProposal({
      actor,
      blockedMessage: 'energy beam blocked',
      pushes: 1,
      players: playerStays ? [] : [sokobanStepPiece('player', player.id, playerTransition)],
      beams: beamItems,
      ignoredOccupantKeys: translation.ignoredBeamKeys,
      ignoredBeamTargetLevelKeys: translation.ignoredBeamTargetLevelKeys,
      nextActive: nextIceStep
      ? [{ kind: 'beam', id: nextIceStep.sourceBeam.id, beam: cloneSokobanBeam(nextIceStep.beam), dir: nextIceStep.dir, canPush: false }]
      : []
    });
  }

  function sokobanTileActorStepProposal(state, context, actor, itemKind) {
    const next = surfaceSuccessor(state, actor.index, actor.dir);
    if (!next || sokobanTileBlocked(state, next.index)) return null;
    const transition = placementTransitionRecord(actor.index, actor.dir, next);
    const isBox = itemKind === 'box';
    const isBridge = itemKind === 'energyBridge';
    const box = isBox ? (state.boxes || []).find((entry) => entry.id === actor.id) || actor : null;
    const bridgeSourceZ = isBridge
    ? (Number.isInteger(actor.fromZ) ? actor.fromZ : (Number.isInteger(actor.z) ? actor.z : sokobanBridgeZ(state, actor.index)))
    : null;
    const targetZ = isBox
    ? sokobanBoxTargetZ(state, box, next.index)
    : sokobanBridgeTargetZ(state, next.index, { ignoreBridgeIndex: actor.index, ignoreBridgeZ: bridgeSourceZ });
    const ignoredBridgeBeamKeys = isBridge ? sokobanSelfBeamKeysForBridge(context, actor.index) : [];
    if (sokobanIndexBlockedForMover(state, context, next.index, {
      ignoreBoxId: isBox ? actor.id : null,
      ignoreBridgeIndex: isBridge ? actor.index : null,
      ignoredBeamKeys: ignoredBridgeBeamKeys,
      z: targetZ
    })) {
      return null;
    }
    const item = sokobanStepPiece(itemKind, actor.id != null ? actor.id : actor.index, transition, isBox
      ? { z: targetZ }
      : (isBridge ? { fromZ: bridgeSourceZ, z: targetZ } : {}));
    return sokobanStepProposal({
      actor,
      blockedMessage: itemKind === 'box' ? 'box blocked' : 'energy bridge blocked',
      boxes: isBox ? [item] : [],
      bridges: isBridge ? [item] : [],
      ignoredOccupantKeys: isBridge ? ignoredBridgeBeamKeys : [],
      nextActive: sokobanTileNeedsContinuation(state, next.index)
      ? [{ kind: actor.kind, id: actor.id, index: next.index, dir: transition.dir, canPush: false, z: isBridge ? targetZ : undefined, fromZ: isBridge ? targetZ : undefined }]
      : []
    });
  }

  function sokobanBeamActorStepProposal(state, context, actor) {
    const beam = actor.beam;
    if (!beam) return null;
    const translation = sokobanTranslateBeamGroupStep(state, context, beam, actor.dir, {
      seedIndex: beam.start
    });
    if (!translation.ok) return sokobanBlockedStepProposal('energy beam blocked', translation.blockers);
    const nextIceStep = translation.steps.find((step) => sokobanBeamObjectOnIce(state, step.beam));
    return sokobanStepProposal({
      actor,
      blockedMessage: 'energy beam blocked',
      beams: translation.steps.map((step) => sokobanStepBeam(step.sourceBeam.id, step.sourceBeam, step)),
      ignoredOccupantKeys: translation.ignoredBeamKeys,
      ignoredBeamTargetLevelKeys: translation.ignoredBeamTargetLevelKeys,
      nextActive: nextIceStep
      ? [{ kind: 'beam', id: nextIceStep.sourceBeam.id, beam: cloneSokobanBeam(nextIceStep.beam), dir: nextIceStep.dir, canPush: false }]
      : []
    });
  }

  function sokobanTileNeedsContinuation(state, index) {
    return !!(state.ice instanceof Set && state.ice.has(index));
  }

  function sokobanPlayerTransition(index, dir, next) {
    const transition = placementTransitionRecord(index,dir,next);
    if (next.transport) transition.transport = {...next.transport};
    return transition;
  }

  function sokobanStepPiece(kind, id, transition, options = {}) {
    const clonedTransition = clonePlacementTransition(transition);
    const item = {
      kind,
      id,
      from: transition.from,
      to: transition.to,
      dir: transition.dir,
      path: [transition.to],
      steps: [clonedTransition],
      transition: clonedTransition
    };
    if (Number.isInteger(options.z)) item.z = options.z;
    if (Number.isInteger(options.fromZ)) item.fromZ = options.fromZ;
    return item;
  }

  function sokobanStepBeam(id, fromBeam, step) {
    const toBeam = step.beam ? { ...step.beam, id } : null;
    const transitions = cloneSokobanTransitions(step.transitions);
    return {
      kind: 'beam',
      id,
      from: Array.isArray(step.from) ? step.from.slice() : [],
      to: Array.isArray(step.to) ? step.to.slice() : [],
      fromEndpoints: Array.isArray(step.fromEndpoints) ? step.fromEndpoints.slice() : [],
      fromEndpointZ: Array.isArray(step.fromEndpointZ) ? step.fromEndpointZ.slice() : [],
      toEndpoints: Array.isArray(step.toEndpoints) ? step.toEndpoints.slice() : [],
      toEndpointZ: Array.isArray(step.toEndpointZ) ? step.toEndpointZ.slice() : [],
      transitions,
      steps: [{
        from: Array.isArray(step.from) ? step.from.slice() : [],
        to: Array.isArray(step.to) ? step.to.slice() : [],
        fromEndpoints: Array.isArray(step.fromEndpoints) ? step.fromEndpoints.slice() : [],
        fromEndpointZ: Array.isArray(step.fromEndpointZ) ? step.fromEndpointZ.slice() : [],
        toEndpoints: Array.isArray(step.toEndpoints) ? step.toEndpoints.slice() : [],
        toEndpointZ: Array.isArray(step.toEndpointZ) ? step.toEndpointZ.slice() : [],
        transitions,
        dir: step.dir,
        beam: cloneSokobanBeam(toBeam)
      }],
      fromBeam: cloneSokobanBeam(fromBeam),
      toBeam: cloneSokobanBeam(toBeam)
    };
  }

  function sokobanStepProposal(options) {
    const actor = options.actor;
    const proposal = {
      actor,
      actorKey: sokobanActorMoveKey(actor),
      blockedMessage: options.blockedMessage || sokobanBlockedMessageForActor(actor),
      pushes: Math.max(0, Number(options.pushes) || 0),
      players: options.players || [],
      boxes: options.boxes || [],
      bridges: options.bridges || [],
      beams: options.beams || [],
      ignoredOccupantKeys: uniqueSokobanKeys(options.ignoredOccupantKeys),
      ignoredBeamTargetLevelKeys: uniqueSokobanKeys(options.ignoredBeamTargetLevelKeys),
      blockers: cloneSokobanBlockers(options.blockers),
      nextActive: options.nextActive || []
    };
    proposal.movingKeys = sokobanProposalMovingKeys(proposal);
    proposal.fromIndices = sokobanProposalFromIndices(proposal);
    proposal.toIndices = sokobanProposalToIndices(proposal);
    return proposal;
  }

  function sokobanBlockedStepProposal(message, blockers = []) {
    return { blocked: true, message, blockers: cloneSokobanBlockers(blockers) };
  }

  function sokobanBeamOccupantKey(beam) {
    return beam && beam.id ? `beam:${beam.id}` : '';
  }

  function sokobanSelfBeamKeysForBridge(context, bridgeIndex) {
    if (!context || !Number.isInteger(bridgeIndex)) return [];
    return (context.beams || [])
    .filter((beam) => Array.isArray(beam.endpoints) && beam.endpoints.includes(bridgeIndex))
    .map(sokobanBeamOccupantKey)
    .filter(Boolean);
  }

  function sokobanSelfBeamKeysForBridgeSet(context, bridgeIndices) {
    const keys = [];
    (bridgeIndices || []).forEach((index) => {
      keys.push(...sokobanSelfBeamKeysForBridge(context, index));
    });
    return uniqueSokobanKeys(keys);
  }

  function uniqueSokobanKeys(values) {
    const result = [];
    const seen = new Set();
    (values || []).forEach((value) => {
      if (!value || seen.has(value)) return;
      seen.add(value);
      result.push(value);
    });
    return result;
  }

  function cloneSokobanBlockers(blockers) {
    return sokobanUniqueBlockers(blockers).map((blocker) => ({ ...blocker }));
  }

  function sokobanUniqueBlockers(blockers) {
    const result = [];
    const seen = new Set();
    (blockers || []).forEach((blocker) => {
      if (!blocker || typeof blocker !== 'object') return;
      const kind = blocker.kind || 'tile';
      const index = Number.isInteger(blocker.index) ? blocker.index : null;
      const dir = Number.isInteger(blocker.dir) ? blocker.dir : null;
      const z = Number.isInteger(blocker.z) ? blocker.z : '';
      const reason = blocker.reason || '';
      const key = `${kind}:${index}:${dir}:${z}:${reason}`;
      if (seen.has(key)) return;
      seen.add(key);
      const clone = { kind, reason };
      if (Number.isInteger(index)) clone.index = index;
      if (Number.isInteger(dir)) clone.dir = dir;
      if (Number.isInteger(blocker.z)) clone.z = blocker.z;
      result.push(clone);
    });
    return result;
  }

  function sokobanProposalMovingKeys(proposal) {
    const keys = [];
    (proposal.players || []).forEach((item) => keys.push(`player:${item.id}`));
    (proposal.boxes || []).forEach((item) => keys.push(`box:${item.id}`));
    (proposal.bridges || []).forEach((item) => keys.push(sokobanBridgeOccupantKey(item.id != null ? item.id : item.from, item.fromZ)));
    (proposal.beams || []).forEach((item) => {
      keys.push(`beam:${item.id}`);
      (item.fromEndpoints || []).forEach((index, offset) => keys.push(sokobanBridgeOccupantKey(index, (item.fromEndpointZ || [])[offset])));
    });
    return Array.from(new Set(keys));
  }

  function sokobanProposalFromIndices(proposal) {
    const indices = [];
    (proposal.players || []).forEach((item) => indices.push(item.from));
    (proposal.boxes || []).forEach((item) => indices.push(item.from));
    (proposal.bridges || []).forEach((item) => indices.push(item.from));
    (proposal.beams || []).forEach((item) => indices.push(...(item.from || [])));
    return uniqueSokobanIndices(indices);
  }

  function sokobanProposalToIndices(proposal) {
    const indices = [];
    (proposal.players || []).forEach((item) => indices.push(item.to));
    (proposal.boxes || []).forEach((item) => indices.push(item.to));
    (proposal.bridges || []).forEach((item) => indices.push(item.to));
    (proposal.beams || []).forEach((item) => indices.push(...(item.to || [])));
    return uniqueSokobanIndices(indices);
  }

  function sokobanAcceptedStepProposals(state, context, proposals, activeInfo) {
    let candidates = proposals.slice();
    let changed = true;
    while (changed) {
      changed = false;
      const vacatingKeys = sokobanVacatingKeys(candidates);
      const duplicateKeys = sokobanDuplicateMovingKeys(candidates);
      const collidedKeys = sokobanCollidingTargetKeys(state, candidates);
      const blocked = new Set([...duplicateKeys, ...collidedKeys]);
      candidates.forEach((proposal) => {
        if (blocked.has(proposal.actorKey)) return;
        for (const levelKey of sokobanProposalToOccupancyKeys(state, proposal)) {
          const occupants = (activeInfo.occupants && activeInfo.occupants.get(levelKey)) || [];
          if (occupants.some((key) => !proposal.movingKeys.includes(key)
            && !proposal.ignoredOccupantKeys.includes(key)
            && !sokobanProposalIgnoresOccupantAtTarget(proposal, key, levelKey)
            && !vacatingKeys.has(key))) {
            blocked.add(proposal.actorKey);
          return;
        }
      }
    });
      if (blocked.size) {
        candidates = candidates.filter((proposal) => !blocked.has(proposal.actorKey));
        changed = true;
      }
    }
    return candidates;
  }

  function sokobanVacatingKeys(proposals) {
    const keys = new Set();
    proposals.forEach((proposal) => {
      proposal.movingKeys.forEach((key) => keys.add(key));
    });
    return keys;
  }

  function sokobanProposalIgnoresOccupantAtTarget(proposal, occupantKey, levelKey) {
    return !!(proposal
      && typeof occupantKey === 'string'
      && occupantKey.startsWith('beam:')
      && Array.isArray(proposal.ignoredBeamTargetLevelKeys)
      && proposal.ignoredBeamTargetLevelKeys.includes(levelKey));
  }

  function sokobanDuplicateMovingKeys(proposals) {
    const seen = new Map();
    const duplicates = new Set();
    proposals.forEach((proposal) => {
      proposal.movingKeys.forEach((key) => {
        if (seen.has(key)) {
          duplicates.add(seen.get(key));
          duplicates.add(proposal.actorKey);
        } else {
          seen.set(key, proposal.actorKey);
        }
      });
    });
    return duplicates;
  }

  function sokobanCollidingTargetKeys(state, proposals) {
    const targets = new Map();
    const collided = new Set();
    proposals.forEach((proposal) => {
      sokobanProposalToOccupancyKeys(state, proposal).forEach((levelKey) => {
        const list = targets.get(levelKey) || [];
        list.push(proposal.actorKey);
        targets.set(levelKey, list);
      });
    });
    targets.forEach((list) => {
      const unique = Array.from(new Set(list));
      if (unique.length > 1) unique.forEach((key) => collided.add(key));
    });
    return collided;
  }

  function sokobanProposalToOccupancyKeys(state, proposal) {
    const keys = [];
    const add = (index, z) => {
      if (Number.isInteger(index)) keys.push(sokobanLevelKey(index, z));
    };
    (proposal.players || []).forEach((item) => add(item.to, SOKOBAN_SURFACE_Z));
    (proposal.boxes || []).forEach((item) => {
      const z = Number.isInteger(item.z)
      ? item.z
      : (sokobanTileIsSea(state, item.to) ? SOKOBAN_UNDERWATER_Z : SOKOBAN_SURFACE_Z);
      add(item.to, z);
    });
    (proposal.bridges || []).forEach((item) => {
      const z = Number.isInteger(item.z) ? item.z : sokobanBridgeZ(state, item.to);
      add(item.to, z);
    });
    (proposal.beams || []).forEach((item) => {
      if (item.toBeam) {
        const z = sokobanBeamZ(state, item.toBeam);
        const footprint = Array.isArray(item.toBeam.footprint) ? item.toBeam.footprint : item.to || [];
        footprint.forEach((index) => add(index, z));
      } else {
        const endpointZ = Array.isArray(item.toEndpointZ) ? item.toEndpointZ : [];
        (item.toEndpoints || []).forEach((index, endpointIndex) => {
          const z = Number.isInteger(endpointZ[endpointIndex]) ? endpointZ[endpointIndex] : sokobanBridgeZ(state, index);
          add(index, z);
        });
      }
    });
    return Array.from(new Set(keys));
  }

  function sokobanStepEventFromProposals(session, proposals) {
    const event = {
      kind: 'sokobanStep',
      dir: session.dir,
      stepIndex: session.stepIndex,
      players: [],
      boxes: [],
      bridges: [],
      beams: [],
      moves: [],
      pushes: proposals.reduce((sum, proposal) => sum + proposal.pushes, 0),
      nextActive: []
    };
    proposals.forEach((proposal) => {
      event.players.push(...proposal.players);
      event.boxes.push(...proposal.boxes);
      event.bridges.push(...proposal.bridges);
      event.beams.push(...proposal.beams);
      event.nextActive.push(...proposal.nextActive);
    });
    event.players.forEach((item) => addSokobanDebugMove(event.moves, item.transition || firstSokobanItemTransition(item)));
    event.boxes.forEach((item) => addSokobanDebugMove(event.moves, item.transition || firstSokobanItemTransition(item)));
    event.bridges.forEach((item) => addSokobanDebugMove(event.moves, item.transition || firstSokobanItemTransition(item)));
    event.beams.forEach((item) => {
      (item.transitions || []).forEach((transition) => addSokobanDebugMove(event.moves, transition, { alpha: 0.7 }));
    });
    return event;
  }

  function applySokobanSessionStep(session, event) {
    if (!session) return;
    session.active = Array.isArray(event && event.nextActive) ? clonePlain(event.nextActive) : [];
    session.stepIndex = Math.max(0, Number(session.stepIndex) || 0) + 1;
    session.lastBlockedMessage = '';
  }

  function sokobanBlockedMessageForActor(actor) {
    if (!actor) return 'move blocked';
    if (actor.kind === 'box') return 'box blocked';
    if (actor.kind === 'energyBridge') return 'energy bridge blocked';
    if (actor.kind === 'beam') return 'energy beam blocked';
    return 'player blocked';
  }

  function normalizeTileSet(entries, preset, removed) {
    const values = entries instanceof Set ? Array.from(entries) : entries;
    const tiles = Array.isArray(values) ? values : [];
    const result = new Set();
    tiles.forEach((entry) => {
      const tile = normalizeImportedTileRef(entry, preset.rows, preset.cols);
      if (!tile) return;
      const tileIndex = indexOf(tile.row, tile.col, preset.cols);
      if (!removed.has(tileIndex)) result.add(tileIndex);
    });
    return result;
  }

  function createEmptySokobanDecorations() {
    return SOKOBAN_DECORATION_FIELDS.reduce((decorations, field) => {
      decorations[field] = new Set();
      return decorations;
    }, {});
  }

  function sokobanFieldKeys(field) {
    if (field === 'players') return ['players', 'player', 'sokobanPlayers', 'sokobanPlayer'];
    if (field === 'boxes') return ['boxes', 'box', 'sokobanBoxes', 'sokobanBox'];
    if (field === 'targets') return ['targets', 'target', 'goals', 'goal', 'sokobanTargets', 'sokobanGoals'];
    if (field === 'exits') return ['exits', 'exit', 'sokobanExits', 'sokobanExit'];
    if (field === 'sea') return ['sea', 'water', 'ocean', 'sokobanSea', 'sokobanWater'];
    if (field === 'walls') return ['walls', 'wall', 'sokobanWalls', 'sokobanWall'];
    if (field === 'ice') return ['ice', 'icyGround', 'icy', 'sokobanIce'];
    if (field === 'energyBridges') return ['energyBridges', 'energyBridge', 'bridges', 'bridge', 'sokobanEnergyBridges'];
    return [field];
  }

  function firstSokobanFieldValue(source, field) {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return undefined;
    for (const key of sokobanFieldKeys(field)) {
      if (Object.prototype.hasOwnProperty.call(source, key)) return source[key];
    }
    return undefined;
  }

  function normalizeSokobanTileSet(entries, preset, removed) {
    if (typeof entries === 'string') {
      return normalizeTileSet(parseCompactTileList(entries, preset.rows, preset.cols), preset, removed);
    }
    return normalizeTileSet(entries, preset, removed);
  }

  function normalizeSokobanDecorations(value, preset, removed) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const decorations = createEmptySokobanDecorations();
    SOKOBAN_DECORATION_FIELDS.forEach((field) => {
      // Preserve invalid exit placements so setup validation can report them.
      decorations[field] = normalizeSokobanTileSet(firstSokobanFieldValue(source, field), preset, field === 'exits' ? new Set() : removed);
    });
    const bridgeState = normalizeStatusSokobanEnergyBridges(firstSokobanFieldValue(source, 'energyBridges'), preset, removed, decorations.sea);
    decorations.energyBridges = bridgeState.energyBridges;
    decorations.energyBridgeZ = bridgeState.energyBridgeZ;
    decorations.energyBridgeLevelKeys = bridgeState.energyBridgeLevelKeys;
    normalizeSokobanDecorationCoexistence(decorations);
    return decorations;
  }

  function normalizeSokobanDecorationCoexistence(decorations) {
    if (!decorations || typeof decorations !== 'object') return decorations;
    SOKOBAN_DECORATION_FIELDS.forEach((field) => {
      if (!(decorations[field] instanceof Set)) decorations[field] = new Set(decorations[field] || []);
    });
    if (!(decorations.energyBridgeZ instanceof Map)) decorations.energyBridgeZ = cloneSokobanBridgeZMap(decorations.energyBridgeZ, decorations.energyBridges);
    if (!(decorations.energyBridgeLevelKeys instanceof Set)) {
      decorations.energyBridgeLevelKeys = sokobanBridgeLevelKeys(decorations);
    }
    const removeBridgeIndex = (index) => {
      decorations.energyBridges.delete(index);
      decorations.energyBridgeZ.delete(index);
      Array.from(decorations.energyBridgeLevelKeys).forEach((key) => {
        const entry = parseSokobanLevelKey(key);
        if (entry && entry.index === index) decorations.energyBridgeLevelKeys.delete(key);
      });
    };
    decorations.walls.forEach((index) => {
      SOKOBAN_DECORATION_FIELDS.forEach((field) => {
        if (field !== 'walls' && field !== 'energyBridges' && field !== 'exits') decorations[field].delete(index);
      });
      removeBridgeIndex(index);
    });
    decorations.sea.forEach((index) => {
      decorations.players.delete(index);
      decorations.ice.delete(index);
    });
    decorations.players.forEach((index) => {
      decorations.boxes.delete(index);
      decorations.sea.delete(index);
      removeBridgeIndex(index);
    });
    decorations.ice.forEach((index) => {
      decorations.sea.delete(index);
    });
    return decorations;
  }

  function normalizeSokobanSetup(preset, removed) {
    const decorations = normalizeSokobanDecorations(preset && preset.sokoban, preset, removed);
    const players = actorsFromSokobanSet(decorations.players, 'player');
    const boxes = actorsFromSokobanSet(decorations.boxes, 'box');
    const bridgeState = {
      sea: decorations.sea,
      energyBridges: decorations.energyBridges,
      energyBridgeZ: decorations.energyBridgeZ,
      energyBridgeLevelKeys: decorations.energyBridgeLevelKeys
    };
    const energyBridgeLevelKeys = sokobanBridgeLevelKeys(bridgeState);
    return {
      players,
      boxes,
      nextPlayerId: players.reduce((max, player) => Math.max(max, player.id + 1), 1),
      nextBoxId: boxes.reduce((max, box) => Math.max(max, box.id + 1), 1),
      targets: decorations.targets,
      exits: decorations.exits,
      walls: decorations.walls,
      sea: decorations.sea,
      ice: decorations.ice,
      energyBridges: sokobanBridgeIndexSetFromLevelKeys(energyBridgeLevelKeys),
      energyBridgeZ: sokobanBridgeZMapFromLevelKeys(bridgeState, energyBridgeLevelKeys),
      energyBridgeLevelKeys
    };
  }

  function actorsFromSokobanSet(set, kind) {
    return Array.from(set instanceof Set ? set : [])
    .sort((a, b) => a - b)
    .map((index, offset) => ({ id: offset + 1, index, kind }));
  }

  function sokobanTileSetEntries(set, cols) {
    return Array.from(set instanceof Set ? set : [])
    .sort((a, b) => a - b)
    .map((index) => ({ index, ...rowCol(index, cols) }));
  }

  function sokobanDecorationsToTileRefs(decorations, cols) {
    const result = {};
    SOKOBAN_DECORATION_FIELDS.forEach((field) => {
      const entries = field === 'energyBridges'
      ? sokobanBridgeEntriesForDecorationExport(decorations, cols)
      : sokobanTileSetEntries(decorations && decorations[field], cols)
      .map((tile) => ({ row: tile.row, col: tile.col }));
      if (entries.length) result[field] = entries;
    });
    return result;
  }

  function sokobanBridgeEntriesForDecorationExport(decorations, cols) {
    const state = decorations || {};
    const counts = new Map();
    sokobanBridgeEntries(state).forEach((entry) => {
      counts.set(entry.index, (counts.get(entry.index) || 0) + 1);
    });
    const explicitZ = state.energyBridgeZ instanceof Map ? state.energyBridgeZ : new Map();
    const sea = state.sea instanceof Set ? state.sea : new Set(state.sea || []);
    return sokobanBridgeEntries(state).map((entry) => {
      const pos = rowCol(entry.index, cols);
      const exported = { row: pos.row, col: pos.col };
      const defaultZ = sea.has(entry.index) ? SOKOBAN_UNDERWATER_Z : SOKOBAN_SURFACE_Z;
      if ((counts.get(entry.index) || 0) > 1 || explicitZ.has(entry.index) || entry.z !== defaultZ) {
        exported.z = entry.z;
      }
      return exported;
    });
  }

  function sokobanDecorationHasEntries(decorations) {
    return SOKOBAN_DECORATION_FIELDS.some((field) => decorations && decorations[field] instanceof Set && decorations[field].size);
  }

  function sokobanActorAt(state, index) {
    if (!state || !Array.isArray(state.players)) return null;
    return state.players.find((player) => player.index === index) || null;
  }

  function sokobanBoxAt(state, index) {
    if (!state || !Array.isArray(state.boxes)) return null;
    return state.boxes.find((box) => box.index === index) || null;
  }

  function sokobanTileBlocked(state, index) {
    return !validBoardIndex(state, index)
    || state.removed.has(index)
    || (state.walls instanceof Set && state.walls.has(index));
  }

  function sokobanTileIsSea(state, index) {
    return !!(state && state.sea instanceof Set && state.sea.has(index));
  }

  function sokobanCargoZ(state, index) {
    return sokobanBridgeZ(state, index);
  }

  function normalizeSokobanStoredZ(value) {
    return Number(value) === SOKOBAN_UNDERWATER_Z ? SOKOBAN_UNDERWATER_Z : SOKOBAN_SURFACE_Z;
  }

  function sokobanExplicitBridgeZ(state, index) {
    const map = state && state.energyBridgeZ;
    if (map instanceof Map && map.has(index)) return normalizeSokobanStoredZ(map.get(index));
    if (map && typeof map === 'object' && !Array.isArray(map) && Object.prototype.hasOwnProperty.call(map, index)) {
      return normalizeSokobanStoredZ(map[index]);
    }
    return null;
  }

  function sokobanBridgeZ(state, index) {
    const levels = sokobanBridgeZLevelsAt(state, index);
    if (levels.includes(SOKOBAN_SURFACE_Z)) return SOKOBAN_SURFACE_Z;
    if (levels.includes(SOKOBAN_UNDERWATER_Z)) return SOKOBAN_UNDERWATER_Z;
    return sokobanLegacyBridgeZ(state, index);
  }

  function sokobanBridgeTargetZ(state, index, options = {}) {
    if (!sokobanTileIsSea(state, index)) return SOKOBAN_SURFACE_Z;
    return sokobanSeaSurfaceSupported(state, index, options)
    ? SOKOBAN_SURFACE_Z
    : SOKOBAN_UNDERWATER_Z;
  }

  function sokobanBoxZ(state, box) {
    if (box && Number.isInteger(box.z)) return box.z === SOKOBAN_UNDERWATER_Z ? SOKOBAN_UNDERWATER_Z : SOKOBAN_SURFACE_Z;
    const index = box && Number.isInteger(box.index) ? box.index : box;
    if (!sokobanTileIsSea(state, index)) return SOKOBAN_SURFACE_Z;
    return sokobanSeaSurfaceSupported(state, index, {
      ignoreBoxId: box && box.id,
      skipBeams: true
    }) ? SOKOBAN_SURFACE_Z : SOKOBAN_UNDERWATER_Z;
  }

  function sokobanBoxTargetZ(state, box, index) {
    if (!sokobanTileIsSea(state, index)) return SOKOBAN_SURFACE_Z;
    return sokobanSeaSurfaceSupported(state, index, { ignoreBoxId: box && box.id })
    ? SOKOBAN_SURFACE_Z
    : SOKOBAN_UNDERWATER_Z;
  }

  function sokobanBeamZ(state, beam) {
    if (beam && Number.isInteger(beam.z)) return beam.z;
    if (beam && Array.isArray(beam.endpoints) && beam.endpoints.length
      && beam.endpoints.every((index) => sokobanTileIsSea(state, index))) {
      return SOKOBAN_UNDERWATER_Z;
  }
  return SOKOBAN_SURFACE_Z;
}

  function sokobanLevelKey(index, z) {
    return `${index}:${Number.isInteger(z) ? z : SOKOBAN_SURFACE_Z}`;
  }

  function parseSokobanLevelKey(key) {
    if (typeof key !== 'string') return null;
    const parts = key.split(':');
    if (parts.length !== 2) return null;
    const index = Number(parts[0]);
    const z = normalizeSokobanStoredZ(parts[1]);
    if (!Number.isInteger(index)) return null;
    return { index, z };
  }

  function sokobanLegacyBridgeZ(state, index) {
    const explicitZ = sokobanExplicitBridgeZ(state, index);
    if (Number.isInteger(explicitZ)) return explicitZ;
    return sokobanTileIsSea(state, index) ? SOKOBAN_UNDERWATER_Z : SOKOBAN_SURFACE_Z;
  }

  function sokobanBridgeLevelKeys(state) {
    const result = new Set();
    if (state && state.energyBridgeLevelKeys instanceof Set) {
      state.energyBridgeLevelKeys.forEach((key) => {
        const entry = parseSokobanLevelKey(key);
        if (entry) result.add(sokobanLevelKey(entry.index, entry.z));
      });
      return result;
    }
    (state && state.energyBridges instanceof Set ? state.energyBridges : new Set(state && state.energyBridges || [])).forEach((index) => {
      if (Number.isInteger(index)) result.add(sokobanLevelKey(index, sokobanLegacyBridgeZ(state, index)));
    });
    return result;
  }

  function sokobanBridgeEntries(state) {
    return Array.from(sokobanBridgeLevelKeys(state))
    .map(parseSokobanLevelKey)
    .filter(Boolean)
    .sort((left, right) => left.index - right.index || left.z - right.z);
  }

  function sokobanBridgeIndexSetFromLevelKeys(levelKeys) {
    const result = new Set();
    (levelKeys instanceof Set ? levelKeys : new Set(levelKeys || [])).forEach((key) => {
      const entry = parseSokobanLevelKey(key);
      if (entry) result.add(entry.index);
    });
    return result;
  }

  function sokobanBridgeZLevelsAt(state, index) {
    return sokobanBridgeEntries(state)
    .filter((entry) => entry.index === index)
    .map((entry) => entry.z)
    .sort((left, right) => right - left);
  }

  function sokobanHasBridgeAtLevel(state, index, z) {
    return sokobanBridgeLevelKeys(state).has(sokobanLevelKey(index, z));
  }

  function sokobanBridgeZMapFromLevelKeys(state, levelKeys) {
    const byIndex = new Map();
    (levelKeys instanceof Set ? levelKeys : new Set(levelKeys || [])).forEach((key) => {
      const entry = parseSokobanLevelKey(key);
      if (!entry) return;
      const levels = byIndex.get(entry.index) || [];
      levels.push(entry.z);
      byIndex.set(entry.index, levels);
    });
    const result = new Map();
    byIndex.forEach((levels, index) => {
      const z = levels.includes(SOKOBAN_SURFACE_Z) ? SOKOBAN_SURFACE_Z : SOKOBAN_UNDERWATER_Z;
      const defaultZ = sokobanTileIsSea(state, index) ? SOKOBAN_UNDERWATER_Z : SOKOBAN_SURFACE_Z;
      if (z !== defaultZ || levels.length > 1) result.set(index, z);
    });
    return result;
  }

  function syncSokobanBridgeState(state) {
    if (!state) return state;
    const levelKeys = sokobanBridgeLevelKeys(state);
    state.energyBridgeLevelKeys = levelKeys;
    state.energyBridges = sokobanBridgeIndexSetFromLevelKeys(levelKeys);
    state.energyBridgeZ = sokobanBridgeZMapFromLevelKeys(state, levelKeys);
    return state;
  }

  function cloneSokobanBridgeZMap(source, bridgeSet = null) {
    const result = new Map();
    const allowed = bridgeSet instanceof Set ? bridgeSet : new Set(bridgeSet || []);
    const keep = (index) => !allowed.size || allowed.has(index);
    const add = (index, z) => {
      const numericIndex = Number(index);
      if (!Number.isInteger(numericIndex) || !keep(numericIndex)) return;
      result.set(numericIndex, normalizeSokobanStoredZ(z));
    };
    if (source instanceof Map) {
      source.forEach((z, index) => add(index, z));
    } else if (source && typeof source === 'object' && !Array.isArray(source)) {
      Object.entries(source).forEach(([index, z]) => add(index, z));
    }
    return result;
  }

  function setSokobanBridgeZ(state, index, z) {
    if (!state || !Number.isInteger(index)) return;
    addSokobanBridgeLevel(state, index, z);
  }

  function addSokobanBridgeLevel(state, index, z) {
    if (!state || !Number.isInteger(index)) return;
    const levelKeys = sokobanBridgeLevelKeys(state);
    levelKeys.add(sokobanLevelKey(index, normalizeSokobanStoredZ(z)));
    state.energyBridgeLevelKeys = levelKeys;
    syncSokobanBridgeState(state);
  }

  function removeSokobanBridgeLevel(state, index, z) {
    if (!state || !Number.isInteger(index)) return;
    const levelKeys = sokobanBridgeLevelKeys(state);
    if (Number.isInteger(z)) {
      levelKeys.delete(sokobanLevelKey(index, z));
    } else {
      Array.from(levelKeys).forEach((key) => {
        const entry = parseSokobanLevelKey(key);
        if (entry && entry.index === index) levelKeys.delete(key);
      });
    }
    state.energyBridgeLevelKeys = levelKeys;
    syncSokobanBridgeState(state);
  }

  function sokobanSeaSurfaceSupported(state, index, options = {}) {
    if (!sokobanTileIsSea(state, index)) return false;
    if ((state && state.boxes || []).some((box) => {
      if (box.index !== index || box.id === options.ignoreBoxId) return false;
      if (Number.isInteger(box.z)) return sokobanBoxZ(state, box) === SOKOBAN_UNDERWATER_Z;
      return true;
    })) return true;
      if (sokobanBridgeEntries(state).some((entry) => (
        entry.index === index
        && entry.z === SOKOBAN_UNDERWATER_Z
        && !(index === options.ignoreBridgeIndex
          && (!Number.isInteger(options.ignoreBridgeZ) || options.ignoreBridgeZ === entry.z))
        ))) return true;
        if (options.skipBeams) return false;
      return sokobanEnergyBeamObjects(state).some((beam) => (
        sokobanBeamZ(state, beam) === SOKOBAN_UNDERWATER_Z
        && Array.isArray(beam.footprint)
        && beam.footprint.includes(index)
        ));
    }

  function sokobanSeaTileSupported(state, index) {
    return sokobanSeaSurfaceSupported(state, index);
  }

  function sokobanPlayerTileBlocked(state, index) {
    return sokobanTileBlocked(state, index)
    || (sokobanTileIsSea(state, index) && !sokobanSeaTileSupported(state, index));
  }

  function sokobanBoxAtLevel(state, index, z) {
    return (state && state.boxes || []).find((box) => box.index === index && sokobanBoxZ(state, box) === z) || null;
  }

  function sokobanActorAtLevel(state, index, z) {
    if (z !== SOKOBAN_SURFACE_Z) return null;
    return sokobanActorAt(state, index);
  }

  function sokobanEnergyBeamObjects(state) {
    if (!isSokobanGame(state)) return [];
    const bridgeLevelSet = sokobanBridgeLevelKeys(state);
    const bridges = sokobanBridgeEntries(state);
    const beams = [];
    const seen = new Set();
    const usedDirections = new Set();
    bridges.forEach((entry) => {
      const start = entry.index;
      const z = entry.z;
      if (!sokobanEnergyBridgeEndpointOpen(state, start, z)) return;
      directionsForPreset(state.preset).forEach((dir) => {
        if (usedDirections.has(sokobanEnergyBridgeDirectionKey(start, dir, z))) return;
        const route = sokobanEnergyBridgeRoute(state, start, dir, bridgeLevelSet, z);
        if (!route) return;
        const key = sokobanEnergyBeamKey(route);
        if (seen.has(key)) return;
        seen.add(key);
        sokobanMarkEnergyBeamRouteDirections(state, route, usedDirections);
        const path = [route.start].concat(route.interior, route.end);
        beams.push({
          id: `beam:${key}`,
          start: route.start,
          end: route.end,
          endpoints: [route.start, route.end],
          interior: route.interior.slice(),
          path,
          footprint: uniqueSokobanIndices(path),
          z: route.z,
          dir: route.dir,
          endDir: route.endDir,
          route: {
            kind: 'axis',
            start: route.start,
            end: route.end,
            directions: route.transitions.map((transition) => transition.outDir),
            transitions: route.transitions
          }
        });
      });
    });
    return beams;
  }

  function sokobanEnergyBridgeDirectionKey(index, dir, z = SOKOBAN_SURFACE_Z) {
    return `${index}:${dir}:${Number.isInteger(z) ? z : SOKOBAN_SURFACE_Z}`;
  }

  function sokobanMarkEnergyBeamRouteDirections(state, route, usedDirections) {
    if (!route || !(usedDirections instanceof Set)) return;
    usedDirections.add(sokobanEnergyBridgeDirectionKey(route.start, route.dir, route.z));
    if (Number.isInteger(route.end) && Number.isInteger(route.endDir)) {
      usedDirections.add(sokobanEnergyBridgeDirectionKey(route.end, oppositeDir(state.preset, route.endDir), route.z));
    }
  }

  function sokobanEnergyBridgeRoute(state, startIndex, initialDir, bridgeLevelSet, z = sokobanBridgeZ(state, startIndex)) {
    let index = startIndex;
    let dir = initialDir;
    const interior = [];
    const transitions = [];
    const seen = new Set([`${index}:${dir}`]);
    for (let guard = 0; guard < EVENT_GUARD; guard += 1) {
      const next = surfaceSuccessor(state, index, dir);
      if (!next) return null;
      const transition = placementTransitionRecord(index, dir, next);
      if (bridgeLevelSet instanceof Set && bridgeLevelSet.has(sokobanLevelKey(next.index, z))) {
        if (!sokobanEnergyBridgeEndpointOpen(state, next.index, z)) return null;
        transitions.push(transition);
        return {
          start: startIndex,
          end: next.index,
          z,
          dir: initialDir,
          endDir: next.dir,
          interior,
          transitions
        };
      }
      if (sokobanEnergyBridgeGapBlocked(state, next.index, z)) return null;
      transitions.push(transition);
      interior.push(next.index);
      index = next.index;
      dir = next.dir;
      const stateKey = `${index}:${dir}`;
      if (seen.has(stateKey)) return null;
      seen.add(stateKey);
    }
    return null;
  }

  function sokobanEnergyBridgeEndpointOpen(state, index, z = sokobanBridgeZ(state, index)) {
    return !sokobanTileBlocked(state, index)
    && !sokobanBoxAtLevel(state, index, z)
    && !sokobanActorAtLevel(state, index, z);
  }

  function sokobanEnergyBridgeEndpointBlockers(state, index, z = sokobanBridgeZ(state, index)) {
    const blockers = sokobanTileBlockers(state, index);
    const box = sokobanBoxAtLevel(state, index, z);
    if (box) blockers.push(sokobanTileBlocker(index, 'box', z));
    const player = sokobanActorAtLevel(state, index, z);
    if (player) blockers.push(sokobanTileBlocker(index, 'player', z));
    return cloneSokobanBlockers(blockers);
  }

  function sokobanEnergyBridgeGapBlocked(state, index, z = SOKOBAN_SURFACE_Z) {
    return sokobanTileBlocked(state, index)
    || (z === SOKOBAN_UNDERWATER_Z && !sokobanTileIsSea(state, index))
    || sokobanBoxAtLevel(state, index, z)
    || sokobanActorAtLevel(state, index, z)
    || sokobanHasBridgeAtLevel(state, index, z);
  }

  function sokobanEnergyBridgeGapBlockers(state, index, z = SOKOBAN_SURFACE_Z) {
    const blockers = sokobanTileBlockers(state, index);
    if (z === SOKOBAN_UNDERWATER_Z && !sokobanTileIsSea(state, index)) {
      blockers.push(sokobanTileBlocker(index, 'land', z));
    }
    const box = sokobanBoxAtLevel(state, index, z);
    if (box) blockers.push(sokobanTileBlocker(index, 'box', z));
    const player = sokobanActorAtLevel(state, index, z);
    if (player) blockers.push(sokobanTileBlocker(index, 'player', z));
    if (sokobanHasBridgeAtLevel(state, index, z)) {
      blockers.push(sokobanTileBlocker(index, 'energyBridge', z));
    }
    return cloneSokobanBlockers(blockers);
  }

  function sokobanEnergyBeamKey(route) {
    const path = [route.start].concat(route.interior, route.end);
    const forward = path.join('>');
    const reverse = path.slice().reverse().join('>');
    return `${Number.isInteger(route.z) ? route.z : SOKOBAN_SURFACE_Z}:${forward <= reverse ? forward : reverse}`;
  }

  function sokobanNumberListKey(values) {
    return Array.from(values || [])
    .slice()
    .sort((a, b) => a - b)
    .join(',');
  }

  function uniqueSokobanIndices(values) {
    const result = [];
    const seen = new Set();
    (values || []).forEach((value) => {
      if (!Number.isInteger(value) || seen.has(value)) return;
      seen.add(value);
      result.push(value);
    });
    return result;
  }

  function sokobanMovementContext(state) {
    const boxesByIndex = new Map();
    const boxesByLevelKey = new Map();
    const boxesById = new Map();
    let boxesOverlap = false;
    (state.boxes || []).forEach((box) => {
      const key = sokobanLevelKey(box.index, sokobanBoxZ(state, box));
      if (boxesByLevelKey.has(key)) boxesOverlap = true;
      boxesByIndex.set(box.index, box);
      boxesByLevelKey.set(key, box);
      boxesById.set(box.id, box);
    });
    const playersByIndex = new Map();
    const playersById = new Map();
    let playersOverlap = false;
    (state.players || []).forEach((player) => {
      if (playersByIndex.has(player.index)) playersOverlap = true;
      playersByIndex.set(player.index, player);
      playersById.set(player.id, player);
    });
    const beams = sokobanEnergyBeamObjects(state);
    const beamInteriorMap = new Map();
    const beamFootprintMap = new Map();
    const beamInteriorLevelMap = new Map();
    const beamFootprintLevelMap = new Map();
    const activeBridgeIndices = new Set();
    const activeBridgeLevelKeys = new Set();
    const allBridgeLevelKeys = new Set();
    sokobanBridgeEntries(state).forEach((entry) => {
      allBridgeLevelKeys.add(sokobanLevelKey(entry.index, entry.z));
    });
    beams.forEach((beam) => {
      const z = sokobanBeamZ(state, beam);
      beam.endpoints.forEach((index) => {
        activeBridgeIndices.add(index);
        activeBridgeLevelKeys.add(sokobanLevelKey(index, z));
      });
      beam.interior.forEach((index) => {
        const entries = beamInteriorMap.get(index) || [];
        entries.push(beam);
        beamInteriorMap.set(index, entries);
        const levelKey = sokobanLevelKey(index, z);
        const levelEntries = beamInteriorLevelMap.get(levelKey) || [];
        levelEntries.push(beam);
        beamInteriorLevelMap.set(levelKey, levelEntries);
      });
      beam.footprint.forEach((index) => {
        const entries = beamFootprintMap.get(index) || [];
        entries.push(beam);
        beamFootprintMap.set(index, entries);
        const levelKey = sokobanLevelKey(index, z);
        const levelEntries = beamFootprintLevelMap.get(levelKey) || [];
        levelEntries.push(beam);
        beamFootprintLevelMap.set(levelKey, levelEntries);
      });
    });
    return {
      boxesByIndex,
      boxesByLevelKey,
      boxesById,
      boxesOverlap,
      playersByIndex,
      playersById,
      playersOverlap,
      beams,
      beamInteriorMap,
      beamFootprintMap,
      beamInteriorLevelMap,
      beamFootprintLevelMap,
      activeBridgeIndices,
      activeBridgeLevelKeys,
      allBridgeIndices: sokobanBridgeIndexSetFromLevelKeys(allBridgeLevelKeys),
      allBridgeLevelKeys
    };
  }

  function sokobanBeamFootprintAt(context, index) {
    return (context && context.beamFootprintMap && context.beamFootprintMap.get(index)) || [];
  }

  function sokobanInteriorBeamsAt(context, index) {
    return (context && context.beamInteriorMap && context.beamInteriorMap.get(index)) || [];
  }

  function sokobanLevelBeamsAt(context, mapName, index, z) {
    return (context && context[mapName] && context[mapName].get(sokobanLevelKey(index, z))) || [];
  }

  function sokobanMovementObjectAt(context, index, z = SOKOBAN_SURFACE_Z) {
    const box = context.boxesByLevelKey.get(sokobanLevelKey(index, z));
    if (box) return { kind: 'box', box };
    const beams = sokobanLevelBeamsAt(context, 'beamInteriorLevelMap', index, z);
    if (beams.length > 1) return { kind: 'beamOverlap', beams };
    if (beams.length === 1) return { kind: 'beam', beam: beams[0] };
    if (context.allBridgeLevelKeys.has(sokobanLevelKey(index, z))) return { kind: 'energyBridge', index, z };
    return null;
  }

  function sokobanIndexBlockedForMover(state, context, index, options = {}) {
    return sokobanIndexBlockersForMover(state, context, index, options).length > 0;
  }

  function sokobanTileBlocker(index, reason, z = null) {
    const blocker = { kind: 'tile', index, reason: reason || 'blocked' };
    if (Number.isInteger(z)) blocker.z = z;
    return blocker;
  }

  function sokobanEdgeBlocker(index, dir, reason) {
    return { kind: 'edge', index, dir, reason: reason || 'blocked' };
  }

  function sokobanTileBlockers(state, index) {
    if (!validBoardIndex(state, index)) return [sokobanTileBlocker(index, 'invalid')];
    if (state.removed instanceof Set && state.removed.has(index)) return [sokobanTileBlocker(index, 'removed')];
    if (state.walls instanceof Set && state.walls.has(index)) return [sokobanTileBlocker(index, 'wall')];
    return [];
  }

  function sokobanDiagnosticSuccessor(state, index, dir) {
    const preset = state.preset;
    const pos = rowCol(index, preset.cols);
    const next = neighbor(pos.row, pos.col, dir, preset);
    let directBlockers = [sokobanEdgeBlocker(index, dir, 'boundary')];
    if (next) {
      const nextIndex = indexOf(next.row, next.col, preset.cols);
      if (state.removed instanceof Set && state.removed.has(nextIndex)) {
        directBlockers = [sokobanTileBlocker(nextIndex, 'removed')];
      } else if (cutEdgeKeySet(preset).has(cutKey(index, nextIndex))) {
        directBlockers = [sokobanEdgeBlocker(index, dir, 'cut')];
      } else {
        return { next: { kind: 'direct', index: nextIndex, dir }, blockers: [] };
      }
    }
    const partner = gluedPartner(preset, index, dir);
    if (!partner) return { next: null, blockers: directBlockers };
    if (state.removed instanceof Set && state.removed.has(partner.index)) {
      return { next: null, blockers: [sokobanTileBlocker(partner.index, 'removed')] };
    }
    return {
      next: {
        kind: 'glued',
        index: partner.index,
        dir: oppositeDir(preset, partner.dir),
        edge: {
          index,
          dir,
          color: partner.color,
          reversed: !!(partner.pair && partner.pair.reversed)
        }
      },
      blockers: []
    };
  }

  function sokobanIndexBlockersForMover(state, context, index, options = {}) {
    const blockers = sokobanTileBlockers(state, index);
    if (blockers.length) return blockers;
    const z = Number.isInteger(options.z) ? options.z : sokobanBridgeZ(state, index);
    if (options.blockAnyBox) {
      const anyBox = (state.boxes || []).find((box) => box.index === index && box.id !== options.ignoreBoxId);
      if (anyBox) blockers.push(sokobanTileBlocker(index, 'box', sokobanBoxZ(state, anyBox)));
    }
    const box = context.boxesByLevelKey.get(sokobanLevelKey(index, z));
    if (box && box.id !== options.ignoreBoxId) blockers.push(sokobanTileBlocker(index, 'box', z));
    const ignoredBeamKeys = new Set(options.ignoredBeamKeys || []);
    const footprints = sokobanLevelBeamsAt(context, 'beamFootprintLevelMap', index, z);
    if (!options.ignoreBeamFootprints && footprints.some((beam) => {
      const beamKey = sokobanBeamOccupantKey(beam);
      if (beam.id === options.ignoreBeamId || ignoredBeamKeys.has(beamKey)) return false;
      return !(Number.isInteger(options.ignoreBeamEndpointIndex) && beam.endpoints.includes(options.ignoreBeamEndpointIndex));
    })) {
      blockers.push(sokobanTileBlocker(index, 'beam', z));
    }
    const ownEndpoints = options.ownBridgeEndpoints || new Set();
    const bridgeAtTarget = options.blockAnyBridge
    ? context.allBridgeIndices.has(index)
    : context.allBridgeLevelKeys.has(sokobanLevelKey(index, z));
    if (bridgeAtTarget && index !== options.ignoreBridgeIndex && !ownEndpoints.has(index)) {
      blockers.push(sokobanTileBlocker(index, 'energyBridge', z));
    }
    if (!options.ignorePlayers) {
      const player = context.playersByIndex.get(index);
      if (player && player.id !== options.ignorePlayerId) blockers.push(sokobanTileBlocker(index, 'player', SOKOBAN_SURFACE_Z));
    }
    return blockers;
  }

  function sokobanBeamRoutePath(beam) {
    if (Array.isArray(beam && beam.path) && beam.path.length) return beam.path.slice();
    return [beam && beam.start]
    .concat(Array.isArray(beam && beam.interior) ? beam.interior : [])
    .concat([beam && beam.end])
    .filter(Number.isInteger);
  }

  function sokobanBeamRouteTransitions(beam, path) {
    const transitions = beam && beam.route && Array.isArray(beam.route.transitions)
    ? beam.route.transitions
    : [];
    return transitions.length === Math.max(0, path.length - 1) ? transitions : null;
  }

  function sokobanAssignBeamMoveDir(directions, queue, position, dir, sides) {
    const normalized = Number.isInteger(dir) ? modulo(dir, sides) : null;
    if (!Number.isInteger(normalized)) return false;
    if (!Number.isInteger(directions[position])) {
      directions[position] = normalized;
      queue.push(position);
      return true;
    }
    return directions[position] === normalized;
  }

  function sokobanTransitionRouteDir(transition, field, fallback) {
    const value = transition && Number.isInteger(transition[field]) ? transition[field] : fallback;
    return Number.isInteger(value) ? value : null;
  }

  function sokobanTransportBeamMoveDir(state, transition, moveDir, reverse = false) {
    const lattice = latticeForPreset(state.preset);
    const sides = lattice.sides;
    const outDir = sokobanTransitionRouteDir(transition, 'outDir', transition && transition.dir);
    const inDir = sokobanTransitionRouteDir(transition, 'dir', outDir);
    if (!Number.isInteger(moveDir) || !Number.isInteger(outDir) || !Number.isInteger(inDir)) return null;
    const fromRouteDir = reverse ? inDir : outDir;
    const toRouteDir = reverse ? outDir : inDir;
    let relative = modulo(moveDir - fromRouteDir, sides);
    if (!Number.isInteger(relative)) return null;
    if (transition && transition.glued && transition.edge && transition.edge.reversed) {
      relative = modulo(-relative, sides);
    }
    return modulo(toRouteDir + relative, sides);
  }

  function sokobanBeamMovementDirections(state, beam, dir, seedIndex) {
    const path = sokobanBeamRoutePath(beam);
    const transitions = sokobanBeamRouteTransitions(beam, path);
    if (!path.length || !transitions) return null;
    const sides = latticeForPreset(state.preset).sides;
    const directions = Array.from({ length: path.length }, () => null);
    const queue = [];
    const seed = Number.isInteger(seedIndex) ? seedIndex : beam.start;
    let seeded = false;
    for (let position = 0; position < path.length; position += 1) {
      if (path[position] !== seed) continue;
      seeded = true;
      if (!sokobanAssignBeamMoveDir(directions, queue, position, dir, sides)) return null;
    }
    if (!seeded && !sokobanAssignBeamMoveDir(directions, queue, 0, dir, sides)) return null;
    while (queue.length) {
      const position = queue.shift();
      const moveDir = directions[position];
      if (position < transitions.length) {
        const nextDir = sokobanTransportBeamMoveDir(state, transitions[position], moveDir, false);
        if (!sokobanAssignBeamMoveDir(directions, queue, position + 1, nextDir, sides)) return null;
      }
      if (position > 0) {
        const previousDir = sokobanTransportBeamMoveDir(state, transitions[position - 1], moveDir, true);
        if (!sokobanAssignBeamMoveDir(directions, queue, position - 1, previousDir, sides)) return null;
      }
    }
    if (directions.some((value) => !Number.isInteger(value))) return null;
    return { path, directions };
  }

  function sokobanTransitionEdgeKey(edge) {
    if (!edge) return '';
    return `${edge.index}:${edge.dir}:${edge.reversed ? 1 : 0}`;
  }

  function sameSokobanPlacementTransition(left, right) {
    return !!(left && right
      && left.from === right.from
      && left.to === right.to
      && left.outDir === right.outDir
      && left.dir === right.dir
      && left.kind === right.kind
      && !!left.glued === !!right.glued
      && sokobanTransitionEdgeKey(left.edge) === sokobanTransitionEdgeKey(right.edge));
  }

  function sokobanTranslateBeamGroupStep(state, context, seedBeam, dir, options = {}) {
    const group = seedBeam ? [seedBeam] : [];
    if (!group.length) return { ok: false, blockers: [] };
    const groupBeamKeys = uniqueSokobanKeys(group.map(sokobanBeamOccupantKey));
    const ignoredBeamKeys = uniqueSokobanKeys(groupBeamKeys.concat(options.ignoredBeamKeys || []));
    const originalEndpoints = new Set();
    group.forEach((beam) => (beam.endpoints || []).forEach((index) => originalEndpoints.add(index)));

    const destination = new Map();
    const destinationSource = new Map();
    const records = new Map();
    const endpointTargetZ = new Map();

    const fail = (blockers) => ({ ok: false, blockers: cloneSokobanBlockers(blockers) });
    const recordMovement = (beam, movement) => {
      for (let position = 0; position < movement.path.length; position += 1) {
        const index = movement.path[position];
        const moveDir = movement.directions[position];
        const diagnostic = sokobanDiagnosticSuccessor(state, index, moveDir);
        if (!diagnostic.next) return cloneSokobanBlockers(diagnostic.blockers);
        const transition = placementTransitionRecord(index, moveDir, diagnostic.next);
        if (records.has(index)) {
          if (!sameSokobanPlacementTransition(records.get(index), transition)) {
            return [sokobanTileBlocker(index, 'movementConflict')];
          }
          continue;
        }
        const existingSource = destinationSource.get(diagnostic.next.index);
        if (Number.isInteger(existingSource) && existingSource !== index) {
          return [sokobanTileBlocker(diagnostic.next.index, 'movementCollision')];
        }
        const beamInteriorPosition = position > 0 && position < movement.path.length - 1;
        if (beamInteriorPosition) {
          const blockers = sokobanTileBlockers(state, diagnostic.next.index);
          if (blockers.length) return blockers;
        } else {
          const targetZ = sokobanBridgeTargetZ(state, diagnostic.next.index, { ignoreBridgeIndex: index, ignoreBridgeZ: sokobanBeamZ(state, beam) });
          const blockers = sokobanIndexBlockersForMover(state, context, diagnostic.next.index, {
            ignoreBeamId: beam.id,
            ignoreBridgeIndex: index,
            ignorePlayerId: options.ignorePlayerId,
            ignoredBeamKeys,
            ownBridgeEndpoints: originalEndpoints,
            z: targetZ,
            ignoreBeamFootprints: true
          });
          if (blockers.length) return blockers;
          endpointTargetZ.set(index, targetZ);
        }
        destination.set(index, diagnostic.next.index);
        destinationSource.set(diagnostic.next.index, index);
        records.set(index, transition);
      }
      return [];
    };
    const processBeam = (beam, seedIndex, seedDir) => {
      const movement = sokobanBeamMovementDirections(state, beam, seedDir, seedIndex);
      if (!movement) return [sokobanTileBlocker(Number.isInteger(seedIndex) ? seedIndex : beam.start, 'beamDirection')];
      const blockers = recordMovement(beam, movement);
      if (blockers.length) return blockers;
      return [];
    };

    const blockers = processBeam(seedBeam, options.seedIndex, dir);
    if (blockers.length) return fail(blockers);

    const endpointSourceZ = new Map();
    group.forEach((beam) => {
      const z = sokobanBeamZ(state, beam);
      (beam.endpoints || []).forEach((index) => endpointSourceZ.set(index, z));
    });
    const nextBridgeLevelKeys = sokobanBridgeLevelKeys(state);
    originalEndpoints.forEach((index) => {
      nextBridgeLevelKeys.delete(sokobanLevelKey(index, endpointSourceZ.get(index)));
    });
    originalEndpoints.forEach((index) => {
      const nextIndex = destination.get(index);
      if (Number.isInteger(nextIndex)) nextBridgeLevelKeys.add(sokobanLevelKey(nextIndex, endpointTargetZ.get(index)));
    });
    const nextState = {
      ...state,
      energyBridgeLevelKeys: nextBridgeLevelKeys
    };
    syncSokobanBridgeState(nextState);

    const steps = [];
    const ignoredBeamTargetLevelKeys = [];
    for (const beam of group) {
      const newStart = destination.get(beam.start);
      const newEnd = destination.get(beam.end);
      const newInterior = (beam.interior || []).map((index) => destination.get(index));
      if (!Number.isInteger(newStart) || !Number.isInteger(newEnd) || newInterior.some((index) => !Number.isInteger(index))) {
        return fail([sokobanTileBlocker(beam.start, 'beamDestination')]);
      }
      const newPath = [newStart].concat(newInterior, [newEnd]);
      const routeBlockers = sokobanTranslatedBeamParallelogramBlockers(nextState, beam, newPath);
      if (routeBlockers.length) return fail(routeBlockers);
      const startZ = endpointTargetZ.get(beam.start);
      const endZ = endpointTargetZ.get(beam.end);
      const finalBeamZ = startZ === endZ ? startZ : null;
      const matched = Number.isInteger(finalBeamZ)
      ? sokobanMatchingBeam(nextState, newStart, newEnd, newInterior, finalBeamZ)
      : null;
      const routeZ = matched
      ? sokobanBeamZ(nextState, matched)
      : (startZ === endZ ? startZ : sokobanBeamZ(state, beam));
      if (matched) {
        matched.footprint.forEach((index) => ignoredBeamTargetLevelKeys.push(sokobanLevelKey(index, routeZ)));
      } else {
        ignoredBeamTargetLevelKeys.push(sokobanLevelKey(newStart, startZ));
        ignoredBeamTargetLevelKeys.push(sokobanLevelKey(newEnd, endZ));
      }
      for (const index of newInterior) {
        const interiorBlockers = sokobanIndexBlockersForMover(state, context, index, {
          ignoreBeamId: beam.id,
          ignorePlayerId: options.ignorePlayerId,
          ignoredBeamKeys,
          ownBridgeEndpoints: originalEndpoints,
          z: routeZ,
          ignoreBeamFootprints: true
        });
        if (interiorBlockers.length) return fail(interiorBlockers);
      }
      const nextFootprint = matched ? matched.footprint.slice() : uniqueSokobanIndices([newStart, newEnd]);
      const nextEndpoints = matched ? matched.endpoints.slice() : [newStart, newEnd];
      const reference = records.get(beam.start) || records.values().next().value;
      steps.push({
        sourceBeam: beam,
        from: beam.footprint.slice(),
        to: nextFootprint,
        fromEndpoints: beam.endpoints.slice(),
        toEndpoints: nextEndpoints,
        fromEndpointZ: [endpointSourceZ.get(beam.start), endpointSourceZ.get(beam.end)],
        toEndpointZ: [startZ, endZ],
        transitions: Array.from(records.values()).filter((transition) => (beam.footprint || []).includes(transition.from)),
        dir: reference ? reference.dir : dir,
        beam: matched,
        energyBridges: nextState.energyBridges,
        energyBridgeLevelKeys: nextState.energyBridgeLevelKeys,
        ignoredBeamTargetLevelKeys: uniqueSokobanKeys(ignoredBeamTargetLevelKeys)
      });
    }
    return {
      ok: true,
      group,
      steps,
      ignoredBeamKeys,
      ignoredBeamTargetLevelKeys: uniqueSokobanKeys(ignoredBeamTargetLevelKeys)
    };
  }

  function sokobanTranslatedBeamParallelogramBlockers(state, beam, path) {
    const transitions = beam && beam.route && Array.isArray(beam.route.transitions) ? beam.route.transitions : [];
    if (transitions.length !== Math.max(0, path.length - 1)) {
      return [sokobanTileBlocker(path[0], 'beamRoute')];
    }
    for (let position = 0; position + 1 < path.length; position += 1) {
      const transition = transitions[position];
      const dir = transition && Number.isInteger(transition.outDir) ? transition.outDir : null;
      if (!Number.isInteger(dir)) return [sokobanTileBlocker(path[position], 'beamRoute')];
      const diagnostic = sokobanDiagnosticSuccessor(state, path[position], dir);
      if (!diagnostic.next) return cloneSokobanBlockers(diagnostic.blockers);
      if (diagnostic.next.index !== path[position + 1]) return [sokobanEdgeBlocker(path[position], dir, 'connection')];
    }
    return [];
  }

  function sokobanTranslateBeamStep(state, context, beam, dir, originalEndpoints, currentBridgeSet, options = {}) {
    const movement = sokobanBeamMovementDirections(state, beam, dir, options.seedIndex);
    if (!movement) return null;
    const destination = new Map();
    const destinationSet = new Set();
    const records = new Map();
    const endpointTargetZ = new Map();
    const ignoredBeamKeys = uniqueSokobanKeys([sokobanBeamOccupantKey(beam)].concat(options.ignoredBeamKeys || []));
    for (let position = 0; position < movement.path.length; position += 1) {
      const index = movement.path[position];
      const moveDir = movement.directions[position];
      const next = surfaceSuccessor(state, index, moveDir);
      if (!next) return null;
      const transition = placementTransitionRecord(index, moveDir, next);
      if (records.has(index)) {
        if (!sameSokobanPlacementTransition(records.get(index), transition)) return null;
        continue;
      }
      if (destinationSet.has(next.index)) return null;
      const beamInteriorPosition = position > 0 && position < movement.path.length - 1;
      if (beamInteriorPosition) {
        if (sokobanTileBlocked(state, next.index)) return null;
      } else {
        const targetZ = sokobanBridgeTargetZ(state, next.index, { ignoreBridgeIndex: index, ignoreBridgeZ: sokobanBeamZ(state, beam) });
        if (sokobanIndexBlockedForMover(state, context, next.index, {
          ignoreBeamId: beam.id,
          ignorePlayers: true,
          ignoredBeamKeys,
          ownBridgeEndpoints: originalEndpoints,
          z: targetZ
        })) {
          return null;
        }
        endpointTargetZ.set(index, targetZ);
      }
      destination.set(index, next.index);
      destinationSet.add(next.index);
      records.set(index, transition);
    }
    const newStart = destination.get(beam.start);
    const newEnd = destination.get(beam.end);
    const newInterior = (beam.interior || []).map((index) => destination.get(index));
    if (!Number.isInteger(newStart) || !Number.isInteger(newEnd) || newInterior.some((index) => !Number.isInteger(index))) {
      return null;
    }
    const sourceZ = sokobanBeamZ(state, beam);
    const newStartZ = Number.isInteger(endpointTargetZ.get(beam.start))
    ? endpointTargetZ.get(beam.start)
    : sokobanBridgeTargetZ(state, newStart, { ignoreBridgeIndex: beam.start, ignoreBridgeZ: sokobanBeamZ(state, beam) });
    const newEndZ = Number.isInteger(endpointTargetZ.get(beam.end))
    ? endpointTargetZ.get(beam.end)
    : sokobanBridgeTargetZ(state, newEnd, { ignoreBridgeIndex: beam.end, ignoreBridgeZ: sokobanBeamZ(state, beam) });
    const nextBridgeLevelKeys = currentBridgeSet
    ? sokobanBridgeLevelKeys({ ...state, energyBridgeLevelKeys: null, energyBridges: currentBridgeSet })
    : sokobanBridgeLevelKeys(state);
    beam.endpoints.forEach((index) => nextBridgeLevelKeys.delete(sokobanLevelKey(index, sourceZ)));
    nextBridgeLevelKeys.add(sokobanLevelKey(newStart, newStartZ));
    nextBridgeLevelKeys.add(sokobanLevelKey(newEnd, newEndZ));
    const nextState = {
      ...state,
      energyBridgeLevelKeys: nextBridgeLevelKeys
    };
    syncSokobanBridgeState(nextState);
    const matched = newStartZ === newEndZ
    ? sokobanMatchingBeam(nextState, newStart, newEnd, newInterior, newStartZ)
    : null;
    const nextFootprint = matched ? matched.footprint.slice() : uniqueSokobanIndices([newStart, newEnd]);
    const nextEndpoints = matched ? matched.endpoints.slice() : [newStart, newEnd];
    const ignoredBeamTargetLevelKeys = [];
    if (matched) {
      const matchedZ = sokobanBeamZ(nextState, matched);
      for (const index of newInterior) {
        if (sokobanIndexBlockedForMover(state, context, index, {
          ignoreBeamId: beam.id,
          ignorePlayers: true,
          ignoredBeamKeys,
          ownBridgeEndpoints: originalEndpoints,
          z: matchedZ,
          ignoreBeamFootprints: true
        })) {
          return null;
        }
        ignoredBeamTargetLevelKeys.push(sokobanLevelKey(index, matchedZ));
      }
    }
    const reference = records.get(beam.start) || records.values().next().value;
    return {
      from: beam.footprint.slice(),
      to: nextFootprint,
      fromEndpoints: beam.endpoints.slice(),
      toEndpoints: nextEndpoints,
      fromEndpointZ: [sourceZ, sourceZ],
      toEndpointZ: [newStartZ, newEndZ],
      transitions: Array.from(records.values()),
      dir: reference ? reference.dir : dir,
      beam: matched,
      energyBridges: nextState.energyBridges,
      energyBridgeLevelKeys: nextState.energyBridgeLevelKeys,
      ignoredBeamTargetLevelKeys: uniqueSokobanKeys(ignoredBeamTargetLevelKeys)
    };
  }

  function sokobanMatchingBeam(state, start, end, interior, z = null) {
    const endpointKey = sokobanNumberListKey([start, end]);
    const interiorKey = sokobanNumberListKey(interior);
    return sokobanEnergyBeamObjects(state).find((beam) => (
      sokobanNumberListKey(beam.endpoints) === endpointKey
      && sokobanNumberListKey(beam.interior) === interiorKey
      && (!Number.isInteger(z) || sokobanBeamZ(state, beam) === z)
      )) || null;
  }

  function sokobanBeamObjectOnIce(state, beam) {
    return !!(state.ice instanceof Set
      && beam
      && Array.isArray(beam.endpoints)
      && beam.endpoints.length === 2
      && beam.endpoints.every((index) => state.ice.has(index)));
  }

  function sokobanSolved(state) {
    if (!isSokobanGame(state)) return false;
    const targets = state.targets || new Set();
    const exits = state.exits || new Set();
    if (!targets.size && !exits.size) return false;
    const covered = new Set(sokobanSurfaceCargoIndices(state));
    const playerTiles = new Set((state.players || []).map((player) => player.index));
    return Array.from(targets).every((index) => covered.has(index))
      && Array.from(exits).every((index) => playerTiles.has(index));
  }

  function sokobanCargoIndices(state) {
    const indices = [];
    (state && state.boxes || []).forEach((box) => {
      if (Number.isInteger(box.index)) indices.push(box.index);
    });
    sokobanBridgeEntries(state).forEach((entry) => indices.push(entry.index));
    return indices;
  }

  function sokobanSurfaceCargoIndices(state) {
    const indices = [];
    (state && state.boxes || []).forEach((box) => {
      if (Number.isInteger(box.index) && sokobanBoxZ(state, box) === SOKOBAN_SURFACE_Z) indices.push(box.index);
    });
    sokobanBridgeEntries(state).forEach((entry) => {
      if (entry.z === SOKOBAN_SURFACE_Z) indices.push(entry.index);
    });
    return indices;
  }

  function sokobanSetupIssue(state) {
    if (!isSokobanGame(state)) return '';
    if (!Array.isArray(state.players) || !state.players.length) return 'add at least one Sokoban player';
    const targets = state.targets || new Set();
    const exits = state.exits || new Set();
    if (!targets.size && !exits.size) return 'add at least one Sokoban target or exit';
    if (targets.size && !sokobanCargoIndices(state).length) return 'add at least one Sokoban box or energy bridge';
    for (const index of exits) {
      if (sokobanTileBlocked(state, index) || sokobanTileIsSea(state, index)) return 'a Sokoban exit is blocked by a wall, sea, or removed tile';
      if (targets.has(index)) return 'Sokoban exits and targets overlap';
    }
    if (exits.size > state.players.length) return 'Sokoban exits outnumber players';
    const playerTiles = new Set();
    for (const player of state.players) {
      if (sokobanPlayerTileBlocked(state, player.index)) return 'a Sokoban player is blocked by a wall, sea, or removed tile';
      if (playerTiles.has(player.index)) return 'Sokoban players overlap';
      playerTiles.add(player.index);
    }
    const boxTiles = new Set();
    for (const box of state.boxes) {
      if (sokobanTileBlocked(state, box.index)) return 'a Sokoban box is blocked by a wall or removed tile';
      const boxLevelKey = sokobanLevelKey(box.index, sokobanBoxZ(state, box));
      if (boxTiles.has(boxLevelKey)) return 'Sokoban boxes overlap';
      if (playerTiles.has(box.index) && sokobanBoxZ(state, box) === SOKOBAN_SURFACE_Z) return 'Sokoban players and boxes overlap';
      boxTiles.add(boxLevelKey);
    }
    for (const entry of sokobanBridgeEntries(state)) {
      if (sokobanTileBlocked(state, entry.index)) return 'a Sokoban energy bridge is blocked by a wall or removed tile';
      if (playerTiles.has(entry.index) && entry.z === SOKOBAN_SURFACE_Z) return 'Sokoban players and energy bridges overlap';
      if ((state.boxes || []).some((box) => box.index === entry.index && sokobanBoxZ(state, box) === entry.z)) {
        return 'Sokoban boxes and energy bridges overlap';
      }
    }
    return '';
  }

  function validBoardIndex(state, index) {
    return Number.isInteger(index) && index >= 0 && index < state.preset.rows * state.preset.cols;
  }

  function applySokobanStepEvent(targetState, event) {
    if (!isSokobanGame(targetState) || !event) return;
    (event.players || []).forEach((item) => {
      const player = (targetState.players || []).find((entry) => entry.id === item.id);
      if (player && Number.isInteger(item.to)) {
        if (targetState.preset.gluedEdges?.length) {
          item.orientationBefore = cloneBoxOrientation(player.orientation);
          const steps = item.steps?.length ? item.steps : [item.transition];
          const orientation = steps.reduce((before, transition) =>
            boxOrientationAcrossTransition(before, transition, targetState.preset), item.orientationBefore);
          if (boxOrientationIsIdentity(orientation)) delete player.orientation;
          else player.orientation = orientation;
        }
        player.index = item.to;
      }
    });
    (event.boxes || []).forEach((item) => {
      const box = (targetState.boxes || []).find((entry) => entry.id === item.id);
      if (box && Number.isInteger(item.to)) {
        box.index = item.to;
        box.z = Number.isInteger(item.z)
        ? item.z
        : (sokobanTileIsSea(targetState, item.to) ? SOKOBAN_UNDERWATER_Z : SOKOBAN_SURFACE_Z);
      }
    });
    if (!(targetState.energyBridges instanceof Set)) targetState.energyBridges = new Set(targetState.energyBridges || []);
    const bridgeMoves = [];
    (event.bridges || []).forEach((item) => {
      if (Number.isInteger(item.from) && Number.isInteger(item.to)) {
        bridgeMoves.push({ from: item.from, to: item.to, fromZ: item.fromZ, z: item.z });
      }
    });
    (event.beams || []).forEach((item) => {
      const fromEndpoints = Array.isArray(item.fromEndpoints) ? item.fromEndpoints : [];
      const fromEndpointZ = Array.isArray(item.fromEndpointZ) ? item.fromEndpointZ : [];
      const toEndpoints = Array.isArray(item.toEndpoints) ? item.toEndpoints : [];
      const toEndpointZ = Array.isArray(item.toEndpointZ) ? item.toEndpointZ : [];
      const beamZ = item.toBeam && Number.isInteger(item.toBeam.z) ? item.toBeam.z : null;
      const fromBeamZ = item.fromBeam && Number.isInteger(item.fromBeam.z) ? item.fromBeam.z : null;
      for (let index = 0; index < Math.min(fromEndpoints.length, toEndpoints.length); index += 1) {
        if (Number.isInteger(fromEndpoints[index]) && Number.isInteger(toEndpoints[index])) {
          const endpointZ = Number.isInteger(beamZ) ? beamZ : toEndpointZ[index];
          const sourceZ = Number.isInteger(fromBeamZ) ? fromBeamZ : fromEndpointZ[index];
          bridgeMoves.push({ from: fromEndpoints[index], to: toEndpoints[index], fromZ: sourceZ, z: endpointZ });
        }
      }
    });
    bridgeMoves.forEach((move) => {
      removeSokobanBridgeLevel(targetState, move.from, move.fromZ);
    });
    bridgeMoves.forEach((move) => {
      const targetZ = Number.isInteger(move.z)
      ? move.z
      : sokobanBridgeTargetZ(targetState, move.to, { ignoreBridgeIndex: move.to });
      addSokobanBridgeLevel(targetState, move.to, targetZ);
    });
    if (event.pushes) {
      targetState.pushes = Math.max(0, Number(targetState.pushes) || 0) + Math.max(0, Number(event.pushes) || 0);
    }
    if (event.message) targetState.debugMessage = event.message;
  }

  function surfaceSuccessor(state, index, dir) {
    const preset = state.preset;
    const direct = directNeighborIndex(state, index, dir);
    if (direct != null) return { kind: 'direct', index: direct, dir };
    const partner = gluedPartner(preset, index, dir);
    if (!partner || is2048BlockedIndex(state, partner.index)) return null;
    return {
      kind: 'glued',
      index: partner.index,
      dir: oppositeDir(preset, partner.dir),
      edge: {
        index,
        dir,
        color: partner.color,
        reversed: !!(partner.pair && partner.pair.reversed)
      },
      transport: {
        sourceDir: dir,
        destinationDir: partner.dir,
        sourceArrowReversed: partner.fromFirst ? glueFirstArrowReversed(partner.pair) : glueSecondArrowReversed(partner.pair),
        destinationArrowReversed: partner.fromFirst ? glueSecondArrowReversed(partner.pair) : glueFirstArrowReversed(partner.pair)
      }
    };
  }

  function directNeighborIndex(state, index, dir) {
    const preset = state.preset;
    const pos = rowCol(index, preset.cols);
    const next = neighbor(pos.row, pos.col, dir, preset);
    if (!next) return null;
    const nextIndex = indexOf(next.row, next.col, preset.cols);
    if (is2048BlockedIndex(state, nextIndex)) return null;
    if (cutEdgeKeySet(preset).has(cutKey(index, nextIndex))) return null;
    return nextIndex;
  }

  function gluedPartner(preset, index, dir) {
    const key = `${index}:${dir}`;
    for (const pair of preset.gluedEdges) {
      const first = normalizeBoundaryEdge(pair.first, preset.cols);
      const second = normalizeBoundaryEdge(pair.second, preset.cols);
      if (`${first.index}:${first.dir}` === key) return { ...second, color: glueColor(pair), pair, fromFirst: true };
      if (`${second.index}:${second.dir}` === key) return { ...first, color: glueColor(pair), pair, fromFirst: false };
    }
    return null;
  }

  function emptySokobanIndices(state) {
    const occupied = new Set((state.players || []).map((actor) => actor.index));
    (state.boxes || []).forEach((actor) => {
      if (sokobanBoxZ(state, actor) === SOKOBAN_SURFACE_Z) occupied.add(actor.index);
    });
    (state.energyBridges || new Set()).forEach((index) => {
      if (sokobanBridgeZ(state, index) === SOKOBAN_SURFACE_Z) occupied.add(index);
    });
    sokobanEnergyBeamObjects(state).forEach((beam) => {
      if (sokobanBeamZ(state, beam) === SOKOBAN_SURFACE_Z) {
        beam.footprint.forEach((index) => occupied.add(index));
      }
    });
    const total = state.preset.rows * state.preset.cols;
    const empty = [];
    for (let index = 0; index < total; index += 1) {
      if (!sokobanPlayerTileBlocked(state, index) && !occupied.has(index)) empty.push(index);
    }
    return empty;
  }

  function isSokobanGame(state) {
    return !!state && state.gameMode === GAME_MODES.SOKOBAN;
  }

  function is2048Game(state) {
    return !state || !state.gameMode || state.gameMode === GAME_MODES.NUMBER_2048;
  }

  function parseCompactSize(value) {
    if (value == null || value === '') return null;
    if (Array.isArray(value) && value.length >= 2) {
      return { rows: Number(value[0]), cols: Number(value[1]) };
    }
    if (value && typeof value === 'object') {
      return { rows: Number(value.rows), cols: Number(value.cols) };
    }
    const match = String(value).trim().match(/^(\d+)\s*x\s*(\d+)$/i);
    if (!match) throw new Error(`Invalid compact size "${value}". Use "rowsxcols".`);
    return { rows: Number(match[1]), cols: Number(match[2]) };
  }

  function importedPresetValues(payload, source, keys, kind, preset) {
    const results = [];
    const backgroundSpace = payload.backgroundSpace && typeof payload.backgroundSpace === 'object'
    ? payload.backgroundSpace
    : null;
    [source, payload, backgroundSpace].filter(Boolean).forEach((container) => {
      keys.forEach((key) => {
        if (!Object.prototype.hasOwnProperty.call(container, key)) return;
        const value = container[key];
        if (Array.isArray(value)) {
          results.push(...value);
        } else if (typeof value === 'string') {
          results.push(...parseCompactPresetList(value, kind, preset));
        }
      });
    });
    return results;
  }

  function parseCompactPresetList(value, kind, preset) {
    if (kind === 'tiles') return parseCompactTileList(value, preset.rows, preset.cols);
    if (kind === 'holes') return parseCompactTileList(value, preset.rows, preset.cols, { top: true });
    if (kind === 'cuts') return parseCompactCutList(value, preset);
    if (kind === 'glue') return parseCompactGlueList(value, preset);
    return [];
  }

  function parseCompactTileList(value, rows, cols, options = {}) {
    const text = String(value || '').trim();
    if (!text) return [];
    if (options.top && text.toLowerCase() === 'top') return connectFourTopRowHoles(cols);
    const tiles = [];
    splitCompactList(text).forEach((entry) => {
      const rect = entry.match(/^rect\(([^,]+),([^)]+)\)$/i);
      if (rect) {
        expandTileCoordinates(parseCompactRange(rect[1]), parseCompactRange(rect[2]), rows, cols).forEach((tile) => tiles.push(tile));
        return;
      }
      const parts = entry.split(',').map((part) => part.trim());
      if (parts.length !== 2) throw new Error(`Invalid tile ref "${entry}". Use row,col.`);
      expandTileCoordinates(parseCompactRange(parts[0]), parseCompactRange(parts[1]), rows, cols).forEach((tile) => tiles.push(tile));
    });
    return tiles;
  }

  function parseCompactCutList(value, preset) {
    const cuts = [];
    splitCompactList(value).forEach((entry) => {
      const sides = entry.split('=').map((part) => part.trim());
      if (sides.length !== 2) throw new Error(`Invalid cut "${entry}". Use row,col=row,col.`);
      const left = parseCompactTileList(sides[0], preset.rows, preset.cols);
      const right = parseCompactTileList(sides[1], preset.rows, preset.cols);
      if (left.length !== right.length) throw new Error(`Cut "${entry}" has mismatched ranges.`);
      left.forEach((tile, index) => cuts.push({ left: tile, right: right[index] }));
    });
    return cuts;
  }

  function parseCompactGlueList(value, preset) {
    const glued = [];
    let autoGroup = 0;
    splitCompactList(value).forEach((entry) => {
      const match = entry.match(/^(?:g(\d+)(~[01]{0,2})?:)?(.+)$/i);
      if (!match) throw new Error(`Invalid glue "${entry}".`);
      const group = match[1] == null ? autoGroup : Number(match[1]);
      const flags = match[2] || '';
      const body = match[3].trim();
      const sides = body.split('=').map((part) => part.trim());
      if (sides.length !== 2) throw new Error(`Invalid glue "${entry}". Use edge=edge.`);
      const first = parseCompactBoundaryList(sides[0], preset);
      const second = parseCompactBoundaryList(sides[1], preset);
      if (first.length !== second.length) throw new Error(`Glue "${entry}" has mismatched ranges.`);
      first.forEach((edge, index) => {
        const pair = { group, first: edge, second: second[index] };
        if (flags) {
          pair.reversed = true;
          if (flags.length >= 2) pair.firstArrowReversed = flags[1] === '1';
          if (flags.length >= 3) pair.secondArrowReversed = flags[2] === '1';
        }
        glued.push(pair);
      });
      autoGroup += 1;
    });
    return glued;
  }

  function parseCompactBoundaryList(value, preset) {
    const parts = String(value || '').split(',').map((part) => part.trim());
    if (parts.length !== 3) throw new Error(`Invalid boundary edge "${value}". Use row,col,dir.`);
    const rows = parseCompactRange(parts[0]);
    const cols = parseCompactRange(parts[1]);
    const dir = normalizeImportedDir(parts[2], preset);
    if (!Number.isInteger(dir)) throw new Error(`Invalid boundary direction "${parts[2]}".`);
    return expandBoundaryCoordinates(rows, cols, dir, preset.rows, preset.cols);
  }

  function splitCompactList(value) {
    return String(value || '')
    .split(/[;\n]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  }

  function parseCompactRange(value) {
    const text = String(value || '').trim();
    const range = text.match(/^(-?\d+)\s*\.\.\s*(-?\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      const step = start <= end ? 1 : -1;
      const values = [];
      for (let current = start; step > 0 ? current <= end : current >= end; current += step) values.push(current);
        return values;
    }
    if (/^-?\d+$/.test(text)) return [Number(text)];
    throw new Error(`Invalid range "${value}".`);
  }

  function expandTileCoordinates(rowValues, colValues, rows, cols) {
    const tiles = [];
    rowValues.forEach((row) => {
      colValues.forEach((col) => {
        assertCompactTileInBounds(row, col, rows, cols);
        tiles.push({ row, col });
      });
    });
    return tiles;
  }

  function expandBoundaryCoordinates(rowValues, colValues, dir, rows, cols) {
    const edges = [];
    if (rowValues.length > 1 && colValues.length > 1) {
      if (rowValues.length !== colValues.length) {
        throw new Error('Boundary row and column ranges must have the same length when both vary.');
      }
      rowValues.forEach((row, index) => {
        const col = colValues[index];
        assertCompactTileInBounds(row, col, rows, cols);
        edges.push({ row, col, dir });
      });
      return edges;
    }
    rowValues.forEach((row) => {
      colValues.forEach((col) => {
        assertCompactTileInBounds(row, col, rows, cols);
        edges.push({ row, col, dir });
      });
    });
    return edges;
  }

  function assertCompactTileInBounds(row, col, rows, cols) {
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 1 || row > rows || col < 1 || col > cols) {
      throw new Error(`Tile ${row},${col} is outside the ${rows}x${cols} board.`);
    }
  }

  function normalizeImportedLattice(value) {
    const key = String(value || '').trim().toLowerCase();
    if (key === 'hex' || key === 'hexagon' || key === 'hexagonal') return 'hexagonal';
    if (key === 'square' || key === 'grid') return 'square';
    if (LATTICES[key]) return key;
    throw new Error('imported lattice must be square or hexagonal');
  }

  function normalizeImportedBoardSize(value, label) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < MIN_IMPORTED_BOARD || number > MAX_IMPORTED_BOARD) {
      throw new Error(`imported ${label} must be between ${MIN_IMPORTED_BOARD} and ${MAX_IMPORTED_BOARD}`);
    }
    return number;
  }

  function normalizeImportedRemovedTiles(entries, rows, cols) {
    const seen = new Set();
    const tiles = [];
    entries.forEach((entry) => {
      const tile = normalizeImportedTileRef(entry, rows, cols);
      if (!tile) return;
      const key = indexOf(tile.row, tile.col, cols);
      if (seen.has(key)) return;
      seen.add(key);
      tiles.push(tile);
    });
    return tiles.sort((a, b) => indexOf(a.row, a.col, cols) - indexOf(b.row, b.col, cols));
  }

  function normalizeImportedCutEdges(entries, preset) {
    const seen = new Set();
    const cuts = [];
    entries.forEach((entry) => {
      const cut = normalizeImportedCutEdge(entry, preset);
      if (!cut) return;
      const key = cutKey(indexOf(cut.left.row, cut.left.col, preset.cols), indexOf(cut.right.row, cut.right.col, preset.cols));
      if (seen.has(key)) return;
      seen.add(key);
      cuts.push(cut);
    });
    return cuts;
  }

  function normalizeImportedCutEdge(entry, preset) {
    let leftValue = null;
    let rightValue = null;
    if (Array.isArray(entry) && entry.length >= 2) {
      [leftValue, rightValue] = entry;
    } else if (entry && typeof entry === 'object') {
      leftValue = firstPresentValue(entry, ['left', 'a', 'from', 'first']);
      rightValue = firstPresentValue(entry, ['right', 'b', 'to', 'second']);
    }
    const left = normalizeImportedTileRef(leftValue, preset.rows, preset.cols);
    const right = normalizeImportedTileRef(rightValue, preset.rows, preset.cols);
    if (!left || !right) return null;
    if (indexOf(left.row, left.col, preset.cols) === indexOf(right.row, right.col, preset.cols)) return null;
    if (!areDirectNeighborTiles(left, right, preset)) return null;
    return { left, right };
  }

  function normalizeImportedGluedEdges(entries, preset) {
    const seen = new Set();
    const glued = [];
    entries.forEach((entry) => {
      const pair = normalizeImportedGluePair(entry, preset);
      if (!pair) return;
      const first = boundaryEdgeKey(pair.first, preset.cols);
      const second = boundaryEdgeKey(pair.second, preset.cols);
      const key = first < second ? `${first}|${second}` : `${second}|${first}`;
      if (seen.has(key)) return;
      seen.add(key);
      glued.push(pair);
    });
    return glued;
  }

  function normalizeImportedGluePair(entry, preset) {
    let firstValue = null;
    let secondValue = null;
    if (Array.isArray(entry) && entry.length >= 2) {
      [firstValue, secondValue] = entry;
    } else if (entry && typeof entry === 'object') {
      firstValue = firstPresentValue(entry, ['first', 'left', 'a', 'from']);
      secondValue = firstPresentValue(entry, ['second', 'right', 'b', 'to']);
    }
    const first = normalizeImportedBoundaryEdge(firstValue, preset);
    const second = normalizeImportedBoundaryEdge(secondValue, preset);
    if (!first || !second) return null;
    const orientation = entry && typeof entry === 'object' ? String(entry.orientation || '').toLowerCase() : '';
    return {
      group: normalizeImportedGroup(entry && entry.group),
      reversed: !!(entry && entry.reversed) || orientation === 'reversed',
      firstArrowReversed: entry && Object.prototype.hasOwnProperty.call(entry, 'firstArrowReversed')
      ? !!entry.firstArrowReversed
      : !!(entry && entry.reversed),
      secondArrowReversed: entry && Object.prototype.hasOwnProperty.call(entry, 'secondArrowReversed')
      ? !!entry.secondArrowReversed
      : true,
      first,
      second
    };
  }

  function normalizeImportedBoundaryEdge(value, preset) {
    if (!value || typeof value !== 'object') return null;
    const tile = normalizeImportedTileRef(value, preset.rows, preset.cols);
    if (!tile) return null;
    const dirValue = value.dir != null ? value.dir : value.edge;
    const dir = normalizeImportedDir(dirValue, preset);
    if (!Number.isInteger(dir)) return null;
    return { row: tile.row, col: tile.col, dir };
  }

  function normalizeImportedTileRef(value, rows, cols) {
    if (Number.isInteger(Number(value))) return tileRefFromIndex(Number(value), rows, cols);
    if (typeof value === 'string') {
      const match = value.trim().match(/^\(?\s*(-?\d+)\s*,\s*(-?\d+)\s*\)?$/);
      if (match) {
        const row = Number(match[1]);
        const col = Number(match[2]);
        if (Number.isInteger(row) && Number.isInteger(col) && row >= 1 && row <= rows && col >= 1 && col <= cols) {
          return { row, col };
        }
      }
      return null;
    }
    if (Array.isArray(value) && value.length >= 2) {
      const row = Number(value[0]);
      const col = Number(value[1]);
      if (Number.isInteger(row) && Number.isInteger(col) && row >= 1 && row <= rows && col >= 1 && col <= cols) {
        return { row, col };
      }
      return null;
    }
    if (!value || typeof value !== 'object') return null;
    const nested = firstPresentValue(value, ['tile', 'point', 'coord', 'coordinate', 'at', 'position']);
    if (nested != null) {
      const tile = normalizeImportedTileRef(nested, rows, cols);
      if (tile) return tile;
    }
    const row = Number(value.row);
    const col = Number(value.col);
    if (Number.isInteger(row) && Number.isInteger(col) && row >= 1 && row <= rows && col >= 1 && col <= cols) {
      return { row, col };
    }
    if (Number.isInteger(Number(value.index))) return tileRefFromIndex(Number(value.index), rows, cols);
    return null;
  }

  function tileRefFromIndex(index, rows, cols) {
    if (!Number.isInteger(index) || index < 0 || index >= rows * cols) return null;
    return rowCol(index, cols);
  }

  function normalizeImportedDir(value, preset) {
    const lattice = latticeForPreset(preset);
    if (typeof value === 'string') {
      const normalized = value.trim().toUpperCase();
      const named = lattice.dirNames.findIndex((name) => name === normalized);
      if (named >= 0) return named;
      if (!/^-?\d+$/.test(normalized)) return null;
    }
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    return modulo(Math.trunc(number), lattice.sides);
  }

  function normalizeImportedGroup(value) {
    const number = Number(value);
    return Number.isInteger(number) && number >= 0 ? number : null;
  }

  function areDirectNeighborTiles(left, right, preset) {
    return directionsForPreset(preset).some((dir) => {
      const next = neighbor(left.row, left.col, dir, preset);
      return next && next.row === right.row && next.col === right.col;
    });
  }

  function firstPresentValue(source, keys) {
    if (!source || typeof source !== 'object') return undefined;
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(source, key)) return source[key];
    }
    return undefined;
  }

  function latticeForPreset(preset) {
    return LATTICES[(preset && preset.lattice) || 'square'] || LATTICES.square;
  }

  function directionsForPreset(preset) {
    const lattice = latticeForPreset(preset);
    return Array.from({ length: lattice.sides }, (_, index) => index);
  }

  function oppositeDir(preset, dir) {
    const lattice = latticeForPreset(preset);
    return lattice.opposite[modulo(dir, lattice.sides)];
  }

  function clonePreset(source) {
    return {
      ...source,
      lattice: source.lattice || 'square',
      removedTiles: (source.removedTiles || []).map((tile) => ({ ...tile })),
      cutEdges: (source.cutEdges || []).map((edge) => ({
        left: { ...edge.left },
        right: { ...edge.right }
      })),
      connectFourHoles: (source.connectFourHoles || []).map((tile) => ({ ...tile })),
      gluedEdges: (source.gluedEdges || []).map(cloneGluePair),
      wrappedView: source.wrappedView ? { ...source.wrappedView } : undefined,
      wrappedCoverFit: source.wrappedCoverFit === 'glued' ? 'glued' : undefined,
      pieceSets: source.pieceSets ? clonePlain(source.pieceSets) : undefined,
      pieces: Array.isArray(source.pieces) ? source.pieces.map((piece) => ({ ...piece })) : undefined,
      chineseCheckersPlayers: Array.isArray(source.chineseCheckersPlayers) ? source.chineseCheckersPlayers.slice() : undefined,
      chineseCheckersCamps: source.chineseCheckersCamps ? clonePlain(source.chineseCheckersCamps) : undefined,
      sokoban: source.sokoban ? clonePlain(source.sokoban) : undefined,
      billiards: source.billiards ? clonePlain(source.billiards) : undefined,
      hex: source.hex ? clonePlain(source.hex) : undefined,
      lianliankan: source.lianliankan ? clonePlain(source.lianliankan) : undefined
    };
  }

  function cloneGluePair(pair) {
    return {
      ...pair,
      first: { ...pair.first },
      second: { ...pair.second }
    };
  }

  function initialRemovedSet(preset) {
    const removedTiles = preset && Array.isArray(preset.removedTiles) ? preset.removedTiles : [];
    return new Set(removedTiles.map((tile) => indexOf(tile.row, tile.col, preset.cols)));
  }

  function squarePoints(x, y, radius) {
    return [
      { x: x - radius, y: y - radius },
      { x: x + radius, y: y - radius },
      { x: x + radius, y: y + radius },
      { x: x - radius, y: y + radius }
      ];
  }

  function hexPoints(x, y, radius, lattice) {
    return lattice.vertexAngles.map((angle) => ({
      x: x + Math.cos(angle) * radius,
      y: y + Math.sin(angle) * radius
    }));
  }

  function tilePoints(x, y, radius, lattice) {
    return lattice && lattice.shape === 'hex'
    ? hexPoints(x, y, radius, lattice)
    : squarePoints(x, y, radius);
  }

  function neighbor(row, col, dir, preset) {
    const lattice = latticeForPreset(preset);
    if (lattice.shape === 'hex') return hexNeighbor(row, col, dir, preset.rows, preset.cols);
    const nextRow = row + OFFSETS[dir][0];
    const nextCol = col + OFFSETS[dir][1];
    if (nextRow < 1 || nextRow > preset.rows || nextCol < 1 || nextCol > preset.cols) return null;
    return { row: nextRow, col: nextCol };
  }

  function hexNeighbor(row, col, dir, rows, cols) {
    const axial = offsetToAxial(row - 1, col - 1);
    const delta = HEX_AXIAL_DELTAS[dir];
    if (!delta) return null;
    const nextQ = axial.q + delta[0];
    const nextR = axial.r + delta[1];
    const nextRow = nextR;
    const nextCol = nextQ + Math.floor(nextR / 2);
    if (nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols) return null;
    return { row: nextRow + 1, col: nextCol + 1 };
  }

  function offsetToAxial(row, col) {
    return {
      q: col - Math.floor(row / 2),
      r: row
    };
  }

  function normalizeBoundaryEdge(edge, cols) {
    return {
      row: edge.row,
      col: edge.col,
      dir: edge.dir,
      index: indexOf(edge.row, edge.col, cols)
    };
  }

  function gluedEdgeKeySet(preset) {
    const keys = new Set();
    (preset && Array.isArray(preset.gluedEdges) ? preset.gluedEdges : []).forEach((pair) => {
      keys.add(boundaryEdgeKey(pair.first, preset.cols));
      keys.add(boundaryEdgeKey(pair.second, preset.cols));
    });
    return keys;
  }

  function cutEdgeKeySet(preset) {
    const keys = new Set();
    (preset && Array.isArray(preset.cutEdges) ? preset.cutEdges : []).forEach((edge) => {
      keys.add(cutKey(indexOf(edge.left.row, edge.left.col, preset.cols), indexOf(edge.right.row, edge.right.col, preset.cols)));
    });
    return keys;
  }

  function boundaryEdgeKey(edge, cols) {
    return `${indexOf(edge.row, edge.col, cols)}:${edge.dir}`;
  }

  function cutKey(left, right) {
    return left < right ? `${left}:${right}` : `${right}:${left}`;
  }

  function glueFirstArrowReversed(pair) {
    if (Object.prototype.hasOwnProperty.call(pair, 'firstArrowReversed')) return !!pair.firstArrowReversed;
    return !!pair.reversed;
  }

  function glueSecondArrowReversed(pair) {
    if (Object.prototype.hasOwnProperty.call(pair, 'secondArrowReversed')) return !!pair.secondArrowReversed;
    return true;
  }

  function glueColor(pair) {
    return GLUE_COLORS[((pair.group || 0) % GLUE_COLORS.length + GLUE_COLORS.length) % GLUE_COLORS.length];
  }

  function indexOf(row, col, cols) {
    return (row - 1) * cols + (col - 1);
  }

  function rowCol(index, cols) {
    return {
      row: Math.floor(index / cols) + 1,
      col: (index % cols) + 1
    };
  }

  function dirVector(dir, length, lattice = LATTICES.square) {
    const angle = lattice.angles[modulo(dir, lattice.sides)] || 0;
    return {
      x: Math.cos(angle) * length,
      y: Math.sin(angle) * length
    };
  }

  function modulo(value, size) {
    return ((value % size) + size) % size;
  }

  function toRadians(degrees) {
    return degrees * Math.PI / 180;
  }

  function createSokobanState(preset) {
    // The setup adapter supplies a materialized preset. Standalone callers
    // can obtain one with normalizeSokobanPreset.
    const removed = initialRemovedSet(preset);
    const setup = normalizeSokobanSetup(preset, removed);
    return {
      gameMode: GAME_MODES.SOKOBAN,
      preset,
      phase: 'setup',
      removed,
      boxes: setup.boxes,
      newBoxIds: new Set(),
      nextBoxId: setup.nextBoxId,
      score: 0,
      players: setup.players,
      nextPlayerId: setup.nextPlayerId,
      targets: setup.targets,
      exits: setup.exits,
      walls: setup.walls,
      sea: setup.sea,
      ice: setup.ice,
      energyBridges: setup.energyBridges,
      energyBridgeZ: setup.energyBridgeZ,
      energyBridgeLevelKeys: setup.energyBridgeLevelKeys,
      moves: 0,
      pushes: 0,
      round: 0,
      winner: '',
      winningLine: [],
      resultDismissed: false,
      ending: '',
      debugMessage: ''
    };
  }

  function beginSokobanGame(preset) {
    const state = createSokobanState(clonePreset(preset));
    state.phase = 'ready';
    return state;
  }

  function cloneSokobanState(source) {
    return {
      gameMode: GAME_MODES.SOKOBAN,
      ...(source.playerSokobanLevelId ? { playerSokobanLevelId: source.playerSokobanLevelId } : {}),
      preset: source.preset,
      phase: source.phase,
      removed: new Set(source.removed),
      boxes: (source.boxes || []).map((box) => {
        const clone = { id: box.id, index: box.index };
        if (Number.isInteger(box.z)) clone.z = box.z;
        return clone;
      }),
      newBoxIds: new Set(),
      nextBoxId: source.nextBoxId || 1,
      score: 0,
      players: (source.players || []).map((player) => ({ id: player.id, index: player.index, ...(!boxOrientationIsIdentity(player.orientation) ? {orientation:cloneBoxOrientation(player.orientation)} : {}) })),
      nextPlayerId: source.nextPlayerId || 1,
      targets: new Set(source.targets || []),
      exits: new Set(source.exits || []),
      walls: new Set(source.walls || []),
      sea: new Set(source.sea || []),
      ice: new Set(source.ice || []),
      energyBridges: new Set(source.energyBridges || []),
      energyBridgeZ: cloneSokobanBridgeZMap(source.energyBridgeZ, source.energyBridges),
      energyBridgeLevelKeys: sokobanBridgeLevelKeys(source),
      moves: Math.max(0, Number(source.moves) || Number(source.round) || 0),
      pushes: Math.max(0, Number(source.pushes) || 0),
      winner: source.winner === 'solved' ? 'solved' : '',
      winningLine: [],
      resultDismissed: !!source.resultDismissed,
      round: Math.max(0, Number(source.round) || Number(source.moves) || 0),
      ending: source.ending || '',
      debugMessage: source.debugMessage || ''
    };
  }

  function normalizeSurfacePreset(payload, source) {
    const size = parseCompactSize(firstPresentValue(source, ['size']) || firstPresentValue(payload, ['size']));
    const lattice = normalizeImportedLattice(firstPresentValue(source, ['lattice']) || firstPresentValue(payload, ['lattice']) || 'square');
    const rows = normalizeImportedBoardSize(firstPresentValue(source, ['rows']) || firstPresentValue(payload, ['rows']) || (size && size.rows), 'rows');
    const cols = normalizeImportedBoardSize(firstPresentValue(source, ['cols']) || firstPresentValue(payload, ['cols']) || (size && size.cols), 'cols');
    const shell = { lattice, rows, cols, removedTiles: [], cutEdges: [], gluedEdges: [] };
    const removedTiles = normalizeImportedRemovedTiles(
      importedPresetValues(payload, source, ['removed', 'removedTiles', 'backgroundRemovedTiles'], 'tiles', shell),
      rows,
      cols
      );
    shell.removedTiles = removedTiles;
    const removedSet = new Set(removedTiles.map((tile) => indexOf(tile.row, tile.col, cols)));
    const connectFourHoles = normalizeImportedRemovedTiles(
      importedPresetValues(payload, source, ['connectFourHoles', 'holes', 'inputHoles'], 'holes', shell),
      rows,
      cols
      ).filter((tile) => !removedSet.has(indexOf(tile.row, tile.col, cols)));
    const cutEdges = normalizeImportedCutEdges(
      importedPresetValues(payload, source, ['cuts', 'cutEdges', 'backgroundCutEdges', 'boundaries'], 'cuts', shell),
      shell
      );
    shell.cutEdges = cutEdges;
    const gluedEdges = normalizeImportedGluedEdges(
      importedPresetValues(payload, source, ['glue', 'gluedEdges', 'backgroundGluedEdges', 'gluedBoundaries'], 'glue', shell),
      shell
      );
    shell.gluedEdges = gluedEdges;
    return { shell, removedSet, connectFourHoles };
  }

  function normalizeSokobanPresetDecorations(payload, source, shell, removedSet, normalized) {
    const cols = shell.cols;
    const sokobanSource = firstPresentValue(source, ['sokoban']) || firstPresentValue(payload, ['sokoban']);
    const sokobanDecorations = normalizeSokobanDecorations(sokobanSource, shell, removedSet);
    if (sokobanDecorationHasEntries(sokobanDecorations)) {
      normalized.sokoban = sokobanDecorationsToTileRefs(sokobanDecorations, cols);
    }
  }

  // Normalize a raw level file or editor payload using the same topology and
  // decoration parsers as the minigames preset loader.
  function normalizeSokobanPreset(payload, options = {}) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('preset must be a JSON object');
    }
    const rawSource = payload.preset && typeof payload.preset === 'object' && !Array.isArray(payload.preset)
      ? payload.preset : payload;
    const source = { ...options.registryEntry, ...rawSource };
    const { shell, removedSet, connectFourHoles } = normalizeSurfacePreset(payload, source);
    const normalized = {
      id: source.id,
      label: source.label,
      ...(source.labelZh ? { labelZh: source.labelZh } : {}),
      gameTypes: source.gameTypes || ['Sokoban'],
      surface: source.surface,
      ...shell,
      connectFourHoles
    };
    normalizeSokobanPresetDecorations(payload, source, shell, removedSet, normalized);
    return normalized;
  }

  return {
    createSokobanState,
    beginSokobanGame,
    moveSokobanPlayers,
    cloneSokobanState,
    normalizeSokobanPreset,
    normalizeSurfacePreset,
    normalizeSokobanPresetDecorations,
    normalizeSokobanSetup,
    normalizeSokobanDecorations,
    surfaceSuccessor,
    sokobanSolved,
    sokobanSetupIssue,
    DIRS,
    EVENT_GUARD,
    GAME_MODES,
    HEX_DIRS,
    LATTICES,
    SOKOBAN_DECORATION_FIELDS,
    SOKOBAN_SURFACE_Z,
    SOKOBAN_UNDERWATER_Z,
    addSokobanDebugMove,
    applySokobanSessionStep,
    applySokobanStepEvent,
    bombAtIndex,
    boundaryEdgeKey,
    boxOrientationAcrossTransition,
    boxOrientationIsIdentity,
    cloneBoxOrientation,
    cloneGluePair,
    clonePlacementTransition,
    clonePlain,
    clonePreset,
    cloneSokobanBeam,
    cloneSokobanBlockers,
    cloneSokobanTransitions,
    createSokobanMoveSession,
    cutEdgeKeySet,
    cutKey,
    dirVector,
    directNeighborIndex,
    directionsForPreset,
    emptySokobanIndices,
    firstPresentValue,
    firstSokobanFieldValue,
    firstSokobanItemTransition,
    glueColor,
    glueFirstArrowReversed,
    glueSecondArrowReversed,
    gluedEdgeKeySet,
    gluedPartner,
    hexPoints,
    importedPresetValues,
    indexOf,
    initialRemovedSet,
    initializeSokobanMoveCounters,
    is2048BlockedIndex,
    is2048Game,
    isSokobanGame,
    latticeForPreset,
    modulo,
    neighbor,
    nextSokobanSessionStep,
    normalizeBoxOrientation,
    normalizeImportedBoardSize,
    normalizeImportedCutEdges,
    normalizeImportedDir,
    normalizeImportedGluedEdges,
    normalizeImportedLattice,
    normalizeImportedRemovedTiles,
    normalizeImportedTileRef,
    normalizeSokobanTileSet,
    normalizeStatusSokobanEnergyBridges,
    normalizeStatusSokobanZ,
    normalizeTileSet,
    offsetToAxial,
    oppositeDir,
    parseCompactTileList,
    parseSokobanLevelKey,
    placementTransitionRecord,
    rowCol,
    sokobanAnimationHasVisibleItems,
    sokobanBeamZ,
    sokobanBoxZ,
    sokobanBridgeEntries,
    sokobanBridgeLevelKeys,
    sokobanBridgeZ,
    sokobanCargoIndices,
    sokobanSurfaceCargoIndices,
    sokobanDecorationHasEntries,
    sokobanDecorationsToTileRefs,
    sokobanEnergyBeamObjects,
    sokobanLevelKey,
    sokobanMovementContext,
    sokobanMovementObjectAt,
    sokobanNumberListKey,
    sokobanPlayerTileBlocked,
    sokobanPlayerTransition,
    sokobanTileSetEntries,
    sokobanTransitionEdgeKey,
    syncSokobanBridgeState,
    tilePoints,
    uniqueSokobanIndices,
    validBoardIndex
  };
});

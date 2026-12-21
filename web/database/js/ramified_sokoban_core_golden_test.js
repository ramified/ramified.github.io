'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const engine = require('./ramified_minigames_setup.js');
// The golden-only commit must also run against the original engine, before
// the standalone module exists.
const corePath = path.join(__dirname, 'ramified_sokoban_core.js');
const core = fs.existsSync(corePath) ? require(corePath) : null;
const catalog = require('../presets/ramified_minigames/presets.js');

const seeds = [1, 42, 12345, 20261221, 0xdeadbeef];
const steps = 300;
const levels = catalog.presets.filter(preset => preset.gameTypes.includes('Sokoban'));
if (!levels.some(preset => preset.file === 'sokoban/sokoban_square.preset.js')) {
  levels.push({ file: 'sokoban/sokoban_square.preset.js' });
}
const fixture = path.join(__dirname, 'fixtures', 'ramified_sokoban_golden.json');

function runLevel(entry, seed, rules = engine) {
  const raw = require('../presets/ramified_minigames/' + entry.file);
  const normalize = rules === core ? core.normalizeSokobanPreset : engine.normalizePresetPayload;
  const preset = normalize(raw, { registryEntry: entry });
  let state = rules.beginSokobanGame(preset);
  assert.strictEqual(rules.sokobanSetupIssue(state), '', preset.id);
  const directions = rules.directionsForPreset(preset);
  const trace = [];
  let random = seed;
  for (let step = 0; step < steps; step++) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    const dir = directions[Math.floor(random / 2 ** 32 * directions.length)];
    const result = rules.moveSokobanPlayers(state, dir);
    state = result.state;
    trace.push({
      dir,
      changed: result.changed,
      players: state.players.map(player => ({ index: player.index, orientation: player.orientation })),
      boxes: state.boxes.map(box => ({ index: box.index, z: box.z })),
      energyBridges: [...state.energyBridges],
      energyBridgeZ: [...state.energyBridgeZ],
      energyBridgeLevelKeys: [...state.energyBridgeLevelKeys],
      moves: state.moves,
      pushes: state.pushes,
      winner: state.winner,
      events: result.events || [],
      message: result.message,
      blockers: result.blockers
    });
  }
  return { id: entry.id || preset.id, seed, trace };
}

const runs = levels.flatMap(entry => seeds.map(seed => runLevel(entry, seed)));
// One complete step per line keeps the large fixture readable and diffable.
const json = '[\n' + runs.map(({ id, seed, trace }) =>
  `  {"id":${JSON.stringify(id)},"seed":${seed},"trace":[\n` +
  trace.map(step => '    ' + JSON.stringify(step)).join(',\n') + '\n  ]}'
).join(',\n') + '\n]\n';

if (process.argv.includes('--record')) {
  fs.mkdirSync(path.dirname(fixture), { recursive: true });
  fs.writeFileSync(fixture, json);
} else {
  const expected = JSON.parse(fs.readFileSync(fixture, 'utf8'));
  assert.strictEqual(runs.length, expected.length);
  function checkRun(run, index, moduleName) {
    const baseline = expected[index];
    assert.strictEqual(run.id, baseline.id);
    assert.strictEqual(run.seed, baseline.seed);
    assert.strictEqual(run.trace.length, baseline.trace.length);
    run.trace.forEach((step, stepIndex) => {
      assert.strictEqual(JSON.stringify(step), JSON.stringify(baseline.trace[stepIndex]),
        `${moduleName}: ${run.id}, seed ${run.seed}, step ${stepIndex + 1}`);
    });
  }
  runs.forEach((run, index) => checkRun(run, index, 'game'));
  if (core) {
    levels.forEach((entry, levelIndex) => seeds.forEach((seed, seedIndex) => {
      checkRun(runLevel(entry, seed, core), levelIndex * seeds.length + seedIndex, 'core');
    }));
  }
}
const outcome = process.argv.includes('--record') ? 'recorded' : (core ? 'matched in game and standalone core' : 'matched in game');
console.log(`Sokoban golden: ${levels.length} levels, ${seeds.length} seeds, ${runs.length * steps} steps ${outcome}`);

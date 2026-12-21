'use strict';
const assert = require('assert');
const vm = require('vm');
const progressApi = require('./ramified_minigames_sokoban_progress.js');
const { createHeadlessDomHarness } = require('./ramified_minigames_setup_test.js');
const catalog = require('../presets/ramified_minigames/presets.js');
const Light = require('./ramified_minigames_light_view');
const levels = catalog.presets.filter(p => p.gameTypes.includes('Sokoban'));
const ids = levels.map(p => p.id);

const unitOrientation={a:1,b:0,c:0,d:1};
const orientation=player=>player.orientation||unitOrientation;
const matrix=player=>{const {a,b,c,d}=orientation(player);return [a,b,c,d,0,0];};
function nearMatrix(a,b) {
  a.forEach((value,i)=>assert(Math.abs(value-b[i])<1e-7,`${a} != ${b}`));
}

function testExits() {
  const core = require('./ramified_sokoban_core.js');
  const engine = require('./ramified_minigames_setup.js');
  for (const [rules, normalize] of [[core, core.normalizeSokobanPreset], [engine, engine.normalizePresetPayload]]) {
    const level = (sokoban, extra = {}) => rules.beginSokobanGame(normalize({
      id: 'exit-fixture', label: 'Exit fixture', gameTypes: ['Sokoban'], rows: 4, cols: 5,
      sokoban: { players: '2,1', ...sokoban }, ...extra
    }));
    const move = (state, dir) => {
      const result = rules.moveSokobanPlayers(state, rules.DIRS[dir]);
      assert(result.changed, result.message);
      return result.state;
    };

    // Exit-only level, including normalization and independent state cloning.
    const walk = level({ exits: '2,3' });
    assert.deepStrictEqual([...walk.exits], [7]);
    assert.equal(rules.sokobanSetupIssue(walk), '');
    assert.equal(rules.sokobanSolved(walk), false);
    const halfway = move(walk, 'E');
    assert.equal(halfway.winner, '');
    const arrived = move(halfway, 'E');
    assert.equal(arrived.winner, 'solved');
    assert.notStrictEqual(arrived.exits, walk.exits);
    assert.deepStrictEqual([...arrived.exits], [...walk.exits]);

    // Both goals are required, even if a player reaches the exit first.
    const mixed = level({ boxes: '2,2', targets: '2,3', exits: '3,1' });
    const exitFirst = move(mixed, 'S');
    assert.equal(exitFirst.winner, '');
    const targetFirst = move(mixed, 'E');
    assert.equal(targetFirst.winner, '');
    assert.equal(move(move(targetFirst, 'W'), 'S').winner, 'solved');
    const bridge = level({ energyBridges: '2,2', targets: '2,2', exits: '3,1' });
    assert.equal(move(bridge, 'S').winner, 'solved');

    const boxOnExit = move(level({ boxes: '2,2', exits: '2,3' }), 'E');
    assert.equal(boxOnExit.boxes[0].index, 7);
    assert.equal(boxOnExit.winner, '');

    const glued = level({ exits: '1,3' }, { glue: 'g0:2,1,W=1,3,N' });
    assert.equal(move(glued, 'W').winner, 'solved');

    const multi = level({ players: '1,1; 3,1', exits: '1,2; 3,2' });
    assert.equal(move(multi, 'E').winner, 'solved');
    multi.players[0].index = 1;
    assert.equal(rules.sokobanSolved(multi), false);

    const blocked = 'a Sokoban exit is blocked by a wall, sea, or removed tile';
    const issues = [
      [{}, {}, 'add at least one Sokoban target or exit'],
      [{ targets: '1,2', exits: '2,2' }, {}, 'add at least one Sokoban box or energy bridge'],
      [{ exits: '1,2', walls: '1,2' }, {}, blocked],
      [{ exits: '1,2', sea: '1,2' }, {}, blocked],
      [{ exits: '1,2' }, { removed: '1,2' }, blocked],
      [{ exits: '1,2; 1,3' }, {}, 'Sokoban exits outnumber players'],
      [{ exits: '1,2', targets: '1,2', boxes: '1,3' }, {}, 'Sokoban exits and targets overlap']
    ];
    for (const [decorations, extra, issue] of issues) {
      const state = level(decorations, extra);
      assert.equal(rules.sokobanSetupIssue(state), issue);
      assert.equal(rules.moveSokobanPlayers(state, rules.DIRS.E).message, issue);
    }
  }
  console.log('Sokoban exits: walk, combined goals, bridge, box, seam, multiple players and 7 setup cases passed in core and game');
}

async function testOrientations(h,engine) {
  let seed=20261220, crossings=0, rotations=0, mirrors=0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
  const positionKey=state=>JSON.stringify([state.players.map(p=>p.index),state.boxes.map(b=>[b.index,b.z]),state.moves,state.pushes,state.winner]);
  const checkMove=(state,dir)=>{
    const result=engine.moveSokobanPlayers(state,dir);
    const unoriented=engine.cloneGameState(state);
    unoriented.players.forEach(p=>delete p.orientation);
    assert.equal(positionKey(result.state),positionKey(engine.moveSokobanPlayers(unoriented,dir).state));
    const poses=new Map(state.players.map(p=>[p.id,matrix(p)]));
    for (const event of result.events||[]) for (const item of event.players) {
      const t=item.transition, before=poses.get(item.id);
      nearMatrix(matrix({orientation:item.orientationBefore}),before);
      if (!t.glued) continue;
      crossings++;
      let M;
      if (state.preset.lattice==='square') {
        const doors=Light.buildDoors(state.preset,engine.__test);
        M=doors.find(d=>(d.edge.row-1)*state.preset.cols+d.edge.col-1===t.from&&d.edge.dir===t.outDir).M.slice();
        M[4]=M[5]=0;
      } else {
        const {sourceDir,destinationDir,sourceArrowReversed,destinationArrowReversed}=t.transport;
        const normal=d=>({x:Math.cos(d*Math.PI/3),y:Math.sin(d*Math.PI/3)});
        const n=normal(sourceDir),m=normal(destinationDir);
        const tangent=(v,reversed)=>({x:-v.y*(reversed?-1:1),y:v.x*(reversed?-1:1)});
        const a=tangent(n,sourceArrowReversed),b=tangent(m,destinationArrowReversed);
        M=[a.x*b.x-n.x*m.x,a.y*b.x-n.y*m.x,a.x*b.y-n.x*m.y,a.y*b.y-n.y*m.y,0,0];
      }
      if (M[0]*M[3]-M[1]*M[2]<0) mirrors++;
      else if (Math.abs(M[1])>.1) rotations++;
      const after=Light.compose(Light.inverse(M),before);
      nearMatrix(Light.compose(M,after),before);
      poses.set(item.id,after);
    }
    for (const p of result.state.players) nearMatrix(matrix(p),poses.get(p.id));
    return result;
  };
  for (const id of ids) {
    await engine.player.beginSetup('sokoban',{presetId:id});
    let state=engine.__test.getGame();
    if (!state.preset.gluedEdges.length) continue;
    engine.player.commitSetup({sokobanLevelId:id});
    state=engine.__test.getGame();
    const sides=state.preset.lattice==='square'?4:6;
    for (let i=0;i<200;i++) state=checkMove(state,Math.floor(random()*sides)).state;
  }
  // Standalone mirrored square and rotated hexagonal seam fixtures.
  for (const lattice of ['square','hexagonal']) {
    const hex=lattice==='hexagonal';
    const preset=engine.normalizePresetPayload({
      id:'orientation-'+lattice, label:'Orientation', gameTypes:['Sokoban'],lattice,rows:4,cols:4,
      gluedEdges:[{group:0,first:{row:2,col:1,dir:hex?3:2},second:{row:1,col:3,dir:hex?4:3},
        firstArrowReversed:false,secondArrowReversed:hex}],
      sokoban:{players:[{row:2,col:1}],boxes:[{row:4,col:3}],targets:[{row:4,col:4}]}
    });
    let state=engine.beginSokobanGame(preset);
    const result=checkMove(state,hex?3:2);
    assert(result.changed); assert(result.state.players[0].orientation);
  }
  assert(crossings>0&&rotations>0&&mirrors>0);
  // Isolate the topology of the cube from ice and cargo, then search a
  // short corner loop using actual player moves.
  await engine.player.beginSetup('sokoban',{presetId:'curling-on-cube'});
  engine.player.commitSetup({sokobanLevelId:'curling-on-cube'});
  const cube=engine.cloneGameState(engine.__test.getGame());
  cube.ice.clear();
  let loop;
  for (let index=0;index<cube.preset.rows*cube.preset.cols&&!loop;index++) {
    if (cube.removed.has(index)||cube.boxes.some(b=>b.index===index)) continue;
    const start=engine.cloneGameState(cube);
    start.players[0].index=index;
    const queue=[{state:start,dirs:[]}];
    while(queue.length&&!loop) {
      const {state,dirs}=queue.shift();
      if(dirs.length&&state.players[0].index===index&&Math.abs(orientation(state.players[0]).b)>.999
        &&Math.abs(orientation(state.players[0]).b+orientation(state.players[0]).c)<1e-8) {
        loop={start,state,dirs};break;
      }
      if(dirs.length>=4)continue;
      for(let dir=0;dir<4;dir++) {
        const result=engine.moveSokobanPlayers(state,dir);
        if(result.changed&&!result.pushes)queue.push({state:result.state,dirs:[...dirs,dir]});
      }
    }
  }
  assert(loop,'cube corner holonomy');
  engine.__test.setGame(loop.start);
  engine.player.setMenuOpen(false);
  const keys=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'];
  const hit=key=>{h.documentListeners.keydown({key,code:key,preventDefault(){}});h.advanceTimers(5000);};
  for(const dir of loop.dirs)hit(keys[dir]);
  nearMatrix(matrix(engine.__test.getGame().players[0]),matrix(loop.state.players[0]));
  const beforeUndo=matrix(engine.__test.getGame().players[0]);
  hit('KeyZ');hit('KeyY');
  nearMatrix(matrix(engine.__test.getGame().players[0]),beforeUndo);
  const saved=JSON.parse(JSON.stringify(engine.player.snapshot()));
  assert(saved.payload.players[0].orientation);
  const imported=engine.gameStateFromDebugImportPayload(saved.payload).state;
  nearMatrix(matrix(imported.players[0]),beforeUndo);
  await engine.player.restore(saved);
  nearMatrix(matrix(engine.__test.getGame().players[0]),beforeUndo);
  for (const invalid of [undefined,{a:1,b:0,c:3,d:1},{a:0,b:0,c:0,d:0}]) {
    const legacy=JSON.parse(JSON.stringify(saved.payload));
    legacy.players[0].orientation=invalid;
    nearMatrix(matrix(engine.gameStateFromDebugImportPayload(legacy).state.players[0]),matrix({}));
  }
  hit('KeyR');
  nearMatrix(matrix(engine.__test.getGame().players[0]),matrix({}));
  console.log(`Sokoban orientations: ${crossings} seam crossings, ${rotations} rotations, ${mirrors} mirrors, cube loop ${loop.dirs.join(',')}, history and import passed`);
}

async function run() {
  testExits();
  assert.deepStrictEqual(ids, ['classic-fans', 'pedestrian', 'classic-fans-glue', 'ice-test', 'curling-on-cube', 'easy-energy-bridge', 'energy-test', 'cross', 'expand', 'orbox-b', 'orbox-b-glued', 'loop', 'curling', 'remote-rotate', 'remote-control', 'islands', 'expand2', 'expand3', 'bridges-blocking']);
  for (const level of levels) {
    assert(level.file.startsWith('sokoban/'));
    assert.strictEqual(require('../presets/ramified_minigames/' + level.file).id, level.id);
  }
  let stored;
  const storage = { getItem: () => stored, setItem: (_, value) => { stored = value; } };
  const progress = progressApi.create(ids, storage);
  assert.deepStrictEqual(progress.snapshot().unlocked, ids.slice(0, 3));
  assert.strictEqual(progress.complete(ids[4]), false, 'locked levels cannot award progress');
  assert.strictEqual(progress.complete(ids[1]), true);
  assert.deepStrictEqual(progress.snapshot().unlocked, ids.slice(0, 4), 'out-of-order win opens the first locked level');
  assert.strictEqual(progress.complete(ids[1]), false, 'repeat/undo/redo win awards nothing');
  assert.strictEqual(progress.complete(ids[0]), true);
  assert.deepStrictEqual(progress.snapshot().unlocked, ids.slice(0, 5));
  assert.deepStrictEqual(progressApi.create(ids, storage).snapshot(), progress.snapshot(), 'refresh persists IDs');
  const reordered = [...ids].reverse();
  const retained = progressApi.normalize(reordered, progress.snapshot());
  assert(progress.snapshot().unlocked.every(id => retained.unlocked.includes(id)), 'future reordering does not revoke IDs');
  for (const id of ids) progress.complete(id);
  assert.strictEqual(progress.snapshot().completed.length, 19);
  assert.strictEqual(progress.snapshot().unlocked.length, 19);
  assert.strictEqual(progress.complete(ids[18]), false);
  assert.deepStrictEqual(progressApi.normalize(ids.slice(0, 2), null).unlocked, ids.slice(0, 2));
  const unavailable = progressApi.create(ids, { getItem() { throw Error('blocked'); }, setItem() { throw Error('quota'); } });
  assert(unavailable.failed());
  assert(unavailable.complete(ids[0]));
  assert.strictEqual(unavailable.snapshot().unlocked.length, 4, 'storage failure keeps session progress');
  assert(unavailable.failed());

  const h = createHeadlessDomHarness({ playerShell: true, gameMode: 'gomoku', preset: 'boundary-glue-board' });
  const engine = h.context.window.RamifiedMinigames, player = engine.player;
  const exitPreset = engine.normalizePresetPayload({
    id: 'exit-save-fixture', label: 'Exit save fixture', gameTypes: ['Sokoban'], rows: 3, cols: 4,
    sokoban: { players: '2,1', exits: '2,3' }
  });
  const exitState = engine.moveSokobanPlayers(engine.beginSokobanGame(exitPreset), engine.DIRS.E).state;
  engine.__test.setGame(exitState);
  const exitSave = JSON.parse(JSON.stringify(player.snapshot()));
  assert.equal(exitSave.payload.exits.length, 1);
  assert.equal(exitSave.payload.preset.sokoban.exits.length, 1);
  await player.restore(exitSave);
  assert.equal([...engine.__test.getGame().exits].join(','), '6');
  assert.equal(engine.moveSokobanPlayers(engine.__test.getGame(), engine.DIRS.E).state.winner, 'solved');
  console.log('Sokoban exits: preset and live exit survive player save/restore');
  for (const id of ids) {
    assert.strictEqual(await player.beginSetup('sokoban', { presetId: id }), true, id + ': load');
    assert.strictEqual(engine.sokobanSetupIssue(engine.__test.getGame()), '', id + ': valid setup');
    assert.strictEqual(player.commitSetup({ sokobanLevelId: id }), true, id + ': start');
    assert.strictEqual(player.state().sokobanLevelId, id);
  }
  await testOrientations(h,engine);
  await player.beginSetup('sokoban', { presetId: ids[0] }); player.commitSetup({ sokobanLevelId: ids[0] });
  let state = engine.__test.getGame();
  for (const dir of 'EWSSNWWENN') state = engine.moveSokobanPlayers(state, engine.DIRS[dir]).state;
  assert.strictEqual(state.winner, 'solved', 'real first-level solution');
  assert.strictEqual(state.playerSokobanLevelId, ids[0], 'movement clones retain official identity');
  engine.__test.setGame(state);
  const saved = JSON.parse(JSON.stringify(player.snapshot()));
  assert.strictEqual(saved.version, 1);
  assert.strictEqual(saved.sokobanLevelId, ids[0]);
  await player.beginSetup('gomoku'); player.cancelSetup();
  assert.strictEqual(player.state().sokobanLevelId, ids[0], 'canceled browsing keeps identity');
  await player.restore(saved);
  assert.strictEqual(player.state().solved, true);
  assert.strictEqual(player.state().sokobanLevelId, ids[0]);
  assert.strictEqual(h.elements.get('canvas-start-begin').textContent, 'Next level');
  const again = JSON.parse(JSON.stringify(player.snapshot()));
  await player.restore(again);
  assert.strictEqual(player.state().sokobanLevelId, ids[0], 'multiple save/restore cycles retain ID');
  // Use a solved-state fixture to check the final-level prompt separately from puzzle difficulty.
  player.setSokobanProgress(ids.slice(0, 16));
  await player.restore({ ...saved, sokobanLevelId: ids[18] });
  assert.strictEqual(h.elements.get('canvas-start-title').textContent, 'Level 19 complete');
  assert.strictEqual(h.elements.get('canvas-start-begin').textContent, 'Choose a level');
  assert.strictEqual(h.elements.get('canvas-start-close').hidden, true);
  player.setSokobanProgress(ids);
  assert.strictEqual(h.elements.get('canvas-start-title').textContent, 'All levels complete');
  delete again.sokobanLevelId;
  await player.restore(again);
  assert.strictEqual(player.state().sokobanLevelId, null, 'legacy/imported states do not claim campaign identity');
  assert.strictEqual(engine.gameStateFromDebugImportPayload(saved.payload).state.playerSokobanLevelId, undefined);

  const mosaic = require('./mosaic_calculator.js').__test;
  for (const entry of levels) {
    const data = require('../presets/ramified_minigames/' + entry.file);
    const imported = mosaic.normalizeExportImportPayload(mosaic.materializeMinigamePresetForMosaic(entry, data));
    assert(imported.rows > 0 && imported.cols > 0, entry.id + ': calculator import');
  }
  mosaic.setTestBoard({ rows: 4, cols: 4 });
  mosaic.setTestExportControls({ type: 'minigame', format: 'dsl', label: 'New Sokoban Level', group: 'Sokoban' });
  let source = mosaic.buildExportText();
  assert.match(source, /Save this file as presets\/ramified_minigames\/sokoban\/new_sokoban_level\.preset\.js/);
  const scope = { module: { exports: {} }, globalThis: {} }; vm.runInNewContext(source, scope);
  const exported = scope.module.exports;
  assert.strictEqual(exported.id, 'new-sokoban-level');
  const entry = mosaic.minigamePresetRegistryEntry();
  mosaic.setTestBoard(mosaic.normalizeExportImportPayload(mosaic.materializeMinigamePresetForMosaic(entry, exported)));
  mosaic.setTestExportControls({ type: 'minigame', format: 'dsl', label: 'New Sokoban Level', group: 'Sokoban' });
  assert(mosaic.minigamePresetRegistryEntry().file.startsWith('sokoban/'));
  mosaic.setTestExportControls({ type: 'minigame', group: 'Gomoku' });
  assert(!mosaic.minigamePresetRegistryEntry().file.includes('/'), 'other game exports remain at root');
  console.log('ramified_minigames_sokoban_test: catalog, distinct clears, persistence, 19 starts, real solve, identity and exporter passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });

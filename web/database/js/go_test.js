'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../go.html'), 'utf8');
const script = html.match(/<script id="go-core">([\s\S]*?)<\/script>/);
assert.ok(script, 'missing go-core');
const go = new Function(script[1] + '\nreturn GoCore;')();
const state = (log = [], options = {}) => ({v:1, size:9, komi:7.5, host:'b', g:0, log, ...options});
const play = (...moves) => go.replay(state(moves));

const single = play(1, 0, 9);
assert.equal(single.board[0], '');
assert.deepEqual(single.captures, {b:1, w:0});
assert.equal(single.turn, 'w');
assert.equal(single.last, 9);
const pair = play(9, 0, 10, 1, 2);
assert.deepEqual(pair.board.slice(0, 3), ['', '', 'b']);
assert.equal(pair.captures.b, 2);
assert.throws(() => play(0, 0, -1), /这里已有棋子/);
assert.throws(() => play(1, 22, 9, 0), /不能自杀/);
// 11 starts surrounded. Taking 10 gives the new stone its only liberty.
const ko = [1, 2, 9, 12, 19, 20, 80, 10, 11];
assert.equal(play(...ko).board[10], '');
assert.throws(() => play(...ko, 10), /打劫，先在别处下一手/);
const retake = play(...ko, 70, 71, 10);
assert.equal(retake.board[11], '');
assert.deepEqual(retake.captures, {b:1, w:1});
console.log('PASS captures, suicide, occupied points and simple ko');

const scoring = [0, 80, 1, 79, 'p', 'p'];
const initial = play(...scoring);
assert.equal(initial.phase, 'score');
assert.equal(initial.score.b, 2);
assert.equal(initial.score.w, 2);
assert.equal(initial.score.owner[40], '');
const marked = play(...scoring, 'ob', 'd79');
assert.deepEqual(marked.dead, new Set([79, 80]));
assert.deepEqual(marked.ok, {b:false, w:false});
assert.equal(marked.score.b, 81);
assert.equal(marked.score.w, 0);
assert.equal(marked.score.owner[80], 'b');
assert.deepEqual(play(...scoring, 'd79', 'd80').score, initial.score);
const resumed = play(...scoring, 'd79', 'ow', 'c');
assert.equal(resumed.phase, 'play');
assert.equal(resumed.turn, initial.turn);
assert.equal(resumed.dead.size, 0);
assert.deepEqual(resumed.ok, {b:false, w:false});
assert.equal(play(...scoring, 'c', 'p').phase, 'play');
const finished = play(1, 80, 9, 'p', 'p', 'ow', 'ob');
assert.equal(finished.phase, 'over');
assert.equal(finished.score.owner[0], 'b');
assert.equal(finished.score.b, 3);
assert.equal(finished.score.w, 1);
assert.deepEqual(finished.result, {winner:'w', margin:5.5});
assert.deepEqual(go.replay(state([...scoring, 'ob', 'ow'], {komi:0})).result, {winner:'', margin:0});
assert.deepEqual(play('rb').result, {winner:'w', resign:true});
assert.deepEqual(play('rw').result, {winner:'b', resign:true});
for (const host of ['b', 'w']) {
  for (const g of [0, 1, 2, 999]) {
    assert.equal(go.hostColor(state([], {host, g})), g % 2 ? (host === 'b' ? 'w' : 'b') : host);
  }
}
console.log('PASS scoring, dead groups, confirmations, resume, komi, resignation and colours');

const count = [0, 80, 1, 'n', 'd80', 'ow'];
const requested = play(...count);
assert.equal(requested.phase, 'score');
assert.equal(requested.asked, 'w');
assert.equal(requested.turn, 'w');
assert.deepEqual(requested.ok, {b:false, w:true});
assert.equal(play(...count, 'ob').phase, 'over');
const corrected = play(...count, 'd80');
assert.equal(corrected.asked, 'w');
assert.deepEqual(corrected.ok, {b:false, w:false});
assert.equal(play(...count, 'd80', 'ob').phase, 'score');
assert.equal(play(...count, 'd80', 'ob', 'ow').phase, 'over');
assert.deepEqual(play(...count, 'c'), play(0, 80, 1));
assert.equal(play('p', 'n', 'ow', 'c', 'p').phase, 'play');
assert.equal(play('p', 'n', 'ow', 'c', 'p', 'p').phase, 'score');
assert.equal(play('n').asked, 'b');
assert.equal(initial.asked, '');
assert.deepEqual(initial.ok, {b:false, w:false});
assert.throws(() => play(...ko, 'n', 'ow', 'c', 10), /打劫/);
assert.throws(() => play(...count, 'n'));
assert.throws(() => play(...scoring, 'n'));
console.log('PASS count request, agreement, correction, resume, pass reset and ko');

assert.deepEqual(play(0, 'ub', 'y'), play());
assert.deepEqual(play(0, 80, 'ub', 'y'), play());
assert.deepEqual(play(0, 80, 1, 'uw', 'y'), play(0));
assert.deepEqual(play(1, 0, 9, 'ub', 'y'), play(1, 0));
assert.deepEqual(play(...ko, 70, 71, 'uw', 'y'), play(...ko));
assert.throws(() => play(...ko, 70, 71, 'uw', 'y', 10), /打劫/);
assert.deepEqual(play(...ko, 'p', 'uw', 'y'), play(...ko));
assert.deepEqual(play('p', 0, 'uw', 'y', 'p'), play('p', 'p'));
assert.deepEqual(play(...count, 'c', 'ub', 'y', 'uw', 'y'), play(0));
assert.deepEqual(play(0, 80, 1, 'uw', 'y', 'ub', 'y').canUndo, {b:false, w:false});
const open = [0, 80, 'ub'];
assert.deepEqual(play(...open), {...play(0, 80), undo:'b'});
assert.deepEqual(play(...open, 'x'), {...play(0, 80), refused:'b'});
assert.deepEqual(play(...open, 'x', 1), play(0, 80, 1));
for (const move of [1, 'p', 'n', 'rb', 'rw']) {
  assert.deepEqual(play(...open, move), play(0, 80, move));
  assert.throws(() => play(...open, move, 'y'));
}
for (const log of [['ub'], ['uw'], [0, 'uw'], ['y'], ['x'], [...open, 'ub'], [...open, 'uw'],
  [...open, 'x', 'y'], [...open, 'y', 'ub'], [...count, 'ub'], [...scoring, 'uw']]) {
  assert.throws(() => play(...log));
  assert.equal(go.valid(state(log)), false);
}
assert.ok(go.valid(state([...open, 'x', 'uw', 'y', 'n', 'ow', 'ob'])));
console.log('PASS undo one or two moves, captures, ko, passes, repeat, refusal, cancellation and illegal requests');

assert.ok(go.valid(state(ko, {g:999})));
assert.ok(go.valid(state([], {size:13, komi:6.5, host:'w'})));
assert.ok(go.valid(state([], {size:19, komi:0})));
for (const bad of [null, 1, {}, []]) assert.equal(go.valid(bad), false);
for (const bad of [{v:'1'}, {size:15}, {size:'9'}, {komi:5.5}, {komi:'0'},
  {host:'black'}, {g:'1'}, {g:0.1}, {g:-1}, {g:1000}, {log:{}}, {log:null}, {log:'p'}]) {
  assert.equal(go.valid(state([], bad)), false);
}
for (const log of [[0, 0], [-1], [81], [0.2], ['0'], [false], [null], [[]], [{}], ['ob'], ['c'], ['d0'],
  [...ko, 10], [...scoring, 'd5'], [...scoring, 'd01'], [...scoring, 'p'], [...scoring, 'ob', 'ob'],
  ['rb', 1], [...scoring, 'ob', 'ow', 1]]) assert.equal(go.valid(state(log)), false);
const long = Array(667).fill(['p', 'p', 'c']).flat();
assert.ok(go.valid(state(long.slice(0, 2000))));
assert.equal(go.valid(state(long)), false);
const ordered = [state(), state([10]), state([2]), state([1, 3]), state([], {g:1})];
ordered.forEach((a, i) => ordered.forEach((b, j) => assert.equal(go.newer(a, b), i > j)));
for (const option of [{size:13}, {komi:0}, {host:'w'}]) {
  const different = state([1], {g:1, ...option});
  assert.equal(go.newer(different, state()), false);
  assert.equal(go.newer(state(), different), false);
}
console.log('PASS state validation, log bounds and deterministic merge ordering');

assert.deepEqual([...go.connect('a')], [16, 13, 0, 4, 77, 81, 84, 84, 4, 2, 0, 180, 0, 1, 97]);
assert.deepEqual([...go.subscribe('a')], [130, 6, 0, 1, 0, 1, 97, 0]);
const topic = 'ramified-go/v2/ABC234';
const text = '来下围棋，房间号：ABC234'.repeat(10);
const bytes = go.publish(topic, text, true);
assert.ok(bytes[1] & 128);
const body = [0, topic.length, ...Buffer.from(topic + text)];
assert.equal((bytes[1] & 127) + bytes[2] * 128, body.length);
function read(chunks) {
  const packets = [];
  const push = go.reader(({type, flags, body}) => packets.push({type, flags, body:[...body]}));
  chunks.forEach(push);
  return packets;
}
const retained = {type:3, flags:1, body};
assert.deepEqual(read([bytes]), [retained]);
assert.deepEqual(read(Array.from(bytes, b => Uint8Array.of(b))), [retained]);
assert.deepEqual(read([Buffer.concat([bytes, go.publish(topic, text, false)])]), [retained, {type:3, flags:0, body}]);
console.log('PASS MQTT CONNECT, SUBSCRIBE, UTF-8 PUBLISH, split and coalesced packets');

// X and O are live black and white stones, x and o are expected dead stones.
function position(diagram) {
  const rows = diagram.trim().split('\n'), size = rows.length;
  for (const row of rows) {
    assert.equal(row.length, size);
    assert.match(row, /^[.XOxo]+$/);
  }
  const b = [], w = [], log = [], expected = new Set();
  const board = [...rows.join('')].map((c,i) => {
    if (c === '.') return '';
    if (c === 'x' || c === 'o') expected.add(i);
    const black = c.toUpperCase() === 'X';
    (black ? b : w).push(i);
    return black ? 'b' : 'w';
  });
  // Alternate placements, passing when one colour runs out of stones.
  while (b.length || w.length) {
    log.push(b.length ? b.shift() : 'p');
    if (w.length || b.length) log.push(w.length ? w.shift() : 'p');
  }
  const game = state(log.concat('p','p'), {size});
  const view = go.replay(game);
  assert.equal(view.phase, 'score');
  assert.deepEqual(view.board, board);
  return {game, expected};
}

function checkEnding(name, count, diagram) {
  const {game, expected} = position(diagram);
  const start = performance.now();
  const marks = go.deadStones(game);
  const ms = performance.now() - start;
  assert.deepEqual(go.deadStones(game), marks, name + ' must be deterministic');
  assert.equal(marks.length, count, name + ' must mark each dead chain once');
  const marked = {...game, log:game.log.concat(marks.map(i => 'd'+i))};
  assert.ok(go.valid(marked));
  assert.deepEqual(go.replay(marked).dead, expected, name);
  console.log('PASS ' + name + (game.size === 19 ? ' (' + ms.toFixed(1) + ' ms)' : ''));
}

checkEnding('nothing dead', 0, `
...XO....
..XXOO...
...XXOO..
...X.O...
..XXOO...
...XOOO..
..XX.XOO.
..X.XXO..
..XXXOO..`);
checkEnding('single dead stones of both colours', 2, `
...XXO...
.o.XOO.x.
...XO....
..XXOO...
XXX..OO..
..XXXOOOO
...XXO...
.X.XOO.O.
...XO....`);
checkEnding('dead group with one eye', 1, `
.X.X.....
XXXXXXX..
X.ooo.X..
XXo.oXX..
X.ooo.X..
XXXXXXX..
....X....
.........
.........`);
checkEnding('live group with two eyes', 0, `
.X.X.....
XXXXXXXXX
X.OOOOO.X
XXO.O.OXX
X.OOOOO.X
XXXXXXXXX
....X....
.........
.........`);
// White connects at the shared point and captures, so this is not a seki.
checkEnding('one eye against a connected group', 1, `
.X.XO.O.O
XXXXOOOOO
XOOOxxxxO
XO.Oxx.xO
XOOO.xxxO
XXXXOOOOO
...XOO...
...XXO...
...XOO...`);
checkEnding('two shared points, one side connected', 1, `
.X.XOO.O.
XXXXOOOOO
..XXOO...
XXXO.xOOO
XXXOxxOOO
XXXO.xOOO
..XXOO...
XXXXOOOOO
.X.XOO.O.`);
checkEnding('seki with two shared liberties', 0, `
OX.OX....
OX.OX....
OXOOX....
OOXXX....
.OX......
.OX......
.OX......
.OX......
.OX......`);
checkEnding('19x19 settled', 5, `
...X.X.XOO..O....O.
..o.XX.XOO.OO..x.O.
X.o.X.XX.OOO..xx.O.
.XX.XXX.X.XOO...OO.
..XXX.XXXXX.OOOOOOO
.XX..XX.XXOOO.O.XX.
..X.X..XXOO.OOOOXXX
..XXXXX.XOOO...OX..
....X.XXOO.O.OOXX..
.XXXX.XOO..OOO.X...
XXOOXXX.OOOO..XX.o.
OO.OOXXXOO.O.XX....
.O.OOOXXXOOOXXX....
...O.OX.XXOXX..XXXX
..OO.OOXX.XX.XXXOOO
.OO..O.OXXXXXXOOO.O
..O.x.OOO.X.XOO.OOO
..O.x...OOXXXO..x..
..O....OOO.XOO.....`);

checkEnding('seki with one eye each', 0, `
XO.O.X.XO
XOOOOXXXO
XXXXXOOOO
....XO...
....XO...
....XO...
....XO...
....XO...
....XO...`);
checkEnding('19x19 with more open corners', 5, `
.....X.XOO..O....O.
..o.XX.XOO.OO..x.O.
..o.X.XX.OOO..xx.O.
....XXX.X.XOO...OO.
..XXX.XXXXX.OOOOOOO
.XX..XX.XXOOO.O.XX.
..X.X..XXOO.OOOOXXX
..XXXXX.XOOO...OX..
....X.XXOO.O.OOXX..
.XXXX.XOO..OOO.X...
XXOOXXX.OOOO..XX.o.
OO.OOXXXOO.O.XX....
.O.OOOXXXOOOXXX....
...O.OX.XXOXX..XXXX
..OO.OOXX.XX.XXXOOO
.OO..O.OXXXXXXOOO..
..O.x.OOO.X.XOO....
..O.x...OOXXXO..x..
..O....OOO.XOO.....`);
checkEnding('stones scattered in open territory', 5, `
...XO.x..
...XO....
.o.XO.xx.
...XO....
.o.XO....
.oXXO..x.
...XO....
...XO....
...XO....`);
checkEnding('one real and one false eye', 2, `
.x.xO....
xxOxxO...
OOOO.O...
...OOO...
OOOOOOOOO
XXXXXXXXX
.........
.........
.........`);
checkEnding('group killed from inside', 1, `
.O.xO....
xxxxO....
OOOOO....
.........
OOOOOOOOO
XXXXXXXXX
.........
.........
.........`);

const blackOK = state([...scoring, 'd79', 'ob']), whiteOK = state([...scoring, 'd79', 'ow']);
const both = go.confirmations(blackOK, whiteOK);
assert.deepEqual(both, go.confirmations(whiteOK, blackOK));
assert.deepEqual(both.log, [...scoring, 'd79', 'ob', 'ow']);
assert.ok(go.valid(both));
assert.equal(go.replay(both).phase, 'over');
assert.deepEqual(go.replay(both).result, go.replay(blackOK).result);
for (const different of [blackOK, both, state([...scoring, 'd0', 'ow']), state([...scoring, 'ow']),
  {...whiteOK, g:1}, {...whiteOK, komi:0}, {...whiteOK, host:'w'}, {...whiteOK, size:13}]) {
  assert.equal(go.confirmations(blackOK, different), undefined);
}
console.log('PASS simultaneous confirmations converge to the same finished game only for identical scoring histories');

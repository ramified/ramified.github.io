'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const BH = require('./math_workspace/sources/js/background_homology.js');
const SurfaceLoops = require('./math_workspace/sources/js/surface_loops.js');

const started = performance.now();
const sandbox = {};
vm.runInNewContext(fs.readFileSync(require.resolve('./math_workspace/sources/js/surface_loops.js'), 'utf8'), sandbox);
assert.equal(typeof sandbox.SurfaceLoops.make, 'function');
assert.equal(SurfaceLoops.RHO, 0.35);
assert.equal(SurfaceLoops.H1, 1 / 12);

function pair(t, s, u, d, reversed = false) {
  return { first: { index: t, dir: s }, second: { index: u, dir: d }, reversed };
}

function square(n, { flipRows, flipCols, annulus, hole } = {}) {
  const gluedEdges = [];
  for (let i = 0; i < n; i++) {
    if (!annulus) gluedEdges.push(pair(i, 3, n * (n - 1) + (flipCols ? n - 1 - i : i), 1, flipCols));
    gluedEdges.push(pair(i * n, 2, (flipRows ? n - 1 - i : i) * n + n - 1, 0, flipRows));
  }
  if (hole === 'glued') gluedEdges.push(pair(11, 0, 13, 2), pair(7, 1, 17, 3));
  return { lattice: 'square', rows: n, cols: n, gluedEdges, removedTiles: hole ? [12] : [] };
}

const hex = {
  lattice: 'hexagonal', rows: 3, cols: 3,
  gluedEdges: [
    pair(0, 2, 2, 0), pair(0, 3, 2, 5), pair(0, 4, 2, 4), pair(0, 5, 5, 1),
    pair(1, 4, 5, 0), pair(1, 5, 5, 5), pair(6, 3, 8, 0), pair(6, 2, 8, 1),
    pair(6, 1, 8, 2), pair(3, 3, 7, 1), pair(6, 4, 7, 2)
  ]
};
const sharp = {
  lattice: 'square', rows: 4, cols: 4,
  gluedEdges: [
    pair(3, 0, 3, 3), pair(0, 3, 12, 1), pair(1, 3, 13, 1), pair(2, 3, 14, 1),
    pair(0, 2, 7, 0), pair(4, 2, 11, 0), pair(8, 2, 15, 0), pair(12, 2, 15, 1)
  ]
};

const boards = [
  ['torus', square(4), 'Z^2'],
  ['Klein bottle', square(4, { flipCols: true }), 'Z ⊕ Z/2'],
  ['projective plane', square(4, { flipRows: true, flipCols: true }), 'Z/2'],
  ['genus 2', square(5, { hole: 'glued' }), 'Z^4'],
  ['hexagonal', hex, 'Z^4'],
  ['sharp torus', sharp, 'Z^2'],
  ['annulus', square(4, { annulus: true }), 'Z'],
  ['open torus', square(5, { hole: 'open' }), 'Z^2']
];

function closeTo(value, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(value - expected) < tolerance, value + ' != ' + expected);
}

function checkComplex(complex) {
  const input = SurfaceLoops.fromComplex(complex);
  assert.deepEqual(input.tiles, complex.faces.map(f => f.tileIndex));
  const S = SurfaceLoops.make(input);
  const vertices = new Map();
  for (const [id, side] of complex.sideToEdge) {
    const [t, s] = id.split(':').map(Number);
    const v = S.at.get(id).v;
    if (!vertices.has(v)) vertices.set(v, side.localStart);
    assert.equal(vertices.get(v), side.localStart);
    const edge = complex.edges[side.edge];
    if (edge.kind === 'boundary') {
      assert.equal(S.crossing(t, s), null);
      assert.ok(S.caps[v].boundary);
      continue;
    }
    const other = edge.sides.find(p => p.index !== t || p.dir !== s);
    const partner = complex.sideToEdge.get(S.key(other.index, other.dir));
    assert.deepEqual(S.glue.get(id), { t: other.index, s: other.dir, f: Number(side.sign === partner.sign) });
    const { g, M } = S.crossing(t, s);
    const back = S.crossing(g.t, g.s);
    for (const end of [0, 1]) {
      const a = S.C[(s + end) % S.m];
      const b = S.C[(g.s + (g.f ? end : 1 - end)) % S.m];
      const p = S.origin(t).map((x, i) => x + a[i]);
      const q = S.apply(M, p);
      const r = S.apply(back.M, q);
      for (const i of [0, 1]) {
        closeTo(q[i], S.origin(g.t)[i] + b[i]);
        closeTo(r[i], p[i]);
      }
    }
  }
  assert.equal(S.at.size, complex.sideToEdge.size);
  assert.equal(vertices.size, complex.vertices.length);
  assert.equal(new Set(vertices.values()).size, complex.vertices.length);
  return S;
}

function checkRims(S) {
  for (const [v, { boundary, b, s, k, c }] of S.caps.entries()) {
    if (boundary) {
      assert.equal(S.scale(v, [0.2, 0]), 1);
      assert.ok(!S.cusps.some(q => q.v === v));
      continue;
    }
    closeTo(s ** b, 0.35);
    const rim = b * s ** (b - 1);
    closeTo(c / (1 - k * s * s), rim);
    closeTo(S.scale(v, [s, 0]), rim);
    // Compare both one-sided derivatives, normalized by rim / s.
    for (const h of [-1e-6, 1e-6]) {
      closeTo((S.scale(v, [s * (1 + h), 0]) / rim - 1) / h, b - 1, 2e-5);
    }
  }
}

function checkCuts() {
  const S = checkComplex(BH.buildCellComplex({
    lattice: 'hexagonal', rows: 2, cols: 4, cutEdges: ['0:1', '0:4'], removedTiles: [6]
  }));
  assert.ok(S.tiles.includes(0)); // isolated tile, every side free
  assert.ok(!S.tiles.includes(6));
  assert.deepEqual(S.origin(5), [1.5 * Math.sqrt(3), 1.5]);
  assert.equal(S.glue.has('0:0'), false);
  assert.equal(S.glue.has('1:3'), false);

  // The two banks of the slit are distinct even though they coincide on screen.
  const slit = checkComplex(BH.buildCellComplex({ rows: 2, cols: 2, cutEdges: ['0:1'] }));
  const a = { t: 0, x: 1, y: 0.9 };
  const b = { t: 1, x: 0, y: 0.8 };
  const v = slit.chart(a).v;
  assert.equal(slit.V[v], 2 * Math.PI);
  assert.ok(slit.caps[v].boundary);
  closeTo(slit.dist(a, b), 0.3);
  const mid = slit.sub(a, b, 2)[1];
  closeTo(mid.w[0], 0.05);
  closeTo(slit.dist(a, slit.fromW(mid.v, mid.w)), 0.15);
  const hand = { F: [1, 0, 0, 1, 0, 0], log: [] };
  const hit = slit.toward({ ...a, x: 0.8 }, hand, [1.5, 0.9], 1);
  assert.deepEqual(hit.p, a);
  assert.equal(hit.left, 0);
  assert.deepEqual(hand.log, []);
}

// Push each short segment onto the cellular edges of its destination tile.
// The start corner is the lift of the previous vertex into that tile. This
// classification uses the sampled points alone, even for hand-drawn loops.
function pointClass(S, analysis, curve, solver = BH) {
  const { sideToEdge, edges } = analysis.complex;
  const chain = edges.map(() => 0n);
  const { p } = curve;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    const { v, w } = S.chart(p[i]);
    const z = S.lift(v, w, q);
    const end = S.near(q);
    let c = 0;
    for (; c < S.m; c++) {
      if (S.at.get(S.key(q.t, c)).v !== v) continue;
      const a = S.toW(q, c);
      if (a[0] === z[0] && a[1] === z[1]) break;
    }
    assert.ok(c < S.m);
    for (; c !== end; c = (c + 1) % S.m) {
      const side = sideToEdge.get(S.key(q.t, c));
      chain[side.edge] += BigInt(side.sign);
    }
  }
  return coordinates(solver.classifyChain(analysis, chain));
}

function coordinates(result) {
  assert.ok(result.valid, result.reason);
  return result.coordinates.map(c => c.coefficient);
}

function arcClass(S, analysis, sides) {
  // classifyArcLoop requires a nonempty cyclic list without U-turns.
  if (!sides.length) return analysis.generators.map(() => 0n);
  const arcs = sides.map((id, i) => {
    const g = S.glue.get(id);
    const [t, s] = sides[(i + 1) % sides.length].split(':').map(Number);
    assert.equal(g.t, t);
    assert.notEqual(g.s, s);
    return { index: t, fromDir: g.s, toDir: s };
  });
  return coordinates(BH.classifyArcLoop(analysis, arcs));
}

function checkPoints(S, curve) {
  for (const { t, x, y } of curve.p) {
    assert.ok(S.tiles.includes(t));
    for (let i = 0; i < S.m; i++) {
      const a = S.C[i];
      const b = S.C[(i + 1) % S.m];
      const cross = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
      if (!(cross >= -1e-9)) assert.fail('Point outside tile ' + t + ' at ' + [x, y]);
    }
  }
}

function length(S, { p }) {
  return p.reduce((sum, q, i) => sum + S.dist(q, p[(i + 1) % p.length]), 0);
}

function settle(S, analysis, curve, expected) {
  checkPoints(S, curve);
  assert.deepEqual(pointClass(S, analysis, curve), expected);
  for (let i = 0; i < 4000; i++) {
    const move = S.frame(curve);
    checkPoints(S, curve);
    if (i % 20 === 0 || move <= 1e-6) assert.deepEqual(pointClass(S, analysis, curve), expected);
    if (move <= 1e-6) return length(S, curve).toFixed(3);
  }
  assert.fail('Did not settle, length ' + length(S, curve));
}

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function drag(S, analysis, basis, random, inset) {
  const { curve, expected } = basis;
  const p = curve.p.slice();
  let held = Math.floor(random() * p.length);
  const a = random() * S.TAU;
  const r = 0.4 + random() * 1.65;
  const offset = [r * Math.cos(a), r * Math.sin(a)];
  let hold;
  if (inset) {
    for (let i = 0; i < p.length; i++) {
      const j = (held + i) % p.length;
      const { v, w } = S.chart(p[j]);
      const { b, boundary } = S.caps[v];
      if (boundary || b === 1 || Math.hypot(...w) ** b > 0.55) continue;
      held = j;
      hold = { v, w: w.map(x => -x) };
      break;
    }
  }
  const dragged = { p, held };
  if (!hold) {
    const q = p[held];
    const [x, y] = S.origin(q.t);
    hold = { F: [1, 0, 0, 1, 0, 0] };
    // A settled loop can lie on the rim. Start by pulling into the tile
    // so even an outward target exercises a drag before hitting the rim.
    if (S.caps[S.chart(q).v].boundary) {
      const center = S.m === 4 ? 0.5 : 0;
      hold.pointer = [x + center, y + center];
      S.frame(dragged, hold);
      checkPoints(S, dragged);
      assert.deepEqual(pointClass(S, analysis, dragged), expected);
    }
    hold.pointer = [x + q.x + offset[0], y + q.y + offset[1]];
  }
  for (let i = 0; i < 2; i++) {
    S.frame(dragged, hold);
    checkPoints(S, dragged);
    assert.deepEqual(pointClass(S, analysis, dragged), expected);
  }
  assert.notDeepEqual(dragged.p[dragged.held], curve.p[held]);
  dragged.held = -1;
  settle(S, analysis, dragged, expected);
  return !!hold.w;
}

// A random root and one non-tree edge give a closed walk of adjacent tiles.
// The common prefix of the two tree paths cancels across the closing join.
function randomWalk(S, random, root = S.tiles[Math.floor(random() * S.tiles.length)]) {
  const paths = new Map([[root, []]]);
  const tree = new Set();
  const back = id => {
    const g = S.glue.get(id);
    return S.key(g.t, g.s);
  };
  for (const [t, path] of paths) {
    for (let s = 0; s < S.m; s++) {
      const id = S.key(t, s);
      const g = S.glue.get(id);
      if (!g || paths.has(g.t)) continue;
      paths.set(g.t, [...path, id]);
      tree.add(id);
      tree.add(back(id));
    }
  }
  const extra = [...S.glue.keys()].filter(id => !tree.has(id));
  const edge = extra[Math.floor(random() * extra.length)];
  const a = paths.get(Number(edge.split(':')[0]));
  const b = paths.get(S.glue.get(edge).t);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const sides = [...a.slice(i), edge, ...b.slice(i).reverse().map(back)];
  const walk = [...a, edge, ...b.slice().reverse().map(back)];
  // Include an immediate reversal as well as cyclic cancellation.
  return { root, walk: [walk[0], back(walk[0]), ...walk], sides };
}

function draw(S, analysis, random) {
  const { root, walk, sides } = randomWalk(S, random);
  const center = S.m === 4 ? 0.5 : 0;
  const transforms = [];
  function stroke(t, x, y) {
    const o = S.origin(t);
    let point = [o[0] + x, o[1] + y];
    for (let i = transforms.length - 1; i >= 0; i--) point = S.apply(transforms[i], point);
    S.pen.stroke(point);
  }
  S.pen.start({ t: root, x: center, y: center });
  for (const id of walk) {
    const [t, s] = id.split(':').map(Number);
    const u = 0.2 + 0.6 * random();
    const a = S.C[s];
    const b = S.C[(s + 1) % S.m];
    const target = a.map((x, i) => center + 1.15 * (x + (b[i] - x) * u - center));
    stroke(t, ...target);
    const g = S.glue.get(id);
    transforms.push(S.crossing(g.t, g.s).M);
    stroke(g.t, center, center);
  }
  checkPoints(S, S.pen);
  assert.ok(S.pen.closing());
  const result = S.pen.close();
  assert.ok(result);
  assert.deepEqual(result.sides, sides);
  const expected = arcClass(S, analysis, result.sides);
  settle(S, analysis, result.curve, expected);
  return expected.some(n => n !== 0n);
}

function checkPen(S, analysis) {
  const { pen } = S;
  pen.start({ t: 0, x: 0.1, y: 0.5 });
  pen.stroke([2.4, 0.55]);
  assert.equal(pen.closing(), null);
  assert.equal(pen.close(), null);
  pen.stroke([3.95, 0.5]);
  closeTo(pen.closing()[0], 4.1);
  const { curve, sides } = pen.close();
  assert.deepEqual(sides, ['0:0', '1:0', '2:0', '3:0']);
  assert.deepEqual(arcClass(S, analysis, sides), pointClass(S, analysis, curve));

  pen.start({ t: 0, x: 0.2, y: 0.2 });
  for (const point of [[0.8, 0.2], [0.8, 0.8], [0.2, 0.8], [0.2, 0.2]]) pen.stroke(point);
  const stroke = structuredClone(pen.p);
  const small = pen.close();
  assert.deepEqual(small.curve.p,stroke.slice(0,-1));
  assert.deepEqual(small.sides, []);
  assert.equal(settle(S, analysis, small.curve, [0n, 0n]), '0.000');
}

function checkHole(S, analysis) {
  S.pen.start({ t: 13, x: 0.5, y: 0.5 });
  for (let i = 1; i <= 40; i++) {
    const a = S.TAU * i / 40;
    S.pen.stroke([2.5 + Math.cos(a), 2.5 + Math.sin(a)]);
  }
  const { curve, sides } = S.pen.close();
  assert.equal(sides.length, 8);
  assert.deepEqual(arcClass(S, analysis, sides), [0n, 0n]);
  const result = settle(S, analysis, curve, [0n, 0n]);
  assert.equal(result, '4.000');
  console.log('Once around the open hole:', result);
}

// Compare the drawn curves with the independent cellular Smith reduction,
// including the torsion coordinate on non-orientable closed surfaces.
const reference = require('./background_homology.js');
const mosaic = require('./math_workspace_mosaic.js');
function determinant(a) {
  if (!a.length) return 1n;
  return a[0].reduce((d,x,j)=>d+(j%2?-x:x)*determinant(a.slice(1).map(r=>r.filter((_,k)=>k!==j))),0n);
}
function reduceWalk(S, walk) {
  const word = [];
  for (const id of walk) {
    const {t,s} = S.glue.get(id);
    if (word.at(-1) === S.key(t,s)) word.pop();
    else word.push(id);
  }
  while (word.length) {
    const {t,s} = S.glue.get(word[0]);
    if (S.key(t,s) !== word.at(-1)) break;
    word.shift();
    word.pop();
  }
  return word;
}
for (const id of Object.values(mosaic.spacePresets).flat()) {
  const data = mosaic.spacePreset(id), analysis = BH.analyze(data);
  const old = reference.analyzeCellComplex(analysis.complex), S = checkComplex(analysis.complex);
  assert.equal(analysis.group, old.group, id);
  const matrix = [], random = randomSource(407);
  S.strands(analysis.generators).forEach((p,i)=>{
    const g = analysis.generators[i], curve = {p,held:-1};
    checkPoints(S,curve);
    const unit = analysis.generators.map((_,j)=>BigInt(i===j));
    assert.deepEqual(pointClass(S,analysis,curve),unit,id);
    assert.deepEqual(coordinates(BH.classifyArcLoop(analysis,g.arcs)),unit,id);
    const c = pointClass(S,old,curve,reference);
    const free = c.filter((x,j)=>old.generators[j].kind==='free');
    if (g.kind==='free') matrix.push(free);
    else {
      assert(free.every(x=>!x));
      assert.equal(c.find((x,j)=>old.generators[j].kind==='torsion'),1n);
    }
    assert(g.arcs.every(a=>a.fromDir!==a.toDir));
    assert(p.every((q,i)=>S.dist(q,p[(i+1)%p.length])<.15));
  });
  assert.equal(determinant(matrix)**2n,1n,id);
  for (let i=0;i<24;i++) {
    const a=randomWalk(S,random), b=randomWalk(S,random,a.root);
    const x=arcClass(S,analysis,a.sides), y=arcClass(S,analysis,b.sides);
    const z=arcClass(S,analysis,reduceWalk(S,[...a.walk,...b.walk]));
    assert.deepEqual(z,x.map((v,j)=>analysis.generators[j].order?(v+y[j])%2n:v+y[j]),id);
  }
}

// The torsion class on this surface needs several fundamental walks.
// Reversing short candidates must not change the based walks' classes.
{
  const h=BH.analyze({rows:2,cols:2,gluedEdges:[
    pair(1,3,3,1,true),pair(1,0,3,0,true),pair(2,1,0,2),pair(2,2,0,3,true)
  ]});
  assert.equal(h.group,'Z^3 ⊕ Z/2');
  const S=checkComplex(h.complex);
  S.strands(h.generators).forEach((p,i)=>{
    const unit=h.generators.map((_,j)=>BigInt(i===j));
    assert.deepEqual(coordinates(BH.classifyArcLoop(h,h.generators[i].arcs)),unit);
    assert.deepEqual(pointClass(S,h,{p}),unit);
  });
}

for (const hole of [false,true]) {
  const data=square(20);
  if (hole) {
    data.removedTiles=[210];
    data.gluedEdges.push(pair(209,0,211,2),pair(190,1,230,3));
  }
  const times=[];
  for (let i=0;i<3;i++) {
    const start=performance.now(), h=BH.analyze(data);
    times.push(performance.now()-start);
    assert.equal(h.freeRank,hole?4:2);
    assert.equal(h.generators.length,h.freeRank);
  }
  console.log('20 × 20',hole?'genus 2':'torus',times.map(Math.round),'ms');
  assert(times.sort((a,b)=>a-b)[1]<300);
}

checkCuts();
for (const [index, [name, board, group]] of boards.entries()) {
  const analysis = BH.analyze(board);
  assert.equal(analysis.group, group);
  const S = checkComplex(analysis.complex);
  checkRims(S);
  if (board === sharp) assert.ok(S.cusps.some(c => c.a === 0.5));
  const basis = S.strands(analysis.generators).map((p,i) => {
    const curve = {p,held:-1}, g=analysis.generators[i];
    const expected = coordinates(BH.classifyChain(analysis, g.edgeChain));
    const result = settle(S, analysis, curve, expected);
    return { curve, expected, result };
  });
  const lengths = basis.map(b => b.result);
  console.log(name, group, 'basis lengths', lengths.join(', '));
  if (name === 'genus 2') assert.deepEqual(lengths, ['5.000', '5.000', '4.000', '4.000']);
  if (name === 'open torus') checkHole(S, analysis);
  if (name === 'torus') checkPen(S, analysis);
  const random = randomSource(0x5eed + index);
  let insets = 0;
  let nonzero = 0;
  for (let i = 0; i < 20; i++) {
    if (drag(S, analysis, basis[i % basis.length], random, i % 3 === 0)) insets++;
    if (draw(S, analysis, random)) nonzero++;
  }
  assert.ok(nonzero > 0);
  console.log('  20 drags (' + insets + ' in inset), 20 pen loops (' + nonzero + ' nonzero classes)');
}
console.log('Surface loops passed in ' + ((performance.now() - started) / 1000).toFixed(2) + ' s');

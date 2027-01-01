'use strict';
const assert = require('node:assert/strict');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, mouse } = require('./math_workspace_drag_regression_test.js');
const BH = require('./math_workspace/sources/js/background_homology.js');
const SurfaceLoops = require('./math_workspace/sources/js/surface_loops.js');

function genusTwo() {
  const gluedEdges = [];
  const glue = (index, dir, other, opposite) => gluedEdges.push({
    first: { index, dir }, second: { index: other, dir: opposite }, reversed: false
  });
  for (let i = 0; i < 5; i++) glue(i * 5, 2, i * 5 + 4, 0);
  for (let i = 0; i < 5; i++) glue(i, 3, 20 + i, 1);
  glue(7, 1, 17, 3);
  glue(11, 0, 13, 2);
  return { lattice: 'square', boundary: 'glued', rows: 5, cols: 5, removedTiles: [12], gluedEdges };
}

const input = genusTwo();
const analysis = BH.analyze(input);
const surface = SurfaceLoops.make(SurfaceLoops.fromComplex(analysis.complex));
function classify(chain) {
  const result = BH.classifyChain(analysis, chain);
  assert(result.valid, result.reason);
  return result.expression.replace(/a(\d)/g, (_, i) => 'a' + '₀₁₂₃₄'[i]).replaceAll('-', '−');
}

// Retract the actual samples onto the cell edges in Node. This is independent
// of the browser's side log, its class display and the stored basis labels.
function pointClass(points) {
  const chain = analysis.complex.edges.map(() => 0n);
  points.forEach((p, i) => {
    const next = points[(i + 1) % points.length];
    const { v, w } = surface.chart(p);
    const lift = surface.lift(v, w, next);
    const start = surface.C.findIndex((_, c) => surface.at.get(surface.key(next.t, c)).v === v
      && surface.toW(next, c).every((x, k) => x === lift[k]));
    assert(start >= 0);
    for (let c = start; c !== surface.near(next); c = (c + 1) % surface.m) {
      const side = analysis.complex.sideToEdge.get(surface.key(next.t, c));
      chain[side.edge] += BigInt(side.sign);
    }
  });
  return classify(chain);
}
function straightClass(column) {
  const chain = analysis.complex.edges.map(() => 0n);
  for (let i = 0; i < 5; i++) {
    const side = analysis.complex.sideToEdge.get(column ? (5 * i + 1) + ':2' : (5 + i) + ':3');
    chain[side.edge] += BigInt(column ? -side.sign : side.sign);
  }
  return classify(chain);
}
const zero = classify(analysis.complex.edges.map(() => 0n));

async function run() {
  const server = await startServer();
  let session;
  try {
    session = await launchBrowser('http://127.0.0.1:' + server.address().port + '/math_workspace.html');
    const { client } = session;
    await client.send('Emulation.setDeviceMetricsOverride', { width: 1410, height: 905, mobile: false, deviceScaleFactor: 1 });
    const read = (fn, ...args) => evaluate(client, '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')');
    await waitFor(() => read(() => !!window.MathWorkspaceObjectPanels));
    await read(async data => {
      await MathWorkspaceLoader.ensure(['mosaic']);
      const asset = MathWorkspaceAssetsTest.createObjectAsset('mosaic-space', { data });
      window.hexPreset = () => MathWorkspaceAssetsTest.updateObjectAsset(asset,{data:MathWorkspaceMosaic.spacePreset('hex')});
      const key = window.boardKey = 'mosaic-space:' + asset.id;
      const panel = MathWorkspaceObjectPanels.open('mosaic-homology', key, 'main');
      const view = MathWorkspaceObjectPanels.find('mosaic-view', '', {asset:key});
      if (panel.location !== 'side' || view?.location !== 'main') throw Error('Expected the board beside Homology');
      window.editor = view.propertyRenderer.editor;
      window.control = id => (['mosaic-canvas','show-cusps','background-action'].includes(id) ? editor : panel.propertyRenderer.editor).environment.document.getElementById(id);
      window.board = editor.environment.window.MosaicCalculator.__test;
      Object.defineProperty(window,'loops',{get:()=>board.loopView});
      window.resultText = () => control('homology-status').textContent ||
        control('homology-class').textContent;
      window.loopPanel = panel.propertyRenderer.editor;
      window.screenPoint = ([x, y]) => {
        const rect = control('mosaic-canvas').getBoundingClientRect();
        const { cells, radius } = editor.objectIO('mosaic-geometry');
        return [rect.left + rect.width * (cells[0][0] + (2 * x - 1) * radius),
          rect.top + rect.height * (cells[0][1] + (2 * y - 1) * radius)];
      };
    }, input);
    const press = async id => {
      const [x, y] = await read(id => {
        const button = control(id);
        button.scrollIntoView({block:'nearest',behavior:'instant'});
        const rect = button.getBoundingClientRect();
        if (button.disabled || !rect.width) throw Error('Unavailable control ' + id);
        return [rect.left + rect.width / 2, rect.top + rect.height / 2];
      }, id);
      await mouse(client, 'mousePressed', x, y, 1);
      await mouse(client, 'mouseReleased', x, y, 0);
    };
    const screen = points => read(points => points.map(screenPoint), points);
    const down = async p => {
      await mouse(client, 'mouseMoved', ...p, 0);
      await mouse(client, 'mousePressed', ...p, 1);
    };
    const move = p => mouse(client, 'mouseMoved', ...p, 1);
    const up = p => mouse(client, 'mouseReleased', ...p, 0);
    const settle = () => waitFor(() => read(() => loops.basis.length === 4 && loops.basis.every(c => c.still >= 30)),
      30000, 'all four geodesics');
    const checkBasis = async () => {
      const points = await read(() => loops.basis.map(c => c.p));
      assert.deepEqual(points.map(pointClass), analysis.generators.map(g => classify(g.edgeChain)));
    };
    const stroke = async points => {
      await read(()=>control('mosaic-canvas').scrollIntoView({block:'center',behavior:'instant'}));
      const [first, ...rest] = await screen(points);
      await down(first);
      for (const p of rest) await move(p);
      await up(rest.at(-1));
    };
    const draw = async () => {
      await press('draw-homology-loop');
      assert(await read(() => loops.drawing && control('draw-homology-loop').textContent === 'Cancel drawing'));
    };
    assert(await read(() => !control('draw-homology-loop').disabled && control('relax-homology-cords').disabled));
    await draw();
    await press('draw-homology-loop');
    assert(await read(()=>!loops.drawing && control('draw-homology-loop').textContent==='Draw a loop'));
    await draw();
    await stroke([[.2,1.5],[1.5,1.8],[3.6,1.2],[5.2,1.5]]);
    const raw=await read(()=>loops.drawn.p);
    assert.equal(await read(()=>resultText()),'');
    assert(await read(()=>!loops.relaxed && !control('compute-homology').classList.contains('btn-ghost')));
    await press('relax-homology-cords');
    await waitFor(()=>read(()=>loops.drawn?.still>=30),20000,'relax before computing');
    assert.notDeepEqual(await read(()=>loops.drawn.p),raw);
    await press('relax-homology-cords');
    assert.deepEqual(await read(()=>loops.drawn.p),raw);
    await read(()=>{window.beforeCompute=loopPanel.objectIO('mosaic-checkpoint');});
    await press('relax-homology-cords');
    await press('compute-homology');
    await waitFor(() => read(() => control('homology-group').textContent === 'H₁ = ℤ⁴'));
    assert(await read(() => control('compute-homology').hidden && control('show-homology').checked));
    assert(await read(() => control('show-homology').closest('details').querySelector('summary').textContent==='Display options'));
    assert.equal(await read(()=>resultText()),'Your loop: a₁');
    await settle();
    assert(await read(()=>!control('show-cusps').checked && control('homology-inset').hidden));
    assert.equal(await read(()=>control('homology-class').textContent),'Your loop: a₁');
    await read(()=>{window.afterCompute=loopPanel.objectIO('mosaic-checkpoint');loopPanel.objectIO('mosaic-resume',beforeCompute);});
    assert.deepEqual(await read(()=>loops.drawn.p),raw);
    assert.equal(await read(()=>resultText()),'');
    await read(()=>loopPanel.objectIO('mosaic-resume',afterCompute));
    await press('show-cusps');
    assert(await read(()=>control('show-cusps').checked && control('homology-inset').hidden));
    const [corner] = await screen([[2,2]]);
    await down(corner);
    await up(corner);
    assert(await read(()=>!control('homology-inset').hidden && !loops.drag));
    const saved = await read(() => JSON.stringify([editor.objectIO('mosaic-payload'), board.buildFullExport()]));
    await press('relax-homology-cords');
    assert.deepEqual(await read(()=>loops.drawn.p),raw);
    assert(await read(()=>!loops.relaxed));
    await checkBasis();
    assert.equal(await read(() => control('homology-caption').textContent), 'Cusp of angle 6π');
    assert(await read(() => {
      control('homology-disc').scrollIntoView({block:'nearest'});
      return control('homology-disc').getBoundingClientRect().left >= control('mosaic-canvas').getBoundingClientRect().right;
    }));
    assert.deepEqual(await read(() => loops.basis.map(c => c.label)), ['a₁', 'a₂', 'a₃', 'a₄']);

    // The vertical generator crosses the left seam and follows the pointer
    // inside column 4. Check the samples during capture as well as on release.
    const [grab, outside] = await screen([[.5, 1.18], [-.24, 1.18]]);
    await down(grab);
    assert(await read(() => loops.relaxed && loops.drag?.curve === loops.basis[1]));
    await move(outside);
    await waitFor(() => read(() => {
      const c = loops.drag.curve, q = c.p[c.held];
      return q.t === 9 && Math.abs(q.x - .76) < .04;
    }), 4000, 'grabbed point on partner side');
    await checkBasis();
    await up(outside);
    await settle();
    await checkBasis();

    // Pick a visible sample on the third generator and pass through w = 0.
    const [a, center, b] = await read(() => {
      control('homology-disc').scrollIntoView({block:'center',behavior:'instant'});
      const rect = control('homology-disc').getBoundingClientRect();
      const { surface: s, cusp, basis } = loops;
      const scale = (rect.width / 2 - 6) / (.6 ** (1 / s.caps[cusp.v].b));
      const local = basis[2].p.flatMap(p=>s.list[cusp.v].filter(c=>c.t===p.t).map(c=>s.toW(p,c.c)));
      const w = local.find(w=>Math.hypot(...w)*scale < rect.width*.46);
      return [1, 0, -1].map(f => [rect.left + rect.width / 2 + f * scale * w[0], rect.top + rect.height / 2 + f * scale * w[1]]);
    });
    await down(a);
    assert(await read(() => loops.drag?.curve === loops.basis[2] && !!loops.drag.hold.w));
    await move(center);
    await waitFor(() => read(() => {
      const c = loops.drag.curve, { w } = loops.surface.chart(c.p[c.held]);
      return Math.hypot(...w) < .05;
    }), 4000, 'held at the cusp');
    await move(b);
    await checkBasis();
    await up(b);
    await settle();
    await checkBasis();

    const checkDrawn = async expected => {
      await waitFor(() => read(() => loops.drawn?.still >= 30), 20000, 'settled drawn loop');
      const points = await read(() => loops.drawn.p);
      assert.equal(pointClass(points), expected);
      assert.equal(await read(() => resultText()), 'Your loop: ' + expected);
    };
    await draw();
    await stroke([[.2, 1.5], [5.2, 1.5]]);
    await checkDrawn(straightClass(false));
    const [ink, pulled] = await screen([[.6, 1.5], [.6, .9]]);
    await down(ink);
    assert(await read(() => loops.drag?.curve === loops.drawn));
    await move(pulled);
    await up(pulled);
    await checkDrawn(straightClass(false));
    await draw();
    await stroke([[1.5, 1.5], [1.5, 5.3]]);
    assert.equal(await read(() => resultText()), 'Go on from the white dot.');
    await stroke([[1.5, .3], [1.5, 1.5]]);
    await checkDrawn(straightClass(true));
    await draw();
    await stroke([[1.5, 1.5], [3.5, 1.5], [3.5, 3.5], [1.5, 3.5], [1.5, 1.5]]);
    await checkDrawn(zero);
    assert.equal(await read(() => JSON.stringify([editor.objectIO('mosaic-payload'), board.buildFullExport()])), saved);
    const hole = await read(() => loops.drawn.p);
    assert(hole.reduce((l, p, i) => l + surface.dist(p, hole[(i + 1) % hole.length]), 0) > 4);
    await draw();
    await stroke(Array.from({ length: 25 }, (_, i) => [1.5 + .25 * Math.cos(i * Math.PI / 12), 1.5 + .25 * Math.sin(i * Math.PI / 12)]));
    await waitFor(() => read(() => loops.drawn?.vanished));
    assert.equal(await read(() => resultText()), 'Your loop: ' + zero + '. It shrinks to a point.');
    await press('relax-homology-cords');
    assert(await read(() => !loops.drawn.vanished && !loops.relaxed && loops.basis.length===4));
    await read(()=>{control('show-homology').closest('details').open=true;});
    await press('show-homology');
    assert.equal(await read(()=>control('homology-class').childElementCount),0);
    await draw();
    await stroke([[.2, 1.5], [5.2, 1.5]]);
    assert.equal(await read(()=>resultText()),'Your loop: a₁');
    await press('show-homology');
    assert.equal(await read(()=>control('homology-class').childElementCount),0);
    await press('show-cusps');
    assert(await read(()=>!loops.selected && !loops.cusp && control('homology-inset').hidden));
    // The hexagon preset has six different cusps, five with the same angle.
    await read(()=>{hexPreset();});
    await waitFor(()=>read(()=>editor.objectIO('mosaic-surface').cusps===6));
    await press('compute-homology');
    await waitFor(()=>read(()=>loops.basis.length===4));
    assert(await read(()=>!loops.cusp && !loops.selected && control('homology-inset').hidden));
    await press('show-cusps');
    const dots = await read(()=>{
      const canvas = control('mosaic-canvas');
      canvas.scrollIntoView({block:'center',behavior:'instant'});
      const r=canvas.getBoundingClientRect(),ctx=canvas.getContext('2d');
      const scale=ctx.getTransform().a*r.width/canvas.width;
      const text=ctx.fillText;
      window.angles=[];
      ctx.fillText=function(label,...args){
        if(label.includes('π'))angles.push(label);
        return text.call(this,label,...args);
      };
      return [...new Map(board.boardDots().map(d=>[d.id,d])).values()].map(({point,index,dir,angle,cone})=>{
        const s=loops.surface;
        return {xy:[r.left+point.x*scale,r.top+point.y*scale],v:s.at.get(s.key(index,dir)).v,angle,cone};
      });
    });
    const cusps=dots.filter(d=>d.cone);
    assert.equal(new Set(cusps.map(c=>c.v)).size,6);
    for(const {xy,v,angle} of cusps){
      await down(xy);
      await up(xy);
      await mouse(client,'mouseMoved',5,5,0);
      assert.deepEqual(await read(()=>[loops.cusp?.v,angles.at(-1),control('homology-caption').textContent,
        control('homology-inset').hidden]),[v,angle,'Cusp of angle '+angle,false]);
    }
    const last=cusps.at(-1).xy;
    await down(last);
    await up(last);
    assert(await read(()=>!loops.selected && control('homology-inset').hidden));
    const flat=dots.find(d=>!d.cone).xy;
    await down(flat);
    await up(flat);
    assert(await read(()=>loops.selected && !loops.cusp && control('homology-inset').hidden));
    await read(()=>{MathWorkspaceObjectPanels.open('mosaic-poincare',boardKey,'side');});
    await waitFor(()=>read(()=>control('background-action').value==='billiard'));
    const target=cusps[0].xy;
    await down(target);
    await up(target);
    assert(await read(()=>editor.objectIO('mosaic-ball').placed && !loops.cusp),'dots do not intercept placement');
    await down(last);
    await up(last);
    assert(await read(()=>editor.objectIO('mosaic-ball').aimed && !loops.cusp),'dots do not intercept aim');
    console.log('PASS genus 2 basis, board and inset drags, row, resumed column, separating loop and small circle');
  } finally {
    if (session) { session.client.close(); await stopBrowser(session.browser, session.profile); }
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

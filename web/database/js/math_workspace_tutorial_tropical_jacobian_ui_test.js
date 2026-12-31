'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, next, back } = require('./math_workspace_tutorial_scene_ui.js');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-31-round5-l2-graph-ar-lessons/jacobian');
const lesson = '?tutorial=tropical-jacobian', note = '#workspace-tutorial-note';
const mosaic = '#mosaic-canvas', drawing = '#dual-graph-canvas', action = '#draw-action';
const loop = [[3,4],[4,3],[4,2],[3,2],[2,2],[2,3],[3,4]];
const junctions = [[3,2],[3,4]];
const graphType = '[data-panel-type="dual-graph-input"] select[aria-label="Type"]', jacobian = '[aria-label="Create Jacobian"]';
const edit = '[aria-label="Length of e₁"]';
const overlaps = (a,b) => Math.round(Math.min(a.right,b.right)) > Math.round(Math.max(a.left,b.left))
  && Math.round(Math.min(a.bottom,b.bottom)) > Math.round(Math.max(a.top,b.top));

async function run({ viewports = ['1280x720','390x740'], seeds = [] } = {}) {
  await sceneBrowser('dual-graph', review, async ({client, read, viewport, navigate, frame, expect, point, press, click, key, drag, screenshot}) => {
    const visible = selector => read(s => !!sceneProbe.find(s)?.checkVisibility(),selector);
    const asset = kind => read(kind => MathWorkspaceTutorialAPI.snapshot().assets.find(a => a.kind === kind),kind);
    const tab = type => read(type => '[data-canvas-tab="' + sceneProbe.panel(type).id + '"]',type);
    const use = s => click(s,true);
    const textIs = text => waitFor(async () => (await frame())?.text === text,5000,text);
    const rect = selector => read(s => sceneProbe.find(s).getBoundingClientRect().toJSON(),selector);
    const reveal = async selector => {
      await read(s => sceneProbe.find(s).scrollIntoView({block:'center', inline:'nearest',behavior:'instant'}),selector);
      await delay(200);
    };
    async function start(query) {
      await navigate(query);
      await read(() => {
        const p = sceneProbe, find = p.find.bind(p);
        p.panel = type => MathWorkspaceTutorialAPI.panels().find(a => !a.closed && a.definition.id === type);
        p.board = () => p.panel('mosaic-view')?.propertyRenderer?.editor;
        p.graph = () => p.panel('dual-graph-view')?.propertyRenderer?.editor;
        p.find = s => find(s) || (s.startsWith('#dual-graph') || s.includes('Coefficient of') || s==='#graph-points'
          ? p.graph() : p.board())?.environment.document.querySelector(s);
      });
    }
    async function select(s, letter) {
      await use(s);
      await key(letter,'Key'+letter.toUpperCase(),letter.toUpperCase().charCodeAt(0),0,letter);
      await key('Enter','Enter',13);
    }
    const cells = list => read(list => {
      const p = sceneProbe, r = p.find('#mosaic-canvas').getBoundingClientRect(), g = p.board().objectIO('mosaic-geometry');
      return list.map(([row,col]) => {
        const [u,v] = g.cells[(row-1)*g.cols+col-1], x = r.x+u*r.width, y = r.y+v*r.height;
        if (p.hit(x,y)?.id !== 'mosaic-canvas') throw Error('Covered hexagon '+row+','+col);
        return {x,y};
      });
    },list);
    const edge = (i,t) => read((i,t) => {
      const canvas=sceneProbe.find('#dual-graph-canvas'), r=canvas.getBoundingClientRect();
      const path=sceneProbe.graph().objectIO('graph-geometry').edges[i];
      const [u,v]=path[Math.round(t*(path.length-1))], p={x:r.left+r.width*u,y:r.top+r.height*v};
      if (!sceneProbe.contains(canvas,sceneProbe.hit(p.x,p.y))) throw Error('Covered edge '+i);
      return {x:p.x,y:p.y};
    },i,t);
    for (const size of viewports) for (const seed of seeds.length ? seeds : [0]) {
      const [width,height] = size.split('x').map(Number), touch = width <= 620;
      await viewport(width,height,touch);
      const shot = name => seeds.length ? undefined : screenshot(size+'-'+name);
      const both = () => read(() => MathWorkspaceTutorialAPI.panelsFit('dual-graph-view','geometry-view'));
      const check = async (step,done, ...areas) => {
        const f = await expect(step,done);
        assert(f.bar.top >= 0 && f.bar.bottom <= height+1);
        for (const s of areas) if (await visible(s)) {
          const r = await rect(s);
          assert(!overlaps(f.bar,r),'guide covers '+s+' at '+f.text);
          assert(f.holes.some(h => h.left <= r.left+1 && h.right >= r.right-1 &&
            h.top <= Math.max(0,r.top)+1 && h.bottom >= Math.min(height,r.bottom)-1),s+' is lit');
        }
        return f;
      };
      async function forward(step) {
        await expect(step,true);
        await click(next);
        await expect(step+1,false);
      }
      async function open(kind, via) {
        const tile = '[data-asset-key^="'+kind+':"]';
        if (!await visible(tile)) await use('[data-canvas-tab="assets"]');
        const p = await point(tile,.5,.5,true);
        if (!touch && via === 1) {
          await press(p,'right');
          await textIs('Choose Open.');
          await click('#workspace-assets-context-menu:not([hidden]) > button:first-child');
        } else {
          await press(p);
          if (!touch && via === 2) await key('Enter','Enter',13);
          else await press(await point(tile),'left',2);
        }
      }
      async function drawLoop() {
        const path = await cells(loop), first = path[0], entry = path.at(-2);
        // A graph stroke begins near the edge shared with the last bend.
        const input = (phase,p) => touch ? client.send('Input.dispatchTouchEvent',{
          type:['touchStart','touchMove','touchEnd'][phase], touchPoints: phase===2 ? [] : [{...p,id:1}]
        }) : client.send('Input.dispatchMouseEvent',{ type:['mousePressed','mouseMoved','mouseReleased'][phase],
          ...p,button:'left',buttons:phase===2?0:1,clickCount:1 });
        await input(0,{x:first.x+.36*(entry.x-first.x),y:first.y+.36*(entry.y-first.y)});
        let from = first;
        for (const to of path) {
          for (let i=1;i<=7;i++) await input(1,{x:from.x+(to.x-from.x)*i/7,y:from.y+(to.y-from.y)*i/7});
          from = to;
        }
        await input(2,from);
        await delay(200);
      }
      async function changeLength() {
        if (!await visible(edit)) await use(await tab('dual-graph-input'));
        const field = '[aria-label="Length of e'+['₁','₂','₃'][seed%3]+'"]';
        await use(field);
        await textIs('Set a length to 2, or try your own.');
        await shot('length-before');
        await key('a','KeyA',65,2);
        await key('Backspace','Backspace',8);
        await expect(7,false);
        await key('2','Digit2',50,0,'2');
        await key('e','KeyE',69,0,'e');
        await expect(7,false);
        assert.equal((await asset('dual-graph')).data.lengths[seed%3],2);
        await key('Backspace','Backspace',8);
        if (seed%2) {
          await key('.','Period',190,0,'.');
          await key('5','Digit5',53,0,'5');
        }
        await key('Tab','Tab',9);
        if (!await visible(drawing)) await use(await tab('dual-graph-view'));
        await expect(7,true);
        assert.equal((await asset('dual-graph')).data.lengths[seed%3],seed%2?2.5:2);
        await shot('length-after');
      }
      async function createPair() {
        if (!await visible(jacobian)) await use(await tab('dual-graph-input'));
        await use(jacobian);
        await expect(8,false);
        await open('lattice',(seed+1)%3);
        await waitFor(()=>visible('#slice-viewport'),8000,'J is open');
        if (await both() && !(await frame()).done) {
          if ((await frame()).text === 'Press Split view.') await use('#workspace-split-view');
          if (seed%2) await use(await tab('dual-graph-view'));
          if ((await frame()).done) return check(8,true,drawing,'#slice-viewport');
          const f = await expect(8,false);
          assert.match(f.text,/Drag the (G|J) tab onto the (left|right) pane/);
          const which = f.text.includes('G') ? 'dual-graph-view' : 'geometry-view';
          const from = await point(await tab(which),.25,.5,true);
          const pane = await rect('#workspace-canvas-pane-'+(f.text.includes('left')?'primary':'secondary'));
          await shot('pair-before');
          await drag(from,{x:pane.left+pane.width/2,y:pane.top+40});
          await delay(550);
          await check(8,true,drawing,'#slice-viewport');
        }
        await expect(8,true);
        await shot('pair-after');
      }
      async function movePoint(step) {
        const wide = await both(), example = step === 1;
        if (!await visible(drawing)) await use(await tab('dual-graph-view'));
        await reveal(drawing);
        const first = await check(step,false,drawing,...(wide ? ['#slice-viewport'] : []));
        assert.match(first.text,example ? /^Drag a point to another edge/ : /G to add a point/);
        await shot('move-'+step+'-before');
        if(!example) {
          await press(await point(drawing,.08,.08));
          await waitFor(async()=> (await frame())?.hint===(touch?'Tap':'Click')+' directly on an edge.',3000,'missed edge hint');
        }
        const origin = example ? 1 : (seed+1)%3;
        let t = .5;
        if (example || !(seed%2)) {
          if (!example) await press(await edge(origin,t));
          await expect(step,false);
          await drag(await edge(origin,t),await edge(origin,.7));
          await textIs('Drag it past a vertex, onto another edge.');
          await expect(step,false);
          t = .7;
        }
        const destination = (origin+1)%3;
        await drag(await edge(origin,t),await edge(destination,.46));
        assert.equal((await asset('dual-graph')).data.points[0].edge,destination);
        if (!wide) {
          await expect(step,false);
          await textIs('Open J to see it.');
          await use(await tab('geometry-view'));
        }
        const last = await check(step,true,'#slice-viewport',...(wide?[drawing]:[]));
        if (wide) {
          assert.deepEqual(last.bar,first.bar,'the guide stays still on completion');
          assert.deepEqual(last.rings,first.rings);
        }
        assert.equal(last.text,'D follows p₁ along G in J: this is the Abel–Jacobi map p ↦ p − p₀. ✨');
        await shot('move-'+step+'-after');
        if (example && wide) {
          // Extra points are fine: the sentence names the divisor instead.
          await press(await edge(0,.6));
          await use('[aria-label="Coefficient of p₂"]');
          await key('a','KeyA',65,2);await key('2','Digit2',50,0,'2');await key('Tab','Tab',9);
          await textIs('Points of J are divisor classes of degree 0. D marks p₁ + 2p₂ − 3p₀.');
          assert.deepEqual((await frame()).bar,last.bar);
          await shot('move-'+step+'-divisor');
        }
        const saved = await asset('dual-graph');
        await click(next);
        await waitFor(async () => !(await frame()));
        assert.deepEqual(await asset('dual-graph'),saved,'Done leaves the divisor in place');
      }
      try {
        await start(lesson+'&mode=result');
        await waitFor(()=>visible(note),15000,'result');
        assert.equal(await read(n=>document.querySelector(n+' > p').textContent,note),
          await both() ? 'Drag p₁ along G.' : 'Drag p₁ along G, then open J.');
        assert.equal((await asset('dual-graph')).data.metric,true);
        assert.deepEqual((await asset('dual-graph')).data.lengths,[1,1,1]);
        assert.deepEqual((await asset('dual-graph')).data.points,[{edge:1,at:.5,coefficient:1}]);
        assert(await visible(drawing));
        assert.equal(await visible('#slice-viewport'),await both());
        if (await both()) assert((await rect(drawing)).left < (await rect('#slice-viewport')).left);
        assert(!overlaps(await rect(note),await rect(drawing)));
        await shot('result');
        await use(note+' .workspace-tutorial-actions button');
        await expect(1,false);
        await movePoint(1);
        await start(lesson);
        await expect(1,false);
        await click(next);
        await expect(1,false);
        await use('[data-assets-create]');
        await use('[data-create-group] [data-create-kind="mosaic-diagram"]');
        await expect(1,false);
        await select('[data-mosaic-diagram-type]','g');
        await forward(1);
        await reveal(mosaic);
        const startLoop = await check(2,false,mosaic);
        await textIs('Draw the highlighted loop in one stroke.');
        await shot('loop-before');
        const [a,b] = await cells(loop.slice(0,2));
        await press({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
        await waitFor(async () => (await frame())?.hint === 'Drag all the way around the loop.',3000,'click the loop');
        await drawLoop();
        const finishLoop = await check(2,true,mosaic);
        assert.deepEqual(finishLoop.bar,startLoop.bar);
        assert.deepEqual(finishLoop.holes.at(-1),startLoop.holes.at(-1),'the board stays lit as the trace disappears');
        await shot('loop-after');
        await forward(2);
        await use('.workspace-young-display-options > summary');
        await select(action,'a');
        await reveal(mosaic);
        const markers = () => read(()=>document.querySelectorAll('.workspace-tutorial-ring[data-circle]:not([hidden])').length);
        await waitFor(async()=>await markers()===2,5000,'both junctions');
        await shot('junctions-before');
        const targets = await cells(junctions);
        if (seed%2) targets.reverse();
        await press(targets[0]);
        await expect(3,false);
        assert.equal(await markers(),1);
        await press(targets[1]);
        await check(3,true,mosaic);
        await shot('junctions-after');
        await forward(3);
        await select(action,'d');
        await reveal(mosaic);
        await textIs('Draw the highlighted edge between them.');
        const [left,right] = await cells(junctions);
        assert(await read((a,b) => [...document.querySelectorAll('.workspace-tutorial-ring polyline')].some(line => {
          const r = line.ownerSVGElement.getBoundingClientRect();
          return r.left <= a.x && r.right >= b.x && r.top < a.y && r.bottom > a.y;
        }),left,right),'a visible stroke spans the vertices');
        await shot('edge-before');
        await press(left);
        await waitFor(async () => (await frame())?.hint === 'Drag from one vertex to the other.',3000,'click instead of drag');
        await drag(left,right);
        await check(4,true,mosaic);
        await textIs('Now there are 2 independent loops. Press Next.');
        await shot('edge-after');
        await forward(4);
        await use('[data-mosaic-generate="dual-graph"]');
        await forward(5);
        assert.equal((await asset('dual-graph')).data.edges.length,3);
        assert.equal((await asset('dual-graph')).data.metric,false);
        if (!await visible(graphType)) await use(await tab('dual-graph-input'));
        await reveal(graphType);
        await textIs('Set Type to Metric graph.');
        assert.equal(await read(s=>sceneProbe.find(s).value,graphType),'dual');
        await shot('metric-before');
        await select(graphType,'m');
        await expect(6,true);
        assert.equal((await asset('dual-graph')).data.metric,true);
        await shot('metric-after');
        await forward(6);
        await changeLength();
        await forward(7);
        await click(back);
        await expect(7,true);
        await forward(7);
        await createPair();
        await forward(8);
        await movePoint(9);
        console.log('PASS Tropical Jacobian result, guide, Back, drafts and dragging',size,seed);
      } catch (error) {
        console.error(size,seed,await frame());
        await screenshot(size+'-failure');
        throw error;
      }
    }
  });
}

module.exports = {run};
if (require.main === module) {
  const args = process.argv.slice(2);
  const viewports = args.filter(a=>a.startsWith('--viewport=')).flatMap(a=>a.slice(11).split(','));
  const seeds = args.filter(a=>a.startsWith('--seed=')).map(a=>Number(a.slice(7)));
  run({seeds, viewports:viewports.length ? viewports : undefined}).catch(error=>{console.error(error.stack || error); process.exitCode=1;});
}

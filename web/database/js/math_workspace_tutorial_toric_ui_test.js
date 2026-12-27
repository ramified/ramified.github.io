'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, guide, next, back, canvas } = require('./math_workspace_tutorial_scene_ui.js');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-27-toric-tutorial');
const note = '#workspace-tutorial-note', how = note + ' .workspace-tutorial-actions button';
const modify = '[data-panel-type="fan-input"]', preset = '#toric-fan-preset';
const dimension = modify + ' [aria-label="Ambient dimension"]', summary = '.workspace-young-display-options > summary';
const tile = '[data-asset-key^="fan:"]', choice = '[data-create-group] [data-create-kind="fan"]';
const menu = '#workspace-assets-context-menu:not([hidden]) > button';
const weighted = 'weighted-projective-space';
const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
// The interior samples work in both fans. Only the third ray moves.
const cones = [[1.4,1.3],[-1.6,1],[1,-1.7]], rays = [[1.7,0],[0,1.7],[-1.5,-1.5]], origin = [0,0];

async function run({ seeds = [], viewports = ['1280x720','390x740'] } = {}) {
  await sceneBrowser('fan', review, async ({ client, read, viewport, navigate, state, expect, frame, point, press, click, key, drag, screenshot }) => {
    for (const size of viewports) {
      const [width,height] = size.split('x').map(Number), touch = width <= 620, verb = touch ? 'Tap' : 'Click';
      const start = Date.now();
      await viewport(width,height,touch);
      const shot = name => seeds.length ? undefined : screenshot(size + '-' + name);
      const textIs = text => waitFor(async () => (await frame())?.text === text, 4000, text);
      const visible = selector => read(s => !!sceneProbe.find(s)?.checkVisibility(), selector);
      const use = selector => click(selector,true);
      const selected = () => read(() => sceneProbe.view().propertyRenderer.editor.objectIO('toric-pick')?.face?.key);
      async function check(step, done) {
        const f = await expect(step,done);
        assert(f.bar.top >= 0 && f.bar.bottom <= height+1, 'guide fits the viewport');
        for (const area of [f.canvas,...f.rings].filter(Boolean))
          assert(!overlaps(f.bar,area), 'guide clears the picture and cue at ' + step + ': ' + f.text);
        if (f.canvas) assert(f.holes.some(h => h.left <= f.canvas.left+1 && h.right >= f.canvas.right-1 &&
          h.top <= f.canvas.top+1 && h.bottom >= f.canvas.bottom-1), 'picture remains lit');
        return f;
      }
      async function revealPicture() {
        await point(canvas,.5,.5,true);
        await waitFor(async () => !/^(Swipe|Scroll)/.test((await frame())?.text || ''),4000,'picture cue');
      }
      async function pick([a,b]) {
        const p = await read((a,b) => {
          const editor = sceneProbe.view().propertyRenderer.editor;
          const c = editor.shadow.getElementById('slice-viewport'), r = c.getBoundingClientRect();
          const scale = Math.min(c.width,c.height)/9.2*editor.objectIO('view').viewport.zoom;
          const x = r.left + r.width*(.5+a*scale/c.width), y = r.top + r.height*(.5-b*scale/c.height);
          return { x,y,hit:sceneProbe.hit(x,y) === c };
        },a,b);
        assert(p.hit, 'uncovered fan at ' + [a,b]);
        await press({x:p.x,y:p.y});
      }
      async function forward(step, redo) {
        await check(step,true);
        await click(next);
        await check(step+1,false);
        if (!redo) return;
        await click(back);
        await check(step,false);
        await redo();
        await check(step,true);
        await click(next);
        await check(step+1,false);
      }
      async function finish(step) {
        await check(step,true);
        assert.equal(await read(s=>document.querySelector(s).textContent,next),'Done');
        const saved = await state(), face = await selected();
        await click(next);
        await waitFor(async () => !(await frame()));
        assert.deepEqual(await state(),saved,'Done leaves the scene alone');
        assert.equal(await selected(),face);
      }
      async function create() {
        await use('[data-assets-create]');
        if (touch) {
          const list = '.workspace-create-results';
          for (let i = 0; i < 8; i++) {
            const swipe = await read((s,c)=>{
              const r=sceneProbe.find(s).getBoundingClientRect(), item=sceneProbe.find(c).getBoundingClientRect();
              if (item.top>=r.top && item.bottom<=r.bottom) return null;
              const delta=item.top+item.height/2-r.top-r.height/2;
              const x=r.left+6, y=delta>0 ? r.bottom-15 : r.top+15;
              return [{x,y},{x,y:y-Math.sign(delta)*Math.min(r.height*0.65,Math.abs(delta))}];
            },list,choice);
            if (!swipe) break;
            await drag(...swipe);
          }
        }
        await use(choice);
        await check(1,true);
        const { asset } = await state();
        assert.equal(asset.plainName,'Σ');
        assert.equal(asset.data.ambientDimension,4);
      }
      async function setDimension() {
        await use(dimension);
        await key('a','KeyA',65,2);
        await client.send('Input.insertText',{text:'2'});
        await check(2,true);
        assert.equal((await state()).asset.data.ambientDimension,2);
      }
      async function open(enter = false) {
        await use(tile);
        if (enter && !touch) await key('Enter','Enter',13);
        else await press(await point(tile),'left',2);
        await check(3,true);
        await revealPicture();
        await textIs('Each cone, each ray and the origin stands for an orbit of the torus. Press Next.');
      }
      async function orbit(step,d,how = false) {
        const instruction = verb + [' the origin.',' a ray.',' inside a colored cone.'][d];
        await revealPicture();
        await textIs(instruction);
        await check(step,false);
        if (!d) assert(await read(() => {
          const ring = document.querySelector('.workspace-tutorial-ring[data-circle]:not([hidden])'), r = ring?.getBoundingClientRect();
          const c = sceneProbe.find('#slice-viewport').getBoundingClientRect();
          return r && Math.abs(r.x+r.width/2-c.x-c.width/2)<2 && Math.abs(r.y+r.height/2-c.y-c.height/2)<2;
        }), 'dashed circle on the origin');
        for (const [other,p] of [origin,rays[0],cones[0]].entries()) if (other !== d) {
          await pick(p);
          await check(step,false);
          await textIs('That is ' + ['the origin','a ray','a cone'][other] + '. ' + instruction);
        }
        for (const seed of seeds) {
          let n = (seed+d) >>> 0;
          for (let i=0;i<6;i++) {
            n = (Math.imul(n,1664525)+1013904223) >>> 0;
            const face = n%7;
            await pick([origin,...rays,...cones][face]);
            await check(step, (face===0 ? 0 : face<=3 ? 1 : 2) === d);
          }
        }
        const name = (how?'how-':'step-') + step;
        const before = await frame();
        await shot(name+'-before');
        await pick([origin,rays[2],cones[0]][d]);
        const after = await check(step,true);
        assert.deepEqual(after.bar,before.bar,'bar stays still at '+name);
        // The dashed circle leaves with the step it belongs to; nothing else moves.
        assert.deepEqual(after.rings,d ? before.rings : [],'ring stays still at '+name);
        assert.deepEqual(after.holes.slice(after.rings.length),before.holes.slice(before.rings.length),'spotlight stays still at '+name);
        const text = ['Here no coordinate is 0: the open orbit.', 'Here only x₃ = 0: a line without two points.',
          'Here x₁ = x₂ = 0: the fixed point [0 : 0 : 1].'][d];
        await textIs(text + (how && !d ? ' Press Done.' : ' Press Next.'));
        await shot(name+'-after');
        if (d) {
          await pick(d===2 ? cones[1] : rays[1]);
          await textIs(d===2 ? 'Here x₂ = x₃ = 0: the fixed point [1 : 0 : 0]. Press Next.'
            : 'Here only x₂ = 0: a line without two points. Press Next.');
          await pick(origin);
          await check(step,false);
          await pick(d===2 ? cones[2] : rays[0]);
          await check(step,true);
        }
      }
      async function keepModify() {
        await use(modify+' > .card-head [data-workspace-card-action="hide"]');
        await delay(200);
        assert(await read(()=>!!sceneProbe.input()),'Modify stays open in the guide');
      }
      async function findSingularity() {
        await point(preset,.5,.5,true);
        await textIs('Set fan preset to weighted P(1,1,2).');
        await check(7,false);
        await shot('preset-before');
        await click(preset);
        await key('End','End',35);
        await key('Enter','Enter',13);
        await waitFor(async () => (await state()).asset.data.preset === weighted,5000,'weighted fan');
        if (!await visible(canvas)) await use(await read(()=>`[data-canvas-tab="${sceneProbe.view().id}"]`));
        await revealPicture();
        await textIs('One fixed point is now singular. Find its cone.');
        await shot('preset-after');
        for (const p of cones.slice(0,2)) {
          await pick(p);
          await textIs('This point is smooth. Try another cone.');
          await check(7,false);
        }
        const before = await frame();
        await pick(cones[2]);
        const after = await check(7,true);
        assert.deepEqual(after.bar,before.bar);
        assert.deepEqual(after.rings,before.rings);
        await textIs('det((1, 0), (−1, −2)) = −2, not ±1, so this point is singular. ✨');
        assert.match(await read(()=>sceneProbe.find('#tropical-projection-note').textContent),/singular fixed point/);
        await shot('singular');
        if (!seeds.length && width >= 1280) await screenshot(size+'-determinant-4x',await read(s=>{
          const {x,y,width,height}=document.querySelector(s+' [aria-live]').getBoundingClientRect();
          return {x:x+scrollX,y:y+scrollY,width,height,scale:4};
        },guide));
      }

      try {
        await navigate('?tutorial=toric&mode=result');
        await waitFor(()=>visible(how),15000,'result');
        assert.equal((await state()).asset.data.ambientDimension,2);
        assert.equal(await read(n=>document.querySelector(n+' h2').textContent,note),'Three points, three lines and one open orbit make up P². ✨');
        assert.equal(await read(n=>document.querySelector(n+' > p').textContent,note),verb+' a cone, a ray or the origin.');
        assert.deepEqual(await read(()=>MathWorkspaceTutorialAPI.panels().filter(p=>!p.closed&&p.location==='side')
          .map(p=>p.definition.id)),['fan-orbits']);
        assert(!await read(s=>{
          const a=document.querySelector(s).getBoundingClientRect(), b=sceneProbe.find('#slice-viewport').getBoundingClientRect();
          return a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
        },note),'result note clears the fan');
        await shot('result');
        await pick(cones[0]);
        await click(how);
        await check(1,false);
        await pick(cones[0]); // Repeating the very same choice is a fresh click.
        await check(1,true);
        await pick(origin);
        for (let step=1;step<=3;step++) {
          await orbit(step,3-step,true);
          if (step<3) await forward(step);
        }
        await finish(3);

        await navigate('?tutorial=toric');
        await check(1,false);
        await click(next);
        await check(1,false);
        await create();
        await forward(1,create);
        await setDimension();
        await forward(2,setDimension);
        await open();
        await forward(3,()=>open(true));
        if (!(await state()).menu) await use(summary);
        for (const [selector,label] of [['[data-layer-control="visible"][data-scene-asset^="fan:"]','Σ'],
          ['.workspace-scene-choice-row:has([data-scene-asset^="fan:"]) [data-layer-control="labels"]','Labels']]) {
          await use(selector);
          await textIs('Tick '+label+'.');
          await check(4,false);
          await use(selector);
        }
        await use(summary);
        for (let step=4;step<=6;step++) {
          await orbit(step,6-step);
          await forward(step,async()=>{
            await revealPicture();
            await pick([cones[0],rays[2],origin][step-4]);
          });
        }
        await keepModify();
        await findSingularity();
        await click(back);
        await check(6,false);
        assert.equal((await state()).asset.data.preset,'projective-space','Back undoes the weighted preset');
        await revealPicture();
        await pick(origin);
        await forward(6);
        await findSingularity();
        await finish(7);
        assert.equal((await state()).asset.data.preset,weighted);
        console.log('PASS toric result, walkthrough, guide, wrong clicks, recovery and Back',size,seeds,Date.now()-start,'ms');
      } catch (error) {
        await screenshot(size+'-failure');
        console.error(size,await frame());
        throw error;
      }
    }
  });
}

module.exports = { run };
if (require.main === module) {
  const args = process.argv.slice(2);
  const viewports = args.filter(a=>a.startsWith('--viewport=')).flatMap(a=>a.slice(11).split(','));
  const seeds = args.filter(a=>a.startsWith('--seed=')).map(a=>Number(a.slice(7)));
  run({ seeds, viewports:viewports.length ? viewports : undefined }).catch(error=>{console.error(error.stack || error);process.exitCode=1;});
}

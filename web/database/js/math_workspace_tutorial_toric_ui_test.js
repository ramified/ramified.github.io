'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, guide, next, back, canvas } = require('./math_workspace_tutorial_scene_ui.js');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-28-toric-own-colours-rings');
const note = '#workspace-tutorial-note', how = note + ' .workspace-tutorial-actions button';
const modify = '[data-panel-type="fan-input"]', preset = '#toric-fan-preset';
const summary = '.workspace-young-display-options > summary', tile = '[data-asset-key^="fan:"]';
const polyTile = '[data-asset-key^="polytope:"]', createPoly = modify + ' [aria-label="Create polytope"]';
const weighted = 'weighted-projective-space';
const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
// The interior samples work in both fans. Only the third ray moves.
const cones = [[1.4,1.3],[-1.6,1],[1,-1.7]], rays = [[1.7,0],[0,1.7],[-1.5,-1.5]], origin = [0,0];

async function run({ lesson='toric', seeds = [], viewports = ['1280x720','390x740'] } = {}) {
  assert(['toric','dual-cones','affine-charts','gluing-charts'].includes(lesson));
  const affine=lesson==='affine-charts', dual=lesson==='dual-cones', isCone=affine||dual, kind=isCone?'cone':'fan';
  const dimension='[data-panel-type="'+kind+'-input"] [aria-label="Ambient dimension"]';
  const choice='[data-create-group] [data-create-kind="'+kind+'"]';
  await sceneBrowser(kind, review, async ({ client, read, viewport, navigate, state, expect, frame, point, press, click, key, drag, screenshot }) => {
    client.socket.addEventListener('message',event=>{
      const {method,params}=JSON.parse(event.data);
      if(method==='Page.javascriptDialogOpening'&&params.message.startsWith('Replace all generators')) client.send('Page.handleJavaScriptDialog',{accept:true});
    });
    for (const size of viewports) {
      const [width,height] = size.split('x').map(Number), touch = width <= 620, verb = touch ? 'Tap' : 'Click';
      const start = Date.now();
      await viewport(width,height,touch);
      const shot = name => seeds.length ? undefined : screenshot(lesson+'-'+size + '-' + name);
      const textIs = text => waitFor(async () => (await frame())?.text === text, 4000, text);
      const visible = selector => read(s => !!sceneProbe.find(s)?.checkVisibility(), selector);
      const use = selector => click(selector,true);
      async function visit(query) {
        await navigate(query);
        await read(isCone=>{
          const api=MathWorkspaceTutorialAPI;
          sceneProbe.right = p => {
            const key=p.computation.refs.nodes[0];
            return isCone ? api.snapshot().assets.some(a=>api.assetKey(a)===key && a.data.constructionMode==='dual')
              : key.startsWith('polytope:');
          };
          sceneProbe.pair = right => api.panels().find(p=>!p.closed && p.definition.id==='geometry-view' && sceneProbe.right(p)===right);
          if (isCone) sceneProbe.view=()=>sceneProbe.pair(true) || sceneProbe.pair(false);
        },isCone);
      }
      const panels = () => read(() => MathWorkspaceTutorialAPI.panels().filter(p => !p.closed && p.definition.id === 'geometry-view').map(p => {
        const root = p.propertyRenderer.editor.shadow, c = root.getElementById('slice-viewport');
        const menu = root.querySelector('.workspace-young-display-options');
        const mode = root.querySelector('[data-choice="toricMode"][aria-pressed="true"]')?.value;
        return {id:p.id, mode, open:menu.open, options:menu.getBoundingClientRect().toJSON(), poly:sceneProbe.right(p), visible:c.checkVisibility(), rect:c.getBoundingClientRect().toJSON()};
      }));
      const tab = async poly => '[data-canvas-tab="' + (await panels()).find(p => p.poly === poly).id + '"]';
      const selected = () => read(() => sceneProbe.view().propertyRenderer.editor.objectIO('toric-pick')?.face?.key);
      async function check(step, done) {
        const f = await expect(step,done);
        assert(f.bar.top >= 0 && f.bar.bottom <= height+1, 'guide fits the viewport');
        // A phone cannot show the picture, the open options and the guide together; there the cue alone must be clear.
        const pictures = (await panels()).filter(p => p.visible && !(touch && p.open)).flatMap(p => p.open && (!isCone || affine && step===3 && p.poly) ? [p.rect, p.options] : [p.rect])
          .filter(c => c.top < height && c.bottom > 0).map(c => ({...c,top:Math.max(c.top,0),bottom:Math.min(height,c.bottom)}));
        for (const area of [...pictures,...f.rings])
          assert(!overlaps(f.bar,area), 'guide clears the pictures and cue at ' + step + ': ' + f.text);
        for (const c of pictures) assert(f.holes.some(h => h.left <= c.left+1 && h.right >= c.right-1 &&
          h.top <= c.top+1 && h.bottom >= c.bottom-1), 'each picture remains lit at ' + step);
        return f;
      }
      async function revealPicture() {
        await point(canvas,.5,.5,true);
        await waitFor(async () => !/^(Swipe|Scroll)/.test((await frame())?.text || ''),4000,'picture cue');
      }
      async function pick([a,b],poly=false) {
        const p = await read((a,b,poly) => {
          const panel = sceneProbe.pair(poly);
          const editor = panel.propertyRenderer.editor;
          const c = editor.shadow.getElementById('slice-viewport'), r = c.getBoundingClientRect();
          const scale = Math.min(c.width,c.height)/9.2*editor.objectIO('view').viewport.zoom;
          const x = r.left + r.width*(.5+a*scale/c.width), y = r.top + r.height*(.5-b*scale/c.height);
          return { x,y,hit:sceneProbe.hit(x,y) === c };
        },a,b,poly);
        assert(p.hit, 'uncovered picture at ' + [a,b]);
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
        assert.equal(asset.plainName,isCone?'σ':'Σ');
        assert.equal(asset.data.ambientDimension,4);
      }
      async function setDimension() {
        await use(dimension);
        await key('a','KeyA',65,2);
        await client.send('Input.insertText',{text:'2'});
        await waitFor(async ()=>(await state()).asset.data.ambientDimension===2,5000,'dimension applied');
        await check(2,!isCone);
        if (isCone) await selectPreset();
      }
      async function makePoly() {
        await point(createPoly,.5,.5,true);
        await textIs('Press Create polytope.');
        const y = await read(s=>document.querySelector(s).getBoundingClientRect().top,createPoly);
        await click(createPoly);
        await check(3,true);
        await textIs('P is the polytope of Σ. Press Next.');
        assert.equal(await read(s=>document.querySelector(s).getBoundingClientRect().top,createPoly),y);
        await click(createPoly);
        assert.equal(await read(()=>MathWorkspaceTutorialAPI.snapshot().assets.filter(a=>a.kind==='polytope').length),1);
      }
      async function open(enter = false) {
        const first = isCone ? '[data-asset-key="' + (await state()).key + '"]' : tile;
        await use(first);
        if (enter && !touch) await key('Enter','Enter',13);
        else await press(await point(first),'left',2);
        await waitFor(async ()=>(await panels()).length===1,5000,'first picture open');
        await check(4,!isCone);
        if (!isCone) {
          await revealPicture();
          await textIs('Σ is open. Press Next.');
        }
      }
      async function pair(menu = false) {
        if (isCone) await open(menu);
        const first=isCone?'σ':'Σ', second=isCone?'σ∨':'P';
        const selector=isCone ? await read(()=>{
          const api=MathWorkspaceTutorialAPI, d=api.snapshot().assets.find(a=>a.data.constructionMode==='dual');
          return '[data-asset-key="'+api.assetKey(d)+'"]';
        }) : polyTile;
        if (!await visible(selector)) await use('[data-canvas-tab="assets"]');
        await point(selector,.5,.5,true);
        await textIs((touch?'Double-tap':'Double-click')+' '+second+' to open it.');
        if (menu && !touch) {
          await press(await point(selector),'right');
          await textIs('Choose Open.');
          await click('#workspace-assets-context-menu:not([hidden]) > button:first-child');
        } else {
          await click(selector);
          await press(await point(selector),'left',2);
        }
        await waitFor(async ()=>(await panels()).length===2,5000,second+' open');
        if (!touch) {
          const from = await point(await tab(false),.25,.5,true);
          await textIs('Drag the '+first+' tab onto the left pane.');
          const pane = await read(()=>document.querySelector('#workspace-canvas-pane-primary').getBoundingClientRect().toJSON());
          await drag(from,{x:pane.left+pane.width/2,y:pane.top+40});
          await textIs(first+' and '+second+', side by side. Press Next.');
        } else await textIs(second+' is open in its own tab. Press Next.');
        await check(isCone?4:5,true);
      }
      async function selectFan() {
        if (!await visible(canvas)) {
          await point(await tab(false),.5,.5,true);
          await textIs('Select the Σ tab to continue.');
          await use(await tab(false));
        }
        await revealPicture();
      }
      const circle = () => read(() => {
        const ring = document.querySelector('.workspace-tutorial-ring[data-circle]:not([hidden])'), r = ring?.getBoundingClientRect();
        const c = sceneProbe.find('#slice-viewport').getBoundingClientRect();
        return !!r && Math.abs(r.x+r.width/2-c.x-c.width/2)<2 && Math.abs(r.y+r.height/2-c.y-c.height/2)<2;
      });
      async function explore(step,order,fromP) {
        await selectFan();
        const cues = ['Now '+verb.toLowerCase()+' the origin.', 'Now '+verb.toLowerCase()+' a ray.', verb+' a cone of Σ'+(touch ? ', then look at the P tab.' : ' and watch P.')];
        const seen = new Set();
        for (const d of order) {
          const first = [2,1,0].find(i => !seen.has(i));
          await textIs(cues[first]);
          assert.equal(await circle(),first===0,'only the origin has a dashed circle');
          const inP = fromP===true || fromP===d;
          if (inP && touch) await use(await tab(true));
          const before = await check(step,false);
          if (!seen.size) await shot('step-'+step+'-before');
          await pick((inP?[[0,0],[-1,.5],[-1,-1]]:[origin,rays[2],cones[0]])[d],inP);
          seen.add(d);
          const after = await check(step,seen.size===3);
          if (inP && touch) await use(await tab(false));
          else if (seen.size===3) {
            assert.deepEqual(after.bar,before.bar,'bar stays still on completion');
            assert.deepEqual(after.holes.slice(after.rings.length),before.holes.slice(before.rings.length));
          }
        }
        await textIs('Each cone, each ray and the origin gives one orbit: 3 + 3 + 1 = 7. Press Next.');
        assert(!await circle());
        await shot('step-'+step+'-after');
        await pick(cones[1]);
        await check(step,true);
      }
      async function modeIs(value) {
        assert.deepEqual((await panels()).map(p => p.mode),[value,value], 'shared Click shows setting');
      }
      async function setting(value,poly=false) {
        const control=async value=>{
          const p=await read(async (poly,value)=>{
            const panel=MathWorkspaceTutorialAPI.panels().find(p=>!p.closed&&p.definition.id==='geometry-view'&&
              p.computation.refs.nodes[0].startsWith('polytope:')===poly);
            const root=panel.propertyRenderer.editor.shadow;
            const node=root.querySelector(value?'[data-choice="toricMode"][value="'+value+'"]':'.workspace-young-display-options > summary');
            node.scrollIntoView({block:'center'});
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            const r=node.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
            return {x,y,hit:sceneProbe.contains(node,sceneProbe.hit(x,y))};
          },poly,value);
          assert(p.hit,'mode control is reachable');
          return {x:p.x,y:p.y};
        };
        if (!(await panels()).find(p=>p.poly===poly).open) await press(await control(''));
        const pos=await control(value);
        await textIs('Set Click shows to '+value[0].toUpperCase()+value.slice(1)+'.');
        await press(pos);
        await modeIs(value);
        await revealPicture();
      }
      async function learn(step,mode,fromP=false,detour=false) {
        const closure=mode==='closure', correct=closure?rays[0]:cones[0];
        await modeIs(closure?'orbit':'closure');
        if (closure) {
          await point(summary,.5,.5,true);
          await textIs('Open Display options.');
        }
        if (detour) {
          await point(canvas,.5,.5,true);
          await pick(correct);
          await check(step,false);
        }
        await setting(mode,fromP);
        const prompt=verb+(closure?' a ray.':' a cone.');
        await textIs(prompt);
        await check(step,false);
        await pick(closure?cones[0]:rays[0]);
        await textIs('That is '+(closure?'a cone. ':'a ray. ')+prompt);
        const before=await check(step,false);
        await shot('step-'+step+'-before');
        await pick(fromP?(closure?[-1,.5]:[-1,-1]):correct,fromP);
        const after=await check(step,true);
        await textIs(closure?'The closure adds both ends: this is a P¹. Press Next.':'Near every corner, P² looks like ℂ². Press Next.');
        assert.deepEqual(after.bar,before.bar);
        assert.deepEqual(after.holes,before.holes);
        await shot('step-'+step+'-after');
        if(detour) {
          await use('[data-choice="toricMode"][value="orbit"]');
          await check(step,false);
          await setting(mode);
          await check(step,false);
          await pick(correct);
          await check(step,true);
        }
      }
      async function keepModify() {
        await use(modify+' > .card-head [data-workspace-card-action="hide"]');
        await delay(200);
        assert(await read(()=>!!sceneProbe.input()),'Modify stays open in the guide');
      }
      async function findSingularity(step,fromP=false) {
        await point(preset,.5,.5,true);
        await textIs('Set fan preset to weighted P(1,1,2).');
        await check(step,false);
        await shot('preset-before');
        await click(preset);
        await key('End','End',35);
        await key('Enter','Enter',13);
        await waitFor(async () => (await state()).asset.data.preset === weighted,5000,'weighted fan');
        await selectFan();
        await textIs('One chart is not ℂ² now. Find its cone.');
        await shot('preset-after');
        for (const p of cones.slice(0,2)) {
          await pick(p);
          await textIs('This chart is ℂ². Try another cone.');
          await check(step,false);
        }
        const before = await frame();
        await pick(fromP?[-1,1]:cones[2],fromP);
        const after = await check(step,true);
        assert.deepEqual(after.bar,before.bar);
        assert.deepEqual(after.rings,before.rings);
        await textIs('Its parallelogram has area 2, not 1, so this corner is singular. ✨');
        assert.match(await read(()=>sceneProbe.find('#tropical-projection-note').textContent),/is singular: 1 \+ 2 \+ 1 = 4 orbits/);
        await shot('singular');
        if (!seeds.length && width >= 1280) for (const poly of [false,true]) await screenshot(size+(poly?'-polytope-4x':'-box-4x'),(await read(poly=>{
          const panel = MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id==='geometry-view' &&
            p.computation.refs.nodes[0].startsWith('polytope:')===poly);
          const {x,y,width,height}=panel.propertyRenderer.editor.shadow.getElementById('slice-viewport').getBoundingClientRect();
          return {x:x+scrollX,y:y+scrollY,width,height,scale:4};
        },poly)));
      }

      const caption = () => read(()=>sceneProbe.pair(true).propertyRenderer.editor.shadow.getElementById('tropical-projection-note').textContent);
      const ring = power => 'ℂ[σ∨ ∩ M] = ℂ[f, g, h]/(fh − g'+power+')';
      const captionIs = async text => { await waitFor(async()=>await caption()===text,5000,text).catch(()=>{}); assert.equal(await caption(),text); };
      const rayCue = touch?'Tap a side of σ∨, between two dots.':'Click a ray of σ.';
      const coneRays = async () => (await state()).asset.data.generators.map(g=>g.coordinates).join('|');
      async function selectPreset() {
        const selector='#toric-cone-preset';
        await point(selector,.5,.5,true);
        await textIs('Set preset to singular simplicial.');
        await click(selector);
        await key('Home','Home',36);
        for(let i=0;i<2;i++) await key('ArrowDown','ArrowDown',40);
        await key('Enter','Enter',13);
        await textIs('Press apply.');
        await use('#toric-cone-apply-preset');
        await waitFor(async()=>await coneRays()==='1,0|1,2',5000,'rays applied');
        if (affine) await captionIs(ring('²'));
      }
      async function changeRay(step, value) {
        const field='#toric-cone-generators [data-toric-coordinate="1"] + [data-toric-coordinate="1"]';
        const apply='#toric-cone-apply-manual';
        await point(field,.5,.5,true);
        await textIs('Set the 2 in u₂ to '+(dual?'1.':'3.'));
        await click(field);
        await key('a','KeyA',65,2);
        await client.send('Input.insertText',{text:String(value)});
        await point(apply,.5,.5,true);
        await textIs('Press apply manual.');
        await check(step,false);
        assert.equal(await coneRays(),'1,0|1,2');
        await shot('matrix-before');
        await click(apply);
        await check(step,true);
        assert.equal(await coneRays(),'1,0|1,'+value);
        await textIs(affine?'Now fh = g³: each cone has its own ring. ✨':value===1?'A narrower σ gives a wider σ∨. ✨':'A wider σ gives a narrower σ∨. ✨');
        if (affine) await captionIs(ring('³'));
        await shot('matrix-after');
      }
      async function dualGuide(result,seed) {
        if (!result) {
          const actions=[create,setDimension,()=>use('[aria-label="Create dual cone"]'),pair];
          for (const [i,act] of actions.entries()) {
            await act();
            await forward(i+1,i===3?()=>pair(true):act);
          }
          await captionIs(ring('²'));
        }
        const step=result?1:5;
        async function chooseRay(fromDual) {
          await revealPicture();
          await textIs(rayCue);
          await pick([0,0],touch);
          await check(step,false);
          await textIs('That is the origin. '+rayCue);
          if (!touch) await captionIs('Here ⟨m, u⟩ ≥ 0 for every u in σ.');
          await pick([1.5,1.5],touch);
          await textIs('That is the cone. '+rayCue);
          if (!touch) await captionIs('Here ⟨m, u₁⟩ = ⟨m, u₂⟩ = 0.');
          await textIs(rayCue);
          const before=await check(step,false);
          await shot('ray-before');
          await pick(fromDual?[0,1.5]:[1.5,0],fromDual);
          assert.deepEqual((await check(step,true)).bar,before.bar);
          await captionIs('Here ⟨m, u₁⟩ = 0.');
          await shot('ray-after');
        }
        await chooseRay(touch||!!(seed&1));
        await forward(step,()=>chooseRay(touch||!(seed&1)));
        await changeRay(step+1,(result!==!!(seed&2))?3:1);
        await finish(step+1);
      }
      async function affineGuide(result,seed) {
        if (!result) {
          const axis=seed&1?[0,1]:[1,0];
          const first=async()=>{
            await revealPicture();
            await textIs(verb+' a lattice point of σ∨.');
            await captionIs('The lattice points of σ∨ are a basis of the ring ℂ[σ∨ ∩ M].');
            await pick([0,0],true); await check(1,false);
            await captionIs('(0, 0) is the function 1.');
            await pick([2,1],true); await check(1,true);
            await captionIs('(2, 1) = 2(1, 0) + (0, 1).');
            await pick(axis,true); await check(1,true);
            await captionIs('('+axis.join(', ')+') is not a sum of other points.');
          };
          const minimal=async wrong=>{
            await revealPicture();
            await textIs('Generators give every point by adding. '+verb+' a point that is not a sum.');
            if (wrong) {
              await pick([0,0],true); await check(2,false);
              await textIs('That is the function 1. Try another point.');
              await pick([2,0],true); await check(2,false);
              await textIs('That is a sum. Try another point.');
            }
            await pick(axis,true); await check(2,true);
          };
          const labels=async()=>{
            if (!(await panels()).find(p=>p.poly).open) {
              await point(summary,.5,.5,true);
              await textIs('Open Display options.');
              await click(summary);
            }
            const box=await read(()=>'[data-scene-asset="'+sceneProbe.pair(true).computation.refs.nodes[0]+'"]');
            const selector='.workspace-scene-choice-row:has('+box+') [data-layer-control="labels"]';
            await point(selector,.5,.5,true);
            await textIs('Tick Labels.');
            await shot('labels-before');
            await click(selector); await check(3,true);
            await shot('labels-after');
          };
          await first(); await forward(1,first);
          await minimal(false); await forward(2,()=>minimal(true));
          await labels(); await forward(3,labels);
          await selectPreset(); await forward(4,selectPreset);
        }
        const step=result?1:5;
        async function relation() {
          await revealPicture();
          await textIs(verb+' the dashed circle.');
          assert(await read(()=>!!document.querySelector('.workspace-tutorial-ring[data-circle]:not([hidden])')));
          await pick([2,-1],true); await check(step,false);
          await captionIs('f is not a sum of other points: a minimal generator.');
          await shot('relation-before');
          await pick([2,0],true); await check(step,true);
          await captionIs('This point is the function g² = fh.');
          await shot('relation-after');
        }
        await relation(); await forward(step,relation);
        await changeRay(step+1,3);
        await finish(step+1);
      }
      async function glueGuide(result,seed) {
        const pControl=async selector=>{
          const p=await read(async selector=>{
            const panel=MathWorkspaceTutorialAPI.panels().find(p=>!p.closed&&p.computation?.refs.nodes?.[0]?.startsWith('polytope:'));
            const node=panel.propertyRenderer.editor.shadow.querySelector(selector);
            node.scrollIntoView({block:'center'});
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            const r=node.getBoundingClientRect();
            const x=r.x+r.width/2,y=r.y+r.height/2;
            return {x,y,hit:sceneProbe.contains(node,sceneProbe.hit(x,y))};
          },selector);
          return p;
        };
        async function revealP() {
          if (!(await panels()).find(p=>p.poly).visible) await use(await tab(true));
          await pControl(canvas);
          await waitFor(async()=>!/^(Scroll|Swipe)/.test((await frame()).text));
        }
        async function enable() {
          await revealP();
          if (!(await panels()).find(p=>p.poly).open) await press(await pControl(summary));
          const box=await pControl('[data-layer-control="coordinates"]');
          await textIs('Tick Coordinates.');
          assert(box.hit);
          await shot('coordinates-before');
          await press(box); await check(1,true);
          await shot('coordinates-after');
        }
        if(!result) {await enable(); await forward(1,enable);}
        const start=result?1:2;
        const corner=async()=>{
          await revealP();
          await pick(seed&1?[0,-1]:[0,0],true); await check(start,false);
          await pick([-1,-1],true); await check(start,true);
          await shot('corner');
        };
        await corner(); await forward(start,corner);
        const first=async()=>{
          await revealP();
          await pick([-1,-1],true); await check(start+1,false);
          await pick(touch?[0,-1]:rays[1],touch); await check(start+1,true);
          assert.equal(await caption(),'Glued where f ≠ 0: (f, g) ↦ (f⁻¹, f⁻¹g).');
        };
        await first(); await forward(start+1,first);
        const other=async()=>{
          await revealP();
          await pick([0,-1],true); await check(start+2,false);
          await pick([-1,.5],true); await check(start+2,true);
          await shot('another-side');
        };
        await other(); await forward(start+2,other);
        await use(preset); await key('End','End',35); await key('Enter','Enter',13);
        await waitFor(async()=>(await state()).asset.data.preset===weighted);
        await revealP();
        await pick([-1,0],true);
        await textIs('One end is singular. Try another side.');
        await check(start+3,false);
        await pick([0,-1],true);
        await check(start+3,true);
        assert.equal(await caption(),'Glued where f ≠ 0: (f, g) ↦ (f⁻¹, f⁻²g).');
        await shot('weighted-side');
        await finish(start+3);
      }
      async function postscript(seed) {
        await visit('?tutorial='+lesson+'&mode=result');
        await waitFor(()=>visible(how),15000,'result');
        assert.equal(await read(n=>document.querySelector(n+' h2').textContent,note),dual?'A cone and its dual cone. ✨':affine?'Lattice points are functions on the chart. ✨':'A side of P glues two charts. ✨');
        await captionIs(isCone?ring('²'):'Glued where f ≠ 0: (f, g) ↦ (f⁻¹, f⁻¹g).');
        if (isCone) {
          assert.equal(await read(n=>document.querySelector(n+' > p').textContent,note),dual?rayCue:verb+' a lattice point.');
          const pair=await panels(), left=pair.find(p=>!p.poly), right=pair.find(p=>p.poly);
          assert.equal(pair.length,2);
          assert(right.visible && (touch?!left.visible:left.visible && left.rect.left<right.rect.left));
          assert(await read(()=>sceneProbe.input().location==='side' && sceneProbe.input().assetKey===MathWorkspaceTutorialAPI.assetKey(sceneProbe.asset())));
          const box=await read(n=>document.querySelector(n).getBoundingClientRect().toJSON(),note);
          for (const p of pair) if (p.visible) assert(!overlaps(p.rect,box),'result note clears each picture');
        }
        await shot('result');
        const play=dual?dualGuide:affine?affineGuide:glueGuide;
        await click(how); await check(1,false); await play(true,seed);
        await visit('?tutorial='+lesson);
        // The picture still moves by two pixels while the page is opening.
        await waitFor(()=>check(1,false).then(()=>true,()=>false),8000,'first step'); await click(next); await check(1,false); await play(false,seed);
        console.log('PASS',lesson,'result, walkthrough, guide, wrong clicks and Back',size,seed);
      }
      try {
        if (lesson!=='toric') { for (const seed of seeds.length?seeds:[0]) await postscript(seed); continue; }
        await visit('?tutorial=toric&mode=result');
        await waitFor(()=>visible(how),15000,'result');
        assert.equal((await state()).asset.data.ambientDimension,2);
        assert.equal(await read(n=>document.querySelector(n+' h2').textContent,note),'P² has 7 orbits, one for each cone. ✨');
        assert.equal(await read(n=>document.querySelector(n+' > p').textContent,note),verb+' a cone, a ray or the origin.');
        assert.deepEqual(await read(()=>MathWorkspaceTutorialAPI.panels().filter(p=>!p.closed&&p.location==='side')
          .map(p=>p.definition.id)),['fan-input']);
        const result = await panels(), box = await read(s=>document.querySelector(s).getBoundingClientRect().toJSON(),note);
        assert.equal(result.length,2);
        assert.equal(result.filter(p=>p.visible).length,touch?1:2);
        for (const p of result) if (p.visible) assert(!overlaps(p.rect,box),'result note clears each picture');
        if (!touch) assert(result.find(p=>p.poly).rect.left > result.find(p=>!p.poly).rect.left);
        await modeIs('orbit');
        await shot('result');
        await pick(cones[0]);
        await click(how);
        await check(1,false);
        await explore(1,[2,1,0],false);
        await forward(1);
        await learn(2,'closure',!touch);
        await forward(2);
        await learn(3,'chart',!touch);
        await forward(3);
        await findSingularity(4,!touch);
        await finish(4);

        await visit('?tutorial=toric');
        await check(1,false);
        await click(next);
        await check(1,false);
        await create();
        await forward(1,create);
        await setDimension();
        await forward(2,setDimension);
        await makePoly();
        await forward(3,makePoly);
        await open();
        await forward(4,()=>open(true));
        await pair();
        await forward(5,()=>pair(true));
        await selectFan();
        if (!(await state()).menu) await use(summary);
        for (const [selector,label] of [['[data-layer-control="visible"][data-scene-asset^="fan:"]','Σ'],
          ['.workspace-scene-choice-row:has([data-scene-asset^="fan:"]) [data-layer-control="labels"]','Labels']]) {
          await use(selector);
          await textIs('Tick '+label+'.');
          await check(6,false);
          await use(selector);
        }
        await use(summary);
        for (const seed of seeds.length?seeds:[37]) {
          let n = seed >>> 0;
          const order = [0,1,2];
          for(let i=2;i>0;i--) {
            n=(Math.imul(n,1664525)+1013904223)>>>0;
            const j=n%(i+1);
            [order[i],order[j]]=[order[j],order[i]];
          }
          await explore(6,order,true);
          await forward(6);
          await learn(7,'closure',false,true);
          await forward(7);
          await learn(8,'chart',false,true);
          await forward(8);
          await keepModify();
          await findSingularity(9);
          for (const step of [8,7,6]) {
            await click(back);
            await check(step,false);
            await modeIs(step===8?'closure':'orbit');
            assert.equal((await state()).asset.data.preset,'projective-space','Back undoes the weighted preset');
          }
        }
        await explore(6,[1,0,2],1);
        await forward(6);
        await learn(7,'closure',!touch);
        await forward(7);
        await learn(8,'chart');
        await forward(8);
        await findSingularity(9);
        await finish(9);
        assert.equal((await state()).asset.data.preset,weighted);
        const elapsed=Date.now()-start;
        if(!seeds.length) assert(elapsed<100000,'toric guide exceeded 100 s at '+size);
        console.log('PASS toric result, walkthrough, guide, wrong clicks, recovery and Back',size,seeds,elapsed,'ms');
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
  const lesson=args.find(a=>a.startsWith('--lesson='))?.slice(9);
  run({ lesson, seeds, viewports:viewports.length ? viewports : undefined }).catch(error=>{console.error(error.stack || error);process.exitCode=1;});
}

'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, guide, next, back, canvas } = require('./math_workspace_tutorial_scene_ui.js');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-28-toric-notation-and-gluing');
const note = '#workspace-tutorial-note', how = note + ' .workspace-tutorial-actions button';
const modify = '[data-panel-type="fan-input"]', preset = '#toric-fan-preset';
const summary = '.workspace-young-display-options > summary', tile = '[data-asset-key^="fan:"]';
const polyTile = '[data-asset-key^="polytope:"]', createPoly = modify + ' [aria-label="Create polytope"]';
const weighted = 'weighted-projective-space';
// Compare painted edges. The guide snaps to whole pixels while outlines keep fractional coordinates.
const overlaps = (a,b) => Math.round(Math.min(a.right,b.right)) > Math.round(Math.max(a.left,b.left))
  && Math.round(Math.min(a.bottom,b.bottom)) > Math.round(Math.max(a.top,b.top));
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
        const pictures = (await panels()).filter(p => p.visible && !(touch && p.open)).flatMap(p => p.open && (!isCone || affine && step===1 && p.poly) ? [p.rect, p.options] : [p.rect])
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
        if (!isCone) await textIs('Σ is a fan. Press Next.');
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
      async function makeSecond() {
        const button = dual ? '[aria-label="Create dual cone"]' : createPoly;
        await point(button,.5,.5,true);
        await textIs(dual ? 'Press Create dual cone.' : 'Press Create polytope.');
        const top = () => read(s=>document.querySelector(s).getBoundingClientRect().top,button);
        const y = await top(), before = await check(4,false);
        await shot('create-before');
        await click(button);
        const after = await check(4,true);
        await textIs(dual ? 'σ∨ is the dual cone of σ. Press Next.' : 'P is the polytope of Σ. Press Next.');
        assert.deepEqual(after.bar,before.bar);
        assert.equal(await top(),y);
        await shot('create-after');
        await click(button);
        assert.equal(await read(dual=>MathWorkspaceTutorialAPI.snapshot().assets.filter(a=>dual ? a.data.constructionMode==='dual' : a.kind==='polytope').length,dual),1);
      }
      async function open(enter = false) {
        const first = isCone ? '[data-asset-key="' + (await state()).key + '"]' : tile;
        await use(first);
        if (enter && !touch) await key('Enter','Enter',13);
        else await press(await point(first),'left',2);
        await waitFor(async ()=>(await panels()).length===1,5000,'first picture open');
        await check(3,true);
        await revealPicture();
        await textIs(dual ? 'σ is everything between v₁ and v₂. Press Next.' : 'Seven cones that fit together: 3 regions, 3 rays and the origin. Press Next.');
        await shot('open');
      }
      async function pair(menu = false) {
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
          const firstTab = await tab(false);
          await point(firstTab,.25,.5,true);
          await textIs('Drag the '+first+' tab onto the left pane.');
          // On replay via the menu, follow the original cue to cover the other order.
          if (!menu) {
            await click(firstTab);
            await textIs('Drag the '+second+' tab onto the left pane.');
            await check(5,false);
            await shot('tab-click');
          }
          const from = await point(await tab(!menu),.25,.5,true);
          const pane = await read(()=>document.querySelector('#workspace-canvas-pane-primary').getBoundingClientRect().toJSON());
          await drag(from,{x:pane.left+pane.width/2,y:pane.top+40});
          await textIs(first+' and '+second+', side by side. Press Next.');
          const pair = await panels();
          assert(pair.find(p=>p.poly===!menu).rect.left < pair.find(p=>p.poly===menu).rect.left);
          await shot(menu?'menu-drop':'tab-drop');
        } else await textIs(second+' is open in its own tab. Press Next.');
        await check(5,true);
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
      const anyCone=verb+' any cone of Σ: a region, a ray or the origin.';
      async function explore(step,order,fromP) {
        await selectFan();
        const facts=['The inside of P has dimension 2: the orbit is (ℂ*)².', 'This side of P has dimension 1: the orbit is ℂ*.',
          'This corner of P has dimension 0: the orbit is a point.'];
        const total='\nDimension k in P, codimension k in Σ: the orbit is (ℂ*)ᵏ. Press Next.';
        await textIs(anyCone+(touch?'':' Watch P.'));
        assert(!await circle());
        await shot('step-'+step+'-before');
        for (const [i,d] of order.entries()) {
          const inP=fromP===true||fromP===d;
          if(inP&&touch) await use(await tab(true));
          const region=i===1&&order[0]===2?1:0;
          const p=(inP?[[0,0],[-1,.5],region?[2,-1]:[-1,-1]]:[origin,rays[2],cones[region]])[d];
          await pick(p,inP);
          if(!i) {await check(step,false);await pick(p,inP);}
          await check(step,i>=1);
          await textIs(facts[d]+(i?total:' Now '+verb.toLowerCase()+' another cone.'));
          if(inP&&touch) await use(await tab(false));
        }
        await shot('step-'+step+'-after');
        await pick(cones[1]);await check(step,true);await textIs(facts[2]+total);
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
        await textIs(anyCone);
        const first=fromP?[-1,.5]:rays[0];
        await pick(first,fromP);await check(step,false);
        await pick(first,fromP);await check(step,false);
        await textIs((closure?'The closure adds both ends: this is a P¹.':'This side of P has the chart ℂ × ℂ*.')+' Now '+verb.toLowerCase()+' another cone.');
        const before=await check(step,false);
        await shot('step-'+step+'-before');
        await pick(origin,fromP);
        const after=await check(step,true);
        await textIs(closure?'The closure is all of P².\nThe closure adds the boundary of the face in P. Press Next.'
          :'The inside of P has the chart (ℂ*)².\nThe three corner charts ℂ² cover all of P². Press Next.');
        assert.equal(after.bar.left,before.bar.left);
        assert.deepEqual(after.holes,before.holes);
        await shot('step-'+step+'-after');
        if(detour) {
          await use('[data-choice="toricMode"][value="orbit"]');
          await check(step,false);
          await setting(mode);await check(step,false);
          await pick(correct);await check(step,false);await pick(origin);await check(step,true);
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
        await textIs('One corner chart is not ℂ² now. Find its region in Σ.');
        await shot('preset-after');
        for(const [p,what] of [[rays[0],'a ray'],[origin,'the origin']]) {
          await pick(p); await textIs('That is '+what+'. '+verb+' a region of Σ.');
        }
        for (const p of cones.slice(0,2)) {
          await pick(p);
          await textIs('This chart is ℂ². Try another region.');
          await check(step,false);
        }
        const before = await frame();
        await pick(fromP?[-1,1]:cones[2],fromP);
        const after = await check(step,true);
        assert.deepEqual(after.bar,before.bar);
        assert.deepEqual(after.rings,before.rings);
        await textIs('The first lattice points on its two rays span a parallelogram of area 2, not 1: a singular corner. ✨');
        assert.equal(await read(()=>sceneProbe.find('#tropical-projection-note').textContent),'The chart of cone(ρ₁, ρ₃) is singular.');
        await shot('singular');
        if (!seeds.length && width >= 1280) for (const poly of [false,true]) await screenshot(size+(poly?'-polytope-4x':'-box-4x'),(await read(poly=>{
          const panel = MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id==='geometry-view' &&
            p.computation.refs.nodes[0].startsWith('polytope:')===poly);
          const {x,y,width,height}=panel.propertyRenderer.editor.shadow.getElementById('slice-viewport').getBoundingClientRect();
          return {x:x+scrollX,y:y+scrollY,width,height,scale:4};
        },poly)));
      }

      const caption = () => read(()=>sceneProbe.pair(true).propertyRenderer.editor.shadow.getElementById('tropical-projection-note').textContent);
      const ring = power => 'ℂ[σ∨ ∩ N*] = ℂ[x₁'+power+'/x₂, x₁, x₂] ≅ ℂ[z₁, z₂, z₃]/(z₁z₃ − z₂'+power+')';
      const captionIs = async text => { await waitFor(async()=>await caption()===text,5000,text).catch(()=>{}); assert.equal(await caption(),text); };
      const rayCue = touch?'Tap a side of σ∨.':'Click a ray of σ.';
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
      async function changeRay(step) {
        const apply='#toric-cone-apply-manual';
        const field=i=>'#toric-cone-generators [data-toric-coordinate="'+Math.floor(i/2)+'"]'+(i%2?' + [data-toric-coordinate]':'');
        await point(field(3),.5,.5,true);
        await textIs('Set the 2 in v₂ to '+(dual?'1':'3')+', or try your own numbers.');
        await shot('matrix-before');
        async function tryMatrix(values,done,text) {
          const old=await coneRays();
          for(const [i,value] of Object.entries(values)) {
            await use(field(+i));await key('a','KeyA',65,2);
            await client.send('Input.insertText',{text:String(value)});
          }
          await point(apply,.5,.5,true);await textIs('Press apply manual.');
          assert.equal(await coneRays(),old);
          await click(apply);await check(step,done);await textIs(text);
        }
        const same='A multiple spans the same ray, so σ is the same.', line='Give σ two rays that are not on one line.';
        await tryMatrix({0:2},false,same);
        await tryMatrix({3:0},false,line);
        await tryMatrix({3:4},true,dual?'A wider σ gives a narrower σ∨. ✨':'Now z₁z₃ = z₂⁴: each cone has its own ring. ✨');
        if(affine) await captionIs(ring('⁴'));
        await tryMatrix({1:2,3:3},true,dual?'A narrower σ gives a wider σ∨. ✨':'Now 4 generators and 3 relations: each cone has its own ring. ✨');
        await tryMatrix({0:2,1:1,3:2},true,same);
        await tryMatrix({3:0},true,line);
        await tryMatrix({3:dual?1:3},true,dual?'A narrower σ gives a wider σ∨. ✨':'Now z₁z₃ = z₂³: each cone has its own ring. ✨');
        if(affine) await captionIs(ring('³'));
        await shot('matrix-after');
      }
      async function dualGuide(result,seed) {
        if (!result) {
          const actions=[create,setDimension,open,makeSecond,pair];
          for (const [i,act] of actions.entries()) {
            await act();
            await forward(i+1,i===4?()=>pair(true):i===2?()=>open(true):act);
          }
          await captionIs('');
        }
        const step=result?1:6;
        async function chooseRay(fromDual) {
          await revealPicture();
          await textIs(rayCue);
          for(const p of [origin,[1.5,1.5]]) {
            await pick(p,touch);await check(step,false);
            const whole=touch===(p===origin);
            await textIs('The dual of '+(whole?'all of σ is σ∨.':'the origin is the whole plane.')+' Now '+verb.toLowerCase()+(touch?' a side.':' a ray.'));
          }
          await captionIs('');
          const first=fromDual?[0,2.5]:[1.5,0];
          await pick(first,fromDual);await check(step,false);
          await pick(first,fromDual);await check(step,false);
          await textIs('The dual of v₁ is the half-plane ⟨u, v₁⟩ ≥ 0, edge included. Now '+verb.toLowerCase()+' the other '+(touch?'side.':'ray.'));
          await shot('ray-before');
          await pick(fromDual?[3,-1.5]:[1,2],fromDual);
          await check(step,true);
          await textIs('σ∨ = { u ∈ ℝ² | ⟨u, v⟩ ≥ 0 for all v ∈ σ }\nIt is where the two half-planes overlap. Press Next.');
          await captionIs('');
          await shot('ray-after');
          if (!seeds.length && width >= 1280) await screenshot('dual-cones-'+size+'-formula-4x',await read(s=>{
            const {x,y,width,height}=document.querySelector(s+' [aria-live]').getBoundingClientRect();
            return {x:x+scrollX,y:y+scrollY,width,height,scale:4};
          },guide));
        }
        await chooseRay(touch||!!(seed&1));
        await forward(step,()=>chooseRay(touch||!(seed&1)));
        await changeRay(step+1);
        await finish(step+1);
      }
      async function affineGuide(result,seed) {
        if (!result) {
          const enable=async()=>{
            if (!(await panels()).find(p=>p.poly).open) {
              await point(summary,.5,.5,true);await textIs('Open Display options.');await click(summary);
            }
            const selector='[data-layer-control="functions"]';
            await point(selector,.5,.5,true);await textIs('Tick Lattice points.');await shot('dots-before');
            await click(selector);await check(1,true);await captionIs('ℂ[σ∨ ∩ N*] = ℂ[x₁, x₂]');await shot('dots-after');
          };
          const first=async()=>{
            await revealPicture();
            await textIs(verb+' a lattice point of σ∨.');
            for(let i=0;i<2;i++) {await pick(origin,true);await check(2,false);}
            await captionIs('0 represents the basis element 1.');
            await textIs('The point 0 represents the basis element 1. Now '+verb.toLowerCase()+' another point.');
            await pick([2,1],true);await check(2,true);
            await captionIs('2e₁* + e₂* represents the basis element x₁²x₂.');
            await pick(seed&1?[0,1]:[1,0],true);await check(2,true);
          };
          await enable();await forward(1,enable);
          await first();await forward(2,first);
          await selectPreset();await forward(3,selectPreset);
        }
        const step=result?1:4;
        async function relation() {
          await revealPicture();
          await textIs(verb+' the dashed circle.');
          assert(await read(()=>!!document.querySelector('.workspace-tutorial-ring[data-circle]:not([hidden])')));
          await pick([2,-1],true); await check(step,false);
          await captionIs('2e₁* − e₂* represents the basis element x₁²/x₂.');
          await shot('relation-before');
          await pick([2,0],true); await check(step,true);
          await captionIs('2e₁* represents the basis element x₁².');
          await shot('relation-after');
        }
        await relation(); await forward(step,relation);
        await changeRay(step+1);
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
          if((await panels()).find(p=>p.poly).mode!=='chart') {
            const chart=await pControl('[data-choice="toricMode"][value="chart"]');
            await textIs('Set Click shows to Chart.');assert(chart.hit);await press(chart);await modeIs('chart');
          }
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
          for(let i=0;i<2;i++){await pick([-1,-1],true);await check(start,false);}
          await pick([2,-1],true);await check(start,true);
          await captionIs('cone(ρ₂, ρ₃): ℂ[x₂/x₁, 1/x₁]');
          await shot('corner');
        };
        await corner();await forward(start,corner);
        const sides=async()=>{
          await revealP();
          await pick([-1,-1],true);await check(start+1,false);
          await pick([0,-1],true);await check(start+1,false);
          await pick([-1,.5],true);await check(start+1,true);
          assert.equal((await caption()).split('\n').length,3);
          assert.match(await caption(),/Glued where x₂ ≠ 0\./);
          assert(await read(()=>{
            const root=sceneProbe.pair(true).propertyRenderer.editor.shadow;
            const note=root.getElementById('tropical-projection-note');
            return getComputedStyle(note).whiteSpace==='pre-line' &&
              note.getBoundingClientRect().top>=root.getElementById('slice-viewport').getBoundingClientRect().bottom-1;
          }));
          await shot('another-side');
        };
        await sides();await forward(start+1,sides);
        await use(preset);await key('End','End',35);await key('Enter','Enter',13);
        await waitFor(async()=>(await state()).asset.data.preset===weighted);
        await revealP();
        await pick([-1,-1],true);await check(start+2,false);
        await textIs('This chart is still ℂ[x₁, x₂]. Try another one.');
        await pick([0,.5],true);await check(start+2,true);
        await textIs('Now x₁² appears: a different variety. ✨');
        assert.match(await caption(),/Glued where x₁²\/x₂ ≠ 0\./);
        await shot('weighted-side');await finish(start+2);
      }
      async function postscript(seed) {
        await visit('?tutorial='+lesson+'&mode=result');
        await waitFor(()=>visible(how),15000,'result');
        assert.equal(await read(n=>document.querySelector(n+' h2').textContent,note),dual?'A cone and its dual cone. ✨':affine?'Each lattice point of σ∨ represents a basis element. ✨':'A side of P glues two charts. ✨');
        if(isCone) await captionIs(dual?'':ring('²'));
        else assert.match(await caption(),/Glued where x₂ ≠ 0\./);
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
        assert.equal(await read(n=>document.querySelector(n+' > p').textContent,note),verb+' any cone: a region, a ray or the origin.');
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
        await explore(1,[2,2,0],false);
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
        await open();
        await forward(3,()=>open(true));
        await makeSecond();
        await forward(4,makeSecond);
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

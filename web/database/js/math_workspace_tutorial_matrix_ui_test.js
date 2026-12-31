'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser, guide, next, back } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-29-matrix-tutorial');
const sizes = ['1400x900', '1140x900', '1140x480', '820x1180', '390x740'];
const note = '#workspace-tutorial-note', actions = note + ' .workspace-tutorial-actions button';
const menu = '#workspace-assets-context-menu:not([hidden]) > button';
const prefsKey = 'math-workspace-create-preferences-v1';
const prefs = JSON.stringify({ favorites: ['young'], recent: ['young'], hiddenRows: [] });
const grid = '#matrix-grid', compute = '#compute-operation', operation = '#operation-select';
const preset = name => '[data-preset="' + name + '"]', random = preset('random');
const cell = (r,c) => grid + ' [data-row="' + r + '"][data-col="' + c + '"]';
const tile = kind => '.workspace-asset-item[data-asset-kind="' + kind + '"]';
const type = '[aria-label="Coefficient type"]', prime = '[aria-label="Prime"]';
const editRing = '[aria-label="Edit Coefficient ring"]';
const basis = '[data-panel-type="lattice-input"] select[data-object-reference="matrix"]';
const exporter = '#workspace-io-exporter', format = '#workspace-io-format', link = '#workspace-io-sagecell';
const magic = '16 3 2 13; 5 10 11 8; 9 6 7 12; 4 15 14 1';
const jordan = '0 1 0 0; 0 0 1 0; 0 0 0 1; 0 0 0 0';
const overlap = (a,b) => Math.min(a.right,b.right) - Math.max(a.left,b.left) > 1 &&
  Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1;

async function run({lesson, seeds = [], viewports = sizes} = {}) {
  await sceneBrowser('matrix', review, async ({client, read, viewport, navigate, frame, expect, point, press, click, key, drag, screenshot}) => {
    await client.send('Network.enable');
    await client.send('Network.setBlockedURLs', {urls: ['*sagecell.sagemath.org*']});
    await client.send('Page.addScriptToEvaluateOnNewDocument', {source:
      'localStorage.setItem(' + JSON.stringify(prefsKey) + ',' + JSON.stringify(prefs) + ');' +
      'window.errors = []; const log = console.error; console.error = (...a) => { errors.push(a.map(e => e?.stack || String(e)).join(" ")); log(...a); };'});
    for (const size of viewports) {
      const [width,height] = size.split('x').map(Number), touch = width <= 820;
      await viewport(width,height,touch);
      let name, step;
      const shot = label => screenshot([size,name,step,label].join('-'));
      const visible = sel => read(s => !!sceneProbe.find(s)?.checkVisibility(), sel);
      const use = sel => click(sel,true);
      const tab = id => '[data-canvas-tab="' + id + '"]';
      const idOf = kind => read(k => card(k)?.id,kind);
      const entries = () => read(() => sceneProbe.asset().data.entries.map(row => row.join(' ')).join('; '));
      const matrixKey = () => read(() => MathWorkspaceTutorialAPI.assetKey(sceneProbe.asset()));
      const code = () => read(g => document.querySelector(g+' [aria-live] code')?.textContent,guide);
      const snapshot = () => read(() => {
        const api = MathWorkspaceTutorialAPI;
        // The ring of A is R. A's own copy of these settings is only refreshed with its next change.
        const data = d => d.field ? {...d,dataType:undefined,finiteFieldPrime:undefined} : d;
        return [api.snapshot().assets.map(a => [a.name,data(a.data)]), api.panels().map(p => [p.id,p.location,p.computation?.status]),
          [...document.querySelectorAll('[data-canvas-tab]')].map(t=>[t.dataset.canvasTab,t.dataset.shownIn]),api.selected()];
      });
      // Observe the real click at its destination, after the guide's capture guard.
      async function probeClick(sel, allowed = true) {
        const p = await point(sel,.5,.5,true);
        const f = await frame();
        if (f) assert.equal(f.holes.some(h=>p.x>=h.left && p.x<h.right && p.y>=h.top && p.y<h.bottom),
          allowed,name+' '+step+' spotlight at '+sel);
        const before = !allowed && await snapshot();
        await read(sel => {
          sceneProbe.clicked = false;
          sceneProbe.observer = new AbortController();
          const node = sceneProbe.find(sel);
          // On the parent, because Reset view stops its own click from reaching later listeners.
          node.parentNode.addEventListener('click', e => { if (e.composedPath().includes(node)) sceneProbe.clicked = e.isTrusted; },
            {capture:true,signal:sceneProbe.observer.signal});
        },sel);
        await press(p);
        assert.equal(await read(() => {
          sceneProbe.observer.abort();
          return sceneProbe.clicked;
        }),allowed,name+' '+step+' click on '+sel);
        if (!allowed) {
          assert.equal((await frame()).hint,name==='matrix' && step===1 ? 'Press Next to continue.' : 'Try the highlighted spot.');
          assert.deepEqual(await snapshot(),before,'dim control leaves the workspace unchanged');
        }
      }
      async function matrixInputs() {
        if (await visible(random)) await probeClick(random,false);
        if (await visible(grid)) await probeClick(cell(0,0));
      }
      async function visit(id, result = false) {
        name = id; step = 1;
        await navigate('?tutorial=' + id + (result ? '&mode=result' : ''));
        await client.send('Browser.grantPermissions', {origin: await read(() => location.origin),
          permissions:['clipboardReadWrite','clipboardSanitizedWrite']});
        await read(() => {
          window.card = type => MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === type);
          const probe = sceneProbe, find = probe.find.bind(probe);
          probe.find = selector => {
            const nodes = ['matrix-view','matrix-computation'].map(type =>
              card(type)?.propertyRenderer?.editor.inspectorShadow.querySelector(selector));
            return nodes.find(n => n?.checkVisibility()) || find(selector);
          };
          window.trustedPastes = 0;
          document.addEventListener('paste', e => { if (e.isTrusted) trustedPastes++; }, true);
          // Keep the browser's real activation (including Enter), cancel only the navigation.
          for (const event of ['click','auxclick']) document.querySelector('#workspace-io-sagecell')
            .addEventListener(event, e => e.preventDefault());
        });
        if (result) await waitFor(() => visible(actions),12000,'matrix example');
        else await expect(1,false);
      }
      async function check(n, done, label) {
        step = n;
        const f = n === 'tip' ? await waitFor(async () => {
          const t = await frame();
          return t && !Number.isFinite(t.step) && t.done && t.hit && t;
        },5000,'final tip') : await expect(n,done);
        assert(f.bar.top >= -1 && f.bar.bottom <= height+1 && !f.disabled);
        for (const r of f.rings) assert(!overlap(f.bar,r),'bar covers ring at ' + name + ' ' + n);
        const areas = await read((name,n,editRing) => {
          const main = name === 'walkthrough' ? n+2 : name === 'matrix' ? n : -1;
          const lattice = name === 'matrix-lattice' ? n - Number(document.querySelector('#workspace-tutorial-guide .workspace-tutorial-counter').textContent.endsWith('/6')) : -1;
          const op = sceneProbe.find('#operation-select'), computation = card('matrix-computation');
          const operations = name === 'matrix-operations', build = operations && n === 2 && op?.value === 'jordan';
          const calculate = operations && !build, error = computation?.propertyRenderer?.editor.objectIO('blocks')?.error;
          const presets = main >= 4 && main <= 7 || main === 9 || build || calculate &&
            (n === 3 && op?.value === 'bruhat' || error === 'The matrix is singular.');
          const changeRing = main >= 8 || lattice === 0;
          const field = card('field-input'), type = field?.coefficientType.closest('label');
          const areas = [];
          function add(label, node, lit = true, first = node) {
            if (!node?.checkVisibility() || node.closest('.collapsed') || !first?.checkVisibility()) return;
            let {left,right,bottom} = node.getBoundingClientRect(), {top} = first.getBoundingClientRect();
            const parent = n => n.parentElement || n.getRootNode().host;
            for (let p = parent(node); p && p !== document.body; p = parent(p)) {
              const style = getComputedStyle(p), r = p.getBoundingClientRect();
              if (style.overflowX !== 'visible') { left = Math.max(left,r.left); right = Math.min(right,r.right); }
              if (style.overflowY !== 'visible') { top = Math.max(top,r.top); bottom = Math.min(bottom,r.bottom); }
            }
            left = Math.max(0,left); right = Math.min(innerWidth,right);
            top = Math.max(0,top); bottom = Math.min(innerHeight,bottom);
            if (right>left && bottom>top) areas.push({label,lit,left,right,top,bottom});
          }
          add('Matrix Display',card('matrix-view')?.body);
          add('presets',sceneProbe.find('.matrix-preset-buttons'),presets);
          add('Edit R',sceneProbe.find(editRing),!field && (changeRing || calculate && !!error?.includes('not available over')));
          add('computation',op?.closest('.card-body'),calculate);
          if (field) add('coefficient fields',field.controls,changeRing || calculate,type);
          if (lattice === 2) {
            const row = card('lattice-input')?.selectors.find(item=>item.spec.id==='matrix')?.row;
            add('Basis matrix',row);
            add('Assets',document.querySelector('[data-assets-content]')?.closest('.workspace-assets-view'),!row?.checkVisibility());
          }
          if (lattice >= 3) {
            add('lattice and Display options',sceneProbe.view()?.propertyRenderer?.editor.shadow.querySelector('.workspace-native-surface'));
            if (!MathWorkspaceTutorialAPI.panelsFit('matrix-view','geometry-view')) for (const kind of ['matrix-view','geometry-view'])
              add(kind+' tab',document.querySelector('[data-canvas-tab="'+card(kind)?.id+'"]'));
          }
          if (name === 'matrix-export')
            add('export',document.querySelector('#workspace-io-export-panel'));
          const results=sceneProbe.find('#operation-output')?.querySelectorAll('.matrix-result-block');
          if (calculate && results?.length) add('#result',op.value==='bruhat'?results[1]:results[results.length-1]);
          if (calculate) for (const selector of ['#compute-operation','#operation-select']) add(selector,sceneProbe.find(selector));
          if (areas.some(a=>a.label==='export')) add('#workspace-io-output',sceneProbe.find('#workspace-io-output'));
          for (const selector of ['#matrix-grid','#slice-viewport']) add(selector,sceneProbe.find(selector));
          return areas;
        },name,n,editRing);
        for (const area of areas) {
          if (!area.lit) {
            assert(!f.holes.some(h=>overlap(h,area)),name+' '+n+' dims '+area.label);
            continue;
          }
          const covers = h => h.left<=area.left+1 && h.right>=area.right-1 && h.top<=area.top+1 && h.bottom>=area.bottom-1;
          assert(f.holes.some(covers),name+' '+n+' lights all of '+area.label);
          if (area.label.startsWith('#')) assert(!overlap(f.bar,area),name+' '+n+' bar covers '+area.label);
        }
        if (label) await shot(label);
        return f;
      }
      async function context(sel) {
        const p = await point(sel,.5,.5,true);
        if (!touch) await press(p,'right');
        else {
          await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
          await delay(730);
          await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }
        await waitFor(()=>visible(menu));
        await delay(160);
      }
      async function assets(kind) {
        if (!await visible(tile(kind))) await use(tab('assets'));
        await waitFor(()=>visible(tile(kind)));
      }
      async function modify(kind) {
        const id = await idOf(kind+'-input');
        if (id) {
          if (!await visible('[data-object-panel="'+id+'"]')) await use(tab(id));
          return;
        }
        await assets(kind);
        await context(tile(kind));
        assert.match((await frame()).text,/Choose Modify/);
        await shot('modify');
        await click(menu+':nth-child(2)');
        await waitFor(()=>idOf(kind+'-input'));
      }
      async function display() {
        if (!await visible(grid)) await use(tab(await idOf('matrix-view')));
        await waitFor(()=>visible(grid));
      }
      async function open(kind) {
        await assets(kind);
        const sel = tile(kind);
        if (width === 1400 || width === 820) {
          await context(sel);
          await click(menu+':first-child');
        } else {
          await use(sel);
          if (!touch && height === 480) await key('Enter','Enter',13);
          else await press(await point(sel),'left',2);
        }
      }
      async function create(kind) {
        const choice = 'dialog[open] [data-create-group] [data-create-kind="'+kind+'"]';
        if (await visible('[data-assets-create]')) await use('[data-assets-create]');
        else { await use('[data-workspace-add-tab]'); await click(menu+':nth-child(2)'); }
        await waitFor(()=>visible(choice));
        assert(!await visible('dialog[open] [data-create-shortcuts]'));
        if (touch) for (let i=0;i<16;i++) {
          const swipe = await read(sel=>{
            const r=document.querySelector('.workspace-create-results').getBoundingClientRect();
            const c=document.querySelector(sel).getBoundingClientRect();
            if(c.top>=r.top && c.bottom<=r.bottom) return null;
            const d=c.top+c.height/2-r.top-r.height/2,x=r.left+7,y=d>0?r.bottom-12:r.top+12;
            return [{x,y},{x,y:y-Math.sign(d)*Math.min(r.height*.65,Math.abs(d)+15)}];
          },choice);
          if (!swipe) break;
          await drag(...swipe);
        }
        await point(choice,.5,.5,!touch);
        await shot('picker');
        await click(choice);
        await waitFor(()=>read(k=>MathWorkspaceTutorialAPI.snapshot().assets.some(a=>a.kind===k),kind));
      }
      async function select(sel,value) {
        const index = await read((s,v)=>[...sceneProbe.find(s).options].filter(o=>!o.disabled).findIndex(o=>o.value===v),sel,value);
        assert(index>=0,sel+' offers '+value);
        await use(sel);
        await key('Home','Home',36);
        // Native selects accept successive arrows without the per-gesture animation delay.
        for(let i=0;i<index;i++) for (const type of ['keyDown','keyUp'])
          await client.send('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
        await key('Enter','Enter',13);
        assert.equal(await read(s=>sceneProbe.find(s).value,sel),value);
      }
      async function replace(sel,text) {
        await use(sel);
        await key('a','KeyA',65,2);
        for (const c of text) await client.send('Input.insertText',{text:c});
        await delay(160);
      }
      async function paste(text, fromBar = false) {
        await display();
        await point(cell(0,0),.5,.5,true);
        if (fromBar) {
          assert.equal(await code(),text);
          if (width===1400) await screenshot(name+'-paste-4x',await read(g=>{
            const r=document.querySelector(g+' [aria-live]').getBoundingClientRect();
            return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:4};
          },guide));
        }
        await click(cell(0,0));
        const count = await read(async value => { await navigator.clipboard.writeText(value); return trustedPastes; },text);
        await key('v','KeyV',86,2);
        assert.equal(await read(()=>trustedPastes),count+1);
        await waitFor(async()=>await entries()===text,4000,'matrix clipboard event');
      }
      // Replay every action checkpoint. Edits return to the completed state, still editable.
      async function play(steps, followups = false) {
        for (let i=0;i<steps.length;i++) {
          const t=steps[i], n=t.tip?'tip':i+1;
          await check(n,!!t.tip,'entry');
          if (i) {
            await click(back);
            const prev=steps[i-1];
            await check(i,!!prev.keep,'back');
            if (!prev.keep) await prev.act();
            await check(i,true);
            await click(next);
            await check(n,!!t.tip);
          }
          if (!t.tip) {
            await click(next);
            await check(n,false);
          }
          await t.act();
          await check(n,true,'done');
          if (t.edit) {
            await t.edit();
            await check(n,false,'edited');
            await (t.redo || t.act)();
            await check(n,true,'redone');
          }
          const saved = i === steps.length-1 && await snapshot();
          await click(next);
          if (saved) {
            await waitFor(async()=>!await frame());
            assert.deepEqual(await snapshot(),saved,'Done preserves objects, tabs, computation and selection');
            assert.equal(await visible(actions),followups);
            assert.equal(await read(k=>localStorage.getItem(k),prefsKey),prefs);
          }
        }
      }
      const edit = (r,c,text) => async () => { await display(); await replace(cell(r,c),text); };
      async function typeMagic() {
        for (const id of ['#matrix-rows','#matrix-cols']) {
          const sel = '.matrix-display-header '+id;
          await replace(sel,'4');
          assert(await read(s=>sceneProbe.find(s).getRootNode().activeElement===sceneProbe.find(s),sel),'size field keeps focus in Matrix Display');
        }
        await key('Tab','Tab',9);
        const values=magic.split('; ').map(row=>row.split(' '));
        for (const [i,row] of values.entries()) for (const [j,x] of row.entries()) await edit(i,j,x)();
        assert.equal(await entries(),magic);
      }
      async function stable(sel) {
        await point(sel,.5,.5,true);
        const before=await frame();
        await click(sel);
        await expect(step,true);
        await delay(200);
        const after=await frame();
        for (const edge of ['left','top']) assert(Math.abs(before.bar[edge]-after.bar[edge])<1.5,'bar stays put');
        assert.deepEqual(after.rings,before.rings,'ring stays on the control');
      }
      const walkthrough = [
        {keep:true, act:async()=>{
          if (name==='walkthrough') assert(await visible(random),'test a dim preset beside the paste target');
          await matrixInputs();
          if (width===1400 && name==='matrix') await typeMagic();
          else await paste(magic,true);
        },
          edit:edit(0,0,'0'), redo:()=>paste(magic,true)},
        {keep:true, act:async()=>{
          await modify('matrix'); await display(); await use(random); await stable(preset('symmetric'));
        },edit:edit(0,1,'53')},
        {keep:true, act:()=>stable(preset('antisymmetric')), edit:edit(0,0,'1')},
        {keep:true, act:async()=>{
          await use(preset('zero'));
          await point(cell(0,1),.5,.5,true);
          assert.match((await frame()).text,/row 1, column 2/);
          await edit(0,1,'1')();
        },edit:edit(1,1,'1')},
        {keep:true, act:()=>stable(preset('cyclic')),edit:edit(1,2,'0')},
        {keep:true, act:async()=>{
          assert.equal(await entries(),jordan);
          await matrixInputs();
          if (!await visible(type)) {
            await setField('finite-extension');
            await point(type,.5,.5,true);
            assert.equal((await check(step,false,'unsupported')).text,'SageMath handles this ring. Here, choose another Type.');
          }
          await setField('finite-field');
          await point(type,.5,.5,true);
          assert.equal((await check(step,true,'ring')).text,'A is now over '+await ringName()+'.');
        }, edit:()=>select(type,'complex')},
        {act:async()=>{
          assert(await visible(random) && await visible(type),'A and R stay open together');
          await display();
          await probeClick(prime);
          await probeClick(random);
          if (await entries()===jordan) await use(random);
          assert.notEqual(await entries(),jordan);
          await point(random,.5,.5,true);
          assert.equal((await check(step,true)).text,'Random entries of '+await ringName()+'. Change R and press ⚂ again.');
        }, edit:()=>paste(jordan)}
      ];
      async function main() {
        await visit('matrix');
        await play([{act:async()=>{
          await create('matrix');
          await check(1,true);
          await matrixInputs();
        }},{act:async()=>{
          await matrixInputs();
          await open('matrix');
          await edit(0,0,'2')();
          assert.equal((await entries()).split(' ')[0],'2');
        }},...walkthrough],true);
        assert.equal(await ringName(),'𝔽₂');
        await visit('matrix',true);
        assert.equal(await entries(),jordan);
        assert.equal(await read(()=>card('matrix-input').location),'side');
        assert(await visible(grid));
        await shot('result');
        await click(actions);
        name='walkthrough';
        await play(walkthrough,true);
      }
      async function followScroll() {
        const f=await frame(), move=f.text.match(/^(Scroll|Swipe) (up|down)/);
        if (!move) return;
        await shot('scroll');
        const down=move[2]===(touch?'up':'down');
        if (touch) {
          const x=width-24, top={x,y:height*.28}, bottom={x,y:height*.68};
          await drag(...(down ? [bottom,top] : [top,bottom]));
        } else {
          await client.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:width-32,y:height/2,
            deltaX:0,deltaY:(down?1:-1)*Math.round(height*.4)});
          await delay(180);
        }
      }
      const label = () => read(s=>document.querySelector(s).textContent,next);
      const counter = () => read(s=>document.querySelector(s+' .workspace-tutorial-counter').textContent,guide);
      const ringName = () => read(()=>{
        const api = MathWorkspaceTutorialAPI, field = sceneProbe.asset().data.field;
        return MathWorkspaceObjects.fieldLabel(api.snapshot().assets.find(a=>api.assetKey(a)===field).data);
      });
      async function calculate(op, error) {
        await waitFor(()=>visible(operation));
        if (await read(s=>sceneProbe.find(s).value,operation)!==op) await select(operation,op);
        await followScroll();
        await use(compute);
        const value = await waitFor(()=>read((op,failed)=>{
          const p=card('matrix-computation'), result=p.propertyRenderer.editor.objectIO('blocks');
          return result?.operation===op && (failed ? result.error : result.blocks && p.computation.status==='current') && result;
        },op,!!error),5000,'result of '+op);
        await delay(150);
        if (error) {
          assert.match(value.error,error);
          assert(!(await frame()).done);
        } else if ((await frame()).done) await followScroll();
        return value;
      }
      async function setField(value) {
        if (!await visible(type)) {
          await modify('matrix');
          const input = await idOf('matrix-input');
          await probeClick(editRing);
          await waitFor(()=>visible(type));
          assert.equal(await idOf('matrix-input'),input,'Edit R keeps the same A · Modify');
          assert(await visible(random));
        }
        await select(type,value);
        if (value==='finite-field') await replace(prime,'2');
      }
      async function addComputation() {
        if (!await read(()=>MathWorkspaceTutorialAPI.selected().includes(MathWorkspaceTutorialAPI.assetKey(sceneProbe.asset())))) {
          await assets('matrix');
          await use(tile('matrix'));
        }
        await use('#workspace-add-card');
        await use('#workspace-card-options > label input[data-panel-type="matrix-computation"]');
        await waitFor(()=>visible(operation));
        await display();
        await check(1,false,'choose');
        assert.equal(await counter(),'1');
      }
      async function finishOperations() {
        assert.equal(await label(),'Done');
        const saved=await snapshot();
        await click(next);
        await waitFor(()=>visible(actions));
        assert.deepEqual(await snapshot(),saved);
        assert.equal(await read(s=>document.querySelector(s).textContent,actions),'Try another operation');
      }
      async function operations() {
        await visit('matrix-operations');
        assert.equal(await ringName(),'𝔽₇');
        assert.match(await entries(),/^[0-6]( [0-6]){3}(; [0-6]( [0-6]){3}){3}$/);
        assert(await visible(grid) && await visible(random));
        await matrixInputs();
        await probeClick(editRing,false);
        await addComputation();
        await calculate('transpose');
        assert.match((await check(1,true,'simple')).text,/column 1|Scroll|Swipe/);
        assert.equal(await label(),'Done');
        await use('#clear-output');
        await check(1,false);
        const identity = '1 0 0 0; 0 1 0 0; 0 0 1 0; 0 0 0 1';
        await paste(jordan);
        await calculate('inverse',/singular/);
        await point(random,.5,.5,true);
        assert.match((await check(1,false,'singular')).text,/no inverse/);
        await probeClick(random);
        await check(1,false,'retry');
        await paste(identity); // Keep the inverse deterministic after the recovery cue goes away.
        await calculate('inverse');
        await check(1,true,'inverse');
        await calculate('jordan',/not available over/);
        await point(editRing,.5,.5,true);
        assert.match((await check(1,false,'unavailable')).text,/needs ℂ/);
        await setField('complex');
        await check(1,false,'changed-ring');
        await probeClick(editRing,false);
        await calculate('jordan');
        assert.match((await check(1,true,'diagonal')).text,/J is diagonal|Scroll|Swipe/);
        assert.equal(await label(),'Next');
        await click(next);
        await check(2,false,'build');
        assert.equal(await counter(),'2/3');
        assert(await visible(random) && await visible(type),'build the block without reopening A');
        await probeClick(type,false);
        await probeClick(compute,false);
        await display();
        await use(preset('zero'));
        await edit(0,1,'1')();
        await use(preset('cyclic'));
        assert.equal(await entries(),jordan);
        await check(2,true,'block');
        await click(next);
        await check(3,false);
        await matrixInputs();
        await select(type,'complex');
        await calculate('jordan');
        assert.match((await check(3,true,'nilpotent')).text,/only eigenvalue|Scroll|Swipe/);
        await edit(3,0,'1')();
        await check(3,false,'stale');
        await calculate('jordan');
        assert.match((await check(3,true,'cycle')).text,/4th roots|Scroll|Swipe/);

        // A completed edit survives Back. The choice step restores its undecided entry.
        await click(back);
        await check(2,true,'back');
        assert.equal(await entries(),jordan);
        await click(back);
        await check(1,false,'new-branch');
        assert.equal(await ringName(),'𝔽₇');
        await addComputation();
        await edit(3,0,'1')();
        await calculate('bruhat');
        await check(1,true,'bruhat');
        assert.equal(await label(),'Next');
        await click(next);
        await check(2,false,'corner');
        assert.equal(await counter(),'2/3');
        await matrixInputs();
        await edit(3,0,'0')();
        await check(2,false);
        await calculate('bruhat');
        await check(2,true,'zero-corner');
        await click(next);
        await check(3,false,'randomize');
        await probeClick(cell(0,0));
        await probeClick(random);
        await calculate('bruhat');
        assert.match((await check(3,true,'probability')).text,/𝔽₇ about 54%|Scroll|Swipe/);
        await probeClick(random);
        await check(3,false,'again');
        await calculate('bruhat');
        await check(3,true);
        await finishOperations();
        await click(actions);
        await check(1,false,'restart');
        await addComputation();
        await calculate('transpose');
        await check(1,true);
        await finishOperations();

        if (width===1400) {
          await visit('matrix',true);
          await edit(0,0,'1')();
          const saved=await entries();
          await click(actions+':nth-child(3)');
          name='matrix-operations';
          await check(1,false);
          assert.equal(await entries(),saved);
          assert.match(await ringName(),/ℂ/);
          await visit('matrix',true);
          await paste('1 2 3; 4 5 6');
          await click(actions+':nth-child(3)');
          await waitFor(()=>visible(note+' p[role="status"]'));
          assert.match(await read(s=>document.querySelector(s).textContent,note+' p[role="status"]'),/Reset/);
        }
      }
      async function openPair() {
        await open('lattice');
        await waitFor(()=>visible('#slice-viewport'));
        const fit=await read(()=>MathWorkspaceTutorialAPI.panelsFit('matrix-view','geometry-view'));
        if (fit && !await visible(grid)) {
          if (await read(()=>document.querySelector('#workspace-split-view').getAttribute('aria-pressed')!=='true'))
            await use('#workspace-split-view');
          for (const [k,sel] of [['matrix-view',grid],['geometry-view','#slice-viewport']]) if (!await visible(sel)) {
            const other=await idOf(k==='matrix-view'?'geometry-view':'matrix-view');
            const side=await read(s=>document.querySelector(s).dataset.shownIn,tab(other));
            const from=await point(tab(await idOf(k)),.4,.5,true);
            const to=await read(side=>{
              const pane=document.querySelector('#workspace-canvas-pane-'+side).getBoundingClientRect();
              return {x:pane.left+pane.width/2,y:pane.top+40};
            },side==='primary'?'secondary':'primary');
            await drag(from,to);
            await delay(550);
          }
        }
        if (fit) assert(await visible(grid));
      }
      async function lattice() {
        const finite=width===1400;
        if (finite) {
          await visit('matrix',true);
          await setField('finite-field');
          await click(actions+':nth-child(4)');
          name='matrix-lattice';
        } else await visit('matrix-lattice');
        const tick=async()=>{
          const sel='[data-scene-asset="'+await matrixKey()+'"][data-layer-control="visible"]';
          if(!await visible(sel)) await use('.workspace-young-display-options > summary');
          await use(sel);
        };
        const setBasis=async()=>select(basis,await matrixKey());
        async function changeMatrix(text) {
          await paste(text);
          if (!await visible('#slice-viewport')) await use(tab(await idOf('geometry-view')));
          await waitFor(()=>visible('#slice-viewport'),4000,'lattice survives the edit');
        }
        await play([
          ...(finite?[{keep:true, act:async()=>{
            await matrixInputs();
            await setField('complex');
          }, edit:()=>select(type,'finite-field')}]:[]),
          {keep:true, act:async()=>{
            await matrixInputs();
            if (finite) await probeClick(type,false);
            await paste('2 1; 1 4',true);
          },edit:edit(1,1,'3')},
          {act:async()=>{
            await matrixInputs();
            await edit(1,1,'3')();
            assert.equal(await entries(),'2 1; 1 3');
            await create('lattice');
            if (await visible(tile('lattice'))) await probeClick(tile('lattice'));
            await modify('lattice'); await setBasis();
            // A required reference cannot be cleared. Back replays the creation and choice.
            assert(await read(s=>sceneProbe.find(s).options[0].disabled,basis));
          }},
          {act:async()=>{
            await openPair();
            await check(step,true);
            await matrixInputs();
            await probeClick('#reset-screen');
            await changeMatrix('2 2; 1 1');
            await point('#slice-viewport',.5,.5,true);
            assert.match((await check(step,true,'parallel')).text,/parallel/);
            await changeMatrix('0 0; 0 0');
            await point('#slice-viewport',.5,.5,true);
            assert.match((await check(step,true,'origin')).text,/only the origin/);
            await changeMatrix('2 1; 1 2');
            await point('#slice-viewport',.5,.5,true);
            assert.match((await check(step,true,'density')).text,/1 in 3/);
          }},
          {keep:true, act:async()=>{
            await matrixInputs();
            await changeMatrix('2 1; 1 4');
            await tick();
          }, edit:tick},
          {act:async()=>{
            await matrixInputs();
            await changeMatrix('2 2; 1 1');
            await probeClick('#reset-screen');
            await display();
            await point(cell(1,1),.5,.5,true);
            assert.match((await check(step,false,'singular')).text,/parallel.*Try to reach/);
            await paste('0 0; 0 0');
            assert.match((await check(step,false,'origin')).text,/only the origin.*Try to reach/);
            await paste('2 1; 1 4');
            await edit(1,1,'1')();
          },edit:async()=>{
            await edit(1,1,'2')();
            assert.match((await frame()).text,/det A = 3/);
          },redo:async()=>{
            await edit(1,1,'0')();
            assert.match((await frame()).text,/det A = −1/);
          }}
        ]);
      }
      async function send() {
        // A collapsed card only clips its body, so checkVisibility() stays true.
        const collapsed=()=>read(()=>document.querySelector('#workspace-io-card').classList.contains('collapsed'));
        const finite=width===1400;
        if (finite) {
          await visit('matrix',true);
          await setField('finite-field');
          if(await collapsed()) await use('#workspace-io-head');
          await use('[data-workspace-io-tab="import"]');
          await use('#workspace-io-head');
          await click(actions+':nth-child(5)');
          name='matrix-export';
        } else await visit('matrix-export');
        async function content() {
          if(await collapsed()) await use('#workspace-io-head');
          if(finite) assert(!await visible(exporter),'Back restores the Import tab');
          if(!await visible(exporter)) await use('[data-workspace-io-tab="export"]');
          await select(exporter,await matrixKey());
        }
        async function activate(lang) {
          const [url,text]=await read(s=>[document.querySelector(s).href,document.querySelector('#workspace-io-output').value],link);
          assert.equal(url,'https://sagecell.sagemath.org/?lang='+lang+'&c='+encodeURIComponent(text));
          const p=await point(link,.5,.5,true);
          if (width===1400) {
            await read(s=>document.querySelector(s).focus({preventScroll:true}),link);
            await key('Enter','Enter',13);
          } else if (height===480) {
            for (const type of ['mousePressed','mouseReleased']) await client.send('Input.dispatchMouseEvent',
              {type,...p,button:'middle',buttons:type==='mousePressed'?4:0,clickCount:1});
          } else await press(p);
        }
        const copy = '#workspace-io-copy', download = '#workspace-io-download';
        await matrixInputs();
        if (finite) await probeClick(type,false);
        await content();
        await check(1,true,'content');
        await select(exporter,'workspace');
        await check(1,false);
        await select(exporter,await matrixKey());
        await click(next);
        await check(2,false,'default');
        await matrixInputs();
        await click(back);
        await check(1,false,'back');
        await content();
        await click(next);
        await check(2,false);
        assert.equal(await counter(),'2');
        await use('#workspace-io-export');
        await check(2,false);
        await use(copy);
        await check(2,true,'default-copy');
        assert.equal(await label(),'Done');
        await click(back);
        await check(1,false);
        await content();
        await click(next);
        await check(2,false);
        await client.send('Browser.setDownloadBehavior',{behavior:'deny'});
        await use(download);
        await check(2,true,'default-download');
        assert.equal(await label(),'Done');
        for (const lang of ['sage','macaulay2','python','latex','mathematica','matlab','rows','json']) {
          await select(format,lang);
          await check(2,true,lang);
          if (lang==='json') {
            assert.equal(await label(),'Done');
            await click(next);
            await waitFor(async()=>!await frame());
            assert(!await visible(actions));
            return;
          }
          assert.equal(await label(),'Next');
          await click(next);
          await check(3,false,lang+'-before');
          if (lang==='sage' || lang==='latex') await matrixInputs();
          assert.equal(await counter(),'3/3');
          if (['sage','macaulay2','python'].includes(lang)) {
            await activate(lang);
            await check(3,true,lang+'-opened');
            await click(next);
            await check('tip',true,lang+'-tip');
            if (lang==='sage') {
              await matrixInputs();
              await probeClick('#workspace-io-output');
            }
            await point(link,.5,.5,true);
            assert.equal(await code(),lang!=='python'?'A*A':finite?'print((A*A).applyfunc(lambda x: x % p))':'print(A*A)');
            await click(back);
            await check(3,false);
          } else {
            await use(copy);
            const f=await check(3,true,lang+'-copied');
            assert.match(f.text,{latex:/LaTeX document/,mathematica:/Mathematica/,matlab:/MATLAB/,rows:/paste it anywhere/}[lang]);
            const text=await read(()=>document.querySelector('#workspace-io-output').value);
            await waitFor(async()=>await read(async()=> (await navigator.clipboard.readText()).replace(/\r\n/g,'\n'))===text,3000,'export copied');
            assert.equal(await label(),'Done');
          }
          await click(back);
          await check(2,false);
          assert.equal(await counter(),'2');
          assert.equal(await read(s=>sceneProbe.find(s).value,format),'');
        }
      }
      async function example(id) {
        await visit(id,true);
        const title = await read(s=>document.querySelector(s+' h2').textContent,note);
        const lattice = id==='matrix-lattice', bruhat = id==='matrix-operations';
        if (bruhat) {
          assert.equal(title,'A = B₁ωB₂ is a Bruhat decomposition over 𝔽₇.');
          assert.equal(await ringName(),'𝔽₇');
          assert.match(await entries(),/^[0-6]( [0-6]){3}(; [0-6]( [0-6]){3}){3}$/);
          const result = await read(()=>{
            const p=card('matrix-computation');
            return p.computation.status==='current' && p.propertyRenderer.editor.objectIO('blocks');
          });
          assert.equal(result.operation,'bruhat');
          const [left,w,right]=result.blocks.map(b=>b.entries);
          for (const b of [left,right]) assert(b.every((row,i)=>row.every((x,j)=>j>=i || x==='0')));
          assert(w.every(row=>row.filter(x=>x==='1').length===1) && new Set(w.map(row=>row.indexOf('1'))).size===4,'A has full rank');
          assert(await read(()=> {
            const out=sceneProbe.find('#operation-output'), blocks=out.querySelectorAll('.matrix-result-block');
            return blocks.length===3 && [...blocks].every(b=>b.checkVisibility() && b.getBoundingClientRect().height>0);
          }),'both triangular factors and the permutation are shown');
        } else if (lattice) {
          assert.equal(title,'det A = 4: L contains 1 in 4 integer points.');
          assert.equal(await entries(),'2 1; 0 2');
          assert.match(await ringName(),/ℤ$/);
          assert(await visible('#slice-viewport'));
          if (await read(()=>MathWorkspaceTutorialAPI.panelsFit('matrix-view','geometry-view'))) assert(await visible(grid));
          assert.equal(await read(()=>MathWorkspaceTutorialAPI.snapshot().assets.find(a=>a.kind==='lattice' && !a.isDefault).data.matrix),await matrixKey());
        } else {
          assert.equal(title,'The Jordan block A in SageMath.');
          assert.equal(await entries(),jordan);
          assert.deepEqual(await read((a,b)=>[a,b].map(s=>document.querySelector(s).value),exporter,format),[await matrixKey(),'sage']);
          assert.match(await read(()=>document.querySelector('#workspace-io-output').value),/A = Matrix\(.*\[[\s\S]*0, 1, 0, 0/);
          assert(await visible(link));
        }
        await shot('result');
        await click(actions);
        await expect(1,false);
        assert.equal(await counter(),'1/1');
        if (bruhat) {
          await use(random);
          await calculate('bruhat');
        } else if (lattice) {
          const sel='[data-scene-asset="'+await matrixKey()+'"][data-layer-control="visible"]';
          if (!await visible(sel)) await use('.workspace-young-display-options > summary');
          await use(sel);
        } else await use(link);
        await expect(1,true);
        assert.equal(await label(),'Done');
        await click(next);
        await waitFor(async()=>!await frame());
      }
      // A seeded run mixes premature Next, blocked presses and Back with the real Skip shortcut.
      async function monkey(id, seed) {
        await visit(id);
        const pick = n => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) % n);
        for (let i=0;i<24;i++) {
          const f=await frame();
          if (!f) return;
          const n=f.step || 'tip';
          await check(n,f.done);
          if (!f.done && pick(2)) await click(next);
          const x=10+pick(width-20), y=10+pick(height-20);
          if (!overlap(f.bar,{left:x-4,right:x+4,top:y-4,bottom:y+4}) &&
              !f.holes.some(h=>x>=h.left&&x<=h.right&&y>=h.top&&y<=h.bottom)) {
            await press({x,y});
            assert((await frame())?.hit,'Next stays reachable');
          }
          if (f.step>1 && pick(4)===0) await click(back);
          else await key('ArrowRight','ArrowRight',39,9);
          await waitFor(async()=> (await frame())?.step!==f.step,8000,'seeded step '+n);
        }
        assert.fail('guide did not finish');
      }
      try {
        if (seeds.length) for (const seed of seeds) await monkey(lesson,seed);
        else for (const [id,test] of Object.entries({matrix:main,'matrix-operations':operations,'matrix-lattice':lattice,'matrix-export':send}))
          if(!lesson || lesson===id) {
            if (id!=='matrix') await example(id);
            await test();
          }
        console.log('PASS',size,lesson||'matrix tutorials',seeds);
      } catch (error) {
        await shot('failure');
        console.error(size,name,step,await frame().catch(()=>null),await snapshot().catch(()=>null),
          await read(()=>window.errors).catch(()=>null));
        throw error;
      }
    }
  });
}

module.exports={run};
if (require.main===module) {
  const args=process.argv.slice(2), viewports=args.filter(a=>/^\d+x\d+$/.test(a)), lesson=args.find(a=>!viewports.includes(a));
  run({viewports:viewports.length?viewports:sizes,lesson}).catch(e=>{console.error(e.stack||e);process.exitCode=1;});
}

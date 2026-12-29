'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser, guide, next, back } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-28-meromorphic/tutorial');
const note = '#workspace-tutorial-note', how = note + ' .workspace-tutorial-actions button';
const choice = 'dialog[open] [data-create-group] [data-create-kind="meromorphic"]';
const menu = '#workspace-assets-context-menu:not([hidden]) > button';
const prefKey = 'math-workspace-create-preferences-v1';
const prefs = JSON.stringify({ favorites: ['young'], recent: ['young'], hiddenRows: [] });
const main = 'zeros-and-poles';
const overlaps = (a,b) => Math.round(Math.min(a.right,b.right)) > Math.round(Math.max(a.left,b.left))
  && Math.round(Math.min(a.bottom,b.bottom)) > Math.round(Math.max(a.top,b.top));

async function run(sizes) {
  await sceneBrowser('meromorphic', review, async ({client, read, viewport, navigate, frame, expect, point, press, click, key, drag, screenshot}) => {
    await client.send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.setItem(' + JSON.stringify(prefKey) + ',' + JSON.stringify(prefs) + ')' });
    for (const size of sizes) {
      const [width,height] = size.split('x').map(Number), touch = width <= 820;
      await viewport(width,height,touch);
      let lesson;
      const shot = name => screenshot(size + '-' + lesson + '-' + name);
      async function visit(result = false) {
        lesson = main;
        await navigate('?tutorial=' + main + (result ? '&mode=result' : ''));
        await read(() => {
          const api = MathWorkspaceTutorialAPI;
          window.asset = () => api.snapshot().assets.find(a => a.kind === 'meromorphic');
          window.card = (type = 'view') => api.panels().find(p => !p.closed && p.definition.id === 'meromorphic-' + type);
        });
        if (result) await waitFor(() => visible(how), 12000, 'result');
        else await expect(1,false);
      }
      const visible = sel => read(sel => !!sceneProbe.find(sel)?.checkVisibility(), sel);
      const tile = '.workspace-asset-item[data-asset-kind="meromorphic"]';
      const idOf = type => read(t => card(t)?.id,type || 'view');
      const tab = async type => '[data-canvas-tab="' + await idOf(type) + '"]';
      const panel = async type => '[data-object-panel="' + await idOf(type) + '"]';
      const box = async () => await panel('input') + ' [data-function-input]';
      const marker = async k => await panel() + ' [data-point="' + k + '"]';
      const selection = () => read(() => card()?.selectedPoint);
      const use = sel => click(sel,true);
      const snapshot = () => read(() => {
        const api = MathWorkspaceTutorialAPI;
        return [api.snapshot().assets.map(a => [a.plainName,a.data]), api.panels().map(p => [p.id,p.location,p.selectedPoint]),
          [...document.querySelectorAll('[data-canvas-tab]')].map(t => [t.dataset.canvasTab,t.dataset.shownIn]), api.selected()];
      });
      async function check(step, done) {
        const f = await expect(step,done);
        assert(f.bar.top >= 0 && f.bar.bottom <= height+1, 'visible bar');
        const pictures = await read(() => [...document.querySelectorAll('[data-panel-type="meromorphic-view"] svg[aria-label="s plane"], [data-function-details]')]
          .filter(p=>p.checkVisibility()).map(p=>{
            const r=p.getBoundingClientRect(), clip=p.parentElement.getBoundingClientRect();
            return {left:Math.max(r.left,clip.left),right:Math.min(r.right,clip.right),
              top:Math.max(r.top,clip.top),bottom:Math.min(r.bottom,clip.bottom)};
          }).filter(p=>p.bottom>p.top && p.right>p.left)
          .filter(p=>p.top<innerHeight && p.bottom>0).map(p=>({...p,top:Math.max(p.top,0),bottom:Math.min(p.bottom,innerHeight)})));
        for (const r of [...pictures,...f.rings]) assert(!overlaps(f.bar,r), 'bar overlaps ' + JSON.stringify(r) + ' at step ' + step);
        for (const r of pictures) assert(f.holes.some(h=>h.left<=r.left+1 && h.right>=r.right-1 &&
          h.top<=r.top+1 && h.bottom>=r.bottom-1), 'plot and result lit at step ' + step);
        return f;
      }
      async function forward(step, stage='after') {
        await check(step,true);
        await shot(step + '-' + stage);
        await click(next);
        await check(step+1,false);
      }
      async function finish(step) {
        await check(step,true);
        await shot(step + '-after');
        const saved = await snapshot();
        assert.equal(await read(sel=>document.querySelector(sel).textContent,next),'Done');
        await click(next);
        await waitFor(async () => !await frame());
        assert(!await visible(note),'Done leaves no follow-up note');
        assert.deepEqual(await snapshot(),saved,'Done preserves edits, open panels, selection and layout');
        await shot('done');
        assert.equal(await read(k=>localStorage.getItem(k),prefKey),prefs);
      }
      async function create() {
        await check(1,false);
        await shot('1-before');
        await use('[data-assets-create]');
        await waitFor(()=>visible(choice));
        assert(!await visible('dialog[open] [data-create-shortcuts]'));
        if (touch) for (let i=0;i<15;i++) {
          const swipe = await read(sel=>{
            const r=document.querySelector('.workspace-create-results').getBoundingClientRect(), c=document.querySelector(sel).getBoundingClientRect();
            const delta=c.top+c.height/2-r.top-r.height/2;
            if (c.top>=r.top && c.bottom<=r.bottom) return null;
            const x=r.left+7,y=delta>0?r.bottom-12:r.top+12;
            return [{x,y},{x,y:y-Math.sign(delta)*Math.min(r.height*.65,Math.abs(delta)+15)}];
          },choice);
          if (!swipe) break;
          await drag(...swipe);
        }
        await point(choice,.5,.5,!touch);
        await shot('1-picker');
        await click(choice);
        await check(1,true);
        assert.deepEqual(await read(()=>[asset().plainName,asset().definition]),['ζ(s)','ζ(s)']);
      }
      async function context(sel) {
        const p=await point(sel,.5,.5,true);
        if (!touch) await press(p,'right');
        else {
          await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
          await delay(730);
          await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }
        await waitFor(()=>visible(menu));
        await delay(160);
      }
      async function open(method) {
        const item=tile;
        if (method==='menu') {
          await context(item);await click(menu+':first-child');
        } else {
          await use(item);
          if (method==='key') await key('Enter','Enter',13);
          else await press(await point(item),'left',2);
        }
        await waitFor(()=>idOf());
      }
      async function modify() {
        if (await visible(await box())) return;
        if (await visible(await tab('input'))) return use(await tab('input'));
        if (!await visible(tile)) await use('[data-canvas-tab="assets"]');
        await context(tile);
        assert.equal((await frame()).text,'Choose Modify.');
        await shot('modify');
        await click(menu+':nth-child(2)');
      }
      async function pick(step,k,wrong=false) {
        const sel=await marker(k);
        if (!await visible(sel)) await use(await tab());
        await point(sel,.5,.5,true);
        await check(step,false);
        if (wrong && (width===1280 || width===820)) {
          const plot=await panel()+' svg[aria-label="s plane"]';
          const left=await point(plot,.15,.25), right=await point(plot,.76,.25);
          const original=(await frame()).text;
          await press(left);
          assert.equal((await frame()).hint,'','blank space gives no hint');
          await drag(left,right);
          await waitFor(async()=>/Drag the picture to find s = 1\./.test((await frame()).text),3000,'offscreen cue');
          assert(!await visible(sel));
          assert(!await selection());
          const offscreen=await check(step,false);
          assert(offscreen.rings.some(r=>r.left<=left.x && r.right>=right.x),'whole picture outlined');
          await shot(step+'-offscreen');
          await drag(right,left);
          await waitFor(async()=>(await frame()).text===original,3000,'point cue restored');
          assert(await visible(sel));
          assert(!await selection());
        }
        if (wrong) {
          await click(await marker('-2'));
          assert.match((await frame()).hint,/s = 1/);
          assert.notEqual(await selection(),'-2');
        }
        const before=await check(step,false);
        await shot(step+'-before');
        if (lesson===main && step===4) assert.match(before.text,/shaded critical strip, 0 < Re s < 1/);
        await click(width===1024 && !wrong ? sel.replace('data-point=', 'data-point-label=') : sel);
        const after=await check(step,true);
        assert.equal(await selection(),k);
        if (k==='1' && !wrong && step>3) {
          assert.equal(await read(()=>card().computation.result.points.find(p=>p.key==='1').residue.text),'−1');
          if (!/Swipe|Scroll/.test(after.text)) assert.equal(after.text,'The simple pole of ζ(s) gives residue −1.');
        }
        assert.deepEqual(after.rings,before.rings);
        assert.equal(after.bar.left,before.bar.left);
        assert.equal(after.bar.top,before.bar.top);
        assert(await read(()=>!!card().renderArea.querySelector('[data-function-details] > :nth-child(2)')));
        if (width===1280 && step===3 && lesson===main) {
          await screenshot('label-4x',await read(()=>{
            const {x,y,width,height}=card().renderArea.querySelector('[data-function-details]').getBoundingClientRect();
            return {x:x+scrollX,y:y+scrollY,width,height,scale:4};
          }));
        }
      }
      const insert = text => client.send('Input.insertText',{text});
      async function replace(text) {
        const sel=await box();
        await use(sel);
        await key('a','KeyA',65,2);
        for (const c of text) await insert(c);
        assert.equal(await read(s=>document.querySelector(s).value,sel),text);
      }
      async function edit(step) {
        await modify();
        const field=await box(), button=await panel('input')+' [data-insert="f′/f"]', verb=touch?'Tap':'Click';
        await point(field,.5,.5,true);
        const first=await check(step,false);
        if (!await visible(button)) assert.equal(first.text,verb+' the formula.');
        await shot(step+'-before');
        if (width===1280 && lesson===main) {
          await click('[data-function-details] > :nth-child(2)');
          assert.equal((await check(step,false)).hint,'Click the Formula field in Modify.');
        }
        await click(next);
        assert.equal((await check(step,false)).hint,verb+' f′/f first.');
        await use(field);
        if (width===1280 && lesson===main) {
          await replace("ζ'/");await key('Enter','Enter',13);
          await check(step,false);
          assert(await read(()=>!!card('input').message.textContent));
          assert.equal(await read(s=>document.querySelector(s).value,field),"ζ'/");
          await shot(step+'-draft');
          await key('Escape','Escape',27);await use(field);
        }
        if (touch && await read(s=>document.querySelector(s).getBoundingClientRect().bottom>innerHeight,button)) {
          const start=await point(field);
          await drag(start,{x:start.x,y:start.y-170});
        }
        await point(button,.5,.5,!touch);
        const before=await check(step,false);
        assert.equal(before.text,verb+' f′/f.');
        assert.equal(await read(s=>document.querySelector(s).title,button),'Logarithmic derivative');
        await shot(step+'-button');
        if (width===1280 && step===5) await screenshot('logarithmic-4x',await read(s=>{
          const {x,y,width,height}=document.querySelector(s).getBoundingClientRect();
          return {x:x+scrollX-6,y:y+scrollY-6,width:width+12,height:height+12,scale:4};
        },button));
        if (width===1024) {
          await replace("zeta'/zeta");
          await check(step,false);
          await key('Enter','Enter',13);
        } else {
          await click(button);
          // A touch press temporarily scales the button to 97%, also outside the guide.
          if (touch) await waitFor(()=>read(s=>getComputedStyle(document.querySelector(s)).transform==='none',button));
        }
        const after=await check(step,true);
        assert.equal(await read(()=>asset().definition),width===1024?"zeta'/zeta":'ζ(s)′/ζ(s)');
        assert.deepEqual(after.rings,before.rings,'the button stays in place');
        for (const edge of ['top','left']) assert.equal(Math.round(after.bar[edge]),Math.round(before.bar[edge]),'the bar stays in place');
        assert.equal(await selection(),'rho1');
        assert.equal(await read(()=>card().computation.result.points.find(p=>p.key==='rho1').residue.text),'m₁');
        if (width<=620 && /Swipe/.test(after.text)) {
          assert.match(after.text,/Swipe (up|down) to see the (picture|expansion)/);
          await shot(step+'-scroll');
          const x=width/2,top={x,y:height*.15},bottom={x,y:height*.72};
          for (let i=0;i<5;i++) {
            const {text}=await frame();
            if (!/Swipe/.test(text)) break;
            if (text.includes('down')) await drag(top,bottom); else await drag(bottom,top);
          }
        }
        if (!/Scroll/.test(after.text)) assert.equal((await check(step,true)).text,'At ρ₁, the order m₁ became the residue.');
      }
      async function guideMain() {
        await click(next);
        assert.match((await check(1,false)).hint,/Meromorphic/);
        await create();await forward(1);
        await shot('2-before');await open(width===1024?'key':width===1280?'menu':'double');await forward(2);
        await pick(3,'1',true);await forward(3);
        await pick(4,'rho1');
        if (width===1280) {
          await click(back);await check(3,false);
          assert(!await selection());
          await pick(3,'1');await forward(3);await pick(4,'rho1');
        }
        await forward(4);
        await edit(5);await forward(5);
        if (width===1280) {
          await click(back);await check(5,true);
          assert.equal(await selection(),'rho1');
          await replace('ζ');await check(5,false);
          await insert('′/ζ');await key('Enter','Enter',13);await forward(5,'retyped');
        }
        await pick(6,'1');await finish(6);
      }
      try {
        await visit();await guideMain();
        await visit(true);await shot('result');
        assert.deepEqual(await read(()=>[MathWorkspaceTutorialAPI.snapshot().assets.map(a=>a.plainName),
          card().node.checkVisibility(),card('input').location,card('input').assetKey===card().computation.refs.asset]),
          [['ζ(s)'],true,'side',true]);
        assert.equal(await read(sel=>document.querySelector(sel+' > p').textContent,note),'○ marks a zero and × marks a pole.');
        lesson='walkthrough';
        await click(how);
        await pick(1,'1');await forward(1);await pick(2,'rho1');await forward(2);
        await edit(3);await forward(3);await pick(4,'1');await finish(4);
        if (width===1280 || width===390) {
          await visit(true);
          if (width===1280) await replace('Γ(s)');
          else await use('[data-canvas-tab-close="'+await idOf()+'"]');
          await click(how);
          await waitFor(()=>visible(note+' p[role="status"]'));
          assert.equal(await read(sel=>document.querySelector(sel+' p[role="status"]').textContent,note),'This lesson needs ζ(s) and its picture.');
        }
        console.log('PASS',size,'guide, walkthrough, logarithmic derivative, wrong clicks and quiet Done');
      } catch (e) {
        await shot('failure');
        console.error(size,lesson,await frame().catch(()=>null),await snapshot().catch(()=>null));
        throw e;
      }
    }
  });
}
const sizes=process.argv.slice(2);
run(sizes.length?sizes:['1280x800','1024x768','820x1180','390x844']).catch(e=>{console.error(e.stack || e);process.exitCode=1;});

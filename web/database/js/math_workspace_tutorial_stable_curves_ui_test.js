'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser, next, back } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-31-round5-l2-graph-ar-lessons/curves');
const sizes = ['1400x900', '1140x480', '820x1180', '390x740'];
const parts = ['main-loop', 'main-edge', 'marked', 'skip'];
const args = process.argv.slice(2), viewports = args.filter(a => /^\d+x\d+$/.test(a)), runs = args.filter(a => !viewports.includes(a));
for (const part of runs) assert(parts.includes(part), part);
const create = 'dialog[open] [data-create-group] [data-create-kind="dual-graph"]';
const g = '[data-topology-preset-g]', n = '[data-topology-preset-n]', surface = '[data-dual-graph-view="rs"]';
const graph = '[data-dual-graph-view="dual"]', curve = '[data-dual-graph-view="algebraic"]', action = '[data-degeneration-add]';
const canvas = '#dual-graph-canvas', compute = '#compute-layout', summary = '.workspace-young-display-options > summary';
const box = 'section[data-panel-type="dual-graph-divisors"] [data-object-reference="asset"]';
const menu = '#workspace-assets-context-menu:not([hidden])', post = '#workspace-tutorial-note .workspace-tutorial-actions button';
const tile = k => '[data-asset-key="' + k + '"]';
const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

sceneBrowser('dual-graph', review, async ({client, viewport, navigate, read, point, click, press, key, drag, frame, expect, screenshot}) => {
  for (const size of viewports.length ? viewports : sizes) {
    const [width,height] = size.split('x').map(Number), touch = width <= 820;
    await viewport(width,height,touch);
    const use = sel => click(sel,true);
    const visible = sel => read(s => !!sceneProbe.find(s)?.checkVisibility(), sel);
    const skip = () => read(() => MathWorkspaceTutorials.skip());
    const graphs = () => read(() => sceneProbe.graphs().map(a => MathWorkspaceTutorialAPI.assetKey(a)));
    const current = () => read(() => sceneProbe.boundary()?.computation.refs.asset);
    const count = () => read(() => sceneProbe.grid()?.querySelectorAll('[data-degeneration-index]').length);
    const pressed = (sel = surface) => read(s => sceneProbe.find(s)?.getAttribute('aria-pressed') === 'true', sel);
    const verb = touch ? 'Tap' : 'Click';
    const compare = (touch ? 'Double-tap' : 'Double-click') + ' G or G₂ to compare.';
    const vertices = () => read(() => sceneProbe.view().propertyRenderer.editor.objectIO('graph-geometry').vertices);
    let branch;
    const shot = name => screenshot(size + '-lesson-' + branch + '-' + name);
    async function visit(id = 'stable-curves') {
      await navigate('?tutorial=' + id);
      await read(() => {
        const p = sceneProbe, api = MathWorkspaceTutorialAPI, find = p.find.bind(p);
        p.graphs = () => api.snapshot().assets.filter(a => a.kind === 'dual-graph');
        p.boundary = () => api.panels().find(a => !a.closed && a.definition.id === 'dual-graph-divisors');
        p.grid = () => p.boundary()?.propertyRenderer.editor.inspectorShadow.querySelector('#dual-graph-degenerations-grid');
        p.view = () => api.panels().find(a => !a.closed && a.definition.id === 'dual-graph-view' && a.node.checkVisibility());
        p.find = s => s.startsWith('[data-degeneration-') ? p.boundary()?.propertyRenderer.editor.inspectorShadow.querySelector(s) : find(s);
        p.visible = node => {
          if (!node?.checkVisibility()) return;
          const r = node.getBoundingClientRect();
          let left = Math.max(0,r.left), right = Math.min(innerWidth,r.right), top = Math.max(0,r.top), bottom = Math.min(innerHeight,r.bottom);
          const parent = a => a.parentElement || a.getRootNode().host;
          for (let a = parent(node); a && a !== document.body; a = parent(a)) {
            const b = a.getBoundingClientRect(), style = getComputedStyle(a);
            if (style.overflowY !== 'visible') { top = Math.max(top,b.top); bottom = Math.min(bottom,b.bottom); }
            if (style.overflowX !== 'visible') { left = Math.max(left,b.left); right = Math.min(right,b.right); }
          }
          if (left < right && top < bottom) return {left,right,top,bottom};
        };
      });
    }
    async function check(step, done, name) {
      const f = await expect(step,done);
      const areas = await read(sel => {
        const p = sceneProbe, display = p.view()?.propertyRenderer.editor.shadow;
        return [display?.querySelector('#dual-graph-canvas-wrap'), document.querySelector(sel), p.grid(), p.find('[data-degeneration-add]')].map(p.visible);
      }, box);
      for (const r of areas.filter(Boolean)) {
        // The canvas keeps an empty border of more than 20 px, which the bar may touch on a full phone screen.
        const used = r === areas[0] ? {...r, bottom:r.bottom-20} : r;
        assert(!overlaps(f.bar,used), 'bar clears the picture, Graph box and tiles at ' + f.text);
        assert(f.holes.some(h => h.left <= r.left+1 && h.right >= r.right-1 && h.top <= r.top+1 && h.bottom >= r.bottom-1), 'bright at ' + f.text);
      }
      if (done && areas[1]) assert.equal(f.rings.length,0,'no invitation to click the result');
      if (name) await shot(step + '-' + name);
      return f;
    }
    async function select(sel,value) {
      const index = await read((s,v) => [...sceneProbe.find(s).options].filter(o => !o.disabled).findIndex(o => o.value === v),sel,value);
      assert(index >= 0);
      await use(sel);
      await key('Home','Home',36);
      for (let j=0; j<index; j++) for (const type of ['keyDown','keyUp'])
        await client.send('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
      await key('Enter','Enter',13);
      assert.equal(await read(s => sceneProbe.find(s).value,sel),value);
    }
    async function make(marked = false) {
      await expect(1,false);
      await click(next);
      await expect(1,false);
      if (await visible('[data-assets-create]')) await use('[data-assets-create]');
      else { await use('[data-workspace-add-tab]'); await click(menu+' > button:nth-child(2)'); }
      await waitFor(() => visible(create));
      if (touch) for (let i=0; i<12; ++i) {
        const swipe = await read(s => {
          const r = document.querySelector('.workspace-create-results').getBoundingClientRect(), c = document.querySelector(s).getBoundingClientRect();
          if (c.top >= r.top && c.bottom <= r.bottom) return;
          const dy = c.top+c.height/2-r.top-r.height/2, x = r.left+8, y = dy > 0 ? r.bottom-12 : r.top+12;
          return [{x,y}, {x, y:y-Math.sign(dy)*Math.min(r.height*.65,Math.abs(dy)+15)}];
        }, create);
        if (!swipe) break;
        await drag(...swipe);
      }
      await click(create,!touch);
      await expect(1,!marked);
      if (marked || branch === 'main-loop') {
        await select(g,'0');
        await expect(1,false);
        assert(await read(() => sceneProbe.input().message.textContent.includes('positive')));
        await shot('unstable');
        if (marked) {
          await select(n,'5'); await expect(1,true);
          await select(g,'2'); await select(n,'0'); await expect(1,false);
          await select(n,'5'); await select(g,'0');
        } else await select(g,'2');
      }
      await expect(1,true); await shot('1-done'); await click(next);
      await expect(2,false);
      return (await graphs())[0];
    }
    async function context(k) {
      const p = await point(tile(k),.5,.5,true);
      if (touch) {
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
        await delay(740);
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await press(p,'right');
      await waitFor(() => visible(menu));
    }
    async function open(k) {
      if (branch === 'main-edge') {
        await context(k);
        await click(menu+' > button:first-child');
      } else if (branch === 'marked' && !touch) {
        await use(tile(k)); await key('Enter','Enter',13,0,'\r');
      } else {
        await use(tile(k)); await press(await point(tile(k)),'left',2);
      }
      await waitFor(() => visible(surface));
    }
    async function add(k,step,early) {
      if (branch === 'main-edge' && await visible(tile(k))) {
        await context(k);
        const cascade = menu+' .workspace-assets-menu-cascade';
        await use(cascade+' > button');
        const i = await read(s => [...document.querySelectorAll(s+' .workspace-assets-submenu button')]
          .findIndex(b => b.textContent === 'Boundary Divisors'), cascade);
        assert(i >= 0);
        await use(cascade+' .workspace-assets-submenu button:nth-child('+(i+1)+')');
      } else {
        await use('#workspace-add-card');
        await use('#workspace-card-options input[data-panel-type="dual-graph-divisors"]');
      }
      const f = await check(step,true,'done');
      assert.equal(await count(),step === 3 ? 2 : 10);
      if (early != null) {
        await pick(early);
        const after = await expect(step,true);
        if (width === 1400) assert.equal(after.text,f.text,'an early choice keeps the explanation true');
      }
      await click(next); await expect(step+1,false);
    }
    async function pick(choice) {
      const i = await read(choice => {
        const p = sceneProbe;
        if (typeof choice === 'number') return choice;
        if (!choice || choice.startsWith('×')) return [...p.grid().children].findIndex(t => t.textContent === choice);
        const { divisors } = JSON.parse(p.boundary().propertyRenderer.editor.objectIO('export'));
        return divisors.findIndex(({graph}) => JSON.parse(graph.match(/\[\[.*?\]\]/)[0])
          .some(row => row.filter(i => i <= 5).sort().join('') === choice));
      }, choice);
      assert(i >= 0, 'missing ' + choice);
      const before = await current(), selector = '[data-degeneration-index="'+i+'"]';
      await use(selector);
      assert(await pressed(selector));
      assert.equal(await current(),before,'choosing alone never opens a graph');
      return selector;
    }
    async function moveVertex() {
      await point(canvas,.5,.5,true);
      const [[x,y]] = await vertices(), from = await point(canvas,x,y);
      await drag(from,{ x:from.x + (x > .5 ? -24 : 24), y:from.y + 6 });
    }
    async function explore(step,done) {
      const before = await current();
      const initial = await vertices();
      await moveVertex();
      assert.notDeepEqual(await vertices(), initial, 'a vertex can move during a step');
      assert.equal((await expect(step,done)).hint,'');
      assert.equal(await current(),before);
      for (const sel of [curve,surface,graph,graph,surface,curve]) {
        const on = await pressed(sel);
        await use(sel);
        assert.equal(await pressed(sel),!on,sel+' works while the picture is bright');
        await expect(step,done);
        assert.equal(await current(),before);
      }
    }
    async function follow(step,choice,text,{early=false,views=false,double=false,pointStep=false}={}) {
      const before = await current(), total = (await graphs()).length;
      let selector;
      if (!early) {
        const f = await check(step,false,'grid');
        if (width === 1400) {
          assert.equal(f.text,pointStep ? 'This divisor has 3 boundary points. '+verb+' one.' : verb+' a graph.');
          const r = await read(() => sceneProbe.visible(sceneProbe.grid()));
          assert(f.rings.some(a => overlaps(a,r)),'frame on the grid');
        }
        selector = await pick(choice);
      }
      if (views) await explore(step,false);
      const label = await read(s => sceneProbe.find(s).textContent,action);
      assert.match(label,/^Add as G[₂₃₄]$/);
      const at = await point(action,.5,.5,true);
      const start = await check(step,false,'button');
      assert.equal(start.text,'Press '+label+'.');
      assert(start.rings.some(a => a.left <= at.x && a.right >= at.x && a.top <= at.y && a.bottom >= at.y),'frame on the button');
      if (double) await press(await point(selector,.5,.5,true),'left',2);
      else await press(at);
      await waitFor(async () => await current() !== before);
      const f = await check(step,true,'done');
      assert.equal((await graphs()).length,total+1);
      if (width === 1400) {
        assert.equal(f.text,text);
        for (const prop of ['left','top']) assert(Math.abs(f.bar[prop]-start.bar[prop]) < 2,'still on degeneration');
      }
      return current();
    }
    async function layoutTip(mode) {
      await waitFor(() => read(() => document.querySelector('#workspace-tutorial-guide')?.dataset.step === 'tip'));
      const tip = async text => {
        const f = await waitFor(async () => { const f = await frame(); return f?.text === text && f; },5000,text);
        assert(f.done && f.hit && !f.disabled);
        assert.equal(await read(s => document.querySelector(s).textContent,next),'Done');
        return f;
      };
      if (mode === 'skip') {
        const before = await vertices();
        await skip();
        assert.deepEqual(await vertices(),before);
        assert.equal(await read(s => sceneProbe.find(s).textContent,compute),'Compute layout');
        return;
      }
      if (mode === 'try') {
        if (!await visible(compute)) {
          await point(summary,.5,.5,true);
          await tip('Open Display options.');
          await use(summary);
        }
        await moveVertex();
        await point(compute,.5,.5,true);
        await tip('Press Compute layout.');
        await use(compute);
        await point(canvas,.5,.5,true);
        await tip('Drag a vertex.');
        const empty = await point(canvas,.03,.06);
        await drag(empty,{x:empty.x+16,y:empty.y+10});
        const before = await tip('Drag a vertex.');
        await shot('tip-before');
        await moveVertex();
        const after = await tip('The other views follow. G₄ is still the same graph.');
        assert.equal(after.hint,'');
        for (const k of ['top','left']) assert(Math.abs(before.bar[k]-after.bar[k]) < 2,'layout tip stays still');
        await shot('tip-done');
        await use(compute);
      }
      await click(next);
    }
    async function main(loop) {
      await visit();
      const G = await make();
      await open(G);
      await point(surface,.5,.5,true);
      const before = await check(2,false,'before');
      await click(surface);
      const after = await check(2,true,'done');
      for (const prop of ['left','top']) {
        assert(Math.abs(before.bar[prop]-after.bar[prop]) < 2,'bar stays still on Surface');
        assert(Math.abs(before.rings[0][prop]-after.rings[0][prop]) < 2,'ring stays on Surface');
      }
      await use(surface); await expect(2,false);
      await use(surface); await expect(2,true); await click(next);
      await expect(3,false);
      await add(G,3);
      if (loop) {
        await click(back); await expect(3,false);
        assert(!await visible(box) && await pressed());
        await add(G,3,0);
      }
      const firstText = 'G₂ is a degeneration of G. Its moduli space is a divisor in that of G: dimension 3 → 2.';
      const first = await follow(4,loop ? 0 : 1,firstText,{early:loop,views:true});
      assert(await pressed());
      await click(next); await expect(5,false);
      if (!loop) {
        await click(back); await expect(4,false);
        assert.deepEqual(await graphs(),[G]);
        assert.equal(await follow(4,1,firstText,{double:!touch}),first);
        await click(next); await expect(5,false);
      }
      await follow(5,loop ? '×2' : 0,'G₃ is a degeneration of G₂. Its moduli space is a divisor in that of G₂: dimension 2 → 1.');
      await click(next); await expect(6,false);
      if (loop) {
        await click(back); await expect(5,false);
        assert.equal(await current(),first);
        assert.equal((await graphs()).length,2);
        await skip(); await expect(6,false);
      }
      await follow(6,loop ? '×3' : '×2','G₄ is a degeneration of G₃. Its moduli space is a divisor in that of G₃: dimension 1 → 0.');
      assert.equal(await count(),0);
      assert.equal((await graphs()).length,4);
      await click(next);
      await layoutTip(loop ? 'try' : 'leave');
      await waitFor(() => visible(post));
      assert((await read(() => document.querySelector('#workspace-tutorial-note').textContent)).includes(compare));
      await shot('result');
      await click(post); await expect(1,false);
      assert.deepEqual(await graphs(),[]);
    }
    async function marked() {
      await visit('marked-points');
      const G = await make(true);
      const a = touch ? '23' : '12', b = touch ? '15' : '45';
      await open(G); await add(G,2,a);
      await follow(3,a,'G₂ is a divisor: the points split into 2 + 3.',{early:true,views:true});
      assert.equal(await count(),3);
      await explore(3,true);
      await click(next);
      await follow(4,b,'Three spheres in a chain: a point of 𝓜̄₀,₅. It lies on 2 of the 10 divisors.',{pointStep:true});
      if (width === 1400) {
        const clip = await read(() => {
          const r = sceneProbe.view().propertyRenderer.editor.shadow.querySelector('#dual-graph-canvas').getBoundingClientRect();
          return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:4};
        });
        await screenshot(size+'-lesson-marked-4x',clip);
      }
      assert.equal((await graphs()).length,3);
      await click(next); await waitFor(async () => !await frame());
    }
    async function example() {
      for (const marked of [false,true]) {
        const id = marked ? 'marked-points' : 'stable-curves';
        await visit(id+'&mode=result');
        await waitFor(() => visible(post),15000,'result');
        assert.equal(await count(),marked ? 3 : 2);
        assert(await pressed(graph) && await pressed() && await pressed(curve));
        assert.deepEqual(await read(() => {
          const api = MathWorkspaceTutorialAPI, p = sceneProbe, display = p.view();
          const split = api.panelsFit('assets','dual-graph-view');
          const assets = document.querySelector('.workspace-assets-view');
          return [!p.input(), p.boundary().location, display.location,
            display.computation.refs.asset === p.boundary().computation.refs.asset,
            p.graphs().find(a => api.assetKey(a) === display.computation.refs.asset).plainName,
            split ? assets.checkVisibility() && assets.closest('[data-pane]').dataset.pane === 'primary' &&
              display.node.closest('[data-pane]').dataset.pane === 'secondary' : !assets.checkVisibility()];
        }),[true,'side','main',true,marked ? 'G₂' : 'G₃',true]);
        const note = await read(() => document.querySelector('#workspace-tutorial-note').textContent);
        if (marked) {
          assert.match(note,/10 boundary divisors and 15 boundary points.*Each divisor contains 3 of the points, each point lies on 2 divisors/);
          assert.deepEqual(await read(() => {
            const p = sceneProbe.view(), a = sceneProbe.graphs().find(a => MathWorkspaceTutorialAPI.assetKey(a) === p.computation.refs.asset);
            return [a.plainName,...a.data.legs.map(row => row.map(i => a.data.decorations[i]).filter(Boolean).sort().join('')).sort()];
          }),['G₂','12','345']);
        } else assert(note.includes('7 types') && note.includes(compare));
        await shot(id+'-example');
        await click(post); await expect(1,false);
        await follow(1,0,marked ? 'Three spheres in a chain: a point of 𝓜̄₀,₅. It lies on 2 of the 10 divisors.'
          : 'G₄ is a degeneration of G₃. Its moduli space is a divisor in that of G₃: dimension 1 → 0.',{pointStep:marked});
        await click(next);
        if (!marked) await layoutTip('leave');
        await waitFor(async () => !await frame());
        assert.equal(await visible(post),!marked);
      }
      await visit();
      for (let i=1;i<=6;i++) { await expect(i,false); await skip(); }
      await layoutTip('skip');
      await waitFor(() => visible(post));
      assert.equal((await graphs()).length,4);
      await click(post);
      for (let i=1;i<=4;i++) { await expect(i,false); await skip(); }
      await waitFor(async () => !await frame());
      assert.equal((await graphs()).length,3);
    }
    for (branch of runs.length ? runs : parts) {
      try {
        if (branch === 'skip') await example();
        else if (branch === 'marked') await marked();
        else await main(branch === 'main-loop');
        console.log('PASS stable curves',size,branch);
      } catch (e) {
        await shot('failure'); console.error(size,branch,await frame()); throw e;
      }
    }
  }
}).catch(e => { console.error(e); process.exitCode = 1; });

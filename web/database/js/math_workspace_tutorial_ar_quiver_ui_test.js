'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser, guide, next, back } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-31-round5-l2-graph-ar-lessons/ar');
const sizes = ['1400x900', '1140x480', '820x1180', '390x740'];
const ar = '#dynkin-starting-ar-mode', coordinates = '#dynkin-ar-coordinates', direction = '#dynkin-starting-direction';
const summary = '.workspace-young-display-options > summary', header = '#dynkin-starting-header';
const resizer = '#workspace-canvas-resizer';
const move = 'section[data-panel-type="dynkin-starting"] [data-workspace-card-action="move-area"]';
const vertex = i => '[data-starting-vertex="' + (i - 1) + '"]';
const choice = 'dialog[open] [data-create-group] [data-create-kind="dynkin"]';
const property = '#workspace-card-options input[data-panel-type="dynkin-starting"]';
const diagram = '#workspace-card-options input[data-panel-type="dynkin-view"]';
const family = 'section[data-panel-type="lie-input"] .workspace-form-fields select', rank = 'section[data-panel-type="lie-input"] input[type=number]';
const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function run(viewports, runs = []) {
  const want = name => !runs.length || runs.includes(name);
  await sceneBrowser('dynkin', review, async ({client, read, viewport, navigate, frame, expect, point, click, press, key, drag, screenshot}) => {
    for (const size of viewports) {
      const [width,height] = size.split('x').map(Number), touch = width <= 820;
      await viewport(width, height, touch);
      let branch = 'panel';
      const shot = name => screenshot(size + '-' + branch + '-' + name);
      async function visit(query) {
        await navigate(query);
        await read(() => {
          const p = sceneProbe, api = MathWorkspaceTutorialAPI, find = p.find.bind(p);
          p.panel = id => api.panels().find(a => !a.closed && a.definition.id === id);
          p.ar = () => p.panel('dynkin-starting').propertyRenderer.editor.inspectorShadow;
          p.diagram = () => p.panel('dynkin-view').propertyRenderer.editor;
          p.find = sel => sel === 'diagram-multi' ? p.diagram().shadow.querySelector('#dynkin-multi-select')
            : sel === 'diagram-canvas' ? p.diagram().shadow.querySelector('#dynkin-canvas')
            : p.panel('dynkin-starting') && p.ar().querySelector(sel) || find(sel);
          p.beside = () => document.querySelector('.workspace-inspector').getBoundingClientRect().left >=
            document.querySelector('#workspace-canvas-panes').getBoundingClientRect().right;
        });
      }
      const visible = sel => read(s => !!sceneProbe.find(s)?.checkVisibility(), sel);
      const checked = sel => read(s => sceneProbe.find(s).checked, sel);
      const value = sel => read(s => sceneProbe.find(s).value, sel);
      const use = sel => click(sel, true);
      const activate = touch ? 'Tap' : 'Click';
      async function options() {
        if (!await visible(header)) await use(summary);
      }
      const data = () => read(() => sceneProbe.asset().data);
      async function checkExample() {
        const type = await read(() => {
          const api = MathWorkspaceTutorialAPI, lie = sceneProbe.asset().data.lie;
          const {family,rank} = api.snapshot().assets.find(a => api.assetKey(a) === lie).data;
          return [family,rank];
        });
        assert.deepEqual(type,touch ? ['D',4] : ['E6',6]);
        assert.deepEqual((await data()).vertices,[1,2,3]);
        assert.equal((await data()).quiver['0-1'],-1);
      }
      const horizontal = () => read(() => !!sceneProbe.ar().querySelector('.starting-transpose-grid'));
      const automatic = () => read(() => sceneProbe.panel('dynkin-starting').node.getBoundingClientRect().width >= 600);
      const skip = () => read(() => MathWorkspaceTutorials.skip());
      const beside = () => read(() => sceneProbe.beside());
      async function arrow(index) {
        const before = (await data()).quiver;
        const pos = await read(i => {
          const line = sceneProbe.ar().querySelectorAll('.starting-vertex-lines line')[i];
          line.scrollIntoView({block:'nearest', inline:'nearest'});
          const r = line.getBoundingClientRect();
          return {x:r.left+r.width/2, y:r.top+r.height/2};
        }, index);
        await delay(110);
        if (!touch) {
          await client.send('Input.dispatchMouseEvent', {type:'mouseMoved', ...pos});
          assert(await read(i => {
            const grid = sceneProbe.ar().querySelector('[data-starting-columns]');
            const lines = [...grid.querySelectorAll('.starting-vertex-lines line')];
            return grid.title === 'Reverse this arrow' && getComputedStyle(grid).cursor === 'pointer' &&
              lines.every((l,j) => (parseFloat(getComputedStyle(l).strokeWidth) > 2) === (j === i));
          }, index), 'only the nearest edge is highlighted');
        }
        await press(pos);
        const edge = Object.keys(before)[index];
        assert.deepEqual((await data()).quiver, { ...before, [edge]: -before[edge] });
      }

      // Product parity outside the lesson. Coordinates and the diagram share selection mode.
      async function product() {
        await visit('');
        await read(() => MathWorkspaceLoader.ensure(['dynkin']));
        await read(() => {
          const api = MathWorkspaceTutorialAPI;
          api.beginSession();
          const d = api.create('dynkin'), k = api.assetKey(d);
          api.openPanel('dynkin-view', k, 'main');
          api.openPanel('dynkin-starting', k, 'side');
        });
        assert(!await visible(header));
        await options();
        assert(!await visible(coordinates));
        await shot('before');
        await use(ar);
        assert.equal(await value(coordinates), 'all');
        await choose('several', coordinates);
        assert(await checked('diagram-multi'));
        await use('diagram-multi');
        assert.equal(await value(coordinates), 'one');
        await shot('after');
        assert.equal(await horizontal(), await automatic());
        await arrow(0);
        await use(move);
        assert.equal(await horizontal(), await automatic(), 'move follows the new width');
        const manual = !await horizontal();
        await choose(manual ? 'horizontal' : 'vertical', direction);
        assert.equal(await horizontal(), manual);
        await arrow(1);
        await read(() => MathWorkspaceObjectPanels.move(sceneProbe.panel('dynkin-starting'), 'side'));
        assert.equal(await horizontal(), manual);
        await read(() => {
          const panels = MathWorkspaceObjectPanels;
          panels.importText('workspace', panels.exportText('workspace'));
        });
        await use(move);
        assert.equal(await horizontal(), manual, 'backup keeps the explicit direction');
        await options();
        await choose(manual ? 'vertical' : 'horizontal', direction);
        await arrow(0);
        await use(ar);
        assert(!await visible(coordinates));

        // Use the ordinary starting-function panel as an independent numeric reference.
        // Read the freshly rendered TeX synchronously, before MathJax replaces it.
        for (const [family, rank] of [['A',3],['D',4],['E6',6]]) {
          await read((family,rank) => {
            const api = MathWorkspaceTutorialAPI;
            api.beginSession();
            const lie = api.create('lie', null, { family, rank });
            const d = api.create('dynkin', null, { lie:api.assetKey(lie) }), k = api.assetKey(d);
            api.openPanel('dynkin-starting', k, 'side');
          }, family, rank);
          await options();
          await use(ar);
          await choose('one', coordinates);
          const comparisons = await read(rank => {
            const api = MathWorkspaceTutorialAPI, d = sceneProbe.asset(), chart = sceneProbe.ar();
            const reference = api.openPanel('dynkin-starting', api.assetKey(d), 'side', {newInstance:true});
            const ref = reference.propertyRenderer.editor.inspectorShadow;
            const compare = [];
            const values = (root, selector, number) => {
              const tr = !!root.querySelector('.starting-transpose-grid');
              const cells = [...root.querySelectorAll(selector)].map(cell => {
                const x = Number(cell.style.gridColumnStart), y = Number(cell.style.gridRowStart);
                return [...(tr ? [x,y] : [y,x]), number(cell)];
              }).filter(([, , n]) => n);
              return cells.map(([row,col,value]) => [row - cells[0][0],col,value]);
            };
            for (let turn = 0; turn < 2; turn++) {
              const quiver = { ...sceneProbe.asset().data.quiver };
              if (turn) quiver['0-1'] *= -1;
              for (let i = rank; i >= 1; i--) {
                api.update(d, {data:{...d.data, vertices:[i], quiver}});
                let pale = 0;
                const actual = values(chart, '.ar-vector-cell', cell => {
                  const visible = cell.querySelectorAll('.ar-vector-label span:not(.is-hidden-coordinate)');
                  const n = Number(visible[0].textContent);
                  if (visible.length !== 1 || Number(visible[0].parentNode.children[i-1].textContent) !== n ||
                      !cell.dataset.arVertex || Number(getComputedStyle(cell).opacity) !== (n ? 1 : .4)) throw Error('coordinate visibility');
                  if (!n) pale++;
                  return n;
                });
                const expected = values(ref, '.starting-chart-cell', cell => Number(cell.textContent.replace(/\D/g,'')));
                compare.push({i,turn,actual,expected,pale});
              }
            }
            return compare;
          }, rank);
          for (const {i,turn,actual,expected,pale} of comparisons) {
            assert(actual.length && pale, 'nonzero and pale coordinates');
            assert.deepEqual(actual, expected, family + rank + ' vertex ' + i + ', orientation ' + turn);
          }
        }
      }

      async function choose(target, selector = family) {
        const index = await read((s,v) => [...sceneProbe.find(s).options].findIndex(o => o.value === v), selector, target);
        assert(index >= 0);
        await use(selector);
        await key('Home', 'Home', 36);
        for (let i=0; i<index; ++i) for (const type of ['keyDown','keyUp'])
          await client.send('Input.dispatchKeyEvent', {type, key:'ArrowDown', code:'ArrowDown', windowsVirtualKeyCode:40});
        await key('Enter', 'Enter', 13);
        assert.equal(await value(selector), target);
      }
      async function create(type, n) {
        await expect(1, false);
        if (await visible('[data-assets-create]')) await use('[data-assets-create]');
        else { await use('[data-workspace-add-tab]'); await click('#workspace-assets-context-menu > button:nth-child(2)'); }
        await waitFor(() => visible(choice));
        if (touch) for (let i=0; i<12; ++i) {
          const swipe = await read(s => {
            const r = document.querySelector('.workspace-create-results').getBoundingClientRect();
            const c = document.querySelector(s).getBoundingClientRect();
            if (c.top >= r.top && c.bottom <= r.bottom) return;
            const dy = c.top+c.height/2-r.top-r.height/2, x = r.left+8, y = dy > 0 ? r.bottom-12 : r.top+12;
            return [{x,y}, {x, y:y-Math.sign(dy)*Math.min(r.height*.65,Math.abs(dy)+15)}];
          }, choice);
          if (!swipe) break;
          await drag(...swipe);
        }
        await click(choice, !touch);
        await use('section[data-panel-type="dynkin-input"] [aria-label="Edit Lie type"]');
        await reveal(family);
        assert.equal((await expect(1, false)).text,touch ? 'Choose a type, such as D₄.' : 'Choose a type, such as E₆.');
        if (type === 'D') {
          await choose('B');
          await click(next);
          const f = await expect(1, false);
          assert((f.text + f.hint).includes('Choose A, D or E.'));
          await shot('wrong-type');
        }
        if (type !== 'A') await choose(type);
        if (!type.startsWith('E')) {
          await use(rank);
          await key('a','KeyA',65,2);
          await key(String(n),'Digit'+n,48+n,0,String(n));
        }
        const f = await expect(1,true);
        assert(f.text.includes(type[0]+'₀₁₂₃₄₅₆₇₈'[n]));
        await bright(f, 'lie-input');
        await shot('1-done');
        await click(next);
        await expect(2,false);
      }
      async function bright(f, id) {
        const box = await read(id => {
          const node = sceneProbe.panel(id).node, r = node.getBoundingClientRect();
          const pane = node.closest('.workspace-canvas-pane')?.getBoundingClientRect();
          return {left:r.left, right:r.right, top:Math.max(0,r.top,pane?.top ?? 0), bottom:Math.min(innerHeight,r.bottom,pane?.bottom ?? innerHeight)};
        }, id);
        if (box.bottom > box.top) assert(f.holes.some(h => h.left <= box.left+2 && h.right >= box.right-2 &&
          h.top <= box.top+2 && h.bottom >= box.bottom-2), id+' stays bright');
      }
      async function diagramAtSide() {
        assert(await read(() => {
          const d = sceneProbe.panel('dynkin-view'), q = sceneProbe.panel('dynkin-starting');
          const io = document.querySelector('#workspace-io-card');
          return d?.location === 'side' && d.computation.refs.dynkin === q.computation.refs.dynkin &&
            d.node.checkVisibility() && d.node.getBoundingClientRect().top < io.getBoundingClientRect().top &&
            (!sceneProbe.beside() || d.node.getBoundingClientRect().left >= q.node.getBoundingClientRect().right);
        }), 'Marked Dynkin diagram of Δ is in the side area above Import / Export');
      }
      async function framed(f, selector) {
        return read((rings, selector) => {
          const root = sceneProbe.ar(), wrap = root.querySelector('.ar-chart-wrap')?.getBoundingClientRect();
          const pane = sceneProbe.panel('dynkin-starting').node.closest('.workspace-canvas-pane')?.getBoundingClientRect();
          const visible = [], marked = [];
          for (const el of root.querySelectorAll(selector)) {
            const r = el.getBoundingClientRect(), x = r.left+r.width/2, y = r.top+r.height/2;
            const clip = el.closest('.ar-chart-wrap') && wrap;
            if (!r.width || x < Math.max(0,clip?.left ?? 0) || x > Math.min(innerWidth,clip?.right ?? innerWidth) ||
              y < Math.max(0,clip?.top ?? 0,pane?.top ?? 0) || y > Math.min(innerHeight,clip?.bottom ?? innerHeight,pane?.bottom ?? innerHeight)) continue;
            visible.push(el.textContent);
            if (rings.some(b => x>b.left && x<b.right && y>b.top && y<b.bottom)) marked.push(el.textContent);
          }
          return { visible, marked };
        }, f.rings, selector);
      }
      async function noVectors(f) {
        assert.deepEqual((await framed(f, '.ar-vector-label')).marked, [], 'no vector is framed during '+f.text);
      }
      async function check(step, done, name) {
        const f = await expect(step,done);
        await bright(f, 'dynkin-starting');
        if (await read(() => !!sceneProbe.panel('dynkin-view'))) await bright(f, 'dynkin-view');
        await noVectors(f);
        if (step === 2 && await visible(ar)) {
          const label = await framed(f, 'label[for="dynkin-starting-ar-mode"] span');
          if (!done) assert(label.visible.length);
          assert.deepEqual(label.marked, label.visible, 'the AR quiver ring includes the label');
        }
        if (step === 6 && await checked(ar) && await checked(header)) {
          const labels = await framed(f, '[data-starting-vertex]');
          assert(labels.visible.length && f.rings.length === 1);
          assert.deepEqual(labels.marked, labels.visible, 'the frame stays around the header');
        }
        if (await visible(ar)) {
          const small = width <= 620 || height <= 600;
          // Only what the pane shows counts. In a small window Display options stand far below the picture, so one ring to press must be clear.
          const protectedAreas = await read(small => (small ? [] : ['.workspace-young-display-options','.ar-chart-wrap']).map(s => {
            const r = sceneProbe.ar().querySelector(s)?.getBoundingClientRect().toJSON();
            const pane = sceneProbe.panel('dynkin-starting').node.closest('.workspace-canvas-pane')?.getBoundingClientRect();
            return r && { ...r, top:Math.max(r.top, pane?.top ?? 0), bottom:Math.min(r.bottom, pane?.bottom ?? innerHeight) };
          }).filter(r => r && r.top < r.bottom), small);
          const clear = r => !overlaps(f.bar,r);
          assert(protectedAreas.every(clear) && (small ? !f.rings.length || f.rings.some(clear) : f.rings.every(clear)), 'bar clears the picture and controls for '+f.text);
        }
        if (name) await shot(step+'-'+name);
        return f;
      }
      async function propertyStep(viaMenu) {
        if (viaMenu) {
          const p = await point('[data-asset-key^="dynkin:"]',.5,.5,true);
          if (touch) {
            await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
            await delay(740);
            await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          } else await press(p, 'right');
          const menu = '#workspace-assets-context-menu:not([hidden]) .workspace-assets-menu-cascade';
          await use(menu+' > button');
          const index = await read(s => [...document.querySelectorAll(s+' .workspace-assets-submenu button')]
            .findIndex(b => b.textContent === 'Starting Function / AR Quiver'), menu);
          assert(index >= 0);
          await use(menu+' .workspace-assets-submenu button:nth-child('+(index+1)+')');
        } else {
          await use('#workspace-add-card');
          await use(property);
        }
        await reveal(summary);
        assert.equal((await check(2,false,'folded')).text,'Open Display options.');
        await options();
        await reveal(ar);
        assert.equal((await check(2,false,'before')).text,'Tick AR quiver.');
        await use(ar);
        const opened = await check(2,true,'done');
        const dashed = await read(() => !!sceneProbe.ar().querySelector('.ar-arrow-lines .is-dashed'));
        assert.equal(opened.text.includes('Auslander–Reiten translation τ'), dashed);
        await use(summary);
        await check(2,true);
        await click(next);
      }
      async function resizeTip(mode) {
        const text = async message => waitFor(async () => {
          const f = await frame();
          return f?.done && f.hit && f.text === message && f;
        },5000,message);
        const currentHeight = () => read(s => Number(sceneProbe.find(s).getAttribute('aria-valuenow')),resizer);
        const initial = await currentHeight();
        if (mode === 'skip') {
          await skip();
          assert(await horizontal());
          assert.equal(await currentHeight(),initial);
          return;
        }
        if (mode === 'leave') {
          await click(next);
          assert(await horizontal());
          return;
        }
        await options();
        const select = await reveal(direction);
        const ringAt = (f,p) => f.rings.some(r => r.left <= p.x && r.right >= p.x && r.top <= p.y && r.bottom >= p.y);
        assert(ringAt(await text('Set Direction to Vertical.'),select));
        await shot('vertical-before');
        await choose('vertical',direction);
        assert(!await horizontal());
        await use(summary);
        const handle = await reveal(resizer);
        assert(ringAt(await text('Drag the line below the picture down.'),handle));
        await shot('resize-before');
        await drag(handle,{x:handle.x,y:handle.y+75});
        assert(await currentHeight() > initial);
        await text('The same quiver, from top to bottom.');
        await shot('resize-done');
        await click(next);
      }
      async function layout(closeAssets = false) {
        if (await beside()) {
          await waitFor(() => read(g => document.querySelector(g)?.dataset.step === 'tip' &&
            sceneProbe.panel('dynkin-starting')?.location === 'side',guide));
          await reveal(move);
          const f = await waitFor(async () => { const f = await frame(); return f?.text.includes('↗') && f; });
          assert(f.done && f.hit && f.text.includes('↗'));
          await noVectors(f);
          await shot('tip');
          await use(move);
          await waitFor(() => read(() => sceneProbe.panel('dynkin-starting').location === 'main'));
          assert.equal(await horizontal(), await automatic());
          await waitFor(async () => (await frame()).text.includes('Single view'));
          await noVectors(await frame());
          await use(closeAssets ? '[data-canvas-tab-close="assets"]' : '#workspace-split-view');
          await waitFor(async () => (await frame()).text.includes('More room'));
          await noVectors(await frame());
          assert(await horizontal(), 'the whole width shows the quiver from left to right');
          await shot('tip-done');
          await click(next);
          if (!touch) await resizeTip(branch === 'skip' ? 'skip' : branch.startsWith('E') ? 'try' : 'leave');
        }
        await expect(3,false);
      }
      const reveal = sel => point(sel,.5,.5,true);
      async function readDiagram() {
        await reveal('#workspace-add-card');
        assert.equal((await check(3,false,'before')).text, 'Press Add panel and choose Marked Dynkin diagram.');
        await use('#workspace-add-card');
        await use(diagram);
        assert.equal((await check(3,true,'done')).text, 'Each number stands where its vertex stands in Δ.');
        await diagramAtSide();
        await click(next);
        await expect(4,false);
      }
      async function setMode(step, mode) {
        if (!await visible(header)) {
          await reveal(summary);
          assert.equal((await check(step,false)).text, 'Open Display options.');
          await use(summary);
        }
        await reveal(coordinates);
        const label = mode === 'one' ? 'One vertex' : 'Several vertices';
        assert.equal((await check(step,false,'options')).text, 'Set Coordinates to '+label+'.');
        await choose(mode, coordinates);
      }
      async function vertexCue(step, order) {
        const marked = (await data()).vertices;
        const missing = order.filter(i => !marked.includes(i)).sort((a,b) => a-b);
        await reveal(vertex(missing[0]));
        const f = await check(step,false);
        const labels = await framed(f, '[data-starting-vertex]');
        assert.deepEqual(labels.marked, labels.visible.filter(n => missing.includes(Number(n))), 'only unmarked vertices are framed');
        assert(labels.marked.includes(String(missing[0])));
        if (step === 4) {
          assert.equal(f.text, activate+' another vertex.');
          return;
        }
        assert.equal(f.text, marked.length === 1 ? 'Mark two more vertices.' : 'Mark one more vertex.');
        return missing;
      }
      async function oneVertex(order, replay) {
        await setMode(4,'one');
        const current = (await data()).vertices[0], first = order.find(i => i !== current);
        if (replay) await use(vertex(current));
        await vertexCue(4,order);
        await shot('4-before');
        await use(vertex(first));
        let one = await check(4,true,'done');
        if (one.text.includes('to see')) {
          assert.equal(one.text,(touch ? 'Swipe up' : 'Scroll down')+' to see P('+first+').');
          await reveal('[data-ar-vertex="'+first+'"] .ar-vector-label');
          await waitFor(async () => (await frame()).text.includes('Coordinate'));
          one = await check(4,true,'seen');
        }
        assert(one.text.startsWith('Coordinate '+first+' is dim Hom'));
        assert(one.text.endsWith('first vector in '+(await horizontal() ? 'row ' : 'column ')+first+'.'));
        if (replay) {
          const clip = await read(() => {
            const r = sceneProbe.ar().querySelector('.ar-summary').getBoundingClientRect();
            return {x:r.x+scrollX, y:r.y+scrollY, width:r.width, height:r.height, scale:4};
          });
          await screenshot(size+'-formula-4x',clip);
        }
        await click(next);
        await expect(5,false);
        return first;
      }
      async function several(order, first) {
        await setMode(5,'several');
        const initial = await vertexCue(5,order);
        const added = order.find(i => initial.includes(i));
        await use(vertex(added));
        await use(summary);
        await vertexCue(5,order);
        // Remove a marked vertex by mistake, then follow the updated instruction.
        await use(vertex(first));
        assert.deepEqual((await data()).vertices,[added]);
        await shot('5-mistake');
        for (let left = 2; left; --left) {
          const numbers = await vertexCue(5,order);
          assert.equal(numbers.length,order.length-3+left);
          if (left === 2) assert(numbers.includes(first));
          const i = numbers[0];
          if (left === 1) {
            const hit = await read(i => sceneProbe.diagram().objectIO('geometry').vertices[i-1],i);
            await press(await point('diagram-canvas',hit.x/900,hit.y/360,true));
          } else await use(vertex(i));
        }
        assert.equal((await data()).vertices.length,3);
        assert.equal((await check(5,true,'done')).text,'Every coordinate is one starting function.');
        await click(next);
      }
      async function play(type,order,edge,replay=false) {
        branch = type[0]+order.length;
        await visit('?tutorial=ar-quiver');
        await create(type,order.length);
        if (replay) {
          await click(back);
          await expect(1,false);
          assert(!await read(() => !!sceneProbe.asset()));
          await skip();
          await expect(2,false);
        }
        await propertyStep(type==='A');
        if (replay && await beside()) {
          await click(back);
          await expect(2,false);
          assert(!await visible(ar));
          await skip();
        }
        await layout();
        if (replay) {
          await click(back);
          if (!touch && await beside()) {
            await waitFor(() => read(g => document.querySelector(g)?.dataset.step === 'tip',guide));
            await click(back);
          }
          if (!await beside()) { await expect(2,false); await skip(); }
          await layout(true);
        }
        await readDiagram();
        if (replay) {
          await click(back);
          await expect(3,false);
          assert(!await read(() => !!sceneProbe.panel('dynkin-view')));
          await readDiagram();
        }
        const first = await oneVertex(order,replay);
        if (replay) {
          await click(back);
          await expect(4,false);
          assert.equal(await value(coordinates),'all');
          await oneVertex(order,false);
        }
        await several(order,first);
        if (replay) {
          await expect(6,false);
          await click(back);
          await expect(5,false);
          assert.deepEqual((await data()).vertices,[first]);
          await skip();
        }
        await expect(6,false);
        if (replay) {
          await options();
          await use(ar);
          await use(summary);
          await reveal(summary);
          assert.equal((await check(6,false)).text,'Open Display options.');
          await options();
          await reveal(ar);
          assert.equal((await check(6,false)).text,'Tick AR quiver.');
          await use(ar);
          await use(header);
          await use(summary);
          await reveal(summary);
          assert.equal((await check(6,false)).text,'Open Display options.');
          await use(summary);
          await reveal(header);
          assert.equal((await check(6,false)).text,'Tick Dynkin diagram.');
          await use(header);
        }
        await reveal(vertex(1));
        const before = await check(6,false,'before');
        await arrow(edge);
        const after = await check(6,true,'done');
        if (height>=900 && width>=1200) {
          for (const k of ['left','top']) assert(Math.abs(before.bar[k]-after.bar[k])<2, 'the bar stays still');
          // The picture is centred, so its columns may move the header sideways.
          for (const k of ['top','width','height']) assert(Math.abs(before.rings[0][k]-after.rings[0][k])<2, 'the frame stays on the header');
        }
        await arrow(edge);
        await check(6,true);
        await click(next);
        await waitFor(async () => !await frame());
        await diagramAtSide();
      }
      try {
        if (want('panel')) await product();
        if (want('D4')) await play('D',[2,3,1,4],0,touch);
        if (want('A5')) await play('A',[3,1,5,4,2],2);
        if (want('E6')) await play('E6',[1,2,3,4,5,6],1,!touch);
        if (!touch && want('E8')) await play('E8',[8,7,6,5,4,3,2,1],1);
        if (!want('skip')) continue;
        branch = 'skip';
        await visit('?tutorial=ar-quiver&mode=result');
        const how = '#workspace-tutorial-note .workspace-tutorial-actions button';
        await waitFor(() => visible(how),15000,'AR result');
        await diagramAtSide();
        assert.equal(await value(coordinates),'several');
        assert.equal(await read(() => document.querySelector('#workspace-tutorial-note p').textContent),
          'Set Coordinates to One vertex and reverse an arrow again: one pattern, only moved.');
        await checkExample();
        await shot('result');
        await options();
        await use(ar);
        await use(summary);
        const hint = () => read(() => document.querySelector('#workspace-tutorial-note p[role="status"]')?.textContent);
        await use(how);
        assert.equal(await hint(),'Open Display options.');
        await options();
        await use(how);
        assert.equal(await hint(),'Tick AR quiver.');
        await use(ar);
        await use(summary);
        await use(how);
        await expect(1,false);
        await setMode(1,'one');
        await check(1,false);
        const [focused] = (await data()).vertices;
        await use(vertex(focused === 1 ? 2 : 1));
        await check(1,true);
        await visit('?tutorial=ar-quiver');
        for (let i=1;i<=6;i++) {
          await expect(i,false);
          await skip();
          if (i===2 && await beside()) await layout();
        }
        await waitFor(async () => !await frame());
        await checkExample();
        console.log('PASS AR quiver', size);
      } catch (e) {
        await shot('failure');
        console.error(size, branch, await frame());
        throw e;
      }
    }
  });
}

// Sizes and parts (panel, D4, A5, E6, E8, skip) in any order; without them everything runs.
const args = process.argv.slice(2), chosen = args.filter(a => /^\d+x\d+$/.test(a));
run(chosen.length ? chosen : sizes, args.filter(a => !chosen.includes(a))).catch(e => { console.error(e); process.exitCode = 1; });

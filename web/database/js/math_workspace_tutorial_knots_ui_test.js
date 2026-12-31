'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, guide, next, back } = require('./math_workspace_tutorial_scene_ui.js');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-27-knots-play');
const ways = { 'knot-stroke':'Draw one stroke', 'knot-tiles':'Drag tiles', 'knot-preset':'Choose a preset' };
const choices = guide+' .workspace-tutorial-choices', counter = guide+' .workspace-tutorial-counter';
const postscript = 'Enter a knot as text';
const note = '#workspace-tutorial-note', actions = note+' .workspace-tutorial-actions';
const shape = '[data-knot-drawing]', preset = '[data-mosaic-preset]', definition = '[data-topology-definition]';
const canvas = '#mosaic-canvas', palette = '#tile-palette', mode = '#input-mode';
const summary = '.workspace-young-display-options > summary';
const info = '[data-panel-type="knot-info"] .stat-row:nth-child(3)';
const drawAction = '#draw-action', editMode = '#edit-mode';
const apply = '[data-topology-apply]', generate = '[data-mosaic-generate="knot"]';
const cross = '[title="E-SW / SE-W"]', bend = '[title="E-SE"]', clear = '#clear-board';
const pd = 'PD[X[1,5,2,4], X[3,1,4,6], X[5,3,6,2]]';
const stroke = [[2,1],[2,2],[3,3],[4,2],[3,2],[2,2],[2,3],[3,3],[3,2],[2,1]];
const dragText = 'Drag the highlighted tile onto the highlighted hexagon.';
const repeatText = 'Click the highlighted hexagon to place the same tile.';
const deleteText = 'Drag this tile off the board to delete it.';
const turnText = 'Click the tile until it fits the highlighted line.';
const firstText = 'Follow the line, or draw any closed curve that crosses itself.';
const overlap = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function run({lesson, seeds = [], viewports = ['1280x720','390x740'], monkey = false} = {}) {
  assert(!lesson || lesson === 'knots' || lesson === 'knot-pd' || ways[lesson]);
  await sceneBrowser('knot', review, async ({client, read, viewport, navigate, frame, expect, point, press, click, key, drag, screenshot}) => {
    let touch, prefix, seed;
    const shot = name => seeds.length ? undefined : screenshot(prefix+'-'+name);
    const textIs = text => waitFor(async () => (await frame())?.text === text, 5000, text);
    const asset = kind => read(kind => MathWorkspaceTutorialAPI.snapshot().assets.find(a => a.kind === kind),kind);
    const name = () => read(() => sceneProbe.panel('knot-info')?.computation.result?.identification);
    const progress = () => read(s=>document.querySelector(s).textContent,counter);
    async function start(id, result = false) {
      await navigate('?tutorial='+id+(result ? '&mode=result' : ''));
      await read(() => {
        const p = sceneProbe;
        p.panel = type => MathWorkspaceTutorialAPI.panels().find(a => !a.closed && a.definition.id === type);
        p.board = () => p.panel('mosaic-view')?.propertyRenderer?.editor;
        p.find = selector => document.querySelector(selector) || p.board()?.environment.document.querySelector(selector);
      });
    }
    const rect = selector => read(s => sceneProbe.find(s)?.getBoundingClientRect().toJSON(),selector);
    async function reveal(selector) {
      await read(s => sceneProbe.find(s).scrollIntoView({block:'center', inline:'nearest',behavior:'instant'}),selector);
      await delay(190);
    }
    async function boardBlock(f) {
      const bounds = await read(() => {
        const r = sceneProbe.panel('mosaic-view').renderArea.getBoundingClientRect();
        return {left:Math.max(r.left,0),top:Math.max(r.top,0),right:Math.min(r.right,innerWidth),bottom:Math.min(r.bottom,innerHeight)};
      });
      if (bounds.top >= bounds.bottom) return;
      assert(f.holes.some(h=>h.left<=bounds.left+1 && h.right>=bounds.right-1 && h.top<=bounds.top+1 && h.bottom>=bounds.bottom-1),
        'one spotlight covers the board, gaps and tools at '+f.text);
    }
    async function placement(...selectors) {
      const f = await frame(), choosing = await read(s=>document.querySelector(s).hidden,next);
      if (!choosing) assert(f.hit && !f.disabled, 'Next is hit-testable');
      if (await read(()=>!sceneProbe.panel('knot-view') && !!sceneProbe.board())) {
        if (!choosing) await boardBlock(f);
        selectors.push(canvas);
        if (await read(()=>!!sceneProbe.panel('knot-info'))) selectors.push(drawAction,editMode,info);
        else if (!/^Click Generate/.test(f.text) && await read(()=>innerWidth > 620)) selectors.push(palette,preset); // on a phone the rings cover the tile and its target
      }
      const areas = await read(list => list.map(s => sceneProbe.find(s)).filter(n => n?.checkVisibility()).map(n => n.getBoundingClientRect().toJSON()),selectors);
      // The empty Assets backdrop is larger than the space above a phone dock.
      const rings = selectors.includes('[data-assets-create]') ? [] : f.rings;
      for (const r of [...rings,...areas]) assert(!overlap(f.bar,r), 'bar covers '+JSON.stringify(r)+' at '+f.text);
    }
    async function use(selector) {
      await reveal(selector);
      await placement(selector);
      await click(selector);
    }
    async function choose(selector, letter) {
      await use(selector);
      await key(letter,'Key'+letter.toUpperCase(),letter.toUpperCase().charCodeAt(0),0,letter);
      await key('Enter','Enter',13);
    }
    async function forward(step, redo, check) {
      await expect(step,true);
      await click(next);
      await expect(step+1,false);
      await click(back);
      if (redo) { await expect(step,false); await redo(); }
      if (check) {
        await waitFor(async () => (await frame())?.step === step,5000,'restored step '+step);
        await check();
      }
      await expect(step,true);
      await click(next);
      await expect(step+1,false);
    }
    async function create(kind) {
      await use('[data-assets-create]');
      await use('[data-create-group] [data-create-kind="'+kind+'"]');
      await expect(1,true);
      assert.equal((await asset(kind)).name,kind === 'knot' ? 'K' : 'M');
      if (kind === 'mosaic-diagram') {
        await reveal(canvas);
        assert.equal((await frame()).text,'M is an empty board. Press Next.');
        assert(await read(s=>!!sceneProbe.panel('mosaic-diagram-input').controls.querySelector(s),preset));
        assert.equal(await read(s=>sceneProbe.find(s).parentElement.open,summary),false);
        await placement(canvas);
      }
    }
    async function openK(alternative = false, tip = false) {
      const a = await asset('knot'), selector = '[data-asset-key="knot:'+a.id+'"]';
      if (!await read(s=>sceneProbe.find(s)?.checkVisibility(),selector)) {
        await reveal('[data-canvas-tab="assets"]');
        await textIs('Open the Assets tab to find K.');
        await click('[data-canvas-tab="assets"]');
      }
      await reveal(selector);
      const p = await point(selector);
      if (alternative && !touch && seed%2) {
        await press(p,'right');
        await textIs('Choose Open.');
        await click('#workspace-assets-context-menu:not([hidden]) > button:first-child');
      } else {
        await press(p);
        if (alternative && !touch) await key('Enter','Enter',13);
        else await press(await point(selector),'left',2);
      }
      if (!tip) await expect(2,true);
      await waitFor(()=>read(s=>sceneProbe.find(s)?.checkVisibility(),shape),5000,'K view');
      await reveal(shape);
      await placement(shape);
    }
    const points = cells => read(cells => {
      const p = sceneProbe, g = p.board().objectIO('mosaic-geometry');
      const r = p.find('#mosaic-canvas').getBoundingClientRect();
      return cells.map(([row,col]) => {
        const [u,v] = g.cells[(row-1)*g.cols+col-1], x = r.x+u*r.width, y = r.y+v*r.height;
        if (p.hit(x,y)?.id !== 'mosaic-canvas') throw Error('Covered hexagon '+row+','+col);
        return {x,y};
      });
    },cells);
    async function draw(cells) {
      await reveal(canvas);
      await placement(canvas);
      // A stroke starts near an edge, between the first tile and the last bend.
      const [first,...rest] = await points(cells);
      const [entry] = await points([[3,2]]);
      const down = {x:first.x+.32*(entry.x-first.x),y:first.y+.32*(entry.y-first.y)};
      const input = (phase,p) => touch ? client.send('Input.dispatchTouchEvent',{
        type:['touchStart','touchMove','touchEnd'][phase], touchPoints: phase===2 ? [] : [{...p,id:1}]
      }) : client.send('Input.dispatchMouseEvent',{ type:['mousePressed','mouseMoved','mouseReleased'][phase], ...p,
        button:'left', buttons:phase===2?0:1, clickCount:1 });
      if (!touch) await client.send('Input.dispatchMouseEvent',{type:'mouseMoved',...down,buttons:0});
      await input(0,down);
      await input(1,first);
      let from = first;
      for (const to of rest) {
        for (let i=1;i<=7;i++) await input(1,{x:from.x+(to.x-from.x)*i/7,y:from.y+(to.y-from.y)*i/7});
        from = to;
      }
      await input(2,from);
      await delay(200);
    }
    async function strokeLesson() {
      await reveal(canvas);
      await textIs(firstText);
      const lines = await read(() => [...document.querySelectorAll('.workspace-tutorial-ring polyline')].map(n => [...n.points].map(p=>[p.x,p.y])));
      assert.equal(lines.length,1);
      assert(await read(() => {
        const svg = document.querySelector('.workspace-tutorial-ring polyline').ownerSVGElement;
        const style = getComputedStyle(svg), editor = sceneProbe.board();
        const radius = editor.objectIO('mosaic-geometry').radius * sceneProbe.find('#mosaic-canvas').getBoundingClientRect().width;
        return style.opacity === '0.28' && style.overflow === 'visible' && style.strokeLinecap === 'round'
          && Math.abs(parseFloat(style.strokeWidth) - .27 * radius) < .01;
      }), 'pale, unclipped stroke with round ends');
      const path = await points(stroke);
      for (let i=1;i<path.length;i++) {
        const a = path[i-1], b = path[i];
        assert(lines[0].some(([x,y])=>Math.hypot(x-(a.x+b.x)/2,y-(a.y+b.y)/2)<1),'midpoint '+i);
      }
      await shot('stroke-before');
      await draw(stroke.slice(0,3));
      await textIs('2 open ends. Connect them, or press Clear.');
      await expect(3,false);
      await use(clear);
      await draw([[2,1],[2,2],[3,2],[2,1]]);
      await textIs('This curve never crosses itself. Press Clear.');
      await expect(3,false);
      await use(clear);
      await draw([[2,1],[2,2],[3,3],[2,3],[2,2],[3,2],[2,1]]);
      await textIs('Closed, with 1 crossing. Press Next.');
      await expect(3,true);
      await shot('freehand');
      await use(clear);
      await reveal(canvas);
      const before = await frame();
      await draw(stroke);
      await textIs('Closed, with 3 crossings. Press Next.');
      const after = await expect(3,true);
      assert.deepEqual(after.bar,before.bar);
      await placement(canvas);
      const r = await rect(canvas);
      assert(after.holes.some(h=>h.left<=r.left+1 && h.right>=r.right-1 && h.top<=r.top+1 && h.bottom>=r.bottom-1),'completed drawing stays lit');
      await shot('stroke-after');
      await use(clear);
      await expect(3,false);
      await draw(stroke);
      await forward(3,null,async () => {
        await reveal(canvas);
        await placement(canvas);
        assert.equal((await asset('mosaic-diagram')).data.tiles.length,6);
      });
    }
    async function openTools() {
      if (await read(s=>sceneProbe.find(s).parentElement.open,summary)) return;
      await reveal(summary);
      await textIs('Open Drawing tools.');
      await placement(summary);
      await click(summary);
    }
    async function setTiling() {
      await openTools();
      await reveal(mode);
      await textIs('Set Mode to Tiling.');
      await choose(mode,'t');
      await textIs('Each tile is a piece of a knot. Press Next.');
    }
    async function tileLesson() {
      const cell = async pos => (await points([pos]))[0];
      const byDrag = seed%2 === 1;
      async function onlyHex(pos,text) {
        await textIs(text);
        await placement(canvas);
        const {x,y} = await cell(pos), {rings} = await frame();
        assert.equal(rings.length,1,text);
        const [hex] = rings;
        assert(Math.hypot(hex.x+hex.width/2-x,hex.y+hex.height/2-y)<2,'outline only '+pos);
        assert.equal(await read(()=>document.querySelectorAll('.workspace-tutorial-ring polygon').length),1);
      }
      async function mistake(nextPos,margin) {
        const wrong = [1,1];
        await onlyHex(nextPos,repeatText);
        await hitCell(wrong);
        await onlyHex(wrong,deleteText);
        const r = await rect(canvas);
        await shot(margin?'delete-margin':'delete-outside');
        await drag(await cell(wrong),{x:r.left+(margin?8:-12),y:r.top+r.height/2});
        await onlyHex(nextPos,repeatText);
      }
      async function place(which,pos,turns,first = false) {
        if (first || byDrag) await reveal(which);
        if (first) await textIs(dragText);
        // Centre the gesture, not the entire board and palette, on short screens.
        if (byDrag) {
          await read((which,[row,col])=>{
            const p = sceneProbe, g = p.board().objectIO('mosaic-geometry');
            const board = p.find('#mosaic-canvas').getBoundingClientRect(), tile = p.find(which).getBoundingClientRect();
            const y = board.y+board.height*g.cells[(row-1)*g.cols+col-1][1];
            scrollBy(0,(tile.y+tile.height/2+y-innerHeight)/2);
          },which,pos);
          await delay(190);
          await placement(which,canvas);
          await drag(await point(which),await cell(pos));
        } else {
          if (first) {
            await placement(which);
            await click(which);
            await reveal(canvas);
          }
          await onlyHex(pos,repeatText);
          await hitCell(pos);
        }
        await reveal(canvas);
        for (let i=0;i<turns;i++) {
          await textIs(turnText);
          await placement(canvas);
          assert.deepEqual(await read(()=>['polygon','polyline'].map(tag=>document.querySelectorAll('.workspace-tutorial-ring '+tag).length)),
            [1,which===cross?2:1], 'only the target hexagon and its arcs');
          if (!i) await shot('rotate-'+pos.join('-'));
          await press(await cell(pos));
        }
      }
      await reveal(cross);
      await textIs(dragText);
      await placement(cross);
      await shot('tiles-before');
      // Bring the disclosure out from under the phone guide between the board and tiles.
      await read(s=>sceneProbe.find(s).scrollIntoView({block:'start',behavior:'instant'}),summary);
      await delay(190);
      await click(summary);
      await openTools();
      await choose(mode,'d');
      await textIs('Set Mode to Tiling.');
      await choose(mode,'t');
      await place(cross,[2,2],0,true);
      await mistake([3,3],false);
      await place(cross,[3,3],2);
      await place(cross,[3,2],4);
      await expect(4,true);
      await textIs('Three crossings. Now they need connections. Press Next.');
      await forward(4,null,async()=>{
        await openTools();
        assert.equal((await asset('mosaic-diagram')).data.tiles.length,3);
      });
      await place(bend,[2,1],0,true);
      await mistake([2,3],true);
      await place(bend,[2,3],2);
      await place(bend,[4,2],4);
      await expect(5,true);
      await textIs('Six tiles, one closed curve. Press Next.');
      await placement(canvas);
      await shot('tiles-after');
      await forward(5,null,async()=>{
        await openTools();
        assert.equal((await asset('mosaic-diagram')).data.tiles.length,6);
      });
    }
    async function definitionLesson() {
      await reveal(definition);
      const replaceText = 'Replace the Definition with this planar diagram (PD) code from KnotInfo: '+pd;
      await textIs(replaceText);
      const code = guide+' [aria-live] code';
      assert.equal(await read(s=>document.querySelector(s).textContent,code),pd);
      assert.equal(await read(s=>getComputedStyle(document.querySelector(s)).userSelect,code),'all');
      await shot('definition-before');
      assert.deepEqual(await read(s=>{const a=document.querySelector(s);return [a.textContent,a.href,a.target];},guide+' [aria-live] a'),
        ['KnotInfo','https://knotinfo.org/','_blank']);
      if (!touch) {
        const words = await read(s=>{const r=document.createRange();r.setStart(document.querySelector(s).firstChild,0);r.setEnd(document.querySelector(s).firstChild,22);return r.getClientRects()[0].toJSON();},guide+' [aria-live]');
        await drag({x:words.left+1,y:words.top+words.height/2},{x:words.right-1,y:words.top+words.height/2});
        assert.equal(await read(()=>getSelection().toString()),'Replace the Definition','the sentence can be selected');
      }
      if (!touch) {
        const r = await read(s=>document.querySelector(s).getClientRects()[0].toJSON(),code);
        await drag({x:r.left+3,y:r.top+r.height/2},{x:r.right-3,y:r.top+r.height/2});
        assert.equal(await read(()=>getSelection().toString()),pd);
      } else {
        const r = await read(s=>document.querySelector(s).getClientRects()[0].toJSON(),code);
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.left+5,y:r.top+r.height/2,id:1}]});
        await delay(650);
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await waitFor(()=>read(s=>getSelection().toString().includes(s),pd),3000,'long press selects the PD code');
      }
      async function replace(text) {
        await use(definition);
        await key('a','KeyA',65,2);
        await client.send('Input.insertText',{text});
        await reveal(apply);
        assert.equal(await read(s=>document.querySelector(s).value,definition),text);
        await expect(3,false);
        await click(apply);
      }
      await replace(pd.slice(0,-1));
      await waitFor(()=>read(()=>[...document.querySelectorAll('.workspace-status')].some(n=>n.checkVisibility()&&n.textContent==='Could not read this code. Check the brackets and commas.')),3000,'a readable error');
      await reveal(definition);
      await textIs(replaceText);
      assert(await read(s=>{
        const r=document.querySelector(s).getBoundingClientRect(),q=document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2);
        return q[0].matches(s);
      },definition),'the draft stays usable');
      await shot('definition-half');
      assert.equal((await asset('knot')).data.pd.length,0);
      await replace('{"pd":[],"circles":2}');
      await reveal(definition);
      await textIs(replaceText);
      assert.equal((await asset('knot')).data.circles,2);
      await use(definition);
      await key('a','KeyA',65,2);
      await client.send('Input.insertText',{text:pd});
      await reveal(apply);
      await textIs('Press Apply definition.');
      await click(apply);
      await expect(3,true);
      await reveal(definition);
      await textIs('Each X lists the four arcs at one crossing. Press Next.');
      await shot('definition-after');
      await replace('[');
      await expect(3,false);
      await replace(pd);
      await forward(3,null,async()=>assert.equal((await asset('knot')).data.pd.length,3));
    }
    async function presetLesson() {
      await reveal(preset);
      await textIs('Choose a knot in Preset.');
      await choose(preset,'h');
      await textIs('The board shows it. Press Next.');
      await expect(3,true);
      assert.equal(await read(s=>sceneProbe.find(s).value,preset),'hopf-link');
      await choose(preset,'t');
      await expect(3,true);
      await placement(preset);
      await forward(3,null,async()=>assert.equal(await read(s=>sceneProbe.find(s).value,preset),'trefoil'));
    }
    async function addInfo() {
      await reveal('#workspace-add-card');
      await textIs('Click Add panel to see its name.');
      await click('#workspace-add-card');
      const choice = '#workspace-card-options > label:has(input[data-panel-type="knot-info"])';
      await reveal(choice);
      await textIs('Tick Knot / Link Information.');
      await placement(choice);
      await click(choice);
    }
    async function switchCrossing(index) {
      const selector = '[data-knot-crossing-hit="'+index+'"] circle[pointer-events="all"]';
      const r = await rect(shape);
      if (r.top<0 || r.bottom>await read(()=>innerHeight)) await reveal(shape);
      await placement(shape,selector,info);
      await click(selector);
      await delay(140);
    }
    async function finish(id) {
      const saved = await asset('knot');
      await click(next);
      await waitFor(()=>read(s=>!document.querySelector(s),guide));
      assert.deepEqual(await asset('knot'),saved);
      if (id === 'knot-pd') {
        assert(await read(s=>!document.querySelector(s),note));
        return;
      }
      assert.equal(await read(s=>document.querySelector(s+' h2').textContent,note),'Now you can enter a knot. ✨');
      await checkButtons(['Draw another way',postscript]);
      await shot('finish');
      const restart = id === 'knots' || seed%2 === 0;
      await click(actions+' button:nth-of-type('+(restart?1:2)+')');
      await expect(1,false);
      assert.equal(await read(s=>document.querySelector(s).getAttribute('aria-label'),guide),restart?'Knots and links':postscript);
      assert.equal(await read(()=>MathWorkspaceTutorialAPI.snapshot().assets.length),0,'fresh guide starts blank');
    }
    async function simplifyTip(id) {
      const saved = await asset('knot'), simplify = '[data-knot-simplify]';
      const after = await read(data=>MathWorkspaceKnotOperations.simplify(data).data.pd.length,saved.data);
      const before = saved.data.pd.length;
      assert(after < before);
      await click(next);
      await waitFor(async()=>await progress()==='Tip',5000,'optional tip');
      assert.equal(await read(s=>document.querySelector(s).ariaDisabled,next),null,'the tip can be skipped');
      if (id !== 'knot-pd') {
        assert(!await read(()=>!!sceneProbe.panel('knot-view')),'the user opens K');
        if (id === 'knot-tiles') return; // Finish without opening the diagram.
        await openK(monkey,true);
      }
      await reveal(simplify);
      await textIs('Press Try simplifying to remove crossings.');
      await placement(simplify,shape);
      await shot('tip-before');
      await click(simplify);
      await reveal(shape);
      await textIs(before+' → '+after+' crossings, the same knot. ✨');
      assert.equal(await read(()=>document.querySelectorAll('[data-knot-crossing-hit]').length),after);
      await shot('tip-after');
      assert.deepEqual((await asset('knot')).data,saved.data,'a preview does not change K');
    }
    async function pdFinish() {
      const before = await asset('knot');
      await reveal(shape);
      await textIs('Click a crossing to switch it.');
      await shot('switch-before');
      const bar = (await frame()).bar;
      await switchCrossing(seed%3);
      assert.deepEqual((await expect(5,true)).bar,bar,'switching keeps the bar still');
      await textIs('Now it is the unknot. Press Next.');
      assert.notDeepEqual((await asset('knot')).data.pd,before.data.pd);
      await shot('switch-after');
      await switchCrossing((seed+1)%3);
      await textIs('Now it is the unknot. Press Next.');
      await simplifyTip('knot-pd');
      await click(back);
      await expect(5,false);
      assert.deepEqual((await asset('knot')).data.pd,before.data.pd);
      await reveal(shape);
      await switchCrossing(0);
      await expect(5,true);
      await click(next);
      await waitFor(async()=>await progress()==='Tip');
      await finish('knot-pd');
    }
    async function checkButtons(labels) {
      assert.deepEqual(await read(s=>[...document.querySelectorAll(s+' button')].map(b=>b.textContent),actions),labels);
      assert.equal(await read(s=>document.querySelector(s+' span').textContent,actions),'Postscripts:');
    }
    const value = selector => read(s=>sceneProbe.find(s).value,selector);
    async function selectAction(action, guided = true) {
      const selector = await value(mode) === 'tiling' ? editMode : drawAction;
      if (await value(selector) === action) return;
      if (guided) await openTools();
      else if (!await read(s=>sceneProbe.find(s).parentElement.open,summary)) await use(summary);
      await reveal(selector);
      if (guided) await textIs('Set Click action to '+(action==='reorder'?'Reorder':'Reconnect')+' strands.');
      await placement(selector);
      await click(selector);
      await key('Home','Home',36);
      for (let i=0;i<['reorder','rotate','randomize'].indexOf(action);i++) await key('ArrowDown','ArrowDown',40);
      await key('Enter','Enter',13);
      assert.equal(await value(selector),action);
    }
    const hitCell = async pos => press((await points([pos]))[0]);
    async function reorder(step,id) {
      const before = await asset('knot'), board = await asset('mosaic-diagram');
      const drawing = id === 'knot-stroke';
      // The preset is shifted relative to the trace. All three of these trefoil
      // drawings have three two-strand tiles, each with a genuine crossing.
      const position = ({row,col}) => [row,col];
      const cells = board.data.tiles.filter(t=>t.tile.length===2).sort((a,b)=>b.row-a.row || b.col-a.col).map(position);
      const single = position(board.data.tiles.find(t=>t.tile.length===1));
      assert.equal(cells.length,3);
      if (drawing) {
        assert.deepEqual(cells[0],[3,3]);
        await selectAction('rotate',false);
        await reveal(canvas);
        await hitCell([2,1]);
        await textIs('2 open ends. Press Back to undo.');
        await expect(step,false);
        await shot('open-ends');
        await click(back);
        await waitFor(async()=>JSON.stringify((await asset('mosaic-diagram'))?.data)===JSON.stringify(board.data),5000,'Back restores the board');
        await expect(step,false);
        assert.deepEqual((await asset('knot')).data,before.data);
      }
      await selectAction('reorder');
      await reveal(canvas);
      await textIs('Click a crossing on the board.');
      await placement(canvas);
      const [p] = await points(cells);
      assert(await read(({x,y})=>{
        const hex = document.querySelector('.workspace-tutorial-ring polygon')?.getBoundingClientRect();
        return hex && Math.hypot(hex.x+hex.width/2-x,hex.y+hex.height/2-y)<2;
      },p),'outline the last crossing at '+cells[0]);
      await shot('reorder-before');
      await hitCell(single);
      await waitFor(async()=>(await frame()).hint==='Click a crossing.',2000,'one-strand hint');
      await expect(step,false);
      if (drawing) {
        await hitCell([2,2]);
        await textIs('Still the unknot. Try another crossing. ✨');
        await hitCell([2,2]);
        await expect(step,false);
      }
      const f = await frame();
      await hitCell(cells[0]);
      const changed = await expect(step,true);
      assert.deepEqual(changed.bar,f.bar);
      assert.deepEqual(changed.rings,[],'the outline goes away when the step is done');
      await textIs(drawing ? 'Now it is the trefoil knot. Press Next.' : 'Now it is the unknot. Press Next.');
      assert.notDeepEqual((await asset('knot')).data.pd,before.data.pd);
      await shot('reorder-after');
      await click(next);
      await expect(step+1,false);
      return cells;
    }
    async function play(step, cells, example = false) {
      await selectAction('randomize');
      await reveal(canvas);
      await textIs('Click a crossing.');
      await shot('reconnect-before');
      for (const [i,pos] of cells.entries()) {
        await placement(canvas);
        const before = await asset('mosaic-diagram');
        await hitCell(pos);
        await expect(step,true);
        const after = await asset('mosaic-diagram');
        const pairs = d => d.data.tiles.find(t=>t.row===pos[0] && t.col===pos[1]).tile.map(p=>[...p].sort().join()).sort();
        assert.notDeepEqual(pairs(after),pairs(before));
        const identification = await name();
        const known = identification && !/^(Not identified|\d+ component link$)/.test(identification);
        const label = known ? identification.replace(/ \([^()]+\)$/,'') : '';
        const keep = example ? 'Keep clicking.' : 'Keep clicking, or press Next.';
        await textIs(label ? (label.endsWith('rings') ? 'Now these are the ' : 'Now it is the ')+label+'. '+keep+' ✨' : 'Not in the table. '+keep);
        if (!i && example) assert.equal(label,'Whitehead link');
        await shot('reconnect-'+(i+1));
      }
    }
    async function pdExample() {
      await start('knot-pd',true);
      await waitFor(()=>read(s=>!!document.querySelector(s),actions),20000,'PD result');
      assert.equal(await read(s=>document.querySelector(s+' h2').textContent,note),'The trefoil knot in PD code.');
      const data = (await asset('knot')).data;
      assert.deepEqual(data.pd,JSON.parse(pd.replace(/PD|X/g,'')));
      assert.equal(data.circles,0);
      assert.deepEqual(JSON.parse(await value(definition)).pd,data.pd);
      assert(await read((a,b)=>sceneProbe.panel('knot-view').location==='main' && sceneProbe.panel('knot-input').location==='side'
        && sceneProbe.find(a).checkVisibility() && sceneProbe.find(b).checkVisibility(),shape,definition));
      await shot('result');
      await click(actions+' button');
      await expect(1,false);
      assert.equal(await progress(),'1/1');
      await addInfo();
      await expect(1,true);
      await reveal(info);
      await textIs('This is the trefoil knot.');
      await finish('knot-pd');
    }
    async function example() {
      await start('knots',true);
      await waitFor(()=>read(s=>!!document.querySelector(s),actions),20000,'knot result');
      assert.equal(await read(s=>document.querySelector(s+' h2').textContent,note),'Borromean rings: no two of them are linked. ✨');
      assert.equal(await read(s=>document.querySelector(s+' > p').textContent,note),'Click a crossing and watch the properties change.');
      await checkButtons(['Show me how',postscript]);
      const d = await asset('mosaic-diagram'), k = await asset('knot');
      assert.equal(d.data.tiles.length,12);
      assert.equal(k.data.source,'mosaic-diagram:'+d.id);
      assert.equal(await name(),'Borromean rings (L6a4)');
      assert.equal(await value(drawAction),'randomize');
      assert.equal(await read(()=>sceneProbe.panel('knot-info').location),'side');
      assert(await read(()=>sceneProbe.find('#mosaic-canvas').checkVisibility() && !sceneProbe.panel('knot-view')
        && !MathWorkspaceTutorialAPI.captureWorkspace().workspace.workspace.split),'only M in the main pane');
      await shot('result');
      if (touch) {
        // Explore the unrestricted example, then restore the required Click action in the guide.
        await reveal(summary);
        await click(summary);
        await reveal(drawAction);
        await click(drawAction);
        await key('Home','Home',36);
        await key('Enter','Enter',13);
        assert.equal(await value(drawAction),'reorder');
        await click(summary,true);
      }
      await click(actions+' button:first-child');
      await expect(1,false);
      assert.equal(await progress(),'1/1');
      const positions = [[3,4],[2,2],[3,3],[1,3],[2,3],[3,2]];
      const offset = seed%positions.length;
      const [first,second,third] = [...positions.slice(offset),...positions.slice(0,offset)];
      await play(1,[first,first,second,third],true);
      await finish('knots');
    }
    async function choiceStep(doubled = false) {
      await textIs('How do you want to draw the knot?');
      assert.equal(await progress(),'2');
      const f = await frame();
      assert.deepEqual(f.holes,[]);
      assert.deepEqual(f.rings,[]);
      assert(await read(s=>document.querySelector(s).hidden,next));
      const buttons = await read(s=>[...document.querySelectorAll(s+' button.btn.btn-ghost')].map(b=>({
        title:b.textContent,top:b.getBoundingClientRect().top,focused:b===document.activeElement
      })),choices);
      assert.deepEqual(buttons.map(b=>b.title),Object.values(ways));
      if (f.bar.width >= 439) assert(buttons.every(b=>b.top===buttons[0].top),'all choices fit one row');
      assert(doubled || buttons[0].focused);
      for (let i=1;i<=3;i++) await point(choices+' button:nth-child('+i+')');
      assert.equal((await asset('mosaic-diagram')).data.tiles.length,0);
      await placement(canvas);
    }
    async function branch(id) {
      const at = Object.keys(ways).indexOf(id);
      // Make an edit on a different path, then undo the whole choice.
      const other = at === 2 ? 0 : 2;
      if (touch) await click(choices+' button:nth-child('+(other+1)+')');
      else {
        for (let i=0;i<other;i++) await key('Tab','Tab',9);
        await key('Enter','Enter',13,0,'\r');
      }
      await expect(3,false);
      if (other) { await choose(preset,'t'); await expect(3,true); }
      else await draw(stroke.slice(0,3));
      assert((await asset('mosaic-diagram')).data.tiles.length);
      await click(back);
      await choiceStep();
      await click(choices+' button:nth-child('+(at+1)+')');
      await expect(3,false);
      assert.equal(await progress(),id==='knot-tiles'?'3/8':'3/6');
    }
    async function flow(id) {
      const tiles = id === 'knot-tiles', mosaic = id !== 'knot-pd';
      const kind = mosaic ? 'mosaic-diagram' : 'knot';
      if (!mosaic && touch) {
        await start('knots',true);
        await waitFor(()=>read(s=>!!document.querySelector(s),actions),20000,'knot result');
        await click(actions+' button:last-child');
      } else await start(mosaic ? 'knots' : id);
      await expect(1,false);
      assert.equal(await progress(),mosaic?'1':'1/5');
      assert.equal(await read(()=>MathWorkspaceTutorialAPI.snapshot().assets.length),0);
      await click(next);
      await expect(1,false);
      assert(!(await asset(kind)));
      await create(kind);
      if (mosaic) {
        const at = await point(next);
        await press(at);
        if (!touch) await press(at,'left',2); // The second click of a double click chooses nothing.
        await choiceStep(!touch);
        await shot('choice');
        await click(back);
        await expect(1,false);
        await create(kind);
        await click(next);
        await choiceStep();
        await branch(id);
        if (tiles) {
          await setTiling();
          await forward(3,setTiling);
          await tileLesson();
        } else if (id === 'knot-stroke') await strokeLesson();
        else await presetLesson();
        const step = tiles ? 6 : 4;
        await reveal(generate);
        await textIs('Click Generate Knot / Link.');
        await placement(generate);
        const board = await rect(canvas);
        await shot('generate-before');
        await click(generate);
        const generated = await expect(step,true);
        assert.deepEqual(await rect(canvas),board,'Generate leaves the board in place');
        assert(!await read(()=>!!sceneProbe.panel('knot-view')));
        assert.equal((await asset('knot')).data.source,'mosaic-diagram:'+(await asset(kind)).id);
        assert.equal(await read(()=>sceneProbe.panel('knot-info').location),'side');
        await shot('generate-after');
        if ((await rect(info)).top >= await read(()=>innerHeight)) {
          assert.match(generated.text,/^(Swipe up|Scroll down) to continue\.$/);
          if (touch) {
            const height = await read(()=>innerHeight);
            await drag({x:5,y:height-70},{x:5,y:height/2});
            await waitFor(async()=>(await rect(canvas)).top < board.top,3000,'swipe to Information');
          }
        }
        await reveal(info);
        await placement(info);
        await textIs(id === 'knot-stroke' ? 'This is the unknot. Press Next.' : 'This is the trefoil knot. Press Next.');
        const label = await rect(info);
        assert((await frame()).rings.some(r=>overlap(r,label)),'Identification is outlined');
        await shot('identification');
        await forward(step,()=>use(generate));
        const cells = await reorder(step+1,id);
        if (id !== 'knot-preset') cells.pop();
        await play(step+2,cells);
        // Changing two distinct crossings leaves one removable crossing. Three leave none.
        assert.equal((await asset('knot')).data.pd.length,3-cells.length);
        if (cells.length === 2) await simplifyTip(id);
        await finish(id);
      } else {
        await forward(1,()=>create(kind));
        await openK();
        await forward(2,()=>openK(true));
        await definitionLesson();
        await addInfo();
        await expect(4,true);
        await reveal(info);
        await placement(info,shape);
        await textIs('This is the trefoil knot. Press Next.');
        await forward(4,addInfo);
        await pdFinish();
      }
    }
    for (const size of viewports) {
      const [width,height] = size.split('x').map(Number);
      for (touch of [false,true]) {
        await viewport(width,height,touch);
        for (seed of seeds.length ? seeds : [1]) {
          const paths = monkey && lesson === 'knots' ? ['knots',Object.keys(ways)[seed%3]]
            : lesson ? [lesson] : ['knots',...Object.keys(ways),'knot-pd'];
          for (const id of paths) {
            prefix = [id,size,touch?'touch':'mouse',seed].join('-');
            try {
              if (id === 'knot-pd' && !monkey) await pdExample();
              if (id === 'knots') await example(); else await flow(id);
              console.log('PASS '+prefix);
            } catch (error) {
              console.error(prefix,await frame());
              await screenshot(prefix+'-failure');
              throw error;
            }
          }
        }
      }
    }
  });
}

module.exports = {run};
if (require.main === module) {
  const args = process.argv.slice(2);
  const lesson = args.find(arg=>arg.startsWith('--lesson='))?.split('=')[1];
  const seeds = args.filter(arg=>arg.startsWith('--seed=')).map(arg=>Number(arg.slice(7)));
  const viewports = args.filter(arg=>arg.startsWith('--viewport=')).flatMap(arg=>arg.slice(11).split(','));
  run({lesson,seeds,viewports:viewports.length ? viewports : undefined}).catch(error=>{console.error(error);process.exitCode=1;});
}

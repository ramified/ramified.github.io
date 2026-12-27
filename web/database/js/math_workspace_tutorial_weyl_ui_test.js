'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, guide, next, back, canvas } = require('./math_workspace_tutorial_scene_ui.js');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-26-review-2');
const main = 'weyl-chambers', post = 'kl-polynomials';
const note = '#workspace-tutorial-note', actions = note + ' .workspace-tutorial-actions button';
const summary = '.workspace-young-display-options > summary', labels = 'select[aria-label="W: Labels"]';
const density = value => '[data-choice="weylLabelDensity"][value="' + value + '"]';
const edit = '[data-panel-type="weyl-input"] [aria-label="Edit Lie type"]';
const rank = '[data-panel-type="lie-input"] input[type="number"]';
const family = '[data-panel-type="lie-input"] select:not([data-object-reference])';
const words = { e:'e', s1:'s1', s2:'s2', s1s2:'s1s2', s2s1:'s2s1', s1s2s1:'s1s2s1' };
const permutations = { e:'(1 2 3)', s1:'(2 1 3)', s2:'(1 3 2)', s1s2:'(2 3 1)', s2s1:'(3 1 2)', s1s2s1:'(3 2 1)' };
const lengths = { e:'0', s1:'1', s2:'1', s1s2:'2', s2s1:'2', s1s2s1:'3' };
const coefficients = { e:'v^2', s1:'v', s2:'v', s1s2:'1', s2s1:'0', s1s2s1:'0' };
const target = 's1s2s3s2s1', slider = '#move-slice';

async function run({ lesson, seeds = [], viewports = ['1280x720', '390x740'] } = {}) {
  assert(!lesson || [main, post].includes(lesson));
  await sceneBrowser('weyl', review, async ({client, read, viewport, navigate, state, frame, expect, placement, protectedAreas, point, press, click, key, range: dragRange, screenshot}) => {
    let prefix, tap, touch;
    const shot = name => seeds.length ? undefined : screenshot(prefix + '-' + name);
    const textIs = text => waitFor(async () => (await frame())?.text === text, 4000, text);
    const visible = selector => read(s => !!sceneProbe.find(s)?.checkVisibility(), selector);
    const reveal = async selector => {
      if (await read(s => {
        const node = sceneProbe.find(s), r = node.getBoundingClientRect();
        if (r.top >= 0 && r.bottom <= innerHeight) return false;
        node.scrollIntoView({block:'center', inline:'nearest'});
        return true;
      }, selector)) await delay(120);
    };
    const use = async selector => { await reveal(selector); await click(selector); };
    const chosen = () => read(() => {
      const c = sceneProbe.view().propertyRenderer.editor.objectIO('geometry').chamber;
      return c && (c.word.map(i => 's' + i).join('') || 'e');
    });
    // Match the actual overlay text to the polygon containing the label anchor.
    // The projected geometry still has a fallback word when no label is painted.
    const picture = () => read(() => {
      const editor = sceneProbe.view().propertyRenderer.editor, root = editor.shadow;
      const { chambers } = editor.objectIO('geometry'), result = {};
      for (const label of root.querySelectorAll('#slice-label-overlay .slice-canvas-label')) {
        if (!label.checkVisibility()) continue;
        const x = parseFloat(label.style.left) * devicePixelRatio, y = parseFloat(label.style.top) * devicePixelRatio;
        const hit = chambers.find(({polygon}) => {
          const sides = polygon.map(([a,b],i) => {
            const [c,d] = polygon[(i+1)%polygon.length];
            return (c-a)*(y-b)-(d-b)*(x-a);
          });
          return sides.every(v => v >= 0) || sides.every(v => v <= 0);
        });
        const name = hit?.word.map(i => 's' + i).join('') ?? 'outside';
        result[name || 'e'] = label.dataset.mathPlain;
      }
      return result;
    });
    async function checkLabels(expected, all = true) {
      await waitFor(async () => {
        const actual = await picture();
        return Object.keys(expected).every(k => actual[k] === expected[k]);
      }, 4000, 'chamber labels ' + JSON.stringify(expected));
      if (all) assert.deepEqual(await picture(), expected);
    }
    const center = word => read(word => {
      const editor = sceneProbe.view().propertyRenderer.editor, c = editor.shadow.getElementById('slice-viewport');
      const cell = editor.objectIO('geometry').chambers.find(c => (c.word.map(i => 's' + i).join('') || 'e') === word);
      if (!cell) throw Error('Missing chamber ' + word);
      const r = c.getBoundingClientRect(), p = cell.polygon;
      const mean = i => p.reduce((sum,v) => sum + v[i],0) / p.length;
      return { x:r.left + mean(0)*r.width/c.width, y:r.top + mean(1)*r.height/c.height };
    }, word);
    async function pick(word) {
      await reveal(canvas);
      const p = await center(word);
      assert(await read(p => sceneProbe.hit(p.x,p.y)?.id === 'slice-viewport',p), 'uncovered chamber ' + word);
      await press(p);
      assert.equal(await chosen(), word);
    }
    async function options() {
      if (!(await state()).menu) await use(summary);
      await waitFor(async () => (await state()).menu);
    }
    async function choose(selector, letter) {
      await use(selector);
      await key(letter, 'Key' + letter.toUpperCase(), letter.toUpperCase().charCodeAt(0), 0, letter);
      await key('Enter', 'Enter', 13);
    }
    async function mode(value) {
      await options();
      await reveal(labels);
      await textIs('Set Labels to ' + (value === 'kl' ? 'KL (Kazhdan–Lusztig)' : value) + '.');
      await choose(labels, value[0]);
      assert.equal(await read(s => sceneProbe.find(s).value,labels), value);
      assert.equal(await visible(density('all')),value !== 'kl');
    }
    async function forward(step, redo, verify) {
      await expect(step,true);
      await click(next);
      await expect(step+1,false);
      if (!redo && !verify) return;
      await click(back);
      await expect(step,!redo);
      if (redo) await redo();
      await expect(step,true);
      if (verify) await verify();
      await click(next);
      await expect(step+1,false);
    }
    async function finish(step) {
      await expect(step,true);
      assert.equal(await read(s => document.querySelector(s).textContent, next), 'Done');
      const saved = await state(), word = await chosen();
      await click(next);
      await waitFor(async () => !(await frame()));
      assert.deepEqual(await state(), saved, 'Done leaves the scene alone');
      assert.equal(await chosen(),word);
    }
    async function start(id, result = false) {
      await navigate('?tutorial=' + id + (result ? '&mode=result' : ''));
      if (result) {
        await waitFor(() => read(s => !!document.querySelector(s), actions), 12000, 'result card');
        const title = id === main ? 'Six chambers, six elements of the Weyl group. ✨' : 'x = s₁s₂s₁: every chamber shows a power of v. ✨';
        assert.equal(await read(n => document.querySelector(n + ' h2').textContent,note), title);
        assert.equal(await read(n => document.querySelector(n + ' > p').textContent,note), id === main
          ? 'Open Display options to change the labels.' : 'Click another chamber to change x.');
        assert.equal(await read(() => sceneProbe.input().location),'side');
        if (id === main) await checkLabels(words);
        else {
          assert.equal(await chosen(),'s1s2s1');
          await checkLabels({ e:'v^3', s1:'v^2', s2:'v^2', s1s2:'v', s2s1:'v', s1s2s1:'1' });
        }
        await shot('result');
        await click(actions + ':first-child');
      }
      await expect(1,false);
    }
    async function create() {
      await click('[data-assets-create]', true);
      await click('[data-create-group] [data-create-kind="weyl"]', true);
      await expect(1,true);
      await textIs('W holds the Weyl chambers of type A2. Press Next.');
      const {asset} = await state();
      assert.equal(asset.name, 'W');
      assert.equal(asset.data.ambientDimension,2);
      assert.deepEqual(await read(k => {
        const api = MathWorkspaceTutorialAPI, {assets} = api.snapshot();
        return [assets.find(a => api.assetKey(a) === k).data, assets.some(a => ['lattice','character'].includes(a.kind))];
      },asset.data.lie), [{family:'A',rank:2}, false]);
    }
    async function open(path) {
      const tile = '[data-asset-key="' + (await state()).key + '"]', p = await point(tile,.5,.5,true);
      if (path === 'menu') {
        await press(p,'right');
        await textIs('Choose Open.');
        await click('#workspace-assets-context-menu:not([hidden]) > button:first-child');
      } else {
        await press(p);
        if (path === 'enter') await key('Enter','Enter',13);
        else await press(await point(tile),'left',2);
      }
      await expect(2,true);
      await reveal(canvas);
      await textIs('Three mirrors cut the plane into six chambers. Press Next.');
      assert.deepEqual(await read(() => {
        const editor = sceneProbe.view().propertyRenderer.editor;
        return [editor.objectIO('geometry').chambers.length, editor.shadow.querySelector('[data-frame-control="visibleProjection"]').checked,
          [...editor.shadow.querySelectorAll('[data-scene-asset^="weyl:"]')].map(e => e.ariaLabel)];
      }), [6,false,['W']]);
      assert.deepEqual(await picture(),{});
    }
    async function mainFlow(how, seed) {
      await start(main, how);
      let step = 1;
      if (!how) {
        await click(next);
        await textIs(tap + ' New object, then choose Weyl chambers.');
        assert((await frame()).hint);
        await shot('new-before');
        await create();
        await shot('new-after');
        await forward(step++,create);
        await shot('open-before');
        await open(touch ? 'double' : 'menu');
        await shot('open-after');
        await forward(step++,() => open(touch ? 'double' : 'enter'));
      } else {
        await options();
        await reveal(density('active'));
        await textIs('Press On click.');
        await use(density('active'));
      }
      await reveal(canvas);
      await textIs(tap + ' a chamber.');
      await shot('word-before');
      const before = await expect(step,false);
      await pick('s1s2');
      const done = await expect(step,true);
      placement(done);
      assert.deepEqual(done.bar,before.bar);
      assert.equal(done.text,'This chamber is s₁s₂, an element of the Weyl group. Press Next.');
      await checkLabels({s1s2:'s1s2'});
      if (!touch) {
        await client.send('Input.dispatchMouseEvent',{ type:'mouseMoved', ...await center('s2') });
        await delay(130);
        assert.equal(await chosen(),'s1s2');
        await checkLabels({s1s2:'s1s2'});
      }
      await shot('word-after');
      await pick('e');
      await textIs('This chamber is e, the identity of the Weyl group. Press Next.');
      await forward(step++, !how && (() => pick('s1')));
      await options();
      if (!how) {
        await use('[data-scene-action="clear"]');
        await reveal('[data-scene-action="collect"]');
        await textIs('Press Collect to bring W back.');
        await use('[data-scene-action="collect"]');
        const w = '[data-scene-asset^="weyl:"]';
        if (!await read(s => sceneProbe.find(s).checked,w)) await use(w);
        await use(w);
        await textIs('Tick W to bring it back.');
        await use(w);
      }
      if (seed !== undefined || !how) {
        await choose(labels,seed % 2 ? 'l' : 'k');
        await mode('word');
      }
      await reveal(density('all'));
      await textIs('Press All.');
      await shot('all-before');
      await click(density('all'));
      await expect(step,true);
      await checkLabels(words);
      await shot('all-after');
      await forward(step++,null,!how && (() => checkLabels(words)));
      await shot('permutation-before');
      await mode('permutation');
      await expect(step,true);
      await checkLabels(permutations);
      await reveal(canvas);
      await textIs('(2 3 1) sends 1 to 2, 2 to 3, 3 to 1. So (1 2 3) is e. ✨');
      await shot('permutation-after');
      await finish(step);
      assert.equal(await read(n => document.querySelector(n+' h2').textContent,note),'Now you can name every chamber. ✨');
      assert.equal(await read(s => document.querySelector(s).textContent,actions),'Kazhdan–Lusztig polynomials');
    }
    async function klFlow(how, fromCard, seed) {
      if (fromCard) {
        const saved = await state();
        await click(actions);
        await expect(1,false);
        assert.deepEqual(await state(),saved,'the postscript uses the finished picture');
      } else await start(post,how);
      let step = 1;
      if (!how) {
        await shot('length-before');
        await mode('length');
        await expect(step,true);
        await checkLabels(lengths);
        await shot('length-after');
        await forward(step++,null,!fromCard && (() => checkLabels(lengths)));
        await mode('kl');
        await reveal(canvas);
        await textIs(tap + ' a chamber.');
        await shot('x-before');
        await pick('s1s2');
        await expect(step,true);
        await checkLabels(coefficients);
        await shot('x-after');
        await forward(step++,!fromCard && (async () => {
          await checkLabels(lengths);
          await mode('kl');
          await pick('s1s2');
          await checkLabels(coefficients);
        }));
      }
      await reveal(canvas);
      await textIs(tap + ' another chamber.');
      const current = how ? 's1s2s1' : 's1s2';
      await pick(current);
      await expect(step,false);
      await shot('another-before');
      const other = seed === undefined ? 's1' : ['s1','s2','e','s2s1'][seed >>> 0 & 3];
      await pick(other);
      await expect(step,true);
      await textIs('In A2, chamber w shows v^{ℓ(x)−ℓ(w)}, or 0 if w is not below x. Press Next.');
      await shot('another-after');
      await forward(step++,!how && !fromCard && (() => pick(other)));
      await reveal(edit);
      await textIs('Press Edit in the Lie type row.');
      assert(await read(s => document.querySelector(s).closest('.workspace-object-reference').querySelector('select').options[0].disabled, edit), 'the Lie type cannot be taken away');
      await click(edit);
      await reveal(rank);
      await textIs('Set Rank to 3.');
      if (how && !touch) {
        await choose(family,'b');
        await textIs('Choose type A.');
        assert.equal(await chosen(),null,'a family change clears x');
        await choose(family,'a');
        await pick('s2');
      }
      await use(rank);
      await key('a','KeyA',65,2);
      await key('3','Digit3',51,0,'3');
      await key('Enter','Enter',13);
      await reveal(canvas);
      await textIs(tap + ' the highlighted chamber.');
      assert.equal(await chosen(),null,'a rank change clears x');
      assert.equal(await read(() => sceneProbe.find('#tropical-projection-note').textContent),'Click a chamber to see its Kazhdan–Lusztig polynomials.');
      assert.deepEqual(await picture(),{});
      const ring = async () => {
        const f = await expect(step,false);
        for (const area of protectedAreas(f)) assert(f.bar.top >= area.bottom || f.bar.bottom <= area.top || f.bar.left >= area.right || f.bar.right <= area.left, 'guide clears the picture and the circle');
        const p = await center(target), corners = await read(() => {
          const shape = document.querySelector('.workspace-tutorial-ring:not([hidden]) polygon'), m = shape.getScreenCTM();
          return [...shape.points].map(q => [q.x*m.a+m.e, q.y*m.d+m.f]);
        });
        const mean = i => corners.reduce((sum,q) => sum+q[i],0)/corners.length;
        assert(corners.length>2 && Math.hypot(mean(0)-p.x,mean(1)-p.y)<1.5, 'the outline follows the right A3 chamber');
        return corners;
      };
      const before = await ring();
      await shot('a3-before');
      await pick('e');
      assert.deepEqual(await ring(),before,'a wrong chamber keeps the outline');
      await shot('a3-detour');
      const bar = (await frame()).bar;
      await press(await center(target));
      const done = await expect(step,true);
      assert.deepEqual(done.bar,bar);
      assert.equal(await chosen(),target);
      assert.equal(done.text,'Two terms: v⁵ + v³. That never happens in A2. Press Next.');
      await checkLabels({e:'v^5 + v^3',s1:'v^4 + v^2'},false);
      await shot('a3-after');
      if (!seeds.length) {
        const clip = await read(s => {
          const r = document.querySelector(s+' [aria-live]').getBoundingClientRect();
          return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:4};
        },guide);
        await screenshot(prefix+'-powers-4x',clip);
      }
      await forward(step++);
      const more = 'Each chamber of A3 is a cone in space. Drag Move slice to see more chambers.';
      await reveal(slider);
      await textIs(more);
      const middle = Object.keys(await picture());
      await shot('space-before');
      await dragRange(slider,.52);
      await expect(step,false);
      await dragRange(slider,seed % 2 ? .35 : .65);
      await expect(step,true);
      await textIs('A3 has 24 chambers. Each slice shows only some of them. ✨');
      assert.equal(await chosen(),target,'x stays while the slice moves');
      const seen = Object.keys(await picture());
      assert(seen.some(word => !middle.includes(word)),'labels of new chambers: ' + seen);
      await shot('space-after');
      await finish(step);
    }
    for (const size of viewports) {
      const [width,height] = size.split('x').map(Number), started = Date.now();
      touch = width <= 768;
      tap = touch ? 'Tap' : 'Click';
      await viewport(width,height,touch);
      try {
        for (const seed of seeds.length ? seeds : [undefined]) {
          for (const how of seeds.length ? [true] : [false,true]) {
            if (lesson !== post) {
              prefix = size + '-weyl-' + (how ? 'how' : 'guide');
              await mainFlow(how,seed);
              if (how && !lesson) await klFlow(false,true,seed);
            }
            if (lesson !== main) {
              prefix = size + '-kl-' + (how ? 'how' : 'guide');
              await klFlow(how,false,seed);
            }
          }
        }
        console.log('PASS ' + (lesson || 'Weyl chambers and KL polynomials') + ' at ' + size + ' in ' + ((Date.now()-started)/1000).toFixed(1) + ' s');
      } catch (error) {
        console.error(prefix,await frame());
        await screenshot(prefix+'-failure');
        throw error;
      }
    }
  });
}

module.exports = { run };
if (require.main === module) {
  const args = process.argv.slice(2);
  const lesson = args.find(arg => arg.startsWith('--lesson='))?.split('=')[1];
  const seeds = args.filter(arg => arg.startsWith('--seed=')).map(arg => Number(arg.slice(7)));
  const viewports = args.filter(arg => arg !== '--viewport' && !/^--(seed|lesson)=/.test(arg)).flatMap(arg => arg.replace(/^--viewport=/,'').split(','));
  run({ lesson, seeds, viewports: viewports.length ? viewports : undefined }).catch(error => { console.error(error.stack || error); process.exitCode = 1; });
}

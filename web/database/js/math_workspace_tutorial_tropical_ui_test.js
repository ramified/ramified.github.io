'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, guide, next, back, canvas, slice, depth } = require('./math_workspace_tutorial_scene_ui.js');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-25-lessons/tropical');
const sizes = ['1440x1000', '1280x720', '1140x480', '768x1024', '390x740', '360x640'];
const create = '[data-assets-create]';
const choice = '[data-create-group] [data-create-kind="tropical"]';
const dimension = '[data-panel-type="tropical-input"] [aria-label="Ambient dimension"]';
const affine = '[data-tropical-notation="affine"]';
const box = '[data-tropical-input]';
const apply = '[data-tropical-apply]';
const original = 'max{0, x_1, x_2, x_3}';
const seven = 'max{0, x_1, x_2, x_3, -x_1, -x_2, -x_3}';
const cube = seven.replace('0', '1');
const preferenceKey = 'math-workspace-create-preferences-v1';
const preferences = JSON.stringify({ favorites: ['tropical'], recent: ['tropical'], hiddenRows: [] });
const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function testSize(size, seeds) {
  const [width, height] = size.split('x').map(Number);
  const touch = width <= 768;
  await sceneBrowser('tropical', review, async ({
    client, read, viewport, navigate, state, frame, expect, protectedAreas, point, press, click, key, drag, range, screenshot, displayBlock
  }) => {
    await viewport(width, height, touch);
    const value = selector => read(s => sceneProbe.find(s)?.value, selector);
    const rect = selector => read(s => sceneProbe.find(s)?.getBoundingClientRect().toJSON(), selector);
    const textIs = text => waitFor(async () => (await frame())?.text === text, 4000, text);
    const shot = name => seeds.length ? undefined : screenshot(size + '-' + name);
    async function labelCrop(name, term) {
      if (seeds.length || width < 1280) return;
      const clip = await waitFor(() => read(term => {
        const label = [...sceneProbe.view().propertyRenderer.editor.shadow.querySelectorAll('.slice-canvas-label.centered')]
          .find(node => node.dataset.mathPlain === term);
        const r = sceneProbe.find('#slice-viewport').getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const b = label?.getBoundingClientRect();
        if (!b?.width || b.left <= x && x <= b.right && b.top <= y && y <= b.bottom) return null;
        return { x: x + scrollX - 80, y: y + scrollY - 80, width: 160, height: 160, scale: 4 };
      }, term), 4000, 'central label clears the Frame point');
      await screenshot(size + '-' + name + '-4x', clip);
    }
    // Scroll as a user would. On narrow screens the page gutter lets a finger
    // swipe past the canvas without initiating the scene's rotation gesture.
    async function reveal(selector) {
      await waitFor(() => read(s => sceneProbe.find(s)?.checkVisibility(), selector), 6000, selector);
      for (let attempt = 0; attempt < 5; attempt++) {
        const r = await rect(selector);
        const list = selector === choice ? await rect('.workspace-create-results') : null;
        const top = list ? list.top : 0, bottom = list ? list.bottom : height;
        const y = (r.top + r.bottom) / 2;
        if (r.top >= top && r.bottom <= bottom || r.height >= bottom - top && y >= top && y < bottom) return;
        const x = list ? list.left + 5 : 3;
        const delta = Math.round(y - (bottom + top) / 2);
        if (touch) {
          // A real finger: synthesizeScrollGesture does not scroll an emulated phone.
          // Start elsewhere on each attempt: the canvas resize handle does not scroll the page.
          const inset = 12 + attempt * 35;
          const from = delta > 0 ? bottom - inset : top + inset;
          const travel = Math.sign(delta) * Math.min(Math.abs(delta) + 15, bottom - top - inset - 12);
          const finger = (type, y) => client.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y, id: 1 }] });
          await finger('touchStart', from);
          for (let i = 1; i <= 8; i++) { await finger('touchMove', from - travel * i / 8); await delay(16); }
          await delay(80); // Rest before lifting, so that the page does not coast.
          await finger('touchEnd');
        } else {
          await client.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: (bottom + top) / 2, deltaX: 0, deltaY: delta });
        }
        await delay(120);
      }
      await point(selector);
    }
    const use = async selector => { await reveal(selector); await click(selector); };
    const replace = async (selector, text) => {
      await use(selector);
      await key('a', 'KeyA', 65, 2);
      for (const ch of text) await client.send('Input.insertText', { text: ch });
      assert.equal(await value(selector), text, 'sequential typing keeps the raw draft');
    };
    const rotate = async () => {
      await reveal(canvas);
      await drag(await point(canvas, 0.35, 0.38), await point(canvas, 0.55, 0.54));
    };
    async function check(step, done, controls = []) {
      const f = await expect(step, done);
      assert(f.bar.top >= 0 && f.bar.bottom <= height + 1, 'bar fits on screen');
      for (const area of protectedAreas(f)) assert(!overlap(f.bar, area), 'bar clears highlight at ' + step);
      for (const s of controls) {
        const r = await rect(s);
        assert(!overlap(f.bar, r), 'bar clears ' + s + ' at step ' + step);
      }
      if (f.canvas) assert(f.holes.some(h => h.left <= f.canvas.left + 1 && h.right >= f.canvas.right - 1
        && h.top <= f.canvas.top + 1 && h.bottom >= f.canvas.bottom - 1), 'visible picture is undimmed');
      if (size === '1280x720') {
        const lines = await read(guide => {
          const line = document.querySelector(guide + ' [aria-live]'), range = document.createRange();
          range.selectNodeContents(line);
          return range.getBoundingClientRect().height / parseFloat(getComputedStyle(line).lineHeight);
        }, guide);
        assert(lines < 1.5, 'one line at 1280: ' + f.text);
      }
      return f;
    }
    async function finishStep(step, action, controls, name = 'step-' + step) {
      const before = await check(step, false, controls);
      await shot(name + '-before');
      await action();
      const after = await check(step, true, controls);
      assert.deepEqual(after.bar, before.bar, name + ' bar stays still');
      assert.deepEqual(after.rings, before.rings, name + ' rings stay still');
      assert.deepEqual(after.holes, before.holes, name + ' spotlight stays still');
      await shot(name + '-after');
      return after;
    }
    async function advance(step) {
      await click(next);
      await expect(step + 1, false);
    }
    async function checkBack(step, redo) {
      const saved = await state();
      await advance(step);
      await click(back);
      await check(step, !redo, [6, 8].includes(step) ? [box, apply, canvas] : []);
      if (redo) await redo();
      await expect(step, true);
      const restored = await state();
      assert.deepEqual(restored.asset.data, saved.asset.data, 'polynomial after Back at step ' + step);
      if (!redo) for (const field of ['frame', 'depth', 'projection', 'slice', 'refs', 'tabs']) {
        assert.deepEqual(restored[field], saved[field], 'Back restores ' + field + ' at step ' + step);
      }
      await advance(step);
    }
    async function finish() {
      const saved = await state();
      await click(next);
      await waitFor(async () => !(await frame()));
      assert.deepEqual(await state(), saved, 'Done leaves the exact scene in place');
    }

    async function createT() {
      await use(create);
      await reveal(choice);
      assert(await read(() => [...document.querySelectorAll('#workspace-create-dialog [data-create-shortcuts]')]
        .every(node => !node.checkVisibility())), 'personal choices hidden');
      await click(choice);
      await expect(1, true);
      const asset = (await state()).asset;
      assert.equal(asset.name, 'T');
      assert.equal(asset.data.ambientDimension, 4);
    }
    async function openT(path) {
      const tile = '[data-asset-key="' + (await state()).key + '"]';
      await reveal(tile);
      const p = await point(tile);
      if (path === 'menu') {
        await press(p, 'right');
        await textIs('Choose Open.');
        await click('#workspace-assets-context-menu:not([hidden]) > button:first-child');
      } else {
        await press(p);
        if (path === 'enter') await key('Enter', 'Enter', 13);
        else await press(p, 'left', 2);
      }
      await expect(4, true);
      await reveal(canvas);
      await check(4, true, [canvas]);
    }
    async function edit(step, text) {
      await replace(box, text);
      await reveal(apply);
      await textIs('Now ' + (touch ? 'tap' : 'click') + ' apply tropical.');
      const shortcut = step === 6 && !touch;
      const after = await finishStep(step, () => shortcut ? key('Enter', 'Enter', 13, 2) : click(apply), [box, apply, canvas]);
      assert.equal((await state()).asset.data.tropicalInput, text);
      assert.equal(await value(box), text);
      const r = await rect(canvas);
      if (Math.min(height, r.bottom) - Math.max(0, r.top) < r.height / 2) {
        assert(after.text.endsWith(touch ? 'Swipe down to the picture.' : 'Scroll up to the picture.'), after.text);
        await reveal(canvas);
        await check(step, true, [box, apply, canvas]);
        await shot('step-' + step + '-scrolled');
      }
    }
    const showOptions = async () => {
      if (!(await state()).menu) await use('.workspace-young-display-options > summary');
    };
    async function turn(step, reverse, name) {
      await showOptions();
      if (reverse) {
        await rotate();
        await expect(step, false);
        await reveal(slice);
        return finishStep(step, () => click(slice), [slice, canvas], name);
      }
      if ((await state()).slice) await use(slice);
      await reveal(canvas);
      await textIs('Now drag to turn it.');
      return finishStep(step, rotate, [slice, canvas], name);
    }
    async function move(step, name) {
      await showOptions();
      await use(slice);
      await reveal(depth);
      await textIs('Now drag Move slice.');
      // Far enough for a finger: shorter moves count as a tap.
      await finishStep(step, () => range(depth, 0.38), [slice, depth, canvas], name);
      await labelCrop(name, '1');
      await finish();
    }
    async function guideFlow() {
      await navigate('?tutorial=tropical');
      await expect(1, false);
      await click(next);
      assert((await expect(1, false)).hint, 'Next too early gives feedback');
      await shot('step-1-before');
      await createT();
      await shot('step-1-after');
      await checkBack(1, async () => { assert.equal((await state()).asset, undefined); await createT(); });
      await reveal(dimension);
      await click(dimension);
      await key('End', 'End', 35);
      await client.send('Input.insertText', { text: '3' });
      await textIs('Just 3. Delete the other digit.');
      await finishStep(2, () => replace(dimension, '3'), [dimension]);
      await checkBack(2, async () => {
        assert.equal((await state()).asset.data.ambientDimension, 4);
        await replace(dimension, '3');
      });
      await reveal(affine);
      await finishStep(3, () => click(affine), [affine, box]);
      assert.equal(await value(box), original);
      await checkBack(3, async () => {
        await use('[data-tropical-notation="tropical"]');
        await expect(3, false);
        await use(affine);
      });
      await check(4, false);
      await shot('step-4-before');
      await openT(touch ? 'double' : width === 1280 ? 'menu' : 'enter');
      await shot('step-4-after');
      const before = await state();
      await rotate();
      assert.equal((await expect(4, true)).hint, "Hold on — you'll turn it in a moment.");
      assert.deepEqual((await state()).frame, before.frame);
      await checkBack(4, async () => { assert.equal((await state()).view, undefined); await openT('double'); });
      await reveal(depth);
      await range(depth, 0.36);
      await textIs('Not on this side. Try the other way.');
      await finishStep(5, () => range(depth, 0.60), [depth, canvas]);
      await range(depth, 0.45);
      await textIs('Slide right to see x₃ again, or press Next.');
      await range(depth, 0.60);
      await checkBack(5);

      await replace(box, 'max{0, x1');
      await use(apply);
      await textIs("That can't be read yet. Check the commas and braces.");
      assert.equal((await state()).asset.data.tropicalInput, original);
      await use(box);
      await key('Escape', 'Escape', 27);
      await expect(6, false);
      assert.equal(await value(box), original);
      await replace(box, 'max{0, x1, x2, x3, -x1, -x2}');
      await use(apply);
      await textIs('Still missing: -x_3.');
      await replace(box, 'max{0, x_1, x_2, x_3, -x_1, -x_2 -x_3}');
      await use(apply);
      await textIs('Still missing: -x_2, -x_3. Check the commas.');
      await check(6, false, [box, apply, canvas]);
      await edit(6, seven);
      await labelCrop('step-6', 'x_3');
      await checkBack(6);
      await displayBlock(true);
      await turn(7, width === 1280 || width === 390, 'step-7');
      await checkBack(7);
      await check(8, false, [box, apply, canvas]);
      await edit(8, cube);
      await checkBack(8);
      await displayBlock();
      await move(9, 'step-9');
      assert.equal(await read(k => localStorage.getItem(k), preferenceKey), preferences);
      console.log('PASS tropical guide, Back, placement and wrong paths at ' + size);
    }
    async function walkthrough(seed) {
      await navigate('?tutorial=tropical&mode=result');
      const show = '#workspace-tutorial-note button.btn';
      await waitFor(() => read(s => !!document.querySelector(s), show));
      const result = await state();
      assert.equal(result.asset.data.tropicalInput, cube);
      assert.equal(result.asset.data.ambientDimension, 3);
      assert.equal(result.asset.data.tropicalNotationMode, 'affine');
      assert.equal(await read(() => sceneProbe.input().location), 'side');
      assert(result.projection && result.slice && Math.abs(result.frame.basis[0][2]) > 0.2);
      assert(!overlap(await rect(canvas), await rect('#workspace-tutorial-note')), 'result note clears picture');
      await shot('result');
      await click(show);
      await check(1, false, [slice, canvas]);
      if (seed !== undefined) {
        let random = seed;
        const sample = () => (random = (Math.imul(random, 1664525) + 1013904223) >>> 0) / 0x100000000;
        for (let i = 0; i < 40; i++) {
          const p = { x: sample() * width, y: sample() * height };
          if (await read((p, g) => !document.elementFromPoint(p.x, p.y)?.closest(g), p, guide)) await press(p);
          await check(1, false, [slice, canvas]);
        }
      }
      const turned = await turn(1, false, 'how-1');
      assert.equal(turned.text, 'On each line, three terms tie. At each dot, four do.');
      await checkBack(1);
      await move(2, 'how-2');
      console.log('PASS tropical result and walkthrough at ' + size + (seed === undefined ? '' : ' seed ' + seed));
    }
    if (seeds.length) {
      for (const seed of seeds) await walkthrough(seed);
      return;
    }
    await navigate();
    await read(async (k, prefs) => {
      localStorage.setItem(k, prefs);
      await MathWorkspaceLoader.ensure(['slice']);
    }, preferenceKey, preferences);
    // Outside the guide, confirm editor Escape and apply use the same draft boundaries.
    if (width === 1440) {
      await read(() => {
        const api = MathWorkspaceTutorialAPI;
        const t = api.create('tropical', 'T', { ambientDimension: 3, tropicalNotationMode: 'affine' });
        api.openPanel('tropical-input', api.assetKey(t), 'side');
      });
      await replace(box, 'max{');
      await key('Escape', 'Escape', 27);
      assert.equal(await value(box), original);
      await replace(box, seven);
      await key('Enter', 'Enter', 13, 2);
      await waitFor(async () => (await state()).asset.data.tropicalInput === seven);
    }
    await guideFlow();
    await walkthrough();
  });
}

async function run({ seeds = [], viewports = seeds.length ? ['1280x720'] : sizes } = {}) {
  for (const size of viewports) {
    assert(sizes.includes(size), 'Choose a viewport from ' + sizes.join(', '));
    await testSize(size, seeds);
  }
}

module.exports = { run };
if (require.main === module) {
  const viewports = process.argv.slice(2).filter(arg => arg !== '--viewport').flatMap(arg => arg.replace(/^--viewport=/, '').split(','));
  run(viewports.length ? { viewports } : {}).catch(error => { console.error(error.stack || error); process.exitCode = 1; });
}

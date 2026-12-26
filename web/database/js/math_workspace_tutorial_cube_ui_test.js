'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, next, back, zoom, canvas, projection, slice, depth } = require('./math_workspace_tutorial_scene_ui.js');

const dimension = '[data-panel-type="polytope-input"] [aria-label="Ambient dimension"]';
const summary = '.workspace-young-display-options > summary';
const choice = '[data-create-group] [data-create-kind="polytope"]';
const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-25-lessons/cube');

async function run({ seeds = [], touchFlow } = {}) {
  await sceneBrowser('polytope', review, async ({
    client, read, viewport, navigate, state, frame, expect, placement, point, press, click, key, drag, range, screenshot, displayBlock
  }) => {
    async function typeDimension(value) {
      await click(dimension, true);
      await key('a', 'KeyA', 65, 2);
      await key('Backspace', 'Backspace', 8);
      if (value !== '') await client.send('Input.insertText', { text: String(value) });
      await delay(180);
    }
    async function pinch() {
      const p = await point(canvas, 0.5, 0.5, true);
      const fingers = d => [{ x: p.x - d, y: p.y, id: 1 }, { x: p.x + d, y: p.y, id: 2 }];
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(20) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(40) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await delay(250);
    }
    async function waiting(step) {
      await expect(step, false);
      // The pulse lasts 240 ms, so count it instead of trying to catch it.
      await read(() => {
        if (window.tutorialPulses === undefined) {
          const animate = Element.prototype.animate;
          Element.prototype.animate = function (frames, options) {
            if (frames.some?.(item => item.outline || item.outlineWidth)) window.tutorialPulses++;
            return animate.call(this, frames, options);
          };
        }
        window.tutorialPulses = 0;
      });
      await click(next);
      const f = await expect(step, false);
      assert(f.hint || await read(() => window.tutorialPulses > 0), `early Next gives feedback at step ${step}`);
      assert(!f.hint || f.hint !== f.text, `early Next never repeats the instruction at step ${step}`);
      await waitFor(async () => !(await frame()).hint, 4000, 'triggered hint clears');
    }
    async function create() {
      // After Back on a phone the page is still at the panel, and the guide asks for a swipe.
      await click('[data-assets-create]', true);
      await click(choice, true);
      await expect(1, true);
    }
    async function setThree() {
      await typeDimension(5);
      assert.equal((await state()).asset.data.ambientDimension, 5);
      await waiting(2);
      await typeDimension('');
      assert.equal((await state()).asset.data.ambientDimension, 5);
      assert.equal(await read(selector => sceneProbe.find(selector).value, dimension), '');
      await click(next);
      assert.equal(await read(selector => sceneProbe.find(selector).value, dimension), '5');
      await typeDimension(3);
      await expect(2, true);
      assert.equal((await state()).asset.data.ambientDimension, 3);
    }
    async function earlyDrag(step, done) {
      const before = await state();
      const start = await point(canvas, 0.75, 0.75, true);
      const r = await read(selector => sceneProbe.find(selector).getBoundingClientRect().toJSON(), canvas);
      await drag(start, { x: Math.min(r.right + 4, await read(() => innerWidth - 1)), y: start.y });
      const f = await expect(step, done);
      assert.equal(f.hint, "Hold on \u2014 you'll turn it in a moment.");
      assert.deepEqual((await state()).frame, before.frame);
    }
    async function open(viaMenu) {
      const selector = `[data-asset-key="${(await state()).key}"]`;
      const p = await point(selector, 0.5, 0.5, true);
      if (viaMenu) {
        await press(p, 'right');
        await click('#workspace-assets-context-menu:not([hidden]) > button:nth-child(1)');
      } else {
        await press(p);
        await press(await point(selector), 'left', 2);
      }
      await expect(3, true);
    }
    async function showOptions(selector) {
      if (!(await state()).menu) await click(summary, true);
      await point(selector, 0.5, 0.5, true);
    }
    async function backCompleted(step) {
      const saved = await state();
      await click(next);
      await expect(step + 1, false);
      await click(back);
      await expect(step, true);
      const restored = await state();
      for (const field of ['frame', 'zoom', 'depth', 'projection', 'slice', 'refs', 'tabs']) assert.deepEqual(restored[field], saved[field], `Back preserves ${field} at step ${step}`);
      await click(next);
      await expect(step + 1, false);
    }
    async function flow(width, height, finger, reverse) {
      await viewport(width, height, finger);
      await navigate('?tutorial=cube');
      await waiting(1);
      await create();
      assert.equal((await state()).asset.data.ambientDimension, 4);
      await click(next); await expect(2, false); await click(back); await expect(1, false);
      assert.equal((await state()).asset, undefined);
      await create(); await click(next);
      await setThree();
      await click(next); await expect(3, false); await click(back); await expect(2, false);
      assert.equal((await state()).asset.data.ambientDimension, 4);
      await setThree(); await click(next); await waiting(3);
      await open(!finger && reverse);
      await click(next); await expect(4, false); await click(back); await expect(3, false);
      assert.equal((await state()).view, undefined);
      await open(false);
      await earlyDrag(3, true);
      await click(next);
      const wide = await read(() => MathWorkspaceTutorialAPI.panelsFit('assets', 'geometry-view'));
      const offset = Number(wide);
      const zoomStep = 4 + offset, turnStep = 5 + offset, projectionStep = 6 + offset, sliceStep = 7 + offset, moveStep = 8 + offset;
      if (wide) {
        placement(await expect(4, false));
        await waiting(4);
        await earlyDrag(4, false);
        const split = '#workspace-split-view', closeAssets = '[data-canvas-tab-close="assets"]';
        const before = await expect(4, false);
        await screenshot(`${width}x${height}-single-before`);
        await click(reverse ? closeAssets : split);
        const after = await expect(4, true);
        placement(after);
        assert.deepEqual(after.bar, before.bar, 'single view keeps the bar still');
        await screenshot(`${width}x${height}-single-after`);
        await earlyDrag(4, true);
        const saved = await state();
        if (!reverse) await click(split);
        await click(`[data-canvas-tab-close="${saved.view}"]`);
        assert.deepEqual((await state()).tabs, saved.tabs);
        await click(next); await expect(zoomStep, false);
        await click(back); await expect(4, false);
        assert.equal((await state()).tabs.filter(([,pane]) => pane).length, 2);
        assert((await state()).tabs.some(([id]) => id === 'assets'));
        await click(reverse ? split : closeAssets);
        await expect(4, true); await click(next);
      }
      const f4 = await expect(zoomStep, false);
      placement(f4);
      await waiting(zoomStep);
      if (finger && !reverse) {
        await drag(await point(canvas, 0.35, 0.35, true), await point(canvas, 0.55, 0.45));
        await expect(zoomStep, false);
        await pinch();
      } else {
        await click(summary,true);
        await waitFor(async () => (await state()).menu);
        placement(await expect(zoomStep, false));
        if (!finger) {
          await click(summary,true);
          await waitFor(async () => !(await state()).menu);
          await expect(zoomStep, false);
          await click(summary,true); await waitFor(async () => (await state()).menu);
        }
        await showOptions(zoom);
        const before = await expect(zoomStep, false);
        await screenshot(`${width}x${height}-zoom-before`);
        // Edge takes a finger movement below about 15 px for a tap.
        await range(zoom, finger ? 0.8 : 0.5);
        const after = await expect(zoomStep, true);
        placement(after);
        assert.deepEqual(after.bar, before.bar, 'zoom completion leaves the bar still');
        await screenshot(`${width}x${height}-zoom-after`);
        assert((await state()).menu, 'Zoom menu stays open through slider use');
      }
      assert.notEqual((await state()).zoom, 1);
      if (!finger) {
        await click(summary,true);
        await expect(zoomStep, true);
        await click(summary,true); await waitFor(async () => (await state()).menu);
      }
      await displayBlock(true);
      await expect(zoomStep, true);
      await backCompleted(zoomStep);
      const start = await point(canvas, 0.35, 0.35, true);
      const before = await expect(turnStep, false);
      assert.equal(before.text, 'A square? Drag it to turn it.');
      placement(before);
      await waiting(turnStep);
      await screenshot(`${width}x${height}-turn-before`);
      await drag(start, await point(canvas, 0.65, 0.6));
      const turned = await expect(turnStep, true);
      placement(turned);
      assert.deepEqual(turned.bar, before.bar, 'turn completion leaves the bar still');
      await screenshot(`${width}x${height}-turn-after`);
      const turnedState = await state();
      await click('#reset-screen',true);
      assert.deepEqual((await state()).frame, turnedState.frame, 'Reset view stays blocked');
      await backCompleted(turnStep);
      await waiting(projectionStep);
      await displayBlock();
      await showOptions(slice); await screenshot(`${width}x${height}-projection-before`);
      await click(slice); placement(await expect(projectionStep, true));
      await screenshot(`${width}x${height}-projection-after`);
      await backCompleted(projectionStep);
      await waiting(sliceStep);
      await displayBlock();
      await showOptions(slice);
      await screenshot(`${width}x${height}-slice-only-before`);
      if (reverse) { await click(projection); await expect(sliceStep, false); await click(slice); }
      else { await click(slice); await expect(sliceStep, false); await click(projection); }
      placement(await expect(sliceStep, true)); await screenshot(`${width}x${height}-slice-only-after`); await backCompleted(sliceStep);
      await waiting(moveStep);
      await displayBlock();
      await showOptions(projection);
      await range(depth, 0.6);
      await expect(moveStep, false);
      await click(projection); await expect(moveStep, false);
      const sliceBefore = await expect(moveStep, false);
      await screenshot(`${width}x${height}-move-slice-before`);
      await range(depth, 0.4); placement(await expect(moveStep, true));
      assert.deepEqual((await frame()).bar, sliceBefore.bar, 'slice completion leaves the bar still');
      await screenshot(`${width}x${height}-move-slice-after`);
      await range(depth, 0.6); await expect(moveStep, true);
      const final = await state(); await click(next); await waitFor(async () => !(await frame()));
      assert.deepEqual(await state(), final, 'Done leaves exactly the user-built workspace');
      console.log(`PASS cube guide at ${width}x${height}, ${finger ? 'touch' : 'mouse'}`);
    }
    async function resultNote() {
      await navigate('?tutorial=cube&mode=result');
      await waitFor(() => read(() => !!document.querySelector('#workspace-tutorial-note button.btn')));
      const result = await state();
      assert.equal(result.asset.data.ambientDimension, 3);
      assert(Math.abs(result.zoom - 1.7) < 0.1);
      assert(Math.abs(result.frame.basis[0][2]) > 0.2);
      assert(result.projection && result.slice);
      assert.equal(await read(() => document.querySelector('#workspace-tutorial-note .workspace-tutorial-equation')), null);
      assert.match(await read(() => document.querySelector('#workspace-tutorial-note').textContent), /Drag the cube to turn it\./);
      await point(canvas, 0.5, 0.5);
      await point(depth, 0.5, 0.5);
    }
    async function walkthrough(seed) {
      await resultNote();
      await click('#workspace-tutorial-note button.btn');
      await expect(1, false);
      if (seed !== undefined) {
        let random = seed;
        const value = () => (random = (Math.imul(random, 1664525) + 1013904223) >>> 0) / 0x100000000;
        for (let i = 0; i < 50; i++) {
          const p = await read((x, y) => {
            const p = { x: x * innerWidth, y: y * innerHeight };
            return document.elementFromPoint(p.x, p.y)?.closest('#workspace-tutorial-guide') ? null : p;
          }, value(), value());
          if (p) await press(p);
          placement(await frame());
        }
      }
      assert.equal((await expect(1, false)).text, 'Drag the cube to turn it.');
      await drag(await point(canvas, 0.35, 0.35, true), await point(canvas, 0.65, 0.6));
      assert.equal((await expect(1, true)).text, 'Keep turning, or press Next.');
      await click(next);
      await showOptions(slice);
      if ((await state()).slice) await click(slice);
      await expect(2, true); await click(next);
      await click(slice); await click(projection); await expect(3, true); await click(next);
      await click(projection); await range(depth, 0.6); await expect(4, true);
      const final = await state(); await click(next); await waitFor(async () => !(await frame()));
      assert.deepEqual(await state(), final);
    }
    if (touchFlow) { await flow(...touchFlow); await resultNote(); }
    else if (seeds.length) {
      for (const seed of seeds) await walkthrough(seed);
    } else {
      await navigate();
      await click('[data-assets-create]'); await click(choice, true);
      await typeDimension(3);
      await waitFor(async () => (await state()).asset?.data.ambientDimension === 3);
      await flow(1440, 1000, false, false);
      await flow(1280, 720, false, true);
      await flow(1140, 480, false, false);
      await viewport(1280, 800, false);
      await walkthrough();
    }
  });
}

async function runAll() {
  const sizes = process.argv.slice(2).filter(s=>s!=='--viewport').flatMap(s=>s.replace(/^--viewport=/,'').split(','));
  if(sizes.length) {
    for(const size of sizes) {
      const [w,h]=size.split('x').map(Number);
      await run({touchFlow:[w,h,w<=620,w===1280]});
    }
    return;
  }
  await run();
  // After one touch flow Edge delivers taps but no touch drags to the next, so each size gets its own browser.
  for (const touchFlow of [[390, 740, true, false], [360, 640, true, true]]) await run({ touchFlow });
}

module.exports = { run };
if (require.main === module) runAll().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

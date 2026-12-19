'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, delay } = require('./math_workspace_drag_regression_test.js');

const guide = '#workspace-tutorial-guide';
const next = `${guide} .workspace-tutorial-actions button:nth-child(2)`;
const back = `${guide} .workspace-tutorial-actions button:first-child`;
const dimension = '[data-panel-type="polytope-input"] [aria-label="Ambient dimension"]';
const summary = '.workspace-young-display-options > summary';
const menu = '.workspace-young-display-options-controls';
const zoom = '#screen-zoom';
const canvas = '#slice-viewport';
const projection = '[data-layer-control="visibleProjection"]';
const slice = '[data-layer-control="visibleSlice"]';
const depth = '#move-slice';
const choice = '[data-create-group] [data-create-kind="polytope"]';
const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-19-cube-tutorial');

async function run({ seeds = [], touchFlow } = {}) {
  const server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}`;
  let session, touch = false;
  try {
    session = await launchBrowser('about:blank');
    const { client } = session;
    const read = (fn, ...args) => evaluate(client, `(${fn})(...${JSON.stringify(args)})`);
    const errors = [];
    await client.send('Runtime.enable');
    await client.send('Page.enable');
    client.socket.addEventListener('message', event => {
      const { method, params } = JSON.parse(String(event.data));
      if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error' && params.args[0]?.value === 'tutorial dead end') errors.push('tutorial dead end');
    });
    async function navigate(query = '') {
      const old = await read(() => performance.timeOrigin);
      await client.send('Page.navigate', { url: `${origin}/math_workspace.html${query}` });
      await waitFor(() => read(old => performance.timeOrigin !== old && !!window.MathWorkspaceTutorialAPI, old), 20000, 'workspace');
      await read(() => {
        window.cubeProbe = {
          view: () => MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === 'geometry-view'),
          cube: () => MathWorkspaceTutorialAPI.snapshot().assets.find(a => a.kind === 'polytope'),
          find(selector) { return document.querySelector(selector) || this.view()?.propertyRenderer?.editor?.shadow?.querySelector(selector); },
          hit(x, y) {
            let node = document.elementFromPoint(x, y), child;
            while ((child = node?.shadowRoot?.elementFromPoint(x, y)) && child !== node) node = child;
            return node;
          },
          contains(parent, node) {
            for (; node; node = node.assignedSlot || node.parentElement || node.getRootNode()?.host) if (node === parent) return true;
            return false;
          }
        };
      });
    }
    const state = () => read(() => {
      const api = MathWorkspaceTutorialAPI, p = cubeProbe, view = p.view(), asset = p.cube();
      const frame = api.snapshot().assets.find(a => api.assetKey(a) === view?.computation.refs.frame);
      const control = selector => p.find(selector);
      return { key: asset && api.assetKey(asset), asset, frame: frame?.data, view: view?.id,
        selected: api.selected(), zoom: Number(control('#screen-zoom')?.value), depth: Number(control('#move-slice')?.value),
        projection: control('[data-layer-control="visibleProjection"]')?.checked,
        slice: control('[data-layer-control="visibleSlice"]')?.checked,
        depthEffect: control('#show-depth-effect')?.checked,
        menu: !!control('.workspace-young-display-options-controls')?.matches(':popover-open'),
        refs: view?.computation.refs, tabs: [...document.querySelectorAll('[data-canvas-tab]')].map(tab => [tab.dataset.canvasTab, tab.dataset.shownIn]) };
    });
    const frame = () => read((guide, next, canvas, depth, menu) => {
      const bar = document.querySelector(guide), button = document.querySelector(next);
      if (!bar) return null;
      const rect = node => node?.getBoundingClientRect().toJSON();
      const clipped = node => {
        if (!node?.checkVisibility()) return null;
        const r = rect(node);
        const bounds = { left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(innerWidth, r.right), bottom: Math.min(innerHeight, r.bottom) };
        return bounds.left < bounds.right && bounds.top < bounds.bottom ? bounds : null;
      };
      const p = cubeProbe, n = rect(button);
      return { step: Number(bar.dataset.step), done: button.getAttribute('aria-disabled') !== 'true', disabled: button.disabled,
        text: bar.querySelector('[aria-live]').textContent, hint: bar.querySelector('[role="status"]').textContent,
        pulsing: [button, ...document.querySelectorAll('.workspace-tutorial-ring'), ...p.view()?.propertyRenderer?.editor?.shadow?.querySelectorAll('[data-tutorial-target]') || []].some(el => el.getAnimations().length),
        bar: rect(bar), hit: button.contains(p.hit(n.left + n.width / 2, n.top + n.height / 2)),
        areas: [p.find(canvas), p.find(depth)?.parentElement, p.find('.workspace-native-toolbar:has([data-layer-control])'), p.find(menu)].map(clipped).filter(Boolean),
        canvas: clipped(p.find(canvas)), holes: [...document.querySelectorAll('#workspace-tutorial-mask rect[fill="black"]')].map(hole => ({
          left: hole.x.baseVal.value, top: hole.y.baseVal.value, right: hole.x.baseVal.value + hole.width.baseVal.value,
          bottom: hole.y.baseVal.value + hole.height.baseVal.value })) };
    }, guide, next, canvas, depth, menu);
    function expect(step, done) {
      return waitFor(async () => {
        const f = await frame();
        return f?.step === step && f.done === done && f.hit && !f.disabled && f;
      }, 12000, `step ${step}, done=${done}`);
    }
    const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    function placement(f) {
      assert(f.hit, 'primary action is reachable');
      for (const area of f.areas) assert(!overlaps(f.bar, area), 'guide clears the canvas, toolbar, slider and open menu');
      if (f.canvas) assert(f.holes.some(h => h.left <= f.canvas.left + 1 && h.right >= f.canvas.right - 1
        && h.top <= f.canvas.top + 1 && h.bottom >= f.canvas.bottom - 1), 'canvas remains unmasked');
    }
    async function point(selector, fraction = 0.5, vertical = 0.5, scroll = false) {
      if (scroll) {
        await read(selector => cubeProbe.find(selector)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), selector);
        await delay(200);
      }
      return waitFor(() => read((selector, fraction, vertical) => {
        const p = cubeProbe, node = p.find(selector), r = node?.getBoundingClientRect();
        if (!r?.width || !r.height || !node.checkVisibility()) return null;
        const x = r.left + r.width * fraction, y = r.top + r.height * vertical;
        return p.contains(node, p.hit(x, y)) ? { x, y } : null;
      }, selector, fraction, vertical), 7000, `hit-testable ${selector}`);
    }
    async function press(p, button = 'left', count = 1) {
      if (touch) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, id: 1 }] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p, button, buttons: button === 'right' ? 2 : 1, clickCount: count });
        await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p, button, buttons: 0, clickCount: count });
      }
      await delay(110);
    }
    const click = async (selector, scroll = false) => press(await point(selector, 0.5, 0.5, scroll));
    async function key(key, code, windowsVirtualKeyCode, modifiers = 0, text) {
      const fields = { key, code, windowsVirtualKeyCode, modifiers };
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', ...fields, ...(text ? { text } : {}) });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...fields });
      await delay(130);
    }
    async function typeDimension(value) {
      await click(dimension, true);
      await key('a', 'KeyA', 65, 2);
      await key('Backspace', 'Backspace', 8);
      if (value !== '') await client.send('Input.insertText', { text: String(value) });
      await delay(180);
    }
    async function drag(from, to) {
      if (touch) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
        for (let i = 1; i <= 5; i++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 5, y: from.y + (to.y - from.y) * i / 5, id: 1 }] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...from, button: 'left', buttons: 1, clickCount: 1 });
        for (let i = 1; i <= 5; i++) await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x + (to.x - from.x) * i / 5, y: from.y + (to.y - from.y) * i / 5, button: 'left', buttons: 1 });
        await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...to, button: 'left', buttons: 0, clickCount: 1 });
      }
      await delay(300);
    }
    async function range(selector, fraction) {
      const r = await read(selector => cubeProbe.find(selector).getBoundingClientRect().toJSON(), selector);
      const value = await read(selector => { const el = cubeProbe.find(selector); return (el.value - el.min) / (el.max - el.min); }, selector);
      const at = f => ({ x: r.left + 8 + (r.width - 16) * f, y: r.top + r.height / 2 });
      await drag(at(value), at(fraction));
    }
    async function pinch() {
      const p = await point(canvas, 0.5, 0.5, true);
      const fingers = d => [{ x: p.x - d, y: p.y, id: 1 }, { x: p.x + d, y: p.y, id: 2 }];
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(20) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(40) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await delay(250);
    }
    async function screenshot(name) {
      fs.mkdirSync(review, { recursive: true });
      const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(review, name + '.png'), Buffer.from(data, 'base64'));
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
      assert.equal(await read(selector => cubeProbe.find(selector).value, dimension), '');
      await click(next);
      assert.equal(await read(selector => cubeProbe.find(selector).value, dimension), '5');
      await typeDimension(3);
      await expect(2, true);
      assert.equal((await state()).asset.data.ambientDimension, 3);
    }
    async function earlyDrag(step, done) {
      const before = await state();
      const start = await point(canvas, 0.75, 0.75, true);
      const r = await read(selector => cubeProbe.find(selector).getBoundingClientRect().toJSON(), canvas);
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
        await press(p, 'left', 2);
      }
      await expect(3, true);
    }
    async function blockSceneControls() {
      const before = await state();
      for (const selector of ['[data-scene-action="clear"]', '[data-scene-action="collect"]', '[data-object-reference="frame"]', '[data-frame-control="visibleProjection"]', '#show-depth-effect']) await click(selector);
      const after = await state();
      assert.deepEqual(after.refs, before.refs);
      assert.deepEqual(after.frame, before.frame);
      assert.equal(after.zoom, before.zoom);
      assert.equal(after.depthEffect, before.depthEffect);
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
      touch = finger;
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: finger });
      await client.send('Emulation.setTouchEmulationEnabled', { enabled: finger, maxTouchPoints: 5 });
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
      if (!finger) await earlyDrag(zoomStep, false);
      await waiting(zoomStep);
      if (finger && !reverse) {
        await drag(await point(canvas, 0.35, 0.35, true), await point(canvas, 0.55, 0.45));
        await expect(zoomStep, false);
        await pinch();
      } else {
        await click(summary);
        await waitFor(async () => (await state()).menu);
        placement(await expect(zoomStep, false));
        await blockSceneControls();
        if (!finger) {
          await key('Escape', 'Escape', 27);
          await waitFor(async () => !(await state()).menu);
          await expect(zoomStep, false);
          await click(summary); await waitFor(async () => (await state()).menu);
        }
        const before = await expect(zoomStep, false);
        await screenshot(`${width}x${height}-zoom-before`);
        await range(zoom, 0.5);
        const after = await expect(zoomStep, true);
        placement(after);
        assert.deepEqual(after.bar, before.bar, 'zoom completion leaves the bar still');
        await screenshot(`${width}x${height}-zoom-after`);
        assert((await state()).menu, 'Zoom menu stays open through slider use');
      }
      assert.notEqual((await state()).zoom, 1);
      if (!finger) {
        await key('Escape', 'Escape', 27);
        await earlyDrag(zoomStep, true);
        await click(summary); await waitFor(async () => (await state()).menu);
      }
      await backCompleted(zoomStep);
      const start = await point(canvas, 0.35, 0.35, true);
      const before = await expect(turnStep, false);
      if (finger && !reverse) assert.equal(before.text, 'Drag the cube to turn it.');
      placement(before);
      await waiting(turnStep);
      await screenshot(`${width}x${height}-turn-before`);
      await drag(start, await point(canvas, 0.65, 0.6));
      const turned = await expect(turnStep, true);
      placement(turned);
      assert.deepEqual(turned.bar, before.bar, 'turn completion leaves the bar still');
      await screenshot(`${width}x${height}-turn-after`);
      const turnedState = await state();
      await click('#reset-screen');
      assert.deepEqual((await state()).frame, turnedState.frame, 'Reset view stays blocked');
      await backCompleted(turnStep);
      await waiting(projectionStep); await screenshot(`${width}x${height}-projection-before`);
      await click(slice); placement(await expect(projectionStep, true));
      await screenshot(`${width}x${height}-projection-after`);
      await backCompleted(projectionStep);
      await waiting(sliceStep);
      await screenshot(`${width}x${height}-slice-only-before`);
      if (reverse) { await click(projection); await expect(sliceStep, false); await click(slice); }
      else { await click(slice); await expect(sliceStep, false); await click(projection); }
      placement(await expect(sliceStep, true)); await screenshot(`${width}x${height}-slice-only-after`); await backCompleted(sliceStep);
      await waiting(moveStep);
      await range(depth, 0.7);
      await expect(moveStep, false);
      await click(projection); await expect(moveStep, false);
      const sliceBefore = await expect(moveStep, false);
      await screenshot(`${width}x${height}-move-slice-before`);
      await range(depth, 0.3); placement(await expect(moveStep, true));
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
      if ((await state()).slice) await click(slice);
      await expect(2, true); await click(next);
      await click(slice); await click(projection); await expect(3, true); await click(next);
      await click(projection); await range(depth, 0.75); await expect(4, true);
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
      touch = false;
      await client.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
      await walkthrough();
    }
    assert.deepEqual(errors, []);
  } finally {
    if (session) { session.client.close(); await stopBrowser(session.browser, session.profile); }
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function runAll() {
  await run();
  // After one touch flow Edge delivers taps but no touch drags to the next, so each size gets its own browser.
  for (const touchFlow of [[390, 740, true, false], [360, 640, true, true]]) await run({ touchFlow });
}

module.exports = { run };
if (require.main === module) runAll().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

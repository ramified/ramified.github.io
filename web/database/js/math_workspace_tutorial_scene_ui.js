'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, delay } = require('./math_workspace_drag_regression_test.js');

const guide = '#workspace-tutorial-guide';
const next = `${guide} .workspace-tutorial-actions button:nth-child(2)`;
const back = `${guide} .workspace-tutorial-actions button:first-child`;
const menu = '.workspace-young-display-options-controls';
const zoom = '#screen-zoom';
const canvas = '#slice-viewport';
const projection = '[data-layer-control="visibleProjection"]';
const slice = '[data-layer-control="visibleSlice"]';
const depth = '#move-slice';

async function sceneBrowser(kind, review, test) {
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
      await read(kind => {
        window.sceneProbe = {
          view: () => MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === 'geometry-view'),
          asset: () => MathWorkspaceTutorialAPI.snapshot().assets.find(a => a.kind === kind),
          input: () => MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === kind + '-input'),
          find(selector) {
            // Each editor holds the whole calculator, so prefer the copy that is shown.
            const found = [document, this.input()?.activeRenderer?.editor?.inspectorShadow, this.view()?.propertyRenderer?.editor?.shadow]
              .map(root => root?.querySelector(selector)).filter(Boolean);
            return found.find(node => node.checkVisibility()) || found.at(-1);
          },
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
      }, kind);
    }
    const state = () => read(() => {
      const api = MathWorkspaceTutorialAPI, p = sceneProbe, view = p.view(), asset = p.asset();
      const frame = api.snapshot().assets.find(a => api.assetKey(a) === view?.computation.refs.frame);
      const control = selector => p.find(selector);
      return { key: asset && api.assetKey(asset), asset, frame: frame?.data, view: view?.id,
        selected: api.selected(), zoom: Number(control('#screen-zoom')?.value), depth: Number(control('#move-slice')?.value),
        projection: control('[data-layer-control="visibleProjection"]')?.checked,
        slice: control('[data-layer-control="visibleSlice"]')?.checked,
        depthEffect: control('#show-depth-effect')?.checked,
        menu: !!control('.workspace-young-display-options')?.open,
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
      const p = sceneProbe, n = rect(button);
      return { step: Number(bar.dataset.step), done: button.getAttribute('aria-disabled') !== 'true', disabled: button.disabled,
        text: bar.querySelector('[aria-live]').textContent, hint: bar.querySelector('[role="status"]').textContent,
        pulsing: [button, ...document.querySelectorAll('.workspace-tutorial-ring'), ...p.view()?.propertyRenderer?.editor?.shadow?.querySelectorAll('[data-tutorial-target]') || []].some(el => el.getAnimations().length),
        rings: [...document.querySelectorAll('.workspace-tutorial-ring:not([hidden])')].map(rect),
        bar: rect(bar), hit: button.contains(p.hit(n.left + n.width / 2, n.top + n.height / 2)),
        areas: [p.find(canvas), p.find(depth)?.parentElement, p.find('.workspace-young-display-options > summary')].map(clipped).filter(Boolean),
        surface: clipped(p.find('.workspace-display-row')?.parentElement),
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
    // The mask extends over the whole scene. The guide still protects the picture,
    // the cue and the step's required controls, even if other options scroll behind it.
    function protectedAreas(f) {
      const around = (h, r) => r && h.left <= r.left && h.top <= r.top && h.right >= r.right && h.bottom >= r.bottom;
      const holes = f.holes.filter(h => !around(h, f.canvas) && (!f.surface || Object.keys(f.surface).some(k => Math.abs(h[k] - f.surface[k]) > 1)));
      return [...f.rings, ...holes, f.canvas].filter(Boolean);
    }
    function placement(f) {
      assert(f.hit, 'primary action is reachable');
      for (const area of [...f.areas, ...f.rings]) assert(!overlaps(f.bar, area), 'guide clears the canvas, slider, options line and cued control');
      if (f.canvas) assert(f.holes.some(h => h.left <= f.canvas.left + 1 && h.right >= f.canvas.right - 1
        && h.top <= f.canvas.top + 1 && h.bottom >= f.canvas.bottom - 1), 'canvas remains unmasked');
    }
    async function point(selector, fraction = 0.5, vertical = 0.5, scroll = false) {
      if (scroll) {
        await read((selector, guide) => {
          const node = sceneProbe.find(selector), bar = document.querySelector(guide + ', #workspace-tutorial-note')?.getBoundingClientRect();
          node?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = node?.getBoundingClientRect();
          // A person scrolls on when the guide hides the control.
          if (r && bar && r.top < bar.bottom && r.bottom > bar.top) node.scrollIntoView({ block: 'center', inline: 'nearest' });
        }, selector, guide);
        await delay(200);
      }
      return waitFor(() => read((selector, fraction, vertical) => {
        const p = sceneProbe, node = p.find(selector), r = node?.getBoundingClientRect();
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
    async function drag(from, to) {
      if (touch) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
        for (let i = 1; i <= 5; i++) await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 5, y: from.y + (to.y - from.y) * i / 5, id: 1 }] });
        await delay(90); // Edge drops a tap that follows a flick at once, with or without the tutorial.
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...from, button: 'left', buttons: 1, clickCount: 1 });
        // The last short moves let a drop target see the tile before it is let go.
        for (const t of [0.2, 0.4, 0.6, 0.8, 0.98, 0.99, 1]) {
          await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, button: 'left', buttons: 1 });
          await delay(40);
        }
        await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...to, button: 'left', buttons: 0, clickCount: 1 });
      }
      await delay(300);
    }
    async function range(selector, fraction) {
      const r = await read(selector => sceneProbe.find(selector).getBoundingClientRect().toJSON(), selector);
      const value = await read(selector => { const el = sceneProbe.find(selector); return (el.value - el.min) / (el.max - el.min); }, selector);
      const at = f => ({ x: r.left + 8 + (r.width - 16) * f, y: r.top + r.height / 2 });
      await drag(at(value), at(fraction));
    }
    // Hit-test inside the shadow root as well as against the guide's SVG mask.
    async function displayBlock(detours = false) {
      const summary = '.workspace-young-display-options > summary';
      async function toggle(open) {
        if ((await state()).menu !== open) await click(summary, true);
        await waitFor(async () => (await state()).menu === open, 3000, 'Display options ' + open);
      }
      const initial = await state();
      const scroll = await read(() => scrollY);
      for (const open of [false, true]) {
        await toggle(open);
        await point('#reset-screen', 0.5, 0.5, true);
        const samples = await read(() => {
          const p = sceneProbe, row = p.find('.workspace-display-row'), shell = row.parentElement;
          const reset = p.find('#reset-screen'), r = reset.getBoundingClientRect();
          const c = p.find('#slice-viewport').getBoundingClientRect(), b = row.getBoundingClientRect();
          return [[r.left + r.width / 2, r.top + r.height / 2], [b.left + b.width / 2, r.top + r.height / 2],
            [c.left + c.width / 2, (c.bottom + b.top) / 2]].map(([x,y], i) =>
            ({ x, y, hit: p.contains(i ? shell : reset, p.hit(x, y)) }));
        });
        const f = await frame();
        assert(f.holes.some(h => samples.every(p => p.hit && p.x >= h.left && p.x <= h.right && p.y >= h.top && p.y <= h.bottom)),
          'one lit block at Reset, row and gap, step ' + f.step + ', open=' + open + ' ' + JSON.stringify(samples));
        await click('#reset-screen');
        assert.equal((await state()).zoom, 1);
        await toggle(true);
        if (!open && detours) {
          await click('[data-scene-action="clear"]', true);
          const label = { character: 'χ', polytope: 'P', tropical: 'T' }[kind];
          await waitFor(async () => (await frame()).text === 'Press Collect to bring ' + label + ' back.', 3000, 'Collect cue');
          assert.deepEqual((await state()).refs.nodes, []);
          await click('[data-scene-action="collect"]', true);
          assert((await state()).refs.nodes.includes(initial.key));
          if (kind !== 'character') {
            for (const selector of [projection, slice, '[data-frame-control="labels"]', '#show-depth-effect']) {
              const checked = () => read(s => sceneProbe.find(s).checked, selector);
              const before = await checked();
              await click(selector, true);
              assert.equal(await checked(), !before, selector);
              await click(selector, true);
            }
          }
        }
        // Put the zoom away from its default before the next real Reset click.
        await point(zoom, 0.5, 0.5, true);
        await range(zoom, 0.85);
        assert.notEqual((await state()).zoom, 1);
        await toggle(!open);
        await click('#reset-screen', true);
        assert.equal((await state()).zoom, 1, 'Reset view works ' + (!open ? 'open' : 'closed'));
      }
      await toggle(initial.menu);
      await read(y => scrollTo(0, y), scroll);
      await delay(250);
    }
    async function screenshot(name, clip) {
      fs.mkdirSync(review, { recursive: true });
      const { data } = await client.send('Page.captureScreenshot', { format: 'png', clip });
      fs.writeFileSync(path.join(review, name + '.png'), Buffer.from(data, 'base64'));
    }
    async function viewport(width, height, finger) {
      touch = finger;
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: finger });
      await client.send('Emulation.setTouchEmulationEnabled', { enabled: finger, maxTouchPoints: 5 });
    }
    await test({ client, read, viewport, navigate, state, frame, expect, placement, protectedAreas, point, press, click, key, drag, range, screenshot, displayBlock });
    assert.deepEqual(errors, []);
  } finally {
    if (session) { session.client.close(); await stopBrowser(session.browser, session.profile); }
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

module.exports = { sceneBrowser, guide, next, back, menu, zoom, canvas, projection, slice, depth };

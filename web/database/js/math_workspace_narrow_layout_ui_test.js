'use strict';

const assert = require('node:assert/strict');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, delay } = require('./math_workspace_drag_regression_test.js');
const guide = '#workspace-tutorial-guide';
const next = `${guide} .workspace-tutorial-actions button:nth-child(2)`;
const input = '[data-panel-type="variety-input"]';
const tab = id => `[data-canvas-tab="${id}"]`;
const tile = key => `[data-asset-key="${key}"]`;
const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function run() {
  const server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}`;
  let session;
  try {
    session = await launchBrowser('about:blank');
    const { client } = session;
    const read = (fn, ...args) => evaluate(client, `(${fn})(...${JSON.stringify(args)})`);
    await client.send('Page.enable');
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    async function size(width, height) {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
      await delay(350);
    }
    async function navigate(query = '') {
      const old = await read(() => performance.timeOrigin);
      await client.send('Page.navigate', { url: `${origin}/math_workspace.html${query}` });
      await waitFor(() => read(old => performance.timeOrigin !== old && !!window.MathWorkspaceTutorialAPI, old), 20000, 'workspace');
    }
    const touch = (type, point) => client.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [{ ...point, id: 1 }] : [] });
    async function tap(point, hold = 0) {
      await touch('touchStart', point);
      if (hold) await delay(hold);
      await touch('touchEnd');
    }
    async function drag(from, to) {
      await touch('touchStart', from);
      for (let i = 1; i <= 8; i++) {
        await touch('touchMove', { x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 });
        await delay(24);
      }
      await delay(120); // Rest before lifting, so the swipe has no momentum and cannot overshoot.
      await touch('touchEnd');
      await delay(250);
    }
    async function geometry(selector, panel, fraction = [0.5, 0.5]) {
      return read((selector, panel, fraction) => {
        const editor = panel && MathWorkspaceObjectPanels.panels.get(panel)?.propertyRenderer?.editor;
        const root = [editor?.shadow, editor?.inspectorShadow].find(root => root?.querySelector(selector)) || document;
        const el = root.querySelector(selector);
        if (!el?.checkVisibility()) return null;
        const r = el.getBoundingClientRect();
        const x = r.left + r.width * fraction[0], y = r.top + r.height * fraction[1];
        const hit = root.elementFromPoint(x, y);
        const bar = document.querySelector('#workspace-tutorial-guide')?.getBoundingClientRect().toJSON();
        return { rect: r.toJSON(), x, y, hit: !!hit && (el === hit || el.contains(hit)), bar, width: innerWidth, height: innerHeight };
      }, selector, panel, fraction);
    }
    async function point(selector, panel, fraction) {
      // Swipe the page or open list as a phone user would until the desired control is reachable.
      for (let attempt = 0; attempt < 18; attempt++) {
        const target = await geometry(selector, panel, fraction);
        if (target?.hit && (!target.bar || selector.startsWith(guide) || !overlaps(target.rect, target.bar))) return { x: target.x, y: target.y };
        if (!target) { await delay(200); continue; }
        if (target.bar && target.rect.top >= 0 && target.rect.bottom <= target.height && overlaps(target.rect, target.bar)) {
          const freeTop = target.rect.top >= target.bar.height + 8;
          const freeBottom = target.rect.bottom <= target.height - target.bar.height - 8;
          if (freeTop || freeBottom) {
            await waitFor(async () => {
              const current = await geometry(selector, panel, fraction);
              return current && !overlaps(current.rect, current.bar);
            }, 2000, `dock clears ${selector}`);
            continue;
          }
        }
        const list = await read(selector => {
          const el = document.querySelector(selector);
          const list = el?.closest('.workspace-create-results, #workspace-card-options');
          return list?.getBoundingClientRect().toJSON();
        }, selector);
        const top = Math.max(12, list?.top || 12, target.bar?.top === 8 ? target.bar.bottom + 5 : 12);
        const bottom = Math.min(target.height - 12, list?.bottom || target.height - 12,
          target.bar?.bottom >= target.height - 9 ? target.bar.top - 5 : target.height - 12);
        if (bottom - top < 35) { await delay(200); continue; }
        const x = list ? (list.left + list.right) / 2 : 5;
        const down = target.y > (top + bottom) / 2;
        const distance = Math.min(bottom - top - 16, Math.abs(target.y - (top + bottom) / 2) + 16);
        const from = down ? bottom - 8 : top + 8;
        await drag({ x, y: from }, { x, y: from + (down ? -distance : distance) });
      }
      throw new Error(`Could not reach ${selector} by touch: ${JSON.stringify(await geometry(selector, panel, fraction))}`);
    }
    async function press(selector, panel, fraction, hold) {
      await tap(await point(selector, panel, fraction), hold);
    }
    async function frame(step, done) {
      const current = await waitFor(() => read((step, done) => {
        const bar = document.querySelector('#workspace-tutorial-guide');
        const btn = bar?.querySelector('.workspace-tutorial-actions button:nth-child(2)');
        if (!bar || bar.dataset.step !== String(step) || (btn.ariaDisabled !== 'true') !== done) return null;
        const line = bar.querySelector('[aria-live]'), actions = btn.parentElement;
        // Visible text and formulas only: the clipped plain text for screen readers has a larger line box.
        const boxes = [...line.querySelectorAll('mjx-container')].map(math => math.getBoundingClientRect());
        const texts = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          if (texts.currentNode.parentElement.closest('.workspace-tutorial-math')) continue;
          const range = document.createRange(); range.selectNodeContents(texts.currentNode);
          boxes.push(...range.getClientRects());
        }
        const r = el => el.getBoundingClientRect().toJSON();
        return { bar: r(bar), instruction: r(line), text: { top: Math.min(...boxes.map(box => box.top)), bottom: Math.max(...boxes.map(box => box.bottom)) }, actions: r(actions),
          width: innerWidth, height: innerHeight, arrow: bar.dataset.side, compact: bar.classList.contains('workspace-tutorial-guide-compact'),
          dock: bar.dataset.dock, counter: bar.querySelector('.workspace-tutorial-counter').textContent, label: btn.textContent };
      }, step, done), 12000, `step ${step} done=${done}`);
      assert(current.bar.left >= 7 && current.bar.right <= current.width - 7 && current.bar.top >= 7 && current.bar.bottom <= current.height - 7);
      assert(!current.arrow && !current.compact);
      assert(current.text.top >= current.instruction.top && current.text.bottom <= current.actions.top, 'full instruction is above the buttons');
      assert(!overlaps(current.instruction, current.actions));
      return current;
    }
    async function complete(step, before, target, panel) {
      const after = await frame(step, true);
      if (before) {
        assert.equal(after.dock, before.dock, 'completion keeps the same dock edge');
        for (const edge of ['left', 'top', 'right', 'bottom']) assert(Math.abs(after.bar[edge] - before.bar[edge]) <= 1, 'completion keeps the bar in place');
      }
      if (target) {
        const box = await geometry(target, panel);
        if (box && box.rect.top >= 0 && box.rect.bottom <= after.height) assert(!overlaps(after.bar, box.rect), 'bar clears the completed target');
      }
      return after;
    }
    async function advance(step, done = true) {
      await frame(step, done);
      await press(next);
    }
    const layout = () => read(() => {
      const { panes, split, focusedPane, tabs } = MathWorkspaceTutorialAPI.captureWorkspace().workspace.workspace;
      return { panes, split, focusedPane, tabs, shown: document.querySelector('#workspace-canvas-panes').dataset.split === 'true',
        selected: [...document.querySelectorAll('[data-canvas-tab][aria-selected="true"]')].map(tab => tab.dataset.canvasTab),
        button: { disabled: document.querySelector('#workspace-split-view').disabled, title: document.querySelector('#workspace-split-view').title,
          pressed: document.querySelector('#workspace-split-view').ariaPressed } };
    });
    async function layoutChecks(width, height) {
      await size(width, height);
      await navigate();
      const { a, b, form } = await read(async () => {
        const api = MathWorkspaceTutorialAPI;
        await MathWorkspaceLoader.ensure(['young', 'complex']);
        const add = name => api.openPanel('young-view', api.assetKey(api.create('young', name, { rows: [3, 1] })), 'main');
        const a = add('A'), b = add('B');
        const variety = api.createVariety('complete-intersection', { dimension: '3', degrees: '3, 3', ambientDimension: '5' });
        const form = api.openPanel('variety-input', api.assetKey(variety), 'side');
        api.showSplit(a, b);
        return { a: a.id, b: b.id, form: form.id };
      });
      await waitFor(async () => (await layout()).shown);
      await delay(250); // Let the native viewport observer finish fitting both canvases.
      for (const id of [a, b]) {
        const dimensions = await read(id => {
          const shadow = MathWorkspaceObjectPanels.panels.get(id).propertyRenderer.editor.shadow;
          const toolbar = shadow.querySelector('.workspace-native-toolbar'), controls = shadow.querySelector('.canvas-toolbar');
          return { toolbarWidth: toolbar.clientWidth, toolbarScroll: toolbar.scrollWidth, controlsWidth: controls.clientWidth, controlsScroll: controls.scrollWidth,
            gap: shadow.getElementById('yd-canvas').getBoundingClientRect().top - toolbar.getBoundingClientRect().bottom };
        }, id);
        assert(dimensions.toolbarScroll <= dimensions.toolbarWidth && dimensions.controlsScroll <= dimensions.controlsWidth, JSON.stringify(dimensions));
        assert(dimensions.gap >= -1 && dimensions.gap <= 16, JSON.stringify(dimensions));
      }
      await press(tab('assets'));
      assert((await layout()).shown, 'Young + Assets still splits');
      await read(id => MathWorkspaceTutorialAPI.moveToMain(MathWorkspaceObjectPanels.panels.get(id)), form);
      await waitFor(async () => !(await layout()).shown);
      const narrow = await layout();
      assert(narrow.split && narrow.button.disabled && narrow.button.pressed === 'false');
      assert.equal(narrow.button.title, 'Not enough width to show these panels side by side');
      assert.deepEqual(narrow.selected, [form]);
      const hidden = narrow.panes[narrow.focusedPane === 'primary' ? 'secondary' : 'primary'];
      const controls = await read(id => [...MathWorkspaceObjectPanels.panels.get(id).node.querySelectorAll('input, select, textarea')]
        .filter(el => el.checkVisibility() && el.type !== 'hidden').map(el => el.getBoundingClientRect().width), form);
      assert(controls.length && controls.every(w => w >= 120), `input widths: ${controls}`);
      await press(tab(hidden));
      assert.deepEqual((await layout()).panes, narrow.panes, 'clicking a hidden pane does not swap');
      assert.deepEqual((await layout()).selected, [hidden]);
      await size(1024, 740);
      await waitFor(async () => (await layout()).shown, 5000, 'split returns on expansion');
      assert.deepEqual((await layout()).panes, narrow.panes);
      await size(width, height);
      await waitFor(async () => !(await layout()).shown);
      assert.deepEqual((await layout()).panes, narrow.panes);
      assert((await layout()).split, 'saved split preference survives shrinking');
      await size(768, 740);
      await waitFor(async () => (await layout()).shown);
      await size(width, height);
      await waitFor(async () => !(await layout()).shown);
      const young = narrow.tabs.find(id => id !== hidden && id !== form);
      await press(tab(young));
      assert(!(await layout()).shown, 'Young + Input also needs the full pane');
      const beforeDrag = await layout();
      const visiblePane = await geometry(`#workspace-canvas-pane-${beforeDrag.focusedPane}`);
      const from = await point(tab(form));
      await drag(from, { x: visiblePane.x, y: Math.min(visiblePane.height - 25, visiblePane.rect.top + 50) });
      const afterDrag = await layout();
      assert.equal(afterDrag.panes[beforeDrag.focusedPane], form, 'drop lands in the visible pane');
      assert.deepEqual(afterDrag.selected, [form]);
      console.log(`PASS ${width}px minimum pane widths, Young toolbar, hidden tab and resize persistence`);
    }
    async function createYoung(step, first) {
      await frame(step, false);
      if (first) await press('[data-assets-create]');
      else {
        await press('[data-workspace-add-tab]');
        await press('#workspace-assets-context-menu > button:nth-of-type(2)');
      }
      await press('[data-create-group] [data-create-kind="young"]');
      await complete(step);
      const keys = await read(() => MathWorkspaceTutorialAPI.snapshot().assets.filter(a => a.kind === 'young').map(MathWorkspaceTutorialAPI.assetKey));
      await advance(step);
      return keys.at(-1);
    }
    async function draw(step, key, cells) {
      await frame(step, false);
      const at = await point(tile(key));
      await tap(at); await tap(at);
      const panel = await waitFor(() => read(key => MathWorkspaceTutorialAPI.panels().find(p => p.definition.id === 'young-view' && p.computation.refs.lambda === key)?.id, key));
      await point('#yd-canvas', panel);
      const before = await frame(step, false);
      for (const [row, col] of cells) {
        await press('#yd-canvas', panel, [(col - 0.5) / 5, (row - 0.5) / 5]);
      }
      await complete(step, before, '#yd-canvas', panel);
      await advance(step);
      return panel;
    }
    async function youngGuide() {
      await navigate('?tutorial=young-lr');
      const lambda = await createYoung(1, true);
      const a = await draw(2, lambda, [[1, 3], [2, 1]]);
      const mu = await createYoung(3, false);
      const b = await draw(4, mu, [[1, 2]]);
      await frame(5, false);
      await press(tile(lambda));
      await press(tile(lambda), undefined, undefined, 650);
      const item = await read(() => [...document.querySelectorAll('#workspace-assets-context-menu > button')].findIndex(b => b.textContent === 'Select multiple') + 1);
      await press(`#workspace-assets-context-menu > button:nth-of-type(${item})`);
      await press(tile(mu));
      await complete(5);
      await advance(5);
      await frame(6, false);
      await press('#workspace-add-card');
      await press('#workspace-card-options > label:has([data-panel-type="lr"])');
      await complete(6);
      await advance(6);
      await frame(7, false);
      // Compute lives in the native inspector shadow root.
      const lr = await read(() => MathWorkspaceTutorialAPI.panels().find(p => p.definition.id === 'lr').id);
      await press('#compute-schur', lr);
      await complete(7);
      await advance(7);
      await frame('tip', true);
      // The tip is optional. Its drop target may be off-screen after Compute; swipe back first.
      const from = await point(tab(a));
      const pane = await geometry('#workspace-canvas-pane-primary');
      await drag(from, { x: pane.x, y: Math.min(pane.height - 20, pane.rect.top + 60) });
      await waitFor(async () => { const current = await layout(); return current.shown && current.panes.primary === a && current.panes.secondary === b; }, 5000, 'touch drop restores both Young views');
      await advance('tip');
      await waitFor(() => read(() => !document.querySelector('#workspace-tutorial-guide')));
    }
    async function hodgeGuide() {
      await navigate('?tutorial=hodge-ci');
      assert.equal((await frame(1, false)).counter, '1/5');
      await press('[data-assets-create]');
      await press('[data-create-group] [data-create-kind="variety"]');
      await complete(1); await advance(1);
      await frame(2, false);
      await press(`${input} [data-assets-subtype]`);
      // Headless Chromium's OS-owned select popup is outside the CDP touch surface.
      // The user taps the native option on a phone; use CDP keys solely for that popup.
      for (const [key, code] of [['End', 35], ['ArrowUp', 38], ['ArrowUp', 38], ['Enter', 13]]) {
        await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
        await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
      }
      await complete(2); await advance(2);
      await frame(3, false);
      await press('#workspace-add-card');
      await press('#workspace-card-options > label:has([data-panel-type="asset:hodge"])');
      await complete(3); await advance(3);
      const order = await read(() => [...document.querySelector('#workspace-cards').children].filter(n => n.checkVisibility())
        .map(n => n.dataset.assetCardSlot || n.dataset.panelType || n.id));
      assert.equal(Math.abs(order.indexOf('hodge') - order.indexOf('variety-input')), 1, `card order: ${order}`);
      assert.equal(await read(() => document.querySelector('[data-panel-type="variety-input"]').dataset.location), 'side');
      async function slider(selector, value) {
        const range = await read(selector => { const el = document.querySelector(selector); return [Number(el.min), Number(el.max)]; }, selector);
        const center = await point(selector);
        const { rect } = await geometry(selector);
        await tap({ x: rect.left + 8 + (rect.width - 16) * (value - range[0]) / (range[1] - range[0]), y: center.y });
        await delay(500);
      }
      const equations = `${input} [data-assets-ci-count]`;
      await frame(4, false);
      await point(equations);
      const before = await frame(4, false);
      await slider(equations, 2);
      await complete(4, before, equations); await advance(4);
      const degree = i => `${input} [data-assets-ci-degree="${i}"]`;
      await frame(5, false);
      await slider(degree(0), 3);
      await point(degree(1));
      const last = await frame(5, false);
      await slider(degree(1), 3);
      assert.equal((await complete(5, last, degree(1))).label, 'Done');
      await advance(5);
      await waitFor(() => read(() => !document.querySelector('#workspace-tutorial-guide')));
      const variety = await read(() => MathWorkspaceTutorialAPI.snapshot().assets.find(a => a.kind === 'variety'));
      assert.equal(variety.data.degrees, '3, 3');
      await navigate('?tutorial=hodge-ci&mode=result');
      await waitFor(() => read(() => !!document.querySelector('#workspace-tutorial-note')));
      const result = await read(() => ({ location: document.querySelector('[data-panel-type="variety-input"]').dataset.location,
        order: [...document.querySelector('#workspace-cards').children].filter(n => n.checkVisibility())
          .map(n => n.dataset.assetCardSlot || n.dataset.panelType || n.id) }));
      assert.equal(result.location, 'side');
      assert.equal(Math.abs(result.order.indexOf('hodge') - result.order.indexOf('variety-input')), 1, `result card order: ${result.order}`);
    }
    for (const [width, height] of [[390, 740], [360, 640]]) {
      await layoutChecks(width, height);
      await size(width, height);
      await youngGuide();
      await hodgeGuide();
      console.log(`PASS both guided tutorials at ${width}×${height}`);
    }
  } finally {
    if (session) { session.client.close(); await stopBrowser(session.browser, session.profile); }
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

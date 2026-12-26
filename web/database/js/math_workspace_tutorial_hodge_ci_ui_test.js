'use strict';

const assert = require('node:assert/strict');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, delay } = require('./math_workspace_drag_regression_test.js');

const guide = '#workspace-tutorial-guide';
const next = `${guide} .workspace-tutorial-actions button:nth-child(2)`;
const back = `${guide} .workspace-tutorial-actions button:first-child`;
const input = '[data-panel-type="variety-input"]';
const dimension = `${input} [data-assets-field="dimension"]`;
const degreesText = `${input} [data-assets-field="degrees"]`;
const equations = `${input} [data-assets-ci-count]`;
const degree = index => `${input} [data-assets-ci-degree="${index}"]`;
const type = `${input} [data-assets-subtype]`;
const move = `${input} [data-workspace-card-action="move-area"]`;
const varietyChoice = '[data-create-group] [data-create-kind="variety"]';
const hodgeChoice = '#workspace-card-options > label:has([data-panel-type="asset:hodge"])';
const preferencesKey = 'math-workspace-create-preferences-v1';
const preferences = '{"favorites":["variety"],"recent":["young"],"hiddenRows":[]}';

async function run({ seeds = [] } = {}) {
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
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map(arg => arg.value || arg.description).join(' '));
    });
    async function navigate(query = '') {
      const old = await read(() => performance.timeOrigin);
      await client.send('Page.navigate', { url: `${origin}/math_workspace.html${query}` });
      await waitFor(() => read(old => performance.timeOrigin !== old && !!window.MathWorkspaceTutorialAPI, old), 20000, 'workspace');
      if (query.includes('tutorial=') && !query.includes('mode=result')) await expect(1, false);
    }
    function state() {
      return read(() => {
        const api = MathWorkspaceTutorialAPI;
        const asset = api.snapshot().assets.find(a => a.kind === 'variety');
        const panel = api.panels().find(p => !p.closed && p.definition.id === 'variety-input');
        const property = asset && api.assetProperty('hodge', api.assetKey(asset));
        const chart = property?.editor.inspectorShadow?.getElementById('hodge-chart');
        const value = (p, q) => {
          const cell = chart?.querySelector(`[title="h^${p},${q}"]`);
          if (!cell) return null;
          const text = cell.textContent.match(/\d+/)?.[0];
          if (text) return Number(text);
          const digits = [...cell.querySelectorAll('mjx-c')].map(node => {
            const code = node.className.match(/mjx-c(3[0-9])\b/)?.[1];
            return code ? String.fromCharCode(parseInt(code, 16)) : '';
          }).join('');
          return digits ? Number(digits) : null;
        };
        const tabs = [...document.querySelectorAll('[data-canvas-tab]')].map(tab => ({ id: tab.dataset.canvasTab,
          pane: tab.dataset.shownIn, focused: tab.getAttribute('aria-current') === 'true', text: tab.textContent,
          aria: tab.getAttribute('aria-label'), math: !!tab.querySelector('mjx-container') }));
        return { key: asset && api.assetKey(asset), asset, panel: panel && { id: panel.id, location: panel.location },
          selected: api.selected(), tabs, hodge: !!property, h11: value(1, 1), h21: value(2, 1),
          diamondCells: chart?.querySelectorAll('.hodge-cell').length || 0,
          ambient: panel?.node.querySelector('[data-assets-ci-ambient]')?.dataset.assetsCiAmbient,
          sideTop: document.querySelector('#workspace-cards').firstElementChild?.dataset.assetCardSlot };
      });
    }
    const frame = () => read((guide, next) => {
      const bar = document.querySelector(guide), button = document.querySelector(next);
      if (!bar) return null;
      const rect = element => element?.getBoundingClientRect().toJSON();
      const panel = document.querySelector('[data-panel-type="variety-input"]');
      const asset = MathWorkspaceTutorialAPI.snapshot().assets.find(a => a.kind === 'variety');
      const diamond = asset && MathWorkspaceTutorialAPI.assetProperty('hodge', MathWorkspaceTutorialAPI.assetKey(asset))
        ?.editor.inspectorShadow?.getElementById('hodge-chart');
      const holes = [...document.querySelectorAll('#workspace-tutorial-mask rect[fill="black"]')].map(hole => ({
        left: hole.x.baseVal.value, top: hole.y.baseVal.value, right: hole.x.baseVal.value + hole.width.baseVal.value,
        bottom: hole.y.baseVal.value + hole.height.baseVal.value }));
      const clip = node => {
        if (!node?.checkVisibility()) return null;
        const r = rect(node);
        if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return null;
        return { left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(innerWidth, r.right), bottom: Math.min(innerHeight, r.bottom) };
      };
      const n = rect(button);
      return { step: Number(bar.dataset.step), done: button.getAttribute('aria-disabled') !== 'true',
        text: bar.querySelector('[aria-live]').textContent, bar: rect(bar), holes, diamond: clip(diamond),
        controls: [...(panel?.querySelectorAll('[data-assets-ci-count],[data-assets-ci-degree],[data-assets-field="dimension"]') || [])].map(clip).filter(Boolean),
        hit: button.contains(document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2)) };
    }, guide, next);
    const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    async function expect(step, done) {
      return waitFor(async () => {
        const current = await frame();
        return current?.step === step && current.done === done && current.hit && current;
      }, 12000, `step ${step}, done=${done}`);
    }
    function placement(current, result = true) {
      assert(current.hit, 'the primary action can be clicked');
      if (result && current.diamond) {
        assert(!overlaps(current.bar, current.diamond), 'guide clears the diamond');
        assert(current.holes.some(h => h.left <= current.diamond.left + 1 && h.right >= current.diamond.right - 1
          && h.top <= current.diamond.top + 1 && h.bottom >= current.diamond.bottom - 1), 'diamond is unmasked');
      }
    }
    async function mathCopy(selector, text, count) {
      const current = await waitFor(() => read((selector, count) => {
        const node = document.querySelector(selector);
        const formulas = [...(node?.querySelectorAll('.workspace-tutorial-math') || [])];
        if (formulas.length !== count) return null;
        const probe = node.cloneNode(true);
        Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'nowrap', width: 'max-content', minHeight: '0' });
        node.parentElement.append(probe);
        const mathHeight = probe.getBoundingClientRect().height;
        probe.textContent = node.textContent;
        const plainHeight = probe.getBoundingClientRect().height;
        probe.remove();
        return { text: node.textContent, mathHeight, plainHeight, formulas: formulas.map(formula => {
          const math = formula.querySelector('mjx-container');
          const rect = math?.getBoundingClientRect();
          const plain = formula.querySelector('.workspace-tutorial-math-plain');
          return { width: rect?.width, height: rect?.height, ariaHidden: math?.getAttribute('aria-hidden'),
            assistive: !!math?.querySelector('mjx-assistive-mml'), plainHidden: plain?.hidden,
            glyphs: [...(math?.querySelectorAll('mjx-c') || [])].map(glyph => getComputedStyle(glyph, '::before').content) };
        }) };
      }, selector, count), 15000, `typeset tutorial copy: ${text}`);
      assert.equal(current.text, text);
      assert(Math.abs(current.mathHeight - current.plainHeight) < 0.1, 'inline math keeps the prose line height');
      for (const formula of current.formulas) {
        assert(formula.width > 0 && formula.height > 0, 'typeset math has visible dimensions');
        assert.equal(formula.ariaHidden, 'true');
        assert.equal(formula.assistive, false);
        assert.equal(formula.plainHidden, false);
        assert(formula.glyphs.length && formula.glyphs.every(content => !['none', 'normal', '""', ''].includes(content)),
          'adaptive CHTML CSS defines every visible math glyph');
      }
    }
    const bounds = selector => read(selector => document.querySelector(selector)?.getBoundingClientRect().toJSON(), selector);
    async function reveal(selector) {
      // Move only the test's viewport, never the tutorial's layout or controls.
      await read(selector => document.querySelector(selector)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), selector);
      await delay(120);
    }
    async function point(selector, fraction = 0.5) {
      return waitFor(() => read((selector, fraction) => {
        const node = document.querySelector(selector), r = node?.getBoundingClientRect();
        if (!r?.width || !r.height) return null;
        const x = r.left + r.width * fraction, y = r.top + r.height / 2;
        return node.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      }, selector, fraction), 6000, `hit-testable ${selector}`);
    }
    async function press(p, button = 'left') {
      if (touch) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, id: 1 }] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p, button, buttons: button === 'right' ? 2 : 1, clickCount: 1 });
        await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p, button, buttons: 0, clickCount: 1 });
      }
    }
    async function click(selector, scroll = false) {
      if (scroll) await reveal(selector);
      await press(await point(selector));
    }
    async function key(key, code, windowsVirtualKeyCode, modifiers = 0, text) {
      const fields = { key, code, windowsVirtualKeyCode, modifiers };
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', ...fields, ...(text ? { text } : {}) });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...fields });
    }
    async function slider(selector, value) {
      await reveal(selector);
      const range = await read(selector => {
        const el = document.querySelector(selector);
        return { min: Number(el.min), max: Number(el.max), value: Number(el.value) };
      }, selector);
      const r = await bounds(selector);
      const at = v => ({ x: r.left + 8 + (r.width - 16) * (v - range.min) / (range.max - range.min), y: r.top + r.height / 2 });
      const from = at(range.value), to = at(value);
      if (touch) {
        // Chromium ignores a touch move shorter than its 15px slop, inside and outside the tutorial. Tap then.
        if (Math.abs(to.x - from.x) < 20) await press(to);
        else {
          await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
          await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...to, id: 1 }] });
          await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        }
      } else {
        await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...from, button: 'left', buttons: 1, clickCount: 1 });
        await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...to, button: 'left', buttons: 1 });
        await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...to, button: 'left', buttons: 0, clickCount: 1 });
      }
      await waitFor(() => read((selector, value) => Number(document.querySelector(selector)?.value) === value, selector, value), 5000, `${selector} = ${value}`);
      await delay(450); // Input autosave and the native property projection.
    }
    async function create() {
      await click('[data-assets-create]');
      await click(varietyChoice, true);
      await waitFor(async () => (await state()).panel);
    }
    async function chooseCI() {
      await click(type, true);
      // The OS owns the native select popup. CDP keys choose its item.
      await key('End', 'End', 35);
      await key('ArrowUp', 'ArrowUp', 38);
      await key('ArrowUp', 'ArrowUp', 38);
      await key('Enter', 'Enter', 13);
      await waitFor(async () => (await state()).asset?.type === 'complete-intersection', 10000, 'complete intersection');
    }
    async function addHodge() {
      await click('#workspace-add-card', true);
      await click(hodgeChoice, true);
      await waitFor(async () => (await state()).diamondCells, 10000, 'Hodge diamond');
    }
    function splitLayout(current) {
      assert.equal(current.tabs.find(tab => tab.id === 'assets').pane, 'primary');
      const inputTab = current.tabs.find(tab => tab.id === current.panel.id);
      assert.equal(inputTab.pane, 'secondary');
      assert(inputTab.focused);
      assert.equal(inputTab.text, inputTab.aria);
      assert.deepEqual(current.selected, [current.key]);
      assert.equal(current.sideTop, 'hodge');
    }
    async function typeDimension(value) {
      await click(dimension, true);
      await key('a', 'KeyA', 65, 2);
      await key('Backspace', 'Backspace', 8);
      assert.equal(await read(selector => document.querySelector(selector).value, dimension), '', 'empty draft remains visible');
      if (value !== '') {
        for (const digit of String(value)) await key(digit, `Digit${digit}`, 48 + Number(digit), 0, digit);
        await delay(500);
      }
    }
    async function typeDegrees(text) {
      await click(degreesText, true);
      await key('a', 'KeyA', 65, 2);
      await key('Backspace', 'Backspace', 8);
      for (const character of text) await client.send('Input.insertText', { text: character });
      await delay(500);
    }
    async function guideFlow() {
      await navigate('?tutorial=hodge-ci');
      await expect(1, false);
      await click(next);
      assert.equal((await frame()).done, false);
      await click('[data-assets-create]');
      assert.equal(await read(() => [...document.querySelectorAll('#workspace-create-dialog [data-create-shortcuts]')].filter(node => node.checkVisibility()).length), 0);
      await click(varietyChoice, true);
      await expect(1, true);
      await click(next);
      await expect(2, false);
      await click(back);
      await expect(1, false);
      assert.equal((await state()).asset, undefined);
      await create();
      await expect(1, true);
      await click(next);
      await chooseCI();
      await expect(2, true);
      assert.equal((await state()).asset.name, '\\mathbb{P}^{3}');
      await click(next);
      await expect(3, false);
      await addHodge();
      placement(await expect(3, true));
      await click(next);
      await expect(4, false);
      await click(move, true);
      placement(await expect(4, true));
      splitLayout(await state());
      // The moved card works at once. The next step brings back what was changed on it.
      await typeDimension('4');
      await slider(equations, 1);
      await typeDegrees('3,');
      await expect(4, true);
      await click(next);
      await waitFor(async () => /Finish the Degrees list/.test((await frame()).text), 5000, 'unfinished list');
      await typeDegrees('3, 3');
      await waitFor(async () => /Set Dimension back to 3/.test((await frame()).text), 5000, 'changed dimension');
      await expect(5, false);
      await typeDimension('3');
      await waitFor(async () => /Two equations, so two degrees/.test((await frame()).text), 5000, 'degrees other than 2, 2');
      await expect(5, true);
      // Already right: the last step opens as done.
      await click(next);
      await expect(6, true);
      assert.equal((await state()).h21, 73);
      await click(back);
      await expect(5, true);
      await click(back);
      await expect(4, false);
      await click(move, true);
      await expect(4, true);
      await click(type, true);
      await key('Home', 'Home', 36);
      await key('Enter', 'Enter', 13);
      await waitFor(async () => (await state()).asset?.type !== 'complete-intersection', 10000, 'another type');
      await click(next);
      await waitFor(async () => /Set Type to Complete intersection/.test((await frame()).text), 5000, 'changed type');
      await chooseCI();
      await slider(equations, 0);
      await expect(5, false);
      await slider(equations, 3);
      await expect(5, false);
      await slider(equations, 2);
      placement(await expect(5, true));
      assert.equal((await state()).h21, 2);
      await mathCopy(`${guide} > p[aria-live]`, 'Smooth intersection of two quadrics: h^{2,1} = 2. Press Next.', 1);
      await slider(equations, 1);
      await expect(5, false);
      await slider(equations, 2);
      await expect(5, true);
      await click(next);
      await expect(6, false);
      await click(back);
      await expect(5, true);
      assert.equal((await state()).asset.data.degrees, '2, 2');
      await click(next);
      await typeDegrees('2, 2, 2');
      await waitFor(async () => /Type two degrees/.test((await frame()).text), 5000, 'wrong list length hint');
      await typeDegrees('2, 2');
      await slider(degree(0), 3);
      await waitFor(async () => /Now Degree 2/.test((await frame()).text), 5000, 'cue for Degree 2');
      await expect(6, false);
      await slider(degree(1), 3);
      placement(await expect(6, true));
      const bicubic = await state();
      assert.equal(bicubic.asset.name, 'X_{3,3}');
      assert.equal(bicubic.h11, 1);
      assert.equal(bicubic.h21, 73);
      await mathCopy(`${guide} > p[aria-live]`, 'Smooth intersection of two cubics: h^{2,1} = 73 ✨ Keep dragging, or press Done.', 1);
      await slider(degree(1), 2);
      await expect(6, true); // Exploring after success never takes Done away.
      await typeDegrees('3,');
      await waitFor(async () => /Finish the Degrees list/.test((await frame()).text), 5000, 'unfinished list hint');
      await typeDegrees('3, 3');
      await expect(6, true);
      await click(next);
      await waitFor(async () => !(await frame()));
      assert.equal((await state()).h21, 73);
      assert.equal(await read(key => localStorage.getItem(key), preferencesKey), preferences);
    }
    async function walkthrough() {
      await navigate('?tutorial=hodge-ci&mode=result');
      await waitFor(() => read(() => !!document.querySelector('#workspace-tutorial-note button.btn')));
      splitLayout(await state());
      assert.equal((await state()).h21, 73);
      await mathCopy('#workspace-tutorial-note h2', 'A smooth intersection of two cubics in ℙ⁵ has h^{2,1} = 73. ✨', 2);
      await click('#workspace-tutorial-note button.btn');
      await expect(1, false);
      await click(dimension);
      await expect(1, false);
      await typeDimension('');
      await expect(1, false);
      assert.equal((await state()).h21, 73);
      await key('2', 'Digit2', 50, 0, '2');
      placement(await expect(1, true));
      await typeDimension('14');
      await waitFor(async () => /stops at dimension 12/.test((await frame()).text), 5000, 'no diamond hint');
      await typeDimension('3');
      assert.equal((await state()).h21, 73);
      await typeDegrees('2, 4');
      assert.equal((await state()).h21, 89, 'the Degrees list is editable');
      await slider(equations, 0);
      assert.equal((await state()).asset.data.degrees, '');
      await slider(equations, 2);
      await slider(degree(0), 3);
      await slider(degree(1), 3);
      placement(await expect(1, true));
      await typeDimension('');
      await click(next);
      await waitFor(async () => !(await frame()));
      assert.equal((await state()).h21, 73);
    }
    async function productParity() {
      await navigate();
      await create();
      await chooseCI();
      assert.equal((await state()).ambient, '3');
      await addHodge();
      assert.equal((await state()).sideTop, 'hodge');
      await click(move, true);
      splitLayout(await state());
      await slider(equations, 2);
      assert.equal((await state()).ambient, '5');
      await slider(degree(0), 3);
      await slider(degree(1), 3);
      assert.equal((await state()).h21, 73);
      for (const dim of [0, 1, 2, 10, 15, 16, 3]) {
        const start = Date.now();
        await typeDimension(String(dim));
        const current = await state();
        console.log(`Parity dimension ${dim}: model ${current.asset.data.dimension}, ambient ${current.ambient}, ${current.diamondCells} cells, ${Date.now() - start}ms`);
        if (dim <= 15) assert.equal(Number(current.asset.data.dimension), dim);
        else assert.equal(Number(current.asset.data.dimension), 15);
      }
      // The card head (and its arrow) is hidden in the main area, so put Input back through the API.
      await read(() => { const api = MathWorkspaceTutorialAPI;
        api.promoteSidePanel(api.panels().find(p => !p.closed && p.definition.id === 'variety-input')); });
      assert.equal((await state()).panel.location, 'side');
      // With Assets and an existing canvas visible, a move follows Open and replaces the non-Assets pane.
      const tile = `[data-asset-key="${(await state()).key}"]`;
      await reveal(tile);
      const p = await point(tile);
      for (let count = 1; count <= 2; count++) {
        await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p, button: 'left', buttons: 1, clickCount: count });
        await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p, button: 'left', buttons: 0, clickCount: count });
      }
      await waitFor(async () => (await state()).tabs.some(tab => tab.pane === 'secondary'));
      await click(move, true);
      splitLayout(await state());
    }
    async function monkey(seed) {
      await navigate('?tutorial=hodge-ci&mode=result');
      await waitFor(() => read(() => !!document.querySelector('#workspace-tutorial-note button.btn')));
      await click('#workspace-tutorial-note button.btn');
      let random = seed;
      const value = () => (random = (Math.imul(random, 1664525) + 1013904223) >>> 0) / 0x100000000;
      for (let i = 0; i < 60; i++) {
        const point = await read((x, y) => {
          const p = { x: x * innerWidth, y: y * innerHeight };
          return document.elementFromPoint(p.x, p.y)?.closest('#workspace-tutorial-guide') ? null : p;
        }, value(), value());
        if (point) await press(point);
        const current = await frame();
        assert(current, 'random workspace click must not exit');
        placement(current);
      }
      await slider(equations, 1);
      await expect(1, true);
      await click(next);
      await waitFor(async () => !(await frame()));
      console.log(`PASS Hodge tutorial monkey seed ${seed}`);
    }
    await navigate();
    await read((key, value) => localStorage.setItem(key, value), preferencesKey, preferences);
    if (seeds.length) {
      for (const seed of seeds) await monkey(seed);
    } else {
      await productParity();
      await read((key, value) => localStorage.setItem(key, value), preferencesKey, preferences);
      await guideFlow();
      await walkthrough();
      await client.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: true });
      await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      touch = true;
      await guideFlow();
      await walkthrough();
      console.log('PASS Hodge CI parity, guide, Back, repeat edits, result, mouse and touch walkthrough');
    }
    assert.deepEqual(errors, []);
  } finally {
    if (session) { session.client.close(); await stopBrowser(session.browser, session.profile); }
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

module.exports = { run };
if (require.main === module) run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

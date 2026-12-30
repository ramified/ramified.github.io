'use strict';

const assert = require('node:assert/strict');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, delay } = require('./math_workspace_drag_regression_test.js');

const expectedTerms = ['(5,1)', '(4,2)', '(4,1,1)', '(3,3)', '(3,2,1)'].sort()
  .map(partition => [partition, '×1']);

async function run() {
  const server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const workspace = '/math_workspace.html';
  const catalog = '/math_workspace_tutorials.html';
  const catalogReady = () => !!document.querySelector('#tutorial-map [data-tutorial="young-lr"]');
  const youngNode = '#tutorial-map [data-tutorial="young-lr"]';
  const cardLinks = '#tutorial-map-card .tutorial-map-actions a';
  const path = mode => `${workspace}?tutorial=young-lr&mode=${mode}`;
  const createPreferencesKey = 'math-workspace-create-preferences-v1';
  const createPreferences = '{"favorites":["young"],"recent":["young"],"hiddenRows":[]}';
  const note = '#workspace-tutorial-note';
  const guide = '#workspace-tutorial-guide';
  const nextButton = `${guide} .workspace-tutorial-actions button:nth-child(2)`;
  const detourText = 'Sneaky! 🕵️ We locked this menu before you got here — tap outside to back out.';
  const assetsView = '.workspace-assets-view';
  const assetsBackground = '[data-assets-content]';
  const tile = key => `[data-asset-key="${key}"]`;
  const exportTab = '[data-workspace-io-tab="export"]';
  const importTab = '[data-workspace-io-tab="import"]';
  let session, touch = false;
  try {
    session = await launchBrowser('about:blank');
    const { client } = session, errors = [];
    const read = (fn, ...args) => evaluate(client, `(${fn})(...${JSON.stringify(args)})`);
    await client.send('Runtime.enable');
    await client.send('Log.enable');
    await client.send('Page.enable');
    client.socket.addEventListener('message', event => {
      const { method, params } = JSON.parse(String(event.data));
      if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error') errors.push(params.args.map(arg => arg.value || arg.description).join(' '));
      if (method === 'Log.entryAdded' && params.entry.level === 'error'
        && params.entry.url?.startsWith(origin) && !params.entry.url.endsWith('/favicon.ico')) errors.push(params.entry.text);
    });

    async function navigate(relative, ready) {
      const previousDocument = await read(() => performance.timeOrigin);
      await client.send('Page.navigate', { url: origin + relative });
      await waitFor(async () => await read(() => performance.timeOrigin) !== previousDocument && await read(ready), 15000, relative);
    }

    async function target(selector, shadowSelector, panelType) {
      return read((selector, shadowSelector, panelType) => {
        const editor = [...(window.MathWorkspaceObjectPanels?.panels.values() || [])]
          .find(panel => (panel.id === panelType || panel.definition.id === panelType) && !panel.closed)?.propertyRenderer?.editor;
        const root = shadowSelector ? editor?.[shadowSelector] : document;
        return root?.querySelector(selector)?.getBoundingClientRect()?.toJSON();
      }, selector, shadowSelector, panelType);
    }

    // Web fonts load without blocking, so the layout can still shift between
    // measuring a target and pressing it. Click only once the target has
    // kept its position for two frames and is the element under its centre.
    async function settledTarget(selector, shadowSelector, panelType, fractions, label) {
      return read(async (selector, shadowSelector, panelType, fractions, label) => {
        await document.fonts?.ready;
        const editor = [...(window.MathWorkspaceObjectPanels?.panels.values() || [])]
          .find(panel => (panel.id === panelType || panel.definition.id === panelType) && !panel.closed)?.propertyRenderer?.editor;
        const root = shadowSelector ? editor?.[shadowSelector] : document;
        const element = label ? [...(root?.querySelectorAll(selector) || [])].find(control => control.textContent === label)
          : root?.querySelector(selector);
        if (!element) return null;
        const before = element.getBoundingClientRect();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const after = element.getBoundingClientRect();
        if (!after.width || !after.height || before.x !== after.x || before.y !== after.y
          || before.width !== after.width || before.height !== after.height) return null;
        const x = after.x + after.width * fractions[0], y = after.y + after.height * fractions[1];
        const hit = root.elementFromPoint(x, y);
        return hit && (hit === element || element.contains(hit)) ? { x, y } : null;
      }, selector, shadowSelector, panelType, fractions, label);
    }

    async function click(selector, { button = 'left', modifiers = 0, shadow, panel, scroll = false,
      count = 1, fractions = [0.5, 0.5], hold = 0, label } = {}) {
      if (scroll) await read(selector => document.querySelector(selector)?.scrollIntoView({ block: 'center' }), selector);
      const point = await waitFor(() => settledTarget(selector, shadow, panel, fractions, label), 5000, `stable click target ${selector}`)
        .catch(() => null);
      assert(point, `Missing click target ${selector}`);
      if (touch) {
        assert.equal(button, 'left');
        assert.equal(modifiers, 0);
        for (let i = 0; i < count; i++) {
          await dispatchTouch('touchStart', point);
          if (hold) await new Promise(resolve => setTimeout(resolve, hold));
          await dispatchTouch('touchEnd');
        }
      } else {
        await pointer(point.x, point.y, button, modifiers, count);
      }
    }

    const dispatchTouch = (type, point) => client.send('Input.dispatchTouchEvent', {
      type, touchPoints: point ? [{ ...point, id: 1 }] : []
    });

    async function pointer(x, y, button = 'left', modifiers = 0, count = 1) {
      await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, modifiers });
      for (let clickCount = 1; clickCount <= count; clickCount++) {
        await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: button === 'right' ? 2 : 1, modifiers, clickCount });
        await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, modifiers, clickCount });
      }
    }

    async function key(key, code, windowsVirtualKeyCode, modifiers = 0, text) {
      const fields = { key, code, windowsVirtualKeyCode, modifiers };
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', ...fields, ...(text ? { text } : {}) });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...fields });
    }

    const skipStep = () => key('ArrowRight', 'ArrowRight', 39, 9); // Alt+Shift

    async function cue(step, message, selector, shadow, panel, adjacent = false) {
      let observed;
      await waitFor(async () => {
        const frame = await read(() => {
          const bar = document.querySelector('#workspace-tutorial-guide');
          const ring = document.querySelector('#workspace-tutorial-ring');
          return bar && ring && { step: bar.dataset.step === 'tip' ? 'tip' : Number(bar.dataset.step), text: bar.querySelector('[aria-live]').textContent,
            ring: ring.hidden ? null : ring.getBoundingClientRect().toJSON(), bar: bar.getBoundingClientRect().toJSON(),
            pointerEvents: getComputedStyle(ring).pointerEvents,
            dim: getComputedStyle(document.querySelector('.workspace-tutorial-dim > rect')).fill,
            transition: getComputedStyle(ring).transitionProperty,
            side: bar.dataset.side, arrow: getComputedStyle(bar, '::before').content,
            tabs: document.querySelector('#workspace-canvas-tabs')?.getBoundingClientRect().toJSON() };
        });
        observed = { frame };
        if (!frame || frame.step !== step || !message.test(frame.text) || !frame.ring) return false;
        const rect = await target(selector, shadow, panel);
        observed.rect = rect;
        if (!rect || frame.ring.left < rect.left - 4 || frame.ring.top < rect.top - 4
          || frame.ring.right > rect.right + 4 || frame.ring.bottom > rect.bottom + 4) return false;
        assert.equal(frame.pointerEvents, 'none');
        assert.match(frame.dim, /rgba\(0, 0, 0, 0\.45\)/);
        assert.equal(frame.transition, 'none');
        const { bar, ring } = frame;
        if (frame.tabs?.height && overlaps(bar, frame.tabs)) return false;
        if (selector === nextButton) {
          return ring.left <= rect.left && ring.right >= rect.right && ring.top <= rect.top && ring.bottom >= rect.bottom;
        }
        if (adjacent) {
          const gap = Math.max(ring.top - bar.bottom, bar.top - ring.bottom, ring.left - bar.right, bar.left - ring.right);
          return gap >= 0 && gap <= 24 && !!frame.side && frame.arrow === '""';
        }
        return bar.right <= ring.left || bar.left >= ring.right || bar.bottom <= ring.top || bar.top >= ring.bottom;
      }, 10000, `guide step ${step}, ${message}, ring at ${selector}`).catch(error => {
        throw new Error(`${error.message}\nObserved: ${JSON.stringify(observed)}`);
      });
    }

    const tutorialUI = () => read(() => !!document.querySelector(
      '#workspace-tutorial-guide, #workspace-tutorial-ring, #workspace-tutorial-note, body[data-tutorial-guide]'));
    const tutorialStorageKeys = () => read(() => Object.keys(sessionStorage)
      .filter(key => key.startsWith('math-workspace-tutorial')));
    const workspaceLayout = () => read(() => {
      const panes = document.querySelector('#workspace-canvas-panes');
      return {
        split: panes.dataset.split,
        tabs: [...document.querySelectorAll('[data-canvas-tab]')]
          .map(tab => [tab.dataset.canvasTab, tab.dataset.shownIn, tab.ariaCurrent]),
        panels: MathWorkspaceTutorialAPI.panels().map(({ id, closed, location }) => ({ id, closed, location })),
        side: [...document.querySelector('#workspace-cards').children].map(node => [node.id, node.className, node.hidden]),
        ioTab: document.querySelector('[data-workspace-io-tab][aria-selected="true"]')?.dataset.workspaceIoTab
      };
    });
    const workspaceCheckpoint = () => read(() => {
      const { workspace, multiple, pickerOpen } = MathWorkspaceTutorialAPI.captureWorkspace();
      const { assets, tabs, panes, split, focusedPane } = workspace.workspace;
      return {
        assets: workspace.assets.map(({ kind, id, name, data }) => ({ kind, id, name, rows: data.rows })),
        panels: workspace.panels.map(({ id, type, location, computation }) =>
          [id, type, location, computation?.refs, computation?.status]),
        selected: assets.selected, anchor: assets.anchor, tabs, panes, split, focusedPane, multiple, pickerOpen
      };
    });

    async function result({ guided = false, walked = false, rows = [[3, 1], [2]], terms = expectedTerms } = {}) {
      const quiet = guided || walked;
      await waitFor(async () => quiet ? !await tutorialUI()
        : read(() => !!document.querySelector('.workspace-tutorial-equation')), 15000, 'tutorial result');
      const result = await read(() => {
        const api = MathWorkspaceTutorialAPI, assets = api.snapshot().assets;
        const panel = api.panels().find(panel => panel.definition.id === 'lr' && !panel.closed);
        const { refs, status } = panel.computation;
        const editor = panel.propertyRenderer.editor;
        const root = editor.inspectorShadow;
        const bound = role => assets.find(asset => api.assetKey(asset) === refs[role]);
        const output = root.querySelector('#schur-out').getBoundingClientRect();
        const compute = root.querySelector('#compute-schur').getBoundingClientRect();
        const note = document.querySelector('#workspace-tutorial-note')?.getBoundingClientRect();
        const inView = note && output.top >= 0 && output.bottom <= innerHeight && compute.bottom <= output.top
          && (output.bottom <= note.top || output.right <= note.left || output.left >= note.right);
        return {
          rows: ['lambda', 'mu'].map(role => bound(role).data.rows), names: ['lambda', 'mu'].map(role => bound(role).name),
          terms: [...root.querySelectorAll('#schur-out .decomp-row')].map(row => [
            row.querySelector('.decomp-label').textContent.replace(/\s/g, ''), row.querySelector('.decomp-mult').textContent
          ]).sort((a, b) => a[0] < b[0] ? -1 : 1),
          lieAssets: assets.filter(asset => asset.kind === 'lie').length,
          lieRef: refs.lie || '',
          lieHidden: !panel.node.querySelector('[data-object-reference="lie"]').checkVisibility(),
          status, fixed: root.querySelector('#fixed-rank-mode').checked,
          nativeModeRowHidden: !root.querySelector('#fixed-rank-mode').closest('label').checkVisibility(),
          fixedRank: panel.computation.settings.fixedRank,
          targetCollapsed: panel.references.querySelector('[aria-label="Add Target ν"]')?.checkVisibility(),
          equation: document.querySelector('.workspace-tutorial-equation')?.innerHTML,
          outputEquation: root.querySelector('#schur-out .decomp-formula').innerHTML,
          inView, search: location.search, hash: location.hash,
          split: document.querySelector('#workspace-canvas-panes').dataset.split,
          tabs: [...document.querySelectorAll('[data-canvas-tab]')].map(tab => tab.textContent),
          panes: [...document.querySelectorAll('[data-pane]')].map(pane => {
            const view = api.panels().find(view => view.definition.id === 'young-view' && pane.contains(view.node));
            const asset = assets.find(asset => api.assetKey(asset) === view?.computation.refs.lambda);
            return asset && { name: asset.name, rows: asset.data.rows, rendered: view.node.checkVisibility() && !!view.propertyRenderer };
          }),
          side: [...document.querySelector('#workspace-cards').children].filter(node => node.checkVisibility()).map(node => node.dataset.panelType || node.id),
          unboundInputs: api.panels().filter(item => item.definition.input && !item.assetKey && item.node.checkVisibility()).length
        };
      });
      assert.deepEqual(result.rows, rows);
      assert.deepEqual(result.terms, terms);
      assert.equal(result.lieAssets, 0);
      assert.equal(result.lieRef, '');
      assert.equal(result.lieHidden, true);
      assert.equal(result.status, 'current');
      assert.equal(result.fixed, false);
      assert.equal(result.nativeModeRowHidden, true, 'the long rank-mode hint is gone');
      assert.equal(result.fixedRank, false);
      assert.equal(result.targetCollapsed, true);
      if (!quiet) assert.equal(result.inView, true, 'the terms are visible below Compute and clear of the note');
      if (!guided) {
        assert.equal(result.split, 'true');
        assert.equal(result.tabs.length, 3);
        assert.equal(result.tabs[0], 'Assets');
        assert(result.tabs.slice(1).every(tab => / · Young diagram$/.test(tab)));
        assert.deepEqual(result.panes, result.names.map((name, i) => ({ name, rows: result.rows[i], rendered: true })));
        assert.deepEqual(result.side, ['lr', 'workspace-io-card']);
      }
      assert.equal(result.unboundInputs, 0);
      if (!quiet) assert.equal(result.equation, result.outputEquation);
      assert.deepEqual(await read(() => [...document.querySelectorAll('#workspace-tutorial-note button, #workspace-tutorial-note a')]
        .map(control => [control.textContent, control.getAttribute('aria-label')])),
      quiet ? [] : [['×', 'Close tutorial'], ['Show me how', null]]);
      return result;
    }

    async function skipResult() {
      await click(`${note} button.btn:not(.btn-ghost)`);
      for (let step = 1; step <= 2; step++) {
        await waitFor(() => read((guide, step) => document.querySelector(guide)?.dataset.step === String(step), guide, step),
          10000, `result step ${step}`);
        await skipStep();
      }
    }

    await navigate(catalog, catalogReady);
    await click(youngNode, { scroll: true });
    assert.deepEqual(await read(selector => [...document.querySelectorAll(selector)]
      .map(link => [link.textContent, link.getAttribute('href'), link.target]), cardLinks), [
      ['Show me the result', path('result').slice(1), ''], ['Guide me', path('guide').slice(1), '']
    ]);
    assert.equal(await read(() => document.querySelector('#workspace-tutorials-back').getAttribute('href')), 'math_workspace.html');
    assert.deepEqual(errors, [], 'catalog console');
    const workspaceMarkup = await (await fetch(origin + workspace)).text();
    assert.match(workspaceMarkup, /<a id="workspace-tutorials-link"[^>]+href="math_workspace_tutorials\.html" target="_blank" rel="noopener">Tutorials<\/a>/);

    // Seed ordinary assets before the runner starts on the actual deep link.
    const seed = await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      Object.defineProperty(window, 'MathWorkspaceTutorialAPI', { configurable: true, set(api) {
        Object.defineProperty(window, 'MathWorkspaceTutorialAPI', { value: api, configurable: true });
        const user = api.create('young', 'Mine', { rows: [1] });
        api.create('young', 'μ', { rows: [4] });
        api.openPanel('young-input');
        api.openPanel('young-view', api.assetKey(user), 'main');
        api.openPanel('statistics', api.assetKey(user));
        const variety = MathWorkspaceAssetsTest.createObjectAsset('variety');
        api.openPanel('variety-input', api.assetKey(variety));
      }});` });
    await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate(`${path('result')}&source=test#test`, () => !!document.querySelector('#workspace-tutorial-note'));
    assert(await read(() => document.querySelector('#workspace-tutorial-note').getBoundingClientRect().right <= innerWidth));
    await skipResult();
    const skippedTerms = ['(6,1)', '(5,2)', '(5,1,1)', '(4,3)', '(4,2,1)'].sort().map(partition => [partition, '×1']);
    const output = await result({ walked: true, rows: [[4, 1], [2]], terms: skippedTerms });
    assert.deepEqual(output.names, ['\\lambda', '\\mu']);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets.map(asset => asset.name)), output.names);
    assert.deepEqual((await workspaceLayout()).panels.map(panel => panel.closed), [false, false, false]);
    assert.equal(output.search, '?source=test');
    assert.equal(output.hash, '#test');
    assert.deepEqual(await read(() => [document.querySelector('#workspace-tutorials-link').textContent,
      document.querySelector('#workspace-tutorials-link').getAttribute('href'), document.querySelector('#workspace-tutorials-link').target,
      window.innerWidth]), ['Tutorials', catalog.slice(1), '_blank', 390]);
    assert(await read(() => !MathWorkspaceObjectPanels.exportText('workspace').includes('workspace-tutorial')));
    assert.deepEqual(await tutorialStorageKeys(), []);
    await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seed.identifier });
    await client.send('Emulation.clearDeviceMetricsOverride');
    await read(() => MathWorkspaceTutorials.start('young-lr', 'result'));
    await result();
    const previousDocument = await read(() => performance.timeOrigin);
    await client.send('Page.reload');
    await waitFor(async () => await read(() => performance.timeOrigin) !== previousDocument
      && await read(() => !!window.MathWorkspaceTutorialAPI));
    const idle = await read(() => ({
      assets: MathWorkspaceTutorialAPI.snapshot().assets.length,
      panels: MathWorkspaceTutorialAPI.panels().length,
      tutorialUI: !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring, #workspace-tutorial-note'),
      doubleYoung: !!MathWorkspaceNativeEditors.factories['double-young']
    }));
    assert.deepEqual(idle, { assets: 0, panels: 0, tutorialUI: false, doubleYoung: false });
    assert.deepEqual(await tutorialStorageKeys(), []);

    const youngChoice = '#workspace-create-dialog [data-create-group] [data-create-kind="young"]';
    const typeGrid = '#workspace-create-dialog[open] .workspace-create-results';
    const diagramCanvas = '#yd-canvas';
    const canvasPanes = '#workspace-canvas-panes';
    const lr = '#workspace-card-options > label:has(input[data-panel-type="lr"])';
    const computeButton = '#compute-schur';
    const computeArea = '.card-body:has(#schur-out)';
    const guideRects = () => read(guide => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
      return { bar: rect(guide), ring: rect('#workspace-tutorial-ring'), pane: rect('#workspace-canvas-panes') };
    }, guide);
    // Compare against the canvas panes: a page scroll caused by the LR panel is not tutorial movement.
    const samePosition = (before, after, pane = [0, 0]) => ['left', 'top', 'right', 'bottom']
      .every(edge => Math.abs(before[edge] - after[edge] - (edge === 'left' || edge === 'right' ? pane[0] : pane[1])) <= 1);
    const paneShift = (before, after) => [before.pane.left - after.pane.left, before.pane.top - after.pane.top];
    const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    function unmasked(selector, shadow, panel) {
      return read((selector, shadow, type) => {
        const editor = MathWorkspaceTutorialAPI.panels().find(panel => panel.definition.id === type)?.propertyRenderer?.editor;
        const bounds = (shadow ? editor[shadow] : document).querySelector(selector).getBoundingClientRect();
        const left = Math.max(bounds.left, 0), top = Math.max(bounds.top, 0);
        const right = Math.min(bounds.right, innerWidth), bottom = Math.min(bounds.bottom, innerHeight);
        return right > left && bottom > top && [...document.querySelectorAll('#workspace-tutorial-mask rect[fill="black"]')].some(hole => {
          const x = hole.x.baseVal.value, y = hole.y.baseVal.value;
          return x <= left + 1 && y <= top + 1 && x + hole.width.baseVal.value >= right - 1
            && y + hole.height.baseVal.value >= bottom - 1;
        });
      }, selector, shadow, panel);
    }
    const pickerClosed = () => read(() => document.querySelector('#workspace-card-picker').hidden);
    const diagramKeys = () => read(() => MathWorkspaceTutorialAPI.snapshot().assets
      .filter(asset => asset.kind === 'young').map(MathWorkspaceTutorialAPI.assetKey));
    const diagramRows = key => read(key => MathWorkspaceTutorialAPI.snapshot().assets
      .find(asset => MathWorkspaceTutorialAPI.assetKey(asset) === key).data.rows, key);

    // MathJax typesets the whole page once it loads and shifts layout; wait for that before clicking page chrome.
    const mathSettled = () => waitFor(() => read(async () => { if (!window.MathJax?.startup?.promise) return false; await window.MathJax.startup.promise; return true; }), 10000, 'MathJax settled');

    async function guideAction(label) {
      await click(`${guide} button`, { label });
    }

    async function checkCreateOverlay() {
      for (const width of [1400, 1140]) {
        await client.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await navigate(workspace, () => !!window.MathWorkspaceTutorialAPI);
        const opener = '[data-assets-create]';
        await click(opener);
        await waitFor(() => target(typeGrid), 5000, 'ordinary create dialog');
        const original = await target(typeGrid);
        await key('Escape', 'Escape', 27);
        await waitFor(async () => !(await target(typeGrid)));
        await read(() => MathWorkspaceTutorials.start('young-lr', 'guide'));
        await cue(1, /Click New object/, assetsView);
        await click(opener);
        await waitFor(() => read(() => document.querySelector('#workspace-create-dialog[open]')
          ?.contains(document.getElementById('workspace-tutorial-guide'))), 5000, 'guide in modal top layer');
        assert.deepEqual(await target(typeGrid), original, `the ${width}×900 type grid keeps its bounds`);
        assert(!overlaps(await target(guide), original), `the ${width}×900 guide clears the grid and its scrollbar`);
        await guideAction('×');
      }
      await client.send('Emulation.clearDeviceMetricsOverride');
    }

    async function undo(step, checkpoint, done) {
      await guideAction('‹ Back');
      await waitForNext(step, !done);
      assert.deepEqual(await workspaceCheckpoint(), checkpoint, `Back restores the checkpoint for step ${step}`);
    }

    async function assertGuideBar(step, total, primary = 'Next') {
      const bar = await read(guide => {
        const element = document.querySelector(guide);
        const instruction = element.querySelector('[aria-live]');
        const text = document.createRange();
        text.selectNodeContents(instruction);
        const buttons = [...element.querySelectorAll('button')];
        return {
          progress: element.querySelector('.workspace-tutorial-counter').textContent,
          instructionHeight: text.getBoundingClientRect().height,
          lineHeight: parseFloat(getComputedStyle(instruction).lineHeight),
          buttons: buttons.map(button => button.textContent),
          visibleButtons: buttons.filter(button => button.checkVisibility()).map(button => button.textContent),
          closeLabel: buttons[0].getAttribute('aria-label')
        };
      }, guide);
      assert.equal(bar.progress, step === 'tip' ? 'Tip' : `${step}/${total}`);
      assert(bar.instructionHeight > 0 && bar.instructionHeight <= 1.6 * bar.lineHeight, 'instruction fits on one line');
      assert.deepEqual(bar.buttons, ['×', '‹ Back', primary]);
      assert.deepEqual(bar.visibleButtons, step === 1 ? ['×', primary] : ['×', '‹ Back', primary]);
      assert.equal(bar.closeLabel, 'Close tutorial');
    }

    const guideProgress = () => read((guide, next) => {
      const bar = document.querySelector(guide);
      return bar && [Number(bar.dataset.step), document.querySelector(next).getAttribute('aria-disabled') === 'true',
        bar.querySelector('[aria-live]').textContent];
    }, guide, nextButton);

    async function waitForNext(step, disabled, doneText = /^Nice.*press Next/i) {
      await waitFor(async () => {
        const progress = await guideProgress();
        return progress?.[0] === step && progress[1] === disabled
          && (disabled || doneText.test(progress[2]));
      }, 5000, `step ${step} with primary action ${disabled ? 'disabled' : 'enabled'}`);
    }

    async function nextStep(step, viaKeyboard = false) {
      await waitForNext(step, false);
      if (viaKeyboard) {
        await read(next => document.querySelector(next).focus({ preventScroll: true }), nextButton);
        await key('Enter', 'Enter', 13, 0, '\r');
      } else {
        await click(nextButton);
      }
    }

    const menuButton = '#workspace-assets-context-menu[data-tutorial-menu]:not([hidden]) > button';
    const openAssetItem = `${menuButton}:first-child`;
    const newAssetItem = `${menuButton}:first-of-type`;
    const tab = panel => `[data-canvas-tab="${panel}"]`;
    const rightClickAssets = () => click(assetsBackground, { button: 'right', fractions: [0.5, 0.8] });
    const noCreateLayer = () => read(() => !document.querySelector(
      '#workspace-assets-context-menu:not([hidden]), #workspace-create-dialog[open]'));
    const escape = () => key('Escape', 'Escape', 27);

    const createGeometry = () => read(guide => ({
      bar: document.querySelector(guide).getBoundingClientRect().toJSON(),
      rings: [...document.querySelectorAll('.workspace-tutorial-ring:not([hidden])')]
        .map(ring => ring.getBoundingClientRect().toJSON()),
      holes: [...document.querySelectorAll('#workspace-tutorial-mask rect[fill="black"]')]
        .map(hole => ['x', 'y', 'width', 'height'].map(attribute => Number(hole.getAttribute(attribute))))
    }), guide);

    async function assertAboveSpotlight(selector, action) {
      assert.deepEqual(await read((selector, action) => {
        const surface = document.querySelector(selector);
        const rect = surface.getBoundingClientRect();
        const layers = document.querySelectorAll('.workspace-tutorial-dim, .workspace-tutorial-ring:not([hidden])');
        const zIndex = node => Number(getComputedStyle(node).zIndex);
        const target = action && document.querySelector(action);
        return {
          cornerHit: surface.contains(document.elementFromPoint(rect.left + 5, rect.top + 5)),
          // The mask and rings are pointer-transparent, so hit-testing alone cannot catch reversed paint order.
          aboveSpotlight: [...layers].every(layer => zIndex(surface) > zIndex(layer)),
          actionOutlined: !action || surface.contains(target) && target.hasAttribute('data-tutorial-target')
            && getComputedStyle(target).outlineStyle === 'solid'
        };
      }, selector, action), { cornerHit: true, aboveSpotlight: true, actionOutlined: true },
      `${selector} is above the spotlight and keeps its action cue visible`);
    }

    async function checkCompletedCreate(step, { beforeCreate, newObjectRect }) {
      await cue(step, /^Nice.*press Next/i, assetsView);
      assert(await unmasked(assetsView), `step ${step} keeps all of Assets lit`);
      assert.equal(await read(next => document.querySelector(next).hasAttribute('data-tutorial-target'), nextButton), true);
      const progress = await guideProgress();
      const done = await createGeometry();
      const { bar, rings, holes } = beforeCreate;
      const plus = '[data-workspace-add-tab]';
      const firstAssetsOutline = step === 3 ? 1 : 0;
      assert.deepEqual(done, { bar, rings: rings.slice(firstAssetsOutline), holes: holes.slice(firstAssetsOutline) },
        `step ${step} keeps the guide bar and Assets spotlight on completion`);
      if (step === 3) assert(!(await unmasked(plus)), 'the + spotlight disappears after μ is created');
      const assetState = () => read(() => ({
        assets: MathWorkspaceTutorialAPI.snapshot().assets, selected: MathWorkspaceTutorialAPI.selected()
      }));
      const created = await assetState();
      if (newObjectRect) {
        assert(!(await target('[data-assets-create]')), 'the empty-state New object button is gone');
        await pointer(newObjectRect.x + newObjectRect.width / 2, newObjectRect.y + newObjectRect.height / 2);
        assert.equal(await blockedHint(), 'Press Next to continue.');
        assert(await noCreateLayer(), 'the former New object hit area cannot reopen creation');
      }
      await click(plus);
      assert.equal(await blockedHint(), 'Press Next to continue.');
      assert(await noCreateLayer(), `step ${step} blocks + after creation`);

      const lockedMenu = '#workspace-assets-context-menu[data-tutorial-menu="locked"]:not([hidden])';
      async function openDetour() {
        await rightClickAssets();
        await waitFor(async () => (await guideProgress())?.[2] === detourText, 5000, 'locked menu copy');
        assert.deepEqual(await guideProgress(), [step, false, detourText]);
        assert.deepEqual(await createGeometry(), done, `step ${step} keeps the guide and spotlight with the menu open`);
        await assertAboveSpotlight(lockedMenu);
        assert.equal(await read(selector => {
          const buttons = [...document.querySelectorAll(`${selector} button`)];
          return buttons.length > 4 && buttons.every(button => button.disabled);
        }, lockedMenu), true, 'all visible and nested actions are disabled');
        assert.deepEqual(await read(selector => [...document.querySelectorAll(`${selector} .workspace-assets-menu-arrow`)]
          .map(arrow => {
            const label = getComputedStyle(arrow.parentElement);
            const style = getComputedStyle(arrow);
            return [arrow.parentElement.firstChild.textContent, style.color === label.color, style.opacity];
          }), lockedMenu), [['View', true, '1'], ['Sort by', true, '1']], 'disabled arrows inherit the disabled label colour');
      }
      async function checkDismissed() {
        await waitFor(noCreateLayer, 5000, 'only the menu closes');
        await waitForNext(step, false);
        assert.deepEqual(await guideProgress(), progress);
        assert.deepEqual(await createGeometry(), done, `step ${step} keeps the guide and spotlight after dismissal`);
        assert.deepEqual(await assetState(), created);
      }
      await openDetour();
      const newItem = await read(selector => [...document.querySelectorAll(`${selector} > button`)]
        .find(button => button.textContent === 'New…').getBoundingClientRect().toJSON(), lockedMenu);
      await pointer(newItem.x + newItem.width / 2, newItem.y + newItem.height / 2);
      assert(await target(lockedMenu), 'clicking a disabled item leaves the menu open');
      assert.equal(await read(() => !!document.querySelector('#workspace-create-dialog[open]')), false);
      assert.deepEqual(await assetState(), created);

      const outside = await settledTarget(plus, undefined, undefined, [0.5, 0.5]);
      assert(outside, 'the outside press can reach +');
      if (step === 1) {
        await dispatchTouch('touchStart', outside);
        await dispatchTouch('touchEnd');
      } else {
        await pointer(outside.x, outside.y);
      }
      await checkDismissed();
      await openDetour();
      await escape();
      await checkDismissed();
      await openDetour();
      await click(nextButton);
      await waitFor(async () => (await guideProgress())?.[0] === step + 1, 5000, 'Next advances from the locked menu');
      assert(await noCreateLayer());
      assert.deepEqual(await assetState(), created);
    }

    async function create(step, viaContext = false) {
      const first = step === 1;
      const opener = first ? '[data-assets-create]' : '[data-workspace-add-tab]';
      const alternative = touch ? 'long-press' : 'right-click';
      await cue(step, first ? /^(Click|Tap) New object.*choose Young for λ\.$/
        : new RegExp(`^(Click|Tap) \\+ next to the tabs, or ${alternative} empty space in Assets, to create μ\\.$`),
        first ? assetsView : opener);
      // The modal has its own cue. Compare the workspace at its last cue before opening the create path.
      const beforeCreate = await createGeometry();
      const newObjectRect = first ? await target(opener) : undefined;
      if (!first) {
        assert.equal(await read(() => document.querySelectorAll('#workspace-tutorial-mask rect[fill="black"]').length), 2);
        assert.equal(await read(opener => [document.querySelector(opener), document.querySelector('[data-assets-content]')]
          .every((node, index) => {
            const rect = node.getBoundingClientRect();
            const bar = document.querySelector('#workspace-tutorial-guide').getBoundingClientRect();
            const x = (rect.left + rect.right) / 2, y = rect.top + rect.height * (index ? 0.8 : 0.5);
            return node.contains(document.elementFromPoint(x, y))
              && (bar.right <= rect.left || bar.left >= rect.right || bar.top >= rect.bottom || bar.bottom <= rect.top);
          }), opener), true, 'both highlighted paths remain uncovered and hit-testable');
      }
      if (viaContext) {
        await click('[data-assets-content]', { ...(touch ? { hold: 650 } : { button: 'right' }), fractions: [0.5, 0.8] });
        await cue(step, /^(Click|Tap) New, then choose Young for μ\.$/, newAssetItem);
        assert.equal(await blockedHint(), '');
        await click(newAssetItem);
      } else {
        await click(opener);
      }
      if (!first && !viaContext) {
        const menuItem = `${menuButton}:nth-of-type(2)`;
        await cue(step, /^(Click|Tap) New object, then choose Young for μ\.$/, menuItem);
        await click(menuItem);
      }
      await cue(step, first ? /^Now choose Young for λ\.$/ : /^Now choose Young for μ\.$/, youngChoice);
      assert.equal(await read(() => {
        const shortcuts = [...document.querySelectorAll('#workspace-create-dialog[open] [data-create-shortcuts]')];
        return shortcuts.length > 0 && shortcuts.every(row => !row.checkVisibility());
      }), true, 'saved shortcut rows exist but are hidden in the create dialog');
      assert.equal(await read((guide, youngChoice) => {
        const bar = document.querySelector(guide).getBoundingClientRect();
        const tile = document.querySelector(youngChoice).closest('.workspace-create-tile').getBoundingClientRect();
        return bar.right <= tile.left || bar.left >= tile.right || bar.bottom <= tile.top || bar.top >= tile.bottom;
      }, guide, youngChoice), true, 'the bar leaves the highlighted grid tile uncovered');
      assert(!overlaps((await guideRects()).bar, await target('#workspace-create-dialog .workspace-create-results')),
        'the bar leaves the full type grid uncovered');
      await click(youngChoice);
      await waitForNext(step, false);
      const resultTile = await target(tile((await diagramKeys())[first ? 0 : 1]));
      assert(resultTile && !overlaps((await guideRects()).bar, resultTile), 'the new tile stays outside the bar');
      return { beforeCreate, newObjectRect };
    }

    async function openDraw(step, assetKey, via = 'double') {
      const openText = touch ? /Double-tap/ : /Double-click/;
      const selector = tile(assetKey);
      await cue(step, openText, selector);
      if (via === 'context') {
        const before = await read(() => ({
          assets: MathWorkspaceTutorialAPI.snapshot().assets, panels: MathWorkspaceTutorialAPI.panels().map(panel => panel.id)
        }));
        await click(selector, touch ? { hold: 650 } : { button: 'right' });
        await cue(step, /^Choose Open\.$/, openAssetItem);
        assert.equal(await blockedHint(), '', 'opening a valid menu does not trigger a blocked hint');
        await assertAboveSpotlight('#workspace-assets-context-menu', openAssetItem);
        for (const label of ['Modify', 'Rename', 'Delete']) {
          await click(menuButton, { label });
          assert.equal(await blockedHint(), 'Try the highlighted spot.');
          assert.deepEqual(await read(() => ({
            assets: MathWorkspaceTutorialAPI.snapshot().assets, panels: MathWorkspaceTutorialAPI.panels().map(panel => panel.id)
          })), before, `${label} is blocked before activating`);
          assert.equal(await read(() => !!document.querySelector('.workspace-asset-rename, #workspace-assets-delete-dialog[open]')), false);
        }
        await click(openAssetItem);
      } else if (via === 'enter') {
        await click(selector);
        assert.equal(await read(selector => document.activeElement.matches(selector), selector), true);
        await key('Enter', 'Enter', 13, 0, '\r');
      } else {
        await click(selector, { count: 2 });
      }
      const panel = await waitFor(() => read(assetKey => MathWorkspaceTutorialAPI.panels()
        .find(item => item.definition.id === 'young-view' && item.computation.refs.lambda === assetKey)?.id, assetKey));
      await cue(step, /(?:Click|Tap) cells to draw/, diagramCanvas, 'shadow', panel);
      for (const control of [diagramCanvas, '#grid-rows', '#grid-cols']) {
        assert(!overlaps((await guideRects()).bar, await target(control, 'shadow', panel)), `${control} stays outside the bar`);
      }
      return panel;
    }

    async function clickCell(panel, row, col) {
      const [rows, cols] = await read(panel => {
        const { shadow } = MathWorkspaceObjectPanels.panels.get(panel).propertyRenderer.editor;
        return ['grid-rows', 'grid-cols'].map(id => Number(shadow.getElementById(id).value));
      }, panel);
      assert(rows >= row && cols >= col, 'the requested cell is inside the diagram grid');
      await click(diagramCanvas, { shadow: 'shadow', panel, fractions: [(col - 0.5) / cols, (row - 0.5) / rows] });
    }

    async function splitTip(lambdaView, muView, useTip) {
      const lambda = tab(lambdaView), mu = tab(muView);
      const positions = () => read((lambda, mu) => [lambda, mu].map(tab => document.querySelector(tab).dataset.shownIn || ''),
        lambda, mu);
      await cue('tip', /^Drag the λ tab onto the left pane to see both shapes beside the result\.$/, lambda);
      const equation = await resultEquation();
      assert.equal(await computationStatus(), 'current', 'the tip starts with a computed result');
      await waitFor(() => unmasked('#workspace-canvas-pane-primary'), 5000, 'unmasked left drop pane in the tip');
      await waitFor(() => unmasked('#schur-out', 'inspectorShadow', 'lr'), 5000, 'unmasked LR result in the tip');
      if (useTip) {
        assert.deepEqual(await positions(), ['', 'secondary']);
      }
      if (useTip === 'click') {
        // A plain tab click shows the tab in the focused pane, the same as outside
        // the tutorial (see the normal-tab check). The user last worked in Assets,
        // so λ lands on the left and the tip is done without a drag.
        await click(lambda);
        await cue('tip', /^Nice — both at once!$/, lambda);
        assert.deepEqual(await positions(), ['primary', 'secondary'], 'a plain click shows λ in the focused left pane');
        assert.equal(await resultEquation(), equation, 'clicking the tab preserves the equation');
      } else if (useTip) {
        if (useTip === 'loop') {
          // Skipping selection in Assets leaves the right pane focused after drawing μ.
          assert.equal((await workspaceCheckpoint()).focusedPane, 'secondary');
          for (const [tab, message] of [
            [lambda, /^Drag the μ tab onto the left pane to see both shapes beside the result\.$/],
            [mu, /^Don't click it: drag the λ tab onto the left pane\.$/],
            [lambda, /^Don't click it: drag the μ tab onto the left pane\.$/],
            [mu, /^Click, click, click… 🙃 Drag the λ tab onto the left pane\.$/]
          ]) {
            await delay(550);
            await click(tab);
            await cue('tip', message, tab === lambda ? mu : lambda);
            assert.deepEqual(await positions(), tab === lambda ? ['secondary', ''] : ['', 'secondary']);
          }
        }
        const start = await waitFor(() => settledTarget(lambda, undefined, undefined, [0.5, 0.5]));
        const end = await read(() => {
          const pane = document.querySelector('#workspace-canvas-pane-primary');
          const { left, right, top, bottom } = pane.getBoundingClientRect();
          const x = (Math.max(0, left) + Math.min(right, innerWidth)) / 2;
          const visibleTop = Math.max(0, top), visibleBottom = Math.min(bottom, innerHeight);
          return [0.5, 0.25, 0.75].map(fraction => ({ x, y: visibleTop + (visibleBottom - visibleTop) * fraction }))
            .find(({ x, y }) => pane.contains(document.elementFromPoint(x, y))) || null;
        });
        assert(end, 'the left pane has a visible drop point');
        if (touch) {
          await dispatchTouch('touchStart', start);
          await dispatchTouch('touchMove', { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 });
          await dispatchTouch('touchMove', end);
          await dispatchTouch('touchEnd');
        } else {
          await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...start, button: 'left', buttons: 1, clickCount: 1 });
          await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...end, button: 'left', buttons: 1 });
          await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...end, button: 'left', buttons: 0, clickCount: 1 });
        }
        await cue('tip', /^Nice — both at once!$/, lambda);
        assert.deepEqual(await positions(), ['primary', 'secondary']);
        assert.equal(await computationStatus(), 'current', 'dragging the tab keeps the LR result current');
        assert.equal(await resultEquation(), equation, 'dragging the tab preserves the equation');
      }
      if (useTip !== 'loop') await finishGuide();
    }

    async function selectOperands(lambda, mu) {
      await cue(5, /^(Click|Tap) λ to select it\.$/, lambda);
      const { bar: initialBar } = await guideRects();
      assert(await unmasked('.workspace-assets-view'), 'step 5 unmasks the full Assets panel');
      await click(lambda);
      if (touch) {
        await cue(5, /Long-press λ/, lambda);
        await click(lambda, { hold: 650 });
        const select = await read(() => [...document.querySelectorAll('#workspace-assets-context-menu > button')]
          .findIndex(button => button.textContent === 'Select multiple') + 1);
        assert(select > 0);
        const option = `${menuButton}:nth-of-type(${select})`;
        await cue(5, /Tap Select multiple/, option);
        await click(option);
        assert.equal(await read(() => document.querySelector('#workspace-assets-context-menu').hidden), true,
          'the selection menu closes after activation');
        await cue(5, /Tap μ to select both/, mu);
        await click(mu);
      } else {
        await cue(5, /Ctrl\/Cmd-click or Shift-click/, mu);
        const before = await guideRects();
        assert(samePosition(initialBar, before.bar), 'moving the cue from λ to μ keeps the bar in place');
        assert.equal(await blockedHint(), '');
        await click(mu);
        await cue(5, /Ctrl\/Cmd-click or Shift-click/, mu);
        assert.equal(await blockedHint(), 'Hold Ctrl/Cmd or Shift while clicking μ.');
        assert.equal(await read(lambda => document.querySelector(lambda).ariaSelected, lambda), 'true');
        assert.equal(await read(mu => document.querySelector(mu).ariaSelected, mu), 'false');
        assert(samePosition(before.bar, (await guideRects()).bar), 'the triggered hint keeps the bar in place');
        await click(mu, { modifiers: 2 });
      }
      await nextStep(5);
    }

    async function openLRPicker(viaTabMenu = false) {
      await read(() => {
        const button = document.querySelector('#workspace-add-card');
        if (button.getBoundingClientRect().top >= innerHeight) button.scrollIntoView({ block: 'center' });
      });
      await cue(6, /(?:Click|Tap) Add panel/, '#workspace-add-card');
      if (viaTabMenu) {
        await click('[data-workspace-add-tab]');
        const entry = `${menuButton}:last-of-type`;
        await cue(6, /Click Add panel/, entry);
        await click(entry);
      } else {
        await click('#workspace-add-card');
      }
      // The picker keeps its scroll position between openings, and the tutorial never auto-scrolls, so a
      // reopened list may start with LR out of view; the cue then teaches scrolling, so scroll like a user.
      await waitFor(() => read(() => /^(?:Scroll|Swipe) the list|^Tick Littlewood/.test(
        document.querySelector('#workspace-tutorial-guide [aria-live]')?.textContent || '')));
      for (let attempt = 0; attempt < 6 && await read(() => /^(?:Scroll|Swipe) the list/.test(
        document.querySelector('#workspace-tutorial-guide [aria-live]')?.textContent || '')); attempt++) {
        const rect = await target('#workspace-card-options');
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        if (touch) {
          await dispatchTouch('touchStart', { x, y: rect.top + rect.height * 0.15 });
          for (let fraction = 1; fraction <= 6; fraction++) {
            await dispatchTouch('touchMove', { x, y: rect.top + rect.height * (0.15 + 0.7 * fraction / 6) });
          }
          await dispatchTouch('touchEnd');
        } else {
          await client.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaY: -600, deltaX: 0 });
        }
        await new Promise(resolve => setTimeout(resolve, 300));
      }
      await cue(6, /Tick Littlewood–Richardson/, lr);
      await assertAboveSpotlight('#workspace-card-picker', lr);
    }

    async function scrollLRPicker() {
      const list = '#workspace-card-options';
      const direction = touch ? 'Swipe' : 'Scroll';
      const message = new RegExp(`^${direction} the list to find Littlewood–Richardson\\.$`);
      const readScroll = () => read(list => document.querySelector(list).scrollTop, list);
      const rect = await target(list);
      const x = rect.left + rect.width * 0.5;
      const top = rect.top + rect.height * 0.15, bottom = rect.top + rect.height * 0.85;
      async function scroll(down) {
        if (touch) {
          const [start, end] = down ? [bottom, top] : [top, bottom];
          await dispatchTouch('touchStart', { x, y: start });
          for (let fraction = 1; fraction <= 6; fraction++) {
            await dispatchTouch('touchMove', { x, y: start + (end - start) * fraction / 6 });
          }
          await dispatchTouch('touchEnd');
        } else {
          await client.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: (top + bottom) / 2,
            deltaY: down ? 600 : -600, deltaX: 0 });
        }
      }
      await scroll(true);
      await cue(6, message, list);
      assert(await readScroll() > 0, 'the picker remains scrollable while restricted');
      const scrolledBar = (await guideRects()).bar;
      assert(!overlaps(scrolledBar, await target('#workspace-card-picker')), 'the bar leaves the entire picker uncovered');
      assert.equal(await read(() => document.querySelectorAll('#workspace-tutorial-mask rect[fill="black"]').length), 1);
      await scroll(false);
      await cue(6, /Tick Littlewood–Richardson/, lr);
      assert(samePosition((await guideRects()).bar, scrolledBar), 'scrolling changes the cue without moving the bar');
      if (!touch) {
        const track = await read(list => {
          const node = document.querySelector(list), rect = node.getBoundingClientRect();
          const scrollbar = node.offsetWidth - node.clientWidth;
          if (scrollbar < 4) return null;
          const thumbHeight = node.clientHeight ** 2 / node.scrollHeight;
          return {
            x: rect.right - scrollbar / 2, start: rect.top + thumbHeight / 2,
            end: rect.bottom - thumbHeight / 2 - 2
          };
        }, list);
        if (track) {
          const { x, start, end } = track;
          // A native scrollbar drag needs a hover and intermediate moves, like a real mouse.
          await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: start });
          await new Promise(resolve => setTimeout(resolve, 100));
          await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y: start, button: 'left', buttons: 1, clickCount: 1 });
          for (let fraction = 1; fraction <= 10; fraction++) {
            await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: start + (end - start) * fraction / 10, button: 'left', buttons: 1 });
            await new Promise(resolve => setTimeout(resolve, 30));
          }
          await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y: end, button: 'left', buttons: 0, clickCount: 1 });
          await cue(6, message, list);
          await scroll(false);
          await cue(6, /Tick Littlewood–Richardson/, lr);
        }
      }
    }

    async function computeGuideResult() {
      await read(() => {
        const panel = MathWorkspaceTutorialAPI.panels().find(item => item.definition.id === 'lr');
        if (panel.node.getBoundingClientRect().top >= innerHeight) panel.node.scrollIntoView({ block: 'start' });
      });
      await cue(7, /(?:Click|Tap) Compute/, computeButton, 'inspectorShadow', 'lr');
      await assertGuideBar(7, 7);
      await click(computeButton, { shadow: 'inspectorShadow', panel: 'lr' });
      await waitForNext(7, false, /^These are the LR coefficients — how often each shape appears\. Press Next\.$/);
      assert.equal(await read(guide => document.querySelector(`${guide} [aria-live] strong`)?.textContent, guide), 'Next');
      assert.equal(await computationStatus(), 'current');
      assert(!overlaps((await guideRects()).bar, await target('#schur-out', 'inspectorShadow', 'lr')));
      await waitFor(() => unmasked('#schur-out', 'inspectorShadow', 'lr'), 5000, 'unmasked LR result after Compute');
      assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-note')), false);
      await guideAction('Next');
    }

    async function finishGuide() {
      await waitFor(() => read(guide => document.querySelector(guide)?.dataset.step === 'tip', guide), 5000, 'final tip');
      await assertGuideBar('tip', 7, 'Done');
      assert.equal(await read(next => document.querySelector(next).getAttribute('aria-disabled'), nextButton), null);
      const layout = await workspaceLayout();
      const assets = await read(() => MathWorkspaceTutorialAPI.snapshot().assets);
      const equation = await resultEquation();
      await guideAction('Done');
      assert.equal(await tutorialUI(), false, 'Done removes all guide UI');
      assert.deepEqual(await workspaceLayout(), layout, 'Done keeps panels, split state and tabs');
      assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), assets, 'Done keeps both diagrams');
      assert.equal(await computationStatus(), 'current');
      assert.equal(await resultEquation(), equation);
      assert.deepEqual(await tutorialStorageKeys(), []);
    }

    await navigate(path('result'), () => !!document.querySelector('#workspace-tutorial-note'));
    const resultEquation = () => read(() => MathWorkspaceTutorialAPI.panels().find(panel => panel.definition.id === 'lr')
      .propertyRenderer.editor.inspectorShadow.querySelector('#schur-out .decomp-formula').textContent);
    const computationStatus = () => read(() => MathWorkspaceTutorialAPI.panels()
      .find(panel => panel.definition.id === 'lr').computation.status);
    await result();
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring, body[data-tutorial-guide]')), false);
    assert.deepEqual(await read(selector => [...document.querySelector(selector).children]
      .filter(node => !node.hidden).map(node => node.tagName), note), ['DIV', 'P', 'DIV']);
    assert.equal(await read(selector => document.querySelector(`${selector} h2`).textContent, note), 'λ ⊗ μ splits into five pieces. ✨');
    assert.equal(await computationStatus(), 'current');
    const startingEquation = await resultEquation();
    const exampleKeys = await diagramKeys();
    await click(importTab, { scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, importTab), 'true');
    await click(`${note} button.btn:not(.btn-ghost)`);
    assert.deepEqual(await diagramKeys(), exampleKeys, 'Show me how keeps the example assets');

    const resultStep = () => read(() => document.querySelector('#workspace-tutorial-guide .workspace-tutorial-counter').textContent);
    await cue(1, /Your turn/, canvasPanes);
    assert.equal(await resultStep(), '1/2');
    await assertGuideBar(1, 2);
    await waitForNext(1, true);
    assert.deepEqual(await read(selector => {
      const next = document.querySelector(selector);
      return [next.hasAttribute('title'), next.classList.contains('btn-ghost'), next.disabled, getComputedStyle(next).cursor];
    }, nextButton), [false, true, false, 'not-allowed']);
    assert.equal(await read(() => document.body.hasAttribute('data-tutorial-guide')), true);
    const blockedHint = () => read(guide => document.querySelector(`${guide} [role="status"]`).textContent, guide);
    assert.equal(await blockedHint(), '');
    await click(exportTab, { scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, importTab), 'true');
    assert.equal(await blockedHint(), 'Try the highlighted spot.');
    await waitFor(async () => await blockedHint() === '', 3000, 'blocked hint to clear');
    await read(next => document.querySelector(next).focus({ preventScroll: true }), nextButton);
    await key(' ', 'Space', 32, 0, ' ');
    assert.deepEqual((await guideProgress()).slice(0, 2), [1, true]);
    assert.equal(await blockedHint(), 'Change a diagram first.');
    const [resultLambda] = await diagramKeys();
    assert.deepEqual(await diagramRows(resultLambda), [3, 1]);
    const resultLambdaView = await read(key => MathWorkspaceTutorialAPI.panels()
      .find(panel => panel.definition.id === 'young-view' && panel.computation.refs.lambda === key).id, resultLambda);
    await read(selector => document.querySelector(selector).scrollIntoView({ block: 'start' }), canvasPanes);
    await cue(1, /Your turn/, canvasPanes);
    await waitFor(async () => await blockedHint() === '', 3000, 'waiting hint to clear before measuring');
    const reshapeBefore = await guideRects();
    await clickCell(resultLambdaView, 1, 4);
    assert.deepEqual(await diagramRows(resultLambda), [4, 1]);
    assert.equal(await computationStatus(), 'stale');
    await cue(1, /Nice/, canvasPanes);
    const reshapeAfter = await guideRects();
    assert(samePosition(reshapeBefore.bar, reshapeAfter.bar, paneShift(reshapeBefore, reshapeAfter)), 'completing reshape leaves the bar in place');
    assert(samePosition(reshapeBefore.ring, reshapeAfter.ring, paneShift(reshapeBefore, reshapeAfter)), 'completing reshape leaves the ring in place');
    assert.deepEqual(await read((guide, selector) => {
      const next = document.querySelector(selector);
      return [next.className, document.activeElement === next, next.hasAttribute('data-tutorial-target'),
        document.querySelector(`${guide} [aria-live] strong`)?.textContent];
    }, guide, nextButton), ['btn', true, false, 'Next']);
    // A finished reshape step still lets the user keep editing both diagrams.
    await clickCell(resultLambdaView, 1, 5);
    assert.deepEqual(await diagramRows(resultLambda), [5, 1]);
    assert.notEqual(await blockedHint(), 'Try the highlighted spot.');
    await clickCell(resultLambdaView, 1, 5);
    assert.deepEqual(await diagramRows(resultLambda), [4, 1]);
    await clickCell(resultLambdaView, 1, 4);
    assert.deepEqual(await diagramRows(resultLambda), [3, 1]);
    await waitForNext(1, false);
    assert.equal(await computationStatus(), 'stale', 'restoring the example rows still requires Compute');
    await clickCell(resultLambdaView, 1, 4);
    const reshapeDone = await workspaceCheckpoint();
    await nextStep(1);

    await cue(2, /Now hit Compute/, computeButton, 'inspectorShadow', 'lr');
    await assertGuideBar(2, 2, 'Done');
    assert.equal(await resultStep(), '2/2');
    await waitForNext(2, true);
    await click(nextButton);
    assert.deepEqual((await guideProgress()).slice(0, 2), [2, true]);
    assert.equal(await blockedHint(), 'Compute the new result first.');
    await waitFor(async () => await blockedHint() === '', 3000, 'waiting hint to clear before measuring');
    const computeBefore = await guideRects();
    assert(!overlaps(computeBefore.bar, await target('#schur-out', 'inspectorShadow', 'lr')), 'the bar clears the output at entry');
    await click(computeButton, { shadow: 'inspectorShadow', panel: 'lr' });
    const computeDoneText = /^See how it changed\? Try another shape, or press Done\.$/;
    await waitForNext(2, false, computeDoneText);
    await cue(2, computeDoneText, computeArea, 'inspectorShadow', 'lr');
    const computeAfter = await guideRects();
    assert(samePosition(computeBefore.bar, computeAfter.bar, paneShift(computeBefore, computeAfter)), 'completing Compute leaves the bar in place');
    await assertGuideBar(2, 2, 'Done');
    assert.deepEqual(await read(guide => {
      const bar = document.querySelector(guide);
      const bounds = bar.getBoundingClientRect();
      const panel = MathWorkspaceTutorialAPI.panels().find(panel => panel.definition.id === 'lr');
      const output = panel.propertyRenderer.editor.inspectorShadow.querySelector('#schur-out').getBoundingClientRect();
      const clear = bounds.right <= output.left || bounds.left >= output.right
        || bounds.bottom <= output.top || bounds.top >= output.bottom;
      return [clear, bar.querySelector('[aria-live] strong')?.textContent];
    }, guide), [true, 'Done'], 'the completed walkthrough clears the result and emphasises Done');
    assert.equal(await computationStatus(), 'current');
    const changedEquation = await resultEquation();
    assert.notEqual(changedEquation, startingEquation);

    await guideAction('‹ Back');
    await waitForNext(1, false);
    await cue(1, /Nice/, canvasPanes);
    assert.deepEqual(await workspaceCheckpoint(), reshapeDone, 'Back restores completed reshape and the stale calculation');
    const reshapeBack = await guideRects();
    assert(!overlaps(reshapeBack.bar, await target(canvasPanes)), 'Back leaves the diagrams uncovered');
    assert.equal(await read(next => document.querySelector(next).className, nextButton), 'btn');
    await nextStep(1);
    await cue(2, /Now hit Compute/, computeButton, 'inspectorShadow', 'lr');
    await waitForNext(2, true);
    await read(() => {
      const panel = MathWorkspaceTutorialAPI.panels().find(item => item.definition.id === 'lr');
      panel.propertyRenderer.editor.inspectorShadow.getElementById('compute-schur')
        .addEventListener('click', () => { window.tutorialRecomputed = true; }, { once: true });
    });
    await click(computeButton, { shadow: 'inspectorShadow', panel: 'lr' });
    assert.equal(await read(() => window.tutorialRecomputed), true, 'Compute can be repeated after Back');
    await waitForNext(2, false, computeDoneText);

    await clickCell(resultLambdaView, 1, 5);
    assert.deepEqual(await diagramRows(resultLambda), [5, 1]);
    assert.equal(await computationStatus(), 'stale');
    await waitForNext(2, true);
    await cue(2, /Now hit Compute/, computeButton, 'inspectorShadow', 'lr');
    // A stale result must not lock the diagrams: a second edit before Compute still works.
    await clickCell(resultLambdaView, 2, 2);
    assert.deepEqual(await diagramRows(resultLambda), [5, 2]);
    assert.notEqual(await blockedHint(), 'Try the highlighted spot.');
    await clickCell(resultLambdaView, 2, 2);
    assert.deepEqual(await diagramRows(resultLambda), [5, 1]);
    await waitForNext(2, true);
    await click(computeButton, { shadow: 'inspectorShadow', panel: 'lr' });
    await waitForNext(2, false, computeDoneText);
    assert.equal(await computationStatus(), 'current');
    const recomputedEquation = await resultEquation();
    assert.notEqual(recomputedEquation, changedEquation);
    const layoutBeforeDone = await workspaceLayout();
    await guideAction('Done');
    assert.equal(await tutorialUI(), false, 'Done removes the walkthrough without opening a note');
    assert.equal(await computationStatus(), 'current');
    assert.equal(await resultEquation(), recomputedEquation);
    assert.deepEqual(await diagramKeys(), exampleKeys, 'Done keeps the same diagrams');
    assert.deepEqual(await workspaceLayout(), layoutBeforeDone, 'Done keeps the panel layout and selected tabs');
    assert.deepEqual(await tutorialStorageKeys(), []);
    const recomputedTerms = ['(7,1)', '(6,2)', '(6,1,1)', '(5,3)', '(5,2,1)'].sort()
      .map(partition => [partition, '×1']);
    await result({ walked: true, rows: [[5, 1], [2]], terms: recomputedTerms });
    await click(exportTab, { scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, exportTab), 'true');
    await click(importTab, { scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, importTab), 'true');
    assert.equal(await read(() => MathWorkspaceTutorialAPI.snapshot().assets.filter(asset => asset.kind === 'young').length), 2);
    assert.equal(await computationStatus(), 'current');

    await read((key, value) => localStorage.setItem(key, value), createPreferencesKey, createPreferences);
    await checkCreateOverlay();
    const normalTabs = await read(() => {
      const api = MathWorkspaceTutorialAPI;
      const add = name => api.openPanel('young-view', api.assetKey(api.create('young', name, { rows: [1] })), 'main');
      const lambda = add('NormalLambda'), mu = add('NormalMu');
      MathWorkspaceAssetsTest.selectCanvasTab('assets');
      MathWorkspaceAssetsTest.setSplitView(true);
      document.querySelector('#workspace-canvas-pane-secondary').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      MathWorkspaceAssetsTest.selectCanvasTab(mu.id);
      return [lambda.id, mu.id];
    });
    await click(tab(normalTabs[0]));
    assert.deepEqual(await read(ids => ids.map(id => document.querySelector(`[data-canvas-tab="${id}"]`).dataset.shownIn || ''),
      normalTabs), ['secondary', ''], 'a plain click outside the tutorial replaces the focused right tab');
    await navigate(workspace, () => !!window.MathWorkspaceTutorialAPI);
    const productNewItem = '#workspace-assets-context-menu:not([hidden]) > button';
    await rightClickAssets();
    await click(tab('assets'));
    assert(await noCreateLayer(), 'outside press dismisses the product menu');
    await rightClickAssets();
    await escape();
    assert(await noCreateLayer(), 'Escape dismisses the product menu');
    await rightClickAssets();
    await click(productNewItem, { label: 'New…' });
    await waitFor(() => target('#workspace-create-dialog[open]'));
    await escape();
    await waitFor(noCreateLayer, 5000, 'Escape dismisses the product create dialog');
    // The tab handlers attach after load; make sure the precondition (Import selected) really holds.
    await waitFor(async () => {
      await click(importTab);
      return await read(() => document.querySelector('[data-workspace-io-tab="import"]').ariaSelected === 'true');
    }, 5000, 'Import tab selected before the guide');
    await read(() => MathWorkspaceTutorials.start('young-lr', 'guide'));
    await cue(1, /Click New object/, assetsView);
    await assertGuideBar(1, 7);
    await waitForNext(1, true);
    await click(nextButton);
    assert.deepEqual((await guideProgress()).slice(0, 2), [1, true]);
    assert.equal(await blockedHint(), 'Create the λ diagram first.');
    await waitFor(async () => await blockedHint() === '', 3000, 'waiting hint to clear');
    await read(next => document.querySelector(next).focus({ preventScroll: true }), nextButton);
    await key('Enter', 'Enter', 13, 0, '\r');
    assert.deepEqual((await guideProgress()).slice(0, 2), [1, true]);
    assert.equal(await blockedHint(), 'Create the λ diagram first.');
    const canvas = await target(assetsBackground);
    await pointer(canvas.left + 24, canvas.top + 24);
    assert.equal(await blockedHint(), '', 'a blocked click never repeats the instruction');
    await click(importTab);
    await click(importTab, { button: 'right' });
    assert.deepEqual(await read(() => [document.querySelector('[data-workspace-io-tab="export"]').ariaSelected,
      document.querySelector('#workspace-tutorial-guide').dataset.step,
      !!document.querySelector('dialog[open], #workspace-assets-context-menu:not([hidden])'),
      document.querySelector('#workspace-tutorial-guide [role="status"]').textContent]),
    ['true', '1', false, 'Try the highlighted spot.']);
    await rightClickAssets();
    await cue(1, /^Click New, then choose Young for λ\.$/, newAssetItem);
    await click('[data-assets-create]');
    await cue(1, /^Click New object.*choose Young for λ\.$/, assetsView);
    assert(await noCreateLayer(), 'outside press dismisses the menu without activating New object');
    assert.deepEqual(await diagramKeys(), []);
    await rightClickAssets();
    await cue(1, /^Click New, then choose Young for λ\.$/, newAssetItem);
    await escape();
    await cue(1, /^Click New object.*choose Young for λ\.$/, assetsView);
    assert(await noCreateLayer(), 'Escape closes the context menu and returns to the create cue');
    await checkCompletedCreate(1, await create(1));
    const [lambdaKey] = await diagramKeys();
    const lambda = tile(lambdaKey);
    const lambdaView = await openDraw(2, lambdaKey, 'context');
    await assertGuideBar(2, 7);
    assert.deepEqual(await diagramRows(lambdaKey), []);
    assert.deepEqual((await guideProgress()).slice(0, 2), [2, true]);
    await click(nextButton);
    assert.deepEqual((await guideProgress()).slice(0, 2), [2, true]);
    assert.equal(await blockedHint(), 'Draw a non-empty λ diagram first.');

    const outsideInput = '#workspace-io-input';
    const beforeTyping = await read(selector => {
      document.querySelector('#workspace-io-import-panel').hidden = false;
      const input = document.querySelector(selector);
      const importer = document.querySelector('#workspace-io-importer');
      importer.value = 'workspace';
      importer.dispatchEvent(new Event('change', { bubbles: true }));
      input.focus({ preventScroll: true });
      return input.value;
    }, outsideInput);
    assert.equal(await read(() => document.activeElement.id), 'workspace-io-input');
    await key('x', 'KeyX', 88, 0, 'x');
    await client.send('Input.insertText', { text: 'y' });
    assert.equal(await read(selector => document.querySelector(selector).value, outsideInput), beforeTyping);
    await read(() => { document.querySelector('#workspace-io-import-panel').hidden = true; });

    await clickCell(lambdaView, 1, 1);
    await waitForNext(2, false);
    await cue(2, /Nice! Keep drawing/, diagramCanvas, 'shadow', lambdaView);
    await clickCell(lambdaView, 1, 1);
    await waitForNext(2, true);
    assert.deepEqual(await diagramRows(lambdaKey), []);
    await clickCell(lambdaView, 3, 5);
    assert.deepEqual(await diagramRows(lambdaKey), [5, 5, 5]);
    const lambdaTooBig = "That's too big — keep λ to 14 boxes or fewer.";
    await cue(2, /^That's too big — keep λ to 14 boxes or fewer\.$/, diagramCanvas, 'shadow', lambdaView);
    await waitForNext(2, true);
    await click(nextButton);
    assert.equal(await blockedHint(), '');
    await clickCell(lambdaView, 3, 5);
    assert.deepEqual(await diagramRows(lambdaKey), [5, 5, 4]);
    await waitForNext(2, false);
    await clickCell(lambdaView, 1, 1);
    await clickCell(lambdaView, 1, 3);
    await clickCell(lambdaView, 2, 1);
    assert.deepEqual(await diagramRows(lambdaKey), [3, 1]);
    await nextStep(2, true);

    await checkCompletedCreate(3, await create(3, true));
    const [, muKey] = await diagramKeys();
    const mu = tile(muKey);
    const muView = await openDraw(4, muKey, 'enter');
    await clickCell(muView, 1, 2);
    assert.deepEqual(await diagramRows(muKey), [2]);
    await nextStep(4);
    const modify = '#workspace-assets-context-menu > button:nth-of-type(2)';
    await selectOperands(lambda, mu);
    await openLRPicker();
    await scrollLRPicker();
    assert.deepEqual(await read(selector => {
      const row = document.querySelector(selector);
      let heading = row.previousElementSibling;
      while (heading && !heading.matches('.workspace-card-options-heading')) heading = heading.previousElementSibling;
      return [heading.textContent, row.textContent.includes('Needs:')];
    }, lr), ['Properties', false]);
    await click(lr);
    assert(await pickerClosed(), 'ticking LR closes Add panel');
    await nextStep(6, true);
    const latePanel = await read(() => MathWorkspaceTutorialAPI.openPanel('statistics').id);
    const lrHead = '[data-panel-type="lr"] > .card-head';
    await read(selector => document.querySelector(selector).closest('.card').classList.add('collapsed'), lrHead);
    await cue(7, /Expand Littlewood–Richardson/, lrHead);
    await click(`${lrHead} .card-head-label`);
    assert.deepEqual(await read(() => {
      const panel = MathWorkspaceTutorialAPI.panels().find(item => item.definition.id === 'lr');
      return [panel.computation.status, panel.propertyRenderer.editor.inspectorShadow.getElementById('fixed-rank-mode').checked,
        panel.node.querySelector('[data-object-reference="lie"]').checkVisibility()];
    }), ['uncomputed', false, false]);
    await computeGuideResult();
    await splitTip(lambdaView, muView, 'click');
    const guided = await result({ guided: true });
    assert.deepEqual(guided.names, ['\\lambda', '\\mu']);
    assert.deepEqual(guided.tabs, ['Assets', 'λ · Young diagram', 'μ · Young diagram']);
    assert.equal(guided.search, '');
    assert.deepEqual(guided.panes.map(pane => pane?.name), guided.names);
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);
    assert.equal(await read(() => document.body.hasAttribute('data-tutorial-guide')), false);
    assert.equal(await read(key => localStorage.getItem(key), createPreferencesKey), createPreferences);
    assert.equal(await read(id => MathWorkspaceObjectPanels.panels.get(id).closed, latePanel), false);
    assert.equal(await read(key => !!MathWorkspaceObjectPanels.find('young-input', key), lambdaKey), true,
      'choosing Young follows the ordinary product creation path');
    await read(id => MathWorkspaceObjectPanels.setVisible(id, false), latePanel);
    await click('#workspace-add-card', { scroll: true });
    assert.equal(await read(() => !!document.querySelector('#workspace-card-options [data-panel-type="young-input"]')), false);
    await click('.workspace-existing-panels:not([data-individual-properties]) > summary', { scroll: true });
    await click(`.workspace-existing-panels [data-card-key="${latePanel}"]`, { scroll: true });
    assert.equal(await read(id => MathWorkspaceObjectPanels.panels.get(id).node.checkVisibility(), latePanel), true);
    await click('#workspace-add-card', { scroll: true });
    // Tab clicks are ignored for 500 ms after a tab drag (the tip's drag); a person is slower than this test.
    await new Promise(resolve => setTimeout(resolve, 600));
    await click('[data-canvas-tab="assets"]', { scroll: true });
    await waitFor(() => read(selector => !!document.querySelector(selector)?.checkVisibility(), lambda));
    await click(lambda, { button: 'right', scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).textContent, modify), 'Modify');
    await click(modify);
    assert.deepEqual(await read(key => {
      const panel = MathWorkspaceObjectPanels.find('young-input', key);
      return [panel.closed, panel.node.checkVisibility(), panel.assetKey];
    }, lambdaKey), [false, true, lambdaKey]);

    await read(() => {
      window.lrPanel = () => MathWorkspaceTutorialAPI.panels().find(panel => panel.definition.id === 'lr');
      window.lrControl = id => lrPanel().propertyRenderer.editor.inspectorShadow.getElementById(id);
      window.lrLie = () => lrPanel().node.querySelector('[data-object-reference="lie"]');
      window.bindLRLie = key => {
        lrLie().value = key;
        lrLie().dispatchEvent(new Event('change', { bubbles: true }));
      };
      lrControl('fixed-rank-mode').click();
    });
    assert.deepEqual(await read(() => [lrPanel().computation.settings.fixedRank, lrPanel().computation.status,
      lrLie().checkVisibility(), lrPanel().message.textContent]), [true, 'missing', true, 'Required inputs: Lie type']);
    await read(() => lrPanel().lrModeButtons[0][0].click());
    assert.deepEqual(await read(() => [lrPanel().computation.status, lrLie().checkVisibility()]), ['stale', false],
      'returning from missing Fixed rank inputs still requires Compute after the earlier successful result');
    await read(() => lrControl('fixed-rank-mode').click());
    const lieKey = await read(() => {
      const api = MathWorkspaceTutorialAPI;
      const key = api.assetKey(api.create('lie', 'B₃', { family: 'B', rank: 3 }));
      bindLRLie(key);
      return key;
    });
    assert.equal(await read(() => lrPanel().computation.status), 'stale', 'binding the Lie type changes the previously computed inputs');
    await read(() => lrControl('compute-schur').click());
    assert.equal(await read(() => lrPanel().computation.status), 'current');
    assert.match(await read(() => lrControl('schur-out').querySelector('.decomp-formula').textContent), /B.?3/);
    await read(() => lrControl('fixed-rank-mode').click());
    assert.deepEqual(await read(() => [lrPanel().computation.status, lrLie().checkVisibility(), lrPanel().computation.refs.lie]),
      ['stale', false, lieKey]);
    await read(() => lrControl('compute-schur').click());
    assert.deepEqual(await read(() => [...lrControl('schur-out').querySelectorAll('.decomp-row')].map(row => [
      row.querySelector('.decomp-label').textContent.replace(/\s/g, ''), row.querySelector('.decomp-mult').textContent
    ]).sort()), expectedTerms);
    async function roundTrip(fixedRank) {
      const backedUpMode = await read(async () => {
        const panels = MathWorkspaceObjectPanels, backup = panels.exportText('workspace');
        const saved = JSON.parse(backup).panels.find(panel => panel.type === 'lr');
        await panels.importText('workspace', backup);
        return [saved.computation.settings.fixedRank, saved.computation.status];
      });
      assert.deepEqual(backedUpMode, [fixedRank, fixedRank ? 'stale' : 'current']);
      assert.deepEqual(await read(() => [lrPanel().computation.settings.fixedRank, lrControl('fixed-rank-mode').checked,
        lrLie().checkVisibility(), lrLie().value, lrPanel().computation.status,
        !!lrControl('schur-out').querySelector('.decomp-formula')]),
      [fixedRank, fixedRank, fixedRank, lieKey, fixedRank ? 'stale' : 'current', !fixedRank]);
    }
    await roundTrip(false);
    await read(() => lrControl('fixed-rank-mode').click());
    assert.deepEqual(await read(() => [lrLie().checkVisibility(), lrLie().value, lrPanel().computation.status]),
      [true, lieKey, 'stale']);
    await roundTrip(true);
    await read(key => {
      const { id } = lrPanel();
      MathWorkspaceObjectPanels.setVisible(id, false);
      MathWorkspaceObjectPanels.setVisible(id, true);
      if (!lrControl('fixed-rank-mode').checked) throw new Error('Reopening lost fixed-rank mode');
      lrControl('fixed-rank-mode').click();
      const api = MathWorkspaceTutorialAPI;
      api.update(api.snapshot().assets.find(asset => api.assetKey(asset) === key), { data: { family: 'G2', rank: 2 } });
    }, lieKey);
    assert.deepEqual(await read(() => [lrPanel().computation.settings.fixedRank,
      lrControl('fixed-rank-mode').checked, lrControl('fixed-rank-mode').disabled]), [true, true, true]);

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    const beforeLambda = await workspaceCheckpoint();
    await create(1);
    await nextStep(1);
    const [alternateLambda] = await diagramKeys();
    const alternateLambdaView = await openDraw(2, alternateLambda);
    await clickCell(alternateLambdaView, 2, 2);
    await nextStep(2);
    const afterLambda = await workspaceCheckpoint();
    await create(3);
    await nextStep(3);
    const [, alternateMu] = await diagramKeys();
    await undo(3, afterLambda, false);
    await cue(3, /\+ next to the tabs/, '[data-workspace-add-tab]');
    assert(await unmasked('[data-workspace-add-tab]'), 'Back to step 3 restores the + ring and mask hole');
    await undo(2, afterLambda, true);
    await nextStep(2);
    await create(3, true);
    await nextStep(3);
    const alternateMuView = await openDraw(4, alternateMu);
    await clickCell(alternateMuView, 1, 2);
    await nextStep(4);
    const afterMu = await workspaceCheckpoint();
    await selectOperands(tile(alternateLambda), tile(alternateMu));
    const beforeLR = await workspaceCheckpoint();
    await openLRPicker(true);
    await click(lr);
    assert(await pickerClosed());
    await nextStep(6, true);
    const beforeCompute = await workspaceCheckpoint();
    await computeGuideResult();
    await undo(7, beforeCompute, false);
    assert(await pickerClosed(), 'Back returns to Compute with Add panel closed');
    await computeGuideResult();
    await splitTip(alternateLambdaView, alternateMuView, false);
    await result({ guided: true, rows: [[2, 2], [2]],
      terms: ['(2,2,2)', '(3,2,1)', '(4,2)'].map(partition => [partition, '×1']) });

    await navigate(`${workspace}?tutorial=young-lr`, () => !!document.querySelector('#workspace-tutorial-guide'));
    assert.deepEqual(await workspaceCheckpoint(), beforeLambda);
    const checkpoints = [], displays = [];
    for (let step = 1; step <= 7; step++) {
      await waitForNext(step, true);
      checkpoints[step] = await workspaceCheckpoint();
      if (step === 2 || step === 4) {
        const key = (await diagramKeys())[step === 2 ? 0 : 1];
        const display = await openDraw(step, key);
        displays.push(display);
        await clickCell(display, 1, 2);
        await nextStep(step);
      } else {
        await skipStep();
      }
    }
    await splitTip(...displays, 'loop');
    for (const [step, checkpoint, done] of [
      [7, checkpoints[7], false], [6, checkpoints[6], false], [5, checkpoints[5], false],
      [4, checkpoints[5], true], [3, checkpoints[3], false], [2, checkpoints[3], true], [1, checkpoints[1], false]
    ]) await undo(step, checkpoint, done);
    assert.deepEqual(beforeLR.selected, [alternateLambda, alternateMu]);
    assert.deepEqual(afterMu.assets.map(asset => asset.rows), [[2, 2], [2]]);

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    await cue(1, /Click New object/, assetsView);
    await click('[data-assets-create]');
    await cue(1, /Now choose Young for λ\./, youngChoice);
    await escape();
    await cue(1, /^Click New object.*choose Young for λ\.$/, assetsView);
    assert(await noCreateLayer(), 'Escape closes the dialog and leaves the tutorial running');
    await escape();
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-create-dialog[open], body[data-tutorial-guide]')), false);

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));

    const creationStart = await workspaceCheckpoint();
    await skipStep();
    const skippedLambda = await waitFor(async () => (await diagramKeys())[0], 5000, 'λ created by Skip step');
    await cue(2, /Double-click/, tile(skippedLambda));
    await guideAction('‹ Back');
    await waitForNext(1, true);
    assert.deepEqual(await workspaceCheckpoint(), creationStart, 'Back to create λ restores the empty workspace');
    await skipStep();
    await cue(2, /Double-click/, tile(skippedLambda));
    await skipStep();
    await cue(3, /Click \+ next to the tabs/, '[data-workspace-add-tab]');
    await key('Escape', 'Escape', 27);
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);
    assert.deepEqual(await diagramKeys(), [skippedLambda]);

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    await guideAction('×');
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring, body[data-tutorial-guide]')), false);
    assert.equal(await read(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring');
    }), false);
    await click(importTab);
    await click(exportTab);
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, exportTab), 'true');

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    for (let step = 1; step <= 7; step++) {
      await waitFor(() => read(step => document.querySelector('#workspace-tutorial-guide')?.dataset.step === String(step),
        step), 5000, `skip to step ${step}`);
      await skipStep();
    }
    await finishGuide();
    await result({ guided: true });

    for (const query of ['tutorial=missing&mode=guide', 'tutorial=young-lr&mode=missing']) {
      await navigate(`${workspace}?${query}`, () => !!document.querySelector('#workspace-tutorial-note'));
      assert.deepEqual(await read(() => [document.querySelector('#workspace-tutorial-note [role="status"]').textContent,
        MathWorkspaceTutorialAPI.snapshot().assets.length, MathWorkspaceTutorialAPI.panels().length, location.search]),
      ['This tutorial or mode is unavailable.', 0, 0, '']);
    }

    await navigate(workspace, () => !!window.MathWorkspaceTutorialAPI && !document.querySelector('#workspace-tutorial-note'));
    const existing = await read(() => MathWorkspaceTutorialAPI.create('young', 'Mine', { rows: [4, 2] }));
    await mathSettled();
    const workspaceDocument = await read(() => performance.timeOrigin);
    const targetsBefore = new Set((await client.send('Target.getTargets')).targetInfos.map(target => target.targetId));
    await click('#workspace-tutorials-link');
    const catalogTab = await waitFor(async () => (await client.send('Target.getTargets')).targetInfos
      .find(target => !targetsBefore.has(target.targetId) && target.type === 'page' && target.url === origin + catalog),
    10000, 'catalog in a separate tab');
    assert.equal(await read(() => performance.timeOrigin), workspaceDocument);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), [existing]);
    assert.deepEqual(await tutorialStorageKeys(), []);
    await client.send('Target.closeTarget', { targetId: catalogTab.targetId });
    await client.send('Page.bringToFront');

    await read(() => MathWorkspaceTutorials.start('young-lr', 'result'));
    await result();
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets.map(asset => asset.name)), ['\\lambda', '\\mu']);
    assert.deepEqual(await tutorialStorageKeys(), []);
    const exampleAssets = await read(() => MathWorkspaceTutorialAPI.snapshot().assets);
    const exampleLayout = await workspaceLayout();
    const exampleEquation = await resultEquation();
    await click(`${note} button.btn:not(.btn-ghost)`);
    await cue(1, /Your turn/, '#workspace-canvas-panes');
    await guideAction('×');
    assert.equal(await tutorialUI(), false);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), exampleAssets);
    assert.deepEqual(await workspaceLayout(), exampleLayout);
    assert.equal(await computationStatus(), 'current');
    assert.equal(await resultEquation(), exampleEquation);
    assert.deepEqual(await tutorialStorageKeys(), []);

    await read(() => MathWorkspaceTutorials.start('young-lr', 'result'));
    await result();
    await click(`${note} button[aria-label="Close tutorial"]`);
    assert.equal(await tutorialUI(), false);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), exampleAssets);
    assert.equal(await computationStatus(), 'current');
    assert.equal(await resultEquation(), exampleEquation);

    await navigate(catalog, catalogReady);
    await click(youngNode, { scroll: true });
    await click(cardLinks + ':nth-child(2)');
    await cue(1, /Click New object/, assetsView);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), []);
    assert.deepEqual(await tutorialStorageKeys(), []);
    await create(1);
    await waitForNext(1, false);
    const firstDiagram = await read(() => MathWorkspaceTutorialAPI.snapshot().assets);
    await guideAction('×');
    assert.equal(firstDiagram.length, 1);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), firstDiagram);
    assert.deepEqual(await tutorialStorageKeys(), []);

    await read(() => MathWorkspaceTutorials.start('young-lr', 'guide'));
    await cue(1, /Click New object/, assetsView);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), []);
    await create(1);
    await nextStep(1);
    for (let step = 2; step <= 7; step++) {
      await waitFor(() => read(step => document.querySelector('#workspace-tutorial-guide')?.dataset.step === String(step), step), 5000, `skip to step ${step}`);
      await skipStep();
    }
    await finishGuide();
    await result({ guided: true });
    assert.deepEqual(await tutorialStorageKeys(), []);

    await navigate(catalog, catalogReady);
    await click(youngNode, { scroll: true });
    const catalogHistory = await client.send('Page.getNavigationHistory');
    await click(cardLinks + ':first-child');
    await result();
    await client.send('Page.navigateToHistoryEntry', { entryId: catalogHistory.entries[catalogHistory.currentIndex].id });
    await waitFor(() => read(catalogReady), 15000, 'browser Back to catalogue');
    await click('#workspace-tutorials-back');
    await waitFor(() => read(() => !!window.MathWorkspaceTutorialAPI));
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), []);
    assert.deepEqual(await tutorialStorageKeys(), []);

    await client.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 768, deviceScaleFactor: 1, mobile: true });
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    touch = true;
    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    assert.deepEqual(await read(() => [innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches]), [1024, 768, true]);
    await create(1);
    await nextStep(1);
    const [touchLambda] = await diagramKeys();
    const touchLambdaView = await openDraw(2, touchLambda);
    await clickCell(touchLambdaView, 1, 3);
    await clickCell(touchLambdaView, 2, 1);
    await nextStep(2);
    await create(3, true);
    await nextStep(3);
    const [, touchMu] = await diagramKeys();
    const touchMuView = await openDraw(4, touchMu, 'context');
    await clickCell(touchMuView, 1, 2);
    await nextStep(4);
    await selectOperands(tile(touchLambda), tile(touchMu));
    await openLRPicker();
    await scrollLRPicker();
    await click(lr);
    assert(await pickerClosed(), 'tapping the property closes Add panel');
    await nextStep(6);
    await computeGuideResult();
    await splitTip(touchLambdaView, touchMuView, true);
    assert.deepEqual((await result({ guided: true })).panes.map(pane => pane?.name), ['\\lambda', '\\mu']);

    assert.deepEqual(errors, []);
    console.log('Result note, two-step walkthrough, seven-step mouse and touch guide, optional split tip, equivalent Assets paths, quiet Done, spotlight, hints, LR recompute, tab isolation, narrow layout, Skip, Back, Close/Esc, and invalid links passed');
  } finally {
    if (session) {
      session.client.close();
      await stopBrowser(session.browser, session.profile);
    }
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

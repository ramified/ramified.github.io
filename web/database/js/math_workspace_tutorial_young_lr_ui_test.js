'use strict';

const assert = require('node:assert/strict');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate } = require('./math_workspace_drag_regression_test.js');

const expectedTerms = ['(5,1)', '(4,2)', '(4,1,1)', '(3,3)', '(3,2,1)'].sort()
  .map(partition => [partition, '×1']);

async function run() {
  const server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const workspace = '/math_workspace.html';
  const catalog = '/math_workspace_tutorials.html';
  const path = mode => `${workspace}?tutorial=young-lr&mode=${mode}`;
  const ownKey = 'math-workspace-tutorial-own';
  const note = '#workspace-tutorial-note';
  const guide = '#workspace-tutorial-guide';
  const nextButton = `${guide} .workspace-tutorial-actions button:nth-child(2)`;
  const tile = key => `[data-asset-key="${key}"]`;
  const exportTab = '[data-workspace-io-tab="export"]';
  const importTab = '[data-workspace-io-tab="import"]';
  let session;
  try {
    session = await launchBrowser('about:blank');
    const { client } = session, errors = [];
    const read = (fn, ...args) => evaluate(client, `(${fn})(...${JSON.stringify(args)})`);
    await client.send('Runtime.enable');
    await client.send('Log.enable');
    await client.send('Page.enable');
    await client.send('Browser.setDownloadBehavior', { behavior: 'deny' });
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
      count = 1, fractions = [0.5, 0.5] } = {}) {
      if (scroll) await read(selector => document.querySelector(selector)?.scrollIntoView({ block: 'center' }), selector);
      const point = await waitFor(() => settledTarget(selector, shadow, panel, fractions), 5000, `stable click target ${selector}`)
        .catch(() => null);
      assert(point, `Missing click target ${selector}`);
      await pointer(point.x, point.y, button, modifiers, count);
    }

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

    async function cue(step, message, selector, shadow, panel, adjacent = false) {
      let observed;
      await waitFor(async () => {
        const frame = await read(() => {
          const bar = document.querySelector('#workspace-tutorial-guide');
          const ring = document.querySelector('#workspace-tutorial-ring');
          return bar && ring && { step: Number(bar.dataset.step), text: bar.querySelector('[aria-live]').textContent,
            ring: ring.hidden ? null : ring.getBoundingClientRect().toJSON(), bar: bar.getBoundingClientRect().toJSON(),
            pointerEvents: getComputedStyle(ring).pointerEvents,
            shadow: getComputedStyle(ring).boxShadow, transition: getComputedStyle(ring).transitionProperty,
            side: bar.dataset.side, arrow: getComputedStyle(bar, '::before').content };
        });
        observed = { frame };
        if (!frame || frame.step !== step || !message.test(frame.text) || !frame.ring) return false;
        const rect = await target(selector, shadow, panel);
        observed.rect = rect;
        if (!rect || frame.ring.left < rect.left - 4 || frame.ring.top < rect.top - 4
          || frame.ring.right > rect.right + 4 || frame.ring.bottom > rect.bottom + 4) return false;
        assert.equal(frame.pointerEvents, 'none');
        assert.match(frame.shadow, /rgba\(0, 0, 0, 0\.45\)/);
        assert.equal(frame.transition, 'none');
        const { bar, ring } = frame;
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

    async function result({ guided = false, walked = false, rows = [[3, 1], [2]], terms = expectedTerms } = {}) {
      await waitFor(() => read(() => !!document.querySelector('.workspace-tutorial-equation')), 15000, 'tutorial result');
      const result = await read(() => {
        const api = MathWorkspaceTutorialAPI, assets = api.snapshot().assets;
        const panel = api.panels().find(panel => panel.definition.id === 'lr' && !panel.closed);
        const { refs, status } = panel.computation;
        const editor = panel.propertyRenderer.editor;
        const root = editor.inspectorShadow;
        const bound = role => assets.find(asset => api.assetKey(asset) === refs[role]);
        const output = root.querySelector('#schur-out').getBoundingClientRect();
        const compute = root.querySelector('#compute-schur').getBoundingClientRect();
        const note = document.querySelector('#workspace-tutorial-note').getBoundingClientRect();
        const inView = output.top >= 0 && output.bottom <= innerHeight && compute.bottom <= output.top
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
          equation: document.querySelector('.workspace-tutorial-equation').innerHTML,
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
      assert.equal(result.inView, true, 'the terms are visible below Compute and clear of the note');
      assert.equal(result.split, 'true');
      assert.equal(result.tabs.length, 3);
      assert.equal(result.tabs[0], 'Assets');
      assert(result.tabs.slice(1).every(tab => / · Young diagram$/.test(tab)));
      assert.deepEqual(result.panes, result.names.map((name, i) => ({ name, rows: result.rows[i], rendered: true })));
      assert.deepEqual(result.side, ['lr', 'workspace-io-card']);
      assert.equal(result.unboundInputs, 0);
      assert.equal(result.equation, result.outputEquation);
      assert.deepEqual(await read(() => [...document.querySelectorAll('#workspace-tutorial-note .workspace-tutorial-actions > *')]
        .map(control => control.textContent)), guided ? ['All tutorials', 'Close']
        : walked ? ['Guide me', 'All tutorials', 'Close'] : ['Show me how', 'Guide me', 'All tutorials', 'Close']);
      return result;
    }

    async function skipResult() {
      await click(`${note} button.btn:not(.btn-ghost)`);
      for (let step = 1; step <= 3; step++) {
        await waitFor(() => read((guide, step) => document.querySelector(guide)?.dataset.step === String(step), guide, step),
          10000, `result step ${step}`);
        await guideAction('Skip step');
      }
    }

    await navigate(catalog, () => !!document.querySelector('.workspace-tutorial-card'));
    assert.deepEqual(await read(() => [...document.querySelectorAll('.workspace-tutorial-card')].map(card => ({
      title: card.querySelector('h2').textContent,
      links: [...card.querySelectorAll('a')].map(link => [link.textContent, link.getAttribute('href')])
    }))), [{ title: 'Littlewood–Richardson product of Young diagrams', links: [
      ['Show me the result', path('result').slice(1)], ['Guide me', path('guide').slice(1)]
    ] }]);
    assert.deepEqual(errors, [], 'catalog console');
    const workspaceMarkup = await (await fetch(origin + workspace)).text();
    assert.match(workspaceMarkup, /<a id="workspace-tutorials-link"[^>]+href="math_workspace_tutorials\.html">Tutorials<\/a>/);

    // Seed ordinary assets before the runner starts on the actual deep link.
    const seed = await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      Object.defineProperty(window, 'MathWorkspaceTutorialAPI', { configurable: true, set(api) {
        Object.defineProperty(window, 'MathWorkspaceTutorialAPI', { value: api, configurable: true });
        const user = api.create('young', 'Mine', { rows: [1] });
        api.create('young', 'μ', { rows: [4] });
        window.unrelated = [
          api.openPanel('young-input'),
          api.openPanel('young-view', api.assetKey(user), 'main'),
          api.openPanel('statistics', api.assetKey(user))
        ].map(panel => ({ id: panel.id, location: panel.location }));
        document.querySelector('.workspace-assets-input-card').hidden = false;
        window.beforeTutorial = api.snapshot().assets;
      }});` });
    await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate(`${path('result')}&keep=1#test`, () => !!document.querySelector('#workspace-tutorial-note'));
    await skipResult();
    const skippedTerms = ['(6,1)', '(5,2)', '(5,1,1)', '(4,3)', '(4,2,1)'].sort().map(partition => [partition, '×1']);
    const output = await result({ walked: true, rows: [[4, 1], [2]], terms: skippedTerms });
    assert.deepEqual(output.names, ['\\lambda', '\\mu']);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets.map(asset => asset.name)), output.names);
    assert.equal(output.search, '?keep=1');
    assert.equal(output.hash, '#test');
    assert.deepEqual(await read(() => [document.querySelector('#workspace-tutorials-link').textContent,
      document.querySelector('#workspace-tutorials-link').getAttribute('href'), window.innerWidth]), ['Tutorials', catalog.slice(1), 390]);
    assert(await read(() => {
      const backup = MathWorkspaceObjectPanels.exportText('workspace');
      return !backup.includes('workspace-tutorial') && document.querySelector('#workspace-tutorial-note').getBoundingClientRect().right <= innerWidth;
    }));
    await click(`${note} button`);
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-note')), false);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), await read(() => beforeTutorial));
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.panels().map(({ id, location }) => ({ id, location }))),
      await read(() => unrelated));
    assert.equal(await read(key => sessionStorage.getItem(key), ownKey), null);
    await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seed.identifier });
    await client.send('Emulation.clearDeviceMetricsOverride');
    await read(() => MathWorkspaceTutorials.start('young-lr', 'result'));
    assert(await read(key => sessionStorage.getItem(key), ownKey));
    await client.send('Page.reload');
    await waitFor(() => read(() => !!window.MathWorkspaceTutorialAPI && !window.beforeTutorial));
    const idle = await read(key => ({
      assets: MathWorkspaceTutorialAPI.snapshot().assets.length,
      panels: MathWorkspaceTutorialAPI.panels().length,
      tutorialUI: !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring, #workspace-tutorial-note'),
      doubleYoung: !!MathWorkspaceNativeEditors.factories['double-young'],
      staleSession: sessionStorage.getItem(key)
    }), ownKey);
    assert.deepEqual(idle, { assets: 0, panels: 0, tutorialUI: false, doubleYoung: false, staleSession: null });

    const youngChoice = '#workspace-create-dialog [data-create-kind="young"]';
    const diagramCanvas = '#yd-canvas';
    const lr = '#workspace-card-options > label:has(input[data-panel-type="lr"])';
    const computeButton = '#compute-schur';
    const diagramKeys = () => read(() => MathWorkspaceTutorialAPI.snapshot().assets
      .filter(asset => asset.kind === 'young').map(MathWorkspaceTutorialAPI.assetKey));
    const diagramRows = key => read(key => MathWorkspaceTutorialAPI.snapshot().assets
      .find(asset => MathWorkspaceTutorialAPI.assetKey(asset) === key).data.rows, key);

    // MathJax typesets the whole page once it loads and shifts layout; wait for that before clicking page chrome.
    const mathSettled = () => waitFor(() => read(async () => { if (!window.MathJax?.startup?.promise) return false; await window.MathJax.startup.promise; return true; }), 10000, 'MathJax settled');

    async function guideAction(label) {
      const buttons = `${guide} .workspace-tutorial-actions > button`;
      const point = await waitFor(() => settledTarget(buttons, undefined, undefined, [0.5, 0.5], label),
        5000, `stable guide action ${label}`)
        .catch(async error => { throw new Error(`${error.message}; note: ${await read(() => document.querySelector('#workspace-tutorial-note')?.textContent || 'none')}`); });
      await pointer(point.x, point.y);
    }

    const guideProgress = () => read((guide, next) => {
      const bar = document.querySelector(guide);
      return bar && [Number(bar.dataset.step), document.querySelector(next).hasAttribute('disabled'),
        bar.querySelector('[aria-live]').textContent];
    }, guide, nextButton);

    async function waitForNext(step, disabled) {
      await waitFor(async () => {
        const progress = await guideProgress();
        return progress?.[0] === step && progress[1] === disabled
          && (disabled || progress[2] === "Nice — that's done! Press Next to continue.");
      }, 5000, `step ${step} with Next ${disabled ? 'disabled' : 'enabled'}`);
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

    async function create(step) {
      const first = step === 1;
      const opener = first ? '[data-assets-create]' : '[data-workspace-add-tab]';
      await cue(step, first ? /Click New object/ : /Open \+/, opener, undefined, undefined, true);
      await click(opener);
      if (!first) {
        const menuItem = '#workspace-assets-context-menu button:nth-of-type(2)';
        await cue(step, /Choose New object/, menuItem);
        await click(menuItem);
      }
      await cue(step, /Choose Young/, youngChoice);
      await click(youngChoice);
    }

    async function openDraw(step, assetKey) {
      await cue(step, /Double-click/, tile(assetKey));
      await click(tile(assetKey), { count: 2 });
      const panel = await waitFor(() => read(assetKey => MathWorkspaceTutorialAPI.panels()
        .find(item => item.definition.id === 'young-view' && item.computation.refs.lambda === assetKey)?.id, assetKey));
      await cue(step, /Click cells to draw/, diagramCanvas, 'shadow', panel);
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

    async function selectOperands(lambda, mu) {
      await cue(5, /first diagram/, lambda);
      await click(lambda);
      await cue(5, /Ctrl\/Cmd-click/, mu);
      await click(mu, { modifiers: 2 });
      await nextStep(5);
    }

    async function openLRPicker() {
      await cue(6, /Click Add panel/, '#workspace-add-card');
      await click('#workspace-add-card');
      await cue(6, /Tick Littlewood–Richardson/, lr);
    }

    async function computeGuideResult() {
      await cue(7, /Click Compute/, computeButton, 'inspectorShadow', 'lr', true);
      await click(computeButton, { shadow: 'inspectorShadow', panel: 'lr' });
      assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-note')), false);
      await nextStep(7);
    }

    await navigate(path('result'), () => !!document.querySelector('#workspace-tutorial-note'));
    const resultEquation = () => read(() => MathWorkspaceTutorialAPI.panels().find(panel => panel.definition.id === 'lr')
      .propertyRenderer.editor.inspectorShadow.querySelector('#schur-out .decomp-formula').textContent);
    const computationStatus = () => read(() => MathWorkspaceTutorialAPI.panels()
      .find(panel => panel.definition.id === 'lr').computation.status);
    await result();
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);
    assert.match(await read(selector => document.querySelector(selector).textContent, note), /Here's your answer! λ ⊗ μ splits into five pieces\. ✨/);
    assert.equal(await computationStatus(), 'current');
    const startingEquation = await resultEquation();
    const exampleKeys = await diagramKeys();
    await click(importTab, { scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, importTab), 'true');
    await click(`${note} button.btn:not(.btn-ghost)`);
    assert.deepEqual(await diagramKeys(), exampleKeys, 'Show me how keeps the example assets');

    const resultStep = () => read(() => document.querySelector('#workspace-tutorial-guide .workspace-tutorial-counter').textContent);
    await cue(1, /Your turn/, '#workspace-canvas-panes', undefined, undefined, true);
    assert.equal(await resultStep(), 'Step 1 of 3');
    await waitForNext(1, true);
    assert.deepEqual(await read(selector => {
      const next = document.querySelector(selector);
      return [next.title, next.classList.contains('btn-ghost')];
    }, nextButton), ['Change a diagram first.', true]);
    await click(exportTab, { scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, importTab), 'true');
    assert.equal(await read(guide => document.querySelector(`${guide} [role="status"]`).textContent, guide),
      'Try the highlighted spot — or use Skip step.');
    const [resultLambda] = await diagramKeys();
    assert.deepEqual(await diagramRows(resultLambda), [3, 1]);
    const resultLambdaView = await read(key => MathWorkspaceTutorialAPI.panels()
      .find(panel => panel.definition.id === 'young-view' && panel.computation.refs.lambda === key).id, resultLambda);
    await read(() => document.querySelector('#workspace-canvas-panes').scrollIntoView({ block: 'start' }));
    await clickCell(resultLambdaView, 1, 4);
    assert.deepEqual(await diagramRows(resultLambda), [4, 1]);
    assert.equal(await computationStatus(), 'stale');
    await cue(1, /Nice/, nextButton);
    assert.deepEqual(await read((guide, selector) => {
      const next = document.querySelector(selector);
      return [next.className, document.activeElement === next,
        document.querySelector(`${guide} [aria-live] strong`)?.textContent];
    }, guide, nextButton), ['btn', true, 'Next']);
    await nextStep(1);

    await cue(2, /Now hit Compute/, computeButton, 'inspectorShadow', 'lr', true);
    assert.equal(await resultStep(), 'Step 2 of 3');
    await waitForNext(2, true);
    await click(computeButton, { shadow: 'inspectorShadow', panel: 'lr' });
    await waitForNext(2, false);
    assert.equal(await computationStatus(), 'current');
    const changedEquation = await resultEquation();
    assert.notEqual(changedEquation, startingEquation);
    await nextStep(2);

    const download = '#workspace-io-download';
    await cue(3, /Save it with Download/, download, undefined, undefined, true);
    assert.equal(await resultStep(), 'Step 3 of 3');
    await waitForNext(3, true);
    const selectedProperty = await read(() => {
      const create = URL.createObjectURL.bind(URL);
      URL.createObjectURL = blob => {
        window.downloadedResult = blob.text();
        return create(blob);
      };
      const panel = MathWorkspaceTutorialAPI.panels().find(panel => panel.definition.id === 'lr');
      return document.querySelector('#workspace-io-exporter').value === 'property:' + panel.computation.id;
    });
    assert.equal(selectedProperty, true, 'the Import / Export card selects the LR result');
    await click(download);
    const exported = await waitFor(() => read(() => window.downloadedResult));
    const saved = JSON.parse(exported);
    assert.equal(saved.property, 'lr');
    assert.equal(saved.status, 'current');
    assert(saved.result, 'the download contains the computed result');
    await nextStep(3);
    await result({ walked: true, rows: [[4, 1], [2]], terms: skippedTerms });
    assert.equal(await read(() => document.querySelector('.workspace-tutorial-equation').textContent), changedEquation);
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);
    await click(importTab, { scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, importTab), 'true');
    await click(`${note} button`);
    assert.equal(await read(() => MathWorkspaceTutorialAPI.snapshot().assets.filter(asset => asset.kind === 'young').length), 2);
    assert.equal(await computationStatus(), 'current');
    assert.equal(await read(key => sessionStorage.getItem(key), ownKey), null);

    await navigate(workspace, () => !!window.MathWorkspaceTutorialAPI);
    // The tab handlers attach after load; make sure the precondition (Import selected) really holds.
    await waitFor(async () => {
      await click(importTab);
      return await read(() => document.querySelector('[data-workspace-io-tab="import"]').ariaSelected === 'true');
    }, 5000, 'Import tab selected before the guide');
    await read(() => MathWorkspaceTutorials.start('young-lr', 'guide'));
    await cue(1, /Click New object/, '[data-assets-create]');
    await click(exportTab);
    const canvas = await target('[data-assets-content]');
    await pointer(canvas.left + 24, canvas.top + 24);
    await pointer(canvas.left + 24, canvas.top + 24, 'right');
    assert.deepEqual(await read(() => [document.querySelector('[data-workspace-io-tab="import"]').ariaSelected,
      document.querySelector('#workspace-tutorial-guide').dataset.step,
      !!document.querySelector('dialog[open], #workspace-assets-context-menu:not([hidden])'),
      document.querySelector('#workspace-tutorial-guide [role="status"]').textContent]),
    ['true', '1', false, 'Try the highlighted spot — or use Skip step.']);
    await create(1);
    await nextStep(1);
    const [lambdaKey] = await diagramKeys();
    const lambda = tile(lambdaKey);
    const lambdaView = await openDraw(2, lambdaKey);
    assert.deepEqual(await diagramRows(lambdaKey), []);
    assert.deepEqual((await guideProgress()).slice(0, 2), [2, true]);
    await click(nextButton);
    assert.deepEqual((await guideProgress()).slice(0, 2), [2, true]);

    const outsideInput = '#workspace-io-input';
    const beforeTyping = await read(selector => {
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

    await clickCell(lambdaView, 1, 1);
    await waitForNext(2, false);
    await clickCell(lambdaView, 1, 1);
    await waitForNext(2, true);
    assert.deepEqual(await diagramRows(lambdaKey), []);
    await clickCell(lambdaView, 1, 3);
    await clickCell(lambdaView, 2, 1);
    assert.deepEqual(await diagramRows(lambdaKey), [3, 1]);
    await nextStep(2, true);

    await create(3);
    await nextStep(3);
    const [, muKey] = await diagramKeys();
    const mu = tile(muKey);
    const muView = await openDraw(4, muKey);
    await clickCell(muView, 1, 2);
    assert.deepEqual(await diagramRows(muKey), [2]);
    await nextStep(4);
    const lambdaInput = await read(key => MathWorkspaceObjectPanels.find('young-input', key).id, lambdaKey);
    const modify = '#workspace-assets-context-menu > button:nth-of-type(2)';
    await selectOperands(lambda, mu);
    await openLRPicker();
    assert.deepEqual(await read(selector => {
      const row = document.querySelector(selector);
      let heading = row.previousElementSibling;
      while (heading && !heading.matches('.workspace-card-options-heading')) heading = heading.previousElementSibling;
      return [heading.textContent, row.textContent.includes('Needs:')];
    }, lr), ['Properties', false]);
    await click('#workspace-add-card');
    await cue(6, /Tick Littlewood–Richardson/, lr);
    await click(lr);
    await nextStep(6, true);
    await cue(7, /Close Add panel/, '#workspace-add-card');
    await click('#workspace-add-card');
    const latePanel = await read(() => MathWorkspaceTutorialAPI.openPanel('statistics').id);
    const lrHead = '[data-panel-type="lr"] > .card-head';
    await read(selector => document.querySelector(selector).closest('.card').classList.add('collapsed'), lrHead);
    await cue(7, /Expand Littlewood–Richardson/, lrHead);
    await click(`${lrHead} .card-head-label`);
    assert.deepEqual(await read(() => {
      const panel = MathWorkspaceTutorialAPI.panels().find(item => item.definition.id === 'lr');
      return [panel.computation.status, panel.propertyRenderer.editor.inspectorShadow.getElementById('fixed-rank-mode').checked,
        panel.node.querySelector('[data-object-reference="lie"]').checkVisibility()];
    }), ['stale', false, false]);
    await computeGuideResult();
    const guided = await result({ guided: true });
    assert.deepEqual(guided.names, ['\\lambda', '\\mu']);
    assert.deepEqual(guided.tabs, ['Assets', 'λ · Young diagram', 'μ · Young diagram']);
    assert.equal(guided.search, '');
    assert.equal(await read(() => document.querySelector('#workspace-tutorial-note .workspace-tutorial-counter').textContent), 'Step 8 of 8');
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);
    assert.deepEqual(await read((property, input) => [property, input].map(id => MathWorkspaceObjectPanels.panels.get(id).closed),
      latePanel, lambdaInput), [true, true]);
    await click('#workspace-add-card', { scroll: true });
    assert.equal(await read(id => !!document.querySelector(`#workspace-card-options [data-card-key="${id}"]`), lambdaInput), false);
    await click('.workspace-existing-panels > summary', { scroll: true });
    await click(`.workspace-existing-panels [data-card-key="${latePanel}"]`, { scroll: true });
    assert.equal(await read(id => MathWorkspaceObjectPanels.panels.get(id).node.checkVisibility(), latePanel), true);
    await click('#workspace-add-card', { scroll: true });
    await click('[data-canvas-tab="assets"]', { scroll: true });
    await click(lambda, { button: 'right', scroll: true });
    assert.equal(await read(selector => document.querySelector(selector).textContent, modify), 'Modify');
    await click(modify);
    assert.deepEqual(await read(id => {
      const panel = MathWorkspaceObjectPanels.panels.get(id);
      return [panel.closed, panel.node.checkVisibility(), panel.assetKey];
    }, lambdaInput), [false, true, lambdaKey]);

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
    assert.deepEqual(await read(() => [lrPanel().computation.status, lrLie().checkVisibility()]), ['stale', false]);
    await read(() => lrControl('fixed-rank-mode').click());
    const lieKey = await read(() => {
      const api = MathWorkspaceTutorialAPI;
      const key = api.assetKey(api.create('lie', 'B₃', { family: 'B', rank: 3 }));
      bindLRLie(key);
      return key;
    });
    assert.equal(await read(() => lrPanel().computation.status), 'stale');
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
        return saved.computation.settings.fixedRank;
      });
      assert.equal(backedUpMode, fixedRank);
      assert.deepEqual(await read(() => [lrPanel().computation.settings.fixedRank, lrControl('fixed-rank-mode').checked,
        lrLie().checkVisibility(), lrLie().value]), [fixedRank, fixedRank, fixedRank, lieKey]);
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
    await create(1);
    await nextStep(1);
    const [alternateLambda] = await diagramKeys();
    const alternateLambdaView = await openDraw(2, alternateLambda);
    await clickCell(alternateLambdaView, 2, 2);
    await nextStep(2);
    await create(3);
    await nextStep(3);
    const [, alternateMu] = await diagramKeys();
    const alternateMuView = await openDraw(4, alternateMu);
    await clickCell(alternateMuView, 1, 2);
    await nextStep(4);
    await selectOperands(tile(alternateLambda), tile(alternateMu));
    await openLRPicker();
    await click(lr);
    await nextStep(6, true);
    await cue(7, /Close Add panel/, '#workspace-add-card');
    await click('#workspace-add-card');
    await computeGuideResult();
    await result({ guided: true, rows: [[2, 2], [2]],
      terms: ['(2,2,2)', '(3,2,1)', '(4,2)'].map(partition => [partition, '×1']) });

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    await cue(1, /Click New object/, '[data-assets-create]');
    await click('[data-assets-create]');
    await cue(1, /Choose Young/, youngChoice);
    await key('Escape', 'Escape', 27);
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-create-dialog[open]')), false);

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));

    await guideAction('Skip step');
    const skippedLambda = await waitFor(async () => (await diagramKeys())[0], 5000, 'λ created by Skip step');
    await cue(2, /Double-click/, tile(skippedLambda));
    await guideAction('Back');
    await nextStep(1);
    await cue(2, /Double-click/, tile(skippedLambda));
    await guideAction('Skip step');
    await cue(3, /Open \+/, '[data-workspace-add-tab]');
    await key('Escape', 'Escape', 27);
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    await guideAction('Exit');
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);
    assert.equal(await read(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring');
    }), false);
    await click(importTab);
    await click(exportTab);
    assert.equal(await read(selector => document.querySelector(selector).ariaSelected, exportTab), 'true');

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    for (let step = 1; step <= 7; step++) {
      await waitFor(() => read(step => document.querySelector('#workspace-tutorial-guide')?.dataset.step === String(step), step), 5000, `skip to step ${step}`);
      await guideAction('Skip step');
    }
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
    await click('#workspace-tutorials-link');
    await waitFor(() => read(() => location.pathname.endsWith('math_workspace_tutorials.html') && !!document.querySelector('.workspace-tutorial-card')), 10000, 'catalog in the workspace tab').catch(async error => { throw new Error(error.message + ' DEBUG ' + JSON.stringify(await read(() => [location.href, document.readyState, document.querySelectorAll('.workspace-tutorial-card').length, document.title]).catch(e => e.message))); });
    await click('#workspace-tutorials-back');
    await waitFor(() => read(id => window.MathWorkspaceTutorialAPI?.snapshot().assets.some(asset => asset.id === id), existing.id));
    assert.deepEqual(await read(id => MathWorkspaceTutorialAPI.snapshot().assets.find(asset => asset.id === id), existing.id), existing);
    await mathSettled();
    await click('#workspace-tutorials-link');
    await waitFor(() => read(() => !!document.querySelector('.workspace-tutorial-card')));
    await click('.workspace-tutorial-card a:first-child');
    await result();
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets.map(asset => asset.name)), ['\\lambda', '\\mu']);
    await click(`${note} button.btn:not(.btn-ghost)`);
    await cue(1, /Your turn/, '#workspace-canvas-panes');
    await guideAction('Exit');
    await waitFor(() => read(key => sessionStorage.getItem(key) === null, ownKey));
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), [existing]);

    await read(() => MathWorkspaceTutorials.start('young-lr', 'result'));
    await result();
    const backup = await read(key => sessionStorage.getItem(key), ownKey);
    await click(`${note} a:first-of-type`, { scroll: true });
    await cue(1, /Click New object/, '[data-assets-create]');
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), []);
    assert.equal(await read(key => sessionStorage.getItem(key), ownKey), backup);
    await create(1);
    await guideAction('Exit');
    await waitFor(() => read(key => sessionStorage.getItem(key) === null, ownKey));
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), [existing]);

    await read(() => MathWorkspaceTutorials.start('young-lr', 'guide'));
    await create(1);
    await nextStep(1);
    for (let step = 2; step <= 7; step++) {
      await waitFor(() => read(step => document.querySelector('#workspace-tutorial-guide')?.dataset.step === String(step), step), 5000, `skip to step ${step}`);
      await guideAction('Skip step');
    }
    await result({ guided: true });
    await click(`${note} button`);
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), [existing]);

    await read(() => MathWorkspaceTutorials.start('young-lr', 'result'));
    await result();
    await click(`${note} a[href="${catalog.slice(1)}"]`);
    await waitFor(() => read(() => !!document.querySelector('.workspace-tutorial-card')));
    assert.equal(await read(key => sessionStorage.getItem(key), ownKey), null);
    await click('#workspace-tutorials-back');
    await waitFor(() => read(() => window.MathWorkspaceTutorialAPI?.snapshot().assets.some(asset => asset.name === 'Mine')));
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), [existing]);

    assert.deepEqual(errors, []);
    console.log('Free result note, three-step spotlight walkthrough, adjacent guide bar, LR recompute and download, fresh sessions, catalog return, narrow layout, Next, Skip, Back, Exit/Esc, and invalid links passed');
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

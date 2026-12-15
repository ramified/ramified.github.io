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
  let session;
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
          .find(panel => panel.definition.id === panelType && !panel.closed)?.propertyRenderer?.editor;
        const root = shadowSelector ? editor?.[shadowSelector] : document;
        return root?.querySelector(selector)?.getBoundingClientRect()?.toJSON();
      }, selector, shadowSelector, panelType);
    }

    // Web fonts load without blocking, so the layout can still shift between
    // measuring a target and pressing it. Click only once the target has
    // kept its position for two frames and is the element under its centre.
    async function settledTarget(selector, shadowSelector, panelType) {
      return read(async (selector, shadowSelector, panelType) => {
        await document.fonts?.ready;
        const editor = [...(window.MathWorkspaceObjectPanels?.panels.values() || [])]
          .find(panel => panel.definition.id === panelType && !panel.closed)?.propertyRenderer?.editor;
        const root = shadowSelector ? editor?.[shadowSelector] : document;
        const element = root?.querySelector(selector);
        if (!element) return null;
        const before = element.getBoundingClientRect();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const after = element.getBoundingClientRect();
        if (!after.width || !after.height || before.x !== after.x || before.y !== after.y
          || before.width !== after.width || before.height !== after.height) return null;
        const x = after.x + after.width / 2, y = after.y + after.height / 2;
        const hit = root.elementFromPoint(x, y);
        return hit && (hit === element || element.contains(hit)) ? { x, y } : null;
      }, selector, shadowSelector, panelType);
    }

    async function click(selector, { button = 'left', modifiers = 0, shadow, panel, scroll = false } = {}) {
      if (scroll) await read(selector => document.querySelector(selector)?.scrollIntoView({ block: 'center' }), selector);
      const point = await waitFor(() => settledTarget(selector, shadow, panel), 5000, `stable click target ${selector}`)
        .catch(() => null);
      assert(point, `Missing click target ${selector}`);
      await pointer(point.x, point.y, button, modifiers);
    }

    async function pointer(x, y, button = 'left', modifiers = 0) {
      await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, modifiers });
      await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: button === 'right' ? 2 : 1, modifiers, clickCount: 1 });
      await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, modifiers, clickCount: 1 });
    }

    async function key(key, code, windowsVirtualKeyCode, modifiers = 0, text) {
      const fields = { key, code, windowsVirtualKeyCode, modifiers };
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', ...fields, ...(text ? { text } : {}) });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', ...fields });
    }

    async function cue(step, message, selector, shadow, panel) {
      let observed;
      await waitFor(async () => {
        const frame = await read(() => {
          const bar = document.querySelector('#workspace-tutorial-guide');
          const ring = document.querySelector('#workspace-tutorial-ring');
          return bar && ring && { step: Number(bar.dataset.step), text: bar.querySelector('[aria-live]').textContent,
            ring: ring.hidden ? null : ring.getBoundingClientRect().toJSON(), bar: bar.getBoundingClientRect().toJSON(),
            pointerEvents: getComputedStyle(ring).pointerEvents };
        });
        observed = { frame };
        if (!frame || frame.step !== step || !message.test(frame.text) || !frame.ring) return false;
        const rect = await target(selector, shadow, panel);
        observed.rect = rect;
        if (!rect || frame.ring.left < rect.left - 4 || frame.ring.top < rect.top - 4
          || frame.ring.right > rect.right + 4 || frame.ring.bottom > rect.bottom + 4) return false;
        assert.equal(frame.pointerEvents, 'none');
        const { bar, ring } = frame;
        return bar.right <= ring.left || bar.left >= ring.right || bar.bottom <= ring.top || bar.top >= ring.bottom;
      }, 10000, `guide step ${step}, ${message}, ring at ${selector}`).catch(error => {
        throw new Error(`${error.message}\nObserved: ${JSON.stringify(observed)}`);
      });
    }

    async function result() {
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
          title: document.querySelector('.workspace-tutorial-equation').textContent,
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
      assert.deepEqual(result.rows, [[3, 1], [2]]);
      assert.deepEqual(result.terms, expectedTerms);
      assert.equal(result.lieAssets, 0);
      assert.equal(result.lieRef, '');
      assert.equal(result.lieHidden, true);
      assert.equal(result.status, 'current');
      assert.equal(result.fixed, false);
      assert.equal(result.nativeModeRowHidden, true, 'the long rank-mode hint is gone');
      assert.equal(result.fixedRank, false);
      assert.equal(result.targetCollapsed, true);
      assert.equal(result.inView, true, 'the five terms are visible below Compute and clear of the note');
      assert.equal(result.split, 'true');
      assert.equal(result.tabs.length, 3);
      assert.equal(result.tabs[0], 'Assets');
      assert(result.tabs.slice(1).every(tab => / · Young diagram$/.test(tab)));
      assert.deepEqual(result.panes, result.names.map((name, i) => ({ name, rows: result.rows[i], rendered: true })));
      assert.deepEqual(result.side, ['lr', 'workspace-io-card']);
      assert.equal(result.unboundInputs, 0);
      assert.match(result.title, /s₍₃,₁₎ · s₍₂₎/);
      return result;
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
        const user = api.create('young', '\\\\lambda', { rows: [1] });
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
    const output = await result();
    assert.deepEqual(output.names, ['\\lambda_{2}', '\\mu_{2}']);
    assert.deepEqual(await read(() => unrelated.map(({ id, location }) => {
      const panel = MathWorkspaceObjectPanels.panels.get(id);
      return [panel.closed, panel.lastLocation === location];
    })), [[true, true], [true, true], [true, true]]);
    assert.equal(output.search, '?keep=1');
    assert.equal(output.hash, '#test');
    assert.deepEqual(await read(() => {
      const before = window.beforeTutorial, after = MathWorkspaceTutorialAPI.snapshot().assets;
      return { unchanged: before.every(asset => JSON.stringify(asset) === JSON.stringify(after.find(item => item.id === asset.id))),
        counts: [after.filter(asset => asset.kind === 'young').length, after.filter(asset => asset.kind === 'lie').length] };
    }), { unchanged: true, counts: [4, 0] });
    assert.deepEqual(await read(() => [document.querySelector('#workspace-tutorials-link').textContent,
      document.querySelector('#workspace-tutorials-link').getAttribute('href'), window.innerWidth]), ['Tutorials', catalog.slice(1), 390]);
    assert(await read(() => {
      const backup = MathWorkspaceObjectPanels.exportText('workspace');
      return !backup.includes('workspace-tutorial') && document.querySelector('#workspace-tutorial-note').getBoundingClientRect().right <= innerWidth;
    }));
    await click('#workspace-tutorial-note button');
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-note')), false);
    await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seed.identifier });
    await client.send('Emulation.clearDeviceMetricsOverride');
    await client.send('Page.reload');
    await waitFor(() => read(() => !!window.MathWorkspaceTutorialAPI && !window.beforeTutorial));
    const idle = await read(() => ({
      assets: MathWorkspaceTutorialAPI.snapshot().assets.length,
      panels: MathWorkspaceTutorialAPI.panels().length,
      tutorialUI: !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring, #workspace-tutorial-note'),
      doubleYoung: !!MathWorkspaceNativeEditors.factories['double-young']
    }));
    assert.deepEqual(idle, { assets: 0, panels: 0, tutorialUI: false, doubleYoung: false });

    const youngChoice = '#workspace-create-dialog [data-create-kind="young"]';
    const rows = '#workspace-cards [data-panel-type="young-input"] [aria-label="Young diagram rows"]';
    const name = '#workspace-cards [data-panel-type="young-input"] [aria-label="Asset name"]';
    async function create(step) {
      const first = step === 1;
      const opener = first ? '[data-assets-create]' : '[data-workspace-add-tab]';
      await cue(step, first ? /Click New object/ : /Open \+/, opener);
      await click(opener);
      if (!first) {
        const menuItem = '#workspace-assets-context-menu button:nth-of-type(2)';
        await cue(step, /Choose New object/, menuItem);
        await click(menuItem);
      }
      await cue(step, /Choose Young/, youngChoice);
      await click(youngChoice);
    }
    async function type(control, value) {
      await click(control);
      await key('a', 'KeyA', 65, 2);
      for (const char of value) {
        const [code, virtualKey] = char === '\\' ? ['Backslash', 220] : char === ',' ? ['Comma', 188]
          : /[a-z]/.test(char) ? [`Key${char.toUpperCase()}`, char.toUpperCase().charCodeAt(0)] : [`Digit${char}`, Number(char) + 48];
        await key(char, code, virtualKey, 0, char);
      }
      await key('Tab', 'Tab', 9);
    }
    async function rowInput(step, value) {
      if (step === 4) {
        await cue(step, /in Name to label/, name);
        await type(name, '\\mu');
      }
      await cue(step, new RegExp(`Type ${value} in Rows`), rows);
      await type(rows, value);
    }

    const seedGuide = await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      Object.defineProperty(window, 'MathWorkspaceTutorialAPI', { configurable: true, set(api) {
        Object.defineProperty(window, 'MathWorkspaceTutorialAPI', { value: api, configurable: true });
        window.earlierInput = api.openPanel('young-input');
        document.querySelector('.workspace-assets-input-card').hidden = false;
      }});` });
    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seedGuide.identifier });
    assert.deepEqual(await read(() => [earlierInput.closed, document.querySelector('.workspace-assets-input-card').checkVisibility()]), [true, false]);
    await create(1);
    await rowInput(2, '3,1');
    await create(3);
    await rowInput(4, '2');
    const keys = await read(() => MathWorkspaceTutorialAPI.snapshot().assets.filter(asset => asset.kind === 'young').map(MathWorkspaceTutorialAPI.assetKey));
    const [lambda, mu] = keys.map(key => `[data-asset-key="${key}"]`);
    const lambdaInput = await read(key => MathWorkspaceObjectPanels.find('young-input', key).id, keys[0]);
    await cue(5, /first diagram/, lambda);
    await click(lambda);
    await cue(5, /Ctrl\/Cmd-click/, mu);
    await click(mu, { modifiers: 2 });
    await cue(6, /Click Add panel/, '#workspace-add-card');
    await click('#workspace-add-card');
    const lr = '#workspace-card-options > label:has(input[data-panel-type="lr"])';
    await cue(6, /Tick Littlewood–Richardson/, lr);
    assert.deepEqual(await read(selector => {
      const row = document.querySelector(selector);
      let heading = row.previousElementSibling;
      while (heading && !heading.matches('.workspace-card-options-heading')) heading = heading.previousElementSibling;
      return [heading.textContent, row.textContent.includes('Needs:')];
    }, lr), ['Properties', false]);
    await click('#workspace-add-card');
    await cue(6, /Click Add panel/, '#workspace-add-card');
    await click('#workspace-add-card');
    await cue(6, /Tick Littlewood–Richardson/, lr);
    await click(lr);
    await cue(7, /Close Add panel/, '#workspace-add-card');
    await click('#workspace-add-card');
    const latePanel = await read(() => MathWorkspaceTutorialAPI.openPanel('statistics').id);
    const lrHead = '[data-panel-type="lr"] > .card-head';
    await click(`${lrHead} .card-head-label`, { scroll: true });
    await cue(7, /Expand Littlewood–Richardson/, lrHead);
    await click(`${lrHead} .card-head-label`);
    await cue(7, /Click compute/, '#compute-schur', 'inspectorShadow', 'lr');
    assert.deepEqual(await read(() => {
      const panel = MathWorkspaceTutorialAPI.panels().find(item => item.definition.id === 'lr');
      return [panel.computation.status, panel.propertyRenderer.editor.inspectorShadow.getElementById('fixed-rank-mode').checked,
        panel.node.querySelector('[data-object-reference="lie"]').checkVisibility()];
    }), ['stale', false, false]);
    await click('#compute-schur', { shadow: 'inspectorShadow', panel: 'lr' });
    const guided = await result();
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
    const modify = '#workspace-assets-context-menu > button:nth-of-type(2)';
    assert.equal(await read(selector => document.querySelector(selector).textContent, modify), 'Modify');
    await click(modify);
    assert.deepEqual(await read(id => {
      const panel = MathWorkspaceObjectPanels.panels.get(id);
      return [panel.closed, panel.node.checkVisibility(), panel.assetKey];
    }, lambdaInput), [false, true, keys[0]]);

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
    await rowInput(2, '3,1');
    const replacementKey = await read(() => MathWorkspaceTutorialAPI.assetKey(MathWorkspaceTutorialAPI.snapshot().assets[0]));
    const replacement = `[data-asset-key="${replacementKey}"]`;
    await click(replacement, { button: 'right', scroll: true });
    const deleteSelector = '#workspace-assets-context-menu > button:last-of-type';
    assert.equal(await read(selector => document.querySelector(selector).textContent, deleteSelector), 'Delete');
    await click(deleteSelector);
    await waitFor(() => read(() => document.querySelector('#workspace-assets-delete-dialog').open));
    await click('#workspace-assets-delete-confirm');
    await cue(1, /Click New object/, '[data-assets-create]');

    async function guideAction(label) {
      const rect = await read(label => [...document.querySelectorAll('#workspace-tutorial-guide button')]
        .find(button => button.textContent === label)?.getBoundingClientRect().toJSON(), label);
      assert(rect?.width && rect.height, `Missing guide action ${label}`);
      await pointer(rect.x + rect.width / 2, rect.y + rect.height / 2);
    }
    await guideAction('Skip step');
    await cue(2, /Type 3,1/, rows);
    await guideAction('Back');
    await waitFor(() => read(() => document.querySelector('#workspace-tutorial-guide').dataset.step === '1'));
    await guideAction('Next');
    await cue(2, /Type 3,1/, rows);
    await guideAction('Skip step');
    await cue(3, /Open \+/, '[data-workspace-add-tab]');
    await key('Escape', 'Escape', 27);
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    await guideAction('Exit');
    assert.equal(await read(() => !!document.querySelector('#workspace-tutorial-guide, #workspace-tutorial-ring')), false);

    await navigate(path('guide'), () => !!document.querySelector('#workspace-tutorial-guide'));
    for (let step = 1; step <= 7; step++) {
      await waitFor(() => read(step => document.querySelector('#workspace-tutorial-guide')?.dataset.step === String(step), step), 5000, `skip to step ${step}`);
      await guideAction('Skip step');
    }
    await result();

    for (const query of ['tutorial=missing&mode=guide', 'tutorial=young-lr&mode=missing']) {
      await navigate(`${workspace}?${query}`, () => !!document.querySelector('#workspace-tutorial-note'));
      assert.deepEqual(await read(() => [document.querySelector('#workspace-tutorial-note [role="status"]').textContent,
        MathWorkspaceTutorialAPI.snapshot().assets.length, MathWorkspaceTutorialAPI.panels().length, location.search]),
      ['This tutorial or mode is unavailable.', 0, 0, '']);
    }

    await navigate(workspace, () => !!window.MathWorkspaceTutorialAPI && !document.querySelector('#workspace-tutorial-note'));
    const existing = await read(() => MathWorkspaceTutorialAPI.create('young', 'Keep', { rows: [4, 2] }));
    await click('#workspace-tutorials-link');
    await waitFor(() => read(() => location.pathname.endsWith('math_workspace_tutorials.html') && !!document.querySelector('.workspace-tutorial-card')), 10000, 'catalog in the workspace tab').catch(async error => { throw new Error(error.message + ' DEBUG ' + JSON.stringify(await read(() => [location.href, document.readyState, document.querySelectorAll('.workspace-tutorial-card').length, document.title]).catch(e => e.message))); });
    await click('#workspace-tutorials-back');
    await waitFor(() => read(id => window.MathWorkspaceTutorialAPI?.snapshot().assets.some(asset => asset.id === id), existing.id));
    assert.deepEqual(await read(id => MathWorkspaceTutorialAPI.snapshot().assets.find(asset => asset.id === id), existing.id), existing);
    await click('#workspace-tutorials-link');
    await waitFor(() => read(() => !!document.querySelector('.workspace-tutorial-card')));
    await click('.workspace-tutorial-card a:first-child');
    await result();
    assert.deepEqual(await read(id => MathWorkspaceTutorialAPI.snapshot().assets.find(asset => asset.id === id), existing.id), existing);
    const beforeGuide = await read(() => MathWorkspaceTutorialAPI.snapshot().assets);
    await click('#workspace-tutorial-note a:first-of-type', { scroll: true });
    await cue(1, /Open \+/, '[data-workspace-add-tab]');
    assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.snapshot().assets), beforeGuide);
    await guideAction('Exit');

    assert.deepEqual(errors, []);
    console.log('Tutorial catalog and same-tab round trip, narrow result, panel recovery, split layout, stable LR terms, real-input guide, Skip, Back, Exit/Esc, and invalid links passed');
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

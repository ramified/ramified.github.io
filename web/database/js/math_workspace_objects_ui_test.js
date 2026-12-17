'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, delay, mouse } = require('./math_workspace_drag_regression_test.js');

async function run() {
  const server = await startServer(); let session;
  try {
    session = await launchBrowser('http://127.0.0.1:' + server.address().port + '/math_workspace.html');
    const { client } = session, errors = [];
    const read = (fn, ...args) => evaluate(client, '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')');
    await client.send('Runtime.enable'); await client.send('Page.enable');
    client.socket.addEventListener('message', event => {
      const message = JSON.parse(String(event.data));
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      if (message.method === 'Page.javascriptDialogOpening') {
        errors.push('Unexpected dialog: ' + message.params.message);
        client.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
      }
    });
    await waitFor(() => read(() => !!window.MathWorkspaceObjectPanels), 20000);
    assert.equal(await read(() => document.getElementById('workspace-open-canvas')), null);
    await read(() => {
      const api = window.MathWorkspaceAssetsTest;
      const a = api.createObjectAsset('young', { name: '\\mu', data: { partition: '2,1' } });
      const b = api.createObjectAsset('young', { name: 'b', data: { partition: '1' } });
      const g = api.createObjectAsset('lie', { name: 'g', data: { family: 'A', rank: 3 } });
      const x = api.createObjectAsset('variety', { name: 'X', type: 'grassmannian', data: { r: 2, n: 4 } });
      window.testAssets = { a: a.id, b: b.id, g: g.id, x: x.id };
      document.querySelector('#workspace-add-card').click();
      MathWorkspaceObjectPanels.open('young-input', '', 'side', { keepPickerOpen: true });
      window.testInput = [...window.MathWorkspaceObjectPanels.panels.values()].at(-1);
      const select = testInput.node.querySelector('[data-object-reference="asset"]');
      select.value = 'young:' + testAssets.a; select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.equal(await read(() => !!testInput.activeRenderer), false, 'Modify does not mount a diagram');
    assert.equal(await read(() => testInput.rows.placeholder), 'e.g. 4, 2, 1');
    assert.equal(await read(() => document.querySelector('#workspace-card-picker').hidden), false, 'opening Modify elsewhere leaves the picker open');
    assert.equal(await read(() => document.querySelector('#workspace-card-options button')), null);
    assert.equal(await read(() => document.querySelector('#workspace-card-options input[data-card-key="' + testInput.id + '"]')), null, 'Inputs stay out of Add panel');
    await read(() => {
      document.querySelector('#workspace-add-card').click();
      testInput.head.click();
    });
    assert.equal(await read(() => testInput.node.classList.contains('collapsed') && testInput.collapsed), true);
    assert.equal(await read(() => testInput.head.getAttribute('aria-expanded')), 'false');
    await read(() => { testInput.head.focus(); testInput.head.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    assert.equal(await read(() => testInput.collapsed), false);
    assert.equal(await read(() => testInput.head.querySelectorAll('.drag-handle,.toggle-icon,.card-pin-btn,.workspace-card-tools').length), 4);
    await read(() => {
      testInput.head.querySelector('.card-pin-btn').click();
      testInput.head.querySelector('[data-workspace-card-action="hide"]').click();
      document.querySelector('#workspace-add-card').click();
    });
    assert.equal(await read(() => document.querySelector('#workspace-card-options input[data-card-key="' + testInput.id + '"]')), null);
    await read(() => MathWorkspaceObjectPanels.setVisible(testInput.id, true));
    assert.equal(await read(() => MathWorkspaceObjectPanels.panels.size), 1, 'showing a hidden panel restores the same instance');
    assert.equal(await read(() => testInput.node.classList.contains('is-pinned')), true);
    await read(() => {
      document.querySelector('#workspace-add-card').click();
      testInput.head.querySelector('[data-workspace-card-action="move-down"]').click();
    });
    assert.equal(await read(() => testInput.node.previousElementSibling.id), 'workspace-io-card');
    await read(() => testInput.head.querySelector('[data-workspace-card-action="move-up"]').click());
    console.log('PASS shared card header, checkbox visibility, pinning, collapse and ordering');
    await read(() => { window.testView = MathWorkspaceObjectPanels.open('young-view', 'young:' + testAssets.a, 'side'); });
    await waitFor(() => read(() => !!testView.propertyRenderer));
    assert.deepEqual(await read(() => testView.propertyRenderer.editor.collectAssets().rows), [2, 1]);
    assert.deepEqual(await read(() => {
      const { shadow } = testView.propertyRenderer.editor;
      const name = shadow.querySelector('[data-young-view-name]');
      const equals = name.nextElementSibling;
      const shape = shadow.getElementById('shape-badge');
      const sizes = [...shadow.querySelectorAll('.workspace-native-toolbar .canvas-size-inline label > span')];
      const typography = element => {
        const style = getComputedStyle(element);
        return [style.fontFamily, style.fontSize, style.fontStyle, style.fontWeight].join(' ');
      };
      return [name.parentElement.textContent, getComputedStyle(equals).whiteSpace, sizes.length,
        [...sizes, equals, shape].every(element => typography(element) === typography(name))];
    }), ['μ = (2,1)', 'pre', 2, true]);
    assert.equal(await read(() => ['grid-rows','grid-cols'].every(id => Number(testView.propertyRenderer.editor.shadow.getElementById(id).value) >= 3)), true, 'the native view contains the entire diagram');
    assert.equal(await read(() => testInput.renderArea.hidden), true);
    console.log('PASS separate Modify and native Open, independent Assets and canvas sizing');

    const key = async (key, code, options = {}) => {
      const windowsVirtualKeyCode = key === 'Backspace' ? 8 : key === 'a' ? 65 : key === 'Enter' ? 13 : 0;
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode, ...options });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode, ...options });
    };
    const type = async text => { for (const char of text) await client.send('Input.insertText', { text: char }); };
    assert.equal(await read(() => testInput.node.querySelector('.workspace-object-io')), null);
    await read(() => {
      const importer = document.querySelector('#workspace-io-importer'), exporter = document.querySelector('#workspace-io-exporter');
      importer.value = exporter.value = 'young:' + testAssets.b;
      importer.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('[data-workspace-io-tab="import"]').click();
      document.querySelector('#workspace-io-input').focus();
    });
    await type('3, ');
    assert.equal(await read(() => document.querySelector('#workspace-io-input').value), '3, ');
    await read(() => document.querySelector('#workspace-io-import').click());
    assert.deepEqual(await read(() => MathWorkspaceAssetsTest.state.snapshot.assets.find(a => a.id === testAssets.b).data.rows), [1], 'an incomplete import must not alter its destination');
    await read(() => document.querySelector('#workspace-io-input').focus()); await type('2');
    await read(() => document.querySelector('#workspace-io-import').click());
    assert.deepEqual(await read(() => MathWorkspaceAssetsTest.state.snapshot.assets.find(a => a.id === testAssets.b).data.rows), [3, 2]);
    assert.deepEqual(await read(() => testView.propertyRenderer.editor.collectAssets().rows), [2, 1], 'import targets its selected asset, not the open Modify panel');
    assert.deepEqual(await read(() => JSON.parse(document.querySelector('#workspace-io-output').value).data.rows), [3, 2]);
    await read(() => {
      document.querySelector('#workspace-io-input').value = '1'; document.querySelector('#workspace-io-import').click();
      document.querySelector('[data-workspace-io-tab="export"]').click();
      scrollTo(0, 0);
    });
    console.log('PASS dedicated Import / Export card, explicit targets and atomic draft validation');
    await read(() => testInput.rows.focus()); await key('a', 'KeyA', { modifiers: 2 }); await key('Backspace', 'Backspace');
    assert.equal(await read(() => testInput.rows.value), '');
    await type('4, ');
    assert.equal(await read(() => testInput.rows.value), '4, ');
    assert.deepEqual(await read(() => testView.propertyRenderer.editor.collectAssets().rows), [4]);
    await type('2, 1');
    assert.deepEqual(await read(() => testView.propertyRenderer.editor.collectAssets().rows), [4, 2, 1]);
    await read(() => testInput.rows.setSelectionRange(3, 4)); await type('3');
    assert.equal(await read(() => testInput.rows.value), '4, 3, 1');
    assert.equal(await read(() => testInput.rows.selectionStart), 4);
    await read(() => testInput.name.focus()); await key('a', 'KeyA', { modifiers: 2 }); await key('Backspace', 'Backspace'); await type('daily ');
    assert.equal(await read(() => testInput.name.value), 'daily ');
    await type('task');
    await read(() => {
      testInput.name.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      testInput.name.value = '每日任务';
      testInput.name.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    });
    assert.equal(await read(() => MathWorkspaceAssetsTest.state.snapshot.assets.find(a => a.id === testAssets.a).name), 'daily task');
    await read(() => testInput.name.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
    await waitFor(() => read(() => MathWorkspaceAssetsTest.state.snapshot.assets.find(a => a.id === testAssets.a).name === '每日任务'));
    console.log('PASS sequential drafts, invalid prefixes, caret, trailing space, IME');

    await read(() => testInput.moveButton.click()); await delay(200);
    assert.equal(await read(() => document.querySelector('#workspace-io-exporter').value), 'young:' + await read(() => testAssets.b));
    assert.equal(await read(() => !!testInput.activeRenderer), false);
    assert.deepEqual(await read(() => testView.propertyRenderer.editor.collectAssets().rows), [4, 3, 1]);
    fs.writeFileSync(path.join(os.tmpdir(), 'math-workspace-object-large.png'), Buffer.from((await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'));
    await read(() => MathWorkspaceAssetsTest.setSplitView(true)); await delay(150);
    assert.equal(await read(() => !!testInput.activeRenderer), false);
    assert.deepEqual(await read(() => testView.propertyRenderer.editor.collectAssets().rows), [4, 3, 1]);
    await read(() => testInput.moveButton.click());
    assert.equal(await read(() => testInput.location), 'side');
    const screenshot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const screenshotPath = path.join(os.tmpdir(), 'math-workspace-object-panels.png');
    fs.writeFileSync(screenshotPath, Buffer.from(screenshot.data, 'base64')); console.log('SCREENSHOT ' + screenshotPath);
    console.log('PASS full width, split and side reuse one panel and asset');

    await read(() => {
      // Retain coverage for duplicate editors restored from an older workspace.
      window.secondInput = MathWorkspaceObjectPanels.open('young-input', 'young:' + testAssets.a, 'main', {id:'object-panel-9000'});
      window.secondView = MathWorkspaceObjectPanels.open('young-view', 'young:' + testAssets.a, 'side');
      MathWorkspaceAssetsTest.updateObjectAsset({ kind: 'young', id: testAssets.a }, { data: { partition: '2,1' } });
    });
    assert.equal(await read(() => secondInput.rows.value), '2, 1');
    assert.deepEqual(await read(() => testView.propertyRenderer.editor.collectAssets().rows), [2, 1]);
    const point = await read(() => {
      const canvas = testView.propertyRenderer.editor.shadow.getElementById('yd-canvas'); canvas.scrollIntoView({ block: 'center' });
      const rect = canvas.getBoundingClientRect(); return { x: rect.left + rect.width * .65, y: rect.top + rect.height * .45 };
    });
    const before = await read(() => JSON.stringify(testView.propertyRenderer.editor.collectAssets().rows));
    await mouse(client, 'mouseMoved', point.x, point.y, 0); await mouse(client, 'mousePressed', point.x, point.y, 1); await mouse(client, 'mouseReleased', point.x, point.y, 0);
    await waitFor(() => read(previous => JSON.stringify(testView.propertyRenderer.editor.collectAssets().rows) !== previous, before));
    assert.deepEqual(await read(() => secondView.propertyRenderer.editor.collectAssets().rows), await read(() => testView.propertyRenderer.editor.collectAssets().rows));
    assert.equal(await read(() => secondInput.rows.value), await read(() => testInput.rows.value));
    console.log('PASS actual canvas pointer editing publishes to the shared asset');
    await read(() => { MathWorkspaceAssetsTest.setSplitView(true); scrollTo(0, 0); });
    const dragPoints = await read(() => {
      const grip = testInput.head.querySelector('.drag-handle').getBoundingClientRect();
      const pane = document.querySelector('#workspace-canvas-pane-secondary').getBoundingClientRect();
      return { x: grip.left + grip.width / 2, y: grip.top + grip.height / 2, toX: pane.left + pane.width / 2, toY: pane.top + 80 };
    });
    await mouse(client, 'mouseMoved', dragPoints.x, dragPoints.y, 0);
    await mouse(client, 'mousePressed', dragPoints.x, dragPoints.y, 1);
    await mouse(client, 'mouseMoved', dragPoints.toX, dragPoints.toY, 1);
    await mouse(client, 'mouseReleased', dragPoints.toX, dragPoints.toY, 0);
    await delay(100);
    assert.deepEqual(await read(() => [secondInput, testInput].map(panel => panel.node.closest('[data-pane]').dataset.pane)), ['primary','secondary']);
    assert.equal(await read(() => [secondInput, testInput].every(panel => !panel.activeRenderer)), true);
    fs.writeFileSync(path.join(os.tmpdir(), 'math-workspace-object-split.png'), Buffer.from((await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'));
    await read(() => MathWorkspaceObjectPanels.move(testInput, 'side'));
    console.log('PASS two independent input panels naturally share the main area');

    await read(() => {
      MathWorkspaceAssetsTest.updateObjectAsset({ kind: 'young', id: testAssets.a }, { data: { partition: '1' } });
      window.lrPanel = MathWorkspaceObjectPanels.open('lr', 'young:' + testAssets.a, 'side');
      window.statsPanel = MathWorkspaceObjectPanels.open('statistics', 'young:' + testAssets.b, 'side');
    });
    const choose = (panelName, role, kind, assetName) => read((panelName, role, kind, assetName) => {
      const select = window[panelName].node.querySelector('[data-object-reference="' + role + '"]');
      select.value = kind + ':' + testAssets[assetName]; select.dispatchEvent(new Event('change', { bubbles: true }));
    }, panelName, role, kind, assetName);
    await read(() => {
      const transfer = new DataTransfer(); transfer.setData('application/x-math-workspace-asset', JSON.stringify({ kind: 'young', id: testAssets.b }));
      lrPanel.node.querySelector('[data-object-reference="mu"]').dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }));
    });
    await waitFor(() => read(() => !!lrPanel.propertyRenderer));
    assert.deepEqual(await read(() => [lrPanel.computation.status, lrPanel.node.classList.contains('is-stale'),
      lrPanel.propertyRenderer.editor.inspectorShadow.getElementById('schur-out').textContent]), ['uncomputed', false, 'Press Compute.']);
    await read(() => lrPanel.propertyRenderer.editor.inspectorShadow.getElementById('fixed-rank-mode').click());
    await choose('lrPanel', 'lie', 'lie', 'g');
    await read(() => lrPanel.propertyRenderer.editor.inspectorShadow.getElementById('compute-schur').click()); await delay(200);
    assert.equal(await read(() => lrPanel.computation.status), 'current');
    const lr = await read(() => lrPanel.propertyRenderer.editor.readObjectResult().text);
    assert(lr.includes('(2)') && lr.includes('(1,1)'), lr);
    assert.equal(await read(() => statsPanel.propertyRenderer.editor.inspectorShadow.getElementById('out-size').textContent.trim()), '1');
    const lrId = await read(() => lrPanel.computation.id);
    await read(() => lrPanel.moveButton.click()); await delay(150);
    assert.equal(await read(() => lrPanel.computation.id), lrId);
    assert.equal(await read(() => lrPanel.propertyRenderer.editor.readObjectResult().text), lr);
    await read(() => { window.liePanel = MathWorkspaceObjectPanels.open('lie-input', 'lie:' + testAssets.g); liePanel.rank.focus(); });
    await key('a', 'KeyA', { modifiers: 2 }); await key('Backspace', 'Backspace');
    assert.equal(await read(() => liePanel.rank.value), '');
    assert.equal(await read(() => lrPanel.computation.status), 'current');
    await type('4');
    assert.equal(await read(() => lrPanel.computation.status), 'stale');
    assert.deepEqual(await read(() => [lrPanel.node.classList.contains('is-stale'),
      lrPanel.propertyRenderer.editor.inspectorShadow.getElementById('schur-out').textContent]), [true, 'Inputs changed — press Compute.']);
    assert.equal(await read(() => lrPanel.propertyRenderer.editor.shadow.getElementById('lie-rank').value), '4');
    assert.equal(await read(() => statsPanel.propertyRenderer.editor.inspectorShadow.getElementById('out-size').textContent.trim()), '1');
    await read(() => {
      const exporter = document.querySelector('#workspace-io-exporter');
      exporter.value = 'property:' + lrPanel.computation.id; exporter.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('#workspace-io-export').click();
    });
    assert.equal(await read(() => JSON.parse(document.querySelector('#workspace-io-output').value).result), null, 'stale results are never exported as current');
    console.log('PASS dual inputs, native LR result, independent statistics and shared Lie invalidation');

    await choose('lrPanel', 'mu', 'young', 'a');
    assert.equal(await read(() => lrPanel.computation.refs.lambda === lrPanel.computation.refs.mu), true);
    await read(() => { window.cupPanel = MathWorkspaceObjectPanels.open('grassmannian', 'young:' + testAssets.a); });
    await choose('cupPanel', 'mu', 'young', 'b'); await choose('cupPanel', 'space', 'variety', 'x');
    assert.deepEqual(await read(() => ['grid-rows','grid-cols'].map(id => cupPanel.propertyRenderer.editor.shadow.getElementById(id).value)), ['2', '2']);
    await read(() => MathWorkspaceAssetsTest.updateObjectAsset({ kind: 'variety', id: testAssets.x }, { data: { r: 3, n: 6 } }));
    assert.deepEqual(await read(() => ['grid-rows','grid-cols'].map(id => cupPanel.propertyRenderer.editor.shadow.getElementById(id).value)), ['3', '3']);
    console.log('PASS same-asset inputs and Grassmannian object geometry');

    // Exercise every migrated renderer with small inputs, including the derived
    // slice canvas; they must work without any corresponding Input view.
    await read(() => {
      MathWorkspaceObjectPanels.move(testInput, 'hidden');
      MathWorkspaceObjectPanels.move(secondInput, 'hidden');
      window.otherPanels = {};
      for (const id of ['weight','branching','symmetric','pair-statistics','invariants','kostka','kronecker','plethysm','schur','polynomials','slice']) {
        otherPanels[id] = MathWorkspaceObjectPanels.open(id, 'young:' + testAssets.a, 'side');
      }
    });
    for (const id of ['weight','branching','symmetric','pair-statistics','invariants','kostka','kronecker','plethysm','schur','polynomials','slice']) {
      await read(id => {
        const panel = otherPanels[id];
        for (const [role, key] of [['mu','young:' + testAssets.b], ['lie','lie:' + testAssets.g]]) {
          const select = panel.node.querySelector('[data-object-reference="' + role + '"]');
          if (select) { select.value = key; select.dispatchEvent(new Event('change', { bubbles: true })); }
        }
      }, id);
      assert.equal(await read(id => !!otherPanels[id].propertyRenderer, id), true, id);
      await read(id => {
        const panel = otherPanels[id], { inspectorShadow } = panel.propertyRenderer.editor;
        if (!panel.definition.light) {
          const output = inspectorShadow.getElementById(panel.definition.marker);
          if (panel.computation.status !== 'uncomputed' || panel.node.classList.contains('is-stale') || output.textContent !== 'Press Compute.') {
            throw new Error(`Unexpected initial compute state for ${id}: ${panel.computation.status}, ${output.textContent}`);
          }
        }
        inspectorShadow.querySelector('.workspace-object-content [data-shortcut-primary]')?.click();
      }, id);
    }
    await delay(250);
    assert.equal(await read(() => otherPanels.slice.propertyRenderer.editor.inspectorShadow.getElementById('open-slice-btn').disabled), true, 'collinear inputs show an inline explanation');
    await read(() => MathWorkspaceAssetsTest.updateObjectAsset({ kind: 'young', id: testAssets.b }, { data: { partition: '1,1' } }));
    assert.equal(await read(() => otherPanels.slice.propertyRenderer.editor.shadow.getElementById('slice-panel').style.display), '', 'independent inputs produce a slice without an Input view');
    await read(() => {
      const panel = otherPanels.branching, rule = panel.node.querySelector('[data-branching-rule]');
      const mu = panel.node.querySelector('[data-object-reference="mu"]');
      mu.value = ''; mu.dispatchEvent(new Event('change', { bubbles: true }));
      rule.value = 'sum-gl'; rule.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.equal(await read(() => otherPanels.branching.computation.status), 'stale');
    assert.equal(await read(() => otherPanels.branching.node.querySelector('[data-object-reference="mu"]').closest('.workspace-object-reference').hidden), true);
    assert.equal(await read(() => otherPanels.branching.propertyRenderer.editor.inspectorShadow.getElementById('br-rule').value), 'sum-gl');
    await read(() => {
      const panel = otherPanels.branching, rule = panel.node.querySelector('[data-branching-rule]');
      rule.value = 'diag-gl'; rule.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.equal(await read(() => otherPanels.branching.computation.status), 'missing');
    await read(() => {
      const mu = otherPanels.branching.node.querySelector('[data-object-reference="mu"]');
      mu.value = 'young:' + testAssets.b; mu.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.equal(await read(() => otherPanels.branching.computation.status), 'stale');
    console.log('PASS slice dependence and branching rule input arity');
    await read(() => {
      window.generalizedAsset = MathWorkspaceAssetsTest.createObjectAsset('young', { type:'generalized', data:{partition:'2, 0, -1'} });
      window.generalizedPanel = MathWorkspaceObjectPanels.open('young-view', 'young:' + generalizedAsset.id, 'main');
    });
    assert.deepEqual(await read(() => generalizedPanel.propertyRenderer.editor.collectAssets().rows), [2, 0, -1]);
    await read(() => {
      const root = generalizedPanel.propertyRenderer.editor.shadow, cols = root.getElementById('grid-cols');
      cols.value = '1'; cols.dispatchEvent(new Event('change', { bubbles:true }));
    });
    assert.deepEqual(await read(() => generalizedPanel.propertyRenderer.editor.collectAssets().rows), [2, 0, -1], 'resizing the signed grid must not clip the object');
    await read(() => MathWorkspaceAssetsTest.closeCanvas(generalizedPanel.id));
    assert.equal(await read(() => generalizedPanel.closed), true);
    await read(() => MathWorkspaceObjectPanels.move(generalizedPanel, 'side'));
    assert.deepEqual(await read(() => generalizedPanel.propertyRenderer.editor.collectAssets().rows), [2, 0, -1]);
    console.log('PASS all migrated Property renderers, generalized rows and close/reopen');

    await read(async () => {
      const api = MathWorkspaceAssetsTest, refs = [{ kind: 'lie', id: testAssets.g }];
      const plan = await api.assetRequest('plan-delete', { refs });
      const snapshot = await api.assetRequest('commit-delete', { refs, revision: plan.revision }); api.applyAssetSnapshot(snapshot);
    });
    await waitFor(() => read(() => lrPanel.computation.status === 'missing'));
    assert.equal(await read(() => lrPanel.computation.refs.lie), 'lie:' + await read(() => testAssets.g));
    assert.equal(await read(() => lrPanel.renderArea.hidden), true);
    assert.equal(await read(() => MathWorkspaceAssetsTest.state.snapshot.assets.filter(a => a.kind === 'young' && !a.isDefault).length), 3);
    await client.send('Emulation.setDeviceMetricsOverride', { width: 760, height: 1000, deviceScaleFactor: 1, mobile: false }); await delay(200);
    assert.equal(await read(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    assert.deepEqual(errors, []);
    assert.deepEqual(await read(() => [...MathWorkspaceObjectPanels.panels.values()].filter(panel => panel.message.dataset.state === 'error').map(panel => panel.message.textContent)), []);

    await client.send('Emulation.clearDeviceMetricsOverride');
    await read(() => {
      const api = MathWorkspaceAssetsTest;
      window.first = api.modifyAsset(api.state.snapshot.assets.find(asset => asset.id === testAssets.x));
      window.alternate = api.createObjectAsset('variety', { name: 'Alternate' });
      window.sideOrder = () => [...document.querySelector('#workspace-cards').children].map(node => node.dataset.objectPanel || node.id);
      window.originalOrder = sideOrder();
      first.name.focus();
      first.name.select();
    });
    assert.equal(await read(() => first.node.querySelector('[data-assets-save],[data-assets-delete]') === null), true);
    await type('XCommitted');
    await key('Enter', 'Enter');
    assert.equal(await read(() => MathWorkspaceAssetsTest.state.snapshot.assets.find(asset => asset.id === testAssets.x).name), 'XCommitted');
    await read(() => { first.name.select(); });
    await type('X_{');
    await read(() => { window.replacement = MathWorkspaceAssetsTest.modifyAsset(alternate); });
    assert.deepEqual(await read(() => sideOrder()),await read(() => originalOrder.map(id => id === first.id ? replacement.id : id)));
    assert.equal(await read(() => first.closed && first.assetInput.dirty && !first.assetInput.validation.valid), true);
    assert.equal(await read(() => MathWorkspaceAssetsTest.state.snapshot.assets.find(asset => asset.id === testAssets.x).name), 'XCommitted');
    await read(() => {
      const panels = MathWorkspaceObjectPanels;
      panels.setVisible(first.id, true);
      first.head.querySelector('.card-pin-btn').click();
      panels.setVisible(replacement.id, true);
    });
    assert.equal(await read(() => first.name.value), 'X_{','reopening restores the raw draft');
    assert.equal(await read(() => sideOrder().indexOf(first.id) < sideOrder().indexOf(replacement.id)), true);
    await read(() => { first.head.querySelector('.card-pin-btn').click(); });
    assert.equal(await read(() => first.closed || !replacement.closed), false,'unpinning keeps one open input');
    await read(() => {
      const panels = MathWorkspaceObjectPanels;
      window.previousView = panels.open('young-view', 'young:' + testAssets.a, 'side');
      window.viewOrder = sideOrder();
      window.newView = panels.open('young-view', 'young:' + testAssets.b, 'side');
    });
    assert.deepEqual(await read(() => sideOrder()),await read(() => viewOrder.map(id => id === previousView.id ? newView.id : id)));
    assert.equal(await read(() => previousView.closed && !first.closed && !statsPanel.closed),true);
    await read(() => {
      newView.moveButton.click();
      first.moveButton.click();
      MathWorkspaceObjectPanels.setVisible(previousView.id, true);
      MathWorkspaceObjectPanels.setVisible(replacement.id, true);
    });
    assert.deepEqual(await read(() => [newView.location, first.location, previousView.location, replacement.location]),
      ['main', 'main', 'side', 'side']);
    console.log('PASS side replacement, panel order, independent panel groups, pins, main tabs and commit boundaries');

    const capped = await read(() => {
      const assets = MathWorkspaceAssetsTest;
      const large = assets.createObjectAsset('young', { name: 'Large', data: { partition: '5,5,5,5' } });
      const panel = MathWorkspaceObjectPanels.open('lr', '', 'side', {
        refs: { lambda: 'young:' + large.id, mu: 'young:' + testAssets.b, nu: '', lie: '' }
      });
      panel.propertyRenderer.editor.inspectorShadow.getElementById('compute-schur').click();
      return panel.id;
    });
    const cappedState = () => read(id => {
      const panel = MathWorkspaceObjectPanels.panels.get(id);
      return [panel.computation.status, panel.computation.hasComputed, panel.node.classList.contains('is-stale'),
        panel.propertyRenderer.editor.inspectorShadow.getElementById('schur-out').textContent];
    }, capped);
    const rejected = await cappedState();
    assert.deepEqual(rejected.slice(0, 3), ['uncomputed', false, false]);
    assert.match(rejected[3], /Stable type A decomposition capped at 15 total boxes/);
    await read(async id => {
      const panels = MathWorkspaceObjectPanels;
      const backup = JSON.parse(panels.exportText('workspace'));
      const saved = backup.panels.find(panel => panel.id === id).computation;
      saved.status = 'current';
      delete saved.hasComputed;
      await panels.importText('workspace', JSON.stringify(backup));
    }, capped);
    assert.deepEqual(await cappedState(), ['uncomputed', false, false, 'Press Compute.']);
    console.log('PASS rejected first LR computation and legacy restore without a result');
    console.log('math_workspace_objects_ui_test: all object/panel integration checks passed');
  } finally {
    if (session) { session.client.close(); await stopBrowser(session.browser, session.profile); }
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

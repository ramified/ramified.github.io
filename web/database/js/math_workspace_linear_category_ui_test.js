'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, mouse } = require('./math_workspace_drag_regression_test.js');

async function run() {
  const server = await startServer(); let session;
  try {
    session = await launchBrowser('http://127.0.0.1:' + server.address().port + '/math_workspace.html');
    const { client } = session, errors = [];
    const read = (fn, ...args) => evaluate(client, '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')');
    await client.send('Runtime.enable'); await client.send('Page.enable');
    client.socket.addEventListener('message', event => {
      const msg = JSON.parse(String(event.data));
      if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      if (msg.method === 'Page.javascriptDialogOpening') { errors.push(msg.params.message); client.send('Page.handleJavaScriptDialog', { accept: true }); }
    });
    const type = async value => { for (const text of value) await client.send('Input.insertText', { text }); };
    const key = async (key, code = key, modifiers = 0) => {
      const windowsVirtualKeyCode = { Backspace:8, Tab:9, Enter:13, ArrowLeft:37, ArrowUp:38, ArrowRight:39, ArrowDown:40, a:65, v:86, z:90 }[key];
      for (const type of ['keyDown','keyUp']) await client.send('Input.dispatchKeyEvent', { type, key, code, modifiers, windowsVirtualKeyCode, ...(key === 'Enter' && type === 'keyDown' && { text: '\r' }) });
    };
    await waitFor(() => read(() => !!window.MathWorkspaceObjectPanels), 20000);
    await read(async () => {
      await MathWorkspaceLoader.ensure(['matrix','category','complex']);
      window.api = MathWorkspaceAssetsTest; window.panels = MathWorkspaceObjectPanels;
      window.a = api.createObjectAsset('matrix', { name: 'A', data: { rows: 2, cols: 2, entries: [['1','2'],['3','4']], dataType: 'rational' } });
      window.b = api.createObjectAsset('matrix', { name: 'B', data: { rows: 2, cols: 2, entries: [['1','0'],['0','1']] } });
      window.input = panels.open('matrix-input', 'matrix:' + a.id, 'main');
      window.other = panels.open('matrix-input', 'matrix:' + b.id, 'side');
      window.inv = panels.open('matrix-invariants', 'matrix:' + a.id, 'side');
      window.op = panels.open('matrix-computation', 'matrix:' + a.id, 'side');
    });
    assert.equal(await read(() => panels.listCards().some(card => /Input/.test(card.label))), false);
    await read(() => {
      document.querySelector('#workspace-add-card').click();
      document.querySelector('#workspace-card-options input[data-card-key="' + op.id + '"]').click();
    });
    assert.equal(await read(() => op.closed), true);
    await read(() => document.querySelector('#workspace-card-options input[data-card-key="' + op.id + '"]').click());
    assert.equal(await read(() => op.computation.refs.matrix), 'matrix:' + await read(() => a.id));
    assert.equal(await read(() => document.getElementById('workspace-open-canvas')), null);
    assert.match(await read(() => inv.propertyRenderer.editor.readObjectResult().text), /-2/);
    const output = (id = 'operation') => read(id => {
      const panel = id === 'operation' ? op : poly, editor = panel.propertyRenderer.editor, root = editor.inspectorShadow;
      const area = root.getElementById(id + '-output'), button = root.getElementById('compute-' + id).getBoundingClientRect();
      const body = panel.body.getBoundingClientRect();
      return { header:panel.message.textContent, text:area.textContent, error:root.getElementById(id + '-message').textContent,
        height:area.offsetHeight, button:[button.x-body.x,button.y-body.y,button.width,button.height], blocks:editor.objectIO('blocks') };
    }, id);
    const prompt = async (text, id) => {
      const state = await output(id);
      assert.deepEqual([state.header,state.text,state.error,state.blocks], ['',text,'',null]);
      assert(state.height > 0 && state.height < 120, 'the prompt takes one line in the output: ' + state.height);
    };
    const compute = async (id = 'operation') => {
      await read(id => (id === 'operation' ? op : poly).propertyRenderer.editor.inspectorShadow.getElementById('compute-' + id).focus({preventScroll:true}), id);
      const before = await output(id);
      assert(before.button[2] && before.button[3]);
      await key('Enter');
      const after = await output(id);
      assert.equal(after.header, '');
      assert.deepEqual(after.button, before.button, 'Compute stays in place');
      return after;
    };
    const choose = (value, id = 'operation-select') => read((value, id) => {
      const select = op.propertyRenderer.editor.inspectorShadow.getElementById(id);
      select.value = value;
      for (const type of ['input','change']) select.dispatchEvent(new Event(type, { bubbles:true }));
    }, value, id);
    const stale = 'Inputs changed — press Compute.';
    await prompt('Press Compute.');
    await choose('inverse');
    await prompt('Press Compute.');
    await compute();
    await waitFor(() => read(() => op.computation.status === 'current'));
    assert.match(await read(() => panels.exportText('property:' + op.computation.id, 'rows')), /-2/);
    assert.equal(await read(() => op.propertyRenderer.editor.objectIO('blocks').blocks[0].entries[0][0]), '-2');
    await choose('bruhat');
    await prompt(stale);
    await compute();
    const result = await read(() => op.propertyRenderer.editor.objectIO('blocks'));
    assert.equal(result.operation, 'bruhat');
    assert.deepEqual(result.blocks[1], { title:'\\omega', entries:[['0','1'],['1','0']] });
    await read(() => panels.importText('matrix:' + a.id, '2,2;1,1'));
    await prompt(stale);
    await choose('transpose');
    assert((await compute()).blocks.blocks.length);
    await choose('inverse');
    const failure = await compute();
    assert.deepEqual([failure.text,failure.error], ['', 'The matrix is singular.']);
    assert.deepEqual(failure.blocks, { operation:'inverse', error:failure.error });
    await choose('symbolic', 'result-mode-select');
    await prompt(stale);
    assert.deepEqual((await compute()).blocks, failure.blocks);
    await read(() => panels.importText('matrix:' + a.id, '1,2;3,4'));
    await prompt(stale);
    await choose('numeric', 'result-mode-select');
    assert.deepEqual(await read(() => panels.exportFormats('matrix:' + a.id)
      .filter(f => ['python','mathematica','matlab'].includes(f.id)).map(f => f.label)), ['Python','Mathematica','MATLAB']);
    assert.equal(await read(() => {
      const cyc = input.activeRenderer.editor.inspectorShadow.querySelector('[data-preset="cyclic"]');
      return cyc.title || cyc.dataset.tooltip;
    }), 'Repeat the first row and column along the diagonals');
    const matrixShot = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(os.tmpdir(), 'math-workspace-matrix-input.png'), Buffer.from(matrixShot.data, 'base64'));
    const ring = dataType => read(dataType => {
      const {assets} = api.localAssetSnapshot(), matrix = assets.find(x=>x.id===a.id);
      const parent = assets.find(x=>x.kind+':'+x.id===matrix.data.field);
      api.updateObjectAsset({kind:'field',id:parent.id},{data:{...parent.data,dataType,finiteFieldPrime:7}});
    }, dataType);
    await ring('finite-field');
    await choose('qr');
    const unavailable = await compute();
    assert.match(unavailable.error, /not available over 𝔽₇/);
    assert.deepEqual(unavailable.blocks, {operation:'qr',error:unavailable.error});
    await ring('real');
    await prompt(stale);
    await read(() => {
      window.matrixView=panels.open('matrix-view','matrix:'+a.id,'main');
      matrixView.propertyRenderer.editor.inspectorShadow.querySelector('.matrix-cell').focus();
    });
    await client.send('Browser.grantPermissions', { origin: await read(() => location.origin), permissions:['clipboardReadWrite','clipboardSanitizedWrite'] });
    const paste = async text => {
      await read(value => navigator.clipboard.writeText(value), text);
      await key('v', 'KeyV', 2);
    };
    const active = () => read(() => {
      const cell = matrixView.propertyRenderer.editor.inspectorShadow.activeElement;
      return [cell.value, cell.selectionStart, cell.selectionEnd];
    });
    const entries = () => read(() => api.localAssetSnapshot().assets.find(x => x.id === a.id).data.entries);
    await key('ArrowRight');
    assert.deepEqual(await active(), ['2',0,1]);
    const revision = await read(() => api.localAssetSnapshot().revision);
    await paste('11 22 33; 44 55 66');
    await waitFor(async () => (await entries())[0].length === 3);
    assert.deepEqual(await entries(), [['11','22','33'],['44','55','66']]);
    assert.equal(await read(() => api.localAssetSnapshot().revision), revision + 1);
    assert.deepEqual(await active(), ['11',0,2]);
    for (const [press, expected] of [['ArrowDown','44'],['ArrowRight','55'],['ArrowUp','22'],['Enter','55'],['ArrowLeft','44']]) {
      await key(press);
      assert.deepEqual(await active(), [expected,0,2]);
    }
    await read(() => matrixView.propertyRenderer.editor.inspectorShadow.activeElement.setSelectionRange(1,1));
    await key('ArrowRight');
    assert.deepEqual(await active(), ['44',2,2], 'inside a value the caret moves normally');
    await key('ArrowRight');
    assert.deepEqual(await active(), ['55',0,2]);
    await key('ArrowRight'); await key('ArrowRight');
    assert.equal((await active())[0], '66', 'no wrapping');
    await key('z', 'KeyZ', 2);
    assert.deepEqual(await entries(), [['1','2'],['3','4']], 'undo restores size and entries together');
    await paste('7, 8, 9');
    await waitFor(async () => (await active())[0] === '7, 8, 9');
    assert.deepEqual(await entries(), [['1','2'],['3','4']], 'one row stays a cell draft');
    await key('a', 'KeyA', 2); await key('Backspace', 'Backspace');
    assert.equal(await read(() => matrixView.propertyRenderer.editor.inspectorShadow.querySelector('.matrix-cell').value), '');
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(x => x.id === a.id).data.entries[0][0]), '1');
    await read(() => api.updateObjectAsset({ kind: 'matrix', id: b.id }, { name: 'B_2' }));
    assert.equal(await read(() => matrixView.propertyRenderer.editor.inspectorShadow.querySelector('.matrix-cell').value), '', 'unrelated updates preserve the blank draft');
    await type('-');
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(x => x.id === a.id).data.entries[0][0]), '1');
    await type('2.5');
    assert.equal(await read(() => matrixView.propertyRenderer.editor.inspectorShadow.querySelector('.matrix-cell').value), '-2.5');
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(x => x.id === a.id).data.entries[0][0]), '-2.5');
    assert.equal(await read(() => op.computation.status), 'stale');
    await paste('5 6; 7 8');
    await waitFor(async () => (await entries())[1][1] === '8');
    assert.deepEqual(await entries(), [['5','6'],['7','8']], 'an edited cell takes the pasted value too');
    await key('z', 'KeyZ', 2);
    assert.deepEqual(await entries(), [['-2.5','2'],['3','4']]);
    assert.equal(await read(() => JSON.parse(panels.exportText('property:' + op.computation.id)).result), null);
    assert.equal(await read(() => input.activeRenderer.editor.inspectorShadow.querySelector('#matrix-rows,#matrix-cols,#clear-matrix')),null);
    await read(() => {
      window.header = matrixView.propertyRenderer.editor.inspectorShadow.querySelector('.matrix-display-header');
      window.size = id => header.querySelector('#matrix-' + id);
      size('rows').focus();
    });
    await key('a','KeyA',2); await key('Backspace');
    await ring('complex');
    assert(await read(() => header.isConnected && size('rows').matches(':focus') && size('rows').value === ''), 'a ring refresh preserves the empty size draft');
    await type('3'); await key('Tab');
    assert(await read(() => size('cols').matches(':focus') && size('rows').value === '3'));
    await key('a','KeyA',2); await type('3'); await key('Tab');
    assert.deepEqual(await entries(), [['-2.5','2','0'],['3','4','0'],['0','0','0']]);
    await read(() => size('rows').focus());
    await key('a','KeyA',2); await type('1'); await key('Tab');
    assert.deepEqual(await entries(), [['-2.5','2','0']], 'shrinking the display trims the saved matrix');
    await read(() => input.activeRenderer.editor.inspectorShadow.querySelector('[data-preset="zero"]').click());
    assert.deepEqual(await read(() => api.localAssetSnapshot().assets.find(x => x.id === a.id).data.entries[0]), ['0','0','0']);
    await read(() => panels.importText('matrix:' + a.id, '1,0;0,1'));
    await read(() => { panels.move(input, 'side'); panels.move(input, 'main'); api.setSplitView(true); });
    assert.deepEqual(await read(() => { const data = api.localAssetSnapshot().assets.find(x => x.id === a.id).data; return [data.rows, data.cols]; }), [2,2]);
    await read(() => panels.move(input, 'hidden'));
    assert.equal(await read(() => panels.open('matrix-input', 'matrix:' + a.id, 'side').id), await read(() => input.id), 'reopening an Input restores its hidden instance');
    await read(() => panels.move(input, 'hidden'));
    await read(() => panels.importText('matrix:' + a.id, '1, 0; 0, 1'));
    assert.equal(await read(() => panels.exportText('matrix:' + a.id, 'latex').includes('pmatrix')), true);
    const beforeBad = await read(() => panels.exportText('matrix:' + a.id));
    assert.equal(await read(() => { try { panels.importText('matrix:' + a.id, '1, 2; 3'); return false; } catch (_) { return true; } }), true);
    assert.equal(await read(() => panels.exportText('matrix:' + a.id)), beforeBad);
    await read(() => {
      window.poly = panels.open('matrix-polynomial', 'matrix:' + a.id, 'side');
      const root = poly.propertyRenderer.editor.inspectorShadow;
      root.querySelector('#polynomial-action-variables').value = 'x,y';
      root.querySelector('#polynomial-action-input').value = 'x^2+y';
    });
    const polynomial = 'polynomial-action';
    await prompt('Press Compute.', polynomial);
    await compute(polynomial);
    await waitFor(() => read(() => poly.computation.status === 'current'));
    assert.match(await read(() => panels.exportText('property:' + poly.computation.id, 'latex')), /x/);
    await read(() => {
      const input = poly.propertyRenderer.editor.inspectorShadow.getElementById('polynomial-action-input');
      input.focus(); input.select();
    });
    await key('Backspace');
    await prompt(stale, polynomial);
    const empty = await compute(polynomial);
    assert.deepEqual([empty.text,empty.error], ['', 'Enter a polynomial.']);
    await read(() => poly.propertyRenderer.editor.inspectorShadow.getElementById('polynomial-action-input').focus());
    await type('x+y');
    await prompt(stale, polynomial);
    for (const [name, dataType, row, sage, macaulay2, python] of [
      ['A_{2}', 'integer', ['-1','2'], 'A2 = Matrix(ZZ, [[-1, 2]])', 'A2 = matrix(ZZ, {{-1, 2}})', 'from sympy import Matrix\nA2 = Matrix([[-1, 2]])'],
      ['Q', 'rational', ['1/2','2'], 'Q = Matrix(QQ, [[1/2, 2]])', 'Q = matrix(QQ, {{1/2, 2}})', 'from sympy import Matrix, Rational\nQ = Matrix([[Rational(1, 2), 2]])'],
      ['H', 'complex', ['1/2+i','-i'], 'H = Matrix([[1/2 + I, -I]])', 'H = matrix {{1/2 + ii, -ii}}', 'from sympy import Matrix, Rational, I\nH = Matrix([[Rational(1, 2) + I, -I]])'],
      ['G', 'finite-field', ['-1','2'], 'F = GF(7)\nG = Matrix(F, [[6, 2]])', 'kk = ZZ/7\nG = matrix(kk, {{6, 2}})', 'from sympy import Matrix\np = 7\nG = Matrix([[6, 2]])\n# Reduce a result M with M.applyfunc(lambda x: x % p)']
    ]) {
      const code = await read((name, dataType, row) => {
        const asset = api.createObjectAsset('matrix', { name, data:{ entries:[row], dataType, finiteFieldPrime:7 } });
        return ['sage','macaulay2','python'].map(format => panels.exportText('matrix:' + asset.id, format).replace(/\n +|\n(?=[}\]])/g, ''));
      }, name, dataType, row);
      assert.deepEqual(code, [sage, macaulay2, python], dataType);
    }
    await read(async () => {
      await MathWorkspaceLoader.ensure(['slice']);
      const lie = api.createObjectAsset('lie',{data:{family:'A',rank:3}});
      const built = api.createObjectAsset('matrix',{data:{construction:{lie:'lie:'+lie.id,basis:'simple-roots'}}});
      window.builtView = panels.open('matrix-view','matrix:'+built.id,'main');
    });
    assert.deepEqual(await read(() => {
      const root = builtView.propertyRenderer.editor.inspectorShadow;
      return [root.querySelector('.canvas-size-inline').offsetWidth, root.querySelector('.matrix-display-meta').textContent,
        root.querySelectorAll('.matrix-cell:disabled').length];
    }), [0,'3 × 3 · Real numbers ℝ',9]);
    console.log('PASS Matrix assets, native computations, drafts, sizing, stale results and centralized IO');

    await read(() => {
      window.c = api.createObjectAsset('category', { name: 'C' });
      window.d = api.createObjectAsset('category', { name: 'D' });
      window.f = api.createObjectAsset('functor', { name: 'F', data: { domain: 'category:' + c.id, codomain: 'category:' + c.id } });
      window.cInput = panels.open('category-input', 'category:' + c.id, 'side');
      window.fInput = panels.open('functor-input', 'functor:' + f.id, 'side');
      window.scene = panels.open('category-diagram', 'functor:' + f.id, 'main');
    });
    assert.deepEqual(await read(() => api.localAssetSnapshot().assets.find(x => x.id === f.id).dependencies.map(x => x.id)), [await read(() => c.id)]);
    assert.equal(await read(() => JSON.parse(scene.propertyRenderer.editor.objectIO('export', 'preset')).categories.length), 1);
    await read(() => {
      const root = cInput.activeRenderer.editor.inspectorShadow, preset = root.querySelector('#category-preset-select');
      preset.selectedIndex = 1; root.querySelector('#category-apply-preset').click();
    });
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(x => x.id === c.id).name), await read(() => cInput.activeRenderer.editor.collectAssets().name));
    await read(() => {
      const asset = api.localAssetSnapshot().assets.find(x => x.id === c.id);
      api.updateObjectAsset({ kind: 'category', id: c.id }, { name: 'C', data: { ...asset.data, objectCondition: '' } });
    });
    await read(() => {
      const root = cInput.activeRenderer.editor.inspectorShadow;
      panels.move(cInput, 'side');
      root.querySelector('#category-object-condition-preview').click(); root.querySelector('#category-object-condition').focus();
    });
    await type('daily ');
    assert.equal(await read(() => cInput.activeRenderer.editor.inspectorShadow.querySelector('#category-object-condition').value), 'daily ');
    await type('task');
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(x => x.id === c.id).data.objectCondition), 'daily task');
    await read(() => { const control = fInput.node.querySelector('[data-object-reference="codomain"]'); control.value = 'category:' + d.id; control.dispatchEvent(new Event('change')); });
    assert.equal(await read(() => JSON.parse(scene.propertyRenderer.editor.objectIO('export', 'preset')).categories.length), 2);
    await read(() => scene.propertyRenderer.editor.shadow.querySelector('[data-workspace-asset-key^="category:"]').click());
    assert.equal(await read(() => cInput.assetKey), 'category:' + await read(() => c.id));
    assert.equal(await read(() => fInput.assetKey), 'functor:' + await read(() => f.id));
    await read(() => {
      scene.propertyRenderer.editor.objectIO('layout', [{ id: 'category:' + c.id, x: .2, y: .3 }]);
      api.updateObjectAsset({ kind: 'category', id: c.id }, { data: { ...api.localAssetSnapshot().assets.find(x => x.id === c.id).data, opposite: true } });
    });
    assert.equal(await read(() => JSON.parse(scene.propertyRenderer.editor.objectIO('export', 'preset')).categories.find(x => x.id === 'category:' + c.id).x), .2);
    const scenePreset = await read(() => panels.exportText('property:' + scene.computation.id, 'preset'));
    const count = await read(() => api.localAssetSnapshot().assets.length);
    await read(text => panels.importText('category-graph', text), scenePreset);
    assert.equal(await read(() => api.localAssetSnapshot().assets.length), count + 3);
    assert.equal(await read(() => { try { panels.importText('category-graph', JSON.stringify({ kind: 'category-calculator-prototype', categories: [{id:'x'}], functors: [{id:'f',domainId:'missing',codomainId:'x'}] })); return false; } catch (_) { return true; } }), true);
    assert.equal(await read(() => api.localAssetSnapshot().assets.length), count + 3, 'invalid graph imports are atomic');
    assert.equal(await read(() => panels.listCards().some(card => /Input/.test(card.label))), false);
    await read(() => api.updateObjectAsset({ kind: 'category', id: c.id }, { name: 'RenamedC' }));
    assert.match(await read(() => scene.propertyRenderer.editor.readObjectResult().text), /RenamedC/);
    await read(() => { api.state.snapshot.assets = api.state.snapshot.assets.filter(x => x.id !== c.id && x.id !== a.id); api.applyAssetSnapshot(api.localAssetSnapshot()); });
    assert.equal(await read(() => scene.computation.status), 'invalid');
    assert.equal(await read(() => inv.computation.status), 'missing');
    assert.equal(await read(() => cInput.renderArea.hidden), true);
    assert.equal(await read(() => scene.computation.refs.nodes[0]), 'functor:' + await read(() => f.id));
    await client.send('Emulation.setDeviceMetricsOverride', { width: 760, height: 1000, deviceScaleFactor: 1, mobile: false });
    assert.equal(await read(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    const screenshot = await client.send('Page.captureScreenshot', { format: 'png' });
    const screenshotPath = path.join(os.tmpdir(), 'math-workspace-matrix-category.png'); fs.writeFileSync(screenshotPath, Buffer.from(screenshot.data, 'base64'));
    console.log('Screenshot: ' + screenshotPath);
    assert.deepEqual(errors, []);
    console.log('PASS Category/Functor references, native formulas, self functors, independent views, graph IO and no runtime errors');
  } finally { if (session) { session.client.close(); await stopBrowser(session.browser, session.profile); } await new Promise(resolve => server.close(resolve)); }
}
if (require.main === module) run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

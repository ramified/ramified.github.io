'use strict';

const assert = require('node:assert/strict');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate } = require('./math_workspace_drag_regression_test.js');

async function run() {
  const server = await startServer();
  let session;
  try {
    session = await launchBrowser('http://127.0.0.1:' + server.address().port + '/math_workspace.html');
    const { client } = session;
    const read = (fn, ...args) => evaluate(client, '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')');
    await waitFor(() => read(() => !!window.MathWorkspaceObjectPanels), 20000, 'workspace panels');
    const keys = await read(() => {
      window.panels = MathWorkspaceObjectPanels;
      window.api = MathWorkspaceAssetsTest;
      const young = (name, rows) => 'young:' + api.createObjectAsset('young', { name, data: { rows } }).id;
      const lambda = young('Long Young diagram name for the first operand', [2, 1]);
      const mu = young('Long Young diagram name for the second operand', [1]);
      const nu = young('Target partition', [3, 1]);
      window.lr = panels.open('lr', '', 'side', { refs: { lambda, mu } });
      window.ref = (panel, role) => panel.references.querySelector(`[data-object-reference="${role}"]`);
      window.add = (panel, label) => panel.references.querySelector(`button[aria-label="Add ${label}"]`);
      window.visible = control => !!control?.checkVisibility();
      window.choose = (select, value) => {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      };
      window.targetState = () => ({
        row: visible(ref(lr, 'nu')),
        add: visible(add(lr, 'Target ν')),
        focused: document.activeElement === ref(lr, 'nu'),
        value: ref(lr, 'nu').value
      });
      return { lambda, mu, nu };
    });
    assert.deepEqual(await read(() => targetState()), { row: false, add: true, focused: false, value: '' });
    assert.equal(await read(() => add(lr, 'Target ν').textContent), '+ ν');
    // + ν sits on the λ ⊗ μ line.
    assert.equal(await read(() => add(lr, 'Target ν').closest('.workspace-reference-operands') === ref(lr, 'lambda').closest('.workspace-reference-operands')), true);
    assert.deepEqual(await read(() => ['lambda', 'mu'].map(role => {
      const select = ref(lr, role);
      return [select.labels.length, select.selectedOptions[0].textContent, select.getAttribute('aria-label')];
    })), [[0, 'Long Young diagram name for the first operand (2,1)', 'Young diagram λ'], [0, 'Long Young diagram name for the second operand (1)', 'Young diagram μ']]);
    // Rank mode is a Stable / Fixed rank switch.
    assert.deepEqual(await read(() => lr.lrModeButtons.map(([node]) => [node.textContent, node.getAttribute('aria-pressed')])),
      [['Stable (GL)', 'true'], ['Fixed rank', 'false']]);
    assert.equal(await read(() => visible(ref(lr, 'lie')) || visible(add(lr, 'Lie type'))), false);

    async function checkLayout(location) {
      const layout = await read(() => {
        const lambda = ref(lr, 'lambda'), mu = ref(lr, 'mu');
        const pair = lambda.closest('.workspace-reference-operands');
        const operator = pair.querySelector(':scope > span');
        const a = lambda.getBoundingClientRect(), b = mu.getBoundingClientRect(), op = operator.getBoundingClientRect();
        return {
          location: lr.location,
          panelWidth: lr.node.clientWidth,
          deltaTop: Math.abs(a.top - b.top),
          operator: operator.textContent,
          between: a.right <= op.left && op.right <= b.left,
          overflow: Math.max(...[pair, lr.references, lr.node].map(node => node.scrollWidth - node.clientWidth))
        };
      });
      assert.equal(layout.location, location);
      if (location === 'side') assert(layout.panelWidth >= 320 && layout.panelWidth <= 360, JSON.stringify(layout));
      assert(layout.deltaTop <= 2 && layout.between, JSON.stringify(layout));
      assert.equal(layout.operator, '⊗');
      assert(layout.overflow <= 1, JSON.stringify(layout));
    }
    await checkLayout('side');
    await read(() => lr.moveButton.click());
    await checkLayout('main');
    await read(() => panels.move(lr, 'side'));

    await read(() => add(lr, 'Target ν').focus());
    for (const type of ['keyDown', 'keyUp']) {
      await client.send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    }
    assert.deepEqual(await read(() => targetState()), { row: true, add: false, focused: true, value: '' });
    await read(key => choose(ref(lr, 'nu'), key), keys.nu);
    await read(() => ref(lr, 'nu').blur());
    assert.deepEqual(await read(() => targetState()), { row: true, add: false, focused: false, value: keys.nu });
    await read(() => {
      ref(lr, 'nu').focus();
      choose(ref(lr, 'nu'), '');
    });
    assert.deepEqual(await read(() => targetState()), { row: true, add: false, focused: true, value: '' });
    await read(() => ref(lr, 'nu').blur());
    assert.deepEqual(await read(() => targetState()), { row: false, add: true, focused: false, value: '' });

    const actions = await read(() => [...ref(lr, 'lambda').options].slice(-3).map(option => [option.textContent, option.disabled]));
    assert.equal(actions[0][1], true);
    assert.deepEqual(actions.slice(1), [['New Young diagram…', false], ['Edit λ…', false]]);
    const youngCount = await read(() => api.state.snapshot.assets.filter(asset => asset.kind === 'young').length);
    const created = await read(() => {
      const select = ref(lr, 'lambda');
      choose(select, [...select.options].find(option => option.textContent === 'New Young diagram…').value);
      return lr.computation.refs.lambda;
    });
    assert.notEqual(created, keys.lambda);
    assert.equal(await read(() => api.state.snapshot.assets.filter(asset => asset.kind === 'young').length), youngCount + 1);
    assert.equal(await read(() => ref(lr, 'lambda').value), created);
    await read(key => {
      window.modify = panels.find('young-input', key);
      if (!modify || modify.closed) throw new Error('New Young diagram did not open Modify');
      panels.move(modify, 'hidden');
      const select = ref(lr, 'lambda');
      choose(select, [...select.options].find(option => option.textContent === 'Edit λ…').value);
    }, created);
    assert.deepEqual(await read(() => [modify.closed, modify.assetKey, lr.computation.refs.lambda, ref(lr, 'lambda').value]),
      [false, created, created, created]);

    const dropped = await read(key => {
      const select = ref(lr, 'mu');
      choose(select, '');
      const canEdit = [...select.options].some(option => option.textContent === 'Edit μ…');
      const dataTransfer = new DataTransfer();
      dataTransfer.setData('application/x-math-workspace-asset', key);
      select.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }));
      return [canEdit, lr.computation.refs.mu, select.value];
    }, keys.lambda);
    assert.deepEqual(dropped, [false, keys.lambda, keys.lambda]);

    const otherPanels = await read(mu => {
      const lattice = panels.open('lattice-character');
      const geometry = panels.open('geometry-view');
      const power = panels.open('plethysm', '', 'side', { refs: { mu }, settings: { mode: 'advanced', degree: 2 } });
      const branch = panels.open('branching', '', 'side', { rule: 'sum-gl' });
      const advanced = [visible(ref(power, 'lambda')), visible(add(power, 'Outer diagram λ'))];
      choose(power.powerMode, 'symmetric');
      return {
        lattice: [visible(ref(lattice, 'variety')), visible(add(lattice, 'Toric variety'))],
        geometry: [visible(ref(geometry, 'asset')), !!add(geometry, 'Object')],
        advanced,
        symmetric: [visible(ref(power, 'lambda')), visible(add(power, 'Outer diagram λ'))],
        branching: [visible(ref(branch, 'mu')), visible(add(branch, 'Young diagram μ'))]
      };
    }, keys.mu);
    assert.deepEqual(otherPanels, {
      lattice: [false, true], geometry: [true, false], advanced: [false, true],
      symmetric: [false, false], branching: [false, false]
    });

    const savedTarget = await read(async key => {
      add(lr, 'Target ν').click();
      choose(ref(lr, 'nu'), key);
      const id = lr.id, backup = panels.exportText('workspace');
      const saved = JSON.parse(backup).panels.find(panel => panel.id === id);
      choose(ref(lr, 'nu'), '');
      await panels.importText('workspace', backup);
      window.lr = panels.panels.get(id);
      return saved.computation.refs.nu;
    }, keys.nu);
    assert.equal(savedTarget, keys.nu);
    assert.deepEqual(await read(() => targetState()), { row: true, add: false, focused: false, value: keys.nu });
    console.log('PASS optional references, LR layout and operand actions, asset drop, and backup restore');
  } finally {
    if (session) {
      session.client.close();
      await stopBrowser(session.browser, session.profile);
    }
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

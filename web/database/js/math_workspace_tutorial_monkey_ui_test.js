'use strict';

const assert = require('node:assert/strict');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, mouse } = require('./math_workspace_drag_regression_test.js');

const guide = '#workspace-tutorial-guide';
const next = { selector: `${guide} .workspace-tutorial-actions button:nth-child(2)` };
const back = { selector: `${guide} .workspace-tutorial-actions button:first-child` };
const close = { selector: `${guide} .workspace-tutorial-close` };
const assetsBackground = { selector: '[data-assets-content]' };
const newObject = { selector: '[data-assets-create]' };
const young = { selector: '#workspace-create-dialog [data-create-group] [data-create-kind="young"]' };
const compute = { selector: '#compute-schur', panel: 'lr', shadow: 'inspectorShadow' };
const fixed = { selector: '.workspace-lr-mode button:nth-child(2)' };
const stable = { selector: '.workspace-lr-mode button:first-child' };
const boxLimit = 15;
const tooBig = "That's too big to compute — keep λ and μ to 15 boxes in total.";
const lambdaTooBig = "That's too big — keep λ to 14 boxes or fewer.";
const roles = ['lambda', 'mu'];
const outside = [
  fixed,
  { selector: '[data-panel-type="lr"] select[data-object-reference="lambda"]' },
  { selector: '[data-panel-type="lr"] select[data-object-reference="mu"]' },
  { selector: '[data-workspace-io-tab="import"]' },
  { selector: '[data-workspace-io-tab="export"]' },
  { selector: '#workspace-add-card' },
  { selector: '#workspace-settings' },
  { selector: '[data-canvas-tab="assets"]' }
];

function seeds(args) {
  const flag = args[0];
  const value = flag === '--seed' ? args[1] : flag?.split('=')[1];
  const base = flag === undefined ? 20261216 : Number(value);
  assert(flag === undefined || ((flag === '--seed' && args.length === 2 || flag.startsWith('--seed=') && args.length === 1)
    && /^\d+$/.test(value) && Number.isInteger(base) && base <= 0xffffffff), 'Usage: node js/math_workspace_tutorial_monkey_ui_test.js [--seed <uint32>]');
  return [base, (base + 1) >>> 0, (base + 2) >>> 0];
}

function randomSource(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

async function run(runSeeds) {
  const server = await startServer();
  const url = `http://127.0.0.1:${server.address().port}/math_workspace.html`;
  let session;
  try {
    session = await launchBrowser('about:blank');
    const { client } = session;
    const read = (fn, ...args) => evaluate(client, `(${fn})(...${JSON.stringify(args)})`);
    const deadEnds = [];
    client.socket.addEventListener('message', event => {
      const { method, params } = JSON.parse(String(event.data));
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error'
        && params.args[0]?.value === 'tutorial dead end') deadEnds.push(params.stackTrace);
    });
    await client.send('Runtime.enable');
    await client.send('Page.enable');

    async function reset() {
      await client.send('Page.navigate', { url });
      await waitFor(() => read(() => !!window.MathWorkspaceTutorialAPI && !window.tutorialProbe));
      await read(() => {
        const api = MathWorkspaceTutorialAPI;
        const panel = id => api.panels().find(item => !item.closed && (item.id === id || item.definition.id === id));
        const find = ({ selector, panel: id, shadow }) => {
          const item = id && panel(id);
          const root = shadow ? item?.propertyRenderer?.editor?.[shadow] : id ? item?.node : document;
          return root?.querySelector(selector);
        };
        const parent = node => node.parentElement || node.getRootNode().host;
        const contains = (element, node) => {
          for (; node; node = parent(node)) if (node === element) return true;
          return false;
        };
        const hit = (x, y) => {
          let element = document.elementFromPoint(x, y), child;
          while ((child = element?.shadowRoot?.elementFromPoint(x, y)) && child !== element) element = child;
          return element;
        };
        const point = (element, fractions) => {
          if (!element?.checkVisibility({ visibilityProperty: true })) return null;
          const { left, top, width, height, right, bottom } = element.getBoundingClientRect();
          const startX = Math.max(left, 0), endX = Math.min(right, innerWidth);
          const startY = Math.max(top, 0), endY = Math.min(bottom, innerHeight);
          if (endX <= startX || endY <= startY) return null;
          const sample = fractions ? [[left + width * fractions[0], top + height * fractions[1]]]
            : [0.5, 0.25, 0.75].flatMap(a => [0.5, 0.25, 0.75]
              .map(b => [startX + (endX - startX) * a, startY + (endY - startY) * b]));
          const candidate = sample.find(([x, y]) => contains(element, hit(x, y)));
          return candidate && { x: candidate[0], y: candidate[1] };
        };
        const probe = window.tutorialProbe = { panel, find, point, hit };
        const tutorial = MathWorkspaceTutorialCatalog.tutorials.find(item => item.id === 'young-lr');
        for (const [mode, steps] of [['guide', tutorial.steps], ['walkthrough', tutorial.walkthroughSteps]]) {
          steps.forEach((step, index) => {
            const target = step.target;
            step.target = function (...args) {
              const cue = target.apply(this, args);
              const [state] = args;
              probe.cue = { index: step.tip ? 'tip' : index + 1, mode, element: cue.element,
                protected: [cue.element, cue.menu, ...(cue.highlights || []), ...(cue.avoid || []),
                  ...(step.workArea?.(state) || []), ...(step.avoid?.(state) || [])] };
              return cue;
            };
          });
        }
      });
    }

    async function press({ x, y }, count = 1, button = 'left') {
      await mouse(client, 'mouseMoved', x, y, 0);
      if (button === 'right') {
        const fields = { x, y, button, clickCount: 1, pointerType: 'mouse' };
        await client.send('Input.dispatchMouseEvent', { ...fields, type: 'mousePressed', buttons: 2 });
        await client.send('Input.dispatchMouseEvent', { ...fields, type: 'mouseReleased', buttons: 0 });
        return;
      }
      await mouse(client, 'mousePressed', x, y, 1);
      await mouse(client, 'mouseReleased', x, y, 0);
      if (count === 2) {
        const fields = { x, y, button: 'left', clickCount: 2, pointerType: 'mouse' };
        await client.send('Input.dispatchMouseEvent', { ...fields, type: 'mousePressed', buttons: 1 });
        await client.send('Input.dispatchMouseEvent', { ...fields, type: 'mouseReleased', buttons: 0 });
      }
    }

    async function click(control, { fractions, count, activation, button } = {}) {
      const observed = activation !== undefined;
      const point = await waitFor(() => read(async (control, fractions, observed) => {
        const probe = tutorialProbe, element = probe.find(control);
        if (!element) return null;
        if (!probe.point(element, fractions)) element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        const before = element.getBoundingClientRect();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const after = element.getBoundingClientRect();
        if (['left', 'top', 'width', 'height'].some(key => Math.abs(before[key] - after[key]) > 1)) return null;
        const position = probe.point(element, fractions);
        if (position && observed) {
          probe.activated = false;
          probe.observer = new AbortController();
          element.addEventListener('click', event => { probe.activated = event.isTrusted; },
            { once: true, signal: probe.observer.signal });
        }
        return position;
      }, control, fractions, observed), 5000, `real click target ${control.selector}`);
      await press(point, count, button);
      if (observed) {
        const fired = await read(() => {
          tutorialProbe.observer.abort();
          return tutorialProbe.activated;
        });
        assert.equal(fired, activation, `${control.selector} ${activation ? 'accepts' : 'blocks'} a trusted click`);
      }
    }

    const frame = () => read(async (guide, next) => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const bar = document.querySelector(guide);
      if (!bar) return null;
      const probe = tutorialProbe, cue = probe.cue?.element;
      const nextButton = document.querySelector(next.selector);
      const editor = probe.panel('lr')?.propertyRenderer?.editor;
      const output = editor?.inspectorShadow?.getElementById('schur-out') || editor?.shadow?.getElementById('schur-out');
      const bounds = bar.getBoundingClientRect();
      const modal = document.querySelector('dialog:modal');
      const overlap = probe.cue?.protected.filter(node => {
        if (!node?.checkVisibility({ visibilityProperty: true }) || bar.contains(node) || modal && !modal.contains(node)) return false;
        const rect = node.getBoundingClientRect();
        return rect.left < bounds.right && rect.right > bounds.left && rect.top < bounds.bottom && rect.bottom > bounds.top;
      }).map(node => node.id || node.dataset.assetKey || node.tagName);
      return {
        step: bar.dataset.step === 'tip' ? 'tip' : Number(bar.dataset.step),
        cueStep: probe.cue?.index,
        message: bar.querySelector('[aria-live]').textContent,
        done: !nextButton.disabled && nextButton.ariaDisabled !== 'true',
        primaryLabel: nextButton.textContent,
        capped: /Stable type A decomposition capped at \d+ total boxes\./.test(output?.textContent || ''),
        cueReachable: !!cue?.checkVisibility({ visibilityProperty: true }) && !cue.matches(':disabled') && !cue.closest('[inert]'),
        cueHit: !!probe.point(cue),
        hint: bar.querySelector('[role="status"]').textContent, overlap
      };
    }, guide, next);

    async function expect(step, done) {
      return waitFor(async () => {
        const current = await frame();
        return current?.step === step && current.done === done && current;
      }, 5000, `step ${step} with primary action ${done ? 'enabled' : 'disabled'}`);
    }

    async function alive(where) {
      let current = await frame();
      assert(current, `${where}: tutorial is still running`);
      // I5: nothing (for example a top-layer popover) may cover the bar's primary button.
      const covering = await read(next => {
        const bar = document.querySelector('#workspace-tutorial-guide');
        const button = document.querySelector(next.selector);
        const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (y < 0 || y > innerHeight) return 'outside viewport';
        let hit = document.elementFromPoint(x, y);
        if (bar.contains(hit)) return null;
        while (hit?.shadowRoot) { const inner = hit.shadowRoot.elementFromPoint(x, y); if (!inner || inner === hit) break; hit = inner; }
        return `${hit?.tagName}.${hit?.className}`;
      }, next);
      assert.equal(covering, null, `${where}: ${current.primaryLabel} is not covered`);
      assert.deepEqual(current.overlap, [], `${where}: the bar clears the step's work area and result (I6)`);
      assert.deepEqual(deadEnds, [], `${where}: no tutorial dead end was logged`);
      if (current.capped) assert.doesNotMatch(current.message, /^Now hit Compute/, `${where}: the cap needs a recovery cue`);
      if (!current.done || current.step === 'tip') {
        assert.equal(current.cueStep, current.step, `${where}: cue belongs to the current step`);
        assert(current.cueReachable, `${where}: ${current.message}`);
        if (!current.cueHit) {
          await read(() => tutorialProbe.cue.element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
          current = await frame();
        }
        assert(current?.cueHit, `${where}: the cue can receive a real click`);
      }
      return current;
    }

    async function openWalkthrough({ fixedRank = false } = {}) {
      await reset();
      await read(() => MathWorkspaceTutorials.start('young-lr', 'result'));
      await waitFor(() => read(() => !!document.querySelector('#workspace-tutorial-note button.btn')));
      await read(() => MathWorkspaceTutorialAPI.preparePropertyExport(tutorialProbe.panel('lr')));
      if (fixedRank) await click(fixed, { activation: true });
      await click({ selector: '#workspace-tutorial-note button.btn:not(.btn-ghost)' });
      await expect(1, false);
    }

    const state = () => read(() => {
      const api = MathWorkspaceTutorialAPI, lr = tutorialProbe.panel('lr');
      return {
        assets: api.snapshot().assets, selected: api.selected(),
        panels: api.panels().map(({ id, closed, location, collapsed }) => [id, closed, location, collapsed]),
        lr: lr && [lr.computation.refs, lr.computation.settings.fixedRank, lr.computation.status],
        canvas: [...document.querySelectorAll('#workspace-canvas-tabs [data-shown-in], #workspace-canvas-tabs [aria-selected="true"]')]
          .map(tab => [tab.dataset.canvasTab, tab.dataset.shownIn, tab.ariaCurrent]),
        io: document.querySelector('[data-workspace-io-tab][aria-selected="true"]')?.dataset.workspaceIoTab,
        picker: !!document.querySelector('#workspace-card-picker:not([hidden])'),
        settings: !!document.querySelector('dialog:modal')
      };
    });

    async function blocked(label, controls = outside) {
      const before = await state();
      for (const control of controls) {
        await click(control, { activation: false });
        assert.equal((await frame())?.hint, 'Try the highlighted spot.', `${label}: ${control.selector} is blocked`);
        assert.deepEqual(await state(), before, `${label}: ${control.selector} leaves the workspace unchanged`);
      }
    }

    const diagram = role => read(role => {
      const api = MathWorkspaceTutorialAPI;
      const asset = api.snapshot().assets.find(asset => asset.name === '\\' + role);
      const key = api.assetKey(asset);
      const panel = api.panels().find(item => !item.closed && item.definition.id === 'young-view' && item.computation.refs.lambda === key);
      return { rows: asset.data.rows, key, panel: panel?.id };
    }, role);
    const diagramControl = (panel, selector) => ({ panel, shadow: 'shadow', selector });

    async function cell(role, row, col) {
      const { panel } = await diagram(role);
      const [rows, cols] = await read(panel => ['#grid-rows', '#grid-cols']
        .map(selector => Number(tutorialProbe.find({ panel, shadow: 'shadow', selector }).value)), panel);
      const control = diagramControl(panel, '#yd-canvas');
      assert(row <= rows && col <= cols, `${role} cell (${row}, ${col}) is inside the grid`);
      await click(control, { fractions: [(col - 0.5) / cols, (row - 0.5) / rows] });
    }

    async function toggle(role) {
      const { rows, panel } = await diagram(role);
      const width = await read(control => Number(tutorialProbe.find(control).value), diagramControl(panel, '#grid-cols'));
      const add = (rows[0] || 0) < width;
      const row = add ? 1 : rows.length;
      const col = add ? (rows[0] || 0) + 1 : rows.at(-1);
      const changed = rows.slice();
      changed[row - 1] = add ? col : col - 1;
      await cell(role, row, col);
      assert.deepEqual((await diagram(role)).rows, changed.filter(Boolean), `${role} cell toggles`);
      return { row, col, rows };
    }

    const boxCount = rows => rows.reduce((total, row) => total + row, 0);

    async function growOversized() {
      await cell('lambda', 4, 5);
      await cell('mu', 3, 5);
      assert.deepEqual((await diagram('lambda')).rows, [5, 5, 5, 5]);
      assert.deepEqual((await diagram('mu')).rows, [5, 5, 5]);
    }

    async function shrinkDiagrams() {
      let lambda = (await diagram('lambda')).rows, mu = (await diagram('mu')).rows;
      while (boxCount(lambda) + boxCount(mu) > boxLimit) {
        const shrinkLambda = boxCount(lambda) >= boxCount(mu);
        const role = shrinkLambda ? 'lambda' : 'mu';
        const rows = shrinkLambda ? lambda : mu;
        // The last cell of the last row is a removable corner.
        await cell(role, rows.length, rows.at(-1));
        const updated = (await diagram(role)).rows;
        assert.equal(boxCount(updated), boxCount(rows) - 1, `${role} loses one box`);
        if (shrinkLambda) lambda = updated;
        else mu = updated;
      }
    }

    async function diagrams(roles) {
      for (const role of roles) {
        const { panel } = await diagram(role);
        for (const selector of ['#grid-rows', '#grid-cols']) {
          const control = diagramControl(panel, selector);
          await click(control, { fractions: [0.3, 0.5] });
          assert(await read(control => {
            const input = tutorialProbe.find(control);
            return input.getRootNode().activeElement === input;
          }, control), `${role} ${selector} accepts focus`);
        }
        // This step edits the diagram. Display options stays outside its work area.
        const options = diagramControl(panel, '.workspace-young-display-options > summary');
        await click(options);
        assert.equal(await read(control => tutorialProbe.find(control).getRootNode()
          .querySelector('.workspace-young-display-options')?.open ?? false, options), false,
          `${role} display options stay closed`);
        const { row, col, rows } = await toggle(role);
        await cell(role, row, col);
        assert.deepEqual((await diagram(role)).rows, rows, `${role} cell edit is reversible`);
      }
    }

    async function calculate() {
      await click(compute, { activation: true });
      await expect(2, true);
      assert.equal(await read(() => tutorialProbe.panel('lr').computation.status), 'current');
    }

    async function finishWalkthrough() {
      assert.equal((await expect(2, true)).primaryLabel, 'Done');
      await finishQuietly();
    }

    async function finishQuietly() {
      const before = await state();
      await click(next);
      assert.equal(await frame(), null);
      assert.equal(await read(() => !!document.querySelector(
        '#workspace-tutorial-ring, #workspace-tutorial-note, body[data-tutorial-guide]')), false);
      assert.equal(await read(() => tutorialProbe.panel('lr').computation.status), 'current');
      assert.deepEqual(await state(), before, 'Done keeps the diagrams and panel layout');
    }

    async function matrix() {
      const outsideReshape = [...outside, compute];
      await openWalkthrough();
      await blocked('reshape entry', outsideReshape);
      await diagrams(roles);
      // diagrams() edits each diagram and reverses the edit; a real edit completes reshape even if reversed.
      await expect(1, true);
      await cell('lambda', 1, 4);
      await expect(1, true);
      await blocked('reshape done', outsideReshape);
      await diagrams(roles);
      await cell('lambda', 1, 4);
      await expect(1, true);
      await blocked('reshape returned to the example', outsideReshape);
      await diagrams(roles);
      await growOversized();
      assert.equal((await expect(1, false)).message, tooBig);
      await click(next, { activation: true });
      assert.equal((await expect(1, false)).hint, '');
      await shrinkDiagrams();
      await expect(1, true);
      await click(next);

      await expect(2, false);
      await blocked('Compute entry');
      await diagrams(roles);
      await calculate();
      await blocked('Compute done');
      await calculate();
      await diagrams(roles);
      await expect(2, false);
      await blocked('Compute undone');
      await diagrams(roles);
      await calculate();
      await growOversized();
      assert.equal((await expect(2, false)).message, tooBig);
      assert.equal(await read(() => tutorialProbe.panel('lr').computation.status), 'stale');
      await click(compute, { activation: true });
      await waitFor(async () => (await frame())?.capped, 5000, 'stable LR engine cap warning');
      assert.equal((await alive('Compute cap recovery')).message, tooBig);
      assert.equal(await read(() => tutorialProbe.panel('lr').computation.status), 'stale',
        'Compute rejected the edited operands, so there is still no current result');
      await finishAction(2);
      assert.equal((await frame()).capped, false);
      await click(back);
      await expect(1, true);
      await blocked('reshape via Back', outsideReshape);
      await diagrams(roles);
      await expect(1, true);
      await click(next);
      await blocked('Compute revisited after Back');
      await diagrams(roles);
      await calculate();
      await finishWalkthrough();

      await openWalkthrough({ fixedRank: true });
      await cell('lambda', 1, 4);
      await expect(1, true);
      await click(next);
      assert.match((await alive('stored Fixed rank')).message, /Switch back to Stable \(GL\) to compute/);
      await click(stable, { activation: true });
      await calculate();
      await blocked('Stable recovery');

      await reset();
      await read(() => MathWorkspaceTutorials.start('young-lr', 'guide'));
      await expect(1, false);
      await click({ selector: '[data-assets-create]' });
      await click({ selector: '#workspace-create-dialog [data-create-group] [data-create-kind="young"]' });
      await expect(1, true);
      await click(next);
      const { key } = await diagram('lambda');
      await click({ selector: `[data-asset-key="${key}"]` }, { count: 2 });
      // Expose the outside controls in the fresh guide so every blocked click is exercised.
      await read(key => {
        const api = MathWorkspaceTutorialAPI;
        const lr = api.openPanel('lr', '', 'side', { refs: { lambda: key, mu: '', nu: '' } });
        api.preparePropertyExport(lr);
      }, key);
      await expect(2, false);
      await blocked('draw entry');
      await diagrams(['lambda']);
      await cell('lambda', 1, 1);
      await expect(2, true);
      await blocked('draw done');
      await diagrams(['lambda']);
      await cell('lambda', 1, 1);
      await expect(2, false);
      await blocked('draw undone');
      await diagrams(['lambda']);
      await cell('lambda', 3, 5);
      assert.deepEqual((await diagram('lambda')).rows, [5, 5, 5]);
      assert.equal((await expect(2, false)).message, lambdaTooBig);
      await click(next, { activation: true });
      assert.equal((await expect(2, false)).hint, '');
      await cell('lambda', 3, 5);
      assert.deepEqual((await diagram('lambda')).rows, [5, 5, 4]);
      await expect(2, true);
      await click(next);
      await expect(3, false);
      await click(back);
      await expect(2, true);
      await blocked('draw via Back');
      await diagrams(['lambda']);
      await alive('state matrix complete');
      console.log('PASS tutorial state matrix, LR box limit and Stable (GL) recovery');
    }

    async function finalTip() {
      await reset();
      await read(() => MathWorkspaceTutorials.start('young-lr', 'guide'));
      for (const [step, role] of [[1, 'lambda'], [3, 'mu']]) {
        await expect(step, false);
        await read(() => MathWorkspaceTutorials.skip());
        await expect(step + 1, false);
        const { key } = await diagram(role);
        await click({ selector: `[data-asset-key="${key}"]` }, { count: 2 });
        await waitFor(async () => (await diagram(role)).panel);
        await read(() => MathWorkspaceTutorials.skip());
      }
      for (const step of [5, 6]) {
        await expect(step, false);
        await read(() => MathWorkspaceTutorials.skip());
      }
      assert.equal((await expect(7, false)).primaryLabel, 'Next');
      await click(compute, { activation: true });
      assert.match((await expect(7, true)).message, /Press Next\.$/);
      await click(next);
      const tip = await alive('final tip entry');
      assert.equal(tip.step, 'tip');
      assert.equal(tip.done, true);
      assert.equal(tip.primaryLabel, 'Done');
      assert.match(tip.message, /^Drag the λ tab onto the left pane/);
      const { panel } = await diagram('mu');
      await blocked('final tip', [compute, diagramControl(panel, '#yd-canvas')]);
      await finishQuietly();
      console.log('PASS final tip follows Compute, blocks edits and allows Done without dragging');
    }

    async function finishAction(step) {
      if ((await frame()).done) return;
      if (step === 1) {
        for (const role of roles) if (!(await diagram(role)).rows.length) await cell(role, 1, 1);
        await shrinkDiagrams();
        if (!(await frame()).done) await toggle('lambda');
      } else {
        await shrinkDiagrams();
        await click(compute, { activation: true });
      }
      await expect(step, true);
    }

    async function randomPoint(random, current) {
      const { width, height } = await read(() => ({ width: innerWidth, height: innerHeight }));
      const avoid = current.primaryLabel === 'Done' ? [close, next] : [close];
      for (;;) {
        const point = { x: Math.floor(random() * width), y: Math.floor(random() * height) };
        const endsTour = await read(({ x, y }, avoid) => avoid.some(control =>
          tutorialProbe.find(control)?.contains(tutorialProbe.hit(x, y))), point, avoid);
        if (!endsTour) return point;
      }
    }

    async function monkeyCreate(random) {
      await reset();
      await read(() => MathWorkspaceTutorials.start('young-lr', 'guide'));
      await expect(1, false);
      const menuOpen = () => read(() => !document.querySelector('#workspace-assets-context-menu').hidden);
      const rightClick = () => click(assetsBackground, { button: 'right', fractions: [0.5, 0.8] });
      const escape = async () => {
        const key = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 };
        await client.send('Input.dispatchKeyEvent', { ...key, type: 'keyDown' });
        await client.send('Input.dispatchKeyEvent', { ...key, type: 'keyUp' });
      };
      for (let attempt = 0; attempt < 6; attempt++) {
        const open = await menuOpen();
        const actions = open ? [escape, () => click(newObject)] : [rightClick];
        await actions[Math.floor(random() * actions.length)]();
        assert.equal(await menuOpen(), !open);
        assert(!(await frame()).done, 'dismissing the menu leaves the create step incomplete');
      }
      if (await menuOpen()) await escape();
      await click(newObject);
      await click(young);
      await expect(1, true);
      const { assets } = await state();
      for (let attempt = 0; attempt < 6; attempt++) {
        const open = await menuOpen();
        const actions = open ? [escape, () => click({ selector: '[data-workspace-add-tab]' })] : [rightClick];
        await actions[Math.floor(random() * actions.length)]();
        assert.equal(await menuOpen(), !open);
        const current = await alive('after creating λ');
        assert.equal(current.step, 1);
        assert(current.done);
        assert.deepEqual((await state()).assets, assets);
      }
      if (await menuOpen()) await escape();
      await escape();
      assert.equal(await frame(), null, 'Escape exits with no layer open');
    }

    async function monkey(seed) {
      console.log(`Tutorial monkey seed ${seed}`);
      const random = randomSource(seed);
      await monkeyCreate(randomSource(seed));
      await openWalkthrough();
      for (let step = 1; step <= 2; step++) {
        async function returnToStep(where) {
          const after = await alive(where);
          if (after.step > step) {
            await click(back);
            await expect(1, true);
          }
          if (after.step < step) {
            await finishAction(after.step);
            await click(next);
          }
          assert.equal((await alive(where)).step, step, `${where}: returned to the step under test`);
        }
        for (let attempt = 1; attempt <= 60; attempt++) {
          const where = `seed ${seed}, step ${step}, click ${attempt}`;
          await press(await randomPoint(random, await frame()));
          await returnToStep(where);
          if (random() < 0.1) {
            // On step 2, reserve Done for the end of the run.
            await click(step === 1 ? next : back);
            await returnToStep(`${where}, ${step === 1 ? 'Next' : 'Back'}`);
          }
        }
        await finishAction(step);
        if (step === 1) {
          await click(next);
          assert.equal((await alive(`seed ${seed}, Next from step 1`)).step, 2);
        }
      }
      await finishWalkthrough();
      assert.deepEqual(deadEnds, []);
      console.log(`PASS tutorial monkey seed ${seed}`);
    }

    await matrix();
    await finalTip();
    for (const seed of runSeeds) await monkey(seed);
  } finally {
    if (session) {
      session.client.close();
      await stopBrowser(session.browser, session.profile);
    }
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

Promise.resolve().then(() => {
  const args = process.argv.slice(2);
  const index = args.findIndex(arg => arg === '--tutorial' || arg.startsWith('--lesson='));
  const tutorial = index < 0 ? 'young-lr' : args[index] === '--tutorial'
    ? args.splice(index, 2)[1] : args.splice(index, 1)[0].slice('--lesson='.length);
  const characters = ['irreducible', 'mirrors', 'verma', 'tensor-products', 'plethysm'];
  const chambers = ['weyl-chambers', 'kl-polynomials'];
  const knots = ['knots', 'knot-stroke', 'knot-tiles', 'knot-preset', 'knot-pd'];
  const matrices = ['matrix', 'matrix-operations', 'matrix-lattice', 'matrix-export'];
  const classes = ['sheaf-classes', 'ideal-sheaf-classes', 'class-extra-information', 'new-sheaves'];
  assert(['young-lr', 'hodge-ci', ...classes, 'cube', 'tropical', 'toric', ...matrices, ...characters, ...chambers, ...knots].includes(tutorial), 'Unknown tutorial');
  const runSeeds = seeds(args);
  if (classes.includes(tutorial)) return require('./math_workspace_tutorial_classes_ui_test.js').run({ lesson: tutorial, seeds: runSeeds });
  if (matrices.includes(tutorial)) return require('./math_workspace_tutorial_matrix_ui_test.js').run({ lesson: tutorial, seeds: runSeeds });
  if (tutorial === 'toric') return require('./math_workspace_tutorial_toric_ui_test.js').run({ seeds: runSeeds });
  if (knots.includes(tutorial)) return require('./math_workspace_tutorial_knots_ui_test.js').run({ lesson: tutorial, seeds: runSeeds, monkey: true });
  if (chambers.includes(tutorial)) return require('./math_workspace_tutorial_weyl_ui_test.js').run({ lesson: tutorial, seeds: runSeeds });
  if (characters.includes(tutorial)) {
    const viewports = ['1280x720'];
    if (tutorial === 'tensor-products' || tutorial === 'plethysm') viewports.push('390x740');
    return require('./math_workspace_tutorial_verma_ui_test.js').run({ lesson: tutorial, seeds: runSeeds, viewports });
  }
  if (tutorial === 'tropical') return require('./math_workspace_tutorial_tropical_ui_test.js').run({ seeds: runSeeds });
  if (tutorial === 'cube') return require('./math_workspace_tutorial_cube_ui_test.js').run({ seeds: runSeeds });
  return tutorial === 'hodge-ci' ? require('./math_workspace_tutorial_hodge_ci_ui_test.js').run({ seeds: runSeeds }) : run(runSeeds);
}).catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});

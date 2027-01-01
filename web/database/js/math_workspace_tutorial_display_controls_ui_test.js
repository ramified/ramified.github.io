'use strict';

// Run all guides, a one-based shard (--part=1/6), or a comma-separated list of lesson IDs.
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser, guide } = require('./math_workspace_tutorial_scene_ui');
const args = process.argv.slice(2);
const [part, parts] = (args.find(a => a.startsWith('--part=')) || '--part=1/1').slice(7).split('/').map(Number);
assert(Number.isInteger(part) && Number.isInteger(parts) && part >= 1 && part <= parts, 'Use --part=i/n with 1 <= i <= n');
const only = args.filter(a => !a.startsWith('--part=')).flatMap(a => a.split(','));
const review = path.join(__dirname, '../implement_plan/ui_review_screens/closed-surfaces');

function audit() {
  const holes = [...document.querySelectorAll('#workspace-tutorial-mask rect[fill="black"]')]
    .map(r => ['x', 'y', 'width', 'height'].map(key => r[key].baseVal.value));
  const blocked = [], lit = [];
  function walk(root) {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) walk(el.shadowRoot);
      if (!el.matches('button, input, select, textarea, summary') || el.matches(':disabled, [aria-disabled=true]') || !el.checkVisibility()) continue;
      const summary = el.closest('details')?.querySelector('summary');
      // Changing scene membership can take the layer required by the step away.
      const menu = summary?.textContent.trim() === 'Display options' && !el.matches('[data-scene-action], [data-scene-asset]');
      if (!menu && !el.matches('#cover-motion, #cover-picture, #cover-recenter, #show-cusps, #screen-zoom, #zoom, #reset-screen')) continue;
      const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      if (!holes.some(([l,t,w,h]) => x >= l && x < l + w && y >= t && y < t + h)
          || !el.contains(sceneProbe.hit(x, y))) continue;
      const name = el.id || el.ariaLabel || el.textContent.trim() || el.type;
      lit.push(name);
      // Probe the document capture guard without performing edits or leaving a press held.
      const opts = { bubbles: true, composed: true, cancelable: true, clientX: x, clientY: y, pointerId: 77, isPrimary: true };
      for (const input of ['mouse', 'touch', 'keyboard']) {
        const event = input === 'keyboard' ? new KeyboardEvent('keydown', { ...opts, key: 'Enter' })
          : new PointerEvent('pointerdown', { ...opts, pointerType: input, buttons: 1 });
        const stop = e => e.stopImmediatePropagation();
        el.addEventListener(event.type, stop, true);
        el.dispatchEvent(event);
        el.removeEventListener(event.type, stop, true);
        if (input !== 'keyboard') el.dispatchEvent(new PointerEvent('pointercancel', opts));
        if (event.defaultPrevented) blocked.push(name + '/' + input);
      }
      if (el === summary && !el.parentElement.open && !window.auditSummary) window.auditSummary = { el, x, y };
      if (el.dataset.layerControl === 'functions') window.auditPoints = { x, y };
    }
  }
  window.auditSummary = window.auditPoints = null;
  walk(document);
  return { lit, blocked };
}

sceneBrowser('', review, async ({ read, viewport, navigate, press, key, screenshot, expect }) => {
  await viewport(1400, 900, false);
  await navigate();
  const ids = await read(() => MathWorkspaceTutorialCatalog.tutorials.map(t => t.id));
  for (const id of only) assert(ids.includes(id), 'Unknown lesson ' + id);
  const failures = [];
  const step = () => read(sel => {
    const bar = document.querySelector(sel);
    // Consecutive optional tips share the same counter.
    return bar?.dataset.step === 'tip' ? 'tip ' + bar.querySelector('[aria-live]').textContent : bar?.dataset.step;
  }, guide);
  for (const [i, id] of (only.length ? only : ids).entries()) {
    if (i % parts !== part - 1) continue;
    await navigate('?tutorial=' + id);
    let current = await waitFor(step, 15000, id), count = 0, checks = 0;
    while (current) {
      await delay(300);
      const where = id + ' step ' + current;
      const check = async () => {
        const { lit, blocked } = await read(audit);
        checks += lit.length;
        if (blocked.length) failures.push(where + ' blocked ' + blocked.join(', '));
      };
      await check();
      // Exercise a real shadow-root disclosure, its contents and keyboard activation.
      if (id === 'affine-charts' && current === '1') {
        await expect(1, false);
        const summary = await read(() => window.auditSummary && ({ x: auditSummary.x, y: auditSummary.y }));
        if (summary) { await press(summary); await check(); }
        const points = await read(() => window.auditPoints);
        assert(points, where + ' missing Lattice points');
        await press(points);
        await expect(1, true);
        await check();
      }
      if (id === 'stable-curves' && current === '4') {
        const point = await read(() => {
          if (!window.auditSummary) return null;
          window.testDetails = auditSummary.el.parentElement;
          return { x: auditSummary.x, y: auditSummary.y };
        });
        assert(point, where + ' missing lit Display options');
        const cue = () => read(sel => [...document.querySelector(sel).querySelectorAll('[aria-live], .workspace-tutorial-actions button')]
          .map(el => [el.textContent, el.ariaDisabled]), guide);
        const before = await cue();
        await press(point);
        if (process.env.TUTORIAL_SHOT) await screenshot('display-options-' + process.env.TUTORIAL_SHOT);
        if (await read(() => testDetails.open)) {
          await check();
          await key('Enter', 'Enter', 13, 0, '\r');
          assert.equal(await read(() => testDetails.open), false, where + ' Enter did not fold Display options');
        } else failures.push(where + ' disclosure failed to open');
        assert.deepEqual(await cue(), before, where + ' changed the cue or Next');
      }
      await key('ArrowRight', 'ArrowRight', 39, 9);
      await waitFor(async () => (await step()) !== current, 12000, where + ' Skip');
      current = await step();
      count++;
    }
    if (['stable-curves', 'marked-points', 'affine-charts'].includes(id)) assert(checks, id + ' missed all display controls');
    console.log(id, count, 'steps,', checks, 'lit display controls');
  }
  assert.deepEqual(failures, []);
  console.log('PASS lit tutorial display controls');
}).catch(error => { console.error(error); process.exitCode = 1; });

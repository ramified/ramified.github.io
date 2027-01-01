'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test.js');
const { sceneBrowser, guide, next, back, canvas, zoom } = require('./math_workspace_tutorial_scene_ui.js');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-26-review-2');
const lessons = ['irreducible', 'mirrors', 'verma', 'tensor-products', 'plethysm'];
const postscripts = ['Weyl group symmetry', 'Verma modules', 'Tensor products', 'Plethysm'];
const note = '#workspace-tutorial-note', show = note + ' .workspace-tutorial-actions button:first-child';
const editLie = '[aria-label="Edit Lie type"]';
const typeSelect = '[data-panel-type="lie-input"] select:not([data-object-reference])';
const rank = '[data-panel-type="lie-input"] input[type="number"]';
const dots = '[data-choice="weightMode"][value="dots"]';
const numbers = '[data-choice="weightMode"][value="numbers"]';
const formula = 'input[aria-label="Formula"]';
const w = '[data-scene-asset^="weyl:"][data-helper-lie]', rho = '[data-choice="wallsThrough"][value="−ρ"]', zero = '[data-choice="wallsThrough"][value="0"]';
const sizes = ['1440x1000', '1280x720', '1140x480', '768x1024', '390x740', '360x640'];
const supported = [...sizes, '1400x900', '1140x900'];
const create = '[data-assets-create]';
const choice = '[data-create-group] [data-create-kind="character"]';
const youngChoice = '[data-create-group] [data-create-kind="young"]';
const summary = '.workspace-young-display-options > summary', bound = '[aria-label="Point bound"]', range = '#box-radius-slider';
const sizeSlider = '[aria-label="Point size"]', chi = '[data-scene-asset^="character:"]', lattice = '[data-scene-asset^="lattice:"]';
const clear = '[data-scene-action="clear"]', collect = '[data-scene-action="collect"]';
const labels = ['Terms', 'M(1, 2)', 'M(-3, 4)', 'M(4, -4)', 'M(-6, 1)', 'M(2, -6)', 'M(-4, -3)'];
const writeV = 'button[aria-label="Write in irreducibles V"]', writeM = 'button[aria-label="Write in Verma modules M"]';
const tick = i => 'input[aria-label="' + labels[i] + '"]';
const coefficient = i => 'input[aria-label="Coefficient of ' + labels[i] + '"]';
const list = '[data-panel-type="character-input"] .workspace-card-options';
const preferenceKey = 'math-workspace-create-preferences-v1';
const preferences = JSON.stringify({ favorites: ['character'], recent: ['character'], hiddenRows: [] });
const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

async function testSize(size, seeds, lesson, alternateInput = false) {
  const [width, height] = size.split('x').map(Number);
  const touch = (width <= 768) !== alternateInput;
  await sceneBrowser('character', review, async ({
    client, read, viewport, navigate, state, frame, expect, protectedAreas, point, press, click, key, drag, range: dragRange, screenshot, displayBlock
  }) => {
    await viewport(width, height, touch);
    const value = selector => read(s => sceneProbe.find(s)?.value, selector);
    const rect = selector => read(s => sceneProbe.find(s)?.getBoundingClientRect().toJSON(), selector);
    const textIs = text => waitFor(async () => (await frame())?.text === text, 4000, text);
    const shot = name => seeds.length || ![1440, 1280, 390].includes(width) && !name.endsWith('-list')
      ? undefined : screenshot(prefix + '-' + name);
    async function crop(name) {
      if (seeds.length || width < 1280) return;
      const clip = await read(s => {
        const { x, y, width, height } = document.querySelector(s + ' [aria-live]').getBoundingClientRect();
        return { x: x + scrollX, y: y + scrollY, width, height, scale: 4 };
      }, guide);
      await screenshot(prefix + '-' + name + '-4x', clip);
    }
    const phone = width <= 620;
    const main = lesson === 'irreducible', weyl = lesson === 'mirrors';
    const tensor = lesson === 'tensor-products', product = tensor || lesson === 'plethysm';
    const prefix = size + '-' + lesson + (alternateInput ? touch ? '-touch' : '-mouse' : '');
    const displayed = selector => read(s => sceneProbe.find(s)?.ariaPressed === 'true', selector);
    const tap = touch ? 'Tap' : 'Click';
    const terms = () => read(() => MathWorkspaceSlicing.characterTerms(sceneProbe.asset(), MathWorkspaceTutorialAPI.snapshot().assets).terms);
    const active = async () => (await terms()).filter(t => t.on).map(t => t.module + '(' + t.weight.join(', ') + ')');
    const onCanvas = weight => read(weight => {
      const probe = sceneProbe, editor = probe.view().propertyRenderer.editor;
      const canvas = probe.find('#slice-viewport'), r = canvas.getBoundingClientRect();
      const basis = MathWorkspaceSlicing.math('lie-matrix', { lie: { family: 'A', rank: 2 }, basis: 'fundamental-weights' });
      const ambient = basis.map(([a, b]) => a * weight[0] + b * weight[1]);
      const { picks, p, frame } = editor.objectIO('geometry'), key = probe.asset().data.lattice;
      const entry = picks.find(t => t.objectId === key
        && ambient.every((x, i) => Math.abs(x - t.ambient[i]) < 1e-6));
      if (!probe.find('[data-scene-asset="'+key+'"]').checked) {
        const scale = Math.min(canvas.width, canvas.height) / 9.2 * editor.objectIO('view').viewport.zoom;
        const axis = j => scale * ambient.reduce((s, v, i) => s + (v - p[i]) * frame[i][j], 0);
        return { x:r.x+r.width*(0.5+axis(0)/canvas.width), y:r.y+r.height*(0.5-axis(1)/canvas.height) };
      }
      if (!entry) throw Error('No visible weight ' + weight);
      return { x: r.x + r.width * entry.x / canvas.width, y: r.y + r.height * entry.y / canvas.height };
    }, weight);
    const select = async (weight = [1, 2], button) => {
      assert(await read(() => sceneProbe.input()?.assetKey === MathWorkspaceTutorialAPI.assetKey(sceneProbe.asset())), 'Modify is open for this χ');
      await press(await onCanvas(weight), button);
    };
    async function pinch() {
      const p = await point(canvas);
      const fingers = d => [{ x: p.x - d, y: p.y, id: 1 }, { x: p.x + d, y: p.y, id: 2 }];
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(80) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(44) });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await delay(200);
    }
    // Move the inner list separately from the page, using wheel or finger input.
    async function reveal(selector) {
      await waitFor(() => read(s => sceneProbe.find(s)?.checkVisibility(), selector), 6000, selector);
      for (let attempt = 0; attempt < 7; attempt++) {
        const r = await rect(selector);
        const box = selector === choice || selector === youngChoice ? await rect('.workspace-create-results') :
          labels.slice(1).some((_, i) => [tick(i + 1), coefficient(i + 1)].includes(selector)) ? await rect(list) : null;
        const inner = box && (r.top < box.top || r.bottom > box.bottom) && box.top < height - 50 && box.bottom > 50;
        // On a phone the result note covers the lower half. Bring the target above it.
        const cover = width < 500 && !selector.startsWith(note) && await rect(note);
        const top = inner ? Math.max(box.top, 0) : 0, bottom = inner ? Math.min(height, box.bottom) : cover ? cover.top : height;
        const y = (r.top + r.bottom) / 2;
        if (!inner && (r.top >= top && r.bottom <= bottom || r.height >= bottom - top && y >= top && y < bottom)) return;
        const x = inner ? box.left + 5 : 3;
        const delta = Math.round(y - (bottom + top) / 2);
        if (touch) {
          // A real finger: synthesizeScrollGesture does not scroll an emulated phone.
          // Start elsewhere on each attempt: the canvas resize handle does not scroll the page.
          const inset = 12 + attempt * 35;
          const from = delta > 0 ? bottom - inset : top + inset;
          const travel = Math.sign(delta) * Math.min(Math.abs(delta) + 15, bottom - top - inset - 12);
          const finger = (type, y) => client.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y, id: 1 }] });
          await finger('touchStart', from);
          for (let i = 1; i <= 8; i++) { await finger('touchMove', from - travel * i / 8); await delay(16); }
          await delay(80); // Rest before lifting, so that the page does not coast.
          await finger('touchEnd');
        } else {
          await client.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: (bottom + top) / 2, deltaX: 0, deltaY: delta });
        }
        await delay(120);
      }
      await point(selector);
    }
    const use = async selector => { await reveal(selector); await click(selector); };
    async function check(step, done) {
      const f = await expect(step, done);
      assert(f.bar.top >= 0 && f.bar.bottom <= height + 1, 'bar fits on screen');
      for (const area of protectedAreas(f)) assert(!overlap(f.bar, area), 'bar clears highlight at ' + step + ' ' + f.text);
      if (f.canvas) assert(f.holes.some(h => h.left <= f.canvas.left + 1 && h.right >= f.canvas.right - 1
        && h.top <= f.canvas.top + 1 && h.bottom >= f.canvas.bottom - 1), 'visible picture is undimmed');
      if (size === '1280x720') {
        const lines = await read(guide => {
          const line = document.querySelector(guide + ' [aria-live]'), range = document.createRange();
          range.selectNodeContents(line);
          const r = range.getBoundingClientRect();
          return r.height / parseFloat(getComputedStyle(line).lineHeight);
        }, guide);
        assert(lines < 1.5, 'one line at 1280: ' + f.text);
      }
      return f;
    }
    async function complete(step, action, name) {
      const before = await check(step, false);
      await shot(name + '-before');
      await action();
      const after = await check(step, true);
      assert.deepEqual(after.bar, before.bar, name + ' bar stays still');
      // A checked weight gains its own mark. The button and list move only when the list expands.
      if (name !== 'step-1' && name !== 'walls') {
        const stable = f => f.rings.filter(r => Math.abs(r.width - 34) > 1);
        // A frame outside the bright area has a hole of its own, which goes with it.
        const area = f => f.holes.filter(h => !f.rings.some(r => ['left','top','right','bottom'].every(k => Math.abs(h[k] - r[k]) < 8)));
        assert.deepEqual(stable(after), stable(before), name + ' control frames stay still');
        assert.deepEqual(area(after), area(before), name + ' spotlight stays still');
      }
      if (name === 'step-4' || name.endsWith('-repair') && (await terms()).every(t => t.on))
        assert(await read(() => !document.querySelector('.workspace-tutorial-ring[data-circle]')), 'mark replaces the dashed circle');
      await shot(name + '-after');
      return after;
    }
    async function advance(step) {
      await click(next);
      await expect(step + 1, false);
    }
    async function checkBack(step, redo) {
      const saved = await state();
      await advance(step);
      await click(back);
      await check(step, !redo);
      if (redo) await redo();
      await expect(step, true);
      const restored = await state();
      assert.deepEqual(restored.asset.data, saved.asset.data, 'Character after Back at step ' + step);
      if (!redo) for (const field of ['frame', 'zoom', 'refs', 'tabs']) {
        assert.deepEqual(restored[field], saved[field], 'Back restores ' + field + ' at step ' + step);
      }
      await advance(step);
    }
    async function createCharacter() {
      await use(create);
      await reveal(choice);
      assert(await read(() => [...document.querySelectorAll('#workspace-create-dialog [data-create-shortcuts]')]
        .every(node => !node.checkVisibility())), 'personal choices hidden');
      await click(choice);
      await expect(1, true);
      assert.equal((await state()).asset.name, 'χ');
    }
    async function open(path) {
      const tile = '[data-asset-key="' + (await state()).key + '"]';
      await reveal(tile);
      const p = await point(tile);
      if (path === 'menu') {
        await press(p, 'right');
        await textIs('Choose Open.');
        await click('#workspace-assets-context-menu:not([hidden]) > button:first-child');
      } else {
        await press(p);
        if (path === 'enter') await key('Enter', 'Enter', 13);
        else await press(await point(tile), 'left', 2);
      }
      await expect(2, true);
      await reveal(canvas);
      await check(2, true);
    }
    async function ring(step) {
      const f = await check(step, false), dot = await onCanvas([1, 2]), ring = f.rings[0];
      assert(Math.abs(ring.width - 34) < 1 && Math.abs(ring.left + 17 - dot.x) < 1 && Math.abs(ring.top + 17 - dot.y) < 1,
        'ring follows rendered weight');
    }
    async function termRings(step, i, selector = tick(i)) {
      const f = await check(step, false), box = await rect(selector);
      const centered = (ring, x, y) => ring && Math.abs(ring.left + ring.width / 2 - x) < 1 && Math.abs(ring.top + ring.height / 2 - y) < 1;
      assert(centered(f.rings[0], box.x + box.width / 2, box.y + box.height / 2), 'ring on ' + selector);
      const dot = await onCanvas(labels[i].match(/-?\d+/g).map(Number)), r = f.canvas;
      const marked = await read(i => {
        const t = MathWorkspaceSlicing.characterTerms(sceneProbe.asset(), MathWorkspaceTutorialAPI.snapshot().assets).terms[i - 1];
        return t.on || String(sceneProbe.input().pointedTerm?.weight) === String(t.weight);
      }, i);
      if (marked) assert.equal(f.rings.length, 1, 'no dashed circle on a marked weight');
      else if (r && dot.x >= r.left + 14 && dot.x <= r.right - 14 && dot.y >= r.top + 14 && dot.y <= r.bottom - 14) {
        assert(centered(f.rings[1], dot.x, dot.y) && Math.abs(f.rings[1].width - 34) < 1, 'ring on the dot of ' + labels[i]);
      } else if (!r || dot.x < r.left - 14 || dot.x > r.right + 14 || dot.y < r.top - 14 || dot.y > r.bottom + 14) {
        assert.equal(f.rings.length, 1, 'no ring off the picture');
      }
    }
    async function edit(value) {
      await use(coefficient(1));
      await key('a', 'KeyA', 65, 2);
      await key(value, 'Digit' + value, 48 + Number(value), 0, value);
      await key('Enter', 'Enter', 13);
    }
    async function detour(step, n, name) {
      const i = n === 1 ? 2 : 1, original = await terms();
      await use(tick(i));
      assert.equal((await terms())[i - 1].on, n === 1, 'an unnamed checkbox still works');
      const correction = (n === 1 ? 'Untick ' : 'Now tick ') + labels[i] + '.';
      await textIs(correction);
      await termRings(step, i);
      await edit('2');
      assert.equal((await terms())[0].shown, 2);
      assert.equal((await terms())[0].coefficient, 1);
      assert.equal(await value(formula), 'V(1, 2)');
      await textIs('Set M(1, 2) back to 1.');
      await termRings(step, 1, coefficient(1));
      await shot(name + '-coefficient');
      await click(next);
      assert.equal((await check(step, false)).hint, 'Set M(1, 2) back to 1 first.');
      await edit('1');
      await textIs(correction);
      await termRings(step, i);
      await click(next);
      assert.equal((await check(step, false)).hint, (n === 1 ? 'Untick ' : 'Tick ') + labels[i] + ' first.');
      await complete(step, () => click(tick(i) + ' ~ label'), name + '-repair');
      assert.deepEqual(await terms(), original, 'following the cues restores the exact terms');
      assert.equal((await frame()).hint, '', 'the corrected list clears the earlier hint');
    }
    const revealOption = reveal;
    const menuItem = async selector => { await revealOption(selector); await click(selector); };
    const slide = async (selector, fraction) => { await revealOption(selector); await dragRange(selector, fraction); };
    async function explore(step, name, done) {
      const { key: assetKey, asset } = await state(), both = [assetKey, asset.data.lattice];
      const shown = selector => read(s => sceneProbe.find(s).checkVisibility(), selector);
      assert(await shown(sizeSlider) && await shown(chi) && await shown(lattice));
      const initialSize = await value(sizeSlider);
      await slide(sizeSlider, Number(initialSize) <= 5 ? 0.95 : 0.05); // Move past the browser's touch threshold.
      assert.notEqual(await value(sizeSlider), initialSize);
      await menuItem(lattice);
      assert(!await shown(sizeSlider) && await shown(bound));
      assert.deepEqual((await state()).refs.nodes, both, 'hidden lattice stays attached');
      await check(step, done);
      await shot(name + '-hidden');
      await menuItem(lattice);
      await menuItem(chi);
      await textIs('Tick χ to bring it back.');
      await check(step, false);
      assert(await shown(sizeSlider) && await shown(bound));
      await shot(name + '-tick');
      await menuItem(chi);
      await check(step, done);
      const controls = ['#show-axes', '[data-frame-control="visibleProjection"]', '[data-frame-control="labels"]', '[data-layer-control="labels"]'];
      for (const selector of controls) {
        const checked = () => read(s => sceneProbe.find(s).checked, selector);
        const initial = await checked();
        await menuItem(selector);
        assert.equal(await checked(), !initial, selector);
        await menuItem(selector);
        assert.equal(await checked(), initial);
      }
      const frameSelect = '[data-object-reference="frame"]';
      assert(await read(s => sceneProbe.find(s).options[0].disabled, frameSelect));
      await menuItem(frameSelect);
      await key('Enter', 'Enter', 13);
      assert((await state()).refs.frame);
      if (!(await state()).menu) await use(summary);
      for (const restore of [collect, chi]) {
        await menuItem(clear);
        await textIs('Press Collect to bring χ back.');
        await check(step, false);
        assert.deepEqual((await state()).refs.nodes, []);
        await shot(name + '-clear');
        await menuItem(restore);
        assert.deepEqual((await state()).refs.nodes.sort(), (restore===chi ? [assetKey] : both).sort());
        await check(step, done);
        if (restore===chi) await menuItem(lattice);
      }
      assert(!await read(() => sceneProbe.find('[data-object-reference="asset"]')?.checkVisibility()),
        'the object rows replace the redundant Object picker');
      await use(summary);
      await use(summary);
    }
    async function openDots() {
      await use(summary);
      await reveal(dots);
      await textIs('Press Dots.');
    }
    async function mainGuide() {
      await navigate('?tutorial=irreducible&mode=guide');
      await expect(1, false);
      await click(next);
      assert((await expect(1, false)).hint);
      await shot('step-1-before');
      await createCharacter();
      await shot('step-1-after');
      await checkBack(1, createCharacter);
      await shot('step-2-before');
      await open(touch ? 'double' : width === 1280 ? 'menu' : 'enter');
      await shot('step-2-after');
      await checkBack(2, () => open('double'));
      let step = 3;
      if (await read(() => MathWorkspaceTutorialAPI.panelsFit('assets', 'geometry-view'))) {
        await shot('step-3-before');
        await use('#workspace-split-view');
        await check(step, true);
        await shot('step-3-after');
        await checkBack(step++, () => use('[data-canvas-tab-close="assets"]'));
      }
      await reveal(canvas);
      await ring(step);
      await shot('step-4-entry');
      await drag(await onCanvas([1, 1]), await onCanvas([1, 2]));
      assert.deepEqual(await terms(), []);
      await select([1, 1]);
      await textIs('That was V(1, 1). ' + tap + ' the dashed circle, (1, 2) = ω₁ + 2ω₂.');
      assert.deepEqual(await read(() => {
        const c = document.querySelector('.workspace-tutorial-ring[data-circle]');
        const animations = c.getAnimations(), timing = animations[0]?.effect.getTiming();
        return [getComputedStyle(c).borderStyle, animations.length, timing?.iterations, timing?.duration];
      }), ['dashed', 1, 3, 500]);
      await waitFor(async () => !(await frame()).pulsing, 2500, 'dashed circle stops blinking');
      if (!touch) {
        await select([0, 0], 'right');
        assert(!(await frame()).done);
        await select([1, 1]);
        await textIs('Leave only one V( ) in the highlighted box.');
        await use(formula);
        await key('a', 'KeyA', 65, 2);
        await client.send('Input.insertText', { text: 'V(1, 1)' });
        await textIs('That was V(1, 1). Click the dashed circle, (1, 2) = ω₁ + 2ω₂.');
      }
      await complete(step, () => select(), 'step-4');
      assert.equal((await frame()).text, 'V(1, 2) has highest weight ω₁ + 2ω₂. Numbers are dimensions. Press Next.');
      assert.deepEqual(await active(), ['V(1, 2)']);
      if (width >= 1280) {
        const p = await onCanvas([0, 0]), y = await read(() => scrollY);
        await screenshot(size + '-basis-4x', { x:p.x-30, y:p.y+y-70, width:120, height:140, scale:4 });
      }
      await checkBack(step++);
      await textIs('Now see it without numbers. Open Display options.');
      await shot('dots-closed');
      await displayBlock();
      await click(next);
      assert.equal((await frame()).hint, 'Open Display options first.');
      await openDots();
      await click(dots);
      await reveal(sizeSlider);
      await textIs('Lattice points look like weights. Drag Size left.');
      await expect(step,false);
      await complete(step, () => dragRange(sizeSlider,-0.8), 'size'); // A finger goes past the end of the short slider.
      assert(Number(await value(sizeSlider)) <= 2);
      await slide(sizeSlider,0.8);
      assert(Number(await value(sizeSlider)) > 2);
      await expect(step,true);
      await use(chi);
      await textIs('Tick χ to bring it back.');
      await use(chi);
      await expect(step, true);
      await reveal(canvas);
      await textIs('Bigger dots, larger dimensions. ✨');
      await shot('dots-end');
      await finish();
      await cardLinks();
      await shot('done-card');
    }
    async function vermaGuide() {
      let step = 1;
      await reveal(writeM);
      await textIs('How is it built? Press M.');
      await complete(step, () => click(writeM), 'step-1');
      assert.deepEqual(await active(), labels.slice(1));
      await textIs('The same χ, written in six Verma modules. Press Next.');
      await detour(step, 6, 'step-1');
      await checkBack(step++);
      await use(writeV);
      await textIs('Press M to see the Verma modules.');
      await check(step, false);
      await use(writeM);
      await textIs('Untick Terms, then tick M(1, 2).');
      await shot('step-2-entry');
      await reconstruct(step++, 'step', [1]);
      await shot('step-3-closed');
      await displayBlock();
      await use(summary);await reveal(bound);
      await textIs('Drag Point bound right.');
      await click(next);
      assert.equal((await frame()).hint, 'Increase Point bound first.');
      if (!(await state()).menu) await click(summary);
      await explore(step, 'step-3', false);
      const early = width === 1440 || width === 768;
      await slide(zoom, 0.6);
      assert((await state()).zoom > 1);
      await slide(zoom, 0.23);
      await slide(range, early ? 1.05 : 0.6);
      assert(Number(await value(range)) > 4);
      await check(step, false);
      await complete(step, () => slide(bound, 1.05), 'step-3');
      await click(next);
      await check(step + 1, early);
      assert((await state()).menu, 'Next keeps Display options open');
      await click(back);
      await check(step, true);
      assert.equal(await value(bound), '12');
      await click(next);
      await check(++step, early);
      await shot('step-4-open');
      await displayBlock();
      if(!(await state()).menu) await use(summary);
      await explore(step, 'step-4', early);
      if (width === 1280) await menuItem(lattice); // The next three ring cues must work with just χ.
      await slide(bound, 0.4);
      assert(Number(await value(bound)) < 12);
      await slide(bound, 1.05);
      if (!phone) await slide(zoom, 0.97);
      if (early) await slide(range, 0.15);
      await check(step, false);
      if (phone) {
        await complete(step, () => slide(range, 1.05), 'step-4');
      } else {
        await slide(range, 1.05);
        await textIs('Now drag Zoom left.');
        await shot('step-4-zoom');
        await complete(step, () => slide(zoom, 0.23), 'step-4');
      }
      await checkBack(step++);
      if (phone) {
        await displayBlock();
        await reveal(canvas);
        if (width === 360) {
          await use(summary);
          await explore(step, 'zoom', false);
          // Display block checks reset Zoom to 1. Start farther right to clear the touch threshold.
          await slide(zoom, 0.8);
          assert((await state()).zoom > 1);
        }
        await complete(step, width === 360 ? () => slide(zoom, 0.05) : pinch, 'zoom');
        await checkBack(step++);
      }
      await reconstruct(step, 'step', [3, 5, 6]);
      await checkBack(step + 2);
      step += 3;
      await displayBlock();
      if ((await state()).menu) await use(summary);
      await reveal(summary);
      await textIs('Why these six? Open Display options.');
      await shot('walls-entry');
      await use(summary);
      if (phone) {
        // Reset view restores zoom 1, which clips the leftmost start on a phone.
        await reveal(zoom);
        await textIs('Now drag Zoom left.');
        // Moving straight from 1 to the minimum is shorter than the touch drag threshold.
        await slide(zoom, 0.8);
        await slide(zoom, 0.02);
        assert((await state()).zoom < 0.8);
      }
      await reveal(w);
      await textIs('Why these six? Tick Chambers.');
      await click(w);
      await reveal(rho);
      await textIs('Put the walls through −ρ = (-1, -1).');
      await use(w);
      await expect(step, false);
      await use(w);
      await reveal(rho);
      await complete(step, () => click(rho), 'walls');
      await use(zero);
      await expect(step, false);
      await use(rho);
      await expect(step, true);
      await reveal(canvas);
      await textIs('One start in each chamber. Each wall you cross changes the sign. ✨');
      await shot('walls-scrolled');
      await finish();
      assert.equal(await read(k => localStorage.getItem(k), preferenceKey), preferences);
      console.log('PASS Verma guide, Back, placement and wrong paths at ' + size);
    }
    async function reconstruct(start, prefix, counts = [1, 3, 5, 6]) {
      for (const [j, n] of counts.entries()) {
        const step = start + j, name = prefix + '-' + step;
        const entry = await expect(step, false);
        if (phone && prefix === 'step' && n !== 1) {
          const i = n === 6 ? n : n - 1;
          if ((await rect(tick(i))).top >= height) assert.match(entry.text, /^Swipe up to the Terms list/);
          else await termRings(step, i);
        }
        if (n === 6 && height === 480) {
          assert.match((await frame()).text, /Scroll the list/);
          await termRings(step, n, list);
          await shot(name + '-list');
        }
        if (n === 1) {
          await reveal(tick(0));
          await shot(name + '-entry');
          await use(tick(0));
          assert.deepEqual(await active(), []);
          assert.equal(await value(formula), 'V(1, 2)');
          assert.equal(await read(s => sceneProbe.find(s).ariaDisabled, writeV), 'false');
        } else if (n !== 6) {
          await reveal(tick(n - 1));
          await delay(100);
          await termRings(step, n - 1);
          await shot(name + '-entry');
          await use(tick(n - 1));
        }
        await reveal(tick(n));
        if (n !== 1 && n !== 6) await textIs('Now tick ' + labels[n] + '.');
        await delay(100);
        await termRings(step, n);
        if (n === 6) await crop(name);
        if (!seeds.length && width >= 1280 && prefix === 'step' && n === 3) {
          const center = await onCanvas([-3, 4]), y = await read(() => scrollY);
          await screenshot(size + '-negative-4x', { x: center.x - 26, y: center.y + y - 32, width: 70, height: 58, scale: 4 });
        }
        const after = await complete(step, () => click(tick(n)), name);
        assert.deepEqual(await active(), labels.slice(1, n + 1));
        assert.equal(await value(formula), 'V(1, 2)');
        const r = await rect(canvas);
        if (Math.min(height, r.bottom) - Math.max(0, r.top) < r.height / 2) {
          assert(after.text.endsWith(touch ? 'Swipe down to the picture.' : 'Scroll up to the picture.'), after.text);
        }
        if (prefix === 'step') {
          await click(tick(n));
          await check(step, false);
          await click(tick(n));
          await check(step, true);
        }
        if (!seeds.length) await detour(step, n, name);
        if (prefix === 'step' && (phone || width === 768)) {
          await reveal(canvas);
          await check(step, true);
          await shot(name + '-scrolled');
        }
        if (n !== 6) await checkBack(step);
      }
      if (!counts.includes(6)) return;
      assert.equal(await value('input[aria-label="Formula"]'), 'V(1, 2)');
      if (prefix === 'how') await finish();
    }
    async function finish() {
      const saved = await state();
      await click(next);
      await waitFor(async () => !(await frame()));
      assert.deepEqual(await state(), saved, 'Done leaves the exact scene in place');
    }
    async function vermaWalkthrough(seed) {
      assert.deepEqual(await active(), labels.slice(1));
      assert.equal(await read(() => sceneProbe.input().location), 'side');
      assert.equal(await value(bound), '12');
      assert(await read(s => sceneProbe.find(s).value === sceneProbe.find(s).max, range));
      if (phone) {
        assert.equal((await state()).zoom, 0.8);
        assert(!await read(() => !!sceneProbe.find('#slice-label-overlay .slice-canvas-label')), 'short basis arrows have no labels');
        const outer = await onCanvas([-4, -3]), picture = await rect(canvas);
        assert(outer.x >= picture.left + 14, 'the leftmost mark fits');
      }
      assert(!overlap(await rect(canvas), await rect('#workspace-tutorial-note')), 'result note clears picture');
      await shot('result');
      await click(show);
      await check(1, false);
      if (!seeds.length && width === 1440) {
        await click('input[aria-label="Formula"]');
        assert.equal((await frame()).hint, 'Not used in this step.');
        assert(!await read(()=>sceneProbe.find('input[aria-label="Formula"]').matches(':focus')));
        assert.deepEqual(await active(), labels.slice(1));
        await select();
        assert.equal((await frame()).hint, 'Untick Terms first.');
        await edit('0');
        assert.equal((await terms()).length, 6);
        assert.equal((await terms())[0].shown, 0);
        assert.equal(await value(formula), 'V(1, 2)');
        await use('[data-panel-type="character-input"] button[aria-label="Save as new"]');
        assert.equal((await terms())[0].shown, 0);
        assert((await frame()).hint || (await frame()).pulsing);
        await edit('1');
        await textIs('Untick Terms, then tick M(1, 2).');
        assert.deepEqual(await active(), labels.slice(1));
      }
      if (seed !== undefined) {
        let random = seed;
        const sample = () => (random = (Math.imul(random, 1664525) + 1013904223) >>> 0) / 0x100000000;
        for (let i = 0; i < 30; i++) {
          const p = { x: sample() * width, y: sample() * height };
          if (await read((p, g) => !document.elementFromPoint(p.x, p.y)?.closest(g + ', input[type=checkbox]'), p, guide)) await press(p);
          assert((await frame()).hit, 'Next reachable after random input');
        }
        // A random click on a name can leave Terms mixed. Its next click selects all.
        if ((await active()).length < 6) {
          await click(tick(0), true); // A random click on the scrollbar can move Terms away.
          assert.deepEqual(await active(), labels.slice(1));
        }
      }
      await reconstruct(1, 'how');
      console.log('PASS Verma result and walkthrough at ' + size + (seed === undefined ? '' : ' seed ' + seed));
    }
    async function cardLinks(result = false) {
      const links = await read(() => [...document.querySelectorAll('#workspace-tutorial-note .btn')].map(b => b.textContent));
      assert.deepEqual(links, [...result ? ['Show me how'] : [], ...postscripts]);
      assert.match(await read(() => document.querySelector('#workspace-tutorial-note').innerText), result ? /highest weight/ : /Now you can read/);
    }
    async function fromCard() {
      await navigate('?tutorial=irreducible');
      await expect(1, false);
      await createCharacter();
      await advance(1);
      await open('double');
      await advance(2);
      let step = 3;
      if (await read(() => MathWorkspaceTutorialAPI.panelsFit('assets', 'geometry-view'))) {
        await use('#workspace-split-view');
        await advance(step++);
      }
      await reveal(canvas);
      await select();
      await expect(step, true);
      await advance(step++);
      await openDots();
      await click(dots);
      await slide(sizeSlider,-0.8);
      await expect(step, true);
      await finish();
      await cardLinks();
      if (weyl) await select([1, 1]);
      const saved = await state();
      const pointSize = await value(sizeSlider);
      await click(note + ' .workspace-tutorial-actions button:nth-of-type(' + lessons.indexOf(lesson) + ')');
      await expect(1, false);
      assert.deepEqual(await state(), saved, 'the postscript continues in the same scene');
      assert.equal(await value(sizeSlider), pointSize);
      await shot('from-card');
      if (product) {
        assert(await displayed(dots));
        if (tensor) await multiply();
        else await createDiagram();
        assert(await displayed(dots), 'the postscript preserves the chosen mode');
        return;
      }
      if (weyl) await use(w);
      else await use(writeM);
      await expect(1, true);
    }
    async function chooseType(letter) {
      await use(typeSelect);
      await key(letter.toLowerCase(), 'Key' + letter, letter.charCodeAt(0), 0, letter.toLowerCase());
      await key('Enter', 'Enter', 13);
    }
    async function another(step, how, seed) {
      await reveal(canvas);
      await select([1, 2]);
      await expect(step, false);
      const target = await onCanvas([1, 1]);
      const ring = (await frame()).rings[0];
      assert(ring && Math.hypot(ring.left + 17 - target.x, ring.top + 17 - target.y) < 1, 'ring on (1, 1)');
      const chosen = seed === undefined ? how ? [2, 0] : [1, 1] : [seed % 3, 0];
      await shot(how ? 'how-before' : 'step-2-before');
      await select(chosen);
      const f = await check(step, true);
      assert.deepEqual(f.rings, [], 'no dashed circle once another weight is chosen');
      assert.deepEqual(await active(), ['V(' + chosen.join(', ') + ')']);
      if (main) assert.equal(f.text, 'V(a, b) has highest weight aω₁ + bω₂, for any a, b ≥ 0. Press Next.');
      else assert.equal(f.text, 'Same mirrors. Every λ lies in this chamber. Press Next.');
      await shot(how ? 'how-after' : 'step-2-after');
      await select([1, 2]);
      assert.deepEqual((await expect(step,true)).rings, [], 'returning to the first weight keeps Next and removes the circle');
      await select(chosen);
      if (main) {
        const open = (await state()).menu;
        await advance(step++);
        if (!open) {
          await reveal(summary);
          await textIs('To read the dimensions, open Display options.');
          await shot('numbers-closed');
          await click(summary);
        }
        await reveal(numbers);
        await textIs('Press Numbers.');
        await complete(step, () => click(numbers), open ? 'numbers-open' : 'numbers');
        await reveal(canvas);
        await textIs('Each number is the dimension of that weight space. ✨');
        assert(await displayed(numbers));
        await shot('numbers-end');
        await crop('numbers');
        return finish();
      }
      if (how) await advance(step);
      else await checkBack(step, async () => { await reveal(canvas); await select(chosen); });
      step++;
      await reveal(editLie);
      await textIs('Chambers depend on 𝔤. Press Edit in the Lie type row.');
      if (!how) await shot('step-3-before');
      await click(editLie);
      await reveal(typeSelect);
      await textIs('Choose type B.');
      assert.equal(await read(() => MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === 'lie-input').location), 'side');
      if (!how) await shot('step-3-type');
      if (how) {
        await chooseType('E');
        await expect(step, false);
        await chooseType('B');
        await reveal(rank);
        await textIs('Set Rank to 2.');
        await shot('step-3-rank');
        await click(rank);
        await key('a', 'KeyA', 65, 2);
        await key('2', 'Digit2', 50, 0, '2');
        await key('Enter', 'Enter', 13);
      } else await chooseType('B');
      await expect(step, true);
      await reveal(canvas);
      await textIs('Type B2: four mirrors, eight chambers. ✨');
      assert.deepEqual(await read(() => {
        const api = MathWorkspaceTutorialAPI, get = k => api.snapshot().assets.find(a => api.assetKey(a) === k);
        return get(get(sceneProbe.asset().data.lattice).data.lie).data;
      }), { family: 'B', rank: 2 });
      await shot(how ? 'how-B2' : 'step-3-after');
      await press(await point(canvas));
      await check(step, true);
      assert.deepEqual(await active(), ['V(0, 0)']);
      assert.equal(await value(formula), 'V(0, 0)', 'χ · Modify stays open beside 𝔤 · Modify');
      await shot('closed-modify-pick');
      await finish();
    }
    async function chambersGuide() {
      await shot('step-1-closed');
      await displayBlock(true);
      await use(summary);
      await reveal(w);
      await textIs('Tick Chambers, the Weyl chambers of 𝔤.');
      await use(chi);
      await textIs('Tick χ to bring it back.');
      await use(chi);
      await use('[data-choice="weightMode"][value="numbers"]');
      assert(!await displayed(dots));
      await use(dots);
      assert(await displayed(dots));
      await slide(range, 0.1);
      await reveal(w);
      await click(w);
      await expect(1, true);
      await use(w);
      await expect(1, false);
      await slide(range, 0.6);
      await reveal(w);
      await shot('step-1-before');
      await click(w);
      await expect(1, true);
      await shot('step-1-ticked');
      await reveal(canvas);
      await textIs('Each wall is a mirror: the dimensions match. Press Next.');
      await shot('step-1-after');
      await checkBack(1);
      await another(2, false);
    }
    const asked = () => read(() => sceneProbe.view().propertyRenderer.editor.objectIO('asked',
      {id: MathWorkspaceTutorialAPI.assetKey(sceneProbe.asset())}) ?? null);
    const count = '[data-layer-control="count"]';
    const why = guide + ' .workspace-tutorial-actions button:last-child';
    const wide = () => read(() => MathWorkspaceTutorialAPI.panelsFit('geometry-view','young-view'));
    const diagramKey = () => read(() => sceneProbe.asset().data.diagrams[0]);
    const diagramRows = () => read(() => MathWorkspaceTutorialAPI.snapshot().assets.find(a => a.kind === 'young').data.rows);
    const diagramRect = () => read(() => MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === 'young-view')
      ?.propertyRenderer?.editor.shadow.getElementById('yd-canvas').getBoundingClientRect().toJSON());
    async function box(row, col) {
      const p = await read((row,col) => {
        const panel = MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === 'young-view');
        const shadow = panel.propertyRenderer.editor.shadow, canvas = shadow.getElementById('yd-canvas');
        const r = canvas.getBoundingClientRect();
        return { x:r.left+r.width*(col-.5)/shadow.getElementById('grid-cols').value,
          y:r.top+r.height*(row-.5)/shadow.getElementById('grid-rows').value };
      },row,col);
      assert(!overlap((await frame()).bar,await diagramRect()),'guide clears the Young diagram');
      await press(p);
    }
    const label = () => read(g => document.querySelector(g+' .workspace-tutorial-counter')?.textContent, guide);
    const primary = () => read(next => document.querySelector(next)?.textContent, next);
    const whyState = () => read(selector => {
      const button = document.querySelector(selector);
      return button && { width:button.offsetWidth, visibility:getComputedStyle(button).visibility };
    }, why);
    async function operation(name) {
      const button = '.workspace-character-terms button[aria-label="' + name + '"]';
      if (!await read(s => sceneProbe.find(s)?.checkVisibility(),button)) {
        await reveal(formula);
        await textIs(tap + ' the highlighted box to edit χ.');
        await click(formula);
      }
      await reveal(button);
      await textIs('Press ' + name + '.');
      await click(button);
    }
    async function editSide(side, which) {
      await reveal(formula);
      await textIs(tap + ' ' + (which ? which + ' V(0, 0)' : 'either side of ⊗') + ' in the highlighted box.');
      const pos = await read((selector,side) => {
        const el = sceneProbe.find(selector), r = el.getBoundingClientRect(), style = getComputedStyle(el);
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = style.font;
        const index = side === 'right' ? el.value.lastIndexOf('V') : 0;
        return {x:r.x+el.clientLeft+parseFloat(style.paddingLeft)+ctx.measureText(el.value.slice(0,index+3)).width-el.scrollLeft,
          y:r.y+r.height/2};
      },formula,side);
      await press(pos);
      assert.equal(await read(() => {
        const el = document.activeElement;
        return el.value.slice(el.selectionStart,el.selectionEnd);
      }), which ? 'V(0, 0)' : 'V(1, 2)');
    }
    async function createDiagram() {
      await use('[data-workspace-add-tab]');
      const item = await read(() => {
        const menu = document.getElementById('workspace-assets-context-menu');
        return [...menu.children].findIndex(b => b.textContent === 'New object…') + 1;
      });
      assert(item);
      await click('#workspace-assets-context-menu > :nth-child('+item+')');
      await use(youngChoice);
      await expect(1,true);
      assert.deepEqual(await diagramRows(),[]);
      assert(await read(() => sceneProbe.input().controls.checkVisibility()));
    }
    async function openDiagram() {
      const tile = '[data-asset-key="' + await diagramKey() + '"]';
      if (!await read(s => sceneProbe.find(s)?.checkVisibility(),tile)) await use('[data-canvas-tab="assets"]');
      await reveal(tile);
      if (width === 1280) {
        await press(await point(tile),'right');
        await textIs('Choose Open.');
        await click('#workspace-assets-context-menu:not([hidden]) > button:first-child');
      } else {
        await press(await point(tile));
        if (width === 1440) await key('Enter','Enter',13);
        else await press(await point(tile),'left',2);
      }
      await waitFor(async () => (await diagramRect())?.width > 0,5000,'λ opens');
      if (await wide()) {
        if (await read(() => document.getElementById('workspace-split-view').ariaPressed === 'false'))
          await use('#workspace-split-view');
        const young = await read(() => MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === 'young-view').id);
        const tabs = [(await state()).view, young].map(id => '[data-canvas-tab="' + id + '"]');
        const positions = () => read(tabs => tabs.map(s => document.querySelector(s).dataset.shownIn || ''), tabs);
        const [, side] = await positions(), left = side === 'secondary';
        assert(side === 'primary' || left);
        const pane = left ? '#workspace-canvas-pane-primary' : '#workspace-canvas-pane-secondary';
        const warning = touch ? "Don't tap it: drag" : "Don't click it: drag";
        const tease = touch ? 'Tap, tap, tap… 🙃 Drag' : 'Click, click, click… 🙃 Drag';
        for (const [i, prefix] of ['Drag', 'Drag', warning, warning, tease].entries()) {
          const tab = tabs[i % 2];
          await reveal(tab);
          await textIs(prefix + ' the ' + (i % 2 ? 'λ' : 'χ') + ' tab onto the ' + (left ? 'left' : 'right') + ' pane.');
          assert.deepEqual(await positions(), i % 2 ? [side, ''] : ['', side], 'the click switches tabs in the focused pane');
          await expect(3,false);
          if (i === 2 || i === 4) await shot('drag-hint-' + i);
          if (i < 4) {
            await delay(550);
            await click(tab);
          }
        }
        const r = await rect(pane);
        await drag(await point(tabs[0],.25),{x:r.x+r.width/2,y:r.y+40});
        await expect(3,true);
        assert.deepEqual(await positions(),[left?'primary':'secondary',side], 'the visible diagram stays in its pane');
        assert((await diagramRect()).width && (await rect(canvas)).width);
      }
    }
    async function countBranch(step, action, how, seed) {
      const middle = tensor && !how, endLabel = middle ? 'Next' : 'Done';
      await delay(250); // The press animation of Next ends.
      const before = await expect(step,false), hidden = await whyState(), nextRect = await rect(next);
      assert(hidden.width > 0 && hidden.visibility === 'hidden');
      await shot('count-hidden');
      await action();
      const done = await expect(step,true);
      assert.deepEqual(await whyState(),{...hidden,visibility:'visible'});
      assert.deepEqual(done.bar,before.bar);
      assert.deepEqual(await rect(next),nextRect);
      assert.equal(await primary(),endLabel);
      assert.equal(done.text, middle ? 'Change either side, and χ follows. Press Next.'
        : tensor ? 'Change either side, and χ follows. ✨' : 'Every shape of λ gives its own χ. ✨');
      assert.equal(await read(s => document.querySelector(s).textContent, why), 'Count a dimension');
      await shot('count-visible');
      const enter = async () => {
        await click(why);
        await waitFor(async () => await label() === 'Count a dimension');
        assert(!(await frame()).done && (await frame()).hit);
        await click(next);
        assert.equal(await label(), 'Count a dimension', 'an early Next stays in the branch');
        assert(!(await frame()).done);
      };
      await enter();
      await click(back);
      await expect(step,true);
      assert.equal((await whyState()).visibility,'visible');
      if (seed !== undefined && seed % 2) return finish();
      await enter();
      if (!tensor && !await wide()) {
        const tab = '[data-canvas-tab="' + (await state()).view + '"]';
        await reveal(tab);
        await textIs('Select the χ tab to continue.');
        await click(tab);
      }
      if (!(await state()).menu) {
        await reveal(summary);
        await textIs('Where do dimensions come from? Open Display options.');
        await click(summary);
      }
      await reveal(count);
      await textIs('Tick Count.');
      await shot('count-before');
      await click(count);
      await reveal(canvas);
      await textIs('Now ' + tap.toLowerCase() + ' a dot.');
      const expression = await value(formula), weight = tensor ? [-1,0] : [2,2];
      if (!touch) {
        await client.send('Input.dispatchMouseEvent', {type:'mouseMoved',...await onCanvas(weight)});
        await delay(500);
        assert(!await asked() && !(await frame()).done, 'hover does not count');
      }
      await select(weight);
      assert.deepEqual(await asked(), weight);
      assert.equal(await value(formula), expression, 'Count leaves the formula unchanged');
      const explanations = tensor ? ['Each path adds a weight of the left and one of the right. Count the paths for the dimension.']
        : ['Each filling of λ at the bottom adds up to this dot. Count them for the dimension.',
          'The letters are the weights of V(2, 0), in an order we chose.',
          'Rows may repeat a letter but never go back. Columns must go up.'];
      for (const [i, text] of explanations.entries()) {
        await textIs(text);
        assert.equal(await label(), 'Count a dimension');
        assert.equal(await primary(), 'Next');
        assert((await frame()).done && (await frame()).hit);
        await shot('count-' + (i + 1));
        if (!i) await crop('count');
        await click(next);
      }
      await waitFor(async () => !(await frame()).done && await primary() === endLabel);
      await click(next);
      assert.equal(await label(), 'Count a dimension');
      await reveal(count);
      await textIs('Untick Count. Then clicks change χ again.');
      await click(count);
      await textIs(middle ? 'Clicks change χ again. Press Next.' : 'Clicks change χ again. ✨');
      assert(!await asked() && (await frame()).done);
      await shot('count-off');
      if (middle) {
        await advance(step);
        assert.equal(await label(),'3/5');
        return;
      }
      if (how) return finish();
      for (const text of explanations.reverse()) {
        await click(back);
        await textIs(text);
        assert.deepEqual(await asked(), weight);
      }
      await click(back);
      await expect(step,true);
      assert.equal((await whyState()).visibility,'visible');
      assert(!await asked());
      await finish();
    }
    async function checkProduct(expression, pieces) {
      assert.equal((await state()).asset.data.expression,expression);
      assert.deepEqual(await read(s => Array.from(document.querySelectorAll(s + ' input:checked'), el => el.ariaLabel), list),pieces);
    }
    async function multiply() {
      assert.equal(await label(),'1/5');
      await operation('⊗');
      await reveal(canvas);
      await textIs('Now ' + tap.toLowerCase() + ' any weight.');
      assert(!await read(() => !!document.querySelector('.workspace-tutorial-ring[data-circle]')));
      await select([1,0]);
      assert.equal((await expect(1,true)).text,'Terms lists the irreducible pieces of the product. Press Next.');
      assert.equal(await value(formula),'V(1, 2) ⊗ V(1, 0)');
      await checkProduct('V(1, 2) ⊗ V(1, 0)',['V(2, 2)','V(0, 3)','V(1, 1)']);
    }
    async function productFlow(how = false, seed) {
      let step = 1;
      const mode = await displayed(dots);
      if (tensor && !how) {
        await shot('step-1-before');
        await multiply();
        await shot('step-1-after');
        await advance(1);
        assert.equal(await label(),'2/5');
        await editSide('left');
        await reveal(canvas);
        await textIs('Now ' + tap.toLowerCase() + ' any other weight.');
        await countBranch(2, async () => {
          await select([1,0]);
          assert.equal(await value(formula),'V(1, 0) ⊗ V(1, 0)');
          await checkProduct('V(1, 0) ⊗ V(1, 0)',['V(2, 0)','V(0, 1)']);
        }, how);
        await reveal(formula);
        await textIs('Empty the highlighted box to start again.');
        await click(formula);
        await key('a','KeyA',65,2);
        await key('Backspace','Backspace',8);
        assert.equal(await value(formula),'');
        await reveal(canvas);
        await textIs('Now ' + tap.toLowerCase() + ' any weight.');
        await select([1,0]);
        for (const [n, op, expression, pieces, text] of [
          [3, '⊗ⁿ', 'V(1, 0)²', ['V(2, 0)','V(0, 1)'], 'V(1, 0)² means V(1, 0) ⊗ V(1, 0). Press Next.'],
          [4, 'Sⁿ', 'S²(V(1, 0))', ['V(2, 0)'], 'χ is the symmetric square of V(1, 0). Press Next.'],
          [5, 'Λⁿ', 'Λ²(V(1, 0))', ['V(0, 1)'], 'χ is the exterior square of V(1, 0). Together, S² and Λ² make V ⊗ V. ✨']
        ]) {
          assert.equal(await label(),n + '/5');
          await reveal(formula);
          await shot('step-' + n + '-before');
          await operation(op);
          assert.equal((await expect(n,true)).text,text);
          await checkProduct(expression,pieces);
          await shot('step-' + n + '-after');
          await crop('step-' + n);
          if (n < 5) await advance(n);
          else await finish();
          assert.equal(await value(formula),expression);
        }
        assert.equal(await displayed(dots),mode);
        return;
      }
      if (!how) {
        await shot('step-1-before');
        await createDiagram();
        await expect(step,true);
        await shot('step-1-after');
        await advance(step++);
        await reveal(canvas);
        await textIs(tap + ' the dashed circle, (2, 0).');
        await select([2,0]);
        await reveal(formula);
        await shot('step-2-before');
        await operation('S_λ');
        await expect(step,true);
        assert.deepEqual(await active(),['V(0, 0)']);
        await shot('step-2-after');
        await advance(step++);
        await shot('step-3-before');
        await openDiagram();
        await expect(step,true);
        await shot('step-3-after');
        await advance(step++);
      }
      assert.equal(await label(),step+'/'+(how ? 2 : 5));
      if (tensor) {
        const first = (seed ?? Number(how)) % 2 ? 'left' : 'right';
        await shot('either-before');
        await editSide(first, 'either');
        await reveal(canvas);
        await textIs('Now ' + tap.toLowerCase() + ' any other weight.');
        await select([0,0]);
        await expect(step,false);
        // With a mouse V(0, 0) is still selected; a tap leaves the formula.
        if (touch) await editSide(first, 'either');
        await reveal(canvas);
        await textIs('Now ' + tap.toLowerCase() + ' any other weight.');
        await select([1,0]);
        await expect(step,true);
        await textIs('Multiplying by V(0, 0) changes nothing. Press Next.');
        assert.equal(await value(formula),first === 'left' ? 'V(1, 0) ⊗ V(0, 0)' : 'V(0, 0) ⊗ V(1, 0)');
        await shot('either-after');
        await advance(step++);
        await editSide(first === 'left' ? 'right' : 'left', 'the other');
        await reveal(canvas);
        await textIs('Now ' + tap.toLowerCase() + ' any other weight.');
        await countBranch(step, () => select([1,0]), how, seed);
        assert.equal(await value(formula),'V(1, 0) ⊗ V(1, 0)');
        assert.equal(await displayed(dots),mode);
        return;
      }
      if (!how) await box(1,1);
      const make = shape => tap + ' boxes until λ looks like ' + shape + '.';
      const one = 'λ = (1): χ is V(2, 0) itself. ', firstBox = one + make('(2)');
      await textIs(firstBox);
      await shot('boxes-before');
      if (seed !== undefined && await wide()) {
        await select([1,1]);
        await textIs('λ = (1): χ is V(1, 1) itself. ' + make('(2)'));
        await select([2,0]);
        await textIs(firstBox);
      }
      if (seed !== undefined) {
        await box(2,1);
        await textIs('λ = (1, 1): χ is the exterior square. ' + make('(2)'));
        await expect(step,false);
        await box(2,1);
        await textIs(firstBox);
        await box(1,3);
        await textIs(make('(2)'));
        await box(1,3);
      }
      if (seed === undefined) await box(1,2);
      await expect(step,false);
      await textIs('λ = (2): χ is the symmetric square. ' + make('(1, 1)'));
      await box(1,2);
      await textIs(one + make('(1, 1)'));
      await box(2,1);
      await check(step,true);
      await textIs('λ = (1, 1): χ is the exterior square. Press Next.');
      await shot('boxes-after');
      await advance(step++);
      await textIs('Now give λ three or more boxes, in any shape.');
      await countBranch(step, () => box(1,2), how, seed);
      assert.deepEqual(await diagramRows(),[2,1]);
      assert.deepEqual(await active(),['V(4, 1)','V(2, 2)','V(1, 1)']);
      assert.equal(await displayed(dots),mode);
    }
    async function recovery() {
      const openResult = async () => {
        await navigate('?tutorial=' + lesson + '&mode=result');
        await waitFor(() => read(s => !!document.querySelector(s),show),12000,'result');
      };
      for (const expression of ['V(0, 4)','V(1, 0) + V(0, 1)']) {
        await openResult();
        await use(formula);
        await key('a','KeyA',65,2);
        await client.send('Input.insertText',{text:expression});
        await key('Enter','Enter',13);
        await use(show);
        await expect(1,false);
        if (tensor) await textIs('Write V(0, 0) ⊗ V(0, 0) in the highlighted box.');
        else if (expression.includes('+')) await textIs('Leave only one V( ) in the highlighted box.');
        else {
          await reveal(canvas);
          assert(await read(() => !!document.querySelector('.workspace-tutorial-ring[data-circle]')));
        }
        assert.equal(await value(formula),expression);
      }
      await openResult();
      await use('[data-panel-type="character-input"] [data-workspace-card-action="hide"]');
      await click(show);
      await click(show);
      assert.equal(await read(s => document.querySelector(s+' p[role="status"]').textContent,note),'This lesson needs the original example.');
      const reset = note+' > button';
      assert.deepEqual(await read(s => [...document.querySelectorAll(s)].map(b=>b.textContent),reset),['Reset']);
      await shot('reset-before');
      await click(reset);
      await waitFor(() => read(s => !document.querySelector(s) && !!sceneProbe.input()?.controls.checkVisibility(),reset));
      await shot('reset-after');
      await click(show);
      await expect(1,false);
    }
    async function result(seed, openMenu = false) {
      await navigate('?tutorial=' + lesson + '&mode=result');
      await waitFor(() => read(s => !!document.querySelector(s), show), 12000, 'result');
      if (product) {
        assert.equal(await asked(),null);
        assert.equal(await value(formula),tensor ? 'V(0, 0) ⊗ V(0, 0)' : 'S_λ(V(2, 0))');
        assert.deepEqual(await active(),tensor ? ['V(0, 0)'] : ['V(2, 0)']);
        assert.equal(await read(() => sceneProbe.input().location),'side');
        if (tensor || await wide()) assert(!overlap(await rect(note),await rect(canvas)));
        if (!tensor) {
          assert.deepEqual(await diagramRows(),[1]);
          const diagram = await diagramRect();
          assert(diagram.width && !overlap(await rect(note),diagram));
          if (await wide()) assert((await rect(canvas)).right <= diagram.left);
        }
        await shot('result');
        await use(show);
        await expect(1,false);
        return productFlow(true,seed);
      }
      assert(await displayed(dots));
      assert.equal(await value(sizeSlider), '2');
      if (!main) {
        assert(await read(s => sceneProbe.find(s).checked, w));
        assert(await displayed(weyl ? zero : rho));
      }
      assert.equal(await read(() => sceneProbe.input().location), 'side');
      assert(!overlap(await rect(canvas), await rect(note)), 'result note clears picture');
      await shot('result');
      if (!main && !weyl) return vermaWalkthrough(seed);
      assert.deepEqual(await active(), ['V(1, 2)']);
      if (main) await cardLinks(true);
      if (openMenu) await use(summary);
      assert.equal((await state()).menu, openMenu);
      await use(show);
      await expect(1, false);
      await another(1, true, seed);
    }
    try {
      if (seeds.length) {
        for (const seed of seeds) await result(seed);
        return;
      }
      await navigate();
      await read((k, prefs) => localStorage.setItem(k, prefs), preferenceKey, preferences);
      if (main) await mainGuide();
      else {
        if (!alternateInput) await fromCard(); // Before the pinch: Edge's emulated phone sends no pointerdown after one.
        await navigate('?tutorial=' + lesson + '&mode=guide');
        await expect(1, false);
        if (!product) {
          assert(await displayed(dots));
          assert.equal(await value(sizeSlider), '2');
        }
        assert.deepEqual(await active(), ['V(1, 2)']);
        if (product) await productFlow();
        else if (weyl) await chambersGuide();
        else await vermaGuide();
      }
      if (alternateInput) return console.log('PASS tensor guide at ' + size + (touch ? ' by touch' : ' by mouse'));
      if (width === 1280) await recovery();
      await result();
      if (main) await result(undefined, true);
      console.log('PASS ' + lesson + ' guide, result, walkthrough, Back and wrong paths at ' + size);
    } catch (error) {
      console.error(size, await frame());
      await screenshot(prefix + '-failure');
      throw error;
    }
  });
}

async function catalogue() {
  const matrixPostscripts = ['matrix-operations', 'matrix-lattice', 'matrix-export'];
  const classPostscripts = ['ideal-sheaf-classes', 'class-extra-information', 'new-sheaves'];
  const surfacePostscripts = ['closed-surfaces-geodesics', 'closed-surfaces-billiards', 'closed-surfaces-cover'];
  const ids = ['young-lr', 'matrix', ...matrixPostscripts, 'hodge-ci', 'sheaf-classes', ...classPostscripts, 'cube', 'tropical', 'tropical-jacobian', 'toric', 'dual-cones', 'affine-charts', 'gluing-charts', ...lessons, 'weyl-chambers', 'kl-polynomials', 'ar-quiver', 'stable-curves', 'marked-points', 'zeros-and-poles', 'knots', 'knot-pd', 'closed-surfaces', ...surfacePostscripts];
  const mapOrder = ['young-lr', ...lessons, 'weyl-chambers', 'kl-polynomials', 'ar-quiver', 'cube', 'tropical', 'tropical-jacobian',
    'hodge-ci', 'sheaf-classes', ...classPostscripts, 'toric', 'dual-cones', 'affine-charts', 'gluing-charts', 'stable-curves', 'marked-points',
    'knots', 'knot-pd', 'closed-surfaces', ...surfacePostscripts, 'matrix', ...matrixPostscripts, 'zeros-and-poles'];
  const childIds = ['knot-pd', 'marked-points', ...matrixPostscripts, ...classPostscripts, ...surfacePostscripts,
    'dual-cones', 'affine-charts', 'gluing-charts', ...lessons.slice(1), 'kl-polynomials'];
  const catalogueReview = path.join(__dirname, '../implement_plan/ui_review_screens/tutorial-map-production');
  await sceneBrowser('character', catalogueReview, async ({client, viewport, read, navigate, click, key, screenshot}) => {
    await navigate();
    const url = await read(() => new URL('math_workspace_tutorials.html', location.href).href);
    await client.send('Page.navigate', { url });
    await waitFor(() => read(n => document.querySelectorAll('#tutorial-map [data-tutorial]').length === n, ids.length), 15000, 'every lesson');
    // The click helper's probe is only installed on workspace pages.
    await read(() => { window.sceneProbe = { find: s => document.querySelector(s), hit: (x, y) => document.elementFromPoint(x, y), contains: (node, hit) => node.contains(hit) }; });
    assert.deepEqual(await read(() => MathWorkspaceTutorialCatalog.tutorials.map(tutorial => tutorial.id)), ids, 'catalogue order');
    const copy = await read(() => Object.fromEntries(MathWorkspaceTutorialCatalog.tutorials.map(({id, title, blurb, result}) => [id, {title, blurb, result: !!result}])));
    assert.deepEqual(ids.slice(ids.indexOf('tropical-jacobian')).map(id => copy[id].title),
      ['Tropical Jacobian', 'Toric varieties', 'Dual cones', 'Affine charts', 'Gluing charts', 'Irreducible representations', ...postscripts,
        'Weyl chambers', 'Kazhdan–Lusztig polynomials', 'Auslander–Reiten quiver', 'Degenerations of stable curves', 'Marked points', 'Zeros and poles of ζ(s)',
        'Knots and links', 'Enter a knot as text', 'Closed surfaces', 'Geodesics', 'Billiards on a closed surface', 'The universal cover']);
    for (const [width, height] of [[1495,746], [390,740], [360,640]]) {
      await viewport(width, height, width < 600);
      await delay(350);
      const rows = await read(() => [...document.querySelectorAll('#tutorial-map [data-tutorial]')].map(button => ({
        id: button.dataset.tutorial, title: button.querySelector('.tutorial-map-title').textContent,
        postscript: button.classList.contains('tutorial-map-postscript'), visible: button.checkVisibility(),
        indent: button.getBoundingClientRect().left - button.closest('.tutorial-map-root').firstElementChild.getBoundingClientRect().left
      })));
      assert.deepEqual(rows.map(row => row.id), mapOrder, 'map grouping and lesson order within each region');
      assert(await read(() => document.documentElement.scrollWidth <= innerWidth));
      await screenshot('catalogue-' + width + 'x' + height + '-after');
      const byId = new Map(rows.map(row => [row.id, row]));
      for (const id of ids) {
        const row = byId.get(id), child = childIds.includes(id);
        assert(row.visible, id + ' is visible');
        assert.equal(row.title, copy[id].title);
        assert.equal(row.postscript, child);
        if (width < 1100) assert.equal(row.indent > 0, child);
        await click('.tutorial-map-node[data-tutorial="' + id + '"] .tutorial-map-mark', true);
        const card = await read(() => {
          const card = document.querySelector('#tutorial-map-card'), heading = card.querySelector('h2'), blurb = card.querySelector('p');
          return { visible: !card.hidden, title: heading.textContent, blurb: blurb.hidden ? '' : blurb.textContent,
            links: [...card.querySelectorAll('a.btn')].map(a => [a.textContent, a.getAttribute('href'), a.target]) };
        });
        assert(card.visible, id + ' opens its card');
        assert.equal(card.title, copy[id].title);
        assert.equal(card.blurb, copy[id].blurb || '');
        const modes = [...classPostscripts, ...surfacePostscripts].includes(id) && !copy[id].result ? ['guide'] : ['result', 'guide'];
        assert.deepEqual(card.links, modes.map(mode => [
          mode === 'guide' ? 'Guide me' : 'Show me the result', 'math_workspace.html?tutorial=' + id + '&mode=' + mode, ''
        ]));
        await key('Escape', 'Escape', 27);
      }
      await read(() => scrollTo(0, document.documentElement.scrollHeight));
      await screenshot('catalogue-' + width + 'x' + height + '-after-end');
    }
    console.log('PASS catalogue order, cards, links, indentation, layout and phone overflow');
  });
}

async function run({ lesson, seeds = [], viewports = seeds.length ? ['1280x720'] : sizes } = {}) {
  assert(!lesson || lessons.includes(lesson), 'unknown lesson');
  if ((!lesson || lesson === 'irreducible') && !seeds.length) await catalogue();
  for (const size of viewports) {
    assert(supported.includes(size), 'Choose a viewport from ' + supported.join(', '));
    for (const id of lesson ? [lesson] : lessons) {
      await testSize(size, seeds, id);
      if (id === 'tensor-products' && !seeds.length) await testSize(size, seeds, id, true);
    }
  }
}

module.exports = { run };
if (require.main === module) {
  const args = process.argv.slice(2);
  const lesson = args.find(arg => arg.startsWith('--lesson='))?.split('=')[1];
  const seeds = args.filter(arg => arg.startsWith('--seed=')).map(arg => Number(arg.slice(7)));
  const viewports = args.filter(arg => arg !== '--viewport' && !/^--(seed|lesson)=/.test(arg)).flatMap(arg => arg.replace(/^--viewport=/, '').split(','));
  const selected = args.includes('--catalogue-only') ? catalogue() : run({ lesson, seeds, viewports: viewports.length ? viewports : undefined });
  selected.catch(error => { console.error(error.stack || error); process.exitCode = 1; });
}

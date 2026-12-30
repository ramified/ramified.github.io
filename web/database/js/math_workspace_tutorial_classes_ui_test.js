'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser, guide, next, back } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-30-overview-add-and-arrows');
const sizes = ['1400x900', '1140x480', '390x740'];
const ids = ['sheaf-classes', 'ideal-sheaf-classes', 'class-extra-information', 'new-sheaves'];
const note = '#workspace-tutorial-note', action = note + ' .workspace-tutorial-actions button';
const menu = '#workspace-assets-context-menu:not([hidden]) > button';
const tile = key => `.workspace-asset-item[data-asset-key="${key}"]`;
const label = key => `[data-workspace-asset-key="${key}"]`;
const row = '[data-panel-type="sheaf-view"] [data-object-reference="asset"]';
const type = 'form:[data-assets-subtype]', ref = id => `form:[data-assets-reference="${id}"]`;
const operation = 'form:[data-assets-field="operation"]', confirmed = 'form:[data-assets-field="confirmed"]';
const family = '#workspace-step-family', advance = '#workspace-step-next';
const move = '#class-step-card [data-workspace-card-action="move-area"]';
const historyTab = '[data-canvas-tab="dock:asset-card:characteristic-steps"]';
const coefficient = '#workspace-products input[data-top-product="[C]^2"]';
const prefsKey = 'math-workspace-create-preferences-v1';
const prefs = JSON.stringify({ favorites: ['young'], recent: ['map'], hiddenRows: [] });

async function run({ lesson, viewports = sizes, seeds = [] } = {}) {
  await sceneBrowser('variety', review, async ({client, read, viewport, navigate, frame, expect, point, click, press, key, drag, range, screenshot}) => {
    await client.send('Page.addScriptToEvaluateOnNewDocument', { source:
      `localStorage.setItem(${JSON.stringify(prefsKey)},${JSON.stringify(prefs)})` });
    for (const size of viewports) {
      const [width, height] = size.split('x').map(Number), touch = width <= 820;
      await viewport(width, height, touch);
      let id, branch = '', n;
      const shot = label => screenshot([size, id, branch, n, label].filter(Boolean).join('-'));
      const visible = sel => read(s => !!sceneProbe.find(s)?.checkVisibility(), sel);
      const use = sel => click(sel, true);
      const value = sel => read(s => sceneProbe.find(s)?.value, sel);
      const keys = kind => read(k => MathWorkspaceTutorialAPI.snapshot().assets
        .filter(a => a.kind === k && !a.isDefault).map(MathWorkspaceTutorialAPI.assetKey), kind);
      async function visit(name, result = false) {
        id = name;
        n = 1;
        await navigate('?tutorial=' + id + (result ? '&mode=result' : ''));
        await read(() => {
          const api = MathWorkspaceTutorialAPI, find = sceneProbe.find.bind(sceneProbe);
          sceneProbe.view = () => api.panels().find(p => !p.closed && p.definition.id === 'sheaf-view');
          sceneProbe.find = selector => {
            if (selector.startsWith('form:')) return api.panels().find(p => !p.closed && p.assetKey === sceneProbe.edit)
              ?.assetInput?.form.querySelector(selector.slice(5));
            // An editor has copies of all cards. Use the visible one for its bound asset.
            const type = selector.startsWith('#workspace-step') || selector.startsWith('#class-step-card') ? 'characteristic-steps'
              : selector.startsWith('#workspace-products') ? 'homology-variety' : null;
            if (type) for (const a of api.snapshot().assets) {
              const root = api.assetProperty(type, api.assetKey(a))?.editor.inspectorShadow;
              if (root) return root.querySelector(selector);
            }
            return find(selector);
          };
        });
        if (result) await waitFor(() => visible(action), 15000, 'tangent result');
        else { await expect(n, false); await shot('before'); }
      }
      async function check(done) {
        const f = await expect(n, done);
        assert(f.bar.top >= -1 && f.bar.bottom <= height + 1 && f.hit && !f.disabled);
        for (const r of f.rings) assert(f.bar.left >= r.right - 1 || f.bar.right <= r.left + 1 ||
          f.bar.top >= r.bottom - 1 || f.bar.bottom <= r.top + 1, 'bar clears ' + f.text);
        if (width >= 1280) {
          const lines = await read(g => {
            const line = document.querySelector(g + ' [aria-live]'), range = document.createRange();
            range.selectNodeContents(line);
            return range.getBoundingClientRect().height / parseFloat(getComputedStyle(line).lineHeight);
          }, guide);
          assert(lines < 1.5, 'one line for ' + f.text);
        }
        return f;
      }
      async function proceed(last = false, tip) {
        await check(true);
        await shot('done');
        await click(next);
        if (!last) { await expect(++n, false); await shot('before'); return; }
        if (tip) await tip();
        await waitFor(() => visible(action), 5000, 'next lesson or restart');
        assert.equal(await read(k => localStorage.getItem(k), prefsKey), prefs);
      }
      async function choose(sel, target) {
        const i = await read((s,v) => [...sceneProbe.find(s).options].filter(o => !o.disabled).findIndex(o => o.value === v), sel, target);
        assert(i >= 0, target);
        await use(sel);
        await key('Home', 'Home', 36);
        for (let j = 0; j < i; j++) for (const type of ['keyDown','keyUp'])
          await client.send('Input.dispatchKeyEvent', {type, key:'ArrowDown', code:'ArrowDown', windowsVirtualKeyCode:40});
        await key('Enter', 'Enter', 13);
        assert.equal(await value(sel), sel === row ? '' : target);
      }
      async function selectAsset(k) {
        if (!await visible(tile(k))) await use('[data-canvas-tab="assets"]');
        await use(tile(k));
      }
      async function context(k, item) {
        if (!await visible(tile(k))) await use('[data-canvas-tab="assets"]');
        const p = await point(tile(k), .5, .5, true);
        if (touch) {
          await client.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[p]});
          await delay(740);
          await client.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
        } else await press(p, 'right');
        await waitFor(() => visible(menu));
        await waitFor(async () => (await frame()).text.includes('Choose ' + item));
        await click(menu + (item === 'Modify' ? ':nth-child(2)' : ':first-child'));
      }
      async function create(kind) {
        const before = await keys(kind), choice = `dialog[open] [data-create-group] [data-create-kind="${kind}"]`;
        if (await visible('[data-assets-create]')) await use('[data-assets-create]');
        else { await use('[data-workspace-add-tab]'); await click(menu + ':nth-child(2)'); }
        await waitFor(() => visible(choice));
        assert(!await visible('dialog[open] [data-create-shortcuts]'));
        if (touch) for (let i = 0; i < 16; i++) {
          const swipe = await read(s => {
            const r = document.querySelector('.workspace-create-results').getBoundingClientRect();
            const c = document.querySelector(s).getBoundingClientRect();
            if (c.top >= r.top && c.bottom <= r.bottom) return;
            const d = c.top + c.height/2 - r.top - r.height/2, x = r.left + 7, y = d > 0 ? r.bottom-12 : r.top+12;
            return [{x,y}, {x, y:y-Math.sign(d)*Math.min(r.height*.65,Math.abs(d)+15)}];
          }, choice);
          if (!swipe) break;
          await drag(...swipe);
        }
        await point(choice, .5, .5, !touch);
        await click(choice);
        const k = await waitFor(async () => (await keys(kind)).find(k => !before.includes(k)), 8000, kind);
        await read(k => { sceneProbe.edit = k; }, k);
        if (!await visible(type)) await context(k, 'Modify');
        await waitFor(() => visible(type));
        return k;
      }
      async function pick(field, k) {
        await use(ref(field));
        const selector = '.workspace-reference-picker .workspace-reference-option' + (k ? `[data-asset-key="${k}"]` : ':last-child');
        await waitFor(() => visible(selector));
        await use(selector);
        await waitFor(async () => !await visible('.workspace-reference-picker'));
        if (k) assert.equal(await read(s => sceneProbe.find(s).dataset.assetsReferenceValue, ref(field)), k);
      }
      async function add(type, k) {
        const active = () => read((t,k) => !!MathWorkspaceTutorialAPI.assetProperty(t,k), type, k);
        if (await active()) return;
        if (!await read(k => MathWorkspaceTutorialAPI.selected().join() === k, k)) await selectAsset(k);
        await use('#workspace-add-card');
        const sel = `#workspace-card-options > label input[data-panel-type="asset:${type}"]`;
        await waitFor(() => visible(sel));
        await use(sel);
        await waitFor(active, 8000, type + ' for ' + k);
      }
      async function classes(k, expected) {
        await add('characteristic-classes', k);
        await waitFor(() => read((k, expected) => {
          const editor = MathWorkspaceTutorialAPI.assetProperty('characteristic-classes', k).editor;
          const model = MathWorkspaceNativeEditors.decodeState(editor.capture().model);
          const row = (model.state || model).lastResult?.classRows[0];
          return row && (expected ? row.plain === expected : !!row.plain);
        }, k, expected), 9000, 'class result');
      }
      async function picture(base, sheaf) {
        await check(false);
        if (width === 1400) await context(base, 'Open');
        else {
          await selectAsset(base);
          if (touch) await press(await point(tile(base)));
          else await key('Enter', 'Enter', 13);
        }
        await check(true);
        assert(await read(k => MathWorkspaceTutorialAPI.panels().some(p => !p.closed && p.definition.id === 'sheaf-view' &&
          p.computation.refs.nodes.includes(k)), sheaf));
      }
      async function layout(k) {
        await waitFor(() => read(g => document.querySelector(g)?.dataset.step === 'tip', guide));
        assert((await frame()).done, 'the optional layout can be skipped');
        const line = text => waitFor(async () => (await frame())?.text === text, 5000, text);
        if (!await visible(historyTab)) {
          await point(move, .5, .5, true);
          await line('Press ↗ to give long formulas more room.');
          await shot('tip-move');
          await click(move);
        }
        await waitFor(() => visible(historyTab));
        if (id === ids[2]) {
          await point(historyTab, .5, .5, true);
          await line('More room for long formulas.');
        } else {
          const tab = await read(k => {
            const p = MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.definition.id === 'sheaf-view'
              && p.computation.refs.nodes.includes(k));
            return '[data-canvas-tab="' + CSS.escape(p.id) + '"]';
          }, k);
          if (branch === 'pullback') {
            await choose(operation, 'pushforward');
            await choose(operation, 'pullback');
            if (!await read(s => sceneProbe.find(s).dataset.assetsReferenceValue, ref('parent'))) await pick('parent', (await keys('sheaf'))[0]);
          }
          const from = await point(tab, .5, .5, true);
          await line('Drag the Overview tab to Panels to see both.');
          const to = await read(() => {
            const r = document.querySelector('.workspace-inspector').getBoundingClientRect();
            return { x: r.left + 12, y: (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2 };
          });
          assert((await frame()).holes.some(r => r.left <= to.x && to.x < r.right && r.top <= to.y && to.y < r.bottom));
          await shot('tip-drag');
          await drag(from, to);
          await line('Nice — both at once!');
          assert(await read(k => MathWorkspaceTutorialAPI.panels().some(p => p.location === 'side'
            && p.definition.id === 'sheaf-view' && p.computation.refs.nodes.includes(k)), k));
        }
        assert(await visible(family));
        await shot('tip-done');
        await click(next);
      }
      async function history(k, target, restored = false) {
        await add('characteristic-steps', k);
        const early = id === ids[2] && width === 1140;
        if (early) await use(move);
        if (!await visible(family)) await use(historyTab);
        if (target && await value(family) !== target) await choose(family, target);
        for (let i = 0; i < 30 && !await read(s => sceneProbe.find(s).disabled, advance); i++) await use(advance);
        const mine = '#workspace-steps button[data-user-rule]';
        if (id === ids[2] && await read(s => sceneProbe.find(s).getAttribute('aria-pressed') !== 'true', mine)) await use(mine);
        await check(true);
        assert(await read(s => sceneProbe.find(s).disabled && sceneProbe.find('#workspace-steps').children.length > 1, advance));
        if (id === ids[2]) assert(await read(() => sceneProbe.find('#workspace-step-reason').textContent.includes('you')));
        await use('#workspace-step-back');
        await check(true);
        await choose(family, await value(family) === 'character' ? 'chern' : 'character');
        if (width === 1400 && id === ids[3] && branch === 'pullback' && !restored) {
          await click(next);
          await waitFor(() => read(g => document.querySelector(g)?.dataset.step === 'tip', guide));
          await click(back);
          await expect(n, false);
          if (!lesson) assert(await visible(historyTab), 'Back restores the previous lesson’s main tab');
          return history(k, target, true);
        }
        const tip = !touch && !early && [ids[2], ids[3]].includes(id);
        await proceed(true, tip && (() => layout(k)));
      }
      async function tangent() {
        await click(next);
        await check(false);
        await create('variety');
        await choose(type, 'complete-intersection');
        await use('form:[data-assets-field="dimension"]');
        await key('ArrowDown', 'ArrowDown', 40);
        const slide = async (sel, v) => {
          await point(sel, .5, .5, true);
          await range(sel, await read((s, v) => { const el = sceneProbe.find(s); return (v - el.min) / (el.max - el.min); }, sel, v));
          assert.equal(await value(sel), String(v));
        };
        const count = 'form:[data-assets-ci-count]', degree = 'form:[data-assets-ci-degree="0"]';
        await slide(count, 1);
        await slide(degree, 4);
        await check(true);
        await slide(degree, 3);
        await check(false);
        await slide(degree, 4);
        await proceed();
        const e = await create('sheaf');
        await choose(type, 'tangent');
        await proceed();
        await click(back);
        n--;
        await check(true);
        await proceed();
        await classes(e, '1 + 24*[p]');
        await proceed(true);
      }
      async function inPicture(kind, ...ends) {
        const before = await keys(kind);
        const instruction = async phrase => {
          await waitFor(async () => (await frame()).text.includes(phrase), 5000, phrase);
          await check(false);
        };
        await point(row, .5, .5, true);
        await instruction('Set Add object to New ' + kind);
        await choose(row, ':' + kind);
        if (branch === 'cancel' && kind === 'map') {
          await use(label(ends[0]));
          await instruction('the codomain');
          await key('Escape','Escape',27);
          await instruction('Set Add object to New map');
          assert.deepEqual(await keys(kind), before);
          await choose(row, ':map');
        }
        for (const [i,k] of ends.entries()) {
          await point(label(k), .5, .5, true);
          await instruction(kind === 'map' ? i ? 'the codomain' : 'the domain' : touch ? 'Tap ' : 'Click ');
          await shot('pick-' + i);
          await click(label(k));
        }
        const k = await waitFor(async () => (await keys(kind)).find(k => !before.includes(k)), 5000, kind);
        await read(k => { sceneProbe.edit = k; }, k);
        await waitFor(() => visible(type));
        assert(await visible(label(k)), 'new object and its Modify are visible together');
        return k;
      }
      async function ideal(curve) {
        const x = (await keys('variety'))[0];
        if (!curve) {
          await picture(x, (await keys('sheaf'))[0]);
          await proceed();
        }
        const domain = curve || branch === 'assets' ? await create('variety') : await inPicture('variety');
        await choose(type, curve ? 'curve' : 'point');
        if (!curve) await proceed();
        if (branch === 'assets') {
          if (!await visible(row)) await use(await read(() => '[data-canvas-tab="'+sceneProbe.view().id+'"]'));
          await point(row,.5,.5,true);
          await waitFor(async () => (await frame()).text.includes('Set Add object to p'));
          await choose(row, domain);
        }
        const f = curve ? await create('map') : await inPicture('map', ...branch === 'swapped' ? [x,domain] : [domain,x]);
        if (curve) await pick('domain', domain);
        if (branch === 'swapped') {
          await point(ref('domain'),.5,.5,true);
          assert.match((await check(false)).text,/Set Domain/);
          await pick('domain',domain);
          await point(ref('codomain'),.5,.5,true);
          assert.match((await check(false)).text,/Set Codomain/);
          await drag(await point('.is-endpoint[data-map-control]:not([data-map-control="anchor:0"])'),await point(label(x)));
          await check(true);
        }
        if (!curve) await proceed();
        const e = curve ? await create('sheaf') : await inPicture('sheaf', x);
        await choose(type, 'ideal-sheaf');
        await pick('map', f);
        const box = await point(confirmed, .5, .5, true);
        const before = await check(false);
        await press(box);
        const after = await check(true);
        assert.deepEqual([after.bar.left, after.bar.top], [before.bar.left, before.bar.top], 'confirmation keeps the bar still');
        await use(confirmed);
        await check(false);
        await use(confirmed);
        if (branch === 'assets') await use(label(x));
        await proceed();
        if (!curve) {
          for (const k of [x,domain,f,e]) assert(await visible(label(k)));
          if (branch === 'assets') {
            await use(label(e));
            assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.selected()), [e]);
          }
        }
        await classes(e, curve ? '1 - [C] + 1/2*[C]^2 - [p]' : '1 + [p]');
        await proceed();
        if (curve) {
          await add('homology-variety', x);
          await use(coefficient);
          await client.send('Input.insertText', {text:'3'});
          await waitFor(async () => (await frame()).text.includes('genus 2'));
          await check(false);
          await key('Backspace', 'Backspace', 8);
          await client.send('Input.insertText', {text:'2'});
          await key('Enter', 'Enter', 13);
          await classes(e, '1 - [C]');
          await proceed();
        }
        await history(e, curve ? 'chern' : 'character');
      }
      async function construction() {
        const [x,,c] = await keys('variety'), [,f] = await keys('map'), [t,i] = await keys('sheaf');
        const e = await create('sheaf');
        await choose(type, branch === 'sequence' && touch ? 'ses-term' : 'map-operation');
        await proceed();
        if (branch === 'sequence') {
          if (await value(type) !== 'ses-term') await choose(type, 'ses-term');
          await pick('first', t);
          await pick('second', i);
        } else {
          await pick('map', f);
          await pick('parent', t);
          await check(true);
          if (branch === 'pushforward') {
            await choose(operation, 'pushforward');
            await check(false);
            await pick('parent');
            assert.equal((await keys('sheaf')).length, 5);
          }
        }
        const base = branch === 'pullback' ? c : x;
        assert(await read((k,b) => MathWorkspaceTutorialAPI.snapshot().assets.find(a => MathWorkspaceTutorialAPI.assetKey(a) === k).data.base === b, e, base));
        await proceed();
        await picture(base, e);
        await proceed();
        await classes(e);
        assert.match((await check(true)).text, {sequence:/exact sequence/, pullback:/pullback/, pushforward:/GRR/}[branch]);
        await proceed();
        await history(e);
        assert.equal(await read(s => document.querySelector(s).textContent, action), 'Try another construction');
      }
      async function monkey(seed) {
        await visit(lesson);
        const pick = count => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % count;
        for (let i = 0; i < 32; i++) {
          const f = await frame();
          if (!f) { assert(await visible(action)); return; }
          assert(f.hit && !f.disabled);
          if (!f.done && pick(2)) await click(next);
          const p = {x: 10 + pick(width - 20), y: 10 + pick(height - 20)};
          if (![f.bar, ...f.holes].some(r => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom)) await press(p);
          if (f.step > 1 && !pick(4)) await click(back);
          else await key('ArrowRight', 'ArrowRight', 39, 9);
          await waitFor(async () => (await frame())?.step !== f.step, 10000, 'seeded step ' + f.step);
        }
        assert.fail('guide did not finish');
      }
      try {
        if (seeds.length) for (const seed of seeds) await monkey(seed);
        else {
          if (!lesson || lesson === ids[0]) {
            await visit(ids[0], true);
            assert.match(await read(s => document.querySelector(s).textContent, note), /24/);
            await click(action);
            await expect(1, false);
            await history((await keys('sheaf'))[0], 'chern');
          }
          for (const [i, name] of ids.entries()) {
            if (lesson && lesson !== name) continue;
            const paths = i === 1 && width === 1400 ? ['', 'assets','swapped','cancel'] : [''];
            for (branch of i === 3 ? ['pullback','pushforward','sequence'] : paths) {
              if (i && width === 1400 && !lesson && (!branch || branch === 'pullback')) {
                await click(action);
                id = name; n = 1;
                await expect(n, false);
              } else await visit(name);
              if (!i) await tangent();
              else if (i < 3) await ideal(i === 2);
              else await construction();
            }
          }
        }
        console.log('PASS', size, lesson || 'characteristic classes', seeds);
      } catch (error) {
        await shot('failure');
        console.error(id, branch, n, await frame());
        throw error;
      }
    }
  });
}

module.exports = {run};
if (require.main === module) {
  const args = process.argv.slice(2), viewports = args.filter(a => /^\d+x\d+$/.test(a));
  run({lesson:args.find(a => ids.includes(a)), viewports:viewports.length ? viewports : sizes})
    .catch(e => { console.error(e); process.exitCode = 1; });
}

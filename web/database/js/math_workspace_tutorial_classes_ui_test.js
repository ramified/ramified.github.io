'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser, guide, next, back } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-31-round5-l1-sheaf-lessons');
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
const summary = '#class-card summary', terms = '#class-card select[aria-label="Terms"]';
const toggle = family => '#class-card [data-class-family-toggle="'+family+'"]';
const move = '#class-step-card [data-workspace-card-action="move-area"]';
const historyTab = '[data-canvas-tab="dock:asset-card:characteristic-steps"]';
const coefficient = symbol => `#workspace-products input[data-top-product="[${symbol}]^2"]`;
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
              : selector.startsWith('#class-card') ? 'characteristic-classes'
              : selector.startsWith('#workspace-products') ? 'homology-variety' : null;
            if (type) for (const a of api.snapshot().assets) {
              const root = api.assetProperty(type, api.assetKey(a))?.editor.inspectorShadow;
              if (root) return root.querySelector(selector);
            }
            return find(selector);
          };
        });
        if (result) await waitFor(() => visible(action), 15000, id + ' result');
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
      async function formLight() {
        const f = await check(false);
        const r = await read(() => MathWorkspaceTutorialAPI.panels().find(p => !p.closed && p.assetKey === sceneProbe.edit && p.assetInput)
          .body.getBoundingClientRect().toJSON());
        const hole = f.holes.find(h => Math.abs(h.left-r.left)<4 && Math.abs(h.right-r.right)<4 && Math.abs(h.top-Math.max(0,r.top))<4);
        assert(hole && f.rings.length && f.rings.every(b => b.left>=hole.left-1 && b.right<=hole.right+1 &&
          b.top>=hole.top-1 && Math.min(b.bottom,height)<=hole.bottom+1),'whole form contains the ring for '+f.text);
      }
      async function dimTabs() {
        const tabs = await read(() => [...document.querySelectorAll('[data-canvas-tab],[data-canvas-tab-close]')]
          .filter(t=>t.checkVisibility()).map(t=>t.getBoundingClientRect().toJSON()));
        for (const hole of (await frame()).holes) for (const tab of tabs)
          assert(hole.right<=tab.left+1 || hole.left>=tab.right-1 || hole.bottom<=tab.top+1 || hole.top>=tab.bottom-1,'tabs stay dim');
      }
      async function proceed(last = false) {
        await check(true);
        await shot('done');
        await click(next);
        if (!last) { await expect(++n, false); await shot('before'); return; }
        if (await frame()) await layout();
        await waitFor(async () => !(await frame()), 5000, 'lesson finished');
        assert.equal(await read(k => localStorage.getItem(k), prefsKey), prefs);
      }
      async function continueWith(index) {
        const title = await read(i => MathWorkspaceTutorialCatalog.findTutorial(i).title, ids[index]);
        const titles = await read(s => [...document.querySelectorAll(s)].map(b => b.textContent), action);
        if (id === ids[0]) assert.equal(titles.length, 3);
        const choice = titles.indexOf(title);
        assert(choice >= 0, 'offered ' + title);
        await use(action + ':nth-of-type(' + (choice + 1) + ')');
        id = ids[index]; n = 1;
        await check(false);
        await shot('continued');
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
      async function pick(field, k, via) {
        await use(ref(field));
        const selector = '.workspace-reference-picker .workspace-reference-option' + (k ? `[data-asset-key="${k}"]` : ':last-child');
        await waitFor(() => visible(selector));
        if (via) {
          const other = via === 'Assets' ? tile(k) : label(k);
          await waitFor(async () => (await frame()).text.includes('in the picture.'));
          assert.equal((await frame()).rings.length,3,'option, picture and Assets');
          await shot('choose-'+via);
          await use(other);
        } else await use(selector);
        await waitFor(async () => !await visible('.workspace-reference-picker'));
        if (k) assert.equal(await read(s => sceneProbe.find(s).dataset.assetsReferenceValue, ref(field)), k);
      }
      async function add(type, k) {
        const active = () => read((t,k) => !!MathWorkspaceTutorialAPI.assetProperty(t,k), type, k);
        if (await active()) return;
        if (!await read(k => MathWorkspaceTutorialAPI.selected().join() === k, k)) {
          if (await visible(label(k))) {
            await point(label(k),.5,.5,true);
            await waitFor(async () => (await frame()).text.includes('in the picture to select it.'));
            if (width === 1400) assert.equal((await frame()).rings.length,await visible(tile(k)) ? 2 : 1,'select here or in Assets');
            await use(branch === 'assets' ? tile(k) : label(k));
          } else await selectAsset(k);
          assert.deepEqual(await read(() => MathWorkspaceTutorialAPI.selected()), [k]);
        }
        await use('#workspace-add-card');
        const sel = `#workspace-card-options > label input[data-panel-type="asset:${type}"]`;
        await waitFor(() => visible(sel));
        await use(sel);
        await waitFor(active, 8000, type + ' for ' + k);
      }
      async function classes(k, c, ch) {
        await add('characteristic-classes', k);
        await waitFor(() => read((k, c, ch) => {
          const editor = MathWorkspaceTutorialAPI.assetProperty('characteristic-classes', k).editor;
          const model = MathWorkspaceNativeEditors.decodeState(editor.capture().model);
          const rows = (model.state || model).lastResult?.classRows;
          return rows?.[0]?.plain && (!c || rows[0].plain === c) && (!ch || rows[1].plain === ch);
        }, k, c, ch), 9000, 'class result for ' + k);
      }
      async function layout() {
        assert(await read(g => document.querySelector(g)?.dataset.step === 'tip', guide));
        assert((await frame()).done, 'the optional layout can be skipped');
        if (id === ids[1]) {
          await point(move, .5, .5, true);
          assert.equal((await frame()).text, 'Press ↗ to give long formulas more room.');
          await shot('tip-move');
          if (branch !== 'cancel') {
            await click(move);
            await waitFor(() => visible(historyTab));
            assert(await visible(family));
          }
        } else {
          assert.equal(id, ids[3]);
          assert(!await visible(row) && await visible('#class-card'));
          const tab = await read(() => '[data-canvas-tab="' + CSS.escape(sceneProbe.view().id) + '"]');
          const from = await point(tab, .5, .5, true);
          const to = await read(() => {
            const r = document.querySelector('.workspace-inspector').getBoundingClientRect();
            return { x: r.left + 12, y: (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2 };
          });
          await shot('tip-drag');
          await drag(from, to);
          await waitFor(async () => await visible(row) && await visible('#class-card'));
        }
        await shot('tip-done');
        await click(next);
      }
      async function history(k, ...targets) {
        await add('characteristic-steps', k);
        if (!await visible(family)) await use(historyTab);
        const stopped = () => read(s => sceneProbe.find(s).disabled, advance);
        const curve = id === ids[2];
        if (curve) {
          assert.equal(await value(family), 'character');
          assert.deepEqual(await read(s => [...sceneProbe.find(s).options].map(o => o.text), family), ['c','ch','td','s','√td','v','κ']);
        }
        let conclusion;
        for (const target of targets) {
          if (await value(family) !== target) await choose(family, target);
          await point(target === 'todd' ? family : advance, .5, .5, true);
          if (curve) {
            const prompt = target === 'todd' ? 'Choose c or ch.' : 'Choose c or ch, then press Next step until it stops.';
            assert.equal((await check(!!conclusion)).text, conclusion || prompt);
          } else if (branch === 'result') assert.equal((await check(false)).text, 'Press Next step until it stops.');
          assert(!await stopped());
          await shot(target + '-before');
          for (let i = 0; i < 30 && !await stopped(); i++) {
            const button = await point(advance, .5, .5, true), top = await read(() => scrollY);
            await press(button);
            if (target === 'todd') assert.equal((await check(false)).text, 'Choose c or ch.');
            else if (conclusion && !await stopped()) assert.equal((await check(true)).text, conclusion);
            assert.equal(await read(() => scrollY), top, 'the page stays where it is');
          }
          assert(await stopped() && await read(() => sceneProbe.find('#workspace-steps').children.length > 1));
          if (target === 'todd') {
            await shot('todd-stopped');
            continue;
          }
          if (curve) {
            conclusion = target === 'chern' ? '½[C]² = [p] and ½f_*c₁(C) = −[p] cancel.' : '−½f_*c₁(C) = [p], because C has genus 2.';
            await waitFor(async () => (await frame()).text === conclusion, 5000, conclusion);
          }
          await check(true);
          await shot(target + '-done');
        }
        if (id === ids[1]) {
          assert.equal(await read(() => sceneProbe.find('#workspace-steps').querySelectorAll('section').length), 5);
          assert.equal(await read(k => !!MathWorkspaceTutorialAPI.assetProperty('characteristic-classes', k), k), branch === 'result');
          assert.match((await frame()).text, / = ch\(𝒪_\{.+\}\) − ch\(R.+_\*𝒪_.+\)\./);
        }
        if (id === ids[3]) assert.equal((await frame()).text, 'The classes of a pullback are the pullbacks of the classes.');
        await use('#workspace-step-back');
        await check(true);
        await use(advance);
        await proceed(true);
      }
      async function tangent() {
        await click(next);
        await check(false);
        await create('variety');
        await point(type,.5,.5,true);
        await formLight();
        await choose(type, 'complete-intersection');
        await point('form:[data-assets-field="dimension"]',.5,.5,true);
        await formLight();
        await shot('dimension');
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
        await proceed();
        await point(summary,.5,.5,true);
        assert.match((await check(false)).text,/Open Display options/);
        await click(summary);
        await point(terms,.5,.5,true);
        assert.equal((await check(false)).text,'Change Terms.');
        await shot('display');
        const reverse = branch === 'boxes-first', box = toggle(reverse?'segre':'mukai');
        if (reverse) await use(box); else await choose(terms,'One degree');
        await point(reverse?terms:box,.5,.5,true);
        const before = await check(false);
        assert.equal(before.text,reverse?'Change Terms.':'Tick another class.');
        await shot('one-change');
        if (reverse) await choose(terms,'List by degree'); else await click(box);
        const after = await check(true);
        assert.match(after.text,reverse?/Segre class/:/Mukai vector/);
        if (!touch) assert.deepEqual([after.bar.left,after.bar.top],[before.bar.left,before.bar.top]);
        await shot('both-changes');
        await choose(terms,'Sum');
        await use(box);
        await check(true);
        await use(box);
        await proceed(true);
      }
      async function inPicture(kind, ...ends) {
        const before = await keys(kind);
        const instruction = async phrase => {
          await waitFor(async () => (await frame()).text.includes(phrase), 5000, phrase);
          await check(false);
        };
        if (!await visible(row)) await use(await read(() => '[data-canvas-tab="'+sceneProbe.view().id+'"]'));
        await point(row, .5, .5, true);
        await dimTabs();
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
          const pick = branch === 'assets' && kind === 'map' ? tile(k) : label(k);
          await point(pick, .5, .5, true);
          await instruction(kind === 'map' ? i ? 'the codomain' : 'the domain' : touch ? 'Tap ' : 'Click ');
          await shot('pick-' + i);
          await click(pick);
        }
        const k = await waitFor(async () => (await keys(kind)).find(k => !before.includes(k)), 5000, kind);
        await read(k => { sceneProbe.edit = k; }, k);
        await waitFor(() => visible(type));
        assert(await visible(label(k)), 'new object and its Modify are visible together');
        return k;
      }
      async function idealPoint() {
        const x = (await keys('variety'))[0];
        assert(await visible(row));
        const domain = branch === 'assets' ? await create('variety') : await inPicture('variety');
        await choose(type, 'point');
        await proceed();
        if (branch === 'assets') {
          if (!await visible(row)) await use(await read(() => '[data-canvas-tab="'+sceneProbe.view().id+'"]'));
          await point(row,.5,.5,true);
          await waitFor(async () => (await frame()).text.includes('Set Add object to p'));
          await choose(row, domain);
        }
        const f = await inPicture('map', ...branch === 'swapped' ? [x,domain] : [domain,x]);
        if (branch === 'swapped') {
          await point(ref('domain'),.5,.5,true);
          assert.match((await check(false)).text,/Set Domain/);
          await pick('domain',domain);
          await point(ref('codomain'),.5,.5,true);
          assert.match((await check(false)).text,/Set Codomain/);
          await drag(await point('.is-endpoint[data-map-control]:not([data-map-control="anchor:0"])'),await point(label(x)));
          await check(true);
        }
        await check(true);
        if (branch === 'cancel') {
          const from = await point(label(domain), .5, .5, true);
          const to = await read(sel => {
            const r = sceneProbe.find(sel).getBoundingClientRect();
            return {x:r.right+2, y:r.top+r.height/2};
          }, label((await keys('sheaf'))[0]));
          await drag(from, to);
        }
        await shot('map-done');
        await click(next);
        const dragging = await read(g => document.querySelector(g).dataset.step === 'tip', guide);
        if (branch === 'cancel') assert(dragging, 'a label covered by the point offers the drag tip');
        if (dragging) {
          assert((await frame()).done, 'dragging the point is optional');
          await shot('tip-before');
          const from = await point(label(domain), .5, .5, true), other = await point(label(x));
          await drag(from, {x:other.x-90, y:other.y-90});
          await waitFor(async () => (await frame()).text === 'The arrow moves along.');
          await click(next);
        }
        await expect(++n, false);
        const e = await inPicture('sheaf', x);
        await choose(type, 'ideal-sheaf');
        await pick('map', f, width===1400 && !branch ? 'the picture' : undefined);
        const box = await point(confirmed, .5, .5, true);
        await formLight();
        const before = await check(false);
        await press(box);
        const after = await check(true);
        assert.deepEqual([after.bar.left, after.bar.top], [before.bar.left, before.bar.top], 'confirmation keeps the bar still');
        await use(confirmed);
        await check(false);
        await use(confirmed);
        if (branch === 'assets') await use(label(x));
        await proceed();
        for (const k of [x,domain,f,e]) assert(await visible(label(k)));
        await history(e, 'character');
      }
      const ready = async () => {
        assert(await visible(row), 'the Overview is already open');
        const varieties = await keys('variety'), x = varieties[0], c = varieties.at(-1);
        const [t] = await keys('sheaf'), f = (await keys('map')).at(-1);
        assert(await read((x,c) => {
          const editor = sceneProbe.view().propertyRenderer.editor;
          const layout = new Map(editor.captureAssetLayout().map(r => [r.key, r.point]));
          const points = MathWorkspaceTutorialAPI.snapshot().assets.filter(a => a.type === 'point').map(MathWorkspaceTutorialAPI.assetKey);
          return [x, ...points].every(k => layout.get(c).y > layout.get(k).y) && !editor.objectIO('arrow-crossing');
        }, x, c));
        assert(await visible(label(f)) && await visible(label(t)));
        return { x, c, f, t };
      };
      async function curve(second = false) {
        const {x} = await ready(), e = (await keys('sheaf')).at(-1);
        const symbol = second ? 'C_2' : 'C', product = coefficient(symbol);
        await classes(e, `1 - [${symbol}] + 1/2*[${symbol}]^2 - [p]`);
        await point('#class-card', .5, .5, true);
        assert.match((await check(true)).text, /still contains/);
        await proceed();
        await add('homology-variety', x);
        await use(product);
        await client.send('Input.insertText', {text:'3'});
        await check(false);
        const before = await frame();
        assert(before.text.includes('Type 2'));
        await key('Backspace', 'Backspace', 8);
        await client.send('Input.insertText', {text:'2'});
        await check(false);
        await key('Enter', 'Enter', 13);
        await classes(e, `1 - [${symbol}]`, `1 - [${symbol}] + [p]`);
        if (second) assert.equal(await value(coefficient('C')), '', 'the first square was left alone');
        await proceed(true);
      }
      async function construction() {
        const {x,c,f,t} = await ready();
        const e = await inPicture('sheaf', x);
        await choose(type, branch === 'sequence' ? 'ses-term' : 'map-operation');
        await check(false);
        if (branch === 'sequence') {
          if (width === 1140) {
            await key('ArrowRight', 'ArrowRight', 39, 9);
            await expect(++n, false);
            assert(await read((k,t) => {
              const {data} = MathWorkspaceTutorialAPI.snapshot().assets.find(a => MathWorkspaceTutorialAPI.assetKey(a) === k);
              return data.first === t && data.second === t;
            }, e, t));
          } else {
            await pick('first', t);
            await check(false);
            await pick('second', t);
          }
        } else {
          if (branch === 'pushforward') await choose(operation, branch);
          await pick('map', f, width === 1400 ? 'Assets' : undefined);
          await pick('parent', branch === 'pullback' ? t : undefined);
        }
        if (n === 1) await proceed();
        const base = branch === 'pullback' ? c : x;
        assert(await read((k,b) => MathWorkspaceTutorialAPI.snapshot().assets.find(a => MathWorkspaceTutorialAPI.assetKey(a) === k).data.base === b, e, base));
        assert(await visible(label(e)), 'the construction is already in the picture');
        if (branch === 'sequence') await classes(e, '1 + 48*[p]', '4 - 48*[p]');
        else if (branch === 'pullback') await classes(e, '1', '2');
        else await classes(e);
        await point('#class-card', .5, .5, true);
        assert.match((await check(true)).text, {sequence:/exact sequence/, pullback:/pullback/, pushforward:/GRR/}[branch]);
        if (branch === 'pullback' && width === 1400) {
          await choose(operation, 'pushforward');
          await check(false);
          await choose(operation, 'pullback');
          if (!await read(s => sceneProbe.find(s).dataset.assetsReferenceValue, ref('parent'))) await pick('parent', t);
          await check(true);
        }
        if (branch === 'pushforward' && width === 1400) {
          await use('#class-card [data-workspace-card-action="move-area"]');
          await waitFor(async () => !await visible(row) && await visible('#class-card'));
          assert.equal(await read(s => document.querySelector(s).textContent, next), 'Next', 'a hidden Overview offers the layout tip');
        } else assert.equal(await read(s => document.querySelector(s).textContent, next), 'Done', 'no layout tip with both visible');
        await proceed(true);
      }
      async function result(i, ...targets) {
        await visit(ids[i], true);
        const [,c] = await keys('variety'), [t,e] = await keys('sheaf');
        assert.equal((await keys('sheaf')).length, 2);
        assert.equal((await keys('variety')).length, 2);
        assert.equal((await keys('map')).length, 1);
        const layout = await read(() => {
          const api = MathWorkspaceTutorialAPI, view = sceneProbe.view();
          return {
            panels: api.panels().filter(p => !p.closed).map(p => [p.definition.id, p.location]),
            tabs: [...document.querySelectorAll('[data-canvas-tab]')].map(b => b.dataset.canvasTab === view.id ? 'Overview' : b.dataset.canvasTab),
            split: api.panelsFit('assets', 'sheaf-view'),
            cards: [...document.querySelectorAll('#workspace-cards [data-asset-card-slot]')].filter(n => n.checkVisibility()).map(n => n.dataset.assetCardSlot),
            selected: api.selected(), overview: api.assetKey(view.propertyRenderer.editor.objectIO('selection'))
          };
        });
        assert.deepEqual(layout.panels, [['sheaf-view', 'main']]);
        assert.deepEqual(layout.tabs, ['assets', 'Overview']);
        assert.deepEqual(layout.cards, ['characteristic-classes']);
        assert.deepEqual(layout.selected, [e]);
        assert.equal(layout.overview, e);
        assert(await visible(row) && await visible('#class-card .card-body'));
        if (layout.split) assert(await visible('#workspace-canvas-pane-primary .workspace-assets-view') &&
          await visible('#workspace-canvas-pane-secondary [data-panel-type="sheaf-view"]'));
        assert(await read(k => !!MathWorkspaceTutorialAPI.assetProperty('characteristic-classes', k), e));
        if (i === 1) await classes(e, '1 + [p]', '1 - [p]');
        else if (i === 2) {
          assert.equal(await read(s => document.querySelector(s + ' h2').textContent, note), 'With [C]² = 2[p]: c(I_C) = 1 − [C].');
          await classes(e, '1 - [C]', '1 - [C] + [p]');
        } else {
          assert(await read((t,c) => MathWorkspaceTutorialAPI.snapshot().assets.some(a =>
            a.type === 'map-operation' && (a.data.operation || 'pullback') === 'pullback' && a.data.parent === t && a.data.base === c), t, c));
          await classes(e, '1', '2');
        }
        await shot('result');
        await use(action);
        await expect(1, false);
        await point('#workspace-add-card', .5, .5, true);
        assert.equal((await check(false)).text, (touch ? 'Tap' : 'Click') + ' Add panel, then tick Step by Step.');
        await shot('show-how');
        await history(e, ...targets);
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
            assert.equal(await value(terms),'Sum');
            assert(!await read(sel=>sceneProbe.find(sel).checked,toggle('mukai')));
            await click(action);
            await expect(1, false);
            await history((await keys('sheaf'))[0], 'chern');
          }
          for (const [i, name] of ids.entries()) {
            if (lesson && lesson !== name) continue;
            const walk = [tangent, idealPoint, curve, construction][i];
            const paths = i === 1 && width === 1400 ? ['', 'assets','swapped','cancel'] : i===0 ? ['', 'boxes-first'] : [''];
            for (branch of i === 3 ? ['pullback','pushforward','sequence'] : paths) {
              await visit(name);
              await walk();
            }
            if (!i) continue;
            branch = 'result';
            await result(i, 'character');
            if (i === 2) {
              branch = 'result-c';
              await result(i, 'chern');
              branch = 'result-ch-c';
              await result(i, 'character', 'chern');
              branch = 'result-td';
              await result(i, 'todd', 'character');
            }
            if (width !== 1400) continue;
            branch = i === 3 ? 'pullback' : 'parent';
            await visit(ids[0], true);
            await click(action);
            await history((await keys('sheaf'))[0], 'chern');
            if (i === 2) await read(() => {
              // Give the first square to another curve before starting this branch.
              const api = MathWorkspaceTutorialAPI, key = api.assetKey;
              const x = key(api.snapshot().assets.find(a => a.type === 'complete-intersection'));
              const c = api.createVariety('curve', { genus: '2' });
              const f = api.create('map', '', {domain:key(c), codomain:x});
              api.update(api.create('sheaf'), {type:'ideal-sheaf', data:{map:key(f), confirmed:true}});
            });
            await continueWith(i);
            if (i === 2) await curve(true); else await walk();
            if (i === 1) {
              branch = 'after-point';
              await continueWith(2);
              await curve();
            }
            if (i === 3) {
              const bases = await keys('variety'), maps = await keys('map');
              branch = 'after-pullback';
              await continueWith(2);
              assert.deepEqual(await keys('variety'), bases);
              assert.deepEqual(await keys('map'), maps);
              await curve();
              branch = 'after-curve';
              await continueWith(1);
              await idealPoint();
              assert.equal((await keys('variety')).length, 3);
              assert.equal((await keys('map')).length, 2);
              assert(!await visible(action), 'all three branches finished');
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

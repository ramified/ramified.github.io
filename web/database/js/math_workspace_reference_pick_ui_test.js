'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor } = require('./math_workspace_drag_regression_test');
const { sceneBrowser } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-30-classes-round2');
const field = key => '[data-panel-role="modify"]:not([hidden]) [data-assets-reference="'+key+'"]';
const card = key => '.workspace-asset-item[data-asset-key="'+key+'"]';
const label = key => '[data-workspace-asset-key="'+key+'"]';
sceneBrowser('variety', review, async ({read, navigate, viewport, click, point, drag, key, screenshot}) => {
  await viewport(1500, 980, false);
  await navigate();
  const [x,p,f,g,e] = await read(async () => {
    await MathWorkspaceLoader.ensure(['complex']);
    window.api = MathWorkspaceAssetsTest;
    window.panels = MathWorkspaceObjectPanels;
    const make = (kind,type,data) => api.assetKey(api.createObjectAsset(kind,{type,data}));
    const x = make('variety','projective',{dimension:2}), p = make('variety','point',{});
    const f = make('map','ordinary',{domain:p,codomain:x}), g = make('map','ordinary',{domain:x,codomain:p});
    const e = make('sheaf','structure',{base:x});
    const view = panels.open('sheaf-view', x, 'main', {refs:{nodes:[x,p,f,g,e]}});
    api.setSplitView(true);
    sceneProbe.view = () => view;
    window.editor = view.propertyRenderer.editor;
    window.modify = (type,k) => { window.edit = panels.open(type,k,'side').assetInput; };
    modify('map-input', f);
    return [x,p,f,g,e];
  });
  const highlights = async (expected = []) => {
    const all = await read(() => {
      const keys = (root,sel) => [...root.querySelectorAll(sel)].map(el => el.dataset.workspaceAssetKey || el.dataset.assetKey).sort();
      return [keys(document,'.workspace-reference-option[data-asset-key]'),keys(document,'.workspace-asset-item.is-pick-candidate'),
        keys(editor.shadow,'[data-workspace-asset-key].is-pick-candidate')];
    });
    for (const list of all) assert.deepEqual(list, [...expected].sort());
    assert.equal(await read(() => !!document.querySelector('.workspace-reference-picker')), !!expected.length);
    assert.equal(await read(() => editor.shadow.querySelector('.sheaf-stage > .hint:not([hidden])')?.textContent || ''),
      expected.length ? 'Click a '+expected[0].split(':')[0]+'.' : '');
  };
  async function choose(name, selector, target) {
    const selected = await read(() => [...api.state.selected]);
    await click(selector);
    await highlights();
    assert.equal(await read(s => sceneProbe.find(s).dataset.assetsReferenceValue, field(name)), target);
    assert.deepEqual(await read(() => [...api.state.selected]), selected);
  }
  const selectionPaint = () => read((selected, candidate) => {
    const tile = k => document.querySelector('.workspace-asset-item[data-asset-key="'+k+'"]');
    const labels = [...editor.shadow.querySelectorAll('.sheaf-canvas-labels .sheaf-canvas-label')];
    const background = k => editor.shadow.querySelector('.workspace-overview-label-backgrounds')
      .children[labels.findIndex(l => l.dataset.workspaceAssetKey === k)];
    const paint = node => [getComputedStyle(node).backgroundColor, getComputedStyle(node).borderTopColor];
    return { selected:[paint(tile(selected)),paint(background(selected))],
      candidates:[tile(candidate),background(candidate)].map(n=>getComputedStyle(n).borderTopColor) };
  }, e, p);
  await click(card(e),true);
  const original = await selectionPaint();
  const clear = 'rgba(0, 0, 0, 0)';
  assert(original.selected.every(([,border]) => border !== clear));
  await click(field('domain'),true);
  await highlights([x,p]);
  const picking = await selectionPaint();
  assert(picking.selected.flat().every(color => color === clear), 'no selection paint in either view');
  assert(picking.candidates.every(border => border !== clear), 'both candidate borders remain');
  await key('Escape','Escape',27);
  assert.deepEqual(await selectionPaint(), original, 'selection paint returns on dismissal');
  await click(field('domain'),true);
  await read(() => { api.applyAssetSnapshot(api.localAssetSnapshot()); editor.objectIO('select',api.localAssetSnapshot().assets[0]); });
  await highlights([x,p]);
  await choose('domain',card(x),x);
  await drag(await point(card(p)),await point(field('domain')));
  assert.equal(await read(() => edit.draft.data.domain),p);
  await read(k => modify('sheaf-object-input', k),e);
  for (const action of ['escape','outside','toggle','pick']) {
    await click(field('base'),true);
    await highlights([x,p]);
    if (action === 'escape') await key('Escape','Escape',27);
    if (action === 'outside') await click(card(f));
    if (action === 'toggle') await click(field('base'));
    if (action === 'pick') await choose('base',label(p),p);
    await highlights();
  }
  const start = await point(label(p));
  await drag(start,{x:start.x+24,y:start.y+8});
  assert(Math.abs((await point(label(p))).x-start.x)>15,'labels drag again');
  await read(() => {
    const type = edit.form.querySelector('[data-assets-subtype]');
    type.value = 'ideal-sheaf';
    type.dispatchEvent(new Event('change',{bubbles:true}));
  });
  async function status(unfinished) {
    const title = unfinished ? 'Unfinished' : 'Invalid draft';
    await waitFor(() => read(t => edit.autosave.textContent === t,title),3000,title);
    assert.deepEqual(await read(sel => {
      const form = edit.form, invalid = form.querySelector('[aria-invalid="true"]');
      return [!!invalid && getComputedStyle(invalid).boxShadow !== 'none',
        !!form.querySelector('[data-assets-editor-status]').textContent.trim(),
        !!document.querySelector(sel+' .workspace-asset-warning'),edit.dirty];
    },card(e)),[!unfinished,!unfinished,!unfinished,true]);
    assert.equal(await read(k => api.localAssetSnapshot().assets.find(a => api.assetKey(a) === k).type,e),'structure');
  }
  await status(true);
  await click(field('map'),true);
  await highlights([f,g]);
  await screenshot('source-map');
  await choose('map',label(f),f);
  await status(true);
  await click('[data-panel-type="sheaf-object-input"] [data-assets-name]',true);
  await key('a','KeyA',65,2);
  await key('Backspace','Backspace',8);
  await status(false);
  console.log('PASS reference lists, card and label clicks, dismissal, drag, unfinished and invalid drafts');
}).catch(error => { console.error(error.stack || error); process.exitCode = 1; });

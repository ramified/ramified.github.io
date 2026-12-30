'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-30-overview-add-and-arrows');
const row = '[data-panel-type="sheaf-view"] [data-object-reference="asset"]';
const label = k => '[data-workspace-asset-key="' + k + '"]';
const end = '.is-endpoint[data-map-control]', from = end + '[data-map-control="anchor:0"]';
const to = end + ':not([data-map-control="anchor:0"])', base = end + '[data-map-control="base"]';
const clear = '#clear-canvas', collect = '[data-workspace-collect-assets]';

sceneBrowser('variety', review, async ({client, read, navigate, viewport, click, press, point, drag, key, screenshot}) => {
  for (const [width, height] of [[1440,1000],[390,740]]) {
    const touch = width === 390;
    await viewport(width, height, touch);
    await navigate();
    await waitFor(() => read(() => !!window.MathWorkspaceObjectPanels));
    await read(() => MathWorkspaceLoader.ensure(MathWorkspaceObjects.panelResources('sheaf-view')));
    const x = await read(() => {
      window.api = MathWorkspaceAssetsTest;
      window.panels = MathWorkspaceObjectPanels;
      window.assets = () => api.localAssetSnapshot().assets;
      const a = api.createObjectAsset('variety', {name:'A'});
      window.view = panels.open('sheaf-view', api.assetKey(a), 'main');
      sceneProbe.view = () => view;
      window.editor = view.propertyRenderer.editor;
      window.layout = k => editor.captureAssetLayout().find(e => e.key === k)?.point;
      window.add = view.references.querySelector('select');
      window.modify = k => [...panels.panels.values()].find(p => !p.closed && p.location === 'side' && p.assetKey === k)?.assetInput;
      return api.assetKey(a);
    });
    const checkRow = async (empty = false) => {
      await waitFor(() => read(() => add.checkVisibility() && add.value === '' && !view.node.hidden));
      assert.deepEqual(await read(() => [add.getAttribute('aria-label'), ...[...add.options].slice(0,5).map(o => o.text),
        ...[...add.options].slice(1,5).map(o => o.disabled)]),
        ['Add object','Choose an object to add…','New variety','New sheaf…','New map…','────────',false,empty,empty,true]);
    };
    const choose = async value => {
      const index = await read(v => [...add.options].filter(o => !o.disabled).findIndex(o => o.value === v), value);
      assert(index > 0, 'enabled choice ' + value);
      await click(row, true);
      await key('Home','Home',36);
      for (let i=0; i<index; i++) for (const type of ['keyDown','keyUp'])
        await client.send('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
      await key('Enter','Enter',13);
      await checkRow();
    };
    const blank = () => read(() => {
      const r = editor.shadow.querySelector('.sheaf-stage').getBoundingClientRect();
      return {x:r.right-16,y:r.top+16};
    });
    const count = () => read(() => assets().length);
    const data = k => read(k => assets().find(a => api.assetKey(a) === k).data, k);
    const hint = what => read(() => editor.shadow.querySelector('.sheaf-stage > .hint:not([hidden])')?.textContent || '')
      .then(text => assert.equal(text, what ? (touch ? 'Tap ' : 'Click ') + what + '.' : ''));
    const create = async (kind, ...ends) => {
      const before = await count();
      await choose(':' + kind);
      for (const [i,k] of ends.entries()) {
        assert.equal(await count(), before);
        await hint(kind === 'sheaf' ? 'a variety' : i ? 'the codomain' : 'the domain');
        assert(await read(s => sceneProbe.find(s).matches('.is-pick-candidate,.is-map-codomain-candidate'), label(k)));
        if (i) assert(await read(s => sceneProbe.find(s).classList.contains('is-map-domain'), label(ends[0])));
        await click(label(k));
      }
      await hint('');
      assert.equal(await count(), before+1);
      const k = await read(() => api.assetKey(assets().at(-1)));
      await waitFor(() => read(k => modify(k)?.form.checkVisibility(), k), 5000, 'Modify of ' + k);
      assert(await read(k => view.computation.refs.nodes.includes(k) && api.assetKey(editor.objectIO('selection')) === k &&
        [...api.state.selected].join() === k && view.node.checkVisibility(), k));
      await checkRow();
      return k;
    };
    await checkRow();
    await click(clear);
    await checkRow(true);
    await click(collect);
    await checkRow();
    const outside = await blank();
    await drag(await point(label(x)), {...outside,x:outside.x+22});
    await checkRow(true);
    await choose(x);
    const y = await create('variety');
    const e = await create('sheaf', y);
    assert.equal((await data(e)).base, y);
    await drag(await point(base), await point(label(x)));
    assert.equal((await data(e)).base, x);
    const f = await create('map', y, x);
    assert.deepEqual(await read(() => assets().slice(1).map(a => [a.type,a.name])),
      [['abstract','X'],['abstract','\\mathcal{E}'],['ordinary','f']]);
    const ends = async (a,b) => {
      const record = await data(f);
      assert.deepEqual([record.domain,record.codomain],[a,b]);
      assert.deepEqual(await read(k => ['domain','codomain'].map(field => modify(k).form
        .querySelector('[data-assets-reference="'+field+'"]').dataset.assetsReferenceValue), f), [a,b]);
      assert(await read(k => !modify(k).conflictState, f));
    };
    await ends(y,x);
    await screenshot(width+'-selected-map');
    await drag(await point(to), await blank());
    await ends(y,x);
    if (touch) {
      const send = (type,p) => client.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});
      await send('touchStart', await point(from));
      await send('touchMove', await point(label(x)));
      assert(await read(() => editor.shadow.querySelectorAll('.is-pick-candidate').length === 2));
      await send('touchCancel');
      await ends(y,x);
    }
    await drag(await point(from), await point(label(x)));
    await ends(x,x);
    const start = await point(from), finish = await point(to);
    assert(Math.hypot(start.x-finish.x,start.y-finish.y)>16,'self-map squares are separate');
    await drag(await point(to), await point(label(y)));
    await ends(x,y);
    const p = await point(label(e));
    await press(p); await press(p, 'left', 2);
    assert(await read(k => !!modify(k), e), 'double activation opens Modify');
    if (touch) continue;

    const before = await count();
    for (const cancel of ['escape','blank','choice','collect','clear','close']) {
      await choose(':map');
      await click(label(e)); await click(label(f)); await hint('the domain');
      if (cancel === 'escape') {
        await read(k => sceneProbe.find(k).focus(), label(x));
        await key('Enter','Enter',13);
      } else await click(label(x));
      await hint('the codomain');
      if (cancel === 'escape') await key('Escape','Escape',27);
      if (cancel === 'blank') await press(await blank());
      if (cancel === 'choice') await choose(x);
      if (cancel === 'collect') await click(collect);
      if (cancel === 'clear') { await click(clear); await checkRow(true); await click(collect); }
      if (cancel === 'close') {
        await click(await read(() => '[data-canvas-tab-close="'+view.id+'"]'));
        assert(await read(() => view.closed && !editor.objectIO('picking')));
        await read(() => { panels.reveal(view,'main'); });
      }
      await hint('');
      assert.equal(await count(), before);
      assert(!await read(() => !!editor.shadow.querySelector('.is-pick-candidate,.is-map-codomain-candidate')));
      const old = await read(k => layout(k), x), a = await point(label(x));
      await drag(a, {x:a.x+12,y:a.y+3});
      assert.notDeepEqual(await read(k => layout(k), x), old, cancel + ' restores dragging');
    }
    await click(clear); await choose(x); await choose(y);
    const loop = await create('map', x, x), loop2 = await create('map', x, x);
    const distinct = async (a,b) => assert(await read((a,b) => {
      const center = k => sceneProbe.find('[data-workspace-asset-key="'+k+'"]').getBoundingClientRect();
      return Math.hypot(center(a).x-center(b).x, center(a).y-center(b).y)>8 &&
        JSON.stringify(layout(a).curve)!==JSON.stringify(layout(b).curve);
    }, a,b), 'different curves and labels for '+a+', '+b);
    await distinct(loop,loop2);
    await click(clear); await choose(f);
    const g = await create('map', x,y);
    await distinct(f,g);
    const bends = () => read((...ks) => ks.map(k => layout(k).defaultBendPx), f,g), oldBends = await bends();
    const h = await create('map', y,x);
    assert.deepEqual(await bends(), oldBends, 'a new arrow does not reshape the others');
    await distinct(f,h); await distinct(g,h);
    // The new arrow rearranged the picture. The older arc must follow: equal handles at both ends.
    for (const k of [f,g,h]) if (await read(k => layout(k).defaultBendPx, k)) {
      const [p,q] = await read(k => {
        const {anchors, handles} = layout(k).curve;
        return anchors.map((a,i) => Math.hypot((handles[i].x-a.x)*880, (handles[i].y-a.y)*280));
      }, k);
      assert(Math.abs(p-q) < 2, 'symmetric arc: '+p+' '+q);
    }
    await screenshot('parallel-arrows');
    await click(clear);
    const composition = await read((domain,codomain) => api.assetKey(api.createObjectAsset('map',
      {type:'composition',data:{domain,codomain}})), f,h);
    await choose(composition);
    assert(!await read(s => !!editor.shadow.querySelector(s),end),'a composition has no draggable ends');
    await click(clear);
    const ideal = await read(map => api.assetKey(api.createObjectAsset('sheaf',{type:'ideal-sheaf',data:{map,confirmed:true}})),f);
    await choose(ideal);
    assert(!await read(s => !!editor.shadow.querySelector(s),end),'derived base has no end square');
    await click(clear);
    const [a,b,c,m] = await read((x,y,e) => {
      const make = base => api.assetKey(api.createObjectAsset('sheaf',{data:{base}}));
      const a=make(x), b=make(x), c=make(y);
      return [a,b,c,api.assetKey(api.createObjectAsset('map',{type:'sheaf',data:{domain:e,codomain:a}}))];
    },x,y,e);
    await choose(b); await choose(c); await choose(m);
    await drag(await point(to),await point(label(c)));
    await delay(200);
    assert.equal((await data(m)).codomain,a);
    assert.match(await read(() => view.message.textContent), /base|allowed sheaf/i);
    await drag(await point(to),await point(label(b)));
    assert.equal((await data(m)).codomain,b);
    assert.equal(await read(() => view.message.textContent),'');
  }
  console.log('PASS Overview creation, pick cancellation, arrow and base edits, validation, parallel arrows, double activation and touch');
}).catch(error => { console.error(error.stack || error); process.exitCode = 1; });

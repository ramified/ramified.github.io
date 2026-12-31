'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { waitFor, delay } = require('./math_workspace_drag_regression_test');
const { sceneBrowser } = require('./math_workspace_tutorial_scene_ui');

const review = path.join(__dirname, '../implement_plan/ui_review_screens/2026-12-30-classes-round2');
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
    const positions = async () => {
      await delay(180);
      return read(() => {
        const {scale} = editor.captureSceneGeometry().view;
        const labels = Object.fromEntries([...editor.shadow.querySelectorAll('[data-workspace-asset-key]')].map(node => {
          const r = node.getBoundingClientRect();
          return [node.dataset.workspaceAssetKey, [(r.left+r.right)/2, (r.top+r.bottom)/2]];
        }));
        return {scale,labels};
      });
    };
    const still = async (before, except) => {
      const after = await positions();
      assert.equal(after.scale,before.scale);
      for (const [k,p] of Object.entries(before.labels)) if (k !== except) {
        assert(p.every((v,i)=>Math.abs(v-after.labels[k][i])<=1),k+' stayed put');
      }
      return after;
    };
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
    const initial = await positions();
    const y = await create('variety');
    let scene = await still(initial);
    assert(scene.labels[y][0]>scene.labels[x][0]);
    assert(Math.abs(scene.labels[y][1]-scene.labels[x][1])<=1);
    const e = await create('sheaf', y);
    scene = await still(scene);
    assert(scene.labels[e][1]<scene.labels[y][1]);
    assert.equal((await data(e)).base, y);
    await drag(await point(base), await point(label(x)));
    assert.equal((await data(e)).base, x);
    await still(scene);
    const f = await create('map', y, x);
    scene = await still(scene);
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
    await read(k => { api.updateObjectAsset(assets().find(a=>api.assetKey(a)===k),{type:'point',data:{}}); }, y);
    await still(scene);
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
    await still(scene,f);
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
      assert(!await read(() => !!document.querySelector('.workspace-asset-item.is-pick-candidate')));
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
    // Both handles on an automatically curved arrow keep equal lengths.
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

    await read(() => api.setSplitView(true));
    const card = k => '.workspace-asset-item[data-asset-key="'+k+'"]';
    const candidates = () => read(() => [...document.querySelectorAll('.workspace-asset-item.is-pick-candidate')].map(n=>n.dataset.assetKey).sort());
    await choose(':map');
    await hint('the domain');
    assert.deepEqual(await candidates(),[x,y].sort());
    await click(card(y),true);
    await hint('the codomain');
    assert.deepEqual(await candidates(),[x,y].sort());
    await click(card(x),true);
    await hint('');
    assert.deepEqual(await candidates(),[]);
    assert.deepEqual(await read(()=>{const {kind,data}=assets().at(-1);return [kind,data.domain,data.codomain];}),['map',y,x]);
    await choose(':sheaf');
    await click(card(x),true);
    await hint('');
    assert.deepEqual(await candidates(),[]);
    assert.deepEqual(await read(()=>{const {kind,data}=assets().at(-1);return [kind,data.base];}),['sheaf',x]);
  }
  await viewport(1400,900,false);
  await navigate();
  await read(async () => {
    await MathWorkspaceLoader.ensure(['complex']);
    const api = MathWorkspaceTutorialAPI;
    const x = api.assetKey(api.createVariety('projective',{dimension:2}));
    window.y = api.assetKey(api.createVariety('point',{}));
    window.e = api.assetKey(api.create('sheaf',undefined,{base:x}));
    window.input = api.openPanel('variety-input',x,'side');
    api.openAssetProperty('characteristic-classes', e);
    window.classes = api.assetProperty('characteristic-classes',e).inspectorHost;
    const find = sceneProbe.find.bind(sceneProbe);
    sceneProbe.find = selector => selector.startsWith('#class-') ? classes.shadowRoot.querySelector(selector) : find(selector);
  });
  const button = action => '#class-card [data-workspace-card-action="'+action+'"]';
  const upDisabled = () => read(s => sceneProbe.find(s).disabled,button('move-up'));
  assert(await upDisabled());
  await read(() => { MathWorkspaceTutorialAPI.openAssetProperty('characteristic-steps',e); });
  assert(!await upDisabled(), 'opening another card enables ↑');
  await click(button('move-up'),true);
  assert(await upDisabled() && await read(() => classes === document.getElementById('workspace-cards').firstElementChild),
    '↑ moves the host to the top');
  await click(button('move-down'),true);
  assert(!await upDisabled(), '↓ moves it back');
  await click(button('hide'),true);
  assert(await read(() => classes.hidden && MathWorkspaceTutorialAPI.assetProperty('characteristic-steps',e)
    .editor.inspectorShadow.querySelector('#class-step-card [data-workspace-card-action="move-up"]').disabled));
  assert.deepEqual(await read(() => {
    const steps = MathWorkspaceTutorialAPI.assetProperty('characteristic-steps',e).inspectorHost;
    steps.style.minHeight = '110vh';
    window.scrollTo(0,0);
    const below = input.head.getBoundingClientRect().top >= innerHeight;
    const next = MathWorkspaceTutorialAPI.openPanel('variety-input',y,'side');
    return [below,input.closed,next.head.getBoundingClientRect().bottom < innerHeight,window.scrollY];
  }),[true,true,true,0],'replace a buried input above the long result without scrolling');

  await navigate();
  const [x,p,c,product,a,b] = await read(async () => {
    await MathWorkspaceLoader.ensure(['complex']);
    const api = MathWorkspaceAssetsTest;
    const make = (kind,type,data,name) => api.assetKey(api.createObjectAsset(kind,{type,data,...(name && {name})}));
    const x = make('variety','complete-intersection',{ambientDimension:3,degrees:'4'},'X_4');
    const p = make('variety','point',{}), c = make('variety','curve',{genus:2});
    const product = make('variety','product',{first:x,second:c},'Y');
    for (const domain of [p,c,product]) make('map','ordinary',{domain,codomain:x});
    for (const base of [product,x,x]) make('sheaf','structure',{base});
    const a = make('variety','abstract',{}), b = make('variety','abstract',{});
    const view = MathWorkspaceObjectPanels.open('sheaf-view',x,'main');
    sceneProbe.view = () => view;
    window.editor = view.propertyRenderer.editor;
    return [x,p,c,product,a,b];
  });
  await click(clear);
  await click(collect);
  await delay(300);
  const boxes = () => read(() => Object.fromEntries([...editor.shadow.querySelectorAll('[data-workspace-asset-key]')]
    .map(node=>[node.dataset.workspaceAssetKey,node.getBoundingClientRect().toJSON()])));
  const r = await boxes();
  assert(r[p].right<r[x].left && r[c].right<r[x].left && r[product].bottom<r[x].top);
  const center = k => (r[k].left+r[k].right)/2;
  assert(Math.abs(center(p)-center(c))<1 && Math.abs(center(product)-center(x))<1);
  assert(r[a].right<r[b].left && Math.abs(r[a].top-r[b].top)<1);
  for (const [i,u] of Object.values(r).entries()) for (const v of Object.values(r).slice(i+1))
    assert(u.right<=v.left || u.left>=v.right || u.bottom<=v.top || u.top>=v.bottom,'no overlapping labels');
  await screenshot('overview-collected');
  const scale = await read(()=>editor.captureSceneGeometry().view.scale);
  await viewport(390,740,true);
  await waitFor(()=>read(s=>editor.captureSceneGeometry().view.scale<s,scale));
  const stage = await read(()=>editor.shadow.querySelector('.sheaf-stage').getBoundingClientRect().toJSON());
  for (const b of Object.values(await boxes())) assert(b.left>=stage.left && b.right<=stage.right && b.top>=stage.top && b.bottom<=stage.bottom);
  await viewport(1400,900,false);
  await navigate();
  const crowded = await read(async () => {
    await MathWorkspaceLoader.ensure(['complex']);
    const api=MathWorkspaceAssetsTest;
    const make=(kind,type,data,name)=>api.assetKey(api.createObjectAsset(kind,{type,data,...(name && {name})}));
    const x=make('variety','complete-intersection',{ambientDimension:3,degrees:'4'},'X_4');
    const c=make('variety','curve',{genus:2},'C'), map=make('map','ordinary',{domain:c,codomain:x},'f_{2}');
    const parent=make('sheaf','locally-free',{base:c,rank:'1'},'\\mathcal{E}_{2}');
    const above=make('sheaf','tangent',{base:x}), other=make('sheaf','structure',{base:x});
    const view=MathWorkspaceObjectPanels.open('sheaf-view',x,'main');
    const editor=view.propertyRenderer.editor, dx=90/880, dy=80/280, bx=.5+3*dx;
    const positions=[[x,bx,.5],[above,bx,.5-dy],[other,bx+dx,.5-dy],[c,.5,.5],[parent,.5,.5-dy]];
    const add=view.references.querySelector('select');
    const show=k=>{add.value=k;add.dispatchEvent(new Event('change'));};
    show(parent);
    editor.objectIO('layout',positions.map(([key,x,y])=>({key,x,y})));
    const push=make('sheaf','map-operation',{map,parent,operation:'pushforward'});
    show(push);
    const point=k=>editor.captureAssetLayout().find(e=>e.key===k).point;
    return [point(push).x,point(push).y,bx-dx,.5-dy,positions.every(([k,x,y])=>point(k).x===x && point(k).y===y)];
  });
  assert(Math.abs(crowded[0]-crowded[2])<1e-6 && Math.abs(crowded[1]-crowded[3])<1e-6 && crowded[4],
    'a pushforward to X₄ goes upper left when above and upper right are occupied, without moving any label');
  console.log('PASS Overview placement, fitting, pick cancellation, arrow and base edits, validation, parallel arrows, double activation and touch');
}).catch(error => { console.error(error.stack || error); process.exitCode = 1; });

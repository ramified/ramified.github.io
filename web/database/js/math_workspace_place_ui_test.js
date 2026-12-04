'use strict';
const assert=require('node:assert/strict');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate}=require('./math_workspace_drag_regression_test.js');

async function run() {
  const server=await startServer();
  const origin='http://127.0.0.1:'+server.address().port;
  let session;
  try {
    session=await launchBrowser('about:blank');
    const {client}=session;
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await client.send('Page.enable');
    await client.send('Network.enable');
    await client.send('Network.setBlockedURLs',{urls:['https://*']});
    await client.send('Page.navigate',{url:origin+'/math_workspace.html'});
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000,'workspace startup');
    await read(()=>{
      window.SLICE_LMFDB_PROXY_URL=location.origin+'/test-lmfdb';
      window.fieldQueries=[];
      const originalFetch=window.fetch;
      window.fetch=(url,options)=>{
        if(!String(url).startsWith(window.SLICE_LMFDB_PROXY_URL+'/field?')) return originalFetch(url,options);
        const query=new URL(url).searchParams.get('q');
        fieldQueries.push(query);
        if(query==='x^2+1') return Promise.resolve(Response.json({
          query,field:{label:'2.0.4.1',degree:2,r2:1,coeffs:[1,0,1],regulator:1,torsion_order:4},
          extra:{zk:['1','a'],units:[],torsion_gen:'a'}
        }));
        if(query==='x^2-2') return Promise.resolve(Response.json({
          query,field:{label:'2.2.8.1',degree:2,r2:0,coeffs:[-2,0,1],regulator:{data:'0.88137358702'}},
          extra:{zk:['1','a']}
        }));
        return Promise.resolve(Response.json({error:'Unexpected test query '+query},{status:404}));
      };
    });
    await read(()=>{
      window.api=MathWorkspaceAssetsTest; window.panels=MathWorkspaceObjectPanels; window.key=api.assetKey;
      window.saved=asset=>api.localAssetSnapshot().assets.find(a=>key(a)===key(asset));
      window.change=(field,value)=>{field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}));};
      window.gaussian=api.createObjectAsset('field',{name:'K',data:{dataType:'number-field',numberFieldPolynomial:'a^2+1'}});
      window.sqrt2=api.createObjectAsset('field',{name:'F',data:{dataType:'number-field',numberFieldPolynomial:'a^2-2'}});
      window.rational=api.createObjectAsset('field',{name:'Q',data:{dataType:'rational'}});
      window.manual=api.createObjectAsset('place');
      window.placePanel=panels.open('place-input',key(manual),'side');
      if(manual.name!=='\\mathfrak{p}')throw new Error('Default Place name '+manual.name);
      placePanel.node.style.width='360px';
    });
    const fieldForm=await read(()=>{
      const selector=placePanel.selectors.find(entry=>entry.spec.id==='field').select;
      change(selector,key(gaussian));
      return {width:placePanel.node.getBoundingClientRect().width,fields:[...selector.options].map(option=>option.value).slice(1)};
    });
    assert.ok(Math.abs(fieldForm.width-360)<=2,JSON.stringify(fieldForm));
    assert.deepEqual(fieldForm.fields.sort(),await read(()=>[key(gaussian),key(sqrt2)].sort()));
    await read(()=>placePanel.placeInput.prime.focus());
    await client.send('Input.insertText',{text:'1'});
    assert.deepEqual(await read(()=>[placePanel.placeInput.prime.value,saved(manual).data.p]),['1','']);
    await client.send('Input.insertText',{text:'3'});
    assert.deepEqual(await read(()=>[placePanel.placeInput.prime.value,saved(manual).data.p]),['13','']);
    await read(()=>placePanel.placeInput.prime.blur());
    assert.equal(await read(()=>saved(manual).data.p),13);
    await read(()=>{placePanel.placeInput.prime.focus();placePanel.placeInput.prime.select();});
    for (const type of ['keyDown','keyUp']) {
      await client.send('Input.dispatchKeyEvent',{type,key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
    }
    assert.deepEqual(await read(()=>[placePanel.placeInput.prime.value,saved(manual).data.p]),['',13]);
    await client.send('Input.insertText',{text:'5'});
    await read(()=>placePanel.placeInput.prime.blur());
    assert.deepEqual(await read(()=>[...placePanel.placeInput.factor.options].map(option=>option.value)),['','2,1','3,1']);
    await read(()=>change(placePanel.placeInput.factor,'2,1'));
    assert.deepEqual(await read(()=>[saved(manual).data.e,saved(manual).data.f,placePanel.message.textContent]),[1,1,'']);

    await read(()=>{
      window.extension=api.createObjectAsset('field-extension',{data:{base:key(rational),target:key(gaussian),polynomial:'a^2+1',generator:'a'}});
      window.extensionView=panels.open('field-extension-view',key(extension),'main');
    });
    const checkRamification=async (type,choosePrime)=>{
      await read(type=>{window.ramificationPanel=panels.open(type,key(extension),type==='field-extension-view'?'main':'side');},type);
      await waitFor(()=>read(()=>!!ramificationPanel.propertyRenderer?.editor.shadow.querySelector('[data-extension-compute]')),20000,type+' controls');
      await read(()=>ramificationPanel.propertyRenderer.editor.shadow.querySelector('[data-extension-compute]').click());
      try { await waitFor(()=>read(()=>ramificationPanel.propertyRenderer.editor.readObjectResult().hasResult),10000,type+' result'); }
      catch(error) {
        const status=await read(()=>ramificationPanel.propertyRenderer.editor.readObjectResult());
        throw new Error(error.message+' · '+status.text);
      }
      if(choosePrime) await read(()=>change(ramificationPanel.propertyRenderer.editor.shadow.querySelector('[aria-label="Base place"]'),'Q:5'));
      await waitFor(()=>read(()=>ramificationPanel.propertyRenderer.editor.shadow.querySelectorAll('[data-make-place="5"]').length===2),5000,type+' Place actions');
      return read(()=>[...ramificationPanel.propertyRenderer.editor.shadow.querySelectorAll('[data-make-place="5"]')].map(button=>button.getAttribute('aria-label')));
    };
    const actions=await checkRamification('field-extension-decomposition',false);
    assert.match(actions[0],/a \+ 2/);
    assert.match(actions[1],/a − 2/);
    await read(()=>ramificationPanel.propertyRenderer.editor.shadow.querySelector('[data-make-place="5"]').click());
    assert.equal(await read(()=>api.localAssetSnapshot().assets.filter(a=>a.kind==='place').length),1,'same ideal reuses Place');
    assert.equal(await read(()=>panels.find('place-input',key(manual)).location),'side');
    await read(()=>ramificationPanel.propertyRenderer.editor.shadow.querySelectorAll('[data-make-place="5"]')[1].click());
    await waitFor(()=>read(()=>api.localAssetSnapshot().assets.filter(a=>a.kind==='place').length===2));
    await checkRamification('field-extension-view',true);
    await checkRamification('field-extension-selected',true);
    await read(()=>MathWorkspaceLoader.ensure(['slice']));
    await read(()=>{
      window.gaussianOther=api.localAssetSnapshot().assets.find(a=>a.kind==='place'&&a.id!==manual.id);
      window.gaussianInfinite=api.createObjectAsset('place',{data:{field:key(gaussian),placeType:'complex',embeddingIndex:0}});
      window.sqrt2Prime=api.createObjectAsset('place',{data:{field:key(sqrt2),p:7,factor:'a+3'}});
      window.lattice=api.createObjectAsset('lattice');
      window.latticePanel=panels.open('lattice-input',key(lattice),'side');
      latticePanel.node.style.width='360px';
      change(latticePanel.latticeMode,'s-units');
      change(latticePanel.selectors.find(entry=>entry.spec.id==='numberField').select,key(gaussian));
    });
    const rankZero=await read(()=>({
      status:latticePanel.latticeFieldStatus.textContent, issue:latticePanel.message.textContent, data:saved(lattice).data
    }));
    assert.equal(rankZero.status,'S-unit rank 0 is outside 2–8.',JSON.stringify(rankZero));
    assert.deepEqual(await read(()=>[...latticePanel.sUnits.choices.querySelectorAll('input')].map(input=>input.dataset.place).sort()),
      await read(()=>[key(manual),key(gaussianOther)].sort()));
    await read(()=>latticePanel.sUnits.choices.querySelectorAll('input').forEach(check=>check.click()));
    await waitFor(()=>read(()=>saved(lattice).data.sUnitResult?.certified),15000,'Gaussian S-unit basis');
    assert.equal(await read(()=>saved(lattice).data.lmfdbField.torsionOrder),4);
    assert.deepEqual(await read(()=>[latticePanel.dimension.hidden,latticePanel.dimensionHint.textContent,
      latticePanel.latticeFieldStatus.textContent,saved(lattice).data.ambientDimension,latticePanel.sUnits.generators.hidden,
      Math.round(latticePanel.node.getBoundingClientRect().width)]),
    [true,'from K and S (rank 2)','rank 2, S = {∞₁, 𝔭₁, 𝔭₂}, certified',2,false,360]);
    const sUnitRowTops=await read(()=>{
      const p=latticePanel, field=p.selectors.find(entry=>entry.spec.id==='numberField').select;
      return [p.name,p.latticeMode,field,p.sUnits.choices,p.dimensionDerived,p.latticeFieldStatus]
        .map(row=>row.getClientRects().length?row.getBoundingClientRect().top:null);
    });
    assert(sUnitRowTops.every((top,i)=>top!==null&&(!i||top>sUnitRowTops[i-1])),
      `Expected Name, Construction, Number field, Places, Dimension, Status in order: ${sUnitRowTops}`);
    await read(()=>{
      window.geometry=panels.open('geometry-view',key(lattice),'main');
      window.older=api.createObjectAsset('lattice',{data:{basisMode:'s-units',numberField:key(sqrt2),places:[key(sqrt2Prime)]}});
    });
    await waitFor(()=>read(()=>geometry.computation.status==='current'),15000,'S-unit lattice rendering');
    try { await waitFor(()=>read(()=>saved(older).data.sUnitResult?.certified),10000,'local unit search with older proxy'); }
    catch(error) {
      const state=await read(()=>({data:saved(older).data,queries:fieldQueries,source:MathWorkspaceSlicing.sUnitSource(saved(older),api.localAssetSnapshot().assets)}));
      throw new Error(error.message+' · '+JSON.stringify(state));
    }
    assert.equal(await read(()=>saved(older).data.lmfdbField.units),undefined);
    assert.equal(await read(()=>saved(older).data.sUnitResult.generators.length),2);
    const backup=await read(()=>JSON.parse(panels.exportText('workspace')));
    const exported=await read(()=>JSON.parse(panels.exportText(key(lattice))));
    assert.deepEqual(exported.dependencies.map(a=>a.kind).sort(),['field','place','place']);
    assert(backup.assets.some(a=>a.kind==='lattice'&&a.data.sUnitResult?.certified));
    assert.deepEqual(await read(async ()=>{
      const {dependents}=await api.assetRequest('plan-delete',{refs:[{kind:'field',id:gaussian.id}]});
      return [manual,lattice].map(asset=>dependents.some(dependent=>key(dependent)===key(asset)));
    }),[true,true]);
    await read(()=>api.updateObjectAsset({kind:'field',id:gaussian.id},{name:'K_1'}));
    assert.equal(await read(()=>fieldQueries.filter(query=>query==='x^2+1').length),1,'rename preserves computation cache');
    await read(backup=>panels.importText('workspace',JSON.stringify(backup)),backup);
    assert.equal(await read(()=>saved(lattice).data.sUnitResult.certified),true);
    assert.deepEqual(await read(()=>saved(manual).dependencies),await read(()=>[{kind:'field',id:gaussian.id}]));
    assert.equal(await read(()=>fieldQueries.filter(query=>query==='x^2+1').length),1,'backup restore reuses the saved basis');
    console.log('Place and S-unit browser tests: 360px form, row order, sequential prime entry, three ramification views, filtered references, rank, rendering, cache, and older proxy passed');
  } finally {
    if(session) {session.client.close();await stopBrowser(session.browser,session.profile);}
    await new Promise(resolve=>server.close(resolve));
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate}=require('./math_workspace_drag_regression_test.js');
async function run(){
  const server=await startServer();let session;
  try{
    session=await launchBrowser('http://127.0.0.1:'+server.address().port+'/math_workspace.html');
    const {client}=session,read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(()=>MathWorkspaceLoader.ensure(['complex']));
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;window.key=a=>a.kind+':'+a.id;
      window.x=api.createObjectAsset('variety',{type:'projective',data:{dimension:'2'}});
      window.e=api.createObjectAsset('sheaf',{type:'structure',data:{base:key(x)}});
      window.f=api.createObjectAsset('map',{type:'ordinary',data:{domain:key(x),codomain:key(x)}});
      window.targets=[x,e,f];
      targets.forEach(a=>api.bindAssetPropertySlot('homology-'+a.kind,{kind:a.kind,id:a.id},{focus:false,promote:false}));
      const mapSlot=api.assetsCardState.slots.get('homology-map');
      const card=mapSlot.rendererSession.editor.inspectorShadow.querySelector('#homology-card');
      card.querySelector('.card-pin-btn').click();card.querySelector('.card-head').click();
      window.original=api.localAssetSnapshot().assets;
      window.saved=panels.exportText('workspace');
      window.state=()=>targets.map(a=>{const slot=api.assetsCardState.slots.get('homology-'+a.kind);return {type:slot.cardType,active:slot.activeInstanceKey,visible:slot.visible,pinned:slot.pinned,collapsed:slot.collapsed};});
      window.expected=state();
    });
    assert.equal(await read(()=>new Set(targets.map(a=>api.assetsCardState.slots.get('homology-'+a.kind).rendererSession)).size),3);
    assert(await read(()=>state().every(slot=>slot.visible)),'three independent panels open simultaneously');
    assert.match(await read(()=>{try{api.bindAssetPropertySlot('homology-sheaf',{kind:x.kind,id:x.id},{focus:false});return '';}catch(error){return error.message;}}),/not available/,'cross-kind binding is rejected');
    await read(()=>panels.importText('workspace',saved));
    assert.deepEqual(await read(()=>state()),await read(()=>expected),'all panels restore their own targets and presentation');
    assert.deepEqual(await read(()=>api.localAssetSnapshot().assets),await read(()=>original));
    await read(()=>{
      const old=JSON.parse(saved),typed=old.assetCards.slots.filter(slot=>slot.cardType.startsWith('homology-'));
      const active=typed.find(slot=>slot.cardType==='homology-map'),oldKey=key=>key.replace(/:homology-(variety|sheaf|map)$/,':homology');
      old.assetCards.slots=old.assetCards.slots.filter(slot=>!slot.cardType.startsWith('homology-') && slot.cardType!=='characteristic-steps');
      old.assetCards.slots.push({...active,cardType:'homology',activeInstanceKey:oldKey(active.activeInstanceKey),recentInstanceKeys:typed.filter(slot=>slot!==active).map(slot=>oldKey(slot.activeInstanceKey))});
      old.assetCards.instances.forEach(instance=>{if(instance.cardType.startsWith('homology-'))instance.cardType='homology';});
      old.workspace.inspectorOrder=old.workspace.inspectorOrder.filter(id=>!id.startsWith('asset-card:homology-'));old.workspace.inspectorOrder.push('asset-card:homology');
      window.legacy=JSON.stringify(old);panels.importText('workspace',legacy);
    });
    assert.deepEqual(await read(()=>state().map(slot=>slot.visible)),[false,false,true],'legacy active interface alone stays visible');
    assert.deepEqual(await read(()=>state().map(slot=>slot.active)),await read(()=>expected.map(slot=>slot.active)),'legacy instances route to the correct new slots');
    assert.equal(await read(()=>state()[2].pinned),true);assert.equal(await read(()=>state()[2].collapsed),true);
    await read(()=>targets.forEach(a=>api.bindAssetPropertySlot('homology',{kind:a.kind,id:a.id},{focus:false,promote:false})));
    assert(await read(()=>state().every(slot=>slot.visible)),'legacy helper routes each kind independently');
    assert.deepEqual(await read(()=>api.localAssetSnapshot().assets),await read(()=>original),'migration preserves mathematical data');
    const invalid=await read(()=>{const bad=JSON.parse(panels.exportText('workspace'));bad.assetCards.instances.find(item=>item.cardType==='homology-variety').targetRef={kind:e.kind,id:e.id};try{panels.importText('workspace',JSON.stringify(bad));return '';}catch(error){return error.message;}});
    assert.match(invalid,/Incompatible saved Assets property target/);
    assert(await read(()=>state().every(slot=>slot.visible)),'invalid import leaves all current panels intact');
    await read(()=>{
      window.bindCard=(type,a)=>{
        api.bindAssetPropertySlot(type,a,{focus:false,promote:false});
        return api.assetsCardState.slots.get(type).rendererSession.editor;
      };
      window.S=api.createObjectAsset('variety',{name:'S',type:'complete-intersection',data:{dimension:'2',ambientDimension:'3',degrees:'4'}});
      window.C=api.createObjectAsset('variety',{name:'C',type:'curve',data:{genus:'2'}});
      window.j=api.createObjectAsset('map',{name:'j',data:{domain:key(C),codomain:key(S)}});
      window.I=api.createObjectAsset('sheaf',{name:'I_C',type:'ideal-sheaf',data:{map:key(j),confirmed:true}});
    });
    for(const kind of ['variety','sheaf','map']){
      const binding=await read(kind=>{
        const target={variety:S,sheaf:I,map:j}[kind],editor=bindCard('homology-'+kind,target);
        const model=MathWorkspaceNativeEditors.decodeState(editor.capture().model);
        return (model.state||model).activeHomologyTarget.id==='workspace-asset-'+kind+'-'+target.id;
      },kind);
      assert(binding,'retarget the native '+kind+' editor');
    }
    await read(()=>{
      window.varietyRoot=api.assetsCardState.slots.get('homology-variety').rendererSession.editor.inspectorShadow;
      window.product=()=>varietyRoot.querySelector('[data-top-product="[C]^2"]');
      window.stepRoot=bindCard('characteristic-steps',I).inspectorShadow;
      window.nextStep=()=>stepRoot.querySelector('#workspace-step-next');
      window.backStep=()=>stepRoot.querySelector('#workspace-step-back');
      const family=stepRoot.querySelector('#workspace-step-family');
      family.value='chern';family.dispatchEvent(new Event('change',{bubbles:true}));nextStep().click();
      window.classes=bindCard('characteristic-classes',I);
    });
    assert(await read(()=>!backStep().disabled && !varietyRoot.querySelector('#homology-card details').open));
    await read(()=>{const head=varietyRoot.querySelector('#homology-card .card-head');if(head.getAttribute('aria-expanded')==='false')head.click();});
    await read(()=>product().focus());
    const enter=async key=>{for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:key==='Enter'?13:9});};
    for(const text of ['-','3','/','2'])await client.send('Input.insertText',{text});
    assert.equal(await read(()=>product().value),'-3/2');
    await enter('Tab');
    await waitFor(()=>read(()=>backStep().disabled && product().value==='-3/2'));
    await read(()=>{product().focus();product().select();});
    await client.send('Input.insertText',{text:'2'});await enter('Enter');
    await waitFor(()=>read(()=>{
      const model=MathWorkspaceNativeEditors.decodeState(classes.capture().model);
      return (model.state||model).lastResult.classRows[0].plain==='1 - [C]';
    }));
    assert(await read(()=>{
      for(let n=0;n<12&&!nextStep().disabled;n++)nextStep().click();
      const end=stepRoot.querySelectorAll('#workspace-steps section').length;
      const done=nextStep().disabled && stepRoot.querySelector('#workspace-steps [data-user-rule]');
      backStep().click();
      return done && !nextStep().disabled && stepRoot.querySelectorAll('#workspace-steps section').length===end-1;
    }));
    await read(()=>panels.importText('workspace',panels.exportText('workspace')));
    assert(await read(()=>{
      const root=api.assetsCardState.slots.get('characteristic-steps').rendererSession.editor.inspectorShadow;
      return root.querySelector('#workspace-step-family').value==='chern' && !root.querySelector('#workspace-step-back').disabled;
    }));
    assert(await read(async()=>{
      const p=api.createObjectAsset('variety',{name:'p',type:'point'});
      const i=api.createObjectAsset('map',{name:'i',data:{domain:key(p),codomain:key(S)}});
      const ideal=api.createObjectAsset('sheaf',{name:'I_p',type:'ideal-sheaf',data:{map:key(i),confirmed:true}});
      const middle=api.createObjectAsset('sheaf',{name:'M',type:'ses-term',data:{first:key(I),second:key(ideal)}});
      const root=bindCard('characteristic-steps',middle).inspectorShadow;
      const card=root.querySelector('#class-step-card'),family=card.querySelector('select');
      family.value='character';family.dispatchEvent(new Event('change',{bubbles:true}));
      const next=card.querySelector('#workspace-step-next'),back=card.querySelector('#workspace-step-back');
      const y=()=>next.getBoundingClientRect().top-card.getBoundingClientRect().top;
      const start=y(),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      await wait(300);next.click();await wait(500);next.click();await wait(1300);
      if(card.querySelectorAll('#workspace-steps section').length!==3)return false;
      next.click();
      const homology=api.assetsCardState.slots.get('homology-variety').rendererSession.editor.inspectorShadow.querySelector('#homology-card');
      return Math.abs(y()-start)<1 && !back.disabled && back.getBoundingClientRect().right<=card.getBoundingClientRect().right+1
        && [card,homology].every(node=>node.clientWidth>0 && node.offsetWidth<=node.parentElement.clientWidth+1)
        && [...card.querySelectorAll('#workspace-steps, #workspace-step-reason')].every(node=>node.scrollWidth<=node.clientWidth || getComputedStyle(node).overflowX==='auto');
    }),'early steps survive delayed projections, controls stay in place and long values scroll locally');
    await read(()=>{
      targets.forEach(a=>api.assetsCardState.slots.get('homology-'+a.kind).rendererSession.editor.setCardPresentation('homology-card',{collapsed:true}));
      api.assetsCardState.slots.get('homology-variety').rendererSession.inspectorHost.scrollIntoView({block:'center'});
    });
    const shot=await client.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(os.tmpdir(),'math-workspace-homology-panels.png'),Buffer.from(shot.data,'base64'));
    console.log('PASS three simultaneous Homology panels, typed bindings, independent presentation, new backup roundtrip and legacy migration');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

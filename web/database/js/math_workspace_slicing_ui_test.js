'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate,mouse}=require('./math_workspace_drag_regression_test.js');
async function run(){
  const server=await startServer();let session;
  try{
    session=await launchBrowser('http://127.0.0.1:'+server.address().port+'/math_workspace.html');const {client}=session,errors=[];
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await client.send('Runtime.enable');await client.send('Page.enable');
    client.socket.addEventListener('message',event=>{const m=JSON.parse(String(event.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);});
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;window.key=a=>a.kind+':'+a.id;
      window.assets={};window.add=(kind,data,type)=>assets[kind]=api.createObjectAsset(kind,{data,type});
      add('frame',{ambientDimension:4,position:[1,2,3,4],basis:[[2,1,0,0],[0,3,0,0],[0,0,4,0],[0,0,0,5]]});
      add('sphere',{ambientDimension:4,center:[0,0,0,0],radius:10});
      window.fi=panels.open('frame-input',key(assets.frame),'main');window.fd=panels.open('frame-details',key(assets.frame),'side');
      window.scene=panels.open('slicing-scene',key(assets.sphere),'side');window.scene2=panels.open('slicing-scene',key(assets.sphere),'side',{newInstance:true});
      for(const p of [scene,scene2])p.computation.refs.frame=key(assets.frame);panels.refresh();
    });
    await waitFor(()=>read(()=>fi.activeRenderer&&fd.propertyRenderer&&[scene,scene2].every(p=>p.computation.status==='current')),15000,'frame and slice editors');
    assert.deepEqual(errors,[]);assert.equal(await read(()=>scene.computation.status),'current');
    assert.equal(await read(()=>getComputedStyle(fi.activeRenderer.host).display),'none','Frame Input must not embed a projection canvas');
    assert.notEqual(await read(()=>getComputedStyle(fi.activeRenderer.inspectorHost).display),'none','Frame Input keeps its editing controls');
    assert.notEqual(await read(()=>getComputedStyle(scene.propertyRenderer.host).display),'none','the dedicated projection panel keeps its canvas');
    const before=await read(()=>api.localAssetSnapshot().assets.find(a=>a.id===assets.frame.id).data);
    assert.deepEqual(await read(()=>fi.activeRenderer.editor.collectAssets().data),before);
    assert.deepEqual(await read(()=>fd.propertyRenderer.editor.readObjectResult().frame),before);
    assert.deepEqual(await read(()=>scene.propertyRenderer.editor.readObjectResult().frame),before);
    await read(()=>{const root=fi.activeRenderer.editor.inspectorShadow;root.querySelector('[data-slide-input-mode="direct"]').click();window.frameField=root.querySelector('[data-direct-frame-row="0"][data-direct-frame-column="0"]');frameField.focus();});
    const key=async(key,code,modifiers=0)=>{for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key,code,modifiers,windowsVirtualKeyCode:key==='Backspace'?8:key==='a'?65:0});};
    await key('a','KeyA',2);await key('Backspace','Backspace');assert.equal(await read(()=>frameField.value),'');
    await read(()=>api.updateObjectAsset({kind:'sphere',id:assets.sphere.id},{name:'S_changed'}));
    assert.equal(await read(()=>frameField.value),'','unrelated asset changes preserve the empty frame draft');
    for(const text of '2.5')await client.send('Input.insertText',{text});
    assert.equal(await read(()=>frameField.value),'2.5');
    await read(()=>{frameField.blur();fi.activeRenderer.editor.inspectorShadow.querySelector('#direct-manual-apply').click();});
    await waitFor(()=>read(()=>api.localAssetSnapshot().assets.find(a=>a.id===assets.frame.id).data.basis[0][0]===2.5));
    assert.equal(await read(()=>scene2.propertyRenderer.editor.readObjectResult().frame.basis[0][0]),2.5);
    const movePoint=await read(async()=>{const root=fi.activeRenderer.editor.inspectorShadow;root.querySelector('[data-slide-input-mode="move"]').click();const button=root.querySelector('#move-positive');button.scrollIntoView({block:'center'});await new Promise(requestAnimationFrame);const rect=button.getBoundingClientRect();return {x:rect.x+rect.width/2,y:rect.y+rect.height/2,p:fi.activeRenderer.editor.collectAssets().data.position};});
    await mouse(client,'mousePressed',movePoint.x,movePoint.y,1);
    await waitFor(()=>read(p=>JSON.stringify(scene2.propertyRenderer.editor.readObjectResult().frame.position)!==JSON.stringify(p),movePoint.p));
    await mouse(client,'mouseReleased',movePoint.x,movePoint.y,0);
    assert.equal(await read(()=>fi.activeRenderer.editor.collectAssets().data.basis[0][0]),2.5,'continuous motion keeps the full nonorthogonal basis');
    await waitFor(()=>read(()=>{
      const editor=fi.activeRenderer.editor;
      return JSON.stringify(editor.objectIO('geometry').picks.find(p=>p.label==='origin')?.ambient)===JSON.stringify(editor.collectAssets().data.position);
    }),3000,'frame arrows to follow the saved frame point');
    await read(()=>MathWorkspaceLoader.ensure(['matrix']));
    await read(()=>{
      add('lie',{family:'A',rank:4});add('matrix',{rows:4,cols:4,construction:{lie:key(assets.lie),basis:'simple-roots'}});
      add('polytope',{ambientDimension:4},'regular-polytope');add('point',{ambientDimension:4});add('vector',{ambientDimension:4});
      add('roots',{ambientDimension:4,lie:key(assets.lie)});add('lattice',{ambientDimension:4,basisMode:'matrix-object',matrix:key(assets.matrix)});
      add('voronoi',{ambientDimension:4,lattice:key(assets.lattice),point:key(assets.point)});add('formula',{ambientDimension:4});add('tropical',{ambientDimension:4});add('weyl',{ambientDimension:4,lie:key(assets.lie)});
      add('cone',{ambientDimension:4,generators:[{id:'u1',coordinates:['1','0','0','0']},{id:'u2',coordinates:['0','1','0','0']}]});
      add('fan',{ambientDimension:4,constructionMode:'cone-list',cones:[key(assets.cone)]});add('variety',{fan:key(assets.fan),dimension:4},'toric');
      window.inputs=Object.values(assets).filter(a=>a.kind!=='lie'&&a.kind!=='frame').map(a=>panels.open(MathWorkspaceSlicing.inputType(a),key(a),'side'));
      window.properties=['cone-faces','cone-variety','fan-orbits','fan-divisors','lattice-character'].map(id=>panels.open(id,'','side'));
      for(const p of properties)for(const spec of p.definition.slots)p.computation.refs[spec.id]=key(assets[spec.kind]);panels.refresh();
    });
    await waitFor(async()=>{
      const pending=await read(()=>[...inputs.filter(p=>!p.activeRenderer),...properties.filter(p=>!p.propertyRenderer)]
        .map(p=>p.definition.id+' ('+p.message.textContent+')'));
      if(pending.length) throw Error(pending.join(', '));
      return true;
    },15000,'slicing inputs and properties');
    assert.deepEqual(errors,[]);assert.deepEqual(await read(()=>inputs.filter(p=>p.inputIssues?.length).map(p=>[p.definition.id,p.message.textContent])),[]);
    assert.deepEqual(await read(()=>inputs.filter(p=>p.definition.slicing&&getComputedStyle(p.activeRenderer.host).display!=='none').map(p=>p.definition.id)),[],'slicing inputs must not contain visible projection canvases');
    assert.deepEqual(await read(()=>properties.filter(p=>p.computation.status==='missing').map(p=>p.message.textContent)),[]);
    assert.deepEqual(await read(()=>[fd,...properties].filter(p=>getComputedStyle(p.propertyRenderer.host).display!=='none').map(p=>p.definition.id)),[],'slicing property panels keep only their own results');
    assert.equal(await read(()=>panels.listCards().some(c=>/Input/.test(c.label))),false);
    await read(()=>{
      window.inputFor=kind=>kind==='frame'?fi:inputs.find(p=>p.definition.id===kind+'-input');
      window.saved=asset=>api.localAssetSnapshot().assets.find(a=>key(a)===key(asset));
      window.choose=(panel,ref,value)=>{
        const select=panel.controls.querySelector('[data-object-reference="'+ref+'"]');
        select.value=value;
        select.dispatchEvent(new Event('change'));
      };
    });
    for(const kind of ['weyl','roots','voronoi','point','sphere','frame']) {
      const derived=['weyl','roots','voronoi'].includes(kind);
      assert.deepEqual(await read(kind=>{
        const p=inputFor(kind);
        return [p.dimension.value,p.dimension.readOnly,p.dimensionApply.hidden,p.dimensionHint.hidden];
      },kind),['4',derived,derived,!derived],kind);
    }
    for(const kind of ['weyl','voronoi']) {
      assert.equal(await read(kind=>inputFor(kind).activeRenderer.editor.inspectorShadow
        .querySelector('#object-params').closest('.slice-row').getClientRects().length,kind),0,kind+' hides empty parameters');
    }
    const formMetrics=()=> {
      const p=inputFor('roots'),shadow=p.activeRenderer.editor.inspectorShadow;
      const ref=p.controls.querySelector('[data-object-reference="lie"]');
      const inner=shadow.querySelector('[data-root-sign-mode="all"]');
      const label=shadow.querySelector('#object-params').closest('.slice-row').querySelector('.slice-row-label');
      const outerStyle=getComputedStyle(p.name.parentNode.querySelector('.input-label')),innerStyle=getComputedStyle(label);
      return {
        width:p.node.getBoundingClientRect().width,
        left:[p.name,p.dimension,ref,inner].map(el=>el.getBoundingClientRect().left),
        outerLabel:[outerStyle.fontSize,outerStyle.fontWeight,outerStyle.color,outerStyle.textTransform,outerStyle.letterSpacing],
        innerLabel:[innerStyle.fontSize,innerStyle.fontWeight,innerStyle.color,innerStyle.textTransform,innerStyle.letterSpacing],
        innerLabelTop:label.getBoundingClientRect().top, innerControlTop:inner.getBoundingClientRect().top
      };
    };
    await read(()=>{inputFor('roots').node.style.width='360px';});
    const alignment=await read(formMetrics);
    assert(Math.abs(alignment.width-360)<=2,JSON.stringify(alignment));
    assert(Math.max(...alignment.left)-Math.min(...alignment.left)<=2,JSON.stringify(alignment));
    assert.deepEqual(alignment.outerLabel,alignment.innerLabel);
    console.log('Slicing form at 360px: control left edges '+alignment.left.join(', ')+' px, labels '+alignment.outerLabel.slice(0,2).join(' / '));
    await client.send('Emulation.setDeviceMetricsOverride',{width:540,height:900,deviceScaleFactor:1,mobile:false});
    const mobile=await read(formMetrics);
    assert(Math.max(...mobile.left)-Math.min(...mobile.left)<=2,JSON.stringify(mobile));
    assert(mobile.innerControlTop>mobile.innerLabelTop,JSON.stringify(mobile));
    await client.send('Emulation.clearDeviceMetricsOverride');
    await read(()=>{inputFor('roots').node.style.width='';inputFor('point').dimension.focus();});
    await key('a','KeyA',2);await key('Backspace','Backspace');
    await read(()=>api.updateObjectAsset({kind:'sphere',id:assets.sphere.id},{name:'S_draft_test'}));
    assert.deepEqual(await read(()=>[inputFor('point').dimension.value,saved(assets.point).data.ambientDimension]),['',4]);
    await client.send('Input.insertText',{text:'1'});
    assert.deepEqual(await read(()=>[inputFor('point').dimension.value,saved(assets.point).data.ambientDimension]),['1',4]);
    await key('Backspace','Backspace');
    await client.send('Input.insertText',{text:'3'});
    assert.equal(await read(()=>saved(assets.point).data.ambientDimension),4,'only Apply commits the draft');
    await key('Backspace','Backspace');
    await read(()=>{inputFor('point').dimension.blur();inputFor('point').dimensionApply.click();});
    assert.deepEqual(await read(()=>[inputFor('point').dimension.value,saved(assets.point).data.ambientDimension]),['',4],'Apply rejects an empty draft after a valid prefix');
    await read(()=>inputFor('point').dimension.focus());
    await client.send('Input.insertText',{text:'3'});
    await read(()=>inputFor('point').dimensionApply.click());
    assert.equal(await read(()=>saved(assets.point).data.ambientDimension),3);
    await read(()=>{inputFor('point').dimension.value='4';inputFor('point').dimensionApply.click();});
    await read(()=>{
      window.rankThree=api.createObjectAsset('lie',{data:{family:'A',rank:3}});
      choose(inputFor('roots'),'lie',key(rankThree));
    });
    assert.deepEqual(await read(()=>[saved(assets.roots).data.ambientDimension,inputFor('roots').dimension.value,inputFor('roots').inputIssues]),[3,'3',[]]);
    await read(()=>choose(inputFor('roots'),'lie',key(assets.lie)));
    await read(()=>{window.display=panels.open('slicing-display','','side');display.viewSelect.value=scene.id;display.viewSelect.dispatchEvent(new Event('change',{bubbles:true}));});
    assert.equal(await read(()=>[...display.viewSelect.options].some(option=>option.value===fi.id)),false,'viewport controls target dedicated projection panels');
    await read(()=>{const field=display.propertyRenderer.editor.inspectorShadow.querySelector('#screen-zoom');field.value='1.7';field.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await read(()=>scene.propertyRenderer.editor.objectIO('view').viewport.zoom),1.7);
    assert.notEqual(await read(()=>scene2.propertyRenderer.editor.objectIO('view').viewport.zoom),1.7);
    assert.equal(await read(()=>[...display.propertyRenderer.editor.inspectorShadow.querySelector('#object-select').options].length),1,'display controls list the selected sources, not hidden dependencies');
    await read(()=>{window.frame2=api.createObjectAsset('frame',{data:{ambientDimension:4}});scene2.computation.refs.frame=key(frame2);panels.refresh();api.updateObjectAsset({kind:'frame',id:assets.frame.id},{data:{...assets.frame.data,position:[1,2,3,7]}});});
    assert.deepEqual(await read(()=>scene2.propertyRenderer.editor.readObjectResult().frame.position),[0,0,0,0],'another frame is independent');
    await read(()=>{window.mi=panels.open('matrix-invariants',key(assets.matrix),'side');api.updateObjectAsset({kind:'lie',id:assets.lie.id},{data:{family:'A',rank:3}});});
    assert.equal(await read(()=>inputs.find(p=>p.definition.id==='matrix-input').activeRenderer.editor.shadow.querySelectorAll('.matrix-cell').length),9);
    assert.deepEqual(await read(()=>['roots','weyl','lattice','voronoi'].map(kind=>saved(assets[kind]).data.ambientDimension)),[3,3,3,3]);
    assert.match(await read(()=>inputFor('voronoi').message.textContent),/same ambient dimension/,'the independent cell center keeps its coordinates');
    await read(()=>api.updateObjectAsset({kind:'lie',id:assets.lie.id},{data:{family:'A',rank:4}}));
    await read(()=>{window.affine=api.createObjectAsset('variety',{type:'toric',data:{cone:key(assets.cone),dimension:4}});properties.find(p=>p.definition.id==='fan-divisors').computation.refs.variety=key(affine);panels.refresh();});
    assert.equal(await read(()=>properties.find(p=>p.definition.id==='fan-divisors').computation.status),'current');
    assert.match(await read(()=>properties.find(p=>p.definition.id==='lattice-character').propertyRenderer.editor.inspectorShadow.querySelector('#slice-weight-info-out').textContent),/principal divisor/);
    await read(()=>{
      window.smallLattice=api.createObjectAsset('lattice',{data:{ambientDimension:3}});
      window.rayCone=api.createObjectAsset('cone',{data:{ambientDimension:4,generators:[{coordinates:['0','0','0','1']}]}});
      window.rayPanel=panels.open('cone-input',key(rayCone),'side');
      choose(rayPanel,'characterLattice',key(smallLattice));
    });
    assert.deepEqual(await read(()=>[saved(rayCone).data.characterLattice,saved(rayCone).data.ambientDimension,saved(rayCone).data.generators[0].coordinates,rayPanel.dimension.value,rayPanel.dimension.readOnly]),[await read(()=>key(smallLattice)),4,['0','0','0','1'],'3',true]);
    assert.match(await read(()=>rayPanel.message.textContent),/same ambient dimension/);
    await read(()=>{
      window.largeLie=api.createObjectAsset('lie',{data:{family:'A',rank:9}});
      choose(inputFor('roots'),'lie',key(largeLie));
    });
    assert.deepEqual(await read(()=>[saved(assets.roots).data.ambientDimension,inputFor('roots').dimension.value,inputFor('roots').dimension.readOnly]),[4,'9',true]);
    assert.match(await read(()=>inputFor('roots').message.textContent),/supports dimensions 2–8/);
    await read(()=>choose(inputFor('roots'),'lie',key(assets.lie)));
    await read(()=>{
      window.shortCone=api.createObjectAsset('cone',{data:{ambientDimension:3}});
      window.shortChoice=inputFor('fan').coneChoices.querySelector('[data-cone="'+key(shortCone)+'"]');
      shortChoice.click();
    });
    assert.deepEqual(await read(()=>[inputFor('fan').dimension.readOnly,inputFor('fan').dimensionHint.textContent,saved(assets.fan).data.ambientDimension]),[true,'Cone dimensions differ',4]);
    assert.match(await read(()=>inputFor('fan').message.textContent),/same ambient dimension/);
    await read(()=>shortChoice.click());
    const snapshot=await read(()=>api.localAssetSnapshot());
    await read(()=>{try{panels.importText(key(assets.frame),JSON.stringify({kind:'frame',type:'frame',data:{ambientDimension:4,position:[0,0,0,0],basis:[[1,0],[0,1]]}}));throw Error('Unexpected success');}catch(error){if(error.message==='Unexpected success')throw error;}});
    assert.deepEqual(await read(()=>api.localAssetSnapshot()),snapshot);
    const nextId=await read(()=>api.state.nextObjectId);
    await read(()=>{try{panels.importText(key(assets.voronoi),JSON.stringify({kind:'voronoi',type:'voronoi',data:{ambientDimension:4,lattice:'lattice:missing',point:'point:imported'},dependencies:[{kind:'point',id:'imported',type:'point',name:'imported',data:{ambientDimension:4,position:[0,0,0,0]}}]}));throw Error('Unexpected success');}catch(error){if(error.message==='Unexpected success')throw error;}});
    assert.deepEqual(await read(()=>api.localAssetSnapshot()),snapshot,'unresolved dependency graphs are never partially published');
    assert.equal(await read(()=>api.state.nextObjectId),nextId);
    await read(()=>{window.portable=panels.exportText(key(assets.voronoi));window.destination=api.createObjectAsset('voronoi');panels.importText(key(destination),portable);});
    assert.deepEqual(await read(()=>MathWorkspaceSlicing.issues(api.localAssetSnapshot().assets.find(a=>a.id===destination.id),api.localAssetSnapshot().assets)),[]);
    await read(()=>panels.importText('slicing-graph',JSON.stringify({version:1,module:'higher-dimensional-slice-explorer',ambientDimension:3,position:[0,0,1],frame:[[1,0,0],[0,2,0],[0,0,3]],objects:[{id:'s1',name:'sphere_old',data:{objectType:'sphere',ambientDimension:3,center:[0,0,0],radius:2},visibleProjection:true,visibleSlice:true}]})));
    assert.equal(await read(()=>api.localAssetSnapshot().assets.filter(a=>a.kind==='frame'&&a.data.ambientDimension===3).length),1);
    assert.deepEqual(errors,[]);
    const shot=await client.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(os.tmpdir(),'math-workspace-slicing-assets.png'),Buffer.from(shot.data,'base64'));
    await read(()=>{api.selectCanvasTab(fi.id,'primary');panels.move(fi,'main');fi.node.scrollIntoView({block:'start'});});
    assert.equal(await read(()=>getComputedStyle(fi.activeRenderer.host).display),'none','moving an input to the main area must not add a projection canvas');
    const frameShot=await client.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(os.tmpdir(),'math-workspace-frame-input.png'),Buffer.from(frameShot.data,'base64'));
    console.log('math_workspace_slicing_ui_test: aligned forms, derived dimensions, frame, references, independent views, drafts and atomic imports passed');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

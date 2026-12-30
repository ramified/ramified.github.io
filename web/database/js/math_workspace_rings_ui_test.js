'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate}=require('./math_workspace_drag_regression_test.js');
async function run(){
  const server=await startServer();let session;
  try{
    session=await launchBrowser('http://127.0.0.1:'+server.address().port+'/math_workspace.html');
    const {client}=session,errors=[],read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await client.send('Runtime.enable');client.socket.addEventListener('message',event=>{const msg=JSON.parse(String(event.data));if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);});
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(()=>MathWorkspaceLoader.ensure(['matrix']));
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;window.key=a=>a.kind+':'+a.id;window.get=a=>api.localAssetSnapshot().assets.find(item=>key(item)===key(a));
      api.openCanvas('assets');document.querySelector('[data-assets-content]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:100,clientY:150}));
      [...document.querySelectorAll('#workspace-assets-context-menu button')].find(button=>button.textContent==='New…').click();
    });
    assert.match(await read(()=>document.querySelector('[data-create-kind="field"]').textContent),/Ring/);
    await read(()=>{document.querySelector('[data-create-kind="field"]').click();window.z=api.localAssetSnapshot().assets.find(a=>a.kind==='field');window.input=[...panels.panels.values()].find(p=>p.definition.id==='field-input');input.coefficientType.value='integer';input.coefficientType.dispatchEvent(new Event('change'));});
    assert.equal(await read(()=>get(z).name),'R','new rings use R');
    assert.equal(await read(()=>get(z).typeLabel),'Ring');
    assert.doesNotMatch(await read(()=>input.controls.textContent),/Integral domain/);
    assert.deepEqual(await read(()=>[...input.coefficientType.options].filter(o=>o.value.startsWith('finite-')).map(o=>o.text)),['Prime field 𝔽ₚ','Finite extension of 𝔽ₚ']);
    await read(()=>{
      window.display=panels.open('field-view',key(z),'main');
      window.n=api.createObjectAsset('number',{data:{field:key(z),hasValue:true,value:'6'}});
      window.matrix=api.createObjectAsset('matrix',{data:{rows:1,cols:1,entries:[['2']],field:key(z)}});
      window.matrixInput=panels.open('matrix-input',key(matrix),'side');window.numberInput=panels.open('number-input',key(n),'side');
    });
    assert.match(await read(()=>display.computation.result.text),/Integer ring.*not a field/s);
    assert.equal(await read(()=>matrixInput.selectors.find(s=>s.spec.id==='field').spec.label),'Coefficient ring');
    assert.match(await read(()=>get(matrix).definition),/Integer ring ℤ/,'matrix descriptions use the linked ring');
    assert.equal(await read(()=>numberInput.selectors.find(s=>s.spec.id==='field').spec.label),'Coefficient ring');
    assert.equal(await read(()=>MathWorkspaceNumbers.evaluate(get(n),api.localAssetSnapshot().assets).text),'6');
    assert.match(await read(()=>{try{api.updateObjectAsset(n,{data:{...get(n).data,value:'3/2'}});return '';}catch(error){return error.message;}}),/integer/);
    assert.equal(await read(()=>get(n).data.value),'6');
    await read(()=>{
      window.extension=api.createObjectAsset('field-extension');window.base=api.localAssetSnapshot().assets.find(a=>key(a)===extension.data.base);
      window.extensionInput=panels.open('field-extension-input',key(extension),'side');
      window.functionField=api.createObjectAsset('field',{data:{dataType:'function-field',constantField:key(base)}});window.functionInput=panels.open('field-input',key(functionField),'side');
    });
    assert(!await read(()=>[...extensionInput.selectors.find(s=>s.spec.id==='base').select.options].some(option=>option.value===key(z))),'field extensions cannot select the integer ring');
    assert(!await read(()=>[...functionInput.selectors.find(s=>s.spec.id==='constantField').select.options].some(option=>option.value===key(z))));
    assert.match(await read(()=>{try{api.updateObjectAsset(extension,{data:{...get(extension).data,base:key(z)}});return '';}catch(error){return error.message;}}),/base field/);
    await read(()=>api.updateObjectAsset(base,{data:{...get(base).data,dataType:'integer'}}));
    assert.equal(await read(()=>get(base).data.dataType),'integer','dependent assets do not block the ring definition');
    assert.equal(await read(()=>api.localAssetSnapshot().diagnostics[key(extension)].valid),false);
    await read(()=>api.updateObjectAsset(base,{data:{...get(base).data,dataType:'rational'}}));
    await read(()=>{
      window.calculation=panels.open('matrix-computation','','main',{refs:{matrix:key(matrix)}});window.shadow=calculation.propertyRenderer.editor.inspectorShadow;
      const operation=shadow.querySelector('#operation-select');operation.value='inverse';operation.dispatchEvent(new Event('change'));shadow.querySelector('#compute-operation').click();
    });
    assert.match(await read(()=>calculation.propertyRenderer.editor.objectIO('export','rows')),/1\/2/);
    assert.match(await read(()=>shadow.querySelector('#operation-output').textContent),/not invertible over ℤ/);
    assert.match(await read(()=>calculation.propertyRenderer.editor.objectIO('export','sage')),/Result entries lie in ℚ/);
    assert.equal(await read(()=>get(matrix).data.field),await read(()=>key(z)),'computing over Q never changes the input ring');
    await read(()=>{api.updateObjectAsset(matrix,{data:{...get(matrix).data,entries:[['-1']]}});shadow.querySelector('#compute-operation').click();});
    assert.match(await read(()=>shadow.querySelector('#operation-output').textContent),/matrix is invertible over ℤ/);
    await read(()=>{
      window.saved=JSON.parse(panels.exportText('workspace'));
      saved.assets.push({kind:'field',id:'F999',type:'field',typeLabel:'Field',name:'F_{legacy}',data:MathWorkspaceObjects.normalize('field','field',{dataType:'integer'}),dependencies:[]});
      panels.importText('workspace',JSON.stringify(saved));window.legacy=api.localAssetSnapshot().assets.find(a=>a.id==='F999');
    });
    assert.equal(await read(()=>legacy.name),'F_{legacy}','existing names and identities survive');
    assert.equal(await read(()=>legacy.typeLabel),'Ring');
    assert.equal(await read(()=>get(matrix).data.field),await read(()=>key(z)));
    assert.equal(await read(()=>get(n).data.field),await read(()=>key(z)));
    assert(!await read(()=>MathWorkspaceRings.isField(legacy)));
    await read(async()=>{
      await MathWorkspaceLoader.ensure(['matrix','slice']);
      window.prime=api.createObjectAsset('field',{data:{dataType:'finite-field',finiteFieldPrime:7}});
      window.ring=api.createObjectAsset('field',{data:{dataType:'finite-extension',finiteFieldPrime:7,finiteFieldDegree:2}});
      window.a=api.createObjectAsset('matrix',{name:'B_{2}',data:{entries:[['1','2'],['3','4']],field:key(ring)}});
      window.l=api.createObjectAsset('lattice',{data:{ambientDimension:2,basisMode:'matrix-object',matrix:key(a)}});
      window.lm=panels.open('lattice-input',key(l),'side');
      window.modifiers=()=>[...document.querySelectorAll('#workspace-cards [data-panel-role="modify"]')].map(node=>panels.panels.get(node.dataset.objectPanel).assetKey);
      lm.node.querySelector('[aria-label="Edit Basis matrix"]').click();
      window.am=panels.find('matrix-input',key(a));
    });
    assert.deepEqual(await read(()=>modifiers()),await read(()=>[key(l),key(a)]));
    await read(()=>am.node.querySelector('[aria-label="Edit Coefficient ring"]').click());
    assert.deepEqual(await read(()=>modifiers()),await read(()=>[key(a),key(ring)]));
    assert(await read(()=>am.node.nextElementSibling===panels.find('field-input',key(ring)).node));
    await read(()=>{api.modifyAsset(l);});
    assert.deepEqual(await read(()=>modifiers()),await read(()=>[key(l)]),'Modify from Assets replaces both unpinned editors');
    await read(()=>{
      lm.node.querySelector('[aria-label="Edit Basis matrix"]').click();
      am.node.querySelector('[aria-label="Create Coefficient ring"]').click();
    });
    assert.deepEqual(await read(()=>modifiers()),await read(()=>[key(l),key(a)]),'creating a ring keeps the open editors');
    assert.notEqual(await read(()=>get(a).data.field),await read(()=>key(ring)));
    await read(()=>{
      window.coeff=api.localAssetSnapshot().assets.find(x=>key(x)===get(a).data.field);
      window.view=panels.open('matrix-view',key(a),'main');
      window.ops=['matrix-computation','matrix-polynomial'].map(id=>panels.open(id,key(a),'side'));
    });
    for(const [label,definition] of [['𝔽₄₉','F.<a> = GF(49)'],['k(t)','K.<t> = FunctionField(GF(7))']]){
      if(label==='k(t)')await read(()=>api.updateObjectAsset(coeff,{data:{dataType:'function-field',constantField:key(prime)}}));
      const message='Matrices over '+label+' are not computed here. Use SageMath.';
      const code=definition+'\nB2 = matrix('+definition[0]+', [[1, 2], [3, 4]])';
      assert.deepEqual(await read(()=>[view,...ops].map(p=>[p.message.firstChild.textContent,p.message.dataset.state,p.diagnosticBadge.hidden])),
        Array(3).fill([message,'',true]));
      assert.equal(await read(()=>view.message.querySelector('a').href),'https://sagecell.sagemath.org/?lang=sage&c='+encodeURIComponent(code));
      assert.equal(await read(()=>panels.exportText(key(a),'sage')),code);
      assert.equal(await read(()=>{try{panels.exportText(key(a),'python');}catch(e){return e.message;}}),message);
      assert.equal(await read(()=>JSON.parse(panels.exportText(key(a))).data.entries[1][1]),'4');
      assert(await read(()=>!document.querySelector('[data-asset-key="'+key(a)+'"] .workspace-asset-warning') && !lm.diagnosticBadge.hidden));
    }
    await read(()=>api.updateObjectAsset(coeff,{data:{dataType:'finite-field',finiteFieldPrime:7}}));
    assert(await read(()=>!view.message.textContent && view.propertyRenderer.editor.inspectorShadow.querySelector('.matrix-display-meta').textContent.includes('𝔽₇')));
    await read(()=>{window.finalInput=panels.open('field-input',key(z),'side');finalInput.node.scrollIntoView({block:'center'});});
    fs.writeFileSync(path.join(os.tmpdir(),'math-workspace-ring.png'),Buffer.from((await client.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    assert.deepEqual(errors,[]);
    console.log('Ring UI: R naming, coefficient references, field-only guards, exact integer inverses and legacy backup preservation passed');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

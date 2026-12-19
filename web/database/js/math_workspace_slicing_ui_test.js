'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate,mouse}=require('./math_workspace_drag_regression_test.js');

async function checkLateMathJax(client,read,url){
  const {identifier}=await client.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    const fetchResource=window.fetch;
    // Keep the CDN out of this check. Release a TeX-only renderer via the real ready event.
    window.fetch=(url,options)=>String(url).endsWith('/tex-chtml.js')?new Promise(()=>{}):fetchResource(url,options);
  `});
  await client.send('Page.navigate',{url:url+'?late-math-test'});
  await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels));
  await read(()=>{
    const asset=MathWorkspaceAssetsTest.createObjectAsset('frame',{data:{ambientDimension:4}});
    window.lateFrame=MathWorkspaceObjectPanels.open('frame-input','frame:'+asset.id,'main');
  });
  await waitFor(()=>read(()=>!!window.lateFrame?.activeRenderer?.editor.inspectorShadow.querySelector('#direction-controls button')));
  assert.deepEqual(await read(()=>{
    const buttons=lateFrame.activeRenderer.editor.inspectorShadow.querySelectorAll('#direction-controls button');
    return [!!MathJax.typesetPromise,[...buttons].map(button=>button.textContent)];
  }),[false,['e₁','e₂','e₃','e₄','v₁','v₂','v₃','v₄']]);
  await read(()=>{
    const root=lateFrame.activeRenderer.editor.inspectorShadow;
    root.querySelector('[data-slide-input-mode="direct"]').click();
    window.lateDraft=root.querySelector('[data-direct-position-index="0"]');
    lateDraft.focus();lateDraft.select();
  });
  await client.send('Input.insertText',{text:'-'});
  await read(()=>{
    const editor=lateFrame.activeRenderer.editor;
    window.lateButtons=[...editor.inspectorShadow.querySelectorAll('#direction-controls button')];
    window.lateBodyMath=editor.shadow.querySelector('.slice-toolbar-dimension .slice-math');
    window.latePasses=0;
    MathJax.typesetClear=()=>{};
    MathJax.typesetPromise=async (elements=[document.body])=>{
      const nodes=elements.flatMap(element=>element.matches('.slice-math')?[element]:[...element.querySelectorAll('.slice-math')]);
      if(nodes.includes(lateButtons[0])) latePasses++;
      for(const node of nodes){
        const tex=node.textContent;
        const basis=tex.match(/^\\\(([ev])_\{(\d+)\}\\\)$/);
        if(basis){
          const sub=document.createElement('sub');sub.textContent=basis[2];node.replaceChildren(basis[1],sub);
        }
        if(node===lateBodyMath && tex===node.dataset.mathTex) node.dataset.lateTypeset='true';
      }
    };
    window.dispatchEvent(new Event('workspace-mathjax-ready'));
    window.dispatchEvent(new Event('workspace-mathjax-ready'));
  });
  await waitFor(()=>read(()=>lateButtons.every(button=>!!button.querySelector('sub'))),5000,'late Frame math');
  await read(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual(await read(()=>[
    lateButtons.map(button=>[button.firstChild.textContent,button.querySelector('sub').textContent,button.childNodes.length]),
    lateBodyMath.dataset.lateTypeset,latePasses,lateDraft.value,lateDraft.getRootNode().activeElement===lateDraft,
  ]),[['e','v'].flatMap(letter=>['1','2','3','4'].map(index=>[letter,index,2])),'true',1,'-',true]);
  await client.send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  await read(()=>localStorage.clear());
  console.log('Slicing late MathJax: Frame fallback, one TeX replay in both surfaces, and focused coordinate draft passed');
}

async function installNumberFieldProxy(client) {
  await client.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.SLICE_LMFDB_PROXY_URL = location.origin + '/stub-lmfdb';
    window.fieldQueries = [];
    const fetchResource = window.fetch;
    window.fetch = (url, options) => {
      if (!String(url).startsWith(window.SLICE_LMFDB_PROXY_URL + '/field?')) return fetchResource(url, options);
      const query = new URL(url).searchParams.get('q');
      fieldQueries.push(query);
      const reply = (label, r2, coeffs, zk) => new Response(JSON.stringify({
        query, queryType: 'polynomial', field: { label, degree: 2, r2, coeffs }, extra: { zk }
      }));
      if (query === 'x^2+1') return new Promise(resolve => {
        window.finishGaussian = () => resolve(reply('2.0.4.1', 1, [1,0,1], ['1','a']));
      });
      if (query === 'x^2-x-1') return Promise.resolve(reply('2.2.5.1', 0, [-5,0,1], ['1','1/2*a + 1/2']));
      return Promise.resolve(new Response('{"error":"Field unavailable"}',{status:503}));
    };
  `});
}

async function checkNumberFieldLattices(client,read) {
  await read(()=>{
    window.gaussian=api.createObjectAsset('field',{name:'K',data:{dataType:'number-field',numberFieldPolynomial:'a^2+1'}});
    window.golden=api.createObjectAsset('field',{name:'Golden field',data:{dataType:'number-field',numberFieldPolynomial:'a^2-a-1'}});
    window.rational=api.createObjectAsset('field',{data:{dataType:'rational'}});
    window.fieldLattice=api.createObjectAsset('lattice',{data:{ambientDimension:4}});
    window.fieldLatticePanel=panels.open('lattice-input',key(fieldLattice),'side');
    fieldLatticePanel.node.style.width='360px';
    window.setLatticeMode=mode=>{
      fieldLatticePanel.latticeMode.value=mode;
      fieldLatticePanel.latticeMode.dispatchEvent(new Event('change'));
    };
  });
  const modifyRows=()=> {
    const p=fieldLatticePanel,visible=node=>!!node?.getClientRects().length;
    const root=p.activeRenderer.editor.inspectorShadow;
    return {
      refs:[...p.controls.querySelectorAll('select[data-object-reference]')].filter(visible).map(select=>select.dataset.objectReference),
      nested:[...root.querySelectorAll('.workspace-slicing-modify > .slice-row')].filter(visible).map(row=>row.querySelector('.slice-row-label')?.textContent),
      viewOnly:[...root.querySelectorAll('[aria-label="Lattice point bound shape"],[data-lattice-bound-summary],.slice-inline-check')].some(visible)
    };
  };
  assert.deepEqual(await read(modifyRows),{refs:['matrix'],nested:[],viewOnly:false});
  await read(()=>{setLatticeMode('matrix-object');choose(fieldLatticePanel,'matrix',key(assets.matrix));});
  assert.deepEqual(await read(modifyRows),{refs:['matrix'],nested:[],viewOnly:false});
  await read(()=>{setLatticeMode('dynkin');choose(fieldLatticePanel,'lie',key(assets.lie));});
  assert.deepEqual(await read(modifyRows),{refs:['lie'],nested:[],viewOnly:false});
  await read(()=>setLatticeMode('lmfdb-field'));
  assert.deepEqual(await read(modifyRows),{refs:['numberField'],nested:[],viewOnly:false});
  const form=await read(()=>{
    const p=fieldLatticePanel,select=p.controls.querySelector('[data-object-reference="numberField"]');
    return {
      width:p.node.getBoundingClientRect().width, label:select.labels[0].querySelector('.input-label').textContent,
      options:[...select.options].slice(1).map(option=>option.value),
      ringKeys:api.localAssetSnapshot().assets.filter(a=>a.kind==='field'&&a.data.dataType==='number-field').map(key),
      missing:p.latticeFieldStatus.textContent, left:[p.name,p.latticeEmbedding,p.latticeFieldStatus].map(control=>control.getBoundingClientRect().left),
      embeddingVisible:!!p.latticeEmbedding.getClientRects().length,
      searchVisible:!!p.activeRenderer.editor.inspectorShadow.querySelector('[aria-label="LMFDB number field query"]')?.getClientRects().length
    };
  });
  assert(Math.abs(form.width-360)<=2,JSON.stringify(form));
  assert(Math.max(...form.left)-Math.min(...form.left)<=2,JSON.stringify(form));
  assert.equal(form.label,'Number field');
  assert.deepEqual(form.options,form.ringKeys);
  assert.equal(form.missing,'Choose a number field.');
  assert(form.embeddingVisible&&!form.searchVisible);
  await read(()=>choose(fieldLatticePanel,'numberField',key(gaussian)));
  await waitFor(()=>read(()=>{
    if(window.finishGaussian) return true;
    throw new Error(JSON.stringify({
      queries:fieldQueries,data:saved(fieldLattice).data,status:fieldLatticePanel.latticeFieldStatus.textContent
    }));
  }),5000,'stubbed Gaussian lookup');
  assert.deepEqual(await read(()=>[fieldLatticePanel.dimension.hidden,fieldLatticePanel.dimensionDerived.textContent,
    saved(fieldLattice).data.ambientDimension,fieldLatticePanel.latticeFieldStatus.textContent,fieldQueries]),
  [true,'2 · from K (degree 2)',2,'Searching LMFDB…',['x^2+1']]);
  await read(()=>finishGaussian());
  await waitFor(()=>read(()=>saved(fieldLattice).data.lmfdbField?.label==='2.0.4.1'),5000,'persisted LMFDB field');
  assert.equal(await read(()=>fieldLatticePanel.latticeFieldStatus.textContent),'LMFDB 2.0.4.1, degree 2, signature (0, 1)');
  const fieldRowTops=await read(()=>{
    const p=fieldLatticePanel, field=p.selectors.find(entry=>entry.spec.id==='numberField').select;
    return [p.name,p.latticeMode,field,p.dimensionDerived,p.latticeEmbedding,p.latticeFieldStatus]
      .map(row=>row.getClientRects().length?row.getBoundingClientRect().top:null);
  });
  assert(fieldRowTops[0]<fieldRowTops[4],`Name must be above Embedding: ${fieldRowTops}`);
  assert(fieldRowTops.every((top,i)=>top!==null&&(!i||top>fieldRowTops[i-1])),
    `Expected Name, Construction, Number field, Dimension, Embedding, Status in order: ${fieldRowTops}`);
  await read(()=>{
    const p=fieldLatticePanel;
    p.latticeEmbedding.value='minkowski';
    p.latticeEmbedding.dispatchEvent(new Event('change'));
    panels.refresh();
  });
  assert.deepEqual(await read(()=>[saved(fieldLattice).data.embeddingCoordinateMode,fieldQueries]),['minkowski',['x^2+1']]);
  await read(()=>fieldLatticePanel.controls.querySelector('[aria-label="Edit Number field"]').click());
  await read(()=>{
    const ringPanel=panels.find('field-input',key(gaussian));
    const polynomial=ringPanel.fieldControls.numberFieldPolynomial;
    polynomial.focus();polynomial.select();
  });
  await client.send('Input.insertText',{text:'a^3-a-1'});
  await waitFor(()=>read(()=>saved(fieldLattice).data.lmfdbField?.powerBasis),5000,'power basis on proxy failure');
  const cubic=await read(()=>{
    const data=saved(fieldLattice).data;
    return [data.ambientDimension,data.lmfdbQuery,data.lmfdbField.integralBasis,fieldLatticePanel.dimensionDerived.textContent,
      fieldLatticePanel.latticeFieldStatus.textContent,fieldQueries];
  });
  assert.deepEqual(cubic,[3,'x^3-x-1',['1','a','a^2'],'3 · from K (degree 3)',
    'Using ℤ[a]; it may be smaller than O_K (LMFDB unavailable).',['x^2+1','x^3-x-1']]);
  await read(()=>{
    window.cubicFrame=api.createObjectAsset('frame',{data:{ambientDimension:3}});
    window.cubicScene=panels.open('slicing-scene',key(fieldLattice),'side',{newInstance:true});
    cubicScene.computation.refs.frame=key(cubicFrame);
    panels.refresh();
  });
  await waitFor(()=>read(()=>cubicScene.propertyRenderer?.editor.objectIO('geometry').picks.some(pick=>
    pick.objectId===key(fieldLattice)&&Math.abs(pick.ambient[0]-1.324717957)<1e-6)),5000,'projected cubic power-basis point');
  await read(()=>choose(fieldLatticePanel,'numberField',key(golden)));
  await waitFor(()=>read(()=>saved(fieldLattice).data.lmfdbField?.label==='2.2.5.1'),5000,'persisted golden field');
  assert.deepEqual(await read(()=>[saved(fieldLattice).data.lmfdbQuery,saved(fieldLattice).data.lmfdbField.integralBasis]),
    ['x^2-x-1',['1','1/2*a + 1/2']]);
  await read(()=>{
    const json=JSON.parse(panels.exportText(key(fieldLattice)));
    window.cachedLattice=api.createObjectAsset('lattice');
    panels.importText(key(cachedLattice),JSON.stringify(json));
    const legacy={...json,data:{...json.data,lmfdbQuery:'legacy'},dependencies:[]};
    delete legacy.data.numberField;
    window.legacyLattice=api.createObjectAsset('lattice');
    panels.importText(key(legacyLattice),JSON.stringify(legacy));
    window.legacyPanel=panels.open('lattice-input',key(legacyLattice),'side');
    panels.refresh();
  });
  assert.deepEqual(await read(()=>[
    saved(cachedLattice).data.lmfdbField?.label,legacyPanel.latticeFieldStatus.textContent,
    legacyPanel.controls.querySelector('[data-object-reference="numberField"]').value,fieldQueries
  ]),['2.2.5.1','LMFDB 2.2.5.1, degree 2, signature (2, 0)','',['x^2+1','x^3-x-1','x^2-x-1']]);
  await read(()=>fieldLatticePanel.controls.querySelector('[aria-label="Create Number field"]').click());
  assert.deepEqual(await read(()=>{
    const ring=api.localAssetSnapshot().assets.find(a=>key(a)===saved(fieldLattice).data.numberField);
    return [ring.data.dataType,ring.data.numberFieldSymbol,ring.data.numberFieldPolynomial,!!panels.find('field-input',key(ring))];
  }),['number-field','a','a^2 - 2',true]);
  await waitFor(()=>read(()=>saved(fieldLattice).data.lmfdbQuery==='x^2-2'),5000,'basis for the new Ring');
  await read(()=>{
    const earlierRing=api.createObjectAsset('field',{data:{dataType:'number-field',numberFieldPolynomial:'a^2+1'}});
    window.finishGaussian=null;
    choose(fieldLatticePanel,'numberField',key(earlierRing));
  });
  await waitFor(()=>read(()=>!!window.finishGaussian),5000,'lookup for an earlier Ring selection');
  await read(()=>choose(fieldLatticePanel,'numberField',key(golden)));
  await waitFor(()=>read(()=>saved(fieldLattice).data.lmfdbQuery==='x^2-x-1'),5000,'basis for the latest Ring selection');
  await read(()=>{finishGaussian();return new Promise(requestAnimationFrame);});
  assert.equal(await read(()=>saved(fieldLattice).data.lmfdbField.label),'2.2.5.1','a delayed proxy reply cannot replace the current Ring basis');
  console.log('Number field Modify at 360px: Ring references, proxy and cached bases, power-basis projection, degree changes, and row order and visibility passed');
}

async function run(){
  const server=await startServer();let session;
  try{
    const url='http://127.0.0.1:'+server.address().port+'/math_workspace.html';
    session=await launchBrowser('about:blank');const {client}=session,errors=[];
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await client.send('Runtime.enable');await client.send('Page.enable');
    await client.send('Network.enable');
    await client.send('Network.setBlockedURLs',{urls:['https://*']});
    client.socket.addEventListener('message',event=>{const m=JSON.parse(String(event.data));if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);});
    await checkLateMathJax(client,read,url);
    await installNumberFieldProxy(client);
    await client.send('Page.navigate',{url});
    await waitFor(()=>read(()=>!location.search&&!!window.MathWorkspaceObjectPanels),20000);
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
        return [p.dimension.value,p.dimension.hidden,p.dimensionDerived.hidden];
      },kind),['4',derived,!derived],kind);
    }
    assert.deepEqual(await read(()=>{
      const p=inputFor('weyl');
      const option=p.controls.querySelector('[data-object-reference="lie"]').selectedOptions[0];
      const liePanel=panels.open('lie-input',key(assets.lie),'side');
      const single=JSON.parse(panels.exportText(key(assets.lie)));
      const backup=JSON.parse(panels.exportText('workspace')).assets.find(a=>key(a)===key(assets.lie));
      const tex=String.raw`\mathfrak{ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz}`;
      const alphabet=api.createObjectAsset('lie',{name:tex,data:{family:'A',rank:4}});
      return [option.textContent,p.dimensionDerived.textContent,liePanel.name.value,single.name,backup.plainName,saved(alphabet).plainName];
    }),['𝔤 · A4','4 · from 𝔤 (rank 4)','\\mathfrak{g}','\\mathfrak{g}','g',
      '𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷']);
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
        left:[p.name,p.dimensionDerived,ref,inner].map(el=>el.getBoundingClientRect().left),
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
    const spacing=await read(()=>{
      for (const kind of ['weyl','lattice','voronoi','point','vector','sphere']) inputFor(kind).node.style.width='360px';
      const p=inputFor('weyl');
      p.dimension.focus();
      const hiddenDimension=[p.dimension.getClientRects().length,document.activeElement===p.dimension];
      const padding=kind=>{
        const panel=inputFor(kind),body=panel.body.getBoundingClientRect();
        const inspector=panel.activeRenderer.editor.inspectorShadow;
        const rows=[...panel.controls.children,...inspector.querySelector('.workspace-slicing-modify').children].filter(row=>row.getClientRects().length);
        return [rows[0].getBoundingClientRect().top-body.top,body.bottom-rows.at(-1).getBoundingClientRect().bottom];
      };
      const gaps=['frame','point','sphere'].map(kind=>{
        const panel=inputFor(kind);
        const rows=panel.activeRenderer.editor.inspectorShadow.querySelector('.workspace-slicing-modify').children;
        const first=[...rows].find(row=>row.getClientRects().length);
        return first.getBoundingClientRect().top-panel.controls.getBoundingClientRect().bottom;
      });
      return {hiddenDimension,gaps,padding:Object.fromEntries(['weyl','roots','lattice','voronoi'].map(kind=>[kind,padding(kind)]))};
    });
    assert.deepEqual(spacing.hiddenDimension,[0,false]);
    for (const [kind,[top,bottom]] of Object.entries(spacing.padding)) {
      assert(Math.abs(top-bottom)<=2,kind+' padding: '+top+'px top, '+bottom+'px bottom');
    }
    assert.deepEqual(spacing.gaps,[12,12,12],'Frame, Point, and Sphere use the form row gap before the inspector');
    console.log('Slicing padding at 360px: Weyl '+spacing.padding.weyl.join(' / ')+' px top / bottom, inspector gap '+spacing.gaps[0]+' px');
    await client.send('Emulation.setDeviceMetricsOverride',{width:540,height:900,deviceScaleFactor:1,mobile:false});
    const mobile=await read(formMetrics);
    assert(Math.max(...mobile.left)-Math.min(...mobile.left)<=2,JSON.stringify(mobile));
    assert(mobile.innerControlTop>mobile.innerLabelTop,JSON.stringify(mobile));
    await client.send('Emulation.clearDeviceMetricsOverride');

    const layout=await read(()=>{
      const box=el=>el.getBoundingClientRect();
      const center=el=>(box(el).top+box(el).bottom)/2;
      const firstLine=(label,control)=>{
        const row=control.closest('.slice-row');
        return {label,offset:center(row.firstElementChild)-center(control)};
      };
      const font=el=>{
        const style=getComputedStyle(el);
        return [style.fontFamily,style.fontSize,style.fontWeight,style.color,style.textTransform,style.letterSpacing];
      };
      const panelsAt360=['sphere','polytope','point','vector','frame','voronoi','cone','fan'].map(kind=>inputFor(kind));
      const widths=panelsAt360.map(panel=>{
        panel.node.style.width='360px';
        return box(panel.node).width;
      });
      const shadow=kind=>inputFor(kind).activeRenderer.editor.inspectorShadow;
      const sizes=['sphere','polytope'].map(kind=>{
        const range=shadow(kind).querySelector('input[aria-label="size slider"]');
        const [caption,,number]=range.parentElement.children;
        const control=range.closest('.slice-row').children[1];
        return {kind,caption:caption.textContent,font:font(caption)[0],uiFont:font(inputFor(kind).name)[0],
          centers:[caption,range,number].map(center),edges:[box(caption).right,box(range).left,box(range).right,box(number).left],
          end:box(control).right-box(number).right};
      });
      const vectorLabel=shadow('vector').querySelector('[aria-label="Vector displayed label"]').previousElementSibling;
      const rows=[
        ['Sphere params','sphere','[aria-label="size value"]'],
        ['Polytope params','polytope','[aria-label="Regular polytope family"]'],
        ['Point params','point','[data-vector-input-mode="manual"]'],
        ['Vector params','vector','[aria-label="Vector displayed label"]'],
        ['Frame direction','frame','#direction-controls button'],
        ['Frame speed','frame','#translation-speed-slider'],
        ['Frame input mode','frame','[data-slide-input-mode="move"]'],
      ].map(([label,kind,selector])=>firstLine(label,shadow(kind).querySelector(selector)));
      const motion=kind=>['translation','rotation'].map(mode=>{
        const range=shadow('frame').querySelector(`#${mode}-${kind}-slider`);
        const output=range.nextElementSibling;
        return {left:box(range).left,right:box(range).right,gap:box(output).left-box(range).right,
          top:box(range).top,offset:center(range)-center(output)};
      });
      const speed=motion('speed');
      shadow('frame').querySelector('[data-motion-mode="discrete"]').click();
      const step=motion('step');
      rows.push(firstLine('Frame step',shadow('frame').querySelector('#translation-step-slider')));
      shadow('frame').querySelector('[data-motion-mode="continuous"]').click();
      const results=['cone','fan'].map(kind=>{
        const panel=inputFor(kind),left=box(panel.name).left;
        const labelFont=font(panel.name.previousElementSibling);
        return [...shadow(kind).querySelectorAll(`#toric-${kind}-validation .slice-info-row`)].map(row=>{
          const [label,value]=row.children;
          return {label:label.textContent,visible:box(value).width>0,offset:box(value).left-left,font:font(label),labelFont};
        });
      });
      for (const kind of ['polytope','frame','cone','fan']) inputFor(kind).node.style.width='';
      return {widths,sizes,vectorLabel:[vectorLabel.textContent,font(vectorLabel)[0],font(inputFor('vector').name)[0]],rows,speed,step,results};
    });
    assert(layout.widths.every(width=>Math.abs(width-360)<=2),JSON.stringify(layout.widths));
    for (const size of layout.sizes) {
      assert.equal(size.caption,'size');
      assert.equal(size.font,size.uiFont);
      assert(Math.max(...size.centers)-Math.min(...size.centers)<=3,JSON.stringify(size));
      assert(size.edges[0]<size.edges[1]&&size.edges[1]<size.edges[2]&&size.edges[2]<size.edges[3],JSON.stringify(size));
      assert(Math.abs(size.end)<=1,JSON.stringify(size));
    }
    assert.deepEqual(layout.vectorLabel.slice(0,2),['label',layout.vectorLabel[2]]);
    for (const row of layout.rows) assert(Math.abs(row.offset)<=3,JSON.stringify(row));
    for (const [trans,rot] of [layout.speed,layout.step]) {
      assert(Math.abs(trans.left-rot.left)<=1&&Math.abs(trans.right-rot.right)<=1&&trans.top<rot.top,JSON.stringify([trans,rot]));
      for (const slider of [trans,rot]) assert(slider.gap>=0&&slider.gap<=8&&Math.abs(slider.offset)<=3,JSON.stringify(slider));
    }
    assert.deepEqual(layout.results.map(rows=>rows.map(row=>row.label)),[
      ['validation','canonical rays','exact checks'],['fan','support','exact checks','sources'],
    ]);
    for (const row of layout.results.flat()) {
      assert(row.visible&&Math.abs(row.offset)<=2,JSON.stringify(row));
      assert.deepEqual(row.font,row.labelFont,row.label);
    }
    console.log('Slicing Modify at 360px: inline size controls, first-line labels, aligned Frame sliders, and aligned Cone/Fan results passed');

    const rayLayouts=await read(()=>{
      const panel=inputFor('cone'),original=saved(assets.cone).data;
      panel.node.style.width='360px';
      const layouts=[1,2,3,4].map(count=>{
        const generators=Array.from({length:count},(_,col)=>({
          id:'u'+(col+1),label:'u_'+(col+1),coordinates:Array.from({length:4},(_,row)=>String(Number(col===row))),
        }));
        api.updateObjectAsset({kind:'cone',id:assets.cone.id},{data:{...original,generators}});
        const grid=panel.activeRenderer.editor.inspectorShadow.querySelector('#toric-cone-generators'),wrap=grid.parentElement;
        wrap.scrollLeft=0;
        const box=element=>element.getBoundingClientRect().toJSON();
        const heads=[...grid.querySelectorAll('.slice-toric-ray-head')];
        const cells=[...grid.querySelectorAll('[data-toric-coordinate="0"]')];
        const columns=heads.map((head,index)=>({head:box(head),label:box(head.firstElementChild),remove:box(head.lastElementChild),cell:box(cells[index])}));
        wrap.scrollLeft=wrap.scrollWidth;
        const last=columns.at(-1),shift=[last.head.left-box(heads.at(-1)).left,last.cell.left-box(cells.at(-1)).left];
        return {width:box(panel.node).width,right:box(wrap).right,columns,scroll:wrap.scrollLeft,shift};
      });
      api.updateObjectAsset({kind:'cone',id:assets.cone.id},{data:original});
      panel.node.style.width='';
      return layouts;
    });
    for (const [index,layout] of rayLayouts.entries()) {
      const {columns,right,scroll,shift,width}=layout;
      const context=JSON.stringify({rays:index+1,...layout});
      assert.equal(columns.length,index+1,context);
      assert(Math.abs(width-360)<=1,context);
      columns.forEach(({head,label,remove,cell},col)=>{
        assert(Math.abs(head.left-cell.left)<=1&&Math.abs(head.width-cell.width)<=1,context);
        assert(Math.abs(label.left-head.left)<=1&&label.right<remove.left&&Math.abs(remove.right-head.right)<=1,context);
        if(col>0){
          const previous=columns[col-1],gap=head.left-previous.head.right;
          assert(gap>0&&Math.abs(gap-(cell.left-previous.cell.right))<=1,context);
        }
      });
      assert.equal(scroll>0,columns.at(-1).cell.right>right+1,context);
      assert(shift.every(offset=>Math.abs(offset-scroll)<=1)&&columns.at(-1).cell.right-scroll<=right+1,context);
    }
    console.log('Cone ray matrix at 360px: 1–4 aligned, non-overlapping headers and shared horizontal scrolling passed');

    const references=await read(()=>{
      const panel=inputFor('voronoi');
      const reference=panel.controls.querySelector('[data-object-reference="point"]');
      const outside=properties.find(panel=>panel.definition.id==='lattice-character')
        .references.querySelector('[data-object-reference="point"]');
      const initial=[reference.selectedOptions[0].textContent,reference.selectedOptions[0].title,reference.title,outside.selectedOptions[0].textContent];
      const name='A very long coordinate point name for the selected Voronoi Cell center';
      const point=api.createObjectAsset('point',{name,data:{ambientDimension:4}});
      choose(panel,'point',key(point));
      const style=getComputedStyle(reference);
      const measure=document.createElement('canvas').getContext('2d');
      measure.font=`${style.fontSize} ${style.fontFamily}`;
      const long=[reference.selectedOptions[0].textContent,reference.title,style.textOverflow,
        measure.measureText(reference.selectedOptions[0].textContent).width>reference.clientWidth,
        reference.getBoundingClientRect().right<=reference.closest('.workspace-object-reference').getBoundingClientRect().right];
      const aliases=[String.raw`\Delta alias`,'Δ alias'].map(name=>api.createObjectAsset('point',{name,data:{ambientDimension:4}}));
      const duplicateLabels=aliases.map(asset=>[...reference.options].find(option=>option.value===key(asset)).textContent);
      choose(panel,'point',key(assets.point));
      return {initial,long,duplicateLabels};
    });
    const [short,full,title,outside]=references.initial;
    assert.match(short,/^.+ · ℝ⁴$/u);
    assert.equal(full,short.replace('ℝ⁴','Coordinate point in R^4'));
    assert.equal(title,full);
    assert.equal(outside,full);
    assert.deepEqual(references.long,['A very long coordinate point name for the selected Voronoi Cell center · ℝ⁴',
      'A very long coordinate point name for the selected Voronoi Cell center · Coordinate point in R^4','ellipsis',true,true]);
    assert(references.duplicateLabels.every(text=>text.startsWith('Δ alias · ℝ⁴ (')));
    assert.notEqual(...references.duplicateLabels);
    console.log('Slicing references at 360px: compact and distinct options, full tooltips, overflow styling, and property-panel option text passed');

    const names=await read(()=>{
      const cases=['V_{2}','p_{2}',String.raw`\Sigma_{2}`,'w_12','x^{2}','y^34','A_{ahijklmnoprstuvxe}','B_i','C_+',
        String.raw`D_{(i+12=-)\beta\gamma\rho\phi\chiə}`,'E_{2b}','F_2b','G^{2a}','H_{i_{2}}'];
      const existing=new Map(api.localAssetSnapshot().assets.map(asset=>[asset.name,asset]));
      const entries=cases.map(name=>existing.get(name)||api.createObjectAsset('point',{name,data:{ambientDimension:4}}));
      const point=entries[1],panel=panels.open('point-input',key(point),'side');
      choose(inputFor('voronoi'),'point',key(point));
      const reference=inputFor('voronoi').controls.querySelector('[data-object-reference="point"]');
      const option=[reference.selectedOptions[0].textContent,reference.title,reference.value];
      choose(inputFor('voronoi'),'point',key(assets.point));
      const item=document.querySelector('[data-asset-key="'+key(point)+'"]'),drag=new DataTransfer();
      item.dispatchEvent(new DragEvent('dragstart',{dataTransfer:drag}));
      item.dispatchEvent(new DragEvent('dragend',{dataTransfer:drag}));
      const ring=api.createObjectAsset('field',{name:String.raw`\mathfrak{R}_{23}`,data:{dataType:'rational'}});
      const number=api.createObjectAsset('number',{data:{field:key(ring),value:'3',hasValue:true}});
      const definition=document.querySelector('[data-asset-key="'+key(number)+'"] .workspace-asset-definition').textContent;
      const backupAssets=JSON.parse(panels.exportText('workspace')).assets;
      const backup=backupAssets.find(asset=>key(asset)===key(point));
      const exported=JSON.parse(panels.exportText(key(point)));
      const state=api.state,priorSort=state.sort,priorDirection=state.direction;
      state.sort='name';state.direction='asc';
      const comparison=['Order_2','Order_12'].map(name=>api.createObjectAsset('point',{name}));
      const sort=api.orderedAssets().filter(a=>comparison.some(b=>key(a)===key(b))).map(a=>a.name);
      state.sort=priorSort;state.direction=priorDirection;
      let duplicate;
      try { api.createObjectAsset('point',{name:'p_2'}); } catch(error) { duplicate=error.message; }
      return {
        display:entries.map(asset=>saved(asset).plainName),stored:entries.map(asset=>saved(asset).name),cases,
        title:panel.title.textContent,input:panel.name.value,option,drag:drag.getData('text/plain'),
        menu:panels.ioEntries().find(entry=>entry.id===key(point)).label,
        backup:[backup.name,backup.plainName,key(backup)],exported:[exported.name,key(exported)],
        definitions:[definition,backupAssets.find(asset=>key(asset)===key(number)).definition],
        key:key(point),sort,duplicate,
      };
    });
    assert.deepEqual(names.display,['V₂','p₂','Σ₂','w₁₂','x²','y³⁴','Aₐₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓₑ','Bᵢ','C₊',
      'D₍ᵢ₊₁₂₌₋₎ᵦᵧᵨᵩᵪₔ','E 2b','F 2b','G 2a','H i 2']);
    assert.deepEqual(names.stored,names.cases);
    assert.deepEqual(names.option,['p₂ · ℝ⁴','p₂ · Coordinate point in R^4',names.key]);
    assert.match(names.menu,/^p₂ · /u);
    assert.deepEqual([names.title,names.input,names.drag],['p₂ · Modify','p_{2}','p 2']);
    assert.deepEqual(names.backup,['p_{2}','p 2',names.key]);
    assert.deepEqual(names.exported,['p_{2}',names.key]);
    assert.deepEqual(names.definitions,['3 · ℜ₂₃','3 · ℜ 23']);
    assert.deepEqual(names.sort,['Order_2','Order_12']);
    assert.match(names.duplicate,/unique asset name/);
    console.log('Slicing names: Unicode display in titles, options and menus, legacy drag and backup text, raw TeX, uniqueness and sort passed');

    const coordinates=(kind,field)=>{
      const panel=inputFor(kind),shadow=panel.activeRenderer.editor.inspectorShadow;
      const inputs=[...shadow.querySelectorAll('input['+field+']')];
      const group=inputs[0].closest('.slice-direct-vector');
      const list=inputs[0].closest('.slice-direct-position-list');
      const bounds=list.getBoundingClientRect(),control=group.closest('.slice-row').lastElementChild.getBoundingClientRect();
      const box=element=>element.getBoundingClientRect().toJSON();
      const heading=group.firstElementChild;
      const color=getComputedStyle(heading).color;
      return {
        boxes:inputs.map(input=>({...box(input),label:input.getAttribute('aria-label'),index:input.getAttribute(field)})),
        commas:[...list.querySelectorAll('label > .slice-tuple-punctuation')].map(mark=>({
          ...box(mark),text:mark.textContent,hidden:mark.getAttribute('aria-hidden'),tabIndex:mark.tabIndex,
          baseline:getComputedStyle(mark.parentNode).alignItems,lowered:getComputedStyle(mark).top,matchingColor:getComputedStyle(mark).color===color,
        })),
        delimiters:[...list.querySelectorAll('.slice-tuple-delimiter')].map(mark=>({
          ...box(mark),hidden:mark.getAttribute('aria-hidden'),tabIndex:mark.tabIndex,
          focusable:mark.getAttribute('focusable'),matchingColor:getComputedStyle(mark).stroke===color,
        })),
        bounds:bounds.toJSON(),control:control.toJSON(),heading:box(heading),
      };
    };
    const checkCoordinates=async(kind,field,expected)=>{
      const layout=await read(coordinates,kind,field);
      const {boxes,commas,delimiters,bounds,control,heading}=layout;
      const details=kind+' '+expected.join('+')+' coordinates in a '+bounds.width+'px control';
      const rows=Map.groupBy(boxes,box=>box.top);
      assert.deepEqual([...rows.values()].map(row=>row.length),expected,details);
      const widths=boxes.map(box=>box.width);
      assert(Math.max(...widths)-Math.min(...widths)<=1&&Math.min(...widths)>=40,details+' widths '+widths.join(', '));
      assert(boxes.every((box,index)=>box.label&&Number(box.index)===index),details);
      assert(heading.bottom<=bounds.top&&bounds.left>=control.left-1&&bounds.right<=control.right+1,details);
      const firstRow=[...rows.values()][0];
      for(const row of rows.values()) assert(row.every((box,index)=>Math.abs(box.left-firstRow[index].left)<=1),details);
      assert.equal(delimiters.length,2,details);
      const [opening,closing]=delimiters;
      assert(delimiters.every(mark=>mark.left>=bounds.left-1&&mark.right<=bounds.right+1&&mark.hidden==='true'&&
        mark.tabIndex===-1&&mark.focusable==='false'&&mark.matchingColor),details);
      const top=Math.min(...boxes.map(box=>box.top)),bottom=Math.max(...boxes.map(box=>box.bottom));
      const left=Math.min(...boxes.map(box=>box.left)),right=Math.max(...boxes.map(box=>box.right));
      assert(Math.abs(left-opening.right-3)<=1&&Math.abs(closing.left-right-3)<=1,details);
      for (const mark of delimiters) {
        assert(mark.top<=top-2&&mark.bottom>=bottom+2&&Math.abs(mark.top+mark.bottom-top-bottom)<=2,details);
        if(rows.size===1)assert(mark.height>=34&&mark.height<=38,details+' delimiter height '+mark.height);
      }
      assert.equal(commas.length,boxes.length-1,details);
      commas.forEach((mark,index)=>{
        const box=boxes[index];
        assert(mark.text===','&&mark.hidden==='true'&&mark.tabIndex===-1&&mark.matchingColor&&mark.baseline==='baseline'&&mark.lowered==='6px',details);
        assert(Math.abs(mark.left-box.right)<=1&&mark.top>=box.top&&mark.bottom-6<=box.bottom+1,details);
      });
      return widths[0];
    };
    const pointWidth=await checkCoordinates('point','data-position-coordinate',[4]);
    await checkCoordinates('vector','data-vector-coordinate',[4]);
    await checkCoordinates('sphere','data-center-coordinate',[4]);
    await read(()=>{
      panels.move(fi,'side');
      fi.node.style.width='360px';
      fi.activeRenderer.editor.inspectorShadow.querySelector('[data-slide-input-mode="direct"]').click();
    });
    await checkCoordinates('frame','data-direct-position-index',[4]);
    await read(()=>{fi.node.style.width='';});
    for (const [width,expected] of [[300,[2,2]],[360,[2]],[360,[4,1]],[360,[4,2]],[360,[4,3]],[360,[4,4]]]) {
      const dimension=expected.reduce((sum,row)=>sum+row,0);
      await read((width,dimension)=>{
        const p=inputFor('point');p.node.style.width=width+'px';p.dimension.value=String(dimension);p.dimension.dispatchEvent(new Event('input',{bubbles:true}));
      },width,dimension);
      await checkCoordinates('point','data-position-coordinate',expected);
    }
    console.log('Slicing tuples at 360px: accessible, lowered commas and centered delimiters through 8D passed. 4D boxes '+pointWidth+' px, narrow 4D wraps 2 + 2');

    await read(()=>{
      fi.node.style.width='360px';
      window.frameBeforeLayout=saved(assets.frame).data;
    });
    const frameLayout=(n,width)=>{
      fi.node.style.width=width+'px';
      if(saved(assets.frame).data.ambientDimension!==n) api.updateObjectAsset({kind:'frame',id:assets.frame.id},{data:{ambientDimension:n}});
      const root=fi.activeRenderer.editor.inspectorShadow;
      const box=element=>element.getBoundingClientRect().toJSON();
      root.querySelector('[data-slide-input-mode="move"]').click();
      const direction=root.querySelector('#direction-controls');
      const directions=[...direction.querySelectorAll('button')].map(button=>({
        ...box(button),key:button.dataset.directionKey,tabIndex:button.tabIndex,plain:button.dataset.mathPlain,
      }));
      const directionBounds=box(direction);
      const directionGap=parseFloat(getComputedStyle(direction.firstElementChild).columnGap);
      root.querySelector('[data-slide-input-mode="direct"]').click();
      const grid=root.querySelector('#direct-frame-grid'),wrap=grid.parentElement;
      const cells=[...grid.querySelectorAll('input')].map(box);
      const labels=[...grid.children].filter(element=>element.tagName==='SPAN').map(box);
      return {directions,direction:directionBounds,cells,labels,wrap:box(wrap),row:box(wrap.closest('.slice-row')),
        panel:box(fi.node),directLabel:box(wrap.closest('.slice-row').querySelector('.slice-row-label')),control:box(root.querySelector('#direct-input-mode-controls')),
        firstControl:box(root.querySelector('#direct-input-mode-controls > button')),scroll:wrap.scrollWidth-wrap.clientWidth,
        directionGap};
    };
    for (const [n,width] of [[4,360],[2,360],[3,360],[5,360],[6,360],[7,360],[8,360],[8,300]]) {
      const {directions,direction,cells,labels,wrap,row,panel,directLabel,control,firstControl,scroll,directionGap}=await read(frameLayout,n,width);
      const context=n+'D Frame at '+width+'px';
      assert(Math.abs(panel.width-width)<=1,context);
      const ambient=directions.slice(0,n),basis=directions.slice(n);
      assert.deepEqual(directions.map(button=>button.key),['ambient','frame'].flatMap(family=>Array.from({length:n},(_,i)=>family+':'+i)),context);
      assert.deepEqual(directions.map(button=>button.plain),['e','v'].flatMap(family=>[...'₁₂₃₄₅₆₇₈'].slice(0,n).map(i=>family+i)),context);
      assert(directions.every(button=>button.tabIndex===0&&button.width>=28&&button.left>=direction.left-1&&button.right<=direction.right+1),
        context+' direction bounds '+JSON.stringify([direction,...directions]));
      assert(Math.max(...ambient.map(button=>button.bottom))<basis[0].top,context);
      const near=(a,b)=>Math.abs(a-b)<=1;
      assert(ambient.every((button,col)=>near(button.left,basis[col].left)&&near(button.width,basis[col].width)&&near(button.width,ambient[0].width)),context);
      const fits=direction.width+1>=n*28+(n-1)*directionGap;
      assert.equal(ambient.every(button=>near(button.top,ambient[0].top))&&basis.every(button=>near(button.top,basis[0].top)),fits,context);
      assert.equal(cells.length,n*n,context);
      assert.equal(labels.length,1+2*n,context);
      const minCell=n<=4?40:32;
      const centerX=box=>(box.left+box.right)/2,centerY=box=>(box.top+box.bottom)/2;
      assert(cells.every((cell,i)=>cell.width>=minCell&&near(cell.width,cells[0].width)&&
        near(centerX(cell),centerX(labels[1+i%n]))&&near(centerY(cell),centerY(labels[n+1+Math.floor(i/n)]))),context);
      const minimumMatrixWidth=labels[0].width+n*(minCell+4);
      assert(Math.abs(centerY(directLabel)-centerY(firstControl))<=2&&directLabel.right<=control.left,context+' direct input label row '+JSON.stringify([directLabel,firstControl]));
      assert.equal(scroll>1,minimumMatrixWidth>wrap.width+1,context);
      assert(near(wrap.right,row.right)&&near(wrap.left,n<=4?control.left:row.left),context);
      if(n<=4)assert(scroll===0&&cells.every(cell=>cell.left>=wrap.left-1&&cell.right<=wrap.right+1),context);
      if(n===4){
        await read(()=>{
          const root=fi.activeRenderer.editor.inspectorShadow;
          window.lastFrameCell=root.querySelector('[data-direct-frame-row="3"][data-direct-frame-column="3"]');
          lastFrameCell.focus();lastFrameCell.select();
        });
        for(const text of '6.5') await client.send('Input.insertText',{text});
        assert.deepEqual(await read(()=>[lastFrameCell.value,lastFrameCell.getRootNode().activeElement===lastFrameCell]),['6.5',true]);
        await read(()=>{lastFrameCell.blur();fi.activeRenderer.editor.inspectorShadow.querySelector('#direct-manual-apply').click();});
        await waitFor(()=>read(()=>saved(assets.frame).data.basis[3][3]===6.5),3000,'editable fourth Frame column');
      }
    }
    await read(()=>{
      api.updateObjectAsset({kind:'frame',id:assets.frame.id},{data:frameBeforeLayout});
      fi.node.style.width='';
      panels.move(fi,'main');
    });
    console.log('Frame Modify at 360px: aligned direction families, full-width higher-dimensional matrix, and editable fourth column passed');

    await read(()=>{
      const p=inputFor('point');p.dimension.value='4';p.dimension.dispatchEvent(new Event('input',{bubbles:true}));
      const shadow=p.activeRenderer.editor.inspectorShadow;
      window.pointCoordinate=shadow.querySelector('[data-position-coordinate="0"]');pointCoordinate.focus();
    });
    await key('a','KeyA',2);await key('Backspace','Backspace');
    await read(()=>api.updateObjectAsset({kind:'sphere',id:assets.sphere.id},{name:'S_coordinate_refresh'}));
    const coordinateDraft=()=>[pointCoordinate.value,
      inputFor('point').activeRenderer.editor.inspectorShadow.activeElement===pointCoordinate,
      saved(assets.point).data.position[0]];
    assert.deepEqual(await read(coordinateDraft),['',true,0]);
    const longDraft='1234567890123/1000000000';
    for(const text of longDraft) await client.send('Input.insertText',{text});
    assert.deepEqual(await read(coordinateDraft),[longDraft,true,0]);
    assert.equal(await read(()=>pointCoordinate.selectionStart),longDraft.length);
    await key('a','KeyA',2);await key('Backspace','Backspace');
    let draft='';
    for (const text of '-2.5') {
      draft+=text;
      await client.send('Input.insertText',{text});
      assert.deepEqual(await read(coordinateDraft),[draft,true,0]);
    }
    await read(()=>pointCoordinate.blur());
    await waitFor(()=>read(()=>saved(assets.point).data.position[0]===-2.5));
    await read(()=>{
      const {id,data}=saved(assets.point);
      api.updateObjectAsset({kind:'point',id},{data:{...data,position:[0,0,0,0]}});
    });
    assert.deepEqual(await read(()=>{
      const p=inputFor('lattice'),original=p.dimension;
      const setMode=mode=>{p.latticeMode.value=mode;p.latticeMode.dispatchEvent(new Event('change'));};
      const state=()=>[original===p.dimension,p.dimension.hidden,p.dimensionDerived.hidden];
      const derived=state();
      setMode('matrix-input');
      const editable=state();
      original.value='6';original.dispatchEvent(new Event('input'));
      setMode('matrix-object');choose(p,'matrix',key(assets.matrix));
      const linked=state();
      setMode('matrix-input');
      const restored=[...state(),original.value];
      setMode('matrix-object');choose(p,'matrix',key(assets.matrix));
      return [derived,editable,linked,restored];
    }),[[true,true,false],[true,false,true],[true,true,false],[true,false,true,'4']]);
    await read(()=>{for (const kind of ['weyl','lattice','voronoi','point','vector','sphere']) inputFor(kind).node.style.width='';});
    await read(()=>{inputFor('roots').node.style.width='';inputFor('point').dimension.focus();});
    await key('a','KeyA',2);await key('Backspace','Backspace');
    await read(()=>api.updateObjectAsset({kind:'sphere',id:assets.sphere.id},{name:'S_draft_test'}));
    assert.deepEqual(await read(()=>[inputFor('point').dimension.value,saved(assets.point).data.ambientDimension]),['',4]);
    await client.send('Input.insertText',{text:'1'});
    assert.deepEqual(await read(()=>[inputFor('point').dimension.value,saved(assets.point).data.ambientDimension]),['1',4]);
    for (const invalid of ['12','3.5']) {
      await key('a','KeyA',2);await key('Backspace','Backspace');
      await client.send('Input.insertText',{text:invalid});
      assert.deepEqual(await read(()=>[inputFor('point').dimension.value,saved(assets.point).data.ambientDimension]),[invalid,4]);
    }
    await key('a','KeyA',2);
    await read(()=>{
      const p=inputFor('point');p.dimension.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      p.dimension.value='5';p.dimension.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));
    });
    assert.equal(await read(()=>saved(assets.point).data.ambientDimension),4,'IME keeps the stored dimension');
    await read(()=>inputFor('point').dimension.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})));
    await waitFor(()=>read(()=>saved(assets.point).data.ambientDimension===5));
    await key('a','KeyA',2);

    await key('Backspace','Backspace');
    await client.send('Input.insertText',{text:'3'});
    assert.equal(await read(()=>saved(assets.point).data.ambientDimension),3,'a valid dimension saves immediately');
    await key('Backspace','Backspace');
    await read(()=>inputFor('point').dimension.blur());
    assert.deepEqual(await read(()=>[inputFor('point').dimension.value,saved(assets.point).data.ambientDimension]),['3',3]);
    await read(()=>{const p=inputFor('point');p.dimension.value='4';p.dimension.dispatchEvent(new Event('input',{bubbles:true}));});
    await read(()=>{const point=saved(assets.point);api.updateObjectAsset({kind:'point',id:point.id},{data:{...point.data,position:[0,0,0,2]}});inputFor('point').dimension.focus();});
    await key('a','KeyA',2);await key('Backspace','Backspace');
    await client.send('Input.insertText',{text:'3'});
    assert.match(await read(()=>inputFor('point').message.textContent),/nonzero coordinates outside the new space/);
    await read(()=>inputFor('point').dimension.blur());
    assert.deepEqual(await read(()=>[inputFor('point').dimension.value,saved(assets.point).data.ambientDimension]),['4',4]);
    assert.match(await read(()=>inputFor('point').message.textContent),/nonzero coordinates outside the new space/);
    await read(()=>{const p=inputFor('point');p.dimension.value='5';p.dimension.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await read(()=>inputFor('point').message.textContent),'');
    await read(()=>{const point=saved(assets.point);api.updateObjectAsset({kind:'point',id:point.id},{data:{...point.data,ambientDimension:4,position:[0,0,0,0]}});});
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
    assert.deepEqual(await read(()=>[saved(rayCone).data.characterLattice,saved(rayCone).data.ambientDimension,saved(rayCone).data.generators[0].coordinates,rayPanel.dimensionDerived.textContent,rayPanel.dimension.hidden]),[await read(()=>key(smallLattice)),4,['0','0','0','1'],'3 · from '+await read(()=>saved(smallLattice).plainName),true]);
    assert.match(await read(()=>rayPanel.message.textContent),/same ambient dimension/);
    await read(()=>{
      window.largeLie=api.createObjectAsset('lie',{data:{family:'A',rank:9}});
      choose(inputFor('roots'),'lie',key(largeLie));
    });
    assert.deepEqual(await read(()=>[saved(assets.roots).data.ambientDimension,inputFor('roots').dimensionDerived.textContent,inputFor('roots').dimension.hidden]),[4,'9 · from '+await read(()=>saved(largeLie).plainName)+' (rank 9)',true]);
    assert.match(await read(()=>inputFor('roots').message.textContent),/supports dimensions 2–8/);
    await read(()=>choose(inputFor('roots'),'lie',key(assets.lie)));
    await read(()=>{
      window.shortCone=api.createObjectAsset('cone',{data:{ambientDimension:3}});
      window.shortChoice=inputFor('fan').coneChoices.querySelector('[data-cone="'+key(shortCone)+'"]');
      shortChoice.click();
    });
    assert.deepEqual(await read(()=>[inputFor('fan').dimension.hidden,inputFor('fan').dimensionDerived.textContent,saved(assets.fan).data.ambientDimension]),[true,'Cone dimensions differ',4]);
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
    await checkNumberFieldLattices(client,read);
    assert.deepEqual(errors,[]);
    console.log('math_workspace_slicing_ui_test: aligned forms, derived dimensions, frame, references, independent views, drafts and atomic imports passed');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

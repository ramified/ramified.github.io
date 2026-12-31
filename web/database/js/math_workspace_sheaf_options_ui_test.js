'use strict';
const assert = require('node:assert/strict');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate}=require('./math_workspace_drag_regression_test.js');
async function run(){
  const server=await startServer();let session;
  try{
    session=await launchBrowser('http://127.0.0.1:'+server.address().port+'/math_workspace.html');
    const {client}=session,read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(async()=>{
      await MathWorkspaceLoader.ensure(['complex']);
      window.api=MathWorkspaceAssetsTest;window.k=api.assetKey;window.get=ref=>api.localAssetSnapshot().assets.find(a=>k(a)===k(ref));
      window.P=api.createObjectAsset('variety',{name:'P',type:'projective',data:{dimension:'3'}});
      window.L=api.createObjectAsset('variety',{name:'L',type:'projective',data:{dimension:'1'}});
      window.R=api.createObjectAsset('variety',{name:'R',type:'projective',data:{dimension:'1'}});
      window.X=api.createObjectAsset('variety',{name:'X',type:'product',data:{first:k(L),second:k(R)}});
      window.Omega=api.createObjectAsset('sheaf',{name:'C',type:'cotangent',data:{base:k(P)}});
      window.S=api.createObjectAsset('sheaf',{name:'S',type:'schur',data:{parent:k(Omega),partition:'1,1'}});
      window.D=api.createObjectAsset('sheaf',{name:'D',type:'divisor-line',data:{base:k(X)}});
      window.E=api.createObjectAsset('sheaf',{name:'E',type:'locally-free',data:{base:k(P),rank:'2'}});
      window.B=api.createObjectAsset('sheaf',{name:'B',type:'tensor',data:{first:k(E),second:k(E)}});
      window.panel=MathWorkspaceObjectPanels.open('sheaf-input',k(S),'main');
      window.native=ref=>{
        panel.computation.refs.asset=k(ref);MathWorkspaceObjectPanels.refresh();
        const editor=panel.propertyRenderer.editor,graph=editor.objectIO('input-graph');
        return {editor,graph,payload:graph.entries.find(e=>e.assetKey===k(ref)).data.workspaceSheafComplex.payload};
      };
      window.cohom=ref=>{
        api.bindAssetPropertySlot('sheaf-cohomology',ref,{focus:false,promote:false});
        const editor=api.assetsCardState.slots.get('sheaf-cohomology').rendererSession.editor;
        const model=MathWorkspaceNativeEditors.decodeState(editor.capture().model),result=(model.state||model).lastResult.cohomology;
        return {dimensions:result.dimensions?.map(d=>d.plain)||null,message:result.message};
      };
      window.classCoefficients=(ref,degree)=>{
        api.bindAssetPropertySlot('characteristic-classes',ref,{focus:false,promote:false});
        const editor=api.assetsCardState.slots.get('characteristic-classes').rendererSession.editor;
        const model=MathWorkspaceNativeEditors.decodeState(editor.capture().model),result=(model.state||model).lastResult;
        if(result.classComputationLimited)throw Error('Characteristic-class computation must complete');
        return [...result.bundle.chComps[degree].terms.values()].map(v=>String(v.num)+'/'+String(v.den)).sort();
      };
      window.select=ref=>openAssetInput(ref);
      window.choose=(field,ref)=>{inputQuery('[data-assets-reference="'+field+'"]').click();[...document.querySelectorAll('.workspace-reference-option')].find(n=>n.dataset.assetKey===k(ref)).click();};
    });
    const mode=process.argv[2];
    const save=()=>read(()=>inputQuery('[data-assets-editor]').requestSubmit());
    const set=async(field,value)=>read(({field,value})=>{const input=inputQuery('[data-assets-field="'+field+'"]');input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));},{field,value});
    const replaceCoefficient=async(index,text)=>{
      await read(index=>{const input=inputQueryAll('[data-assets-divisor-class]')[index];input.focus();input.select();},index);
      if(text)await client.send('Input.insertText',{text});else for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
    };
    const blur=async()=>{for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9});};
    if(!mode||mode==='--schur-only'){
      assert.deepEqual(await read(()=>cohom(S).dimensions),['0','0','1','0'],'EXT-001: unmarked Schur (1,1) of cotangent must identify differential forms');
      assert.deepEqual(await read(()=>classCoefficients(S,1)),['-8/1']);
      assert.deepEqual(await read(()=>classCoefficients(S,2)),['10/1']);
      assert.deepEqual(await read(()=>classCoefficients(S,3)),['-22/3'],'exterior character recurrence agrees with the known Omega_P3^2 character');
      await read(()=>{
        window.P2=api.createObjectAsset('variety',{name:'A',type:'projective',data:{dimension:'2'}});
        window.C2=api.createObjectAsset('sheaf',{name:'C_2',type:'cotangent',data:{base:k(P2)}});
        window.T2=api.createObjectAsset('sheaf',{name:'T_2',type:'tangent',data:{base:k(P2)}});
        window.K3=api.createObjectAsset('variety',{name:'K',type:'complete-intersection',data:{dimension:'2',ambientDimension:'3',degrees:'4'}});
        window.CK=api.createObjectAsset('sheaf',{name:'C_K',type:'cotangent',data:{base:k(K3)}});
      });
      for(const [parent,partition,expected] of [['C2','2',['0','0','0']],['C2','2,2',['0','0','10']],['C2','1,1,1',['0','0','0']],['T2','2',['27','0','0']],['T2','2,1',['35','0','0']],['CK','1,1',['1','0','1']]]){
        const actual=await read(({parent,partition})=>{const ref=api.createObjectAsset('sheaf',{type:'schur',data:{parent:k(window[parent]),partition}});return cohom(ref).dimensions;},{parent,partition});
        assert.deepEqual(actual,expected,'structural Schur '+parent+' '+partition);
      }
      assert.equal(await read(()=>{const ref=api.createObjectAsset('sheaf',{type:'schur',data:{parent:k(CK),partition:'2'}});return cohom(ref).dimensions;}),null,'unknown complete-intersection Schur cohomology is not guessed');
      const high=await read(()=>{
        const base=api.createObjectAsset('variety',{name:'Z',type:'projective',data:{dimension:'14'}}),parent=api.createObjectAsset('sheaf',{type:'cotangent',data:{base:k(base)}});
        const ref=api.createObjectAsset('sheaf',{type:'schur',data:{parent:k(parent),partition:Array(13).fill(1).join(',')}});
        return {dimensions:cohom(ref).dimensions,character:classCoefficients(ref,1)};
      });
      const highDimensions=Array(15).fill('0');highDimensions[13]='1';
      assert.deepEqual(high.dimensions,highDimensions,'long exterior columns use the same structural Schur recognition');
      assert.deepEqual(high.character,['-195/1'],'Newton character of wedge^13 Omega_P14 has c1=-195H');
      console.log('PASS structural Schur recognition, Bott dimensions and high exterior character');
      await read(()=>{select(Omega);});
      assert.equal(await read(()=>!!inputQuery('[data-assets-field="differentialWedge"]')),true,'exterior-power shortcut must be editable');
      await read(()=>inputQuery('[data-assets-field="differentialWedge"]').click());
      for(const [degree,expected] of [['2',['0','0','1','0']],['0',['1','0','0','0']],['3',['0','0','0','1']],['1',['0','1','0','0']]]){
        await set('wedgeDegree',degree);await save();
        assert.deepEqual(await read(()=>cohom(Omega).dimensions),expected,'cotangent shortcut degree '+degree);
        assert.equal(await read(()=>get(Omega).data.wedgeDegree),degree);
      }
      await read(()=>inputQuery('[data-assets-field="differentialWedge"]').click());await save();
      assert.equal(await read(()=>native(Omega).payload.rank),'3','disabling the shortcut restores ordinary cotangent rank');
      await read(()=>{window.TP=api.createObjectAsset('sheaf',{name:'TP',type:'tangent',data:{base:k(P)}});select(TP);});
      await read(()=>inputQuery('[data-assets-field="differentialWedge"]').click());await set('wedgeDegree','3');await save();
      assert.deepEqual(await read(()=>cohom(TP).dimensions),['35','0','0','0'],'top tangent wedge is anticanonical');
    }
    if(!mode||mode==='--divisor-only'){
      await read(()=>{select(D);});
      assert.equal(await read(()=>inputQueryAll('[data-assets-divisor-class]').length),2,'DIV-001: product divisor basis must expose both factors');
      await replaceCoefficient(0,'2');await replaceCoefficient(1,'3');await blur();await save();
      assert.deepEqual(await read(()=>Object.values(get(D).data.divisorCoefficients)),['2','3']);
      assert.deepEqual(await read(()=>native(D).payload.divisorCoefficients),await read(()=>get(D).data.divisorCoefficients),'actual native construction uses both edited coefficients');
      assert.deepEqual(await read(()=>classCoefficients(D,1)),['2/1','3/1']);
      assert.ok((await read(()=>classCoefficients(D,2))).includes('6/1'),'ch_2 includes the cross coefficient 2*3');
      await replaceCoefficient(0,'');await read(()=>{window.coefficientNode=inputQuery('[data-assets-divisor-class]');});
      await read(()=>new Promise(resolve=>setTimeout(resolve,650)));
      assert.equal(await read(()=>coefficientNode.value),'');
      assert.equal(await read(()=>Object.values(get(D).data.divisorCoefficients)[0]),'2');
      await client.send('Input.insertText',{text:'1'});await client.send('Input.insertText',{text:'2'});
      await read(()=>new Promise(resolve=>setTimeout(resolve,650)));
      assert.deepEqual(await read(()=>[document.activeElement===coefficientNode,inputQuery('[data-assets-divisor-class]')===coefficientNode,coefficientNode.value,coefficientNode.selectionStart]),[true,true,'12',2]);
      await read(()=>{coefficientNode.focus();coefficientNode.select();coefficientNode.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));});
      await client.send('Input.insertText',{text:'-1'});await read(()=>new Promise(resolve=>setTimeout(resolve,650)));
      assert.equal(await read(()=>Object.values(get(D).data.divisorCoefficients)[0]),'12','IME composition cannot publish early');
      await read(()=>{coefficientNode.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'-1'}));coefficientNode.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:'-1'}));});
      await read(()=>new Promise(resolve=>setTimeout(resolve,650)));await client.send('Input.insertText',{text:'/'});
      await read(()=>new Promise(resolve=>setTimeout(resolve,650)));
      assert.equal(await read(()=>Object.values(get(D).data.divisorCoefficients)[0]),'-1');
      await client.send('Input.insertText',{text:'2'});await blur();await save();
      assert.equal(await read(()=>Object.values(get(D).data.divisorCoefficients)[0]),'-1/2');
      await replaceCoefficient(0,'1/0');await save();
      assert.equal(await read(()=>Object.values(get(D).data.divisorCoefficients)[0]),'-1/2');
      await replaceCoefficient(0,'2');await blur();await save();
      await read(()=>choose('base',P));
      assert.equal(await read(()=>get(D).data.base),await read(()=>k(X)),'unmapped nonzero divisor classes keep the previous valid model');
      assert.equal(await read(()=>inputQueryAll('[data-assets-divisor-class]').length),3,'unavailable legacy classes remain visible for repair');
      await replaceCoefficient(0,'2');await replaceCoefficient(1,'0');await replaceCoefficient(2,'0');await blur();await save();
      assert.equal(await read(()=>get(D).data.base),await read(()=>k(P)));
      assert.deepEqual(await read(()=>get(D).data.divisorCoefficients),{hyperplane:'2'});
      console.log('PASS actual divisor classes, characteristic coefficients and raw editing');
    }
    if(!mode||mode==='--ops-only'){
      await read(()=>{
        window.sequence=api.createObjectAsset('sheaf',{name:'G',type:'ses-term',data:{first:k(E),second:k(B)}});
        select(sequence);
      });
      assert.equal(await read(()=>inputQuery('[data-assets-field="role"]').value),'middle');
      for(const role of ['sub','quotient','middle']){
        await set('role',role);await save();
        assert.deepEqual(await read(()=>[get(sequence).data.role,get(sequence).data.first,get(sequence).data.second]),await read(value=>[value,k(E),k(B)],role));
        assert(await read(()=>inputQuery('[data-ses-preview]').dataset.sesPreview.includes('G')));
      }
      assert.equal(await read(()=>native(sequence).graph.entries.filter(entry=>!entry.assetKey && entry.kind==='map' && entry.data.workspaceSheafComplex.payload.construction?.type==='short-exact-sequence-map').length),0);
      assert.deepEqual(await read(()=>{
        classCoefficients(sequence,1);
        const root=api.assetsCardState.slots.get('characteristic-classes').rendererSession.editor.inspectorShadow;
        const details=root.querySelector('#class-card details'),chart=root.querySelector('#class-chart');
        const closed=!details.open;details.open=true;
        const term=details.querySelector('#class-term-row'),card=root.querySelector('#class-card');
        const fits=card.offsetWidth<=card.parentElement.clientWidth+1 && term.scrollWidth<=term.clientWidth+1;
        return [closed,!!(chart.compareDocumentPosition(details)&Node.DOCUMENT_POSITION_FOLLOWING),!!details.querySelector('#class-bracket-display'),!root.querySelector('#further-simplify,#reset-simplify'),fits];
      }),[true,true,true,true,true]);
      await read(()=>{select(B);});
      assert.equal(await read(()=>!!inputQuery('[data-assets-field="exact"],.workspace-young-display-options')),false,'no tensor mode');
      const options = async (letter, op, push = false) => {
        assert.deepEqual(await read(() => {
          const fields=inputQuery('[data-assets-fields]'), details=fields.lastElementChild;
          const omit=details.querySelector('[data-assets-field="exact"]'), star=details.querySelector('[data-assets-field="proper"]');
          const result=[details.querySelector('summary').textContent,details.open,omit.type,omit.checked,omit.closest('label').textContent,
            omit.closest('label').title,star?.checked ?? null];
          details.querySelector('summary').click();
          return result;
        }),['Display options',false,'checkbox',false,'Omit '+letter,'Write '+op+' instead of '+letter+op+'. The classes do not change.',push?true:null]);
      };
      const tick = async field => {
        await read(field=>inputQuery('[data-assets-field="'+field+'"]').click(),field);
        await save();
      };
      await read(()=>{
        window.Hom=api.createObjectAsset('sheaf',{type:'internal-hom',data:{first:k(E),second:k(E)}});select(Hom);
      });
      await options('𝐑','Hom');
      await tick('exact');
      assert.deepEqual(await read(()=>[native(Hom).payload.construction.exact,get(Hom).name]),[true,'\\mathcal{H}om(E,E)']);
      await read(()=>{
        window.i=api.createObjectAsset('map',{name:'f_{2}',data:{domain:k(L),codomain:k(P)}});
        window.EL=api.createObjectAsset('sheaf',{name:'EL',type:'locally-free',data:{base:k(L),rank:'2'}});
        window.op=api.createObjectAsset('sheaf',{type:'map-operation',data:{map:k(i),parent:k(E),operation:'pullback'}});select(op);
      });
      await options('𝐋','f₂^*');
      await tick('exact');
      assert.deepEqual(await read(()=>[native(op).payload.construction.derived,get(op).name]),[false,'f_{2}^{*}E']);
      await set('operation','pushforward');
      assert.equal(await read(()=>inputQuery('[data-pushforward-symbol]').dataset.map),'f_{2}');
      await read(()=>choose('parent',EL));await save();
      assert.equal(await read(()=>get(op).name),'(f_{2})_{*}EL');
      await tick('proper');
      assert.deepEqual(await read(()=>[get(op).data.proper,native(op).payload.construction.proper,native(op).payload.construction.derived,get(op).name]),[false,false,false,'(f_{2})_{!}EL']);
      await tick('exact');
      assert.equal(await read(()=>get(op).name),'\\mathbf{R}(f_{2})_{!}EL');
      await tick('proper');
      assert.equal(await read(()=>native(op).payload.construction.proper),true);
      await read(()=>{
        window.push=api.createObjectAsset('sheaf',{type:'map-operation',data:{map:k(i),parent:k(EL),operation:'pushforward'}});select(push);
      });
      await options('𝐑','f₂_*',true);
      assert(await read(()=>!!inputQuery('[data-pushforward-symbol] mjx-msub mjx-msub')),'typeset the map subscript and the star');
      await read(()=>{const name=inputQuery('[data-assets-name]');name.focus();name.select();});
      await client.send('Input.insertText',{text:'F'});await blur();
      await tick('exact');await tick('proper');
      assert.deepEqual(await read(()=>[get(push).name,get(push).data.exact,get(push).data.proper]),['F',true,false]);
      console.log('PASS folded notation options, defaults, generated and typed sheaf names');
    }
    if(!mode||mode==='--export-only'){
      const classes='characteristic-classes',steps='characteristic-steps';
      await read(async()=>{
        await MathWorkspaceLoader.ensure(MathWorkspaceObjects.panelResources('strands-calculation'));
        window.panels=MathWorkspaceObjectPanels;
        window.bind=(type,a)=>api.bindAssetPropertySlot(type,a,{focus:false});
        window.rootOf=type=>api.assetsCardState.slots.get(type).rendererSession.editor.inspectorShadow;
        window.exporter=document.querySelector('#workspace-io-exporter');
        window.format=document.querySelector('#workspace-io-format');
        window.preview=document.querySelector('#workspace-io-output');
        window.selectValue=(node,value)=>{node.value=value;node.dispatchEvent(new Event('change',{bubbles:true}));};
        bind('characteristic-classes',Omega);
        bind('characteristic-steps',Omega);
        bind('hodge',P);
      });
      for(const type of [classes,steps,'hodge']){
        const id='property:'+type;
        const actual=await read((type,id)=>{
          selectValue(exporter,id);
          const root=rootOf(type), card=root.getElementById(api.ASSET_CARD_REGISTRY[type].nativeCardKey);
          const visible=selector=>[...card.querySelectorAll(selector)].some(n=>n.checkVisibility());
          return [exporter.value,format.value,[...format.options].map(o=>o.text),visible('[data-import-export-trigger],#class-actions'),
            preview.value,panels.exportText(id)];
        },type,id);
        assert.deepEqual(actual.slice(0,4),[id,'latex',['LaTeX','Plain text'],false]);
        assert(actual[4].trim() && actual[4]===actual[5] && !/^No /.test(actual[4]));
        if(type==='hodge'){
          await read(t=>rootOf(t).querySelector('#hodge-chart').click(),type);
          await waitFor(()=>read(before=>preview.value!==before,actual[4]),4000,'expanded Hodge chart refreshes preview');
        }
        if(type===steps){
          await read(t=>rootOf(t).querySelector('#workspace-step-next').click(),type);
          await waitFor(()=>read(before=>preview.value!==before,actual[4]),4000,'advance refreshes preview');
        }
        if(type===classes){
          await read(t=>{
            const root=rootOf(t);
            root.querySelector('#class-card details').open=true;
            window.terms=root.querySelector('select[aria-label="Terms"]');
            selectValue(terms,'One degree');
          },type);
          await waitFor(()=>read(before=>preview.value!==before,actual[4]),4000,'Terms refreshes LaTeX');
          assert(await read(t=>rootOf(t).querySelector('#class-term-index').checkVisibility(),type));
        }
        const plain=await read(()=>{selectValue(format,'plain');return preview.value;});
        assert(plain.trim() && plain!==actual[4] && !/^No /.test(plain));
        if(type===classes){
          await read(()=>selectValue(terms,'List by degree'));
          await waitFor(()=>read(before=>preview.value!==before,plain),4000,'Terms refreshes plain text');
          assert(!await read(t=>rootOf(t).querySelector('#class-term-index').checkVisibility(),type));
          await read(t=>{bind(t,E);},type);
          assert(await read(()=>exporter.selectedOptions[0].text.endsWith(' · E') && terms.value==='List by degree'));
          await read(()=>selectValue(terms,'Sum'));
        }
        await read(t=>rootOf(t).getElementById(api.ASSET_CARD_REGISTRY[t].nativeCardKey).querySelector('[data-workspace-card-action="hide"]').click(),type);
        await waitFor(()=>read(id=>!exporter.value&&!preview.value&&![...exporter.options].some(o=>o.value===id),id));
      }
      assert.deepEqual(await read(()=>{
        const w=api.createObjectAsset('strands'),p=panels.open('strands-calculation',k(w),'side');
        const root=p.propertyRenderer.editor.inspectorShadow;
        const listed=()=>panels.ioEntries().some(entry=>entry.id==='property:'+p.computation.id);
        const result=[listed(),root.querySelector('#strand-calculate').checkVisibility(),
          [...root.querySelectorAll('#strand-copy-calculation-latex,#strand-copy-calculation-result')].some(n=>n.checkVisibility())];
        panels.move(p,'hidden');
        return [...result,listed()];
      }),[true,true,false,false]);
      console.log('PASS open property exports, preview updates, closed panels and Strands actions');
    }
    if(!mode){
      await read(()=>{
        newAssetInput('sheaf');const type=inputQuery('[data-assets-subtype]');type.value='cotangent';type.dispatchEvent(new Event('change',{bubbles:true}));
        inputQuery('[data-assets-field="differentialWedge"]').click();choose('base',P);window.newWedge=inputInstance().targetRef;
      });await set('wedgeDegree','2');await save();
      assert.deepEqual(await read(()=>cohom(newWedge).dimensions),['0','0','1','0'],'unbound Create form preserves exterior-power choices');
      await read(()=>{
        newAssetInput('sheaf');const type=inputQuery('[data-assets-subtype]');type.value='divisor-line';type.dispatchEvent(new Event('change',{bubbles:true}));choose('base',X);window.newDivisor=inputInstance().targetRef;
      });await replaceCoefficient(0,'2');await replaceCoefficient(1,'3');await blur();await save();
      assert.deepEqual(await read(()=>Object.values(get(newDivisor).data.divisorCoefficients)),['2','3']);
      const backup=await read(()=>MathWorkspaceObjectPanels.exportText('workspace'));
      const expected=await read(()=>api.localAssetSnapshot().assets.map(a=>({id:a.id,type:a.type,data:a.data})));
      const cohomRefs=await read(()=>[S,newWedge].map(ref=>({kind:ref.kind,id:ref.id})));
      const divisorRef=await read(()=>({kind:newDivisor.kind,id:newDivisor.id}));
      await client.send('Page.reload');await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
      await read(text=>MathWorkspaceObjectPanels.importText('workspace',text),backup);
      assert.deepEqual(await read(()=>MathWorkspaceAssetsTest.localAssetSnapshot().assets.map(a=>({id:a.id,type:a.type,data:a.data}))),expected,'all new options and coefficients survive cross-page restore');
      for(const ref of cohomRefs){
        const actual=await read(ref=>{
          const api=MathWorkspaceAssetsTest;api.bindAssetPropertySlot('sheaf-cohomology',ref,{focus:false,promote:false});
          const editor=api.assetsCardState.slots.get('sheaf-cohomology').rendererSession.editor,model=MathWorkspaceNativeEditors.decodeState(editor.capture().model);
          return (model.state||model).lastResult.cohomology.dimensions.map(d=>d.plain);
        },ref);
        assert.deepEqual(actual,['0','0','1','0'],'actual Schur and shortcut computations agree after restore');
      }
      await read(ref=>{openAssetInput(ref);MathWorkspaceAssetsTest.openCanvas('assets');inputQuery('[data-assets-editor]').scrollIntoView({block:'center'});},divisorRef);
      await client.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
      await read(async()=>{await new Promise(requestAnimationFrame);inputQuery('[data-assets-editor]').scrollIntoView({block:'center'});});
      await read(()=>new Promise(resolve=>setTimeout(resolve,200)));
      assert.doesNotMatch(await read(()=>document.querySelector('#workspace-status').textContent),/Asset property command owner/,'restoring and resizing the inspector must not submit unrelated owners');
      const guard=await read(({source,other})=>{
        const api=MathWorkspaceAssetsTest,before=api.localAssetSnapshot();let message='';
        try{api.commitAssetPropertyCommand({sourceRef:source,revision:before.revision,reason:'homology',changes:[{ref:other,propertiesPatch:{set:{homology:{unexpected:true}},unset:[]}}]});}catch(error){message=error.message;}
        return {message,unchanged:JSON.stringify(api.localAssetSnapshot())===JSON.stringify(before)};
      },{source:divisorRef,other:cohomRefs[0]});
      assert.match(guard.message,/outside the source dependency graph/,'the controller must still reject an explicitly unauthorized property owner');
      assert.equal(guard.unchanged,true);
      assert.equal(await read(()=>[...inputQueryAll('[data-assets-divisor-class]')].every(n=>n.scrollWidth<=n.clientWidth+1)),true,'coefficient controls fit the narrow inspector');
      const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
      const shot=await client.send('Page.captureScreenshot',{format:'png'}),file=path.join(os.tmpdir(),'math-workspace-divisor-options.png');fs.writeFileSync(file,Buffer.from(shot.data,'base64'));console.log('Screenshot: '+file);
    }
    console.log('PASS Schur recognition, exterior-power shortcut, divisor coefficients and operation options');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

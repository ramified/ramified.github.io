'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { startServer, launchBrowser, stopBrowser, waitFor, evaluate, mouse } = require('./math_workspace_drag_regression_test.js');
async function run() {
  const server = await startServer(); let session;
  try {
    session = await launchBrowser('http://127.0.0.1:' + server.address().port + '/math_workspace.html');
    const { client } = session, errors = [];
    const read = (fn, ...args) => evaluate(client, '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')');
    await client.send('Runtime.enable'); await client.send('Page.enable');
    client.socket.addEventListener('message', event => { const msg = JSON.parse(String(event.data)); if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text); });
    await waitFor(() => read(() => !!window.MathWorkspaceObjectPanels), 20000);
    await read(()=>MathWorkspaceLoader.ensure(['young','double-young','category','dynkin','complex','slice','matrix','ramification','strand']));
    await read(() => {
      window.api = MathWorkspaceAssetsTest; window.panels = MathWorkspaceObjectPanels;
      window.lie = api.createObjectAsset('lie', { data: { family: 'A', rank: 4 } });
      window.d = api.createObjectAsset('dynkin', { data: { lie: 'lie:' + lie.id, vertices: [1,3] } });
      window.w = api.createObjectAsset('strands', { data: { lie: 'lie:' + lie.id, generators: [{ family: 'coxeter', index: 1 }, { family: 'coxeter', index: 2 }] } });
      window.di = panels.open('dynkin-input', 'dynkin:' + d.id, 'side');window.dv=panels.open('dynkin-view','dynkin:'+d.id,'main');
      window.vertex = panels.open('dynkin-vertex', 'dynkin:' + d.id, 'side');
      window.parabolic = panels.open('dynkin-parabolic', 'dynkin:' + d.id, 'side');
      window.cartan = panels.open('dynkin-cartan', 'lie:' + lie.id, 'side');
      window.ar = panels.open('dynkin-starting', 'dynkin:' + d.id, 'side');
    });
    assert.deepEqual(errors, []);
    assert.equal(await read(() => cartan.computation.refs.lie), 'lie:' + await read(() => lie.id));
    assert.equal(await read(() => cartan.propertyRenderer.editor.readObjectResult().cartan.length), 4);
    assert.deepEqual(await read(() => parabolic.propertyRenderer.editor.readObjectResult().vertices), [1,3]);
    assert.equal(await read(()=>vertex.propertyRenderer.editor.inspectorShadow.querySelector('[aria-label="Property vertex"]')),null,'Vertex Data uses the display focus instead of a second selector');
    assert.equal(await read(()=>vertex.propertyRenderer.editor.inspectorShadow.querySelectorAll('#dynkin-vertex-data .stat-row').length),5,'Vertex Data keeps only its five useful data rows');
    assert(await read(()=>!['crossed nodes','neighbors','Cartan row','Cartan column'].some(label=>vertex.propertyRenderer.editor.inspectorShadow.querySelector('#dynkin-vertex-data').textContent.includes(label))));
    assert.deepEqual(await read(() => api.localAssetSnapshot().assets.find(a => a.id === d.id).data.vertices), [1,3]);
    const clickDynkin = async (edge,index=1,viewName='dv') => {
      const point = await read(async (edge,index,viewName) => {
        const display=window[viewName],canvas = display.propertyRenderer.editor.shadow.querySelector('#dynkin-canvas'); canvas.scrollIntoView({ block: 'center' });
        await new Promise(requestAnimationFrame);
        const rect = canvas.getBoundingClientRect(), geometry = display.propertyRenderer.editor.objectIO('geometry');
        const hit = edge ? geometry.edges[0] : geometry.vertices[index];
        const x = edge ? (hit.x1 + hit.x2) / 2 : hit.x, y = edge ? (hit.y1 + hit.y2) / 2 : hit.y;
        return { x: rect.left + x * rect.width / 900, y: rect.top + y * rect.height / 360 };
      }, edge,index,viewName);
      await mouse(client,'mousePressed',point.x,point.y,1); await mouse(client,'mouseReleased',point.x,point.y,0);
    };
    await clickDynkin(false);
    await waitFor(() => read(() => api.localAssetSnapshot().assets.find(a => a.id === d.id).data.vertices.length === 3));
    assert.equal(await read(()=>vertex.propertyRenderer.editor.readObjectResult().vertex),2,'Vertex Data follows the vertex just marked in the display');
    await clickDynkin(false);
    await waitFor(() => read(() => api.localAssetSnapshot().assets.find(a => a.id === d.id).data.vertices.length === 2));
    assert.equal(await read(()=>vertex.propertyRenderer.editor.readObjectResult().vertex),2,'Vertex Data still describes the clicked vertex after unmarking it');
    const restoreWorkspace = () => read(() => {
      const ids = {di:di.id,dv:dv.id,vertex:vertex.id,ar:ar.id,cartan:cartan.id,parabolic:parabolic.id};
      panels.importText('workspace',panels.exportText('workspace'));
      for (const [name,id] of Object.entries(ids)) window[name]=panels.panels.get(id);
    });
    await restoreWorkspace();
    assert.equal(await read(()=>vertex.propertyRenderer.editor.readObjectResult().vertex),2,'focused vertex survives workspace restore without changing markings');
    assert.deepEqual(await read(()=>api.localAssetSnapshot().assets.find(a=>a.id===d.id).data.vertices),[1,3]);
    await read(()=>{window.otherDynkin=api.createObjectAsset('dynkin',{data:{lie:'lie:'+lie.id,vertices:[1]}});window.otherDynkinView=panels.open('dynkin-view','dynkin:'+otherDynkin.id,'side');});
    await clickDynkin(false,2,'otherDynkinView');
    await read(()=>{window.otherVertex=panels.open('dynkin-vertex','dynkin:'+otherDynkin.id,'side');});
    assert.equal(await read(()=>otherVertex.propertyRenderer.editor.readObjectResult().vertex),3,'a property opened after a display interaction picks up that object’s current focus');
    assert.equal(await read(()=>vertex.propertyRenderer.editor.readObjectResult().vertex),2,'focus stays isolated between distinct marked diagrams');
    assert.equal(await read(() => ar.propertyRenderer.editor.inspectorShadow.querySelector('#dynkin-starting-ar-mode').disabled), false,'AR mode can add directions without prior setup in another panel');
    assert.equal(await read(()=>ar.propertyRenderer.editor.inspectorShadow.querySelector('[aria-label="Property vertex"]')),null,'AR uses its diagram header instead of a duplicate vertex dropdown');
    assert.equal(await read(()=>di.node.querySelector('[aria-label="Selected vertices"]')),null,'Modify leaves vertex selection to the diagram');
    assert.equal(await read(()=>di.node.textContent.includes('Store quiver directions')),false,'Modify no longer duplicates quiver controls');
    assert.equal(await read(()=>dv.propertyRenderer.editor.shadow.querySelector('#dynkin-quiver-mode').disabled),false,'the display can add directions without prior Input setup');
    await read(()=>{window.dv2=panels.open('dynkin-view','dynkin:'+d.id,'side',{newInstance:true});window.iconBeforeQuiver=document.querySelector('[data-asset-key="dynkin:'+d.id+'"] .workspace-asset-icon svg').outerHTML;dv.propertyRenderer.editor.shadow.querySelector('#dynkin-quiver-mode').click();});
    assert.deepEqual(await read(() => api.localAssetSnapshot().assets.find(a => a.id === d.id).data.quiver), { '0-1': 1,'1-2': 1,'2-3': 1 });
    assert.equal(await read(()=>dv2.propertyRenderer.editor.shadow.querySelector('#dynkin-quiver-mode').checked),true,'a second display receives newly added directions');
    await clickDynkin(true);
    await waitFor(() => read(() => api.localAssetSnapshot().assets.find(a => a.id === d.id).data.quiver['0-1'] === -1));
    await read(() => { const q = dv.propertyRenderer.editor.shadow.querySelector('#dynkin-quiver-mode'); q.click(); });
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(a => a.id === d.id).data.quiver),null,'unchecking arrows removes optional directions from the object');
    assert.equal(await read(()=>dv2.propertyRenderer.editor.shadow.querySelector('#dynkin-quiver-mode').checked),false,'a second display receives direction removal');
    assert.equal(await read(()=>ar.propertyRenderer.editor.inspectorShadow.querySelector('#dynkin-starting-ar-mode').checked),false,'AR properties respond to direction removal');
    await read(()=>dv.propertyRenderer.editor.shadow.querySelector('#dynkin-quiver-mode').click());
    assert.deepEqual(await read(() => api.localAssetSnapshot().assets.find(a => a.id === d.id).data.quiver), { '0-1': 1,'1-2': 1,'2-3': 1 },'adding directions again initializes the whole diagram');
    await clickDynkin(true);await waitFor(()=>read(()=>api.localAssetSnapshot().assets.find(a=>a.id===d.id).data.quiver['0-1']===-1));
    assert.equal(await read(()=>document.querySelector('[data-asset-key="dynkin:'+d.id+'"] .workspace-asset-icon svg').outerHTML),await read(()=>iconBeforeQuiver),'adding, reversing and removing quiver directions never changes the thumbnail');
    await read(() => {
      panels.reveal(ar);
      window.arControl=(selector,panel=ar)=>panel.propertyRenderer.editor.inspectorShadow.querySelector(selector);
      window.chooseAR=(selector,value)=>{
        const select=arControl(selector);
        select.value=value;
        select.dispatchEvent(new Event('change',{bubbles:true}));
      };
    });
    assert.deepEqual(await read(()=>{
      const options=arControl('#dynkin-starting-header').closest('details');
      return [options.open,options.querySelector('summary').textContent,arControl('#dynkin-starting-header').checked,
        arControl('#dynkin-ar-coordinates').closest('label').hidden,
        [...options.querySelectorAll('.opt-row :is(input,select)')].map(n=>n.id),!!arControl('.starting-chart-wrap')];
    }),[false,'Display options',true,true,['dynkin-starting-ar-mode','dynkin-starting-header','dynkin-starting-direction','dynkin-ar-coordinates'],true]);
    await read(()=>arControl('.workspace-young-display-options summary').click());
    await read(() => arControl('#dynkin-starting-ar-mode').click());
    assert.equal(await read(() => ar.propertyRenderer.editor.captureAssetProperties().arMode), true);
    const dynkinShot = await client.send('Page.captureScreenshot',{ format: 'png' }); fs.writeFileSync(path.join(os.tmpdir(),'math-workspace-dynkin.png'),Buffer.from(dynkinShot.data,'base64'));
    assert.deepEqual(await read(()=>{
      const coordinates=arControl('#dynkin-ar-coordinates'),style=getComputedStyle(arControl('.starting-vertex-label.is-selected'));
      return [coordinates.closest('label').hidden,coordinates.value,style.backgroundColor,style.color,style.borderTopColor];
    }),[false,'all','rgb(211, 229, 223)','rgb(47, 125, 112)','rgb(47, 125, 112)']);
    await read(()=>arControl('#dynkin-starting-header').click());
    assert.equal(await read(()=>!!arControl('.starting-vertex-label')),false);
    await read(()=>{
      arControl('#dynkin-starting-header').click();
      chooseAR('#dynkin-starting-direction','horizontal');
      ar.propertyRenderer.editor.objectIO('panel-width',320);
    });
    assert(await read(()=>!!arControl('.starting-transpose-grid')),'manual direction survives resizing');
    const coordinates = value => read(value=>chooseAR('#dynkin-ar-coordinates',value),value);
    const marks = () => read(()=>parabolic.propertyRenderer.editor.readObjectResult().vertices);
    const clickHeader = async vertex => {
      const point=await read(async vertex=>{
        const button=arControl('[data-starting-vertex="'+(vertex-1)+'"]');
        button.scrollIntoView({block:'center',inline:'center'});
        await new Promise(requestAnimationFrame);
        const rect=button.getBoundingClientRect();
        return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
      },vertex);
      await mouse(client,'mousePressed',point.x,point.y,1);
      await mouse(client,'mouseReleased',point.x,point.y,0);
    };
    await coordinates('one');await clickHeader(1);
    assert.deepEqual(await marks(),[1]);
    await coordinates('several');await clickHeader(3);
    assert.deepEqual(await marks(),[1,3]);
    await clickHeader(3);
    assert.deepEqual(await marks(),[1]);
    await coordinates('one');
    assert.deepEqual(await marks(),[3],'One vertex keeps focus even after unmarking that vertex');
    await coordinates('several');await clickHeader(1);
    await read(()=>arControl('#dynkin-starting-ar-mode').click());
    assert(await read(()=>arControl('#dynkin-ar-coordinates').closest('label').hidden));
    await clickHeader(1);
    assert.deepEqual(await marks(),[1],'a starting-function click replaces the hidden multi-selection');
    assert.equal(await read(()=>arControl('.starting-vertex-label.is-selected').textContent),'1');
    await read(()=>arControl('#dynkin-starting-ar-mode').click());
    await clickHeader(3);
    assert.deepEqual(await marks(),[1,3]);
    assert.equal(await read(()=>arControl('#dynkin-ar-coordinates',panels.compare(ar)).value),'several');
    await restoreWorkspace();
    assert.deepEqual(await read(()=>[arControl('#dynkin-ar-coordinates').value,arControl('#dynkin-starting-direction').value,
      !!arControl('.ar-chart-wrap .starting-transpose-grid')]),['several','horizontal',true]);
    await read(() => {
      window.si = panels.open('strands-input','strands:' + w.id,'main');
      window.si2 = panels.open('strands-input','strands:' + w.id,'side');
      window.info = panels.open('strands-info','strands:' + w.id,'side');
      window.calc = panels.open('strands-calculation','strands:' + w.id,'side');
      window.basis = panels.open('strands-basis','lie:' + lie.id,'side');
      window.relations = panels.open('strands-relations','','side');
      window.sv=panels.open('strands-view','strands:'+w.id,'main');window.sv2=panels.open('strands-view','strands:'+w.id,'side',{newInstance:true});window.display = panels.open('strands-display','','side');
      display.viewSelect.value = sv.id; display.viewSelect.dispatchEvent(new Event('change',{ bubbles: true }));
    });
    assert.deepEqual(errors, []);
    assert.equal(await read(() => info.propertyRenderer.editor.readObjectResult().strandCount), 5);
    assert.equal(await read(() => basis.computation.refs.lie), 'lie:' + await read(() => lie.id));
    assert.equal(await read(() => relations.computation.status), 'current');
    assert.equal(await read(() => panels.listCards().some(c => /Input/.test(c.label))), false);
    assert.equal(await read(() => document.getElementById('workspace-open-canvas')), null);
    await read(() => {
      const root = calc.propertyRenderer.editor.inspectorShadow, target = root.querySelector('#strand-calculation-target');
      target.value = 'symmetric'; target.dispatchEvent(new Event('change',{ bubbles: true })); root.querySelector('#strand-calculate').click();
    });
    await waitFor(() => read(() => calc.computation.status === 'current'));
    assert.equal(await read(() => calc.propertyRenderer.editor.readObjectResult().hasResult), true);
    const wordBefore = await read(() => api.localAssetSnapshot().assets.find(a => a.id === w.id).data);
    await read(() => {
      const dir = display.propertyRenderer.editor.inspectorShadow.querySelector('#strand-direction'); dir.value = 'left-right'; dir.dispatchEvent(new Event('change',{ bubbles: true }));
    });
    await waitFor(() => read(() => sv.propertyRenderer.editor.objectIO('view').direction === 'left-right'));
    assert.equal(await read(() => sv2.propertyRenderer.editor.objectIO('view').direction), 'up-down');
    assert.deepEqual(await read(() => api.localAssetSnapshot().assets.find(a => a.id === w.id).data), wordBefore);
    assert.equal(await read(() => calc.computation.status), 'current');
    const basisSignature = await read(() => basis.computation.signature);
    await read(() => si.activeRenderer.editor.inspectorShadow.querySelector('[data-generator-family="braid"]').click());
    await waitFor(() => read(() => api.localAssetSnapshot().assets.find(a => a.id === w.id).data.generators.length === 3));
    assert.equal(await read(() => calc.computation.status), 'stale');
    assert.equal(await read(() => JSON.parse(panels.exportText('property:' + calc.computation.id)).result), null);
    assert.equal(await read(() => basis.computation.signature), basisSignature);
    const strandShot = await client.send('Page.captureScreenshot',{ format: 'png' }); fs.writeFileSync(path.join(os.tmpdir(),'math-workspace-strands.png'),Buffer.from(strandShot.data,'base64'));
    await read(() => api.updateObjectAsset({ kind: 'lie', id: lie.id },{ data: { family: 'A', rank: 1 } }));
    assert.equal(await read(() => calc.computation.status), 'missing');
    assert.equal(await read(() => vertex.computation.status), 'current');
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(a => a.id === w.id).data.generators.length), 3);
    assert.deepEqual(await read(() => api.localAssetSnapshot().assets.find(a => a.id === d.id).data.vertices), [1], 'A1 has no vertex 3');
    await read(() => { window.li = panels.open('lie-input','lie:' + lie.id,'side'); li.rank.focus(); });
    for (const type of ['keyDown','keyUp']) await client.send('Input.dispatchKeyEvent',{ type,key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2 });
    for (const type of ['keyDown','keyUp']) await client.send('Input.dispatchKeyEvent',{ type,key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8 });
    assert.equal(await read(() => li.rank.value), '');
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(a => a.id === lie.id).data.rank), 1);
    await client.send('Input.insertText',{ text:'1' }); await client.send('Input.insertText',{ text:'3' });
    assert.equal(await read(() => li.rank.value), '13');
    assert.equal(await read(() => info.propertyRenderer.editor.readObjectResult().strandCount), 14);
    assert.equal(await read(() => cartan.computation.status), 'missing');
    await read(() => li.rank.blur());
    const beforeInvalid = await read(() => api.localAssetSnapshot());
    assert.equal(await read(() => { try { panels.importText('strands:' + w.id,JSON.stringify({ kind:'strand-diagram-calculator',version:4,groupType:'symmetric',strandCount:3,appliedGenerators:[{ family:'coxeter',index:9 }] })); return false; } catch (_) { return true; } }), true);
    assert.deepEqual(await read(() => api.localAssetSnapshot()), beforeInvalid);
    await read(() => panels.importText('strands:' + w.id,JSON.stringify({ kind:'strand-diagram-calculator',version:4,groupType:'B',strandCount:3,appliedGenerators:[{ family:'braid',index:0,sign:-1 },{ family:'kl',index:1 }] })));
    assert.equal(await read(() => api.localAssetSnapshot().assets.find(a => a.id === lie.id).data.rank), 13, 'import must never overwrite the existing shared Lie');
    assert.equal(await read(() => info.propertyRenderer.editor.readObjectResult().groupType), 'B');
    assert.equal(await read(() => sv.propertyRenderer.editor.objectIO('view').direction), 'left-right');
    assert.match(await read(() => panels.exportText('strands:' + w.id,'latex')), /mixed typed word/);
    await read(() => { panels.move(si,'side'); panels.move(si,'hidden'); window.reopened = panels.open('strands-input','strands:' + w.id,'main'); });
    assert.equal(await read(() => reopened.id), await read(() => si.id));
    assert.equal(await read(() => sv.propertyRenderer.editor.objectIO('view').direction), 'left-right');
    await read(() => {
      const empty = api.createObjectAsset('strands', { data: { lie: '' } }); window.emptyPanel = panels.open('strands-input','strands:' + empty.id,'main');
      window.largeDynkin = panels.open('dynkin-input','dynkin:' + d.id,'main');
    });
    assert.equal(await read(() => !!emptyPanel.activeRenderer), false, 'an unbound Input must not display a fabricated default object');
    assert.equal(await read(() => !!largeDynkin.activeRenderer), false, 'an unsupported Lie rank must be checked before mounting');
    await read(() => panels.importText('dynkin:' + d.id,JSON.stringify({ calculator:'Dynkin diagram calculator',version:1,typeKey:'D',rank:4,selectedVertices:[1,4],quiver:{enabled:true,orientations:{'0-1':-1,'1-2':1,'1-3':1}} })));
    assert.deepEqual(await read(() => dv.propertyRenderer.editor.collectAssets().data.vertices), [1,4]);
    assert.equal(await read(() => cartan.computation.status), 'missing', 'a direct Lie property keeps its original explicit reference when the Dynkin object is retargeted');
    assert.equal(await read(() => ar.computation.status), 'current');
    const exported = await read(() => panels.exportText('dynkin:' + d.id));
    await read(text => panels.importText('dynkin:' + d.id,text), exported);
    assert.equal(await read(() => panels.exportText('dynkin:' + d.id)), exported);
    await read(() => { document.querySelector('#workspace-add-card').click(); document.querySelector('#workspace-card-options input[data-card-key="' + calc.id + '"]').click(); });
    assert.equal(await read(() => calc.closed), true);
    await read(() => document.querySelector('#workspace-card-options input[data-card-key="' + calc.id + '"]').click());
    assert.equal(await read(() => calc.closed), false);
    await client.send('Emulation.setDeviceMetricsOverride',{ width:760,height:1000,deviceScaleFactor:1,mobile:false });
    assert.equal(await read(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await client.send('Emulation.setDeviceMetricsOverride',{ width:1400,height:900,deviceScaleFactor:1,mobile:false });
    await read(()=>{
      const e8=api.createObjectAsset('lie',{data:{family:'E8'}});
      const diagram=api.createObjectAsset('dynkin',{data:{lie:'lie:'+e8.id,vertices:[1]}});
      window.ar=panels.open('dynkin-starting','dynkin:'+diagram.id,'main');
      arControl('.workspace-young-display-options summary').click();
      arControl('#dynkin-starting-ar-mode').click();
    });
    const arLayout=()=>read(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const wrap=arControl('.ar-chart-wrap'), body=ar.body.getBoundingClientRect();
      const formula=arControl('.ar-summary').getBoundingClientRect(), options=arControl('.workspace-young-display-options').getBoundingClientRect();
      const scrolls=[];
      for(let node=wrap;node;node=node.parentElement||node.getRootNode().host){
        const style=getComputedStyle(node);
        if((node.scrollHeight>node.clientHeight+1 && /auto|scroll/.test(style.overflowY)) ||
           (node.scrollWidth>node.clientWidth+1 && /auto|scroll/.test(style.overflowX))) scrolls.push(node.className);
        if(node===ar.node)break;
      }
      return {scrolls,height:wrap.offsetHeight,canvas:body.height,
        visible:formula.top>=body.top && options.bottom<=body.bottom+1 && options.top>=wrap.getBoundingClientRect().bottom-1};
    });
    for(const direction of ['horizontal','vertical']){
      await read(direction=>chooseAR('#dynkin-starting-direction',direction),direction);
      const open=await arLayout();
      await read(()=>arControl('.workspace-young-display-options summary').click());
      const closed=await arLayout();
      for(const layout of [open,closed]){
        assert.deepEqual(layout.scrolls,['ar-chart-wrap'],direction+' E8 scrolls only inside the picture');
        assert(layout.visible && layout.height>=180,JSON.stringify(layout));
      }
      assert.equal(open.canvas,closed.canvas,'options do not extend the canvas');
      assert(open.height<closed.height,'opening options makes room inside the panel');
      await read(()=>arControl('.workspace-young-display-options summary').click());
    }
    const resize=key=>read(key=>document.getElementById('workspace-canvas-resizer').dispatchEvent(new KeyboardEvent('keydown',{key,shiftKey:true})),key);
    const beforeResize=await arLayout();
    await resize('ArrowDown');
    assert((await arLayout()).height>beforeResize.height,'a taller canvas shows more of the vertical quiver');
    await resize('Home');
    const short=await arLayout();
    assert.equal(short.height,180);
    assert(short.scrolls.some(name=>name.includes('workspace-card-form')),'a short canvas can scroll to the options');
    await read(()=>{panels.move(ar,'side');panels.reveal(ar);});
    assert.equal((await arLayout()).height,630,'the side picture retains its 70vh cap at 900px');
    await client.send('Emulation.setDeviceMetricsOverride',{ width:390,height:900,deviceScaleFactor:1,mobile:false });
    await read(()=>panels.move(ar,'main'));
    assert.equal((await arLayout()).height,630,'the phone picture retains the same cap');
    assert.deepEqual(errors, []);
    console.log('math_workspace_root_system_ui_test: native Dynkin/Strands, shared Lie, property focus, quivers, typed words, calculation invalidation, independent views, drafts and atomic legacy imports passed');
  } finally { if (session) { session.client.close(); await stopBrowser(session.browser,session.profile); } await new Promise(resolve => server.close(resolve)); }
}
run().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

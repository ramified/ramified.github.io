'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate}=require('./math_workspace_drag_regression_test.js');
async function run(){const server=await startServer();let session;
  try{
    session=await launchBrowser('http://127.0.0.1:'+server.address().port+'/math_workspace.html');const {client}=session;
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;window.key=a=>a.kind+':'+a.id;window.get=a=>api.localAssetSnapshot().assets.find(b=>key(a)===key(b));
      window.loop=(row=1,col=1)=>[{row,col,tile:[[0,1]]},{row,col:col+1,tile:[[1,2]]},{row:row+1,col,tile:[[0,3]]},{row:row+1,col:col+1,tile:[[2,3]]}];
      window.space=api.createObjectAsset('mosaic-space',{data:{lattice:'square',boundary:'grid'}});
      window.diagram=api.createObjectAsset('mosaic-diagram',{data:MathWorkspaceMosaic.fromPayload('mosaic-diagram',{...space.data,tiles:loop()},key(space))});
      window.knot=api.createObjectAsset('knot',{data:{source:key(diagram)}});window.input=panels.open('knot-input',key(knot),'side');window.view=panels.open('knot-view',key(knot),'main');window.info=panels.open('knot-info',key(knot),'side');
    });
    await waitFor(()=>read(()=>info.computation.status==='current'),15000,'knot identification');
    assert.equal(await read(()=>info.computation.result.identification),'unknot (0_1)');
    const checkLayout=async linked=>{
      for(const [width,height] of [[1500,950],[1280,720]]){
        await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        await read(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
        const layout=await read(()=>{
          const form=input.controls,buttons=[...form.querySelectorAll('button')].filter(b=>b.getClientRects().length);
          const overlap=buttons.some((b,i)=>{
            const a=b.getBoundingClientRect();
            return buttons.slice(i+1).some(other=>{
              const r=other.getBoundingClientRect();
              return a.left<r.right&&a.right>r.left&&a.top<r.bottom&&a.bottom>r.top;
            });
          });
          const area=view.renderArea,details=area.querySelector('details');
          const bounds=[area,view.node,view.node.closest('.workspace-canvas-pane-slot')].filter(Boolean).map(n=>n.getBoundingClientRect());
          const fits=node=>{
            const r=node.getBoundingClientRect();
            return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&
              bounds.every(b=>r.left>=b.left-1&&r.top>=b.top-1&&r.right<=b.right+1&&r.bottom<=b.bottom+1);
          };
          const drawing=area.querySelector('[data-knot-drawing]'),closed=fits(drawing)&&fits(details);
          details.open=true;
          const open=fits(drawing)&&fits(details)&&fits(details.querySelector('summary'))&&
            (details.scrollHeight<=details.clientHeight||getComputedStyle(details).overflowY==='auto');
          details.open=false;
          return {closed,open,overlap,buttons:buttons.map(b=>b.textContent),
            disabled:[...form.querySelectorAll('[data-topology-load-preset],[data-topology-apply],[data-topology-reset]')].every(b=>b.disabled)};
        });
        const context=width+'x'+height+' linked='+linked+' '+JSON.stringify(layout);
        assert(layout.closed&&layout.open&&!layout.overlap,context);
        assert.deepEqual(layout.buttons,linked?['Make independent','Edit source']:['Load preset','Apply definition','Reset draft'],context);
        assert.equal(layout.disabled,linked,context);
      }
      await client.send('Emulation.clearDeviceMetricsOverride');
    };
    await checkLayout(true);
    assert.equal(await read(()=>get(knot).data.circles),1);assert.equal(await read(()=>view.computation.status),'current');assert.equal(await read(()=>info.computation.status),'current');assert(await read(()=>!!view.renderArea.querySelector('[data-knot-drawing]')));
    await read(()=>api.updateObjectAsset(diagram,{data:{...get(diagram).data,tiles:[...loop(),...loop(4,4)]}}));assert.equal(await read(()=>get(knot).data.circles),2);assert.equal(await read(()=>view.renderArea.querySelectorAll('ellipse').length),2);
    await read(()=>input.controls.querySelector('[data-topology-detach]').click());assert.equal(await read(()=>get(knot).data.source),'');assert.deepEqual(await read(()=>get(knot).dependencies),[]);
    await read(()=>api.updateObjectAsset(diagram,{data:{...get(diagram).data,tiles:loop()}}));assert.equal(await read(()=>get(knot).data.circles),2);
    // Real sequential editing: invalid drafts survive source updates and backup.
    await read(()=>{const code=input.controls.querySelector('textarea');code.focus();code.select();});
    const press=async(key,code,virtual,modifiers=0)=>{for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:virtual,modifiers});};
    await press('Backspace','Backspace',8);assert.equal(await read(()=>input.controls.querySelector('textarea').value),'');assert.equal(await read(()=>get(knot).data.circles),2);
    await client.send('Input.insertText',{text:'{'});await read(()=>api.updateObjectAsset(diagram,{name:'D_{changed}'}));assert.equal(await read(()=>input.controls.querySelector('textarea').value),'{');
    await read(()=>input.controls.querySelector('[data-topology-apply]').click());assert.equal(await read(()=>get(knot).data.circles),2);assert(await read(()=>input.message.textContent.length>0));
    await read(()=>{window.backup=panels.exportText('workspace');panels.importText('workspace',backup);window.input=[...panels.panels.values()].find(p=>p.definition.id==='knot-input');});assert.equal(await read(()=>input.controls.querySelector('textarea').value),'{');await read(()=>api.updateObjectAsset(diagram,{name:'D_{again}'}));assert.equal(await read(()=>input.controls.querySelector('textarea').value),'{');
    await read(()=>{input.controls.querySelector('[data-topology-reset]').click();const p=input.controls.querySelector('[data-topology-preset]');p.value='1';p.dispatchEvent(new Event('change',{bubbles:true}));window.view=panels.open('knot-view',key(knot),'main');window.info=panels.open('knot-info',key(knot),'side');});assert.equal(await read(()=>get(knot).data.pd.length),3);assert.match(await read(()=>info.computation.result.text),/3_1/);
    // The menu names the preset that the object is now.
    const menu=()=>read(()=>input.controls.querySelector('[data-topology-preset]').selectedOptions[0].text);
    const trefoil=await menu();assert.match(trefoil,/^Trefoil/);assert.equal(await read(()=>input.controls.querySelector('[data-topology-load-preset]').disabled),true);
    await read(()=>{window.kept=structuredClone(get(knot).data);api.updateObjectAsset(knot,{data:{...kept,circles:1}});});assert.equal(await menu(),'Choose a preset…');
    await read(()=>api.updateObjectAsset(knot,{data:kept}));assert.equal(await menu(),trefoil);
    await checkLayout(false);
    const pd=[[1,5,2,4],[3,1,4,6],[5,3,6,2]];
    for(const [text,circles] of [[JSON.stringify({pd,circles:2}),2],[JSON.stringify(pd),0],['PD[X[1,5,2,4], X[3,1,4,6], X[5,3,6,2]]',0]]){
      await read(()=>{const code=input.controls.querySelector('[data-topology-definition]');code.focus();code.select();});
      await client.send('Input.insertText',{text});
      await read(()=>input.controls.querySelector('[data-topology-apply]').click());
      assert.deepEqual(await read(()=>MathWorkspaceTopology.definition('knot',get(knot).data)),{pd,circles},text);
    }
    assert.match(await read(()=>info.computation.result.text),/trefoil knot/);
    const knotShot=await client.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(os.tmpdir(),'math-workspace-knot.png'),Buffer.from(knotShot.data,'base64'));
    await read(()=>{const s=input.controls.querySelector('[data-topology-source]');s.value=key(diagram);s.dispatchEvent(new Event('change',{bubbles:true}));});assert.equal(await read(()=>get(knot).data.circles),1);
    await read(()=>api.updateObjectAsset(diagram,{data:{...get(diagram).data,tiles:loop().slice(0,3)}}));assert.equal(await read(()=>info.computation.status),'invalid');assert.equal(await read(()=>info.computation.result),null);assert.equal(await read(()=>get(knot).data.circles),1);assert.match(await read(()=>input.controls.querySelector('[data-topology-detach]').textContent),/last valid/);
    await read(()=>api.updateObjectAsset(diagram,{data:{...get(diagram).data,tiles:loop()}}));assert.equal(await read(()=>info.computation.status),'current');
    await read(()=>{
      window.gDiagram=api.createObjectAsset('mosaic-diagram',{data:MathWorkspaceMosaic.fromPayload('mosaic-diagram',{...get(space).data,diagramType:'dual',tiles:[{row:2,col:2,tile:{type:'vertex',edges:[0,2,3]},decoration:1},{row:2,col:3,tile:[[0,2]]},{row:2,col:4,tile:{type:'vertex',edges:[2]}}],halfEdgeDecorations:{'6:2':'a','6:3':'b'}},key(space))});
      window.gInput=panels.open('mosaic-diagram-input',key(gDiagram),'side');
      window.gBoard=panels.open('mosaic-view',key(gDiagram),'main');
      window.generate=()=>gBoard.propertyRenderer.editor.shadow.querySelector('[data-mosaic-generate="dual-graph"]').click();
    });
    await waitFor(()=>read(()=>!!gBoard.propertyRenderer),15000,'Mosaic board');
    await read(()=>{generate();window.linkedGraph=api.localAssetSnapshot().assets.find(a=>a.kind==='dual-graph'&&a.data.source===key(gDiagram));api.selectCanvasTab(gBoard.id);});
    assert.equal(await read(()=>get(linkedGraph).data.metric),false,'Mosaic creates a dual graph');
    assert.deepEqual(await read(()=>MathWorkspaceTopology.definition('dual-graph',get(linkedGraph).data)),
      await read(()=>gBoard.propertyRenderer.editor.objectIO('standard-graph')),'pure converter matches native across a straight edge');
    assert.deepEqual(await read(()=>gBoard.propertyRenderer.editor.objectIO('mosaic-payload').tiles[7].tile),[[0,2]]);
    await waitFor(()=>read(()=>{
      const editor=gBoard.propertyRenderer.editor,canvas=editor.shadow.getElementById('mosaic-canvas');
      const [x,y]=editor.objectIO('mosaic-geometry').cells[7];
      const pixel=canvas.getContext('2d').getImageData(x*canvas.width,y*canvas.height,1,1).data;
      return pixel[3]&&Math.min(...pixel.slice(0,3))<180;
    }),5000,'straight dual edge crosses the middle cell');
    await read(()=>{const tile=get(gDiagram).data.tiles.map(t=>t.row===2&&t.col===2?{...t,decoration:2}:t);api.updateObjectAsset(gDiagram,{data:{...get(gDiagram).data,tiles:tile}});});assert.equal(await read(()=>get(linkedGraph).data.genera[0]),2);
    assert.deepEqual(await read(()=>{
      const button=gBoard.propertyRenderer.editor.shadow.querySelector('[data-mosaic-generate="dual-graph"]');
      return [!!gInput.controls.querySelector('[data-mosaic-generate]'),button.getAttribute('aria-disabled')];
    }),[false,'false'],'a dual graph can have open ends');
    await read(()=>{
      window.count=api.localAssetSnapshot().assets.length;
      gBoard.propertyRenderer.editor.shadow.querySelector('[data-mosaic-generate="dual-graph"]').click();
    });
    assert.equal(await read(()=>api.localAssetSnapshot().assets.length),await read(()=>count),'generation reuses an existing linked result');
    assert.deepEqual(await read(()=>['dual-graph-input','dual-graph-view'].map(id=>[...panels.panels.values()].find(p=>
      p.definition.id===id&&(p.assetKey||p.computation?.refs.asset)===key(linkedGraph))?.location)),['side','main']);
    await read(()=>{
      window.g=api.createObjectAsset('dual-graph',{data:{genera:[1],legs:[[1]],edges:[],decorations:{1:'1'}}});window.gview=panels.open('dual-graph-view',key(g),'main');window.ginfo=panels.open('dual-graph-info',key(g),'side');window.divisors=panels.open('dual-graph-divisors',key(g),'side');
    });
    assert(await read(()=>!get(g).data.metric),'graphs default to Dual graph');
    assert(await read(()=>{const root=gview.propertyRenderer.editor.shadow, menu=root.querySelector('.workspace-young-display-options');
      return !menu.open&&menu.contains(root.querySelector('#compute-layout'))&&root.querySelector('[data-dual-graph-view]').checkVisibility();
    }),'layout controls start folded below the graph');
    await read(()=>{
      const root=gview.propertyRenderer.editor.shadow, menu=root.querySelector('.workspace-young-display-options');
      const run=root.querySelector('#compute-layout'), reset=root.querySelector('#reset-layout');
      if(root.querySelector('#dual-graph-layout-time'))throw Error('Layout timing still shown');
      menu.open=true;
      const row=()=>[run.offsetWidth,reset.offsetLeft,reset.offsetTop,run.parentElement.offsetHeight];
      const before=row();run.click();
      if(run.textContent!=='Stop'||String(row())!==String(before))throw Error('Stop moved the layout row');
      run.click();menu.open=false;
      if(run.textContent!=='Compute layout')throw Error('Layout did not stop');
    });
    assert.equal(await read(()=>gview.computation.status),'current');assert(await read(()=>!!gview.propertyRenderer));assert.match(await read(()=>ginfo.computation.result.text),/Total genus1/);assert(await read(()=>!!divisors.propertyRenderer));
    await waitFor(()=>read(()=>{const canvas=gview.propertyRenderer.editor.environment.document.getElementById('dual-graph-canvas');return canvas.width>0&&canvas.height>0&&canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0);}),5000,'visible graph pixels');
    for(const mode of ['rs','algebraic']){await read(mode=>gview.propertyRenderer.editor.environment.document.querySelector('[data-dual-graph-view="'+mode+'"]').click(),mode);await waitFor(()=>read(mode=>{const id=mode==='rs'?'riemann-surface-canvas':'algebraic-curve-canvas',canvas=gview.propertyRenderer.editor.environment.document.getElementById(id);return canvas.width>0&&canvas.height>0&&canvas.getBoundingClientRect().height>0;},mode),5000,'graph visualization '+mode);}
    await read(()=>{const doc=gview.propertyRenderer.editor.environment.document;for(const mode of ['rs','algebraic'])doc.querySelector('[data-dual-graph-view="'+mode+'"]').click();});
    assert(await read(()=>divisors.propertyRenderer.editor.environment.document.getElementById('dual-graph-degenerations-grid').children.length>0),await read(()=>divisors.propertyRenderer.editor.environment.document.getElementById('dual-graph-degenerations-status').textContent));
    await read(()=>{
      const form=panels.open('dual-graph-input',key(g),'side').controls;
      window.graphField=s=>form.querySelector(s);
      window.graphRows=()=>[...form.querySelectorAll('input,select,button')].filter(el=>!el.closest('[hidden]')).map(el=>el.getAttribute('aria-label'));
      window.changeGraph=(s,value)=>{const box=graphField(s);box.value=value;box.dispatchEvent(new Event('change',{bubbles:true}));};
      window.graphType=value=>changeGraph('select[aria-label="Type"]',value);
      window.graphHeader=()=>{
        const root=gview.propertyRenderer.editor.shadow,name=root.querySelector('.graph-display-name');
        return [name.textContent,name.checkVisibility(),root.querySelector('[data-dual-graph-view]').checkVisibility()];
      };
      if(graphField('[data-topology-definition],[data-topology-apply],[data-topology-reset],input[type="checkbox"]'))throw Error('Old graph controls remain');
      if(graphField('[aria-label="Type"]').value!=='dual')throw Error('Wrong initial graph type');
    });
    assert.deepEqual(await read(()=>graphRows()),['Asset name','Type','Preset genus g','Preset markings n','Mosaic Diagram source','Topology preset']);
    assert.deepEqual(await read(()=>graphHeader()),await read(()=>[get(g).plainName,true,true]));
    const metric=await read(()=>{
      api.updateObjectAsset(g,{data:{metric:true,genera:[1,0],legs:[[1,3],[2]],edges:[[1,2]],decorations:{3:'a'},base:1,lengths:[2],points:[{edge:0,at:.4,coefficient:2}]}});
      api.updateObjectAsset(g,{name:'H_{7}'});
      return get(g).data;
    });
    assert.deepEqual(await read(()=>graphRows()),['Asset name','Type','Length of e₁','Base point','Create Jacobian','Mosaic Diagram source','Topology preset']);
    assert.deepEqual(await read(()=>graphHeader()),['H₇',true,false]);
    assert.equal(await read(()=>divisors.computation.status),'missing');
    await read(()=>graphType('dual'));
    assert.deepEqual(await read(()=>get(g).data),{...metric,metric:false});
    assert(await read(()=>!!graphField('[aria-label="Length of e₁"]').closest('[hidden]')));
    assert.deepEqual(await read(()=>graphHeader()),['H₇',true,true]);
    await read(()=>graphType('metric'));
    assert.deepEqual(await read(()=>get(g).data),metric);
    await read(()=>changeGraph('[data-topology-preset]','0'));
    assert.deepEqual(await read(()=>{const {metric,base,lengths,points}=get(g).data;return [metric,base,lengths,points];}),[true,0,[1,1,1],[]]);
    const screenshot=await client.send('Page.captureScreenshot',{format:'png'});const filename=path.join(os.tmpdir(),'math-workspace-topology.png');fs.writeFileSync(filename,Buffer.from(screenshot.data,'base64'));console.log('Screenshot: '+filename);
    await read(()=>{window.before=JSON.stringify(api.localAssetSnapshot().assets.map(a=>[key(a),a.data]));window.saved=panels.exportText('workspace');panels.importText('workspace',saved);});assert.equal(await read(()=>JSON.stringify(api.localAssetSnapshot().assets.map(a=>[key(a),a.data]))),await read(()=>before));
    await read(()=>{
      const backup=JSON.parse(panels.exportText('workspace')),k=backup.panels.find(p=>p.type==='knot-info'),g=backup.panels.find(p=>p.type==='dual-graph-view'&&p.computation.refs.asset===key(linkedGraph));
      k.type='mosaic-knot';k.computation.refs.asset=key(diagram);g.type='mosaic-dual';g.computation.refs.asset=key(gDiagram);
      window.migrationCount=backup.assets.length;
      backup.assets.push({kind:'tropical-curve',id:'c'},{kind:'divisor',id:'d'});
      backup.panels.push({type:'tropical-curve-view',id:'removed'},{type:'divisor-input',id:'unused'});
      backup.workspace.tabs.push('removed');backup.workspace.panes.primary='removed';
      panels.importText('workspace',JSON.stringify(backup));
    });assert.equal(await read(()=>api.localAssetSnapshot().assets.length),await read(()=>migrationCount),'legacy panels reuse source-linked assets');assert(await read(()=>[...panels.panels.values()].some(p=>p.definition.id==='knot-info'&&p.computation.refs.asset===key(knot))));
    await read(()=>{const old=JSON.parse(panels.exportText('workspace'));old.panels.find(p=>p.type==='knot-info').type='mosaic-knot';old.panels.find(p=>p.type==='mosaic-knot').computation.refs.asset=key(diagram);old.assets=old.assets.filter(a=>a.kind!=='knot');old.panels=old.panels.filter(p=>!p.type.startsWith('knot-'));old.assetCards.instances=old.assetCards.instances.filter(i=>i.targetRef.kind!=='knot');for(const slot of old.assetCards.slots){if(slot.activeInstanceKey?.includes(':knot:'))slot.activeInstanceKey=null;slot.recentInstanceKeys=slot.recentInstanceKeys.filter(k=>!k.includes(':knot:'));}old.workspace.tabs=['assets'];old.workspace.panes={primary:'assets',secondary:''};old.workspace.split=false;old.workspace.inspectorSourceId='';panels.importText('workspace',JSON.stringify(old));});assert.equal(await read(()=>api.localAssetSnapshot().assets.filter(a=>a.kind==='knot'&&a.data.source===key(diagram)).length),1,'old backups create the required linked asset');
    assert.equal(await read(()=>[...panels.panels.values()].find(p=>p.definition.id==='knot-info').computation.status),'current');
    await read(()=>{const backup=JSON.parse(panels.exportText('workspace')),a=backup.assets.find(a=>a.kind==='knot');a.data.source='mosaic-diagram:missing';panels.importText('workspace',JSON.stringify(backup));window.recovered=api.localAssetSnapshot().assets.find(a=>a.kind==='knot');window.input=panels.open('knot-input',key(recovered),'side');});assert.equal(await read(()=>api.localAssetSnapshot().diagnostics[key(recovered)].valid),false,'missing optional source survives restore for repair');await read(()=>input.controls.querySelector('[data-topology-detach]').click());assert.equal(await read(()=>get(recovered).data.source),'');assert.equal(await read(()=>get(recovered).data.circles),1,'last valid result survives missing-source restore and detach');
    await client.send('Emulation.setDeviceMetricsOverride',{width:1400,height:900,deviceScaleFactor:1,mobile:false});
    await read(()=>{
      const marks=[1,2,3,4,5,6,7,8];
      const graph=api.createObjectAsset('dual-graph',{data:{genera:[0],legs:[marks],edges:[],decorations:Object.fromEntries(marks.map(i=>[i,String(i)]))}});
      window.divisors=panels.open('dual-graph-divisors',key(graph),'main');
    });
    await waitFor(()=>read(()=>!!divisors.propertyRenderer?.editor.inspectorShadow.querySelector('.dual-graph-degeneration-tile')),15000,'M0,8 boundary divisors');
    const divisorLayout=open=>read(async open=>{
      const root=divisors.propertyRenderer.editor.inspectorShadow;
      const list=root.querySelector('.dual-graph-degeneration-scroll'),options=root.querySelector('.workspace-young-display-options');
      options.open=open;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const scrolls=[],body=divisors.body.getBoundingClientRect();
      for(let node=list;node;node=node.parentElement||node.getRootNode().host){
        const style=getComputedStyle(node);
        if((node.scrollHeight>node.clientHeight+1 && /auto|scroll/.test(style.overflowY)) ||
           (node.scrollWidth>node.clientWidth+1 && /auto|scroll/.test(style.overflowX))) scrolls.push(node.className);
        if(node===divisors.node)break;
      }
      const actions=root.querySelector('.dual-graph-degeneration-actions').getBoundingClientRect();
      const tiles=list.getBoundingClientRect(),menu=options.getBoundingClientRect();
      return {scrolls,height:tiles.height,canvas:body.height,
        visible:actions.top>=body.top && actions.bottom<=tiles.top+1 && menu.top>=tiles.bottom-1 && menu.bottom<=body.bottom+1};
    },open);
    const closed=await divisorLayout(false),open=await divisorLayout(true);
    for(const layout of [closed,open]){
      assert.deepEqual(layout.scrolls,['dual-graph-degeneration-scroll'],'only the M0,8 list scrolls');
      assert(layout.visible && layout.height>=180,JSON.stringify(layout));
    }
    assert.equal(open.canvas,closed.canvas,'options do not extend the canvas');
    assert(open.height<closed.height,'the list makes room for options');
    console.log('PASS topology UI: independent/linked assets, drafts, recognition, displays, divisors and backup');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
if(require.main===module)run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

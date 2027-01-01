'use strict';
const assert=require('node:assert/strict');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate}=require('./math_workspace_drag_regression_test.js');
async function run(){
  const server=await startServer();let session;
  try{
    session=await launchBrowser('http://127.0.0.1:'+server.address().port+'/math_workspace.html');
    const {client}=session,errors=[];
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await client.send('Runtime.enable');client.socket.addEventListener('message',event=>{const message=JSON.parse(String(event.data));if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);});
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(()=>MathWorkspaceLoader.ensure(['mosaic','knot','link']));
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;window.key=a=>a.kind+':'+a.id;
      window.space=api.createObjectAsset('mosaic-space');
      window.first=api.createObjectAsset('mosaic-diagram',{data:{space:key(space)}});
      window.second=api.createObjectAsset('mosaic-diagram',{data:{space:key(space)}});
      window.get=a=>api.localAssetSnapshot().assets.find(b=>key(b)===key(a));
      window.modify=panels.open('mosaic-diagram-input',key(first),'side');
      window.diagram=panels.open('mosaic-view',key(first),'main');
      window.editor=p=>p.activeRenderer?.editor||p.propertyRenderer.editor;
      window.doc=p=>editor(p).environment.document;
      window.native=p=>editor(p).environment.window.MosaicCalculator.__test;
      window.change=(p,id,value)=>{const node=doc(p).getElementById(id);node.value=value;node.dispatchEvent(new Event('change',{bubbles:true}));};
      doc(diagram).getElementById('input-mode').closest('details').open=true;
      window.originalSpace=JSON.stringify(get(space).data);window.originalSecond=JSON.stringify(get(second).data);
    });
    assert.deepEqual(await read(()=>[...doc(diagram).getElementById('input-mode').options].map(option=>option.value)),['draw','tiling','decoration','pick']);
    assert.equal(await read(()=>doc(diagram).getElementById('background-action')),null);
    const menu=id=>read(id=>Array.from(doc(diagram).getElementById(id).options,o=>[o.value,o.text]),id);
    const actions=[['reorder','Reorder strands'],['rotate','Rotate tile'],['randomize','Reconnect strands']];
    assert.deepEqual(await menu('draw-action'),actions);
    assert.deepEqual(await menu('edit-mode'),actions);
    assert(await read(()=>!doc(diagram).querySelector('#draw-style,#draw-layer')&&!modify.controls.querySelector('[data-mosaic-generate]')));
    const modes=()=>read(()=>['draw-action','edit-mode'].map(id=>doc(diagram).getElementById(id).value));
    assert.deepEqual(await modes(),['reorder','rotate']);
    const switchDiagram=type=>read(type=>{
      const select=modify.controls.querySelector('[data-mosaic-diagram-type]');
      select.value=type;select.dispatchEvent(new Event('change',{bubbles:true}));
      return Array.from(doc(diagram).querySelectorAll('[data-mosaic-generate]'),b=>[b.dataset.mosaicGenerate,b.textContent]);
    },type);
    await read(()=>{change(diagram,'draw-action','randomize');change(diagram,'edit-mode','reorder');});
    assert.deepEqual(await switchDiagram('dual'),[['dual-graph','Generate Graph']]);
    assert.deepEqual(await menu('draw-action'),[['edge','Draw edge'],['vertex','Add junctions'],...actions]);
    assert.deepEqual(await modes(),['edge','rotate']);

    // Use the rendered canvas's hit testing to click the center of a real tile.
    const clickTile=async(panel,index,button='left')=>{
      await read(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      const point=await read((name,index)=>{const p=window[name],t=native(p),canvas=doc(p).getElementById('mosaic-canvas');canvas.scrollIntoView({block:'center'});const r=canvas.getBoundingClientRect(),hits=[];for(let y=Math.max(0,r.top)+4;y<Math.min(innerHeight,r.bottom);y+=6)for(let x=Math.max(0,r.left)+4;x<Math.min(innerWidth,r.right);x+=6)if(t.hitTest(x,y,{includeRemoved:true})===index)hits.push({x,y});if(!hits.length)throw new Error('No visible target tile '+index);const mean=k=>hits.reduce((sum,hit)=>sum+hit[k],0)/hits.length;return {x:mean('x'),y:mean('y')};},panel,index);
      await client.send('Input.dispatchMouseEvent',{type:'mousePressed',button,buttons:button==='right'?2:1,clickCount:1,...point});
      await client.send('Input.dispatchMouseEvent',{type:'mouseReleased',button,buttons:0,clickCount:1,...point});
    };
    const click=async point=>{await client.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await client.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});};
    async function checkTileDrops(swatch){
      await read(()=>change(diagram,'input-mode','tiling'));
      await click(await read(selector=>{
        const button=doc(diagram).getElementById('tile-palette').querySelector(selector);
        button.scrollIntoView({block:'center',behavior:'instant'});
        const r=button.getBoundingClientRect();
        return {x:r.left+r.width/2,y:r.top+r.height/2};
      },swatch));
      await clickTile('diagram',12);
      await waitFor(()=>read(()=>get(first).data.tiles.length===1));
      const {from,gap,to,margin}=await read(()=>{
        const r=doc(diagram).getElementById('mosaic-canvas').getBoundingClientRect();
        const {cells}=editor(diagram).objectIO('mosaic-geometry');
        const center=i=>({x:r.left+cells[i][0]*r.width,y:r.top+cells[i][1]*r.height});
        const from=center(12),to=center(13),gap={x:from.x+.51*(to.x-from.x),y:from.y};
        const margin={x:r.left+8,y:from.y},t=native(diagram);
        if(t.hitTest(gap.x,gap.y)!==-1||t.hitTest(gap.x,gap.y,{radiusScale:1})!==13
          ||t.hitTest(margin.x,margin.y,{radiusScale:1})!==-1)throw Error('Expected a narrow gap and a clear canvas margin');
        return {from,gap,to,margin};
      });
      async function drag(start,end){
        const send=(type,point,buttons)=>client.send('Input.dispatchMouseEvent',{type,button:'left',buttons,clickCount:1,...point});
        await send('mousePressed',start,1);
        await send('mouseMoved',end,1);
        await send('mouseReleased',end,0);
      }
      await drag(from,gap);
      await waitFor(()=>read(()=>get(first).data.tiles.some(t=>t.row===3&&t.col===4)),5000,'gap snaps to the nearer hexagon');
      await drag(to,margin);
      await waitFor(()=>read(()=>get(first).data.tiles.length===0),5000,'dropping on the canvas margin deletes the tile');
      await read(()=>change(diagram,'input-mode','draw'));
    }
    await clickTile('diagram',12);
    assert.deepEqual(await read(()=>get(first).data.tiles),[],'Draw edge does not add a vertex on left click');
    await clickTile('diagram',12,'right');
    await waitFor(()=>read(()=>get(first).data.tiles[0]?.tile.type==='vertex'));
    await clickTile('diagram',12,'right');
    await waitFor(()=>read(()=>get(first).data.tiles.length===0));
    await checkTileDrops('[data-palette-id="vertex-free"]');
    await read(()=>change(diagram,'draw-action','vertex'));
    assert.deepEqual(await switchDiagram('link'),[['knot','Generate Knot / Link']]);
    assert.deepEqual(await modes(),['reorder','rotate']);
    assert.deepEqual(await menu('draw-action'),actions);
    await checkTileDrops('[title="E-SE"]');
    await read(()=>api.updateObjectAsset(first,{data:{...get(first).data,tiles:[{row:3,col:3,tile:[[0,3]]}]}}));
    await waitFor(()=>read(()=>get(first).data.tiles.length===1));
    assert.equal(await read(()=>JSON.stringify(get(space).data)),await read(()=>originalSpace));
    assert.equal(await read(()=>JSON.stringify(get(second).data)),await read(()=>originalSecond));
    await read(()=>change(diagram,'grid-rows','7'));
    assert.equal(await read(()=>native(diagram).state.rows),5,'disabled background controls cannot alter a diagram editor');
    await read(()=>{
      window.stats=panels.open('mosaic-statistics',key(first),'side');
      window.diagramStats=panels.open('mosaic-diagram-statistics',key(first),'side');
      window.statsSignature=stats.computation.signature;
      window.savedFirst=JSON.stringify(get(first).data);
      window.background=panels.open('mosaic-view',key(space),'main');
    });
    assert.equal(await read(()=>stats.computation.refs.asset),await read(()=>key(space)),'legacy diagram-bound background properties resolve to Space');
    assert.deepEqual(await read(()=>[...doc(background).getElementById('background-action').options].map(option=>option.value)),['tile','boundary','glue-boundary','reverse-glue']);
    assert.equal(await read(()=>!!doc(background).getElementById('background-metric-toggle')),false,'metric selector is absent from the space canvas');
    await read(()=>{window.metricPanel=panels.open('mosaic-metric',key(first),'side');window.coverPanel=panels.open('mosaic-poincare',key(first),'side');});
    assert.equal(await read(()=>metricPanel.computation.refs.asset),await read(()=>key(space)),'hyperbolic metric binds to shared Space');
    assert.equal(await read(()=>doc(metricPanel).getElementById('background-metric-toggle').isConnected),true);
    assert.deepEqual(await read(()=>[...doc(metricPanel).getElementById('background-metric-toggle').options].map(o=>o.value)),['flat','hyperbolic']);
    await waitFor(()=>read(()=>editor(coverPanel).objectIO('mosaic-ball').ready));
    assert.equal(await read(()=>editor(coverPanel).objectIO('mosaic-ball').space),'hemisphere');
    await read(()=>change(coverPanel,'cover-picture','conformal'));
    assert.equal(await read(()=>editor(coverPanel).objectIO('mosaic-ball').space),'disc');
    assert.equal(await read(()=>get(first).data.backgroundMetric),undefined,'Diagram record does not absorb the shared geometry');
    assert.equal(await read(()=>get(space).data.backgroundMetric),'flat');
    await read(()=>api.updateObjectAsset(space,{data:{...get(space).data,rows:6}}));
    await waitFor(()=>read(()=>editor(coverPanel).objectIO('mosaic-ball').ready));
    assert.equal(await read(()=>editor(coverPanel).objectIO('mosaic-ball').space),'hemisphere','New surface starts in its base picture');
    assert.equal(await read(()=>get(space).data.backgroundMetric),'flat');
    await read(()=>{panels.move(coverPanel,'hidden');panels.move(metricPanel,'hidden');api.updateObjectAsset(space,{data:{...get(space).data,rows:5}});});
    assert(!await read(()=>doc(background).querySelector('.workspace-native-surface .canvas-toolbar')));
    assert.equal(await read(()=>native(background).state.inputMode),'background');
    await clickTile('background',12);
    await waitFor(()=>read(()=>get(space).data.removedTiles.length===1));
    assert(await read(()=>modify.inputIssues.length>0),'occupied removed tiles suspend the diagram');
    assert.equal(await read(()=>JSON.stringify(get(first).data)),await read(()=>savedFirst));
    assert.equal(await read(()=>JSON.stringify(get(second).data)),await read(()=>originalSecond));
    assert.equal(await read(()=>diagramStats.computation.status),'invalid');
    assert.equal(await read(()=>stats.computation.status),'current','background properties remain usable when decorations are incompatible');
    await clickTile('background',12);
    await waitFor(()=>read(()=>get(space).data.removedTiles.length===0));
    assert.equal(await read(()=>modify.inputIssues.length),0);
    assert.equal(await read(()=>get(first).data.tiles.length),1,'recovering the tile restores the drawing');
    const edgePoints=await read(()=>{
      const canvas=doc(background).getElementById('mosaic-canvas');canvas.scrollIntoView({block:'center'});
      const {cells}=editor(background).objectIO('mosaic-geometry'),r=canvas.getBoundingClientRect(),a=cells[12];
      const b=cells[13];
      return [0.45,0.5,0.55].map(t=>({x:r.left+(a[0]+(b[0]-a[0])*t)*r.width,y:r.top+a[1]*r.height}));
    });
    await read(()=>change(background,'background-action','boundary'));
    await click(edgePoints[1]);await waitFor(()=>read(()=>get(space).data.cutEdges.length===1));
    await click(edgePoints[1]);await waitFor(()=>read(()=>get(space).data.cutEdges.length===0));
    await click(edgePoints[1]);await waitFor(()=>read(()=>get(space).data.cutEdges.length===1));
    await read(()=>{change(background,'background-action','glue-boundary');const multi=doc(background).getElementById('background-multi-edges');if(multi.checked)multi.click();});
    await click(edgePoints[0]);await click(edgePoints[2]);
    await waitFor(()=>read(()=>get(space).data.gluedEdges.length===1));
    assert.equal(await read(()=>JSON.stringify(get(first).data)),await read(()=>savedFirst),'cutting and gluing shared boundaries preserves decoration records');
    assert.equal(await read(()=>JSON.stringify(get(second).data)),await read(()=>originalSecond));
    await read(()=>{
      const form=panels.open('mosaic-space-input',key(space),'side');
      const preset=form.controls.querySelector('[data-mosaic-preset]');
      preset.value='genus2';preset.dispatchEvent(new Event('change',{bubbles:true}));
      window.h=panels.open('mosaic-homology',key(first),'side');
      doc(h).getElementById('compute-homology').click();
    });
    await waitFor(()=>read(()=>editor(h).objectIO('mosaic-loops').count===4));
    assert(await read(()=>h.spaceSession===background.spaceSession && native(h).loopView===native(background).loopView));
    assert.equal(await read(()=>JSON.stringify(get(first).data)),await read(()=>savedFirst));
    assert.equal(await read(()=>JSON.stringify(get(second).data)),await read(()=>originalSecond));
    await read(()=>{panels.move(h,'hidden');api.updateObjectAsset(space,{data:JSON.parse(originalSpace)});});
    assert(await read(()=>!native(background).loopView.analysis));
    await read(()=>{window.statsSignature=stats.computation.signature;api.updateObjectAsset(first,{data:{...get(first).data,tiles:[]}});});
    assert.equal(await read(()=>stats.computation.signature),await read(()=>statsSignature),'decoration changes do not invalidate background computations');
    const extra=await read(()=>MathWorkspaceMosaic.propertyPanels.filter(p=>p.label.includes('experimental')).map(def=>{
      const p=panels.open(def.id,key(space),'side');const result={id:def.id,mounted:!!p.propertyRenderer,status:p.computation.status,source:p.computation.refs.asset};panels.move(p,'hidden');return result;
    }));
    const spaceKey=await read(()=>key(space));
    assert(extra.every(p=>p.mounted&&p.status==='current'&&p.source===spaceKey),'experimental panels bind directly to Space: '+JSON.stringify(extra));
    await read(()=>{
      const backup=JSON.parse(panels.exportText('workspace'));
      backup.panels.find(panel=>panel.type==='mosaic-statistics').computation.refs.asset=key(first);
      window.beforeRestore=JSON.stringify(api.localAssetSnapshot().assets.map(asset=>[key(asset),asset.data]));
      backup.assets.find(a=>key(a)===key(first)).data.pieces=[{row:3,col:3}];
      backup.panels.push({id:'obsolete',type:'mosaic-wander'});
      backup.workspace.tabs.push('obsolete');
      const result=panels.importText('workspace',JSON.stringify(backup));
      if(!result.importNote?.includes('omitted'))throw Error('Missing import note');
    });
    assert.equal(await read(()=>[...panels.panels.values()].find(panel=>panel.definition.id==='mosaic-statistics').computation.refs.asset),spaceKey,'legacy background bindings migrate on restore');
    assert.equal(await read(()=>JSON.stringify(api.localAssetSnapshot().assets.map(asset=>[key(asset),asset.data]))),await read(()=>beforeRestore),'legacy panel migration preserves source records');
    assert.deepEqual(errors,[]);
    console.log('PASS Mosaic drawing ownership, shared space edits, local disk metric and legacy backup migration');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
if(require.main===module)run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

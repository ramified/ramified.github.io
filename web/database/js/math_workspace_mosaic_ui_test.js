'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate,mouse,delay}=require('./math_workspace_drag_regression_test.js');
async function checkPresets(client,read){
  await read(()=>{
    window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;window.key=a=>a.kind+':'+a.id;
    window.get=a=>api.localAssetSnapshot().assets.find(b=>key(b)===key(a));
    window.change=(node,value)=>{node.value=value;node.dispatchEvent(new Event('change',{bubbles:true}));};
    window.bound=(type,asset)=>[...panels.panels.values()].find(p=>p.definition.id===type&&(p.computation?.refs.asset||p.assetKey)===key(asset));
    window.buttonPoint=(node,block='center')=>{
      node.scrollIntoView({block,behavior:'instant'});
      const r=node.getBoundingClientRect();
      if(!r.width||!r.height)throw new Error('Hidden control '+node.id);
      return [r.left+r.width/2,r.top+r.height/2];
    };
    api.openCanvas('assets');
  });
  const click=async point=>{
    await mouse(client,'mouseMoved',...point,0);
    await mouse(client,'mousePressed',...point,1);
    await mouse(client,'mouseReleased',...point,0);
  };
  await waitFor(()=>read(()=>!!document.querySelector('[data-assets-create]')));
  await click(await read(()=>buttonPoint(document.querySelector('[data-assets-create]'))));
  await click(await read(()=>buttonPoint(document.querySelector('[data-create-kind="mosaic-diagram"]'))));
  await waitFor(()=>read(()=>api.localAssetSnapshot().assets.some(a=>a.kind==='mosaic-diagram')),20000,'New Mosaic Diagram');
  assert.deepEqual(await read(()=>{
    window.d=api.localAssetSnapshot().assets.find(a=>a.kind==='mosaic-diagram');
    window.form=bound('mosaic-diagram-input',d);window.board=bound('mosaic-view',d);
    window.menu=form.controls.querySelector('[data-mosaic-preset]');
    return [form.location,board.location,!!form.activeRenderer,menu.options.length,menu.value];
  }),['side','main',false,6,'']);
  await waitFor(()=>read(()=>!!board.propertyRenderer),20000,'New diagram board');
  const presets=await read(()=>MathWorkspaceTopology.presets.knot.filter(p=>p.tiles));
  assert.deepEqual(await read(()=>Array.from(menu.options,o=>[o.value,o.text])),[['','Choose a preset…'],...presets.map(p=>[p.id,p.label])]);
  const originalSpace=await read(()=>d.data.space);
  for(const {id,tiles,data} of presets){
    await read(id=>change(menu,id),id);
    assert.deepEqual(await read(()=>[menu.value,get(d).data.space,get(d).data.diagramType,get(d).data.tiles]),[id,originalSpace,'link',tiles]);
    await click(await read(()=>buttonPoint(board.propertyRenderer.editor.shadow.querySelector('[data-mosaic-generate="knot"]'))));
    assert.deepEqual(await read(()=>{
      const k=api.localAssetSnapshot().assets.find(a=>a.data.source===key(d)&&a.kind==='knot');
      window.generated=k;
      return MathWorkspaceTopology.definition('knot',k.data);
    }),data,id);
    assert.deepEqual(await read(()=>[form.location,board.location,!!board.node.closest('.workspace-canvas-pane-slot'),
      bound('knot-info',generated)?.location,!!bound('knot-input',generated),!!bound('knot-view',generated)]),['side','main',true,'side',false,false]);
  }
  await read(()=>{panels.move(board,'hidden');window.kForm=panels.open('knot-input',key(generated),'side');});
  await click(await read(()=>buttonPoint([...kForm.controls.querySelectorAll('button')].find(b=>b.textContent==='Edit source'))));
  assert.deepEqual(await read(()=>[form.location,board.location,!!board.node.closest('.workspace-canvas-pane-slot')]),['side','main',true]);
  await click(await read(()=>buttonPoint(board.propertyRenderer.editor.shadow.getElementById('clear-board'))));
  await waitFor(()=>read(()=>!get(d).data.tiles.length));
  assert.equal(await read(()=>menu.selectedOptions[0].text),'Choose a preset…');
  await read(()=>{
    const square=api.createObjectAsset('mosaic-space',{data:{lattice:'square'}});
    window.squareDiagram=api.createObjectAsset('mosaic-diagram',{data:{space:key(square),diagramType:'dual',tiles:[{row:2,col:2,tile:[[0,2]]}]}});
    window.squareBefore=get(squareDiagram).data;
    window.squareForm=panels.open('mosaic-diagram-input',key(squareDiagram),'side');
    change(squareForm.controls.querySelector('[data-mosaic-preset]'),'trefoil');
  });
  assert.equal(await read(()=>squareForm.message.textContent),'This preset needs a hexagonal space of at least 5 × 5.');
  assert.deepEqual(await read(()=>get(squareDiagram).data),await read(()=>squareBefore));
}
async function checkLayout(client,read,settle){
  for(const [width,height] of [[1280,720],[390,740]]){
    await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    for(const mode of ['draw','pick','decoration','tiling']){
      await read(mode=>{
        const type=modify.controls.querySelector('[data-mosaic-diagram-type]');
        if(mode==='decoration')change(type,'dual');
        if(mode==='tiling')change(type,'link');
        change(control('input-mode'),mode);
      },mode);
      assert.equal(await read(()=>control('input-mode').value),mode);
      await settle();
      assert(await read(width=>{
        const b=generateButton().getBoundingClientRect(),clear=control('clear-board').getBoundingClientRect();
        return b.width>0&&b.height>0&&(width===390?b.top>=clear.bottom&&Math.abs(b.right-clear.right)<1:b.left>clear.right&&Math.abs(b.top-clear.top)<1);
      },width),'Generate fits after Clear at '+width);
      const problems=await read(()=>{
        const errors=[],board=control('mosaic-canvas').closest('.workspace-native-surface');
        for(const area of [modify.controls,board]){
          const bounds=area.getBoundingClientRect();
          const nodes=[...area.querySelectorAll('summary,select,button,input,#status-line,#mosaic-canvas,.input-label')].filter(n=>n.getClientRects().length);
          if(!nodes.length)errors.push('empty '+area.className);
          for(const [i,node] of nodes.entries()){
            const r=node.getBoundingClientRect(),label=node.id||node.outerHTML.slice(0,60);
            if(r.left<bounds.left-1||r.right>bounds.right+1||r.bottom>bounds.bottom+1)errors.push('overflow '+label);
            for(const other of nodes.slice(i+1)){
              const b=other.getBoundingClientRect();
              if(r.left<b.right-.5&&r.right>b.left+.5&&r.top<b.bottom-.5&&r.bottom>b.top+.5)errors.push(label+' overlaps '+(other.id||other.outerHTML.slice(0,60)));
            }
          }
        }
        return errors;
      });
      assert.deepEqual(problems,[],width+' × '+height+' '+mode+' '+problems.join(', '));
    }
  }
  await client.send('Emulation.clearDeviceMetricsOverride');
  await settle();
}
async function checkDrawing(client,read){
  const pathRC=[[1,3],[2,2],[3,3],[3,4],[2,3],[2,2],[3,2],[3,3],[2,3],[1,3]];
  await read(()=>{
    window.drawSpace=api.createObjectAsset('mosaic-space',{data:{rows:5,cols:5,lattice:'hexagonal',removedTiles:[{row:5,col:5}]}});
    window.diagram=api.createObjectAsset('mosaic-diagram',{data:{space:key(drawSpace)}});
    window.modify=panels.open('mosaic-diagram-input',key(diagram),'side');
    window.big=panels.open('mosaic-view',key(diagram),'main');
    window.control=id=>big.propertyRenderer.editor.shadow.getElementById(id);
    window.tools=()=>control('input-mode').closest('details');
    window.generateButton=()=>big.propertyRenderer.editor.shadow.querySelector('[data-mosaic-generate]');
    window.generateState=()=>[generateButton().getAttribute('aria-disabled'),generateButton().nextElementSibling.textContent];
    window.pictureSize=()=>{const r=control('mosaic-canvas').getBoundingClientRect();return [r.width,r.height];};
    window.knotResult=()=>api.localAssetSnapshot().assets.find(a=>a.kind==='knot'&&a.data.source===key(diagram));
    window.boardTiles=editor=>editor.objectIO('mosaic-payload').tiles.filter(t=>t.tile?.length).map(t=>[t.row,t.col,t.tile]);
  });
  const settle=()=>read(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  const canvasPoints=async(cells,edge=null,space=false)=>{
    await settle();
    return read((cells,edge,space)=>{
      const editor=(space?spaceView:big).propertyRenderer.editor;
      const g=MathWorkspaceNativeEditors.decodeState(editor.capture().model).geometry;
      const board=editor.shadow.getElementById('mosaic-canvas');
      board.scrollIntoView({block:'center',behavior:'instant'});
      const rect=board.getBoundingClientRect();
      if(!rect.width||!rect.height)throw new Error('Hidden Mosaic canvas');
      const points=cells.map(([r,c])=>g.cells[(r-1)*5+c-1]);
      if(edge!==null){
        const {x,y}=points[0],angle=edge*Math.PI/3,radius=g.radius*(edge<0 ? .03 : .7);
        points.unshift({x:x+radius*Math.cos(angle),y:y+radius*Math.sin(angle)});
      }
      return points.map(p=>[rect.left+p.x*rect.width/g.width,rect.top+p.y*rect.height/g.height]);
    },cells,edge,space);
  };
  const gesture=async(points,steps=6)=>{
    const [start,...rest]=points;
    await mouse(client,'mouseMoved',...start,0);
    await mouse(client,'mousePressed',...start,1);
    let last=start;
    for(const point of rest){
      for(let i=1;i<=steps;i++)await mouse(client,'mouseMoved',...point.map((v,k)=>last[k]+(v-last[k])*i/steps),1);
      last=point;
    }
    await mouse(client,'mouseReleased',...last,0);
    await delay(30);
  };
  const generate=async()=>gesture([await read(()=>buttonPoint(generateButton()))]);
  const clear=async()=>{
    await gesture([await read(()=>buttonPoint(control('clear-board')))]);
    assert.deepEqual(await read(()=>[get(diagram).data.tiles,boardTiles(big.propertyRenderer.editor)]),[[],[]]);
    assert(await read(()=>big.propertyRenderer.editor.objectIO('mosaic-payload').removedTiles.some(t=>t.row===5&&t.col===5)));
    assert.deepEqual(await read(()=>get(drawSpace).data.removedTiles),[{row:5,col:5}]);
  };
  await settle();
  assert(await read(()=>!tools().open&&tools().querySelector('summary').textContent==='Drawing tools'&&
    control('status-line').getClientRects().length&&!control('info-line')&&
    control('clear-board').getBoundingClientRect().top>=control('mosaic-canvas').getBoundingClientRect().bottom-1));
  assert.deepEqual(await read(()=>generateState()),['true','']);
  await generate();
  assert.deepEqual(await read(()=>generateState()),['true','The Mosaic Diagram has no closed knot or link.']);
  await gesture(await canvasPoints(pathRC.slice(0,4),0));
  assert.deepEqual(await read(()=>generateState()),['true','']);
  assert.equal(await read(()=>control('status-line').textContent),'2 open ends');
  await generate();
  assert.deepEqual(await read(()=>generateState()),['true','The knot diagram must be closed with matching endpoints.']);
  await clear();
  for(const edge of [-1,0,1,2,3,4,5]){
    await gesture(await canvasPoints(pathRC,edge),edge===2 ? 1 : 6);
    assert.deepEqual(await read(()=>get(diagram).data.tiles.map(t=>[t.row,t.col])),[[1,3],[2,2],[2,3],[3,2],[3,3],[3,4]],'start '+edge);
    assert.deepEqual(await read(()=>boardTiles(big.propertyRenderer.editor)),await read(()=>get(diagram).data.tiles.map(t=>[t.row,t.col,t.tile])));
    assert.equal(await read(()=>control('status-line').textContent),'1 cycle');
    assert.deepEqual(await read(()=>generateState()),['false','']);
    if(edge>=0)assert(await read(()=>api.localAssetSnapshot().diagnostics[key(knotResult())].valid),'linked knot follows the stroke');
    await generate();
    assert.deepEqual(await read(()=>{
      const k=knotResult(),info=MathWorkspaceTopology.knotInfo(k.data);
      return [info.componentCount,info.crossingCount,modify.message.dataset.state];
    }),[1,3,'']);
    if(edge===-1){
      await read(()=>panels.move(bound('knot-info',knotResult()),'hidden'));
      await generate();
    }
    assert.deepEqual(await read(()=>[api.localAssetSnapshot().assets.filter(a=>a.kind==='knot'&&a.data.source===key(diagram)).length,
      bound('knot-info',knotResult()).location,modify.location,big.location,!!big.node.closest('.workspace-canvas-pane-slot')]),[1,'side','side','main',true]);
    await clear();
    assert.equal(await read(()=>api.localAssetSnapshot().diagnostics[key(knotResult())].valid),false,'Clear invalidates the linked knot');
  }
  await read(()=>change(modify.controls.querySelector('[data-mosaic-preset]'),'trefoil'));
  const tiles=()=>read(()=>get(diagram).data.tiles);
  const original=await tiles(),flipped=structuredClone(original);
  flipped.find(t=>t.row===3&&t.col===3).tile.reverse();
  const [cx,cy]=(await canvasPoints([[3,3]]))[0].map(Math.round);
  const edits=()=>read(()=>big.propertyRenderer.editor.environment.window.MosaicCalculator.__test.state.edits);
  const beforeClick=await edits();
  await mouse(client,'mousePressed',cx,cy,1);
  assert.equal(await read(()=>boardTiles(big.propertyRenderer.editor).find(([r,c])=>r===3&&c===3)[2].length),2,'press preserves both strands');
  await mouse(client,'mouseReleased',cx,cy,0);
  await waitFor(()=>read(()=>bound('knot-info',knotResult()).computation.result?.identification==='unknot (0_1)'),3000,'click changes the linked name');
  assert.deepEqual(await tiles(),flipped);
  assert.equal(await edits(),beforeClick+1);
  await gesture([[cx,cy],[cx+6,cy+8]]);
  assert.deepEqual(await tiles(),original,'10 px is still a click');
  await gesture([[cx,cy],[cx+11,cy],[cx,cy]]);
  assert.deepEqual(await tiles(),original,'returning after a drag is not a click');
  for(const type of ['mousePressed','mouseReleased'])await client.send('Input.dispatchMouseEvent',{type,button:'right',buttons:type==='mousePressed'?2:0,x:cx,y:cy,clickCount:1});
  await waitFor(()=>read(()=>bound('knot-info',knotResult()).computation.result?.identification==='unknot (0_1)'),3000,'right click changes the linked name');
  assert.deepEqual(await tiles(),flipped);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await waitFor(()=>read(()=>bound('knot-info',knotResult()).computation.result?.identification==='trefoil knot (3_1)'),3000,'touch reorders');
  assert.deepEqual(await tiles(),original);
  await read(()=>change(control('draw-action'),'randomize'));
  await gesture(await canvasPoints([[2,2]]));
  assert.deepEqual(await tiles(),original,'a single pair cannot reconnect');
  for(const count of [2,3]){
    if(count===3)await read(()=>{
      const tiles=[[3,3,[[3,0],[4,1],[5,2]]],[3,4,[[3,2]]],[4,3,[[4,5]]],[4,2,[[5,4]]],
        [3,2,[[0,1]]],[2,2,[[1,0]]],[2,3,[[2,3]]]].map(([row,col,tile])=>({row,col,tile}));
      api.updateObjectAsset(diagram,{data:{...get(diagram).data,tiles}});
    });
    const center=await canvasPoints([[3,3]]),pairs=async()=>(await tiles()).find(t=>t.row===3&&t.col===3).tile;
    const pairing=tile=>tile.map(pair=>pair.slice().sort().join('-')).sort();
    let previous=await pairs();
    assert.equal(previous.length,count);
    for(let i=0;i<40;i++){
      await gesture(center);
      const next=await pairs();
      assert.notDeepEqual(pairing(next),pairing(previous));
      assert.deepEqual(next.flat().sort(),previous.flat().sort());
      assert.equal(await read(()=>generateButton().getAttribute('aria-disabled')),'false','still closed');
      previous=next;
    }
  }
  await clear();
  await gesture(await canvasPoints(pathRC,3));
  assert.equal(await read(()=>get(diagram).data.tiles.length),6,'dragging still draws with Reconnect selected');
  await clear();
  const size=await read(()=>pictureSize());
  await gesture([await read(()=>buttonPoint(tools().querySelector('summary')))]);
  await settle();
  assert(await read(()=>tools().open&&!control('diagram-type-row').getClientRects().length));
  assert.deepEqual(await read(()=>pictureSize()),size,'the panel grows below the canvas');
  await checkLayout(client,read,settle);
  assert(await read(()=>new Set([...control('tile-palette').children].map(b=>b.getBoundingClientRect().top)).size<=2),'wide palette fits two rows');
  const [start,tile]=await read(()=>{
    const crossing=[...control('tile-palette').querySelectorAll('[data-tile]')].find(button=>{
      const pairs=JSON.parse(button.dataset.tile);
      return pairs.length===2&&pairs.every(([a,b])=>Math.abs(a-b)===3);
    });
    return [buttonPoint(crossing,'end'),JSON.parse(crossing.dataset.tile)];
  });
  const [target,next]=await canvasPoints([[3,3],[3,4]]);
  await gesture([start,target]);
  assert.deepEqual(await read(()=>boardTiles(big.propertyRenderer.editor)),[[3,3,tile]]);
  await gesture([target]);
  const rotated=tile.map(pair=>pair.map(d=>(d+1)%6));
  assert.deepEqual(await read(()=>get(diagram).data.tiles[0].tile),rotated);
  await gesture([target,next]);
  assert.deepEqual(await read(()=>boardTiles(big.propertyRenderer.editor)),[[3,4,rotated]]);
  await gesture([target]);
  assert.deepEqual(await read(()=>boardTiles(big.propertyRenderer.editor)),[[3,3,tile],[3,4,rotated]],'selected tile remains available');
  for(const type of ['mousePressed','mouseReleased'])await client.send('Input.dispatchMouseEvent',{type,button:'right',buttons:type==='mousePressed'?2:0,x:next[0],y:next[1],clickCount:1});
  await waitFor(()=>read(()=>JSON.stringify(get(diagram).data.tiles[1].tile)===JSON.stringify(get(diagram).data.tiles[0].tile)),3000,'right-click reverses rotation');
  await clear();
  assert.equal(await read(()=>control('input-mode').value),'tiling');
  await read(()=>{
    change(control('edit-mode'),'reorder');
    api.updateObjectAsset(diagram,{data:{...get(diagram).data,tiles:[{row:1,col:1,tile:[[0,3]]}]}});
  });
  const toolsState=()=>read(()=>[control('input-mode').value,control('edit-mode').value,control('tile-palette').querySelector('.active')?.dataset.tile]);
  const expected=['tiling','reorder',JSON.stringify(tile)];
  assert.deepEqual(await toolsState(),expected,'outside edit preserves tool settings');
  for(const format of ['checkpoint','backup']){
    await read(async format=>{
      const saved=format==='checkpoint'?MathWorkspaceTutorialAPI.captureWorkspace():panels.exportText('workspace');
      change(control('input-mode'),'draw');
      if(format==='checkpoint')await MathWorkspaceTutorialAPI.restoreWorkspace(saved);
      else await panels.importText('workspace',saved);
      window.big=bound('mosaic-view',diagram);window.modify=bound('mosaic-diagram-input',diagram);
    },format);
    await settle();
    assert.deepEqual(await toolsState(),expected,format+' restores the mode, action and selected tile');
    assert.deepEqual(await read(()=>boardTiles(big.propertyRenderer.editor)),[[1,1,[[0,3]]]]);
  }
  await read(()=>control('mosaic-canvas').scrollIntoView({block:'center',behavior:'instant'}));
  const [[x,y]]=await canvasPoints([[3,3]]);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await waitFor(()=>read(()=>get(diagram).data.tiles.length===2),3000,'touch places the restored selection');
  assert.deepEqual(await read(()=>get(diagram).data.tiles[1].tile),tile);
  await clear();
  await read(()=>{panels.move(modify,'hidden');});
  assert.equal(await read(()=>control('input-mode').value),'tiling','closing Modify leaves the tool alone');
  await read(()=>change(control('input-mode'),'draw'));
  await gesture(await canvasPoints(pathRC,3));
  assert.equal(await read(()=>get(diagram).data.tiles.length),6,'Draw without Modify');
  await read(()=>{window.spaceView=panels.open('mosaic-view',key(drawSpace),'main');});
  assert(await read(()=>!spaceView.propertyRenderer.editor.shadow.querySelector('.workspace-display-row,[data-mosaic-generate]')));
  const before=await read(()=>get(drawSpace).data);
  await gesture(await canvasPoints(pathRC,3,true));
  assert.deepEqual(await read(()=>get(drawSpace).data),before);
  assert.deepEqual(await read(()=>spaceView.propertyRenderer.editor.objectIO('mosaic-payload').removedTiles.map(({row,col})=>({row,col}))),before.removedTiles);
  assert.deepEqual(await read(()=>boardTiles(spaceView.propertyRenderer.editor)),[],'Dragging across a space cannot draw diagram tiles');
}
async function checkSpace(client,read){
  await client.send('Emulation.setDeviceMetricsOverride',{width:1400,height:900,deviceScaleFactor:1,mobile:false});
  await read(()=>{
    window.s=api.createObjectAsset('mosaic-space');
    window.h=panels.open('mosaic-homology',key(s),'main');
    window.canvasPanel=bound('mosaic-view',s);
    window.spaceEditor=canvasPanel.propertyRenderer.editor;
    window.spaceControl=id=>spaceEditor.environment.document.getElementById(id);
    window.tool=(panel,id)=>panel.propertyRenderer.editor.environment.document.getElementById(id);
    window.loopInfo=()=>h.propertyRenderer.editor.objectIO('mosaic-loops');
    window.clickAction=()=>spaceControl('background-action');
    window.sForm=panels.open('mosaic-space-input',key(s),'side');
  });
  assert.deepEqual(await read(()=>[canvasPanel.location,h.location,!!tool(h,'mosaic-canvas'),!!sForm.activeRenderer,
    !!sForm.node.querySelector('canvas'),clickAction().value]),['main','side',false,false,false,'loops']);
  const groups=await read(()=>{
    window.spaceMenu=sForm.controls.querySelector('[data-mosaic-preset]');
    if(spaceMenu.options[0].text!=='Choose a preset…'||spaceMenu.value)throw Error('Missing preset prompt');
    return Array.from(spaceMenu.querySelectorAll('optgroup'),g=>[g.label,...Array.from(g.children,o=>o.text)]);
  });
  assert.deepEqual(groups,[['Closed','Sphere','Torus','Klein bottle','Projective plane','Genus 2','Genus 2 (hexagonal)','Cube 2 × 2 × 2','Cube 3 × 3 × 3'],
    ['With boundary','Annulus','Möbius strip','Torus with a hole','Ramified cover']]);
  await read(()=>change(spaceMenu,'genus2'));
  assert.deepEqual(await read(()=>[spaceMenu.value,spaceEditor.objectIO('mosaic-surface').genus]),['genus2',2]);
  await read(()=>change(spaceMenu,'torus'));
  assert.deepEqual(await read(()=>[spaceMenu.value,spaceEditor.objectIO('mosaic-surface').genus]),['torus',1]);
  await read(()=>change(sForm.controls.querySelector('[data-mosaic-field="lattice"]'),'hexagonal'));
  assert.equal(await read(()=>spaceMenu.value),'');
  await read(()=>change(sForm.controls.querySelector('[data-mosaic-field="lattice"]'),'square'));
  await waitFor(()=>read(()=>spaceEditor.objectIO('mosaic-surface').lattice==='square'));
  const point=async(x,y)=>read(async(x,y)=>{
    const board=spaceControl('mosaic-canvas');
    board.scrollIntoView({block:'center',behavior:'instant'});
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const r=board.getBoundingClientRect(),g=spaceEditor.objectIO('mosaic-geometry');
    return [r.left+r.width*(g.cells[0][0]+(2*x-1)*g.radius),r.top+r.height*(g.cells[0][1]+(2*y-1)*g.radius)];
  },x,y);
  const stroke=async(a,b=a,held=false)=>{
    await mouse(client,'mouseMoved',...a,0);
    await mouse(client,'mousePressed',...a,1);
    if(held)assert(await read(()=>!!canvasPanel.spaceSession.loops.drag?.curve));
    if(a!==b)await mouse(client,'mouseMoved',...b,1);
    await mouse(client,'mouseReleased',...b,0);
  };
  const button=async(name,id)=>stroke(await read((name,id)=>buttonPoint(name?tool(window[name],id):spaceControl(id)),name,id));
  await read(()=>{
    change(clickAction(),'glue-boundary');
    change(spaceControl('background-chain-length'),'5');
  });
  await stroke(await point(.02,4.5));
  await button('','background-begin-second-chain');
  await stroke(await point(4.98,.5));
  await button('','background-begin-second-chain');
  await waitFor(()=>read(()=>get(s).data.gluedEdges.length===5),3000,'real side clicks glue the annulus');
  await read(()=>panels.move(canvasPanel,'hidden'));
  await read(()=>panels.refresh());
  assert(await read(()=>canvasPanel.closed),'refresh leaves the board closed');
  await button('h','draw-homology-loop');
  assert(await read(()=>!canvasPanel.closed&&clickAction().value==='loops'));
  await stroke(await point(.2,1.5),await point(5.2,1.5));
  assert(await read(()=>!loopInfo().classText && !tool(h,'homology-class').textContent));
  const drawn=await read(()=>canvasPanel.spaceSession.loops.drawn.p);
  await button('h','compute-homology');
  await waitFor(()=>read(()=>loopInfo().count===1 && loopInfo().classText==='a₁'),15000,'annulus homology');
  assert.deepEqual(await read(()=>canvasPanel.spaceSession.loops.drawn.p),drawn,'computing keeps the drawing');
  await stroke(await point(.6,1.5),await point(.6,.9),true);
  await waitFor(()=>read(()=>loopInfo().still));
  const classText=await read(()=>loopInfo().classText);
  await read(()=>{
    api.openCanvas('assets');
    window.b=panels.open('mosaic-poincare','', 'main',{refs:{asset:key(s)}});
  });
  assert.deepEqual(await read(()=>[b.location,!!tool(b,'mosaic-canvas'),canvasPanel.node.hidden,h.closed,clickAction().value]),
    ['side',false,false,false,'billiard']);
  await stroke(await point(.6,1.5));
  await stroke(await point(2.5,2));
  assert.equal(await read(()=>loopInfo().classText),classText);
  assert(await read(()=>spaceEditor.objectIO('mosaic-ball').aimed&&!canvasPanel.spaceSession.loops.drag));
  await button('b','cover-play');
  await waitFor(()=>read(()=>canvasPanel.spaceSession.ball.playing&&canvasPanel.spaceSession.ball.trail.length>2));
    await read(()=>{
      panels.move(b,'main');
      panels.move(b,'side');
      window.beforeMove=canvasPanel.spaceSession.ball.local;
    });
    await waitFor(()=>read(()=>canvasPanel.spaceSession.ball.playing&&
      canvasPanel.spaceSession.ball.local.x!==beforeMove.x),3000,'play continues across columns');
    await read(async()=>{
      const backup=JSON.parse(panels.exportText('workspace'));
      const legacy=backup.panels.find(p=>p.id===b.id);
      legacy.type='mosaic-billiards';
      const ui=legacy.renderers.find(r=>r.role==='property').snapshot.ui;
      ui.controls=ui.controls.filter(c=>c.id!=='cover-motion');
      canvasPanel.spaceSession.resetLoops();
      await panels.importText('workspace',JSON.stringify(backup));
      window.canvasPanel=bound('mosaic-view',s);
      window.spaceEditor=canvasPanel.propertyRenderer.editor;
      window.h=bound('mosaic-homology',s);
      window.b=bound('mosaic-poincare',s);
    });
    await waitFor(()=>read(()=>canvasPanel.spaceSession.ball?.playing&&tool(b,'cover-play').textContent==='Pause'),
      5000,'one playing ball after restore');
    assert.equal(await read(()=>canvasPanel.spaceSession.motion),'board','a legacy Billiards ball stays on the board');
    assert.equal(await read(()=>loopInfo().classText),classText,'backup restores a drawn loop');
    assert(await read(()=>loopInfo().relaxed && loopInfo().count===1));
    await button('h','relax-homology-cords');
    assert.deepEqual(await read(()=>canvasPanel.spaceSession.loops.drawn.p),drawn);
  await button('b','cover-play');
  await read(()=>change(clickAction(),'loops'));
  const ball=await read(()=>canvasPanel.spaceSession.ball);
  await stroke(await point(3,3));
  assert.deepEqual(await read(()=>canvasPanel.spaceSession.ball),ball,'loop action cannot aim the ball');
  await read(()=>panels.move(canvasPanel,'hidden'));
  await button('b','cover-place');
  assert(await read(()=>!canvasPanel.closed&&clickAction().value==='billiard'));
  await read(()=>panels.move(b,'hidden'));
  assert.equal(await read(()=>clickAction().value),'loops');
  await read(()=>panels.move(h,'hidden'));
  assert.equal(await read(()=>clickAction().value),'glue-boundary');
  await read(()=>change(clickAction(),'tile'));
  await stroke(await point(2.5,2.5));
  await waitFor(()=>read(()=>get(s).data.removedTiles.length===1));
  assert(await read(()=>!loopInfo().classText&&!spaceEditor.objectIO('mosaic-ball').placed));
}
async function run(){
  const server=await startServer();let session;
  try{
    session=await launchBrowser('http://127.0.0.1:'+server.address().port+'/math_workspace.html');const{client}=session;
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await checkPresets(client,read);
    await read(()=>{
      window.space=api.createObjectAsset('mosaic-space');
      window.first=api.createObjectAsset('mosaic-diagram',{data:{space:key(space)}});
      window.second=api.createObjectAsset('mosaic-diagram',{data:{space:key(space)}});
      window.input=panels.open('mosaic-diagram-input',key(first),'main');
    });
    assert(await read(()=>!input.activeRenderer&&!input.renderArea.querySelector('.workspace-object-native')),'Modify is a plain form');
    assert(await read(()=>!input.controls.querySelector('[data-mosaic-generate]')));
    assert.deepEqual(await read(()=>get(first).dependencies),await read(()=>[{kind:space.kind,id:space.id}]));
    await read(()=>change(input.controls.querySelector('[data-mosaic-diagram-type]'),'dual'));
    await waitFor(()=>read(()=>get(first).data.diagramType==='dual'));
    assert.equal(await read(()=>get(second).data.diagramType),'link','type edits affect only the bound diagram');
    await read(()=>{
      const data=MathWorkspaceMosaic.fromPayload('mosaic-diagram',{...space.data,diagramType:'link',tiles:[{row:2,col:2,tile:[[0,3]]}]},key(space));
      api.updateObjectAsset(first,{data});
      window.view=panels.open('mosaic-view',key(first),'side');
      window.stats=panels.open('mosaic-statistics',key(first),'side');
      window.homology=panels.open('mosaic-homology',key(space),'side');
    });
    assert.equal(await read(()=>get(second).data.tiles.length),0,'diagrams remain independent');
    assert.equal(await read(()=>view.computation.status),'current');
    assert.equal(await read(()=>stats.computation.status),'current');
    assert(await read(()=>!!homology.propertyRenderer));
    await read(()=>homology.propertyRenderer.editor.environment.document.getElementById('compute-homology').click());
    await waitFor(()=>read(()=>homology.propertyRenderer.editor.environment.document.getElementById('homology-group').textContent.startsWith('H₁ = ')),20000);
    await read(()=>{window.saved=JSON.stringify(get(first).data);api.updateObjectAsset(space,{data:{...get(space).data,rows:6}});});
    assert(await read(()=>input.inputIssues.length>0),'structural mismatch is visible');
    assert.equal(await read(()=>JSON.stringify(get(first).data)),await read(()=>saved),'invalidating a diagram never discards its data');
    await read(()=>api.updateObjectAsset(space,{data:space.data}));
    assert.equal(await read(()=>input.inputIssues.length),0,'restoring the space repairs all views');
    await read(()=>{window.spaceInput=panels.open('mosaic-space-input',key(space),'side');});
    assert(await read(()=>!spaceInput.activeRenderer&&!spaceInput.node.querySelector('.workspace-object-native')));
    const press=async(key,modifiers=0)=>{for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key,code:key==='a'?'KeyA':key,modifiers,windowsVirtualKeyCode:{a:65,Backspace:8,Tab:9}[key]||0});};
    assert(await read(()=>getComputedStyle(spaceInput.controls.querySelector('[data-mosaic-field="rows"]').parentElement).alignItems==='center'));
    await read(()=>spaceInput.controls.querySelector('[data-mosaic-field="rows"]').focus());
    await press('a',2);await press('Backspace');
    assert.equal(await read(()=>get(space).data.rows),5,'empty numeric draft does not alter the space');
    await client.send('Input.insertText',{text:'1'});
    assert.equal(await read(()=>get(space).data.rows),5,'a prefix below the minimum remains a draft');
    await client.send('Input.insertText',{text:'6'});await press('Tab');
    await waitFor(()=>read(()=>get(space).data.rows===16));
    assert.equal(await read(()=>JSON.stringify(get(first).data)),await read(()=>saved),'space edits preserve diagram data');
    await read(()=>api.updateObjectAsset(space,{data:space.data}));
    const screenshot=await client.send('Page.captureScreenshot',{format:'png'});const image=path.join(os.tmpdir(),'math-workspace-mosaic-space.png');fs.writeFileSync(image,Buffer.from(screenshot.data,'base64'));console.log('Screenshot: '+image);
    const snapshots=await read(()=>panels.capturePanels());
    assert(snapshots.length>=5);
    const extra=await read(()=>['mosaic-seifert','mosaic-poincare'].map(type=>{const p=panels.open(type,key(first),'side');const mounted=!!p.propertyRenderer && (type!=='mosaic-poincare'||p.definition.label==='Universal Cover');panels.move(p,'hidden');return mounted;}));
    assert(extra.every(Boolean),'Mosaic surface display and background properties remain available');
    assert(await read(()=>!MathWorkspaceObjects.capabilities['mosaic-diagram'].properties.some(id=>['mosaic-knot','mosaic-dual','mosaic-seifert'].includes(id))),'knot / graph properties move to independent assets; the surface is a view');
    await read(()=>{
      const backup=JSON.parse(panels.exportText('workspace'));
      // Legacy Modify panels also carried an input renderer.
      backup.panels.find(p=>p.id===input.id).renderers.push({role:'input',snapshot:view.propertyRenderer.editor.capture()});
      backup.panels.find(p=>p.id===spaceInput.id).renderers.push({role:'input',snapshot:view.propertyRenderer.editor.capture()});
      window.beforeRestore=JSON.stringify(api.localAssetSnapshot().assets);
      return panels.importText('workspace',JSON.stringify(backup));
    });
    assert(await read(()=>!bound('mosaic-diagram-input',first).activeRenderer));
    assert(await read(()=>!bound('mosaic-space-input',space).activeRenderer));
    assert.equal(await read(()=>JSON.stringify(api.localAssetSnapshot().assets.map(a=>[key(a),a.data]))),await read(()=>JSON.stringify(JSON.parse(beforeRestore).map(a=>[key(a),a.data]))),'workspace backup roundtrip preserves Mosaic assets');
    await checkSpace(client,read);
    await checkDrawing(client,read);
    console.log('PASS Mosaic assets, native inputs, panel capture, trefoil strokes, feedback, single-board tools, presets, layouts, restore and Clear');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
if(require.main===module)run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

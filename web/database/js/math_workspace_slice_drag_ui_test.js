'use strict';
const assert = require('node:assert/strict');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate,mouse} = require('./math_workspace_drag_regression_test.js');

const dot = (a,b) => a.reduce((sum,value,i)=>sum+value*b[i],0);
const add = (a,b) => a.map((value,i)=>value+b[i]);
const scale = (a,k) => a.map(value=>value*k);
const transpose = rows => rows[0].map((_,i)=>rows.map(row=>row[i]));
const identity = n => Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>Number(i===j)));
function orthonormal(rows) {
  const q=[];
  for(const column of transpose(rows)){
    const v=q.reduce((v,u)=>add(v,scale(u,-dot(v,u))),column);
    q.push(scale(v,1/Math.hypot(...v)));
  }
  return q;
}
function predicted(data,dx,dy,size) {
  const [q1,q2,q3]=orthonormal(data.basis),a=Math.PI*dx/size,b=Math.PI*dy/size;
  const r1=add(scale(q1,Math.cos(a)),scale(q3,Math.sin(a)));
  const z=add(scale(q1,-Math.sin(a)),scale(q3,Math.cos(a)));
  const r2=add(scale(q2,Math.cos(b)),scale(z,-Math.sin(b)));
  const r3=add(scale(q2,Math.sin(b)),scale(z,Math.cos(b)));
  return {
    ambientDimension:data.ambientDimension,
    basis:transpose(transpose(data.basis).map(v=>[q1,q2,q3].reduce((w,q,i)=>add(w,scale(add([r1,r2,r3][i],scale(q,-1)),dot(v,q))),v))),
    position:add(data.position,scale(add(r3,scale(q3,-1)),dot(data.position,q3)))
  };
}
function close(actual,expected,label) {
  if(Array.isArray(expected)){
    assert.equal(actual.length,expected.length,label);
    expected.forEach((v,i)=>close(actual[i],v,label));
  }else assert(Math.abs(actual-expected)<1e-6,`${label}: ${actual} versus ${expected}`);
}

async function run(){
  const server=await startServer();
  let session;
  try{
    const url='http://127.0.0.1:'+server.address().port+'/math_workspace.html';
    session=await launchBrowser('about:blank');
    const {client}=session, errors=[];
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    const settle=()=>read(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await client.send('Runtime.enable');
    await client.send('Network.enable');
    await client.send('Network.setBlockedURLs',{urls:['https://*']});
    client.socket.addEventListener('message',event=>{
      const m=JSON.parse(String(event.data));
      if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    });
    await client.send('Page.navigate',{url});
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;
      window.key=a=>a.kind+':'+a.id;
      window.saved=k=>api.localAssetSnapshot().assets.find(a=>key(a)===k);
      window.editor=()=>view.propertyRenderer.editor;
      window.canvas=()=>editor().shadow.getElementById('slice-viewport');
      window.frame=()=>saved(view.computation.refs.frame);
      window.openCube=(n,family='hypercube',type='geometry-view')=>{
        window.cube=api.createObjectAsset('polytope',{type:'regular-polytope',data:{ambientDimension:n,family}});
        window.view=panels.open(type,key(cube),'main',{newInstance:true});
        api.selectCanvasTab(view.id);
      };
      openCube(3);
    });
    const ready=async()=>{
      await waitFor(()=>read(()=>view.computation.status==='current'&&canvas().getBoundingClientRect().width>0),20000,'active slice canvas');
      await settle();
    };
    const data=()=>read(()=>frame().data);
    const rect=()=>read(()=>{const r=canvas().getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
    const check=async(expected,label)=>{const actual=await data();close(actual.basis,expected.basis,label);close(actual.position,expected.position,label);};
    const click=async(x,y)=>{await mouse(client,'mousePressed',x,y,1);await mouse(client,'mouseReleased',x,y,0);await settle();};
    const reset=async()=>{
      const p=await read(()=>{const r=editor().shadow.getElementById('reset-screen').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
      await click(p.x,p.y);
    };
    const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    const drag=async(dx,dy,{finger=false,steps=4,start=null}={})=>{
      const r=await rect(),from=await data(),size=Math.min(r.w,r.h);
      const x=start?.x??r.x+r.w/2,y=start?.y??r.y+r.h/2;
      if(finger){
        await touch('touchStart',[{x,y,id:0}]);
        for(let i=1;i<=steps;i++)await touch('touchMove',[{x:x+dx*i/steps,y:y+dy*i/steps,id:0}]);
        await touch('touchEnd',[]);
      }else{
        await mouse(client,'mousePressed',x,y,1);
        for(let i=1;i<=steps;i++)await mouse(client,'mouseMoved',x+dx*i/steps,y+dy*i/steps,1);
        await mouse(client,'mouseReleased',x+dx,y+dy,0);
      }
      await settle();
      const expected=from.ambientDimension>=3?predicted(from,dx,dy,size):from;
      await check(expected,'drag rotation');
      return expected;
    };
    const defaultFrame=n=>({ambientDimension:n,basis:identity(n),position:Array(n).fill(0)});
    await ready();
    const count=await read(()=>api.localAssetSnapshot().assets.length);
    const defaultKey=await read(()=>key(frame()));
    assert(await read(()=>frame().isDefault));
    await drag(90,0);await drag(0,65);
    assert.equal(await read(()=>api.localAssetSnapshot().assets.length),count);
    assert.equal(await read(()=>key(frame())),defaultKey);
    const turned=await data();
    await read(()=>{
      const api=MathWorkspaceAssetsTest;
      for(const pane of ['primary','secondary']) {
        api.setSplitView(true);
        const tab=document.querySelector(`[data-shown-in="${pane}"]`);
        const id=tab.dataset.canvasTab;
        const other=document.querySelector(`[data-shown-in="${pane==='primary'?'secondary':'primary'}"]`).dataset.canvasTab;
        document.querySelector(`#workspace-canvas-pane-${pane}`).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
        api.setSplitView(false);
        if(document.querySelector('[data-canvas-tab].active').dataset.canvasTab!==id) throw Error('Single view must retain focused pane');
        api.setSplitView(true);
        if(document.querySelector('[data-shown-in="primary"]').dataset.canvasTab!==id) throw Error('Kept canvas must be on left');
        if(document.querySelector('[data-shown-in="secondary"]').dataset.canvasTab!==other) throw Error('Split view must restore the other canvas');
      }
      api.selectCanvasTab(view.id);
    });

    const depthEffect=async enabled=>read(enabled=>{
      const checkbox=editor().shadow.getElementById('show-depth-effect');
      checkbox.checked=enabled;checkbox.dispatchEvent(new Event('change',{bubbles:true}));
      return canvas().toDataURL();
    },enabled);
    assert(await read(()=>editor().shadow.getElementById('show-depth-effect').checked));
    const shaded=await depthEffect(true),flat=await depthEffect(false);
    assert.notEqual(shaded,flat,'depth shading changes the drawing');
    assert.equal(await read(()=>editor().objectIO('view').viewport.showDepthEffect),false);
    await read(()=>{
      const saved=editor().objectIO('view');
      const legacy={...saved,viewport:{...saved.viewport}};
      delete legacy.viewport.showDepthEffect;
      editor().objectIO('view',legacy);
    });
    assert(await read(()=>editor().shadow.getElementById('show-depth-effect').checked),'old views default to shading');
    await depthEffect(false);


    await read(()=>{panels.refresh();api.selectCanvasTab('assets');api.selectCanvasTab(view.id);api.setSplitView(true);api.setSplitView(false);api.selectCanvasTab(view.id);});
    await ready();await check(turned,'refresh and layout keep the turn');
    await reset();await check(defaultFrame(3),'reset default');
    await drag(90,0,{finger:true});await drag(0,65,{finger:true});
    await reset();
    await read(()=>editor().shadow.querySelector('.workspace-young-display-options').open=true);await settle();
    const layer=await read(()=>{const el=editor().shadow.querySelector('[data-layer-control="visibleSlice"]'),r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
    await click(layer.x,layer.y);
    assert(await read(()=>editor().shadow.getElementById('move-slice').disabled),'slice-off disables depth');
    await click(layer.x,layer.y);
    assert(await read(()=>!editor().shadow.getElementById('move-slice').disabled));
    await read(()=>editor().shadow.querySelector('.workspace-young-display-options').open=false);await settle();
    const depth=await read(()=>{const el=editor().shadow.getElementById('move-slice'),r=el.getBoundingClientRect();return {x:r.x+r.width*.65,y:r.y+r.height/2};});
    await click(depth.x,depth.y);
    const moved=await data(),q=orthonormal(moved.basis)[2],t=dot(moved.position,q),c=add(moved.position,scale(q,-t));
    assert(Math.abs(t)>1e-6,'Move slice changes depth');
    const rotated=await drag(65,40),qAfter=orthonormal(rotated.basis)[2],tAfter=dot(rotated.position,qAfter);
    close(tAfter,t,'depth invariant');close(add(rotated.position,scale(qAfter,-tAfter)),c,'pivot invariant');
    await read(()=>{
      const u=1/Math.sqrt(2),v=1/Math.sqrt(6),w=1/Math.sqrt(3);
      api.updateObjectAsset(frame(),{data:{ambientDimension:3,position:[0,0,0],basis:[[u,v,w],[-u,v,w],[0,-2*v,w]]}});
    });
    assert.equal(await read(()=>editor().readObjectResult().objects.find(o=>o.asset===key(cube)).slice.vertices.length),6,'corner-on cube slice');
    await reset();

    // The view box sets the range, so one thumb position is the same depth whatever is displayed.
    const slider=()=>read(()=>{const el=editor().shadow.getElementById('move-slice');return {min:+el.min,max:+el.max,value:+el.value,text:el.parentElement.querySelector('output').textContent};});
    const place=position=>read(position=>api.updateObjectAsset(frame(),{data:{...frame().data,position}}),position);
    assert.deepEqual(await slider(),{min:-4,max:4,value:0,text:'0.00'},'slider spans the view box');
    for(const [name,code,t,text] of [['End',35,4,'4.00'],['Home',36,-4,'-4.00']]){
      await read(()=>editor().shadow.getElementById('move-slice').focus());
      for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key:name,code:name,windowsVirtualKeyCode:code});
      await settle();
      assert.deepEqual(await slider(),{min:-4,max:4,value:t,text},name+' reaches the end');
      close((await data()).position,[0,0,t],name+' moves the slice to the end');
    }
    await mouse(client,'mousePressed',depth.x,depth.y,1);await mouse(client,'mouseMoved',depth.x+40,depth.y,1);await settle();
    const held=await slider(),heldDepth=(await data()).position[2];
    await mouse(client,'mouseReleased',depth.x+40,depth.y,0);await settle();
    assert(heldDepth>0);assert.equal(held.text,heldDepth.toFixed(2),'the number follows the slider while it is held');
    await place([0,0,0.7]);await settle();
    const alone=await slider();assert.equal(alone.text,'0.70');
    await read(()=>{
      window.farSphere=api.createObjectAsset('sphere',{type:'sphere',data:{ambientDimension:3,center:[0,0,3],radius:.5}});
      view.computation.refs.nodes=[key(cube),key(farSphere)];panels.refresh();
    });
    await ready();
    assert.deepEqual(await slider(),alone,'a second object leaves the slider still');
    await read(()=>{view.computation.refs.nodes=[key(cube)];panels.refresh();});await ready();
    await place([0,0,5.2]);await settle();
    assert.deepEqual(await slider(),{min:-6,max:6,value:5.2,text:'5.20'},'a frame outside the box widens the range');
    await reset();
    assert.deepEqual(await slider(),{min:-4,max:4,value:0,text:'0.00'},'reset restores the range');
    const vertex=await read(()=>{
      const el=canvas(),r=el.getBoundingClientRect(),p=editor().objectIO('geometry').picks.find(p=>p.objectId===key(cube));
      return {x:r.x+p.x*r.width/el.width,y:r.y+p.y*r.height/el.height};
    });
    await read(()=>{
      const bar=editor().shadow.getElementById('slice-status-bar');
      window.pickRenders=0;
      window.pickObserver=new MutationObserver(records=>{pickRenders+=records.filter(record=>record.removedNodes.length).length;});
      pickObserver.observe(bar,{childList:true});
    });
    await click(vertex.x,vertex.y);
    assert(await read(()=>editor().objectIO('geometry').selection?.objectId===key(cube)),'vertex tap picks');
    assert.equal(await read(()=>pickRenders),1,'one mouse tap performs one pick render');
    await read(()=>{pickRenders=0;});
    await touch('touchStart',[{x:vertex.x,y:vertex.y,id:0}]);
    await touch('touchEnd',[]);await settle();
    assert.equal(await read(()=>pickRenders),1,'one touch tap performs one pick render');
    await read(()=>pickObserver.disconnect());
    const picked=await read(()=>editor().objectIO('geometry').selection);
    await drag(45,30,{start:vertex});
    assert.deepEqual(await read(()=>editor().objectIO('geometry').selection),picked,'drag does not repick');
    const r=await rect(),outside={x:r.x-15,y:r.y+r.h/2};
    await drag(outside.x-(r.x+r.w/2),0,{steps:10});
    const released=await data();
    await mouse(client,'mouseMoved',r.x+r.w/2,r.y+r.h/2,0);
    await check(released,'release outside ends drag');
    await reset();
    const zoomBefore=await read(()=>editor().objectIO('view').viewport.zoom),pinchRect=await rect(),x=pinchRect.x+pinchRect.w/2,y=pinchRect.y+pinchRect.h/2;
    await touch('touchStart',[{x:x-40,y,id:0},{x:x+40,y,id:1}]);
    await touch('touchMove',[{x:x-80,y,id:0},{x:x+80,y,id:1}]);
    await touch('touchEnd',[]);await settle();
    await check(defaultFrame(3),'pinch leaves frame unchanged');
    assert(await read(()=>editor().objectIO('view').viewport.zoom)>zoomBefore,'pinch zooms');
    await reset();assert.equal(await read(()=>editor().objectIO('view').viewport.zoom),1);

    await read(()=>{
      window.userFrame=api.createObjectAsset('frame',{data:{ambientDimension:3,position:[1,2,3],basis:[[0,-1,0],[1,0,0],[0,0,1]]}});
      view.computation.refs.frame=key(userFrame);panels.refresh();
      window.shared=panels.open('slicing-scene',key(cube),'side',{newInstance:true});
      shared.computation.refs.frame=key(userFrame);panels.refresh();
    });
    await ready();
    const orthogonalBaseline=await data();
    await drag(60,0);await drag(0,45,{finger:true});
    await reset();await check(orthogonalBaseline,'reset orthogonal user frame');
    await read(()=>api.updateObjectAsset(frame(),{data:{...frame().data,basis:[[2,1,0],[0,3,1],[0,0,4]]}}));
    const userBaseline=await data();
    await drag(60,0);await drag(0,45,{finger:true});
    assert.deepEqual(await read(()=>shared.propertyRenderer.editor.readObjectResult().frame),await data(),'shared frame follows rotation');
    await reset();await check(userBaseline,'reset user frame');
    await drag(60,0);
    await read(()=>{
      window.modify=panels.open('frame-input',key(userFrame),'side');
      const root=modify.activeRenderer.editor.inspectorShadow;
      root.querySelector('[data-slide-input-mode="direct"]').click();
      window.draft=root.querySelector('[data-direct-position-index="0"]');
      draft.focus();draft.select();
    });
    // Pressing the picture leaves the field, so this is a commit boundary: an incomplete number reverts.
    await client.send('Input.insertText',{text:'-'});
    await drag(0,55);
    assert(await read(()=>Math.abs(Number(draft.value)-frame().data.position[0])<1e-5),'incomplete draft reverts and follows the frame');
    // A complete number is committed before the turn starts, and the turn builds on it.
    await read(()=>{draft.focus();draft.select();});
    await client.send('Input.insertText',{text:'1.5'});
    const typed=await data();typed.position[0]=1.5;
    {
      const r=await rect(),x=r.x+r.w/2,y=r.y+r.h/2;
      await mouse(client,'mousePressed',x,y,1);
      for(let i=1;i<=4;i++)await mouse(client,'mouseMoved',x+15*i,y,1);
      await mouse(client,'mouseReleased',x+60,y,0);await settle();
      await check(predicted(typed,60,0,Math.min(r.w,r.h)),'typed position is committed before the turn');
    }
    await read(()=>{draft.focus();draft.select();});
    await client.send('Input.insertText',{text:'2.25'});
    for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    await waitFor(()=>read(()=>frame().data.position[0]===2.25));
    const editedBaseline=await data();
    await drag(50,0);await reset();await check(editedBaseline,'Modify edit becomes reset baseline');
    await read(()=>{window.viewId=view.id;});
    await drag(35,0);
    const backupTurn=await data();
    await read(async()=>{window.backup=panels.exportText('workspace');await panels.importText('workspace',backup);window.view=panels.panels.get(viewId);api.selectCanvasTab(view.id);});
    await ready();await check(backupTurn,'backup retains turn');
    assert.equal(await read(()=>editor().objectIO('view').viewport.showDepthEffect),false,'backup preserves depth option');
    await reset();await check(editedBaseline,'backup retains baseline');
    assert.equal(await read(()=>editor().objectIO('view').viewport.showDepthEffect),false,'Reset view preserves depth option');

    await read(()=>openCube(4,'hypercube','slicing-scene'));await ready();
    assert(await read(()=>editor().shadow.querySelector('.workspace-native-content + .workspace-display-row .workspace-young-display-options')),'slicing-scene has the same options toolbar');
    const four=await data();await drag(65,40);
    close(orthonormal((await data()).basis)[3],orthonormal(four.basis)[3],'q4 stays fixed');
    await read(()=>openCube(2));await ready();
    assert(await read(()=>editor().shadow.getElementById('move-slice').parentElement.hidden),'2D depth slider hidden');
    assert(await read(()=>editor().shadow.getElementById('show-depth-effect').parentElement.hidden),'2D depth effect hidden');
    await drag(65,40);
    // The toolbar and disclosure have the same behavior in either scene entry point.
    await client.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await read(()=>{
      openCube(3);
      window.layoutFrame=api.createObjectAsset('frame',{data:{ambientDimension:3}});
      window.extraPoint=api.createObjectAsset('point',{data:{ambientDimension:3}});
      view.computation.refs.frame=key(layoutFrame);panels.refresh();api.setSplitView(true);
    });
    await ready();
    const summary='.workspace-young-display-options > summary';
    const shown=()=>read(()=>editor().shadow.querySelector('.workspace-young-display-options-controls').checkVisibility());
    const controlPoint=selector=>read(selector=>{
      const node=editor().shadow.querySelector(selector)||view.node.querySelector(selector)||document.querySelector(selector);
      node.scrollIntoView({block:'nearest',inline:'nearest'});
      const r=node.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
    },selector);
    const press=async selector=>{const p=await controlPoint(selector);await click(p.x,p.y);};
    const toggleOptions=async open=>{await press(summary);await waitFor(async()=>await shown()===open,2000,'Display options '+(open?'open':'closed'));};
    const keypress=async(key,code=key,windowsVirtualKeyCode)=>{
      for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode});
      await settle();
    };
    const viewState=()=>read(()=>editor().objectIO('view'));
    const layerState=async(key,asset)=>{const state=await viewState();return state.layers.find(([id])=>id===asset)[1][key];};
    const layoutFrameKey=await read(()=>key(layoutFrame)),cubeKey=await read(()=>key(cube)),pointKey=await read(()=>key(extraPoint));
    const bounds=()=>read(()=>{
      const root=editor().shadow,bar=root.querySelector('.workspace-display-row');
      const r=node=>node.getBoundingClientRect().toJSON();
      return {bar:r(bar),children:[...bar.querySelectorAll('label, summary, #reset-screen')].filter(node=>node.checkVisibility()).map(r),slider:r(root.querySelector('#move-slice')),viewport:[innerWidth,innerHeight]};
    });
    const desktop=await bounds();
    assert(await read(()=>document.querySelector('#workspace-canvas-panes').dataset.split==='true'),'desktop split view');
    assert(desktop.children.every(r=>r.top>=desktop.bar.top&&r.bottom<=desktop.bar.bottom),'toolbar controls stay in one row');
    assert(Math.max(...desktop.children.map(r=>r.top))<Math.min(...desktop.children.map(r=>r.bottom)),'toolbar has one line');
    assert((await rect()).h>340,'canvas is taller than the previous 340 CSS px');
    assert(await read(()=>!editor().shadow.querySelector('.workspace-young-display-options').open),'options start closed');
    assert(await read(()=>!view.references.querySelector('[data-object-reference="frame"]').checkVisibility()),'frame select starts folded');
    assert(await read(()=>editor().shadow.querySelector('#slice-hud').children.length===0),'general canvas badges removed');
    const outer=()=>read(()=>document.querySelector('.workspace-view-card').getBoundingClientRect().height);
    const folded=await outer();
    const initialRect=await rect(),initialFrame=await data(),initialView=await viewState();
    await toggleOptions(true);
    assert.deepEqual(await rect(),initialRect,'opening options does not resize canvas');await check(initialFrame,'opening options preserves frame');
    assert(await outer()>folded);
    await toggleOptions(false);
    assert.equal(await outer(),folded);
    assert.deepEqual((await viewState()).viewport,initialView.viewport);assert.deepEqual((await viewState()).layers,initialView.layers);await check(initialFrame,'folding preserves frame');
    await toggleOptions(true);
    const outsideRect=await rect();await click(outsideRect.x+outsideRect.w-5,outsideRect.y+outsideRect.h-5);
    assert(await shown(),'clicking the picture leaves Display options open');assert.deepEqual(await rect(),initialRect);
    assert.deepEqual((await viewState()).viewport,initialView.viewport);assert.deepEqual((await viewState()).layers,initialView.layers);await check(initialFrame,'outside click preserves frame');
    const handle=await controlPoint('#workspace-canvas-resizer'), expanded=await outer();
    await mouse(client,'mousePressed',handle.x,handle.y,1);
    await mouse(client,'mouseMoved',handle.x,handle.y-45,1);
    await mouse(client,'mouseReleased',handle.x,handle.y-45,0);await settle();
    assert.equal(await outer(),expanded-45);
    const dragged=await rect();
    await toggleOptions(false);assert.equal(await outer(),folded-45);assert.equal((await rect()).h,dragged.h);
    await toggleOptions(true);assert.equal((await rect()).h,dragged.h);
    const zoomBeforeMenu=(await viewState()).viewport.zoom;
    await read(()=>editor().shadow.getElementById('screen-zoom').focus());await keypress('ArrowRight','ArrowRight',39);
    assert((await viewState()).viewport.zoom>zoomBeforeMenu,'keyboard zoom in menu');
    const spot=()=>read(()=>{const c=editor().objectIO('geometry').picks[0];return [c.x,c.y];}),spotBefore=await spot();
    await read(()=>editor().shadow.querySelector('[aria-label="Range"]').focus());await keypress('ArrowUp','ArrowUp',38);assert.equal((await viewState()).viewport.boxRadius,4.25,'Range in menu');assert.deepEqual(await spot(),spotBefore,'Range does not scale');
    await keypress('ArrowDown','ArrowDown',40);assert.equal((await viewState()).viewport.boxRadius,4);
    const axesBefore=(await viewState()).viewport.showAxes;
    await press('#show-axes');assert.equal((await viewState()).viewport.showAxes,!axesBefore);
    for(const [selector,property,key] of [['[data-frame-control="visibleProjection"]','visibleProjection',layoutFrameKey],['[data-frame-control="labels"]','labels',layoutFrameKey],['[data-layer-control="labels"]','labels',cubeKey]]){
      const before=await layerState(property,key);await press(key===cubeKey?'.workspace-scene-choice-row:has([data-scene-asset="'+cubeKey+'"]) '+selector:selector);assert.equal(await layerState(property,key),!before,selector);
    }
    await press('[data-scene-asset="'+pointKey+'"]');assert(await read(()=>view.computation.refs.nodes.includes(key(extraPoint))),'object checkbox adds a member');
    await press('[data-scene-asset="'+pointKey+'"]');assert(await read(()=>view.computation.refs.nodes.includes(key(extraPoint)))&&!await layerState('visibleProjection',pointKey),'unticking hides the picture and keeps its reference');
    await press('[data-scene-action="clear"]');assert.deepEqual(await read(()=>view.computation.refs.nodes),[]);
    await press('[data-scene-action="collect"]');assert(await read(()=>view.computation.refs.nodes.includes(key(extraPoint))));
    await read(()=>{window.nextFrame=api.createObjectAsset('frame',{data:{ambientDimension:3}});});
    // End chooses the last compatible frame using the native select's keyboard path.
    await read(()=>{const select=view.references.querySelector('[data-object-reference="frame"]');select.focus();});
    await keypress('End','End',35);
    assert.equal(await read(()=>view.computation.refs.frame),await read(()=>key(nextFrame)),'Frame select works in Display options');
    await toggleOptions(false);
    await check(initialFrame,'display controls preserve mathematical basis');
    // A missing frame and a dimension mismatch both expose the recovery selector.
    for(const mode of ['missing','wrong dimension']){
      await read(mode=>{
        view.computation.refs.frame=mode==='missing'?'frame:missing':key(api.createObjectAsset('frame',{data:{ambientDimension:4}}));panels.refresh();
      },mode);
      assert(await read(()=>view.references.querySelector('[data-object-reference="frame"]').checkVisibility()&&view.message.textContent.length>0),mode+' frame recovery');
      await read(()=>view.references.querySelector('[data-object-reference="frame"]').focus());
      // The incompatible or missing entry is last; choose the last valid frame immediately above it.
      await keypress('ArrowUp','ArrowUp',38);
      await ready();assert.equal(await read(()=>view.computation.refs.frame),await read(()=>key(nextFrame)));
      assert(await read(()=>!view.references.querySelector('[data-object-reference="frame"]').checkVisibility()),'recovered selector returns to menu');
    }
    await read(()=>{api.setSplitView(false);api.selectCanvasTab(view.id);});
    await client.send('Emulation.setDeviceMetricsOverride',{width:390,height:740,deviceScaleFactor:1,mobile:true});
    await client.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
    await ready();await read(()=>view.propertyRenderer.host.scrollIntoView({block:'start'}));await settle();
    const mobile=await bounds(),inside=(r,w,h)=>r.left>=0&&r.top>=0&&r.right<=w&&r.bottom<=h;
    assert(inside(mobile.bar,...mobile.viewport),'phone toolbar stays in viewport');
    assert(inside(mobile.slider,...mobile.viewport),'phone depth slider stays in viewport');
    const tapControl=async selector=>{const p=await controlPoint(selector);await touch('touchStart',[{...p,id:0}]);await touch('touchEnd',[]);await settle();};
    const mobileRect=await rect();await tapControl(summary);await waitFor(shown);
    assert(await read(()=>{const r=editor().shadow.querySelector('.workspace-young-display-options-controls');return r.scrollWidth<=r.clientWidth && document.body.scrollWidth<=innerWidth;}),'no horizontal overflow on phone');
    assert.deepEqual(await rect(),mobileRect);
    const phoneAxes=(await viewState()).viewport.showAxes;await tapControl('#show-axes');assert.equal((await viewState()).viewport.showAxes,!phoneAxes);
    const projection='[data-scene-asset="'+cubeKey+'"][data-layer-control="visibleProjection"]';
    const slice='[data-scene-asset="'+cubeKey+'"][data-layer-control="visibleSlice"]';
    const phoneProjection=await layerState('visibleProjection',cubeKey);
    await tapControl(projection);
    assert.equal(await layerState('visibleProjection',cubeKey),!phoneProjection,'phone Projection toggle');
    if(!await layerState('visibleSlice',cubeKey))await tapControl(slice);
    await tapControl(slice);
    assert(!await layerState('visibleSlice',cubeKey),'phone Slice toggle hides this slice');
    await tapControl(slice);
    await tapControl(summary);
    await controlPoint('#move-slice');
    const phonePosition=(await data()).position;
    const phoneDepth=await read(()=>{const r=editor().shadow.getElementById('move-slice').getBoundingClientRect();return {x:r.left+r.width*.75,y:r.top+r.height/2,id:0};});
    await touch('touchStart',[phoneDepth]);await touch('touchEnd',[]);await settle();assert.notDeepEqual((await data()).position,phonePosition,'phone depth slider works by touch');
    await tapControl('#reset-screen');await check(initialFrame,'phone Reset view');
    await client.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await client.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    console.log('Slice layout: desktop split, display options, frame recovery and phone controls passed');
    await read(()=>openCube(4,'120-cell'));await ready();await reset();
    const start=Date.now();await drag(110,75,{steps:20});
    console.log('120-cell 20-step drag: '+(Date.now()-start)+' ms');
    assert.deepEqual(errors,[]);
    console.log('Slice drag: mouse, touch, shared frames, depth, pivots, picking, reset, drafts, dimensions and pinch passed');
  }finally{
    if(session){session.client.close();await stopBrowser(session.browser,session.profile);}
    await new Promise(resolve=>server.close(resolve));
  }
}
run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

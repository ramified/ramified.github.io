'use strict';
const assert = require('node:assert/strict');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate,mouse} = require('./math_workspace_drag_regression_test.js');

function distance([x,y],[[a,b],[c,d]]) {
  const dx=c-a,dy=d-b;
  const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(x-a-t*dx,y-b-t*dy);
}
function checkDrawing({edges,curve,width,height,radius}) {
  assert.equal(edges.length,20,'12 cube edges and 8 clipped rays');
  const inside=([x,y])=>Math.max(Math.abs(x-width/2),Math.abs(y-height/2))<radius-0.1;
  const corners=curve.flat().filter(inside);
  assert(corners.length>=3,'slice has interior corners');
  for(const p of corners) assert(edges.some(edge=>distance(p,edge)<0.5),'slice endpoint on a projected edge at '+p);
  return edges;
}

async function run() {
  const server=await startServer();
  let session;
  try {
    session=await launchBrowser('about:blank');
    const {client}=session,errors=[];
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    const settle=()=>read(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await client.send('Runtime.enable');
    await client.send('Network.enable');
    await client.send('Network.setBlockedURLs',{urls:['https://*']});
    client.socket.addEventListener('message',event=>{
      const m=JSON.parse(String(event.data));
      if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    });
    await client.send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/math_workspace.html'});
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000,'workspace ready');
    await read(()=>MathWorkspaceLoader.ensure(['slice']).then(()=>true));
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;
      window.key=a=>a.kind+':'+a.id;
      window.saved=()=>api.localAssetSnapshot().assets.find(a=>key(a)===target);
      window.editor=()=>view.propertyRenderer.editor;
      window.scene=selector=>editor().shadow.querySelector(selector);
      window.canvas=()=>scene('#slice-viewport');
      window.layer=name=>scene('[data-scene-asset="'+target+'"][data-layer-control="'+name+'"]');
      window.outline=()=>scene('.workspace-scene-choice-row:has([data-scene-asset="'+target+'"]) [data-layer-control="showSurfaceOutline"]');
      window.hint=()=>scene('.slice-stage-wrap .slice-card-note[role="status"]').textContent;
      window.picks=()=>editor().objectIO('geometry').picks.filter(p=>p.objectId===target);
      window.input=selector=>modify.activeRenderer.editor.inspectorShadow.querySelector(selector);
      window.textbox=()=>input('[data-tropical-input]');
      window.terms=()=>MathWorkspaceSlicing.math('validate',{asset:saved()}).terms;
      window.openScene=(kind,n,name)=>{
        window.target=key(api.createObjectAsset(kind,{data:{ambientDimension:n},...(name?{name}:{})}));
        window.view=panels.open('geometry-view',target,'main',{newInstance:true});
        api.selectCanvasTab(view.id);
      };
      openScene('tropical',3,'T');
    });
    const ready=async()=>{
      await waitFor(()=>read(()=>view.computation.status==='current'&&canvas().getBoundingClientRect().width>0),20000,'active geometry view');
      await settle();
    };
    const toggle=async name=>{await read(name=>layer(name).click(),name);await settle();};
    const flags=()=>read(()=>[layer('visibleProjection').checked,layer('visibleSlice').checked,outline().checked,outline().parentElement.hidden]);
    const drag=async(x,y,dx,dy)=>{
      await mouse(client,'mousePressed',x,y,1);
      for(let i=1;i<=4;i++) await mouse(client,'mouseMoved',x+dx*i/4,y+dy*i/4,1);
      await mouse(client,'mouseReleased',x+dx,y+dy,0);
      await settle();
    };
    const rect=selector=>read(selector=>{
      const r=scene(selector).getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height};
    },selector);
    const apply=async text=>{
      await read(()=>{textbox().focus();textbox().select();});
      for(const ch of text) await client.send('Input.insertText',{text:ch});
      assert.equal(await read(()=>textbox().value),text,'raw draft survives sequential typing');
      await read(()=>input('[data-tropical-apply]').click());
      await settle();
    };
    await ready();
    assert.deepEqual(await flags(),[true,true,false,false]);
    assert.equal(await read(()=>picks().length),1,'only the origin is a vertex');

    const menu=async()=>{await read(()=>scene('.workspace-young-display-options > summary').click());await settle();};
    const choices=()=>read(()=>Array.from(scene('.workspace-scene-rows').children,group=>[group.ariaLabel,
      ...Array.from(group.querySelectorAll('.workspace-scene-choice-row'),row=>row.querySelector('input').dataset.sceneAsset.split(':')[0])]));
    await menu();
    assert.deepEqual(await choices(),[['Objects','tropical']],'one row even for a single object');
    await read(()=>scene('[data-scene-action="clear"]').click());await settle();
    assert.deepEqual(await choices(),[['Objects','tropical']],'a cleared object can be ticked again');
    await read(()=>{const check=layer('visibleProjection');check.focus();check.click();});await settle();
    assert(await read(()=>editor().shadow.activeElement===layer('visibleProjection')),'ticking keeps the focused checkbox');
    assert.deepEqual(await flags(),[true,false,false,false],'only the selected picture is added');
    await toggle('visibleSlice');
    await ready();
    await read(()=>{window.extras=[api.createObjectAsset('point',{data:{ambientDimension:3}}),api.createObjectAsset('frame',{data:{ambientDimension:3}})];});await settle();
    assert.deepEqual(await choices(),[['Objects','tropical','point'],['Other frames','frame']]);
    await menu();
    await toggle('visibleProjection');
    assert.deepEqual(await flags(),[false,true,false,false]);
    assert.equal(await read(()=>picks().length),0);
    await toggle('visibleProjection');
    assert(await read(()=>{
      const before=canvas().toDataURL();outline().click();
      return canvas().toDataURL()!==before && picks().length===1;
    }),'thin edges change the picture without adding picks');
    await settle();
    await read(async()=>{
      const id=view.id,backup=panels.exportText('workspace');
      await panels.importText('workspace',backup);
      window.view=panels.panels.get(id);api.selectCanvasTab(id);
    });
    await ready();
    assert.deepEqual(await flags(),[true,true,true,false],'backup restores the projection and outline');
    await read(()=>scene('#reset-screen').click());await settle();
    assert(await read(()=>outline().checked),'Reset view preserves Surface outline');
    await read(()=>{
      const legacy=structuredClone(editor().objectIO('view'));
      delete legacy.viewport.showSurfaceOutline;
      const layer=legacy.layers.find(([id])=>id===target)[1];
      layer.visibleProjection=false;
      layer.data={...layer.data,tropicalNotationMode:'affine'};
      editor().objectIO('view',legacy);
    });
    assert.deepEqual(await flags(),[false,true,false,false],'old views retain Projection off and default to no outline');
    await toggle('visibleProjection');
    await read(()=>{window.modify=panels.open('tropical-input',target,'side');});
    await waitFor(()=>read(()=>!!textbox()));
    await settle();
    assert(await read(()=>!!input('[data-tropical-notation="u"].active')));
    const labels=await read(()=>Array.from(editor().shadow.querySelectorAll('.slice-canvas-label.centered'),el=>el.dataset.mathPlain));
    for(const text of ['p^0','u1','u2']) assert(labels.includes(text),'region label '+text+' in '+labels);
    const equation=()=>read(()=>editor().shadow.querySelector('#slice-equation').textContent);
    assert.equal(await equation(),'x₃ = 0.00');
    await toggle('visibleSlice');assert.equal(await equation(),'','no equation without a slice');
    await toggle('visibleSlice');
    const beforeHint=await rect('#slice-viewport');
    await apply('max(0,x1)');
    assert.equal(await read(()=>hint()),'T has no edges to project.');
    assert.deepEqual(await rect('#slice-viewport'),beforeHint,'status line does not resize or shift the canvas');
    await toggle('visibleProjection');assert.equal(await read(()=>hint()),'');
    await toggle('visibleProjection');assert.equal(await read(()=>hint()),'T has no edges to project.');
    const problem=()=>read(()=>{const el=modify.activeRenderer.editor.inspectorShadow.querySelector('[role="alert"]');return el.checkVisibility()?el.textContent:'';});
    await apply('max{0, x_1');
    assert.equal(await problem(),'Tropical max notation needs a closing }.');
    assert.equal(await read(()=>textbox().value),'max{0, x_1','the draft stays');
    await read(()=>textbox().dispatchEvent(new Event('input',{bubbles:true})));
    assert.equal(await problem(),'','typing hides the message');
    await apply('max(1,x1,-x1,x2,-x2,x3,-x3)');
    assert.equal(await read(()=>hint()),'');
    const cube=await read(()=>terms());
    assert.equal(cube.length,7);
    assert.equal(await read(()=>picks().length),8);
    const centre={affine:'1',tropical:'1',u:'p^1'},side={affine:'-x_1',tropical:'x_1^-1',u:'u1^-1'};
    for(const mode of ['affine','tropical','u']) {
      await read(mode=>input('[data-tropical-notation="'+mode+'"]').click(),mode);
      await settle();
      assert(await read(mode=>input('[data-tropical-notation="'+mode+'"]').classList.contains('active'),mode));
      const shown=await read(()=>Array.from(editor().shadow.querySelectorAll('.slice-canvas-label.centered'),el=>el.dataset.mathPlain));
      for(const text of [centre[mode],side[mode]]) assert(shown.includes(text),'region labels follow '+mode+': '+text+' in '+shown);
      assert.deepEqual(await read(()=>terms()),cube,mode+' notation preserves the stored polynomial');
      assert.deepEqual(await read(()=>MathWorkspaceSlicing.math('validate',{asset:{...saved(),data:{...saved().data,tropicalInput:textbox().value}}}).terms),cube);
    }

    // Record actual strokes in backing-store pixels. The slice uses a wider
    // stroke than even the nearest depth-shaded projection edge.
    await read(()=>{
      const ctx=canvas().getContext('2d'),lines=[];
      const {style}=editor().objectIO('view').layers.find(([id])=>id===target)[1];
      let a,b;
      for(const name of ['clearRect','moveTo','lineTo','stroke']) {
        const original=ctx[name];
        ctx[name]=function(...args) {
          if(name==='clearRect')lines.length=0;
          if(name==='moveTo')a=args;
          if(name==='lineTo')b=args;
          if(name==='stroke'&&ctx.strokeStyle===style.color&&a&&b)
            lines.push({segment:[a,b],slice:ctx.lineWidth>style.lineWidth*devicePixelRatio+0.01});
          return original.apply(this,args);
        };
      }
      window.drawing=()=>{
        const {width,height}=canvas(),radius=Math.min(width,height)*editor().objectIO('view').viewport.zoom/2.3;
        const strokes=value=>lines.filter(line=>line.slice===value).map(line=>line.segment);
        return {width,height,radius,edges:strokes(false),curve:strokes(true)};
      };
      scene('#reset-screen').click();
    });
    await settle();
    for(const [dx,dy,depth] of [[0,0,.07],[56,-34,-.08],[-82,75,.05]]) {
      const box=await rect('#slice-viewport');
      if(dx||dy) await drag(box.x,box.y,dx,dy);
      const before=checkDrawing(await read(()=>drawing()));
      const slider=await rect('#move-slice');
      const was=await read(()=>scene('#move-slice').value);
      await drag(slider.x,slider.y,depth*slider.w,0);
      assert.notEqual(await read(()=>scene('#move-slice').value),was);
      const after=checkDrawing(await read(()=>drawing()));
      assert(before.flat(2).every((x,i)=>Math.abs(x-after.flat(2)[i])<1e-6),'Move slice keeps every projected endpoint fixed');
    }
    await read(()=>{openScene('tropical',3,'T_{2}');const asset=saved();api.updateObjectAsset(asset,{data:{...asset.data,tropicalInput:'max(0,x1)'}});});
    await ready();
    assert.equal(await read(()=>hint()),'T₂ has no edges to project.','the hint shows the plain name');
    await read(()=>openScene('point',3));await ready();
    assert(await read(()=>!outline()),'no outline control without tropical objects');
    await read(()=>openScene('tropical',2));await ready();
    assert(await read(()=>!outline()),'no outline control in two dimensions');
    await read(()=>{
      window.target=key(api.createObjectAsset('tropical',{data:{ambientDimension:4}}));
      window.modify=panels.open('tropical-input',target,'side');
    });
    await waitFor(()=>read(()=>!!textbox()));
    assert.equal(await read(()=>textbox().value),'p^0 + u1 + u2 + u3 + u4');
    await read(()=>{modify.dimension.focus();modify.dimension.select();});
    await client.send('Input.insertText',{text:'3'});
    await settle();
    assert.deepEqual(await read(()=>[saved().data.tropicalInput,textbox().value]),['max(0,x1,x2,x3)','p^0 + u1 + u2 + u3']);
    assert.deepEqual(errors,[]);
    console.log('Tropical UI: layers, backup, outline, hints, notation, slice corners, motion and resizing passed');
  } finally {
    if(session){session.client.close();await stopBrowser(session.browser,session.profile);}
    await new Promise(resolve=>server.close(resolve));
  }
}

async function jacobians(viewports){
  const {sceneBrowser}=require('./math_workspace_tutorial_scene_ui.js');
  const {delay}=require('./math_workspace_drag_regression_test.js');
  await sceneBrowser('dual-graph',null,async({navigate,viewport,read,click,press,drag,key})=>{
    for(const size of viewports){
      const [width,height]=size.split('x').map(Number),touch=width<=620;
      await viewport(width,height,touch);await navigate();
      await read(()=>{
        window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;
        window.asset=kind=>api.localAssetSnapshot().assets.find(a=>a.kind===kind);
        window.id=kind=>MathWorkspaceTutorialAPI.assetKey(asset(kind));
        window.show=p=>api.selectCanvasTab(p.id);
        window.openKind=(kind,type=kind+'-input')=>{const p=panels.open(type,id(kind),'main');show(p);return p;};
        api.createObjectAsset('dual-graph',{data:{genera:[0,0],legs:[[1,3,5],[2,4,6]],edges:[[1,2],[3,4],[5,6]]}});
        window.modify=openKind('dual-graph');
      });
      await read(()=>{
        const type=modify.controls.querySelector('select[aria-label="Type"]');
        type.value='metric';type.dispatchEvent(new Event('change',{bubbles:true}));
      });
      assert.equal(await read(()=>asset('dual-graph').data.metric),true);
      await click('[aria-label="Create Jacobian"]',true);
      assert.deepEqual(await read(()=>[asset('lattice').name,asset('lattice').data.basisMode,asset('lattice').data.ambientDimension]),['J','graph-cycles',2]);
      await read(()=>MathWorkspaceLoader.ensure(['slice','mosaic']).then(()=>true));
      await read(touch=>{
        window.curve=openKind('dual-graph','dual-graph-view');
        window.graphEditor=()=>curve.propertyRenderer.editor;
        window.geometry=()=>graphEditor().objectIO('graph-geometry');
        const find=sceneProbe.find.bind(sceneProbe), image=MathWorkspaceTropical.image;
        sceneProbe.find=s=>find(s)||graphEditor()?.shadow.querySelector(s);
        MathWorkspaceTropical.image=(j,d)=>{window.drawn=j;return image(j,d);};
        window.jView=openKind('lattice','geometry-view');
        window.jEditor=()=>sceneProbe.view().propertyRenderer.editor;
        window.hint=()=>jEditor().environment.document.getElementById('tropical-projection-note').textContent;
        window.lattice=()=>jEditor().objectIO('geometry').picks.filter(p=>p.objectId===id('lattice')).map(p=>p.ambient);
        window.points=()=>asset('dual-graph')?.data.points;
        if(touch)show(curve);else MathWorkspaceTutorialAPI.showSplit(curve,jView);
      },touch);
      const edgePoint=async(edge,at)=>{
        await waitFor(()=>read(()=>geometry()?.edges.length),5000,'graph drawing');
        return read((edge,t)=>{
          const canvas=graphEditor().shadow.getElementById('dual-graph-canvas'),r=canvas.getBoundingClientRect();
          const path=geometry().edges[edge].map(([x,y])=>({x:r.left+x*r.width,y:r.top+y*r.height}));
          let sum=0;
          path.forEach((v,i)=>{if(i)sum+=Math.hypot(v.x-path[i-1].x,v.y-path[i-1].y);v.s=sum;});
          const {x,y}=path.reduce((p,q)=>Math.abs(q.s-sum*t)<Math.abs(p.s-sum*t)?q:p);
          if(sceneProbe.hit(x,y)!==canvas)throw Error('Graph position is covered.');
          return {x,y};
        },edge,at);
      };
      const switchTo=async name=>{await read(name=>{show(window[name]);},name);await delay(250);};
      const checkDegree=async text=>{
        if(touch)await switchTo('jView');
        await waitFor(()=>read(t=>hint()===t,text),5000,'Jacobian caption '+text);
        if(touch)await switchTo('curve');
      };
      await press(await edgePoint(0,.35));
      assert.equal(await read(()=>points()[0].edge),0);
      await checkDegree('D has degree 1: drawn as D − p₀.');
      await read(()=>{window.savedJ=drawn;window.savedGraph=geometry();window.savedView=JSON.stringify(jEditor().objectIO('view').viewport);});
      await drag(await edgePoint(0,.35),await edgePoint(0,0));
      await drag(await edgePoint(0,0),await edgePoint(2,.55));
      assert(await read(()=>points().length===1&&points()[0].edge===2&&Math.abs(points()[0].at-.55)<.03));
      await press(await edgePoint(2,.55));
      assert.equal(await read(()=>points()[0].coefficient),1,'clicking a point preserves its coefficient');
      assert(await read(()=>JSON.stringify(geometry().edges)===JSON.stringify(savedGraph.edges)),'point drag preserves the layout');
      await checkDegree('D has degree 1: drawn as D − p₀.');
      assert(await read(()=>drawn===savedJ&&JSON.stringify(jEditor().objectIO('view').viewport)===savedView),'same Jacobian scene and viewport');
      const coefficient='[aria-label="Coefficient of p₁"]';
      await click(coefficient,true);
      await key('a','KeyA',65,2);await key('0','Digit0',48,0,'0');
      assert.equal(await read(()=>points().length),1,'zero is a draft');
      await key('Backspace','Backspace',8);await key('Tab','Tab',9);
      assert.equal(await read(()=>points()[0].coefficient),1,'blank restores the last coefficient');
      await click(coefficient,true);await key('a','KeyA',65,2);await key('0','Digit0',48,0,'0');await key('Tab','Tab',9);
      assert.deepEqual(await read(()=>points()),[]);
      await checkDegree('');
      await press(await edgePoint(1,.32));
      await click(coefficient,true);await key('a','KeyA',65,2);await key('-','Minus',189,0,'-');
      assert.equal(await read(()=>points()[0].coefficient),1);
      await key('1','Digit1',49,0,'1');await key('Tab','Tab',9);
      await checkDegree('D has degree −1: drawn as D + p₀.');
      await switchTo('jView');
      const before=await waitFor(()=>read(()=>lattice().length&&lattice()),5000,'lattice points');
      await switchTo('modify');
      const selector='[aria-label="Length of e₁"]';
      await click(selector,true);
      await read(s=>{window.box=sceneProbe.find(s);},selector);
      const draft=async(text,value)=>assert.deepEqual(await read(()=>[document.activeElement===box,box.value,asset('dual-graph').data.lengths[0]]),[true,text,value]);
      await key('a','KeyA',65,2);await key('Backspace','Backspace',8);
      await draft('',1);
      await key('0','Digit0',48,0,'0');await draft('0',1);
      await key('.','Period',190,0,'.');await draft('0',1);
      await key('5','Digit5',53,0,'5');await draft('0.5',.5);
      await key('Tab','Tab',9);
      await switchTo('jView');
      await waitFor(()=>read(before=>lattice().length&&JSON.stringify(lattice())!==JSON.stringify(before),before),5000,'updated lattice');
      const summary='.workspace-young-display-options > summary',choice='[data-choice="copies"]';
      await click(summary,true);
      assert.equal(await read(s=>sceneProbe.find(s+'[aria-pressed="true"]').value,choice),'all');
      for(const mode of ['cell','all']){
        await click(choice+'[value="'+mode+'"]',true);
        assert.equal(await read(s=>sceneProbe.find(s+'[aria-pressed="true"]').value,choice),mode);
      }
      await click(summary,true);
      const refs=()=>read(()=>[asset('lattice').data.graph===id('dual-graph'),asset('lattice').data.basisRows===undefined,points()[0].coefficient]);
      await read(()=>api.updateObjectAsset(asset('dual-graph'),{name:'H'}));
      assert.deepEqual(await refs(),[true,true,-1]);
      await read(async()=>{await panels.importText('workspace',panels.exportText('workspace'));});
      assert.deepEqual(await refs(),[true,true,-1]);
      const basis=await read(()=>{
        const J=asset('lattice'),expected=MathWorkspaceSlicing.materialize(J,api.localAssetSnapshot().assets).data.basisRows;
        const mode=openKind('lattice').latticeMode;
        mode.value='matrix-input';mode.dispatchEvent(new Event('change',{bubbles:true}));
        return [expected,asset('lattice').data];
      });
      assert.deepEqual(basis[1],{ambientDimension:2,basisMode:'matrix-input',basisRows:basis[0]});
      console.log('PASS tropical Jacobian and divisor '+size);
    }
  });
}
const viewports=process.argv.slice(2).filter(a=>a.startsWith('--viewport=')).flatMap(a=>a.slice(11).split(','));
(async()=>{
  if(!viewports.length)await run();
  await jacobians(viewports.length?viewports:['1280x720','390x740']);
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

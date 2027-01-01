import {displayOptions} from './object_panels.mjs';
// Runs inside the original Mosaic closure, retaining its canvas and handlers.
export const mosaicObjectPanel=displayOptions+String.raw`
let __mosaicConfig={},__mosaicAsset=null,__mosaicAssets=[],__mosaicProjected='',__mosaicCard=null,__mosaicNativeBaseline='',__mosaicBackgroundBaseline='';
const __mosaicKey=a=>a?a.kind+':'+a.id:'';
const __mosaicProperty=()=>window.MathWorkspaceMosaic.propertyPanels.find(panel=>panel.id===__mosaicConfig.operation);
const __mosaicDiagramView=()=>__mosaicConfig.operation==='mosaic-view'&&__mosaicAsset?.kind==='mosaic-diagram';
const __mosaicSpaceView=()=>__mosaicConfig.operation==='mosaic-view'&&__mosaicAsset?.kind==='mosaic-space';
const __mosaicTools=()=>__mosaicConfig.operation==='mosaic-view'&&__mosaicAsset?window.MathWorkspaceMosaic.editTools[__mosaicAsset.kind]:null;
const __mosaicControls=['inputMode','drawAction','editMode','selectedPaletteId','halfEdgeLabelStyle',
  'clearVertexDecorations','clearHalfEdgeDecorations','backgroundMultiEdges','backgroundChainLength','backgroundChainReversed'];
const __mosaicValues=()=>Object.fromEntries(__mosaicControls.map(name=>[name,state[name]]));
// The standalone dual importer expects vertex directions. Workspace edges also use pairs, just like drawPipe.
const __mosaicImportedTile=importedTileValue;
importedTileValue=entry=>isDualGraph()&&Array.isArray(entry?.tile?.[0])?cloneTile(entry.tile):__mosaicImportedTile(entry);
function __graphCoefficients(graph){
  const row=refs.graphPoints, settings=window.CalculatorInputSettings;
  if(row.childElementCount!==graph.points.length||!row.firstChild){
    row.replaceChildren('D = '+(graph.points.length?'':'0'));
    graph.points.forEach((_,i)=>{
      const label=document.createElement('label'), box=document.createElement('input'), name='p'+window.MathWorkspacePlaces.subscript(i+1);
      box.type='number';box.step='1';box.setAttribute('aria-label','Coefficient of '+name);
      // Remember an empty draft before the shared number handler restores its last valid value (possibly 0).
      let empty;
      box.addEventListener('change',()=>{empty=!box.value;},true);
      settings.listenEditable(box,'input',event=>{
        const points=state.graphOptions.points, coefficient=box.valueAsNumber, commit=event.type==='change';
        if(!points[i])return;
        if(commit&&!empty&&coefficient===0)state.setGraphPoints(points.toSpliced(i,1));
        else if((!commit||!empty)&&Number.isSafeInteger(coefficient)&&coefficient&&coefficient!==points[i].coefficient)
          state.setGraphPoints(points.with(i,{...points[i],coefficient}));
        else if(commit)settings.syncEditableValue(box,points[i].coefficient);
      });
      label.append(i?' + ':'',box,' '+name);row.append(label);
    });
  }
  graph.points.forEach((p,i)=>settings.syncEditableValue(row.children[i].querySelector('input'),p.coefficient));
}
const __mosaicGraphRender=renderDualGraphVisualization;
renderDualGraphVisualization=function(data){
  if(__mosaicConfig.operation?.startsWith('dual-graph-')){
    const rect=refs.dualGraphCanvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
    if(state.dualGraphLayout&&(!state.dualGraphLayout.width||!state.dualGraphLayout.height||state.dualGraphLayout.nodes.some(n=>!Number.isFinite(n.x)||!Number.isFinite(n.y))))state.dualGraphLayout=null;
  }
  return __mosaicGraphRender(data);
};
for(const entry of [['rs',renderRiemannSurfaceVisualization],['curve',renderAlgebraicCurveVisualization]]){
  const wrapped=function(data){if(__mosaicConfig.operation?.startsWith('dual-graph-')){const canvas=entry[0]==='rs'?refs.riemannSurfaceCanvas:refs.algebraicCurveCanvas,rect=canvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;}return entry[1](data);};
  if(entry[0]==='rs')renderRiemannSurfaceVisualization=wrapped;else renderAlgebraicCurveVisualization=wrapped;
}
// Reuse native handlers, but constrain their modes to the bound object's owner.
const __mosaicNormalizeMode=normalizeInputMode;
normalizeInputMode=function(mode){
  const tools=__mosaicTools();
  if(!tools)return __mosaicNormalizeMode(mode);
  if(__mosaicSpaceView())return 'background';
  return __mosaicNormalizeMode(tools.modes.includes(mode)?mode:'draw');
};
const __mosaicDrawControls=updateDrawModeControls;
updateDrawModeControls=function(){
  const previous=state.inputMode;
  __mosaicDrawControls();
  const tools=__mosaicTools();if(!tools)return;
  state.inputMode=normalizeInputMode(previous);refs.inputMode.value=state.inputMode;
  refs.diagramTypeRow.hidden=true;
  refs.inputModeRow.hidden=__mosaicSpaceView();
  if(__mosaicSpaceView()&&refs.inputBackgroundOption){refs.inputBackgroundOption.hidden=false;refs.inputBackgroundOption.disabled=false;}
  updateInputModePanels();syncBackgroundModeControls();
};
const __mosaicStatistics=updateStatisticsChart;
updateStatisticsChart=function(report){
  if(__mosaicConfig.operation==='mosaic-diagram-statistics'){
    const previous=state.inputMode;state.inputMode='draw';try{__mosaicStatistics(report);}finally{state.inputMode=previous;}return;
  }
  if(__mosaicConfig.operation==='mosaic-statistics')refs.out.openEndsRow.hidden=false;
  __mosaicStatistics(report);
  if(__mosaicConfig.operation==='mosaic-statistics'&&!isGluedBoundaryMode()){
    refs.out.tilesLabel.textContent='Existing tiles';refs.out.tiles.textContent=(state.rows*state.cols-state.removedTiles.size)+'/'+(state.rows*state.cols);
    refs.out.openEndsRow.hidden=true;refs.out.componentsRow.hidden=true;
  }
};
function __mosaicPayload(){
  return {rows:state.rows,cols:state.cols,lattice:state.lattice,boundary:state.boundaryMode,backgroundMetric:__mosaicSpaceView()?__mosaicAsset.data.backgroundMetric:state.backgroundMetric,
    removedTiles:removedTilesForExport(),cutEdges:cutEdgesForExport(),gluedEdges:gluedEdgesForExport(),diagramType:state.diagramType,
    tiles:state.tiles.map((tile,index)=>({row:Math.floor(index/state.cols)+1,col:index%state.cols+1,tile:cloneTile(tile),decoration:vertexDecorationValue(index)})),
    halfEdgeDecorations:{...state.halfEdgeDecorations},inputHoles:inputHolesForExport()};
}
function __mosaicInputCard(){
  const tools=__mosaicTools();
  refs.diagramTypeRow.hidden=true;
  refs.inputModeRow.hidden=!__mosaicDiagramView();
  [...refs.inputMode.options].forEach(option=>{if(!tools.modes.includes(option.value))option.remove();});
  refs.backgroundMetricToggle.remove();
  return refs.inputMode.closest('.card').querySelector('.card-body');
}
function __syncMosaicGenerate(){
  const topology=window.MathWorkspaceTopology,kind=isDualGraph()?'dual-graph':'knot';
  const button=refs.generate,reason=refs.generateReason;
  if(!button.parentNode)reason.before(button);
  button.dataset.mosaicGenerate=kind;
  button.textContent='Generate '+topology.labels[kind];
  reason.textContent='';
  let data,error;
  try{data=topology.fromMosaic(kind,__mosaicAsset,__mosaicAssets);}
  catch(e){error=e.message;}
  button.setAttribute('aria-disabled',String(!data));
  button.onclick=()=>{
    if(!data){reason.textContent=error;return;}
    __editor.notifyChange({interaction:'mosaic-generate',kind,data});
  };
}
function __mountDrawingTools(){
  const input=__mosaicInputCard(),shell=refs.canvasWrap.closest('.workspace-native-surface');
  refs.tilePalette.previousElementSibling.remove();
  document.querySelector('.canvas-toolbar').querySelectorAll('input,select,button').forEach(control=>{control.disabled=true;});
  refs.canvas.addEventListener('contextmenu',()=>__editor.notifyChange());
  // The native Clear and status handlers use this flag for diagram-only edits.
  refs.diagramUnderbar=refs.statusLine.parentElement;
  refs.infoLine.remove();
  const clear=document.getElementById('clear-board');
  clear.textContent='Clear';
  refs.generate=document.createElement('button');
  refs.generate.type='button';
  refs.generate.className=clear.className;
  refs.generateReason=document.createElement('span');
  refs.generateReason.className='mosaic-status-bad';
  refs.generateReason.setAttribute('role','status');
  refs.diagramUnderbar.append(clear,refs.generate,refs.generateReason);
  __mountDisplayOptions(shell,[input],refs.diagramUnderbar,'Drawing tools');
  const style=document.createElement('style');
  style.textContent=[
    '.workspace-display-row{container-type:inline-size;grid-template-columns:minmax(0,1fr);padding:6px 0}',
    '.workspace-display-row>details{display:contents}.workspace-display-row summary{grid-area:1/1;align-self:start}',
    '.workspace-display-row .mosaic-underbar-left{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:4px 8px;align-items:center;justify-items:end;pointer-events:none;font-size:var(--ws-text-sm,12px)}',
    '#status-line{margin-left:8.5rem;max-width:calc(100% - 8.5rem);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.mosaic-underbar-left button{pointer-events:auto}',
    '.mosaic-underbar-left [role=status]{grid-column:1/-1;text-align:right}.mosaic-underbar-left [role=status]:empty{display:none}',
    '@container(max-width:460px){.workspace-display-row .mosaic-underbar-left{grid-template-columns:minmax(0,1fr) auto}[data-mosaic-generate]{grid-column:1/-1}}',
    '.workspace-young-display-options-controls>.card-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:8px 16px;padding:0;min-width:0}',
    '[data-input-panel="draw"],[data-input-panel="tiling"]{display:contents}',
    '.input-mode-panel,.mosaic-inline-row{min-width:0}.mosaic-inline-row{margin-top:0}',
    '[data-input-panel="tiling"]>.input-method{grid-column:1/-1;margin:0}',
    '.tessellated-palette-grid{display:flex;flex-wrap:wrap;height:auto!important;gap:2px;margin:0}',
    '.tessellated-palette-grid .tile-swatch{position:static;flex:none}'
  ].join('');
  document.head.append(style);
}
function __mountSpaceControls(){
  const shell=refs.canvasWrap.closest('.workspace-native-surface');
  const controls=refs.backgroundAction.closest('[data-input-panel]');
  if(controls.parentElement===shell)return;
  refs.backgroundMetricToggle.remove();
  refs.showCuspsRow.querySelector('span').textContent=tk('cusps');
  shell.append(controls);
  const style=document.createElement('style');
  style.textContent='.workspace-native-content #canvas-wrap{padding:0}'+
    '.workspace-native-surface>[data-input-panel="background"]{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:6px 16px;flex:none;margin:0;padding:6px 0}'+
    '#show-cusps-row{align-self:center;justify-self:start;margin:0}'+
    '[data-input-panel="background"]>.mosaic-inline-row{min-width:0;margin:0;grid-template-columns:auto minmax(0,1fr)}';
  document.head.append(style);
}
function __detachSpace(){
  const session=spaceView.session;
  if(!session)return;
  spaceView.cover?.detach();
  session.listeners.delete(syncSpaceView);
  if(session.loops.animation){
    session.jobs.delete(session.loops.animation);
    session.loops.animation=null;
    session.emit('loops');
  }
  session.jobs.delete(stepBackgroundBilliardAnimation);
  if(spaceView.cover && session.ball?.playing){
    session.ball.playing=false;
    session.emit('ball');
  }
  spaceView.session=null;
}
__editor.setAssetAdapter({
  panel(config){
    __mosaicConfig=config;
    if(config.mode==='topology-preset-kernel')return true;
    const style=document.createElement('style');
    style.textContent='.workspace-native-content #canvas-wrap{height:100%;min-height:0;display:flex;align-items:center;justify-content:center}.workspace-native-content>.card-body{padding:8px}.workspace-native-content .input-mode-panel{max-width:100%}';document.head.append(style);
    const property=__mosaicProperty();
    if(config.operation?.startsWith('dual-graph-')){
      __mosaicCard=document.getElementById(config.marker);
      __mosaicCard.hidden=false;__mosaicCard.classList.remove('collapsed','workspace-card-hidden','calculator-card-user-hidden');
      const body=__mosaicCard.querySelector('.card-body');
      if(config.operation==='dual-graph-view'){
        const wrap=refs.dualGraphCanvasWrap, {shell}=__editor.mountObjectSurfaces({content:[wrap]});
        refs.graphName=wrap.querySelector('.slice-info-label');
        refs.graphName.classList.add('graph-display-name');
        refs.dualGraphViewButtons.forEach(b=>b.textContent=({dual:'Graph',rs:'Surface',algebraic:'Curve'})[b.dataset.dualGraphView]);
        refs.showRiemannSurfaceCanvas.setAttribute('aria-label','Surface');
        refs.showAlgebraicCurveCanvas.setAttribute('aria-label','Curve');
        const surfaceControls=refs.riemannSurfaceViewWrap.querySelector('.dual-graph-control-row');
        __mountDisplayOptions(shell,[refs.dualGraphLayoutControls,surfaceControls]);
        refs.graphPoints=document.createElement('div');refs.graphPoints.id='graph-points';
        refs.dualGraphViewWrap.after(refs.graphPoints);
        state.setGraphPoints=points=>__editor.notifyChange({interaction:'graph-points',points});
        const sync=syncDualGraphCanvasVisibility;
        syncDualGraphCanvasVisibility=()=>{
          sync();surfaceControls.hidden=!state.showRiemannSurfaceCanvas;
          refs.graphPoints.hidden=!state.showDualGraphCanvas||!state.graphOptions?.metric;
        };
        style.textContent+='#dual-graph-canvas-wrap{display:flex!important;flex-direction:column;height:100%;margin:0!important;gap:4px}'+
          '#dual-graph-canvas-wrap>[id$="-view-wrap"]{display:flex;flex-direction:column;flex:1 0 auto;min-height:0}'+
          '#dual-graph-canvas-wrap canvas{display:block;flex:1 1 0px;height:0!important;min-height:90px!important;width:100%!important;box-sizing:border-box;margin:0!important}'+
          '.graph-display-name{color:var(--text);min-width:0;overflow-wrap:anywhere}'+
          '#graph-points{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:5px;min-height:30px;max-height:40%;overflow-y:auto;font:italic 18px '+GRAPH_FONT+';color:#4f73c6}'+
          '#graph-points label{white-space:nowrap}#graph-points input{width:3.6em;min-width:0;box-sizing:border-box;height:28px;padding:2px 3px;text-align:center;color:var(--text);background:var(--surface);border:1px solid var(--border);border-radius:3px;font:16px '+GRAPH_FONT+'}';
      }else{
        refs.computeDegenerations.remove();refs.exportDegenerations.remove();refs.toggleDegenerationsWide.remove();
        refs.emphasizeDegenerations.parentElement.remove();
        body.style.paddingTop='0';
        const {shell}=__editor.mountObjectSurfaces({modify:[body]});
        __editor.inspectorHost.setAttribute('data-boundary-divisors','');
        __mountDisplayOptions(shell,[body.querySelector('.dual-graph-degeneration-options-row')]);
        style.textContent='.dual-graph-degeneration-tile{width:100%;max-width:240px;grid-template-columns:minmax(0,1fr)}'+
          '.dual-graph-degeneration-tile[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}';
        shell.append(style);
        // The editor viewport observer only runs for the canvas pane. This grid lives in the inspector.
        new shell.ownerDocument.defaultView.ResizeObserver(repaintDualGraphDegenerationCanvases).observe(refs.dualGraphDegenerationsGrid);
        const add=document.createElement('button');
        add.type='button';add.className=refs.computeDegenerations.className;add.dataset.degenerationAdd='';
        const matches=graph=>data=>stableGraphIsomorphismCount(graph,dualGraphDataFromStandardGraph(data))>0;
        state.syncBoundaryAction=()=>{
          if(!state.dualGraphDegenerations.length){add.remove();return;}
          if(!add.parentNode)refs.dualGraphDegenerationsStatus.after(add);
          const graph=state.selectedDegeneration?.graphData;
          add.disabled=!graph;
          add.textContent=options.boundaryGraphLabel(graph&&matches(graph));
        };
        state.openBoundaryGraph=graph=>__editor.notifyChange({
          interaction:'boundary-graph', data:{...standardDualGraphFromGraphData(graph),decorations:__mosaicAsset.data.decorations},
          matches:matches(graph)
        });
        add.onclick=()=>state.openBoundaryGraph(state.selectedDegeneration.graphData);
      }
      return true;
    }
    if(config.operation==='mosaic-view'||property?.canvas){
      __editor.mountObjectSurfaces({content:[refs.canvasWrap]});
      if(config.operation==='mosaic-seifert')refs.canvas.style.pointerEvents='none';
    }
    if(property){
      __mosaicCard=document.getElementById(config.marker);
      __mosaicCard.hidden=false;__mosaicCard.classList.remove('collapsed','workspace-card-hidden','calculator-card-user-hidden');
      if(property.action){
        spaceView.role=config.operation;
        spaceView.showBoard=options.showSpaceBoard;
        refs.canvasWrap.remove();
        const body=__mosaicCard.querySelector('.card-body');
        body.querySelectorAll('[data-i18n]').forEach(n=>n.textContent=tk(n.dataset.i18n));
        if(config.operation==='mosaic-poincare')spaceView.cover=bindUniversalCover();
        __mountDisplayOptions(body,spaceView.cover
          ?[body.querySelector('.opt-row'),...body.querySelectorAll('.mosaic-inline-row:has(input[type=range])')]
          :[refs.showHomology.closest('label')],null,tk('display'));
      }
      __editor.mountObjectSurfaces({modify:[__mosaicCard.querySelector('.card-body')]});
    }
    // Disabled or removed controls cannot trigger stale native listeners.
    for(const type of ['input','change'])__editor.shadow.addEventListener(type,event=>{
      if(__mosaicTools()&&event.target.disabled){event.stopImmediatePropagation();event.preventDefault();}
    },true);
    return true;
  },
  apply(snapshot,ref,properties,binding){
    const key=__mosaicKey(ref||binding?.refs?.asset);__mosaicAssets=snapshot.assets;
    if(__mosaicKey(__mosaicAsset)!==key)__mosaicProjected='';
    __mosaicAsset=snapshot.assets.find(a=>__mosaicKey(a)===key);if(!__mosaicAsset)return false;
    if(__mosaicAsset.kind==='dual-graph'){
      const graph=__mosaicAsset.data,{genera,legs,edges,decorations}=graph;
      state.graphName=__mosaicAsset.plainName||__mosaicAsset.name;
      const signature=JSON.stringify([genera,legs,edges,decorations,refs.graphPoints?'':state.graphName]);
      if(refs.graphPoints){
        state.graphOptions=graph;
        refs.graphName.textContent=state.graphName;
        refs.dualGraphCanvasWrap.querySelector('.slice-info-value').hidden=graph.metric;
        if(graph.metric){state.showDualGraphCanvas=true;state.showRiemannSurfaceCanvas=state.showAlgebraicCurveCanvas=false;}
        __graphCoefficients(graph);
      }
      if(signature!==__mosaicProjected){
        applyImportedStandardDualGraph(graph);__mosaicProjected=signature;
        if(__mosaicConfig.operation==='dual-graph-divisors')computeAndRenderDualGraphDegenerations();
      }
      if(__mosaicConfig.operation==='dual-graph-view'){
        if(!state.showDualGraphCanvas&&!state.showRiemannSurfaceCanvas&&!state.showAlgebraicCurveCanvas)state.showDualGraphCanvas=true;
        syncDualGraphCanvasVisibility();if(state.dualGraphData)renderVisibleDualGraphVisualizations(state.dualGraphData);
      }
      return true;
    }
    if(__mosaicConfig.operation==='mosaic-view'){
      refs.canvas.style.pointerEvents='';
      if(__mosaicSpaceView())__mountSpaceControls();
      if(__mosaicDiagramView()){
        refs.backgroundAction.closest('[data-input-panel]').remove();
        if(!refs.diagramUnderbar)__mountDrawingTools();
      }
      if(refs.diagramUnderbar)refs.diagramUnderbar.parentElement.hidden=!__mosaicDiagramView();
    }
    let payload=window.MathWorkspaceMosaic.payload(__mosaicAsset,snapshot.assets);
    const motion=__mosaicProperty()?.action==='billiard';
    const session=options.spaceSession?.();
    if(session)payload.backgroundMetric='flat';
    if(__mosaicProperty()?.action)payload=motionBoard(payload);
    if(motion)payload.backgroundAction='billiard';
    const signature=JSON.stringify(payload);
    if(signature!==__mosaicProjected){
      __detachSpace();
      const tools=__mosaicProjected&&__mosaicTools()?__mosaicValues()
        :{inputMode:__mosaicAsset.kind==='mosaic-space'?'background':'draw'};
      if(payload.diagramType!==state.diagramType){delete tools.drawAction;delete tools.editMode;}
      applyImportedMosaic({...tools,...payload});
      __mosaicProjected=signature;
      __mosaicNativeBaseline=JSON.stringify(__mosaicPayload());
      __mosaicBackgroundBaseline=JSON.stringify(window.MathWorkspaceMosaic.fromPayload('mosaic-space',__mosaicPayload()));
    }
    if(__mosaicDiagramView())__syncMosaicGenerate();
    else refs.generate?.remove();
    if(session){
      spaceView.role=__mosaicConfig.operation;
      spaceView.session=session;
      session.listeners.add(syncSpaceView);
      spaceView.cover?.apply();
      syncSpaceView();
    }
    if(__mosaicConfig.operation==='mosaic-seifert'){state.showSeifertSurface=true;syncSeifertSurfaceControls();draw(analyze());}
    if(__mosaicConfig.operation==='mosaic-metric')setInputMode('pick');
    return true;
  },
  collect(){
    if(drawState||!__mosaicAsset||!__mosaicTools())return null;
    if(window.MathWorkspaceMosaic.issues(__mosaicAsset,__mosaicAssets).length)return null;
    const payload=__mosaicPayload();
    if(JSON.stringify(payload)===__mosaicNativeBaseline)return null;
    if(__mosaicAsset.kind==='mosaic-diagram'){
      const background=window.MathWorkspaceMosaic.fromPayload('mosaic-space',payload);
      if(JSON.stringify(background)!==__mosaicBackgroundBaseline){
        applyImportedMosaic({...__mosaicValues(),...window.MathWorkspaceMosaic.payload(__mosaicAsset,__mosaicAssets)});
        return null;
      }
    }
    const data=window.MathWorkspaceMosaic.fromPayload(__mosaicAsset.kind,payload,__mosaicAsset.data.space);
    const next={...__mosaicAsset,data};
    const projection=window.MathWorkspaceMosaic.payload(next,__mosaicAssets);
    if(__mosaicSpaceView())projection.backgroundMetric='flat';
    __mosaicProjected=JSON.stringify(projection);
    __mosaicNativeBaseline=JSON.stringify(payload);
    __mosaicBackgroundBaseline=JSON.stringify(window.MathWorkspaceMosaic.fromPayload('mosaic-space',payload));
    return {type:__mosaicAsset.type,data};
  },
  afterRestore(saved){
    // Old view snapshots could omit the straight edges of a dual graph.
    if(__mosaicDiagramView()&&isDualGraph())state.tiles=importTiles(__mosaicAsset.data.tiles,state.rows,state.cols);
    if(__mosaicDiagramView())setInputMode(refs.inputMode.value);
    const session=spaceView.session;
    if(session){
      if(spaceView.cover){
        state.backgroundMetric='flat';
        const ball=backgroundBilliardState(), {cover}=session;
        const motion=saved.ui?.controls?.find(c=>c.id==='cover-motion')?.value || (ball.position?'cover':'board');
        cover.follow=document.getElementById('cover-follow').checked;
        changeCoverPicture(document.getElementById('cover-picture').value);
        resumeCover({motion,playing:ball.playing,ball:localBall(),view:C.checkpoint(cover)});
      }
      if(__mosaicSpaceView()){
        state.inputMode='background';
        state.backgroundMetric='flat';
        updateInputModePanels();
        if(refs.backgroundAction.value)session.choose(refs.backgroundAction.value);
      }
      if(spaceView.restoredLoops!==undefined){
        restoreLoops(spaceView.restoredLoops);
        delete spaceView.restoredLoops;
      }else if(spaceView.role==='mosaic-homology'&&state.homologyAnalysis&&!session.loops.analysis){
        requestBackgroundHomology();
      }
      // Drop obsolete fields merged from older native snapshots.
      for(const key of Object.keys(state))if(/^homology|^showHomology$/.test(key))delete state[key];
      syncSpaceView();
    }
    // A new panel already computes its metric. That result must not replace the restored one and stop the ball.
    if(state.hyperbolicMetricStatus==='ready')cancelHyperbolicMetricWorker();
  },
  capture:()=>({}),
  result:()=>({text:__mosaicCard?.textContent||refs.statusLine?.textContent||'',hasResult:true}),
  io(action,value){
    if(action==='detach-space')return __detachSpace();
    if(action==='space-resize'){
      if(spaceView.cover)spaceView.cover.schedule();
      else if(spaceView.role==='mosaic-homology')drawCuspInset();
      return;
    }
    if(action==='mosaic-small-cusp')return computeBackgroundSurfaceCuspVertices().some(v=>v.angleRadians<2*Math.PI-1e-6);
    if(action==='mosaic-surface'){
      const {genus,orientable,boundaryComponents,cusps,eulerCharacteristic,closedSurface,surfaceType}=boardReport?.background||analyzeBackgroundSpace();
      const {lattice,rows,cols,backgroundAction,pendingGlueEdge,pendingGlueChains,backgroundChainReversed}=state;
      return {genus,orientable,boundaryComponents,cusps,eulerCharacteristic,closedSurface,surfaceType,
        lattice,rows,cols,backgroundAction,backgroundChainReversed,pending:structuredClone(pendingGlueEdge),chains:structuredClone(pendingGlueChains),
        removed:[...state.removedTiles],cuts:cutEdgesForExport(),pairs:cloneGluedEdges()};
    }
    if(action==='mosaic-loops'){
      const {drawn,drawing,drag,surface,analysis,relaxed,strokes=0}=loopState(),curves=visibleLoops();
      return {group:analysis?homologyGroupText(analysis):'',count:analysis?.generators.length,
        relaxed,settled:curves.every(c=>c.still>=30),drawing,resume:drawing&&!!surface.pen.p.length,
        drawn:!!drawn,strokes,
        classText:drawn?.classText,still:drawn?.still>=30,vanished:!!drawn?.vanished,
        cusp:!!loopState().cusp,held:drag?.curve?curves.indexOf(drag.curve):-1,lengths:value?.measure?curves.map(loopLength):undefined};
    }
    if(action==='mosaic-ball'){
      const {position,direction,playing,hitCusp,lastReversedGroup}=backgroundBilliardState();
      const cover=spaceView.cover && spaceView.session?.cover;
      return {placed:!!position,aimed:!!direction,playing,hitCusp,lastReversedGroup,
        motion:spaceView.session?.motion,ready:!!cover?.model,follow:cover?.follow,picture:cover?.picture,
        placing:!!spaceView.session?.placing,reflected:!!cover?.ball?.reflected,
        waitSeconds:cover?.ball?.waitSeconds || 0,
        space:cover?.picture==='conformal'?'disc':cover?.model?.space,pan:cover && {...cover.pan}};
    }
    if(action==='mosaic-checkpoint'){
      const session=spaceView.session;
      if(__mosaicSpaceView())return {action:session.action,loops:loopSnapshot()};
      if(spaceView.cover)return {motion:session.motion,playing:!!session.ball?.playing,ball:structuredClone(session.ball),view:C.checkpoint(session.cover)};
      return {loops:loopSnapshot()};
    }
    if(action==='mosaic-resume'){
      const session=spaceView.session;
      if('loops' in value)restoreLoops(value.loops);
      if(__mosaicSpaceView()){
        if(session.action!==value.action)session.choose(value.action);
        return;
      }
      if(spaceView.cover)return resumeCover(value);
    }
    // Skip and the result pages use the same pen and motion as the controls.
    if(action==='mosaic-cusp'){
      const dot=boardDots().find(d=>d.cone);
      if(value && !loopState().cusp)selectBackgroundCusp(dot);
      return [dot.point.x/geometry.width,dot.point.y/geometry.height];
    }
    if(action==='mosaic-example-drag'){
      const {surface,cusp}=loopState(),curves=visibleLoops();
      for(const curve of curves.toReversed()){
        const index=value?curve.p.findIndex(p=>surface.chart(p).v===cusp.v):0;
        if(index<0)continue;
        const p=curve.p[index],before=loopLength(curve);
        curve.held=index;
        const [x,y]=surface.origin(p.t);
        surface.frame(curve,value?{v:cusp.v,w:surface.chart(p).w.map(q=>-q)}
          :{F:[1,0,0,1,0,0],pointer:[x+p.x+.2,y+p.y]});
        curve.held=-1;
        curve.still=0;
        animateLoops();
        return {held:curves.indexOf(curve),before};
      }
    }
    if(action==='mosaic-example-loop'){
      startLoopDrawing();
      const surface=loopSurface(),pen=surface.pen;
      if(value.around){
        const x=value.hole%state.cols-.5,y=Math.floor(value.hole/state.cols)-.5;
        pen.start({t:value.hole-state.cols-1,x:.5,y:.5});
        for(const p of [[x+2,y],[x+2,y+2],[x,y+2],[x,y]])pen.stroke(p);
      }else if(value.vertical){
        pen.start({t:0,x:.5,y:.2});
        pen.stroke([.5,state.rows+.2]);
      }else{
        pen.start({t:0,x:.2,y:.5});
        pen.stroke([state.cols+.2,.5]);
      }
      closePenLoop(surface);
      redrawLoops();
      animateLoops();
      return;
    }
    if(action==='mosaic-example-ball'){
      stopBackgroundBilliard(false);
      const trail=value==='board'||value==='cover',direction=value?{x:1,y:trail ? .373 : 0}:null;
      const origin=value==='board'?{tile:10,local:{x:.72,y:.44}}:{tile:0,local:{x:0,y:0}};
      importBackgroundBilliardState({backgroundBilliard:{...origin,direction}});
      publishBall(true);
      const {session,cover}=spaceView, start=session.ball;
      if(value==='cover')cover.whenReady(()=>{
        if(session.ball!==start)return;
        changeMotion('cover');
        for(let i=0;i<200;i++)advanceCover(40);
        stopBackgroundBilliard();
      });
      else if(value==='board'){
        changeMotion('board');
        // Sample the lift along a straight segment just below the hole.
        for(let i=0;i<100;i++)advanceBackgroundBilliard(geometry.radius*.069);
        stopBackgroundBilliard();
      }else if(value)toggleBackgroundBilliardPlayback();
      return;
    }
    if(action==='boundary-action')return state.syncBoundaryAction();
    if(action==='export'&&__mosaicConfig.operation==='dual-graph-divisors')return JSON.stringify(buildDualGraphDegenerationsExport(),null,2);
    if(action==='graph-view'){
      const keys=['showDualGraphCanvas','showRiemannSurfaceCanvas','showAlgebraicCurveCanvas','dualGraphLayoutMethod','showRiemannDebugCircles','showRiemannBezierCurve'];
      if(!value)return Object.fromEntries(keys.map(k=>[k,state[k]]));
      if(state.dualGraphLayoutMethod!==value.dualGraphLayoutMethod){state.dualGraphAnimating=false;state.dualGraphLayout=null;}
      for(const k of keys)if(Object.hasOwn(value,k))state[k]=value[k];
      for(const k of keys)if(refs[k]?.type==='checkbox')refs[k].checked=state[k];
      syncDualGraphCanvasVisibility();
      renderVisibleDualGraphVisualizations(state.dualGraphData);
      return;
    }
    if(action==='edge-focus'){state.focusedEdge=value;if(state.dualGraphData)renderDualGraphVisualization(state.dualGraphData);return;}
    if(action==='graph-geometry'&&state.dualGraphLayout?.paths){
      const {paths,points,vertices,width,height}=state.dualGraphLayout, ratio=p=>[p.x/width,p.y/height];
      return {edges:paths.map(path=>path.map(ratio)),points:points.map(ratio),vertices:vertices.map(ratio)};
    }
    if(action==='mosaic-geometry'&&geometry){
      const {width,height,radius,cells}=geometry;
      return {cols:state.cols,radius:radius/width,cells:cells.map(({x,y})=>[x/width,y/height])};
    }
    if(action==='random-stable-curve'){
    const generated=randomStableCurvePresetData('hexagonal');
    return {rows:5,cols:5,lattice:'hexagonal',boundary:'grid',diagramType:'dual',removedTiles:[],cutEdges:[],gluedEdges:[],tiles:generated.tiles.map((tile,index)=>({row:Math.floor(index/5)+1,col:index%5+1,tile:tile||[],decoration:generated.vertexDecorations[index]||0}))};
  }if(action==='validate')return __mosaicAsset?.data;if(action==='mosaic-payload')return __mosaicPayload();if(action==='invalidate-projection')__mosaicProjected='';if(action==='standard-graph'){const data=collectDualGraphData(analyze(),{requireSingleComponent:false});return data.isValid?{...data.standardGraph,decorations:data.standardDecorations}:null;}}
});
`;

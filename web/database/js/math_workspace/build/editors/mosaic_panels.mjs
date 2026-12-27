import {displayOptions} from './object_panels.mjs';
// Runs inside the original Mosaic closure, retaining its canvas and handlers.
export const mosaicObjectPanel=displayOptions+String.raw`
let __mosaicConfig={},__mosaicAsset=null,__mosaicAssets=[],__mosaicProjected='',__mosaicCard=null,__mosaicNativeBaseline='',__mosaicBackgroundBaseline='';
const __mosaicKey=a=>a?a.kind+':'+a.id:'';
const __mosaicProperty=()=>window.MathWorkspaceMosaic.propertyPanels.find(panel=>panel.id===__mosaicConfig.operation);
const __mosaicDiagramView=()=>__mosaicConfig.operation==='mosaic-view'&&__mosaicAsset?.kind==='mosaic-diagram';
const __mosaicTools=()=>__mosaicConfig.mode==='input'||__mosaicDiagramView()?window.MathWorkspaceMosaic.editTools[__mosaicConfig.assetKind||__mosaicAsset.kind]:null;
const __mosaicControls=['inputMode','drawAction','editMode','selectedPaletteId','halfEdgeLabelStyle',
  'clearVertexDecorations','clearHalfEdgeDecorations','backgroundDecorationKind','backgroundDecorationColor','backgroundChessPawnDirection'];
const __mosaicValues=()=>Object.fromEntries(__mosaicControls.map(name=>[name,state[name]]));
// The standalone dual importer expects vertex directions. Workspace edges also use pairs, just like drawPipe.
const __mosaicImportedTile=importedTileValue;
importedTileValue=entry=>isDualGraph()&&Array.isArray(entry?.tile?.[0])?cloneTile(entry.tile):__mosaicImportedTile(entry);
function __mosaicGraphViewport(){
  if(__mosaicConfig.operation!=='dual-graph-view')return;
  const size=__editor.getViewport();if(size.width<1||size.height<1)return;
  const count=[state.showDualGraphCanvas,state.showRiemannSurfaceCanvas,state.showAlgebraicCurveCanvas].filter(Boolean).length||1;
  const height=Math.max(90,(size.height-170)/count),width=Math.max(100,size.width-20);
  for(const canvas of [refs.dualGraphCanvas,refs.riemannSurfaceCanvas,refs.algebraicCurveCanvas])if(canvas){canvas.style.setProperty('width',width+'px','important');canvas.style.setProperty('height',height+'px','important');canvas.style.setProperty('min-height','0','important');}
}
const __mosaicGraphRender=renderDualGraphVisualization;
renderDualGraphVisualization=function(data){
  if(__mosaicConfig.operation?.startsWith('dual-graph-')){
    __mosaicGraphViewport();const rect=refs.dualGraphCanvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
    if(state.dualGraphLayout&&(!state.dualGraphLayout.width||!state.dualGraphLayout.height||state.dualGraphLayout.nodes.some(n=>!Number.isFinite(n.x)||!Number.isFinite(n.y))))state.dualGraphLayout=null;
  }
  return __mosaicGraphRender(data);
};
for(const entry of [['rs',renderRiemannSurfaceVisualization],['curve',renderAlgebraicCurveVisualization]]){
  const wrapped=function(data){if(__mosaicConfig.operation?.startsWith('dual-graph-')){__mosaicGraphViewport();const canvas=entry[0]==='rs'?refs.riemannSurfaceCanvas:refs.algebraicCurveCanvas,rect=canvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;}return entry[1](data);};
  if(entry[0]==='rs')renderRiemannSurfaceVisualization=wrapped;else renderAlgebraicCurveVisualization=wrapped;
}
// Reuse native handlers, but constrain their modes to the bound object's owner.
const __mosaicNormalizeMode=normalizeInputMode;
normalizeInputMode=function(mode){
  const tools=__mosaicTools();
  if(!tools)return __mosaicNormalizeMode(mode);
  if(__mosaicConfig.assetKind==='mosaic-space')return 'background';
  if(mode==='background')return 'background'; // Pieces are valid on every background mode.
  return __mosaicNormalizeMode(tools.modes.includes(mode)?mode:'draw');
};
const __mosaicBackgroundControls=syncBackgroundModeControls;
syncBackgroundModeControls=function(){
  const tools=__mosaicTools();
  if(tools&&!tools.actions.includes(state.backgroundAction))state.backgroundAction=tools.actions[0];
  __mosaicBackgroundControls();
};
const __mosaicDrawControls=updateDrawModeControls;
updateDrawModeControls=function(){
  const previous=state.inputMode;
  __mosaicDrawControls();
  const tools=__mosaicTools();if(!tools)return;
  state.inputMode=normalizeInputMode(previous);refs.inputMode.value=state.inputMode;
  refs.diagramTypeRow.hidden=true;
  refs.inputModeRow.hidden=__mosaicConfig.assetKind==='mosaic-space';
  if(refs.inputBackgroundOption){refs.inputBackgroundOption.hidden=false;refs.inputBackgroundOption.disabled=false;}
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
  return {rows:state.rows,cols:state.cols,lattice:state.lattice,boundary:state.boundaryMode,backgroundMetric:state.backgroundMetric,
    removedTiles:removedTilesForExport(),cutEdges:cutEdgesForExport(),gluedEdges:gluedEdgesForExport(),diagramType:state.diagramType,
    tiles:state.tiles.map((tile,index)=>({row:Math.floor(index/state.cols)+1,col:index%state.cols+1,tile:cloneTile(tile),decoration:vertexDecorationValue(index)})),
    halfEdgeDecorations:{...state.halfEdgeDecorations},inputHoles:inputHolesForExport(),pieces:presetPiecesForExport(),pieceSets:pieceSetsForExport(),
    sokoban:sokobanDecorationsForExport()||{},lianliankan:lianliankanDecorationsForExport()||{},hex:hexDecorationsForExport()||{},billiards:billiardsDecorationsForExport()||{}};
}
function __mosaicInputCard(){
  const tools=__mosaicTools();
  refs.diagramTypeRow.hidden=true;
  refs.inputModeRow.hidden=!__mosaicDiagramView();
  [...refs.inputMode.options].forEach(option=>{if(!tools.modes.includes(option.value))option.remove();});
  [...refs.backgroundAction.options].forEach(option=>{if(!tools.actions.includes(option.value))option.remove();});
  // Experimental controls have their own property panels.
  for(const id of ['background-billiard-row','wander-open-row','background-cusp-marker-row'])document.getElementById(id)?.remove();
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
  refs.inputBackgroundOption.textContent='Pieces';
  refs.backgroundAction.closest('.mosaic-inline-row').hidden=true;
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
    '.mosaic-underbar-left button{pointer-events:auto}.mosaic-underbar-left [aria-disabled="true"]{opacity:.5;filter:grayscale(1)}',
    '.mosaic-underbar-left [role=status]{grid-column:1/-1;text-align:right}.mosaic-underbar-left [role=status]:empty{display:none}',
    '@container(max-width:460px){.workspace-display-row .mosaic-underbar-left{grid-template-columns:minmax(0,1fr) auto}[data-mosaic-generate]{grid-column:1/-1}}',
    '.workspace-young-display-options-controls>.card-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:8px 16px;padding:0;min-width:0}',
    '[data-input-panel="draw"],[data-input-panel="tiling"]{display:contents}',
    '.input-mode-panel,.mosaic-inline-row{min-width:0}.mosaic-inline-row{margin-top:0}',
    '#background-decoration-row:has(#background-decoration-color[hidden]){display:none}',
    '[data-input-panel="background"],[data-input-panel="tiling"]>.input-method{grid-column:1/-1;margin:0}',
    '.tessellated-palette-grid{display:flex;flex-wrap:wrap;height:auto!important;gap:2px;margin:0}',
    '.tessellated-palette-grid .tile-swatch{position:static;flex:none}'
  ].join('');
  document.head.append(style);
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
        refs.dualGraphInvariantsRow?.remove();
        body.classList.add('workspace-dual-graph-display');
        style.textContent+='.workspace-native-content>.workspace-dual-graph-display{height:100%;min-height:0;overflow:auto;box-sizing:border-box}';
        __editor.mountObjectSurfaces({content:[body]});
        __editor.setViewportElement(body);
      }else{
        document.getElementById('toggle-degenerations-wide')?.remove();
        __editor.mountObjectSurfaces({modify:[body]});
      }
      return true;
    }
    if(config.mode==='input'||config.operation==='mosaic-view'||property?.canvas){
      const toolbar=document.querySelector('.canvas-toolbar');
      __editor.mountObjectSurfaces({content:[refs.canvasWrap],toolbar:config.mode==='input'?[toolbar]:[]});
      if(config.mode==='input'){
        __editor.mountObjectSurfaces({modify:[__mosaicInputCard()]});
      }else {
        if(!property?.canvas||config.operation==='mosaic-seifert')refs.canvas.style.pointerEvents='none';
        if(property?.canvas){
          __mosaicCard=document.getElementById(config.marker);
          const bodies=[__mosaicCard.querySelector('.card-body')];
          if(config.operation==='mosaic-metric'){
            const metric=document.createElement('label');metric.className='mosaic-inline-row';metric.textContent='Background geometry ';
            metric.append(refs.backgroundMetricToggle);bodies[0].prepend(metric);
          }
          if(['mosaic-homology-cords','mosaic-local-geometry'].includes(config.operation))bodies.unshift(document.getElementById('homology-card').querySelector('.card-body'));
          __editor.mountObjectSurfaces({modify:bodies});
        }
      }
    }else{
      __mosaicCard=document.getElementById(config.marker);
      __mosaicCard.hidden=false;__mosaicCard.classList.remove('collapsed','workspace-card-hidden','calculator-card-user-hidden');
      __editor.mountObjectSurfaces({modify:[__mosaicCard.querySelector('.card-body')]});
    }
    if(property?.owner==='mosaic-space'){
      refs.pickHomologyKnot?.closest('label')?.remove();
      if(refs.homologyKnotResult)refs.homologyKnotResult.hidden=true;
    }
    // Disabled or removed controls cannot trigger stale native listeners.
    for(const type of ['input','change'])__editor.shadow.addEventListener(type,event=>{
      if(__mosaicTools()&&event.target.disabled){event.stopImmediatePropagation();event.preventDefault();}
    },true);
    return true;
  },
  apply(snapshot,ref,properties,binding){
    const key=__mosaicKey(ref||binding?.refs?.asset);__mosaicAssets=snapshot.assets;
    __mosaicAsset=snapshot.assets.find(a=>__mosaicKey(a)===key);if(!__mosaicAsset)return false;
    if(__mosaicAsset.kind==='dual-graph'){
      const graph=__mosaicAsset.data,signature=JSON.stringify(graph);
      if(signature!==__mosaicProjected){applyImportedStandardDualGraph(graph);__mosaicProjected=signature;}
      if(__mosaicConfig.operation==='dual-graph-view'){
        if(!state.showDualGraphCanvas&&!state.showRiemannSurfaceCanvas&&!state.showAlgebraicCurveCanvas)state.showDualGraphCanvas=true;
        syncDualGraphCanvasVisibility();if(state.dualGraphData)renderVisibleDualGraphVisualizations(state.dualGraphData);
      }
      return true;
    }
    if(__mosaicConfig.operation==='mosaic-view'){
      refs.canvas.style.pointerEvents=__mosaicDiagramView()?'':'none';
      if(__mosaicDiagramView()&&!refs.diagramUnderbar)__mountDrawingTools();
      if(refs.diagramUnderbar)refs.diagramUnderbar.parentElement.hidden=!__mosaicDiagramView();
    }
    const payload=window.MathWorkspaceMosaic.payload(__mosaicAsset,snapshot.assets),signature=JSON.stringify(payload);
    if(signature!==__mosaicProjected){
      const localWanderMetric=__mosaicConfig.operation==='mosaic-wander'&&wanderViewMode==='complete-interior';
      const tools=__mosaicProjected&&__mosaicTools()?__mosaicValues()
        :{inputMode:__mosaicAsset.kind==='mosaic-space'?'background':'draw'};
      if(payload.diagramType!==state.diagramType){delete tools.drawAction;delete tools.editMode;}
      applyImportedMosaic({...tools,...payload,...(localWanderMetric?{backgroundMetric:'complete-interior'}:{})});
      __mosaicProjected=signature;
      __mosaicNativeBaseline=JSON.stringify(__mosaicPayload());
      __mosaicBackgroundBaseline=JSON.stringify(window.MathWorkspaceMosaic.fromPayload('mosaic-space',__mosaicPayload()));
    }
    if(__mosaicDiagramView())__syncMosaicGenerate();
    else refs.generate?.remove();
    if(__mosaicConfig.assetKind==='mosaic-space')setInputMode('background');
    if(__mosaicConfig.operation==='mosaic-seifert'){state.showSeifertSurface=true;syncSeifertSurfaceControls();draw(analyze());}
    if(['mosaic-homology','mosaic-homology-cords','mosaic-local-geometry'].includes(__mosaicConfig.operation)){if(!state.homologyTrace.length)setInputMode('pick');updateReport(false);}
    if(__mosaicConfig.operation==='mosaic-wander'){state.wanderOpen=true;syncWanderControls();setInputMode('pick');renderWanderChart();}
    if(__mosaicConfig.operation==='mosaic-metric')setInputMode('pick');
    return true;
  },
  collect(){
    if(drawState||!__mosaicAsset||__mosaicConfig.mode!=='input'&&!__mosaicDiagramView())return null;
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
    __mosaicProjected=JSON.stringify(window.MathWorkspaceMosaic.payload(next,__mosaicAssets));
    __mosaicNativeBaseline=JSON.stringify(payload);
    __mosaicBackgroundBaseline=JSON.stringify(window.MathWorkspaceMosaic.fromPayload('mosaic-space',payload));
    return {type:__mosaicAsset.type,data};
  },
  afterRestore(){
    // Old view snapshots could omit the straight edges of a dual graph.
    if(__mosaicDiagramView()&&isDualGraph())state.tiles=importTiles(__mosaicAsset.data.tiles,state.rows,state.cols);
    if(__mosaicTools())setInputMode(refs.inputMode.value);
  },
  capture:()=>({}),
  result:()=>({text:__mosaicCard?.textContent||refs.statusLine?.textContent||'',hasResult:true}),
  io(action){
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

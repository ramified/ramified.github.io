// Use the existing sheaf scene and its authoritative Assets projection. The
// full calculator and the object display share drawing, geometry and hit tests.
export const sheafDiagramPanel = String.raw`
const __workspaceAutoPlaced=new Map();
function __workspaceArrangeSheafOverview(assets) {
  const views=new Map(assets.map(a=>[__workspaceAssetKey(a),a])), varieties=visibleCanvasVarieties();
  const order=state.sequences.filter(s=>s.workspaceTerm).flatMap(s=>s.sheafIds);
  const sheaves=visibleCanvasSheaves().sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
  const items=[...varieties,...sheaves], placed=new Set(), dx=90/880, dy=80/280;
  function place(item,x,y) {
    Object.assign(item,{labelX:x,labelY:y,labelPositionDirty:true});
    placed.add(item);
  }
  // Constructors can reposition their inputs. Restore even old "auto" positions last.
  for (const item of items) {
    const {viewPosition:p,data}=views.get(item.__workspaceAssetKey) || {}, auto=__workspaceAutoPlaced.get(item.__workspaceAssetKey);
    // A sheaf that nobody moved follows its map to a new base.
    if (auto && data?.map && auto.base!==data.base && auto.x===p?.x && auto.y===p?.y) continue;
    if (Number.isFinite(p?.x) && Number.isFinite(p.y)) place(item,p.x,p.y);
  }
  if (placed.size) {
    if (placed.size===items.length) return;
    const {width,height}=__workspaceSceneCanonical;
    const drawn=new Map([...refs.canvasLabels.querySelectorAll('[data-workspace-asset-key]')].map(node=>[node.dataset.workspaceAssetKey,node]));
    // offsetWidth is in scene pixels even when the overview is zoomed.
    const probe=document.createElement('div'), content=document.createElement('span');
    probe.style.cssText='visibility:hidden;left:0;top:0';
    probe.append(content);
    refs.canvasLabels.append(probe);
    function radius(item) {
      const key=item.__workspaceAssetKey, node=drawn.get(key), asset=views.get(key);
      if (node?.offsetWidth && node.querySelector('mjx-container')) return node.offsetWidth/(2*width);
      probe.className='sheaf-canvas-label is-'+asset.kind;
      content.replaceChildren(options.inlineAssetMath(sanitizeMathLabel(item.name,asset.kind==='variety'?'X':'\\mathcal{E}'),asset.plainName || item.name));
      return probe.offsetWidth/(2*width);
    }
    const occupied=[...placed].map(v=>[v.labelX,v.labelY,radius(v)]);
    for (const label of refs.canvasLabels.querySelectorAll('.is-map')) occupied.push([label.offsetLeft/width,label.offsetTop/height,label.offsetWidth/(2*width)]);
    for (const item of items) if (!placed.has(item)) {
      const known=varieties.filter(v=>placed.has(v)), base=known.find(v=>v.id===item.baseVarietyId);
      const r=radius(item), margin=Math.max(r,24/width);
      const free=(x,y)=>!occupied.some(([a,b,w])=>Math.abs(a-x)<r+w+.01 && Math.abs(b-y)<.15);
      const candidates=[];
      if (base) {
        for (let j=-Math.floor(1/dy);j<=1/dy;j++) for (let i=-Math.floor(1/dx);i<=1/dx;i++) {
          const x=base.labelX+i*dx, y=base.labelY+j*dy;
          if (x<margin || x>1-margin || y<24/height || y>1-24/height || !free(x,y)) continue;
          candidates.push({x,y,distance:i*i+j*j+(j>0?1.5:j?0:1e3)});
        }
        // Favor nearby positions above the base and use its own row last.
        candidates.sort((a,b)=>a.distance-b.distance || a.y-b.y || b.x-a.x);
      }
      if (candidates.length) place(item,candidates[0].x,candidates[0].y);
      else {
        // Keep the old scan for independent objects and a completely full grid.
        const last=known.sort((a,b)=>b.labelX-a.labelX)[0];
        let x=base?.labelX??(last?last.labelX+dx:.5), y=Math.max(.09,base?base.labelY-dy:last?.labelY??.5);
        for (let i=0;i<Math.ceil(1/dx)*Math.ceil(1/dy);i++) {
          if (x>.96) { x=.05; y+=dy; if (y>.92) y=.09; }
          if (free(x,y)) break;
          x+=dx;
        }
        place(item,Math.min(x,.96),y);
      }
      occupied.push([item.labelX,item.labelY,r]);
      const key=item.__workspaceAssetKey;
      __workspaceAutoPlaced.set(key,{base:views.get(key)?.data?.base,x:item.labelX,y:item.labelY});
    }
    probe.remove();
    return;
  }
  // Work backwards from targets. A second source uses the next free row or column.
  const pending=new Map(varieties.map(v=>[v.id,v])), grid=new Map(), targets=new Map();
  for (const v of varieties) targets.set(v.id,[]);
  for (const {domainKind,domainId:a,codomainId:b} of visibleCanvasMaps()) if (domainKind==='variety' && a!==b && pending.has(a) && pending.has(b)) targets.get(a).push(b);
  const dim=v=>{try{return window.MathWorkspaceSheafModel.dimension(views.get(v.__workspaceAssetKey),assets);}catch{return NaN;}};
  while (pending.size) {
    // Break a cycle by treating its first remaining vertex as a target.
    const id=[...pending.keys()].find(id=>targets.get(id).every(t=>grid.has(t)))??pending.keys().next().value;
    const ends=targets.get(id).filter(t=>grid.has(t));
    let x=ends.length?Infinity:Math.max(-1,...[...grid.values()].map(p=>p.x))+1, y=ends.length?Infinity:0, vertical=false;
    for (const t of ends) {
      const p=grid.get(t), down=dim(pending.get(id))>=dim(p.base);
      x=Math.min(x,p.x-(down?0:1)); y=Math.min(y,p.y-(down?1:0)); vertical||=down;
    }
    while ([...grid.values()].some(p=>p.x===x && p.y===y)) { if (vertical) x--; else y++; }
    grid.set(id,{x,y,base:pending.get(id),row:sheaves.filter(s=>s.baseVarietyId===id)});
    pending.delete(id);
  }
  const cells=[...grid.values()], top=Math.min(...cells.map(p=>p.y)), points=[];
  let col=0;
  for (const x of [...new Set(cells.map(p=>p.x))].sort((a,b)=>a-b)) {
    const column=cells.filter(p=>p.x===x).sort((a,b)=>a.y-b.y);
    let free=top;
    for (const {y,base,row} of column) {
      const line=Math.max(free,y);
      points.push([base,col,line]);
      row.forEach((s,i)=>points.push([s,col+i,line+(y===top?-1:1)]));
      free=line+(row.length && y!==top?2:1);
    }
    col+=Math.max(1,...column.map(p=>p.row.length));
  }
  const ys=points.map(p=>p[2]), min=Math.min(...ys), max=Math.max(...ys);
  for (const [item,x,y] of points) place(item,.5+(x-(col-1)/2)*Math.min(dx,.9/col),.5+(y-(min+max)/2)*Math.min(dy,1/(max-min+1)));
}
__editor.setAssetAdapter({panel(config) {
  const categoryOverview = config.operation === 'category-diagram';
  if (config.operation !== 'sheaf-view' && !categoryOverview) return false;
  if (categoryOverview) __workspaceConfigureCategoryOverview();
  else {
    const materialize=__workspaceMaterializeSheaves;
    __workspaceMaterializeSheaves=(assets,ids)=>{materialize(assets,ids);__workspaceArrangeSheafOverview(assets);__workspaceSpreadMaps();};
  }
  const assetRef = item => {
    const key=item?.__workspaceAssetKey || '', split=key.indexOf(':');
    return split<0 ? null : {kind:key.slice(0,split),id:key.slice(split+1)};
  };
  const style = document.createElement('style');
  style.textContent = '.workspace-native-content>.sheaf-stage{height:100%!important;min-height:0!important;padding:0!important;box-sizing:border-box;border:1px solid var(--border);border-radius:4px;background:#fffdf8}';
  document.head.append(style);
  __workspaceConfigureOverviewArrows();
  const stage=refs.canvas.closest('.sheaf-stage');
  let pick=null, lastTap=null;
  const hint=document.createElement('span');
  function setPick(kind,keys,choose,create,domain) {
    if (!kind && !pick) return;
    const wasCreating=pick?.create;
    pick=kind ? {kind:create||kind,domain,keys,choose,create} : null;
    if (create || wasCreating) options.onOverviewCandidates(create ? {...pick,stage} : null);
    lastTap=null;
    state.suppressLabelClickUntil=0;
    hint.hidden=!pick;
    const what=create==='map'?(domain?'the codomain':'the domain'):'a '+kind;
    hint.textContent=pick?(window.matchMedia('(pointer: coarse)').matches?'Tap ':'Click ')+what+'.':'';
    renderCanvas(state.lastResult);
  }
  function pickForCreation(type,domain) {
    const keys=new Set(visibleCanvasVarieties().map(v=>v.__workspaceAssetKey));
    setPick('variety',keys,key=>{
      if (type==='map' && !domain) return pickForCreation(type,key);
      setPick(null);
      options.onOverviewPick(type,domain?{domain,codomain:key}:{base:key});
    },type,domain);
  }
  if (!categoryOverview) {
    __workspaceConfigureArrowEnds();
    hint.hidden=true;
    hint.className='hint';
    hint.style.cssText='position:absolute;top:10px;left:10px;z-index:3;pointer-events:none';
    stage.append(hint);
    const paint=renderCanvas, role=activeMapEndpointRole;
    renderCanvas=function(result) {
      state.canvasPickEnabled=!!pick;
      paint(result);
      options.onOverviewVarieties?.(visibleCanvasVarieties().length>0);
      for (const label of refs.canvasLabels.querySelectorAll('[data-object-kind]')) {
        const key=objectByKind(label.dataset.objectKind,label.dataset.objectId)?.__workspaceAssetKey;
        if (key) label.dataset.workspaceAssetKey=key;
      }
    };
    activeMapEndpointRole=(kind,id)=>pick?null:role(kind,id);
    activePickFlow=()=>pick && ({
      available:()=>true, candidate:(kind,id)=>pick.keys.has(objectByKind(kind,id)?.__workspaceAssetKey),
      selectedState:(kind,id)=>pick.domain && objectByKind(kind,id)?.__workspaceAssetKey===pick.domain?'domain':null,
      candidateClass:pick.domain?'is-map-codomain-candidate':'is-pick-candidate',
      handle:(kind,id)=>pick.choose(objectByKind(kind,id).__workspaceAssetKey)
    });
  }
  refs.clearCanvas.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();options.onOverviewAction?.('clear');},{capture:true});
  const setProjectionReadOnly = __workspaceSetProjectionReadOnly;
  __workspaceSetProjectionReadOnly = function(locked) { setProjectionReadOnly(locked); refs.clearCanvas.disabled=false; };
  const collect = document.createElement('button');
  collect.type = 'button';
  collect.className = 'btn btn-ghost canvas-collect-button';
  collect.dataset.workspaceCollectAssets = 'true';
  collect.textContent = 'collect';
  collect.title = categoryOverview ? 'Show all category and functor Assets on this overview' : 'Show all variety, sheaf and map Assets on this overview';
  collect.addEventListener('click', () => options.onOverviewAction?.('collect'));
  const fit=document.createElement('button');
  fit.type='button';
  fit.className=refs.clearCanvas.className;
  fit.dataset.workspaceFit='';
  fit.textContent='Fit';
  fit.hidden=true;
  fit.addEventListener('click',event=>{
    event.stopPropagation();
    if (fitted) applyView(fitted);
  });
  refs.clearCanvas.parentElement.append(collect,fit);
  // Dragging out removes membership in this overview, preserving Assets.
  removeCanvasObject = (kind,id) => {
    const item = objectByKind(kind,id);
    return item?.__workspaceAssetKey ? options.onRemoveOverviewAsset?.(item.__workspaceAssetKey) : false;
  };
  const finishLabelDrag = finishCanvasLabelDrag;
  finishCanvasLabelDrag = function(event) {
    const drag=state.labelDrag;
    if (drag) {
      drag.canvasRect = stage.getBoundingClientRect();
      if (event?.type === 'pointercancel') drag.moved = false;
    }
    const result=finishLabelDrag(event);
    if (!categoryOverview && drag) {
      if (drag.moved) renderCanvas(state.lastResult);
      // The first selection replaces the label, so native dblclick has no stable target.
      const key=!drag.moved && event.type==='pointerup' && drag.item.__workspaceAssetKey;
      if (key && key===lastTap?.key && event.timeStamp-lastTap.time<400) {
        lastTap=null; options.onOverviewModify(key);
      } else lastTap=key?{key,time:event.timeStamp}:null;
    }
    return result;
  };
  startMapCanvasDrag = () => {};
  selectObject = function(kind,id,redraw=true) {
    const item = objectByKind(kind,id);
    if (!item?.__workspaceAssetKey) return false;
    state.activeVarietyId = kind==='variety' ? id : kind==='sheaf' ? item.baseVarietyId : null;
    state.activeSheafId = kind==='sheaf' ? id : null;
    state.activeMapId = kind==='map' ? id : null;
    state.activeSequenceId = null; state.activeGlobalInvariantId = null;
    state.inputMode = 'modify';
    __workspaceSetCanvasAppearanceTargetFromNative(kind,id);
    if (redraw) {
      const focused = refs.canvasLabels.getRootNode().activeElement?.closest('[data-object-kind][data-object-id]');
      const focusId = focused?.dataset.objectId, focusKind = focused?.dataset.objectKind;
      renderCanvas(state.lastResult);
      if (focusId) [...refs.canvasLabels.querySelectorAll('[data-object-kind][data-object-id]')].find(label=>label.dataset.objectId===focusId&&label.dataset.objectKind===focusKind)?.focus({preventScroll:true});
    } else {
      if (!categoryOverview) for (const control of refs.canvasLabels.querySelectorAll('[data-map-control]'))
        if (control.dataset.mapId!==id) control.remove();
      for (const label of refs.canvasLabels.querySelectorAll('[data-object-kind][data-object-id]')) label.classList.toggle('is-active',label.dataset.objectKind===kind&&label.dataset.objectId===id);
    }
    options.onSelectAsset?.(assetRef(item));
    return true;
  };
  const startLabelDrag = startCanvasLabelDrag;
  startCanvasLabelDrag = function(target,event) {
    const result = startLabelDrag(target,event);
    if (state.labelDrag) selectObject(target.dataset.objectKind,target.dataset.objectId,false);
    return result;
  };
  let fitted=null, holdView=false;
  function applyView({scale,offsetX,offsetY}) {
    const view=__workspaceSceneView;
    Object.assign(view,{width:fitted.width,height:fitted.height,scale,offsetX,offsetY});
    view.scene.style.transform='translate('+offsetX+'px,'+offsetY+'px) scale('+scale+')';
    fit.hidden=Math.abs(scale-fitted.scale)<1e-6 && Math.abs(offsetX-fitted.offsetX)<.01 && Math.abs(offsetY-fitted.offsetY)<.01;
    if (fit.hidden) holdView=false;
  }
  // Keep the scene point under the cursor (or the moving midpoint) fixed.
  function moveView(from,to,factor=1) {
    if (!fitted || state.labelDrag || state.mapControlDrag) return;
    const view=__workspaceSceneView, rect=view.scene.getBoundingClientRect();
    const scale=factor===1?view.scale:clamp(view.scale*factor,fitted.scale/2,fitted.scale*4);
    const change=1-scale/view.scale;
    applyView({scale,offsetX:view.offsetX+to.x-from.x+(from.x-rect.left)*change,
      offsetY:view.offsetY+to.y-from.y+(from.y-rect.top)*change});
    holdView=!fit.hidden;
  }
  stage.addEventListener('wheel',event=>{
    if (!event.ctrlKey || !fitted) return;
    event.preventDefault();
    const unit=event.deltaMode===1?16:event.deltaMode===2?stage.clientHeight:1;
    moveView(event,event,Math.exp(-event.deltaY*unit*.002));
  },{passive:false});
  let blankPress=null;
  const isBlank = event => {
    if (event.target.closest('[data-object-kind],[data-map-control],button,input,select,textarea,a')) return false;
    const rect=refs.canvas.getBoundingClientRect();
    const x=Math.floor((event.clientX-rect.left)*refs.canvas.width/rect.width),y=Math.floor((event.clientY-rect.top)*refs.canvas.height/rect.height);
    // Painted arrows are not blank, even though their canvas ignores hits.
    return x<0 || y<0 || x>=refs.canvas.width || y>=refs.canvas.height || refs.canvas.getContext('2d').getImageData(x,y,1,1).data[3]===0;
  };
  const touches=new Map();
  function midpoint() {
    const [a,b]=touches.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  stage.style.touchAction='none';
  stage.addEventListener('pointerdown',event=>{
    blankPress=null;
    if (event.button!==0 || event.target.closest('.canvas-corner-actions')) return;
    if (event.pointerType==='touch') {
      touches.set(event.pointerId,event);
      if (touches.size>1) {
        // The first finger may already have grabbed a label or a curve handle.
        const first=touches.values().next().value;
        const cancel={type:'pointercancel',pointerId:first.pointerId};
        if (state.labelDrag) finishCanvasLabelDrag(cancel);
        if (state.mapControlDrag?.field) state.mapControlDrag.target.onpointercancel(cancel);
        else if (state.mapControlDrag) finishMapControlDrag(cancel);
        for (const id of touches.keys()) stage.setPointerCapture(id);
        event.stopPropagation();
        return;
      }
    }
    if (isBlank(event)) {
      blankPress={start:event,last:event,moved:false};
      stage.setPointerCapture(event.pointerId);
    }
  },{capture:true});
  stage.addEventListener('pointermove',event=>{
    if (touches.has(event.pointerId)) {
      const before=touches.size===2 && midpoint();
      touches.set(event.pointerId,event);
      if (before) {
        const after=midpoint();
        moveView(before,after,after.span/before.span);
        return;
      }
    }
    if (blankPress?.start.pointerId!==event.pointerId || !event.buttons) return;
    const {start,last,moved}=blankPress;
    if (!moved && Math.hypot(event.x-start.x,event.y-start.y)<=4) return;
    blankPress.moved=true;
    blankPress.last=event;
    moveView(last,event);
  });
  function endPointer(event) {
    touches.delete(event.pointerId);
    if (event.type==='pointercancel') blankPress=null;
    if (state.labelDrag?.moved || state.mapControlDrag?.moved || state.mapControlDrag?.field) holdView=true;
    // Keep view gestures out of the editor's bubbling change notifications.
    if (blankPress?.moved || event.target===fit || (event.target===stage && !blankPress)) event.stopPropagation();
  }
  stage.addEventListener('pointerup',endPointer,true);
  stage.addEventListener('pointercancel',endPointer,true);
  stage.addEventListener('click',event=>{
    const press=blankPress;blankPress=null;
    if (press?.moved) { event.stopPropagation(); return; }
    if (!press || !isBlank(event) || state.labelDrag || state.mapControlDrag) return;
    if (pick) return setPick(null);
    lastTap=null;
    state.activeVarietyId=null;state.activeSheafId=null;state.activeMapId=null;
    state.activeSequenceId=null;state.activeGlobalInvariantId=null;
    __workspaceSetCanvasAppearanceTarget(null);
    renderCanvas(state.lastResult);
    options.onSelectAsset?.(null);
  });
  __editor.mountObjectSurfaces({content:[refs.canvas.closest('.sheaf-stage')]});
  const fitWholeScene = __workspaceUpdateSceneTransform;
  __workspaceUpdateSceneTransform = function() {
    const stage = __workspaceSceneStage(), scene = __workspaceSceneView?.scene;
    if (!stage || !scene || !stage.clientWidth || !stage.clientHeight) return false;
    // Keep the pointer-to-scene transform steady throughout a drag.
    if (state.labelDrag || state.mapControlDrag) return true;
    const points = [];
    for (const label of refs.canvasLabels.querySelectorAll('.sheaf-canvas-label,.sheaf-map-control')) {
      if (!label.offsetWidth || !label.offsetHeight) continue;
      const x = label.offsetLeft, y = label.offsetTop;
      points.push({x:x-label.offsetWidth/2,y:y-label.offsetHeight/2},{x:x+label.offsetWidth/2,y:y+label.offsetHeight/2});
    }
    const labels = canvasObjectLabels(__workspaceSceneCanonical.width,__workspaceSceneCanonical.height);
    for (const map of visibleCanvasMaps()) {
      const endpoints = mapEndpointLabels(map,labels);
      if (!endpoints) continue;
      const path = mapRawCurveGeometry(map,endpoints.from,endpoints.to,__workspaceSceneCanonical.width,__workspaceSceneCanonical.height);
      for (const segment of path?.segments || []) points.push(segment.start,segment.c1,segment.c2,segment.end);
    }
    const valid = points.filter(point=>Number.isFinite(point?.x)&&Number.isFinite(point?.y));
    if (!labels.length || !valid.length) { fitted=null; holdView=false; fit.hidden=true; return fitWholeScene(); }
    const left = Math.min(...valid.map(p=>p.x)), right = Math.max(...valid.map(p=>p.x));
    const top = Math.min(...valid.map(p=>p.y)), bottom = Math.max(...valid.map(p=>p.y));
    const width = stage.clientWidth, height = stage.clientHeight - (categoryOverview ? 0 : refs.clearCanvas.parentElement.offsetHeight + 10);
    const view=__workspaceSceneView;
    const keep=fitted && width===view.width && height===view.height && (holdView || !categoryOverview &&
        left*view.scale+view.offsetX>=0 && right*view.scale+view.offsetX<=width &&
        top*view.scale+view.offsetY>=0 && bottom*view.scale+view.offsetY<=height);
    const scale = Math.min(1.25,Math.max(1,width-48)/Math.max(1,right-left),Math.max(1,height-48)/Math.max(1,bottom-top));
    const offsetX = width/2-(left+right)*scale/2, offsetY = height/2-(top+bottom)*scale/2;
    fitted={width,height,scale,offsetX,offsetY};
    applyView(keep?view:fitted);
    return true;
  };
  let fitQueued = false;
  new MutationObserver(()=>{
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(()=>{fitQueued=false;__workspaceUpdateSceneTransform();});
  }).observe(refs.canvasLabels,{childList:true,subtree:true});
  __editor.setAssetAdapter({
    layout: () => allCanvasObjects().filter(item=>item.__workspaceAssetKey).map(item=>({
      key:item.__workspaceAssetKey,active:item.__workspaceAssetKey===__workspaceAppearanceTargetKey,
      point:__workspaceRecordKind(item)==='map'
        ? {x:Number(item.labelT),y:Number(item.labelOffset),mode:'map-curve',curve:__workspaceClone(item.curve),defaultBendPx:Number(item.defaultBendPx),modified:item.modified===true,hidden:item.hiddenOnCanvas===true}
        : {x:Number(item.labelX),y:Number(item.labelY),hidden:item.hiddenOnCanvas===true}
    })),
    capture: () => ({layout:__editor.captureAssetLayout()}),
    result: () => ({text:__workspaceAssetsCurrent.map(asset=>asset.name).join('\n')}),
    io(action,ref) {
      if (!categoryOverview && action==='pick') return typeof ref==='string'?pickForCreation(ref):setPick(ref?.kind,ref?.keys,ref?.choose);
      if (action==='picking') return pick;
      if (action==='arrow-crossing') return __workspaceArrowCrossing();
      if (action === 'selection') {
        const item = __workspaceAppearanceObject();
        return assetRef(item);
      }
      if (action === 'select' || action === 'add' && !categoryOverview) {
        const item=allCanvasObjects().find(item=>item.__workspaceAssetKey===__workspaceAssetKey(ref));
        if (item && action === 'add') item.hiddenOnCanvas=false;
        return item ? selectObject(__workspaceRecordKind(item),item.id) : false;
      }
      if (action === 'hide') { const item=allCanvasObjects().find(item=>item.__workspaceAssetKey===ref); if(item)hideCanvasObject(__workspaceRecordKind(item),item.id); return !!item; }
      if (categoryOverview && action === 'export') return options.onExportOverview?.(ref);
      if (action === 'layout') {
        for (const point of ref) {
          const item=allCanvasObjects().find(item=>item.__workspaceAssetKey===(point.id||point.key));
          const pos=point.point||point;
          if (item) __workspaceProjectionLayout(item,{viewPosition:pos});
          if (item && !categoryOverview && __workspaceRecordKind(item)!=='map' && Number.isFinite(pos.x) && Number.isFinite(pos.y))
            Object.assign(item,{labelX:pos.x,labelY:pos.y});
        }
        renderCanvas(state.lastResult); return true;
      }
    }
  });
  __workspaceUpdateSceneTransform();
  return true;
}});
`;

// Workspace adapters execute inside the historical calculators' lexical scopes.
// They expose typed object projection without changing standalone source pages.
const common = String.raw`
let __objectPanel = null, __objectCard = null, __objectStale = false;
const __objectKey = ref => ref ? ref.kind + ':' + ref.id : '';
const __objectSync = (id, value) => {
  const control = document.getElementById(id);
  if (control) window.CalculatorInputSettings.syncEditableValue(control, String(value));
};
function __objectConfigure(config) {
  __objectPanel = config;
  const css = document.createElement('style');
  css.textContent = '.workspace-object-content>.card-head{display:none!important}.workspace-object-content{border:0!important;margin:0!important;max-height:none!important}.workspace-object-content>.card-body{padding:4px!important;max-height:none!important}.workspace-object-content [data-import-export-trigger],.workspace-object-content .card-pin-btn{display:none!important}.workspace-card-inspector{display:block!important}.workspace-object-content .decomposition-output{max-height:650px}.workspace-object-content #lie-dominant-canvas-btn{display:none!important}';
  if(config.mode==='input')css.textContent+='.workspace-view-card{border:0!important;box-shadow:none!important}.workspace-view-card>.panel-title>.panel-title-text{display:none!important}.workspace-view-card>.panel-title{border:0!important}';
  document.head.append(css);
  // The inspector has its own shadow root and therefore its own stylesheet.
  __editor.inspectorShadow?.append(css.cloneNode(true));
  if (config.mode === 'property') {
    __objectCard = document.getElementById(config.marker)?.closest('.card');
    if (!__objectCard) throw new Error('The requested property renderer is unavailable.');
    __objectCard.classList.add('workspace-object-content');
    __objectCard.classList.remove('collapsed');
    __editor.setCardVisible(__objectCard.dataset.workspaceCardId, true);
    __objectCard.addEventListener('click', event => {
      if (!event.target.closest('[data-shortcut-primary],button[id^="compute"]')) return;
      queueMicrotask(() => {
        if (__objectHasResult(__objectPanel.operation)) __objectStale = false;
        __editor.notifyChange({ interaction: 'object-compute' });
      });
    });
  }
  __objectConfigureSpecific(config);
  return true;
}
__editor.setAssetAdapter({
  panel: __objectConfigure,
  apply: (snapshot, ref, properties, binding = {}) => {
    const find = ref => snapshot.assets.find(asset => __objectKey(asset) === __objectKey(ref));
    const objects = Object.fromEntries(Object.entries(binding.refs || { lambda: ref }).map(([role, ref]) => [role, find(ref)]));
    __objectProject(objects, binding);
    return true;
  },
  collect: () => __objectRows(),
  capture: () => __objectCard ? [...__objectCard.querySelectorAll('input[id],select[id],textarea[id]')].filter(control => !control.readOnly && !control.disabled).map(control => ({ id: control.id, value: control.value, checked: control.type === 'checkbox' ? control.checked : undefined })) : [],
  result: () => __objectCard ? { text: (__objectCard.querySelector('.card-body') || __objectCard).innerText || document.getElementById(__objectPanel.marker)?.textContent || '', stale: __objectStale, hasResult: __objectHasResult(__objectPanel.operation) } : null,
  io: (action, value) => {
    if (action !== 'compute-prompt' || !__objectCard) return;
    const output = document.getElementById(__objectPanel.marker);
    if (!output) return;
    __objectStale = value.status === 'stale';
    output.textContent = value.prompt;
    return true;
  }
});
`;
export const displayOptions = String.raw`
function __mountDisplayOptions(shell,options,reset,label) {
  const {details,controls}=window.MathWorkspaceObjects.displayOptions(options,label);
  if(reset) {
    const row=document.createElement('div');row.className='workspace-display-row';
    row.append(details,reset);shell.append(row);
  } else shell.append(details);
  const style=document.createElement('style');
  style.textContent='.workspace-young-display-options{flex:none;container-type:inline-size;padding:6px 0}.workspace-young-display-options>summary{cursor:pointer;color:var(--muted);font-size:.85rem;line-height:28px}.workspace-young-display-options:not([open]) .workspace-young-display-options-controls{display:none}.workspace-young-display-options-controls{display:grid;align-items:start;gap:6px;padding-top:6px}.workspace-young-display-options-controls .opt-row{margin:0}.workspace-display-row{display:grid;flex:none}.workspace-display-row>*{grid-area:1/1;min-width:0}.workspace-display-row #reset-screen{place-self:start end;margin-top:6px;z-index:1}.workspace-young-display-options>summary{width:max-content}';
  shell.append(style);
  // Only the folded-out content adds height. ResizeObserver also tracks wrapping and row changes.
  const measure=()=>optionsHeight(details.open?controls.getBoundingClientRect().height:0);
  // Apply the height before the canvas observes a shorter frame on opening.
  new MutationObserver(measure).observe(details,{attributes:true,attributeFilter:['open']});
  new ResizeObserver(measure).observe(controls);
  function optionsHeight(height) {
    const panel=__editor.host.closest('.workspace-object-panel');
    if(!panel||panel.style.getPropertyValue('--options-height')===height+'px')return;
    panel.style.setProperty('--options-height',height+'px');
    panel.dispatchEvent(new Event('workspace-options-resize',{bubbles:true}));
  }
}
`;

export const singleObjectPanel = displayOptions + String.raw`
let __youngName, __displayedYoungName;
function __objectHasResult(operation) { return operation !== 'branching' || !!_lastBranching; }
function __objectRows() { return { rows: isGeneralizedCanvasActive() ? generalizedCanvasRows.slice(0, generalizedCanvasActiveRows) : rowLengths(), type: isGeneralizedCanvasActive() ? 'generalized' : 'partition' }; }
function __objectConfigureSpecific(config) {
  if (config.mode === 'property') {
    const type = document.getElementById('lie-type'), rank = document.getElementById('lie-rank');
    type.disabled = true; rank.disabled = true;
    // The selected Lie asset owns these values. Keep the algebra description.
    type.style.display = 'none'; type.previousElementSibling.style.display = 'none';
    document.getElementById('lie-rank-wrap').style.setProperty('display', 'none', 'important');
    const sourceB = document.getElementById('br-source-b'); sourceB.readOnly = true;
    document.getElementById('br-source-b-wrap').style.setProperty('display', 'none', 'important');
    if (config.operation === 'branching') {
      const rule = document.getElementById('br-rule'); rule.disabled = true;
      rule.closest('.branching-rule-row').style.display = 'none';
    }
  } else {
    const canvasPanel = document.querySelector('.canvas-panel');
    const display = document.getElementById('showhooks')?.closest('.card-body');
    if (display && config.mode!=='view') { const details = document.createElement('details'), summary = document.createElement('summary'); summary.textContent = 'Display options'; details.append(summary, display); canvasPanel.append(details); }
    // A view grid is presentation state. Resizing must not erase the Asset.
    setGridSize = function(cols, rows, clearDiagram, customized) {
      const value = __objectRows();
      gridCols = Math.max(Math.max(0, ...value.rows), clampInt(cols, 1, MAX_GRID_COLS, gridCols));
      gridRows = Math.max(value.rows.length, clampInt(rows, 1, MAX_GRID_ROWS, gridRows));
      if (customized) gridSizeWasCustomized = true;
      blocks = Array.from({ length: gridRows }, (_, r) => Array.from({ length: gridCols }, (_, c) => c < (value.rows[r] || 0) ? 1 : 0));
      syncGridSizeInputs(); resize();
    };
    if(config.mode==='view') {
      gridCols=5; gridRows=5; gridSizeWasCustomized=true; resetBlocks(); syncGridSizeInputs();
      // Breakpoints change density, not the user's grid or mathematical data.
      handleLayoutBreakpointChange=()=>resize();
      const toolbar=document.querySelector('.canvas-toolbar');
      const shape = document.getElementById('shape-badge');
      __youngName = document.createElement('span');
      __youngName.dataset.youngViewName = '';
      const equals = document.createElement('span');
      equals.textContent = ' = ';
      equals.style.whiteSpace = 'pre';
      shape.before(__youngName, equals);
      shape.parentElement.title = 'Shape';
      const labelStyle = document.createElement('style');
      labelStyle.textContent = '.shape-indicator { font-family: var(--ws-font-ui, inherit); font-size: var(--ws-text-sm, inherit); }\n'
        + '[data-young-view-name] mjx-container { font-size: 100% !important; font-weight: inherit; margin: 0 !important; }';
      toolbar.append(labelStyle);
      const updateBadge = updateShapeBadge;
      updateShapeBadge = function() {
        if (isGeneralizedCanvasActive()) updateBadge();
        else shape.textContent = '(' + rowLengths().join(',') + ')';
      };
      const options=['showhooks','shadehooks','showcoords'].map(id=>document.getElementById(id)?.closest('label')).filter(Boolean);
      const surface=__editor.mountObjectSurfaces({content:[document.getElementById('canvas-wrap')],toolbar:[toolbar]});
      surface.shell.classList.add('workspace-young-view');
      __mountDisplayOptions(surface.shell,options);
      const style=document.createElement('style');
      style.textContent = '.workspace-young-view{container-type:inline-size}.workspace-young-view #canvas-wrap{align-items:flex-start!important}';
      style.textContent += '@container(max-width:220px){.workspace-young-view .canvas-toolbar{width:100%;gap:3px!important;padding:0!important;justify-content:space-between;margin-left:0}.workspace-young-view .shape-indicator{white-space:normal;overflow-wrap:anywhere;min-width:0}.workspace-young-view .canvas-size-inline{gap:2px;padding-left:0;border-left:none}.workspace-young-view .canvas-size-inline label{gap:2px}.workspace-young-view .canvas-size-inline input[type=number]{box-sizing:border-box;width:28px;min-width:0;padding:2px;appearance:textfield}.workspace-young-view .canvas-size-inline input::-webkit-inner-spin-button,.workspace-young-view .canvas-size-inline input::-webkit-outer-spin-button{appearance:none;margin:0}}';
      document.head.append(style);
    }
    resizeGeneralizedCanvasFromControls = function(cols, rows, customized) {
      const value = __objectRows(), active = value.rows.length;
      generalizedCanvasSideCols = Math.max(1, ...value.rows.map(Math.abs), Math.min(25, Number(cols) || generalizedSideCols()));
      generalizedCanvasRows = normalizeGeneralizedRows(value.rows, Math.max(active, Math.min(15, Number(rows) || generalizedBoardRows())));
      generalizedCanvasActiveRows = active;
      if (customized) gridSizeWasCustomized = true;
      syncGridSizeInputs(); resize();
    };
  }
}
function __objectProject(objects, binding) {
  const asset = objects.lambda, rows = asset?.data?.rows || [], current = __objectRows();
  if (JSON.stringify(current.rows) !== JSON.stringify(rows) || (asset && current.type !== asset.type)) {
    gridRows = Math.max(gridRows, rows.length, 1); gridCols = Math.max(gridCols, ...rows.map(Math.abs), 1);
    if (asset?.type === 'generalized') {
      const cols=isGeneralizedCanvasActive()?generalizedSideCols():gridCols, count=isGeneralizedCanvasActive()?generalizedBoardRows():gridRows;
      setGeneralizedCanvasRows(rows);
      generalizedCanvasSideCols=Math.max(cols, ...rows.map(Math.abs), 1);
      generalizedCanvasRows=normalizeGeneralizedRows(rows,Math.max(count,rows.length));
      generalizedCanvasActiveRows = rows.length;
    }
    else drawPartitionRows(rows);
    syncGridSizeInputs(); resize();
    __objectSync('partition-input', rows.join(', '));
  }
  if (objects.lie) { __objectSync('lie-type', objects.lie.data.family); __objectSync('lie-rank', objects.lie.data.rank); }
  if (binding.operation === 'branching') {
    __objectSync('br-rule', binding.rule || 'diag-gl'); onBranchingRuleChange();
    __objectSync('br-source-b', (objects.mu?.data?.rows || []).join(', ')); markBranchingStale();
  }
  if (__youngName && asset) {
    if (asset.name !== __displayedYoungName) {
      __displayedYoungName = asset.name;
      window.MathJax?.typesetClear?.([__youngName]);
      const name = asset.plainName || asset.name;
      // Use the workspace title glyph for a single Greek letter so it shares the toolbar font.
      if (/^\p{Script=Greek}$/u.test(name) && /^(?:\\[A-Za-z]+|\p{Script=Greek})$/u.test(asset.name)) {
        __youngName.textContent = name;
      } else {
        __youngName.textContent = '\\(' + asset.name + '\\)';
        window.MathJax?.typesetPromise?.([__youngName]).catch(() => {});
      }
    }
    updateShapeBadge();
  }
  if (binding.mode === 'property') refreshOpenCalculations();
}
` + common;

export const doubleObjectPanel = String.raw`
let __lrTarget = null;
let __powerSettings = null;
function __objectHasResult(operation) {
  const field = { lr: 'lastDecomposition', kostka: 'lastKostka', kronecker: 'lastKronecker', plethysm: 'lastPlethysm',
    schur: 'lastSchurFunctor', grassmannian: 'lastGrassmannian', polynomials: 'lastSymmetricPolynomial' }[operation];
  return !field || !!state[field] && (operation !== 'polynomials' || !state[field].failed);
}
const __renderPlethysmDecomposition = renderCoefficientDecomposition;
renderCoefficientDecomposition = function(outputId, left, terms, options) {
  if(outputId==='plethysm-out' && __powerSettings && __powerSettings.mode!=='advanced') left=(__powerSettings.mode==='symmetric'?'Sym':'∧')+'<sup>'+__powerSettings.degree+'</sup>(S<sub>'+partitionToString(state.mu.rows)+'</sub>)';
  return __renderPlethysmDecomposition(outputId,left,terms,options);
};
const __renderFullDecomposition = renderDecomposition;
renderDecomposition = function(terms, lambda, mu, type, rank, fixed) {
  if(__objectPanel?.operation==='lr') state.workspaceLRCompleteness={warning:terms.warning||'',dimensionCheck:terms.dimensionCheck||null};
  if (__lrTarget === null || __objectPanel?.operation !== 'lr') return __renderFullDecomposition(terms, lambda, mu, type, rank, fixed);
  const target = trimPartition(__lrTarget), labels = fixed ? diagramToDynkinLabels(target, rank) : null;
  const matches = term => fixed ? key(term.labels) === key(labels) : key(trimPartition(term.nu)) === key(target);
  const coefficient = terms.filter(matches).reduce((sum,term)=>sum+term.coefficient,0);
  const mode = fixed ? 'fixed ' + lieAlgebraLabel(type,rank) : 'stable ' + type;
  const output = $('schur-out'); output.replaceChildren();
  const title = document.createElement('div'); title.className='decomp-formula';
  title.textContent = 'Multiplicity of ' + partitionToString(target) + ' in ' + partitionToString(lambda) + ' ⊗ ' + partitionToString(mu) + ' (' + mode + ')'; output.append(title);
  const result = document.createElement('div'); result.dataset.lrCoefficient='';
  if (terms.warning || terms.dimensionCheck?.ok === false) { result.className='warning-text'; result.textContent='Coefficient is not certified: ' + (terms.warning || 'The decomposition failed its dimension completeness check.'); }
  else result.textContent = 'Coefficient = ' + coefficient;
  output.append(result);
  if(fixed) {const detail=document.createElement('div');detail.className='hint';detail.textContent='Target Dynkin labels: ['+labels.join(', ')+']';output.append(detail);}
};
__editor.setAssetAdapter({afterRestore: () => {
  if(__objectPanel?.operation==='lr' && state.lastDecomposition) {
    const value=state.lastDecomposition;
    // Array metadata is not preserved by the native state encoder. Store the
    // completeness certificate on state so restored targets cannot lose it.
    Object.assign(value.terms,state.workspaceLRCompleteness || (value.fixed&&__lrTarget!==null?{warning:'Saved result has no completeness certificate. Compute again.'}:{}));
    renderDecomposition(value.terms,value.lambda,value.mu,value.type,value.rank,value.fixed);__objectStale=false;
  } else if(__objectPanel?.operation==='plethysm' && state.lastPlethysm) {
    const value=state.lastPlethysm;
    renderCoefficientDecomposition('plethysm-out','s<sub>'+partitionToString(value.lambda)+'</sub> ∘ s<sub>'+partitionToString(value.mu)+'</sub>',value.terms);__objectStale=false;
  }
}});
function __objectRows() { return { rows: state.lambda.rows.slice(), type: 'partition' }; }
function __objectConfigureSpecific(config) {
  if (config.mode === 'input') {
    const style = document.createElement('style');
    style.textContent = '.double-canvas-grid{grid-template-columns:minmax(0,1fr)!important;padding:8px!important}.diagram-slot:has(#mu-canvas),.lie-inline-controls,#double-title,#slice-diagram-toggle,.diagram-label{display:none!important}.canvas-toolbar{justify-content:flex-end!important}.panel-title{padding:6px!important}.canvas-stack>.canvas-panel{overflow:hidden!important}'; document.head.append(style);
    $('grid-cols').max = '25'; $('grid-rows').max = '15';
    applyGridSize = function() {
      const rows = Math.max(state.lambda.rows.length, Math.min(15, Math.max(1, Number($('grid-rows').value) || 5)));
      const cols = Math.max(0, ...state.lambda.rows, Math.min(25, Math.max(1, Number($('grid-cols').value) || 5)));
      for (const slot of ['lambda','mu']) { state[slot].maxRows = rows; state[slot].maxCols = cols; }
      __objectSync('grid-rows', rows); __objectSync('grid-cols', cols); resizeCanvases();
    };
    // Existing listeners captured the old function before this adapter mounted.
    for (const id of ['grid-rows','grid-cols']) $(id).addEventListener('change', event => { event.stopImmediatePropagation(); applyGridSize(); }, true);
  }
  if (config.operation === 'lr') {
    const checkbox = $('fixed-rank-mode');
    // The workspace panel shows its own Stable / Fixed rank switch; this checkbox stays as hidden state.
    checkbox.closest('label').style.display = 'none';
    // No reserved blank space under a one-line output (e.g. "Inputs changed").
    $('schur-out').style.minHeight = '0';
    // Method note: one line, fixed rank only; the full explanation stays on hover.
    const note = $('schur-out').nextElementSibling;
    if (note?.classList.contains('hint')) { note.id = 'lr-method-note'; note.title = note.textContent.trim(); note.textContent = 'Fixed rank: Freudenthal characters + Brauer–Klimyk straightening.'; }
    checkbox.addEventListener('change', () => __editor.notifyChange({ interaction: 'lr-mode', fixedRank: checkbox.checked }));
  }
  if (config.operation === 'slice') {
    __editor.mountObjectSurfaces({content:[$('slice-canvas')],toolbar:[$('slice-panel').querySelector('.panel-title'),$('slice-legend')]});
    for (const id of ['slice-layer-card', 'slice-weight-info-card']) {
      const card = $(id); card.style.display = ''; card.hidden = false; card.classList.add('workspace-object-content'); card.classList.remove('collapsed'); __editor.setCardVisible(card.dataset.workspaceCardId, true);
    }
  }
}
function __objectProject(objects, binding) {
  __lrTarget = binding.operation === 'lr' && objects.nu ? objects.nu.data.rows.slice() : null;
  __powerSettings = binding.operation === 'plethysm' ? binding.settings : null;
  const partitions = ['lambda','mu'].map(slot => objects[slot]?.data?.rows || []);
  const space = objects.space?.data;
  const rows = space ? Number(space.r) : Math.max(state.lambda.maxRows, state.mu.maxRows, ...partitions.map(value => value.length), 5);
  const cols = space ? Number(space.n) - Number(space.r) : Math.max(state.lambda.maxCols, state.mu.maxCols, ...partitions.flat(), 5);
  for (const slot of ['lambda','mu']) { state[slot].maxRows = rows; state[slot].maxCols = cols; }
  __objectSync('grid-rows', rows); __objectSync('grid-cols', cols);
  if (binding.operation === 'lr') {
    $('fixed-rank-mode').checked = binding.settings.fixedRank;
    if ($('lr-method-note')) $('lr-method-note').style.display = binding.settings.fixedRank ? '' : 'none';
    __objectSync('lie-type', objects.lie?.data.family ?? 'A');
    __objectSync('lie-rank', objects.lie?.data.rank ?? 3);
    window.onTypeChange();
  } else if (objects.lie) {
    __objectSync('lie-type', objects.lie.data.family); __objectSync('lie-rank', objects.lie.data.rank); window.onTypeChange();
  }
  ['lambda','mu'].forEach((slot, index) => {
    if (JSON.stringify(state[slot].rows) !== JSON.stringify(partitions[index])) setDiagram(slot, partitions[index]);
    __objectSync(slot + '-partition', partitions[index].join(', '));
  });
  if (binding.mode === 'property') {
    updateStats({ force: true }); updateInvariants(); renderSymmetricPolynomialProduct();
    if (binding.operation === 'slice') {
      updateSliceCard();
      if (!$('open-slice-btn').disabled) { openSlice(); refreshSlice(); }
    }
  }
  resizeCanvases();
}
` + common;

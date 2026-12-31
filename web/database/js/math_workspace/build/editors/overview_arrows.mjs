// Shared overview presentation: retain center-anchored editable curves, trim
// only the painted path, and keep label backgrounds below the arrow strokes.
export const overviewArrowPresentation = String.raw`
function __workspaceSpreadMaps() {
  const {width,height}=__workspaceSceneCanonical;
  const labels=canvasObjectLabels(width,height), placed=[];
  // Arrows already shown keep their bend, new ones take a free one.
  const rank=map=>map.curve ? map.modified?0:1 : 2;
  for (const map of [...state.maps].sort((a,b)=>rank(a)-rank(b))) {
    const shown=rank(map);
    if (shown) {
      // Reversing the arrow reverses the normal, so the opposite bend is occupied.
      const used=new Set(), loop=isSelfMap(map), old=map.defaultBendPx||0;
      for (const other of placed) {
        if (other.domainId===map.domainId && other.codomainId===map.codomainId) used.add(other.defaultBendPx||0);
        if (other.domainId===map.codomainId && other.codomainId===map.domainId) used.add(-other.defaultBendPx||0);
      }
      const slots=loop?[0,120,240]:MAP_BEND_SLOTS;
      const bend=map.defaultBendPx=shown===1 && !used.has(old) ? old : slots.find(b=>!used.has(b))??0;
      // The layout may have moved both ends. Only a curve the user shaped keeps its form.
      map.curve=null;
      const ends=mapEndpointLabels(map,labels);
      if (ends) {
        ensureMapCurve(map,ends.from,ends.to,width,height);
        // Three loop anchors put both end squares within the same hit area.
        if (loop || bend) map.curve=standardMapCurve(ends.from,ends.to,width,height,loop?4:2,bend);
      }
    }
    placed.push(map);
  }
}
function __workspaceArrowPath(map,ends,width,height) {
  return isStraightMapCurve(map.curve) ? clippedStraightPathFallback(ends.from,ends.to)
    : mapCurveGeometry(map,ends.from,ends.to,width,height);
}
function __workspaceArrowCrossing() {
  const {width,height}=__workspaceSceneCanonical, labels=canvasObjectLabels(width,height);
  const names=[...refs.canvasLabels.querySelectorAll('[data-object-kind="map"]')];
  for (const map of visibleCanvasMaps()) {
    const ends=mapEndpointLabels(map,labels);
    if (!ends) continue;
    const path=__workspaceArrowPath(map,ends,width,height);
    if (!path) continue;
    for (const label of names) {
      if (label.dataset.objectId===map.id || !label.offsetWidth) continue;
      const x=label.offsetLeft,y=label.offsetTop;
      const {point}=pointOnBezierPathByArcRatio(path,closestBezierPathRatio(path,x,y));
      if (Math.abs(point.x-x)<=label.offsetWidth/2 && Math.abs(point.y-y)<=label.offsetHeight/2)
        return {domain:objectByKind(map.domainKind,map.domainId).__workspaceAssetKey, map:label.dataset.workspaceAssetKey};
    }
  }
}
function __workspaceConfigureArrowEnds() {
  const controls=mapCurveControlLabels, start=startMapControlDrag, draw=drawMapArrow;
  const clip=clippedArrowEndpoints, inside=pointInsideEstimatedLabel, offset=labelExitOffset;
  const style=document.createElement('style');
  style.textContent='.workspace-sheaf-scene .sheaf-map-control.is-endpoint[data-map-id]{z-index:4;cursor:grab;width:24px;height:24px}.workspace-sheaf-scene .sheaf-map-control.is-endpoint[data-map-id]::before{inset:5px}';
  document.head.append(style);
  let drag=null;
  mapCurveControlLabels=function(labels,width,height) {
    if (state.canvasPickEnabled) return [];
    const map=selectedMap(), item=map || selectedSheaf();
    const asset=item && __workspaceAssetsCurrent.find(a=>__workspaceAssetKey(a)===item.__workspaceAssetKey);
    const list=controls(labels,width,height).filter(c=>!c.disabled);
    if (!asset || item.hiddenOnCanvas) return list;
    const add=(control,field,p,label)=>{
      // Move the square off the label, leaving its centre free to start a label drag.
      const dx=p.x-label.x,dy=p.y-label.y,shift=9/Math.max(1,Math.hypot(dx,dy));
      list.push({mapId:item.id,control,x:p.x+dx*shift,y:p.y+dy*shift,
        className:'sheaf-map-control is-anchor is-endpoint',title:'Drag to change '+field,ariaLabel:'Change '+field});
    };
    if (map && ['ordinary','sheaf'].includes(asset.type)) {
      const ends=mapEndpointLabels(map,labels);
      if (!ends) return list;
      const path=__workspaceArrowPath(map,ends,width,height);
      if (path) {
        add('anchor:0','domain',path.segments[0].start,ends.from);
        add('anchor:'+(path.anchors.length-1),'codomain',path.segments.at(-1).end,ends.to);
      }
    } else if (asset.kind==='sheaf' && (window.MathWorkspaceSheafModel.direct.has(asset.type) ||
        asset.type==='tensor' && !window.MathWorkspaceSheafModel.tensorParents(asset.data).length)) {
      const byId=canvasLabelMap(labels), from=byId.get('sheaf:'+item.id), to=byId.get('variety:'+item.baseVarietyId);
      const line=from && to && clip(from,to);
      if (line) add('base','base variety',{x:line.x2,y:line.y2},to);
    }
    return list;
  };
  // Preview only the painted end. Never write temporary coordinates to the asset or curve.
  pointInsideEstimatedLabel=(p,label,extra)=>label!==drag?.point && inside(p,label,extra);
  labelExitOffset=(label,x,y)=>label===drag?.point?0:offset(label,x,y);
  clippedArrowEndpoints=(from,to)=>clip(from,drag?.field==='base' && from.objectId===drag.item.id && to.objectKind==='variety'?drag.point:to);
  drawMapArrow=function(ctx,map,from,to,...rest) {
    if (map===drag?.item) {
      if (drag.field==='domain') from=drag.point;
      else to=drag.point;
    }
    draw(ctx,map,from,to,...rest);
  };
  startMapControlDrag=function(target,event) {
    // On a short curve an end square can overlap a bend handle's hit area.
    const point=__workspaceScenePoint(event.clientX,event.clientY);
    const distance=node=>Math.hypot(node.offsetLeft-point.x,node.offsetTop-point.y);
    for (const node of target.getRootNode().elementsFromPoint(event.clientX,event.clientY))
      if (node.dataset?.mapControl && distance(node)<distance(target)) target=node;
    if (!target.classList.contains('is-endpoint')) return start(target,event);
    event.preventDefault();
    target.focus({preventScroll:true});
    const control=target.dataset.mapControl, field=control==='base'?'base':control==='anchor:0'?'domain':'codomain';
    const item=field==='base'?selectedSheaf():selectedMap(), kind=item.domainKind||'variety';
    const candidates=[...refs.canvasLabels.querySelectorAll('[data-object-kind="'+kind+'"]')];
    for (const node of candidates) {
      node.classList.remove('is-map-domain','is-map-codomain');
      node.classList.add('is-pick-candidate');
    }
    drag=state.mapControlDrag={item,field,point,target};
    target.setPointerCapture(event.pointerId);
    target.onpointermove=e=>{
      const p=drag.point=__workspaceScenePoint(e.clientX,e.clientY);
      target.style.left=p.x+'px';target.style.top=p.y+'px';
      redrawCanvasSurface();
    };
    target.onpointerup=target.onpointercancel=e=>{
      const hit=e.type==='pointerup' && candidates.find(node=>!pointOutsideRect(e.clientX,e.clientY,node.getBoundingClientRect()));
      drag=state.mapControlDrag=null;
      renderCanvas(state.lastResult);
      if (hit) options.onOverviewEndpoint(item.__workspaceAssetKey,field,hit.dataset.workspaceAssetKey);
    };
  };
  const update=updateMapOverlayPositions;
  updateMapOverlayPositions=function(map) {
    update(map);
    if (map.id!==state.activeMapId) return;
    const {canvasWidth:w,canvasHeight:h}=state;
    for (const c of mapCurveControlLabels(canvasObjectLabels(w,h),w,h))
      if (c.className.includes('is-endpoint')) updateMapControlElement(map.id,c.control,c);
  };
}
function __workspaceConfigureOverviewArrows() {
  const projectLayout=__workspaceProjectionLayout;
  __workspaceProjectionLayout=function(item,asset) {
    const map=Object.hasOwn(item,'domainId') && Object.hasOwn(item,'codomainId');
    const previous=map && state.maps.find(value=>value.__workspaceAssetKey===item.__workspaceAssetKey);
    const endpointsChanged=previous && ['domainKind','domainId','codomainKind','codomainId'].some(key=>previous[key]!==item[key]);
    // Old world-space curves belong to the previous endpoints. Preserve
    // visibility, but regenerate shape and label placement for a new binding.
    const projected=projectLayout(item,endpointsChanged ? {...asset,viewPosition:{hidden:asset.viewPosition?.hidden}} : asset);
    if (map && (endpointsChanged || (isSelfMap(projected) && projected.curve && (isStraightMapCurve(projected.curve) || projected.curve.anchors?.length<3)))) {
      projected.curve=null;projected.defaultBendPx=0;projected.modified=false;
      projected.labelT=DEFAULT_MAP_LABEL_T;projected.labelOffset=DEFAULT_MAP_LABEL_OFFSET;
    }
    return projected;
  };
  // Use the object center consistently for geometry and its reflected
  // incoming handle. Label-edge clipping is only a painting operation.
  selfMapEndpoint=(anchor,label)=>({x:label.x,y:label.y});
  const preserveHandles=preserveEndpointHandlesForMovedObject;
  preserveEndpointHandlesForMovedObject=function(kind,id,dx,dy,width,height) {
    if (!kind || !id || (Math.abs(dx)<.001 && Math.abs(dy)<.001)) return;
    preserveHandles(kind,id,dx,dy,width,height);
    const shift=point=>({x:point.x+dx/Math.max(1,width),y:point.y+dy/Math.max(1,height)});
    for (const map of state.maps) {
      if (map.domainKind!==kind || map.domainId!==id || !isSelfMap(map) || !map.curve || isStraightMapCurve(map.curve)) continue;
      const lastIndex=map.curve.anchors.length-1;
      map.curve.anchors=map.curve.anchors.map((anchor,index)=>index===0 || index===lastIndex ? shift(anchor) : anchor);
      // The native updater translates only the endpoint handles. Interior
      // anchors and handles stay fixed while the two ends follow the object.
      map.modified=true;
    }
  };
  const standardHandles=standardMapHandles;
  standardMapHandles=function(anchors,width,height,bendPx=0) {
    const handles=standardHandles(anchors,width,height,bendPx);
    if (anchors.length<3) return handles;
    return handles.map((handle,index)=>{
      const anchor=anchorToPoint(anchors[index],width,height),point=anchorToPoint(handle,width,height);
      const dx=point.x-anchor.x,dy=point.y-anchor.y,length=Math.hypot(dx,dy);
      if (length<1e-6) return handle;
      const neighbors=[anchors[index-1],anchors[index+1]].filter(Boolean).map(value=>anchorToPoint(value,width,height));
      const spacing=Math.min(...neighbors.map(value=>Math.hypot(value.x-anchor.x,value.y-anchor.y)));
      // A tight turn can have a tiny neighbor-to-neighbor tangent despite
      // widely spaced anchors. Keep that direction but give it useful reach.
      const reach=Math.max(length*1.5,spacing*.5),scale=reach/length;
      return {x:(anchor.x+dx*scale)/width,y:(anchor.y+dy*scale)/height};
    });
  };
  mapCurveGeometry=function(map,from,to,width,height) {
    const raw=mapRawCurveGeometry(map,from,to,width,height);
    return raw ? clipBezierPathByLabels(raw,from,to) : null;
  };
  const scene=__workspaceSceneView.scene;
  const backgrounds=document.createElement('div');
  backgrounds.className='workspace-overview-label-backgrounds';
  backgrounds.setAttribute('aria-hidden','true');
  scene.insertBefore(backgrounds,refs.canvas);
  const style=document.createElement('style');
  style.textContent='.workspace-overview-label-backgrounds{position:absolute;inset:0;z-index:0;pointer-events:none}.workspace-overview-label-backgrounds>*{pointer-events:none!important;box-sizing:border-box;padding:0}.workspace-sheaf-scene:has(>.workspace-overview-label-backgrounds)>#sheaf-canvas{position:absolute;left:0;top:0;z-index:1;background:transparent!important;pointer-events:none}.workspace-sheaf-scene:has(>.workspace-overview-label-backgrounds)>.sheaf-canvas-labels{z-index:2}.workspace-sheaf-scene:has(>.workspace-overview-label-backgrounds)>.sheaf-canvas-labels>.sheaf-canvas-label{background:transparent!important;border-color:transparent!important;box-shadow:none!important}';
  style.textContent+='.workspace-sheaf-scene:has(.is-pick-candidate,.is-map-codomain-candidate) .workspace-overview-label-backgrounds .sheaf-canvas-label.is-active{background:transparent;box-shadow:none}.workspace-sheaf-scene:has(.is-pick-candidate,.is-map-codomain-candidate) .workspace-overview-label-backgrounds .is-active:not(.is-pick-candidate,.is-map-codomain-candidate){border-color:transparent}';
  document.head.append(style);
  // The stage supplies the paper color. A transparent canvas lets the label
  // backgrounds remain visible beneath its arrows without covering glyphs.
  drawCanvasBackground=()=>{};
  function syncBackgrounds() {
    const labels=[...refs.canvasLabels.querySelectorAll('.sheaf-canvas-label')];
    backgrounds.replaceChildren();
    for (const label of labels) {
      const background=document.createElement('div');
      background.className=label.className;
      Object.assign(background.style,{left:label.style.left,top:label.style.top,width:label.offsetWidth+'px',height:label.offsetHeight+'px',maxWidth:label.style.maxWidth});
      backgrounds.append(background);
      // Resolve the calculator's existing styles, then drop its interactive
      // label classes so selectors and accessibility only see the real text.
      const computed=window.getComputedStyle(background);
      const paint={background:computed.backgroundColor,border:computed.border,borderRadius:computed.borderRadius,boxShadow:computed.boxShadow,position:'absolute',transform:'translate(-50%,-50%)'};
      background.className='workspace-overview-label-background';
      Object.assign(background.style,paint);
    }
  }
  const sizes=new ResizeObserver(syncBackgrounds);
  const labelsChanged=new MutationObserver(()=>{
    sizes.disconnect();
    refs.canvasLabels.querySelectorAll('.sheaf-canvas-label').forEach(label=>sizes.observe(label));
    syncBackgrounds();
  });
  labelsChanged.observe(refs.canvasLabels,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style']});
  const renderLabels=renderCanvasLabels;
  renderCanvasLabels=function(width,height) {
    const result=renderLabels(width,height);syncBackgrounds();return result;
  };
}
`;

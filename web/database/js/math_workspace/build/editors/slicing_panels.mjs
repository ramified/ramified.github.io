import {chrome} from './linear_category_panels.mjs';
import {displayOptions} from './object_panels.mjs';

export const slicingObjectPanel = chrome + displayOptions + String.raw`
const __sliceModel = () => window.MathWorkspaceSlicing;
const __copySlice = value => JSON.parse(JSON.stringify(value));
let __sliceSnapshot = {assets:[]}, __sliceRef = null, __sliceBinding = {}, __sliceFrame = null, __sliceTarget = null;
let __sliceApplying = false, __sliceRendering = false, __sliceNotifyQueued = false;
const __sliceLayers = new Map(), __sliceInputModes = new Map();
let __sliceSceneUI = null;
let __sceneDrag = null;
const __sceneCanRotate = () => !!__sliceFrame && state.ambientDim >= 3 && !state.activeVectorTarget;
function __publishSceneFrame(){
  // The Asset update refreshes all bound renderers, including this one.
  // Avoid drawing the expensive slice twice for each animation frame.
  if(__sliceFrame&&JSON.stringify(__sliceFrameData())!==JSON.stringify(__sliceFrame.data))__sliceNotify();
  else renderAll();
}
function __sceneRotationStart() {
  const q=orthonormalizeFrameColumns(state.frame,state.ambientDim).frame;
  const t=dot(state.p,q[2]);
  return {key:__key(__sliceFrame),q,basis:state.frame.map(v=>v.slice()),t,c:add(state.p,scale(q[2],-t))};
}
function __sceneRotate(start,dx,dy,size) {
  if(!__sceneCanRotate()||start.key!==__key(__sliceFrame))return;
  const [q1,q2,q3]=start.q,a=Math.PI*dx/size,b=Math.PI*dy/size;
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const r1=add(scale(q1,ca),scale(q3,sa));
  const horizontal3=add(scale(q1,-sa),scale(q3,ca));
  const r2=add(scale(q2,cb),scale(horizontal3,-sb));
  const r3=add(scale(q2,sb),scale(horizontal3,cb));
  const delta1=add(r1,scale(q1,-1)),delta2=add(r2,scale(q2,-1)),delta3=add(r3,scale(q3,-1));
  state.frame=start.basis.map(v=>{
    const horizontal=add(v,scale(delta1,dot(v,q1)));
    return add(add(horizontal,scale(delta2,dot(v,q2))),scale(delta3,dot(v,q3)));
  });
  state.p=add(start.c,scale(r3,start.t));
  __publishSceneFrame();
}
function __bindSceneGestures(canvas) {
  function editWeight(event,subtract=false) {
    const {x,y}=canvasPointFromEvent(event);
    let hit, distance=13*(window.devicePixelRatio||1);
    for(const o of __sceneObjects()) if(o.layer&&(o.visibleSlice||o.visibleProjection)) for(const entry of [...o.layer.entries,...o.layer.projection]) {
      if(!entry.weight||!entry.value&&(!o.layer.lattice.visibleProjection||o.layer.lattice.data.showLatticePoints===false)) continue;
      const d=Math.hypot(entry.x-x,entry.y-y);
      if(d>distance||d===distance&&!hit) continue;
      const input=options.characterInput(o.id);
      if(d<distance||input&&(!hit.input||input.formulaEdit&&!hit.input.formulaEdit)) { hit={o,entry,input}; distance=d; }
    }
    canvas.focus({preventScroll:true});
    if(!hit) return false;
    const {o,entry,input}=hit, {dynkinType,dynkinRank}=o.layer.lattice.data;
    if(o.visibleSlice&&o.style.count&&o.data.tree) { o.style.asked=entry.weight; draw(); return true; }
    let weight=entry.weight;
    const pick=module=>weight=module==='V'
      ?dominantDynkinRepresentative(dynkinCartanMatrix(dynkinType,dynkinRank),entry.weight):entry.weight;
    const note=options.pickWeight(o.id,input,pick,subtract,event.pointerType==='mouse');
    const orbit=String(weight)!==String(entry.weight);
    const text=note || (orbit?'('+entry.weight.join(', ')+') lies in the orbit of ('+weight.join(', ')+').':'');
    state.characterNote=text && {id:o.id,type:dynkinType+dynkinRank,formula:!input,text};
    draw(); return true;
  }
  canvas.tabIndex=-1;
  canvas.style.outline='none'; // Only a click focuses the canvas; Tab never reaches it.
  canvas.addEventListener('keydown',e=>{
    options.onCharacterUndo(e,__sceneObjects().map(o=>o.id));
    if(e.defaultPrevented&&e.key==='z') { state.characterNote=null; draw(); }
  });
  canvas.addEventListener('contextmenu',e=>{if(e.pointerType==='mouse'&&e.button===2&&editWeight(e,true)) e.preventDefault();});
  canvas.addEventListener('touchstart',e=>{if(e.touches.length>1)e.preventDefault();},{passive:false});
  const pointers=new Map();
  let start=null,rotation=null,dragged=false,multi=false,queued=null,frame=null,suppress=false;
  const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);};
  const flush=()=>{
    if(frame!==null)cancelAnimationFrame(frame);
    frame=null;
    const action=queued;queued=null;action?.();
  };
  const schedule=action=>{queued=action;if(frame===null)frame=requestAnimationFrame(flush);};
  const end=()=>{
    flush();const ids=[...pointers.keys()];pointers.clear();
    start=null;rotation=null;__sceneDrag=null;
    canvas.style.cursor=__sceneCanRotate()?'grab':'default';
    for(const id of ids)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  };
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    event.preventDefault();
    if(!pointers.size){
      start={x:event.clientX,y:event.clientY,threshold:event.pointerType==='mouse'?4:8};
      const rect=canvas.getBoundingClientRect();start.size=Math.max(1,Math.min(rect.width,rect.height));
      rotation=null;dragged=false;multi=false;suppress=true;
    }
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    canvas.setPointerCapture(event.pointerId);
    if(pointers.size>1){
      // A pinch supersedes the single-finger gesture, including a queued turn.
      if(!multi&&dragged&&rotation){queued=null;flush();__sceneRotate(rotation,0,0,start.size);}
      multi=true;__sceneDrag=null;
    }
  });
  function move(event) {
    const previous=pointers.get(event.pointerId);
    if(!previous||previous.x===event.clientX&&previous.y===event.clientY)return;
    const before=pointers.size===2?distance():0;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===2){
      const after=distance();
      if(before>0&&after>0){
        state.viewport.zoom=clamp(state.viewport.zoom*after/before,0.4,3);
        schedule(()=>renderAll());
      }
    }else if(!multi){
      const dx=event.clientX-start.x,dy=event.clientY-start.y;
      if(!dragged&&Math.hypot(dx,dy)<start.threshold)return;
      // Pressing the canvas may first commit a field in an open Frame panel.
      if(!dragged&&__sceneCanRotate())rotation=__sceneRotationStart();
      dragged=true;
      if(rotation&&__sceneCanRotate()){
        __sceneDrag=rotation;canvas.style.cursor='grabbing';
        schedule(()=>__sceneRotate(rotation,dx,dy,start.size));
      }
    }
  }
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',event=>{
    if(!pointers.has(event.pointerId))return;
    move(event);flush();
    const tap=!multi&&!dragged;
    pointers.delete(event.pointerId);
    if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);
    if(!pointers.size)end();
    if(tap&&!editWeight(event))handleCanvasClick(event);
    if(event.pointerType==='mouse')handleCanvasPointerMove(event);
  });
  const cancel=event=>{if(pointers.has(event.pointerId))end();};
  canvas.addEventListener('pointercancel',cancel);
  canvas.addEventListener('lostpointercapture',cancel);
  canvas.addEventListener('click',event=>{
    if(suppress&&(event.detail!==0||event.pointerType)){suppress=false;event.stopImmediatePropagation();event.preventDefault();}
  },true);
  window.addEventListener('blur',end);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)end();});
}
const __originalScenePointerMove=handleCanvasPointerMove;
handleCanvasPointerMove=function(event){
  if(__sceneDrag)return;
  __originalScenePointerMove(event);
  const canvas=$('slice-viewport');
  if(__sliceSceneUI&&canvas.style.cursor==='default'&&__sceneCanRotate())canvas.style.cursor='grab';
};
function __sceneDepthRange(t) {
  // The view box sets the range, not the objects: one thumb position is the same depth in every view.
  // A Frame placed outside the box widens it. Whole numbers keep 0 and both ends on a step.
  if(__sliceSceneUI?.depthHeld) return Number(__sliceSceneUI.depth.max);
  return Math.ceil(Math.max(state.viewport.boxRadius,Math.abs(t)-1e-9));
}
// In dimension 3 the slice is the plane q·x = t, where q is a unit normal and t is the Move slice value.
function __planeEquation(q,t) {
  const text=x=>(Math.round(x*100)/100||0).toFixed(2);
  const terms=q.map((c,i)=>Number(text(c))?text(c).replace('1.00','')+'x'+'₁₂₃'[i]:'').filter(Boolean);
  return (terms.join(' + ').replace(/\+ -/g,'- ')+' = '+text(t)).replace(/-/g,'−');
}
function __syncSceneDepth() {
  const {depth,depthRow,depthValue,equation}=__sliceSceneUI,hidden=state.ambientDim<3;
  const resized=depthRow.hidden!==hidden;
  depthRow.hidden=hidden;
  depth.disabled=hidden||!__sceneObjects().some(o=>o.visibleSlice);
  equation.textContent='';
  if(!hidden){
    const q=orthonormalizeFrameColumns(state.frame,state.ambientDim).frame[2],t=dot(state.p,q);
    if(state.ambientDim===3&&!depth.disabled)equation.textContent=__planeEquation(q,t);
    depthValue.textContent=(Math.round(t*100)/100||0).toFixed(2);
    if(!__sliceSceneUI.depthHeld){
      const r=__sceneDepthRange(t);
      depth.min=String(-r);depth.max=String(r);depth.step='0.02';depth.value=String(t);
    }
  }
  if(resized)resizeCanvas();
}
function __bindSceneDepth(depth) {
  let pending=null,frame=null;
  const flush=()=>{
    if(frame!==null)cancelAnimationFrame(frame);
    frame=null;
    if(pending===null)return;
    const {value,key}=pending;pending=null;
    if(key!==__key(__sliceFrame)||state.ambientDim<3)return;
    const q3=orthonormalizeFrameColumns(state.frame,state.ambientDim).frame[2];
    state.p=add(state.p,scale(q3,value-dot(state.p,q3)));
    __publishSceneFrame();
  };
  depth.addEventListener('pointerdown',()=>{__sliceSceneUI.depthHeld=true;});
  depth.addEventListener('input',()=>{
    pending={value:Number(depth.value),key:__key(__sliceFrame)};
    if(frame===null)frame=requestAnimationFrame(flush);
  });
  const finish=()=>{
    flush();__sliceSceneUI.depthHeld=false;
    const previous=depth.max;
    __syncSceneDepth();
    if(previous!==depth.max)draw();
  };
  depth.addEventListener('change',finish);
  depth.addEventListener('pointerup',finish);
  depth.addEventListener('pointercancel',finish);
  depth.addEventListener('lostpointercapture',finish);
  depth.addEventListener('blur',finish);
}
const __sceneObjects = () => state.objects.filter(object=>object.id!==__key(__sliceFrame)&&(__sliceBinding.references?.nodes||[]).includes(object.id));
let __sliceSourceSignature = '', __sliceFrameSignature = '', __sliceRawFrame = null;
const __originalSliceRender = renderAll, __originalReadouts = updateReadouts, __originalDirectFrame = applyDirectFrameRows, __originalSliceDraw = draw;
const __originalSourceLabel=sourceLabel;
sourceLabel=function(object) {return objectTypeKey(object)==='workspace-frame'?'frame':__originalSourceLabel(object);};
function __sliceFrameData() {
  return {ambientDimension:state.ambientDim,...(__sliceFrame?.data.dual&&{dual:true}),position:state.p.slice(),basis:frameRows(state.frame).map(row=>row.slice())};
}
function __syncBoundFrameFields(previous) {
  if(!directInputHasFocus()||!previous?.basis||!previous.position||previous.ambientDimension!==state.ambientDim)return syncDirectInputFields();
  // A direct matrix is a draft until Apply. Leave any edited cells alone,
  // while keeping the other coordinates in step with the shared Frame.
  const active=document.activeElement;
  const sync=(input,before,after)=>{
    if(input===active){
      if(input.dataset.originalValue===before)input.dataset.originalValue=after;
    }else if(input.value===before)syncInputDraft(input,after);
  };
  for(const input of $('direct-position-inputs').querySelectorAll('[data-direct-position-index]')){
    const i=Number(input.dataset.directPositionIndex);
    sync(input,formatRationalInputValue(previous.position[i]),formatRationalInputValue(state.p[i]));
  }
  for(const input of $('direct-frame-grid').querySelectorAll('[data-direct-frame-row]')){
    const i=Number(input.dataset.directFrameRow),j=Number(input.dataset.directFrameColumn);
    sync(input,formatRationalInputValue(previous.basis[i][j]),formatRationalInputValue(state.frame[j][i]));
  }
  sync($('direct-frame-import'),matrixRowsText(previous.basis),directFrameRowsText());
}
function __withOrthonormalFrame(action) {
  const raw=state.frame, candidate=orthonormalizeFrameColumns(raw,state.ambientDim);
  if (!candidate.ok) throw new Error(candidate.error);
  __sliceRawFrame=raw; state.frame=candidate.frame;
  try { return action(); } finally { state.frame=raw; __sliceRawFrame=null; }
}
draw = function() { return __panelConfig.mode && __panelConfig.mode!=='kernel' ? __withOrthonormalFrame(()=>__originalSliceDraw()) : __originalSliceDraw(); };
const __originalDynkinPicker=buildDynkinReferencePicker, __originalSliceParams=rebuildObjectParams;
const __originalLatticeParams=buildLatticeParams;
buildLatticeParams=function(container,object) {
  if(__panelConfig.mode==='input'&&__panelConfig.assetKind==='lattice')return;
  return __originalLatticeParams(container,object);
};
buildDynkinReferencePicker=function(...args) { if(!__panelConfig.mode)return __originalDynkinPicker(...args); };
rebuildObjectParams=function() {
  if(__panelConfig.operation!=='slicing-display') return __originalSliceParams();
  const host=$('object-params'),object=activeObject();host.replaceChildren();if(!object)return;
  const control=(label,key,options)=>{
    const row=document.createElement('label');row.className='slice-control-line';row.append(document.createTextNode(label+' '));
    const input=document.createElement(options?'select':'input');input.setAttribute('aria-label',label);
    if(options) {for(const value of options){const option=document.createElement('option');option.value=value;option.textContent=value;input.append(option);}input.value=object.data[key];}
    else {input.type='checkbox';input.checked=object.data[key]!==false;}
    input.addEventListener('change',()=>{object.data[key]=options?input.value:input.checked;renderAll();});row.append(input);host.append(row);
  };
  const type=objectTypeKey(object);
  if(type==='lattice') control('Lattice points','showLatticePoints');
  if(type==='lattice'||type==='character') buildLatticeBoundControls(host,object);
  if(type==='tropical-polynomial') {control('Tropical districts','showDistricts');control('District label density','tropicalDistrictLabelDensity',['all','active']);}
  if(type==='weyl-chambers') {control('Weyl chambers','showChambers');control('Weyl labels','weylLabelMode',['permutation','word','length','kl','kl-v1']);control('Weyl label density','weylLabelDensity',['all','active']);}
};
updateReadouts = function() {
  if (!__sliceRawFrame) return __originalReadouts();
  const computational=state.frame; state.frame=__sliceRawFrame;
  try { __originalReadouts(); } finally { state.frame=computational; }
};
applyDirectFrameRows = function(rows,nextP,message) {
  if(!__panelConfig.mode) return __originalDirectFrame(rows,nextP,message);
  const data=__sliceModel().normalize('frame','frame',{ambientDimension:state.ambientDim,position:nextP||state.p,basis:rows});
  state.p=data.position; state.frame=columnsFromRows(data.basis); state.lastWarning=message;
  syncDirectInputFields({force:true}); renderAll();
};
function __sliceNative(asset,all) {
  const model=__sliceModel(),key=__key(asset),{data:d,jacobian}=model.materialize(asset,all),n=d.ambientDimension??d.rows??state.ambientDim;
  const get=key=>all.find(a=>__key(a)===key);
  let data;
  if(asset.kind==='frame') {
    data={objectType:'workspace-frame',kind:'geometry',ambientDimension:n,points:[],edges:[],rays:d.basis[0].map((_,i)=>({origin:d.position.slice(),direction:d.basis.map(row=>row[i]),length:Math.hypot(...d.basis.map(row=>row[i])),label:'v_'+(i+1)}))};
  } else if(asset.type==='fan-polytope') {
    data={...d,objectType:asset.type,polytope:model.fanPolytope(asset,all)};
  } else if(asset.kind==='variety'&&asset.type==='toric') {
    const parent=get(d.fan||d.cone); if(!parent) throw new Error('Choose the toric construction source.');
    data=__copySlice(__sliceNative(parent,all).data);
    if(parent.kind==='cone') { data={...makeToricFanData(n),constructionMode:'cone-list',characterLatticeSourceId:parent.data.characterLattice||'',coneSourceIds:[__key(parent)],cones:[{id:__key(parent),label:parent.plainName||parent.name,sourceId:__key(parent),generators:__copySlice(data.generators)}]}; }
  } else if(asset.kind==='matrix') {
    data=makeMatrixData(n); data.matrixRows=model.rows(d.entries,n,'Matrix');
    data.matrixEntries=d.entries; // Keep the exact fractions for dependent lattice columns.
  } else if(asset.kind==='lie') data=makeDynkinTypeData(d.rank,d.family.charAt(0));
  else {
    const type=asset.kind==='polytope'?asset.type:model.nativeTypes[asset.kind]; if(!type) return null;
    data=makeObjectData(type,n,{family:d.family});
    Object.assign(data,__copySlice(d),{objectType:type});
    if(asset.kind==='formula') Object.assign(data,compileFormulaRelation(d.formula,n));
    if(asset.kind==='tropical') Object.assign(data,compileTropicalPolynomial(d.tropicalInput,d.tropicalConvention,n));
    if(d.lie) { const lie=get(d.lie); if(!lie) throw new Error('Missing Lie type.'); Object.assign(data,{dynkinSourceId:d.lie,dynkinType:lie.data.family.charAt(0),dynkinRank:lie.data.rank}); }
    if(asset.kind==='lattice') {
      if(jacobian) data.basisMode='matrix-input';
      if(n===2&&d.basisMode!=='dynkin'&&d.latticeBoundRadius==null) data.latticeBoundRadius=8; // In the plane, the copies fill the view.
      if(d.basisMode==='matrix-object') data.matrixSourceId=d.matrix;
      if(d.basisMode==='dynkin') {
        data.basisRows=latticeBasisRowsFromDynkin(data,data.dynkinRank);
        if(d.dynkinLatticeKind==='weight') data.latticeBoundRadius=4;
      }
      if(d.basisMode==='lmfdb-field') {
        const {cached}=model.numberFieldLatticeSource(asset,all);
        if(!cached) return null;
        Object.assign(data,lmfdbLatticeBasisData(cached,d.embeddingCoordinateMode,n),{lmfdbQuery:d.lmfdbQuery});
      }
      if(d.basisMode==='s-units') {
        const {result}=model.sUnitSource(asset,all);
        if(!result||result.error||result.basisRows.length!==n) return null;
        Object.assign(data,{basisMode:'matrix-input',basisRows:__copySlice(result.basisRows)});
      }
    }
    if(asset.kind==='voronoi') {data.latticeSourceId=d.lattice;data.latticePoint=get(d.point).data.position.slice();}
    if(asset.kind==='fan') {
      data.coneSourceIds=d.cones||[]; data.characterLatticeSourceId=d.characterLattice;
      data.cones=d.constructionMode==='preset'?toricFanPresetCones(d.preset,n).map(c=>cloneToricFanCone(c,n)):(d.cones||[]).map(key=>{const cone=get(key);if(!cone) throw new Error('Missing cone.');return {id:key,label:cone.plainName||cone.name,sourceId:key,generators:__copySlice(model.materialize(cone,all).data.generators)};});
    }
  }
  const type=data.objectType,defaults=OBJECT_TYPES.find(t=>t.key===type)||OBJECT_TYPES[3];
  const layer=__sliceLayers.get(key)||{};
  if(layer.style?.asked) {
    const value=d=>JSON.stringify([d?.tree,d?.terms]);
    if(value(data)!==value(state.objects.find(o=>o.id===key)?.data)) layer.style.asked=null;
  }
  Object.assign(data,__sliceInputModes.get(key)||{});
  // Enumeration extent and label rendering belong to this view.
  if(layer.data) Object.assign(data,layer.data);
  const labels=layer.labels??(type==='toric-cone'||type==='toric-fan'||type==='fan-polytope'||hasDynkinBasis(data));
  return {id:key,jacobian,graph:d.graph,name:asset.name,plainName:asset.plainName,kind:data.kind||'geometry',data:{...data,name:asset.name},visibleProjection:layer.visibleProjection,visibleSlice:layer.visibleSlice,labels,style:{color:defaults.color,opacity:.85,pointSize:defaults.pointSize,lineWidth:defaults.lineWidth,...layer.style}};
}
function __rememberSliceViews() {
  for(const object of state.objects) {
    const data={}; for(const key of ['functions','coordinates','showDistricts','tropicalDistrictLabelDensity','showChambers','weylLabelMode','weylElementDisplayMode','weylLabelDensity','showLatticePoints','latticeBoundShape','latticeBoundRadius']) if(Object.hasOwn(object.data,key)) data[key]=object.data[key];
    // Dependency-only objects remain hidden without overwriting the user's layer choices.
    const previous=__sliceLayers.get(object.id)||{};
    __sliceLayers.set(object.id,{...previous,style:{...object.style},labels:object.labels,data,...(!object.__dependency?{visibleProjection:object.visibleProjection,visibleSlice:object.visibleSlice}:{})});
    const modes={}; for(const key of ['positionInputMode','vectorInputMode','centerInputMode','basisInputMode','formulaInputMode','generatorInputMode','generatorImportOrientation']) if(Object.hasOwn(object.data,key)) modes[key]=object.data[key];
    __sliceInputModes.set(object.id,modes);
  }
}
function __collectSlice() {
  if(__sliceFrame && (__sliceTarget?.kind==='frame'||['slicing-scene','geometry-view'].includes(__panelConfig.operation))) return {kind:'frame',assetKey:__key(__sliceFrame),type:'frame',data:__sliceFrameData()};
  if(!__sliceTarget||!__sliceModel().isAsset(__sliceTarget)||__sliceTarget.kind==='variety') return null;
  const object=state.objects.find(o=>o.id===__key(__sliceTarget)); if(!object) return null;
  const d={...object.data};
  if(['s-units','graph-cycles'].includes(__sliceTarget.data.basisMode)) return {type:__sliceTarget.type,data:__sliceTarget.data};
  if(d.dynkinSourceId) d.lie=d.dynkinSourceId;
  if(__sliceTarget.kind==='lattice') {
    d.matrix=d.matrixSourceId;
    d.numberField=__sliceTarget.data.numberField;
    d.lmfdbQuery=__sliceTarget.data.lmfdbQuery;
  }
  if(__sliceTarget.kind==='voronoi') {d.lattice=d.latticeSourceId;d.point=__sliceTarget.data.point;}
  if(__sliceTarget.kind==='fan') { d.cones=d.coneSourceIds; d.characterLattice=d.characterLatticeSourceId; }
  return {type:__sliceTarget.type,data:__sliceModel().normalize(__sliceTarget.kind,__sliceTarget.type,d)};
}
function __sliceNotify() {
  if(__sliceApplying||!__panelConfig.mode||__panelConfig.mode==='kernel'||__panelConfig.mode==='io'||__sliceNotifyQueued) return;
  __sliceNotifyQueued=true;
  queueMicrotask(()=>{__sliceNotifyQueued=false;if(!__sliceApplying)__editor.notifyChange({interaction:'object-preview'});});
}
function __slicePinTabs() {
  const op=__panelConfig.operation;
  if(op==='cone-input') setToricTab('build');
  else if(op==='cone-faces') setToricTab('faces');
  else if(op==='cone-variety') setToricTab('variety');
  if(op==='fan-input') setToricFanTab('build');
  else if(op==='fan-orbits') setToricFanTab('fan');
  else if(op==='fan-divisors') setToricFanTab('divisors');
  if(__panelCard) __panelCard.hidden=false;
}
function __segments(parent,key,values,change) {
  const choices=document.createElement('span');choices.className='slice-segmented';
  for(const [value,text] of Object.entries(values)) {
    const b=document.createElement('button');b.type='button';b.className='slice-segment';
    b.dataset.choice=key;b.value=value;b.textContent=text;b.onclick=()=>change(value);choices.append(b);
  }
  parent.append(choices);
  return value=>{for(const b of choices.children){
    const active=b.value===(value||choices.firstChild.value);
    b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  }};
}
function __rowSettings(o,row) {
  const labels=['labels','Labels',o], helper=row.lie&&__sliceModel().helpers[row.kind];
  const variant=helper?.field&&[helper.field,'',o.data,helper.variants];
  const table={
    cone:[labels,o.data.dual?.chart&&['functions','Lattice points',o.data]],
    polytope:[objectLabelsEnabled(o)&&labels,o.data.polytope&&['coordinates','Coordinates',o.data]],
    character:[['weightMode','',o.style,{numbers:'Numbers',dots:'Dots'}],o.data.tree&&['count','Count',o.style]],
    lattice:[o.jacobian&&['copies','',o.style,{all:'All copies',cell:'One cell'}],variant,hasDynkinBasis(o.data)&&['labels',o.data.dynkinLatticeKind==='root'?'α':'ω',o],['pointSize','Size',o.style,'range']],
    roots:[variant],
    weyl:[['wallsThrough','through',o.style,{'0':'0','−ρ':'−ρ'}],
      ['weylLabelMode','Labels',o.data,[['word','word'],['permutation','permutation'],['length','length'],['kl','KL'],['kl-v1','KL(v=1)']]],
      ['weylLabelDensity','',o.data,{active:'On click',all:'All'}]],
    tropical:[labels,state.ambientDim>=3&&['showSurfaceOutline','Surface outline',state.viewport]]
  };
  return (table[row.kind]||[objectLabelsEnabled(o)&&labels]).filter(Boolean);
}
function __sceneChoices(groups) {
  const ui=__sliceSceneUI, multi=state.ambientDim>=3;
  const signature=JSON.stringify([state.ambientDim,groups]);
  if(signature===ui.signature) return;
  const node=(tag,text='',cls='')=>{const el=document.createElement(tag);el.textContent=text;el.className=cls;return el;};
  const focus=ui.rows.getRootNode().activeElement, restore=ui.rows.contains(focus)&&focus.ariaLabel;
  ui.signature=signature;ui.rows.replaceChildren();ui.rows.classList.toggle('multi',multi);ui.updates=[];
  for(const {title,list} of groups) {
    const group=node('div');group.setAttribute('role','group');group.ariaLabel=title;
    const heading=node('div','','workspace-scene-control-group');
    if(multi) heading.append(node('span','Proj.','input-label'),node('span','Slice','input-label'));
    heading.append(node('span',title,'input-label'));
    if(!ui.rows.childElementCount) heading.append(ui.actions);
    group.append(heading);ui.rows.append(group);
    for(const row of list) {
      const line=node('div','','workspace-scene-choice-row'),settings=node('div','','workspace-scene-control-group');
      const type=row.kind==='polytope'?row.type:row.kind==='variety'?'toric-fan':__sliceModel().nativeTypes[row.kind];
      const projection=!isProjectionlessSourceType(type),slice=supportsExact2DSliceType(type);
      const current=()=>state.objects.find(o=>!o.__dependency&&o.id===row.key);
      const attach=variant=>{const id=options.onSceneAttach(row,variant);return state.objects.find(o=>o.id===id);};
      const boxes=[];
      for(const [key,text,available] of multi?[['visibleProjection','Projection',projection],['visibleSlice','2D slice',slice]]:[['visible','',true]]) {
        const label=node('label');line.append(label);
        if(!available) continue;
        const check=node('input');check.type='checkbox';check.dataset.sceneAsset=row.key;check.dataset.layerControl=key;
        if(row.lie) check.dataset.helperLie=row.lie;
        check.ariaLabel=row.name+(text?': '+text:'');label.append(check);boxes.push(check);
        check.onchange=()=>{
          const on=check.checked, previous=current(), o=previous||attach();
          if(!o)return;
          if(!previous||!multi) o.visibleProjection=o.visibleSlice=false;
          if(multi)o[key]=on;
          else if(on) normalizeLayerVisibility(o,{});
          renderAll();
        };
      }
      const name=node('span',row.name);if(!multi)name.onclick=()=>boxes[0].click();
      line.append(name,settings);group.append(line);
      let bound,updates;
      ui.updates.push(()=>{
        const o=current(),shown=!!(o?.visibleProjection||o?.visibleSlice);
        for(const box of boxes) box.checked=multi?!!o?.[box.dataset.layerControl]:shown;
        settings.hidden=!shown;
        if(!shown)return;
        if(bound!==o.data) {
          bound=o.data;settings.replaceChildren();updates=[];
          if(['toric-fan','fan-polytope'].includes(type)) {
            const label=node('label','Click shows');label.htmlFor='-';settings.append(label);
            const update=__segments(label,'toricMode',{orbit:'Orbit',closure:'Closure',chart:'Chart'},value=>options.toricMode(o.id,value));
            updates.push(()=>update(options.toricMode(o.id)));
          }
          for(const [key,text,model,values] of __rowSettings(o,row)) {
            const label=node('label');settings.append(label);
            if(key==='count'||key==='weylLabelMode') updates.push(()=>label.hidden=!o.visibleSlice);
            if(Array.isArray(values)) {
              const select=node('select');select.ariaLabel=row.name+': '+text;
              for(const [value,name] of values) select.append(new Option(name,value));
              label.append(text,select);select.onchange=()=>{model[key]=select.value;renderAll();};
              updates.push(()=>select.value=model[key]);
            } else if(values && values!=='range') {
              if(text)label.append(text);
              label.htmlFor='-'; // Otherwise the first button answers for the whole label.
              const update=__segments(label,key,values,value=>{
                if(values===__sliceModel().helpers[row.kind]?.variants) {
                  if(value===model[key])return;
                  const next=attach(value);
                  next.visibleProjection=o.visibleProjection;
                  next.visibleSlice=o.visibleSlice;
                  next.style.pointSize=o.style.pointSize;
                } else model[key]=value;
                renderAll();
              });updates.push(()=>{
                update(model[key]);
                // With KL labels a click chooses x, and every chamber shows its polynomial.
                label.hidden=key==='weylLabelDensity'&&(!o.visibleSlice||isWeylKlLabelMode(model.weylLabelMode));
              });
            } else {
              const input=node('input');input.ariaLabel=key==='pointSize'?'Point size':row.name+': '+text;
              if(values==='range') {
                Object.assign(input,{type:'range',min:1,max:10,step:0.5});
                label.append(text,input);input.oninput=()=>{model[key]=Number(input.value);renderAll();};
                updates.push(()=>input.value=model[key]);
              } else {
                input.type='checkbox';input.dataset.layerControl=key;label.append(input,text);
                input.onchange=()=>{model[key]=input.checked;renderAll();};
                updates.push(()=>input.checked=!!model[key]);
              }
            }
          }
        }
        updates.forEach(update=>update());
      });
    }
  }
  ui.updates.forEach(update=>update());
  if(restore) [...ui.rows.querySelectorAll('input')].find(i=>i.ariaLabel===restore)?.focus({preventScroll:true});
}
renderAll = function() {
  if(!__panelConfig.mode||__panelConfig.mode==='kernel') return __originalSliceRender();
  if(__sliceRendering) return;
  __sliceRendering=true;
  try {
    __originalSliceRender(); __slicePinTabs();
    const visible=__sceneObjects();
    if(__sliceSceneUI) {
      const {pointLabel,bound}=__sliceSceneUI, shown=visible.filter(o=>o.visibleProjection||o.visibleSlice);
      const points=shown.find(o=>o.data.latticeBoundRadius!=null);
      pointLabel.hidden=!points; if(points) bound.value=points.data.latticeBoundRadius;
      __sliceSceneUI.updates.forEach(update=>update());
      __sliceSceneUI.depthEffect.checked=state.viewport.showDepthEffect!==false;
      __sliceSceneUI.depthEffectLabel.hidden=state.ambientDim<3;
      const object=state.objects.find(object=>object.id===__key(__sliceFrame));
      for(const control of __sliceSceneUI.frameControls) {control.checked=!!object?.[control.dataset.frameControl];control.disabled=!object;}
      __sliceSceneUI.clear.disabled=!visible.length;
      __sliceSceneUI.collect.disabled=!__sliceFrame;
      __syncSceneDepth();
      const canvas=$('slice-viewport'),note=$('tropical-projection-note');
      const separate=shown.some(o=>o.jacobian&&o.visibleProjection&&note.textContent || o.data.polytope&&o.data.coordinates || o.data.dual?.chart&&o.data.functions);
      if(separate!==(canvas.parentElement.nextElementSibling===note)) {
        if(separate) canvas.parentElement.after(note); else __sliceSceneUI.equation.before(note);
      }
      if(!__sceneDrag&&['default','grab',''].includes(canvas.style.cursor))canvas.style.cursor=__sceneCanRotate()?'grab':'default';
      // A flat picture cannot turn, so one finger scrolls the page over it. Two fingers still zoom.
      canvas.style.touchAction=__sceneCanRotate()?'none':'pan-x pan-y';
    }
    if(__panelConfig.operation==='lattice-character') __renderBoundCharacter();
  } finally { __sliceRendering=false; }
  __sliceNotify();
};
function __renderBoundCharacter() {
  const refs=__sliceBinding.references||{},get=k=>__sliceSnapshot.assets.find(a=>__key(a)===k),point=get(refs.point),lattice=state.objects.find(o=>o.id===refs.lattice);
  if(!point||!lattice) return;
  const ambient=point.data.position;
  try {
    const coeffs=multiplyMatrixVector(inverseMatrix(lattice.data.basisRows,'Lattice basis'),ambient);
    if(coeffs.some(x=>Math.abs(x-Math.round(x))>1e-7)) { $('slice-weight-info-out').textContent='The selected point is not an integral point of this lattice.'; return; }
    const candidate={objectId:lattice.id,objectName:lattice.name,label:point.name,ambient,latticePoint:true,latticeCoefficients:coeffs.map(Math.round)};
    if(!refs.variety&&lattice.data.basisMode!=='dynkin') {$('slice-weight-info-out').textContent='Lattice coordinates: ('+candidate.latticeCoefficients.join(', ')+'). Choose a toric variety to compute its character and principal divisor.';return;}
    renderWeightInfoCard(candidate);
  } catch(error) { $('slice-weight-info-out').textContent=error.message; }
}
const __originalCharacterFan=toricCharacterFanForCandidate;
toricCharacterFanForCandidate=function(candidate) {
  if(__panelConfig.operation!=='lattice-character')return __originalCharacterFan(candidate);
  const refs=__sliceBinding.references||{},object=state.objects.find(o=>o.id===refs.variety);
  if(!object||!candidate?.latticeCoefficients)return null;
  const coordinates=candidate.latticeCoefficients;
  if(object.data.characterLatticeSourceId&&object.data.characterLatticeSourceId!==refs.lattice)return {object,coordinates,error:'This variety uses a different character lattice. Choose the referenced lattice.'};
  return {object,coordinates,analysis:toricFanAnalysis(object)};
};
const __originalSliceObjectSelect=syncObjectSelect;
syncObjectSelect=function() {
  __originalSliceObjectSelect();if(__panelConfig.operation!=='slicing-display')return;
  const select=$('object-select');for(const option of [...select.options])if(option.value===__key(__sliceFrame)||state.objects.find(o=>o.id===option.value)?.__dependency)option.remove();
  if(![...select.options].some(o=>o.value===state.activeObjectId)){state.activeObjectId=select.options[0]?.value||null;select.value=state.activeObjectId||'';}
};
function __sliceApply(snapshot,ref,binding={}) {
  const model=__sliceModel(),all=snapshot.assets||[],refs=binding.references||{};
  const target=all.find(a=>__key(a)===__key(ref));
  const frame=all.find(a=>__key(a)===refs.frame&&a.kind==='frame')||(target?.kind==='frame'?target:null);
  const primary=target||all.find(a=>__key(a)===(refs.cone||refs.fan||refs.variety||refs.lattice));
  const primaryData=primary?model.materialize(primary,all).data:null;
  const n=frame?.data.ambientDimension??primaryData?.ambientDimension??primaryData?.rows??(Number(primaryData?.dimension)||4);
  if(n<2||n>8) throw new Error('The slicing renderer supports dimensions 2–8.');
  const changedDimension=state.ambientDim!==n;
  let current; try { current=__collectSlice(); } catch(_) {}
  const sameTarget=__key(target)===__key(__sliceTarget);
  const incoming=target?JSON.stringify(target.data):'';
  const unchangedTarget=sameTarget&&incoming===JSON.stringify(current?.data);
  const sourceSignature=JSON.stringify([refs,all.map(a=>[__key(a),a.name,a.type,
    a.kind==='dual-graph'?{...a.data,points:undefined,dual:undefined,metric:undefined}:a.data])]);
  __rememberSliceViews(); __sliceSnapshot=snapshot; __sliceRef=ref; __sliceBinding=binding; __sliceTarget=target||null; __sliceFrame=frame||null;
  __sliceApplying=true;
  try {
    state.ambientDim=n; state.sliceDim=2;
    if(frame) { state.p=frame.data.position.slice();state.frame=columnsFromRows(frame.data.basis); }
    else {state.p=Array(n).fill(0);state.frame=identityFrame(n);}
    if(changedDimension) {state.activeDirection=defaultDirection(n);state.rotationPair=defaultRotationPair(n);rebuildDynamicControls();}
    if(sourceSignature!==__sliceSourceSignature) {
      const selected=new Set(refs.nodes|| (primary?[__key(primary)]:[]));
      if(__panelConfig.mode==='scene'&&frame) selected.add(__key(frame));
      if(__panelConfig.operation==='lattice-character'&&refs.variety) selected.add(refs.variety);
      const old=new Map(state.objects.map(o=>[o.id,o]));
      const bound=state.objects.find(o=>!o.__dependency&&o.data.latticeBoundRadius!=null)?.data.latticeBoundRadius;
      state.objects=all.filter(a=>{if(!(model.isAsset(a)||['matrix','lie'].includes(a.kind)))return false;try{const d=model.materialize(a,all).data;return (d.ambientDimension??d.rows??d.rank??Number(d.dimension))===n;}catch(_){return false;}}).flatMap(a=>{
        if(model.inputIssues(a,all).length) return [];
        let object;
        if(__panelConfig.mode!=='scene'&&unchangedTarget&&a.data.basisMode!=='graph-cycles'&&!['frame','voronoi'].includes(a.kind)&&__key(a)===__key(target)&&old.has(__key(a))) object=old.get(__key(a)); else object=__sliceNative(a,all);
        if(!object) return [];
        if(a.kind==='character') object.weightCache=old.get(object.id)?.weightCache;
        object.__dependency=!selected.has(object.id); if(object.__dependency){object.visibleProjection=false;object.visibleSlice=false;}
        return [normalizeLayerVisibility(object)];
      });
      if(state.selectedVertex?.vertexKey.startsWith('function:')) {
        const source=old.get(state.selectedVertex.objectId)?.data.cone;
        if(toricConeRevision(old.get(source))!==toricConeRevision(state.objects.find(o=>o.id===source))) state.selectedVertex=null;
      }
      // Reusing the same W does not make its old chamber a word in the new group.
      for(const id of new Set([state.weylKlTargetChamber?.objectId,state.activeWeylChamber?.objectId])) {
        if(!id) continue;
        const before=old.get(id)?.data,after=state.objects.find(o=>o.id===id&&!o.__dependency)?.data;
        if(changedDimension||!after||before?.dynkinType!==after.dynkinType||before?.dynkinSourceId!==after.dynkinSourceId) clearWeylInteraction(id);
      }
      if(__panelConfig.mode==='scene'&&frame) {
        const object=state.objects.find(o=>o.id===__key(frame)), objects=__sceneObjects();
        if(object) {
          const saved=__sliceLayers.get(object.id), cone=objects.some(o=>objectTypeKey(o)==='toric-cone');
          object.visibleProjection=saved?.visibleProjection??(cone||!objects.length||objects.some(o=>!['character','weyl-chambers','toric-fan','fan-polytope'].includes(objectTypeKey(o))&&!hasDynkinBasis(o.data)&&!o.jacobian));
          if(objects.some(o=>model.toricSide(all.find(a=>__key(a)===o.id),all)!=null)) {
            object.labels=saved?.labels??cone;
            object.data.latticeBasis=true;
            object.data.rays=identityFrame(n).map((direction,i)=>({origin:Array(n).fill(0),direction,length:1,label:window.ToricConeMath.indexedLabel('e',i+1)+(frame.data.dual?'*':'')}));
          }
        }
        // Among chambers alone, the axes look like more walls.
        if(!__sliceSourceSignature) state.viewport.showAxes=!objects.length||objects.some(o=>objectTypeKey(o)!=='weyl-chambers');
        for(const o of objects) if(bound!=null&&o.data.latticeBoundRadius!=null&&(!old.has(o.id)||old.get(o.id).__dependency)) o.data.latticeBoundRadius=bound;
      }
      __sliceSourceSignature=sourceSignature;
    }
    for(const o of state.objects)if(o.jacobian)o.graphData=all.find(a=>__key(a)===o.graph)?.data;
    const nativeTarget=primary&&state.objects.find(o=>o.id===__key(primary));
    if(nativeTarget) state.activeObjectId=nativeTarget.id;
    else if(!state.objects.some(o=>o.id===state.activeObjectId)) state.activeObjectId=state.objects[0]?.id||null;
    if(refs.nodes&&!refs.nodes.includes(state.activeObjectId))state.activeObjectId=refs.nodes.find(key=>state.objects.some(o=>o.id===key))||null;
    state.sourceMode='modify';
    if(!unchangedTarget&&nativeTarget&&target?.kind!=='frame') syncObjectPanel();
    if(__panelConfig.operation==='slicing-display') {syncObjectSelect();syncObjectPanel();}
    if(frame&&JSON.stringify(frame.data)!==__sliceFrameSignature) {__syncBoundFrameFields(current?.data);__sliceFrameSignature=JSON.stringify(frame.data);}
    if(!sameTarget) { clearVectorTargetSession();clearWeylInteraction();state.selectedVertex=null; }
    renderAll(); return true;
  } finally {__sliceApplying=false;}
}
function __sliceResult() {
  const refs=__sliceBinding.references||{},op=__panelConfig.operation;
  const result={hasResult:true,text:__panelCard?.querySelector('.card-body')?.innerText||'',frame:__sliceFrame?__sliceFrameData():null};
  if(['slicing-scene','geometry-view'].includes(op)) __withOrthonormalFrame(()=>{result.sliceBasis=frameRows(state.frame.slice(0,2));result.coordinates='orthonormal slice coordinates';result.objects=__sceneObjects().map(o=>({asset:o.id,slice:o.visibleSlice?exactSliceData(o):null}));});
  if(['cone-faces','cone-variety','fan-orbits','fan-divisors'].includes(op)) {const o=activeObject();if(o){const a=toricAnalysis(o);result.hasResult=a?.status!=='pending';result.analysis=__copySlice(a);}}
  if(op==='lattice-character') result.point=refs.point;
  return result;
}
function __sliceView(value) {
  if(value) {
    __sliceApplying=true;
    try {
      if(__panelConfig.operation==='slicing-display'||__panelConfig.operation==='slicing-debug') {
        __sliceApply(value.context,value.ref,value.binding); __sliceApplying=true;
      }
      Object.assign(state.viewport,{showDepthEffect:true,showSurfaceOutline:false},value.viewport||{});
      for(const [key,saved] of value.layers||[]) {
        const layer=__copySlice(saved);
        // Older views kept their own notation; it belongs to the polynomial.
        if(layer.data) delete layer.data.tropicalNotationMode;
        __sliceLayers.set(key,layer); const o=state.objects.find(o=>o.id===key); if(!o) continue;
        Object.assign(o.style,layer.style);o.labels=layer.labels??o.labels;
        if(!o.__dependency) normalizeLayerVisibility(o,layer);
        Object.assign(o.data,layer.data||{});
      }
      renderAll();
    } finally {__sliceApplying=false;}
  }
  __rememberSliceViews();
  return {viewport:{...state.viewport},layers:[...__sliceLayers.entries()],context:__sliceSnapshot,ref:__sliceRef,binding:__sliceBinding};
}
async function __loadNumberFieldLattice({query,n,coeffs,proxyUrl,requireExact,signal}) {
  const proxy=String(proxyUrl??lmfdbProxyUrl()).trim();
  if(proxy) {
    try {
      const timeout=AbortSignal.timeout(10000);
      const field=await fetchLmfdbFieldForLattice(query,proxy,signal?AbortSignal.any([signal,timeout]):timeout);
      const exact=field.coeffs.length===coeffs.length&&field.coeffs.every((value,i)=>value===coeffs[i]);
      if(exact||!requireExact) return lmfdbLatticeBasisData(field,'raw',n).lmfdbField;
    } catch(_) { /* Use the power basis when the proxy cannot supply a usable integral basis. */ }
  }
  if(signal?.aborted) return null;
  const field={
    powerBasis:true,query,queryType:'polynomial',normalizedInput:query,degree:n,coeffs,
    integralBasis:Array.from({length:n},(_,i)=>i===0?'1':i===1?'a':'a^'+i),
    ...__numberFieldEmbeddings(coeffs)
  };
  return lmfdbLatticeBasisData(field,'raw',n).lmfdbField;
}
function __numberFieldEmbeddings(coeffs) {
  const roots=polynomialRootsFromCoeffs(coeffs);
  const r1=roots.filter(root=>Math.abs(root.im)<=1e-7).length, r2=(coeffs.length-1-r1)/2;
  if(!Number.isInteger(r2)) throw new Error('Could not compute the number field embeddings.');
  return {r1,r2,embeddings:canonicalNumberFieldEmbeddings(roots,r1,r2)};
}
__editor.setAssetAdapter({
  mathReady: queueMathTypeset,
  panel(config) {
    __panelConfig=config;state.autoSchmidt=false;
    __panelStyle('[data-import-export-trigger]{display:none!important}#toric-cone-tabs,#toric-fan-tabs{display:none!important}.workspace-object-content .slice-row:has(#source-mode-controls),.workspace-object-content .slice-row:has(#source-add-object),.workspace-object-content .slice-row:has(#object-name),.workspace-object-content .slice-row:has(#object-select){display:none!important}');
    $('ambient-dimension').disabled=true;
    let card;
    if(config.mode==='input') {
      $('toric-cone-build-panel')?.querySelector('.slice-toric-definition')?.remove();
      __panelStyle('#toric-cone-summary,#toric-fan-summary{display:none!important}.slice-matrix-panel,.slice-vector-panel,.slice-direct-panel{border:0!important;padding:0!important;background:transparent!important}');
      if(config.assetKind==='frame') card=$('slide-input-mode-controls').closest('.card');
      else if(config.assetKind==='cone') card=$('slice-toric-cone-card');
      else if(config.assetKind==='fan') card=$('slice-toric-fan-card');
      else if(config.assetKind!=='variety') card=$('object-params').closest('.card');
      // These rows belong to a view. Hide them before the mathematical body
      // moves out of its old card, so visibility never depends on that ancestor.
      const hiddenRows=['source-mode-controls','source-add-object','object-name','object-select','object-color','object-visible-projection','source-status','slice-touch-mode'];
      // Weyl parameters belong to Display, and Voronoi uses workspace references.
      if(['weyl','voronoi'].includes(config.assetKind)) hiddenRows.push('object-params');
      for(const id of hiddenRows){const row=$(id)?.closest('.slice-row');if(row){row.hidden=true;row.style.setProperty('display','none','important');}}
      __panelStyle('[aria-label="Lattice basis mode"],.slice-control-line:has([aria-label="Matrix object basis source"]),.slice-control-line:has([aria-label="Voronoi lattice source"]),#toric-fan-source-mode,#toric-fan-cone-list-panel,.slice-row:has(#toric-fan-character-lattice){display:none!important}#object-params .slice-inline-check,[aria-label="Weyl label mode"],[aria-label="Weyl label density"],[aria-label="Tropical district label density"],#object-params .slice-row:has(> .slice-control-line > [aria-label="Lattice point bound shape"]),#object-params .slice-target-source-line:has(> .slice-inline-check):not(:has(> :not(.slice-inline-check))){display:none!important}');
    } else if(config.mode==='property') {
      card=$(config.marker)?.closest('.card');
      if(config.operation==='slicing-display') {
        const source=$('object-params').closest('.card');__showCard(source);
        const style=document.createElement('style');style.textContent='.workspace-object-content .slice-row:has(#object-select){display:flex!important}#object-delete,#object-export,.slice-row:has(#box-radius-slider){display:none!important}';__editor.inspectorShadow.append(style);
      }
    }
    if(card) {
      __showCard(card);
      if(config.mode==='input') {
        const body=card.querySelector('.card-body');
        body.classList.add('workspace-slicing-modify');
        if(config.assetKind==='frame') {
          rebuildDirectionButtons();
          rebuildDirectPositionInputs();
          rebuildDirectFrameGrid();
        }
        __editor.mountObjectSurfaces({modify:[body]});
      }
    }
    if(config.mode==='scene') {
      const group=(title,key)=>{const node=document.createElement('div');node.className='workspace-scene-control-group';node.dataset.sceneControlGroup=key;node.setAttribute('role','group');node.setAttribute('aria-label',title);return node;};
      const view=group('View','view');
      const zoom=$('screen-zoom'),reset=$('reset-screen'),axes=$('show-axes').closest('label');
      const zoomLabel=document.createElement('label');zoomLabel.append(document.createTextNode('Zoom'),zoom);
      const rangeLabel=document.createElement('label'),range=$('box-radius-slider');
      range.setAttribute('aria-label','Range');range.title='How far to draw. The right end fills the canvas.';rangeLabel.append(document.createTextNode('Range'),range);
      const depthEffectLabel=document.createElement('label'),depthEffect=document.createElement('input');
      depthEffect.type='checkbox';depthEffect.id='show-depth-effect';depthEffect.checked=state.viewport.showDepthEffect!==false;
      depthEffect.addEventListener('change',()=>{state.viewport.showDepthEffect=depthEffect.checked;renderAll();});
      depthEffectLabel.append(depthEffect,document.createTextNode('Depth effect'));
      const pointLabel=document.createElement('label'),bound=document.createElement('input');
      Object.assign(bound,{type:'range',min:0.5,max:12,step:0.25,title:'Real distance from the origin, in every dimension.',ariaLabel:'Point bound'});
      bound.oninput=()=>{for(const o of state.objects) if(o.data.latticeBoundRadius!=null) o.data.latticeBoundRadius=Number(bound.value);renderAll();};
      pointLabel.append('Point bound',bound);
      view.append(zoomLabel,rangeLabel,axes,pointLabel,depthEffectLabel);
      const frame=group('Frame and labels','frame'),frameSlot=document.createElement('slot');frameSlot.name='scene-references';
      const frameControls=[];
      for(const [text,key]of [['Basis','visibleProjection'],['Labels','labels']]) {
        const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.dataset.frameControl=key;check.setAttribute('aria-label','Frame: '+text);
        check.addEventListener('change',()=>{const object=state.objects.find(object=>object.id===__key(__sliceFrame));if(object)object[key]=check.checked;renderAll();});label.append(check,document.createTextNode(text));frame.append(label);frameControls.push(check);
      }
      const rows=document.createElement('div');rows.className='workspace-scene-rows';
      frame.prepend(frameSlot);
      const actions=group('Geometric object actions','actions');
      const action=(text,key,title)=>{const button=document.createElement('button');button.type='button';button.className='btn btn-ghost';button.dataset.sceneAction=key;button.textContent=text;button.title=title;button.setAttribute('aria-label',title);button.addEventListener('click',()=>options.onOverviewAction?.(key));actions.append(button);return button;};
      const clear=action('Clear','clear','Remove geometric objects from this display'),collect=action('Collect','collect','Collect valid objects with the same ambient dimension as the selected frame');
      const canvas=$('slice-viewport');
      canvas.dataset.workspaceScene='true';
      canvas.removeAttribute('aria-describedby');
      const note=document.createElement('span');
      note.id='tropical-projection-note';note.className='slice-card-note';note.setAttribute('role','status');
      note.style.cssText='white-space:pre-line;line-height:1.2;overflow-wrap:anywhere';
      const equation=document.createElement('span'),corner=document.createElement('div');
      equation.id='slice-equation';equation.className='slice-motion-value';
      corner.style.cssText='position:absolute;inset:auto 8px 1px;display:flex;flex-wrap:wrap;justify-content:space-between;pointer-events:none;white-space:nowrap';
      corner.append(note,equation);canvas.parentElement.append(corner);
      __bindSceneGestures(canvas);
      const depthRow=document.createElement('label'),depth=document.createElement('input'),depthValue=document.createElement('output');
      depthRow.className='slice-control-line workspace-scene-depth';
      depth.type='range';depth.id='move-slice';depthValue.className='slice-motion-value';depthRow.append(document.createTextNode('Move slice'),depth,depthValue);
      __sliceSceneUI={pointLabel,bound,frameControls,clear,collect,actions,rows,updates:[],depth,depthRow,depthValue,equation,depthEffect,depthEffectLabel,depthHeld:false};
      __bindSceneDepth(depth);
      reset.textContent='Reset view';
      reset.addEventListener('click',event=>{
        event.stopImmediatePropagation();
        state.viewport.zoom=1;
        if(__sliceFrame){
          const baseline=__sliceFrame.isDefault?{position:Array(state.ambientDim).fill(0),basis:frameRows(identityFrame(state.ambientDim))}:__sliceFrame.sliceViewBaseline||__sliceFrame.data;
          state.p=baseline.position.slice();state.frame=columnsFromRows(baseline.basis);
        }
        __publishSceneFrame();
      },true);
      __panelStyle('.workspace-scene-control-group{display:flex;align-items:center;flex-wrap:wrap;gap:5px 7px;min-width:0}.workspace-scene-control-group label:not([hidden]){display:inline-flex;align-items:center;gap:4px;margin:0}.workspace-scene-control-group input[type="checkbox"]{margin:0}.workspace-scene-control-group input[type="range"]{width:min(96px,23cqw)}.workspace-scene-control-group #screen-zoom{width:min(96px,23cqw);min-width:64px;flex:initial}.workspace-scene-control-group .btn{padding:3px 8px}[data-scene-control-group="actions"]{margin-left:auto;gap:4px}');
      __panelStyle('.workspace-native-content:has(>.workspace-scene-depth){display:flex;flex-direction:column}.workspace-native-content>.slice-stage-wrap{flex:1;min-height:0!important;height:auto!important}.workspace-native-content>.slice-card-note{min-height:3lh;padding:2px 8px}.workspace-scene-depth{flex:none;flex-wrap:nowrap;padding:4px 0}.workspace-scene-depth .slice-motion-value{min-width:5ch;font-variant-numeric:tabular-nums}');
      __panelStyle('.workspace-young-display-options-controls>div{display:grid;min-width:0;gap:6px}.workspace-scene-rows{border-top:1px solid var(--border);padding-top:6px}.workspace-scene-choice-row{display:grid;align-items:center;grid-template-columns:16px minmax(0,6em) minmax(0,1fr);gap:4px;min-height:28px}.workspace-scene-choice-row>span{overflow-wrap:anywhere}.workspace-scene-choice-row>label{display:grid;place-items:center;margin:0}.workspace-scene-rows input[type="range"]{width:48px}.workspace-scene-rows .slice-segmented{flex-wrap:wrap}.workspace-scene-rows.multi .workspace-scene-choice-row{grid-template-columns:32px 32px minmax(0,6em) minmax(0,1fr)}.workspace-scene-rows .workspace-scene-control-group{gap:4px}.workspace-scene-choice-row .workspace-scene-control-group label{white-space:nowrap}.workspace-scene-rows.multi [role="group"]>div:first-child>span:nth-child(-n+2){width:32px;text-align:center;font-size:.75rem}@container(min-width:680px){.workspace-young-display-options-controls{grid-template-columns:minmax(0,2fr) minmax(0,3fr)}.workspace-scene-rows{border-top:0;border-left:1px solid var(--border);padding:0 0 0 12px}}');
      const surface=__editor.mountObjectSurfaces({content:[canvas.parentElement,depthRow]});
      // The caption and the depth row share the panel, so measure what is left for the picture.
      __editor.setViewportElement(canvas.parentElement);
      const picture=document.createElement('div');picture.append(view,frame);
      __mountDisplayOptions(surface.shell,[picture,rows],reset);
      axes.style.minHeight='28px';
      $('clear-canvas').hidden=true;
    }
    if(config.assetKind==='frame'||config.operation==='frame-details') {const note=document.createElement('p');note.className='workspace-frame-note';note.textContent='Frame: point p and all ordered basis vectors. The slice is p + span(v1, v2); drawing uses an orthonormal basis of that plane.';(__panelCard?.querySelector('.card-body')||__editor.shadow.querySelector('.slice-layout')||__editor.host).append(note);}
    return true;
  },
  apply:(snapshot,ref,properties,binding)=>__sliceApply(snapshot,ref,binding),
  collect:__collectSlice,
  capture:()=>{__rememberSliceViews();return {viewport:{...state.viewport},layers:[...__sliceLayers.entries()]};},
  result:__sliceResult,
  io(action,value) {
    if(action==='toric-pick') return state.toricPick;
    if(action==='toric-apply') return state.toricApply;
    if(action==='toric-element') return window.ToricConeMath.basisElement(value);
    if(action==='toric-chart') return __sceneObjects().find(o=>o.data.dual)?.data.dual.chart;
    if(action==='toric-mode') {
      if(value) return options.toricMode(value.id,value.mode);
      if(__sliceSceneUI) { __sliceSceneUI.updates.forEach(update=>update()); draw(); }
      return;
    }
    if(action==='toric-face') {
      if(__sliceSceneUI) {
        if(value) {
          const object=__sceneObjects().find(o=>o.id===value.id);
          return pickToricFace(object,toricAnalysis(object).faces.find(f=>f.dimension===value.dimension));
        }
        const object=__sceneObjects().find(o=>options.toricFace(o.id));
        // A new pick has its own identity even when the same face is clicked twice.
        state.toricPick=object&&{objectId:object.id,mode:options.toricMode(object.id),face:selectedToricFace(object,toricAnalysis(object))};
        if(object?.data.polytope) state.toricPick.coordinates=window.ToricConeMath.coordinates(object.data.polytope,state.toricPick.face);
        if(object) state.selectedVertex=null;
        hideToricConePickMenu();
        draw();
      } else if(['cone-faces','fan-orbits'].includes(__panelConfig.operation)) {
        const object=activeObject(), analysis=toricAnalysis(object);
        if(analysis?.valid) syncToricFaceSelection(object,analysis);
      }
      return;
    }
    if(action==='choices') return __sceneChoices(value);
    if(action==='view') return __sliceView(value);
    if(action==='number-field-lattice') return __loadNumberFieldLattice(value);
    if(action==='number-field-embeddings') return __numberFieldEmbeddings(value);
    if(action==='geometry') return {p:state.p.slice(),frame:frameRows(state.frame),selection:state.selectedVertex,chamber:state.weylKlTargetChamber,chambers:state.weylChamberPickCandidates,picks:state.pickCandidates.map(c=>({objectId:c.objectId,ambient:c.ambient,label:c.label,x:c.x,y:c.y,vertexKey:c.vertexKey}))};
    if(action==='character') return characterMath(value);
    if(action==='dual-cone') return window.ToricConeMath.dualCone(value);
    if(action==='fan-polytope') {
      const fan=toricFanAnalysis(__sliceNative(value.fan,value.assets));
      return window.ToricConeMath.fanPolytope(fan,value.coefficients,value.name);
    }
    if(action==='asked') {
      const o=__sceneObjects().find(o=>o.id===value.id);
      if(o&&value.weight) { o.style.asked=value.weight; draw(); }
      return o?.style.count&&o.style.asked;
    }
    if(action==='term-focus') { state.termFocus=value; draw(); return; }
    if(action==='lie-matrix') { const previous=state.ambientDim;state.ambientDim=value.lie.rank;try{return dynkinMatrixRows(value.lie.family.charAt(0),value.basis,value.lie.rank);}finally{state.ambientDim=previous;} }
    if(action==='validate') {
      const {asset}=value,n=asset.data.ambientDimension;if(asset.kind==='formula')return compileFormulaRelation(asset.data.formula,n);if(asset.kind==='tropical')return compileTropicalPolynomial(asset.data.tropicalInput,asset.data.tropicalConvention,n);return true;
    }
    if(action==='export') {
      const a=__sliceTarget;
      if(a?.kind==='frame') return value==='latex'?'p='+vectorToTex(state.p)+'\nB='+matrixToTex(frameRows(state.frame)):JSON.stringify(__sliceFrameData(),null,2);
      return __panelConfig.mode==='property'?__sliceResult().text:JSON.stringify(a?.data||__sliceResult(),null,2);
    }
    if(action==='result') return __sliceResult();
  }
});
`;

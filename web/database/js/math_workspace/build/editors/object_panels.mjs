// Use the existing sheaf scene and its authoritative Assets projection. The
// full calculator and the object display share drawing, geometry and hit tests.
export const sheafDiagramPanel = String.raw`
__editor.setAssetAdapter({panel(config) {
  const categoryOverview = config.operation === 'category-diagram';
  if (config.operation !== 'sheaf-view' && !categoryOverview) return false;
  if (categoryOverview) __workspaceConfigureCategoryOverview();
  const assetRef = item => {
    const key=item?.__workspaceAssetKey || '', split=key.indexOf(':');
    return split<0 ? null : {kind:key.slice(0,split),id:key.slice(split+1)};
  };
  const style = document.createElement('style');
  style.textContent = '.workspace-native-content>.sheaf-stage{height:100%!important;min-height:0!important;padding:0!important;box-sizing:border-box;border:1px solid var(--border);border-radius:4px;background:#fffdf8}';
  document.head.append(style);
  __workspaceConfigureOverviewArrows();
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
  refs.clearCanvas.parentElement.append(collect);
  // Dragging out removes membership in this overview, preserving Assets.
  removeCanvasObject = (kind,id) => {
    const item = objectByKind(kind,id);
    return item?.__workspaceAssetKey ? options.onRemoveOverviewAsset?.(item.__workspaceAssetKey) : false;
  };
  const finishLabelDrag = finishCanvasLabelDrag;
  finishCanvasLabelDrag = function(event) {
    if (state.labelDrag) {
      state.labelDrag.canvasRect = refs.canvas.closest('.sheaf-stage').getBoundingClientRect();
      if (event?.type === 'pointercancel') state.labelDrag.moved = false;
    }
    return finishLabelDrag(event);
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
  const stage=refs.canvas.closest('.sheaf-stage');
  let blankPress=null;
  const isBlank = event => {
    if (event.target.closest('[data-object-kind],[data-map-control],button,input,select,textarea,a')) return false;
    const rect=refs.canvas.getBoundingClientRect();
    const x=Math.floor((event.clientX-rect.left)*refs.canvas.width/rect.width),y=Math.floor((event.clientY-rect.top)*refs.canvas.height/rect.height);
    // Painted arrows are not blank, even though their canvas ignores hits.
    return x<0 || y<0 || x>=refs.canvas.width || y>=refs.canvas.height || refs.canvas.getContext('2d').getImageData(x,y,1,1).data[3]===0;
  };
  stage.addEventListener('pointerdown',event=>{
    blankPress=event.button===0 && isBlank(event) ? {id:event.pointerId,x:event.clientX,y:event.clientY,moved:false} : null;
  },{capture:true});
  stage.addEventListener('pointermove',event=>{
    if (blankPress?.id===event.pointerId && Math.hypot(event.clientX-blankPress.x,event.clientY-blankPress.y)>4) blankPress.moved=true;
  });
  stage.addEventListener('pointercancel',()=>{blankPress=null;});
  stage.addEventListener('click',event=>{
    const press=blankPress;blankPress=null;
    if (!press || press.moved || !isBlank(event) || state.labelDrag || state.mapControlDrag) return;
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
    if (!valid.length) return fitWholeScene();
    const left = Math.min(...valid.map(p=>p.x)), right = Math.max(...valid.map(p=>p.x));
    const top = Math.min(...valid.map(p=>p.y)), bottom = Math.max(...valid.map(p=>p.y));
    const width = stage.clientWidth, height = stage.clientHeight;
    const scale = Math.min(1.25,Math.max(1,width-48)/Math.max(1,right-left),Math.max(1,height-48)/Math.max(1,bottom-top));
    const offsetX = width/2-(left+right)*scale/2, offsetY = height/2-(top+bottom)*scale/2;
    scene.style.transform = 'translate('+offsetX+'px,'+offsetY+'px) scale('+scale+')';
    __workspaceSceneView = {...__workspaceSceneView,width,height,scale,offsetX,offsetY};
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
      if (action === 'selection') {
        const item = __workspaceAppearanceObject();
        return assetRef(item);
      }
      if (action === 'select') {
        const item=allCanvasObjects().find(item=>item.__workspaceAssetKey===__workspaceAssetKey(ref));
        return item ? selectObject(__workspaceRecordKind(item),item.id) : false;
      }
      if (action === 'hide') { const item=allCanvasObjects().find(item=>item.__workspaceAssetKey===ref); if(item)hideCanvasObject(__workspaceRecordKind(item),item.id); return !!item; }
      if (categoryOverview && action === 'export') return options.onExportOverview?.(ref);
      if (action === 'layout') {
        for (const point of ref) {
          const item=allCanvasObjects().find(item=>item.__workspaceAssetKey===(point.id||point.key));
          if (item) __workspaceProjectionLayout(item,{viewPosition:point.point||point});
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
export const displayOptionsPopover = String.raw`
function __mountDisplayOptions(parent,shell,options) {
  const details=document.createElement('details'),summary=document.createElement('summary'),controls=document.createElement('div');
  details.className='workspace-young-display-options';summary.textContent='Display options';
  controls.className='workspace-young-display-options-controls';controls.setAttribute('popover','auto');
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Display options');controls.append(...options);
  details.append(summary,controls);parent.append(details);
  const style=document.createElement('style');
  style.textContent='.workspace-young-display-options{flex:0 0 auto;box-sizing:border-box;padding:6px 0}.workspace-young-display-options>summary{cursor:pointer;color:var(--muted);font-size:.85rem}.workspace-young-display-options-controls{position:fixed;inset:auto;margin:0;box-sizing:border-box;max-width:calc(100vw - 24px);max-height:min(240px,calc(100dvh - 24px));overflow:auto;padding:10px 12px;border:1px solid var(--border);border-radius:4px;background:var(--surface);color:var(--text);box-shadow:0 5px 20px rgba(0,0,0,.16)}.workspace-young-display-options-controls:popover-open{display:grid;gap:6px}.workspace-young-display-options-controls:not(:popover-open){display:none}.workspace-young-display-options-controls .opt-row{margin:0}.workspace-young-display-options-controls [data-tutorial-target]{outline:3px solid var(--accent);outline-offset:-3px}';
  document.head.append(style);
  const closeOptions=()=>{details.open=false;if(controls.matches(':popover-open'))controls.hidePopover();};
  const positionOptions=()=>{
    if (!controls.matches(':popover-open')) return;
    const anchor=summary.getBoundingClientRect(),panel=controls.getBoundingClientRect();
    if (__editor.host.hidden || anchor.bottom<0 || anchor.top>window.innerHeight) { closeOptions();return; }
    const left=Math.max(12,Math.min(anchor.left,window.innerWidth-panel.width-12));
    const top=anchor.bottom+6+panel.height<=window.innerHeight-12 ? anchor.bottom+6 : Math.max(12,anchor.top-panel.height-6);
    controls.style.left=left+'px';controls.style.top=top+'px';
  };
  details.addEventListener('toggle',()=>{
    if (__editor.host.hidden) { closeOptions();return; }
    if (details.open && !controls.matches(':popover-open')) { controls.showPopover();positionOptions(); }
    else if (!details.open && controls.matches(':popover-open')) controls.hidePopover();
  });
  controls.addEventListener('toggle',()=>{details.open=controls.matches(':popover-open');positionOptions();});
  window.addEventListener('resize',positionOptions);
  window.addEventListener('scroll',positionOptions,{capture:true});
  new MutationObserver(()=>{if(__editor.host.hidden)closeOptions();}).observe(__editor.host,{attributes:true,attributeFilter:['hidden']});
  new ResizeObserver(positionOptions).observe(shell);
  new ResizeObserver(positionOptions).observe(controls);
  return details;
}
`;

export const singleObjectPanel = displayOptionsPopover + String.raw`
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
      __mountDisplayOptions(surface.shell,surface.shell,options);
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
    renderCoefficientDecomposition('plethysm-out','s<sub>'+partitionToString(value.lambda)+'</sub> ∘ s<sub>'+partitionToString(value.mu)+'</sub>',value.terms,{hue:315});__objectStale=false;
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

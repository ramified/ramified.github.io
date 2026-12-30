// Workspace-only projections; all mathematics and formula rendering stay in
// the original calculator closures.
export const chrome = String.raw`
let __panelConfig = {}, __panelCard = null;
const __key = ref => ref ? ref.kind + ':' + ref.id : '';
const __sync = (control, value) => window.CalculatorInputSettings.syncEditableValue(control, String(value ?? ''));
function __showCard(card) {
  __panelCard = card; card.classList.add('workspace-object-content'); card.classList.remove('collapsed');
  card.removeAttribute('data-card-advanced'); // The calculator page hides these cards by default.
  __editor.setCardVisible(card.dataset.workspaceCardId, true);
}
function __panelStyle(text = '') {
  const style = document.createElement('style');
  style.textContent = '.workspace-object-content>.card-head{display:none!important}.workspace-object-content{border:0!important;margin:0!important;max-height:none!important;box-shadow:none!important}.workspace-object-content>.card-body{padding:4px!important;max-height:none!important}.workspace-card-inspector{display:block!important}.workspace-object-content [data-import-export-trigger]{display:none!important}' + (__panelConfig.mode==='input'?'.workspace-view-card{border:0!important;box-shadow:none!important}.workspace-view-card>.panel-title>.panel-title-text{display:none!important}.workspace-view-card>.panel-title{border:0!important}':'') + text;
  document.head.append(style); __editor.inspectorShadow?.append(style.cloneNode(true));
}
const __captureControls = () => __panelCard ? [...__panelCard.querySelectorAll('input[id],select[id],textarea[id]')].filter(n => !n.readOnly && n.type !== 'hidden').map(n => ({ id: n.id, value: n.value, checked: n.type === 'checkbox' ? n.checked : undefined })) : [];
`;

export const matrixObjectPanel = chrome + String.raw`
let __matrixConstructed = false, __matrixDisplay = null, __matrixField = '';
let __matrixAsset, __pasteUndo, __computedOperation;
const __workspaceRenderOperation = renderOperationResult;
renderOperationResult = function(payload) {
  const operation = refs.operation.value;
  if (currentDataType() === 'integer' && ['transpose','inverse','power','bruhat','rcf'].includes(operation)) {
    const data = readMatrix(false);
    if (!data.errors.length) {
      payload = computeSymbolicOperation(data, operation);
      const fractions = payload.blocks.some(block => block.matrix.some(row => row.some(value => !/^-?\d+$/.test(exactScalarSource(value, 'text')))));
      payload.inputRing = 'integer'; payload.resultRing = fractions ? 'rational' : 'integer';
      payload.computationRing = fractions || ['bruhat','rcf'].includes(operation) ? 'rational' : 'integer';
      payload.field = {kind:payload.resultRing};
      let note = 'Input coefficient ring: ℤ. Result entries lie in ' + (fractions ? 'ℚ, the fraction field of ℤ.' : 'ℤ.');
      if (operation === 'inverse') note += fractions ? ' This is an inverse over ℚ; the matrix is not invertible over ℤ.' : ' The matrix is invertible over ℤ.';
      if (['bruhat','rcf'].includes(operation)) note += ' This decomposition is computed over ℚ.';
      payload.note = [payload.note, note].filter(Boolean).join(' ');
    }
  }
  __computedOperation = operation;
  return __workspaceRenderOperation(payload);
};
function __bindMatrixGrid() {
  function replace(entries) {
    // Commit the draft first: removing a focused cell would write it into the new entries.
    refs.grid.querySelector(':focus')?.blur();
    state.entries = entries;
    resizeMatrix(entries.length, entries[0].length);
    __editor.notifyChange();
    refs.grid.firstElementChild.focus();
  }
  refs.grid.addEventListener('paste', event => {
    if (__matrixConstructed || !event.clipboardData) return;
    const text = event.clipboardData.getData('text/plain').trim();
    const environment = /\\begin\s*\{[pbvBV]?matrix\}/.test(text);
    if (!environment && !/[\n;]|\\\\/.test(text)) return;
    let rows;
    try { rows = parseImportedMatrix(text).rows; } catch { return; }
    if ((!environment && rows.length === 1) || rows.length > MAX_SIZE || rows[0].length > MAX_SIZE) return;
    event.preventDefault();
    const previous = __matrixAsset.data.entries;
    replace(rows);
    __pasteUndo = previous;
  });
  // Rebuilding the grid discards the browser's per-cell undo history.
  refs.grid.addEventListener('input', () => { __pasteUndo = null; });
  refs.grid.addEventListener('keydown', event => {
    const cell = event.target, key = event.key;
    if (__matrixConstructed || event.isComposing || event.shiftKey || event.altKey) return;
    if (event.ctrlKey || event.metaKey) {
      if (key === 'z' && __pasteUndo) { event.preventDefault(); replace(__pasteUndo); __pasteUndo = null; }
      return;
    }
    const step = { ArrowUp: [-1,0], ArrowDown: [1,0], Enter: [1,0], ArrowLeft: [0,-1], ArrowRight: [0,1] }[key];
    if (!step) return;
    const [dr, dc] = step, start = cell.selectionStart, end = cell.selectionEnd, length = cell.value.length;
    const atEdge = start === end && start === (dc < 0 ? 0 : length);
    if (dc && !atEdge && !(start === 0 && end === length)) return;
    const next = refs.grid.querySelector('[data-row="' + (+cell.dataset.row + dr) + '"][data-col="' + (+cell.dataset.col + dc) + '"]');
    if (next) { event.preventDefault(); next.focus(); }
  });
}
function __matrixData() {
  return { rows: state.rows, cols: state.cols, entries: state.entries.map(row => row.slice()), dataType: currentDataType(), finiteFieldPrime: state.finiteFieldPrime, rationalFunctionVariables: state.rationalFunctionVariables.slice(), numberFieldSymbol: state.numberFieldSymbol, numberFieldPolynomial: state.numberFieldPolynomial, ...(__matrixField ? {field:__matrixField} : {}) };
}
function __matrixProject(data) {
  const resized = state.rows !== data.rows || state.cols !== data.cols;
  const oldVariables = defaultPolynomialVariables(state.cols).join(', ');
  if (!refs.polynomialActionVariables.value.trim() || refs.polynomialActionVariables.value.trim() === oldVariables) __sync(refs.polynomialActionVariables, defaultPolynomialVariables(data.cols).join(', '));
  state.rows = data.rows; state.cols = data.cols; state.entries = data.entries.map(row => row.slice());
  state.finiteFieldPrime = data.finiteFieldPrime; state.rationalFunctionVariables = data.rationalFunctionVariables.slice();
  state.numberFieldSymbol = data.numberFieldSymbol; state.numberFieldPolynomial = data.numberFieldPolynomial;
  __sync(refs.rows, data.rows); __sync(refs.cols, data.cols); __sync(refs.dataType, data.dataType);
  __sync(refs.finiteFieldPrime, data.finiteFieldPrime); __sync(refs.rationalFunctionVariable, data.rationalFunctionVariables.join(', '));
  __sync(refs.numberFieldGenerator, data.numberFieldSymbol); __sync(refs.numberFieldPolynomial, data.numberFieldPolynomial);
  if (resized) renderMatrixGrid();
  else refs.grid.querySelectorAll('input').forEach(control => __sync(control, data.entries[control.dataset.row][control.dataset.col]));
  updateFieldControls(); clearOperationResult(); clearPolynomialActionResult(); refreshAll();
}
__editor.setAssetAdapter({
  panel(config) {
    __panelConfig = config;
    __panelStyle('#apply-bulk,#bulk-message,#export-operation,#export-polynomial-action{display:none!important}.matrix-toolbar{flex-wrap:wrap!important}.matrix-grid-wrap{overflow:auto!important}.matrix-cell{min-width:0!important}');
    if (config.mode === 'input') {
      __showCard(refs.applyBulk.closest('.card'));
      __panelStyle('.calculator-input-settings-trigger,.matrix-toolbar-group,.matrix-editor{display:none!important}');
      __panelStyle(':host,.editor-document,.editor-body,.editor-body>.workspace-editor-layout{height:auto!important;overflow:visible!important}.workspace-editor-layout .workspace-view-card{height:auto!important;min-height:0!important;border:0!important;box-shadow:none!important}.panel-title>.panel-title-text,.panel-title>.panel-settings-btn,#matrix-summary,.matrix-action-row:has(#apply-bulk){display:none!important}.panel-title{padding:4px 0!important;border:0!important;min-height:0!important}.matrix-editor{min-height:0!important;padding:12px 0!important;justify-content:flex-start!important;--matrix-cell-size:72px}.matrix-underbar{border:0!important;padding:4px 0!important}.matrix-toolbar-group{padding-left:0!important;border:0!important}.workspace-native-content>.card-body{padding:0!important}.matrix-inline-row{margin:0!important}');
      __editor.mountObjectSurfaces({modify:[__panelCard.querySelector('.card-body')]});
    }
    if (config.operation === 'matrix-view') {
      __bindMatrixGrid();
      const card=document.createElement('section');card.className='card workspace-object-content';
      __matrixDisplay=document.createElement('div');__matrixDisplay.className='card-body matrix-display-output';
      const heading=document.createElement('div');heading.className='matrix-display-header';
      const name=document.createElement('span');name.className='matrix-display-name';
      const metadata=document.createElement('span');metadata.className='matrix-display-meta';
      // The calculator commits on change. Protect the draft if a linked ring refreshes the header.
      for (const size of [refs.rows,refs.cols]) window.CalculatorInputSettings.listenEditable(size,'input',()=>{},{commitHandled:true});
      refs.cols.addEventListener('keydown',event=>{
        if(event.key!=='Tab'||event.shiftKey)return;
        // Leaving the field rebuilds the grid. Commit first, so that the focus lands in the new one.
        event.preventDefault();refs.cols.blur();refs.grid.firstElementChild.focus();
      });
      heading.append(name,refs.rows.closest('.canvas-size-inline'),metadata);
      __matrixDisplay.append(heading);
      const surface=document.createElement('div');surface.className='matrix-editor';surface.append(refs.grid);__matrixDisplay.append(surface);
      card.append(__matrixDisplay);__editor.inspectorShadow.querySelector('.workspace-card-inspector').append(card);__panelCard=card;
      __panelStyle(':host,.editor-document,.editor-body,.editor-body>.layout{height:auto!important;min-height:0!important;overflow:visible!important}.workspace-editor-inspector-layout>.workspace-card-inspector{display:block!important}.matrix-display-header{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:2px 10px;padding:8px 4px;color:var(--muted);font:var(--ws-text-sm,0.74rem) var(--ws-font-ui,"JetBrains Mono",monospace)}.matrix-display-header [hidden]{display:none!important}.matrix-display-name{color:var(--text)}.matrix-display-name,.matrix-display-meta{min-width:0;overflow-wrap:anywhere}.matrix-display-output .matrix-editor{display:block;min-height:0;padding:16px 4px;overflow:auto;scrollbar-gutter:auto;container-type:inline-size}.matrix-display-output .matrix-grid{--matrix-gap:clamp(4px,calc((100cqi - var(--matrix-columns) * 42px) / max(1,var(--matrix-columns) - 1)),7px);width:min(100%,calc(var(--matrix-columns) * 72px + (var(--matrix-columns) - 1) * var(--matrix-gap)));min-width:calc(var(--matrix-columns) * 42px + (var(--matrix-columns) - 1) * var(--matrix-gap));max-width:none;grid-template-columns:repeat(var(--matrix-columns),minmax(0,1fr))!important;gap:var(--matrix-gap);margin-inline:auto}.matrix-display-output .matrix-cell{box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%;height:36px;padding:5px 4px;font-size:.72rem}');
    } else if (config.mode === 'property') {
      __showCard(document.getElementById(config.marker).closest('.card'));
      __panelCard.addEventListener('click', event => {
        // Publish the synchronous result or error before the surface checks for option changes.
        if (event.target.closest('#compute-operation')) __computedOperation = refs.operation.value;
        if (event.target.closest('#compute-operation,#compute-polynomial-action,#charpoly-factor')) __editor.notifyChange({ interaction: 'object-compute' });
      });
    }
    return true;
  },
  apply(snapshot, ref, properties, binding) {
    const key = __key(binding?.refs?.matrix || ref), asset = snapshot.assets.find(a => __key(a) === key);
    if (!asset) return false;
    __matrixAsset = asset;
    __pasteUndo = null;
    __matrixConstructed = !!asset.data.construction;
    __matrixField = asset.data.field || '';
    const projected = window.MathWorkspaceSlicing.materialize(asset,snapshot.assets);
    __matrixProject(projected.data);
    if (__matrixDisplay) {
      /* Column widths are derived in CSS from this count: 42-72px cells; the gap gives up its 7px (down to 4px) only when 42px cells would not fit. */
      refs.grid.style.setProperty('--matrix-columns',state.cols);
      const result=readMatrix(false);
      let warning=__matrixDisplay.querySelector('.matrix-display-error');
      if(!warning){warning=document.createElement('p');warning.className='err matrix-display-error';warning.setAttribute('role','status');__matrixDisplay.append(warning);}
      warning.textContent=result.errors.length?matrixDataErrorMessage(result.errors[0]):'';warning.hidden=!result.errors.length;
      __matrixDisplay.querySelector('.matrix-display-name').textContent=asset.plainName||asset.name;
      refs.rows.closest('.canvas-size-inline').hidden=__matrixConstructed;
      __matrixDisplay.querySelector('.matrix-display-meta').textContent=(__matrixConstructed?state.rows+' × '+state.cols+' ':'')+'· '+window.MathWorkspaceObjects.fieldLabel(projected.data);
      refs.grid.querySelectorAll('input').forEach(control=>{control.disabled=__matrixConstructed;control.setAttribute('aria-label','Entry '+(Number(control.dataset.row)+1)+', '+(Number(control.dataset.col)+1));});
    }
    if (__panelConfig.mode === 'input') __panelCard.querySelectorAll('input,select,textarea,button').forEach(control=>{control.disabled=__matrixConstructed;});
    return true;
  },
  collect() {
    if (__matrixConstructed) return null;
    if (readMatrix(false).errors.length) return null;
    // Blank cells and partial exponents are drafts, even though the historical
    // parser accepts a blank cell as zero.
    const active = refs.grid.getRootNode().activeElement;
    if (active?.classList.contains('matrix-cell') && !active.value.trim()) return null;
    const data = __matrixData(); data.entries = data.entries.map(row => row.map(value => String(value).trim() ? value : '0'));
    return { type: 'matrix', data };
  },
  capture: __captureControls,
  result: () => ({ text: (__panelCard?.querySelector('.card-body')?.innerText || '') + (__matrixDisplay ? '\n' + state.entries.map(row=>row.join(' ')).join('\n') : ''), hasResult: __panelConfig.operation === 'matrix-computation' ? !!state.lastOperationResult : __panelConfig.operation === 'matrix-polynomial' ? !!state.lastPolynomialAction : true }),
  io(action, value) {
    if (action === 'compute-prompt') {
      __computedOperation = null;
      if (__panelConfig.operation === 'matrix-computation') clearOperationResult(value.prompt);
      else if (__panelConfig.operation === 'matrix-polynomial') clearPolynomialActionResult(value.prompt);
      else return;
      return true;
    }
    if (action === 'blocks') {
      if (__computedOperation !== refs.operation.value) return null;
      const result = state.lastOperationResult;
      if (!result) {
        const error = refs.operationMessage.textContent;
        return error ? { operation: __computedOperation, error } : null;
      }
      return { operation: __computedOperation, blocks: result.blocks.map(({title,matrix,exact}) => ({
        title, entries: matrix.map(row => row.map(entry => matrixEntryText(entry, exact)))
      })) };
    }
    if (action === 'number') {
      const data=value.field, raw=String(value.value).trim();
      if(!raw || raw.length>1024 || /[+*/^(-]$/.test(raw) || /(?:^|[^A-Za-z])\d+(?:\.\d*)?[eE][+-]?$/.test(raw)) throw new Error('Enter a complete number.');
      const kind=data.dataType;let field={kind};
      if(kind==='finite-field')field.p=data.finiteFieldPrime;
      if(kind==='rational-function')field.variables=data.rationalFunctionVariables;
      if(kind==='number-field') {
        const symbol=data.numberFieldSymbol;let polynomial;
        try {polynomial=parsePolynomialQExpression(data.numberFieldPolynomial,symbol);} catch(error) {if(symbol==='x')throw error;polynomial=parsePolynomialQExpression(data.numberFieldPolynomial,'x');}
        const modulus=polyQMonic(polynomial);
        if(polyQDegree(modulus)<1)throw new Error('Number field polynomial must have positive degree.');
        field={kind,symbol,modulus,key:symbol+':'+polyQKey(modulus)};
      }
      const parsed=parseEntryForField(raw,field);let scalar=parsed.scalar;
      if(!scalar) {
        scalar=exactScalarFromDetail(parsed);
        if(kind!=='complex'&&!scalar.im.isZero())throw new Error('This coefficient ring requires a real value.');
        if(kind==='integer'&&scalar.re.den!==1n)throw new Error('This coefficient ring requires an integer.');
        if(kind==='finite-field') {
          const p=BigInt(field.p),numerator=Number(scalar.re.num%p),denominator=Number(scalar.re.den%p);
          scalar=new ModScalar(numerator,field.p).div(new ModScalar(denominator,field.p));
        }
      }
      const text=exactScalarSource(scalar,'text');
      return {text,latex:exactScalarSource(scalar,'latex'),integer:/^-?\d+$/.test(text)?text:null};
    }
    if (action === 'validate') { const result = readMatrix(false); if (result.errors.length) throw new Error(matrixDataErrorMessage(result.errors[0])); return __matrixData(); }
    if (action === 'parse') {
      const entries = parseImportedMatrix(value).rows;
      if (!entries.length || entries.length > 8 || !entries[0]?.length || entries[0].length > 8) throw new Error('Matrix dimensions must be from 1 to 8.');
      return { ...__matrixData(), rows: entries.length, cols: entries[0].length, entries };
    }
    if (action === 'export') {
      if (__panelConfig.operation === 'matrix-computation') { if (!state.lastOperationResult) throw new Error('Compute the result first.'); return exportOperationPayload(state.lastOperationResult, value); }
      if (__panelConfig.operation === 'matrix-polynomial') { if (!state.lastPolynomialAction) throw new Error('Compute the result first.'); return exportPolynomialAction(state.lastPolynomialAction, value); }
      const result = readMatrix(false); if (result.errors.length) throw new Error(matrixDataErrorMessage(result.errors[0]));
      return exportMatrix(result.details, value, result.fieldInfo, window.MathWorkspaceIO.casName(__matrixAsset, value));
    }
  }
});
`;

export const categoryObjectPanel = chrome + String.raw`
let __categoryTarget = '', __categoryLayout = new Map();
function __categoryAssetData(item, kind) {
  if (kind === 'category') return { objectSymbol: item.objectSymbol, objectCondition: item.objectCondition, morphismElement: item.morphismElement, morphismCondition: item.morphismCondition, opposite: !!item.opposite };
  return { domain: item.domainId, codomain: item.codomainId, variance: item.variance };
}
function __categoryProject(snapshot, ref) {
  state.categories.forEach(item => __categoryLayout.set(item.id, { x: item.x, y: item.y }));
  state.categories = snapshot.assets.filter(a => a.kind === 'category').map((a, i) => ({ id: __key(a), label: a.name, ...a.data, ...(__categoryLayout.get(__key(a)) || positionForNewCategory(i)) }));
  state.functors = snapshot.assets.filter(a => a.kind === 'functor').map(a => ({ id: __key(a), label: a.name, domainId: a.data.domain, codomainId: a.data.codomain, variance: a.data.variance }));
  if (__panelConfig.mode === 'input') {
    __categoryTarget = __key(ref); state.activeKind = ref.kind; state.activeId = __categoryTarget; state.inputMode = 'modify';
    refs.objectKind.value = ref.kind; refs.inputMode.value = 'modify';
    const item = activeObject();
    if (ref.kind === 'category') {
      __sync(refs.categoryLabel, item.label); setCategoryObjectSymbol(item.objectSymbol);
      __sync(refs.categoryObjectCondition, item.objectCondition); __sync(refs.categoryMorphismElement, item.morphismElement); __sync(refs.categoryMorphismCondition, item.morphismCondition);
      refs.categoryOpposite.checked = item.opposite;
    } else {
      __sync(refs.functorLabel, item.label); __sync(refs.functorDomain, item.domainId); __sync(refs.functorCodomain, item.codomainId); __sync(refs.functorVariance, item.variance);
    }
    syncControls();
  } else {
    // Canvas selection and drag positions belong to this renderer only.
    state.functorPickTarget = null;
    if (ref && snapshot.assets.some(asset=>__key(asset)===__key(ref))) {
      state.activeKind = ref.kind; state.activeId = __key(ref);
    } else if (!activeObject()) { state.activeKind = null; state.activeId = null; }
  }
  resizeCanvas(); renderAll({ preserveControls: true });
}
__editor.setAssetAdapter({
  panel(config) {
    __panelConfig = config;
    __panelStyle('.category-input-add,#category-input-note,.category-pick-actions,#functor-pick-status,#category-mode-badge{display:none!important}.category-field-row:has(#category-label),.category-field-row:has(#functor-label),.category-field-row:has(#functor-domain-button){display:none!important}');
    if (config.mode === 'input') {
      __showCard(refs.inputMode.closest('.card'));
      refs.categoryApplyPreset.addEventListener('click', () => { if (refs.categoryPresetSelect.value) updateActiveObjectFromControls(); });
      __editor.mountObjectSurfaces({modify:[refs.inputMode.closest('.card').querySelector('.card-body')]});
    }
    return true;
  },
  apply(snapshot, ref) { __categoryProject(snapshot, ref); return true; },
  collect() {
    const kind = __categoryTarget.split(':')[0], item = [...state.categories, ...state.functors].find(item => item.id === __categoryTarget);
    return item ? { name: item.label, data: __categoryAssetData(item, kind) } : null;
  },
  capture: () => ({ layout: state.categories.map(({id,x,y}) => ({id,x,y})) }),
  result: () => ({ text: exportPlain() }),
  io(action, format) {
    if (action === 'selection') return activeObject() ? {kind:state.activeKind,id:state.activeId.slice(state.activeId.indexOf(':')+1)} : null;
    if (action === 'select' && __panelConfig.mode === 'scene') return setActive(format.kind,__key(format));
    if (action === 'layout') { for (const point of format) { __categoryLayout.set(point.id, { x: point.x, y: point.y }); const item = categoryById(point.id); if (item) Object.assign(item, { x: point.x, y: point.y }); } renderAll({ preserveControls: true }); return true; }
    if (action === 'export') return format === 'latex' ? exportLatex() : format === 'plain' ? exportPlain() : exportJson();
  }
});
`;

// Keep legacy full calculators intact; activate these adapters only for asset panels.
export const complexStructurePanel=String.raw`
__editor.extendAssetAdapter(previous=>{
  let enabled=false,display=null,current=null,operations=false,signature='',operationBody=null,layoutSelect=null,localView={},targetKey='';
  const copy=value=>JSON.parse(JSON.stringify(value));
  function renderDisplay(){
    if(!current)return;
    const raw=window.MathWorkspaceStructures.complexEntry(current,lastAssets,localView),entry=normalizeComplexChartEntry(raw);
    if(layoutSelect)layoutSelect.value=entry.display==='snake-les'?'snake':'inline';
    const unsupported=[...raw.objects,...raw.maps,...(raw.quotients||[])].some(text=>String(text).trim().replace(/\s+/g,' ')!==sanitizeComplexChartLatex(text));
    if(operations){
      operationBody.hidden=unsupported;display.hidden=!unsupported;
      if(unsupported){display.textContent='These labels are outside the legacy operation engine’s supported notation. Definitions are preserved; edit their symbols before running operations.';ensureComplexChartState().entries=[];signature='';return;}
      const next=JSON.stringify(entry);if(next!==signature){ensureComplexChartState().entries=[entry];signature=next;renderComplexChartList();}return;
    }
    display.innerHTML=complexChartEntryDisplayHtml(entry);
    if(unsupported){
      display.textContent=raw.objects.map((text,index)=>text+(raw.kind==='filtration'&&index<raw.quotients.length?' ⊂ ['+raw.quotients[index]+'] ':index<raw.maps.length?' —'+raw.maps[index]+'→ ':'')).join('');
      const warning=document.createElement('p');warning.textContent='Plain-text preview: some labels are outside the legacy formula renderer’s supported notation.';display.append(warning);
    }
    const note=document.createElement('p');note.textContent=(current.kind==='filtration'?'Filtration index ':'Degrees ')+current.data.startDegree+' ('+current.data.direction+'). '+(current.data.condition==='declared'?'Condition declared by user; not verified.':'Symbolic diagram; condition not verified.');display.append(note);typeset(display);
  }
  let lastAssets=[];
  return {...previous,
    panel(config){
      if(!['complex-view','complex-operations','filtration-view','filtration-operations'].includes(config.operation))return previous.panel?.(config);
      operations=config.operation.endsWith('-operations');
      enabled=true;display=document.createElement('div');display.className='workspace-complex-display';display.style.padding='12px';
      const toolbar=[];
      if(config.operation.startsWith('complex-')){
        const label=document.createElement('label');label.textContent='Layout ';layoutSelect=document.createElement('select');layoutSelect.setAttribute('aria-label','Complex display layout');layoutSelect.append(new Option('Inline','inline'),new Option('Snake','snake'));label.append(layoutSelect);toolbar.push(label);
        layoutSelect.addEventListener('change',()=>{localView={...localView,display:layoutSelect.value==='snake'?'snake-les':''};renderDisplay();__editor.notifyChange({interaction:'object-preview'});});
      }
      if(operations){
        const save=document.createElement('button');save.type='button';save.className='btn';save.textContent='Save operation results to Assets';save.dataset.saveComplexResults='';
        save.addEventListener('click',()=>options.onCollectComplexAssets?.(ensureComplexChartState().entries.filter(entry=>entry.selected!==false&&entry.id!==current?.id)));
        operationBody=refs.complexChartCard.querySelector('.card-body');display.hidden=true;
        __editor.mountObjectSurfaces({content:[display,operationBody],toolbar:[...toolbar,save]}).content.style.overflow='auto';
      }else __editor.mountObjectSurfaces({content:[display],toolbar}).content.style.overflow='auto';
    },
    apply(snapshot,ref,properties,binding){
      if(!enabled)return previous.apply?.(snapshot,ref,properties,binding);
      current=snapshot.assets.find(a=>a.kind===ref?.kind&&a.id===ref?.id);if(!current)return false;
      const key=current.kind+':'+current.id;if(key!==targetKey){targetKey=key;localView=copy(binding?.viewDefaults?.complex||{});signature='';}
      lastAssets=snapshot.assets;renderDisplay();return true;
    },
    capture(){return enabled?{presentation:copy(localView)}:previous.capture?.();},
    result(){return enabled?{text:operations?refs.complexChartSaved?.textContent||'':display?.textContent||'',hasResult:true}:previous.result?.();},
    io(action,value){if(enabled&&action==='presentation'){if(value){localView=copy(value);renderDisplay();}return copy(localView);}if(action==='complex-entries')return JSON.parse(JSON.stringify(ensureComplexChartState().entries));return previous.io?.(action,value);}
  };
});
`;
export const extensionStructurePanel=String.raw`
const __extensionLookup=lookupLmfdbSelector;
lookupLmfdbSelector=function(role){if(options.workspaceObjectPanel&&role==='extension')return Promise.resolve(null);return __extensionLookup(role);};
__editor.extendAssetAdapter(previous=>{
  let enabled=false,signature='',compute=null,current=null,error='',epoch=0,placeRing=null,actions=null,placeSelect=null,operation='';
  function appendPlaceActions(target,place) {
    if(!placeRing||place?.status!=='resolved'||!/^Q:\d+$/.test(place.id)) return;
    const p=Number(place.id.slice(2)), model=window.MathWorkspacePlaces;
    for(const {factor,e,f} of place.components) {
      if(!factor) continue;
      const wrapper=document.createElement('span'), button=document.createElement('button');
      const text=model.factorText(factor,p,placeRing.data.numberFieldSymbol);
      wrapper.style.display='inline-flex';wrapper.style.alignItems='center';wrapper.style.gap='4px';wrapper.style.margin='2px 6px 2px 0';
      button.type='button';button.className='btn btn-ghost';button.textContent='Make place asset';button.dataset.makePlace=String(p);
      button.setAttribute('aria-label','Make place asset for ('+p+', '+text+')');
      button.addEventListener('click',()=>options.onMakePlace?.({field:model.fieldKey(placeRing),placeType:'finite',p,factor,e,f}));
      wrapper.append(document.createTextNode(text),button);target.append(wrapper);
    }
  }
  const originalDecomposition=renderDecompositionTable, originalSelected=renderSelectedPlace;
  renderDecompositionTable=function(){
    originalDecomposition();
    if(operation!=='field-extension-decomposition'||!placeRing) return;
    for(const row of $('decomposition-table').querySelectorAll('[data-place-row]')){
      appendPlaceActions(row.lastElementChild,state.generic.response?.places.find(place=>place.id===row.dataset.placeRow));
    }
  };
  renderSelectedPlace=function(){
    originalSelected();
    if(actions) actions.replaceChildren();
    if(placeSelect) {
      placeSelect.replaceChildren(...state.places.map(place=>new Option(place.key==='Q:infinity'?'∞':place.label,place.key)));
      placeSelect.value=state.selectedKey;
      placeSelect.hidden=!placeRing||!state.generic.response;
    }
    const target=operation==='field-extension-selected'?$('selected-place-data'):actions;
    if(target&&placeRing) {
      const places=state.generic.response?.places;
      appendPlaceActions(target,places?.find(place=>place.id===state.selectedKey)||places?.[0]);
    }
    if(actions) actions.hidden=!actions.childNodes.length;
  };
  const originalCompute=computeGenericExtension;
  computeGenericExtension=async function(){
    if(!enabled)return originalCompute();
    if(error||state.generic.loading)return;
    const token=++epoch;state.generic.loading=true;compute.disabled=true;
    try{
      if(state.baseKind==='lmfdb'){
        const loaded=await __extensionLookup('base');
        if(token!==epoch)return;
        if(!loaded)throw new Error(state.baseLmfdbStatus||'Could not load the selected base field.');
      }
      state.generic.status='Computing E/F in this browser...';render();
      const request=localEngineRequest();
      if(placeRing) request.selection.kummerDedekind=true;
      const response=await runLocalEngine(request);
      if(token!==epoch)return;
      state.source='generic';state.generic.response=response;
      state.generic.status=response.places.some(place=>place.status==='unresolved')?'Computed locally; unresolved places are explicitly marked.':'Computed locally with place certificates.';
      state.generic.statusKind='ok';__editor.notifyChange({interaction:'object-compute'});
    }catch(failure){if(token===epoch){state.generic.status=failure.message;state.generic.statusKind='error';}}
    finally{if(token===epoch){state.generic.loading=false;compute.disabled=!!error;render();}}
  };
  return {...previous,
    panel(config){
      if(!config.operation.startsWith('field-extension-'))return previous.panel?.(config);
      enabled=true;operation=config.operation;
      compute=document.createElement('button');compute.type='button';compute.className='btn';compute.textContent='Compute ramification';compute.dataset.extensionCompute='';
      compute.addEventListener('click',()=>computeGenericExtension());
      const controls=document.createElement('div');Object.assign(controls.style,{display:'flex',alignItems:'center',flexWrap:'wrap',gap:'8px'});controls.append(compute,$('show-infinite').closest('label'));
      const status=$('generic-status');status.style.flexBasis='100%';status.setAttribute('role','status');
      $('extra-prime-input').setAttribute('aria-label','Additional prime or function-field place');
      const places=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Places';places.append(summary,$('extra-prime-input').parentElement,$('place-chip-list'));
      const outputs={'field-extension-invariants':$('field-invariants'),'field-extension-decomposition':$('decomposition-table'),'field-extension-selected':$('selected-place-data')};
      if(operation==='field-extension-view') {actions=document.createElement('div');actions.hidden=true;}
      if(['field-extension-view','field-extension-selected'].includes(operation)) {
        placeSelect=document.createElement('select');placeSelect.className='ramification-select calculator-control';
        placeSelect.setAttribute('aria-label','Base place');placeSelect.hidden=true;
        placeSelect.addEventListener('change',()=>{state.selectedKey=placeSelect.value;render();});
      }
      Object.assign(document.querySelector('.ramification-stage').style,{position:'relative',height:'100%',minHeight:'0',padding:'0',overflow:'hidden'});
      const surface=__editor.mountObjectSurfaces({content:[outputs[config.operation]||document.querySelector('.ramification-stage')],toolbar:[document.querySelector('.canvas-toolbar'),controls,places,placeSelect,actions,status]});
      if(outputs[config.operation])surface.content.style.overflow='auto';
    },
    apply(snapshot,ref,properties,binding){
      if(!enabled)return previous.apply?.(snapshot,ref,properties,binding);
      current=snapshot.assets.find(a=>a.kind===ref?.kind&&a.id===ref?.id);if(!current)return false;
      const next=JSON.stringify(snapshot.assets);if(next===signature)return true;
      epoch++;cancelLocalComputation('Extension definition changed.');state.generic.loading=false;state.generic.response=null;state.source='generic';state.extensionKind='polynomial';error='';placeRing=null;
      try{
        const input=window.MathWorkspaceStructures.extensionInput(current,snapshot.assets);
        const model=window.MathWorkspacePlaces, target=snapshot.assets.find(asset=>model.fieldKey(asset)===current.data.target);
        if(input.baseKind==='Q'&&model.isNumberField(target)) {
          try {
            const coefficients=model.coefficients(target.data);
            const presentation=symbol=>model.coefficients({numberFieldSymbol:symbol,numberFieldPolynomial:input.polynomial});
            let actual;
            try { actual=presentation('x'); } catch(_) { actual=presentation(input.generator); }
            if(actual.join(',')===coefficients.join(',')) {
              placeRing=target;
              input.polynomial=window.MathWorkspaceSlicing.numberFieldPolynomialQuery(coefficients);
            }
          } catch(_) { /* An unrelated presentation has no certified generator correspondence. */ }
        }
        state.baseKind=input.baseKind;state.generic.baseKind=input.baseKind;state.generic.generator=input.generator;state.generic.polynomial=input.polynomial;state.generic.q=input.q||'3';$('generic-q').value=state.generic.q;
        state.baseLmfdbField=null;state.baseLmfdbQuery=input.baseQuery||'';$('base-lmfdb-query').value=state.baseLmfdbQuery;
        $('generic-generator').value=input.generator;$('generic-polynomial').value=input.polynomial;
        state.generic.status='Definition ready. Compute ramification to obtain certified or explicitly unresolved results.';
      }catch(failure){error=failure.message;state.generic.status=error;}
      compute.disabled=!!error;signature=next;render();return true;
    },
    capture(){return enabled?{primeBound:state.primeBound,functionDegreeBound:state.functionDegreeBound,includeInfinite:state.showInfinite}:previous.capture?.();},
    result(){return enabled?{text:error||state.generic.status,hasResult:!!state.generic.response}:previous.result?.();},
    io(action,value){if(action==='extension-export')return window.SiteImportExportPageAdapter.exportDefault().text;return previous.io?.(action,value);}
  };
});
`;

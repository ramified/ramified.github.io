// Workspace property cards share the calculator's formulas, rules and history.
export const classPanelStyles = `
#class-step-card, #class-card, #homology-card { min-width:0 }
#class-card details, #class-step-card .card-body, #workspace-steps, #workspace-products { min-width:0; max-width:100% }
#class-actions, #hodge-card [data-import-export-trigger] { display:none!important }
#class-card .sheaf-class-family-picker { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px 0 }
#class-card .sheaf-class-family-picker .opt-row { gap:5px }
#class-card .sheaf-inline-row { grid-template-columns:74px minmax(0,1fr) }
#class-card .sheaf-select { min-width:0; max-width:100% }
#class-term-index[hidden] { display:none }
#class-step-card .sheaf-chart-actions { margin-top:8px }
#workspace-steps, #workspace-products { margin:8px 0 }
#workspace-steps, #workspace-step-reason .hint>:first-child, #workspace-products .homology-coefficient-term { position:relative; overflow-x:auto; overflow-y:hidden; white-space:nowrap; padding:3px 0 }
#workspace-products .homology-coefficient-term { display:flex }
#workspace-steps { display:grid; grid-template-columns:32px minmax(0,max-content); column-gap:4px; justify-content:start; align-items:baseline }
#workspace-steps section { display:contents }
#workspace-steps section:first-child>div { grid-column:2; padding-bottom:5px }
#workspace-steps section>span, #workspace-steps button { text-align:center; min-width:32px; min-height:32px; padding:3px 6px; font:inherit }
#workspace-steps button { color:var(--accent); background:none; border:none; cursor:pointer }
#workspace-steps button[aria-pressed=true] { background:var(--ws-accent-tint-08) }
#workspace-step-reason .hint { display:grid; grid-template-columns:minmax(0,1fr) auto; column-gap:16px; align-items:baseline; max-width:480px; color:var(--muted); font-size:var(--ws-text-sm,0.78rem) }
`;

export const classPanels = String.raw`
function workspaceDisclosure(title) {
  const details=document.createElement('details');
  details.className='homology-rule-disclosure';
  const summary=document.createElement('summary');
  summary.textContent=title;
  details.append(summary);
  return details;
}

// Prepare one step off screen. The engine may change auxiliary data without
// changing the displayed polynomial, in which case there is no step to offer.
function workspaceNextStep(session) {
  const history=session.stepHistory;
  const preview={...session,...classStepSnapshot(session),usedRules:new Set(),
    stepHistory:[...history.slice(0,-1),{...history.at(-1)}]};
  let candidates=collectClassStepRuleCandidates(session);
  const expand=candidates.filter(c=>c.rule.classStepKind==='total-class-expansion');
  if(history.length===1 && expand.length)candidates=expand;
  const substitutions=candidates.filter(c=>!classStepCandidateIsSimplify(c));
  if(substitutions.length)candidates=substitutions;
  preview.candidates=candidates;
  applySelectedClassStepRules({preview});
  if(preview.stepHistory.length===history.length)return null;
  const used=new Map();
  const ideals=new Set(state.sheaves.map(s=>s.construction?.idealSheafMapId));
  const generated=new Set(state.maps.filter(m=>ideals.has(m.id)).flatMap(idealSheafRuleIds));
  for(const rule of preview.usedRules){
    if(rule.classStepKind==='total-class-expansion')continue;
    const user=classStepRuleSourceLabel(rule)==='user' && !generated.has(rule.id);
    const tangent=!user && workspaceTangentReason(rule,session);
    if(tangent){used.set(tangent,'');continue;}
    used.set(classStepRuleDisplayLatex(rule),user?'you':rule.stepSourceLabel==='SES'?'':rule.stepSourceLabel||'');
  }
  preview.stepHistory.at(-1).rules=[...used];
  delete preview.usedRules;
  preview.candidates=[];
  return preview;
}

function workspaceTangentReason(rule,session) {
  if(!['Tangent class','Chern class'].includes(rule.stepSourceLabel))return;
  const lhs=VARS.get(Object.keys(rule.lhs.powers)[0]), variable=VARS.get(lhs?.sourceId)||lhs;
  const sheaf=state.sheaves.find(s=>s.id===variable?.sheafObjectId)||session.sheaf;
  if(sheaf.type!=='tangent' || sheaf.differentialWedge)return;
  const g=geometryByVarietyId((sheaf.sourceObject||sheaf).baseVarietyId)||session.geometry;
  if(!['projective','complete-intersection'].includes(g.type))return;
  const h=homologyClassDefById(g,HOMOLOGY_HYPERPLANE_CLASS)?.symbolLatex;
  if(!h)return;
  const top='(1+'+h+')^{'+(g.ambient+1)+'}', counts=new Map();
  for(const d of g.degrees||[])counts.set(d,(counts.get(d)||0)+1);
  const bottom=[...counts].map(([d,n])=>'(1+'+(d===1?'':d)+h+')'+(n>1?'^{'+n+'}':'')).join('');
  return 'c('+(sheaf.labelLatex||sheaf.name)+')='+(bottom?'\\frac{'+top+'}{'+bottom+'}':top);
}

function workspaceStepCard() {
  const card=refs.classStepCard,body=card.querySelector('.card-body');
  card.classList.remove('wide');
  const legacy=document.createElement('div');
  legacy.hidden=true;
  legacy.append(...body.childNodes);
  body.innerHTML='<label class="sheaf-inline-row"><span class="input-label">Class</span><select id="workspace-step-family" class="sheaf-select calculator-control"></select></label>'+
    '<div class="sheaf-chart-actions"><button type="button" class="btn" id="workspace-step-next">Next step</button>'+
    '<button type="button" class="btn btn-ghost" id="workspace-step-back">Back</button></div>'+
    '<div id="workspace-steps"></div><div id="workspace-step-reason" aria-live="polite"></div><div class="err" role="alert" hidden></div>';
  const reason=body.querySelector('#workspace-step-reason');
  const family=body.querySelector('select'),steps=body.querySelector('#workspace-steps'),error=body.querySelector('.err');
  const next=body.querySelector('#workspace-step-next'),back=body.querySelector('#workspace-step-back');
  body.append(legacy);
  const names=['c','ch','td','s','√td','v','κ'];
  characteristicClassFamilies().forEach((value,i)=>family.add(new Option(names[i],value)));
  family.value='character';
  let pending=null;
  function choose(index){
    for(const button of steps.querySelectorAll('button'))button.setAttribute('aria-pressed',String(+button.dataset.step===index));
    window.MathJax?.typesetClear?.([reason]);
    reason.replaceChildren();
    for(const [formula,label] of state.classStepSession?.stepHistory[index]?.rules||[]){
      const line=document.createElement('div');
      line.className='hint';
      for(const text of ['\\('+formula+'\\)',label])line.append(Object.assign(document.createElement('span'),{textContent:text}));
      reason.append(line);
    }
    if(reason.childElementCount)typeset(reason);
  }
  function show(){
    refs.classStepUseCache.checked=false;
    pending=null; error.hidden=true;
    window.MathJax?.typesetClear?.([steps]);
    steps.replaceChildren();
    try {
      const result=state.lastResult;
      if(!result?.bundle)throw Error(refs.classMessage.textContent || 'Unable to compute classes.');
      if(!classStepSessionMatchesResult() || state.classStepSession.target!==family.value){
        state.classStepSession=createClassStepSession(result,family.value,null,family.value);
      }
      const session=state.classStepSession;
      session.layout='side';
      for(const [index,item] of session.stepHistory.entries()){
        const block=document.createElement('section');
        if(index){
          const sign=document.createElement(item.rules?.length?'button':'span');
          sign.textContent='\\(=\\)';
          if(item.rules?.length){
            sign.type='button';sign.dataset.step=index;
            sign.setAttribute('aria-label',sign.title='What this step used');
            if(item.rules.some(([,label])=>label==='you'))sign.dataset.userRule='';
            sign.addEventListener('click',()=>choose(index));
          }
          block.append(sign);
        }
        const value=document.createElement('div');
        value.textContent='\\('+item.value+'\\)';
        block.append(value);
        steps.append(block);
      }
      typeset(steps);
      choose(session.stepHistory.length-1);
      pending=workspaceNextStep(session);
    } catch(e) { choose(-1);error.textContent=e.message;error.hidden=false; }
    next.disabled=!pending;
    back.disabled=!(state.classStepSession?.stepHistory.length>1);
  }
  family.addEventListener('change',show);
  next.addEventListener('click',()=>{if(pending){state.classStepSession=pending;show();}});
  back.addEventListener('click',()=>{undoLastClassStep({silent:true});show();});
  return show;
}

function workspaceTopProducts(geometry,point) {
  const pointId=homologyDefVariableId(point,geometry),pointKey=monoKey({[pointId]:1});
  const classes=displayHomologyClassDefinitions(geometry,{includeMapClasses:false});
  const products=homologyMonomialDefinitions(geometry,{classDefs:classes,includeAssigned:true});
  return products.filter(m=>m.key && m.key!==pointKey && m.cohomologyDegree===2*geometry.dim).slice(0,8).map(m=>{
    const rule=geometry.homology.rules.find(r=>!r.deleted && r.enabled!==false && monoKey(r.lhs.powers)===m.key);
    const rhs=rule?.rhs;
    const scalar=rhs?.length===0?'0':rhs?.length===1 && monoKey(rhs[0].powers)===pointKey?rhs[0].coefficient:null;
    const known=rule && (rule.builtin || rule.automatic || scalar==null || !parseSimpleFractionPlain(scalar));
    return {...m,pointId,rule,known,value:scalar??''};
  });
}

function workspaceSaveProduct(geometry,row,raw) {
  const homology=geometry.homology;
  const rules=withoutHomologyRuleForMonomial(homology.rules,row.key);
  if(raw.trim()){
    const value=parseSimpleFractionPlain(raw.trim().replace(/^\+/, ''));
    if(!value)throw Error('Enter an integer or fraction.');
    const rule={id:row.rule?.id || 'monomial-rule-'+hashString(row.key),builtin:false,enabled:true,
      lhs:{powers:parseMonoKey(row.key)},rhs:value.isZero()?[]:[{coefficient:formatFractionPlain(value),powers:{[row.pointId]:1}}]};
    const message=validateHomologyRuleInput(rule,geometry);
    if(message)throw Error(message);
    rules.push(rule);
  }
  homology.rules=rules;
}

function workspaceProductFields(){
  const more=workspaceDisclosure('More classes and rules'),products=document.createElement('div');
  products.id='workspace-products';
  const body=refs.homologySymbols.parentElement;
  const renderRules=renderHomologyRules;
  renderHomologyRules=function(geometry,defs){
    const point=baseHomologyClassDefinitions(geometry).find(def=>def.id===HOMOLOGY_POINT_CLASS);
    if(!point){
      if(more.parentElement){more.replaceWith(...Array.from(more.children).slice(1));products.remove();}
      return renderRules(geometry,defs);
    }
    if(!more.parentElement){
      for(const node of Array.from(body.children)){
        if(![refs.homologyActive,refs.homologySymbols,refs.homologyMessage].includes(node))more.append(node);
      }
      refs.homologySymbols.after(products,more);
    }
    if(more.dataset.target!==geometry.varietyId)more.open=false;
    more.dataset.target=geometry.varietyId;
    const rows=workspaceTopProducts(geometry,point);
    const shown=new Set(rows.map(row=>row.rule?.id));
    renderRules({...geometry,homology:{...geometry.homology,rules:geometry.homology.rules.filter(rule=>!shown.has(rule.id))}},defs);
    if(products.contains(products.getRootNode().activeElement) && products.dataset.target===geometry.varietyId)return;
    products.dataset.target=geometry.varietyId;
    products.innerHTML=rows.length?'<div class="input-label">Products in top degree</div>':'';
    for(const row of rows){
      const line=document.createElement('label');
      line.className='homology-coefficient-term';
      if(row.known)line.textContent='\\('+homologyRuleLatex(row.rule,geometry)+'\\)';
      else {
        const input=document.createElement('input');
        input.type='text';input.autocomplete='off';input.spellcheck=false;
        input.className='sheaf-input calculator-control homology-coefficient-input';
        input.dataset.topProduct=row.plain;
        input.setAttribute('aria-label','Coefficient of '+point.symbolPlain+' for '+row.plain);
        const settings=window.CalculatorInputSettings;
        settings.syncEditableValue(input,row.value);
        settings.listenEditable(input,'change',()=>{
          try {
            const current=activeHomologyGeometry();
            if(current?.varietyId!==geometry.varietyId)return;
            workspaceSaveProduct(current,row,input.value);
            refs.homologyMessage.textContent='';
            recompute();
          } catch(e) { refs.homologyMessage.textContent=e.message; }
        });
        input.addEventListener('keydown',e=>{
          if(e.key==='Enter' && !e.isComposing && e.keyCode!==229){e.preventDefault();input.blur();}
        });
        line.append('\\('+row.latex+'=\\)',input,'\\('+point.symbolLatex+'\\)');
      }
      products.append(line);
    }
  };
}

function workspaceClassDisplay() {
  const display=workspaceDisclosure('Display options');
  const {classTermRow:row,classTermIndex:index,classTermOnly:only,classBracketDisplay:list}=refs;
  const terms=document.createElement('select');
  terms.className=refs.basis.className;
  terms.setAttribute('aria-label','Terms');
  for(const label of ['Sum','One degree','List by degree'])terms.add(new Option(label));
  only.hidden=list.hidden=true;
  index.parentElement.replaceChildren(terms,index,only,list);
  terms.addEventListener('change',()=>{
    only.checked=terms.selectedIndex===1;
    list.checked=terms.selectedIndex===2;
    syncClassDisplayControls();
    refreshClassDisplayOnly();
  });
  const rows=[row,refs.basisRow,refs.rootFormRow,refs.classFamilyRow];
  rows.forEach((node,i)=>node.firstElementChild.textContent=['Terms','Basis','Root form','Classes'][i]);
  for(const box of refs.classFamilyToggles){
    box.id='class-family-'+box.dataset.classFamilyToggle;
    box.parentElement.replaceChildren(box,'\\('+classStepTargetSymbolLatex(box.dataset.classFamilyToggle)+'\\)');
  }
  refs.furtherSimplify.remove();refs.resetSimplify.remove();
  display.append(...rows);
  refs.classMessage.after(display);
  typeset(refs.classFamilyRow);
  const sync=syncClassDisplayControls;
  syncClassDisplayControls=function(result){
    sync(result);
    terms.selectedIndex=list.checked?2:only.checked?1:0;
    index.hidden=terms.selectedIndex!==1;
  };
  syncClassDisplayControls();
}

let workspaceShowSteps,workspaceHomologyTarget,workspaceExportScope;
syncClassStepPlacement=()=>{};
__editor.extendAssetAdapter(previous=>({...previous,
  io(action,value){
    if(action==='export' && workspaceExportScope)return exportResult(state.lastResult,value,workspaceExportScope);
    return previous.io?.(action,value);
  },
  apply(snapshot,ref,properties,binding){
    // Rebuild sequence helpers with stable IDs. The materializer reserves all imported IDs first.
    if(binding?.cardType==='characteristic-steps')state.nextObjectId=1;
    if(binding?.cardType==='homology-variety' && !refs.homologyCard.dataset.products){
      refs.homologyCard.dataset.products='true';
      workspaceProductFields();
    }
    const ok=previous.apply(snapshot,ref,properties,binding);
    if(binding?.cardType?.startsWith('homology-'))workspaceHomologyTarget={...state.activeHomologyTarget};
    return ok;
  },
  reveal(key){
    workspaceExportScope={'class-card':'classes','class-step-card':'step-classes','hodge-card':'hodge'}[key];
    // Display changes can finish after the control's change event.
    if(workspaceExportScope && options.onResultChange)refreshExport=options.onResultChange;
    const ok=previous.reveal(key);
    if(key==='class-step-card'){
      workspaceShowSteps??=workspaceStepCard();
      workspaceShowSteps();
    }
    if(key==='class-card' && !refs.classCard.querySelector('details'))workspaceClassDisplay();
    return ok;
  },
  afterRestore(saved){
    previous.afterRestore?.(saved);
    // Older backups could save the previous target and a manual pass count.
    if(workspaceHomologyTarget && state.activeHomologyTarget?.id!==workspaceHomologyTarget.id){
      state.activeHomologyTarget=workspaceHomologyTarget;
      renderHomologyPanel();
    }
    if(refs.classCard.querySelector('details') && state.homologyRulePasses!==MAX_HOMOLOGY_RULE_PASSES){
      state.homologyRulePasses=MAX_HOMOLOGY_RULE_PASSES;
      refreshClassDisplayOnly('simplification');
    }
    if(workspaceExportScope==='classes')syncClassDisplayControls();
    workspaceShowSteps?.();
  }
}));
`;

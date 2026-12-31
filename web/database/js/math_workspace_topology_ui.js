(function(root){
  'use strict';
  const model=root.MathWorkspaceTopology||require('./math_workspace_topology.js');
  const operations=root.MathWorkspaceKnotOperations||require('./math_workspace_knot_operations.js');
  const keyOf=a=>a?a.kind+':'+a.id:'';
  const el=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className});
  const button=(text,action)=>{const b=el('button',text,'btn btn-ghost');b.type='button';b.addEventListener('click',action);return b;};
  const field=(text,input,layout='')=>{const label=el('label','',('workspace-field '+layout).trim());label.append(el('span',text,'input-label'),input);return label;};
  function mountInput(host,{read,assets,update,feedback,open,generatePreset,inlineMath,kind}){
    const graph=kind==='dual-graph';
    let presets,shownDefinition='',code,apply,reset;
    const source=el('select','','workspace-control'),preset=el('select','','workspace-control'),hint=el('p','','workspace-card-context');
    source.setAttribute('aria-label','Mosaic Diagram source');source.dataset.topologySource='';preset.setAttribute('aria-label','Topology preset');preset.dataset.topologyPreset='';
    let dirty=false,lastKey='',lastSource='',baseline='';
    const text=asset=>model.definitionText(kind,asset.data);
    const save=data=>{try{update(data);dirty=false;refresh(true);feedback('');}catch(error){feedback(error.message,true);}};
    const detach=button('Make independent',()=>{const a=read();if(a)try{save(model.detach(a,assets()));}catch(error){feedback(error.message,true);}});detach.dataset.topologyDetach='';
    const edit=button('Edit source',()=>{
      const target=read(),a=assets().find(a=>keyOf(a)===target?.data.source);if(!a)return;
      const knot=target.kind==='knot';
      open('mosaic-diagram-input',keyOf(a),'side',{beside:knot});
      if(knot)open('mosaic-view',keyOf(a),'main',{beside:true});
    });
    source.addEventListener('change',()=>{const a=read();if(!a)return;
      try{if(source.value){const next=model.resolve({...a,data:{...a.data,source:source.value}},assets());save(next);}else if(a.data.source)save(model.detach(a,assets()));}catch(error){source.value=a.data.source;feedback(error.message,true);}});
    const parameters=el('div','','workspace-topology-preset-parameters workspace-object-reference'),genus=el('select','','workspace-control'),markings=el('select','','workspace-control');
    genus.setAttribute('aria-label','Preset genus g');markings.setAttribute('aria-label','Preset markings n');genus.dataset.topologyPresetG='';markings.dataset.topologyPresetN='';
    for(let i=0;i<=12;i++)genus.append(new Option(String(i),String(i)));for(let i=0;i<=6;i++)markings.append(new Option(String(i),String(i)));genus.value='2';
    if(graph){
      const label=inlineMath('\\overline{\\mathcal{M}}_{g,n}','𝓜̄');
      label.firstChild.append(el('sub','g,n'));
      parameters.append(label,el('span','g','input-label'),genus,el('span','n','input-label'),markings);
      host.append(parameters);
    }
    parameters.hidden=true;
    const load=button('Load preset',()=>loadPreset());load.dataset.topologyLoadPreset='';
    function loadPreset(){const a=read(),choice=presets[preset.value];if(!a||a.data.source||!choice)return;
      if(choice.generator==='moduli'&&2*Number(genus.value)-2+Number(markings.value)<=0)
        return feedback('Choose more marked points: 2g − 2 + n must be positive.');
      const loader=root.MathWorkspaceLoader,resources=loader?.editorResources('mosaic');
      if(choice.generator&&choice.generator!=='moduli'&&loader?.needs(resources)){
        const destination=keyOf(a);
        loader.perform('topology-preset:'+destination,resources,choice.label,()=>{
          if(host.isConnected&&keyOf(read())===destination&&presets[preset.value]===choice)loadPreset();
        },error=>feedback(error.message,true));
        return;
      }
      try{
        const data=choice.generator==='moduli'?model.moduliPreset(Number(genus.value),Number(markings.value)):choice.generator?generatePreset(choice.generator):model.normalize(a.kind,choice.data);
        save(data);
      }catch(error){feedback(error.message,true);}
    }
    function showPreset(choice){
      parameters.hidden=choice?.generator!=='moduli';
      load.hidden=!!read()?.data.source||graph&&choice?.generator!=='random-stable-curve';
      load.disabled=load.hidden||!choice?.generator;
    }
    genus.onchange=markings.onchange=loadPreset;
    preset.addEventListener('change',()=>{
      const choice=presets[preset.value];
      showPreset(choice);
      if(graph)feedback('');
      if(choice&&(!choice.generator||choice.generator==='moduli'))loadPreset();
    });
    const actions=el('div','','workspace-object-reference'),menu=field('Preset',preset,'workspace-field-inline');
    hint.classList.add('workspace-field-aligned');
    host.append(field('Source',source,'workspace-field-inline'),hint,menu);
    if(graph){
      actions.append(detach,edit);host.append(load,actions);
    }else{
      code=el('textarea','','workspace-control workspace-code-control');
      code.rows=9;code.spellcheck=false;code.setAttribute('aria-label','Independent topology definition');code.dataset.topologyDefinition='';
      apply=button('Apply definition',()=>{try{const a=read();if(!a||a.data.source)return;
        const value=JSON.parse(/^\s*PD\s*\[/.test(code.value)?code.value.replace(/^\s*PD/,'').replace(/\bX(?=\s*\[)/g,''):code.value);
        save(model.normalize(a.kind,Array.isArray(value)?{pd:value,circles:0}:value));}catch(error){feedback(error instanceof SyntaxError?'Could not read this code. Check the brackets and commas.':error.message,true);}});apply.dataset.topologyApply='';
      reset=button('Reset draft',()=>{dirty=false;refresh(true);feedback('');});reset.dataset.topologyReset='';
      root.CalculatorInputSettings.listenEditable(code,'input',()=>{dirty=true;},{commitHandled:true});
      actions.append(load,apply,reset,detach,edit);
      host.append(field('Definition',code,'workspace-field-inline workspace-field-top'),actions);
    }
    function refresh(force=false){
      const a=read();if(!a)return;
      const key=keyOf(a),linked=!!a.data.source,changedTarget=key!==lastKey||a.data.source!==lastSource;
      const signature=JSON.stringify(assets().filter(a=>a.kind==='mosaic-diagram').map(a=>[keyOf(a),a.name]));
      if(source.dataset.signature!==signature){source.replaceChildren(new Option('Independent',''),...assets().filter(a=>a.kind==='mosaic-diagram').map(a=>new Option(a.plainName||a.name,keyOf(a))));source.dataset.signature=signature;}
      if(linked&&![...source.options].some(o=>o.value===a.data.source))source.append(new Option('Missing source · '+a.data.source,a.data.source));source.value=a.data.source;
      const list=a.data.metric?'metric':kind;
      if(preset.dataset.kind!==list){
        shownDefinition='';if(graph)feedback('');
        presets=model.presets[list];
        preset.replaceChildren(new Option('Choose a preset…',''),...presets.map((p,i)=>new Option(p.label,String(i))));
        preset.dataset.kind=list;
      }
      if(force||changedTarget)dirty=false;
      const value=text(a);
      if(graph)actions.hidden=hint.hidden=!linked;
      if(graph&&!a.data.metric){
        if(force||changedTarget||value!==shownDefinition){
          feedback('');
          const {genera,edges,legs,decorations}=a.data,n=legs[0].length;
          const labels=legs[0].map(h=>decorations[h]).sort((a,b)=>a-b);
          const smooth=genera.length===1&&!edges.length&&labels.every((v,i)=>v===String(i+1));
          preset.value=smooth?'0':'';
          if(smooth){
            for(const [box,count] of [[genus,genera[0]],[markings,n]]){
              if(!box.querySelector('[value="'+count+'"]'))box.append(new Option(count,count));
              box.value=String(count);
            }
          }
          shownDefinition=value;
        }
      }else if(!presets[preset.value]?.generator){
        const i=linked?-1:presets.findIndex(p=>!p.generator&&model.definitionText(kind,model.normalize(kind,p.data))===value);
        preset.value=i<0?'':String(i);
      }
      if(!graph){
        if(!dirty){root.CalculatorInputSettings.syncEditableValue(code,value,{force:force||changedTarget});baseline=value;}
        code.readOnly=linked;apply.disabled=reset.disabled=linked;apply.hidden=reset.hidden=linked;
      }
      preset.disabled=genus.disabled=markings.disabled=linked;detach.hidden=edit.hidden=!linked;edit.disabled=!assets().some(item=>keyOf(item)===a.data.source);
      showPreset(presets[preset.value]);
      const errors=model.issues(a,assets());detach.disabled=!a.data.hasSnapshot&&errors.length>0;detach.textContent=errors.length?'Use last valid result as independent':'Make independent';
      source.options[0].textContent=linked&&errors.length?'Independent (use last valid result)':'Independent';
      hint.textContent=linked?'Follows the Mosaic Diagram. Make independent to edit this object.':graph?'':'A planar diagram (PD) code lists four arc labels in cyclic order per crossing; positions 1 and 3 pass under. Each label occurs twice. circles counts crossing-free components.';
      if(errors.length)feedback(errors.join(' '),true);else if(dirty&&baseline!==value)feedback('The saved object changed. Your draft is preserved; Apply definition replaces it, or Reset draft loads the saved version.');
      lastKey=key;lastSource=a.data.source;
    }
    return {refresh,get edited(){return dirty&&code.value!==baseline;},restoreDraft(){if(!graph)dirty=code.value!==text(read());}};
  }
  function row(host,label,value){const line=el('div','','stat-row');line.append(el('span',label,'stat-label'),el('span',String(value),'stat-value'));host.append(line);}
  function knotDrawing(data,style){return root.MathWorkspaceKnotDrawing.render(data,style);}
  const identityCache=new Map();
  const identified=name=>name&&name!=='Not identified'&&!/^\d+ component link$/.test(name);
  function identify(data,info=model.knotInfo(data)){
    const signature=JSON.stringify([data.pd,data.circles]);
    if(identityCache.has(signature))return identityCache.get(signature);
    const result=root.MosaicKnotEngine.identifyPlanar(data.pd,info.components,data.circles);
    if(!identified(result.name)){
      const {data:simple,removed}=operations.simplify(data);
      if(removed){
        const {name,status,candidates}=root.MosaicKnotEngine.identifyPlanar(simple.pd,model.knotInfo(simple).components,simple.circles);
        if(identified(name))Object.assign(result,{name,status,candidates});
      }
    }
    if(identityCache.size>32)identityCache.clear();
    identityCache.set(signature,result);
    return result;
  }
  function render(host,asset,operation,context){
    host.replaceChildren();const d=asset.data;
    if(asset.kind==='knot'){
      const info=model.knotInfo(d);if(operation==='knot-view'){if(context)return root.MathWorkspaceKnotEditing.render(host,asset,context);host.append(knotDrawing(d));return {text:info.componentCount+' components · '+info.crossingCount+' crossings',hasResult:true};}
      const result=identify(d,info);row(host,'Components',info.componentCount);row(host,'Crossings in this diagram',info.crossingCount);row(host,'Identification',result.name||'Not identified');row(host,'Status',result.status||'Code generated');
      const codes=el('textarea','','workspace-control workspace-code-control');codes.readOnly=true;codes.rows=6;codes.setAttribute('aria-label','Knot codes');codes.value=(d.pd.length?result.pd:'PD[]')+'\nCrossing-free circles: '+d.circles+(result.dt?'\n'+result.dt:'')+(Array.isArray(result.braid)?'\nBraid: '+result.braid.join(', '):'');host.append(codes);
      if(result.candidates?.length){const list=el('p');list.append(el('span','Candidates: '));result.candidates.forEach((c,i)=>{if(i)list.append(document.createTextNode(', '));const link=el('a',c.label||c.name);if(/^https:\/\//.test(c.href||'')){link.href=c.href;link.target='_blank';link.rel='noopener';}list.append(link);});host.append(list);}
      return {identification:result.name,text:host.textContent+'\n'+codes.value,hasResult:true};
    }
    const info=model.graphInfo(d);for(const [key,label]of Object.entries({vertices:'Vertices',edges:'Internal edges',markings:'Marked legs',components:'Components',betti:'First Betti number',genus:'Total genus',stable:'Stable',dimension:'Stack stratum dimension'}))row(host,label,typeof info[key]==='boolean'?(info[key]?'yes':'no'):info[key]);
    return {text:host.textContent,hasResult:true};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={identify};
  else root.MathWorkspaceTopologyUI={mountInput,render,knotDrawing};
})(typeof window!=='undefined'?window:globalThis);

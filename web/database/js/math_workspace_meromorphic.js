(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(globalThis,require('./meromorphic_functions'),require('./math_workspace_places'),require('./math_workspace_numbers'));
  else root.MathWorkspaceMeromorphic=factory(root,root.MeromorphicFunctions,root.MathWorkspacePlaces,root.MathWorkspaceNumbers);
})(globalThis,function(root,math,places,numbers){
  'use strict';
  const labels={meromorphic:'Meromorphic function',dirichlet:'Dirichlet character'},kinds=Object.keys(labels);
  const subtypes=Object.fromEntries(kinds.map(kind=>[kind,[[kind,labels[kind]]]]));
  const types={curve:'variety',field:'field',dirichlet:'dirichlet',function:'meromorphic'};
  const roles={variety:'Curve',field:'Number field',dirichlet:'Character',meromorphic:'Function'};
  const defaults={variety:{name:'E',type:'curve',data:{genus:'1'}},field:{name:'K',type:'field',data:{dataType:'number-field',numberFieldSymbol:'i',numberFieldPolynomial:'i^2 + 1'}},
    dirichlet:{name:'χ',type:'dirichlet',data:{modulus:4,number:3}}};
  const key=a=>a.kind+':'+a.id, name=a=>a.plainName||a.name, token=i=>'@{'+i+'}';
  const fail=message=>{throw new Error(message);};
  const label=d=>d.modulus+'.'+d.number;
  function normalize(kind,source={}){
    if(kind==='dirichlet'){
      const {modulus=4,number=3}=source,c=math.character(modulus,number);
      if(!c.primitive)fail(label({modulus,number})+' comes from '+c.primitiveLabel+'. Use '+c.primitiveLabel+'.');
      return {modulus,number};
    }
    const {expression='ζ(s)',refs=[]}=source;
    if(typeof expression!=='string'||!Array.isArray(refs)||!refs.every(r=>/^(meromorphic|variety|field|dirichlet):[\w-]+$/.test(r)))fail('Invalid function references.');
    const data={expression:expression.trim(),refs:refs.slice()};
    parsed(data);
    return data;
  }
  function parsed(data){
    const slots=data.refs.map((_,i)=>token(i)), {tree,names}=math.parse(data.expression,slots),used=new Set();
    for(const n of names){
      if(n.kind==='field'&&n.name==='ℚ')continue;
      if(!data.refs[slots.indexOf(n.name)]?.startsWith(types[n.kind]+':'))fail('Invalid '+roles[types[n.kind]].toLowerCase()+' reference.');
      used.add(n.name);
    }
    if(used.size!==slots.length)fail('Unused function reference.');
    return tree;
  }
  function definition(kind,data,assets){
    if(kind==='dirichlet')return label(data);
    return data.expression.replace(/@\{(\d+)\}/g,(_,i)=>{
      const a=assets.find(a=>key(a)===data.refs[i]);
      return a?name(a):'?';
    });
  }
  function title(data,assets){
    return definition('meromorphic',data,assets).replaceAll('zeta','ζ').replaceAll('Gamma','Γ').replaceAll('*','·').replaceAll('-','−').replaceAll('′',"'")
      .replace(/\^([−–]\d+|\d{2,})/g,(_,n)=>'^{'+n.replace(/[−–]/,'-')+'}');
  }
  const automatic=a=>a.kind==='meromorphic'&&a.autoName===a.name;
  const referenceable=a=>Object.hasOwn(roles,a.kind)&&!automatic(a);
  function specs(data){
    return (data.refs||[]).map((ref,i)=>{
      const kind=ref.split(':')[0];
      return {field:'refs.'+i,id:'ref'+i,refIndex:i,kind,expectedKind:kind,label:roles[kind],
        accept:a=>kind==='field'?['number-field','rational'].includes(a.data.dataType):kind==='variety'?a.type==='curve':!automatic(a)};
    });
  }
  function replace(data,i,value){
    const changed=data.refs.map((r,j)=>i===j?value:r),refs=[...new Set(changed)];
    return {expression:data.expression.replace(/@\{(\d+)\}/g,(_,j)=>token(refs.indexOf(changed[j]))),refs};
  }
  function dependencies(objects,assets){
    const visit=a=>{
      for(const ref of a.data.refs||a.dependencies?.map(key)||[]){
        const b=assets.find(b=>key(b)===ref);
        if(b&&!objects[ref])visit(objects[ref]=b);
      }
    };
    visit(objects.asset);
  }
  function analyze(asset,assets){
    const byKey=new Map(assets.map(a=>[key(a),a])),cache=new Map();
    byKey.set(key(asset),asset);
    function entry(a){
      if(cache.has(a))return cache.get(a);
      const d=a.data,item={tex:a.name,plainName:name(a)};
      cache.set(a,item);
      if(a.kind==='meromorphic'){
        item.tree=parsed(d);
        item.environment={'ℚ':{r1:1,r2:0}};
        d.refs.forEach((ref,i)=>{
          const b=byKey.get(ref);
          if(!b)fail('Missing '+roles[ref.split(':')[0]].toLowerCase()+'.');
          item.environment[token(i)]=entry(b);
        });
      }else if(a.kind==='dirichlet')Object.assign(item,math.character(d.modulus,d.number));
      else if(a.kind==='field'){
        if(d.dataType==='rational')Object.assign(item,{r1:1,r2:0});
        else if(places.isNumberField(a))Object.assign(item,math.signature(places.coefficients(d)));
        else fail('Choose a number field or ℚ.');
      }else if(a.type!=='curve'||String(numbers.literalValue(a,numbers.references('variety','curve')[0],assets))!=='1')fail('Choose a curve of genus 1.');
      return item;
    }
    const {tree,environment}=entry(asset);
    return math.analyze(tree,environment);
  }
  // Resolve the complete draft against temporary objects before publishing any defaults.
  function resolve(text,asset,assets,ensure){
    const candidates=assets.filter(referenceable), pending=[],refs=[];
    const {names}=math.parse(text,candidates.map(name));
    let expression='',at=0;
    for(const n of names){
      const kind=types[n.kind],matches=candidates.filter(a=>a.kind===kind&&name(a)===n.name);
      let a=matches.find(b=>asset.data.refs.includes(key(b)))||matches[0];
      if(!a&&n.name==='ℚ'&&kind==='field')continue;
      if(!a){
        if(defaults[kind]?.name!==n.name)fail('No '+roles[kind].toLowerCase()+' named '+n.name+'.');
        a={kind,id:'pending-'+kind,...defaults[kind]};pending.push(a);candidates.push(a);
      }
      if(!refs.includes(key(a)))refs.push(key(a));
      expression+=text.slice(at,n.start)+token(refs.indexOf(key(a)));at=n.end;
    }
    const data={expression:(expression+text.slice(at)).trim(),refs};
    analyze({...asset,data},assets.concat(pending));
    if(ensure)for(const a of pending)refs[refs.indexOf(key(a))]=key(ensure(a.kind,defaults[a.kind]));
    return data;
  }
  function importGraph(value){
    const records=[...value.dependencies,value],primary=key(value);
    if(new Set(records.map(key)).size!==records.length)fail('Duplicate dependency IDs.');
    for(const a of records){
      if(!/^[\w-]+$/.test(a.id||'')||!a.data||a.type!==(a.kind==='variety'?'curve':a.kind)||!(Object.hasOwn(roles,a.kind)||a.kind==='number'))fail('Invalid function dependency.');
    }
    return {meromorphic:true,records,primary};
  }

  function mountInput(panel,{api,get,assets,element,button,field,feedback,referenceControl,refreshReferenceSelectors}){
    const isFunction=panel.definition.input==='meromorphic',settings=root.CalculatorInputSettings;
    const input=element('input','workspace-control'),tools=element('div','workspace-form-actions'),note=element('div','workspace-card-context');
    const line=field(isFunction?'Formula':'LMFDB label',input),current=()=>get(panel.assetKey),history=[];
    const fixed=panel.selectors.length;
    let dirty=false,rows='',bound;
    input.ariaLabel=isFunction?'Formula':'LMFDB label';
    input.dataset.functionInput=isFunction?'formula':'label';
    input.spellcheck=false;input.autocapitalize='off';
    if(isFunction){
      const block=element('div','workspace-character-terms workspace-form-fields'),row=element('div','workspace-form-actions');
      tools.style.setProperty('--ws-btn-case','none'); // Mathematical symbols are case-sensitive.
      tools.hidden=true;tools.append(row);block.append(line,tools);panel.controls.append(block);
      input.onfocus=()=>{tools.hidden=false;};
      // Keep references under the pointer when focus moves from the formula to Edit.
      panel.controls.addEventListener('focusout',e=>{
        const to=e.relatedTarget;
        if(to!==input&&!tools.contains(to)&&!(panel.controls.contains(to)&&to?.closest('.workspace-object-reference')))tools.hidden=true;
      });
      tools.onpointerdown=e=>e.preventDefault();
      for(const token of ['ζ(s)','L(s,χ)','L(E,s)','ζ_K(s)','Γ(s)','xˢ','f′/f']){
        const logarithmic=token==='f′/f';
        const b=button(token,()=>{
          if(logarithmic){
            const text=input.value.trim();
            try{
              const {tree}=math.parse(text,assets().filter(referenceable).map(name));
              const f=['ζ','Γ','dirichlet','curve','field','function'].includes(tree.op)?text:'('+text+')';
              input.setRangeText(f+'′/'+f,0,input.value.length,'end');
            }catch(e){return message(e.message);}
          }else input.setRangeText(token,input.selectionStart,input.selectionEnd,'end');
          input.dispatchEvent(new Event('input',{bubbles:true}));input.focus({preventScroll:true});
          if(logarithmic)input.dispatchEvent(new Event('change',{bubbles:true}));
        });
        if(logarithmic)b.title='Logarithmic derivative';
        if(token==='ζ_K(s)')b.replaceChildren('ζ',element('sub','','K'),'(s)');
        b.dataset.insert=token;row.append(b);
      }
    }else panel.controls.append(line,note);
    const message=text=>feedback(panel,text,!!text);
    function save(data,undo=false){
      const a=current(),before=a.data,parents=(before.refs||[]).map(get);
      try{
        api.update(a,{data});
        const after=JSON.stringify(data);
        if(undo&&history.length)history.at(-1).after=after;
        if(!undo&&after!==JSON.stringify(before))history.push({before,parents,after});
        dirty=false;message('');refresh(current());
      }catch(e){message(e.message);}
    }
    settings.listenEditable(input,'input',()=>{dirty=true;message('');},{commitHandled:true});
    settings.listenEditable(input,'change',()=>{
      if(!dirty||!current())return;
      try{
        if(isFunction)return save(resolve(input.value,current(),assets(),api.ensureDefault));
        const match=/^(\d+)\.(\d+)$/.exec(input.value.trim());
        if(!match)fail('Use a label such as 4.3.');
        save(normalize('dirichlet',{modulus:+match[1],number:+match[2]}));
      }catch(e){message(e.message);}
    });
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'){e.preventDefault();input.dispatchEvent(new Event('change',{bubbles:true}));}
      if(e.key==='Escape'){dirty=false;message('');input.blur();refresh(current());}
    };
    panel.controls.addEventListener('keydown',e=>{
      const last=history.at(-1);
      if(e.isComposing||dirty||!last||!(e.ctrlKey||e.metaKey)||e.shiftKey||e.key!=='z'||e.target===panel.name||last.after!==JSON.stringify(current().data))return;
      e.preventDefault();history.pop();
      const data={...last.before};
      if(data.refs)data.refs=data.refs.map((r,i)=>{
        const a=last.parents[i];
        return get(r)||!a?.isDefault?r:key(api.ensureDefault(a.kind,{type:a.type,data:a.data,name:a.name}));
      });
      save(data,true);
    });
    function refresh(a){
      if(bound!==key(a)){bound=key(a);history.length=0;dirty=false;message('');}
      const d=a.data;
      if(!dirty)settings.syncEditableValue(input,definition(a.kind,d,assets()));
      if(!isFunction){
        const c=math.character(d.modulus,d.number);
        note.textContent=c.q===1?'1.1 gives ζ(s).':(c.even?'Even':'Odd')+', order '+c.order+(c.real?', real':', nonreal');
        return;
      }
      line.firstChild.textContent=automatic(a)?'Formula':name(a)+' =';
      const signature=d.refs.join('|');
      if(rows===signature)return;
      rows=signature;
      for(const {row} of panel.selectors.splice(fixed))row.remove();
      for(const spec of specs(d)){
        const i=spec.refIndex;
        referenceControl(panel,spec,panel.definition,()=>current()?.data.refs[i],value=>{
          if(value)save(replace(current().data,i,value));
        },{editOnly:true});
        panel.controls.append(panel.selectors.at(-1).row);
      }
      refreshReferenceSelectors(panel);
    }
    return refresh;
  }

  function render(panel,context,feedback,inlineMath){
    const {renderArea:area,computation:comp}=panel,a=context.objects.asset;
    if(panel.closed||panel.center==null)panel.center=0;
    panel.title.textContent=(a?name(a)+' · ':'')+panel.definition.label;
    area.hidden=!!context.missing.length;area.style.overflow='auto';
    if(area.hidden){
      comp.status='invalid';comp.signature='';comp.result=null;panel.resizePlane=null;area.replaceChildren();
      const issue=context.missing[0],prefix=a?name(a)+': ':'';
      const text=issue.startsWith(prefix)?issue.slice(prefix.length):issue;
      return feedback(panel,text.replace(/Missing asset: (\w+):.+/,(_,k)=>'Missing '+roles[k]?.toLowerCase()+'.'),true);
    }
    if(comp.signature===context.signature&&panel.resizePlane)return;
    const result=analyze(a,Object.values(context.objects)),{lines,zerosComplete,symmetric}=result;
    const known=p=>p&&(zerosComplete||p.kind!=='zero'||!p.condition);
    const points=result.points.filter(known);
    comp.status='current';comp.result=result;comp.signature=context.signature;feedback(panel);
    const details=document.createElement('div'),plot=document.createElementNS('http://www.w3.org/2000/svg','svg');
    details.className='workspace-form-fields';details.setAttribute('aria-live','polite');details.dataset.functionDetails='';
    plot.setAttribute('aria-label','s plane');area.replaceChildren(plot,details);
    function row(small=false){
      const el=document.createElement('div');if(small)el.className='workspace-card-context';
      details.append(el);return el;
    }
    const title=p=>p.kind==='pole'?'Pole of order ':p.kind==='zero'?'Zero of order ':'Order ';
    function highlight(){
      for(const m of markers){
        m.node.setAttribute('aria-pressed',m.id===panel.selectedPoint);
        m.ring.setAttribute('stroke-opacity',m.id===panel.selectedPoint?'1':'0');
      }
    }
    function select(id){
      const lower=id?.startsWith('bar-'),key=lower?id.slice(4):id;
      const p=lower&&!symmetric?null:points.find(p=>p.key===key)||(/^-?\d+$/.test(key)&&result.at(Number(key)));
      panel.selectedPoint=known(p)?id:undefined;
      highlight();
      details.replaceChildren();
      if(!known(p))row(true).textContent=points.length?'Click a zero or pole.':zerosComplete?'No zeros or poles.':'No known zeros or poles.';
      else{
        // Conjugation also changes the unknown coefficients a_i and b_{i,k} at a zero.
        const bar=({tex,text})=>lower?{tex:tex.replace(/\\rho_\d|\b[ab]_(\d|\{[\d,]+\})/g,'\\overline{$&}'),text:text.replace(/ρ|[ab](?=[₁-₉]|_\()/g,'$&\u0304')}:{tex,text};
        const mathText=v=>{const {tex,text}=bar(v);return inlineMath(tex,text);};
        const summary=row(),expansion=row();
        summary.append(mathText({tex:'s='+p.position.tex,text:'s = '+p.position.text}),' · ',title(p),mathText(p.poleOrder||p.order));
        if(p.condition)summary.append(' (if ',mathText(p.condition),')');
        if(p.residue)summary.append(', residue ',mathText(p.residue));
        else if(p.kind==='pole')summary.append('. The residue depends on '+p.dependsOn.map(x=>x.text).join(', ')+'.');
        const formula=(el,value)=>{
          el.style.overflowX='auto';el.style.whiteSpace='nowrap';el.append(inlineMath(value.tex,value.text));
        };
        const e=bar(p.expansion),argument=automatic(a)?'':'(s)';
        formula(expansion,{tex:a.name+argument+'='+e.tex,text:name(a)+argument+' = '+e.text});
        for(const d of p.where)formula(row(true),bar(d));
      }
      if(!zerosComplete)row(true).textContent='There may be other zeros.';
    }
    // A redraw or restored selection isn't a new activation, even at the same point.
    panel.selectPoint=id=>{panel.pointRevision=(panel.pointRevision||0)+1;select(id);};
    const fixed=new Map([['0',0],['1',1]]);
    if(lines.some(l=>l.center===1))fixed.set('2',2);
    const rho=p=>p.key.startsWith('rho');
    // Labels of other integers can be left out, so they don't affect the scale.
    for(const p of points)if(!rho(p)&&(p.x%1||Math.abs(p.x)>4))fixed.set(p.key,p.x);
    const sorted=[...fixed].sort((a,b)=>a[1]-b[1]),radius=Math.max(4,-sorted[0][1],sorted.at(-1)[1]);
    const gap=(a,b)=>10+5*(a.length+b.length)+(b==='0'?8:a==='0'?-8:0);
    let minScale=16,markers=[],width,scale,drag,moved;
    for(let i=1;i<sorted.length;i++){
      const [prev,u]=sorted[i-1],[next,v]=sorted[i];
      minScale=Math.max(minScale,gap(prev,next)/(v-u));
    }
    function draw(){
      width=area.clientWidth;markers=[];plot.replaceChildren();
      scale=Math.max(minScale,(width/2-22)/radius);
      const mid=lines.length?152:66,x=v=>width/2+(v-panel.center)*scale;
      const inside=v=>!width||x(v)>=0&&x(v)<=width;
      const visible=points.filter(p=>inside(p.x)),ticks=new Map(sorted.filter(([,v])=>inside(v)));
      // Keep the minus sign visible when a tick enters from the left.
      const tickX=(k,v)=>Math.max(5*k.length,Math.min(width-5*k.length,x(v)-(v===0?8:0)));
      for(let n=Math.ceil(panel.center-width/(2*scale));n<=panel.center+width/(2*scale);n++){
        const key=String(n),p=result.at(n);
        if(known(p)&&!visible.includes(p))visible.push(p);
        if(ticks.has(key)||(!known(p)&&n%2))continue;
        if(![...ticks].some(([k,v])=>Math.abs(tickX(k,v)-tickX(key,n))<5*(k.length+key.length)))ticks.set(key,n);
      }
      function svg(tag,attrs,parent=plot,text=''){
        const el=document.createElementNS(plot.namespaceURI,tag);
        for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
        el.textContent=text;parent.append(el);return el;
      }
      const line=(x1,y1,x2,y2,attrs)=>svg('line',{x1,y1,x2,y2,stroke:'#7c8a88','stroke-width':1.2,...attrs});
      const labels=new Map();
      const teal='#2f7d70',brown='#7f5b3b';
      const label=(v,y,text,attrs)=>svg('text',{x:v,y,fill:'#55606b','text-anchor':'middle','font-size':16,...attrs},plot,text);
      plot.setAttribute('width',width);plot.setAttribute('height',2*mid);
      for(const l of lines){
        svg('rect',{x:x(l.left),y:8,width:x(l.right)-x(l.left),height:2*mid-16,fill:teal,opacity:.1});
        // Leave a gap for the tick label.
        for(const [y1,y2] of [...ticks.values()].includes(l.center)?[[8,mid+12],[mid+34,2*mid-8]]:[[8,2*mid-8]])line(x(l.center),y1,x(l.center),y2,{stroke:teal,'stroke-width':1.4,'stroke-dasharray':'5 5'});
      }
      line(0,mid,width,mid);line(x(0),8,x(0),2*mid-8);
      for(const [key,v] of ticks){
        line(x(v),mid-4,x(v),mid+4);labels.set(key,label(tickX(key,v),mid+27,key.replace('-','−')));
      }
      function marker(p,y,lower=false){
        const id=(lower?'bar-':'')+p.key,pole=p.kind==='pole',color=pole?brown:teal;
        const order=(p.poleOrder||p.order).text;
        const position=lower?p.position.text.replace('ρ','ρ̄'):p.position.text;
        const node=svg('g',{transform:'translate('+x(p.x)+','+y+')',role:'button',tabindex:0,
          'data-point':id,'data-kind':p.kind,'aria-label':'s = '+position+', '+title(p).toLowerCase()+order});
        svg('rect',{x:-20,y:-20,width:40,height:40,fill:'transparent'},node);
        const ring=svg('circle',{r:12,stroke:color,fill:'none','stroke-dasharray':'3 2'},node);
        if(!pole)svg('circle',{r:6.5,fill:'#b5d3cb',stroke:color,'stroke-width':1.6},node);
        if(p.kind!=='zero')svg('path',{d:'M-5 -5L5 5M-5 5L5 -5',stroke:brown,'stroke-width':2.8,'stroke-linecap':'round'},node);
        markers.push({id,node,ring,x:x(p.x),y});
        const caption=labels.get(id);
        if(caption){caption.dataset.pointLabel=id;caption.onclick=()=>panel.selectPoint(id);}
        node.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();panel.selectPoint(id);}};
        node.onclick=e=>{
          if(!e.detail)return panel.selectPoint(id);
          const box=plot.getBoundingClientRect(),distance=m=>Math.hypot(m.x+box.left-e.clientX,m.y+box.top-e.clientY);
          panel.selectPoint(markers.reduce((m,n)=>distance(n)<distance(m)?n:m).id);
        };
      }
      for(const p of visible){
        if(!rho(p)){marker(p,mid);continue;}
        const i=Number(p.key.slice(3))-1,dy=symmetric?48+i*42:[47,113,-79][i];
        labels.set(p.key,label(x(p.x)+28,mid-dy+5,p.position.text,
          {fill:teal,'font-size':19,'font-style':'italic',stroke:'#fffdf8','stroke-width':3,'paint-order':'stroke'}));
        marker(p,mid-dy);if(symmetric)marker(p,mid+dy,true);
      }
      highlight();
    }
    Object.assign(plot.style,{background:'#fffdf8',fontFamily:'"Cambria Math","STIX Two Math","Times New Roman",serif',touchAction:'pan-y',userSelect:'none',cursor:'grab'});
    // A short touch pan can still generate a click on the redrawn marker.
    plot.addEventListener('click',e=>{if(moved&&e.detail)e.stopPropagation();},true);
    plot.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      moved=false;drag={id:e.pointerId,x:e.clientX,center:panel.center};
    };
    plot.onpointermove=e=>{
      if(e.pointerId!==drag?.id)return;
      const dx=e.clientX-drag.x;
      if(!moved){
        if(Math.abs(dx)<=4)return;
        plot.setPointerCapture(e.pointerId);moved=true;plot.style.cursor='grabbing';
      }
      panel.center=drag.center-dx/scale;draw();
    };
    plot.onpointerup=plot.onpointercancel=plot.onpointerleave=e=>{
      if(e.pointerId===drag?.id){drag=null;plot.style.cursor='grab';}
    };
    panel.resizePlane=()=>{if(width!==area.clientWidth)draw();};
    draw();select(panel.selectedPoint);
    // Laying out the expansion can introduce a vertical scrollbar.
    if(width!==area.clientWidth)panel.resizePlane();
    if(!root.MathJax?.tex2chtml){
      if(panel.mathReady)root.removeEventListener('workspace-mathjax-ready',panel.mathReady);
      panel.mathReady=()=>select(panel.selectedPoint);
      root.addEventListener('workspace-mathjax-ready',panel.mathReady,{once:true});
    }
  }
  return {labels,kinds,subtypes,normalize,resolve,definition,title,specs,replace,analyze,dependencies,importGraph,mountInput,render};
});

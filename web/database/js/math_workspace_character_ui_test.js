'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate,mouse,delay}=require('./math_workspace_drag_regression_test.js');
const folder=path.join(__dirname,'../implement_plan/ui_review_screens/2026-12-26-review-fixes');
const limit='Too many weights. Lower the point bound.';

function mathChecks() {
  const tests=[], equal=(a,b,label)=>{if(JSON.stringify(a)!==JSON.stringify(b)) throw Error(label+' '+JSON.stringify([a,b]).slice(0,800));};
  const term=(module,weight,coefficient=1)=>({module,weight,coefficient,on:true});
  const zeros=n=>Array(n).fill(0);
  const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);
  for(const [t,cartan,roots] of [
    ['A2',[[2,-1],[-1,2]]],
    ['B2',[[2,-2],[-1,2]],[[1,0],[0,1],[1,1],[1,2]]],
    ['G2',[[2,-3],[-1,2]],[[1,0],[0,1],[1,1],[1,2],[1,3],[2,3]]]
  ]) {
    function brute(a,b,j=2) {
      if(j===roots.length) return 1;
      const [x,y]=roots[j]; let total=0;
      for(let k=0;k*x<=a&&k*y<=b;k++) total+=brute(a-k*x,b-k*y,j+1);
      return total;
    }
    const weights=[], expected=[];
    for(let a=0;a<=9;a++) for(let b=0;b<=9;b++) {
      weights.push(add(add([0,0],cartan[0],-a),cartan[1],-b));
      expected.push(roots?brute(a,b):Math.min(a,b)+1);
    }
    equal(character(t,{terms:[term('M',[0,0])],weights}).values,expected,t+' partitions');
  }
  for(const [t,dim] of Object.entries({A1:2,A2:8,A3:64,B1:2,B2:16,B3:512,C1:2,C2:16,C3:512,D2:4,D3:64,G2:64})) {
    const n=lie(t).rank, weight=Array(n).fill(1), expanded=character(t,{expand:weight}).expanded;
    const basis=MathWorkspaceSlicing.math('lie-matrix',{lie:lie(t),basis:'fundamental-weights'});
    const norm=v=>Math.hypot(...basis.map(row=>row.reduce((s,x,i)=>s+x*v[i],0)));
    const radius=Math.max(...expanded.map(x=>norm(x.weight.map(c=>c+1))/2));
    const weights=[];
    function enumerate(v) {
      if(v.length===n) { if(norm(v)<=radius+1e-7) weights.push(v); return; }
      for(let i=-Math.ceil(3*radius);i<=Math.ceil(3*radius);i++) enumerate([...v,i]);
    }
    enumerate([]);
    const freudenthal=character(t,{terms:[term('V',weight)],weights});
    equal(freudenthal.values?.reduce((a,b)=>a+b),dim,t+' Weyl dimension for ρ');
    equal(character(t,{terms:expanded,weights}).values,freudenthal.values,t+' expansion');
    equal(character(t,{terms:expanded}).decomposition,[{weight,coefficient:1}],t+' decomposition');
    equal(expanded.length,({A1:2,A2:6,A3:24,B1:2,B2:8,B3:48,C1:2,C2:8,C3:48,D2:4,D3:24,G2:12})[t],t+' order');
    tests.push(t);
  }
  // Generate roots independently by closing the simple roots under reflections.
  for(const [t,dim] of Object.entries({A4:24,B4:36,C4:36,D4:28,D5:45,F4:52,E6:78,E7:133,E8:248})) {
    const {rank:n}=lie(t), family=t[0], zero=zeros(n);
    const cartan=zero.map((_,i)=>zero.map((_,j)=>i===j?2:Math.abs(i-j)===1?-1:0));
    if(family==='B') cartan[n-2][n-1]=-2;
    if(family==='C') cartan[n-1][n-2]=-2;
    if(family==='F') cartan[1][2]=-2;
    if('DE'.includes(family)) {
      const fork=family==='D'?n-3:2;
      cartan[n-1][n-2]=cartan[n-2][n-1]=0;
      cartan[n-1][fork]=cartan[fork][n-1]=-1;
    }
    const roots=new Map(cartan.map(v=>[String(v),v]));
    for(const v of roots.values()) cartan.forEach((simple,i)=>{
      const w=add(v,simple,-v[i]); roots.set(String(w),w);
    });
    const weight=[...roots.values()].filter(v=>v.every(c=>c>=0)).sort((a,b)=>norm(b)-norm(a))[0];
    function norm(v){
      const mat=MathWorkspaceSlicing.math('lie-matrix',{lie:lie(t),basis:'fundamental-weights'});
      return Math.hypot(...mat.map(row=>row.reduce((s,x,i)=>s+x*v[i],0)));
    }
    const terms=[term('V',weight)];
    const weights=[zero,...roots.values()], start=performance.now();
    const {values,note}=character(t,{terms,weights});
    if(note) throw Error(t+' '+note);
    equal(values,[n,...Array(roots.size).fill(1)],t+' adjoint multiplicities');
    equal(values.reduce((x,y)=>x+y),dim,t+' Weyl dimension');
    if(t==='E8') {
      window.adjoint=weight;
      const before=performance.now(), m=character(t,{terms:[term('M',zero)],weights}), elapsed=performance.now()-before;
      if(elapsed>=2000||(!m.values&&m.note!=='Too many weights. Lower the point bound.')) throw Error('E8 Verma '+elapsed);
      tests.push('E8 V '+Math.round(before-start)+' ms, M '+Math.round(elapsed)+' ms '+(m.note||'computed'));
    } else tests.push(t);
  }
  const expanded=character('A2',{expand:[2,2]}).expanded;
  const hidden=expanded.map(t=>({...t,on:false,shown:0}));
  equal(character('A2',{terms:hidden}).decomposition,[{weight:[2,2],coefficient:1}],'decompose all terms');
  equal(character('A2',{terms:hidden,weights:[[2,2],[0,0]]}).values,[1,3],'multiply using original coefficients');
  equal(character('A2',{terms:[...expanded,term('V',[2,2],-1)]}).decomposition,[],'cancellation');
  for(const rows of [[term('M',[-1,2])],expanded.slice(1),expanded.map((x,i)=>i?x:{...x,coefficient:2})])
    equal(character('A2',{terms:rows}).decomposition,null,'non-alternating or singular');
  for(const terms of [[term('M',[2,2],Number.MAX_SAFE_INTEGER)],[term('M',[99999,99999])]])
    equal(character('A2',{terms,weights:[[0,0]]}).note,'Too many weights. Lower the point bound.','limit');
  return tests.join(', ');
}

function wallChecks(type,offCenter) {
  const {rank}=lie(type), g=api.createObjectAsset('lie',{data:lie(type)});
  const w=api.createObjectAsset('weyl',{data:{ambientDimension:rank,lie:key(g)}});
  const panel=panels.open('geometry-view',key(w),'main',{newInstance:true});
  const origin=Array.from({length:rank},(_,i)=>offCenter?(i+1)/7:0);
  if(offCenter) {
    const f=saved(panel.computation.refs.frame);
    api.updateObjectAsset(f,{data:{...f.data,position:origin}});
  }
  const editor=panel.propertyRenderer.editor;
  const slice=()=>editor.objectIO('result').objects.find(o=>o.asset===key(w)).slice;
  const basis=MathWorkspaceSlicing.math('lie-matrix',{lie:lie(type),basis:'fundamental-weights'});
  const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0), vector=x=>basis.map(row=>dot(row,x));
  const rho=vector(Array(rank).fill(1));
  const check=(ok,message)=>{if(!ok) throw Error(type+' '+message);};
  editor.objectIO('view',{viewport:{zoom:0.4,boxRadius:12}});
  if(type==='A2') check(slice().walls.some(({root})=>Math.abs(dot(root,vector([4,-4])))<1e-8),'start on ordinary wall');
  const view=editor.objectIO('view');
  view.layers.find(([id])=>id===key(w))[1].style.wallsThrough='−ρ';
  editor.objectIO('view',view);
  const {walls,chambers,system}=slice(), {frame,p}=editor.objectIO('geometry');
  check(walls.length&&p.every((x,i)=>Math.abs(x-origin[i])<1e-8),'walls and slice position');
  for(const {root,endpoints} of walls) for(const [a,b] of endpoints) {
    const point=p.map((x,i)=>x+a*frame[i][0]+b*frame[i][1]+rho[i]);
    check(Math.abs(dot(root,point))<1e-7,'endpoint lies on shifted wall');
  }
  if(type==='A2') {
    const seen=new Set();
    for(const {coefficient,weight} of character('A2',{expand:[1,2]}).expanded) {
      const sample=vector(weight.map(x=>x+1));
      const signs=system.hyperplaneRoots.map(root=>dot(root,sample)>0?'+':'-').join('');
      const chamber=chambers.find(c=>c.key===signs);
      check(chamber&&(-1)**chamber.length===coefficient,'length parity for '+weight);
      seen.add(chamber.key);
    }
    check(seen.size===6&&chambers.length===6,'six starts in distinct chambers');
  }
  return walls.length;
}

async function run(){
  fs.mkdirSync(folder,{recursive:true});
  const server=await startServer();
  let session;
  try {
    session=await launchBrowser('about:blank');
    const {client}=session, errors=[];
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    const settle=()=>read(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await client.send('Runtime.enable');
    await client.send('Network.enable');
    await client.send('Network.setBlockedURLs',{urls:['https://*']});
    client.socket.addEventListener('message',event=>{
      const m=JSON.parse(String(event.data));
      if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    });
    await client.send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/math_workspace.html'});
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(async()=>{
      window.api=MathWorkspaceAssetsTest; window.panels=MathWorkspaceObjectPanels;
      window.key=a=>a.kind+':'+a.id;
      window.saved=k=>api.localAssetSnapshot().assets.find(a=>key(a)===k);
      window.editor=()=>view.propertyRenderer.editor;
      window.ui=()=>editor().shadow;
      window.canvas=()=>ui().getElementById('slice-viewport');
      window.frame=()=>saved(view.computation.refs.frame);
      window.terms=(k=key(asset))=>MathWorkspaceSlicing.characterTerms(saved(k),api.localAssetSnapshot().assets).terms;
      window.formula=()=>panel.controls.querySelector('[aria-label="Formula"]');
      window.result=()=>editor().objectIO('result').objects.find(o=>o.asset===key(asset)).slice;
      window.note=()=>ui().getElementById('tropical-projection-note').textContent;
      window.lie=t=>({family:'EFG'.includes(t[0])?t:t[0],rank:Number(t.slice(1))});
      window.character=(t,args)=>MathWorkspaceSlicing.math('character',{lie:lie(t),...args});
      window.lattice=()=>saved(saved(key(asset)).data.lattice);
      window.openCharacter=(t,weight)=>{
        const parent=t&&api.createObjectAsset('lie',{data:lie(t)});
        const data=t?{lattice:key(api.createObjectAsset('lattice',MathWorkspaceDefaults.weightLattice(parent.data.rank,key(parent)))),expression:weight?'V('+weight.join(', ')+')':'',basis:parent.data.rank<=3?'M':'V'}:{};
        window.asset=api.createObjectAsset('character',{data});
        window.panel=panels.open('character-input',key(asset),'side');
        window.view=panels.open('geometry-view',key(asset),'main',{newInstance:true});
        api.selectCanvasTab(view.id);
      };
      await MathWorkspaceLoader.ensure(['slice']);
      openCharacter();
    });
    const ready=async()=>{
      await waitFor(()=>read(()=>view.computation.status==='current'&&canvas().getBoundingClientRect().width>0),20000,'active character view');
      await settle();
    };
    const shot=async(name,clip)=>{
      await settle();
      if(!clip&&name!=='failure') clip=await read(()=>{
        const {x,y,width,height}=view.node.getBoundingClientRect();
        return {x:x+2,y:y+2,width:width-4,height:height-4};
      });
      const {data}=await client.send('Page.captureScreenshot',{format:'png',...(clip?{clip:{...clip,scale:1}}:{})});
      fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(data,'base64'));
    };
    const rect=selector=>read(selector=>{
      const node=selector.startsWith('@')?panel.controls.querySelector(selector.slice(1)):ui().querySelector(selector);
      if(!node) throw Error(selector);
      node.scrollIntoView({block:"nearest"});
      const {x,y,width,height}=node.getBoundingClientRect();
      return {x:x+width/2,y:y+height/2};
    },selector);
    const click=async(pos,right=false,clickCount=1)=>{
      const {x,y}=typeof pos==='string'?await rect(pos):pos;
      for(const type of ['mousePressed','mouseReleased']) await client.send('Input.dispatchMouseEvent',{type,x,y,button:right?'right':'left',buttons:type==='mouseReleased'?0:right?2:1,clickCount});
      await settle();
    };
    const point=weight=>read(weight=>{
      const c=canvas();
      c.scrollIntoView({block:'nearest'});
      const r=c.getBoundingClientRect(), {p,frame}=editor().objectIO('geometry');
      const basis=MathWorkspaceSlicing.math('lie-matrix',{lie:saved(lattice().data.lie).data,basis:'fundamental-weights'});
      const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), v=basis.map((row,i)=>dot(row,weight)-p[i]);
      const scale=Math.min(c.width,c.height)/9.2*editor().objectIO('view').viewport.zoom;
      return {x:r.x+r.width*(0.5+scale*dot(v,frame.map(row=>row[0]))/c.width),y:r.y+r.height*(0.5-scale*dot(v,frame.map(row=>row[1]))/c.height)};
    },weight);
    const menu='.workspace-young-display-options > summary';
    const mode=async value=>{
      const closed=await read(()=>!ui().querySelector('.workspace-young-display-options').open);
      if(closed)await click(menu);
      await click('[data-choice][value="'+value+'"]');
      if(closed)await click(menu);
    };
    // Record actual strokes in the last canvas frame. Keep the native drawing and hit testing.
    const watch=()=>read(()=>{
      const ctx=canvas().getContext('2d');
      let arc,tip;
      const ink=ctx.ink=[];
      for(const op of ['clearRect','beginPath','moveTo','fill','arc','stroke','strokeText','fillText']) {
        const native=ctx[op];
        ctx[op]=function(...args) {
          if(op==='clearRect') ink.length=0;
          if(op==='beginPath') arc=tip=null;
          if(op==='moveTo') tip=args;
          if(op==='fill'&&tip&&this.fillStyle==='#7f5b3b') ink.push({tip});
          if(op==='arc') arc=args;
          if(op==='fill'&&arc&&['#1f5f9c','#a64f6f','#b03a2e'].includes(this.fillStyle)) ink.push({fill:this.fillStyle,radius:arc[2]});
          if(op==='fill'&&arc&&this.fillStyle==='#4f7a55') ink.push({dot:arc[2]});
          if(op==='stroke'&&arc) ink.push({x:arc[0],y:arc[1],radius:arc[2],color:this.strokeStyle,width:this.lineWidth,alpha:this.globalAlpha});
          if(op.endsWith('Text')&&/^[+−]\d+$/.test(args[0])) ink.push({op,text:args[0],x:args[1],y:args[2],color:op==='fillText'?this.fillStyle:this.strokeStyle});
          return native.apply(this,args);
        };
      }
    });
    const basisLabels=async(prefix,n=2)=>{
      const labels=await read(()=>[...ui().querySelectorAll('#slice-label-overlay .slice-canvas-label')].map(e=>e.dataset.mathTex));
      assert.deepEqual(labels,Array.from({length:n},(_,i)=>'\\(\\'+prefix+'_{'+(i+1)+'}\\)'));
      const arrows=await read(()=>canvas().getContext('2d').ink.filter(a=>a.tip));
      assert.equal(arrows.length,n,'one orange arrow per basis vector');
      return arrows;
    };
    const labelsControl='[data-layer-control="labels"]', frameControl='[data-frame-control="visibleProjection"]';
    const defaults=async(named=true)=>{
      assert.deepEqual(await read((labels,frame)=>{
        const check=ui().querySelector(labels),pick=view.node.querySelector('[data-object-reference="frame"]');
        return [!!check?.checked,!!check,ui().querySelector(frame).checked,!!pick.value,pick.options[0].disabled];
      },labelsControl,frameControl),[named,named,!named,true,true]);
    };
    const red='#b03a2e', blue='#1f5f9c';
    const marks=async(expected,focus=-1)=>{
      const ink=await read(()=>canvas().getContext('2d').ink);
      const rings=ink.filter(a=>a.radius&&a.width>=1.75&&[red,blue].includes(a.color)&&a.radius>13&&a.alpha===1);
      assert.equal(rings.length,expected.length,'one ring per marked weight');
      assert.equal(ink.filter(a=>a.op==='fillText'&&[red,blue].includes(a.color)).length,expected.filter(t=>t.on).length);
      for(const [i,t] of expected.entries()) {
        const p=await point(t.weight), r=await read(()=>canvas().getBoundingClientRect().toJSON());
        const ring=rings.find(a=>Math.hypot(a.x+r.x-p.x,a.y+r.y-p.y)<1);
        assert(ring,'ring on '+t.weight);
        const c=t.shown??t.coefficient;
        assert.equal(ring.color,c>0?blue:red);
        assert.equal(ring.width>2,i===focus,'thick ring only on pointed term');
        assert.equal(ink.some(a=>a.alpha<1&&a.width>ring.width&&a.x===ring.x&&a.y===ring.y&&a.color===ring.color),i===focus,'halo');
        if(t.on) {
          const sign=(c<0?'−':'+')+Math.abs(c);
          const label=ink.find(a=>a.text===sign&&a.color===ring.color&&a.x>ring.x&&a.y<ring.y&&Math.hypot(a.x-ring.x,a.y-ring.y)<ring.radius*2);
          assert(label&&ink.some(a=>a.op==='strokeText'&&a.color==='#fffdf8'&&a.x===label.x&&a.y===label.y),'outlined '+sign);
        }
      }
    };
    const hover=async selector=>{
      await client.send('Input.dispatchMouseEvent',{type:'mouseMoved',...await rect(selector)});
      await settle();
    };
    const terms=()=>read(()=>terms());
    const entries=()=>read(()=>result().entries);
    const keypress=async(key,code=key,windowsVirtualKeyCode=key.toUpperCase().charCodeAt(0),options={})=>{
      for(const type of ['keyDown','keyUp']) await client.send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode,...options});
    };
    const type=async text=>{
      for(const ch of text) {
        const key=({'(':'9',')':'0','*':'8','+':'='})[ch]||ch.toUpperCase();
        const code=({'-':'Minus',',':'Comma',' ':'Space','.':'Period','=':'Equal'})[key]||(/\d/.test(key)?'Digit':'Key')+key;
        const vk=({'-':189,',':188,'.':190,' ':32,'=':187})[key]||key.charCodeAt(0);
        await keypress(ch,code,vk,{text:ch,modifiers:/[A-Z()*+]/.test(ch)?8:0});
      }
    };
    const selectAll=()=>keypress('a','KeyA',65,{modifiers:2});
    const bound=async value=>{await read(value=>{
      const slider=ui().querySelector('[aria-label="Point bound"]');
      slider.value=value; slider.dispatchEvent(new Event('input',{bubbles:true}));
    },value); await settle();};
    try {
      await ready();
      console.log(await read(mathChecks));
      assert.equal(await read(()=>asset.name),'χ');
      assert.deepEqual(await terms(),[]);
      const picks=()=>read(()=>editor().objectIO('geometry').picks.filter(p=>p.objectId===key(lattice())));
      assert.equal((await picks()).length,85);
      assert(await read(()=>!('lie' in asset.data)&&lattice().isDefault&&lattice().name==='Λ'&&lattice().data.basisMode==='dynkin'&&lattice().data.dynkinLatticeKind==='weight'));
      assert(await read(()=>!document.querySelector('[data-asset-key="'+key(lattice())+'"]')&&saved(lattice().data.lie).isDefault));
      assert.deepEqual(await read(()=>[...ui().querySelectorAll('[data-scene-asset]')].map(e=>[e.ariaLabel,e.checked])),[['χ',true],['Lattice',true],['Roots',false],['Chambers',false]]);
      const ws=()=>read(()=>api.localAssetSnapshot().assets.filter(a=>a.kind==='weyl'));
      assert.deepEqual(await ws(),[]);
      const checkW=async n=>assert(await read(n=>{
        const w=view.computation.refs.nodes.map(saved).find(a=>a?.kind==='weyl');
        return w?.data.lie===lattice().data.lie&&w.data.ambientDimension===n;
      },n),'W follows χ');
      assert.deepEqual(await read(()=>[...panel.controls.querySelectorAll('select')].filter(s=>s.checkVisibility()).map(s=>s.ariaLabel)),['Lie type']);
      const oldFrame=await read(()=>frame());
      const slider=async(selector,value)=>{await read((s,v)=>{
        const input=ui().querySelector(s);input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
      },selector,value);await settle();};
      const readNote=()=>read(()=>note());
      const field='@[aria-label="Formula"]', draftFormula=()=>read(()=>formula().value);
      const sum=()=>read(()=>formula().parentElement.textContent+' '+formula().value);
      const replace=async text=>{
        await click(field);await selectAll();await type(text);await settle();
        assert.equal(await draftFormula(),text);
      };
      const enter=async()=>{await keypress('Enter','Enter',13);await settle();};
      const undo=async()=>{await keypress('z','KeyZ',90,{modifiers:2});await settle();};
      const message=()=>read(()=>panel.message.textContent);
      const tools=()=>read(()=>[...panel.controls.querySelectorAll('.workspace-form-actions button')]
        .filter(b=>b.checkVisibility({visibilityProperty:true})).map(b=>b.textContent));
      const writeM='@button[aria-label="Write in Verma modules M"]', writeV='@button[aria-label="Write in irreducibles V"]';
      const panelShot=async name=>shot(name,await read(()=>{const {x,y,width,height}=panel.controls.getBoundingClientRect();return {x:x-10,y:y-10,width:width+20,height:height+20};}));
      const all='@input[aria-label="Terms"]', row=i=>'@.workspace-card-option:nth-child('+i+') input', coef=i=>row(i)+'.workspace-control';
      const change=async(i,value)=>{await click(coef(i));await selectAll();await type(String(value));await enter();};
      const saveNew='@button[aria-label="Save as new"]';
      const actions=async visible=>assert.deepEqual(await tools(),visible?['Save as new']:[]);
      const header=()=>read(()=>{const a=panel.controls.querySelector('[aria-label="Terms"]');return [a.checked,a.indeterminate];});
      await defaults();
      assert.equal(await sum(),'χ = 0');assert.deepEqual(await tools(),[]);
      assert(await read(()=>!ui().querySelector('[data-choice="characterModule"],[data-choice="characterMode"]')));
      await watch();
      await click(menu);await click(labelsControl);await basisLabels('',0);
      const stored=await read(()=>editor().objectIO('view'));
      await click(labelsControl);await basisLabels('omega');
      await read(v=>editor().objectIO('view',v),stored);await settle();await basisLabels('',0);
      await click(labelsControl);await click(frameControl);
      assert(await read(s=>ui().querySelector(s).checked,frameControl));
      await click(frameControl);await click(menu);
      await click(await point([-1,3]));
      const expansion=await read(()=>character('A2',{expand:[1,2]}).expanded);
      const irreducible=[{module:'V',weight:[1,2],coefficient:1,on:true,dimension:15}];
      assert.equal(await readNote(),'(-1, 3) lies in the orbit of (1, 2).');
      await click(await point([-2,-1]));
      assert.equal(await readNote(),'(-2, -1) lies in the orbit of (1, 2).');
      await click(await point([1,2]));
      assert.equal(await readNote(),'');
      assert.deepEqual(await terms(),irreducible);
      assert.equal(await sum(),'χ = V(1, 2)');
      const numbers=await entries();
      assert.equal(numbers.reduce((s,e)=>s+e.value,0),15);
      await basisLabels('omega');
      await shot('A2-V12'); await panelShot('panel-V');
      const metrics=async(width,height,deviceScaleFactor)=>{
        await client.send('Emulation.setDeviceMetricsOverride',{width,height,mobile:false,deviceScaleFactor});
        await settle();
      };
      await metrics(1246,622,1.5);
      await shot('1246x622-V12');
      await click(await point([4,1])); await shot('1246x622-V41');
      await click(await point([1,2]));
      await client.send('Emulation.clearDeviceMetricsOverride'); await settle();
      await click(writeM);
      assert.deepEqual(await terms(),expansion); assert.deepEqual(await entries(),numbers);
      assert.equal(await sum(),'χ = V(1, 2)');
      await panelShot('panel-M');
      await click(row(1));
      assert.equal(await sum(),'χ = V(1, 2)');
      assert.equal(await read(s=>panel.controls.querySelector(s).ariaDisabled,writeV.slice(1)),'false');
      await actions(true);
      assert((await entries()).some(e=>e.value<0));
      assert(!(await entries()).some(e=>String(e.weight)==='1,2'));
      await click(row(1));await actions(false);
      assert.deepEqual(await entries(),numbers);
      await change(2,3);await click(row(1));
      await click(writeV);
      assert.deepEqual(await terms(),irreducible); assert.deepEqual(await entries(),numbers);
      await actions(false);
      await change(1,3);await actions(true);
      assert.equal(await sum(),'χ = V(1, 2)');
      assert.deepEqual(await terms(),[{...irreducible[0],shown:3}]);
      const triple=numbers.map(e=>({...e,value:3*e.value}));
      assert.deepEqual(await entries(),triple);
      await hover('#slice-viewport');await marks(await terms());
      assert.equal(await read(()=>panel.controls.querySelector('.workspace-card-option small').textContent),'dim 15');
      await click(all);await click(writeM);
      assert.deepEqual(await terms(),expansion);await actions(false);
      await click(all);
      assert.equal(await sum(),'χ = V(1, 2)');
      assert.deepEqual(await entries(),[]);
      for(const i of [1,2,3]) await click(row(i));
      assert.equal(await sum(),'χ = V(1, 2)');
      await hover('#slice-viewport'); await panelShot('panel-three');
      assert.equal(await read(s=>panel.controls.querySelector(s).ariaDisabled,writeV.slice(1)),'false');
      await replace('M(1, 2) − M(−3, 4) − M(4, −4)');await enter();
      await click(writeV);
      assert.equal(await message(),'These terms are not a finite sum of irreducibles.');
      assert.equal(await read(()=>getComputedStyle(document.querySelector('[aria-label="Write in irreducibles V"]')).borderTopColor),'rgba(0, 0, 0, 0)','a button that is off has no outline');
      await replace('V(1, 2)');await enter();
      assert.deepEqual(await terms(),expansion,'the chosen basis survives formula edits');
      await actions(false);
      const size='[aria-label="Point size"]', extent='[aria-label="Point bound"]';
      const layerSize=()=>read(()=>editor().objectIO('view').layers.find(([k])=>k===key(lattice()))[1].style.pointSize);
      const toggle=async kind=>click(await read(kind=>{
        const el=ui().querySelector(kind==='lattice'?'[data-scene-asset="'+key(lattice())+'"]':'[data-scene-asset^="'+kind+':"]'+(kind==='weyl'?'[data-helper-lie]':''));
        el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();
        return {x:r.x+r.width/2,y:r.y+r.height/2};
      },kind));
      const shown=selector=>read(s=>!!ui().querySelector(s)?.checkVisibility(),selector);
      const walls='[data-choice="wallsThrough"]';
      const pixels=()=>read(()=>{
        const {x,y}=result().entries.find(e=>e.weight.join()==='-2,-1');
        return [...canvas().getContext('2d').getImageData(Math.round(x)-5,Math.round(y)-5,10,10).data];
      });
      const beforeW=await pixels();
      await click(menu);
      assert(!await shown(walls));
      const focused=()=>read(()=>ui().activeElement?.hasAttribute('data-helper-lie'));
      await read(()=>{ui().querySelector('[data-scene-asset^="weyl:"]').scrollIntoView({block:'nearest'});return true;});
      const place=()=>read(()=>ui().querySelector('[data-scene-asset^="weyl:"]').getBoundingClientRect().top), placeW=await place();
      await toggle('weyl');await checkW(2);
      assert.equal(await place(),placeW,'the checkbox stays under the pointer when Walls through appears');
      assert.equal(await read(()=>ui().querySelectorAll('[data-scene-asset^="weyl:"]').length),1);
      assert(await read(()=>ui().querySelector('.workspace-young-display-options-controls').getBoundingClientRect().top>=canvas().getBoundingClientRect().bottom),'options below the picture');
      assert(await focused()&&await shown(walls));
      assert.equal((await ws())[0].isDefault,true);
      assert(!await read(()=>document.querySelector('[data-asset-key^="weyl:"]')!==null));
      assert.deepEqual(await pixels(),beforeW,'chamber fill leaves the number unchanged');
      await toggle('weyl');assert(await focused()&&!await shown(walls));
      assert.equal((await ws()).length,1,'hidden Chambers stays attached');
      await toggle('character');await toggle('weyl');await checkW(2);
      await toggle('character');await toggle('weyl');await click(menu);
      const dots=()=>read(()=>canvas().getContext('2d').ink.filter(a=>a.dot).map(a=>a.dot));
      assert.equal(await layerSize(),4);
      assert.deepEqual(await dots(),Array(85).fill(4));
      await click(menu);await shot('menu',await read(()=>{
        const {x,y,width,height}=ui().querySelector('.workspace-young-display-options-controls').getBoundingClientRect();
        return {x:x-6,y:y-6,width:width+12,height:height+12};
      }));
      assert(await shown(size)&&await shown(extent));
      const dragSlider=async(selector,target)=>{
        const {x,y,width,v,min,max}=await read(s=>{
          const el=ui().querySelector(s),{x,y,width,height}=el.getBoundingClientRect();
          return {x:x+8,y:y+height/2,width:width-16,v:+el.value,min:+el.min,max:+el.max};
        },selector);
        const at=value=>x+width*(value-min)/(max-min);
        await mouse(client,'mousePressed',at(v),y,1);
        for(let i=1;i<=5;i++) await mouse(client,'mouseMoved',at(v+(target-v)*i/5),y,1);
        await mouse(client,'mouseReleased',at(target),y,0);await settle();
        assert.equal(await read(s=>+ui().querySelector(s).value,selector),target);
      };
      await dragSlider(size,2);await click(menu);await shot('small-dots');
      assert.equal(await layerSize(),2);
      assert.deepEqual(await dots(),Array(85).fill(2));
      assert(!await read(()=>Object.hasOwn(lattice().data,'pointSize')));
      assert(await read(()=>{const box=ui().querySelector('[data-scene-asset^="character:"]');return box.checked&&!box.indeterminate;}),'χ has one box in dimension two');
      await click(menu);await toggle('lattice');
      assert(!await shown(size)&&await shown(extent)&&!await shown(labelsControl));
      await dragSlider(extent,5);await click(menu);
      await basisLabels('',0);assert.deepEqual(await dots(),[]);
      await shot('hidden');
      await click(await point([0,0]));assert.deepEqual(await terms(),expansion,'no invisible dots');
      await click(await point([0,1]));assert.equal(await sum(),'χ = V(0, 1)','a numbered weight is clickable');
      await click(menu);await toggle('lattice');
      assert.deepEqual(await read(()=>editor().objectIO('view').layers.filter(([k])=>view.computation.refs.nodes.includes(k)&&['character','lattice'].includes(k.split(':')[0])).map(([,v])=>v.data.latticeBoundRadius)),[5,5]);
      await toggle('character');assert(await shown(extent)&&await shown(size));
      await toggle('character');await bound(4);await click(menu);await click(await point([-1,3]));
      assert.deepEqual(await terms(),expansion);
      await click(menu);await toggle('weyl');await click(menu);await shot('walls-zero');
      await click(menu);await mode('−ρ');await click(menu);await shot('walls-rho');
      assert.deepEqual(JSON.parse(await read(()=>panels.exportText(key(asset)))).dependencies.map(a=>a.kind),['lie','lattice']);
      const backup=await read(()=>panels.exportText('workspace'));
      await click(menu);await toggle('weyl');await click(menu);
      await click(await point([-1,3]),true);assert.deepEqual(await terms(),[]);
      await replace('M(');await click(await point([-1,3]));
      assert.deepEqual((await terms())[0].weight,[-1,3]);
      await slider('#screen-zoom',0.72);
      const one=(weight,coefficient=1,on=true)=>({module:'M',weight,coefficient,on});
      const six=[one([2,2]),one([-4,5],-1),one([5,-4],-1),one([-7,2]),one([2,-7]),one([-4,-4],-1)];
      await click(await point([2,2]));await enter();
      assert.deepEqual(await terms(),[one([2,2])]);
      await marks(six.slice(0,1));
      await slider('#box-radius-slider',12); await bound(6);
      assert.equal((await entries()).find(e=>String(e.weight)==='0,0').value,3);
      await shot('A2-M22');
      await replace('M(2, 2) + M()');await click(await point([2,2]));await enter();
      assert.deepEqual(await terms(),[one([2,2],2)]);
      await marks([one([2,2],2)]);
      await click(await point([2,2]),true);
      assert.equal(await draftFormula(),'M(2, 2) + M(2, 2) − V(2, 2)');
      await undo();
      assert.deepEqual(await terms(),[one([2,2],2)]);
      await replace('M(2, 2)');await enter();
      await click(await point([0,0]),true);
      assert.deepEqual(await terms(),[one([2,2]),...await read(()=>character('A2',{expand:[0,0]}).expanded.map(t=>({...t,coefficient:-t.coefficient})))]);
      const savedBeforeHover=await read(()=>[saved(key(asset)),editor().objectIO('view').viewport]);
      await hover(coef(2));
      await marks(await terms(),1);
      await hover('#slice-viewport');
      await marks(await terms());
      assert.deepEqual(await read(()=>[saved(key(asset)),editor().objectIO('view').viewport]),savedBeforeHover);
      await keypress('z','KeyZ',90,{modifiers:2}); await settle();
      assert.deepEqual(await terms(),[one([2,2])],'hover leaves the subtraction as the next undo');
      await click(await point([-1,1]));
      assert.equal(await draftFormula(),'M(−1, 1)');
      await replace('V(2, 2)');await enter();
      await click(await point([-1,1]));
      assert.equal(await readNote(),'(-1, 1) lies in the orbit of (1, 0).');
      assert.equal(await sum(),'χ = V(1, 0)');
      await click(await point([2,2]));
      assert.equal(await readNote(),'');
      assert.deepEqual(await terms(),six);
      await marks(six);
      await bound(4); await marks(six.slice(0,3));
      await slider('#box-radius-slider',2); await marks([]);
      await slider('#box-radius-slider',12); await bound(6);
      assert.equal(await sum(),'χ = V(2, 2)');
      assert.deepEqual(await header(),[true,false]);
      assert.deepEqual((await entries()).map(e=>e.value).sort(),[...Array(12).fill(1),...Array(6).fill(2),3]);
      assert.deepEqual(await read(()=>frame()),oldFrame,'character edits leave the frame alone');
      await shot('A2-V22');
      await shot('panel',await read(()=>{const {x,y,width,height}=panel.node.getBoundingClientRect();return {x,y,width,height};}));
      await click(all);
      assert.deepEqual(await header(),[false,false]);assert.equal((await entries()).length,0);
      await marks([]);
      await hover(row(3)); await marks([{...six[2],on:false}],0);
      await shot('unticked-hover');
      await hover('#slice-viewport'); await marks([]);
      for(const i of [1,2,3]) await click(row(i));
      await marks(six.slice(0,3),2);
      assert.deepEqual(await header(),[false,true]);
      assert.equal(await sum(),'χ = V(2, 2)');assert((await entries()).some(e=>e.value<0));
      assert(await read(()=>{
        const c=canvas(), pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        return pixels.some((x,i)=>!(i%4)&&x===251&&pixels[i+1]===227&&pixels[i+2]===223);
      }),'negative values are actually drawn in red');
      await shot('A2-three');
      await change(4,3);
      const exported=await read(()=>panels.exportText(key(asset)));
      assert.deepEqual(JSON.parse(exported).data,await read(()=>saved(key(asset)).data));
      assert(!('terms' in JSON.parse(exported).data));
      assert.deepEqual(JSON.parse(exported).dependencies.map(d=>d.kind),['lie','lattice']);
      const original=await read(()=>key(lattice()));
      await change(4,1);await click(all); assert.deepEqual(await terms(),six);
      const v={...one([2,2],-2),module:'V'};
      await read(text=>{
        const value=JSON.parse(text); Object.assign(value.data,{expression:'−2 V(2, 2)',basis:'V',shown:{}});
        panels.importText(key(asset),JSON.stringify(value));
      },exported);
      await settle();await marks([v]);
      assert(await read(k=>key(lattice())!==k&&saved(lattice().data.lie).kind==='lie'&&view.computation.refs.nodes.includes(key(lattice())),original));
      await read(text=>panels.importText(key(asset),text),exported);await settle();
      assert.deepEqual(await terms(),six.map((t,i)=>({...t,on:i<3,...(i===3?{shown:3}:{})})));
      assert.equal(await sum(),'χ = V(2, 2)');
      await actions(true);
      await click(coef(1)); await selectAll(); await keypress('Backspace','Backspace',8);
      const draft=()=>read(()=>panel.controls.querySelector('.workspace-card-option input.workspace-control').value);
      assert.equal(await draft(),'');assert.equal((await terms())[0].coefficient,1);
      await type('-'); await read(()=>panels.refresh()); await settle();
      assert.equal(await draft(),'-');assert.equal((await terms())[0].coefficient,1);
      await type('12'); assert.equal(await draft(),'-12');assert.equal((await terms())[0].coefficient,1);
      await keypress('Enter','Enter',13);await settle();assert.deepEqual((await terms())[0],{...six[0],shown:-12});
      for(const bad of ['-','1.5','']) {
        await click(coef(1));await selectAll();await keypress('Backspace','Backspace',8);await type(bad);assert.equal(await draft(),bad);await keypress('Tab','Tab',9);await settle();
        assert.equal(await draft(),'-12');
      }
      await click(coef(1));await selectAll();await type('0');await keypress('Enter','Enter',13);await settle();
      assert.equal((await terms()).length,6);
      assert.equal((await terms())[0].shown,0);
      assert(!(await entries()).some(e=>String(e.weight)==='2,2'));
      assert.equal(await sum(),'χ = V(2, 2)');
      await click(writeV);await replace('M(0,0)');await enter();
      assert.deepEqual(await terms(),[one([0,0])]);await actions(false);
      const picture=await entries();
      await click(field);await selectAll();
      await client.send('Input.imeSetComposition',{text:'V(1,2)',selectionStart:6,selectionEnd:6});
      await read(()=>panels.refresh());await settle();
      assert.equal(await draftFormula(),'V(1,2)');assert.deepEqual(await entries(),picture,'composition does not publish');
      await client.send('Input.insertText',{text:'M(0,0)'});await enter();
      assert.equal(await draftFormula(),'M(0,0)');
      await replace('V(-1, 1)');
      assert.equal(await message(),'');await enter();
      assert.equal(await message(),'V(λ) needs a dominant weight.');
      await replace('M(3)');assert.equal(await message(),'');
      await keypress('Tab','Tab',9);await settle();assert.match(await message(),/A2 needs .* in M/);
      await replace('2*v(1, ');await read(()=>panels.refresh());await settle();
      assert.equal(await draftFormula(),'2*v(1, ');assert.equal(await message(),'');
      assert.deepEqual(await entries(),picture);assert.deepEqual(await terms(),[one([0,0])]);
      await enter();assert.match(await message(),/Write it like/);
      await click(field);await keypress('End','End',35);await type('2)');
      assert.deepEqual(await terms(),[{...irreducible[0],coefficient:2}]);
      await keypress('Home','Home',36);await keypress('ArrowRight','ArrowRight',39);await type('0');
      assert.equal((await terms())[0].coefficient,20);assert.equal(await read(()=>formula().selectionStart),2);
      await keypress('Backspace','Backspace',8);await keypress('End','End',35);
      await type(' - m(-');assert.equal(await message(),'');assert.equal((await terms())[0].coefficient,2);
      await type('3,4)');await settle();
      assert.deepEqual(await terms(),expansion.map((t,i)=>({...t,coefficient:t.coefficient*2-(i===1?1:0)})));
      assert.equal(await draftFormula(),'2*v(1, 2) - m(-3,4)');
      await enter();await click(writeV);await undo();
      assert.deepEqual(await terms(),[one([0,0])],'one undo in Terms reverses both live previews');
      await replace('v(1,2) + V(1,2)');await enter();
      for(const choice of [writeM,writeV]) {
        await click(choice);assert.equal(await draftFormula(),'v(1,2) + V(1,2)');
      }
      await click(all);assert.equal(await draftFormula(),'v(1,2) + V(1,2)');
      await click(all);assert.equal(await draftFormula(),'v(1,2) + V(1,2)');
      await replace('M(0,0)+M(2,2)+V(2,2)');await enter();
      assert.deepEqual(await terms(),[one([0,0]),one([2,2],2),...six.slice(1)]);
      await click(menu);await toggle('lattice');await click(menu);
      await read(()=>scrollTo(0,0));await settle();
      assert.equal(await read(()=>editor().objectIO('geometry').picks.filter(p=>p.objectId===key(asset)).length),0);
      const touch=async p=>{
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:0}]});
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await settle();
      };
      await basisLabels('',0);
      const tool=async text=>touch(await rect('@.workspace-character-terms button[aria-label="'+text+'"]'));
      const formulaFocused=()=>read(()=>document.activeElement===formula());
      await replace('0');assert.deepEqual(await tools(),['V( )','M( )','+','−','⊗','⊗ⁿ','Sⁿ','Λⁿ','Sλ']);
      await tool('V( )');assert(await formulaFocused());assert.equal(await draftFormula(),'V()');
      assert.equal(await read(()=>formula().selectionStart),2);
      await tool('M( )');assert(await formulaFocused());assert.equal(await draftFormula(),'M()');
      await type('2,2');await enter();assert.deepEqual(await terms(),[one([2,2])]);
      await click(field);await keypress('End','End',35);
      await touch(await point([2,2]));assert.deepEqual(await terms(),[one([2,2])]);
      assert(!await formulaFocused()&&await read(()=>ui().activeElement===canvas()&&getComputedStyle(formula()).outlineStyle!=='none'));
      await click(menu);await toggle('lattice');await click(menu);
      await read(()=>scrollTo(0,0));await settle();
      await replace('2 V(0, 0) + M(2, 2)');await keypress('Home','Home',36);
      for(let i=0;i<5;i++) await keypress('ArrowRight','ArrowRight',39);
      await click(await point([-1,3]));assert.equal(await draftFormula(),'2 V(1, 2) + M(2, 2)');
      assert.equal(await readNote(),'(-1, 3) lies in the orbit of (1, 2).');
      await click(await point([1,1]));assert.equal(await draftFormula(),'2 V(1, 1) + M(2, 2)');
      await click(await point([-1,1]),true);assert.equal(await draftFormula(),'2 V(1, 1) + M(2, 2) − V(1, 0)');
      await type('+');await click(await point([0,0]));
      assert.equal(await draftFormula(),'2 V(1, 1) + M(2, 2) − V(1, 0)+V(0, 0)','after a mouse click, typing goes on in the formula');
      await enter();await read(()=>{canvas().focus();return true;});
      await undo();assert.deepEqual(await terms(),[one([2,2])],'picture undo covers the editing session');
      await replace('V(1, 2)');await tool('−');assert(await formulaFocused());
      await touch(await point([1,1]));assert.equal(await draftFormula(),'V(1, 2) − V(1, 1)');
      await tool('M( )');assert(!await formulaFocused());assert.equal(await draftFormula(),'V(1, 2) − V(1, 1) + M()');
      await touch(await point([-1,3]));assert.equal(await draftFormula(),'V(1, 2) − V(1, 1) + M(−1, 3)');
      await tool('+');assert(!await formulaFocused());await touch(await point([0,0]));
      assert.match(await draftFormula(),/ \+ V\(0, 0\)$/);
      await keypress('Escape','Escape',27);assert.deepEqual(await tools(),[]);
      await click(await point([2,2]));
      assert.equal(await draftFormula(),'V(2, 2) − V(1, 1) + M(−1, 3) + V(0, 0)');
      await replace('V(2, 2)');await enter();await click(writeM);assert.deepEqual(await terms(),six);
      await click(field);await click(menu);assert.deepEqual(await tools(),[]);await click(menu);
      await click(await point([2,2]));assert.deepEqual(await terms(),six);
      console.log('A2 values, pointer, touch, undo, drafts, selection, and JSON passed');
      await click('@.workspace-card-option:nth-child(2) label');assert.equal((await terms())[1].on,false,'the name ticks its box');
      await click('@.workspace-card-option:nth-child(2) label');assert.deepEqual(await terms(),six);
      await touch(await rect(row(2))); await delay(150);
      await marks(await terms(),1);
      await touch(await rect(row(3))); await delay(150);
      await marks((await terms()).filter((t,i)=>i!==1),1);
      await click(all);
      await hover('#slice-viewport');
      assert.deepEqual(await terms(),six);
      console.log('Signed term marks, bounds, hover, undo and persistent touch passed');
      const viewport=(width,height)=>metrics(width,height,1);
      await viewport(390,740);
      await click(menu);
      assert(await read(()=>{const box=ui().querySelector('.workspace-young-display-options-controls');return box.scrollWidth<=box.clientWidth&&document.documentElement.scrollWidth<=390;}));
      await click(menu);
      const at=await rect('#slice-viewport');
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...at,id:0}]});
      for(let i=1;i<=8;i++) { await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:at.x,y:at.y-20*i,id:0}]}); await delay(16); }
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await waitFor(()=>read(()=>scrollY>50),5000,'one finger scrolls the page over a flat picture');
      assert.deepEqual(await terms(),six);await read(()=>scrollTo(0,0));
      await viewport(1440,1000);
      await read(()=>{window.first=view; window.a2=asset;});
      await read(()=>openCharacter('G2',[1,1]));await ready();
      await bound(6);await slider('#box-radius-slider',12);await slider('#screen-zoom',0.88);
      assert.equal((await terms()).length,12);
      assert.equal((await entries()).reduce((s,e)=>s+e.value,0),64);
      await shot('G2-V11');
      await read(()=>openCharacter('A3',[1,1,1]));await ready();
      await watch();
      const projected=(await picks()).length;
      const boxes=await read(()=>[...ui().querySelectorAll('[data-scene-asset="'+key(lattice())+'"]')].map(c=>c.ariaLabel));
      assert.equal(boxes.length,2);
      assert(boxes[0].endsWith(': Projection')&&boxes[1].endsWith(': 2D slice'));
      await read(()=>{for(const box of ui().querySelectorAll('[data-scene-asset="'+key(lattice())+'"]'))box.click();});
      await settle();
      const planePicks=await picks();
      assert(planePicks.length>0&&planePicks.length<projected&&planePicks.every(p=>Math.abs(p.ambient[2])<=0.05),'A3 slice has only points on the plane');
      await read(()=>{for(const box of ui().querySelectorAll('[data-scene-asset="'+key(lattice())+'"]'))box.click();});
      assert.equal((await terms()).length,24);
      const seen=new Set();
      for(const depth of [-0.58,0.58]) {
        await slider('#move-slice',depth);
        const layer=await entries();
        assert(layer.length>0,'nonempty A3 layer at '+depth);
        const plane=await read(()=>editor().objectIO('geometry').picks.filter(p=>p.objectId===key(lattice())).map(p=>p.ambient));
        const inPlane=await read((dots,depth)=>{
          const basis=MathWorkspaceSlicing.math('lie-matrix',{lie:lie('A3'),basis:'fundamental-weights'});
          return terms().filter(t=> {
            const v=basis.map(row=>row.reduce((s,x,i)=>s+x*t.weight[i],0));
            return Math.abs(v[2]-depth)<=0.05&&dots.some(d=>d.every((x,j)=>Math.abs(x-v[j])<1e-6));
          });
        },plane,depth);
        await marks(inPlane);
        await basisLabels('omega',3);
        assert(await read(()=>new Set([...ui().querySelectorAll('.slice-canvas-label')].map(e=>[e.style.left,e.style.top].join())).size===3),
          'coincident projections have distinct label positions');
        for(const e of layer) {
          assert(Math.abs(e.ambient[2]-depth)<=0.05,'only in-plane multiplicities');
          assert(!seen.has(String(e.weight)));seen.add(String(e.weight));
        }
        await shot('A3-V111-'+(depth<0?'lower':'upper'));
      }
      const before=await terms(), basis=await read(()=>frame().data.basis);
      const hit=(await entries())[0], {x,y}=await point(hit.weight);
      await mouse(client,'mousePressed',x,y,1);await mouse(client,'mouseMoved',x+60,y+30,1);
      await mouse(client,'mouseReleased',x+60,y+30,0);await settle();
      assert.deepEqual(await terms(),before);assert.notDeepEqual(await read(()=>frame().data.basis),basis);
      await read(()=>openCharacter('D4',[1,0,0,0]));await ready();
      assert.equal(await readNote(),'Too many weights: only this slice is drawn.');
      assert.deepEqual((await entries()).map(e=>e.value),[1,1,1,1]);
      await read(()=>openCharacter('E8',window.adjoint));await ready();
      assert.equal(await readNote(),limit);assert.equal((await entries()).length,0);
      await bound(1.5);await slider('#screen-zoom',2.4);
      assert.equal(await readNote(),'');
      const adjoint=await entries();
      assert.equal(adjoint.find(e=>e.weight.every(x=>!x)).value,8);
      assert(adjoint.some(e=>e.value===1));
      await shot('E8-adjoint');
      await read(()=>openCharacter('A0',[]));await ready();
      assert.equal((await picks()).length,1);
      assert.deepEqual((await entries()).map(e=>e.weight),[[]]);
      for (const t of ['B1','C1','A1']) {
        await read(t=>openCharacter(t,[2]),t);await ready();
        assert(!await read(()=>ui().querySelector('[data-scene-asset^="weyl:"][data-helper-lie="'+lattice().data.lie+'"]')!==null));
        await watch();await slider('#screen-zoom',1.25);
        await basisLabels('omega',1);
        assert.equal(await draftFormula(),'V(2)');
        assert.deepEqual((await entries()).map(e=>e.weight[0]).sort((a,b)=>a-b),[-2,0,2]);
        const line=await picks();
        assert(line.length>=5&&line.every(p=>p.ambient.length===2&&p.ambient[1]===0),t+' lattice is a line');
        assert((await entries()).every(e=>line.some(p=>Math.abs(p.ambient[0]-e.ambient[0])<1e-8)));
      }
      await replace('v(12)');await enter();await click(writeV);
      assert.deepEqual(await terms(),[{module:'V',weight:[12],coefficient:1,on:true,dimension:13}]);
      await read(()=>{
        const parent=saved(lattice().data.lie);
        api.updateObjectAsset(parent,{data:lie('A3')});
      });
      assert.deepEqual(await terms(),[]);
      assert.equal(await read(()=>saved(key(asset)).data.ambientDimension),3);
      console.log('390 px toolbar, G2, A3 layers and drag, E8, A1 and rank change passed');
      // An unrelated Modify does not intercept clicks on A2.
      await read(()=>{
        window.asset=saved(key(a2));
        window.view=panels.open('geometry-view',key(asset),'main',{newInstance:true});
        api.selectCanvasTab(view.id);
      });
      await ready();
      await watch();
      const bounds=()=>read(()=>editor().objectIO('view').layers.filter(([k])=>view.computation.refs.nodes.includes(k)&&['character','lattice'].includes(k.split(':')[0])).map(([,v])=>v.data.latticeBoundRadius));
      assert.deepEqual(await bounds(),[4,4]);
      assert.equal(await layerSize(),4);
      await read(()=>panels.move(panels.find('character-input',key(asset)),'hidden'));await settle();
      await click(await point([1,1]));
      assert.equal(await readNote(),'χ = V(1, 1)');
      assert.equal(await read(()=>saved(key(asset)).data.expression),'V(1, 1)');
      assert.equal(await read(()=>panels.find('character-input',key(asset)).location),'hidden');
      await read(()=>{window.panel=panels.open('character-input',key(asset),'side');});await settle();
      await click(await point([-1,3]));
      assert.match(await readNote(),/lies in the orbit/);
      const setLie=async t=>{await read(t=>api.updateObjectAsset(saved(lattice().data.lie),{data:lie(t)}),t);await ready();};
      await setLie('B2');assert.equal(await readNote(),'');
      await setLie('A2');
      await replace('M()');await click(await point([1,1]));await enter();
      assert.deepEqual(await terms(),[one([1,1])]);
      assert.equal(await read(()=>first.propertyRenderer.editor.objectIO('result').objects[0].slice.entries.find(e=>e.weight.join()==='1,1').value),1);
      assert(await read(()=>panel.controls.querySelector('.workspace-card-option').checkVisibility()));
      await settle();await hover(row(1));await marks([one([1,1])],0);
      assert(await read(()=>first.propertyRenderer.editor.shadow.getElementById('slice-viewport').getContext('2d').ink
        .some(a=>a.color==='#1f5f9c'&&a.width===3)),'the other open picture highlights the same term');
      await read(()=>scrollTo(0,0));await settle();
      await read(()=>{
        const lattice=api.createObjectAsset('lattice',{data:{ambientDimension:2}});
        view.computation.refs.nodes.push(key(lattice));panels.refresh();
      });
      await settle();await bound(3.75);
      assert.deepEqual(await bounds(),[3.75,3.75,3.75]);
      assert.equal(await read(()=>first.propertyRenderer.editor.objectIO('view').layers.find(([k])=>k===key(asset))[1].data.latticeBoundRadius),6);
      await read(()=>{
        window.display=panels.open('slicing-display','','side');display.viewSelect.value=view.id;
        display.viewSelect.dispatchEvent(new Event('change',{bubbles:true}));
      });
      await settle();
      await read(()=>{
        const host=display.propertyRenderer.editor.inspectorShadow;
        const select=host.getElementById('object-select');select.value=key(asset);select.dispatchEvent(new Event('change',{bubbles:true}));
        host.querySelector('[data-lattice-bound-shape="box"]').click();
      });
      await settle();
      assert.equal(await read(()=>editor().objectIO('view').layers.find(([k])=>k===key(asset))[1].data.latticeBoundShape),'box');
      await read(()=>{
        window.view=panels.open('geometry-view',key(api.createObjectAsset('point',{data:{ambientDimension:2}})),'main',{newInstance:true});
        api.selectCanvasTab(view.id);
      });
      await ready();
      assert(await read(()=>!ui().querySelector('[data-scene-control-group="character"]')),'no Character toolbar on other views');
      assert(await read(()=>ui().querySelector('[aria-label="Point bound"]').parentElement.hidden),'no point bound on a point view');
      console.log('Shared Character, independent view options and per-object point bounds passed');

      for(const kind of ['weight','root',null]) {
        await read(kind=>{
          const data=kind?{ambientDimension:2,basisMode:'dynkin',dynkinLatticeKind:kind,lie:saved(saved(key(a2)).data.lattice).data.lie}:{ambientDimension:2};
          const lattice=api.createObjectAsset('lattice',{data});
          window.view=panels.open('geometry-view',key(lattice),'main',{newInstance:true});
          api.selectCanvasTab(view.id);
        },kind);
        await ready();await defaults(!!kind);await watch();await slider('#screen-zoom',1.25);
        if(kind) {
          await basisLabels(kind==='weight'?'omega':'alpha');
          await shot('lattice-'+kind+'-projection');
          await click(menu);
          const own=await read(()=>'[data-scene-asset="'+view.computation.refs.asset+'"]');
          await click(own);await basisLabels('',0);
          await click(own);await basisLabels(kind==='weight'?'omega':'alpha');
          await click(menu);
        }
        if(kind) await shot('basis-'+kind);
        await click(menu);await shot('lattice-'+(kind||'plain'));await click(menu);
      }
      console.log('Character and lattice basis arrows, labels and frame defaults passed');
      await read(async backup=>{
        await panels.importText('workspace',backup);
        window.view=[...panels.panels.values()].find(p=>p.definition.geometryView);
        window.asset=saved(view.computation.refs.asset);
        window.panel=[...panels.panels.values()].find(p=>p.definition.input==='character');
      },backup);
      await ready();assert.equal(await layerSize(),2,'Point size survives workspace reload');
      await checkW(2);
      assert.equal(await read(()=>ui().querySelector('[data-choice="wallsThrough"][aria-pressed="true"]').value),'−ρ');
      assert.deepEqual(await terms(),expansion);
      await watch();await slider('#screen-zoom',0.4);await basisLabels('',0);
      await slider('#screen-zoom',1);await basisLabels('omega');
      const [old,oldLie,other,second]=await read(()=>{
        const other=api.createObjectAsset('character'), second=api.createObjectAsset('lie',{data:lie('B2')});
        return [key(lattice()),lattice().data.lie,other,key(second)];
      });
      assert.equal(other.data.lattice,old,'two characters share a default Λ');
      const chooseLie=async k=>{
        await read(k=>{
          const selector=panel.controls.querySelector('select[data-object-reference="lie"]');
          selector.value=k;selector.dispatchEvent(new Event('change',{bubbles:true}));
        },k);
        await ready();
        assert(await read(k=>lattice().data.lie===k&&view.computation.refs.nodes.includes(key(lattice())),k));
      };
      await chooseLie(second);
      await checkW(2);
      const rows=()=>read(()=>[...ui().querySelector('.workspace-scene-rows').children].map(group=>
        [group.ariaLabel.replace(/^.* · /,''),...[...group.querySelectorAll('[data-scene-asset]')].map(c=>c.ariaLabel.replace(/[₀-₉]/g,'')+(c.checked?' on':''))]));
      const own=['B2','χ on','Lattice on','Roots','Chambers on'], others=['A2','χ','Lattice','Roots','Chambers'];
      const pointAsset=await read(()=>api.createObjectAsset('point',{data:{ambientDimension:2}}));await settle();
      assert.deepEqual(await rows(),[others,own,['Objects','p']],'one row per object under each Lie type');
      const nextLattice=await read(()=>key(lattice()));
      assert.notEqual(nextLattice,old);
      assert(await read(k=>!!saved(k),old),'the second character still uses the first Λ');
      const remove=async ref=>read(async ref=>{
        const refs=[{kind:ref.kind,id:ref.id}], plan=await api.assetRequest('plan-delete',{refs});
        api.applyAssetSnapshot(await api.assetRequest('commit-delete',{refs,revision:plan.revision}));
      },ref);
      await remove(pointAsset);await remove(other);await settle();
      assert.deepEqual(await rows(),[own]);
      assert(await read((a,g)=>!saved(a)&&!saved(g),old,oldLie),'unused Λ and its Lie type are collected');
      await read(k=>api.updateObjectAsset(saved(k),{data:lie('A2')}),second);await ready();
      assert.equal(await sum(),'χ = V(1, 2)');
      assert.equal((await picks()).length,85);
      assert.deepEqual(await rows(),[['A2',...own.slice(1)]],'the row follows an edited Lie type');
      await read(k=>api.updateObjectAsset(saved(k),{data:lie('A3')}),second);await ready();
      assert.deepEqual(await terms(),[]);
      assert.equal(await sum(),'χ = V(1, 2)');
      assert.match(await readNote(),/A3 needs 3 numbers/);
      await read(k=>api.updateObjectAsset(saved(k),{data:lie('A2')}),second);await ready();
      assert.deepEqual(await terms(),expansion);
      await read(k=>api.updateObjectAsset(saved(k),{data:lie('A3')}),second);await ready();
      await checkW(3);
      assert.deepEqual(await read(()=>[lattice(),saved(key(asset)),frame()].map(a=>a.data.ambientDimension)),[3,3,3]);
      await click(menu);await toggle('weyl');
      const custom=await read(()=>api.createObjectAsset('weyl',{data:{lie:lattice().data.lie,ambientDimension:3}}));
      assert.equal(await read(()=>ui().querySelectorAll('[data-scene-asset^="weyl:"][data-layer-control="visibleSlice"]').length),2,'a user-made helper has its own row');
      await toggle('weyl');await click(menu);
      assert((await ws()).some(a=>a.id===custom.id));await checkW(3);
      await replace('V(1,2)');await enter();assert.match(await message(),/A3 needs .* in V/);
      assert.deepEqual(await terms(),[]);
      await replace('2*v(1,0,1)');await enter();await click(writeV);
      assert.deepEqual(await terms(),[{module:'V',weight:[1,0,1],coefficient:2,on:true,dimension:15}]);
      assert.equal(await read(()=>key(lattice())),nextLattice);
      await read(()=>api.updateObjectAsset(lattice(),{data:{...lattice().data,dynkinLatticeKind:'root'}}));
      await settle();
      assert.match(await read(()=>panel.message.textContent),/weight lattice/);
      console.log('Shared default, cleanup, Lie changes, rank propagation and invalid lattice passed');
      for (const t of ['A2','B3','C3','D4','G2','F4','E6']) assert(await read(wallChecks,t,false));
      assert(await read(wallChecks,'B3',true));
      console.log('Shifted walls, off-origin slice, A2 starts and signs passed');
      await read(async backup=>{
        await panels.importText('workspace',backup);
        window.view=[...panels.panels.values()].find(p=>p.definition.geometryView);
        window.asset=saved(view.computation.refs.asset);
        api.updateObjectAsset(asset,{data:{...asset.data,expression:'V(1, 1)',basis:'V',shown:{}}});
        window.secondKey=key(api.createObjectAsset('character'));
      },backup);
      await ready();await watch();await click(menu);
      const values=await entries();
      const helper=kind=>'[data-scene-asset^="'+kind+':"][data-helper-lie]';
      const choose=(field,value)=>click('[data-choice="'+field+'"][value="'+value+'"]');
      const rootsCount=()=>read(()=>editor().objectIO('geometry').picks.filter(p=>p.objectId.startsWith('roots:')).length);
      await choose('dynkinLatticeKind','root');
      assert.deepEqual(await entries(),values);
      assert.equal(await read(()=>lattice().data.dynkinLatticeKind),'weight');
      assert.equal(await read(()=>+ui().querySelector('[aria-label="Point size"]').value),2);
      await choose('dynkinLatticeKind','weight');
      await click(helper('roots'));assert.equal(await rootsCount(),6);
      await choose('rootSignMode','positive');assert.equal(await rootsCount(),3);
      await choose('rootSignMode','simple');assert.equal(await rootsCount(),2);
      await choose('rootSignMode','all');assert.equal(await rootsCount(),6);
      await choose('weightMode','dots');
      assert.deepEqual(await entries(),values);
      assert(await read(()=>canvas().getContext('2d').ink.some(c=>c.fill==='#1f5f9c'&&c.radius===5.8)));
      assert(await read(()=>canvas().getContext('2d').ink.filter(c=>c.fill==='#a64f6f'&&c.radius>5.8).length===6),'six roots surround coincident dots');
      await shot('A2-dots-roots');
      await click(await read(()=>'[data-scene-asset="'+secondKey+'"]'));
      const modes=()=>read(()=>[...ui().querySelectorAll('[data-choice="weightMode"][aria-pressed="true"]')].map(b=>b.value));
      assert.deepEqual(await modes(),['dots','numbers']);
      await click(menu);
      await read(()=>{
        const original=panels.find('character-input',key(asset));
        panels.move(original,'hidden');
        window.panel=panels.open('character-input',secondKey,'side');
      });await settle();
      const firstTerms=await terms();
      await replace('M()');await click(await point([-1,1]));await enter();
      assert.deepEqual(await read(()=>terms(secondKey)),[one([-1,1])]);
      assert.deepEqual(await terms(),firstTerms,'coincident weights update only the open χ');
      await read(()=>{
        panel.node.classList.add('is-pinned');
        panels.open('character-input',key(asset),'side');
      });await settle();
      await replace('M(0,0) + 2*');await click(await point([1,1]));await enter();
      assert.equal(await draftFormula(),'M(0,0) + 2⊗V(1, 1)');
      assert.deepEqual(await terms(),firstTerms,'the active formula wins when both Modify panels are open');
      await read(async()=>{
        const id=view.id;
        await panels.importText('workspace',panels.exportText('workspace'));
        window.view=panels.panels.get(id);api.selectCanvasTab(id);
      });
      await ready();assert.deepEqual(await modes(),['dots','numbers']);
      await read(()=>{const v=editor().objectIO('view'),l=v.layers.find(([k])=>k===secondKey)[1];
        l.visibleSlice=l.visibleProjection=false;editor().objectIO('view',v);});
      await click(menu);await click(await read(()=>'[data-scene-asset="'+secondKey+'"]'));
      assert(await read(()=>editor().objectIO('view').layers.find(([k])=>k===secondKey)[1].visibleSlice),'one tick restores a hidden 2D layer');
      await read(async()=>{
        await MathWorkspaceLoader.ensure(['young']);
        window.view=panels.open('young-view',key(api.createObjectAsset('young',{data:{partition:'3,2'}})),'main');
        api.selectCanvasTab(view.id);
      });
      await settle();
      const young=()=>read(()=>[ui().querySelector('#yd-canvas').getBoundingClientRect().height,view.node.offsetHeight]);
      const closed=await young();assert(!await shown('.workspace-young-display-options-controls'));
      await click(menu);await settle();const open=await young();
      assert(open[0]===closed[0]&&open[1]>closed[1]&&await shown('#showhooks'));
      await click(menu);await settle();assert.deepEqual(await young(),closed);
      await read(()=>openCharacter('A2',[1,2]));await ready();
      await change(1,3);await click(row(2));
      const source=await terms(), partial=await entries();
      const characters=()=>read(()=>api.localAssetSnapshot().assets.filter(a=>a.kind==='character'));
      const beforeNew=await characters();
      await click(saveNew);
      const added=(await characters()).filter(a=>!beforeNew.some(b=>a.id===b.id));
      assert.equal(added.length,1);
      assert.deepEqual(await read(a=>terms(key(a)),added[0]),expansion.filter((_,i)=>i!==1).map((t,i)=>i?t:{...t,coefficient:3}));
      assert.equal(added[0].data.lattice,await read(()=>key(lattice())));
      assert.equal(await read(a=>panels.find('character-input',key(a))?.location,added[0]),'side');
      assert.deepEqual(await terms(),source);
      assert.deepEqual(await entries(),partial);
      console.log('Default variants, root rings, per-character dots, backup, old 2D layers and Young options passed');
      await read(async backup=>{await panels.importText('workspace',backup);openCharacter();},backup);await ready();
      const press=label=>click('@button[aria-label="'+label+'"]');
      const selection=()=>read(()=>formula().value.slice(formula().selectionStart,formula().selectionEnd));
      const dims=()=>read(()=>Array.from(panel.controls.querySelectorAll('.workspace-card-option small'),s=>s.textContent));
      const inText=async offset=>read(offset=>{
        const el=formula(), style=getComputedStyle(el), r=el.getBoundingClientRect();
        const ctx=document.createElement('canvas').getContext('2d');
        ctx.font=style.font;
        const width=n=>ctx.measureText(el.value.slice(0,n)).width;
        return {x:r.x+el.clientLeft+parseFloat(style.paddingLeft)+(width(offset)+width(offset+1))/2-el.scrollLeft,y:r.y+r.height/2};
      },offset);
      await replace('V(1,0)^12');await enter();
      assert.equal(await draftFormula(),'V(1,0)¹²');
      await click(field);
      assert.equal(await draftFormula(),'V(1,0)^12');
      const digits=await inText(7);
      await click(digits);await click(digits,false,2);
      assert.equal(await selection(),'12');
      await type('2');await click(writeV);
      assert(!await formulaFocused());
      assert.equal(await draftFormula(),'V(1,0)²','blur inside Modify renders superscripts');
      const both='V(1,0) + V(0,1)';
      for(const [op,expected] of [['Sⁿ','S^2('+both+')'],['⊗ⁿ','('+both+')^2'],['+',both+' + ']]) {
        await replace(both);await enter();
        await click(await inText(both.indexOf('+')));
        assert.equal(await selection(),both);
        await press(op);
        assert.equal(await draftFormula(),expected);
        await keypress('Escape','Escape',27);
      }
      for(const token of ['⊗','+']) {
        await replace('V(4, 1)');await press('Sⁿ');
        assert.equal(await selection(),'2');
        await press(token);
        assert.equal(await draftFormula(),'S^2(V(4, 1)) '+token+' ');
        await keypress('Escape','Escape',27);
      }
      await replace('V(0,0) * V(0,0)');await enter();
      await click(await inText(12));
      assert.equal(await selection(),'V(0,0)');
      assert.equal(await read(()=>formula().selectionStart),9);
      await click(await point([1,0]));await enter();
      assert.equal(await draftFormula(),'V(0,0) ⊗ V(1, 0)');
      await click(await inText(2));
      assert.equal(await selection(),'V(0,0)');
      await click(await point([0,1]));await enter();
      assert.equal(await draftFormula(),'V(0, 1) ⊗ V(1, 0)');
      await replace('V(1, 0)');await enter();await click(field);
      await press('⊗ⁿ');
      assert.equal(await draftFormula(),'V(1, 0)^2');
      assert.equal(await selection(),'2');
      assert.deepEqual(await dims(),['dim 6','dim 3']);
      await panelShot('square-buttons');
      const asked=()=>read(()=>editor().objectIO('asked',{id:key(asset)})??null);
      const count=async()=>{await click(menu);await click('[data-layer-control="count"]');await click(menu);};
      const ask=async weight=>{
        const expression=()=>read(()=>saved(key(asset)).data.expression), before=await expression();
        await click(await point(weight));
        assert.deepEqual(await asked(),weight);
        assert.equal(await expression(),before,'with Count ticked a click does not edit');
      };
      await shot('paths-before');
      await client.send('Input.dispatchMouseEvent',{type:'mouseMoved',...await point([-2,2])});
      await delay(540);
      assert.equal(await asked(),null,'resting on a weight does nothing');
      await count();
      await ask([-1,0]);
      assert(!await read(()=>Object.hasOwn(saved(key(asset)).data,'asked')));
      await shot('paths-after');
      await replace('S^2(V(1, 0))');await enter();
      assert.equal(await asked(),null);
      await ask([-1,0]);
      await shot('symmetric-filling');
      await replace('Λ^2(V(1, 0))');await enter();
      assert.equal(await asked(),null);
      await ask([-1,0]);
      await shot('exterior-filling');
      await ask([-2,2]);
      await shot('exterior-zero');
      await replace('V(1, 0)');await enter();
      assert.equal(await asked(),null);
      await click(field);await press('⊗ⁿ');
      await shot('straight-arrows');
      await type('3');await press('Sⁿ');
      assert.equal(await draftFormula(),'S^3(V(1, 0))');
      assert.equal(await selection(),'3');
      await press('Λⁿ');assert.equal(await draftFormula(),'Λ^3(V(1, 0))');
      await type('2');await enter();
      assert.equal(await draftFormula(),'Λ²(V(1, 0))');
      await click(field);await press('S_λ');await enter();
      const diagrams=()=>read(()=>saved(key(asset)).data.diagrams);
      const [id]=await diagrams();
      const diagramRows=()=>read(k=>saved(k).data.rows,id);
      assert.deepEqual(await diagramRows(),[]);
      assert.equal(await read(()=>saved(key(asset)).data.expression),'S_{0}(V(1, 0))');
      assert.deepEqual(await dims(),['dim 1']);
      await read(id=>{
        window.youngPanel=panels.open('young-view',id,'main');
        MathWorkspaceTutorialAPI.showSplit(view,youngPanel);
      },id);
      await ready();
      const box=async(row,col)=>click(await read((row,col)=>{
        const shadow=youngPanel.propertyRenderer.editor.shadow, c=shadow.getElementById('yd-canvas');
        c.scrollIntoView({block:'nearest'});
        const r=c.getBoundingClientRect();
        return {x:r.left+r.width*(col-.5)/shadow.getElementById('grid-cols').value,
          y:r.top+r.height*(row-.5)/shadow.getElementById('grid-rows').value};
      },row,col));
      await ask([0,0]);
      await mode('dots');
      assert.deepEqual(await asked(),[0,0],'a display option preserves the explanation');
      await mode('numbers');
      await box(1,1);
      assert.deepEqual(await diagramRows(),[1]);
      assert.equal(await asked(),null);
      await box(1,2);await box(2,1);
      assert.deepEqual(await diagramRows(),[2,1]);
      await read(id=>{
        const editor=view.propertyRenderer.editor;
        api.updateObjectAsset(saved(id),{data:{rows:[2]}});
        editor.objectIO('asked',{id:key(asset),weight:[1,0]});
      },id);
      await settle();
      assert.deepEqual(await asked(),[1,0],'an explicit question after updating survives redraw');
      await box(2,1);
      assert.equal(await asked(),null);
      await read(()=>{api.selectCanvasTab(view.id);api.setSplitView(false);});
      await ready();
      assert.deepEqual(await dims(),['dim 8']);
      await ask([0,0]); await shot('two-fillings');
      await touch(await point([1,1]));
      assert.deepEqual(await asked(),[1,1]);
      assert.equal(await draftFormula(),'S_λ(V(1, 0))','with Count ticked a tap does not edit');
      await ask([0,0]);
      await read(k=>{api.updateObjectAsset(saved(k),{name:'ν'});},id);
      await settle();assert.equal(await draftFormula(),'S_ν(V(1, 0))');
      assert.deepEqual(await asked(),[0,0]);
      await count();
      await click(await point([2,0]));
      assert(!await asked());
      assert.equal(await draftFormula(),'S_ν(V(2, 0))');
      assert.deepEqual(await dims(),['dim 35','dim 27','dim 8']);
      await panelShot('diagram-terms');
      await click(writeM);assert.deepEqual(await dims(),[]);
      await click(writeV);assert.equal(await draftFormula(),'S_ν(V(2, 0))');
      await read(k=>{api.updateObjectAsset(saved(k),{data:{rows:[2]}});},id);
      await settle();assert.deepEqual(await dims(),['dim 15','dim 6']);
      const exportedDiagram=await read(()=>panels.exportText(key(asset)));
      await read(text=>panels.importText(key(asset),text),exportedDiagram);await ready();
      assert.notEqual((await diagrams())[0],id);
      assert.deepEqual(await dims(),['dim 15','dim 6']);
      await click(field);await press('⊗ⁿ');await enter();
      assert.equal(await draftFormula(),'V(2, 0)²');
      assert.deepEqual(await diagrams(),[]);
      const data={dragOperationsMask:1,items:[{mimeType:'application/x-math-workspace-asset',data:JSON.stringify({kind:'young',id:id.split(':')[1]})}]};
      const pos=await rect(field);
      for(const type of ['dragEnter','dragOver','drop']) await client.send('Input.dispatchDragEvent',{type,...pos,data});
      await settle();assert.deepEqual(await diagrams(),[id]);
      assert.equal(await draftFormula(),'S_ν(V(2, 0))');
      await enter();
      const sideInputs=()=>read(()=>[...panels.panels.values()].filter(p=>p.location==='side'&&p.definition.input).map(p=>p.assetKey));
      const chiKey=await read(()=>key(asset));
      await press('Create Diagram');
      assert.notEqual((await diagrams())[0],id);
      assert.deepEqual(await sideInputs(),[chiKey]);
      await press('Edit Diagram');
      assert.deepEqual(await sideInputs(),[chiKey,...await diagrams()],'Edit keeps the character above its diagram');
      await read(()=>{panels.open('character-input',key(asset),'side');});
      const previousLieKey=await read(()=>lattice().data.lie);
      await press('Create Lie type');
      assert.notEqual(await read(()=>lattice().data.lie),previousLieKey);
      assert.deepEqual(await sideInputs(),[chiKey]);
      const usePage=async(selector,label)=>click(await read((s,label)=>{
        const el=[...document.querySelectorAll(s)].find(n=>n.checkVisibility()&&(!label||n.textContent===label));
        el.scrollIntoView({block:'nearest'});
        const r=el.getBoundingClientRect();
        return {x:r.x+r.width/2,y:r.y+r.height/2};
      },selector,label));
      const createYoung=async()=>{
        await usePage('[data-workspace-add-tab]');
        await usePage('#workspace-assets-context-menu button','New object…');
        await usePage('[data-create-group] [data-create-kind="young"]');
        return read(()=>key(api.localAssetSnapshot().assets.filter(a=>a.kind==='young').at(-1)));
      };
      const countYoung=()=>read(()=>api.localAssetSnapshot().assets.filter(a=>a.kind==='young').length);
      const oldCount=await countYoung();
      await createYoung();
      assert.equal(await countYoung(),oldCount+1);
      assert.deepEqual(await sideInputs(),[chiKey]);
      const card=await read(()=>'[data-object-panel="'+panel.id+'"] ');
      await usePage(card+'.card-pin-btn');
      const otherKey=await createYoung();
      assert.deepEqual(await sideInputs(),[chiKey,otherKey],'pinned Modify remains alongside the new Modify');
      await usePage(card+'[data-workspace-card-action="hide"]');
      await usePage('[data-panel-type="young-input"] [data-workspace-card-action="hide"]');
      assert.deepEqual(await sideInputs(),[]);
      const newKey=await createYoung();
      assert.deepEqual(await sideInputs(),[newKey],'the new Modify opens when none is open');
      console.log('Expression buttons, exponent edits, diagram references, dimensions, drag and import passed');
      assert.deepEqual(errors,[]);
      console.log('Character UI tests passed');
    } catch (e) {
      console.error(errors.slice(0,3));
      console.error(await read(()=>({status:window.view?.computation.status,message:window.view?.message.textContent,panel:window.panel?.controls.innerText,terms:window.asset&&terms().slice(0,6)})));
      await shot('failure'); throw e;
    }
  } finally { if(session) await stopBrowser(session.browser,session.profile); server.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});

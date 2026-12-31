'use strict';
const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm");
const slicing=require("./math_workspace_slicing.js"), objects=require("./math_workspace_objects.js");
const source=fs.readFileSync(__dirname+"/math_workspace/sources/js/higher_dimensional_slice_explorer.js","utf8");
function loadEngine(code) {
  return vm.runInNewContext(code.slice(0,code.indexOf('  window.SiteImportExportPageAdapter ='))+
    'return {weylRootSystem,weylElementFromWord,makeFiniteWeylKlCalculator,formatSoergelKlPolynomial,character:typeof characterMath==="function"&&characterMath}; })();',
    {performance,document:{getElementById:()=>({hasAttribute:()=>true})}});
}
const engine=loadEngine(source),math=engine.character;
for(const kernel of [engine,loadEngine(fs.readFileSync(__dirname+'/higher_dimensional_slice_explorer.js','utf8'))]) {
  const system=kernel.weylRootSystem('A',3),element=word=>kernel.weylElementFromWord(system,word);
  for(const [target,at,expected] of [
    [[2,1,3,2],[2],'v^3 + v'],[[1,2,3,2,1],[],'v^5 + v^3'],[[1,2,3,2,1],[1],'v^4 + v^2']
  ]) {
    const x=element(target),w=element(at),poly=kernel.makeFiniteWeylKlCalculator(system,x).polynomialFor(w);
    assert.equal(kernel.formatSoergelKlPolynomial(poly,w.length,x.length).plain,expected);
  }
}
console.log('PASS A3 KL coefficients in the workspace and standalone slice engines');
slicing.setKernel((action,args)=>structuredClone(math(args)));
const diagram={kind:'young',type:'partition',name:'λ',id:'d',data:{rows:[2,1]}};
const lattice={kind:'lattice',id:'w',data:{basisMode:'dynkin',dynkinLatticeKind:'weight',lie:'lie:g',ambientDimension:2}};
const lie={kind:'lie',type:'simple',id:'g',data:{family:'A',rank:2}};
const assets=[diagram,lattice,lie];
function character(expression,patch={}) {
  const tree=slicing.parseCharacter(expression,lie.data,assets);
  assert.notEqual(typeof tree,'string',String(tree));
  const data=slicing.normalize('character','character',{expression:tree.expression,diagrams:tree.diagrams,lattice:'lattice:w',ambientDimension:lie.data.rank,...patch});
  return {kind:'character',type:'character',id:'x',data};
}
const evaluate=(text,patch)=>slicing.characterTerms(character(text,patch),assets);

const parse=(text,rank=2)=>slicing.parseCharacter(text,{family:'A',rank},assets);
assert.equal(parse(' 0 ').expression,'');
assert.equal(parse(' -V( ) ',0).args[0].weight.length,0);
assert.deepEqual(parse('m(-1)',1).weight,[-1]);
assert.deepEqual(parse('V(1,2,3)',3).weight,[1,2,3]);
const tree=parse(' 2 * v ( 1, +2 ) − m(− 3, 4) + 10M(0, -1) ');
assert.equal(tree.expression,'2 ⊗ v ( 1, +2 ) − m(− 3, 4) + 10M(0, −1)');
assert.deepEqual(tree.args.map(x=>x.c),[2,-1,10]);
assert.deepEqual(tree.args[1].args[0].weight,[-3,4]);
assert.equal(parse('  S^3(V(1,0))  *  S3(V(0,1))').expression,'S³(V(1,0)) ⊗ S³(V(0,1))');
assert.equal(parse('Λ^12(V(1,0))').rows.length,12);
for(const text of ['V(1,0)^2','V(1,0)²']) assert.equal(parse(text).expression,'V(1,0)²');
assert.equal(slicing.editPowers('V(1,0)² ⊗ S¹²(V(1,0))'),'V(1,0)^2 ⊗ S^12(V(1,0))');
assert.equal(parse('S_ν(V(1,0))'),'No Young diagram ν.');
assert.equal(parse('V(0)'),'A2 needs 2 numbers in V( ).');
assert.match(parse('v(-1,1)'),/dominant/);
for(const text of ['-','00','2','*V(1,2)','V(1,2)+','V(1,2)M(0,0)','V(1,2)--V(1,1)','V(,2)',
  'V(1, 2','2.1M(0,0)','M(1 2,3)','m(1e1,1)','M(0x10,0)','M(0,1.0)','V(1,1)xyz',
  '9007199254740992V(1,2)','M(0,9007199254740992)','S_','S0(V(1,0))','Λ13(V(1,0))','V(1,0)^',
  'V(1,0)^2^3','V(1,0)^⊗2','V(0,1)^0','V(0,1)^13','S^','V(1,2) * ','(V(1,0)','V()'])
  assert.equal(typeof parse(text),'string',text);
const example='V(0,0) + 2 V(1,0) * (V(0,1) − V(0,0))^2';
const tensor=parse(example).args[1].args[0];
assert.equal(tensor.op,'⊗');
assert.equal(tensor.args[1].op,'⊗ⁿ');
assert.equal(tensor.args[1].args[0].args[0].op,'+');
assert.equal(example.slice(tensor.start,tensor.end),'V(1,0) * (V(0,1) − V(0,0))^2');

function check(text,expected,dimension) {
  const {terms,note}=evaluate(text);
  assert(!note,text+' '+note);
  assert.deepEqual(Object.fromEntries(terms.map(t=>[t.module+t.weight,t.coefficient])),expected,text);
  if(dimension===undefined) assert(terms.every(t=>!('dimension' in t)));
  else assert.equal(terms.reduce((s,t)=>s+t.coefficient*t.dimension,0),dimension,text);
  return terms;
}
const v='V(1,0)', square=v+'^2', cube=v+'^3';
check(v+' * '+v,{'V2,0':1,'V0,1':1},9);
assert.deepEqual(check(square,{'V2,0':1,'V0,1':1},9).map(t=>t.dimension),[6,3]);
check(cube,{'V3,0':1,'V1,1':2,'V0,0':1},27);
check('S²(V(1,0))',{'V2,0':1},6);
check('Λ²(V(1,0))',{'V0,1':1},3);
check('S3(V(1,0))',{'V3,0':1},10);
check('Λ3(V(1,0))',{'V0,0':1},1);
check('S_λ(V(1,0))',{'V1,1':1},8);
check('S_λ(V(2,0))',{'V4,1':1,'V2,2':1,'V1,1':1},70);
check('S²(V(2,0))',{'V4,0':1,'V0,2':1},21);
check('S²(V(1,1))',{'V2,2':1,'V1,1':1,'V0,0':1},36);
check('S_λ(V(1,1))',{'V4,1':1,'V1,4':1,'V2,2':2,'V3,0':1,'V0,3':1,'V1,1':3},168);
check('V(1,2)⊗V(1,0)',{'V2,2':1,'V0,3':1,'V1,1':1},45);
check('V(1,2)⊗V(1,1)',{'V2,3':1,'V0,4':1,'V3,1':1,'V1,2':2,'V2,0':1,'V0,1':1},120);
check('V(1,0)⊗M(0,0)',{'M1,0':1,'M-1,1':1,'M0,-1':1});
check('M(0,0)⊗V(1,0)',{'M1,0':1,'M-1,1':1,'M0,-1':1});
check('S2(V(1,0)+V(0,0))',{'V2,0':1,'V1,0':1,'V0,0':1},10);
check('V(1,0)+V(0,0)*V(0,1)',{'V1,0':1,'V0,1':1},6);
check('(V(1,0)+V(0,0))*V(0,1)',{'V1,1':1,'V0,0':1,'V0,1':1},12);
check('S12(V(1,0))',{'V12,0':1},91);
check('Λ12(V(1,0))',{},0);
assert.equal(evaluate('M(0,0)*M(1,2)').note,'A product of two Verma modules has infinitely many terms.');
for(const text of ['S2(M(1,2))','Λ²(M(1,2))','S_λ(M(1,2))','M(0,0)^2'])
  assert.equal(evaluate(text).note,'S and Λ need a finite sum of irreducibles.');
for(const text of ['9007199254740991V(1,0)+V(1,0)','S²(1000000000V(1,0))','V(999999999,0)*V(999999999,0)'])
  assert.equal(evaluate(text).note,'This expression is too large.');
const sample=character('S_λ(V(1,0))'), compute=()=>slicing.characterTerms(sample,assets);
assert.equal(sample.data.expression,'S_{0}(V(1,0))');
assert.deepEqual(sample.data.diagrams,['young:d']);
assert.equal(parse('S_λ(S_λ(V(1,0)))').diagrams.length,1);
diagram.name='ν';
assert.equal(slicing.characterText(sample.data,assets),'S_ν(V(1,0))');
for(const [rows,w,dim] of [[[2],'2,0',6],[[1,1],'0,1',3],[[3],'3,0',10],[[2,1],'1,1',8],[[1,1,1],'0,0',1],[[2,2],'0,2',6],[[3,1],'2,1',15],[[],'0,0',1]]) {
  diagram.data.rows=rows;
  assert.deepEqual(compute().terms.map(t=>[String(t.weight),t.dimension]),[[w,dim]]);
}
diagram.data.rows=[13];
assert.equal(compute().note,'This expression is too large.');
diagram.name='λ'; diagram.data.rows=[2,1];
lie.data.rank=3; sample.data=slicing.resize(sample,3);
assert.equal(compute().note,'A3 needs 3 numbers in V( ).');
assert.deepEqual(compute().terms,[]);
lie.data.rank=2; sample.data=slicing.resize(sample,2);
assert.equal(sample.data.expression,'S_{0}(V(1,0))');
assert.equal(compute().terms[0].dimension,8);
const toggled=character(square,{shown:{'V2,0':{on:false,coefficient:3}}});
assert.deepEqual(slicing.materialize(toggled,assets).data.terms[0],{module:'V',weight:[2,0],coefficient:1,dimension:6,on:false,shown:3});
assert.equal(evaluate(square).terms[0].on,true);
const verma=evaluate(square,{basis:'M'}).terms;
assert.equal(verma.length,12);
const expanded=verma.map(t=>(t.coefficient===1?'+':'-')+'M('+t.weight+')').join('');
assert.deepEqual(evaluate(expanded).terms,evaluate(square).terms);
assert.equal(evaluate(expanded,{basis:'M'}).inV,true);
assert.equal(evaluate('M(1,0)').inV,false);
console.log('PASS parser, A2 decompositions and dimensions, bounds, diagrams, rank, basis and shown');

function values(text,weights) {
  const {terms,note}=evaluate(text);
  assert(!note,note);
  const result=math({lie:lie.data,terms,weights});
  assert(!result.note,result.note);
  return Array.from(result.values);
}
for(const [expr,expected] of [[square,[2,1]],['S²('+v+')',[1,1]],['Λ²('+v+')',[1,0]]])
  assert.deepEqual(values(expr,[[-1,0],[-2,2]]),expected);
for(const [expr,expected] of [[cube,6],['S3('+v+')',1],['Λ3('+v+')',1],['S_λ('+v+')',2]])
  assert.deepEqual(values(expr,[[0,0]]),[expected]);
const grid=Array.from({length:169},(_,i)=>[i%13-6,Math.floor(i/13)-6]);
for(const rep of [v,'V(2,0)','V(1,1)']) {
  for(const n of [2,3]) {
    const total=values(rep+'^'+n,grid), s=values('S'+n+'('+rep+')',grid), e=values('Λ'+n+'('+rep+')',grid);
    const mixed=n===3?values('S_λ('+rep+')',grid):[];
    assert.deepEqual(total,s.map((a,i)=>a+e[i]+2*(mixed[i]||0)));
    assert.equal(total.reduce((a,b)=>a+b),evaluate(rep).terms[0].dimension**n);
  }
}
for(const [family,rank,rep,s,e,d] of [
  ['A',3,'V(1,0,0)',{'V2,0,0':1},{'V0,1,0':1},4],
  ['B',2,'V(0,1)',{'V0,2':1},{'V1,0':1,'V0,0':1},4],
  ['G2',2,'V(0,1)',{'V0,2':1,'V0,0':1},{'V1,0':1,'V0,1':1},7]
]) {
  lie.data={family,rank};
  check('S²('+rep+')',s,d*(d+1)/2);
  check('Λ²('+rep+')',e,d*(d-1)/2);
  check(rep+'^2',{...s,...e},d*d);
}
lie.data={family:'A',rank:2};
console.log('PASS weight multiplicities, square and cube identities, A3, B2, G2');

function paths(text,asked) {
  const {tree}=evaluate(text);
  const result=structuredClone(math({lie:lie.data,tree,asked}));
  assert(!result.note,result.note);
  return result;
}
const words=(text,w)=>paths(text,w).ways.map(path=>path.map(v=>v.letter).join(''));
for(const [expr,middle,corner] of [[square,['bc','cb'],['bb']],[v+'*'+v,['bc','cb'],['bb']],
  ['S²('+v+')',['bc'],['bb']],['Λ²('+v+')',['bc'],[]]]) {
  assert.deepEqual(words(expr,[-1,0]),middle);
  assert.deepEqual(words(expr,[-2,2]),corner);
}
assert.equal(paths('Λ²('+v+')',[-2,2]).repeat.letter,'b');
for(const [expr,expected] of [[cube,['abc','acb','bac','bca','cab','cba']],['S3('+v+')',['abc']],
  ['Λ3('+v+')',['abc']],['S_λ('+v+')',['abc','acb']]])
  assert.deepEqual(words(expr,[0,0]),expected);
assert.deepEqual(paths('S_λ('+v+')',[0,0]).boxes,[[0,0],[1,0],[0,1]]);
assert.equal(words('S_λ(V(2,0))',[2,2]).length,2);
assert.deepEqual(paths('V(1,2)*V(1,0)',[2,2]).ways[0].map(v=>v.weight),[[1,2],[1,0]]);
for(const expr of ['V(1,0)*M(0,0)','M(0,0)*V(1,0)']) {
  const point=[0,-1];
  assert(values(expr,[point])[0]>0);
  assert.equal(words(expr,point).length,values(expr,[point])[0]);
}
for(const expr of ['V(1,1)^2','V(1,1)^3','S²(V(1,1))','Λ²(V(1,1))','S_λ(V(1,1))','S³(V(1,1))','Λ³(V(1,1))']) {
  const dimensions=values(expr,grid);
  grid.forEach((point,i)=>{
    const fillings=words(expr,point);
    assert.equal(fillings.length,Math.min(12,dimensions[i]),expr+' at '+point);
    assert.equal(new Set(fillings).size,fillings.length,'equal weights have different letters');
  });
}
assert.equal(words('V(1,1)^2',[0,0]).length,10);
assert.equal(words('V(1,1)^3',[0,0]).length,12);
assert(values('V(1,1)^3',[[0,0]])[0]>12);
console.log('PASS tensor paths, fillings, repeated weights, mixed products and display cap');

// Check the renderer even on runners without Edge. Use actual A2 screen coordinates.
const paint=vm.runInNewContext(source.slice(0,source.indexOf('  window.SiteImportExportPageAdapter ='))+
  'Object.assign(state,{ambientDim:2,sliceDim:2,p:[0,0],frame:[[1,0],[0,1]]}); return drawWays; })();',
  {performance,document:{getElementById:()=>({hasAttribute:()=>true})},getComputedStyle:()=>({getPropertyValue:()=>'gray'})});
function picture(expression,asked,width=500) {
  const ink=[], line=[];
  const ctx={canvas:{width,height:370},save(){},restore(){},beginPath(){line.length=0;},moveTo(x,y){line.push([x,y]);},
    lineTo(x,y){line.push([x,y]);},closePath(){},fill(){ink.push({head:line[0],color:this.fillStyle});},
    stroke(){ink.push({segment:line.slice()});},strokeText(){},fillText(text,x,y){ink.push({text,x,y,color:this.fillStyle});},
    strokeRect(x,y,w,h){ink.push({box:[x,y,w,h]});},measureText(text){return {width:text.length*8};}};
  const view={centerX:width/2,centerY:185,ratio:1,scale:70,circle:q=>Math.hypot(q.x-width/2+70/Math.SQRT2,q.y-185+70/Math.sqrt(6))<1e-6?12:0};
  const data=slicing.materialize(character(expression),assets).data;
  const lattice={data:{dynkinType:'A',dynkinRank:2,basisRows:[[1/Math.SQRT2,1/Math.SQRT2],[-1/Math.sqrt(6),1/Math.sqrt(6)]]}};
  const entries=[{weight:asked,value:values(expression,[asked])[0]}];
  paint(ctx,view,{data,style:{asked},layer:{lattice,entries}});
  const text=ink.filter(a=>a.text);
  return {heads:ink.filter(a=>a.head),boxes:ink.filter(a=>a.box).map(a=>a.box),text,strings:text.map(a=>a.text)};
}
const middle=picture(square,[-1,0]);
assert.equal(middle.heads.length,4);
assert.equal(new Set(middle.heads.map(h=>h.color)).size,2);
for(const i of [1,3]) {
  const [x,y]=middle.heads[i].head;
  assert(Math.abs(Math.hypot(x-250+70/Math.SQRT2,y-185+70/Math.sqrt(6))-12)<1e-6,'tip at number rim');
}
assert.deepEqual(middle.strings.slice(-3),['b ⊗ c','c ⊗ b','→ 2']);
assert.deepEqual(picture(square,[-2,2]).strings,['b','b','a','b','c','b ⊗ b','→ 1']);
for(const [op,sign] of [['S','+'],['Λ','−']]) {
  const {strings,boxes,text}=picture(op+'²('+v+')',[-1,0],320);
  const vector='b ⊗ c '+sign+' c ⊗ b';
  assert.deepEqual(strings.slice(-3),[vector,'→ 1','a < b < c']);
  assert.equal(boxes.length,2);
  assert.equal(boxes[0][1]===boxes[1][1],op==='S');
  assert(text.find(t=>t.text===vector).x-vector.length*4>boxes[1][0]+boxes[1][2]);
}
assert(picture('Λ²('+v+')',[-2,2]).strings.includes('b ⊗ b − b ⊗ b = 0'));
assert.equal(picture('S_λ('+v+')',[0,0]).boxes.length,6);
for (const width of [320,3000]) assert.equal(picture('V(1,1)^3',[0,0],width).strings.at(-1),'… → '+values('V(1,1)^3',[[0,0]])[0]);
assert.deepEqual(picture(square,[0,0]).strings,['a','b','c','0']);
assert.equal(slicing.materialize(character(v),assets).data.tree,null);
assert.equal(slicing.materialize(character('M(1,0)'),assets).data.tree,null);
console.log('PASS recorded arrow tips, vector signs, box layout, zero and overflow legends');

// Drive the actual scene gesture listeners with and without Count.
function gestures() {
  const scene=fs.readFileSync(__dirname+'/math_workspace/build/editors/slicing_panels.mjs','utf8');
  const object={id:'X',style:{},data:{tree:parse(square)},visibleSlice:true,layer:{lattice:{data:{}},
    entries:[{weight:[-1,0],x:20,y:10,value:2},{weight:[-2,2],x:50,y:10,value:1}],projection:[{weight:[1,1],x:80,y:10,value:1},{weight:null,x:110,y:10,value:3}]}};
  const targets={};
  let edits=0, focus=0;
  const canvas={addEventListener:(name,fn)=>targets[name]=fn,style:{},focus(){focus++;},
    getBoundingClientRect:()=>({width:200,height:200}),setPointerCapture(){},hasPointerCapture:()=>false};
  const bind=extract(scene,'function __bindSceneGestures(','const __originalScenePointerMove=',{
    window:{addEventListener(){}},document:{addEventListener(){}},state:{},__sceneObjects:()=>[object],
    __sceneCanRotate:()=>false,canvasPointFromEvent:e=>({x:e.clientX,y:e.clientY}),
    draw(){},handleCanvasPointerMove(){},handleCanvasClick(){},options:{characterInput:()=>null,pickWeight(){edits++;}}
  });
  bind(canvas);
  const send=(type,x=20,pointerType='touch')=>targets['pointer'+type]({pointerId:1,button:0,pointerType,
    clientX:x,clientY:10,preventDefault(){}});
  for(const pointer of ['touch','mouse']) {
    const click=x=>{send('down',x,pointer);send('up',x,pointer);};
    object.style={count:true};
    object.data.tree=parse(square);
    focus=edits=0;
    send('move',20,pointer);
    assert.equal(object.style.asked,undefined);
    assert.equal(focus,0);
    click(50);
    assert.deepEqual(object.style.asked,[-2,2]);
    send('move',20,pointer);
    send('down',20,pointer); send('move',50,pointer); send('up',50,pointer);
    assert.deepEqual(object.style.asked,[-2,2]);
    click(20);
    assert.deepEqual(object.style.asked,[-1,0]);
    assert.equal(edits,0);
    object.style.count=false;
    click(50);
    assert.equal(edits,1);
    object.style.count=true;
    object.data.tree=null;
    click(20);
    assert.equal(edits,2,'a single V is still editable');
    for(const x of [80,110]) click(x);
    assert.equal(edits,3,'a projected number is editable when one weight lies there');
  }
}
gestures();
console.log('PASS Count accepts mouse and touch clicks, ignores hover and drag, and releases editing');

// Exercise the same dependency export and fresh-id import as the workspace store.
const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8');
const objectSource=read('math_workspace_objects.js'), store=read('math_workspace.js');
function extract(source,start,end,env) {
  return vm.runInNewContext('('+source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)))+')',env);
}
const keyOf=slicing.keyOf;
{
  const state={objects:[]}, layers=new Map();
  const native=extract(read('math_workspace/build/editors/slicing_panels.mjs'),'function __sliceNative(','function __rememberSliceViews(',{
    state,__sliceModel:()=>slicing,__key:keyOf,__copySlice:structuredClone,__sliceLayers:layers,__sliceInputModes:new Map(),
    OBJECT_TYPES:[{key:'character'}],EXACT_SLICE_TYPES:new Set(),makeObjectData:()=>({}),hasDynkinBasis:()=>false,isProjectionlessSourceType:()=>false
  });
  const apply=text=>{
    for(const o of state.objects) layers.set(o.id,{style:{...o.style}});
    const obj=native(character(text),assets);
    state.objects=[obj];
    return obj.style;
  };
  const expression='S_λ(V(2,0))';
  apply(expression).asked=[2,2];
  apply(expression).weightMode='dots';
  assert.deepEqual(apply(expression).asked,[2,2]);
  const rows=diagram.data.rows;
  diagram.data.rows=[1,1];
  assert.equal(apply(expression).asked,null);
  apply(expression).asked=[1,0];
  assert.deepEqual(apply(expression).asked,[1,0]);
  assert.equal(apply('S_λ(V(1,0))').asked,null);
  diagram.data.rows=rows;
}
console.log('PASS weight explanations follow character and diagram changes, independent of display options');
for(const a of [...assets,sample]) {
  a.name??=a.id;
  a.dependencies=slicing.refKeys(a).map(k=>assets.find(a=>keyOf(a)===k));
}
const dependencies=extract(objectSource,'function dependencyRecords(','function importText(',{
  keyOf,get:k=>assets.find(a=>keyOf(a)===k)
})(sample);
assert.deepEqual(Array.from(dependencies,a=>a.kind),['lie','lattice','young']);
const assetState={nextObjectId:12,snapshot:{assets:[],revision:0}};
const importObjectGraph=extract(store,'function importObjectGraph(','function importNumberAsset(',{
  assetState,slicing,window:{MathWorkspaceObjects:objects},assetKey:keyOf,canonicalAssetName:String,plainAssetName:String,
  balancedLatex:()=>true,normalizedAssetData:objects.normalize,assetDependencies:()=>[],ASSET_SUBTYPES:{},
  assetDefinitionFor:()=>'',localAssetSnapshot:()=>assetState.snapshot,applyAssetSnapshot:()=>{}
});
const importSlicing=extract(store,'function importSlicing(','function importObjectGraph(',{slicing,window:{MathWorkspaceObjects:objects},importObjectGraph});
importSlicing(JSON.parse(JSON.stringify({...sample,dependencies})));
const imported=assetState.snapshot.assets, copy=imported.find(a=>a.kind==='character');
assert.notEqual(copy.data.lattice,sample.data.lattice);
assert.notEqual(copy.data.diagrams[0],sample.data.diagrams[0]);
assert.equal(copy.data.expression,sample.data.expression);
assert.equal(slicing.closure([keyOf(copy)],imported).missing.length,0);
assert.deepEqual(slicing.characterTerms(copy,imported).terms,compute().terms);
assert(!('terms' in copy.data));
console.log('PASS dependency export and fresh-id import');

const change=extract(objectSource,'function formulaChange(','function displayOptions(',{slicing});
function edit(value,at,token,pick,diagram,end=at) {
  const {a,b,text,from,to}=change(value,at,end,token,parse(value),pick,diagram);
  const formula=value.slice(0,a)+text+value.slice(b);
  return [formula,formula.slice(from,to),from];
}
const pick=module=>module==='V'?[2,0]:[-2,2];
assert.deepEqual(edit(v,3,'⊗ⁿ'),[square,'2',7]);
assert.deepEqual(edit(cube,8,'Sⁿ'),['S^3(V(1,0))','3',2]);
assert.equal(edit('S³(V(1,0))',6,'Λⁿ')[0],'Λ^3(V(1,0))');
assert.equal(edit('Λ³(V(1,0))',1,'S_λ',null,diagram)[0],'S_λ(V(1,0))');
assert.equal(edit('S_λ(V(1,0))',5,'⊗ⁿ')[0],square);
assert.equal(edit(v+' * '+v,10,'Sⁿ')[0],v+' * S^2('+v+')');
assert.equal(edit('S³(V(1,0) + V(0,1))',1,'⊗ⁿ')[0],'(V(1,0) + V(0,1))^3');
assert.deepEqual(edit('0',1,'Λⁿ'),['Λ^2(V())','',6]);
assert.equal(edit('V(1,0) + ',9,'Sⁿ')[0],'V(1,0) + S^2(V())');
assert.equal(edit('V(1,0) + ',9,'',pick)[0],'V(1,0) + V(2, 0)');
assert.equal(edit('V(1,0)⊗M()',9,'',pick)[0],'V(1,0)⊗M(−2, 2)');
assert.equal(edit(v+' * '+v,10,'',pick)[0],v+' * V(2, 0)');
assert.equal(edit('S_λ(V(1,0))',0,'',pick)[0],'S_λ(V(2, 0))');
assert.equal(edit(square,0,'',pick)[0],'V(2, 0)^2');
assert.equal(edit('M(1,0)',0,'−',pick)[0],'M(1,0) − V(2, 0)');
assert.deepEqual(edit('V()',2,'Sⁿ'),['S^2(V())','',6]);
const nested='V(1,0) + S_λ(V(0,0))';
assert.equal(edit(nested,nested.indexOf('λ'),'',pick)[0],'V(2, 0) + S_λ(V(0,0))');
assert.equal(edit(nested,nested.lastIndexOf('V'),'',pick)[0],'V(1,0) + S_λ(V(2, 0))');
const sum=v+' + V(0,1)', product=v+' ⊗ V(0,1)';
const whole=op=>edit(sum,0,op,null,null,sum.length)[0];
assert.equal(whole('Sⁿ'),'S^2('+sum+')');
assert.equal(whole('⊗ⁿ'),'('+sum+')^2');
assert.equal(whole('+'),sum+' + ');
assert.equal(edit(product,product.lastIndexOf('V'),'',pick,null,product.length)[0],v+' ⊗ V(2, 0)');
assert.equal(edit(product,0,'',pick,null,v.length)[0],'V(2, 0) ⊗ V(0,1)');
console.log('PASS formula selections, wrapping, replacement and pick targets');

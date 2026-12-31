'use strict';
const assert = require('node:assert/strict');
const io = require('./math_workspace_io.js');
const model = require('./math_workspace_objects.js');
const slicing = require('./math_workspace_slicing.js');
const asset = (kind,data,type=kind) => ({kind,id:'A1',name:'Object "quoted" \\mathcal{X}\n中文',type,data:model.normalize(kind,type,data)});
for (const a of [asset('young',{partition:'3,2'},'partition'), asset('lie',{family:'E6'} ,'simple'), asset('point',{ambientDimension:3,position:[1.5,-2,1e-7]}), asset('vector',{ambientDimension:3}), asset('cone',{ambientDimension:3,generators:[{coordinates:['1/2','0','0']}]}), asset('lattice',{ambientDimension:3})]) {
  for (const format of io.casFormats(a)) {
    const code = io.casExport(a,format);
    assert.match(code,/^\w+ = (Partition|CartanType|vector|Cone|IntegerLattice)\(/m);
    assert.doesNotMatch(code,/json|HashTable|workspace_data|objectData|def |data\[/);
    assert.equal(code.trim().split('\n').length,a.kind==='lattice'?2:1,'native exports are direct, self-contained assignments with any required constructor import');
  }
}
assert.equal(io.casExport(asset('young',{partition:'3,2'},'partition'),'sage'),'partition = Partition([3, 2])\n');
assert.equal(io.casExport({...asset('vector',{ambientDimension:3}),name:'w'},'sage'),'w = vector(QQ, [1, 0, 0])\n');
for (const format of ['sage','macaulay2','python','mathematica','matlab']) {
  const name = value => io.casName({kind:'matrix',name:value},format);
  assert.equal(name('Basis'), 'Basis');
  assert.equal(name('A_{2}'), 'A2');
  assert.equal(name('B_12'), 'B12');
  for (const invalid of ['\\mathcal{A}', 'A_{i+1}', 'Matrix', 'for', 'x = 1']) assert.equal(name(invalid), 'A');
}
assert.equal(io.casExport({...asset('vector',{ambientDimension:3}),name:'w_{23}'},'macaulay2'),'w23 = vector(QQ, {1, 0, 0});\n');
const matrix = {...asset('matrix',{entries:[['1',''],['3','-1/4']]}),name:'A_{2}'};
const finite = {dataType:'finite-extension',finiteFieldPrime:7,finiteFieldDegree:2};
const field = {dataType:'function-field',rationalFunctionVariables:['t'],functionFieldGenerator:'u'};
const over = ring => 'A2 = matrix('+ring+', [[1, 0], [3, -1/4]])';
assert.equal(io.sageMatrix(matrix,finite),'F.<a> = GF(49)\n'+over('F'));
for (const [kind,k] of [['rational','QQ'],['real','RR'],['complex','CC'],['finite-field','GF(7)'],['finite-extension',"GF(49, 'a')"]])
  assert.equal(io.sageMatrix(matrix,field,{...finite,dataType:kind}),'K.<t> = FunctionField('+k+')\n'+over('K'));
const many={...field,rationalFunctionVariables:['t1','t2']}, q={dataType:'rational'};
assert.equal(io.sageMatrix(matrix,many,q),'S.<t1, t2> = QQ[]\nK = S.fraction_field()\n'+over('K'));
assert.equal(io.sageMatrix(matrix,{...field,functionFieldPolynomial:'u^2 - 3'},q),'K.<t> = FunctionField(QQ)\nT.<u> = K[]\nL.<u> = K.extension(u^2 - 3)\n'+over('L'));
assert.equal(io.sageMatrix(matrix,{...many,functionFieldPolynomial:'u^2 - 3'},q),undefined);
assert.equal(io.sageMatrix(matrix,field,{dataType:'number-field'}),undefined);
assert.equal(io.sageMatrix(asset('matrix',{entries:[['x; y']]}),finite),undefined);
assert.equal(io.casExport({...asset('young',{partition:'3,2'},'partition'),name:'Y_{2}'},'sage'),'Y2 = Partition([3, 2])\n');
assert.equal(io.casExport({...asset('vector',{ambientDimension:3}),name:'false'},'macaulay2'),'v = vector(QQ, {1, 0, 0});\n');
assert.equal(io.casExport({...asset('vector',{ambientDimension:3}),name:'a_b'},'macaulay2'),'v = vector(QQ, {1, 0, 0});\n');
assert.equal(io.casExport(asset('point',{ambientDimension:3,position:[1.5,-2,1e-7]}),'macaulay2'),'p = vector(QQ, {(3/2), -2, (1/10000000)});\n');
assert.equal(io.casExport(asset('lie',{family:'E6'},'simple'),'sage'),'cartan_type = CartanType(["E", 6])\n');
assert.equal(io.casExport(asset('cone',{ambientDimension:3}),'sage'),'C = Cone([], lattice=ZZ**3)\n');
assert.equal(io.casExport(asset('lattice',{ambientDimension:2,basisRows:[[1,2],[0,3]]}),'sage'),'from sage.modules.free_module_integer import IntegerLattice\nL = IntegerLattice(matrix(ZZ, [[1, 0], [2, 3]]), lll_reduce=False)\n','lattice columns must become Sage basis rows');
for (const a of [asset('category',{}),asset('functor',{}),asset('frame',{ambientDimension:3}),asset('sphere',{ambientDimension:3}),asset('young',{partition:'2,0,-1'},'generalized'),asset('lattice',{ambientDimension:2,basisRows:[[.5,0],[0,1]]}),{kind:'sheaf',type:'abstract',data:{}},{kind:'variety',type:'abstract',data:{}}]) {
  assert.deepEqual(io.casFormats(a),[]);
  for (const format of ['sage','macaulay2']) assert.throws(()=>io.casExport(a,format),/no supported native definition/);
}
assert.deepEqual(io.casFormats(asset('young',{partition:'3,2'},'partition')),['sage']);
assert.deepEqual(io.casFormats(asset('matrix',{})),['sage','macaulay2']);
assert.throws(()=>io.parse('{"schema":"other"}'),/supported/);
assert.throws(()=>io.parse('{"__proto__":{}}'),/Invalid backup property/);
const backup = {schema:io.schema,version:1,assets:[],panels:[],calculators:[],assetCards:{slots:[],instances:[]},workspace:{tabs:['assets'],panes:{primary:'assets',secondary:''},focusedPane:'primary',split:false,assets:{},inspectorOrder:[]}};
const legacy=JSON.parse(JSON.stringify(backup));
legacy.assetCards.instances=['variety','sheaf','map'].map((kind,index)=>({cardType:'homology',targetRef:{kind,id:'A'+index},localUiState:{draft:kind}}));
legacy.assetCards.slots=[{cardType:'homology',activeInstanceKey:'asset:map:A2:homology',recentInstanceKeys:['asset:sheaf:A1:homology','asset:variety:A0:homology'],visible:true,pinned:true,collapsed:true,snapshot:{mapOnly:true}}];
legacy.workspace.inspectorOrder=['asset-card:homology'];
legacy.workspace.dockedPanels=[{id:'dock:asset-card:homology',source:'sidebar',key:'asset-card:homology',location:'main'}];
legacy.workspace.tabs.push('dock:asset-card:homology');legacy.workspace.panes.primary='dock:asset-card:homology';legacy.workspace.inspectorSourceId='dock:asset-card:homology';
const migrated=io.migrateHomologyCards(legacy);
assert.deepEqual(migrated.assetCards.instances.map(item=>item.cardType),['homology-variety','homology-sheaf','homology-map']);
assert.deepEqual(migrated.assetCards.instances.map(item=>item.localUiState.draft),['variety','sheaf','map']);
for(const [index,kind] of ['variety','sheaf','map'].entries()){
  const slot=migrated.assetCards.slots[index];
  assert.equal(slot.activeInstanceKey,`asset:${kind}:A${index}:homology-${kind}`);
  assert.equal(slot.visible,kind==='map');assert.equal(slot.pinned,true);assert.equal(slot.collapsed,true);
  assert.deepEqual(slot.snapshot,kind==='map'?{mapOnly:true}:null);
}
assert.equal(migrated.workspace.panes.primary,'dock:asset-card:homology-map');
assert.equal(migrated.workspace.inspectorSourceId,'dock:asset-card:homology-map');
assert.equal(migrated.workspace.dockedPanels[0].key,'asset-card:homology-map');
assert.deepEqual(migrated.workspace.inspectorOrder,['asset-card:homology-map','asset-card:homology-variety','asset-card:homology-sheaf']);
assert.deepEqual(io.migrateHomologyCards(JSON.parse(JSON.stringify(migrated))),migrated,'migration is idempotent');
assert.throws(()=>io.migrateHomologyCards({assetCards:{instances:[],slots:[{cardType:'homology'},{cardType:'homology'}]}}),/Duplicate/);
assert.throws(()=>io.migrateHomologyCards({assetCards:{instances:[{cardType:'homology',targetRef:{kind:'matrix'}}],slots:[]}}),/Invalid legacy/);
const options = {subtypes:{young:[['partition','Young']],frame:slicing.subtypes.frame},definitions:model.definitions,calculatorIds:[],nameKey:name=>name,validName:name=>!!name,normalize:model.normalize,references:()=>[]};
assert.deepEqual(io.validate(io.parse(JSON.stringify(backup)),options),backup);
const stepBackup=io.clone(backup);
stepBackup.assets=[{kind:'sheaf',id:'E',type:'structure',name:'E',data:{}}];
stepBackup.assetCards.instances.push({cardType:'characteristic-steps',targetRef:{kind:'sheaf',id:'E'},localUiState:{}});
stepBackup.assetCards.slots.push({cardType:'characteristic-steps',activeInstanceKey:'asset:sheaf:E:characteristic-steps',recentInstanceKeys:[],visible:true,snapshot:{ui:{controls:[{id:'workspace-step-family',value:'chern'}]}}});
const stepOptions={...options,subtypes:{sheaf:[['structure','Structure sheaf']]},normalize:(_kind,_type,data)=>data};
assert.deepEqual(io.validate(io.parse(JSON.stringify(stepBackup)),stepOptions),stepBackup);
const oldBackup={...stepBackup,assetCards:{slots:[],instances:[]}};
assert.deepEqual(io.validate(io.parse(JSON.stringify(oldBackup)),stepOptions),oldBackup);
const docked={id:'dock:workspace-io-card',source:'sidebar',key:'workspace-io-card',location:'main',canvasHeight:720};
assert.doesNotThrow(()=>io.validate({...backup,workspace:{...backup.workspace,dockedPanels:[docked],tabs:['assets',docked.id]}},options));
assert.throws(()=>io.validate({...backup,workspace:{...backup.workspace,dockedPanels:[docked]}},options),/conflicting saved location/);
assert.throws(()=>io.validate({...backup,workspace:{...backup.workspace,dockedPanels:[docked,docked]}},options),/duplicate docked panel/);
assert.throws(()=>io.validate({...backup,workspace:{...backup.workspace,dockedPanels:[{...docked,canvasHeight:NaN}]}},options),/Invalid saved docked panel/);
const young = {...asset('young',{partition:'3,2'},'partition'),name:'Y'};
assert.throws(()=>io.validate({...backup,assets:[young,young]},options),/duplicate asset ID/);
assert.throws(()=>io.validate({...backup,assets:[young],workspace:{...backup.workspace,tabs:['missing']}},options),/layout/);
assert.throws(()=>io.parse(JSON.stringify({...backup,version:2})),/supported/);
assert.throws(()=>io.validate({...backup,assets:[young]},{...options,references:()=>[{key:'young:missing',kind:'young'}]}),/missing or incompatible/);
assert.throws(()=>io.validate({...backup,assets:[young]},{...options,references:()=>[{key:'young:A1',kind:'young'}]}),/cycle/);
// Use the panel's import/export path without opening an editor.
{
  const kind='dual-graph',shape={genera:[2,0],legs:[[1,3,5],[2,4]],edges:[[1,2],[3,4]],decorations:{5:'P'}};
  const target=asset(kind,shape),key=model.keyOf(target);
  global.addEventListener=()=>{};
  global.document={querySelectorAll:()=>[]};
  global.window={MathWorkspaceSheafModel:require('./math_workspace_sheaf_model.js')};
  const panels=model.mount({side:new EventTarget(),snapshot:()=>({assets:[target]}),
    update:(ref,patch)=>{assert.equal(model.keyOf(ref),key);Object.assign(target,patch);}});
  delete global.window;delete global.document;delete global.addEventListener;
  const load=data=>panels.importText(key,JSON.stringify(data));
  for(const metric of [false,true]){
    const short=metric?{...shape,metric,lengths:[2.5,4],base:1}:shape;
    const expected=asset(kind,short).data;
    load({kind,type:kind,id:'old',name:'Old',data:{...expected,dual:metric}});
    assert.deepEqual(target.data,expected,'old export with both flags '+metric);
    const text=panels.exportText(key);
    assert.deepEqual(JSON.parse(text),short);
    assert(text.includes('"legs": [\n    [1, 3, 5],\n    [2, 4]'));
    if(metric)assert(text.includes('"lengths": [2.5, 4]'));
    load({genera:[0],legs:[[]],edges:[],metric:false});
    panels.importText(key,text);
    assert.deepEqual(target.data,expected,'short round trip');
  }
  for(const lengths of [undefined,[9],[9,9,9]]){
    load({...shape,lengths});
    assert.equal(target.data.metric,true);
    assert.deepEqual(target.data.lengths,[1,1]);
  }
  load({kind,data:{...shape,dual:true,lengths:[3,4]}});
  assert.equal(target.data.metric,true,'missing metric keeps the chosen type');
  assert.deepEqual(target.data.lengths,[3,4]);
  const before=structuredClone(target);
  assert.throws(()=>load({...shape,edges:[[1,2],[1,4]]}),/distinct, unpaired half-edges/);
  assert.throws(()=>load({...shape,lengths:[1,0]}),/positive edge lengths/);
  assert.throws(()=>load({kind:'knot',data:{}}),/different object type/);
  assert.throws(()=>panels.importText(key,'{'),/brackets and commas/);
  assert.deepEqual(target,before);
}
console.log('math_workspace_io_test: versioned backups, strict graphs, direct native constructors, supported formats and exact coordinates passed');

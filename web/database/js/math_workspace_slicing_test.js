'use strict';
const assert=require('node:assert/strict'),slicing=require('./math_workspace_slicing.js'),objects=require('./math_workspace_objects.js');
const asset=(kind,id,data,type=kind)=>({kind,id,type,data:objects.normalize(kind,type,data)});
const f=asset('frame','f',{ambientDimension:3,position:[1,2,3],basis:[[2,1,0],[0,3,0],[0,0,4]]});
assert.deepEqual(f.data.basis,[[2,1,0],[0,3,0],[0,0,4]],'a frame is a point and all ordered basis vectors, without orthonormalization');
assert.throws(()=>slicing.normalize('frame','frame',{ambientDimension:3,basis:[[1,0,0],[0,1,0],[0,0,0]]}),/invertible/);
assert.throws(()=>slicing.normalize('frame','frame',{ambientDimension:3,basis:[[1,0],[0,1],[0,0]]}),/exactly 3/);
assert.throws(()=>slicing.resize(f,2),/outside/);
assert.deepEqual(slicing.resize(f,4).basis,[[2,1,0,0],[0,3,0,0],[0,0,4,0],[0,0,0,1]]);
for(let n=2;n<=8;n++) {
  const expected='max(0,'+Array.from({length:n},(_,i)=>'x'+(i+1)).join(',')+')';
  assert.equal(asset('tropical','t',{ambientDimension:n}).data.tropicalInput,expected);
}
for(const tropicalConvention of ['max','min']) {
  for(const [three,four] of [
    ['(0,x1,x2,x3)','(0,x1,x2,x3,x4)'].map(s=>tropicalConvention+s),
    ['{0, x_1, x_2, x_3}','{0, x_1, x_2, x_3, x_4}'].map(s=>tropicalConvention+s),
    ['p^0 + u1 + u2 + u3','p^0 + u1 + u2 + u3 + u4'],
    ['0 ⊕ x_1 ⊕ x_2 ⊕ x_3','0 ⊕ x_1 ⊕ x_2 ⊕ x_3 ⊕ x_4']
  ]) {
    const make=(ambientDimension,tropicalInput)=>asset('tropical','t',{ambientDimension,tropicalConvention,tropicalInput});
    assert.deepEqual(slicing.resize(make(4,four),3),make(3,three).data);
    assert.deepEqual(slicing.resize(make(3,three),4),make(4,four).data);
  }
}
for(const tropicalNotationMode of ['affine','tropical']) assert.equal(asset('tropical','t',{ambientDimension:3,tropicalNotationMode}).data.tropicalNotationMode,tropicalNotationMode,'the chosen notation is saved');
assert(!('tropicalNotationMode' in asset('tropical','t',{ambientDimension:3,tropicalNotationMode:'u'}).data),'older polynomials and the default notation look the same');
assert.throws(()=>asset('tropical','t',{ambientDimension:3,tropicalNotationMode:'x'}),/tropical notation/);
for(const tropicalInput of ['max(0,x1,x2)','max(1,x1,x2,x3)','p^0 + u2 + u3']) {
  const stored=asset('tropical','t',{ambientDimension:3,tropicalInput});
  assert.equal(stored.data.tropicalInput,tropicalInput);
  assert.equal(slicing.resize(stored,4).tropicalInput,tropicalInput);
}
const sphere=asset('sphere','s',{ambientDimension:3}),point=asset('point','p',{ambientDimension:3}),lattice=asset('lattice','l',{ambientDimension:3}),voronoi=asset('voronoi','v',{ambientDimension:3,lattice:'lattice:l',point:'point:p'});
assert.deepEqual(slicing.issues(voronoi,[voronoi,lattice,point]),[]);
assert(slicing.issues(voronoi,[voronoi,lattice]).some(s=>s.includes('Cell center')));
assert.deepEqual(objects.contextFor({type:'slicing-scene',refs:{frame:'frame:f',nodes:['sphere:s','voronoi:v']}},[f,sphere,point,lattice,voronoi]).missing,[]);
point.data.ambientDimension=2;assert(slicing.issues(voronoi,[voronoi,lattice,point]).some(s=>s.includes('same ambient dimension')));point.data.ambientDimension=3;
const lie=asset('lie','g',{family:'A',rank:3},'simple'),matrix=asset('matrix','m',{rows:2,cols:2,construction:{lie:'lie:g',basis:'simple-roots'}});
const lieSource={n:3,source:'lie',sourceKey:'lie:g'};
const display=coefficient=>asset('character','c',{shown:{'M1,2':{on:false,coefficient}}}).data.shown;
for(const c of [0,-5,Number.MAX_SAFE_INTEGER]) assert.deepEqual(display(c),{'M1,2':{on:false,coefficient:c}});
for(const c of [NaN,null,'4',1.5,Number.MAX_SAFE_INTEGER+1]) assert.deepEqual(display(c),{});
const weights=asset('lattice','w',{ambientDimension:3,lie:'lie:g',basisMode:'dynkin',dynkinLatticeKind:'weight'});
const chi=asset('character','c',{ambientDimension:3,lattice:'lattice:w'});
const chiGraph=[chi,weights,lie];
assert.deepEqual(slicing.derivedDimension(chi,chiGraph),{n:3,source:'lattice',sourceKey:'lattice:w'});
assert.deepEqual(slicing.closure(['character:c'],chiGraph),{assets:chiGraph,missing:[]});
assert.deepEqual(slicing.issues(chi,chiGraph),[]);
assert(slicing.issues({...chi,plainName:''},[chi,lattice,lie]).includes('Formal character needs a weight lattice.'));
assert(!('lie' in chi.data));
for(const data of [lattice.data,{...weights.data,dynkinLatticeKind:'root'}])
  assert(slicing.issues(chi,[chi,{...weights,data},lie]).some(s=>s.includes('weight lattice')));
for(const kind of ['roots','weyl','lattice']) {
  const linked=asset(kind,'linked',{ambientDimension:4,lie:'lie:g',basisMode:'dynkin'});
  assert.deepEqual(slicing.derivedDimension(linked,[lie]),lieSource);
  assert.equal(slicing.derivedDimension(linked,[]),null);
}
assert.equal(slicing.derivedDimension(asset('roots','large',{lie:'lie:large'}),[asset('lie','large',{rank:9},'simple')]).n,9);
const matrixLattice=asset('lattice','m',{basisMode:'matrix-object',matrix:'matrix:m'});
assert.deepEqual(slicing.derivedDimension(matrixLattice,[matrix,lie]),{n:3,source:'matrix',sourceKey:'matrix:m'});
assert.equal(slicing.derivedDimension(matrixLattice,[matrix]),null);
assert.equal(slicing.derivedDimension(matrixLattice,[asset('matrix','m',{rows:2,cols:3})]),null);
assert.equal(slicing.derivedDimension(matrixLattice,[asset('matrix','m',{rows:1,cols:1})]).n,1);
{
  const entries=[[4,6],[2,3]], plane={ambientDimension:2}, link={...plane,lattice:'lattice:L',point:'point:o'};
  const A=asset('matrix','A',{entries}), L=asset('lattice','L',{...plane,basisMode:'matrix-object',matrix:'matrix:A'});
  const F=asset('frame','F',plane), origin=asset('point','o',plane), graph=[A,L,F,origin];
  assert.throws(()=>asset('lattice','stored',{...plane,basisRows:entries}),/invertible/);
  assert.deepEqual(slicing.inputIssues(L,graph),[]);
  assert(slicing.fitsFrame(L,F,graph));
  for(const type of ['geometry-view','slicing-scene'])
    assert.deepEqual(objects.contextFor({type,refs:{frame:'frame:F',asset:'lattice:L',nodes:['lattice:L','matrix:A']}},graph).missing,[]);
  const linked={...plane,characterLattice:'lattice:L'}, C=asset('cone','C',linked), fan=asset('fan','S',linked);
  const dependents=[asset('voronoi','V',link),asset('character','chi',link),C,fan,
    asset('cone','dual',{...plane,constructionMode:'dual',cone:'cone:C'}),
    {kind:'variety',type:'toric',id:'X',data:{fan:'fan:S'}}];
  for(const a of dependents) assert.match(slicing.issues(a,[...graph,...dependents]).join(' '),/invertible/,a.kind);
  const character=()=>objects.contextFor({type:'lattice-character',refs:{lattice:link.lattice,point:link.point}},graph);
  assert.match(character().missing.join(' '),/invertible/);
  A.data.entries=[['4','6'],['2','4']];
  assert.deepEqual(character().missing,[]);
  assert.deepEqual(slicing.issues(dependents[0],[...graph,...dependents]),[]);
}
const quadratic=asset('field','K',{dataType:'number-field',numberFieldPolynomial:'a^2+1'});
const cubic=asset('field','L',{dataType:'number-field',numberFieldSymbol:'alpha',numberFieldPolynomial:'alpha(alpha^2 - 1) - 1'});
const numberLattice=asset('lattice','K',{ambientDimension:2,basisMode:'lmfdb-field',numberField:'field:K'});
assert.deepEqual(slicing.derivedDimension(numberLattice,[quadratic]),{n:2,source:'field',sourceKey:'field:K'});
const cubicLattice={...numberLattice,data:{...numberLattice.data,numberField:'field:L'}};
assert.deepEqual(slicing.derivedDimension(cubicLattice,[cubic]),{n:3,source:'field',sourceKey:'field:L'});
assert.equal(slicing.numberFieldLatticeSource(cubicLattice,[cubic]).query,'x^3-x-1');
assert.equal(slicing.resize(cubicLattice,3).numberField,'field:L');
assert.deepEqual(slicing.refKeys(numberLattice),['field:K']);
for(const badField of [null,asset('field','K',{dataType:'rational'})]) {
  const records=[numberLattice,...(badField?[badField]:[])];
  assert.deepEqual(slicing.issues(numberLattice,records),['Choose a number field.']);
  assert.deepEqual(slicing.inputIssues(numberLattice,records),[]);
}
for(const [polynomial,issue] of [['a^9+1',/degree must be 2–8/],['a+1',/degree must be 2–8/],['a^2+b',/Cannot parse/]]) {
  const ring=asset('field','K',{...quadratic.data,numberFieldPolynomial:polynomial});
  assert.match(slicing.inputIssues(numberLattice,[numberLattice,ring]).join(' '),issue);
}
const gaussianData={label:'2.0.4.1',degree:2,r1:0,r2:1,coeffs:[1,0,1],integralBasis:['1','a'],embeddings:{real:[],complex:[{re:0,im:1}]}};
const oldLattice=asset('lattice','legacy',{ambientDimension:2,basisMode:'lmfdb-field',lmfdbQuery:'Qi',lmfdbField:gaussianData});
assert.equal(oldLattice.data.numberField,'');
assert.equal(slicing.derivedDimension(oldLattice,[]),null);
assert.deepEqual(slicing.issues(oldLattice,[oldLattice]),[]);
assert.deepEqual(slicing.numberFieldLatticeSource(oldLattice,[]).cached,gaussianData);
const legacyNumberExperiment={version:1,module:'higher-dimensional-slice-explorer',ambientDimension:2,position:[0,0],frame:slicing.identity(2),objects:[
  {id:'old',name:'Old lattice',data:{objectType:'lattice',...oldLattice.data}}
]};
delete legacyNumberExperiment.objects[0].data.numberField;
assert.deepEqual(slicing.prepareImport(legacyNumberExperiment,objects.normalize).records.find(a=>a.kind==='lattice').data,oldLattice.data);
assert.deepEqual(slicing.derivedDimension(voronoi,[lattice,point]),{n:3,source:'lattice',sourceKey:'lattice:l'});
const cone=asset('cone','c',{ambientDimension:2}),cone2=asset('cone','d',{ambientDimension:2}),linkedCone=asset('cone','l',{ambientDimension:2,characterLattice:'lattice:l'});
const tinyRay=asset('cone','tiny',{ambientDimension:3,generators:[{coordinates:['1','0','1/10000000000000']}]});
assert.throws(()=>slicing.resize(tinyRay,2),/nonzero coordinates/,'resizing preserves even tiny rational ray coordinates');
const fan=asset('fan','f',{constructionMode:'cone-list',cones:['cone:c','cone:d']});
assert.deepEqual(slicing.derivedDimension(fan,[cone,cone2]),{n:2,source:'cones',sourceKey:'cone:c,cone:d'});
assert.equal(slicing.derivedDimension(fan,[cone]),null);
assert.equal(slicing.derivedDimension(fan,[cone,asset('cone','d',{ambientDimension:3})]).n,null);
for(const linked of [linkedCone,asset('fan','l',{characterLattice:'lattice:l'}),{...fan,data:{...fan.data,characterLattice:'lattice:l'}}]) {
  assert.deepEqual(slicing.derivedDimension(linked,[lattice,cone,cone2]),{n:3,source:'lattice',sourceKey:'lattice:l'});
  assert(slicing.refKeys(linked).includes('lattice:l'));
}
for(const free of [f,sphere,point,lattice,cone,asset('fan','preset',{}),asset('fan','empty',{constructionMode:'cone-list'}),asset('lattice','number',{basisMode:'lmfdb-field'}),asset('formula','free',{}),asset('tropical','free',{})]) {
  assert.equal(slicing.derivedDimension(free,[lie,lattice,cone]),null,free.kind);
}
slicing.setKernel((action,{lie})=>{assert.equal(action,'lie-matrix');return slicing.identity(lie.rank);});
assert.equal(slicing.materialize(matrix,[matrix,lie]).data.rows,3);
assert.deepEqual(slicing.issues(matrix,[matrix,lie]),[],'generated matrix dimensions follow the Lie type');
assert.equal(slicing.fitsFrame(matrix,f,[matrix,lie,f]),true,'collection uses the materialized matrix dimension');
assert.equal(slicing.fitsFrame(sphere,f,[sphere,f]),true);
assert.equal(slicing.fitsFrame(asset('sphere','other',{ambientDimension:4}),f,[f]),false);
assert.equal(slicing.fitsFrame(voronoi,f,[voronoi,lattice,f]),false,'unresolved dependencies cannot be collected');
assert.equal(slicing.fitsFrame(sphere,null,[sphere]),false,'collection requires a chosen frame');
assert.equal(slicing.fitsFrame(lie,f,[lie,f]),false,'nongeometric dependencies are not collected');
assert.deepEqual(objects.contextFor({type:'slicing-scene',refs:{frame:'frame:f',nodes:[]}},[f]).missing,[],'a cleared scene retains its frame');
assert.deepEqual(objects.contextFor({type:'geometry-view',refs:{asset:'',frame:'frame:f',nodes:[]}},[f]).missing,[],'a cleared object display remains usable');
assert.equal(matrix.data.rows,2,'projection does not mutate stored assets');
const graph={version:1,module:'higher-dimensional-slice-explorer',ambientDimension:3,position:[1,2,3],frame:[[2,0,0],[1,3,0],[0,0,4]],objects:[
  {id:'g',name:'g',data:{objectType:'dynkin-type',dynkinType:'A',dynkinRank:3}},
  {id:'m',name:'m',data:{objectType:'matrix',matrixRows:slicing.identity(3),matrixPresetKind:'simple-roots',dynkinSourceId:'g'}},
  {id:'l',name:'l',data:{objectType:'lattice',basisMode:'matrix-object',matrixSourceId:'m'}},
  {id:'v',name:'v',data:{objectType:'voronoi-diagram',latticeSourceId:'l',latticePoint:[0,0,0]}},
  {id:'r',name:'r',data:{objectType:'root-set',dynkinSourceId:'g'}},
  {id:'c',name:'c',data:{objectType:'toric-cone',generators:[{id:'u',coordinates:['1/2','0','0']}]}},
  {id:'fan',name:'fan',data:{objectType:'toric-fan',constructionMode:'cone-list',coneSourceIds:['c'],cones:[]}},
  {id:'moving',name:'moving',data:{objectType:'cartesian-frame',basis:'moving'}}
]};
const prepared=slicing.prepareImport(graph,objects.normalize);
assert.deepEqual(prepared.records[0].data,f.data);
assert.equal(prepared.records.filter(a=>a.kind==='lie').length,1);
assert.equal(prepared.records.filter(a=>a.kind==='frame').length,1,'a legacy moving frame view references the slice frame');
assert.equal(prepared.records.find(a=>a.kind==='cone').data.generators[0].coordinates[0],'1/2');
for(const a of prepared.records)assert.deepEqual(slicing.issues(a,prepared.records),[],a.kind);
assert.throws(()=>slicing.prepareImport({...graph,frame:graph.frame.slice(0,2)},objects.normalize),/exactly 3/);
assert.throws(()=>slicing.prepareImport({...graph,objects:[...graph.objects,graph.objects[0]]},objects.normalize),/duplicate/);
assert.throws(()=>slicing.prepareImport({...graph,objects:[{id:'r',data:{objectType:'root-set',dynkinSourceId:'missing'}}]},objects.normalize),/Missing Lie/);
assert.equal(slicing.normalize('frame','frame',{ambientDimension:9,position:Array(9).fill(0),basis:slicing.identity(9)}).basis.length,9);
assert(slicing.issues(asset('frame','large',{ambientDimension:9}),[asset('frame','large',{ambientDimension:9})]).some(s=>s.includes('2–8')));
console.log('math_workspace_slicing_test: complete frames, strict and derived dimensions, and linked legacy graph migration passed');

const toric=require('./math_workspace/sources/js/toric_cone_math.js');
{
  const check=(cones,vectors)=>{
    const a=toric.analyzeFan({ambientDimension:vectors[0].length,cones});
    assert(a.valid,a.issues.join(' '));
    assert.deepEqual(a.rays.map(r=>[r.primitive.map(Number),r.label,r.divisorLabel]),
      vectors.map((v,i)=>[v,'ρ'+'₁₂₃₄'[i],'D'+'₁₂₃₄'[i]]));
    for(const face of a.faces) {
      assert.deepEqual(face.rayLabels,face.rayIndices.map(i=>a.rays[i].label));
      assert.deepEqual(face.rayKeys,face.rayIndices.map(i=>a.rays[i].key));
    }
    return a;
  };
  const plane=check(toric.presetFan('projective-space',2),[[1,0],[0,1],[-1,-1]]);
  assert.deepEqual(plane.faces.find(face=>face.label==='σ₁').rayLabels,['ρ₂','ρ₃']);
  check(toric.presetFan('projective-space',3),[[1,0,0],[0,1,0],[0,0,1],[-1,-1,-1]]);
  const weighted=check(toric.presetFan('weighted-projective-space',2),[[1,0],[0,1],[-1,-2]]);
  assert.deepEqual(weighted.faces.filter(f=>!f.smooth).map(f=>f.label),['σ₂']);
  const chart=(...vectors)=>({generators:vectors.map((coordinates,i)=>({label:'u_'+(i+1),coordinates}))});
  check([chart([0,2],[-1,-1]),chart([2,1],[0,3])],[[2,1],[0,1],[-1,-1]]);
  const bad=toric.analyzeFan({ambientDimension:2,cones:[
    {...chart([1,0],[0,1]),sourceId:'a',label:'σ'}, {...chart([1,0],[1,1]),sourceId:'b',label:'σ₃'}
  ]});
  assert.match(bad.issues[0],/^σ and σ₃ do not meet in a common face/);
  console.log('math_workspace_slicing_test: P², P³, weighted P² and linked cone ray/divisor numbering passed');
}

{
  const counts=faces=>{
    const byDimension=[];
    for(const f of faces) byDimension[f.orbitDimension]=(byDimension[f.orbitDimension]||0)+1;
    return byDimension.filter(Boolean);
  };
  for (const n of [2,3,4]) {
    const {faces}=toric.analyzeFan({ambientDimension:n,cones:toric.presetFan('projective-space',n)});
    const at=d=>faces.find(f=>f.dimension===d);
    assert.deepEqual(counts(faces),[[3,3,1],[4,6,4,1],[5,10,10,5,1]][n-2]);
    for(const f of faces) for(const mode of ['orbit','closure','chart']) {
      const expected=faces.filter(g=>mode==='orbit'?g===f:mode==='closure'?
        f.rayKeys.every(k=>g.rayKeys.includes(k)):g.rayKeys.every(k=>f.rayKeys.includes(k)));
      assert.deepEqual(toric.chosenFaces(faces,f,mode),expected);
    }
    if(n===4) continue;
    assert.deepEqual(counts(toric.chosenFaces(faces,at(n),'chart')),n===2?[1,2,1]:[1,3,3,1]);
    assert.deepEqual(counts(toric.chosenFaces(faces,at(1),'closure')),n===2?[2,1]:[3,3,1]);
    assert.deepEqual(counts(toric.chosenFaces(faces,at(n-1),'closure')),[2,1]);
    const weighted=toric.analyzeFan({ambientDimension:n,cones:toric.presetFan('weighted-projective-space',n)});
    assert.deepEqual(weighted.faces.filter(f=>!f.orbitDimension).map(f=>Number(f.multiplicity)).sort(),n===2?[1,1,2]:[1,1,1,2]);
  }
  const input=(...vectors)=>({ambientDimension:vectors[0].length,generators:vectors.map(coordinates=>({coordinates}))});
  const axes=[[1,0],[0,1]], cut=c=>toric.sliceCone(c,[0,0],axes);
  const check=(data,rank,dims)=>{
    const c=toric.analyzeCone(data);
    assert(c.valid && !c.pointed,c.issues.join(' '));
    assert.equal(c.linealityBasis.length,rank);
    assert.deepEqual(c.faces.map(f=>f.dimension),dims);
    assert(c.faces.every(f=>!('orbitDimension' in f || 'multiplicity' in f || 'orbitClosureFaceKeys' in f)));
    assert(!('classGroup' in c || 'semigroupRing' in c || 'multiplicity' in c));
    for (const v of c.linealityBasis) for (const row of c.facets) {
      assert(Math.abs(row.normalNumeric.reduce((a,x,i)=>a+x*v[i],0))<1e-10);
    }
    const a=toric.analyzeFan({ambientDimension:data.ambientDimension,cones:[{...data,label:'σ₇'}]});
    assert(!a.valid);
    assert.deepEqual(a.issues,['σ₇ contains a line. A fan needs cones without lines.']);
    return c;
  };
  assert.equal(cut(check(input([1,0],[-1,0]),1,[1])).kind,'segment');
  const half=check(input([0,1],[0,-1],[1,0],[2,1]),1,[1,2]);
  assert.equal(half.uniqueGeneratorCount,4);
  assert.equal(half.extremeRayCount,1,'different lifts of the same ray');
  assert.deepEqual(cut(half).vertices.map(p=>p.numeric[0]).sort(),[0,0,4,4]);
  for(const whole of [input(...axes,[-1,-1]),input(...axes,[-1,0],[0,-1])])
    assert.equal(cut(check(whole,2,[2])).vertices.length,4);
  const wedge=check(input([1,1,1],[-1,-1,-1],[1,0,0],[0,1,0]),1,[1,2,2,3]);
  const section=toric.sliceCone(wedge,[0,0,1],[[1,0,0],[0,1,0]]);
  assert.deepEqual(section.vertices.map(p=>p.numeric.join()).sort(),['1,1','1,4','4,1','4,4']);
  const orthant=toric.analyzeCone(input(...axes));
  assert(orthant.pointed && orthant.smooth && orthant.multiplicity==='1' && orthant.faceCount===4);
  assert.equal(orthant.smoothCoordinateRing,'k[x₁, x₂]');
  console.log('math_workspace_slicing_test: orbit sets and counts, lattice volumes, lineality and fan validation passed');
}

// Use the native editor's private ToricConeMath through the same adapter as the workspace.
const panels=require('./math_workspace/build/editors/slicing_panels.mjs').slicingObjectPanel;
const explorer=require('node:fs').readFileSync(__dirname+'/math_workspace/sources/js/higher_dimensional_slice_explorer.js','utf8');
const kernel=require('node:vm').runInNewContext(explorer.slice(0,explorer.indexOf('  window.SiteImportExportPageAdapter ='))+`
  const __key=window.MathWorkspaceSlicing.keyOf;
  ${panels.slice(panels.indexOf('const __sliceModel'),panels.indexOf('let __sliceSceneUI'))}
  ${panels.slice(panels.indexOf('function __sliceNative'),panels.indexOf('function __rememberSliceViews'))}
  ${panels.slice(panels.indexOf('function __sliceFrameData'),panels.indexOf('function __syncBoundFrameFields'))}
  ${panels.slice(panels.indexOf('const __sceneCanRotate'),panels.indexOf('function __bindSceneGestures'))}
  const __sliceNotify=()=>{__sliceFrame.data=__sliceFrameData();};
  function turn(frame) {
    __sliceFrame=frame;
    state.ambientDim=3;state.p=frame.data.position.slice();state.frame=columnsFromRows(frame.data.basis);
    __sceneRotate(__sceneRotationStart(),35,20,400);
  }
  return {native:__sliceNative,turn,${panels.slice(panels.indexOf('io(action,value)'),panels.lastIndexOf('});'))}};
})();`,{performance,window:{ToricConeMath:toric,MathWorkspaceSlicing:slicing}});
slicing.setKernel(kernel.io);
{
  const {panelRefs}=require('./math_workspace_defaults.js');
  const definition=objects.definitions.find(d=>d.id==='geometry-view');
  const fan=asset('fan','space',{ambientDimension:3}), P=asset('polytope','P',{fan:'fan:space',ambientDimension:3},'fan-polytope');
  const graph=[fan,P], ensure=(kind,{data})=>{
    const f=asset(kind,data.dual?'F*':'F',data);
    graph.push(f);return f;
  };
  const frame=a=>graph.find(f=>slicing.keyOf(f)===panelRefsFor.get(a));
  const panelRefsFor=new Map([fan,P].map(a=>[a,panelRefs(definition,{asset:slicing.keyOf(a)},graph,ensure).frame]));
  assert.equal(frame(fan).id,'F');assert.equal(frame(P).id,'F*');
  const original=structuredClone(frame(P).data);
  kernel.turn(frame(fan));
  assert.notDeepEqual(structuredClone(frame(fan).data.basis),slicing.identity(3));
  assert.deepEqual(frame(P).data,original);
  kernel.turn(frame(P));
  assert.equal(frame(P).data.dual,true);
  assert.notDeepEqual(structuredClone(frame(P).data.basis),original.basis);
}
function polytope(n,cones,coefficients) {
  const analysis=toric.analyzeFan({ambientDimension:n,cones});
  assert(analysis.valid,analysis.issues.join(' '));
  return toric.fanPolytope(analysis,coefficients);
}
{
  function check(vectors,expected) {
    const ambientDimension=vectors[0].length;
    const source={ambientDimension,generators:vectors.map(coordinates=>({coordinates}))};
    const dual={ambientDimension,...toric.dualCone(source)}, analysis=toric.analyzeCone(dual);
    assert(analysis.valid,analysis.issues.join());
    const keys=vs=>vs.map(String).sort();
    assert.deepEqual(keys(dual.generators.map(g=>g.coordinates)),keys(expected));
    assert.deepEqual(dual.dual.faces.map(f=>f.dualKey).sort(),analysis.faces.map(f=>f.key).sort());
    for(const f of dual.dual.faces) {
      const match=analysis.faces.find(g=>g.key===f.dualKey);
      assert.equal(match.dimension,ambientDimension-f.dimension);
      for(const i of f.rayIndices) for(const j of match.rayIndices)
        assert.equal(vectors[i].reduce((s,x,k)=>s+x*analysis.extremeRays[j].numeric[k],0),0);
    }
    assert(dual.generators.every((g,i)=>g.label===toric.indexedLabel('u',i+1)));
    const twice=toric.dualCone(dual);
    assert(twice.generators.every((g,i)=>g.label===toric.indexedLabel('v',i+1)));
    assert.deepEqual(keys(twice.generators.map(g=>g.coordinates)),keys(vectors));
    return dual.dual.chart;
  }
  const axes=slicing.identity(2), smooth=check(axes,axes);
  assert.deepEqual(smooth.relations,[]);
  assert.equal(smooth.ring,'ℂ[x₁, x₂]');
  for(const [v,x] of [[[2,1],'x₁²x₂'],[[0,0],'1'],[[-1,1],'x₂/x₁'],[[-1,0],'1/x₁'],[[2,-1],'x₁²/x₂'],[[-1,-1],'1/(x₁x₂)']])
    assert.equal(toric.monomial(v),x);
  const dual=toric.analyzeCone({ambientDimension:2,generators:axes.map(coordinates=>({coordinates}))});
  assert.deepEqual(dual.faces.map(face=>toric.sliceCone(toric.faceDual(dual,face),[0,0],axes).vertices
    .filter(p=>p.numeric.some(x=>x<0)).length),[0,2,2,3]);
  const singular=check([[1,0],[1,2]],[[0,1],[2,-1]]);
  assert.deepEqual(singular.vectors,[[2,-1],[1,0],[0,1]]);
  assert.deepEqual(singular.relations,['z₁z₃ = z₂²']);
  assert.equal(singular.ring,'ℂ[x₁²/x₂, x₁, x₂] ≅ ℂ[z₁, z₂, z₃]/(z₁z₃ − z₂²)');
  const cubic=check([[1,0],[1,3]],[[0,1],[3,-1]]);
  assert.deepEqual(cubic.relations,['z₁z₃ = z₂³']);
  assert.equal(cubic.ring,'ℂ[x₁³/x₂, x₁, x₂] ≅ ℂ[z₁, z₂, z₃]/(z₁z₃ − z₂³)');
  const four=check([[1,0],[2,3]],[[0,1],[3,-2]]);
  assert.deepEqual(four.relations,['z₁z₃ = z₂²','z₁z₄ = z₂z₃','z₂z₄ = z₃²']);
  assert.equal(four.ring,'ℂ[x₁³/x₂², x₁²/x₂, x₁, x₂] ≅ ℂ[z₁, z₂, z₃, z₄]/(z₁z₃ − z₂², z₁z₄ − z₂z₃, z₂z₄ − z₃²)');
  assert.deepEqual(toric.dualCone({ambientDimension:3,generators:toric.presetGenerators('singular-simplicial',3)}).dual.chart.relations,['z₂z₄ = z₃²']);
  assert.deepEqual(check(slicing.identity(3),slicing.identity(3)).relations,[]);
  assert.equal(check([[1,0]],[[1,0],[0,1],[0,-1]]),null);
  assert.equal(check([[1,0],[0,1],[0,-1]],[[1,0]]),null);
  assert.equal(check([[1,0],[1,20000]],[[0,1],[20000,-1]]),null);
  const c=asset('cone','c',{ambientDimension:2,generators:toric.presetGenerators('singular-simplicial',2)});
  const d=asset('cone','d',{...c.data,constructionMode:'dual',cone:'cone:c'});
  assert(!('generators' in d.data));
  const {records:graph,primary}=slicing.prepareImport(JSON.parse(JSON.stringify({...d,dependencies:[c]})),objects.normalize);
  assert.deepEqual(graph.find(a=>slicing.keyOf(a)===primary).data,d.data);
  assert.equal(slicing.derivedDimension(d,graph).n,2);
  assert.deepEqual(slicing.materialize(d,graph).data.dual.chart,singular);
  const dd=asset('cone','dd',{...d.data,cone:primary});
  assert.deepEqual(slicing.materialize(dd,graph).data.generators.map(g=>String(g.coordinates)).sort(),['1,0','1,2']);
  for(const a of [asset('fan','f',{ambientDimension:2,constructionMode:'cone-list',cones:[primary]}),
    asset('variety','v',{dimension:2,cone:primary},'toric')])
    assert.equal(kernel.native(a,graph).data.cones[0].generators.length,2);
  const fan=asset('fan','fan',{ambientDimension:2}), P=asset('polytope','P',{ambientDimension:2,fan:'fan:fan'},'fan-polytope');
  const list=asset('fan','list',{ambientDimension:2,constructionMode:'cone-list',cones:[primary]});
  const variety=asset('variety','v',{dimension:2,fan:'fan:list'},'toric'), point=asset('point','p',{ambientDimension:2});
  const frames=[false,true].map(dual=>asset('frame',String(dual),{ambientDimension:2,dual}));
  const assets=[...graph,d,dd,fan,P,list,variety,point,...frames], sides=[c,d,dd,fan,P,list,variety,point];
  assert.deepEqual(sides.map(a=>slicing.toricSide(a,assets)),[false,true,false,false,true,true,true,undefined]);
  for(const frame of frames) assert.deepEqual(sides.filter(a=>slicing.fitsFrame(a,frame,assets)),frame.data.dual?[d,P,list,variety,point]:[c,dd,fan,point]);
  assert(!('dual' in frames[0].data));
  assert.equal(slicing.resize(frames[1],3).dual,true);
  graph.find(a=>a.id==='c').data.generators=toric.presetGenerators('positive-orthant',2);
  assert.deepEqual(slicing.materialize(d,graph).data.dual.chart,smooth);
  console.log('math_workspace_slicing_test: dual cones, linked keys, Laurent monomials, frame sides and live references passed');
}
{
  function check(poly,count,edges,faces) {
    assert(poly.valid,poly.issue);
    assert.equal(poly.points.length,count);
    assert.equal(poly.edges.length,edges);
    assert.equal(poly.faces.length,faces);
    assert.equal(new Set(poly.edges.map(pair=>pair.join())).size,edges);
    for(const face of poly.faces) {
      const expected=poly.points.flatMap((p,j)=>face.rayIndices.every(i=>
        Math.abs(p.reduce((sum,x,k)=>sum+x*poly.rays[i].numeric[k],poly.coefficients[i]))<1e-10)?[j]:[]);
      assert.deepEqual(face.corners,expected);
      if(face.orbitDimension===1) assert(poly.edges.includes(face.corners)&&expected.length===2);
      if(!face.orbitDimension) assert.equal(expected.length,1);
    }
  }
  for(const n of [2,3,4]) for(const preset of n===4?['projective-space']:['projective-space','weighted-projective-space']) {
    const cones=toric.presetFan(preset,n), poly=polytope(n,cones);
    check(poly,n+1,n*(n+1)/2,2**(n+1)-1);
    if(n<=3) {
      const transitions=poly.faces.filter(f=>f.orbitDimension===1).map(f=>toric.coordinates(poly,f));
      assert.equal(toric.coordinates(poly,poly.faces[0]),null);
      const weighted=preset==='weighted-projective-space';
      assert(transitions.every(t=>t.summary.split('\n').length===3));
      if(n===2) {
        assert.deepEqual(poly.corners.map(c=>toric.coordinates(poly,c).summary),[
          'cone(ρ₂, ρ₃): ℂ[x₂/x₁'+(weighted?'²':'')+', 1/x₁]',
          'cone(ρ₁, ρ₃): ℂ[1/x₂, x₁/x₂'+(weighted?', x₁²/x₂':'')+']','cone(ρ₁, ρ₂): ℂ[x₁, x₂]']);
        assert.deepEqual(transitions.map(t=>t.glue),['x₂','x₁',weighted?'x₁²/x₂':'x₁/x₂']);
      } else if(!weighted) {
        assert.deepEqual(transitions.map(t=>t.glue),['x₁/x₂','x₁/x₃','x₂/x₃','x₁','x₂','x₃']);
        assert.equal(poly.charts[0].algebra,'ℂ[1/x₁, x₃/x₁, x₂/x₁]');
      }
    }
    assert.deepEqual(poly.points,Array.from({length:n+1},(_,i)=>Array.from({length:n},(_,j)=>
      i!==j?-1:preset==='projective-space'?n:j===n-1?n/2:n+1)));
    for(const bad of [[7],Array(n+2).fill(-1)]) assert.deepEqual(polytope(n,cones,bad).points,poly.points);
  }
  const chart=(...vectors)=>({generators:vectors.map(coordinates=>({coordinates}))});
  const cube=[-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>chart([x,0,0],[0,y,0],[0,0,z]))));
  check(polytope(3,cube),8,12,27);
  const cyclic=rays=>rays.map((v,i)=>[v,rays[(i+1)%rays.length]]);
  const pyramid=[[1,0,1],[0,1,1],[-1,0,1],[0,-1,1]];
  const cones=[chart(...pyramid),...cyclic(pyramid).map(pair=>chart(...pair,[0,0,-1]))];
  check(polytope(3,cones),5,8,19);
  assert.match(polytope(3,cones,[2,1,1,1,1]).issue,/do not fit/,'all four equations of the square cone must agree');
  const cyclicRays=[[1,0],[0,1],[-1,3],[0,-1]];
  const ruled=cyclic(cyclicRays).map(v=>chart(...v));
  // The example lists rays cyclically. The editor numbers ρᵢ in descending lexicographic order.
  const ordered=toric.analyzeFan({ambientDimension:2,cones:ruled}).rays.map(ray=>
    [2,1,2,1][cyclicRays.findIndex(v=>v.join()===ray.key)]);
  assert.deepEqual(ordered,[2,1,1,2]);
  assert.match(polytope(2,ruled,[2,1,2,1]).issue,/do not fit/,'strict inequality excludes a collapsed edge');
  assert.match(polytope(2,ruled).issue,/do not fit/);
  const fit=polytope(2,ruled,ordered);
  check(fit,4,4,9);
  const singular=polytope(2,cyclic([[1,0],[-1,2],[-1,-2]]).map(pair=>chart(...pair)));
  const wall=singular.faces.find(f=>f.key==='1,0');
  assert(wall.corners.every(i=>!singular.corners[i].smooth));
  assert.match(toric.coordinates(singular,wall).summary,/^cone.*ℂ\[.*\ncone.*ℂ\[.*\nGlued where x₂ ≠ 0\.$/);
  assert.match(polytope(2,ruled.slice(1)).issue,/needs a complete fan/);
  const parts=ruled.map((c,i)=>asset('cone',String(i),{ambientDimension:2,...c}));
  const sigma=asset('fan','sigma',{ambientDimension:2,constructionMode:'cone-list',cones:parts.map(slicing.keyOf)});
  const P=asset('polytope','p',{ambientDimension:2,fan:'fan:sigma',coefficients:ordered},'fan-polytope');
  const graph=[P,sigma,...parts];
  assert.deepEqual(slicing.derivedDimension(P,graph),{n:2,source:'fan',sourceKey:'fan:sigma'});
  const dependencies=slicing.closure(['polytope:p'],graph).assets.slice(1);
  assert.deepEqual(dependencies,[sigma,...parts]);
  const imported=slicing.prepareImport(JSON.parse(JSON.stringify({...P,dependencies})),objects.normalize);
  const copy=imported.records.find(a=>slicing.keyOf(a)===imported.primary);
  assert.deepEqual(copy.data,P.data);
  const native=kernel.native(copy,imported.records);
  assert(native.labels);
  assert.deepEqual(structuredClone(native.data.polytope.points),fit.points);
  const context=()=>slicing.context({refs:{nodes:['polytope:p']}},graph,{});
  assert.deepEqual(context().missing,[]);
  P.plainName='P₂'; P.data.coefficients=[9];
  assert.deepEqual(context().missing,['These coefficients do not fit the fan. Change them in P₂ · Modify.']);
  sigma.data.cones.pop();
  assert.deepEqual(context().missing,['This polytope needs a complete fan.']);
  console.log('math_workspace_slicing_test: projective and weighted polytopes, cube, pyramid, F₃, issues and JSON round trip passed');
}

// Load the workspace engine up to its DOM bootstrap, as in the character tests.
{
  const source=explorer;
  let selection=null, mode='orbit';
  const engine=require('node:vm').runInNewContext(source.slice(0,source.indexOf('  window.SiteImportExportPageAdapter ='))+`
    let queries=0;
    const calculate=characterMath;
    characterMath=args=>{ queries+=args.weights.length; return calculate(args); };
    return {state,exactSliceData,drawableData,resolveVoronoiBasis,latticeCoefficientBounds,supportsExact2DSliceType,normalizeLayerVisibility,serializableObject,normalizeImportedSourceObject,
      drawObject,toricAnalysis,pickToricFace,toricChoice,toricCut,projectFramePoint,toricInteractionHint,orbitSum,drawToricConeProjection,drawExactSliceObject,toricConeCandidatesAt,
      drawFunctions,drawSelectedVertex,nearestPickCandidate,
      makeToricFanData,polygonArea,frameRadius,fundamentalWeightMatrixRows,characterLayer,queries:()=>queries};
  })();`,{performance,window:{ToricConeMath:toric},options:{
    toricMode:()=>mode,toricFace:key=>selection?.key===key?selection.face:null,pickToricFace:(key,face)=>selection={key,face}
  },
    document:{createElement:()=>({classList:{add(){}},style:{},dataset:{}}),getElementById:()=>({hasAttribute:()=>true,append(){}})}});
  const {state,exactSliceData,drawableData,characterLayer}=engine;
  const dimension=n=>Object.assign(state,{ambientDim:n,sliceDim:2,p:Array(n).fill(0),frame:slicing.identity(n),objects:[]});
  {
    const project=(entries,radius,shape='ball')=>{
      dimension(entries.length);
      const A=asset('matrix','A',{entries}), L=asset('lattice','L',{ambientDimension:entries.length,basisMode:'matrix-object',matrix:'matrix:A'});
      const [m,l]=state.objects=[A,L].map(a=>kernel.native(a,[A,L]));
      Object.assign(l.data,{latticeBoundRadius:radius,latticeBoundShape:shape});
      const {points,lattice,pointMetadata}=drawableData(l);
      assert(lattice.complete,lattice.status);
      assert.equal(new Set(points.map(String)).size,points.length,'each lattice point occurs once');
      assert.deepEqual(structuredClone(drawableData(m).rays.map(ray=>ray.direction)),entries[0].map((_,i)=>entries.map(row=>slicing.number(row[i]))));
      return {points:structuredClone(points).map(String).sort(),rank:pointMetadata[0].coeffs.length,candidates:lattice.candidateCount};
    };
    for(const entries of [[[2,2],[1,1]],[[4,6],[2,3]],[[-6,4],[-3,2]]]) {
      const line=project(entries,5);
      assert.equal(line.rank,1);
      assert.deepEqual(line.points,['-4,-2','-2,-1','0,0','2,1','4,2'].sort());
    }
    assert.equal(engine.resolveVoronoiBasis({data:{objectType:'voronoi-diagram',latticeSourceId:'lattice:L',cachedBasisRows:slicing.identity(2)}}).ok,false);
    assert.deepEqual(project([[0,0],[0,0]],8),{points:['0,0'],rank:0,candidates:1});
    assert.equal(project([['1/3','.5'],['2/3','1']],1,'box').points.length,7,'the step is (1/6,1/3)');
    assert.equal(project([[0,0],[.4,.6]],1).points.length,11,'a zero first row leaves a step of 0.2');
    assert(engine.latticeCoefficientBounds([[0],[1e-6]],1)[0]>=1e6,'tiny steps still span the whole bound');
    const plane=project([[2,3,0],[0,0,1],[2,3,1]],2,'box');
    assert.equal(plane.rank,2);
    const expected=[];
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) if(Math.abs(i+j)<=2) expected.push(String([i,j,i+j]));
    assert.deepEqual(plane.points,expected.sort());
    assert.deepEqual(project([[2,0],[0,2]],2).points,['0,0','-2,0','2,0','0,-2','0,2'].sort());
    console.log('math_workspace_slicing_test: matrix lattice spans, unique points, arrows and full-rank dependencies passed');
  }
  const vector=v=>exactSliceData({data:{objectType:'vector',vector:v},visibleProjection:true});
  dimension(3);
  state.p[2]=1;
  assert.deepEqual(structuredClone(vector([2,4,2]).points),[[1,2,1]]);
  for(const v of [[2,4,0],[2,4,-2],[2,4,0.5]]) {
    const cut=vector(v);
    assert.equal(cut.points.length+cut.rays.length,0);
  }
  const columns=exactSliceData({data:{objectType:'matrix',matrixRows:[[2,1,0],[4,2,2],[2,0,1]]}});
  assert.deepEqual(structuredClone(columns.points),[[1,2,1],[0,2,1]]);
  state.p[2]=0;
  assert.deepEqual(structuredClone(vector([2,4,0]).rays[0].direction),[2,4,0]);
  dimension(4);
  for(const objectType of ['vector','matrix']) {
    assert(!engine.supportsExact2DSliceType(objectType));
    const saved={data:{objectType},visibleSlice:true};
    assert.equal(exactSliceData(saved).kind,'empty');
    assert.equal(engine.normalizeLayerVisibility(saved).visibleSlice,false);
  }
  const visibility=o=>{engine.normalizeLayerVisibility(o);return [o.visibleProjection,o.visibleSlice];};
  for(const objectType of ['character','weyl-chambers']) {
    dimension(3);
    const o={data:{objectType}};
    assert.deepEqual(visibility(o),[false,true]);
    o.visibleProjection=true;
    o.visibleSlice=false;
    dimension(2);
    assert.deepEqual(visibility(o),[false,true]);
    dimension(3);
    assert.deepEqual(visibility(o),[false,true]);
  }
  for(const objectType of ['vector','matrix']) assert.deepEqual(visibility({data:{objectType}}),[true,false]);
  assert.deepEqual(visibility({data:{objectType:'toric-fan'}}),[true,true]);
  assert.deepEqual(visibility({data:{objectType:'toric-fan'},visibleSlice:false}),[true,false]);
  const rays=(dynkinType,wallsThrough='0')=>drawableData({data:{objectType:'weyl-chambers',dynkinType},style:{wallsThrough}});
  for(const [family,count] of [['A',14],['B',26]]) {
    const {segments,points,rays:arrows}=rays(family);
    assert.equal(segments.length,count);
    assert.equal(points.length+arrows.length,0);
    assert(segments.every(([a,b])=>Math.hypot(...a)===0&&Math.abs(Math.hypot(...b)-engine.frameRadius())<1e-8));
  }
  const rho=engine.fundamentalWeightMatrixRows('A').map(row=>row.reduce((s,x)=>s+x,0));
  assert(rays('A','−ρ').segments.every(([a])=>a.every((x,i)=>x===-rho[i])));
  dimension(7);
  assert.equal(rays('E').projectionHint,'Too many chamber rays to draw.');

  dimension(3);
  const fan={id:'fan',data:engine.makeToricFanData(3,'projective-space')};
  const fills=new Map();
  for(const depth of [0,1,-1]) {
    state.p[2]=depth;
    const {parts}=exactSliceData(fan);
    for(const part of parts) {
      if(fills.has(part.analysis)) assert.equal(part.fill,fills.get(part.analysis));
      fills.set(part.analysis,part.fill);
    }
    const area=parts.filter(p=>p.kind==='polygon')
      .reduce((sum,p)=>sum+Math.abs(engine.polygonArea(p.vertices.map(v=>v.y))),0);
    assert.equal(area,(2*engine.frameRadius())**2);
  }
  assert.equal(new Set(fills.values()).size,4);
  state.p[2]=1;
  const faces=engine.toricAnalysis(fan).faces;
  assert.equal(engine.orbitSum(faces),'4 + 6 + 4 + 1 = 15');
  const cutFaces=()=>{
    const shapes=new Map();
    for(const part of exactSliceData(fan).parts)
      engine.toricCut(shapes,fan,part.analysis,(part.vertices||[part.point]).map(v=>engine.projectFramePoint(v.y,view)));
    return shapes;
  };
  const view={ratio:1,scale:40,centerX:200,centerY:200};
  state.p[2]=0;
  assert.equal(cutFaces().get('0').points.length,1);
  state.p[2]=1;
  const cuts=cutFaces();
  assert(!cuts.has('0'));
  assert.equal(cuts.get('0,0,1').points.length,1);
  assert.equal(cuts.get('0,0,1|1,0,0').points.length,2);
  assert(cuts.get('0,0,1|0,1,0|1,0,0').points.length>=3);
  dimension(2);
  const plane={id:'plane',data:engine.makeToricFanData(2),visibleSlice:true};
  const weighted={id:'weighted',data:engine.makeToricFanData(2,'weighted-projective-space'),visibleSlice:true};
  const hint=(obj,f,m)=>{
    state.objects=[obj]; mode=m; engine.pickToricFace(obj,f);
    return engine.toricInteractionHint();
  };
  const planeFaces=engine.toricAnalysis(plane).faces, ray=planeFaces[2], corner=planeFaces.find(f=>f.label==='σ₃');
  assert.equal(engine.orbitSum(planeFaces),'3 + 3 + 1 = 7');
  const badFace=engine.toricAnalysis(weighted).faces.find(f=>!f.smooth);
  for(const m of ['orbit','closure','chart']) {
    for(const f of [corner,ray,planeFaces[0]]) assert.equal(hint(plane,f,m),'');
    assert.equal(hint(weighted,badFace,m),'The chart of cone(ρ₁, ρ₃) is singular.');
  }
  mode='orbit';
  const dots=[], stack=[], noop=()=>{}, ctx={
    save(){stack.push({fillStyle:this.fillStyle,strokeStyle:this.strokeStyle,globalAlpha:this.globalAlpha,lineWidth:this.lineWidth,dashed:this.dashed,dashes});},
    restore(){const saved=stack.pop();dashes=saved.dashes;Object.assign(this,saved);},
    beginPath:noop,rect:noop,clip:noop,stroke:noop,
    moveTo:noop,lineTo:noop,closePath:noop,fill:noop,arc:(x,y)=>dots.push([x,y])};
  const captions=[], outlines=[];
  let path=[],dashes=[];
  ctx.fillText=(text,x,y)=>{ captions.push(text); assert(Math.hypot(x-200,y-(text==='area 2'?240:200))>8,'centre is clear'); };
  ctx.setLineDash=d=>{dashes=Array.from(d);};
  ctx.strokeText=noop;
  ctx.moveTo=(x,y)=>{path=[[x,y]];};
  ctx.lineTo=(x,y)=>path.push([x,y]);
  ctx.stroke=function(){if(this.lineWidth===1.4) {assert.equal(this.strokeStyle,'#2c6f78');outlines.push({path,dashes});}};
  const draw=object=>{
    dots.length=state.pickCandidates.length=state.toricConePickCandidates.length=0;
    engine.drawToricConeProjection(ctx,view,object,{lineWidth:1,pointSize:4});
    return dots;
  };
  const hit=(x,y)=>engine.toricConeCandidatesAt(200+40*x,200-40*y)[0]?.face;
  assert.deepEqual(draw(plane),[[200,200]]);
  assert.deepEqual(Array.from(state.pickCandidates,c=>c.vertexKey),['toric-origin']);
  assert.equal(hit(1,0).rayLabels[0],'ρ₁','the ray remains selectable at its first lattice point');
  engine.drawExactSliceObject(ctx,view,plane);
  assert.deepEqual([[1.4,1.3],[-1.6,1],[1,-1.7],[1.7,0],[0,1.7],[-1.5,-1.5],[0,0]].map(([x,y])=>hit(x,y).rayLabels.join()),
    ['ρ₁,ρ₂','ρ₂,ρ₃','ρ₁,ρ₃','ρ₁','ρ₂','ρ₃','']);
  assert.deepEqual(draw(weighted),[[200,200]],'no extra dots on selected rays');
  assert.deepEqual(captions,['area 2']);
  assert.deepEqual(outlines.splice(0),[{path:[[200,200],[240,200],[200,280],[160,280]],dashes:[]}]);
  engine.drawExactSliceObject(ctx,view,weighted);
  assert.equal(hit(1,-1.7).smooth,false);
  assert.equal(hit(1.4,1.3).smooth,true);
  assert.equal(hit(-1.6,1).smooth,true);
  dimension(3);
  fan.visibleSlice=true;
  assert.equal(hint(fan,faces.find(f=>f.label==='σ₄'),'chart'),'');
  assert.equal(hint(fan,faces[1],'closure'),'');
  const space={id:'space',visibleProjection:true,data:engine.makeToricFanData(3,'weighted-projective-space')};
  const singularCorner=engine.toricAnalysis(space).faces.find(f=>!f.smooth&&!f.orbitDimension);
  for (const m of ['orbit','closure','chart']) {
    hint(space,singularCorner,m);
    draw(space);
    assert.equal(captions.at(-1),'volume 2');
    assert.equal(outlines.length,12,'all twelve box edges');
    assert(outlines.splice(0).every(line=>line.dashes.length && line.path.length===2));
    hint(space,engine.toricAnalysis(space).faces[0],m);
    draw(space);
  }
  assert.equal(captions.length,4,'no boxes on smooth faces');
  const square={id:'square',visibleSlice:true,data:{objectType:'toric-cone',generators:toric.presetGenerators('square-cone',3)}};
  assert.match(hint(square,engine.toricAnalysis(square).faces.at(-1),'orbit'),/is singular \(4 rays in dimension 3\)\.$/);
  const ink=[], paint={...ctx,
    beginPath(){this.center=null;}, setLineDash(dash){this.dashed=!!dash.length;},
    arc(x,y,r){this.center=[(x-view.centerX)/view.scale,(view.centerY-y)/view.scale];this.radius=r;},
    fill(){ink.push([this.center?'point':'fill',this.fillStyle,this.center,this.globalAlpha,this.radius]);},
    stroke(){ink.push([this.center?'hollow':this.dashed?'dash':'stroke',this.strokeStyle,this.center,this.globalAlpha]);}
  };
  const palette=['#7b5cb8','#2f8f7f','#c95f93','#4f73c6'];
  const marked=(object,face)=>{
    engine.pickToricFace(object,face);
    ink.length=0;
    state.toricConePickCandidates=[];
    if(object.visibleProjection) engine.drawObject(paint,view,object);
    if(object.visibleSlice) engine.drawExactSliceObject(paint,view,object);
    const own=object.style?.color||'#2f7d70';
    return ink.filter(([op,color,,alpha])=>alpha===(op==='fill'?(object.data.polytope ? .35 : .45):1) &&
      (color===own||(['point','fill'].includes(op)&&palette.includes(color)))).map(([op])=>op);
  };
  for(const n of [2,3]) {
    dimension(n);
    const poly=polytope(n,toric.presetFan('projective-space',n));
    const P={id:'P',data:{objectType:'fan-polytope',polytope:poly},visibleProjection:true,visibleSlice:false};
    state.objects=[P];
    state.toricConePickCandidates=[];
    engine.drawObject(ctx,view,P);
    assert.equal(hit(-1,-1).dimension,n,'a projected corner beats incident edges');
    assert.equal(hit(-1,0.5).dimension,n-1);
    if(n===3) assert.equal(hit(1,1).rayLabels.join(),'ρ₃,ρ₄');
    assert(!hit(-2,-2));
    assert.deepEqual(marked(P,hit(-1,-1)),['point']);
    assert.equal(ink.at(-1)[1],palette[poly.colorIndices[hit(-1,-1).corners[0]]]);
    assert.deepEqual(marked(P,hit(-1,0.5)),['stroke','hollow','hollow']);
    const interior=marked(P,poly.faces[0]);
    assert.equal(interior.filter(op=>op==='fill').length,1);
    assert.equal(interior.filter(op=>op==='hollow').length,n+1);
    assert(interior.filter(op=>op==='dash').length>=3);
    mode='closure';
    assert.deepEqual(marked(P,hit(-1,0.5)),['stroke','point','point']);
    mode='chart';
    const chart=marked(P,hit(-1,-1));
    assert.equal(chart.filter(op=>op==='fill').length,1);
    assert.equal(chart.filter(op=>op==='point').length,1);
    if(n===2) assert.deepEqual(chart,['fill','dash','stroke','stroke','hollow','hollow','point']);
    mode='orbit';
    P.visibleProjection=false; P.visibleSlice=true;
    state.toricConePickCandidates=[];
    if(n===3) state.p[2]=1;
    engine.drawExactSliceObject(ctx,view,P);
    assert.equal(hit(-1,-1).dimension,2);
    assert.equal(hit(-1,0.5).rayLabels.join(),'ρ₁');
    assert.equal(hit(0,-0.5).key,'0');
    P.visibleProjection=n===2;
    assert.deepEqual(marked(P,hit(-1,-1)),['point']);
    assert.deepEqual(marked(P,hit(-1,0.5)),['stroke','hollow','hollow']);
    assert.equal(engine.toricInteractionHint(),'');
    mode='closure';
    assert.deepEqual(marked(P,hit(-1,0.5)),['stroke','point','point']);
    mode='orbit';
    assert.deepEqual(marked(P,hit(0,-0.5)),['fill','dash','dash','dash','hollow','hollow','hollow']);
    if(n===2) {
      // The slice visits vertices in boundary order, independently of the cone list.
      const corners=ink.filter(([op,color])=>op==='point'&&!['#fffefa','#fffdf8'].includes(color)).slice(-3);
      exactSliceData(plane).parts.forEach((part,i)=>{
        const [,color]=corners.find(([, ,p])=>p.every((v,j)=>Math.abs(v-poly.points[i][j])<1e-8));
        assert.equal(color,part.fill,'corner '+i+' matches its cone');
      });
    }
    assert.equal(engine.toricInteractionHint(),'');
    if(n===3) {
      state.p[2]=3;
      assert.equal(exactSliceData(P).kind,'point');
      state.p[2]=4;
      assert.equal(exactSliceData(P).kind,'empty');
    }
    selection=null;
  }
  dimension(2);
  {
    const source={ambientDimension:2,generators:toric.presetGenerators('singular-simplicial',2)};
    const dual={id:'dual',name:'σ^\\vee',labels:true,visibleSlice:true,data:{objectType:'toric-cone',functions:true,...toric.dualCone(source)}};
    const saved=engine.serializableObject({...dual,name:'\\sigma^\\vee',plainName:'σ∨'});
    const restored=engine.normalizeImportedSourceObject(saved);
    assert.equal(restored.plainName,'σ∨','Back keeps the display name for the ring caption');
    state.objects=[dual]; state.pickCandidates=[];
    const dualAnalysis=engine.toricAnalysis(dual), full=dualAnalysis.faces.at(-1), origin=dualAnalysis.faces[0];
    assert.equal(engine.toricInteractionHint(),'ℂ[σ∨ ∩ N*] = ℂ[x₁²/x₂, x₁, x₂] ≅ ℂ[z₁, z₂, z₃]/(z₁z₃ − z₂²)');
    const labels={...view};
    engine.drawFunctions(ctx,labels,dual,dual.data.dual.chart);
    const point=engine.nearestPickCandidate(280,200);
    assert.equal(point.vertexKey,'function:2,0');
    state.selectedVertex=point;
    assert.equal(engine.toricInteractionHint(),'2e₁* represents the basis element x₁².');
    engine.drawSelectedVertex(paint,view);
    assert.deepEqual(ink.at(-1),['point','#174e83',[2,0],1,7]);
    assert.equal(labels.toricLabels.length,3);
    const ring='ℂ[σ∨ ∩ N*] = '+dual.data.dual.chart.ring;
    for(const [x,y,text] of [[3,2,'3e₁* + 2e₂* represents the basis element x₁³x₂².'],[2,-1,'2e₁* − e₂* represents the basis element x₁²/x₂.'],[0,0,'0 represents the basis element 1.']]) {
      state.selectedVertex=engine.nearestPickCandidate(200+x*40,200-y*40);
      for(const labels of [true,false]) { dual.labels=labels; assert.equal(engine.toricInteractionHint(),text); }
    }
    state.selectedVertex=null;
    assert.equal(engine.toricInteractionHint(),ring);
    const bare={...view};
    state.viewport.showLabels=true;
    engine.drawFunctions(ctx,bare,dual,dual.data.dual.chart);
    assert(!bare.toricLabels,'the dual has its own Labels option');
    state.viewport.showLabels=false;
    assert.equal(hint(dual,origin,'orbit'),ring);
    assert.equal(selection.face,'generator-1|generator-2');
    dual.data.functions=false;
    assert.equal(hint(dual,full,'orbit'),'');
    dual.visibleProjection=true;
    const painted=[], strokes=[];
    const brush={...paint,fill(){if(!this.center) painted.push([this.globalAlpha,path]);paint.fill.call(this);},
      stroke(){if(this.lineWidth>=4) strokes.push(path);paint.stroke.call(this);}};
    const region=dim=>{
      ink.length=painted.length=strokes.length=0;
      const match=dual.data.dual.faces.find(f=>f.dimension===dim && (!dim || f.rayIndices.includes(0)));
      engine.pickToricFace(dual,dualAnalysis.faces.find(f=>f.key===match.dualKey));
      engine.drawExactSliceObject(brush,view,dual);
      engine.drawObject(brush,view,dual);
      assert(ink.some(([op,,p])=>op==='point'&&String(p)==='0,0'));
      assert(!ink.some(([op])=>op==='hollow'||op==='dash'));
    };
    region(1);
    assert.equal(painted[0][0],.85*.4*.22);
    assert.equal(painted[1][0],.85*.22);
    assert(painted[0][1].some(([x,y])=>x>200&&y>200));
    assert(strokes.some(line=>line.every(([x])=>x===200)&&line.some(([,y])=>y>200)&&line.some(([,y])=>y<200)));
    region(0);
    assert.equal(painted[0][1].filter(([x,y])=>x!==200&&y!==200).length,4);
    assert.equal(strokes.length,0);
    const sigma={id:'sigma',visibleSlice:true,data:{...source,objectType:'toric-cone'}};
    assert.deepEqual(marked(sigma,engine.toricAnalysis(sigma).faces[1]),['stroke','point']);
    selection=null;
    state.objects=[dual];dual.data.functions=true;
    for (const [a,b] of [[3,4],[6,7]]) {
      dual.data.dual.chart=toric.dualCone({ambientDimension:2,generators:[[1,0],[a,b]].map(coordinates=>({coordinates}))}).dual.chart;
      assert.equal(engine.toricInteractionHint(),a===3?'ℂ[σ∨ ∩ N*] = ℂ[x₁⁴/x₂³, x₁³/x₂², x₁²/x₂, x₁, x₂]':'ℂ[σ∨ ∩ N*] has 8 minimal generators.');
    }
    dual.data.dual.chart=toric.dualCone({ambientDimension:3,generators:toric.presetGenerators('square-cone',3)}).dual.chart;
    assert.match(engine.toricInteractionHint(),/^ℂ\[σ∨ ∩ N\*\] = ℂ\[[^\]]+\]$/);
    const P={id:'P',visibleSlice:true,data:{objectType:'fan-polytope',coordinates:true,polytope:polytope(2,toric.presetFan('projective-space',2))}};
    assert.match(hint(P,P.data.polytope.faces[1],'chart'),/\nGlued where x₂ ≠ 0\.$/);
    selection=null;
    for (const n of [3,4]) {
      dimension(n);
      const section={id:'section',data:{objectType:'toric-cone',...toric.dualCone({ambientDimension:n,generators:toric.presetGenerators('positive-orthant',n)})}};
      state.p[2]=1;
      state.pickCandidates=[];
      engine.drawFunctions(ctx,{...view},section,section.data.dual.chart);
      assert(state.pickCandidates.length>4 && state.pickCandidates.every(p=>p.ambient[2]===1));
      state.p[2]=.5;
      state.pickCandidates=[];
      engine.drawFunctions(ctx,{...view},section,section.data.dual.chart);
      assert.equal(state.pickCandidates.length,0);
    }
    dimension(2);
  }
  mode='orbit';
  assert.deepEqual(marked(plane,corner),['fill','dash','dash','hollow']);
  assert.equal(ink.find(([op,,,alpha])=>op==='fill'&&alpha===.45)[1],palette[2]);
  assert.equal(ink.filter(([op,,,alpha])=>op==='fill'&&alpha<.1).length,3,'all cones fade');
  mode='closure';
  marked(plane,planeFaces[0]);
  assert.deepEqual(ink.filter(([op,,,alpha])=>op==='fill'&&alpha===.45).map(([,c])=>c).sort(),palette.slice(0,3).sort());
  assert.deepEqual(marked(plane,ray),['fill','fill','dash','dash','stroke','hollow']);
  mode='chart';
  assert.deepEqual(marked(plane,corner),['fill','stroke','stroke','point']);
  const half={id:'half',visibleSlice:true,data:{objectType:'toric-cone',generators:[[0,1],[0,-1],[1,0]].map((coordinates,i)=>({id:'h'+i,coordinates}))}};
  state.objects=[half];
  assert.deepEqual(draw(half),[[200,200]]);
  engine.drawExactSliceObject(ctx,view,half);
  assert.equal(hit(0,-1.5).dimension,1);
  assert.equal(hit(1,1).dimension,2);
  assert(!hit(-1,1));
  assert.deepEqual(marked(half,hit(0,-1.5)),['stroke']);
  assert.deepEqual(marked(half,hit(1,1)),['fill','stroke']);
  assert.equal(engine.toricInteractionHint(),'');
  mode='orbit';
  const cone={id:'single',data:{objectType:'toric-cone',generators:[{id:'a',coordinates:['2','2']},{id:'b',coordinates:['1','9']}]}};
  assert.deepEqual(draw(cone),[[200,200]]);
  assert.equal(hit(1,1).dimension,1,'nonprimitive generator still gives a selectable ray');
  dimension(3);
  const singular={id:'singular',visibleSlice:true,data:{objectType:'toric-cone',generators:[
    {id:'a',coordinates:['1','0','0']},{id:'b',coordinates:['-1','-2','0']}
  ]}};
  state.objects=[singular];
  engine.pickToricFace(singular,engine.toricAnalysis(singular).faces.find(f=>!f.smooth));
  assert.equal(engine.toricInteractionHint(),'The chart of cone(v₁, v₂) is singular.');
  dimension(2);
  state.objects=[plane];
  state.selectedVertex=state.pickCandidates[0]={objectId:'lattice',vertexKey:'m',latticePoint:true,ambient:[2,1]};
  assert.equal(engine.toricInteractionHint(),'u = (2, 1): div(χᵘ) = 2D₁ + D₂ − 3D₃.');
  state.selectedVertex=selection=null;
  state.pickCandidates=[];
  dimension(3);
  const line={generators:[{coordinates:['1','0','0']},{coordinates:['-1','0','0']}]};
  const invalidFan={id:'invalid',visibleSlice:true,data:{objectType:'toric-fan',cones:[line]}};
  state.objects=[invalidFan];
  assert.equal(exactSliceData(invalidFan).kind,'empty');
  assert.equal(engine.toricInteractionHint(),'σ₁ contains a line. A fan needs cones without lines.');

  dimension(3);
  const lattice={id:'w',data:{dynkinType:'A',dynkinRank:3,basisRows:engine.fundamentalWeightMatrixRows('A')}};
  const term={module:'V',weight:[1,0,1],on:true,coefficient:1,dimension:15};
  const chi={visibleProjection:true,visibleSlice:false,data:{objectType:'character',lattice:'w',terms:[term],latticeBoundRadius:4,latticeBoundShape:'ball'}};
  state.objects=[lattice,chi];
  // Choose v3 parallel to a root. Both signs of that root project onto the zero weight.
  state.frame.push(state.frame.shift());
  const layer=characterLayer(chi);
  assert.deepEqual(Array.from(layer.projection,p=>p.value).sort(),[1,1,2,2,2,2,5]);
  assert.equal(layer.projection.reduce((s,p)=>s+p.value,0),15);
  assert.equal(layer.entries.length,0);
  assert.equal(layer.projection.find(p=>p.value===5).weight,null,'coinciding weights cannot be clicked');
  assert(layer.projection.filter(p=>p.value===1).every(p=>p.weight),'a single weight can be clicked');
  const before=engine.queries();
  state.frame=slicing.identity(3);
  chi.visibleSlice=true;
  assert.equal(characterLayer(chi).entries.find(p=>p.weight.every(x=>!x)).value,3);
  assert.equal(engine.queries(),before,'rotation and layer changes reuse computed weights, including zeroes');
  chi.data.terms.push({...term,coefficient:-1});
  assert.equal(characterLayer(chi).projection.length,0);
  chi.data.terms=[{...term,module:'M'}];
  assert.match(characterLayer(chi).projectionHint,/Only weights within the Point bound are added/);
  chi.data.terms=[term];
  state.viewport.boxRadius=1;
  assert.equal(characterLayer(chi).projectionHint,'Only weights within the Range are added.');
  chi.data.terms=[{...term,weight:[1,0,0],dimension:4},{...term,weight:[0,0,1],dimension:4,coefficient:-1}];
  assert.equal(characterLayer(chi).projectionHint,undefined);
  state.viewport.boxRadius=0.8;
  assert.equal(characterLayer(chi).projectionHint,'Only weights within the Range are added.','clipped signed weights can have zero total');
  state.viewport.boxRadius=10;
  chi.data.terms=[term];
  chi.data.latticeBoundRadius=7;
  assert.equal(characterLayer(chi).projection.reduce((s,p)=>s+p.value,0),15,'the bound of all lattice points does not limit a V');
  chi.data.terms=[{...term,module:'M'}];
  assert.equal(characterLayer(chi).projection.length,0);
  assert.match(chi.layer.note,/Too many weights/);
  console.log('math_workspace_slicing_test: arrow intersections, chamber rays, fan area and character projections passed');
}

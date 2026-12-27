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

// Load the workspace engine up to its DOM bootstrap, as in the character tests.
{
  const source=require('node:fs').readFileSync(__dirname+'/math_workspace/sources/js/higher_dimensional_slice_explorer.js','utf8');
  let selection=null;
  const engine=require('node:vm').runInNewContext(source.slice(0,source.indexOf('  window.SiteImportExportPageAdapter ='))+`
    let queries=0;
    const calculate=characterMath;
    characterMath=args=>{ queries+=args.weights.length; return calculate(args); };
    return {state,exactSliceData,drawableData,supportsExact2DSliceType,normalizeLayerVisibility,
      toricAnalysis,pickToricFace,selectedToricSlice,toricInteractionHint,drawToricConeProjection,drawExactSliceObject,toricConeCandidatesAt,
      makeToricFanData,polygonArea,frameRadius,fundamentalWeightMatrixRows,characterLayer,queries:()=>queries};
  })();`,{performance,window:{ToricConeMath:toric},options:{
    toricFace:key=>selection?.key===key?selection.face:null,pickToricFace:(key,face)=>selection={key,face}
  },
    document:{getElementById:()=>({hasAttribute:()=>true})}});
  const {state,exactSliceData,drawableData,characterLayer}=engine;
  const dimension=n=>Object.assign(state,{ambientDim:n,sliceDim:2,p:Array(n).fill(0),frame:slicing.identity(n),objects:[]});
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
  assert.equal(engine.selectedToricSlice(fan),null);
  engine.pickToricFace(fan,faces.find(face=>face.key==='0'));
  state.p[2]=0;
  assert.equal(engine.selectedToricSlice(fan).kind,'point');
  state.p[2]=1;
  for(const [key,kind] of [['0','empty'],['0,0,1','point'],['0,0,1|1,0,0','segment'],['0,0,1|0,1,0|1,0,0','polygon']]) {
    engine.pickToricFace(fan,faces.find(face=>face.key===key));
    const cut=engine.selectedToricSlice(fan);
    assert(!cut.uncomputed,cut.issue);
    assert.equal(cut.kind,kind);
  }
  dimension(2);
  const plane={id:'plane',data:engine.makeToricFanData(2),visibleSlice:true};
  const weighted={id:'weighted',data:engine.makeToricFanData(2,'weighted-projective-space'),visibleSlice:true};
  state.objects=[weighted];
  engine.pickToricFace(weighted,engine.toricAnalysis(weighted).faces.find(f=>!f.smooth));
  assert.equal(engine.toricInteractionHint(),'cone(ρ₁, ρ₃) gives a singular fixed point.');
  const dots=[], noop=()=>{}, ctx={save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,stroke:noop,
    moveTo:noop,lineTo:noop,closePath:noop,fill:noop,arc:(x,y)=>dots.push([x,y])};
  const view={ratio:1,scale:40,centerX:200,centerY:200};
  const draw=object=>{
    dots.length=state.pickCandidates.length=state.toricConePickCandidates.length=0;
    engine.drawToricConeProjection(ctx,view,object,{lineWidth:1,pointSize:4});
    return dots;
  };
  const hit=(x,y)=>engine.toricConeCandidatesAt(200+40*x,200-40*y)[0]?.face;
  assert.deepEqual(draw(plane),[[240,200],[200,160],[160,240],[200,200]]);
  engine.drawExactSliceObject(ctx,view,plane);
  assert.deepEqual([[1.4,1.3],[-1.6,1],[1,-1.7],[1.7,0],[0,1.7],[-1.5,-1.5],[0,0]].map(([x,y])=>hit(x,y).rayLabels.join()),
    ['ρ₁,ρ₂','ρ₂,ρ₃','ρ₁,ρ₃','ρ₁','ρ₂','ρ₃','']);
  assert.deepEqual(draw(weighted),[[240,200],[200,160],[160,280],[200,200]]);
  engine.drawExactSliceObject(ctx,view,weighted);
  assert.equal(hit(1,-1.7).smooth,false);
  assert.equal(hit(1.4,1.3).smooth,true);
  assert.equal(hit(-1.6,1).smooth,true);
  const cone={id:'single',data:{objectType:'toric-cone',generators:[{id:'a',coordinates:['2','2']},{id:'b',coordinates:['1','9']}]}};
  assert.deepEqual(draw(cone),[[240,160],[200,200]],'a nonprimitive generator is reduced and an out-of-view dot is omitted');
  dimension(3);
  const singular={id:'singular',visibleSlice:true,data:{objectType:'toric-cone',generators:[
    {id:'a',coordinates:['1','0','0']},{id:'b',coordinates:['-1','-2','0']}
  ]}};
  state.objects=[singular];
  engine.pickToricFace(singular,engine.toricAnalysis(singular).faces.find(f=>!f.smooth));
  assert.match(engine.toricInteractionHint(),/gives a singular orbit of dimension 1\.$/);
  dimension(2);
  state.objects=[plane];
  state.selectedVertex=state.pickCandidates[0]={objectId:'lattice',vertexKey:'m',latticePoint:true,ambient:[2,1]};
  assert.equal(engine.toricInteractionHint(),'m = (2, 1): div(χᵐ) = 2D₁ + D₂ − 3D₃.');
  state.selectedVertex=selection=null;
  state.pickCandidates=[];
  dimension(3);
  const line={generators:[{coordinates:['1','0','0']},{coordinates:['-1','0','0']}]};
  assert.equal(exactSliceData({id:'invalid',data:{objectType:'toric-fan',cones:[line]}}).kind,'empty');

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

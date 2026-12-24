'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'math_workspace',file),'utf8');
const source = read('sources/js/higher_dimensional_slice_explorer.js');
const adapter = read('build/editors/slicing_panels.mjs');
const labels = [];
// Run the workspace functions without initializing the calculator or a DOM.
const math = vm.runInNewContext(source.slice(0,source.indexOf('  window.SiteImportExportPageAdapter =')) +
  'const __sliceSceneUI = null;\n' + adapter.slice(adapter.indexOf('function __sceneDepthRange'),adapter.indexOf('function __syncSceneDepth')) +
  `return {compileTropicalPolynomial, computeTropicalCells, tropicalProjectionData, tropicalSurfaceOutline,
    tropicalNotationText, tropicalTermsToTex, tropicalTermsToAffineTex, tropicalTermsToAlgebraTex,
    tropicalAffineTermToText, tropicalAffineTermToTex, tropicalTermDisplay, identityFrame, state, tropicalProjectionCache,
    orthonormalizeFrameColumns, drawObject, exactTropicalSlice, makeObjectForType,
    serializableObject, normalizeImportedSourceObject, normalizeTropicalPolynomialData,
    drawTropicalCurveSlice, __planeEquation};
  })();`,{document:{
    getElementById:()=>({hasAttribute:()=>true,append:label=>labels.push(label)}),
    createElement:()=>({classList:{add(){}},style:{},dataset:{}})
  }});
const compile = (text,n=3,mode='max') => math.compileTropicalPolynomial(text,mode,n);
const cells = (text,n=3) => {
  const data = compile(text,n);
  return math.computeTropicalCells(data.terms,data.tropicalConvention,n);
};
const counts = result => {
  const counts = [result.vertices.length,0,0,0];
  for(const {lo,hi} of result.edges) counts[1+Number(!isFinite(lo))+Number(!isFinite(hi))]++;
  return counts;
};
const third = compile('max(0,1/3+x1)').terms.find(term=>term.coefficient);
assert.deepEqual({...math.tropicalTermDisplay(third,'affine')},{plain:'0.333333 + x_1',tex:'0.333333 + x_{1}'},'region labels stay short');
// Back and reopening a workspace restore the scene from this form.
const restoredFrame = math.normalizeImportedSourceObject({id:'F',kind:'geometry',data:{objectType:'workspace-frame',kind:'geometry',
  ambientDimension:3,points:[],edges:[],rays:[{origin:[0,0,0],direction:[2,0,0],length:2}]}});
assert.equal(restoredFrame.data.rays[0].length,2,'a restored Frame keeps the length of its arrows');
const cube = 'max(1,x1,-x1,x2,-x2,x3,-x3)';
for (const mode of ['min', 'max']) {
  const c = mode === 'max' ? 2 : -2;
  const data = compile(mode+'{0, x_2, x_1, x_3, -x_1, '+c+' + x2, x2}', 3, mode);
  assert.equal(math.tropicalNotationText(data, 'affine'), mode+'{0, '+c+' + x_2, x_1, x_3, -x_1}');
  assert.equal(math.tropicalNotationText(data, 'u'), 'p^0 + p^'+(c<0?'{-2}':'2')+' u2 + u1 + u3 + u1^-1');
  assert.equal(math.tropicalNotationText(data, 'tropical'), '0 ⊕ '+c+'⊗x_2 ⊕ x_1 ⊕ x_3 ⊕ x_1^-1');
  assert.equal(math.normalizeTropicalPolynomialData(data, 3).tropicalInput, data.tropicalInput);
  const resized = math.normalizeTropicalPolynomialData(data, 2);
  assert.equal(resized.terms.length, 4);
  assert.equal(math.tropicalNotationText(resized, 'affine'), mode+'{0, '+c+' + x_2, x_1, -x_1}');
}
const shifted = 'max(1+x1+x2+x3,2x1+x2+x3,x2+x3,x1+2x2+x3,x1+x3,x1+x2+2x3,x1+x2)';
const corners = Array.from({length:8},(_,i)=>[1,2,4].map(bit=>i&bit?1:-1).join(',')).sort();
for(const text of [cube,shifted,'max(1,x1,-x1,x2,-x2,x3,-x3,x1,-2)']) {
  const result = cells(text);
  assert.deepEqual(counts(result),[8,12,8,0]);
  assert.deepEqual(Array.from(result.vertices,v=>v.join(',')).sort(),corners);
}
for(let n=2;n<=8;n++) {
  const text='max(0,'+Array.from({length:n},(_,i)=>'x'+(i+1)).join(',')+')';
  const result=cells(text,n);
  assert.deepEqual(counts(result),[1,0,n+1,0]);
  assert(result.vertices[0].every(x=>x===0));
}
assert.deepEqual(counts(cells('max(0,x1,x2)')),[0,0,0,1]);
assert.deepEqual(counts(cells('max(0,x1,x2)',4)),[0,0,0,0]);
assert.deepEqual(counts(cells('max(0,x1)')),[0,0,0,0]);
// Several independent triples tie along the same line. The final term never wins.
assert.deepEqual(counts(cells('max(0,2x1,2x2,x1+x2,-1+x1)')),[0,0,0,1]);
assert.deepEqual(counts(cells('max(0,2x1,2x2,2x3,-1+x1+x2)')),[1,0,4,0]);
const rayDirections = result => Array.from(result.edges,({direction,lo})=>
  direction.map(x=>x*(isFinite(lo)?1:-1)).join(',')).sort();
const mirrored=cells('min(0,x1,x2,x3)');
assert.deepEqual(rayDirections(mirrored),['-1,-1,-1','0,0,1','0,1,0','1,0,0']);
assert.deepEqual(rayDirections(cells('max(0,x1,x2,x3)')),['-1,0,0','0,-1,0','0,0,-1','1,1,1']);
const many = Array.from({length:86},(_,i)=>({coefficient:-i,exponent:[i,i*i,i*i*i]}));
const limited=math.computeTropicalCells(many,'max',3);
assert(limited.capped);
assert.deepEqual(counts(limited),[0,0,0,0]);
const facets=math.tropicalSurfaceOutline(Array.from({length:16},(_,i)=>({
  coefficient:0,exponent:Array.from({length:8},(_,j)=>i+j)
})),'max',8,4);
assert(facets.capped && !facets.segments.length,'combined facet limit, no partial outline');

const project = (text,p,outline=false) => {
  const n=p.length;
  Object.assign(math.state,{p,ambientDim:n,frame:math.identityFrame(n)});
  math.state.viewport.showSurfaceOutline=outline;
  return math.tropicalProjectionData({name:'T',data:compile(text,n)});
};
const main = project(cube,[0,0,0]);
assert.equal(main.points.length,8);
assert.equal(main.segments.length,20);
const cached = math.tropicalProjectionCache.values().next().value;
const outlined = project(cube,[0,0,3],true);
assert.equal(math.tropicalProjectionCache.values().next().value,cached);
assert.deepEqual(outlined.segments,main.segments);
assert.equal(outlined.points.length,8);
assert(outlined.outline.length>0);
for(const [a,b] of outlined.outline) {
  const h=4/Math.sqrt(3);
  assert(a.some((x,i)=>Math.abs(x)===h && x===b[i]));
  assert([...a,...b].every(x=>Math.abs(x)<=h+1e-9));
}
assert.equal(project('max(0,x1,x2)',[0,0,5.3]).segments[0].map(p=>p[2]).sort().join(','),'-6,6');
assert.equal(project('max(0,x1,x2)',[0,0,0]).points.length,0);
assert.equal(project('max(0,x1,x2)',[0,0]).segments.length,3);
assert.equal(project('max(0,x1)',[0,0,0]).projectionHint,'T has no edges to project.');
const outside=project('max(0,x1,x2)',[5,0,0]);
assert(!outside.segments.length && !outside.projectionHint);
assert.equal(project('max(0,x1,x2,x4)',[0,0,0,5]).segments.length,0,'q4 is relative to p');
assert.equal(project('max(0,x1,x2,x4)',[0,0,0,2]).segments.length,1);
assert.equal(project(JSON.stringify(many),[0,0,0]).projectionHint,'T has too many terms to project.');
const fresh=math.makeObjectForType('tropical-polynomial','T');
assert(fresh.visibleProjection && fresh.visibleSlice);
for(const visibleProjection of [true,false]) {
  const saved=math.serializableObject({...fresh,visibleProjection});
  const restored=math.normalizeImportedSourceObject(JSON.parse(JSON.stringify(saved)));
  assert.equal(restored.visibleProjection,visibleProjection);
  assert(restored.visibleSlice);
}

// Exercise the shared renderer and slice calculation independently of Edge.
const object={id:'T',name:'T',data:{...compile(cube),objectType:'tropical-polynomial',tropicalNotationMode:'u'}};
Object.assign(math.state, {p:[0,0,0],frame:math.identityFrame(3),ambientDim:3});
const colors = text => new Map(math.exactTropicalSlice({id:'T',data:compile(text)}).districts.map(d => [d.label,d.color]));
const before = colors('max(1,x1,x2,x3)'), after = colors('max(1,x1,x2,x3,-x1,-x2,-x3)');
assert.equal(before.size,3);
for (const [label,color] of before) assert.equal(after.get(label),color,'appending preserves '+label);

assert.equal(math.__planeEquation([0,0,1],0.8),'x₃ = 0.80');
assert.equal(math.__planeEquation([-0.448,-0.42,0.788],-0.5),'−0.45x₁ − 0.42x₂ + 0.79x₃ = −0.50');
assert.equal(math.__planeEquation([0,-1,0.001],0),'−x₂ = 0.00');
// The central label moves below the Frame's arrows; picking stays at the centroid.
for (const [hasFrame,top] of [[false,'200px'],[true,'215px']]) {
  const ctx = {save(){},restore(){},beginPath(){},fill(){},closePath(){},moveTo(){},lineTo(){}};
  const region = math.exactTropicalSlice(object).districts.find(d => d.term.coefficient === 1);
  labels.length = 0;
  math.state.tropicalDistrictPickCandidates = [];
  math.drawTropicalCurveSlice(ctx,{centerX:400,centerY:400,scale:80,ratio:2,hasFrame},object,{districts:[region],notationMode:'affine',segments:[]});
  assert.equal(labels[0].dataset.mathPlain,'1');
  assert.equal(labels[0].style.left+' '+labels[0].style.top,'200px '+top);
  assert.equal(math.state.tropicalDistrictPickCandidates[0].frameCoords.join(),'0,0');
}
for(const columns of [math.identityFrame(3),[[2,1,-1],[0,2,1],[1,-1,3]],[[1,2,3],[2,1,-1],[1,1,1]]]) {
  const {frame}=math.orthonormalizeFrameColumns(columns,3);
  let baseline;
  for(const depth of [0,0.42,-0.75]) {
    Object.assign(math.state,{p:frame[2].map(x=>depth*x),frame,pickCandidates:[]});
    const edges=[],widths=new Set();
    const ctx={
      save(){},restore(){},beginPath(){},clip(){},rect(){},arc(){},fill(){},
      moveTo(x,y){this.start=[x,-y];},lineTo(x,y){this.end=[x,-y];},
      stroke(){edges.push([...this.start,...this.end]);widths.add(this.lineWidth);}
    };
    math.drawObject(ctx,{centerX:0,centerY:0,scale:1,ratio:1},object);
    assert.equal(edges.length,20);
    assert.equal(math.state.pickCandidates.length,8);
    assert(widths.size>1,'depth effect shades the projected edges');
    const endpoints=edges.flat().map(x=>Math.round(x*1e8)||0);
    if(baseline)assert.deepEqual(endpoints,baseline,'projection is invariant under depth changes');
    baseline=endpoints;
    const slice=math.exactTropicalSlice(object);
    for(const mode of ['u','affine','tropical']) assert.equal(math.exactTropicalSlice({...object,data:{...object.data,tropicalNotationMode:mode}}).notationMode,mode,'region labels follow the chosen notation');
    const corners=slice.segments.flatMap(s=>[s.y0,s.y1]).filter(p=>p.every(x=>Math.abs(x)<3.999));
    assert(corners.length>=3);
    for(const [x,y] of corners) assert(edges.some(([a,b,c,d])=>{
      const dx=c-a,dy=d-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
      return Math.hypot(x-a-t*dx,y-b-t*dy)<0.002;
    }),'slice corner lies on a projected edge: '+[x,y]);
  }
}

for(const [text,expected] of [
  ['max(0,-x1)',[-1,0,0]],['max(0,x2-x1)',[-1,1,0]],['max(0,2x1-x1)',[1,0,0]],
  ['max(0,1/2x1+1/2x1)',[1,0,0]],['u1^-1',[-1,0,0]],['x_1^{-1}',[-1,0,0]],
  ['[[0,[-1,2,0]]]',[-1,2,0]]
]) assert(compile(text).terms.some(term=>term.exponent.join()===expected.join()),text);
for(const text of ['u1^-1.5','x_1^{1/2}','max(0,-1/2x1)','max(0,2x1-0.5x1)','[[0,[1,0.5,0]]]']) {
  assert.throws(()=>compile(text),/integer/,text);
}
for(const mode of ['max','min']) {
  const data=compile(mode+'{0, 1 - x_1, -x_1 + 2x_2, -2 - 3x_2, -1/2 + x_1, 1/3 + 2x_3, 0.0000000000001 + x_2}');
  const labels=Array.from(data.terms,math.tropicalAffineTermToText);
  assert(labels.includes('1 - x_1') && labels.includes('-x_1 + 2x_2'));
  assert.equal(math.tropicalAffineTermToTex(data.terms[labels.indexOf('-x_1 + 2x_2')]),'-x_{1} + 2x_{2}');
  for(const text of [
    ...['u','affine','tropical'].map(notation=>math.tropicalNotationText(data,notation)),
    math.tropicalTermsToTex(data.terms),math.tropicalTermsToAffineTex(data.terms,mode),math.tropicalTermsToAlgebraTex(data.terms)
  ]) assert.deepEqual(compile(text,3,mode).terms,data.terms,text);
}
const zeros=compile('[[-0,[-0,1,0]]]');
assert(![zeros.terms[0].coefficient,...zeros.terms[0].exponent].some(x=>Object.is(x,-0)));
for(const mode of ['u','affine','tropical']) assert(!math.tropicalNotationText(zeros,mode).includes('-0'));
// Eight dimensions: the edges fit the limit, the outline of 16 facets does not.
const wide='max('+Array.from({length:16},(_,i)=>-i*i+Array.from({length:8},(_,k)=>'+'+((i>>(k%4))&1)*(k+1)+'x'+(k+1)).join('')+'+'+i+'x'+(i%8+1)).join(',')+')';
const origin8=Array(8).fill(0),plain8=project(wide,origin8),outlined8=project(wide,origin8,true);
assert(plain8.segments.length>0 && !plain8.projectionHint);
assert.equal(outlined8.projectionHint,'T has too many terms for Surface outline.');
assert.deepEqual(outlined8.segments,plain8.segments,'the edges stay when only the outline is too large');
console.log('Tropical cells, clipping, outlines, limits, signed exponents, notation order, colours and Frame label clearance passed');

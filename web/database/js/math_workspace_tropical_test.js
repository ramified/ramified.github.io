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

// Metric graphs and their Jacobians.
{
const model=require('./math_workspace_tropical.js'),topology=require('./math_workspace_topology.js');
const defaults=require('./math_workspace_defaults.js'),slicing=require('./math_workspace_slicing.js');
const objects=require('./math_workspace_objects.js'),places=require('./math_workspace_places.js');
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),diff=(a,b)=>a.map((x,i)=>x-b[i]);
function graph(n,pairs){
  const legs=Array.from({length:n},()=>[]),edges=pairs.map((pair,e)=>pair.map((v,i)=>{
    const h=e*2+i+1;legs[v].push(h);return h;
  }));
  return {genera:legs.map(()=>0),legs,edges};
}
const theta=graph(2,[[0,1],[0,1],[0,1]]),loops=graph(1,[[0,0],[0,0]]),bridge=graph(2,[[0,0],[0,1],[1,1]]);
const k4=graph(4,[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]]);
const cycle=graph(3,[[0,1],[1,2],[2,0]]);
assert.deepEqual(topology.presets.metric.map(p=>p.label),['Theta graph','Cycle','Dumbbell','K₄']);
assert.deepEqual(topology.presets.metric.map(p=>topology.normalize('dual-graph',p.data)),
  [theta,cycle,bridge,k4].map(g=>topology.normalize('dual-graph',{...g,metric:true,lengths:g.edges.map(()=>1)})));
const directed=graph(3,[[1,0],[1,2],[2,0],[0,2],[1,1]]);
const explorer=fs.readFileSync(require.resolve('./math_workspace/sources/js/higher_dimensional_slice_explorer.js'),'utf8');
const engine=vm.runInNewContext(explorer.slice(0,explorer.indexOf('  window.SiteImportExportPageAdapter ='))+
  'return {state,voronoiRelevantVectorsForBasis,drawJacobian};})();',
  {performance,document:{getElementById:()=>({hasAttribute:()=>true})},window:{MathWorkspaceTropical:model,MathWorkspacePlaces:places}});
function spanningTrees(n,edges,lengths){
  let total=0;
  for(let mask=0;mask<2**edges.length;mask++){
    const component=Array.from({length:n},(_,i)=>i);
    let count=0,product=1;
    edges.forEach(([u,v],i)=>{
      if(mask&(1<<i)){
        count++;
        const a=component[u],b=component[v];
        component.forEach((c,j)=>{if(c===b)component[j]=a;});
      }else product*=lengths[i];
    });
    if(count===n-1&&new Set(component).size===1)total+=product;
  }
  return total;
}
const determinant=m=>m.length?m[0].reduce((s,x,i)=>s+(-1)**i*x*determinant(m.slice(1).map(row=>row.filter((_,k)=>k!==i))),0):1;
for(const [g,lengths,expected] of [
  [theta,[1,1,1],3],[theta,[1,2,3],11],[theta,[2,1,1],5],[loops,[1,1],1],[bridge,[1,5,2],2],
  [k4,[1,1,1,1,1,1],16],[directed,[1,.5,2,3,1.25],16.875]
]){
  for(let base=0;base<g.genera.length;base++){
    const j=model.jacobian({...g,lengths,base});
    assert.equal(j.rank,g===k4||g===directed?3:2);
    close(determinant(j.gram),expected);
    close(determinant(j.basisRows)**2,spanningTrees(g.genera.length,j.edges,lengths));
    j.gram.forEach((row,i)=>row.forEach((x,k)=>close(x,j.basisRows.reduce((s,r)=>s+r[i]*r[k],0))));
    if(expected===3)for(const step of j.step)close(Math.hypot(...step),Math.sqrt(2/3));
    if(g===loops)close(dot(...j.step),0);
    if(g===bridge){assert.deepEqual(j.bridges,[1]);close(Math.hypot(...j.step[1]),0);}
    Object.assign(engine.state,{ambientDim:j.rank,frame:slicing.identity(j.rank),p:Array(j.rank).fill(0),sliceDim:2});
    const vectors=engine.voronoiRelevantVectorsForBasis(j.basisRows).vectors.map(v=>v.ambient);
    j.edges.forEach(([u,v],e)=>{
      const offset=diff(j.step[e],diff(j.pos[v],j.pos[u]));
      for(let i=j.rank-1;i>=0;i--){
        const coefficient=offset[i]/j.basisRows[i][i];
        close(coefficient,Math.round(coefficient));
        offset.forEach((x,k)=>offset[k]=x-coefficient*j.basisRows[k][i]);
      }
      const parts=model.clipSegment(j.pos[u],j.step[e],vectors);
      for(const p of parts.flat())for(const w of vectors)assert(dot(p,w)<=dot(w,w)/2+1e-8);
      close(parts.reduce((sum,[a,b])=>sum+Math.hypot(...diff(a,b)),0),Math.hypot(...j.step[e]));
    });
  }
}
// Use the very paths drawn by the Mosaic canvas, including reversed edges and self-loops.
const native=require('./math_workspace/sources/js/mosaic_calculator.js').__test;
const pen={beginPath(){},stroke(){},moveTo(){},quadraticCurveTo(){}};
for(const graph of [theta,loops,directed,bridge,k4]){
  const data=native.dualGraphDataFromStandardGraph(graph);
  const layout=native.calculateGraphLayout(data,600,400);
  const paths=()=>data.edges.map((edge,i)=>native.drawLayoutEdgePath(pen,layout,edge,i,true));
  const inside=()=>assert(layout.nodes.every(n=>n.x>=43.99&&n.x<=layout.width-43.99&&n.y>=43.99&&n.y<=layout.height-43.99));
  inside();
  paths().forEach((path,i)=>{
    const [u,v]=model.metric(graph).edges[i];
    for(const [t,id] of [[0,u],[1,v]]){
      const p=native.graphPosition(path,t), vertex=layout.nodeMap.get('v'+id);
      close(p.x,vertex.x);close(p.y,vertex.y);
    }
    for(const t of [.1,.4,.7]){
      const p=native.graphPosition(path,t),hit=native.nearestGraphEdge([path],p);
      close(hit.at,t);close(hit.distance,0);
    }
  });
  if(graph===theta)for(const [width,height] of [[360,210],[650,300],[600,550]]){
    native.fitGraph(layout,width,height);inside();
    const [a,b]=layout.nodes;
    assert(paths().some(p=>Math.abs((b.x-a.x)*(p[24].y-a.y)-(b.y-a.y)*(p[24].x-a.x))>10));
    for(let i=0;i<3;i++){
      native.settleGraph(layout,data,{metric:true,lengths:[1,1,1].with(i,2)});inside();
      const arc=paths().map(p=>p.at(-1).s);
      assert(arc.every((length,k)=>k===i||length<arc[i]),'length 2 is drawn longer than length 1');
    }
  }
}
// Run the actual canvas handlers with a high-DPI backing store. The new point
// can be dragged immediately, and each set of moves publishes only once.
{
  const {state,refs}=native, data=native.dualGraphDataFromStandardGraph(theta), strokes=[],labels=[];
  const context={...pen,save(){},restore(){},setTransform(){},clearRect(){},arc(){},fill(){},
    measureText:text=>({width:8*text.length}),stroke(){strokes.push(this.lineWidth);},strokeText(){},fillText:text=>labels.push(text)};
  const canvas=refs.dualGraphCanvas={style:{},getContext:()=>context,getBoundingClientRect:()=>({left:10,top:15,width:500,height:400})};
  const options=topology.normalize('dual-graph',{...theta,metric:true});
  const draw=()=>native.renderDualGraphVisualization(data);
  const old=global.window,oldRequest=global.requestAnimationFrame,oldCancel=global.cancelAnimationFrame;
  let frames=0,writes=0;
  try{
    global.window={devicePixelRatio:2,MathWorkspacePlaces:places};
    global.requestAnimationFrame=()=>++frames;global.cancelAnimationFrame=()=>{};
    Object.assign(state,{showDualGraphCanvas:true,graphOptions:options,dualGraphData:data,focusedEdge:1,
      setGraphPoints(points){writes++;options.points=points;draw();}});
    draw();assert.equal(canvas.width,1000);assert.deepEqual(strokes.slice(0,3),[2.8,5,2.8]);
    assert.deepEqual(labels,['1','1','1','p₀']);
    data.vertices[0].genus=3;labels.length=0;draw();
    assert.deepEqual(labels,['3','1','1','1','p₀'],'a metric graph keeps nonzero vertex genera');
    const layout=state.dualGraphLayout,before=JSON.stringify(layout.paths);
    const event=i=>{const p=native.graphPosition(layout.paths[i],.5);return {clientX:p.x+10,clientY:p.y+15,pointerType:'mouse',button:0,preventDefault(){}};};
    native.handleDualGraphPointerMove(event(0));assert.equal(canvas.style.cursor,'pointer');
    native.handleDualGraphPointerDown(event(0));
    assert.equal(writes,1);
    for(const i of [1,2,1,2])native.handleDualGraphPointerMove(event(i));
    assert.equal(frames,1);assert.equal(writes,1);
    native.handleDualGraphPointerUp(event(2));assert.equal(writes,2);
    assert.equal(options.points[0].edge,2);close(options.points[0].at,.5);
    assert(labels.includes('p₁'));
    native.handleDualGraphPointerMove(event(2));assert.equal(canvas.style.cursor,'grab');
    native.handleDualGraphPointerDown(event(2));native.handleDualGraphPointerUp(event(2));assert.equal(writes,2);
    assert.equal(layout,state.dualGraphLayout);assert.equal(JSON.stringify(layout.paths),before);
  }finally{global.window=old;global.requestAnimationFrame=oldRequest;global.cancelAnimationFrame=oldCancel;}
}
// Run the workspace adapter with the real input draft helper and a small DOM fixture.
{
  const adapter=read('build/editors/mosaic_panels.mjs'), doc={createElement:tag=>new Control(tag)};
  class Control extends EventTarget {
    constructor(tag){super();this.tagName=tag.toUpperCase();this.value='';this.ownerDocument=doc;this.children=[];}
    get childElementCount(){return this.children.length;}
    get firstChild(){return this.children[0];}
    append(...items){this.children.push(...items.filter(x=>typeof x==='object'));}
    replaceChildren(...items){this.children=[];this.append(...items);}
    querySelector(){return this.firstChild;}
    setAttribute(k,v){this[k]=v;}
    get valueAsNumber(){return this.value===''?NaN:Number(this.value);}
    get validity(){return {valid:Number.isInteger(this.valueAsNumber)};}
  }
  const graphPoints=new Control('div'),graphOptions={points:[{edge:0,at:.25,coefficient:1}]};
  const state={graphOptions,setGraphPoints(points){render(Object.assign(graphOptions,{points}));}};
  const render=vm.runInNewContext(adapter.slice(adapter.indexOf('function __graphCoefficients'),adapter.indexOf('const __mosaicGraphRender'))+
    '__graphCoefficients',{state,refs:{graphPoints},document:doc,window:{MathWorkspacePlaces:places,CalculatorInputSettings:require('./calculator_input_settings.js')}});
  render(graphOptions);
  const field=doc.activeElement=graphPoints.firstChild.firstChild;
  const draft=(text,expected)=>{
    field.value=text;field.dispatchEvent(new Event('input'));render(graphOptions);
    assert.equal(graphPoints.firstChild.firstChild,field);assert.equal(field.value,text);
    assert.equal(graphOptions.points[0].coefficient,expected);
  };
  assert.equal(field['aria-label'],'Coefficient of p₁');
  draft('',1);draft('-2',-2);draft('-23',-23);draft('0',-23);draft('',-23);
  field.dispatchEvent(new Event('change'));assert.equal(field.value,'-23');
  field.value='1.5';field.dispatchEvent(new Event('change'));assert.equal(field.value,'-23');
  field.value='0';field.dispatchEvent(new Event('change'));assert.equal(graphOptions.points.length,0);
}
const j=model.jacobian(loops),d={points:[{edge:0,at:.25,coefficient:2},{edge:1,at:.5,coefficient:-1}]};
assert.deepEqual(model.image(j,d),[.5,-.5]);assert.equal(model.degree(d),1);
// Exercise the actual projection code and the existing Voronoi outline in Node.
Object.assign(engine.state,{ambientDim:2,frame:slicing.identity(2),p:[0,0],sliceDim:2});
const view={centerX:150,centerY:150,scale:32,ratio:1};
const lines=[],widths=[],dots=[];
const ctx={save(){},restore(){},clip(){},beginPath(){},rect(){},moveTo(){},lineTo(){},arc(){},fill(){},
  stroke(){lines.push(this.strokeStyle);widths.push(this.lineWidth);},strokeText(){},fillText(name,x,y){dots.push([name,x,y]);}};
const jac={id:'J',name:'J',jacobian:j,graphData:{metric:true,...d},style:{}};
assert.equal(engine.drawJacobian(ctx,view,jac,[[0,0],[1,0]]),'D has degree 1: drawn as D − p₀.');
assert.deepEqual(lines,Array(4).fill('#2f7d70'));
assert.deepEqual(widths,[1.4,1.4,2.8,2.8]);
assert.equal(ctx.fillStyle,'#4f73c6');
assert.match(ctx.font,/^italic 18px "Cambria Math"/);
assert.equal(dots.length,1,'only the main copy is named');
lines.length=dots.length=0;
jac.style.copies='cell';
engine.drawJacobian(ctx,view,jac,[]);
assert.equal(dots.length,4,'all equivalent corners have dots');
assert.equal(new Set(dots.map(String)).size,4);
assert.equal(lines.filter(c=>c!=='#2f7d70').length,4,'the square outline');
jac.jacobian=model.jacobian(bridge);
jac.graphData={metric:false,points:[{edge:0,at:.25,coefficient:-1}]};
dots.length=0;
engine.drawJacobian(ctx,view,jac,[]);assert.equal(dots.length,0);
jac.graphData.metric=true;
assert.equal(engine.drawJacobian(ctx,view,jac,[]),'D has degree −1: drawn as D + p₀.\ne₂ is a bridge: in J it is one point.');
const axes=[[1,0],[-1,0],[0,1],[0,-1]];
assert.equal(model.representatives([1000000.5,-2.5],axes).length,4);
for(let n=4;n<=8;n++){
  const unit=slicing.identity(n),vectors=unit.concat(unit.map(v=>v.map(x=>-x)));
  const parts=model.clipSegment(Array(n).fill(.25),Array(n).fill(2),vectors);
  close(parts.reduce((sum,[a,b])=>sum+Math.hypot(...diff(a,b)),0),2*Math.sqrt(n));
  assert(parts.flat(2).every(x=>Math.abs(x)<=.5+1e-8));
}
close(model.clipSegment([.5,.5],[3,3],axes).reduce((s,[a,b])=>s+Math.hypot(...diff(a,b)),0),Math.sqrt(18));
assert.deepEqual(model.normalize({...theta,base:7,lengths:[2]}),{points:[],base:0,lengths:[2,1,1]});
assert.deepEqual(model.normalize({...loops,lengths:[2,3,0]}).lengths,[2,3]);
for(const x of [0,-1,NaN,Infinity])assert.throws(()=>model.normalize({...theta,lengths:[x]}));
for(const p of [{coefficient:0},{coefficient:.5},{at:1.1},{at:-.1},{edge:-1}])
  assert.throws(()=>model.normalize({...theta,points:[{...d.points[0],...p}]}));
assert.equal(model.jacobian({...bridge,genera:[3,2]}).genus,7);
assert.throws(()=>model.metric(graph(2,[])),/The graph must be connected\./);
const assets=[];
function create(kind,{data={}}={}){
  const supplied=defaults.assetData(kind,kind,data,create);
  const a={kind,type:kind,name:kind,id:kind,data:objects.normalize(kind,kind,supplied)};
  assets.push(a);return a;
}
const J=create('lattice',{data:{ambientDimension:2,basisMode:'graph-cycles'}}),[G]=assets;
assert.deepEqual(G.data,topology.normalize('dual-graph',{...theta,metric:true}));
assert.equal(J.data.graph,slicing.keyOf(G));
assert(!objects.capabilities.divisor&&!objects.capabilities['tropical-curve']);
assert(!('basisRows' in J.data));assert.deepEqual(slicing.refKeys(J),[slicing.keyOf(G)]);
assert.deepEqual(slicing.closure([slicing.keyOf(J)],assets).assets,[J,G]);
assert.deepEqual(slicing.issues(J,assets),[]);
const frame=create('frame',{data:{ambientDimension:2}});
const scene=()=>objects.contextFor({type:'geometry-view',refs:{asset:slicing.keyOf(J),nodes:[slicing.keyOf(J)],frame:slicing.keyOf(frame)}},assets);
// A 3 by 3 Mosaic board produces a 2-dimensional Jacobian.
const board=create('mosaic-space',{data:{lattice:'square',boundary:'grid',rows:3,cols:3}});
const diagram=create('mosaic-diagram',{data:{space:slicing.keyOf(board),diagramType:'dual',tiles:[
  [[0,1]],[[0,2]],[[1,2]],{type:'vertex',edges:[0,1,3]},[[0,2]],{type:'vertex',edges:[1,2,3]},[[3,0]],[[0,2]],[[3,2]]
].map((tile,i)=>({tile,row:Math.floor(i/3)+1,col:1+i%3}))}});
G.data.source=slicing.keyOf(diagram);
G.data=require('./math_workspace_topology.js').resolve(G,assets);
assert.equal(G.data.edges.length,3);
assert.deepEqual(slicing.issues(J,assets),[]);
const records=slicing.closure([slicing.keyOf(J)],assets).assets;
assert.deepEqual(records,[J,G,diagram,board]);
const imported=slicing.prepareImport({...J,dependencies:records.slice(1)},objects.normalize);
assert.deepEqual(slicing.issues(imported.records.at(-1),imported.records),[]);
const initial=scene();assert.deepEqual(initial.missing,[]);
const nativeSignature=vm.runInNewContext('(all,refs={})=>{const __key=a=>a.kind+":"+a.id;'+
  adapter.slice(adapter.indexOf('const sourceSignature=JSON.stringify'),adapter.indexOf('__rememberSliceViews(); __sliceSnapshot='))+'return sourceSignature;}');
const baseline=nativeSignature(records);
G.data.points=d.points;
assert.notEqual(scene().signature,initial.signature,'the editor receives the new marker');
assert.equal(nativeSignature(records),baseline,'dragging leaves the scene sources unchanged');
G.data.metric=!G.data.metric;
assert.equal(nativeSignature(records),baseline);
G.data.base=1;assert.notEqual(nativeSignature(records),baseline);G.data.base=0;
G.data.lengths=[1,2,3];close(determinant(slicing.materialize(J,assets).data.basisRows)**2,11);
G.data=k4;assert.equal(slicing.derivedDimension(J,assets).n,3);
G.data=graph(1,[[0,0]]);G.plainName='G₂';J.name='J₂';
assert.deepEqual(slicing.issues(J,assets),['J₂ needs 2 to 8 independent loops; G₂ has 1.']);
G.data=graph(2,[]);assert.deepEqual(slicing.issues(J,assets),['The graph must be connected.']);
console.log('PASS tropical graphs, all bases, spanning trees, arc lengths, cell crossings, divisors and live dependencies');
}

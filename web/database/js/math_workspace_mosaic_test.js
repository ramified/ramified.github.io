'use strict';
const assert=require('node:assert/strict'),mosaic=require('./math_workspace_mosaic.js'),objects=require('./math_workspace_objects.js'),defaults=require('./math_workspace_defaults.js');
const space={kind:'mosaic-space',id:'S1',data:mosaic.normalize('mosaic-space')};
const diagram={kind:'mosaic-diagram',id:'D1',data:mosaic.fromPayload('mosaic-diagram',{...space.data,diagramType:'dual',tiles:[{row:1,col:1,tile:null},{row:2,col:2,tile:{type:'vertex',edges:[0,3]},decoration:2}],view:{scale:3},display:{showCoords:true}},'mosaic-space:S1')};
assert.equal(diagram.data.tiles.length,1);assert.equal(diagram.data.tiles[0].decoration,2);
assert.equal(diagram.data.view,undefined);assert.equal(diagram.data.display,undefined);
assert.deepEqual(mosaic.issues(diagram,[space]),[]);
assert(mosaic.issues(diagram,[]).length);
const changed={...space,data:{...space.data,rows:6}},before=JSON.stringify(diagram);
assert(mosaic.issues(diagram,[changed]).length);assert.equal(JSON.stringify(diagram),before);
assert(mosaic.issues(diagram,[{...space,data:{...space.data,removedTiles:[{row:2,col:2}]}}]).length);
assert.throws(()=>mosaic.payload(diagram,[changed]));
assert.equal(mosaic.payload(diagram,[space]).tiles[0].decoration,2);
assert.throws(()=>mosaic.normalize('mosaic-space',{rows:1}));
assert.throws(()=>mosaic.normalize('mosaic-diagram',{tiles:[{row:0,col:1,tile:[]}]}));
assert.equal(defaults.assetData('mosaic-diagram','mosaic-diagram',{},kind=>{assert.equal(kind,'mosaic-space');return space;}).space,'mosaic-space:S1');
for(const kind of mosaic.kinds){assert(objects.inputKinds.includes(kind));assert.equal(objects.capabilityFor({kind}).open,'mosaic-view');}
assert.deepEqual(objects.panelResources('mosaic-diagram-input'),[],'Modify works without a native renderer');
assert.deepEqual(objects.panelResources('mosaic-space-input'),[],'Space Modify has no native renderer');
const fixture=mosaic.normalize('mosaic-space',{rows:3,cols:3,lattice:'square',
  removedTiles:[{row:2,col:2,index:4},{row:3,col:3,index:8}],
  cutEdges:[{left:{index:0},right:{index:1}},{left:{index:6},right:{index:7}}],
  gluedEdges:[
    {first:{index:0,dir:0},second:{index:1,dir:2},group:8,reversed:true},
    {first:{index:1,dir:1},second:{index:3,dir:0},group:9},
    {first:{index:2,dir:0},second:{index:0,dir:2},group:10},
    {first:{index:6,dir:1},second:{index:7,dir:1},group:11}
  ]});
const resized=mosaic.reshape(fixture,{rows:2,cols:4});
assert.deepEqual(resized.removedTiles,[{row:2,col:2,index:5}]);
assert.deepEqual(resized.cutEdges,[{left:{row:1,col:1,index:0},right:{row:1,col:2,index:1}}]);
assert.deepEqual(resized.gluedEdges.map(p=>p.group),[8,9],'keep sides of cuts and holes, discard interior and missing sides');
assert.equal(resized.gluedEdges[1].second.index,4);
assert(resized.gluedEdges[0].reversed);
const hex=mosaic.reshape(fixture,{lattice:'hexagonal'});
assert.deepEqual([hex.removedTiles,hex.cutEdges,hex.gluedEdges],[fixture.removedTiles,[],[]]);
assert.equal(fixture.gluedEdges.length,4);
assert.equal(mosaic.reshape({...hex,gluedEdges:[{first:{index:5,dir:1},second:{index:0,dir:3}}]},{cols:4}).gluedEdges.length,0);
assert.throws(()=>mosaic.reshape(fixture,{rows:1}));
assert.throws(()=>mosaic.reshape(fixture,{cols:21}));
assert.deepEqual(mosaic.reshape(fixture,{boundary:'wrapped'}),{...fixture,boundary:'wrapped'});

const session=new mosaic.SpaceSession();
session.update(fixture);
session.choose('glue-boundary');
session.open('h','loops');
session.open('b','billiard');
session.choose('billiard',{placing:true});
assert(session.placing);
session.choose('loops');
assert(!session.placing);
session.open('b','billiard');
assert.equal(session.motion,'board');
session.close('b');
assert.equal(session.action,'loops');
session.close('h');
assert.equal(session.action,'glue-boundary');
session.open('h','loops');
session.choose('boundary');
session.close('h');
assert.equal(session.action,'boundary','a later board edit choice survives panel closure');
session.loops.drawing=true;
session.ball={tileIndex:0,local:{x:0,y:0}};
session.update({...fixture,backgroundMetric:'hyperbolic'});
assert(session.loops.drawing&&session.ball,'a display metric does not change the surface');
session.update(resized);
assert(!session.loops.drawing&&!session.ball);
const frames=[];
global.requestAnimationFrame=step=>frames.push(step);
let steps=0;
const job=()=>steps++;
session.schedule(job);session.schedule(job);session.schedule(()=>steps++);
assert.equal(frames.length,1);
frames.shift()(17);
assert.equal(steps,2,'one clock advances loops and motion once each');
delete global.requestAnimationFrame;
session.choose('glue-boundary');
session.open('h','loops');
session.loops.drawn={classText:'a₁'};
session.dispose();
session.update(resized);
session.open('h','loops');
session.close('h');
assert.equal(session.action,'glue-boundary');
assert.equal(session.loops.drawn.classText,'a₁','a new renderer of the same surface keeps its curves');
const edge={row:2,col:3,tile:[[0,3]]};
const dual={...diagram.data,tiles:[...diagram.data.tiles,edge],halfEdgeDecorations:{'6:0':'a'}};
const link=mosaic.withDiagramType(dual,'link');
assert.deepEqual(link,{...dual,diagramType:'link',tiles:[edge],halfEdgeDecorations:{}});
assert.deepEqual(mosaic.withDiagramType(link,'dual'),{...link,diagramType:'dual'});
assert.equal(dual.tiles.length,2,'type change does not mutate the source');
const presets=require('./math_workspace_topology_preset_data.js'),preset=presets[0];
const large={...space,data:{...space.data,rows:7,cols:6}};
const drawing=mosaic.presetDiagram(large,preset);
assert.deepEqual(drawing.grid,{rows:7,cols:6,lattice:'hexagonal'});
assert.equal(drawing.space,diagram.data.space);
assert(!('pieces' in drawing));
assert.equal(mosaic.presetId(drawing,presets),preset.id);
assert.equal(mosaic.presetId({...drawing,tiles:[...drawing.tiles].reverse()},presets),preset.id,'cell order does not change the drawing');
for(const edits of [{diagramType:'dual'},{tiles:drawing.tiles.slice(1)},{inputHoles:[{row:1,col:1}]},{halfEdgeDecorations:dual.halfEdgeDecorations}]){
  assert.equal(mosaic.presetId({...drawing,...edits},presets),'');
}
assert.throws(()=>mosaic.presetDiagram(null,preset),/existing Mosaic space/);
const {row,col}=preset.tiles[0];
for(const patch of [{rows:4},{cols:4},{lattice:'square'},{removedTiles:[{row,col}]}]){
  assert.throws(()=>mosaic.presetDiagram({...space,data:{...space.data,...patch}},preset),{message:'This preset needs a hexagonal space of at least 5 × 5.'});
}
const topology=require('./math_workspace_topology.js');
const {reconnectTile}=require('./math_workspace/sources/js/mosaic_calculator.js').__test;
const pairing=tile=>tile.map(pair=>pair.slice().sort().join('-')).sort();
assert.deepEqual(reconnectTile([[3,0]]),[[3,0]]);
const triple=[
  [3,3,[[3,0],[4,1],[5,2]]],[3,4,[[3,2]]],[4,3,[[4,5]]],[4,2,[[5,4]]],
  [3,2,[[0,1]]],[2,2,[[1,0]]],[2,3,[[2,3]]]
].map(([row,col,tile])=>({row,col,tile}));
for(const tiles of [presets.find(p=>p.id==='trefoil').tiles,triple]){
  const source={...diagram,data:mosaic.fromPayload('mosaic-diagram',{...space.data,tiles},diagram.data.space)};
  const cell=source.data.tiles.find(t=>t.row===3&&t.col===3);
  const edges=cell.tile.flat().sort();
  for(let i=0;i<40;i++){
    const before=pairing(cell.tile);
    cell.tile=reconnectTile(cell.tile);
    assert.notDeepEqual(pairing(cell.tile),before);
    assert.deepEqual(cell.tile.flat().sort(),edges);
    assert.doesNotThrow(()=>topology.fromMosaic('knot',source,[space,source]),'connections stay closed');
  }
}
const context=objects.contextFor({type:'mosaic-statistics',refs:{asset:'mosaic-diagram:D1'}},[diagram,space]);
assert.equal(context.objects.asset.id,'S1');assert.deepEqual(context.missing,[]);
assert.equal(context.signature,objects.contextFor({type:'mosaic-statistics',refs:{asset:'mosaic-space:S1'}},[diagram,space]).signature,'background properties depend only on the shared space');
for(const property of mosaic.propertyPanels){
  const definition=objects.definitions.find(d=>d.id===property.id);
  assert.equal(definition.slots[0].kind,property.owner);
}
const retired=['pieces','pieceSets','sokoban','lianliankan','hex','billiards'];
for(const field of retired){
  const old={...diagram,data:{...diagram.data,[field]:[{row:3,col:3}]}};
  assert.match(mosaic.importNote([diagram,old]),/omitted/);
  assert.deepEqual(mosaic.normalize(old.kind,old.data),diagram.data);
  assert(!Object.hasOwn(mosaic.payload(old,[space]),field));
}
assert.equal(mosaic.importNote([{...diagram,data:{...diagram.data,pieces:[],sokoban:{}}}]),'');
const retiredPanels=['mosaic-wander','mosaic-local-geometry','mosaic-homology-cords'];
for(const id of retiredPanels)assert(!mosaic.propertyPanels.some(panel=>panel.id===id));
const oldLayout={assets:[],panels:[...retiredPanels.map((type,i)=>({id:['p','r','s'][i],type})),{id:'q',type:'mosaic-statistics'}],
  workspace:{tabs:['p','q','r','s'],panes:{primary:'p',secondary:'q'},split:true,inspectorSourceId:'p',inspectorOrder:['p','q']}};
topology.migrateWorkspace(oldLayout);
assert.deepEqual(oldLayout.panels.map(p=>p.id),['q']);
assert.deepEqual(oldLayout.workspace.tabs,['q']);
assert.equal(oldLayout.workspace.panes.primary,'q');
assert(!objects.definitions.some(d=>d.id==='mosaic-billiards'));
const legacyBall=(id,assetKey,type='mosaic-billiards')=>({id,assetKey,type,renderers:[{role:'property',snapshot:{ui:{controls:[]}}}]});
const migrated=topology.migrateWorkspace({assets:[],panels:[legacyBall('a','S'),legacyBall('b','T'),legacyBall('c','T','mosaic-poincare')],
  workspace:{tabs:['a','b','c'],panes:{primary:'a',secondary:'c'},inspectorOrder:['b','c']}});
assert.deepEqual(migrated.panels.map(p=>p.type),['mosaic-poincare','mosaic-poincare']);
assert.deepEqual(migrated.workspace.tabs,['a','c']);
assert.deepEqual(migrated.workspace.inspectorOrder,['c']);
assert.equal(migrated.panels[0].renderers[0].snapshot.ui.controls[0].value,'board');
const parked=legacyBall('d','T','mosaic-poincare');
parked.renderers[0].snapshot.model={entries:[['state',{entries:[]}]]};
const pair=topology.migrateWorkspace({assets:[],panels:[parked,legacyBall('e','T')]});
assert.equal(pair.panels.length,1);
assert.equal(pair.panels[0].renderers[0].snapshot.ui.controls[0].value,'board','keep the original moving ball');
assert(!mosaic.editTools['mosaic-diagram'].modes.includes('background'));
assert.deepEqual(objects.panelResources('mosaic-view',space),['mosaic']);
assert.deepEqual(objects.panelResources('mosaic-view',diagram),['mosaic','knot','link']);
assert.deepEqual(objects.panelResources('knot-info'),['knot','link']);
for(const type of ['dual-graph-view','dual-graph-divisors',...mosaic.propertyPanels.filter(p=>p.owner==='mosaic-space').map(p=>p.id)])
  assert.deepEqual(objects.panelResources(type,space),['mosaic'],type);
for(const [id,action] of [['mosaic-homology','loops'],['mosaic-poincare','billiard']]){
  const panel=mosaic.propertyPanels.find(p=>p.id===id);
  assert(!panel.canvas);
  assert.equal(panel.action,action);
}

const board=require('./math_workspace/sources/js/mosaic_calculator.js').__test;
const {state}=board;
const BH=require('./math_workspace/sources/js/background_homology.js');
const presetTopology={
  sphere:[2,true,0,'0'],torus:[0,true,0,'Z^2'],klein:[0,false,0,'Z ⊕ Z/2'],projective:[1,false,0,'Z/2'],
  genus2:[-2,true,0,'Z^4'],hex:[-2,true,0,'Z^4'],cube2:[2,true,0,'0'],cube3:[2,true,0,'0'],
  annulus:[0,true,2,'Z'],mobius:[0,false,1,'Z'],hole:[-1,true,1,'Z^2'],ramified:[1,true,1,'0']
};
assert.deepEqual(Object.values(mosaic.spacePresets).flat(),Object.keys(presetTopology));
for(const [id,expected] of Object.entries(presetTopology)){
  const data=mosaic.spacePreset(id);
  board.setTestBoard(data);
  const {eulerCharacteristic,orientable,boundaryComponents}=board.analyzeBackgroundSpace();
  const h=BH.analyze(board.backgroundHomologySnapshot());
  assert.deepEqual([eulerCharacteristic,orientable,boundaryComponents,h.group],expected,id);
  assert.equal(mosaic.spacePresetId({...data,gluedEdges:data.gluedEdges.slice().reverse()}),id);
  assert.equal(mosaic.spacePresetId({...data,boundary:'grid'}),'');
  assert.equal(mosaic.spacePresetId(mosaic.fromPayload('mosaic-space',board.buildFullExport())),id);
}

// Record actual board strokes, including the two sides of each group.
{
  board.setTestBoard(mosaic.spacePreset('hex'));
  board.setTestGeometry({radius:50,width:400,height:350,cells:Array.from({length:9},(_,i)=>({
    x:70+Math.sqrt(3)*50*(i%3+(Math.floor(i/3)%2)/2),y:80+75*Math.floor(i/3)
  }))});
  const strokes=[],fills=[],text=[];
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},arc(){},
    stroke(){strokes.push([this.strokeStyle,this.lineWidth]);},fill(){fills.push(this.fillStyle);},
    measureText:()=>({width:42}),strokeText(){},fillText:label=>text.push(label)};
  board.drawGluedBoundaryPairs(ctx);
  const edges=strokes.filter((_,i)=>!(i%2));
  assert.equal(edges.length,22);
  assert.equal(new Set(edges.map(([color])=>color)).size,11);
  const pair=state.gluedEdges[1];
  state.gluedHover={group:pair.group,pairIndex:1,edgeKey:pair.first.index+':'+pair.first.dir};
  strokes.length=0;
  board.drawGluedBoundaryPairs(ctx);
  assert.deepEqual(strokes[4],strokes[6]);
  assert.notEqual(strokes[4][0],edges[2][0]);
  assert.equal(strokes[4][1]*.75,edges[2][1]);
  assert.deepEqual(strokes[0],edges[0]);
  board.spaceView.role='mosaic-view';
  fills.length=0;
  board.drawBackgroundCuspOverlay(ctx);
  assert.equal(fills.length,0);
  state.showCusps=true;
  const dots=board.boardDots();
  board.drawBackgroundCuspOverlay(ctx);
  assert.equal(fills.filter(c=>c==='#d3e5df').length,18);
  assert.equal(dots.length,22);
  state.backgroundHoverCusp=dots[0];
  board.drawBackgroundCuspOverlay(ctx);
  assert.equal(fills.filter(c=>c==='#2f7d70').length,8);
  assert.deepEqual(text,['28π/3']);
  state.showCusps=false;
  state.backgroundHoverCusp=null;
  board.spaceView.role='';
}

for(const lattice of ['square','hexagonal']){
  const grid={rows:5,cols:5,boundary:'wrapped',lattice};
  board.setTestBoard(board.motionBoard(grid));
  assert.equal(board.analyzeBackgroundSpace().genus,1);
  assert.equal(grid.boundary,'wrapped');
  board.setTestBoard(board.motionBoard({...grid,boundary:'grid'}));
  assert.equal(board.analyzeBackgroundSpace().boundaryComponents,1);
}
board.setTestBoard({rows:5,cols:5,lattice:'square',backgroundAction:'glue-boundary'});
const cells=Array.from({length:25},(_,i)=>({x:10+20*(i%5),y:10+20*Math.floor(i/5)}));
board.setTestGeometry({radius:10,width:100,height:100,cells});
function glue(index,dir,other,opposite,length){
  board.toggleGlueBoundaryMulti({index,dir});
  assert.equal(state.backgroundChainLength,length);
  assert.equal(state.pendingGlueChains.first.length,length);
  board.beginSecondGlueBoundaryChain();
  board.toggleGlueBoundaryMulti({index:other,dir:opposite});
  board.beginSecondGlueBoundaryChain();
  assert.equal(state.pendingGlueChains,null);
}
for(const index of [20,15,10,5])board.toggleGlueBoundaryMulti({index,dir:2});
glue(0,2,4,0,5);
glue(0,3,24,1,5);
assert.equal(board.analyzeBackgroundSpace().genus,1);
assert(board.toggleBackgroundTile(12));
glue(7,1,17,3,1);
glue(11,0,13,2,1);
const result=board.analyzeBackgroundSpace();
assert.deepEqual([result.genus,result.eulerCharacteristic,result.cusps,result.boundaryComponents],[2,-2,1,0]);
// Exercise the workspace conversion of the actual glued board, independently
// of the pure solver's fixtures. The panel must preserve every generator.
const SurfaceLoops=require('./math_workspace/sources/js/surface_loops.js');
assert.equal(mosaic.spacePresetId(board.buildFullExport()),'genus2');
const homology=BH.analyze(board.backgroundHomologySnapshot());
assert.equal(board.homologyGroupText(homology),'H₁ = ℤ⁴');
const surface=SurfaceLoops.make(SurfaceLoops.fromComplex(homology.complex));
const basis=board.basisCurves(surface,homology);
assert.deepEqual(basis.map(c=>c.label),['a₁','a₂','a₃','a₄']);
assert.deepEqual(basis.map(c=>c.color),['#1f6b5f','#3557ad','#8f3d54','#6b4527']);
for(const [i,c] of basis.entries()){
  let frames=0;
  while(surface.frame(c)>1e-6)assert(++frames<1000,'basis loop '+c.label+' settles');
  const length=c.p.reduce((sum,p,j)=>sum+surface.dist(p,c.p[(j+1)%c.p.length]),0);
  assert.equal(length.toFixed(3),['5.000','5.000','4.000','4.000'][i]);
}
surface.pen.start({t:5,x:.2,y:.5});
surface.pen.stroke([5.2,1.5]);
assert.equal(board.loopClass(surface,homology,surface.pen.close().sides),'a₁');
assert.equal(board.loopClass(surface,homology,[]),'0');
const klein=board.motionBoard({rows:4,cols:4,lattice:'square',boundary:'wrapped'});
for(const pair of klein.gluedEdges)if(pair.first.dir===1){
  pair.second.index=3-pair.second.index;
  pair.reversed=true;
}
const mixed=BH.analyze(klein);
assert.equal(board.homologyGroupText(mixed),'H₁ = ℤ ⊕ ℤ/2');
const bottle=SurfaceLoops.make(SurfaceLoops.fromComplex(mixed.complex));
for(const curve of board.basisCurves(bottle,mixed))assert(Number.isFinite(bottle.frame(curve)));
// The session stores an editable curve before H1, and its exact original
// alongside the moving samples afterwards. Exercise a fresh session restore.
{
  const fresh=new mosaic.SpaceSession();
  fresh.update(mosaic.spacePreset('genus2'));
  Object.assign(board.spaceView,{session:fresh,role:'mosaic-homology'});
  Object.assign(fresh.loops,{surface,drawing:true});
  surface.pen.start({t:0,x:.2,y:.5});
  surface.pen.stroke([2.5,.9]);
  const pending=board.loopSnapshot();
  board.restoreLoops(pending);
  const loops=fresh.loops;
  loops.surface.pen.stroke([5.2,.5]);
  board.closePenLoop(loops.surface);
  assert(loops.drawn&&!loops.drawing&&!loops.relaxed&&!loops.drawn.classText);
  const original=structuredClone(loops.drawn.p);
  board.toggleRelax();
  for(let i=0;i<10;i++)loops.surface.frame(loops.drawn);
  assert.notDeepEqual(loops.drawn.p,original);
  Object.assign(loops,{analysis:homology,basis:board.basisCurves(loops.surface,homology)});
  loops.drawn.classText=board.loopClass(loops.surface,homology,loops.drawn.sides);
  const saved=state.savedLoops;
  fresh.resetLoops();
  board.restoreLoops(saved);
  assert(fresh.loops.relaxed);
  assert.equal(fresh.loops.drawn.classText,'a₁');
  assert.deepEqual(fresh.loops.drawn.p,loops.drawn.p);
  assert.equal(fresh.loops.basis.length,4);
  board.toggleRelax();
  assert.deepEqual(fresh.loops.drawn.p,original);
  assert(!fresh.loops.relaxed);
  Object.assign(board.spaceView,{session:null,role:''});
}
state.backgroundAction='billiard';
const launch=(tile,x,y)=>board.importBackgroundBilliardState({backgroundBilliard:{tile,local:{x:0,y:0},direction:{x,y}}});
launch(6,1,1);
board.advanceBackgroundBilliard(25);
assert.equal(board.backgroundBilliardStatusText(),'The ball hit a cusp. A straight line ends there.');
assert.deepEqual(state.backgroundBilliard.position,{x:40,y:40});
board.restartBackgroundBilliardFromLaunch();
assert(!state.backgroundBilliard.hitCusp);
assert.deepEqual(state.backgroundBilliard.position,cells[6]);
launch(0,1,1);
board.advanceBackgroundBilliard(50);
assert(state.backgroundBilliard.hitCusp,'cross the regular vertex before hitting the cusp');
assert.deepEqual(state.backgroundBilliard.position,{x:40,y:40});
launch(0,-1,0);
board.advanceBackgroundBilliard(15);
assert.equal(state.backgroundBilliard.tileIndex,4);
assert.deepEqual(state.backgroundBilliard.hitPoints,[]);
assert.equal(state.backgroundBilliard.trailColorMode,'blue');

const local=board.localBall();
assert.equal(local.tileIndex,4);
assert(local.trail.some(p=>p.breakBefore&&p.tileIndex===4));
assert(local.trail.every(p=>p.local&&Number.isInteger(p.tileIndex)&&!('x' in p)));
const scalePoint=({x,y})=>({x:x*3+12,y:y*3+24});
const path=state.backgroundBilliard.trailPoints.map(scalePoint);
board.setTestGeometry({radius:30,width:324,height:348,cells:cells.map(scalePoint)});
board.projectBall(local);
assert.deepEqual(state.backgroundBilliard.trailPoints.map(({x,y})=>({x,y})),path);
assert.deepEqual(board.localBall().local,local.local);
board.setTestGeometry({radius:10,width:100,height:100,cells});
board.projectBall(local);

const exported=board.buildFullExport();
for(const field of retired)assert(!Object.hasOwn(exported,field));
assert.equal(exported.gluedEdges.length,12);

const metric=require('./math_workspace/sources/js/mosaic_hyperbolic_metric.js');
const snapshot=board.hyperbolicMetricSurfaceSnapshot();
assert.equal(metric.solve(snapshot,{method:'discrete'}).status,'ready');
const C=require('./math_workspace/sources/js/mosaic_universal_cover.js');
const model=C.create(snapshot);
assert.equal(model.space,'disc');
assert.equal(mosaic.propertyPanels.find(p=>p.id==='mosaic-poincare').label,'Universal Cover');
session.update({...fixture,rows:5,cols:5});
session.cover.model=model;
board.spaceView.session=session;
launch(0,-1,.1);
board.publishBall(true);
const lifted=session.cover.ball;
assert.equal(lifted.index,0);
board.advanceBackgroundBilliard(35);
board.publishBall();
assert.equal(lifted.visit.id,2,'one seam and one ordinary edge');
assert.equal(lifted.index,3);
assert(Math.hypot(session.ball.local.x-lifted.local.x,session.ball.local.y-lifted.local.y)<1e-8);
assert.notDeepEqual(lifted.visit.base,lifted.tile.base,'the flat ball stays on its lift');
board.advanceCover(30);
board.publishBall();
assert.equal(session.cover.ball,lifted);
assert.equal(session.ball.tileIndex,lifted.index);
assert(Math.hypot(session.ball.local.x-lifted.local.x,session.ball.local.y-lifted.local.y)<1e-8);
launch(6,1,1);
board.publishBall(true);
board.advanceBackgroundBilliard(25);
assert(state.backgroundBilliard.hitCusp);
board.advanceCover(42);
assert(!state.backgroundBilliard.hitCusp);
board.publishBall();
assert(C.locate(session.cover.ball.tile,session.ball.local),'smooth metric passes the cusp');
// One clock drives either metric. Check both the board and its actual lift.
global.requestAnimationFrame=step=>frames.push(step);
for(const id of ['genus2','klein','hole']){
  const data=mosaic.spacePreset(id);
  board.setTestBoard({...data,backgroundAction:'billiard'});
  board.setTestGeometry({radius:10,width:100,height:100,cells});
  const session=new mosaic.SpaceSession();
  session.update(data);
  Object.assign(board.spaceView,{session,role:'mosaic-poincare',cover:{sync(){}}});
  launch(0,-1,.19);
  board.publishBall(true);
  board.toggleBackgroundBilliardPlayback();
  frames.shift()(100);
  frames.shift()(140);
  assert(session.ball.playing && session.ball.local.x<-.5 && !session.cover.model,'board runs before the worker replies');
  const cover=session.cover;
  cover.model=C.create(board.hyperbolicMetricSurfaceSnapshot());
  if(cover.model.boundary)C.conformal(cover.model);
  cover.cam=C.camera(cover.model);
  board.syncLift(session);
  frames.shift()(180);
  if(id==='hole'){
    board.changeCoverPicture('conformal');
    assert(!cover.ball.ray,'Picture alone does not switch the metric');
  }
  for(const playing of [true,false]){
    for(const mode of ['cover','board']){
      const before=structuredClone(session.ball);
      board.changeMotion(mode);
      assert.equal(session.motion,mode);
      assert.equal(session.ball.playing,playing);
      assert.deepEqual(session.ball,before);
      assert.equal(cover.ball.index,before.tileIndex);
      for(const [a,b] of [[cover.ball.local,before.local],[C.boardDirection(cover.ball),before.direction]])
        assert(Math.hypot(a.x-b.x,a.y-b.y)<1e-6,id+' '+mode);
      if(playing)frames.shift()(mode==='cover'?220:260);
    }
    if(playing){
      assert(cover.ball.length>0);
      board.toggleBackgroundBilliardPlayback();
      frames.shift()(300);
    }
  }
  board.restartBackgroundBilliardFromLaunch(true);
  assert.equal(session.ball.trail.length,1);
  assert.equal(cover.ball.trail.length,1);
}
const split={...mosaic.spacePreset('torus'),gluedEdges:[],removedTiles:[2,7,12,17,22]};
board.setTestBoard(split);
session.update(split);
board.spaceView.session=session;
assert.throws(()=>C.create(board.hyperbolicMetricSurfaceSnapshot()),/Disconnected/);
session.cover.error='S is not connected.';
launch(0,1,.1);
board.publishBall(true);
board.toggleBackgroundBilliardPlayback();
frames.shift()(100);
frames.shift()(140);
assert(session.ball.playing && session.ball.local.x>.5 && !session.cover.pending.length);
delete global.requestAnimationFrame;
board.spaceView.session=null;
console.log('PASS Mosaic reshape, shared session and local trail, diagram ownership, lazy resources, genus 2 gluing, cellular homology, cusp stop and lifted motion');

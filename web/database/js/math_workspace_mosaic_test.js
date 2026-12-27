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
const edge={row:2,col:3,tile:[[0,3]]};
const dual={...diagram.data,tiles:[...diagram.data.tiles,edge],halfEdgeDecorations:{'6:0':'a'},pieces:[{row:3,col:3,kind:'king'}]};
const link=mosaic.withDiagramType(dual,'link');
assert.deepEqual(link,{...dual,diagramType:'link',tiles:[edge],halfEdgeDecorations:{}});
assert.deepEqual(mosaic.withDiagramType(link,'dual'),{...link,diagramType:'dual'});
assert.equal(dual.tiles.length,2,'type change does not mutate the source');
const presets=require('./math_workspace_topology_preset_data.js'),preset=presets[0];
const large={...space,data:{...space.data,rows:7,cols:6}};
const drawing=mosaic.presetDiagram(large,preset);
assert.deepEqual(drawing.grid,{rows:7,cols:6,lattice:'hexagonal'});
assert.equal(drawing.space,diagram.data.space);
assert.deepEqual(drawing.pieces,[]);
assert.equal(mosaic.presetId(drawing,presets),preset.id);
assert.equal(mosaic.presetId({...drawing,tiles:[...drawing.tiles].reverse()},presets),preset.id,'cell order does not change the drawing');
for(const edits of [{diagramType:'dual'},{tiles:drawing.tiles.slice(1)},{pieces:dual.pieces},{halfEdgeDecorations:dual.halfEdgeDecorations}]){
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
const pieces={...diagram,data:mosaic.fromPayload('mosaic-diagram',{...space.data,pieces:[{row:2,col:2,kind:'king',color:'white'}]},'mosaic-space:S1')};
assert(mosaic.issues(pieces,[changed]).length,'grid changes invalidate piece-only diagrams without deleting pieces');
assert(mosaic.issues(pieces,[{...space,data:{...space.data,removedTiles:[{row:2,col:2}]}}]).length,'removed occupied tiles invalidate piece-only diagrams');
assert.deepEqual(mosaic.issues(pieces,[space]),[]);
assert.deepEqual(Object.keys(mosaic.fromPayload('mosaic-space',{...space.data,pieces:pieces.data.pieces})).filter(key=>key==='pieces'),[],'space cannot own decorations');
console.log('PASS Mosaic model: topology/diagram separation, sparse tiles, marked vertices, defaults, dependency closure and lossless invalidation');

'use strict';
const assert = require('node:assert/strict');
const Light = require('../../js/ramified_minigames_light_view');
const Core = require('./light_crossing_core');
const {apply,inverse,IDENTITY,traceLight} = Light;
const cube = Core.parsePreset(require('../../presets/ramified_minigames/sokoban/curling_on_cube.preset'));
const loop = Core.parsePreset(require('../../presets/ramified_minigames/sokoban/loop.preset'));
let seed=20261220;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const near=(a,b)=>assert(dist(a,b)<=1e-6,`${JSON.stringify(a)} != ${JSON.stringify(b)}`);
const sameTransform=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-8);
function legal(state) {
  const {p,cell,board} = state;
  assert(Core.validCell(board,cell));
  assert(p.x>=cell.x-1e-8 && p.x<=cell.x+1+1e-8 && p.y>=cell.y-1e-8 && p.y<=cell.y+1+1e-8,JSON.stringify({p,cell}));
  for (const vertex of board.branches) assert(dist(p,vertex)>=Core.CLEARANCE-1e-6,JSON.stringify({p,vertex}));
}
function sampleCrossing(board,crossing) {
  const {before,after} = crossing;
  const door=board.doors[crossing.door];
  const source={x:before.p.x-door.n.x*1e-6,y:before.p.y-door.n.y*1e-6};
  const destination=apply(inverse(door.M),{x:before.p.x+door.n.x*1e-6,y:before.p.y+door.n.y*1e-6});
  const origin=apply(before.F,before.p);
  near(origin,apply(after.F,after.p));
  const trace=(p,F,s)=>traceLight(board.doors,p,apply(inverse(F),s));
  const radialRays=(p,F)=>{
    const bounds={minX:p.x-12.3,maxX:p.x+12.3,minY:p.y-12.3,maxY:p.y+12.3};
    const regions=Light.buildRegions(board.doors,p,bounds,{pixelsPerUnit:1000});
    return Light.buildBoundaries(board.doors,p,regions,1000,'radial').radial.map(({a,b})=>{
      const start=apply(F,a),end=apply(F,b);
      return {angle:Math.atan2(end.y-start.y,end.x-start.x),distance:dist(origin,start)};
    });
  };
  let rays;
  let compared=0;
  for(let i=0;i<32;i++) {
    const angle=random()*2*Math.PI, radius=.2+random()*12;
    const point=a=>({x:origin.x+radius*Math.cos(a),y:origin.y+radius*Math.sin(a)});
    const s=point(angle);
    const a=trace(source,before.F,s), b=trace(destination,after.F,s);
    assert(a && b,'trace exhausted');
    // Test near angular boundaries only when neighboring traces disagree.
    // Ordinary seams also change transforms, so check the radial boundaries
    // before omitting a sample.
    const unstable=(p,F,middle)=>[-.001,.001].some(offset=>{
      const neighbor=trace(p,F,point(angle+offset));
      return !neighbor || !sameTransform(neighbor.T,middle.T);
    });
    if (unstable(source,before.F,a)||unstable(destination,after.F,b)) {
      rays??=[...radialRays(source,before.F),...radialRays(destination,after.F)];
      if(rays.some(ray=>radius>=ray.distance && Math.abs(Math.atan2(Math.sin(angle-ray.angle),Math.cos(angle-ray.angle)))<=.001)) continue;
    }
    near(a.point,b.point);
    compared++;
  }
  return compared;
}
function randomWalk(board,name) {
  const state=Core.createState(board);
  let crossings=0, samples=0, clear=0, pushed=0, walls=0;
  for(let i=0;i<500;i++) {
    const start=apply(state.F,state.p), angle=random()*Math.PI*2, radius=random()*3;
    const target={x:start.x+radius*Math.cos(angle),y:start.y+radius*Math.sin(angle)};
    const result=Core.walk(state,target);
    legal(state);
    if(!result.blocked&&!result.pushed) {near(apply(state.F,state.p),target);clear++;}
    if(result.pushed) pushed++;
    if(result.blocked) walls++;
    for (const crossing of result) {crossings++;samples+=sampleCrossing(board,crossing);}
  }
  assert(crossings>20 && samples>500 && clear>100 && pushed>0);
  if(name==='loop') assert(walls>0);
  console.log(`${name}: ${crossings} crossings, ${samples} continuity samples, ${clear} unobstructed moves, ${pushed} pushed, ${walls} blocked`);
}

assert.equal(cube.branches.length,14);
assert.equal(loop.branches.length,4);
const cone=Core.probeVertex(cube,{x:0,y:3});
assert(!cone.blocked);
assert(Math.abs(Math.abs(Math.atan2(cone.F[1],cone.F[0]))-Math.PI/2)<1e-8);
for (const board of [cube,loop]) {
  const ordinary = [...new Map(board.doors.flatMap(d=>[d.a,d.b]).map(v=>[`${v.x},${v.y}`,v])).values()]
    .filter(v=>!board.branches.some(b=>dist(v,b)<1e-8));
  assert(ordinary.length);
  for (const vertex of ordinary) assert(!Core.probeVertex(board,vertex).branched);
  for(const vertex of board.branches) {
    const incident=[-1,0].flatMap(dx=>[-1,0].map(dy=>({x:vertex.x+dx,y:vertex.y+dy}))).find(cell=>Core.validCell(board,cell));
    const start={x:vertex.x+(incident.x+.5-vertex.x)*.5,y:vertex.y+(incident.y+.5-vertex.y)*.5};
    const state=Core.createState(board,start);
    assert(Core.walk(state,vertex).pushed);legal(state);
  }
  for (const door of board.doors) {
    const p={x:(door.a.x+door.b.x)/2-door.n.x*.25,y:(door.a.y+door.b.y)/2-door.n.y*.25};
    const state=Core.createState(board,p);
    const onEdge={x:p.x+door.n.x*.25,y:p.y+door.n.y*.25};
    Core.walk(state,onEdge);
    near(apply(state.F,state.p),onEdge);
    assert(dist(state.p,Core.drawingPoint(state))<=.00010001);
    const across={x:onEdge.x+door.n.x*.25,y:onEdge.y+door.n.y*.25};
    Core.walk(state,across);
    near(apply(state.F,state.p),across);
    assert(sameTransform(state.F,door.M));
    legal(state);
  }
}
const state=Core.createState(loop,{x:2.5,y:.5});
Core.walk(state,{x:17.5,y:.5});
assert(sameTransform(state.F,[1,0,0,1,15,0]));
assert.equal(state.crossings.length,3);
near(apply(state.F,state.p),{x:17.5,y:.5});
assert(Core.walk(state,{x:18.5,y:-1}).blocked);
near(apply(state.F,state.p),{x:18.5,y:0});
assert(Core.walk(state,{x:19,y:3}).blocked);
near(apply(state.F,state.p),{x:19,y:2});
legal(state);
// Walk directly across the ordinary seam vertex without being repelled.
const ordinary=Core.createState(loop,{x:4.7,y:1});
const through=Core.walk(ordinary,{x:5.3,y:1});
assert(!through.pushed);
near(apply(ordinary.F,ordinary.p),{x:5.3,y:1});
randomWalk(cube,'cube');
randomWalk(loop,'loop');
console.log(`Branch vertices: cube ${cube.branches.length}, loop ${loop.branches.length}`);
console.log('light crossing core tests passed');

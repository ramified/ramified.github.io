'use strict';
const assert = require('node:assert/strict');
const Light = require('./ramified_minigames_light_view');
const { createHeadlessDomHarness } = require('./ramified_minigames_setup_test');
const catalog = require('../presets/ramified_minigames/presets');
const helpers = {
  glueFirstArrowReversed: pair => Object.hasOwn(pair,'firstArrowReversed') ? !!pair.firstArrowReversed : !!pair.reversed,
  glueSecondArrowReversed: pair => Object.hasOwn(pair,'secondArrowReversed') ? !!pair.secondArrowReversed : true
};
const edge = (row,col,dir) => ({row,col,dir:'ESWN'.indexOf(dir)});
const pair = (first,second) => ({first,second});
const near = (a,b) => assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const samePoint = (a,b) => { near(a.x,b.x); near(a.y,b.y); };
const fixed = {rows:4,cols:4,gluedEdges:[
  pair(edge(3,1,'W'),edge(1,3,'N')),pair(edge(4,1,'W'),edge(1,4,'N'))
]};
let seed=20261220;
let rotationSelectionCases=0;
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
const circleReferences={
  'classic-fans-glue':[.71,.71,1.58,2.55], cross:[Infinity,Infinity,Infinity,Infinity],
  curling:[5.15,.71,2.12,6.04], 'curling-on-cube':[1.58,.71,1.58,2.12],
  loop:[2.55,.71,1.58,2.55], 'orbox-b-glued':[1.58,.71,3.81,9.62],
  pedestrian:[.71,.71,.71,2.12], 'remote-rotate':[.71,.71,2.92,6.52]
};
const sameTransform=(a,b)=>a.join(',')===b.join(',');
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
// Test continuity independently of the region and boundary builders. A
// change of chart must occur across the actual image of the joining door.
function continuous(doors,a,b,left,right) {
  if (sameTransform(left.T,right.T)) return true;
  const crossesDoor=(p,q,from,to)=>doors.some(door=>{
    if (!sameTransform(Light.compose(from.T,door.M),to.T)) return false;
    const u=Light.apply(from.T,door.a),v=Light.apply(from.T,door.b);
    const d=sub(q,p),e=sub(v,u),den=cross(d,e);
    if (Math.abs(den)<1e-12) return false;
    const t=cross(sub(u,p),e)/den,s=cross(sub(u,p),d)/den;
    return t>=-1e-6&&t<=1+1e-6&&s>=-1e-6&&s<=1+1e-6;
  });
  return crossesDoor(a,b,left,right)||crossesDoor(b,a,right,left);
}
function verifyCircle(doors,light,{radius,corners}) {
  if (!Number.isFinite(radius)) { assert.equal(corners.length,0); return; }
  const point=(angle,r)=>({x:light.x+r*Math.cos(angle),y:light.y+r*Math.sin(angle)});
  const check=(a,b)=>continuous(doors,a,b,Light.traceLight(doors,light,a),Light.traceLight(doors,light,b));
  // Near a seam, one angular sample may cross several ordinary chart edges.
  const continuousArc=(a,b,r,depth=0)=>check(point(a,r),point(b,r)) ||
    depth<12 && continuousArc(a,(a+b)/2,r,depth+1) && continuousArc((a+b)/2,b,r,depth+1);
  const count=4096;
  for(let i=0;i<count;i++) {
    const angle=Math.PI*2*i/count;
    assert(continuousArc(angle,angle+Math.PI*2/count,.999*radius),`discontinuity inside R=${radius} at ${angle}`);
  }
  assert(corners.length);
  for(const corner of corners) {
    const angle=Math.atan2(corner.y-light.y,corner.x-light.x);
    assert([1e-5,1e-6,1e-7,1e-8].some(offset=>!check(point(angle-offset,1.001*radius),point(angle+offset,1.001*radius))),`continuous beyond corner ${JSON.stringify(corner)}`);
  }
}
function sampleCrossing(board,crossing) {
  const {apply,inverse,traceLight}=Light;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const {before,after} = crossing;
  const door=board.doors[crossing.door];
  const source={x:before.p.x-door.n.x*1e-6,y:before.p.y-door.n.y*1e-6};
  const destination=apply(inverse(door.M),{x:before.p.x+door.n.x*1e-6,y:before.p.y+door.n.y*1e-6});
  const origin=apply(before.F,before.p);
  samePoint(origin,apply(after.F,after.p));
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
    const angle=rnd()*2*Math.PI, radius=.2+rnd()*12;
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
    samePoint(a.point,b.point);
    compared++;
  }
  return compared;
}
function verifyWalking(preset,doors,removed,initial) {
  const board=Light.crossingBoard(preset,doors,removed);
  if(preset.id==='cross') assert.equal(board.branches.length,0);
  for(const point of board.branches) {
    assert(Light.probeVertex(board,point).branched);
    const cell=[-1,0].flatMap(dx=>[-1,0].map(dy=>({x:point.x+dx,y:point.y+dy}))).find(cell=>Light.validCell(board,cell));
    const start={x:point.x+(cell.x+.5-point.x)*.5,y:point.y+(cell.y+.5-point.y)*.5};
    const walk=Light.createState(board,start,cell);
    assert(Light.walk(walk,point).pushed);
    assert(Math.hypot(walk.p.x-point.x,walk.p.y-point.y)>=Light.LIGHT_CLEARANCE-1e-6);
  }
  if(preset.id==='loop') {
    assert.equal(board.branches.length,4);
    const wall=Light.createState(board,{x:2.5,y:.5});
    assert.equal(Light.walk(wall,{x:17.5,y:.5}).length,3);
    samePoint(Light.apply(wall.F,wall.p),{x:17.5,y:.5});
    assert(Light.walk(wall,{x:18.5,y:-1}).blocked);
    samePoint(Light.apply(wall.F,wall.p),{x:18.5,y:0});
    assert(Light.walk(wall,{x:19,y:3}).blocked);
    samePoint(Light.apply(wall.F,wall.p),{x:19,y:2});
    const seam=Light.createState(board,{x:4.7,y:1});
    assert(!Light.walk(seam,{x:5.3,y:1}).pushed);
    samePoint(Light.apply(seam.F,seam.p),{x:5.3,y:1});
  }
  if(preset.id==='curling-on-cube') {
    assert.equal(board.branches.length,14);
    const cone=Light.probeVertex(board,{x:0,y:3});
    assert(!cone.blocked);near(Math.abs(Math.atan2(cone.F[1],cone.F[0])),Math.PI/2);
  }
  const ordinary=[...new Map(doors.flatMap(d=>[d.a,d.b]).map(p=>[p.x+','+p.y,p])).values()]
    .filter(p=>!board.branches.some(b=>b.x===p.x&&b.y===p.y));
  for(const point of ordinary) assert(!Light.probeVertex(board,point).branched);
  for(const door of doors) {
    const p={x:(door.a.x+door.b.x)/2-door.n.x*.25,y:(door.a.y+door.b.y)/2-door.n.y*.25};
    const walk=Light.createState(board,p);
    const midpoint={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
    samePoint(Light.clampLight(preset,doors,removed,midpoint),midpoint);
    const exact=Light.createState(board,p);
    Light.walk(exact,midpoint);
    samePoint(Light.apply(exact.F,exact.p),midpoint);
    assert(Math.hypot(exact.p.x-Light.drawingPoint(exact).x,exact.p.y-Light.drawingPoint(exact).y)<=.00010001);
    const target={x:p.x+door.n.x*.5,y:p.y+door.n.y*.5};
    const crossings=Light.walk(walk,target);
    assert(crossings.length);
    samePoint(Light.apply(walk.F,walk.p),target);
    assert(sameTransform(walk.F,door.M));
    const hit=Light.traceLight(doors,p,target);
    samePoint(Light.apply(hit.T,hit.point),target);
    for(const crossing of crossings) {
      assert(sampleCrossing(board,crossing)>0);
      samePoint(Light.apply(crossing.before.F,crossing.before.p),Light.apply(crossing.after.F,crossing.after.p));
      const G=Light.compose(Light.inverse(door.M),Light.IDENTITY);
      samePoint(Light.apply(Light.compose(crossing.after.F,G),initial),Light.apply(crossing.before.F,initial));
    }
  }
  const regions=Light.buildRegions(doors,initial,{minX:-10,maxX:20,minY:-10,maxY:20});
  const candidates=[...new Map(regions.map(r=>[r.T.join(','),r.T])).values()]
    .filter(T=>Light.visibleCopy(doors,initial,T,initial,()=>true));
  assert(sameTransform(Light.selectControlled(doors,initial,regions,initial,()=>true),Light.IDENTITY));
  assert.equal(Light.selectControlled(doors,initial,regions,initial,()=>false),null);
  const copies=candidates.filter(T=>!sameTransform(T,Light.IDENTITY));
  if(copies.length) {
    const visible=p=>Math.hypot(p.x-initial.x,p.y-initial.y)>1e-6;
    const nearest=copies.reduce((a,b)=>Math.hypot(...Object.values(sub(Light.apply(a,initial),initial)))<=Math.hypot(...Object.values(sub(Light.apply(b,initial),initial)))?a:b);
    samePoint({x:Math.hypot(...Object.values(sub(Light.apply(Light.selectControlled(doors,initial,regions,initial,visible),initial),initial))),y:0},{x:Math.hypot(...Object.values(sub(Light.apply(nearest,initial),initial))),y:0});
    const rotated=copies.find(T=>T[0]!==nearest[0]||T[1]!==nearest[1]);
    if(rotated) {
      rotationSelectionCases++;
      const chosen=Light.selectControlled(doors,initial,regions,initial,visible,rotated);
      assert.deepEqual(chosen.slice(0,4),rotated.slice(0,4));
    }
  }
  const walk=Light.createState(board,initial);
  let G=Light.IDENTITY,person={x:Math.floor(initial.x),y:Math.floor(initial.y)};
  for(let i=0;i<100;i++) {
    const origin=Light.apply(walk.F,walk.p);
    const target={x:origin.x+3*(rnd()-.5),y:origin.y+3*(rnd()-.5)};
    const crossings=Light.walk(walk,target);
    for(const crossing of crossings) {
      const before=Light.compose(crossing.before.F,G);
      G=Light.compose(Light.inverse(doors[crossing.door].M),G);
      assert(sameTransform(before,Light.compose(crossing.after.F,G)));
      samePoint(Light.apply(crossing.before.F,crossing.before.p),Light.apply(crossing.after.F,crossing.after.p));
    }
    assert(Light.validCell(board,walk.cell));
    for(const branch of board.branches) assert(Math.hypot(walk.p.x-branch.x,walk.p.y-branch.y)>=Light.LIGHT_CLEARANCE-1e-6);
    if(!crossings.blocked&&!crossings.pushed) samePoint(Light.apply(walk.F,walk.p),target);
    const dir=Math.floor(rnd()*4),direction=[{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}][dir];
    const door=board.doorAt.get(`${person.x},${person.y},${dir}`);
    const adjacent={x:person.x+direction.x,y:person.y+direction.y};
    const destination=door?{x:door.destination.col-1,y:door.destination.row-1}:adjacent;
    if(Light.validCell(board,destination)) {
      const expected=Light.apply(Light.compose(walk.F,G),{x:adjacent.x+.5,y:adjacent.y+.5});
      if(door) G=Light.compose(G,door.M);
      person=destination;
      samePoint(Light.apply(Light.compose(walk.F,G),{x:person.x+.5,y:person.y+.5}),expected);
    }
  }
}
async function run() {
  const doors=Light.buildDoors(fixed,helpers), light={x:1.73,y:3.53};
  const bounds={minX:-5,minY:-5,maxX:6,maxY:6};
  const regions=Light.buildRegions(doors,light,bounds);
  for(const [x,y,lx,ly,crossed] of [
    [-1.5,3.5,3.5,1.5,[2]],[-1.5,2.5,2.5,1.5,[0]],[-3.8,.5,.5,3.8,[0]],
    [3.5,-.5,.5,3.5,[3]],[2.5,-2.5,2.5,2.5,[1]],[2.5,.5,2.5,.5,[]]
  ]) {
    const trace=Light.traceLight(doors,light,{x,y});
    samePoint(trace.point,{x:lx,y:ly});
    assert.deepEqual(trace.crossed,crossed);
    samePoint(Light.regionAt(regions,{x,y}).point,trace.point);
  }
  const mirrored={...fixed,gluedEdges:[{...fixed.gluedEdges[0],secondArrowReversed:false}]};
  const m=Light.buildDoors(mirrored,helpers)[0].M;
  assert.equal(m[0]*m[3]-m[1]*m[2],-1);
  const h=createHeadlessDomHarness({playerShell:true,gameMode:'gomoku',preset:'boundary-glue-board'});
  const engine=h.context.window.RamifiedMinigames;
  let boards=0, samples=0, maxRegions=0;
  for(const preset of catalog.presets.filter(p=>p.gameTypes.includes('Sokoban'))) {
    await engine.player.beginSetup('sokoban',{presetId:preset.id});
    const state=engine.__test.getGame();
    const board=state.preset;
    if(board.lattice!=='square'||!board.gluedEdges?.length) continue;
    boards++;
    const doors=Light.buildDoors(board,engine.__test);
    const initial=state.players[0].index;
    const initialLight={x:initial%board.cols+.5,y:Math.floor(initial/board.cols)+.5};
    const savedSeed=seed; verifyWalking(board,doors,state.removed,initialLight); seed=savedSeed;
    const initialCircle=Light.lightCircle(doors,initialLight,16);
    const radii=[];
    for(let i=0;i<board.rows*board.cols;i++) {
      if(state.removed.has(i)) continue;
      radii.push(Light.lightCircle(doors,{x:i%board.cols+.5,y:Math.floor(i/board.cols)+.5},16).radius);
    }
    radii.sort((a,b)=>a-b);
    const stats=[initialCircle.radius,radii[0],(radii[Math.floor((radii.length-1)/2)]+radii[Math.floor(radii.length/2)])/2,radii.at(-1)];
    stats.forEach((value,i)=>assert(value===circleReferences[preset.id][i]||Math.abs(value-circleReferences[preset.id][i])<.01,`${preset.id} circle statistics: ${stats}`));
    assert.deepEqual(Light.lightCircle(doors,initialLight,32),initialCircle);
    const nudged=Light.lightCircle(doors,{x:initialLight.x+1e-8,y:initialLight.y-1e-8},16);
    assert(nudged.radius===initialCircle.radius||Math.abs(nudged.radius-initialCircle.radius)<1e-5);
    verifyCircle(doors,initialLight,initialCircle);
    for(const door of doors) {
      const reverse=doors[door.partner];
      assert.deepEqual(Light.compose(door.M,reverse.M).map(v=>v||0),Light.IDENTITY);
      const center={x:door.destination.col-.5,y:door.destination.row-.5};
      samePoint(Light.apply(door.M,center),{x:door.edge.col-.5+door.n.x,y:door.edge.row-.5+door.n.y});
      const index=(door.edge.row-1)*board.cols+door.edge.col-1;
      const successor=engine.surfaceSuccessor(state,index,door.edge.dir);
      assert.equal(successor.index,(door.destination.row-1)*board.cols+door.destination.col-1);
    }
    if(preset.id==='classic-fans-glue') {
      const trace=Light.traceLight(doors,{x:3.5,y:6.5},{x:3.5,y:7.5});
      assert.equal(trace.crossed.length,1);
      samePoint(trace.point,{x:7.5,y:7.5});
    }
    for(let i=0;i<10;i++) {
      const light=Light.clampLight(board,doors,state.removed,{x:rnd()*(board.cols+4)-2,y:rnd()*(board.rows+4)-2});
      if(preset.id==='cross') assert.equal(Light.lightCircle(doors,light,16).radius,Infinity);
      else verifyCircle(doors,light,Light.lightCircle(doors,light,16));
      assert(light.x>=0&&light.x<board.cols&&light.y>=0&&light.y<board.rows);
      assert(!state.removed.has(Math.floor(light.y)*board.cols+Math.floor(light.x)));
      for(const vertex of Light.crossingBoard(board,doors,state.removed).branches) {
        assert(Math.hypot(light.x-vertex.x,light.y-vertex.y)>=Light.LIGHT_CLEARANCE-1e-8);
      }
      const bounds={minX:-2,minY:-2,maxX:board.cols+2,maxY:board.rows+2};
      const regions=Light.buildRegions(doors,light,bounds);
      assert(regions.length<=Light.MAX_REGIONS);
      if(!regions.truncated) {
        const area=regions.reduce((sum,region)=>sum+Math.abs(region.polygon.reduce((a,p,i)=>{
          const q=region.polygon[(i+1)%region.polygon.length];
          return a+p.x*q.y-p.y*q.x;
        },0))/2,0);
        near(area,(bounds.maxX-bounds.minX)*(bounds.maxY-bounds.minY));
      }
      const boundaries=Light.buildBoundaries(doors,light,regions);
      assert.deepEqual(Light.buildBoundaries(doors,light,regions,Infinity,'glue'),{radial:[],glue:boundaries.glue});
      if (preset.id==='cross') assert.equal(boundaries.radial.length,0,'torus has no radial boundaries');
      for (const {a,b} of boundaries.radial) {
        const x=(a.x+b.x)/2,y=(a.y+b.y)/2,length=Math.hypot(b.x-a.x,b.y-a.y);
        // Near a portal a real angular sector can be narrower than the
        // old fixed probe. Find a distance past floating point noise but
        // inside that sector.
        assert([2e-5,2e-6,2e-7,2e-8].some(angle=>{
          const step=angle*Math.max(.5,Math.hypot(x-light.x,y-light.y));
          const offset={x:-(b.y-a.y)/length*step,y:(b.x-a.x)/length*step};
          const left=Light.traceLight(doors,light,{x:x+offset.x,y:y+offset.y});
          const right=Light.traceLight(doors,light,{x:x-offset.x,y:y-offset.y});
          return left&&right&&left.T.join(',')!==right.T.join(',');
        }),'radial boundary separates distinct transforms '+JSON.stringify({preset:preset.id,light,a,b}));
      }
      // Every visible change of transform along a ray needs a line. Lights a
      // hair off a round coordinate, as from a real pointer, once lost some.
      for(const nudge of [0,4.6e-7,-3e-6]) {
        const p=Light.clampLight(board,doors,state.removed,{x:Math.floor(light.x)+.5+nudge,y:Math.floor(light.y)+.5-nudge/2});
        const parts=Light.buildRegions(doors,p,bounds,{pixelsPerUnit:60});
        const lines=Light.buildBoundaries(doors,p,parts,60).radial;
        for(const region of parts) region.polygon.forEach((a,k)=>{
          const b=region.polygon[(k+1)%region.polygon.length],length=Math.hypot(b.x-a.x,b.y-a.y);
          if(region.approximate||length<.1||Math.abs((a.x-p.x)*(b.y-p.y)-(a.y-p.y)*(b.x-p.x))>1e-7)return;
          const m={x:a.x+(b.x-a.x)*.43,y:a.y+(b.y-a.y)*.43},r=Math.hypot(m.x-p.x,m.y-p.y);
          // Just beyond any invisible sliver, but short of nearby portals.
          const n={x:-(m.y-p.y)/r*2e-4,y:(m.x-p.x)/r*2e-4};
          const left=Light.regionAt(parts,{x:m.x+n.x,y:m.y+n.y}),right=Light.regionAt(parts,{x:m.x-n.x,y:m.y-n.y});
          if(!left||!right||left.T.join(',')===right.T.join(','))return;
          assert(lines.some(line=>{
            const dx=line.b.x-line.a.x,dy=line.b.y-line.a.y,size=Math.hypot(dx,dy);
            const t=((m.x-line.a.x)*dx+(m.y-line.a.y)*dy)/size/size;
            return t>-1e-6&&t<1+1e-6&&Math.abs(dx*(m.y-line.a.y)-dy*(m.x-line.a.x))/size<.03;
          }),`${preset.id}: missing light boundary at ${m.x},${m.y} for light ${p.x},${p.y}`);
        });
      }
      for(let j=0;j<90;j++) {
        const point={x:bounds.minX+rnd()*(bounds.maxX-bounds.minX),y:bounds.minY+rnd()*(bounds.maxY-bounds.minY)};
        const hit=Light.regionAt(regions,point), trace=Light.traceLight(doors,light,point);
        if(!hit) { assert(regions.truncated); continue; }
        assert(trace);
        samePoint(hit.point,trace.point);
        const count=regions.filter(region=>Light.regionAt([region],point)).length;
        assert.equal(count,1);
        if(preset.id==='cross') {
          samePoint(hit.point,{x:(point.x%4+4)%4,y:(point.y%4+4)%4});
        }
        samples++;
      }
      // The visible canvas must be filled at the default and the widest zoom:
      // a region cap that is too low leaves a blank wedge.
      for(const scale of [1,.35]) for(const aspect of [21/9,16/9,9/19]) {
        const fit=Math.min(aspect/board.cols,1/board.rows);
        const w=aspect/(2*fit*scale),h=1/(2*fit*scale),cx=board.cols/2,cy=board.rows/2;
        const visible=Light.buildRegions(doors,light,{minX:cx-w,maxX:cx+w,minY:cy-h,maxY:cy+h},{pixelsPerUnit:scale*900*fit});
        maxRegions=Math.max(maxRegions,visible.length);
        if(preset.id==='cross') assert.equal(Light.buildBoundaries(doors,light,visible,scale*900*fit).radial.length,0,'zoomed-out torus has no light boundary');
        assert(!visible.truncated,`${preset.id} fills the view at zoom ${scale}, aspect ${aspect}, regions ${visible.length}`);
        near(visible.reduce((sum,region)=>sum+Math.abs(region.polygon.reduce((a,p,i)=>{
          const q=region.polygon[(i+1)%region.polygon.length];
          return a+p.x*q.y-p.y*q.x;
        },0))/2,0),4*w*h);
      }
    }
  }
  assert.equal(boards,8);
  assert(rotationSelectionCases>0);
  console.log(`Maximum visible regions: ${maxRegions}`);
  await integration();
  if(process.argv.includes('--benchmark')) {
    await engine.player.beginSetup('sokoban',{presetId:'curling-on-cube'});
    const {preset,removed}=engine.__test.getGame();
    const portals=Light.buildDoors(preset,engine.__test);
    const scale=1;
    const dx=preset.cols*(1/scale-1)/2,dy=preset.rows*(1/scale-1)/2;
    const bounds={minX:-dx,minY:-dy,maxX:preset.cols+dx,maxY:preset.rows+dy};
    const times=[];
    for(let i=0;i<120;i++) {
      const t=performance.now();
      const p=Light.clampLight(preset,portals,removed,{x:preset.cols/2+Math.sin(i/8),y:preset.rows/2+Math.cos(i/8)});
      const regions=Light.buildRegions(portals,p,bounds,{pixelsPerUnit:40});
      Light.buildBoundaries(portals,p,regions);
      times.push(performance.now()-t);
    }
    times.sort((a,b)=>a-b);
    console.log(`Geometry and boundaries only, curling-on-cube: median ${times[60].toFixed(2)} ms, max ${times.at(-1).toFixed(2)} ms`);
  }
  console.log(`Light view geometry: fixed and back-to-back portals, ${boards} boards, ${samples} region/ray matches passed`);
}
// A headless engine integration exercise supplements the native-browser suite.
async function integration() {
  const h=createHeadlessDomHarness({playerShell:true,gameMode:'gomoku',preset:'boundary-glue-board',lightView:true});
  const engine=h.context.window.RamifiedMinigames, p=engine.player;
  await p.beginSetup('sokoban',{presetId:'classic-fans-glue'});
  p.commitSetup({sokobanLevelId:'classic-fans-glue'});
  p.setMenuOpen(false);
  const control=h.elements.get('fullscreen-wrapped-view-mode');
  const button=h.elements.get('fullscreen-place-light');
  const toggle=h.elements.get('fullscreen-toggle-light');
  const reset=h.elements.get('fullscreen-reset-view');
  const view=mode=>{control.value=mode;control.listeners.change({target:control});};
  const state=()=>engine.__test.getLightView();
  assert.deepEqual(Array.from(control.options,o=>o.value),['usual','light-distinct','light-seamless','light-circle']);
  p.settings();
  view('light-distinct');
  assert(!state().placing);
  p.closeSettings();
  assert(state().placing);
  assert(!button.hidden);
  const original={...state().point};
  const geom=engine.__test.getGeometry();
  const camera=state().camera;
  assert.deepEqual({...camera},{scale:1,x:0,y:0});
  assert(reset.hidden);
  assert(!toggle.hidden);
  const screen=(x,y)=>({
    clientX:(geom.width/2+camera.x+camera.scale*(geom.margin+x*geom.size-geom.width/2))*288/geom.width,
    clientY:(geom.height/2+camera.y+camera.scale*(geom.margin+y*geom.size-geom.height/2))*288/geom.height
  });
  const evt=(x,y,extra={})=>({...screen(x,y),pointerId:1,isPrimary:true,button:0,pointerType:'mouse',preventDefault(){},...extra});
  h.canvas.listeners.pointerdown(evt(original.x+.2,original.y+.2));
  samePoint(state().point,original); // Pointer-down alone must not move the lamp.
  assert.equal(engine.__test.getGame().moves,0);
  h.canvas.listeners.pointercancel(evt(original.x+.2,original.y+.2));
  samePoint(state().point,original);
  assert(!state().placing);
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(original.x+.2,original.y+.2));
  h.documentListeners.keydown({key:'Escape',code:'Escape',preventDefault(){},stopImmediatePropagation(){}});
  h.canvas.listeners.pointerup(evt(original.x+.2,original.y+.2));
  assert(!state().placing);
  samePoint(state().point,original);
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(original.x+.2,original.y+.2));
  h.canvas.listeners.lostpointercapture(evt(original.x+.2,original.y+.2));
  assert(!state().placing);
  samePoint(state().point,original);
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(original.x+.2,original.y+.2));
  h.canvas.listeners.pointerup(evt(original.x+.2,original.y+.2));
  assert(!state().placing);
  samePoint(state().point,{x:original.x+.2,y:original.y+.2});
  const placed={...state().point};
  view('light-seamless');
  assert(!state().placing);
  samePoint(state().point,placed);
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(original.x,original.y));
  assert(p.cancelLightPlacement());
  samePoint(state().point,placed);
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(original.x,original.y,{pointerType:'touch'}));
  h.canvas.listeners.pointerdown(evt(original.x+.5,original.y,{pointerType:'touch',pointerId:2,isPrimary:false}));
  samePoint(state().point,placed);
  h.canvas.listeners.pointerup(evt(original.x,original.y,{pointerType:'touch'}));
  h.canvas.listeners.pointerup(evt(original.x+.5,original.y,{pointerType:'touch',pointerId:2,isPrimary:false}));
  assert(state().placing);
  p.cancelLightPlacement();
  const direction=Object.keys(engine.DIRS).find(d=>engine.moveSokobanPlayers(engine.__test.getGame(),engine.DIRS[d]).changed);
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(original.x,original.y));
  h.moveButtons.find(b=>b.getAttribute('data-move-dir')===direction).listeners.click();
  h.advanceTimers(5000);
  assert.equal(engine.__test.getGame().moves,1);
  samePoint(state().point,placed);
  h.elements.get('undo-step').listeners.click();
  samePoint(state().point,placed);
  view('usual');
  assert(!state());
  assert.equal(h.context.window.localStorage.getItem('ramified-minigames-light-view-v1'),'usual');
  view('light-distinct');
  assert(!state().placing);
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(original.x,original.y));
  await p.beginSetup('sokoban',{presetId:'curling-on-cube'});
  p.commitSetup({sokobanLevelId:'curling-on-cube'});
  assert(state().placing);
  await p.beginSetup('sokoban',{presetId:'classic-fans-glue'});
  p.commitSetup({sokobanLevelId:'classic-fans-glue'});
  samePoint(state().point,placed);
  assert(!state().placing);
  const retained=JSON.stringify(state().camera);
  const oldPoint={...state().point};
  const moveCount=engine.__test.getGame().moves;
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(oldPoint.x+.15,oldPoint.y+.15));
  toggle.listeners.click();
  assert(!state()); assert(!toggle.hidden); assert(button.hidden);
  assert.equal(control.value,'light-distinct');
  assert.equal(toggle.getAttribute('aria-pressed'),'false');
  toggle.listeners.click();
  samePoint(state().point,oldPoint);
  assert.equal(JSON.stringify(state().camera),retained);
  assert.equal(engine.__test.getGame().moves,moveCount);
  h.documentListeners.keydown({key:'l',code:'KeyL',repeat:true,preventDefault(){}});
  assert(state());
  let prevented=false;
  const wheel={...evt(oldPoint.x,oldPoint.y),deltaY:-150,preventDefault(){prevented=true;}};
  h.canvas.listeners.wheel(wheel);
  assert(!prevented); assert.equal(JSON.stringify(state().camera),retained);
  h.canvas.listeners.wheel({...wheel,ctrlKey:true});
  assert(prevented&&state().camera.scale>1);
  assert(!reset.hidden);
  const zoomed=JSON.stringify(state().camera);
  const zoomedPoint={...state().point};
  const beforePowerHistory=JSON.stringify(engine.__test.getHistoryLengths());
  toggle.listeners.click();
  assert(!state());
  assert.equal(JSON.stringify(engine.__test.getHistoryLengths()),beforePowerHistory);
  toggle.listeners.click();
  assert.equal(JSON.stringify(state().camera),zoomed);
  samePoint(state().point,zoomedPoint);
  reset.listeners.click();
  h.advanceTimers(700);
  assert(reset.hidden); assert.deepEqual({...state().camera},{scale:1,x:0,y:0});
  h.canvas.getContext('2d').createRadialGradient=()=>({addColorStop(){}});
  view('light-circle');
  const circle=engine.__test.getLightCircle();
  assert(Number.isFinite(circle.radius));
  assert.equal(engine.__test.getLightBoundaries().radial.length,0);
  assert.equal(h.context.window.localStorage.getItem('ramified-minigames-light-view-v1'),'light-circle');
  h.canvas.listeners.wheel({...wheel,ctrlKey:true});
  assert.equal(engine.__test.getLightCircle(),circle,'camera changes reuse circle geometry');
  reset.listeners.click();
  toggle.listeners.click();
  assert.equal(engine.__test.getLightCircle(),null);
  toggle.listeners.click();
  assert.equal(engine.__test.getLightCircle(),circle);
  button.listeners.click();
  h.canvas.listeners.pointerdown(evt(oldPoint.x+.11,oldPoint.y+.08));
  h.canvas.listeners.pointerup(evt(oldPoint.x+.11,oldPoint.y+.08));
  assert.notEqual(engine.__test.getLightCircle().radius,circle.radius);
  const retainedCircle=engine.__test.getLightCircle();
  view('light-distinct');assert.equal(engine.__test.getLightCircle(),null);
  view('light-circle');assert.equal(engine.__test.getLightCircle(),retainedCircle);
  console.log('Light view headless integration: options, placement, cancellation, pinch takeover, move, undo and persistence passed');
}
async function crossingIntegration() {
  const h=createHeadlessDomHarness({playerShell:true,gameMode:'gomoku',preset:'boundary-glue-board',lightView:true,reducedMotion:true});
  const engine=h.context.window.RamifiedMinigames, player=engine.player;
  await player.beginSetup('sokoban',{presetId:'curling-on-cube'});
  player.commitSetup({sokobanLevelId:'curling-on-cube'});
  player.setMenuOpen(false);
  const control=h.elements.get('fullscreen-wrapped-view-mode'),move=h.elements.get('fullscreen-place-light');
  const reset=h.elements.get('fullscreen-reset-view'),toggle=h.elements.get('fullscreen-toggle-light');
  const view=mode=>{control.value=mode;control.listeners.change({target:control});};
  const light=()=>engine.__test.getLightView();
  const event=(x,y)=>{const g=engine.__test.getGeometry(),c=light().camera;return {
    clientX:(g.width/2+c.x+c.scale*(g.margin+x*g.size-g.width/2))*288/g.width,
    clientY:(g.height/2+c.y+c.scale*(g.margin+y*g.size-g.height/2))*288/g.height,
    pointerId:1,isPrimary:true,button:0,pointerType:'mouse',preventDefault(){}
  };};
  const tap=(x,y)=>{if(!light().placing)move.listeners.click();h.canvas.listeners.pointerdown(event(x,y));h.canvas.listeners.pointerup(event(x,y));};
  const drag=(release=true)=>{
    const mode=control.value;
    view('light-circle');tap(8.5,3.5);h.advanceTimers(700);
    view(mode);
    assert(sameTransform(light().frame,Light.IDENTITY));samePoint(light().point,{x:8.5,y:3.5});
    move.listeners.click();
    h.canvas.listeners.pointerdown(event(8.5,3.5));
    h.canvas.listeners.pointermove(event(8.5,2.7));
    samePoint(Light.apply(light().frame,light().point),{x:8.5,y:2.7});
    assert.equal(Math.abs(light().frame[1]),1);
    if(release) h.canvas.listeners.pointerup(event(8.5,2.7));
  };
  h.canvas.getContext('2d').createRadialGradient=()=>({addColorStop(){}});
  view('light-seamless');
  const g=engine.cloneGameState(engine.__test.getGame());
  g.ice.clear();g.players[0].index=5;
  engine.__test.setGame(g);
  drag();
  assert(!light().animating);
  assert(!reset.hidden);
  assert(light().controlled);
  const controlledPoint=()=>Light.apply(Light.compose(light().frame,light().controlled),
    {x:engine.__test.getGame().players[0].index%12+.5,y:Math.floor(engine.__test.getGame().players[0].index/12)+.5});
  const before=controlledPoint();
  h.moveButtons.find(b=>b.getAttribute('data-move-dir')==='N').listeners.click();
  h.advanceTimers(5000);
  samePoint(controlledPoint(),{x:before.x,y:before.y-1});
  h.elements.get('undo-step').listeners.click();
  samePoint(controlledPoint(),before);
  h.moveButtons.find(b=>b.getAttribute('data-move-dir')==='S').listeners.click();
  h.advanceTimers(5000);
  samePoint(controlledPoint(),{x:before.x,y:before.y+1});
  assert(!sameTransform(light().controlled,Light.IDENTITY));
  h.elements.get('undo-step').listeners.click();
  samePoint(controlledPoint(),before);
  reset.listeners.click();h.advanceTimers(300);
  assert(light().animating);h.advanceTimers(600);
  assert(sameTransform(light().frame,Light.IDENTITY));assert(reset.hidden);
  drag(false);h.canvas.listeners.pointercancel(event(8.5,2.7));
  assert(sameTransform(light().frame,Light.IDENTITY));samePoint(light().point,{x:8.5,y:3.5});
  tap(8.5,2.7);
  assert.equal(Math.abs(light().frame[1]),1);
  samePoint(Light.apply(light().frame,light().point),{x:8.5,y:2.7});
  toggle.listeners.click();toggle.listeners.click();assert(sameTransform(light().frame,Light.IDENTITY));
  h.canvas.getContext('2d').createRadialGradient=()=>({addColorStop(){}});
  view('light-circle');
  drag();h.advanceTimers(300);assert(light().animating);
  h.advanceTimers(600);assert(!light().animating);assert(sameTransform(light().frame,Light.IDENTITY));
  drag();h.moveButtons.find(b=>b.getAttribute('data-move-dir')==='W').listeners.click();h.advanceTimers(5000);
  assert(!light().animating);assert(sameTransform(light().frame,Light.IDENTITY));
  view('light-seamless');drag();toggle.listeners.click();toggle.listeners.click();
  assert(sameTransform(light().frame,Light.IDENTITY));
  console.log('Light crossing integration: relative drag, rotated controls, undo, cancellation, reset and reduced-motion return passed');
}
run().then(crossingIntegration).catch(e=>{console.error(e);process.exitCode=1;});


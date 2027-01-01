'use strict';
const assert=require('node:assert/strict');
const C=require('./math_workspace/sources/js/mosaic_universal_cover');
const pt = (x,y)=>({x,y}), mod = (x,m)=>((x%m)+m)%m;
  // 'group' and 'reverse' are board decorations only. Side numbers follow buildMesh.
  function example(name, kind) {
    const hex = kind === 'hex', hole = ['cusps', 'g2', 'n4', 'holed'].includes(kind);
    const lattice = hex ? 'hexagonal' : 'square';
    const tiles = [], grid = [];
    for (let i = 0; i < 25; i++) {
      if (i === 12 && hole) continue;
      const x = i % 5, y = Math.floor(i / 5);
      const center = hex ? pt(Math.sqrt(3) * (x + (y % 2) / 2), 1.5 * y) : pt(2*x, 2*y);
      grid[i] = {index:i, center, links:Array(hex ? 6 : 4).fill(null)};
      tiles.push(grid[i]);
    }
    function pair(i, d, j, e, group = 0, sameDirection = false) {
      grid[i].links[d] = {index:j, dir:e, sameDirection, group, reverse:false};
      grid[j].links[e] = {index:i, dir:d, sameDirection, group, reverse:!sameDirection};
    }
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const i = 5*y+x;
      if (hex) {
        pair(i, 0, 5*y+(x+1)%5, 3, x === 4 ? 1 : 0);
        for (const d of [1,2]) {
          const u = x + (y%2) + 1-d;
          pair(i, d, 5*((y+1)%5)+mod(u,5), d+3, y===4 ? 2 : u!==mod(u,5) ? 1 : 0);
        }
      } else if (grid[i]) {
        if (x < 4 && grid[i+1]) pair(i,0,i+1,2);
        if (y < 4 && grid[i+5]) pair(i,1,i+5,3);
      }
    }
    if (!hex && kind !== 'disc') for (let i = 0; i < 5; i++) {
      if (kind === 'sphere') {
        pair(5*i,2,i,3,1);
        pair(5*i+4,0,20+i,1,2);
      } else {
        const a = ['rp2','klein','mobius'].includes(kind), b = kind === 'rp2';
        pair(5*i,2,5*(a ? 4-i : i)+4,0,1,a);
        if (kind !== 'annulus' && kind !== 'mobius') pair(i,3,20+(b ? 4-i : i),1,2,b);
      }
    }
    if (kind === 'cusps') {
      pair(7,1,11,0,3);
      pair(13,2,17,3,4);
    } else if (hole && kind !== 'holed') {
      pair(7,1,17,3,3,kind === 'n4');
      pair(11,0,13,2,4);
    }
    return {name, kind, lattice, tiles};
  }

  function examples() {
    return [['Sphere','sphere'], ['Projective plane','rp2'], ['Torus','torus'],
      ['Torus with cusps','cusps'], ['Klein bottle','klein'], ['Genus 2','g2'],
      ['Non-orientable genus 4','n4'], ['Hexagonal torus','hex'],
      ['Disc','disc'], ['Annulus','annulus'], ['Möbius band','mobius'],
      ['Torus with a hole','holed']].map(args => example(...args));
  }


const {dot,cross,normalize}=C, TAU=2*Math.PI;
const view=K=>({width:720,height:700,scale:K ? 330 : 38});
const minus=(p,q)=>p.map((x,i)=>x-q[i]);
const norm=p=>Math.sqrt(dot(p,p));
const diff=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function near(error,tol,label) {
  assert.ok(Math.abs(error)<tol,label+' error '+error);
}
let seed=0x5eeda11;
function random() {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}

function geometry(m) {
  const {mesh,K}=m, sums=new Float64Array(mesh.vertices.length);
  const fans=mesh.vertices.map(()=>[]);
  let largest=0, area=0, gap=0, error=0, rimError=0;
  for (const t of mesh.triangles) {
    if (K>0) {
      const [a,b,c]=t.xyz;
      const det=dot(a,cross(minus(b,a),minus(c,a)))*m.winding.get(t.tileIndex);
      assert.ok(det>0,'folded spherical triangle '+t.id);
      area+=2*Math.atan2(det,1+dot(a,b)+dot(a,c)+dot(b,c));
    }
    t.ids.forEach((v,i)=>{
      fans[v].push(t);
      const a=t.xyz[i],b=t.xyz[(i+1)%3],c=t.xyz[(i+2)%3];
      let angle;
      if (K>0) {
        const u=cross(a,b), w=cross(a,c);
        angle=Math.atan2(norm(cross(u,w)),dot(u,w));
      } else {
        const p=C.project(a,K);
        const origin=C.frame(-p.x,-p.y);
        const u=C.apply(origin,C.project(b,K),K), w=C.apply(origin,C.project(c,K),K);
        angle=Math.atan2(Math.abs(u.x*w.y-u.y*w.x),u.x*w.x+u.y*w.y);
        near(C.distance(p,C.project(b,K),K)-m.lengths[t.edgeIds[(i+2)%3]],1e-9,'developed length');
      }
      sums[v]+=angle;
      largest=Math.max(largest,Math.abs(angle-t.flatAngles[i]));
    });
  }

  // Walk the link of every mesh vertex; compare the two ends of each shared
  // edge after development, and the holonomy on a full turn.
  fans.forEach((fan,v)=>{
    const boundary=mesh.vertices[v].boundary;
    if (boundary) rimError=Math.max(rimError,Math.abs(sums[v]-Math.PI));
    else error=Math.max(error,Math.abs(sums[v]-TAU));
    const seen=new Set();
    let t=fan[0], previous=-1, map=C.frame();
    if (boundary) {
      // The link is an interval. Start at one free edge and finish at the other.
      t=fan.find(f=>f.ids.some((a,i)=>a!==v && !f.next[i]));
      assert(t,'no open fan');
      previous=t.edgeIds[t.ids.findIndex((a,i)=>a!==v && !t.next[i])];
    }
    for (let n=0;n<fan.length;n++) {
      assert(!seen.has(t));
      seen.add(t);
      const k=t.ids.findIndex((a,i)=>a!==v && t.edgeIds[i]!==previous);
      previous=t.edgeIds[k];
      const next=t.next[k], side=t.exits[k];
      if (!next) {
        assert(boundary && side && !side.link && !side.tile);
        assert.equal(n,fan.length-1,'incomplete boundary fan');
        return;
      }
      assert(next.ids.includes(v));
      const change=side ? side.map : C.frame();
      for (let i=0;i<3;i++) if (i!==k) {
        const a=t.xyz[i], b=next.xyz[next.ids.indexOf(t.ids[i])];
        if (K>0) gap=Math.max(gap,norm(minus(a,b)));
        else gap=Math.max(gap,diff(C.project(a,K),C.apply(change,C.project(b,K),K)));
      }
      if (K<=0 && side) map=C.compose(map,change,K);
      t=next;
    }
    assert(!boundary);
    assert.equal(t.id,fan[0].id);
    assert.equal(map.s,1);
    gap=Math.max(gap,Math.hypot(map.x,map.y,map.c-1,map.d));
  });
  near(error,1e-8,'angle sum');
  near(rimError,1e-8,'boundary angle sum');
  near(gap,1e-8,'fan closure');
  if (K===0) {
    near(m.u.reduce((x,y)=>x+y),1e-10,'mean gauge');
    for (const e of mesh.edges)
      near(m.lengths[e.id]-e.flatLength*Math.exp((m.u[e.a]+m.u[e.b])/2),1e-12,'flat scaling');
    const cusps=mesh.vertices.some(v=>Math.abs(v.kappa)>.1);
    if (m.surface.kind==='cusps') assert(cusps);
    if (!cusps) assert(m.u.every(u=>u===0));
    if (m.surface.kind==='torus' || (m.boundary && !cusps)) for (const t of m.tiles.values()) {
      t.sides.forEach(({path},i)=>{
        const a=m.polygon[i],b=m.polygon[(i+1)%4];
        path.forEach((p,j)=>{
          const s=j/(path.length-1);
          near(diff(p,{x:a.x*(1-s)+b.x*s,y:a.y*(1-s)+b.y*s}),1e-12,'square');
        });
      });
    }
  }
  let stats='angles '+error.toExponential(1)+' fans '+gap.toExponential(1);
  if (m.boundary) {
    assert(mesh.vertices.some(v=>v.boundary));
    stats+=' boundary '+rimError.toExponential(1);
  }
  if (K>0) {
    near(area-(m.boundary ? TAU : 2*TAU),1e-8,'round area');
    const center=[0,0,0];
    m.F.forEach((p,i)=>{
      near(norm(p)-1,1e-12,'unit vector');
      for (let k=0;k<3;k++) center[k]+=p[k]*mesh.vertices[i].mass/mesh.flatArea;
      if (m.sigma.length) near(norm(p.map((x,k)=>x+m.F[m.sigma[i]][k])),1e-12,'deck involution');
      if (m.boundary) {
        if (mesh.vertices[i].boundary) near(p[2],1e-12,'boundary great circle');
        else assert(p[2]>0,'outside hemisphere');
      }
    });
    if (m.boundary) center[2]=0; // the other sheet cancels the normal component
    near(norm(center),1e-9,'barycentre');
    const tiles=C.visibleCopies(m,C.camera(m),view(K));
    assert.equal(tiles.length,m.surface.tiles.length*(m.orientable?1:2));
    assert.equal(tiles.filter(t=>t.base).length,m.surface.tiles.length);
    stats+=' area '+area.toFixed(9)+' max Δangle '+(largest*360/TAU).toFixed(3)+'°';
  }
  return stats;
}

// A straight polygon in Klein coordinates represents the actual geodesic
// pieces, independent of the canvas's subpixel drawing approximation.
function klein(p,K) {
  if (!K) return p;
  const f=2/(1+p.x*p.x+p.y*p.y);
  return {x:p.x*f,y:p.y*f};
}
function polygon(copy,K) {
  const v=copy.tile.outline.map(p=>klein(C.apply(copy.map,p,K),K));
  const x=v.map(p=>p.x), y=v.map(p=>p.y);
  return {v,x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)};
}
function inside({x,y},{x0,x1,y0,y1,v}) {
  if (x<x0 || x>x1 || y<y0 || y>y1) return false;
  let odd=false, a=v.at(-1);
  for (const b of v) {
    if ((a.y>y)!==(b.y>y) && x<a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y)) odd=!odd;
    a=b;
  }
  return odd;
}
// Test membership independently of tile interiors. Each open side extends to
// a support line in Klein coordinates. Use a deeper development for the
// half-planes so a premature cutoff in the displayed copies is detectable.
function domain(m,cam,size) {
  if (!m.boundary) return ()=>true;
  if (!m.K) {
    const inv=C.inverse(cam.home);
    return p=>Math.abs(C.apply(inv,p,0).y-4)<5;
  }
  const walls=new Map();
  for (const {tile,map} of C.visibleCopies(m,cam,{...size,scale:size.scale*4})) {
    for (const e of tile.sides) if (!e.link) {
      const points=e.path.map(p=>klein(C.apply(map,p,-1),-1));
      const a=points[0], b=points.at(-1), center=klein(map,-1);
      const x=(a.y-b.y)/diff(a,b), y=(b.x-a.x)/diff(a,b);
      const z=x*a.x+y*a.y;
      const value=p=>x*p.x+y*p.y-z;
      for (const p of points) near(value(p),1e-8,'geodesic wall');
      const sign=Math.sign(value(center));
      const key=[x,y,z].map(v=>Math.round(sign*v*1e6)).join();
      walls.set(key,p=>sign*value(p)>0);
    }
  }
  assert(walls.size>0,'missing supporting geodesics');
  const tests=[...walls.values()];
  return p=>tests.every(test=>test(p));
}
function coverage(m) {
  const {K}=m, size=view(K);
  let count=0,time=0,interior=0;
  for (let i=0;i<5;i++) {
    const cam=C.camera(m);
    if (i===4) {
      const b=C.ball(m);
      C.advance(b,100);
      C.follow(cam,b);
    } else if (m.boundary) {
      const moves=K ? [[0,0],[.57,.14],[-.56,.52],[.08,-.85]] :
        [[0,0],[7.25,-4],[13,3],[-25,-11]];
      const [x,y]=moves[i];
      C.pan(cam,{x:0,y:0},{x,y});
    } else for (let j=0;j<i*2;j++) {
      const a=random()*TAU,r=K ? .81 : 6;
      C.pan(cam,{x:0,y:0},{x:r*Math.cos(a),y:r*Math.sin(a)});
    }
    const copies=C.visibleCopies(m,cam,size);
    const polygons=copies.map(c=>polygon(c,K));
    const contains=domain(m,cam,size);
    if (contains({x:0,y:0})) assert(inside({x:0,y:0},polygons[0]),'camera seed');
    if (!K && m.boundary) {
      const heights=[];
      for (const {tile,map} of copies) for (const e of tile.sides) if (!e.link) {
        for (const q of e.path) {
          const p=C.apply(C.inverse(cam.home),C.apply(map,q,0),0);
          near(Math.abs(p.y-4)-5,1e-9,'straight strip boundary');
          heights.push(p.y);
        }
      }
      if (!i) near(Math.max(...heights)-Math.min(...heights)-10,1e-9,'strip width');
    }
    const start=performance.now();
    for (let j=0;j<20;j++) C.visibleCopies(m,cam,size);
    time+=(performance.now()-start)/100;
    count+=copies.length/5;
    for (let j=0;j<2000;j++) {
      const r=.97*Math.sqrt(random()), a=TAU*random();
      const p=K ? klein({x:r*Math.cos(a),y:r*Math.sin(a)},K) :
        {x:(random()-.5)*size.width/size.scale,y:(random()-.5)*size.height/size.scale};
      let hits=0;
      for (const poly of polygons) if (inside(p,poly)) hits++;
      const expected=+contains(p);
      interior+=expected;
      assert.equal(hits,expected,m.surface.kind+' camera '+i+' '+JSON.stringify(p));
    }
  }
  if (m.boundary) assert(interior>1000 && interior<9000,'sample both sides');
  return interior+'/10000 inside, '+Math.round(count)+' copies '+time.toFixed(2)+' ms';
}
function roundCoverage(m) {
  let interior=0;
  for (let i=0;i<10000;i++) {
    const z=2*random()-1, a=TAU*random(), r=Math.sqrt(1-z*z);
    const p=[r*Math.cos(a),r*Math.sin(a),z];
    let hits=0;
    for (const t of m.mesh.triangles) if (t.dual.every(d=>dot(p,d)>0)) hits++;
    assert.equal(hits,+(z>0),'hemisphere membership');
    interior+=hits;
  }
  assert(interior>4000 && interior<6000);
  return interior+'/10000 inside';
}

// Intersect the independently generated outlines with the forward ray. In
// the moving view, its direction is constant by parallel transport. No
// triangle adjacencies or ball callbacks are used to predict these events.
function intersections(m,b,cam,span) {
  const {K}=m, events=[];
  const copies=C.visibleCopies(m,cam,view(K));
  const n=K>0 ? cross(b.p,b.v) : null;
  let c,d;
  if (b.visit) {
    const ahead=C.apply(cam.map,C.project(b.p.map((x,i)=>x+.01*b.v[i]),K),K);
    const r=Math.hypot(ahead.x,ahead.y);
    c=ahead.x/r; d=ahead.y/r;
  }
  for (const copy of copies) {
    if (K<=0 && Math.hypot(copy.map.x,copy.map.y)>(K ? .95 : 6)) continue;
    const points=copy.tile.outline.map(q=>{
      if (K>0) return {x:dot(q,b.v),y:dot(q,n),z:dot(q,b.p)};
      const p=klein(C.apply(copy.map,q,K),K);
      return {x:c*p.x+d*p.y,y:c*p.y-d*p.x,z:1};
    });
    let a=points.at(-1);
    for (let i=0;i<points.length;i++) {
      const u=points[i];
      if ((a.y>0)!==(u.y>0)) {
        const f=a.y/(a.y-u.y), x=a.x+f*(u.x-a.x), z=a.z+f*(u.z-a.z);
        const s=K>0 ? Math.atan2(x,z) : K<0 ? Math.atanh(x) : x;
        if (s>1e-9 && s<=span) {
          const k=(i+points.length-1)%points.length;
          const side=copy.tile.sides[Math.floor(k/(m.mesh.refinement+1))];
          events.push({s,tile:copy.tile.index,boundary:!side.link});
        }
      }
      a=u;
    }
  }
  return events.sort((a,b)=>a.s-b.s);
}

function trajectory(m) {
  const b=C.ball(m), cam=C.camera(m);
  let count=0, angle;
  const {K}=m;
  for (let j=0;j<600 && (b.length<200 || count<200);j++) {
    C.follow(cam,b);
    const p=C.screenPoint(cam,b);
    near(K>0 ? norm(minus(p,[0,0,1])) : Math.hypot(p.x,p.y),1e-9,'follow');
    if (K<=0) near(diff(C.apply(cam.map,b.position,K),p),1e-9,'tracked copy');
    const ahead=K<=0 && C.apply(cam.map,C.project(b.p.map((x,i)=>x+.01*b.v[i]),K),K);
    const [x,y]=K>0 ? C.rotate(cam.R,b.v) : [ahead.x/radius(ahead),ahead.y/radius(ahead)];
    if (!j) angle={x,y};
    near(diff(angle,{x,y}),1e-8,'parallel transport');
    const events=intersections(m,b,cam,1);
    const start=b.length;
    let current=b.tile.index;
    C.advance(b,1,(side,q)=>{
      assert(events.length>=2,'unpredicted crossing at '+q.length);
      const pair=events.splice(0,2);
      for (const e of pair) near(e.s+start-q.length,1e-7,'crossing arclength');
      assert.deepEqual(pair.map(e=>e.tile).sort(),[current,q.tile.index].sort(),'cover/board sequence');
      assert.equal(q.index,q.tile.boardIndex);
      assert.equal(q.index,m.chi===1 ? Math.floor(side.link.index/2) : side.link.index);
      assert(C.locate(q.tile,q.local));
      current=q.tile.index;
      count++;
    });
    assert.equal(events.length,0,'missed crossing');
    assert(C.locate(b.tile,b.local));
    assert(b.trail.length<=1500);
    near(b.length-j-1,1e-8,'arclength');
  }
  assert(count>=200);
  assert(b.length>=200);
  return count;
}

function reflectedTrajectory(m) {
  const {K}=m, b=C.ball(m), cam=C.camera(m);
  const inner=(a,v)=>a[0]*v[0]+a[1]*v[1]+K*a[2]*v[2];
  let count=0, bounces=0, error=0;
  for (let j=0;j<3000 && (bounces<50 || count<200 || b.length<200);j++) {
    C.follow(cam,b);
    const events=intersections(m,b,cam,1);
    // Predict the next reflection from the outlines. Stop just beyond it,
    // where the outgoing ray needs a new, independent set of intersections.
    const wall=events.find(e=>e.boundary);
    const span=wall ? wall.s+1e-7 : 1, start=b.length;
    let current=b.tile.index;
    let map=cam.map;
    C.advance(b,span,(side,q,incoming)=>{
      const e=events.shift();
      assert(e,'unpredicted crossing');
      near(e.s+start-q.length,1e-7,'crossing arclength');
      assert.equal(e.boundary,!side.link);
      assert(C.locate(q.tile,q.local));
      if (side.link) {
        const f=events.shift();
        assert(f && !f.boundary);
        near(f.s+start-q.length,1e-7,'paired crossing');
        assert.deepEqual([e.tile,f.tile].sort(),[current,q.tile.index].sort(),'cover/board sequence');
        assert.equal(q.index,side.link.index);
        if (K<=0) map=C.compose(map,side.map,K);
        current=q.tile.index;
        count++;
        return;
      }
      assert.equal(e.tile,current);
      assert.equal(q.index,current);
      assert(!q.trail.at(-1).cut);
      // Build the unit tangent from the actual endpoints, independent of
      // the solver's face normal. Check signed tangential speed and that
      // the normal components are opposite, with the exit pointing inside.
      const a=C.lift(side.path[0],K), z=C.lift(side.path.at(-1),K);
      const along=minus(z,a);
      const w=K ? along.map((x,i)=>x-K*inner(q.p,along)*q.p[i]) : along;
      const tangent=w.map(x=>x/Math.sqrt(inner(w,w)));
      const direction=inner(incoming,tangent);
      const delta=Math.abs(Math.acos(direction)-Math.acos(inner(q.v,tangent)));
      error=Math.max(error,delta);
      near(inner(q.v,q.v)-1,1e-10,'reflection speed');
      near(norm(q.v.map((x,i)=>x+incoming[i]-2*direction*tangent[i])),1e-8,'reflected velocity');
      const normal=q.t.dual[q.t.exits.indexOf(side)];
      assert(dot(normal,incoming)<0 && dot(normal,q.v)>0);
      bounces++;
    });
    assert(!events.length || events[0].s>span,'missed crossing');
    assert(C.locate(b.tile,b.local));
    assert(b.t.dual.every(d=>dot(b.p,d)>-1e-8),'ball left the cover');
    near(b.length-start-span,1e-9,'reflected arclength');
    if (K>0) assert(b.position[2]>=-1e-10);
    else near(diff(C.screenPoint(cam,b),C.apply(map,b.position,K)),1e-9,'reflected track');
  }
  assert(bounces>=50 && count>=200 && b.length>=200);
  near(error,1e-8,'equal angles');
  return bounces+' reflections Δ '+error.toExponential(1)+', '+count;
}

function motionAndDrag(m) {
  const b=C.ball(m), cam=C.camera(m);
  assert(C.visibleCopies(m,cam,640).length>0);
  for (let i=0;i<20000;i++) {
    C.advance(b,.011);
    C.follow(cam,b);
    if (i%100) continue;
    assert(C.locate(b.tile,b.local));
    if (m.K<=0) near(diff(C.apply(cam.map,b.position,m.K),{x:0,y:0}),1e-8,'long follow');
    else near(norm(minus(C.screenPoint(cam,b),[0,0,1])),1e-8,'long round follow');
  }
  near(b.length-220,1e-8,'long run');
  assert.equal(b.trail.length,1500);
  if (m.K>0) {
    const to=[.6,0,.8];
    C.pan(cam,[0,0,1],to);
    near(norm(minus(C.screenPoint(cam,b),to)),1e-9,'trackball');
  } else {
    const to={x:.31,y:-.54};
    C.pan(cam,{x:0,y:0},to);
    near(diff(C.screenPoint(cam,b),to),1e-9,'pan');
    if (m.boundary) {
      // Detach after a long walk. Old trail samples must stay put through
      // subsequent seams and bounces, even near the hyperbolic rim.
      const old=b.trail.slice(-100);
      const fixed=old.map(q=>C.screenPoint(cam,b,q));
      C.advance(b,32);
      old.forEach((q,i)=>near(diff(C.screenPoint(cam,b,q),fixed[i]),1e-8,'stationary trail'));
      C.follow(cam,b);
    }
    for (let i=0;i<300;i++) {
      const a=i*1.23576,r=m.K ? .96 : 17;
      const target={x:r*Math.cos(a),y:r*Math.sin(a)};
      C.pan(cam,{x:0,y:0},target);
      if (m.boundary) {
        // The view centre can land on paper. Reverse the pan and check
        // that the original copy returns even after travelling along a wall.
        C.pan(cam,target,{x:0,y:0});
        assert.equal(cam.tile,b.tile);
        near(diff(C.apply(cam.map,b.position,m.K),{x:0,y:0}),1e-8,'round trip');
      }
      const p=C.lift(C.inverse(cam.map),m.K);
      assert(cam.tile.faces.some(t=>t.dual.every(dual=>dot(dual,p)>=-1e-7)),'wrong camera seed');
    }
  }
}

const radius=p=>Math.hypot(p.x,p.y);
const mapError=(a,b=C.frame())=>Math.hypot(a.x-b.x,a.y-b.y,a.c-b.c,a.d-b.d,a.s-b.s);
function discGeometry(m,d) {
  const {mesh}=m, fans=mesh.vertices.map(()=>[]);
  let gap=0, closure=0, rim=0;
  for (const t of mesh.triangles) for (const v of t.ids) fans[v].push(t);
  fans.forEach((fan,v)=>{
    if (mesh.vertices[v].boundary) return;
    let t=fan[0], previous=-1, g=C.frame();
    for (let i=0;i<fan.length;i++) {
      const k=t.ids.findIndex((a,j)=>a!==v && t.edgeIds[j]!==previous);
      previous=t.edgeIds[k];
      const side=t.exits[k];
      if (side) g=C.compose(g,d.tiles.get(t.tileIndex).sides[side.dir].map,-1);
      t=t.next[k];
    }
    assert.equal(t,fan[0]);
    closure=Math.max(closure,mapError(g));
  });
  for (const t of d.tiles.values()) {
    near(radius(t.forward(m.tiles.get(t.index).center)),1e-10,'chart centre');
    for (const e of t.sides) for (const [j,p] of e.path.entries()) {
      if (!e.link) rim=Math.max(rim,Math.abs(radius(p)-1));
      else {
        const q=e.tile.sides[e.link.dir].path[e.link.sameDirection ? j : d.steps-j];
        gap=Math.max(gap,diff(p,C.apply(e.map,q,-1)));
      }
    }
  }
  near(closure,1e-6,'disc fan');
  near(rim,1e-6,'disc wall');
  near(gap,1e-6,'disc side agreement');
  return 'fans '+closure.toExponential(2)+' rim '+rim.toExponential(2)+' sides '+gap.toExponential(2);
}
// Differentiate in two random intrinsic tangent directions, independently
// of the chart coefficients. Normalizing the sphere is a local retraction.
function derivative(tile,p,v,K) {
  const sample=h=>tile.forward(C.project(p.map((x,j)=>x+h*v[j]),K));
  const a=sample(-2e-6), b=sample(2e-6);
  return {x:b.x-a.x,y:b.y-a.y};
}
function discAngles(m,d) {
  const {K,mesh}=m;
  let worst=0;
  for (let i=0;i<200;i++) {
    const t=mesh.triangles[Math.floor(random()*mesh.triangles.length)];
    const w=t.xyz.map(()=>.01+random());
    const p=C.lift(C.project([0,1,2].map(j=>t.xyz.reduce((s,v,k)=>s+w[k]*v[j],0)),K),K);
    const tile=d.tiles.get(t.tileIndex);
    assert(radius(tile.forward(C.project(p,K)))<1);
    // Boost the two axes at the origin to an orthonormal Lorentz frame.
    const u=K>0 ? normalize(cross(p,[1,0,0])) : K<0 ?
      [1+p[0]*p[0]/(1+p[2]),p[0]*p[1]/(1+p[2]),p[0]] : [1,0,0];
    const v=K>0 ? cross(p,u) : K<0 ?
      [p[0]*p[1]/(1+p[2]),1+p[1]*p[1]/(1+p[2]),p[1]] : [0,1,0];
    const a=TAU*random(), delta=Math.PI*random();
    const ray=theta=>derivative(tile,p,u.map((x,j)=>x*Math.cos(theta)+v[j]*Math.sin(theta)),K);
    const x=ray(a), y=ray(a+delta);
    const angle=Math.atan2(Math.abs(x.x*y.y-x.y*y.x),x.x*y.x+x.y*y.y);
    worst=Math.max(worst,Math.abs(angle-delta));
  }
  near(worst,1e-6,'angle distortion');
  return '200 angles Δ '+worst.toExponential(2)+' rad';
}
function cyclic(d) {
  // Every non-tree edge gives either identity or the same generator
  // (up to inversion). A nonidentity Möbius map fixes at most two points.
  let generator;
  for (const t of d.tiles.values()) for (const e of t.sides) if (e.link) {
    const h=C.compose(C.compose(t.base,e.map,-1),C.inverse(e.tile.base),-1);
    if (!e.link.group) near(mapError(h),1e-9,'uncut annulus');
    else {
      generator ||= h;
      near(Math.min(mapError(h,generator),mapError(h,C.inverse(generator))),1e-9,'cyclic deck group');
    }
  }
  assert(generator.s===1 && radius(generator)>.1);
  const ends=[-1,1].map(x=>C.apply(d.first.shift,{x,y:0},-1));
  assert(diff(...ends)>.1);
  for (const p of ends) {
    near(radius(p)-1,1e-10,'ideal point');
    near(diff(C.apply(generator,p,-1),p),1e-9,'fixed point');
  }
}
function discPolygon({tile,map}) {
  const v=[];
  for (const e of tile.sides) {
    if (e.link) {
      for (const p of e.path.slice(0,-1)) v.push(C.apply(map,p,-1));
      continue;
    }
    // The canvas uses an exact arc, which can span almost the whole
    // circle under a drag. Subdivide after applying the view isometry.
    const a=C.apply(map,e.path[0],-1), b=C.apply(map,e.path.at(-1),-1);
    const s=tile.winding*map.s, start=Math.atan2(a.y,a.x);
    const span=s*((s*(Math.atan2(b.y,b.x)-start)+TAU)%TAU);
    for (let j=0;j<64;j++) {
      const theta=start+span*j/64;
      v.push({x:Math.cos(theta),y:Math.sin(theta)});
    }
  }
  const x=v.map(p=>p.x),y=v.map(p=>p.y);
  return {v,x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)};
}
function discCoverage(m,d) {
  for (let i=0;i<5;i++) {
    const cam=C.camera(d,i===1 && d.tiles.has(12) ? 12 : d.first.index);
    if (i===4) {
      const b=C.ball(m);
      C.advance(b,100);
      C.follow(cam,b);
    } else if (i===3) {
      for (let j=0;j<12;j++) {
        const a=random()*TAU;
        C.pan(cam,{x:0,y:0},{x:.74*Math.cos(a),y:.74*Math.sin(a)});
      }
    } else if (i) C.pan(cam,{x:0,y:0},i===1 ? {x:.49,y:-.32} : {x:-.67,y:.55});
    const polys=C.visibleCopies(d,cam,view(-1)).map(discPolygon);
    assert(inside({x:0,y:0},polys[0]),'conformal camera seed');
    for (let j=0;j<2000;j++) {
      const a=TAU*random(),r=.97*Math.sqrt(random()),p={x:r*Math.cos(a),y:r*Math.sin(a)};
      let hits=0;
      for (const poly of polys) if (inside(p,poly)) hits++;
      assert.equal(hits,1,m.surface.kind+' disc camera '+i+' '+JSON.stringify(p));
    }
  }
  if (m.K>0) {
    const cam=C.camera(m,7);
    C.pan(cam,[0,0,1],[1,0,0]);
    C.pan(cam,[0,0,1],[1,0,0]);
    assert(cam.R[2][2]<0);
    assert.equal(C.switchCamera(cam,d).tile.index,7,'view into hemisphere');
  }
  if (!m.K) {
    const cam=C.camera(d,12), b=C.ball(m,12), a={x:0,y:0}, z={x:.77,y:0};
    for (let j=0;j<150;j++) C.pan(cam,a,z);
    assert(Math.abs(cam.otherBase.x)>900,'long strip pan');
    assert(inside(a,discPolygon(C.visibleCopies(d,cam,view(-1))[0])));
    for (let j=0;j<150;j++) C.pan(cam,z,a);
    assert.equal(cam.tile.index,12);
    near(mapError(cam.map),1e-8,'strip pan round trip');
    near(radius(C.screenPoint(cam,b)),1e-8,'strip ball round trip');
  }
}
function discTrajectory(m,d) {
  let crossings=0, error=0;
  for (let i=0;i<200;i++) {
    const index=m.surface.tiles[Math.floor(random()*m.surface.tiles.length)].index, a=random()*TAU;
    const b=C.ball(m,index,pt(random()*1.9-.95,random()*1.9-.95),pt(Math.cos(a),Math.sin(a)));
    const cam=C.camera(d,index), before=C.boardDirection(b), first=b.trail[0];
    let tile=d.tiles.get(index), map=C.frame();
    const z=tile.forward(b.position), v=derivative(tile,b.p,b.v,m.K);
    const ray=C.frame(z.x,z.y,v.x/radius(v),v.y/radius(v));
    C.setPicture(b,'conformal');
    near(diff(before,C.boardDirection(b)),1e-8,'same launch direction');
    for (let j=1;j<=20;j++) {
      C.advance(b,.5,(side,q,incoming)=>{
        assert(side.link && !incoming,'no reflection');
        const edge=tile.sides[side.dir];
        map=C.compose(map,edge.map,-1);
        tile=edge.tile;
        assert.equal(q.index,tile.index);
        near(diff(C.screenPoint(cam,q,q.trail.at(-2)),C.screenPoint(cam,q)),1e-7,'continuous seam');
        crossings++;
      });
      const p=C.screenPoint(cam,b), exact=C.apply(ray,pt(Math.tanh(j/4),0),-1);
      error=Math.max(error,diff(p,exact));
      near(C.distance(z,p,-1)-j/2,1e-6,'constant speed');
      assert(!b.reflected && !b.atLimit && radius(p)<1);
      assert.equal(b.index,tile.index);
      // Reconstruct from the actual board sample, independently of the ray.
      const {t,w}=C.locate(m.tiles.get(b.index),b.local);
      const xyz=[0,1,2].map(k=>w.reduce((s,u,l)=>s+u*t.xyz[l][k],0));
      near(diff(p,C.apply(map,tile.forward(C.project(xyz,m.K)),-1)),1e-6,'board and cover');
    }
    const direction=C.boardDirection(b), local=b.local;
    C.setPicture(b,'geodesic');
    near(diff(direction,C.boardDirection(b)),1e-8,'same return direction');
    assert.equal(b.local,local);
    assert.equal(b.trail[0],first);
  }
  near(error,1e-6,'exact arc over length 10');
  assert(crossings>0);
  if (!m.K) {
    // The middle line of a strip never enters a funnel.
    const axis=C.ball(d,12,pt(0,0),pt(1,0));
    C.advance(axis,110,null,100);
    near(axis.length-110,1e-8,'uninterrupted centre line');
    near(axis.local.y,1e-8,'no transverse drift');
  }
  if (m.K<0) {
    const diagonal=C.ball(d,0,pt(0,0),pt(1,1));
    C.advance(diagonal,3);
    assert.equal(diagonal.index,6,'the ray passes through a shared vertex');
    C.advance(diagonal,12,null,100);
    assert(diagonal.atLimit && diagonal.index===6,'approach a boundary corner from a diagonal tile');
  }
  const wall=m.surface.tiles.find(t=>!t.links[3]);
  const outward=pt(0,-1);
  const approaching=C.ball(d,wall.index,pt(0,-.8),outward);
  for (let i=0;i<300 && !approaching.atLimit;i++) C.advance(approaching,.05,null,100);
  assert(approaching.atLimit && !approaching.reflected);
  assert(approaching.local.y>-1 && (1+approaching.local.y)*100<.1,'subpixel gap on the board');
  const impact=C.ball(m,wall.index,pt(0,-1),outward);
  C.setPicture(impact,'conformal');
  assert(impact.local.y>-1 && impact.local.y<-.999 && radius(impact.ray)<1);
  C.setPicture(impact,'geodesic');
  C.advance(impact,.01);
  assert(impact.reflected);

  // Detach the camera after a long compact walk, then switch pictures.
  const b=C.ball(m), cam=C.camera(d);
  C.advance(b,200);
  C.follow(cam,b);
  const old=b.trail.slice(-100), fixed=old.map(q=>C.screenPoint(cam,b,q));
  C.advance(b,10);
  old.forEach((q,i)=>near(diff(C.screenPoint(cam,b,q),fixed[i]),1e-7,'fixed conformal trail'));
  C.follow(cam,b);
  const from={x:0,y:0},to={x:.41,y:-.54};
  const before=C.screenPoint(cam,b);
  C.pan(cam,from,to);
  near(diff(C.screenPoint(cam,b),C.apply(C.frame(to.x,to.y),before,-1)),1e-8,'disc drag');
  const index=cam.tile.index, trail=b.trail.slice();
  const metric=C.switchCamera(cam,m), again=C.switchCamera(metric,d);
  assert.equal(again.tile.index,index);
  const align=C.compose(again.map,C.inverse(cam.map),-1);
  for (const q of trail.slice(-100)) {
    const expected=C.apply(align,C.screenPoint(cam,b,q),-1);
    near(diff(C.screenPoint(again,b,q),expected),1e-7,'same lift after switching');
  }
  C.follow(metric,b);
  const switched=C.switchCamera(metric,d);
  const image=switched.tile.forward(b.position);
  near(diff(C.screenPoint(switched,b),C.apply(switched.map,image,-1)),1e-7,'long follow switch');
  assert.equal(b.trail.length,trail.length);
  assert(trail.every((p,i)=>p===b.trail[i]));
  return '200 launches, '+crossings+' crossings, arc error '+error.toExponential(2);
}

const expected={
  sphere:[2,'sphere',true], rp2:[1,'sphere',false],
  torus:[0,'plane',true], cusps:[0,'plane',true], klein:[0,'plane',false],
  g2:[-2,'disc',true], n4:[-2,'disc',false], hex:[0,'plane',true],
  disc:[1,'hemisphere',true], annulus:[0,'strip',true], mobius:[0,'strip',false],
  holed:[-1,'region',true]
};
const start=performance.now(), all=examples(), models=new Map();
assert.equal(all.length,Object.keys(expected).length);
for (const s of all) {
  const m=C.create(s);
  models.set(s,m);
  assert.deepEqual([m.chi,m.space,m.orientable],expected[s.kind]);
  const stats=geometry(m);
  const sampling=m.K<=0 ? coverage(m) : m.boundary ? roundCoverage(m) : '';
  const count=m.boundary ? reflectedTrajectory(m) : trajectory(m);
  motionAndDrag(m);
  console.log(s.name,m.chi,m.space,stats,sampling,count,'crossings');
}
// The engine also accepts undecorated workspace snapshots and non-dense IDs.
const one={lattice:'square',tiles:[{index:10,links:[1,0,3,2].map(dir=>({index:10,dir,sameDirection:false}))}]};
assert.equal(C.create(one).chi,2);
// A notch in the annulus forces non-trivial flat scaling at four corners.
const notched=examples().find(s=>s.kind==='annulus');
notched.tiles=notched.tiles.filter(t=>t.index!==2);
for (const t of notched.tiles) t.links=t.links.map(l=>l?.index===2 ? null : l);
const scaled=C.create(notched);
assert.equal(scaled.space,'strip');
assert(scaled.u.some(u=>Math.abs(u)>.1));
geometry(scaled);
for (const s of all) {
  const m=models.get(s), d=C.conformal(m);
  if (!m.boundary) { assert.equal(d,m); continue; }
  assert.equal(C.conformal(m),d);
  const stats=discGeometry(m,d), angles=discAngles(m,d);
  if (s.kind==='annulus') cyclic(d);
  discCoverage(m,d);
  const path=discTrajectory(m,d);
  console.log(s.name,'conformal',stats,angles,'10000/10000 inside',path);
}
discGeometry(scaled,C.conformal(scaled));
const open=examples()[2];
open.tiles[0].links[0]=null;
assert.throws(()=>C.create(open),/Unpaired/);
const disconnected=examples()[2];
const extra={index:30,links:[2,3,0,1].map(dir=>({index:30,dir,sameDirection:false}))};
disconnected.tiles.push(extra);
assert.throws(()=>C.create(disconnected),/Disconnected/);

// Exercise the exact worker entry point and the data crossing its boundary.
// A synchronous shim also makes structured-clone failures fail the test.
const board=require('./math_workspace/sources/js/mosaic_calculator.js').__test;
const fs=require('node:fs'),vm=require('node:vm');
const workerFile=require.resolve('./math_workspace/sources/js/mosaic_hyperbolic_metric_worker.js');
let onmessage,reply;
const worker={UniversalCover:C,addEventListener:(type,fn)=>{onmessage=fn;},
  postMessage:(data,transfer)=>{reply=structuredClone(data,{transfer});}};
vm.runInNewContext(fs.readFileSync(workerFile,'utf8'),{importScripts(){},self:worker});
function compute(surface) {
  onmessage({data:{type:'cover',surface}});
  assert(!reply.error,reply.error);
  return C.unpack(reply.result);
}
const noop=()=>{};
global.Path2D=class {moveTo(){}lineTo(){this.drawn=true;}closePath(){}arc(){}quadraticCurveTo(){this.drawn=true;}};
function drawing(model,view,cam,ball,aimed=true) {
  let fills=0,strokes=0,arrows=0;
  const colors=new Set();
  const ctx={setTransform:noop,translate:noop,beginPath:noop,arc:noop,save:noop,restore:noop,clip:noop,
    moveTo:noop,lineTo:noop,closePath(){arrows++;},
    fillRect:noop,setLineDash:noop,createRadialGradient:()=>({addColorStop:noop}),
    stroke(path){strokes++;if(path?.drawn)colors.add(this.strokeStyle);},fill(){fills++;}};
  board.drawUniversalCover({ctx,aimed,width:300,height:300,x:150,y:150,dpr:1,scale:C.viewScale(view,300,300)},
    model,view,cam,ball);
  assert(fills && strokes);
  assert.equal(arrows>0,aimed);
  return colors;
}
// Compare the arrow before Play with actual displacement in a fixed camera.
for(const model of models.values())for(const view of [model,model.disc].filter(Boolean)){
  const ball=C.ball(view),cam=C.camera(view);
  C.follow(cam,ball);
  if(view.K>0)C.pan(cam,[0,0,1],[.3,.4,Math.sqrt(.75)]);
  else C.pan(cam,{x:0,y:0},{x:.3,y:.1});
  drawing(model,view,cam,ball,false);
  drawing(model,view,cam,ball);
  const a=C.screenPoint(cam,ball),d=C.screenDirection(cam,ball);
  C.advance(ball,1e-5);
  const b=C.screenPoint(cam,ball);
  const x=(b.x??b[0])-(a.x??a[0]),y=(b.y??b[1])-(a.y??a[1]);
  assert((d.x*x+d.y*y)/Math.hypot(x,y)>.99999,view.space+' tangent');
}
function roundTrip(model) {
  for (const view of [model,model.disc].filter(Boolean)) {
    const ball=C.ball(view), cam=C.camera(view);
    C.advance(ball,6);
    C.follow(cam,ball);
    if(view.K>0)C.pan(cam,[0,0,1],[.6,0,.8]);
    else C.pan(cam,{x:0,y:0},{x:.31,y:-.54});
    const saved=C.checkpoint({cam,ball,picture:view.source?'conformal':'geodesic',follow:false,pan:{x:31,y:-54}});
    const restored={model};
    C.resume(restored,JSON.parse(JSON.stringify(saved)));
    assert.equal(restored.ball.index,ball.index);
    assert.deepEqual(restored.pan,saved.pan);
    assert.equal(restored.follow,false);
    function compare(){
      const a=C.screenPoint(cam,ball),b=C.screenPoint(restored.cam,restored.ball);
      near(view.K>0?norm(minus(a,b)):diff(a,b),1e-8,'checkpoint ball and camera');
    }
    compare();
    C.advance(ball,1);C.advance(restored.ball,1);
    compare();
    drawing(model,view,restored.cam,restored.ball);
  }
}
onmessage({data:{type:'cover',surface:disconnected}});
assert.equal(reply.error,'Disconnected surface');
for (const lattice of ['square','hexagonal']) {
  const grid={lattice,rows:2,cols:2};
  for (const boundary of ['grid','wrapped']) {
    board.setTestBoard(board.motionBoard({...grid,boundary}));
    const m=compute(board.hyperbolicMetricSurfaceSnapshot());
    assert.equal(m.space,boundary==='grid'?'hemisphere':'plane');
  }
  board.setTestBoard({...board.motionBoard({...grid,boundary:'wrapped'}),removedTiles:[0]});
  const m=compute(board.hyperbolicMetricSurfaceSnapshot());
  assert.equal(m.space,'region');
  roundTrip(m);
}
// A deep notch leaves a narrow neck, and a single hexagon can have
// multiple boundary walls close to its chart centre.
const narrow=examples().find(s=>s.kind==='disc');
const notch=new Set([2,7,12,17]);
narrow.tiles=narrow.tiles.filter(t=>!notch.has(t.index));
for(const t of narrow.tiles)t.links=t.links.map(l=>notch.has(l?.index)?null:l);
const cap=C.create(narrow);
assert.equal(cap.space,'hemisphere');
geometry(cap);
const sleeve={lattice:'hexagonal',tiles:[{index:3,links:[null,null,...[3,2,5,4].map(dir=>({index:3,dir,sameDirection:true}))]}]};
roundTrip(compute(sleeve));

// Use the panel's clock and projection with the same launch under both motions.
const {SpaceSession,spacePreset}=require('./math_workspace_mosaic');
const session=new SpaceSession();
const grid={...board.motionBoard({rows:5,cols:5,lattice:'square',boundary:'wrapped'}),removedTiles:[12]};
board.setTestBoard(grid);
board.setTestGeometry({radius:10,cells:Array.from({length:25},(_,i)=>pt(10+20*(i%5),10+20*Math.floor(i/5)))});
session.update(grid);
session.boardRadius=80;
const model=models.get(all.find(s=>s.kind==='holed'));
Object.assign(session.cover,{model,cam:C.camera(model)});
Object.assign(board.spaceView,{session,role:'mosaic-poincare',cover:{sync(){}}});
board.importBackgroundBilliardState({backgroundBilliard:{tile:11,local:pt(0,0),direction:pt(1,0)}});
board.publishBall(true);
board.changeMotion('cover');
board.state.backgroundBilliard.playing=true;
board.advanceCover(200);
board.publishBall();
const before=board.localBall();
board.changeCoverPicture('conformal');
assert.deepEqual(board.localBall(),before);
for(let i=0;i<500 && board.state.backgroundBilliard.playing;i++) board.advanceCover(40);
board.publishBall();
assert.equal(session.cover.ball.waitSeconds,.2,'only time in the reflecting metric counts');
assert(session.cover.ball.atLimit && !session.ball.playing && !session.cover.ball.reflected);
assert((1-session.ball.local.x)*session.boardRadius<.1);
board.restartBackgroundBilliardFromLaunch();
board.publishBall(true);
board.advanceCover(100);
assert(session.cover.ball.ray && session.cover.ball.local.x<.2);
board.publishBall();
board.changeMotion('board');
board.advanceBackgroundBilliard(12);
assert(board.localBall().direction.x<0,'board motion still reflects');
near(diff(board.localBall().local,session.cover.ball.local),1e-8,'flat lift');

// Shoot left along the middle row. Twist the outer seam of the lesson's
// genus-two example. Leaving the hole open gives a reflection between crossings.
const colors=trail=>trail.map(p=>p.colorMode);
for(const [id,K] of [['genus2',-1],['klein',0],['projective',1],['hole',-1]]){
  const data=spacePreset(id);
  board.setTestBoard(data);
  if(K<0)assert(board.reverseGluedBoundaryGroupAt({index:10,dir:2}));
  session.update({...data,gluedEdges:board.state.gluedEdges});
  const model=compute(board.hyperbolicMetricSurfaceSnapshot()),cover=session.cover;
  assert.equal(model.K,K);
  for(const motion of ['board','cover']){
    // Let the first board crossing happen before the worker reply.
    cover.model=motion==='board' ? null : model;
    board.importBackgroundBilliardState({backgroundBilliard:{tile:10,local:pt(0,0),direction:pt(-1,0)}});
    board.publishBall(true);
    board.changeMotion(motion);
    function advance(ms,distance){
      if(session.motion==='cover')board.advanceCover(ms);
      else board.advanceBackgroundBilliard(distance);
      board.publishBall();
    }
    advance(900,15);
    cover.model=model;
    cover.cam=C.camera(model);
    board.syncLift(session);
    assert.equal(session.ball.lastReversedGroup,0);
    assert.equal(session.ball.trailColorMode,'purple');
    const first=['blue','blue','purple','purple'];
    assert.deepEqual(colors(session.ball.trail),first);
    assert.deepEqual(colors(cover.ball.trail),first);
    const ink=drawing(model,model,cover.cam,cover.ball);
    assert(ink.has('#4f73c6') && ink.has('rgba(111,66,193,0.82)'),id+' '+motion);
    const saved={motion,ball:structuredClone(session.ball),view:C.checkpoint(cover)};
    board.changeMotion(motion==='cover'?'board':'cover');
    if(model.boundary)board.changeCoverPicture('conformal');
    assert.deepEqual(session.ball,saved.ball);
    assert.deepEqual(colors(cover.ball.trail),first);
    board.restartBackgroundBilliardFromLaunch(true);
    assert.equal(session.ball.trailColorMode,'blue');
    assert.equal(session.ball.lastReversedGroup,null);
    if(model.boundary && session.motion==='cover'){
      advance(900,15);
      assert(cover.ball.ray);
      assert.deepEqual(colors(cover.ball.trail),first);
      assert.deepEqual(colors(session.ball.trail),first);
    }
    board.resumeCover(saved);
    assert.equal(session.motion,motion);
    assert.deepEqual(session.ball,saved.ball);
    assert.deepEqual(colors(cover.ball.trail),first);
    advance(2000,40);
    if(model.boundary)assert(motion==='board' ? session.ball.hits.length : cover.ball.reflected);
    assert.equal(session.ball.trailColorMode,'purple');
    advance(4000,60);
    assert.equal(session.ball.trailColorMode,'blue');
    assert.equal(session.ball.lastReversedGroup,0);
    for(const trail of [session.ball.trail,cover.ball.trail]){
      const changes=trail.filter((p,i)=>!i || p.colorMode!==trail[i-1].colorMode);
      assert.deepEqual(colors(changes),['blue','purple','blue']);
      assert.deepEqual(changes.map(p=>p.index??p.tileIndex),[10,14,model.boundary?10:14]);
    }
    if(motion==='cover')assert.deepEqual(colors(session.ball.trail),colors(cover.ball.trail));
  }
}
console.log('PASS reversed crossings on board and lift for K = -1, 0, 1, reflection, Motion, Picture and resume');
board.spaceView.session=null;

// The dark copy of S is the one that holds the ball, also after the view was left behind.
for (const [example,m] of models) {
  for (const model of m.boundary && m.K<=0 ? [m,C.conformal(m)] : [m]) {
    const b=C.ball(m), cam=C.camera(model);
    for (let i=0;i<40;i++) {
      C.advance(b,.45);
      if (i<33) C.follow(cam,b);
      if (i%5!==0 && i!==39) continue;
      const base=C.visibleCopies(model,cam,view(model.K),b).filter(c=>c.base).map(c=>c.tile.index);
      assert.equal(base.filter(index=>index===b.tile.index).length,1,example.name);
      assert.equal(new Set(base).size,base.length,example.name);
    }
  }
  // Reuse each solved fixture. Packing consumes its face links.
  roundTrip(C.unpack(structuredClone(C.pack(m))));
}
delete global.Path2D;
console.log('PASS worker, drawing, checkpoints, small holed tori and both lattices');
console.log('PASS',((performance.now()-start)/1000).toFixed(2),'s');

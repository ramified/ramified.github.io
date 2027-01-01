(function (root, factory) {
  const node = typeof module !== 'undefined' && module.exports;
  const api = factory(node ? require('./mosaic_hyperbolic_metric.js') : root.MosaicHyperbolicMetric);
  if (node) module.exports = api;
  root.UniversalCover = api;
})(globalThis, function (Metric) {
  'use strict';
  const TAU = 2 * Math.PI;
  const pt = (x = 0, y = 0) => ({x, y});
  const norm = a => Math.sqrt(a.x * a.x + a.y * a.y);
  const unit = a => { const r = norm(a); return pt(a.x / r, a.y / r); };
  const corners = Metric.polygonVertices;

  const add = (a,b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const mul = (a,k) => [a[0]*k, a[1]*k, a[2]*k];
  const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const normalize = a => mul(a, 1/Math.sqrt(dot(a,a)));
  const area2 = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const key = p => Math.round(p.x*1e7) + ',' + Math.round(p.y*1e7);
  const angle = (a,b,c) => Math.atan2(Math.abs(area2(a,b,c)), (b.x-a.x)*(c.x-a.x)+(b.y-a.y)*(c.y-a.y));
  function rows(n) { return Array.from({length:n}, () => new Map()); }
  function spring(L,i,j,w) {
    L[i].set(i, (L[i].get(i)||0)+w);
    L[i].set(j, (L[i].get(j)||0)-w);
    L[j].set(j, (L[j].get(j)||0)+w);
    L[j].set(i, (L[j].get(i)||0)-w);
  }
  function solveLinear(L, rhs) {
    // Scale small Newton right-hand sides past the absolute floor of PCG.
    const s = 1 / Math.max(1e-20, rhs.reduce((m,x)=>Math.max(m,Math.abs(x)),0));
    const {x} = Metric.__test.pcg(L, Float64Array.from(rhs, v=>v*s), 1e-11, 2*rhs.length);
    return x.map(v=>v/s);
  }

  // Newton iteration in vertex scale factors, using the analytic
  // hyperbolic derivative or the Euclidean cotangent Laplacian.
  function uniformize(mesh, K) {
    let u = new Float64Array(mesh.vertices.length);
    if (K) u.fill(Math.log(Math.sqrt(-2*Math.PI*mesh.eulerCharacteristic/mesh.flatArea)));
    const {vertices, triangles, edges} = mesh;
    function evaluate(u) {
      const lengths = edges.map(e=>{
        const f = Math.exp((u[e.a]+u[e.b])/2);
        return K ? 2*Math.asinh(e.flatLength*f/2) : e.flatLength*f;
      });
      const rhs = Float64Array.from(vertices,v=>-v.targetAngle);
      const angles = [];
      for (const t of triangles) {
        const a = t.edgeIds.map(e=>lengths[e]);
        const A = [];
        for (let i=0;i<3;i++) {
          const x=a[i], y=a[(i+1)%3], z=a[(i+2)%3];
          if (y+z<=x) return null;
          const s = (x+y+z)/2, h = K ? Math.sinh : Number;
          A[i] = 2*Math.atan(Math.sqrt(h(s-y)*h(s-z)/(h(s)*h(s-x))));
          rhs[t.ids[i]] += A[i];
        }
        angles.push(A);
      }
      return {lengths, angles, rhs, error:rhs.reduce((m,x)=>Math.max(m,Math.abs(x)),0)};
    }
    let state = evaluate(u);
    for (let iter=0; state.error>2e-12 && iter<30; iter++) {
      const L = rows(vertices.length);
      for (const t of triangles) {
        const A = state.angles[t.id], ids = t.ids;
        if (!K) {
          for (let i=0;i<3;i++) spring(L,ids[(i+1)%3],ids[(i+2)%3],0.5/Math.tan(A[i]));
          continue;
        }
        const a = t.edgeIds.map(e=>state.lengths[e]);
        for (let i=0;i<3;i++) {
          const j=(i+1)%3, k=(i+2)%3, row=L[ids[i]];
          const d = Math.sinh(a[i])/(Math.sin(A[i])*Math.sinh(a[j])*Math.sinh(a[k]));
          const p = -d*Math.tanh(a[i]/2), q = d*Math.cos(A[k])*Math.tanh(a[j]/2), r = d*Math.cos(A[j])*Math.tanh(a[k]/2);
          for (const [v,w] of [[i,q+r],[j,p+r],[k,p+q]]) row.set(ids[v],(row.get(ids[v])||0)+w);
        }
      }
      if (!K) L[0].set(0,L[0].get(0)+1);
      const du = solveLinear(L,state.rhs);
      let accepted = false;
      for (let f=1; f>1e-6; f/=2) {
        const trial = u.map((x,i)=>x+f*du[i]);
        if (!K) {
          const mean = trial.reduce((a,b)=>a+b)/trial.length;
          for (let i=0;i<trial.length;i++) trial[i]-=mean;
        }
        const next=evaluate(trial);
        if (next && next.error<state.error) {
          u=trial; state=next; accepted=true; break;
        }
      }
      if (!accepted) break;
    }
    if (!(state.error<1e-9)) throw Error('Angle error '+state.error);
    return {mesh,u,lengths:state.lengths, error:state.error};
  }

  // A folded 90 degree corner gives two distinct edges with identical endpoint
  // IDs. Split both by their tile-local midpoints before embedding the sphere.
  function splitDigons(mesh) {
    const marked = new Set(mesh.edges.filter(e=>e.triangles.length>2).map(e=>e.id));
    if (!marked.size) return;
    const mids = new Map(), triangles=[];
    for (const t of mesh.triangles) {
      const k=t.edgeIds.findIndex(i=>marked.has(i));
      if (k<0) { triangles.push(t); continue; }
      const i=(k+1)%3, j=(k+2)%3, a=t.local[i], b=t.local[j];
      const p=pt((a.x+b.x)/2,(a.y+b.y)/2), tag=t.tileIndex+':'+key(p);
      if (!mids.has(tag)) {
        const id=mesh.vertices.length;
        mids.set(tag,id);
        mesh.vertices.push({id,kappa:0,targetAngle:TAU,boundary:false,occurrences:[{...p,tileIndex:t.tileIndex}]});
      }
      for (const v of [i,j]) {
        const ids=t.ids.slice(), local=t.local.slice();
        ids[v]=mids.get(tag); local[v]=p;
        triangles.push({tileIndex:t.tileIndex, ids, local, area:t.area/2,
          flatAngles:local.map((p,n)=>angle(p,local[(n+1)%3],local[(n+2)%3]))});
      }
    }
    mesh.triangles=triangles;
    mesh.edges=[]; mesh.tileTriangles={};
    const byPair=new Map();
    for (const v of mesh.vertices) v.mass=0;
    triangles.forEach((t,id)=>{
      t.id=id;
      (mesh.tileTriangles[t.tileIndex] ||= []).push(id);
      t.edgeIds=t.ids.map((v,k)=>{
        mesh.vertices[v].mass+=t.area/3;
        const i=(k+1)%3,j=(k+2)%3,a=t.ids[i],b=t.ids[j],tag=Math.min(a,b)+':'+Math.max(a,b);
        if (!byPair.has(tag)) {
          byPair.set(tag,mesh.edges.length);
          mesh.edges.push({id:mesh.edges.length,a,b,triangles:[],flatLength:Math.hypot(t.local[i].x-t.local[j].x,t.local[i].y-t.local[j].y)});
        }
        const e=mesh.edges[byPair.get(tag)];
        e.triangles.push(id);
        return e.id;
      });
    });
    mesh.eulerCharacteristic=mesh.vertices.length-mesh.edges.length+triangles.length;
  }

  function doubleCover(surface,mirror=false) {
    const tiles=[];
    for (const sheet of [0,1]) for (const t of surface.tiles) {
      const links=t.links.map((l,dir)=>l ?
        {...l,index:2*l.index+(!mirror && l.sameDirection ? 1-sheet : sheet)} :
        {index:2*t.index+1-sheet,dir,sameDirection:true});
      tiles.push({...t,index:2*t.index+sheet,links});
    }
    return {...surface,tiles};
  }

  function orientation(surface) {
    const byId=new Map(surface.tiles.map(t=>[t.index,t])), first=surface.tiles[0].index;
    const signs=new Map([[first,1]]);
    let orientable=true;
    for (const [i,s] of signs) for (const link of byId.get(i).links) {
      if (!link) continue;
      const sign=link.sameDirection ? -s : s;
      if (!signs.has(link.index)) signs.set(link.index,sign);
      else if (signs.get(link.index)!==sign) orientable=false;
    }
    if (signs.size!==surface.tiles.length) throw Error('Disconnected surface');
    return {signs,orientable};
  }

  function embed(mesh,signs,symmetry) {
    const {triangles,vertices,edges}=mesh, n=vertices.length, sigma=[];
    const mirror=symmetry==='mirror';
    if (symmetry) for (const t of triangles) {
      const mate=triangles[(t.id+triangles.length/2)%triangles.length];
      t.ids.forEach((id,i)=>sigma[id]=mate.ids[i]);
    }
    // On the mirror double pin the common boundary to the equator for
    // the initial Tutte solve. Both halves then have identical planar data.
    let rim;
    if (mirror) {
      const next=new Map();
      for (const t of triangles) if (t.tileIndex%2===0) {
        for (let i=0;i<3;i++) {
          const a=t.ids[i], b=t.ids[(i+1)%3];
          if (sigma[a]!==a || sigma[b]!==b) continue;
          if (signs.get(t.tileIndex)>0) next.set(a,b);
          else next.set(b,a);
        }
      }
      rim=[next.keys().next().value];
      while (rim.length<next.size) rim.push(next.get(rim.at(-1)));
    } else {
      const anchor=triangles.find(t=>t.ids.every(i=>Math.abs(vertices[i].kappa)<1e-6));
      rim=signs.get(anchor.tileIndex)>0 ? anchor.ids : [anchor.ids[0],anchor.ids[2],anchor.ids[1]];
    }
    const L=rows(n), W=rows(n);
    for (const e of edges) spring(L,e.a,e.b,1);
    for (const t of triangles) for (let i=0;i<3;i++)
      spring(W,t.ids[(i+1)%3],t.ids[(i+2)%3],.5/Math.tan(t.flatAngles[i]));
    // Lift to the sphere, releasing the fixed vertices for the descent.
    const rx=new Float64Array(n), ry=new Float64Array(n);
    rim.forEach((id,i)=>{
      const theta=TAU*i/rim.length;
      for (const [j,w] of L[id]) {
        rx[j]-=w*Math.cos(theta); ry[j]-=w*Math.sin(theta); L[j].delete(id);
      }
      L[id]=new Map([[id,1]]); rx[id]=Math.cos(theta); ry[id]=Math.sin(theta);
    });
    const X=solveLinear(L,rx), Y=solveLinear(L,ry);
    let F=vertices.map((v,i)=>{
      const x=X[i],y=Y[i],d=1+x*x+y*y;
      const upper=mirror && v.occurrences[0].tileIndex%2===0;
      return [2*x/d,2*y/d,upper ? 2/d-1 : 1-2/d];
    });
    const mass=vertices.map(v=>v.mass/mesh.flatArea);
    // Mobius translations of the unit ball with the original area measure.
    function center() {
      for (let j=0;j<100;j++) {
        const m=[0,0,0];
        for (let i=0;i<n;i++) for (let k=0;k<3;k++) m[k]+=mass[i]*F[i][k];
        if (dot(m,m)<1e-26) break;
        const a=mul(m,.65), d=1-dot(a,a);
        F=F.map(p=>{
          const v=add(p,mul(a,-1));
          return normalize(add(mul(v,d/dot(v,v)),mul(a,-1)));
        });
      }
    }
    center();
    function symmetric(points) {
      if (!symmetry) return points;
      return points.map((p,i)=>{
        const [x,y,z]=points[sigma[i]];
        return normalize(add(p,mirror ? [x,y,-z] : [-x,-y,-z]));
      });
    }
    function unfolded(points) {
      return triangles.every(t=>{
        const [i,j,k]=t.ids;
        return dot(cross(points[i],points[j]),points[k])*signs.get(t.tileIndex)>0;
      });
    }
    // A long thin neck can collapse under discrete harmonic descent.
    // Keep an embedding of degree one, starting with the Tutte embedding.
    let last=F, valid=symmetric(F);
    // At a folded corner the split triangles are obtuse. Pure cotangents
    // invert two of them. Regularize just the one-ring of these corners
    // with positive Tutte weights, retaining symmetry of every edge.
    const folded=new Set();
    for (const v of vertices) if (v.kappa>Math.PI+1e-8)
      for (const j of W[v.id].keys()) folded.add(j);
    const stencils=W.map((row,i)=>{
      const weights=Array.from(row,([j,w])=>[j,folded.has(i)||folded.has(j) ?
        .8+.2*Math.max(0,-w) : Math.max(0,-w)]).filter(([j])=>i!==j);
      const total=weights.reduce((s,[,w])=>s+w,0);
      return weights.map(([j,w])=>[j,w/total]);
    });
    // Damped, projected cotangent descent with momentum.
    for (let iter=0;iter<2400;iter++) {
      let change=0;
      const next=F.map((p,i)=>{
        const q=last[i];
        let x=0,y=0,z=0;
        for (const [j,w] of stencils[i]) {
          const b=F[j];
          x+=w*b[0]; y+=w*b[1]; z+=w*b[2];
        }
        x=.5*x-.85*q[0]; y=.5*y-.85*q[1]; z=.5*z-.85*q[2];
        const d=x*p[0]+y*p[1]+z*p[2];
        x-=d*p[0]; y-=d*p[1]; z-=d*p[2];
        change=Math.max(change,x*x+y*y+z*z);
        const scale=1/Math.sqrt(1+x*x+y*y+z*z);
        return [(p[0]+x)*scale,(p[1]+y)*scale,(p[2]+z)*scale];
      });
      last=F; F=next;
      if (iter%20===19) { center(); last=F; }
      if (iter%200===199) {
        const candidate=symmetric(F);
        if (unfolded(candidate)) valid=candidate;
      }
      if (change<1e-21) break;
    }
    center();
    F=symmetric(F);
    if (!unfolded(F)) {
      if (!unfolded(valid)) throw Error('Folded spherical triangle');
      F=valid;
    }
    return {F,sigma};
  }

  function metric(surface, refinement=surface.tiles.length<=30 ? (surface.lattice==='square' ? 4 : 3) : surface.tiles.length<=100 ? 2 : 1) {
    if (!surface.tiles.length) throw Error('Disconnected surface');
    if (!['square','hexagonal'].includes(surface.lattice)) throw Error('Invalid surface');
    const sides=corners(surface.lattice).length;
    const byId=new Map(surface.tiles.map(t=>[t.index,t]));
    for (const t of surface.tiles) {
      if (t.links?.length!==sides) throw Error('Invalid side count');
      for (const l of t.links) if (l && !byId.get(l.index)?.links[l.dir]) throw Error('Unpaired side');
    }
    let mesh=Metric.buildMesh(surface,refinement);
    // With only two segments a loop edge can have two indistinguishable
    // halves. Add a third before resolving any folded corners.
    if (refinement===1 && mesh.edges.some(e=>e.triangles.length>2 &&
      new Set(e.triangles.map(id=>mesh.triangles[id].tileIndex)).size>1)) return metric(surface,2);
    splitDigons(mesh);
    const {orientable,signs}=orientation(surface);
    const chi=mesh.eulerCharacteristic, K=Math.sign(chi);
    const boundary=mesh.vertices.some(v=>v.boundary);
    if (mesh.edges.some(e=>e.triangles.length!==2 &&
      !(e.triangles.length===1 && mesh.vertices[e.a].boundary && mesh.vertices[e.b].boundary)))
      throw Error('Non-manifold edge');
    const spaces=boundary ? ['region','strip','hemisphere'] : ['disc','plane','sphere'];
    const info={surface,orientable,chi,K,boundary,space:spaces[1+K]};
    if (K<=0) return {...info,...uniformize(mesh,K)};
    if (boundary) {
      const mirror=doubleCover(surface,true), both=Metric.buildMesh(mirror,refinement);
      splitDigons(both);
      const {F}=embed(both,orientation(mirror).signs,'mirror');
      // Discard the reflected sheet. Match by triangle corner so the
      // original mesh keeps its open edges, tile IDs and boundary flags.
      const half=[];
      for (const t of mesh.triangles) t.ids.forEach((id,i)=>half[id]=F[both.triangles[t.id].ids[i]]);
      return {...info,mesh,winding:signs,F:half,sigma:[]};
    }
    const lifted=orientable ? surface : doubleCover(surface);
    if (!orientable) { mesh=Metric.buildMesh(lifted,refinement); splitDigons(mesh); }
    const winding=orientable ? signs : orientation(lifted).signs;
    return {...info,lifted,mesh,winding,...embed(mesh,winding,orientable ? null : 'antipodal')};
  }

  // An isometry is translation after rotation after optional conjugation.
  // (x,y) is the image of 0; (c,d) is the unit tangent of the real axis.
  function frame(x=0,y=0,c=1,d=0,s=1) { return {x,y,c,d,s}; }
  function apply(a,p,K) {
    const u=a.c*p.x-a.s*a.d*p.y, v=a.d*p.x+a.s*a.c*p.y;
    if (!K) return pt(u+a.x,v+a.y);
    const h=1+a.x*u+a.y*v, k=a.x*v-a.y*u, r=1/(h*h+k*k);
    return pt(((u+a.x)*h+(v+a.y)*k)*r, ((v+a.y)*h-(u+a.x)*k)*r);
  }
  function compose(a,b,K) {
    const u=a.c*b.x-a.s*a.d*b.y, v=a.d*b.x+a.s*a.c*b.y;
    const c=a.c*b.c-a.s*a.d*b.d, d=a.d*b.c+a.s*a.c*b.d;
    if (!K) return frame(a.x+u,a.y+v,c,d,a.s*b.s);
    const h=1+a.x*u+a.y*v, k=a.x*v-a.y*u, r=1/(h*h+k*k);
    const w=(h*h-k*k)*r, z=2*h*k*r;
    return frame(((u+a.x)*h+(v+a.y)*k)*r, ((v+a.y)*h-(u+a.x)*k)*r,
      c*w+d*z, d*w-c*z, a.s*b.s);
  }
  function inverse(a) {
    return frame(-a.c*a.x-a.d*a.y, a.s*(a.d*a.x-a.c*a.y),a.c,-a.s*a.d,a.s);
  }
  function clean(a) {
    const r=Math.hypot(a.c,a.d);
    return frame(a.x,a.y,a.c/r,a.d/r,a.s);
  }
  function axis(a,b,K,s=1) {
    const v=unit(apply(frame(-a.x,-a.y),b,K));
    return frame(a.x,a.y,v.x,v.y,s);
  }
  function distance(a,b,K) {
    const l=Math.hypot(a.x-b.x,a.y-b.y);
    return !K ? l : 2*Math.asinh(l/Math.sqrt((1-a.x*a.x-a.y*a.y)*(1-b.x*b.x-b.y*b.y)));
  }
  function develop(tile,model) {
    const {mesh,lengths,K}=model;
    const faces=mesh.tileTriangles[tile.index].map(id=>mesh.triangles[id]);
    const positions=new Map([['0,0',pt()]]);
    const first=faces.find(t=>t.local.some(p=>norm(p)<1e-9));
    const a=first.local.findIndex(p=>norm(p)<1e-9), b=(a+1)%3;
    const start=unit(first.local[b]), l=lengths[first.edgeIds[3-a-b]], r=K ? Math.tanh(l/2) : l;
    positions.set(key(first.local[b]),pt(r*start.x,r*start.y));
    const waiting=new Set(faces);
    while (waiting.size) {
      const count=waiting.size;
      for (const t of waiting) {
        const p=t.local.map(q=>positions.get(key(q)));
        if (p.filter(Boolean).length<2) continue;
        const k=p.findIndex(v=>!v);
        if (k>=0) {
          const i=(k+1)%3, j=(k+2)%3;
          const [x,y,z]=[k,j,i].map(o=>lengths[t.edgeIds[o]]);
          const cosine=K ? (Math.cosh(x)*Math.cosh(y)-Math.cosh(z))/(Math.sinh(x)*Math.sinh(y)) : (x*x+y*y-z*z)/(2*x*y);
          const sine=Math.sign(area2(...t.local))*Math.sqrt(Math.max(0,1-cosine*cosine));
          const radius=K ? Math.tanh(y/2) : y;
          positions.set(key(t.local[k]),apply(axis(p[i],p[j],K),pt(radius*cosine,radius*sine),K));
        }
        waiting.delete(t);
      }
      if (count===waiting.size) throw Error('Disconnected tile triangulation');
    }
    return positions;
  }

  // Homogeneous coordinates make all geodesics straight and give a common
  // inverse for the tile chart in all three geometries.
  function lift(p,K) {
    if (K>0) return p;
    if (!K) return [p.x,p.y,1];
    const d=2/(1-p.x*p.x-p.y*p.y);
    return [p.x*d,p.y*d,d-1];
  }
  function project(v,K) {
    if (K>0) return normalize(v);
    const d=K ? v[2]+Math.sqrt(Math.max(0,v[2]*v[2]-v[0]*v[0]-v[1]*v[1])) : v[2];
    return pt(v[0]/d,v[1]/d);
  }
  function blend(v,w) { return add(mul(v[0],w[0]),add(mul(v[1],w[1]),mul(v[2],w[2]))); }
  function localAt(t,v) {
    const w=t.dual.map(q=>dot(q,v)), s=w[0]+w[1]+w[2];
    const [a,b,c]=t.local;
    return pt((a.x*w[0]+b.x*w[1]+c.x*w[2])/s,(a.y*w[0]+b.y*w[1]+c.y*w[2])/s);
  }
  function locate(tile,p) {
    for (const t of tile.faces) {
      const w=Metric.__test.barycentric(p,t);
      if (w && Math.min(...w)>=-1e-9) return {t,w};
    }
    return null;
  }

  function create(surface, refinement) {
    const model=metric(surface,refinement), {mesh,K,F}=model;
    const polygon=corners(surface.lattice), n=polygon.length;
    const list=(model.lifted||surface).tiles;
    const tiles=new Map();
    const edgeToSide=new Map();
    for (const src of list) {
      const {index,links}=src, boardIndex=model.sigma?.length ? Math.floor(index/2) : index;
      const tile={index,boardIndex,links,faces:mesh.tileTriangles[index].map(i=>mesh.triangles[i]),
        sides:[], outline:[], size:0, cusps:[], base:null};
      tiles.set(index,tile);
      const positions=K>0 ? null : develop(tile,model);
      const points=new Map();
      for (const t of tile.faces) {
        t.tile=tile;
        t.xyz=t.local.map((p,i)=>{
          const v=t.ids[i], q=K>0 ? F[v] : positions.get(key(p));
          points.set(key(p),{p:q,id:v});
          return lift(q,K);
        });
        t.dual=t.xyz.map((v,k)=>{
          const normal=cross(t.xyz[(k+1)%3],t.xyz[(k+2)%3]);
          return mul(normal,1/dot(normal,v));
        });
        t.next=t.edgeIds.map(e=>mesh.triangles[mesh.edges[e].triangles.find(id=>id!==t.id)]);
      }
      for (let d=0;d<n;d++) {
        const a=polygon[d], b=polygon[(d+1)%n], ids=[], path=[];
        const m=mesh.refinement+1;
        for (let i=0;i<=m;i++) {
          const {p,id}=points.get(key(pt(a.x+(b.x-a.x)*i/m,a.y+(b.y-a.y)*i/m)));
          path.push(p); ids.push(id);
          if (i===0 && Math.abs(mesh.vertices[id].kappa)>1e-7) tile.cusps.push({p,id,corner:d});
          if (i<m) tile.outline.push(p);
          if (i && K<=0) tile.size+=distance(path[i-1],p,K)/n;
        }
        const side={path,ids,link:links[d],dir:d,wallStart:mesh.vertices[ids[0]].boundary};
        tile.sides.push(side);
        for (let i=1;i<ids.length;i++) {
          const u=ids[i-1],v=ids[i], tag=Math.min(u,v)+':'+Math.max(u,v);
          if (!edgeToSide.has(tag)) edgeToSide.set(tag,[]);
          edgeToSide.get(tag).push({tile,side});
        }
      }
      tile.center=points.get('0,0').p;
    }
    for (const tile of tiles.values()) for (const side of tile.sides) {
      const {link,path}=side;
      if (!link) continue;
      const other=tiles.get(link.index);
      side.tile=other;
      if (K>0) continue;
      const q=other.sides[link.dir].path, last=q.length-1, s=link.sameDirection ? -1 : 1;
      const source=link.sameDirection ? axis(q[0],q[1],K) : axis(q[last],q[last-1],K);
      side.map=clean(compose(axis(path[0],path[1],K,s),inverse(source),K));
    }
    for (const t of mesh.triangles) {
      t.exits=t.edgeIds.map((e,i)=>{
        const {a,b}=mesh.edges[e], candidates=edgeToSide.get(Math.min(a,b)+':'+Math.max(a,b));
        if (!candidates) return null;
        const p=t.local[(i+1)%3],q=t.local[(i+2)%3];
        return candidates.find(c=>c.tile===t.tile && Math.abs(area2(p,q,polygon[c.side.dir]))<1e-8 &&
          Math.abs(area2(p,q,polygon[(c.side.dir+1)%n]))<1e-8)?.side;
      });
    }
    return Object.assign(model,{polygon},development(model,tiles));
  }

  // Follow the same spanning tree in both pictures, preferring uncut
  // board edges even for snapshots without an explicit fundamental domain.
  function development(model,tiles) {
    const {K}=model, first=tiles.values().next().value, baseTiles=[];
    if (K<=0) {
      first.base=frame(); baseTiles.push(first);
      const seams=[];
      for (let i=0;i<baseTiles.length || seams.length;) {
        const visit=baseTiles[i++];
        function take(parent,e) {
          if (e.tile.base) return;
          e.tile.base=clean(compose(parent.base,e.map,K)); baseTiles.push(e.tile);
        }
        if (visit) for (const side of visit.sides) {
          if (!side.link) continue;
          if (side.link.group) seams.push([visit,side]);
          else take(visit,side);
        } else { i--; take(...seams.shift()); }
      }
    }
    return {tiles,first,baseTiles};
  }

  // Fit holomorphic charts on the compact quotient. Every shared side has
  // one unknown disc isometry H, with f_i(z) = H(f_j(w)) pointwise. On a
  // free side |f_i|=1. Normalizing f_i(0)=0, f_i'(0)>0 fixes the gauges.
  // Collocate on the actual geodesics, not on the board's straight edges.
  const times=(a,b)=>pt(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);
  const conjugate=p=>pt(p.x,-p.y);
  const reciprocal=p=>{ const r=p.x*p.x+p.y*p.y; return pt(p.x/r,-p.y/r); };
  function sidePoint(side,s,K) {
    const n=side.path.length-1, i=Math.min(n-1,Math.floor(s*n)), t=s*n-i;
    return project(add(mul(lift(side.path[i],K),1-t),mul(lift(side.path[i+1],K),t)),K);
  }
  // A chart couples only to adjacent tiles. Eliminate the three parameters
  // of each seam first, then the least connected chart. All variables of
  // one block share the same column layout, including Cholesky fill-in.
  function normalPattern(n,charts,edges) {
    const groups=charts.map(({start,c})=>({start,size:c.length,links:new Set()}));
    const remaining=new Set(groups), order=[];
    for (const {start,tile,other,side} of edges) if (other) {
      const a=groups[tile.block], b=groups[side.tile.block];
      if (a!==b) { a.links.add(b); b.links.add(a); }
      order.push({start,size:3,links:new Set([a,b])});
    }
    while (remaining.size) {
      let g;
      for (const t of remaining) if (!g || t.links.size<g.links.size) g=t;
      remaining.delete(g);
      order.push(g);
      for (const a of g.links) {
        a.links.delete(g);
        for (const b of g.links) if (a!==b) a.links.add(b);
      }
    }
    const rank=new Uint32Array(n), variables=[], layout=[];
    for (const g of order) for (let j=0;j<g.size;j++) {
      rank[g.start+j]=variables.length;
      variables.push(g.start+j);
    }
    for (const g of order) {
      const cols=[], slot=new Uint16Array(n);
      for (const h of [g,...[...g.links].sort((a,b)=>rank[a.start]-rank[b.start])]) {
        for (let j=0;j<h.size;j++) {
          slot[h.start+j]=cols.length;
          cols.push(h.start+j);
        }
      }
      for (let j=0;j<g.size;j++) layout[g.start+j]={cols,slot};
    }
    return {n,rank,variables,layout};
  }
  function leastSquares({n,rank,variables,layout}) {
    const A=layout.map(({cols})=>new Float64Array(cols.length)), rhs=new Float64Array(n);
    const indices=new Int32Array(2*n), values=new Float64Array(2*n);
    function row(coeffs,v,component) {
      const count=coeffs.length;
      for (let k=0;k<count;k++) {
        indices[k]=coeffs[k][0];
        values[k]=coeffs[k][1][component];
      }
      for (let k=0;k<count;k++) {
        const i=indices[k], x=values[k], r=A[i], slot=layout[i].slot;
        rhs[i]-=x*v;
        for (let l=0;l<count;l++) if (rank[indices[l]]>=rank[i]) r[slot[indices[l]]]+=x*values[l];
      }
    }
    function solve() {
      for (const i of variables) {
        const {slot,cols}=layout[i], a=A[i], start=slot[i], d=Math.sqrt(a[start]*(1+1e-9));
        rhs[i]/=d;
        for (let j=start+1;j<a.length;j++) a[j]/=d;
        for (let j=start+1;j<a.length;j++) if (a[j]) {
          const id=cols[j], b=A[id], dest=layout[id].slot, x=a[j];
          rhs[id]-=x*rhs[i];
          for (let k=j;k<a.length;k++) b[dest[cols[k]]]-=x*a[k];
        }
        a[start]=d;
      }
      for (let k=n-1;k>=0;k--) {
        const i=variables[k], {slot,cols}=layout[i], a=A[i];
        for (let j=slot[i]+1;j<a.length;j++) rhs[i]-=a[j]*rhs[cols[j]];
        rhs[i]/=a[slot[i]];
      }
      return rhs;
    }
    return {row,solve};
  }
  function bindChart(tile) {
    const {poles,scale,c}=tile.chart;
    function factor(p) {
      let r=p;
      for (const q of poles) {
        const w=times(p,q), d=q.x*q.x+q.y*q.y;
        r=times(r,times(pt(1-w.x/d,-w.y/d),reciprocal(pt(1-w.x,-w.y))));
      }
      return r;
    }
    tile.forward=p=>{
      const x=p.x/scale,y=p.y/scale;
      let u=0,v=0;
      for (let j=c.length-2;j>0;j-=2) {
        const a=u*x-v*y+c[j];
        v=u*y+v*x+c[j+1]; u=a;
      }
      return times(factor(p),pt(u*x-v*y+c[0],u*y+v*x));
    };
    return factor;
  }
  function riemannCharts(model,tiles) {
    let n=0;
    const edges=[], charts=[];
    for (const t of model.tiles.values()) {
      const tile=tiles.get(t.index), scale=Math.max(...t.outline.map(norm));
      // Include distinct nearby reflected poles. Several walls can be
      // close to the same chart, e.g. a one-tile-wide neck or a slit.
      const poles=[];
      let radius=1;
      for (const e of t.sides) {
        for (const wall of e.link ? e.tile.sides.filter(b=>!b.link) : [e]) {
          const [a,b]=wall.path.slice(0,2).map(p=>e.link ? apply(e.map,p,-1) : p);
          const A=(1+a.x*a.x+a.y*a.y)/2,B=(1+b.x*b.x+b.y*b.y)/2;
          const det=a.x*b.y-a.y*b.x, q=pt((A*b.y-B*a.y)/det,(A*b.x-B*a.x)/det);
          radius=Math.min(radius,1/norm(q));
          if (norm(q)*scale>.32 && !poles.some(p=>Math.hypot(q.x-p.x,q.y-p.y)<1e-6)) poles.push(q);
        }
      }
      // Far from the walls the charts are nearly isometries. Keep the
      // higher polynomial orders at the boundary, even on large boards.
      const degree=tiles.size<=6 ? 28 : tiles.size<=50 || t.sides.some(e=>!e.link) ? 16 :
        t.sides.some(e=>e.tile.sides.some(a=>!a.link)) ? 11 : model.surface.lattice==='hexagonal' ? 5 : 7;
      const start=n, c=new Float64Array(2*degree-1);
      n+=c.length;
      tile.chart={poles,scale,c};
      const factor=bindChart(tile);
      c[0]=Math.min(1.15/radius,.88/Math.max(...t.outline.map(p=>norm(factor(p)))));
      tile.basis=p=>{
        let w=factor(p);
        const list=[[start,w]];
        for (let j=1;j<c.length;j+=2) {
          w=times(w,pt(p.x/scale,p.y/scale));
          list.push([start+j,w],[start+j+1,pt(-w.y,w.x)]);
        }
        return list;
      };
      tile.block=charts.length;
      charts.push({start,c});
    }
    for (const t of model.tiles.values()) for (const e of t.sides) {
      const tile=tiles.get(t.index), side=tile.sides[e.dir];
      if (side.map) continue;
      const edge={tile,side,samples:[]};
      if (e.link) {
        const other=side.tile.sides[e.link.dir];
        // Start with the two provisional charts aligned at the midpoint.
        const pair=s=>{
          const p=sidePoint(e,s,-1);
          return [tile.forward(p),side.tile.forward(apply(inverse(e.map),p,-1))];
        };
        const [a,b]=pair(.5), [c,d]=pair(.501);
        side.map=clean(compose(axis(a,c,-1,e.map.s),inverse(axis(b,d,-1)),-1));
        other.map=inverse(side.map);
        edge.other=other; edge.start=n; n+=3;
      }
      const count=Math.ceil(Math.max(tile.chart.c.length,side.tile?.chart.c.length || 0)/2)+4;
      for (let j=0;j<=count;j++) {
        const p=sidePoint(e,j/count,-1);
        const q=e.link && apply(inverse(e.map),p,-1);
        edge.samples.push({p,q,left:tile.basis(p),right:e.link && side.tile.basis(q)});
      }
      edges.push(edge);
    }
    const pattern=normalPattern(n,charts,edges);
    let previous=Infinity;
    for (let iter=0;iter<24;iter++) {
      const system=leastSquares(pattern);
      let error=0;
      for (const {tile,side,other,start,samples} of edges) {
        for (const {p,q,left,right} of samples) {
          const a=tile.forward(p);
          if (!other) {
            const v=(a.x*a.x+a.y*a.y-1)/2;
            system.row(left.map(([j,w])=>[j,times(conjugate(a),w)]),v,'x');
            error=Math.max(error,Math.abs(v));
            continue;
          }
          const h=side.map, z=side.tile.forward(q), b=apply(h,z,-1);
          const w=pt(1-h.x*b.x-h.y*b.y,h.y*b.x-h.x*b.y), den=1-h.x*h.x-h.y*h.y;
          const negD=times(pt(-h.c/den,-h.d/den),times(w,w));
          const row=left.slice();
          for (const [j,v] of right) row.push([j,times(negD,h.s===1 ? v : conjugate(v))]);
          // Infinitesimal post-composition b -> b + u - conj(u)b² + iθb.
          const sq=times(b,b);
          row.push([start,pt(sq.x-1,sq.y)],[start+1,pt(sq.y,-1-sq.x)],[start+2,pt(b.y,-b.x)]);
          system.row(row,a.x-b.x,'x'); system.row(row,a.y-b.y,'y');
          error=Math.max(error,Math.hypot(a.x-b.x,a.y-b.y));
        }
      }
      if (error<1e-10 || (error<5e-5 && (error>=previous*.99 || iter===23))) break;
      if (!Number.isFinite(error) || iter===23) throw Error('Riemann chart mismatch '+error);
      previous=error;
      const x=system.solve();
      let step=0;
      for (const {other,start:i} of edges) if (other) step=Math.max(step,Math.hypot(x[i],x[i+1],x[i+2]));
      if (step>.35) for (let j=0;j<x.length;j++) x[j]*=.35/step;
      for (const {start,c} of charts) for (let j=0;j<c.length;j++) c[j]+=x[start+j];
      for (const {side,other,start:i} of edges) if (other) {
        const delta=frame(x[i],x[i+1],Math.cos(x[i+2]),Math.sin(x[i+2]));
        side.map=clean(compose(delta,side.map,-1));
        other.map=inverse(side.map);
      }
    }
    for (const tile of tiles.values()) delete tile.basis;
  }

  function hemisphereCharts(model,tiles) {
    const stereo=([x,y,z])=>pt(x/(1+z),y/(1+z));
    for (const t of model.tiles.values()) {
      const tile=tiles.get(t.index), a=stereo(t.center);
      tile.shift=frame(-a.x,-a.y);
      tile.forward=p=>apply(tile.shift,stereo(p),-1);
      tile.winding=model.winding.get(t.index);
    }
    for (const tile of tiles.values()) for (const e of tile.sides) if (e.link)
      e.map=compose(tile.shift,inverse(e.tile.shift),-1);
  }
  function stripCharts(model,tiles) {
    // Measure the strip on the developed mesh. The second boundary can
    // be on another sheet of a Möbius band, so also try adjacent lifts.
    const wall=model.baseTiles.find(t=>t.sides.some(e=>!e.link));
    const [a,b]=wall.sides.find(e=>!e.link).path.map(p=>apply(wall.base,p,0));
    const axes=inverse(axis(a,b,0,wall.base.s));
    let height=0;
    for (const t of model.tiles.values()) {
      const tile=tiles.get(t.index), g=compose(axes,t.base,0);
      tile.strip=g; tile.winding=g.s;
      for (const e of t.sides) {
        if (!e.link) height=Math.max(height,apply(g,e.path[0],0).y);
        else for (const f of e.tile.sides) if (!f.link)
          height=Math.max(height,apply(compose(g,e.map,0),f.path[0],0).y);
      }
    }
    const k=Math.PI/height;
    for (const tile of tiles.values()) {
      const g=tile.strip;
      // exp(πz/h) followed by (w-i)/(w+i), translated to centre this tile.
      // Subtract the centre abscissa before exp, even for distant copies.
      // Keep the middle line exactly invariant under repeated translations.
      tile.shift=frame(0,Math.abs(2*g.y-height)<1e-10 ? 0 : Math.cos(k*g.y)/(1+Math.sin(k*g.y)));
      tile.forward=p=>{
        const q=apply(g,p,0), u=k*(q.x-g.x), v=k*q.y, r=1/(Math.cosh(u)+Math.sin(v));
        return apply(tile.shift,pt(r*Math.sinh(u),Math.abs(v-Math.PI/2)<1e-14 ? 0 : -r*Math.cos(v)),-1);
      };
      tile.transition=(step,other)=>{
        const h=compose(g,step,0);
        const move=frame(Math.tanh(k*(h.x-g.x)/2),0,1,0,h.s*other.strip.s);
        return compose(tile.shift,compose(move,inverse(other.shift),-1),-1);
      };
    }
    for (const t of model.tiles.values()) for (const e of t.sides) if (e.link) {
      const tile=tiles.get(t.index), side=tile.sides[e.dir];
      side.map=tile.transition(e.map,side.tile);
    }
    return k;
  }
  function conformal(model) {
    if (!model.boundary || model.source) return model;
    if (model.disc) return model.disc;
    const {surface,mesh,K,chi}=model, tiles=new Map();
    const disc={source:model,K:-1,space:'disc',surface,mesh,chi,boundary:true};
    for (const {index,links} of model.tiles.values()) {
      const sides=links.map((link,dir)=>({link,dir}));
      tiles.set(index,{index,boardIndex:index,sides,outline:[],winding:1});
    }
    for (const tile of tiles.values()) for (const e of tile.sides)
      if (e.link) e.tile=tiles.get(e.link.index);
    // Match the metric at the pole, the strip midline, or the tile centre
    // with the least dilation (f(0)=0, f'(0)=c[0]).
    if (K>0) { hemisphereCharts(model,tiles); disc.speed=1; }
    else if (!K) disc.speed=stripCharts(model,tiles);
    else {
      riemannCharts(model,tiles);
      disc.speed=Math.min(...Array.from(tiles.values(),t=>t.chart.c[0]));
    }
    const steps=disc.steps=(mesh.refinement+1)*16;
    for (const t of model.tiles.values()) {
      const tile=tiles.get(t.index);
      tile.cusps=t.cusps.map(q=>({...q,p:tile.forward(q.p)}));
      tile.walls=[];
      if (K<=0) for (const e of t.sides) {
        const walls=e.link ? e.tile.sides.filter(f=>!f.link) : [e];
        for (const wall of walls) {
          const end=p=>e.link ? apply(e.map,p,K) : p;
          const a=end(wall.path[0]), b=end(wall.path.at(-1));
          const [x,y,z]=cross(lift(a,K),lift(b,K));
          const n=[x,y,K*z], f=Math.sign(z)/Math.sqrt(inner(n,n,K));
          tile.walls.push({normal:mul(n,f),plane:mul([x,y,z],f),width:.32*distance(a,b,K)});
        }
      }
      let perimeter=0;
      for (const e of t.sides) {
        const path=tile.sides[e.dir].path=[];
        for (let j=0;j<=steps;j++) {
          const p=tile.forward(sidePoint(e,j/steps,K));
          if (j) perimeter+=Math.hypot(p.x-path[j-1].x,p.y-path[j-1].y);
          path.push(p);
          if (j<steps) tile.outline.push(p);
        }
      }
      tile.size=2*perimeter/t.sides.length;
    }
    Object.assign(disc,development(disc,tiles));
    model.disc=disc;
    return disc;
  }

  // The worker has already solved, developed and sampled the charts.
  // Transfer flat triangle records instead of cloning a cyclic graph of
  // thousands of linked faces. Only the motion and drawing data cross.
  function pack(model) {
    const {surface,mesh,K,chi,space,boundary,tiles,disc,F,sigma}=model;
    const faces=new Float64Array(mesh.triangles.length*31);
    for (const t of mesh.triangles) {
      faces.set([t.tileIndex,...t.local.flatMap(p=>[p.x,p.y]),...t.xyz.flat(),...t.dual.flat(),
        ...t.next.map(n=>n?.id ?? -1),...t.exits.map(e=>e?.dir ?? -1)],31*t.id);
    }
    // Side links already carry IDs. Avoid recursive structured-clone
    // traversal of up to 800 linked tiles on a projective plane.
    for (const map of [tiles,disc?.tiles]) if (map) for (const tile of map.values()) {
      delete tile.faces;
      for (const side of tile.sides) delete side.tile;
    }
    for (const tile of disc?.tiles.values() || []) {
      delete tile.forward;
      delete tile.transition;
    }
    return {surface,K,chi,space,boundary,tiles,F,sigma,faces,refinement:mesh.refinement,
      charts:disc && {tiles:disc.tiles,steps:disc.steps,speed:disc.speed}};
  }
  function unpack({faces,refinement,charts,...model}) {
    const {tiles,K,chi,surface}=model;
    for (const map of [tiles,charts?.tiles]) if (map) for (const tile of map.values()) {
      for (const side of tile.sides) if (side.link) side.tile=map.get(side.link.index);
    }
    const triangles=Array.from({length:faces.length/31},(_,id)=>({id}));
    for (const tile of tiles.values()) tile.faces=[];
    for (const t of triangles) {
      const i=t.id*31, at=j=>faces[i+j], v=j=>[at(j),at(j+1),at(j+2)];
      t.tileIndex=at(0);
      t.tile=tiles.get(t.tileIndex);
      t.tile.faces.push(t);
      t.local=[1,3,5].map(j=>pt(at(j),at(j+1)));
      t.xyz=[7,10,13].map(v);
      t.dual=[16,19,22].map(v);
      t.next=v(25).map(id=>triangles[id]);
      t.exits=v(28).map(dir=>t.tile.sides[dir]);
    }
    const mesh=model.mesh={refinement,triangles};
    model.polygon=corners(surface.lattice);
    model.first=tiles.values().next().value;
    model.baseTiles=K>0 ? [] : [...tiles.values()];
    if (charts) {
      const {tiles,steps,speed}=charts;
      if (K<0) for (const tile of tiles.values()) bindChart(tile);
      else if (!K) stripCharts(model,tiles);
      else for (const tile of tiles.values())
        tile.forward=([x,y,z])=>apply(tile.shift,pt(x/(1+z),y/(1+z)),-1);
      model.disc={source:model,K:-1,space:'disc',surface,mesh,chi,boundary:true,
        tiles,steps,speed,first:tiles.values().next().value,baseTiles:[...tiles.values()]};
    }
    return model;
  }

  function inner(a,b,K) { return a[0]*b[0]+a[1]*b[1]+K*a[2]*b[2]; }
  function tangent(p,v,K) {
    const u=add(v,mul(p,K ? -K*inner(p,v,K) : -v[2]));
    return mul(u,1/Math.sqrt(inner(u,u,K)));
  }
  function transform3(a,v,K) {
    const x=a.c*v[0]-a.s*a.d*v[1], y=a.d*v[0]+a.s*a.c*v[1], z=v[2];
    if (!K) return [x+a.x*z,y+a.y*z,z];
    const f=2*(z+a.x*x+a.y*y)/(1-a.x*a.x-a.y*a.y);
    return [x+a.x*f,y+a.y*f,f-z];
  }
  // Retain a path of tile visits for geodesic and flat motion alike.
  // Local coordinates alone cannot distinguish different lifts of a tile.
  function enter(b,side) {
    if (b.K>0) return;
    const prev=b.visit;
    b.visit={prev,step:side.map,index:side.tile.index,id:prev.id+1,base:clean(compose(prev.base,side.map,b.K))};
    if (prev.discBase) {
      b.visit.discStep=b.model.disc.tiles.get(prev.index).sides[side.dir].map;
      b.visit.discBase=clean(compose(prev.discBase,b.visit.discStep,-1));
    }
  }

  function record(b,cut=false,colorMode=b.trail?.at(-1)?.colorMode ?? 'blue') {
    if (!b.trail) return;
    b.tile=b.t.tile;
    b.index=b.tile.boardIndex;
    b.local=localAt(b.t,b.p);
    b.position=project(b.p,b.K);
    const point={index:b.index,local:b.local,position:b.position,at:b.length,cut,colorMode};
    if (b.ray) point.image=pt(b.ray.x,b.ray.y);
    if (b.visit) point.visit=b.visit;
    b.trail.push(point);
    if (b.trail.length>1500) {
      b.trail.shift();
      if (b.visit) b.trail[0].visit.prev=null;
    }
  }
  function aim(b,tile,local,direction) {
    const {K}=b;
    if (!(norm(direction)>0)) throw Error('A direction is required');
    let hit=locate(tile,local);
    if (!hit) throw Error('Point is outside the tile');
    // At mesh edges use the differential on the side the user points into.
    if (Math.min(...hit.w)<1e-10) {
      const u=unit(direction);
      const ahead=locate(tile,pt(local.x+1e-6*u.x,local.y+1e-6*u.y));
      if (ahead) hit={t:ahead.t,w:Metric.__test.barycentric(local,ahead.t)};
    }
    const {t,w}=hit;
    const p=lift(project(blend(t.xyz,w),K),K);
    // Differentiate the chart in the indicated board direction.
    const dest=pt(local.x+direction.x,local.y+direction.y);
    const v=tangent(p,blend(t.xyz,Metric.__test.barycentric(dest,t)),K);
    Object.assign(b,{t,p,v});
  }
  function ball(model,index=model.first.boardIndex,local=pt(),direction=pt(1,.373),colorMode) {
    if (model.source) {
      const b=ball(model.source,index,local,direction,colorMode);
      setPicture(b,'conformal');
      return b;
    }
    const tile=model.tiles.get(model.sigma?.length ? 2*index : index), K=model.K;
    const b={K,length:0,trail:[],model};
    aim(b,tile,local,direction);
    if (K<=0) b.visit={base:tile.base,index:tile.index,id:0,discBase:model.disc?.tiles.get(tile.index).base};
    record(b,false,colorMode);
    return b;
  }

  // A Billiards step supplies the actual outgoing side (including self
  // gluings) and a sample on each side of the seam. Never infer the sheet
  // from a nearest copy or relaunch at the base tile on a direction change.
  function flatStep(b,{dir,local,direction,trailColorMode}) {
    if (b.ray) setPicture(b,'geodesic');
    const side=dir==null ? null : b.tile.sides[dir];
    if (side) enter(b,side);
    aim(b,side ? side.tile : b.tile,local,direction);
    record(b,!!side,trailColorMode);
  }
  function boardDirection(b) {
    const p=localAt(b.t,add(b.p,mul(b.v,1e-7)));
    return unit(pt(p.x-b.local.x,p.y-b.local.y));
  }

  // The frame takes the positive real diameter to the oriented geodesic.
  // Keep it in the current tile's disc, even on a long trip across sheets.
  function differential(tile,p,v,K) {
    const h=1e-6, sample=s=>tile.forward(project(add(p,mul(v,s)),K));
    const a=sample(-h), z=sample(h);
    return pt((z.x-a.x)/(2*h),(z.y-a.y)/(2*h));
  }
  function wallDistance(b) {
    const polygon=b.model.polygon;
    let gap=Infinity;
    for (const e of b.tile.sides) {
      const a=polygon[e.dir], z=polygon[(e.dir+1)%polygon.length];
      if (e.wallStart) gap=Math.min(gap,Math.hypot(a.x-b.local.x,a.y-b.local.y));
      if (!e.link) gap=Math.min(gap,area2(a,z,b.local)/Math.hypot(z.x-a.x,z.y-a.y));
    }
    return gap;
  }
  function setPicture(b,picture) {
    const complete=picture==='conformal' && b.model.boundary;
    if (!!b.ray===complete) return;
    b.ray=b.exit=undefined;
    b.atLimit=false;
    if (!complete) return;
    const tile=conformal(b.model).tiles.get(b.index);
    let z=tile.forward(b.position);
    if (norm(z)>=1-1e-8 || wallDistance(b)<1e-9) {
      // An impact is a valid starting point in the compact metric only.
      const direction=boardDirection(b);
      for (let h=1e-6;h<=1;h*=10) {
        aim(b,b.tile,pt(b.local.x*(1-h),b.local.y*(1-h)),direction);
        z=tile.forward(project(b.p,b.K));
        if (norm(z)<1-1e-8) break;
      }
      record(b);
    }
    const u=unit(differential(tile,b.p,b.v,b.K));
    b.ray=frame(z.x,z.y,u.x,u.y);
  }

  // In ray coordinates a seam crosses the real axis. Bracket on the
  // drawing samples, then refine on the actual curved side. Free sides
  // lie at infinity and are never candidates.
  function nextSeam(b,tile) {
    const g=inverse(b.ray), sign=tile.winding, corners=b.model.polygon;
    const at=q=>Math.hypot(q.x-b.local.x,q.y-b.local.y)<1e-8;
    let hit=null;
    for (const e of tile.sides) if (e.link) {
      const n=e.path.length-1;
      // At a vertex, successive tiles can have zero travel between them.
      // Identify that vertex on the board, independently of chart residuals.
      if (at(corners[e.dir]) && sign*apply(g,e.path[1],-1).y>1e-10)
        return {at:b.length,dir:e.dir,s:0};
      if (at(corners[(e.dir+1)%corners.length]) && sign*apply(g,e.path[n-1],-1).y< -1e-10)
        return {at:b.length,dir:e.dir,s:1};
      let a=apply(g,e.path[0],-1);
      for (let i=1;i<=n;i++) {
        const z=apply(g,e.path[i],-1);
        if (sign*a.y<=1e-10 && sign*z.y>=-1e-10 && sign*(z.y-a.y)>1e-10) {
          const side=b.tile.sides[e.dir];
          let lo=(i-1)/n, hi=i/n, q;
          for (let j=0;j<38;j++) {
            const s=(lo+hi)/2;
            q=apply(g,tile.forward(sidePoint(side,s,b.K)),-1);
            if (sign*q.y>0) hi=s; else lo=s;
          }
          if (q.x>=-1e-8 && q.x<1 && (!hit || q.x<hit.x))
            hit={x:q.x,dir:e.dir,s:(lo+hi)/2,at:b.length+2*Math.atanh(Math.max(0,q.x))};
        }
        a=z;
      }
    }
    return hit;
  }

  // Invert the chart by Newton iteration in an orthonormal tangent frame.
  // Conformality gives the second column by a quarter turn, including
  // orientation-reversing strip charts. Pull back the velocity as well.
  function inverseRay(b,tile) {
    const {K,ray}=b;
    let {p,v}=b;
    for (let i=0;i<10;i++) {
      const z=tile.forward(project(p,K)), d=reciprocal(differential(tile,p,v,K));
      const u=K ? mul(cross([p[0],p[1],K*p[2]],[v[0],v[1],K*v[2]]),K*tile.winding)
        : mul([-v[1],v[0],0],tile.winding);
      const along=q=>add(mul(v,q.x),mul(u,q.y));
      const step=times(pt(ray.x-z.x,ray.y-z.y),d);
      if (norm(step)<1e-12) {
        b.p=p;
        b.v=tangent(p,along(times(pt(ray.c,ray.d),d)),K);
        return;
      }
      p=lift(project(add(p,along(step)),K),K);
      v=tangent(p,v,K);
    }
    throw Error('Could not invert the tile chart');
  }

  function advanceDisc(b,amount,onCross,pixels) {
    if (b.atLimit) return b;
    while (amount>1e-13) {
      const tile=b.model.disc.tiles.get(b.index);
      if (b.exit===undefined) b.exit=nextSeam(b,tile);
      const hit=b.exit;
      const dt=Math.min(.1,amount,hit ? hit.at-b.length : Infinity);
      b.ray=clean(compose(b.ray,frame(Math.tanh(dt/2)),-1));
      if (dt) inverseRay(b,tile);
      b.length+=dt;
      amount-=dt;
      if (!hit || b.length<hit.at) {
        const inside=t=>t.dual.every(d=>dot(d,b.p)>=-1e-9);
        if (!inside(b.t)) {
          const face=b.tile.faces.find(inside);
          if (face) b.t=face;
          else {
            // Fitted charts can leave a small gap at a seam. Use the
            // nearest edge for the board only, keeping the exact disc ray.
            let best=-Infinity;
            for (const t of b.tile.faces) {
              const score=Math.min(...t.dual.map(d=>dot(d,b.p)));
              if (score>best) { best=score; b.t=t; }
            }
            b.p=lift(project(blend(b.t.xyz,b.t.dual.map(d=>Math.max(1e-9,dot(d,b.p)))),b.K),b.K);
            b.v=tangent(b.p,b.v,b.K);
          }
        }
        if ((!hit || hit.x>1-1e-9) && norm(b.ray)>1-1e-4 && b.ray.x*b.ray.c+b.ray.y*b.ray.d>0) {
          b.local=localAt(b.t,b.p);
          if (wallDistance(b)*pixels<.1 || norm(b.ray)>1-1e-10) {
            b.atLimit=true;
            break;
          }
        }
        continue;
      }
      const side=b.tile.sides[hit.dir], edge=tile.sides[hit.dir];
      const a=b.model.polygon[hit.dir], z=b.model.polygon[(hit.dir+1)%b.model.polygon.length];
      const local=pt(a.x+(z.x-a.x)*hit.s,a.y+(z.y-a.y)*hit.s);
      b.t=b.tile.faces.find(t=>t.exits.includes(side) && Metric.__test.barycentric(local,t).every(x=>x>=-1e-9));
      record(b);
      if (b.K<=0) {
        const g=inverse(side.map);
        b.p=transform3(g,b.p,b.K); b.v=transform3(g,b.v,b.K);
        enter(b,side);
      }
      b.t=b.t.next[b.t.exits.indexOf(side)];
      b.ray=clean(compose(inverse(edge.map),b.ray,-1));
      b.ray.s=1;
      b.exit=undefined;
      record(b,true);
      if (onCross) onCross(side,b);
    }
    record(b);
    return b;
  }

  // In each face p(s)=C_K(s)p+S_K(s)v. The first vanishing barycentric
  // coordinate gives the exact crossing, including any seam within a step.
  function advance(b,amount,onCross,pixels=Infinity) {
    if (b.ray) return advanceDisc(b,amount,onCross,pixels);
    const {K}=b;
    let stalls=0;
    while (amount>1e-13) {
      let dt=Math.min(amount,.1), exit=-1;
      const t=b.t;
      for (let i=0;i<3;i++) {
        const d=dot(t.dual[i],b.v);
        if (d>=-1e-10) continue;
        const u=Math.max(0,dot(t.dual[i],b.p))/-d;
        if (u>.102) continue;
        const time=K>0 ? Math.atan(u) : K<0 ? Math.atanh(u) : u;
        if (time<dt) { dt=time; exit=i; }
      }
      if (dt<1e-12) {
        if (++stalls>100) throw Error('Crossing did not leave vertex fan');
      } else stalls=0;
      const c=K>0 ? Math.cos(dt) : K<0 ? Math.cosh(dt) : 1;
      const s=K>0 ? Math.sin(dt) : K<0 ? Math.sinh(dt) : dt;
      const next=add(mul(b.p,c),mul(b.v,s));
      b.v=add(mul(b.p,-K*s),mul(b.v,c));
      // Recondition even inside a single long advance. Hyperbolic roundoff
      // in the normal component grows exponentially with travelled distance.
      b.p=lift(project(next,K),K);
      b.v=tangent(b.p,b.v,K);
      b.length+=dt;
      amount-=dt;
      if (exit<0) continue;
      const side=t.exits[exit];
      if (side && !side.link) {
        // Raise the edge covector in the spherical, Euclidean or Lorentz
        // metric. Only the normal component changes sign at an impact.
        const [x,y,z]=t.dual[exit], normal=[x,y,K*z];
        const incoming=b.v, f=inner(normal,incoming,K)/inner(normal,normal,K);
        if (b.seeking) {
          // A pan can put the view centre outside the cover. Slide the
          // seed to the perpendicular foot along this complete geodesic.
          const along=add(incoming,mul(normal,-f));
          const speed=Math.sqrt(Math.max(0,inner(along,along,K)));
          if (speed<1e-10) break;
          b.v=tangent(b.p,along,K);
          amount=K ? Math.atanh(Math.tanh(amount)*Math.min(1,speed)) : amount*speed;
        } else {
          b.v=tangent(b.p,add(incoming,mul(normal,-2*f)),K);
          b.reflected=true;
          record(b);
          if (onCross) onCross(side,b,incoming);
        }
        continue;
      }
      if (side) {
        record(b);
        if (K<=0) {
          const g=inverse(side.map);
          b.p=transform3(g,b.p,K); b.v=transform3(g,b.v,K);
          if (b.visit) enter(b,side);
        }
      }
      b.t=t.next[exit];
      if (side) {
        record(b,true);
        if (onCross) onCross(side,b);
      }
    }
    record(b);
    return b;
  }

  const rotate=(R,p)=>R.map(r=>dot(r,p));
  const transpose=R=>R[0].map((_,i)=>R.map(row=>row[i]));
  function turn(R,a,b) {
    const k=cross(a,b), d=1+dot(a,b);
    if (d<1e-10) {
      const m=normalize(cross(a,Math.abs(a[0])<.9 ? [1,0,0] : [0,1,0]));
      return turn(turn(R,a,m),m,b);
    }
    const next=transpose(transpose(R).map(v=>{
      const w=cross(k,v);
      return add(add(v,w),mul(cross(k,w),1/d));
    }));
    const x=normalize(next[0]), z=normalize(cross(x,next[1]));
    return [x,cross(z,x),z];
  }
  function camera(model,index=model.first.index) {
    const tile=model.tiles.get(index), K=model.K;
    if (K>0) {
      const front=tile.center, right=tangent(front,ball(model,tile.boardIndex,pt(),pt(1,0)).v,K);
      return {K,R:[right,cross(front,right),front]};
    }
    const other=model.source || model.disc;
    return {K,tile,map:frame(),home:inverse(tile.base),disc:model.source ? model : null,
      other,otherBase:other?.tiles.get(index).base};
  }
  function crossSide(cam,side) {
    if (cam.otherBase) {
      const step=cam.other.tiles.get(cam.tile.index).sides[side.dir].map;
      cam.otherBase=clean(compose(cam.otherBase,step,cam.other.K));
      if (cam.otherRef) cam.otherRef=clean(compose(inverse(step),cam.otherRef,cam.other.K));
    }
    cam.tile=side.tile;
    cam.map=clean(compose(cam.map,side.map,cam.K));
  }
  // In the conformal picture the sides are no longer geodesics. Walk
  // towards the new centre in each successive local disc. Free sides
  // lie on the ideal circle and can never be crossed by an interior ray.
  function seekDisc(cam) {
    for (let k=0;k<256;k++) {
      const q=inverse(cam.map);
      let first=1, exit;
      for (const e of cam.tile.sides) if (e.link) {
        for (let i=1;i<e.path.length;i++) {
          const a=e.path[i-1], b=e.path[i];
          const u=a.x*q.y-a.y*q.x, v=b.x*q.y-b.y*q.x;
          if ((u>0)===(v>0)) continue;
          // Use Klein chords so the two sides of the seam agree even
          // though the local disc frames differ by a Möbius map.
          const s=(a.x*b.y-a.y*b.x)*(1+q.x*q.x+q.y*q.y)/
            (u*(1+b.x*b.x+b.y*b.y)-v*(1+a.x*a.x+a.y*a.y));
          if (s>0 && s<first) { first=s; exit=e; }
        }
      }
      if (!exit) return;
      crossSide(cam,exit);
    }
  }
  function switchCamera(cam,target) {
    let index=cam.tile?.index;
    if (cam.K>0) {
      // When looking into the cap, the centre ray hits the far half.
      const front=cam.R[2], p=front[2]<0 ? mul(front,-1) : front;
      index=target.mesh.triangles.find(t=>t.dual.every(d=>dot(d,p)>=-1e-8)).tileIndex;
    }
    const next=camera(target,index);
    if (cam.otherBase) {
      next.map=frame(0,0,1,0,cam.otherBase.s);
      next.home=compose(next.map,inverse(cam.otherBase),next.K);
      next.otherBase=clean(compose(inverse(cam.home),cam.map,cam.K));
      // The global home and ball lifts can both have rounded to S¹.
      // Transfer the last follow reference entirely in local frames.
      if (cam.ref && cam.otherRef) {
        next.ref=cam.ref;
        next.ball=cam.ball;
        next.relative=new WeakMap();
        next.refMap=clean(compose(next.map,cam.otherRef,next.K));
        next.otherRef=clean(compose(inverse(cam.map),cam.refMap,cam.K));
      }
    }
    return next;
  }
  function pan(cam,from,to) {
    const {K}=cam;
    if (K>0) {
      cam.R=turn(cam.R,from,to);
      return;
    }
    let change=compose(frame(to.x,to.y),frame(-from.x,-from.y),K);
    cam.map=clean(compose(change,cam.map,K));
    if (cam.disc) {
      seekDisc(cam);
      // At a physical wall a single tile can fill the entire disc. Stop
      // zooming once the rest is subpixel, before a pan rounds onto S¹.
      const r=norm(cam.map), limit=.9999;
      if (r>limit) {
        const x=cam.map.x/r,y=cam.map.y/r,u=(r-limit)/(1-r*limit);
        change=compose(frame(-x*u,-y*u),change,K);
        cam.map.x=x*limit; cam.map.y=y*limit;
      }
    }
    cam.home=clean(compose(change,cam.home,K));
    if (cam.refMap) cam.refMap=clean(compose(change,cam.refMap,K));
    if (cam.disc) {
      if (cam.tile.transition) {
        const home=cam.tile.transition(inverse(cam.otherBase),cam.disc.first);
        cam.home=clean(compose(cam.map,home,K));
      } else if (cam.other.K>0) cam.home=clean(compose(cam.map,inverse(cam.tile.base),K));
      return;
    }
    const q=inverse(cam.map);
    if (norm(q)<1e-10) return;
    const dir=unit(q);
    const walker={K,p:[0,0,1],v:[dir.x,dir.y,0],length:0,seeking:true,t:locate(cam.tile,pt()).t};
    const length=K ? 2*Math.atanh(Math.min(.999999999999,norm(q))) : norm(q);
    advance(walker,length,side=>crossSide(cam,side));
  }

  // Reflected paths aren't a single geodesic. Retain the seam transforms
  // of the visits still in the trail. Work relative to the most recent
  // follow frame, so detaching the camera far from home stays precise.
  function visitMap(cam,b,visit) {
    const {K,ref}=cam;
    if (cam.disc && !b.K) {
      // A strip displacement remains resolvable even when two distant
      // images in the disc would both round to the same fixed point.
      const relative=compose(inverse(cam.otherBase),visit.base,0);
      return compose(cam.map,cam.tile.transition(relative,cam.disc.tiles.get(visit.index)),K);
    }
    const base=cam.disc ? visit.discBase : visit.base, step=cam.disc ? 'discStep' : 'step';
    if (!ref || cam.ball!==b) return compose(cam.home,base,K);
    if (visit===ref) return cam.refMap;
    if (!cam.relative.has(visit)) {
      if (visit.id<ref.id) {
        let g=frame();
        for (let v=ref;v.prev && v!==visit;v=v.prev) {
          g=compose(g,inverse(v[step]),K);
          cam.relative.set(v.prev,g);
        }
      } else {
        const stack=[];
        let v=visit;
        while (v && v!==ref && !cam.relative.has(v)) { stack.push(v); v=v.prev; }
        if (!v) return compose(cam.home,base,K);
        let g=v===ref ? frame() : cam.relative.get(v);
        while (stack.length) {
          v=stack.pop();
          g=compose(g,v[step],K);
          cam.relative.set(v,g);
        }
      }
    }
    return compose(cam.refMap,cam.relative.get(visit),K);
  }
  // A point of S¹ cannot be sent to 0 by a disc automorphism. Ease the
  // focus onto a parallel curve in a narrow metric collar, so the actual
  // impact stays visible at the rim, without infinite zoom or a spin.
  function focus(tile,b) {
    const {K,p}=b;
    if (K>0) {
      const d=Math.asin(p[2]), h=.17;
      if (d<h) {
        const u=d+(h-d)**2/(2*h), r=Math.cos(u)/Math.cos(d);
        return tile.forward([r*p[0],r*p[1],Math.sin(u)]);
      }
    } else for (const {normal,plane,width} of tile.walls) {
      const x=dot(plane,p), d=K ? Math.asinh(x) : x;
      if (d>=width) continue;
      const s=(width-d)**2/(2*width);
      const v=K ? mul(add(normal,mul(p,x)),1/Math.cosh(d)) : normal;
      return tile.forward(project(add(mul(p,K ? Math.cosh(s) : 1),mul(v,K ? Math.sinh(s) : s)),K));
    }
    return tile.forward(b.position);
  }
  function follow(cam,b) {
    const {K}=cam;
    if (K>0) {
      cam.R=turn(cam.R,rotate(cam.R,b.p),[0,0,1]);
      return;
    }
    const tile=cam.disc ? cam.disc.tiles.get(b.index) : b.tile;
    const p=cam.disc ? focus(tile,b) : b.position;
    const base=cam.disc ? b.visit?.discBase || tile.base : b.visit.base;
    const map=b.visit ? visitMap(cam,b,b.visit) : compose(cam.home,base,K);
    const a=compose(map,frame(p.x,p.y),K);
    const view=clean(frame(0,0,a.c,a.d,a.s));
    cam.map=compose(view,frame(-p.x,-p.y),K);
    cam.home=clean(compose(cam.map,inverse(base),K));
    cam.tile=tile;
    cam.otherBase=cam.disc ? b.visit?.base : b.visit.discBase;
    if (cam.otherBase) cam.otherRef=frame();
    cam.ball=b;
    if (cam.ref!==b.visit) cam.relative=new WeakMap();
    cam.ref=b.visit;
    cam.refMap=cam.map;
  }
  function screenPoint(cam,b,q=b) {
    if (cam.disc) {
      const tile=cam.disc.tiles.get(q.index);
      // Consecutive samples of one visit share a single screen isometry.
      // A pan or follow replaces cam.map, invalidating that isometry.
      const key=q.visit || tile;
      if (cam.cachedView!==cam.map || cam.cachedVisit!==key) {
        cam.cachedView=cam.map;
        cam.cachedVisit=key;
        cam.cachedMap=q.visit ? visitMap(cam,b,q.visit) : compose(cam.home,tile.base,-1);
      }
      const sample=q===b ? b.trail.at(-1) : q;
      sample.image ||= tile.forward(sample.position);
      return apply(cam.cachedMap,sample.image,-1);
    }
    if (b.visit) return apply(visitMap(cam,b,q.visit),q.position,cam.K);
    return rotate(cam.R,q.position);
  }

  // Project the tangent, including the orientation of this particular lift.
  // A disc frame sends the positive real tangent at zero to (c,d).
  function screenDirection(cam,b) {
    if (cam.K>0) {
      const [x,y]=rotate(cam.R,b.v);
      return Math.hypot(x,y)>1e-10 ? unit(pt(x,y)) : null;
    }
    let map, direction, position;
    if (cam.disc) {
      screenPoint(cam,b);
      map=cam.cachedMap;
      const tile=cam.disc.tiles.get(b.index);
      position=b.trail.at(-1).image;
      direction=b.ray ? pt(b.ray.c,b.ray.d) : differential(tile,b.p,b.v,b.K);
    } else {
      map=visitMap(cam,b,b.visit);
      position=b.position;
      direction=pt(b.v[0]-position.x*b.v[2],b.v[1]-position.y*b.v[2]);
    }
    const u=unit(direction);
    const a=compose(map,frame(position.x,position.y,u.x,u.y),cam.K);
    return unit(pt(a.c,a.d));
  }

  function viewScale(model,width,height) {
    const edge=Math.min(width,height);
    return model.K ? .46*edge : edge/(model.surface.lattice==='square' ? 18 : 15);
  }
  // The copy of S that holds the ball is the base copy.
  function visibleCopies(model,cam,size,b) {
    const {width,height,scale=viewScale(model,width,height)}=typeof size==='number' ?
      {width:size,height:size} : size;
    if (!(width>0 && height>0 && scale>0 && Number.isFinite(width+height+scale))) throw Error('Invalid view size');
    const {K}=model;
    if (K>0) return Array.from(model.tiles.values(), tile=>({tile,base:!model.sigma.length || tile.index%2===(b ? b.tile.index%2 : 0)}));
    // Work entirely in this frame, including the stopping test. Quantized
    // centres are buckets only. Check both buckets near a rounding boundary.
    const copies=[], seen=new Set(), homes=new Map();
    const home=b?.visit ? compose(visitMap(cam,b,b.visit),inverse(model.tiles.get(b.visit.index).base),K) : cam.home;
    for (const tile of model.baseTiles) homes.set(tile.index,apply(home,tile.base,K));
    const w=width/(2*scale), h=height/(2*scale);
    // Deduplicate numerical disc charts using the underlying geodesic
    // development. This closes a full turn around a vertex to solver
    // precision even in a thin neck where chart sampling loses accuracy.
    const region=model.source?.K<0;
    function insert(tile,g,exact) {
      const x=g.x,y=g.y;
      let size=tile.size*scale*(K ? .5*(1-x*x-y*y) : 1);
      if (model.source && size<1.5) {
        // A tile near infinity may still own a long arc around the camera.
        // Its centre scale alone cannot bound the extent of an ideal side.
        for (const e of tile.sides) if (!e.link) {
          const a=apply(g,e.path[0],K), b=apply(g,e.path.at(-1),K);
          const turn=tile.winding*g.s*Math.atan2(a.x*b.y-b.x*a.y,a.x*b.x+a.y*b.y);
          size=Math.max(size,scale*(turn < -1e-10 ? TAU+turn : turn));
        }
        if (!copies.length) size=Math.max(size,1.5);
      }
      if (K && size<1.5) return;
      if (!K) {
        let left=true,right=true,above=true,below=true;
        for (const p of tile.outline) {
          const X=x+g.c*p.x-g.s*g.d*p.y, Y=y+g.d*p.x+g.s*g.c*p.y;
          if (X>=-w) left=false;
          if (X<=w) right=false;
          if (Y>=-h) above=false;
          if (Y<=h) below=false;
        }
        if (left||right||above||below) return;
      }
      const u=exact.x*10000+.5,v=exact.y*10000+.5;
      const ix=Math.floor(u),iy=Math.floor(v), id=ix*1000003+iy;
      if (seen.has(id)) return;
      const dx=u-ix<1e-5 ? -1 : u-ix>1-1e-5 ? 1 : 0;
      const dy=v-iy<1e-5 ? -1 : v-iy>1-1e-5 ? 1 : 0;
      if ((dx && seen.has(id+dx*1000003)) || (dy && seen.has(id+dy)) ||
          (dx && dy && seen.has(id+dx*1000003+dy))) return;
      seen.add(id);
      const home=homes.get(tile.index);
      const base=Math.abs(x-home.x)<1e-7 && Math.abs(y-home.y)<1e-7;
      copies.push({tile,map:g,size,base,exact});
    }
    insert(cam.tile,cam.map,region ? frame() : cam.map);
    for (let i=0;i<copies.length;i++) {
      const {tile,map,exact}=copies[i];
      const source=region && model.source.tiles.get(tile.index);
      for (const e of tile.sides) if (e.tile) {
        const g=compose(map,e.map,K);
        insert(e.tile,g,region ? compose(exact,source.sides[e.dir].map,K) : g);
      }
    }
    return copies;
  }
  // Checkpoints contain only plain data. Resolve tile/face identities on
  // the current metric and flatten the linked visits before serialization.
  function checkpoint({cam,ball:b,picture,follow,pan}) {
    const data={picture,follow,pan};
    if (cam) {
      const {R,map,home,otherBase,otherRef,refMap}=cam;
      data.camera={index:cam.tile?.index,R,map,home,otherBase,otherRef,refMap,ref:cam.ref?.id};
    }
    if (b) {
      const {p,v,length,ray,atLimit,reflected,waitSeconds}=b, visits=[];
      for (let q=b.visit;q;q=q.prev) {
        const {prev,...step}=q;
        visits.push(step);
      }
      data.motion={p,v,length,ray,atLimit,reflected,waitSeconds,face:b.t.id,visits,trail:b.trail.map(({visit,...q})=>({...q,visit:visit?.id}))};
    }
    return structuredClone(data);
  }
  function resume(state,snapshot) {
    const {camera:pose,motion,picture,follow,pan}=structuredClone(snapshot), {model}=state;
    const view=picture==='conformal' ? model.disc : model;
    const visits=new Map();
    let b=null, visit;
    if (motion) {
      for (const step of motion.visits.reverse()) {
        visit={...step,prev:visit};
        visits.set(visit.id,visit);
      }
      const {p,v,length,face,trail,ray,atLimit,reflected,waitSeconds}=motion, t=model.mesh.triangles[face];
      for (const q of trail) q.visit=visits.get(q.visit);
      b={K:model.K,model,t,p,v,length,ray,atLimit,reflected,waitSeconds,trail,visit,tile:t.tile,index:t.tile.boardIndex,
        local:localAt(t,p),position:project(p,model.K)};
    }
    const cam=camera(view,pose?.index);
    if (pose) {
      const {index,ref,...fields}=pose;
      Object.assign(cam,fields,{ref:visits.get(ref),ball:b,relative:new WeakMap()});
    }
    Object.assign(state,{picture,follow,pan,cam,ball:b});
  }

  return {checkpoint,resume,pack,unpack,flatStep,boardDirection,setPicture,metric,create,conformal,camera,switchCamera,pan,ball,advance,follow,screenPoint,screenDirection,viewScale,visibleCopies,
    frame,apply,compose,inverse,distance,rotate,lift,project,locate,dot,cross,normalize};
});

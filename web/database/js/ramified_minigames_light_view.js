/* Directed board portals and their visible angular partitions. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.RamifiedLightView = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const EPS = 1e-8;
  const ANGLE_NOISE = 1e-5;
  const MAX_DEPTH = 24;
  const HEX_MAX_DEPTH = 64;
  const MAX_REGIONS = 16384; // Wide and tall expanded viewports can expose many more copies.
  const MIN_SECTOR_PIXELS = 1;
  const LIGHT_CLEARANCE = 0.12;
  const IDENTITY = [1, 0, 0, 1, 0, 0];
  const normals = [{x:1,y:0}, {x:0,y:1}, {x:-1,y:0}, {x:0,y:-1}];
  const HEX_RADIUS = 1/Math.sqrt(3);
  const HEX_ROW_HEIGHT = Math.sqrt(3)/2;
  const hexNormals = [{x:1,y:0},{x:.5,y:HEX_ROW_HEIGHT},{x:-.5,y:HEX_ROW_HEIGHT},{x:-1,y:0},{x:-.5,y:-HEX_ROW_HEIGHT},{x:.5,y:-HEX_ROW_HEIGHT}];
  const hexSteps = [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
  const isHex = board => board.lattice==='hexagonal' || board.lattice==='hex';
  const roundedKey = value => Math.round(value*1e8)/1e8;
  const transformKey = T => T.map(roundedKey).join(',');
  function cellCenter(board,cell) {
    return isHex(board)?{x:cell.x+.5+(cell.y%2)*.5,y:HEX_RADIUS+cell.y*HEX_ROW_HEIGHT}:{x:cell.x+.5,y:cell.y+.5};
  }
  function hexCellAt(point) {
    const r=(point.y-HEX_RADIUS)/HEX_ROW_HEIGHT,q=point.x-.5-r/2,s=-q-r;
    let qr=Math.round(q),rr=Math.round(r),sr=Math.round(s);
    const dq=Math.abs(qr-q),dr=Math.abs(rr-r),ds=Math.abs(sr-s);
    if (dq>dr&&dq>ds) qr=-rr-sr;
    else if (dr>ds) rr=-qr-sr;
    return {x:qr+Math.floor(rr/2),y:rr};
  }
  function cellNeighbor(board,cell,dir) {
    if (!isHex(board)) return {x:cell.x+normals[dir].x,y:cell.y+normals[dir].y};
    const [dq,dr]=hexSteps[dir];
    const r=cell.y+dr,q=cell.x-Math.floor(cell.y/2)+dq;
    return {x:q+Math.floor(r/2),y:r};
  }
  function cellVertices(board,cell,inset=0) {
    const c=cellCenter(board,cell);
    if (!isHex(board)) return [{x:c.x-.5,y:c.y-.5},{x:c.x+.5,y:c.y-.5},{x:c.x+.5,y:c.y+.5},{x:c.x-.5,y:c.y+.5}];
    const radius=HEX_RADIUS*(1-2*inset);
    return Array.from({length:6},(_,i)=>({x:c.x+radius*Math.cos((i+.5)*Math.PI/3),y:c.y+radius*Math.sin((i+.5)*Math.PI/3)}));
  }
  function boardCenter(board) {
    return isHex(board)?{x:(board.cols+(board.rows>1?.5:0))/2,y:HEX_RADIUS+(board.rows-1)*HEX_ROW_HEIGHT/2}:{x:board.cols/2,y:board.rows/2};
  }
  const subtract = (a,b) => ({x:a.x-b.x,y:a.y-b.y});
  const dot = (a,b) => a.x*b.x+a.y*b.y;
  const cross = (a,b) => a.x*b.y-a.y*b.x;
  const direction = angle => ({x:Math.cos(angle),y:Math.sin(angle)});
  function apply(t, p) {
    return {x:t[0]*p.x+t[2]*p.y+t[4], y:t[1]*p.x+t[3]*p.y+t[5]};
  }
  function vector(t,p) {
    return {x:t[0]*p.x+t[2]*p.y, y:t[1]*p.x+t[3]*p.y};
  }
  function compose(t,m) {
    const u = vector(t,{x:m[0],y:m[1]});
    const v = vector(t,{x:m[2],y:m[3]});
    const w = apply(t,{x:m[4],y:m[5]});
    return [u.x,u.y,v.x,v.y,w.x,w.y];
  }
  function inverse(t) {
    return [t[0],t[2],t[1],t[3],-t[0]*t[4]-t[1]*t[5],-t[2]*t[4]-t[3]*t[5]];
  }
  function edgeGeometry(preset,edge,reversed) {
    const n = (isHex(preset)?hexNormals:normals)[edge.dir];
    const c=cellCenter(preset,{x:edge.col-1,y:edge.row-1});
    const center = {x:c.x+n.x*.5,y:c.y+n.y*.5};
    const tangent = {x:-n.y,y:n.x};
    const sign = (reversed ? -1 : 1)*(isHex(preset)?HEX_RADIUS:1);
    return {
      a:{x:center.x-sign*tangent.x*.5,y:center.y-sign*tangent.y*.5},
      b:{x:center.x+sign*tangent.x*.5,y:center.y+sign*tangent.y*.5},
      n
    };
  }
  // Map the destination's directed tangent to the source tangent and its
  // outward normal to the inward normal. The resulting integer isometry may
  // preserve or reverse orientation.
  function transport(source,destination) {
    const sourceDelta=subtract(source.b,source.a),destinationDelta=subtract(destination.b,destination.a);
    const s=mul(sourceDelta,1/length(sourceDelta)),d=mul(destinationDelta,1/length(destinationDelta));
    const n = source.n, m = destination.n;
    const t = [s.x*d.x-n.x*m.x,s.y*d.x-n.y*m.x,s.x*d.y-n.x*m.y,s.y*d.y-n.y*m.y,0,0];
    const c = apply(t,destination.a);
    t[4] = source.a.x-c.x;
    t[5] = source.a.y-c.y;
    return t;
  }
  function buildDoors(preset, helpers) {
    return (preset.gluedEdges || []).flatMap((pair,index) => {
      const first = edgeGeometry(preset,pair.first,helpers.glueFirstArrowReversed(pair));
      const second = edgeGeometry(preset,pair.second,helpers.glueSecondArrowReversed(pair));
      return [
        {...first,id:index*2,partner:index*2+1,edge:pair.first,destination:pair.second,M:transport(first,second)},
        {...second,id:index*2+1,partner:index*2,edge:pair.second,destination:pair.first,M:transport(second,first)}
      ];
    });
  }
  function worldDoors(doors,t,light,excluded) {
    return doors.filter(door => door.id !== excluded).map(door => ({
      ...door,a:apply(t,door.a),b:apply(t,door.b),n:vector(t,door.n)
    })).filter(door => dot(subtract(door.a,light),door.n)>EPS);
  }
  function intersection(door,light,ray) {
    const outward = dot(ray,door.n);
    if (outward <= EPS) return Infinity;
    const t = dot(subtract(door.a,light),door.n)/outward;
    const delta = {x:light.x+t*ray.x-door.a.x,y:light.y+t*ray.y-door.a.y};
    const edge=subtract(door.b,door.a);
    const along = dot(delta,edge)/dot(edge,edge);
    return along >= -EPS && along <= 1+EPS ? t : Infinity;
  }
  function nearest(doors,light,ray,after) {
    let best = null, distance = Infinity;
    for (const door of doors) {
      const t = intersection(door,light,ray);
      if (t > after+EPS && t < distance) { best = door; distance = t; }
    }
    return {door:best,distance};
  }
  function depthLimit(doors) {
    return doors.length && Math.hypot(doors[0].b.x-doors[0].a.x,doors[0].b.y-doors[0].a.y)<.9?HEX_MAX_DEPTH:MAX_DEPTH;
  }
  function traceLight(doors,light,point) {
    const maxDepth=depthLimit(doors);
    const ray = subtract(point,light);
    let T = IDENTITY, after = 0, excluded = -1;
    const crossed = [];
    for (let depth=0;depth<=maxDepth;depth++) {
      const hit = nearest(worldDoors(doors,T,light,excluded),light,ray,after);
      if (!hit.door || hit.distance >= 1-EPS) return {T,point:apply(inverse(T),point),crossed};
      if (depth === maxDepth) return null;
      crossed.push(hit.door.id);
      T = compose(T,hit.door.M);
      after = hit.distance;
      excluded = hit.door.partner;
    }
    return null;
  }
  function clip(poly, measure) {
    const result = [];
    for (let i=0;i<poly.length;i++) {
      const a=poly[i], b=poly[(i+1)%poly.length], da=measure(a), db=measure(b);
      if (da >= 0) result.push(a);
      if ((da<0)!==(db<0)) {
        const f=da/(da-db);
        result.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});
      }
    }
    return result;
  }
  function area(poly) {
    return Math.abs(poly.reduce((sum,p,i)=>sum+cross(p,poly[(i+1)%poly.length]),0))/2;
  }
  function buildRegions(doors,light,bounds,limits={}) {
    const maxDepth=limits.maxDepth??depthLimit(doors), maxRegions=limits.maxRegions??MAX_REGIONS;
    const pixelsPerUnit=limits.pixelsPerUnit??Infinity;
    const outer=[{x:bounds.minX,y:bounds.minY},{x:bounds.maxX,y:bounds.minY},{x:bounds.maxX,y:bounds.maxY},{x:bounds.minX,y:bounds.maxY}];
    const regions=[];
    let truncated=false;
    const radius=Math.max(...outer.map(p=>Math.hypot(p.x-light.x,p.y-light.y)));
    function add(T,polygon,entry,depth,approximate=false) {
      if (polygon.length<3 || area(polygon)<EPS) return;
      if (regions.length>=maxRegions) { truncated=true; return; }
      regions.push({T,polygon,entry,depth,approximate});
    }
    // Within a sector split at transformed door endpoints, the nearest
    // outward-facing door stays the same. Clip before it and recursively
    // continue on the far side. The entry plane enforces strictly increasing
    // ray distances even for back-to-back portals.
    function visit(T,poly,lo,hi,entry,depth) {
      if (poly.length<3 || area(poly)<EPS) return;
      if (regions.length>=maxRegions) { truncated=true; return; }
      const candidates=worldDoors(doors,T,light,entry?entry.partner:-1);
      const angles=[lo,hi];
      for (const door of candidates) for (const p of [door.a,door.b]) {
        let angle=Math.atan2(p.y-light.y,p.x-light.x);
        while (angle<lo) angle+=Math.PI*2;
        if (angle>lo+EPS && angle<hi-EPS) angles.push(angle);
      }
      angles.sort((a,b)=>a-b);
      for (let i=1;i<angles.length;i++) {
        const a=angles[i-1], b=angles[i];
        if (b-a<EPS) continue;
        const left=direction(a), right=direction(b);
        const sector=clip(clip(poly,p=>cross(left,subtract(p,light))),p=>cross(subtract(p,light),right));
        if (sector.length<3 || area(sector)<EPS) continue;
        const ray=direction((a+b)*.5);
        const after=entry?dot(subtract(entry.a,light),entry.n)/dot(ray,entry.n):0;
        const hit=nearest(candidates,light,ray,after);
        if (!hit.door) { add(T,sector,entry,depth); continue; }
        const plane=p=>dot(subtract(p,hit.door.a),hit.door.n);
        add(T,clip(sector,p=>-plane(p)),entry,depth);
        const next=clip(sector,plane);
        if (next.length<3 || area(next)<EPS) continue;
        if (depth>=maxDepth) { truncated=true; continue; }
        if ((b-a)*radius*pixelsPerUnit<MIN_SECTOR_PIXELS) {
          // Paint subpixel sectors without further subdivision, so they do
          // not leave pale hairlines. They are not hit-test targets.
          add(compose(T,hit.door.M),next,hit.door,depth+1,true);
          continue;
        }
        visit(compose(T,hit.door.M),next,a,b,hit.door,depth+1);
      }
    }
    for (let i=0;i<4;i++) visit(IDENTITY,outer,i*Math.PI/2,(i+1)*Math.PI/2,null,0);
    const depths = new Map([[transformKey(IDENTITY),0]]);
    for (const region of regions) {
      const key = transformKey(region.T);
      depths.set(key,Math.min(depths.get(key)??Infinity,region.depth));
    }
    for (const region of regions) region.depth = depths.get(transformKey(region.T));
    regions.truncated=truncated;
    return regions;
  }
  // Split overlapping collinear intervals at their endpoints, then join
  // adjacent intervals of the same style before rasterizing them.
  function mergeIntervals(intervals, styleAt) {
    const endpoints = intervals.flatMap(i=>[i.lo,i.hi]).sort((a,b)=>a-b);
    const merged = [];
    for (let i=1;i<endpoints.length;i++) {
      const lo=endpoints[i-1], hi=endpoints[i];
      if (hi-lo<EPS) continue;
      const middle=(lo+hi)/2;
      const style=styleAt(intervals.filter(interval=>interval.lo<middle && interval.hi>middle));
      if (style==null) continue;
      const previous=merged[merged.length-1];
      if (previous && previous.depth===style && Math.abs(previous.hi-lo)<EPS) previous.hi=hi;
      else merged.push({lo,hi,depth:style});
    }
    return merged;
  }

  // A light placed by a real pointer is almost, not exactly, on a round
  // coordinate. Portal corners that should share a ray then differ slightly
  // and leave slivers of numerical noise between two visible copies. Pair
  // each side across such noise only. Next to a real but subpixel sector,
  // trace the light instead: skipping that sector would invent divergences.
  function radialBoundaries(doors,edges,depths,light,pixelAngle,minLength) {
    const turn=Math.PI*2, found=[];
    for (const edge of edges) edge.paired=[];
    const right=edges.filter(e=>e.side<0)
      .flatMap(edge=>[0,-turn,turn].map(shift=>({edge,angle:edge.angle+shift})))
      .sort((a,b)=>a.angle-b.angle);
    for (const left of edges.filter(e=>e.side>0)) {
      let from=0, to=right.length;
      while (from<to) { const mid=(from+to)>>1; if (right[mid].angle<left.angle-ANGLE_NOISE) from=mid+1; else to=mid; }
      const near=[];
      for (let i=from;i<right.length && right[i].angle<=left.angle+ANGLE_NOISE;i++) {
        const other=right[i].edge, lo=Math.max(left.lo,other.lo), hi=Math.min(left.hi,other.hi);
        if (hi-lo<=EPS) continue;
        near.push({lo,hi,key:other.key,depth:other.depth,gap:Math.abs(right[i].angle-left.angle)});
        left.paired.push({lo,hi}); other.paired.push({lo,hi});
      }
      for (const part of mergeIntervals(near,active=>{
        if (!active.length) return null;
        const other=active.reduce((a,b)=>b.gap<a.gap?b:a);
        return other.key===left.key?null:Math.min(left.depth,other.depth);
      })) found.push({...part,angle:left.angle});
    }
    for (const edge of edges) for (const gap of uncovered(edge,edge.paired)) {
      const pieces=Math.max(1,Math.ceil(gap.hi-gap.lo)), step=(gap.hi-gap.lo)/pieces;
      if (step<minLength) continue;
      const dir=direction(edge.angle-edge.side*2*ANGLE_NOISE);
      for (let i=0;i<pieces;i++) {
        const lo=gap.lo+i*step, radius=lo+step/2;
        const other=traceLight(doors,light,{x:light.x+radius*dir.x,y:light.y+radius*dir.y});
        if (!other) continue;
        const key=transformKey(other.T);
        if (key!==edge.key) found.push({lo,hi:lo+step,angle:edge.angle,depth:Math.min(edge.depth,depths.get(key)??other.crossed.length)});
      }
    }
    // Two sides of a subpixel sector may both have a line: keep one.
    found.sort((a,b)=>a.angle-b.angle || a.lo-b.lo);
    const kept=[];
    for (const part of found) {
      const close=[];
      for (let i=kept.length-1;i>=0 && part.angle-kept[i].angle<=pixelAngle;i--) close.push(kept[i]);
      for (const rest of uncovered(part,close)) kept.push({...part,...rest});
    }
    kept.sort((a,b)=>a.angle-b.angle || a.lo-b.lo);
    const merged=[];
    for (const part of kept) {
      const last=merged[merged.length-1];
      if (last && last.depth===part.depth && part.angle-last.angle<EPS && Math.abs(last.hi-part.lo)<EPS) last.hi=part.hi;
      else merged.push(part);
    }
    return merged.map(({lo,hi,depth,angle})=>{
      const dir=direction(angle);
      return {a:{x:light.x+lo*dir.x,y:light.y+lo*dir.y},b:{x:light.x+hi*dir.x,y:light.y+hi*dir.y},depth};
    });
  }
  function uncovered(range,covers) {
    const result=[];
    let at=range.lo;
    for (const cover of [...covers].sort((a,b)=>a.lo-b.lo)) {
      if (cover.lo-at>EPS) result.push({lo:at,hi:Math.min(cover.lo,range.hi)});
      at=Math.max(at,cover.hi);
      if (at>=range.hi) break;
    }
    if (range.hi-at>EPS) result.push({lo:at,hi:range.hi});
    return result;
  }
  function buildBoundaries(doors,light,regions,pixelsPerUnit=Infinity,mode='all') {
    const edges=[], seams=new Map();
    const reach=mode==='glue'?0:regions.reduce((best,r)=>Math.max(best,...r.polygon.map(p=>Math.hypot(p.x-light.x,p.y-light.y))),0);
    const depths=mode==='glue'?null:new Map(regions.map(r=>[transformKey(r.T),r.depth]));
    for (const region of regions) {
      const {T,polygon,depth}=region;
      if (mode!=='glue' && !region.approximate) {
        const key=transformKey(T);
        const center=polygon.reduce((sum,p)=>({x:sum.x+p.x/polygon.length,y:sum.y+p.y/polygon.length}),{x:0,y:0});
        const heading=subtract(center,light);
        const spread=polygon.map(p=>subtract(p,light)).filter(p=>Math.hypot(p.x,p.y)>EPS)
          .map(p=>Math.atan2(cross(heading,p),dot(heading,p)));
        if (Math.max(...spread)-Math.min(...spread)>=ANGLE_NOISE) for (let i=0;i<polygon.length;i++) {
          const a=subtract(polygon[i],light), b=subtract(polygon[(i+1)%polygon.length],light);
          const ra=Math.hypot(a.x,a.y), rb=Math.hypot(b.x,b.y);
          if (Math.abs(cross(a,b))>EPS*Math.max(EPS,ra*rb) || dot(a,b)<-EPS) continue;
          const far=ra>rb?a:b, length=Math.max(ra,rb);
          if (length<EPS) continue;
          const dir={x:far.x/length,y:far.y/length};
          edges.push({angle:Math.atan2(dir.y,dir.x),lo:Math.min(ra,rb),hi:length,side:Math.sign(cross(dir,heading)),key,depth});
        }
      }
      if (mode==='radial') continue;
      for (const door of doors) {
        const a=apply(T,door.a), b=apply(T,door.b), delta=subtract(b,a);
        let lo=0, hi=1;
        for (let i=0;i<polygon.length;i++) {
          const p=polygon[i], edge=subtract(polygon[(i+1)%polygon.length],p);
          const base=cross(edge,subtract(a,p)), slope=cross(edge,delta);
          if (Math.abs(slope)<EPS) {
            if (base<-EPS) {lo=1;hi=0;break;}
          } else if (slope>0) lo=Math.max(lo,-base/slope);
          else hi=Math.min(hi,-base/slope);
          if (hi-lo<EPS) break;
        }
        if (hi-lo<EPS) continue;
        let tangent=mul(delta,1/length(delta));
        if (tangent.x<-EPS || Math.abs(tangent.x)<EPS && tangent.y<0) tangent=mul(tangent,-1);
        const normal={x:-tangent.y,y:tangent.x},fixed=dot(a,normal);
        const start=dot(add(a,mul(delta,lo)),tangent),end=dot(add(a,mul(delta,hi)),tangent);
        const pair=Math.floor(door.id/2);
        const seamKey=[roundedKey(tangent.x),roundedKey(tangent.y),roundedKey(fixed),pair].join(',');
        if (!seams.has(seamKey)) seams.set(seamKey,{tangent,normal,fixed,pair,intervals:[]});
        seams.get(seamKey).intervals.push({lo:Math.min(start,end),hi:Math.max(start,end),depth});
      }
    }
    const radial=mode==='glue'||crossingBoards.has(doors)&&!crossingBoards.get(doors).branches.length?[]:radialBoundaries(doors,edges,depths,light,MIN_SECTOR_PIXELS/(reach*pixelsPerUnit),MIN_SECTOR_PIXELS/pixelsPerUnit);
    const glue=[];
    for (const {tangent,normal,fixed,pair,intervals} of seams.values()) {
      const merged=mergeIntervals(intervals,active=>active.length?Math.min(...active.map(i=>i.depth)):null);
      const point=distance=>add(mul(tangent,distance),mul(normal,fixed));
      for (const {lo,hi,depth} of merged) glue.push({a:point(lo),b:point(hi),depth,pair});
    }
    return {radial,glue};
  }

  function lightCircle(doors,light,reach) {
    if (crossingBoards.has(doors) && !crossingBoards.get(doors).branches.length) return {radius:Infinity,corners:[]};
    // At a nearly aligned grid corner, the partition can report a tiny
    // spurious radial edge (including on a torus). Check that its two rays
    // really disagree beyond the corner and cannot be joined across a door.
    function divergentCorner(point,distance) {
      const angle=Math.atan2(point.y-light.y,point.x-light.x);
      const radius=distance*1.001;
      const sample=offset=>({x:light.x+radius*Math.cos(angle+offset),y:light.y+radius*Math.sin(angle+offset)});
      return [ANGLE_NOISE,1e-6,1e-7,1e-8].some(offset=>{
        const a=sample(-offset),b=sample(offset);
        const left=traceLight(doors,light,a),right=traceLight(doors,light,b);
        if (!left || !right || equal(left.T,right.T)) return false;
        const joins=(from,to,p,q)=>doors.some(door=>{
          if (!equal(compose(from.T,door.M),to.T)) return false;
          const u=apply(from.T,door.a),v=apply(from.T,door.b),d=subtract(q,p),e=subtract(v,u);
          const den=cross(d,e);
          if (Math.abs(den)<EPS*EPS) return false;
          const t=cross(subtract(u,p),e)/den,s=cross(subtract(u,p),d)/den;
          return t>=-EPS&&t<=1+EPS&&s>=-EPS&&s<=1+EPS;
        });
        return !joins(left,right,a,b)&&!joins(right,left,b,a);
      });
    }
    for (let half=2;;half*=2) {
      const bounds={minX:light.x-half,minY:light.y-half,maxX:light.x+half,maxY:light.y+half};
      const regions=buildRegions(doors,light,bounds,{pixelsPerUnit:60});
      // Door endpoints are grid vertices under every integer isometry.
      const transforms=new Map(regions.map(region=>[transformKey(region.T),region.T]));
      // A tiny sector beside a portal may be culled by the raster partition.
      // Test its integer corner directly, as well as the rasterized rays.
      const points=new Map();
      for (const T of transforms.values()) for (const door of doors) for (const vertex of [door.a,door.b]) {
        const point=apply(T,vertex);
        const distance=Math.hypot(point.x-light.x,point.y-light.y);
        if (distance<=half) points.set(key(point),{point,distance});
      }
      const candidates=[];
      for (const candidate of [...points.values()].sort((a,b)=>a.distance-b.distance)) {
        if (candidates.length && candidate.distance>candidates[0].distance+1e-3) break;
        if (divergentCorner(candidate.point,candidate.distance)) candidates.push(candidate);
      }
      if (candidates.length) {
        const radius=Math.min(...candidates.map(c=>c.distance));
        const corners=[];
        for (const {point,distance} of candidates) {
          if (Math.abs(distance-radius)>1e-3 || corners.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<=1e-3)) continue;
          corners.push(point);
        }
        return {radius,corners};
      }
      if (half>=reach) return {radius:Infinity,corners:[]};
    }
  }

  function regionAt(regions,point) {
    for (const region of regions) {
      if (region.approximate) continue;
      const p=region.polygon;
      if (p.every((a,i)=>cross(subtract(p[(i+1)%p.length],a),subtract(point,a))>=-EPS)) {
        return {...region,point:apply(inverse(region.T),point)};
      }
    }
    return null;
  }
  const WALK_EPS = 1e-10;
  const add = (a,b) => ({x:a.x+b.x,y:a.y+b.y});
  const sub = subtract;
  const mul = (a,k) => ({x:a.x*k,y:a.y*k});
  const length = a => Math.hypot(a.x,a.y);
  const key = p => `${roundedKey(p.x)},${roundedKey(p.y)}`;
  const cellKey = cell => `${cell.x},${cell.y}`;
  const equal = (a,b) => a.every((v,i)=>Math.abs(v-b[i])<EPS);
  const crossingBoards = new WeakMap();
  function crossingBoard(preset,doors,removed) {
    let board=crossingBoards.get(doors);
    if (!board || board.removed!==removed && (board.removed.size!==removed.size || [...removed].some(i=>!board.removed.has(i)))) {
      const cutKey=(a,b)=>[a,b].sort((x,y)=>x-y).join(',');
      const cuts=new Set((preset.cutEdges||[]).map(edge=>cutKey((edge.left.row-1)*preset.cols+edge.left.col-1,(edge.right.row-1)*preset.cols+edge.right.col-1)));
      board={rows:preset.rows,cols:preset.cols,lattice:preset.lattice,doors,removed:new Set(removed),branches:[],doorAt:new Map(),cuts};
      for (const door of doors) board.doorAt.set(`${door.edge.col-1},${door.edge.row-1},${door.edge.dir}`,door);
      board.branches=findBranches(board);
      crossingBoards.set(doors,board);
    }
    return board;
  }
  function validCell(board,cell) {
    return cell.x>=0 && cell.y>=0 && cell.x<board.cols && cell.y<board.rows && !board.removed.has(cell.y*board.cols+cell.x);
  }
  function incidentCells(board,p) {
    if (isHex(board)) {
      const row=Math.round((p.y-HEX_RADIUS)/HEX_ROW_HEIGHT),cells=[];
      for (let y=row-1;y<=row+1;y++) {
        const col=Math.round(p.x-.5-(y%2)*.5);
        for (let x=col-1;x<=col+1;x++) {
          const cell={x,y};
          if (validCell(board,cell) && hexNormals.every(n=>dot(subtract(p,cellCenter(board,cell)),n)<=.5+EPS)) cells.push(cell);
        }
      }
      return cells;
    }
    return [Math.floor(p.x),Math.ceil(p.x)-1].flatMap(x=>[Math.floor(p.y),Math.ceil(p.y)-1].map(y=>({x,y})))
      .filter(cell=>validCell(board,cell));
  }
  function createState(board,p,cell=incidentCells(board,p)[0]) {
    if (!cell) throw new Error('Light must start on the board');
    return {board,p:{...p},cell:{...cell},F:IDENTITY.slice()};
  }

  // Follow one short segment, consuming its remainder in each successive cell.
  // The explicit cell disambiguates points exactly on a grid edge or vertex.
  function step(state,delta,result) {
    let remaining = vector(inverse(state.F),delta);
    for (let i=0;i<16 && length(remaining)>WALK_EPS;i++) {
      const {p,cell,board} = state;
      const directions=isHex(board)?hexNormals:normals;
      const center=cellCenter(board,cell);
      let t=Infinity,dir=0;
      for (const d of isHex(board)?[0,1,2,3,4,5]:[0,2,1,3]) {
        const n=directions[d],speed=dot(remaining,n);
        if (speed<=WALK_EPS) continue;
        const fraction=(.5-dot(subtract(p,center),n))/speed;
        if (fraction<t) {t=fraction;dir=d;}
      }
      if (t>1+WALK_EPS) {state.p=add(p,remaining);return;}
      const f = Math.max(0,Math.min(1,t));
      const normal=directions[dir];
      const hit = add(p,mul(remaining,f));
      const correction=.5-dot(subtract(hit,center),normal);
      hit.x+=normal.x*correction;hit.y+=normal.y*correction;
      state.p = hit;
      remaining = mul(remaining,1-f);
      const door = board.doorAt.get(`${cellKey(cell)},${dir}`);
      if (door) {
        const before = {p:hit,F:state.F};
        const transport = inverse(door.M);
        state.p = apply(transport,hit);
        state.F = compose(state.F,door.M);
        state.cell = {x:door.destination.col-1,y:door.destination.row-1};
        remaining = vector(transport,remaining);
        const crossing = {door:door.id,before,after:{p:state.p,F:state.F}};
        result.push(crossing);
      } else {
        const neighbor = cellNeighbor(board,cell,dir);
        const from=cell.y*board.cols+cell.x,to=neighbor.y*board.cols+neighbor.x;
        if (validCell(board,neighbor)&&(!board.cuts.size||!board.cuts.has(`${Math.min(from,to)},${Math.max(from,to)}`))) state.cell=neighbor;
        else {result.blocked=true;remaining=subtract(remaining,mul(normal,dot(remaining,normal)));}
      }
    }
  }

  function walk(state,target,{push=true}={}) {
    const delta = sub(target,apply(state.F,state.p));
    const count = Math.ceil(length(delta)/.05);
    const result = [];
    result.blocked=false;result.pushed=false;
    for (let i=0;i<count;i++) {
      const previous = apply(state.F,state.p);
      step(state,mul(delta,1/count),result);
      if (!push) continue;
      for (const vertex of state.board.branches) {
        let away = sub(state.p,vertex);
        const distance = length(away);
        if (distance>=LIGHT_CLEARANCE) continue;
        if (distance<WALK_EPS) away=sub(apply(inverse(state.F),previous),vertex);
        if (length(away)<WALK_EPS) away=sub(cellCenter(state.board,state.cell),vertex);
        const outside = add(vertex,mul(away,(LIGHT_CLEARANCE+WALK_EPS)/length(away)));
        step(state,vector(state.F,sub(outside,state.p)),result);
        result.pushed=true;
      }
    }
    return result;
  }

  function probeVertex(board,vertex) {
    const cell = incidentCells(board,vertex)[0];
    if (!cell) return {branched:false,F:IDENTITY,blocked:false};
    const heading = sub(cellCenter(board,cell),vertex);
    const start = Math.atan2(heading.y,heading.x);
    const point = angle=>add(vertex,{x:.02*Math.cos(angle),y:.02*Math.sin(angle)});
    const state = createState(board,point(start),cell);
    for (let i=1;i<=72;i++) {
      if (walk(state,point(start+i*Math.PI/36),{push:false}).blocked) return {branched:true,F:state.F,blocked:true};
    }
    return {branched:!equal(state.F,IDENTITY),F:state.F,blocked:false};
  }
  function findBranches(board) {
    const vertices = new Map(board.doors.flatMap(door=>[door.a,door.b]).map(p=>[key(p),p]));
    return [...vertices.values()].filter(p=>probeVertex(board,p).branched);
  }
  function drawingPoint(state) {
    const {p,cell,board} = state;
    const onDoor=board.doors.some(door=>{
      const edge=subtract(door.b,door.a),delta=subtract(p,door.a),along=dot(delta,edge)/dot(edge,edge);
      return Math.abs(dot(delta,door.n))<1e-8 && along>=-WALK_EPS && along<=1+WALK_EPS;
    });
    if (!onDoor) return p;
    const inward=sub(cellCenter(board,cell),p);
    return add(p,mul(inward,1e-4/length(inward)));
  }
  function clampLight(preset,doors,removed,point) {
    const board=crossingBoard(preset,doors,removed);
    const branches=board.branches;
    if (incidentCells(board,point).length &&
        branches.every(vertex=>length(subtract(point,vertex))>=LIGHT_CLEARANCE)) return {...point};
    if (isHex(board)) return clampHexLight(board,point);
    let nearestPoint=null, best=Infinity;
    const gap=LIGHT_CLEARANCE+EPS;
    for (let row=0;row<preset.rows;row++) for (let col=0;col<preset.cols;col++) {
      if (removed.has(row*preset.cols+col)) continue;
      const minX=col+1e-4, maxX=col+1-1e-4, minY=row+1e-4, maxY=row+1-1e-4;
      const corners=branches.filter(p=>(p.x===col||p.x===col+1)&&(p.y===row||p.y===row+1));
      const clamp=p=>({x:Math.max(minX,Math.min(maxX,p.x)),y:Math.max(minY,Math.min(maxY,p.y))});
      const p=clamp(point);
      const candidates=[p];
      for (const corner of corners) {
        const delta=subtract(point,corner);
        const distance=Math.hypot(delta.x,delta.y);
        if (distance>EPS) candidates.push({x:corner.x+gap*delta.x/distance,y:corner.y+gap*delta.y/distance});
        for (const x of [minX,maxX]) {
          const y=Math.sqrt(gap*gap-(x-corner.x)**2);
          if (Number.isFinite(y)) candidates.push({x,y:corner.y+y},{x,y:corner.y-y});
        }
        for (const y of [minY,maxY]) {
          const x=Math.sqrt(gap*gap-(y-corner.y)**2);
          if (Number.isFinite(x)) candidates.push({x:corner.x+x,y},{x:corner.x-x,y});
        }
      }
      for (const candidate of candidates) {
        if (candidate.x<minX-EPS || candidate.x>maxX+EPS || candidate.y<minY-EPS || candidate.y>maxY+EPS) continue;
        if (corners.some(corner=>length(subtract(candidate,corner))<LIGHT_CLEARANCE)) continue;
        const distance=Math.hypot(candidate.x-point.x,candidate.y-point.y);
        if (distance<best) { best=distance; nearestPoint=candidate; }
      }
    }
    return nearestPoint;
  }
  function clampHexLight(board,point) {
    let nearest=null,best=Infinity;
    const gap=LIGHT_CLEARANCE+EPS,inset=1e-4;
    for (let y=0;y<board.rows;y++) for (let x=0;x<board.cols;x++) {
      const cell={x,y};if (!validCell(board,cell)) continue;
      const c=cellCenter(board,cell),vertices=cellVertices(board,cell,inset);
      const corners=board.branches.filter(vertex=>length(subtract(vertex,c))<=HEX_RADIUS+EPS);
      const candidates=[c,point];
      for (let i=0;i<vertices.length;i++) {
        const a=vertices[i],b=vertices[(i+1)%vertices.length],edge=subtract(b,a);
        const projection=dot(subtract(point,a),edge)/dot(edge,edge);
        candidates.push(add(a,mul(edge,Math.max(0,Math.min(1,projection)))));
        for (const corner of corners) {
          const delta=subtract(a,corner),A=dot(edge,edge),B=2*dot(delta,edge),C=dot(delta,delta)-gap*gap;
          const discriminant=B*B-4*A*C;
          if (discriminant<0) continue;
          for (const f of [(-B-Math.sqrt(discriminant))/(2*A),(-B+Math.sqrt(discriminant))/(2*A)]) if(f>=0&&f<=1)candidates.push(add(a,mul(edge,f)));
        }
      }
      for (const corner of corners) {
        const delta=subtract(point,corner),distance=length(delta);
        if (distance>EPS) candidates.push(add(corner,mul(delta,gap/distance)));
      }
      for (const candidate of candidates) {
        if (hexNormals.some(n=>dot(subtract(candidate,c),n)>.5-inset+EPS)) continue;
        if (corners.some(corner=>length(subtract(candidate,corner))<LIGHT_CLEARANCE)) continue;
        const distance=length(subtract(candidate,point));
        if (distance<best) {best=distance;nearest=candidate;}
      }
    }
    return nearest;
  }
  function hexInitialPoint(board) {
    const center=boardCenter(board),excluded=new Set([...board.branches,...board.doors.flatMap(door=>[door.a,door.b])].map(key));
    const vertices=new Map();let closest=null,best=Infinity;
    for (let y=0;y<board.rows;y++) for(let x=0;x<board.cols;x++) {
      const cell={x,y};if(!validCell(board,cell))continue;
      const p=cellCenter(board,cell),distance=length(subtract(p,center));
      if (distance<best) {best=distance;closest=p;}
      for (const vertex of cellVertices(board,cell)) vertices.set(key(vertex),vertex);
    }
    let vertex=null;best=Infinity;
    for (const [id,p] of vertices) {
      if (excluded.has(id)||incidentCells(board,p).length!==3)continue;
      const distance=length(subtract(p,center));
      if(distance<best){best=distance;vertex=p;}
    }
    return vertex||closest;
  }
  // The trace must lead to the same chart, even when two copies overlap.
  function visibleCopy(doors,light,T,point,visible) {
    const target=apply(T,point);
    if (!visible(target)) return false;
    const hit=traceLight(doors,light,target);
    return !!hit && equal(hit.T,T) && length(sub(hit.point,point))<EPS;
  }
  function selectControlled(doors,light,regions,point,visible,previous=null) {
    const candidates=[IDENTITY,...new Map(regions.map(region=>[transformKey(region.T),region.T])).values()];
    const valid=candidates.filter(T=>visibleCopy(doors,light,T,point,visible));
    if (!previous && valid.some(T=>equal(T,IDENTITY))) return IDENTITY;
    const rotationMatches=T=>previous && T.slice(0,4).every((v,i)=>Math.abs(v-previous[i])<EPS);
    valid.sort((a,b)=>Number(!!rotationMatches(b))-Number(!!rotationMatches(a)) ||
      length(sub(apply(a,point),light))-length(sub(apply(b,point),light)));
    return valid[0]||null;
  }
  function returnFrame(F,p,t) {
    if (F[0]*F[3]-F[1]*F[2]<0) return reflectedReturnFrames(F,p,t)[t<.5?0:1];
    const angle=Math.atan2(F[1],F[0])*(1-t);
    const c=Math.cos(angle),s=Math.sin(angle);
    const target=add(mul(apply(F,p),1-t),mul(p,t));
    return [c,s,-s,c,target.x-c*p.x+s*p.y,target.y-s*p.x-c*p.y];
  }
  function reflectedReturnFrames(F,p,t) {
    if (F[0]*F[3]-F[1]*F[2]>=0) return null;
    const target=add(mul(apply(F,p),1-t),mul(p,t));
    return [F,IDENTITY].map(frame=>{
      const offset=sub(target,vector(frame,p));
      return [...frame.slice(0,4),offset.x,offset.y];
    });
  }
  return {crossingBoard,createState,walk,probeVertex,drawingPoint,validCell,incidentCells,hexCellAt,cellCenter,cellVertices,boardCenter,hexInitialPoint,transformKey,visibleCopy,selectControlled,returnFrame,reflectedReturnFrames,equal,vector,buildDoors,traceLight,buildRegions,buildBoundaries,lightCircle,regionAt,clampLight,apply,inverse,compose,IDENTITY,MAX_DEPTH,MAX_REGIONS,MIN_SECTOR_PIXELS,LIGHT_CLEARANCE};
});
